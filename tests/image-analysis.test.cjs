const test=require('node:test');
const assert=require('node:assert/strict');
const analysis=require('../image-analysis.js');
test('histogram counts luminance and clipping without including transparent padding',()=>{
  const pixels=new Uint8ClampedArray([0,0,0,255, 255,255,255,255, 255,0,0,255, 128,128,128,255, 0,0,0,0]);
  const original=pixels.slice();const result=analysis.analyze(pixels);
  assert.equal(result.count,4);assert.equal(result.shadows,1);assert.equal(result.highlights,2);
  assert.equal(result.bins[0],1);assert.equal(result.bins[255],1);assert.equal(result.bins[54],1);assert.equal(result.bins[128],1);
  assert.deepEqual(pixels,original);
});
test('warnings independently color clipped pixels and preserve alpha and normal tones',()=>{
  const original=new Uint8ClampedArray([0,0,0,255, 255,100,10,255, 40,50,60,255, 0,0,0,0]);
  const shadow=analysis.overlay(original.slice(),true,false);
  assert.deepEqual([...shadow.slice(0,4)],[30,120,255,255]);
  assert.deepEqual(shadow.slice(4),original.slice(4));
  const highlight=analysis.overlay(original.slice(),false,true);
  assert.deepEqual(highlight.slice(0,4),original.slice(0,4));
  assert.deepEqual([...highlight.slice(4,8)],[255,40,70,255]);
  assert.deepEqual(highlight.slice(8),original.slice(8));
  assert.deepEqual(analysis.overlay(original.slice(),false,false),original);
});
