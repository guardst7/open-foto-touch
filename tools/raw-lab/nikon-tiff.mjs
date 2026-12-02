import { deflateSync } from 'node:zlib';
import Core from '../../core.js';

const crcTable = Uint32Array.from({ length: 256 }, (_, byte) => {
  let value = byte;
  for (let bit = 0; bit < 8; bit++) value = (value >>> 1) ^ ((value & 1) ? 0xedb88320 : 0);
  return value >>> 0;
});

// PNG CRC-32 without requiring the Node 22+ zlib.crc32 API.
export function pngCrc32(bytes) {
  let value = 0xffffffff;
  for (const byte of bytes) value = crcTable[(value ^ byte) & 255] ^ (value >>> 8);
  return (value ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const tag = Buffer.from(type), header = Buffer.alloc(4), checksum = Buffer.alloc(4);
  header.writeUInt32BE(data.length); checksum.writeUInt32BE(pngCrc32(Buffer.concat([tag, data])));
  return Buffer.concat([header, tag, data, checksum]);
}

// Deliberately narrow importer for the uncompressed, interleaved RGB16 exports
// made by ViewNX in this investigation. No general-purpose TIFF decoder implied.
export function nikonTiffToPng(input) {
  const bytes = Buffer.from(input.buffer, input.byteOffset, input.byteLength), parsed = Core.parseTiff(bytes);
  const first = parsed.directories.find(d => d.label === 'IFD0');
  const e = tag => first?.byTag.get(tag), value = (tag, fallback) => e(tag)?.values[0] ?? fallback;
  const width = value(256), height = value(257), bits = e(258)?.values;
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1 || width * height > 40000000) throw Error('Invalid TIFF dimensions.');
  if (value(259) !== 1 || value(262) !== 2 || value(277) !== 3 || value(284, 1) !== 1 || value(274, 1) !== 1 || value(339, 1) !== 1 || bits?.length !== 3 || bits.some(b => b !== 16)) {
    throw Error('Expected uncompressed unsigned RGB16 TIFF, planar=1, orientation=1.');
  }
  const offsets = e(273)?.values, lengths = e(279)?.values, rows = value(278);
  if (!Number.isInteger(rows) || rows < 1 || !offsets?.length || offsets.length !== lengths?.length || e(273).count !== offsets.length || offsets.length !== Math.ceil(height / rows)) throw Error('Unsupported TIFF strip layout.');
  const rowBytes = width * 6, scanlines = Buffer.alloc(height * (rowBytes + 1));
  for (let strip = 0; strip < offsets.length; strip++) {
    const start = strip * rows, count = Math.min(rows, height - start), needed = count * rowBytes;
    if (!Number.isInteger(offsets[strip]) || offsets[strip] < 0 || lengths[strip] < needed || offsets[strip] + lengths[strip] > bytes.length) throw Error('Truncated TIFF strip.');
    for (let y = 0; y < count; y++) {
      const destination = (start + y) * (rowBytes + 1) + 1;
      bytes.copy(scanlines, destination, offsets[strip] + y * rowBytes, offsets[strip] + (y + 1) * rowBytes);
      if (parsed.littleEndian) scanlines.subarray(destination, destination + rowBytes).swap16();
    }
  }
  const profileEntry = e(34675);
  if (!profileEntry || profileEntry.count < 132 || profileEntry.dataPos + profileEntry.count > bytes.length) throw Error('Missing/truncated embedded ICC profile.');
  const profile = bytes.subarray(profileEntry.dataPos, profileEntry.dataPos + profileEntry.count);
  if (profile.toString('ascii', 36, 40) !== 'acsp' || profile.toString('ascii', 16, 20) !== 'RGB ' || profile.readUInt32BE(0) > profile.length) throw Error('Invalid RGB ICC profile.');
  const header = Buffer.alloc(13); header.writeUInt32BE(width); header.writeUInt32BE(height, 4); header[8] = 16; header[9] = 2;
  const png = Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', header),
    chunk('iCCP', Buffer.concat([Buffer.from('Nikon export\0\0'), deflateSync(profile)])),
    chunk('IDAT', deflateSync(scanlines, { level: 1 })), chunk('IEND', Buffer.alloc(0))]);
  return { png, profile, metadata: { width, height, bits: 16, compression: 'none', orientation: 1,
    software: value(305, ''), profileBytes: profile.length, conversion: 'lossless RGB16 sample repack; ICC retained' } };
}
