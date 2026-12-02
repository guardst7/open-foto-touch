import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { decodeCustomToneParameters, createCustomToneCurve } from './custom-tone.mjs';

test('standalone scalar normalization agrees with all isolated Nikon oracle cases', () => {
  const report = JSON.parse(fs.readFileSync(new URL('./fixtures/tone-normalization.json', import.meta.url)));
  assert.equal(report.cases.length, 126);
  for (const sample of report.cases) {
    const payload = new Uint8Array(578); payload.set(sample.input, 2);
    const result = decodeCustomToneParameters(payload);
    assert.deepEqual(result.inputRange, sample.inputRange);
    assert.deepEqual(result.outputRange, sample.outputRange);
    assert.equal(result.gamma, sample.gamma);
  }
});

test('control points are decoded without consuming the reserved or cached-table regions', () => {
  const payload = new Uint8Array(578); payload.set([0, 0, 0, 255, 0, 255, 1, 50, 2, 0, 20, 255, 230]);
  const first = decodeCustomToneParameters(payload);
  assert.deepEqual(first.controlPoints, [[0, 20/255], [1, 230/255]]);
  payload.fill(255, 49);
  assert.deepEqual(decodeCustomToneParameters(payload), first);
});

test('unsupported lengths and control-point counts are rejected', () => {
  assert.throws(() => decodeCustomToneParameters(new Uint8Array(577)), /578/);
  assert.throws(() => decodeCustomToneParameters(new Uint8Array(579)), /578/);
  const payload = new Uint8Array(578); payload[8] = 21;
  assert.throws(() => decodeCustomToneParameters(payload), /20/);
});

test('curve response agrees with Nikon across boundary, development and held-out synthetic curves', () => {
  const report = JSON.parse(fs.readFileSync(new URL('./fixtures/curve-response.json', import.meta.url)));
  assert.equal(report.cases.length, 76);
  let evaluations = 0, maximumError = 0;
  for (const sample of report.cases) {
    const payload = new Uint8Array(578); payload.set(sample.parameters, 2); payload[8] = sample.controlPoints.length;
    sample.controlPoints.forEach((point, i) => payload.set(point, 9 + i * 2));
    const curve = createCustomToneCurve(payload);
    assert.deepEqual(curve.points, sample.normalizedPointsAndTangents.map(([x, y]) => [x, y]));
    sample.inputs.forEach((x, i) => {
      const actual = curve.evaluateNormalized(x), expected = sample.values[i];
      maximumError = Math.max(maximumError, Math.abs(actual - expected)); evaluations++;
      assert.ok(Math.abs(actual - expected) < 1e-12, sample.name + ' at ' + x);
      assert.equal(Math.round(actual * 255), Math.round(expected * 255));
      assert.equal(Math.round(actual * 65535), Math.round(expected * 65535));
    });
  }
  assert.equal(evaluations, 4474);
  console.log(JSON.stringify({ evaluations, maximumError }));
});

test('curve evaluation requires two distinct points and rejects nonfinite input', () => {
  const payload = new Uint8Array(578); payload.set([0,255,0,255,1,0], 2);
  assert.throws(() => createCustomToneCurve(payload), /two distinct/);
  payload[8] = 2; payload.set([128,0,128,255], 9);
  assert.throws(() => createCustomToneCurve(payload), /two distinct/);
  payload.set([0,0,255,255], 9);
  const curve = createCustomToneCurve(payload);
  assert.equal(curve.evaluateNormalized(0.5), 0.5);
  for (const input of [NaN, Infinity, -Infinity]) assert.throws(() => curve.evaluateNormalized(input), /finite/);
});
