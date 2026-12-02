import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { stockProfileIndex, renderFamilyIndex, identifyStockProfile } from './builtin-picture-control.mjs';
const oracle = JSON.parse(fs.readFileSync(new URL('./fixtures/profile-dispatch.json',import.meta.url)));
const digest = values => createHash('sha256').update(values).digest('hex');

test('render dispatch agrees for every 16-bit ID across all 19 tested native modes', () => {
  assert.equal(oracle.dispatch.length,19);
  for (const entry of oracle.dispatch) {
    const actual = Uint8Array.from({ length:65536 },(_,id)=>renderFamilyIndex(entry.mode,id)+1);
    assert.equal(digest(actual),entry.sha256,'mode '+entry.mode);
  }
});

test('stock dispatch agrees for every 16-bit ID in both legacy layouts', () => {
  for (const entry of oracle.stockIndex) {
    const actual=Uint8Array.from({ length:65536 },(_,id)=>stockProfileIndex(id,entry.kind));
    assert.equal(digest(actual),entry.sha256,'layout '+entry.kind);
  }
});

test('known profile names and sharpness agree with native default initialization', () => {
  assert.equal(oracle.defaults.length,20);
  for (const entry of oracle.defaults) {
    const profile=identifyStockProfile(entry.id,entry.kind);
    assert.equal(profile.stockIndex,entry.index);
    assert.equal(profile.storedDefaultName,entry.name);
    assert.equal(profile.defaultSharpness,entry.scalars[3]);
    assert.equal(profile.pixelProcessingImplemented,false);
  }
});

test('strict profile identification preserves unknown state and rejects unsupported layouts', () => {
  assert.equal(identifyStockProfile(999,1),null);
  assert.equal(stockProfileIndex(999,1),0);
  assert.equal(renderFamilyIndex(4,999),2);
  assert.equal(renderFamilyIndex(9,999),-1);
  assert.throws(()=>identifyStockProfile(195,3),/Unsupported/);
  for (const id of [-1,65536,1.5,NaN]) assert.throws(()=>identifyStockProfile(id,1),/16-bit/);
});
