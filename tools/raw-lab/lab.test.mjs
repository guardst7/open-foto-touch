import test from 'node:test';
import assert from 'node:assert/strict';
import { pictureControl, assessPair } from './pair-metadata.mjs';
import { comparePixels, sourceRect } from './comparison.mjs';
import { nikonTiffToPng, pngCrc32 } from './nikon-tiff.mjs';
import { inflateSync } from 'node:zlib';

test('version-scoped Picture Control inspection preserves Nikon settings and rejects unknown layouts', () => {
  const bytes = new Uint8Array(58); bytes.set(new TextEncoder().encode('0100VIVID'));
  bytes.fill(128, 49, 55); bytes[50] = 132;
  const pc = pictureControl(bytes);
  assert.equal(pc.name, 'VIVID'); assert.equal(pc.sharpness.value, 4); assert.equal(pc.contrast.value, 0);
  bytes[0] = 48; bytes[1] = 51; assert.equal(pictureControl(bytes).supportedLayout, false);
  assert.equal(pictureControl(bytes.subarray(0, 12)).supportedLayout, false);
});

test('reference eligibility rejects wrong capture, editor evidence, ambiguous software and non-sRGB', () => {
  const raw = { model: 'D5100', fields: Object.fromEntries(['Date taken', 'Exposure', 'Aperture', 'ISO', 'Focal length'].map(k => [k, 'same'])), software: 'Ver.1.01', settings: { colorSpace: 1, pictureControl: { name: 'VIVID' } } };
  const jpeg = structuredClone(raw), bytes = new Uint8Array(0);
  assert.equal(assessPair(raw, jpeg, bytes).eligible, true);
  jpeg.fields['Date taken'] = 'different'; assert.equal(assessPair(raw, jpeg, bytes).eligible, false);
  jpeg.fields['Date taken'] = 'same'; jpeg.software = 'Adobe Photoshop'; assert.equal(assessPair(raw, jpeg, bytes).eligible, false);
  jpeg.software = 'Ver.1.01'; jpeg.settings.colorSpace = 2; assert.equal(assessPair(raw, jpeg, bytes).eligible, false);
  jpeg.settings.colorSpace = 1; assert.equal(assessPair(raw, jpeg, new TextEncoder().encode('xmpMM:History')).eligible, false);
});

test('difference metrics retain brightness errors and identify added clipping without fitting', () => {
  const reference = Uint8ClampedArray.from([20, 20, 20, 255, 240, 240, 240, 255]);
  const candidate = Uint8ClampedArray.from([40, 40, 40, 255, 255, 255, 255, 255]);
  const same = comparePixels(reference, reference); assert.equal(same.meanAbsoluteRGB, 0);
  const changed = comparePixels(reference, candidate); assert.equal(changed.meanAbsoluteRGB, 17.5);
  assert(Math.abs(changed.meanLumaDifference - 17.5) < 1e-10); assert.equal(changed.candidateClippedPercent, 50);
  assert.equal(changed.referenceBrightRegion.pixels, 1); assert.equal(changed.referenceDarkRegion.pixels, 1);
  assert.throws(() => comparePixels(reference, candidate.subarray(0, 4)));
});

test('100 percent viewport uses source pixels and stays within the shared image bounds', () => {
  assert.deepEqual(sourceRect(4928, 3264, 400, 600, 1, { x: .5, y: .5 }), { x: 2264, y: 1332, width: 400, height: 600 });
  assert.deepEqual(sourceRect(4928, 3264, 400, 600, 1, { x: 1, y: 1 }), { x: 4528, y: 2664, width: 400, height: 600 });
  const fit = sourceRect(4928, 3264, 400, 600, .05, { x: 0, y: 0 }); assert.equal(fit.width, 4928); assert.equal(fit.height, 3264);
});

function rgb16Tiff(little = true, compression = 1) {
  const count = 13, bits = 8 + 2 + count * 12 + 4, profile = bits + 6, pixels = profile + 132;
  const b = Buffer.alloc(pixels + 12), w16 = (v, p) => little ? b.writeUInt16LE(v, p) : b.writeUInt16BE(v, p), w32 = (v, p) => little ? b.writeUInt32LE(v, p) : b.writeUInt32BE(v, p);
  b.write(little ? 'II' : 'MM'); w16(42, 2); w32(8, 4); w16(count, 8);
  const entries = [[256,4,1,2],[257,4,1,1],[258,3,3,bits],[259,3,1,compression],[262,3,1,2],[273,4,1,pixels],[274,3,1,1],[277,3,1,3],[278,4,1,1],[279,4,1,12],[284,3,1,1],[339,3,1,1],[34675,7,132,profile]];
  entries.forEach(([tag,type,n,value],i) => { const p = 10 + i * 12; w16(tag,p); w16(type,p+2); w32(n,p+4); if (type === 3 && n === 1) w16(value,p+8); else w32(value,p+8); });
  [0,2,4].forEach(offset=>w16(16,bits+offset));
  b.writeUInt32BE(132,profile); b.write('RGB ',profile+16); b.write('acsp',profile+36);
  [0,256,65535,128,32768,0].forEach((value,i)=>w16(value,pixels+i*2));
  return b;
}

test('Nikon TIFF import preserves RGB16 samples and ICC bytes for both TIFF byte orders', () => {
  assert.equal(pngCrc32(Buffer.from('123456789')), 0xcbf43926);
  for (const little of [true, false]) {
    const result = nikonTiffToPng(rgb16Tiff(little)), chunks = new Map();
    for (let p = 8; p < result.png.length;) {
      const n = result.png.readUInt32BE(p), type = result.png.toString('ascii',p+4,p+8), data = result.png.subarray(p+8,p+8+n);
      assert.equal(result.png.readUInt32BE(p+8+n),pngCrc32(result.png.subarray(p+4,p+8+n)));
      chunks.set(type,data); p += n+12;
    }
    assert.equal(chunks.get('IHDR')[8],16);
    const scanline = inflateSync(chunks.get('IDAT')); assert.equal(scanline[0],0);
    assert.deepEqual(Array.from({length:6},(_,i)=>scanline.readUInt16BE(1+i*2)),[0,256,65535,128,32768,0]);
    const icc = chunks.get('iCCP'); assert.deepEqual(inflateSync(icc.subarray(icc.indexOf(0)+2)),result.profile);
  }
});

test('Nikon TIFF import refuses compressed and truncated exports', () => {
  assert.throws(()=>nikonTiffToPng(rgb16Tiff(true,5)),/uncompressed/);
  assert.throws(()=>nikonTiffToPng(rgb16Tiff().subarray(0,-1)),/Truncated/);
});
