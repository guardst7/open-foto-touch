import test from 'node:test';
import assert from 'node:assert/strict';
import { pictureControl, assessPair } from './pair-metadata.mjs';
import { comparePixels, sourceRect } from './comparison.mjs';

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
