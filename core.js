/* Open Foto Touch - metadata and image-container helpers.
 * No network access, no third-party runtime dependencies.
 * The original image bytes are never modified by these helpers.
 */
(function (root) {
  'use strict';

  const TYPE_SIZE = { 1: 1, 2: 1, 3: 2, 4: 4, 5: 8, 6: 1, 7: 1, 8: 2, 9: 4, 10: 8, 11: 4, 12: 8 };
  const TIFF_TAGS = {
    0x010f: 'Make', 0x0110: 'Camera model', 0x0112: 'Orientation', 0x0132: 'Date/time',
    0x013b: 'Artist', 0x8298: 'Copyright', 0x829a: 'Exposure time', 0x829d: 'Aperture',
    0x8769: 'Exif IFD', 0x8827: 'ISO', 0x9003: 'Date taken', 0x9004: 'Date digitized',
    0x9101: 'Components configuration', 0x9201: 'Shutter speed', 0x9202: 'Aperture value',
    0x9204: 'Exposure compensation', 0x9207: 'Metering mode', 0x9209: 'Flash',
    0x920a: 'Focal length', 0xa001: 'Color space', 0xa002: 'Image width',
    0xa003: 'Image height', 0xa403: 'White balance', 0xa405: '35mm focal length',
    0xa434: 'Lens model', 0x927c: 'Nikon MakerNote'
  };
  const NIKON_TAGS = {
    0x0001: 'MakerNote version', 0x0002: 'Nikon ISO', 0x0003: 'Color mode',
    0x0004: 'Image quality', 0x0005: 'Camera white balance', 0x0006: 'In-camera sharpening',
    0x0007: 'Focus mode', 0x0008: 'Flash setting', 0x0009: 'Flash type',
    0x000b: 'White-balance fine tune', 0x000c: 'White-balance RGB levels',
    0x0012: 'Flash exposure compensation', 0x0013: 'ISO setting',
    0x0016: 'Image boundary', 0x0019: 'Exposure bracket value', 0x001a: 'Image processing',
    0x001b: 'High-speed crop', 0x001d: 'Serial number', 0x001e: 'Color space',
    0x0020: 'Active D-Lighting', 0x0023: 'Picture Control', 0x0024: 'World time',
    0x0025: 'ISO info', 0x00b7: 'Picture Control data', 0x00bd: 'Picture Control data'
  };

  function asBytes(input) {
    if (input instanceof Uint8Array) return input;
    if (input instanceof ArrayBuffer) return new Uint8Array(input);
    if (ArrayBuffer.isView(input)) return new Uint8Array(input.buffer, input.byteOffset, input.byteLength);
    throw new TypeError('Expected an ArrayBuffer or typed array');
  }

  function safeAscii(bytes) {
    let out = '';
    for (const b of bytes) {
      if (b === 0) break;
      out += (b >= 32 && b <= 126) ? String.fromCharCode(b) : '�';
    }
    return out.trim();
  }

  function parseTiff(input, tiffStart) {
    const bytes = asBytes(input);
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const start = Number.isInteger(tiffStart) ? tiffStart : 0;
    if (start < 0 || start + 8 > bytes.length) throw new Error('TIFF header is truncated');
    const byteOrder = String.fromCharCode(bytes[start], bytes[start + 1]);
    if (byteOrder !== 'II' && byteOrder !== 'MM') throw new Error('Not a TIFF/NEF image');
    const little = byteOrder === 'II';
    const u16 = (p) => view.getUint16(p, little);
    const u32 = (p) => view.getUint32(p, little);
    if (u16(start + 2) !== 42) throw new Error('Unsupported TIFF header');
    const firstIfd = u32(start + 4);
    const directories = [];
    const jpegCandidates = [];
    const visited = new Set();
    const warnings = [];

    function entryDataPosition(entryPos, type, count) {
      const size = TYPE_SIZE[type];
      if (!size || count < 0) return null;
      const byteCount = size * count;
      if (!Number.isSafeInteger(byteCount) || byteCount > bytes.length) return null;
      const valueField = entryPos + 8;
      const p = byteCount <= 4 ? valueField : start + u32(valueField);
      if (p < 0 || p + byteCount > bytes.length) return null;
      return p;
    }

    function readValues(entry, limit) {
      const p = entry.dataPos;
      const count = Math.min(entry.count, limit || 256);
      const vals = [];
      if (p == null) return vals;
      for (let i = 0; i < count; i++) {
        const q = p + i * TYPE_SIZE[entry.type];
        try {
          switch (entry.type) {
            case 1: case 6: case 7: vals.push(entry.type === 6 ? view.getInt8(q) : view.getUint8(q)); break;
            case 2: return [safeAscii(bytes.subarray(p, p + entry.count))];
            case 3: vals.push(u16(q)); break;
            case 4: vals.push(u32(q)); break;
            case 5: {
              const n = u32(q), d = u32(q + 4);
              vals.push(d ? n / d : null); break;
            }
            case 8: vals.push(view.getInt16(q, little)); break;
            case 9: vals.push(view.getInt32(q, little)); break;
            case 10: {
              const n = view.getInt32(q, little), d = view.getInt32(q + 4, little);
              vals.push(d ? n / d : null); break;
            }
            case 11: vals.push(view.getFloat32(q, little)); break;
            case 12: vals.push(view.getFloat64(q, little)); break;
            default: break;
          }
        } catch (_) { break; }
      }
      return vals;
    }

    function readDirectory(relativeOffset, label, depth) {
      if (depth > 8 || directories.length > 128) return null;
      const pos = start + relativeOffset;
      if (relativeOffset <= 0 || pos + 2 > bytes.length || visited.has(pos)) return null;
      visited.add(pos);
      const n = u16(pos);
      if (n > 4096 || pos + 2 + n * 12 + 4 > bytes.length) {
        warnings.push('An IFD was truncated or invalid.');
        return null;
      }
      const entries = [];
      const byTag = new Map();
      for (let i = 0; i < n; i++) {
        const ep = pos + 2 + i * 12;
        const tag = u16(ep), type = u16(ep + 2), count = u32(ep + 4);
        const dataPos = entryDataPosition(ep, type, count);
        const entry = { tag, type, count, entryPos: ep, dataPos, label: TIFF_TAGS[tag] || `Tag 0x${tag.toString(16).padStart(4, '0')}` };
        entry.values = readValues(entry, 128);
        entries.push(entry);
        byTag.set(tag, entry);
      }
      const next = u32(pos + 2 + n * 12);
      const dir = { label, offset: relativeOffset, entries, byTag, next };
      directories.push(dir);

      function followPointer(tag, childLabel, isArray) {
        const e = byTag.get(tag);
        if (!e || !e.values.length) return;
        const values = isArray ? e.values : [e.values[0]];
        for (const off of values) if (typeof off === 'number' && off > 0) readDirectory(off, childLabel, depth + 1);
      }
      followPointer(0x8769, 'EXIF', false);
      followPointer(0x8825, 'GPS', false);
      followPointer(0x014a, 'SubIFD', true);

      const jpegOff = byTag.get(0x0201), jpegLen = byTag.get(0x0202);
      if (jpegOff && jpegLen && jpegOff.values.length && jpegLen.values.length) {
        const off = start + jpegOff.values[0], len = jpegLen.values[0];
        if (off >= 0 && len > 4 && off + len <= bytes.length) {
          const candidate = bytes.subarray(off, off + len);
          if (candidate[0] === 0xff && candidate[1] === 0xd8) {
            const width = valueOf(byTag.get(0x0100)), height = valueOf(byTag.get(0x0101));
            jpegCandidates.push({ bytes: candidate, width: Number(width) || 0, height: Number(height) || 0, length: len, source: label });
          }
        }
      }
      return dir;
    }

    function valueOf(entry) { return entry && entry.values.length ? entry.values[0] : undefined; }

    let dir = readDirectory(firstIfd, 'IFD0', 0);
    let next = dir && dir.next;
    let index = 1;
    while (next && index < 16) {
      const previousCount = directories.length;
      dir = readDirectory(next, `IFD${index}`, 0);
      if (!dir || directories.length === previousCount) break;
      next = dir.next;
      index++;
    }

    // Last-resort extraction: scan JPEG SOI/EOI markers if a camera used a less common preview IFD.
    if (!jpegCandidates.length) {
      let p = 0;
      while (p + 4 < bytes.length && jpegCandidates.length < 64) {
        if (bytes[p] === 0xff && bytes[p + 1] === 0xd8) {
          let end = p + 2;
          while (end + 1 < bytes.length && !(bytes[end] === 0xff && bytes[end + 1] === 0xd9)) end++;
          if (end + 1 < bytes.length && end - p > 128) {
            jpegCandidates.push({ bytes: bytes.subarray(p, end + 2), width: 0, height: 0, length: end + 2 - p, source: 'JPEG marker scan' });
            p = end + 2;
          } else p += 2;
        } else p++;
      }
    }
    jpegCandidates.sort((a, b) => (b.width * b.height - a.width * a.height) || (b.length - a.length));
    const main = directories.find(d => d.label === 'IFD0') || directories[0];
    const exif = directories.find(d => d.label === 'EXIF');
    const make = getEntryText(main && main.byTag.get(0x010f));
    const model = getEntryText(main && main.byTag.get(0x0110));
    const metadata = [];
    addMetadata(metadata, 'Camera', [make, model].filter(Boolean).join(' '));
    addMetadata(metadata, 'Date taken', getEntryText(exif && exif.byTag.get(0x9003)) || getEntryText(exif && exif.byTag.get(0x9004)));
    addMetadata(metadata, 'Exposure', formatExposure(exif && exif.byTag.get(0x829a)));
    addMetadata(metadata, 'Aperture', formatFNumber(exif && exif.byTag.get(0x829d)));
    addMetadata(metadata, 'ISO', getEntryDisplay(exif && exif.byTag.get(0x8827)));
    addMetadata(metadata, 'Exposure compensation', formatEV(exif && exif.byTag.get(0x9204)));
    addMetadata(metadata, 'Focal length', formatFocal(exif && exif.byTag.get(0x920a)));
    addMetadata(metadata, 'Lens', getEntryText(exif && exif.byTag.get(0xa434)));
    addMetadata(metadata, 'White balance', getEntryDisplay(exif && exif.byTag.get(0xa403)));
    addMetadata(metadata, 'Dimensions', formatDimensions(exif));

    let nikonSettings = [];
    const makerEntry = exif && exif.byTag.get(0x927c);
    if (makerEntry && makerEntry.dataPos != null && makerEntry.count > 0) {
      try {
        const makerBytes = bytes.subarray(makerEntry.dataPos, makerEntry.dataPos + makerEntry.count);
        nikonSettings = parseNikonMakerNote(makerBytes);
      } catch (_) { warnings.push('Nikon MakerNote could not be decoded.'); }
    }
    return { littleEndian: little, directories, jpegCandidates, preview: jpegCandidates[0] || null, metadata, nikonSettings, make, model, warnings };

    function getEntryText(e) {
      if (!e) return '';
      if (e.type === 2 && e.dataPos != null) return safeAscii(bytes.subarray(e.dataPos, e.dataPos + e.count));
      return '';
    }
    function getEntryDisplay(e) {
      if (!e) return '';
      if (e.type === 2) return getEntryText(e);
      if (!e.values.length) return '';
      return e.values.map(v => (typeof v === 'number' && Number.isFinite(v)) ? String(Number(v.toFixed(4))) : String(v)).join(', ');
    }
    function addMetadata(arr, label, value) { if (value !== undefined && value !== null && value !== '') arr.push({ label, value: String(value) }); }
    function formatExposure(e) {
      if (!e || !e.values.length || !e.values[0]) return '';
      const v = e.values[0];
      return v < 1 ? `1/${Math.round(1 / v)} s` : `${Number(v.toFixed(2))} s`;
    }
    function formatFNumber(e) { return e && e.values.length ? `f/${Number(e.values[0]).toFixed(1)}` : ''; }
    function formatEV(e) { return e && e.values.length ? `${e.values[0] > 0 ? '+' : ''}${Number(e.values[0]).toFixed(2)} EV` : ''; }
    function formatFocal(e) { return e && e.values.length ? `${Number(e.values[0]).toFixed(1)} mm` : ''; }
    function formatDimensions(d) {
      if (!d) return '';
      const w = valueOf(d.byTag.get(0xa002)) || valueOf(d.byTag.get(0x0100));
      const h = valueOf(d.byTag.get(0xa003)) || valueOf(d.byTag.get(0x0101));
      return w && h ? `${w} × ${h}` : '';
    }
  }

  function parseNikonMakerNote(input) {
    const bytes = asBytes(input);
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    if (bytes.length < 12 || safeAscii(bytes.subarray(0, 5)) !== 'Nikon') return [];
    let base = 0, little = true, ifdOffset = 0;
    const version = bytes[6];
    if (version === 2) {
      base = 10;
      if (base + 8 > bytes.length) return [];
      const order = String.fromCharCode(bytes[base], bytes[base + 1]);
      if (order !== 'II' && order !== 'MM') return [];
      little = order === 'II';
      if (view.getUint16(base + 2, little) !== 42) return [];
      ifdOffset = view.getUint32(base + 4, little);
    } else {
      // Legacy Nikon type-1 notes use the parent byte order and place the IFD after the 8-byte header.
      base = 8;
      little = true;
      ifdOffset = 0;
    }
    const get16 = p => view.getUint16(p, little);
    const get32 = p => view.getUint32(p, little);
    const pos = base + ifdOffset;
    if (pos + 2 > bytes.length) return [];
    const count = get16(pos);
    if (count > 512 || pos + 2 + count * 12 > bytes.length) return [];
    const result = [];
    for (let i = 0; i < count; i++) {
      const ep = pos + 2 + i * 12;
      const tag = get16(ep), type = get16(ep + 2), n = get32(ep + 4);
      const size = TYPE_SIZE[type];
      if (!size || n > 8192) continue;
      const bytesNeeded = size * n;
      const field = ep + 8;
      const dataPos = bytesNeeded <= 4 ? field : base + get32(field);
      if (dataPos < 0 || dataPos + bytesNeeded > bytes.length) continue;
      let value = '';
      if (type === 2) value = safeAscii(bytes.subarray(dataPos, dataPos + n));
      else if (type === 7 || type === 1) {
        const raw = bytes.subarray(dataPos, dataPos + Math.min(n, 24));
        const txt = safeAscii(raw);
        value = txt.length >= 2 ? txt : Array.from(raw).map(b => b.toString(16).padStart(2, '0')).join(' ');
      } else {
        const values = [];
        for (let j = 0; j < Math.min(n, 8); j++) {
          const q = dataPos + j * size;
          if (type === 3) values.push(get16(q));
          else if (type === 4) values.push(get32(q));
          else if (type === 8) values.push(view.getInt16(q, little));
          else if (type === 9) values.push(view.getInt32(q, little));
          else if (type === 5 || type === 10) {
            const numerator = type === 5 ? get32(q) : view.getInt32(q, little);
            const denominator = type === 5 ? get32(q + 4) : view.getInt32(q + 4, little);
            values.push(denominator ? Number((numerator / denominator).toFixed(3)) : 'n/a');
          }
        }
        value = values.join(', ');
      }
      if (value !== '') result.push({ tag, name: NIKON_TAGS[tag] || `MakerNote 0x${tag.toString(16).padStart(4, '0')}`, value });
    }
    return result;
  }

  function findExifApp1(jpegInput) {
    const bytes = asBytes(jpegInput);
    if (bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8) return null;
    let p = 2;
    while (p + 4 <= bytes.length) {
      if (bytes[p] !== 0xff) { p++; continue; }
      while (bytes[p] === 0xff) p++;
      const marker = bytes[p++];
      if (marker === 0xda || marker === 0xd9) break;
      if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) continue;
      if (p + 2 > bytes.length) break;
      const length = (bytes[p] << 8) | bytes[p + 1];
      if (length < 2 || p + length > bytes.length) break;
      const segmentStart = p - 2;
      const segmentEnd = p + length;
      if (marker === 0xe1 && length >= 8 && safeAscii(bytes.subarray(p + 2, p + 8)) === 'Exif') {
        return { bytes: bytes.slice(segmentStart, segmentEnd), payloadOffset: p + 8, segmentStart, segmentEnd };
      }
      p += length;
    }
    return null;
  }

  function parseJpegMetadata(jpegInput) {
    const bytes = asBytes(jpegInput);
    const app1 = findExifApp1(bytes);
    if (!app1) return { metadata: [], nikonSettings: [], directories: [], jpegCandidates: [], preview: { bytes, width: 0, height: 0, length: bytes.length, source: 'JPEG file' }, exifSegment: null };
    const parsed = parseTiff(bytes, app1.payloadOffset);
    parsed.preview = { bytes, width: 0, height: 0, length: bytes.length, source: 'JPEG file' };
    parsed.exifSegment = app1.segmentStart >= 0 ? bytes.slice(app1.segmentStart, app1.segmentEnd) : null;
    return parsed;
  }

  function injectExif(jpegInput, exifSegmentInput) {
    const jpeg = asBytes(jpegInput);
    if (!exifSegmentInput) return new Uint8Array(jpeg);
    const exif = new Uint8Array(asBytes(exifSegmentInput));
    if (jpeg.length < 2 || jpeg[0] !== 0xff || jpeg[1] !== 0xd8) throw new Error('Export encoder did not return a JPEG image');
    if (exif.length < 10 || exif[0] !== 0xff || exif[1] !== 0xe1) return new Uint8Array(jpeg);
    // APP1 length is limited to 65,535 bytes, including its two length bytes.
    if (exif.length > 65537) return new Uint8Array(jpeg);
    const patched = new Uint8Array(exif);
    try { patchExifOrientationToNormal(patched); } catch (_) { /* keep metadata if orientation cannot be patched */ }
    const out = new Uint8Array(jpeg.length + patched.length);
    out.set(jpeg.subarray(0, 2), 0);
    out.set(patched, 2);
    out.set(jpeg.subarray(2), 2 + patched.length);
    return out;
  }

  function patchExifOrientationToNormal(app1Segment) {
    const bytes = app1Segment;
    if (bytes.length < 20 || bytes[0] !== 0xff || bytes[1] !== 0xe1) return;
    // APP1 marker + length (4 bytes), then "Exif\0\0", then TIFF header.
    const tiffStart = 10;
    const order = String.fromCharCode(bytes[tiffStart], bytes[tiffStart + 1]);
    if (order !== 'II' && order !== 'MM') return;
    const little = order === 'II';
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const u16 = p => view.getUint16(p, little);
    const u32 = p => view.getUint32(p, little);
    if (u16(tiffStart + 2) !== 42) return;
    const first = tiffStart + u32(tiffStart + 4);
    if (first + 2 > bytes.length) return;
    const count = u16(first);
    for (let i = 0; i < count; i++) {
      const ep = first + 2 + i * 12;
      if (ep + 12 > bytes.length) return;
      if (u16(ep) === 0x0112 && u16(ep + 2) === 3 && u32(ep + 4) >= 1) {
        view.setUint16(ep + 8, 1, little);
        return;
      }
    }
  }

  function adjustPixels(imageData, settings) {
    const data = imageData.data;
    const exposure = Math.pow(2, Number(settings.exposure) || 0);
    const brightness = (Number(settings.brightness) || 0) * 0.55;
    const pictureControl = String(settings.pictureControl || 'Standard');
    const picturePresets = { Standard: [0, 0, false], Neutral: [-10, -10, false], Vivid: [12, 18, false], Monochrome: [5, -100, true], Portrait: [-5, -6, false], Landscape: [10, 14, false] };
    const preset = picturePresets[pictureControl] || picturePresets.Standard;
    const contrastRaw = ((Number(settings.contrast) || 0) + preset[0]) * 1.75;
    const contrast = (259 * (contrastRaw + 255)) / (255 * (259 - contrastRaw));
    const highlight = (Number(settings.highlights) || 0) * 0.68;
    const shadow = (Number(settings.shadows) || 0) * 0.68;
    const temp = (Number(settings.temperature) || 0) * 0.58;
    const tint = (Number(settings.tint) || 0) * 0.40;
    const sat = preset[2] ? 0 : 1 + ((Number(settings.saturation) || 0) + preset[1]) / 100;
    for (let i = 0; i < data.length; i += 4) {
      let r = data[i] * exposure + brightness + temp;
      let g = data[i + 1] * exposure + brightness - tint;
      let b = data[i + 2] * exposure + brightness - temp;
      r = contrast * (r - 128) + 128;
      g = contrast * (g - 128) + 128;
      b = contrast * (b - 128) + 128;
      const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      const highWeight = Math.pow(Math.max(0, (lum - 105) / 150), 2);
      const lowWeight = Math.pow(Math.max(0, (150 - lum) / 150), 2);
      const toneDelta = highlight * highWeight + shadow * lowWeight;
      r += toneDelta; g += toneDelta; b += toneDelta;
      const luma = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      r = luma + (r - luma) * sat;
      g = luma + (g - luma) * sat;
      b = luma + (b - luma) * sat;
      data[i] = Math.max(0, Math.min(255, r));
      data[i + 1] = Math.max(0, Math.min(255, g));
      data[i + 2] = Math.max(0, Math.min(255, b));
    }
    return imageData;
  }

  function summarizeForUi(parsed) {
    return {
      make: parsed.make || '', model: parsed.model || '',
      metadata: (parsed.metadata || []).slice(),
      nikonSettings: (parsed.nikonSettings || []).slice(),
      previewSource: parsed.preview ? parsed.preview.source : '',
      previewWidth: parsed.preview ? parsed.preview.width : 0,
      previewHeight: parsed.preview ? parsed.preview.height : 0,
      warnings: (parsed.warnings || []).slice()
    };
  }

  const api = { parseTiff, parseNikonMakerNote, parseJpegMetadata, findExifApp1, injectExif, summarizeForUi, adjustPixels, asBytes };
  root.OpenFotoTouchCore = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
