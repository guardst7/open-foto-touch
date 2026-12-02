import Core from '../../core.js';

const text = bytes => new TextDecoder().decode(bytes).split('\0')[0].trim();
const entry = (parsed, tag) => parsed.directories.flatMap(d => d.entries).find(e => e.tag === tag);

// Read-only, version-scoped Picture Control inspection. Layout reference:
// https://github.com/exiftool/exiftool/blob/master/lib/Image/ExifTool/Nikon.pm
export function pictureControl(bytes) {
  const version = text(bytes.subarray(0, 4));
  if (version !== '0100' || bytes.length < 58) return { version, supportedLayout: false };
  const adjustment = offset => ({ encoded: bytes[offset], value: bytes[offset] >= 0x70 && bytes[offset] <= 0x90 ? bytes[offset] - 128 : null });
  return { version, supportedLayout: true, name: text(bytes.subarray(4, 24)), base: text(bytes.subarray(24, 44)),
    adjustMode: bytes[48], sharpness: adjustment(50), contrast: adjustment(51), brightness: adjustment(52),
    saturation: adjustment(53), hue: adjustment(54) };
}

export function inspect(bytes, jpeg = false) {
  const parsed = jpeg ? Core.parseJpegMetadata(bytes) : Core.parseTiff(bytes, 0);
  const fields = Object.fromEntries(parsed.metadata.map(f => [f.label, f.value]));
  const settings = { whiteBalance: parsed.nikonSettings.find(s => s.tag === 5)?.value,
    colorSpace: entry(parsed, 0xa001)?.values[0] };
  const maker = entry(parsed, 0x927c);
  if (maker) {
    const data = bytes.subarray(maker.dataPos, maker.dataPos + maker.count);
    if (text(data.subarray(0, 5)) === 'Nikon' && data[6] === 2) {
      try {
        const m = Core.parseTiff(data, 10), pc = entry(m, 0x23);
        if (pc) settings.pictureControl = pictureControl(data.subarray(pc.dataPos, pc.dataPos + pc.count));
        settings.activeDLighting = entry(m, 0x22)?.values[0];
        settings.highISONoiseReduction = entry(m, 0xb1)?.values[0];
        settings.noiseReduction = entry(m, 0x95)?.values.join('');
      } catch { settings.makerNoteUnreadable = true; }
    }
  }
  return { model: parsed.model, fields, software: entry(parsed, 0x131)?.values.join('') || '',
    orientation: entry(parsed, 0x112)?.values[0] || 1, settings };
}

export function assessPair(raw, jpeg, jpegBytes) {
  const keys = ['Date taken', 'Exposure', 'Aperture', 'ISO', 'Focal length'];
  const sameCapture = !!raw.model && raw.model === jpeg.model && keys.every(k => raw.fields[k] && raw.fields[k] === jpeg.fields[k]);
  const editor = /adobe|photoshop|lightroom|gimp|darktable|capture\s?one|affinity|open foto|snapseed|luminar|capture\s?nx|viewnx|nx studio/i;
  const editSignals = editor.test(raw.software) || editor.test(jpeg.software) || /xmpMM:History|xmp:CreatorTool/.test(new TextDecoder('latin1').decode(jpegBytes));
  const settingsAgree = JSON.stringify(raw.settings.pictureControl) === JSON.stringify(jpeg.settings.pictureControl);
  const cameraSoftware = /^Ver\.\d+(?:\.\d+)+$/i.test(raw.software) && raw.software === jpeg.software;
  return { sameCapture, editSignals, settingsAgree, cameraSoftware,
    eligible: sameCapture && !editSignals && settingsAgree && cameraSoftware && jpeg.settings.colorSpace === 1 };
}
