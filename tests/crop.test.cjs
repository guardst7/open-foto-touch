const test = require('node:test');
const assert = require('node:assert/strict');
const crop = require('../crop.js');
test('touching the middle of any full-frame edge selects resizing',()=>{
  const c=crop.defaults();
  for(const [p,edge] of [[{x:0,y:.5},{x:-1,y:0}],[{x:1,y:.5},{x:1,y:0}],[{x:.5,y:0},{x:0,y:-1}],[{x:.5,y:1},{x:0,y:1}]]) {
    assert.deepEqual(crop.hitFrame(c,p,360,240),edge);
  }
  assert.deepEqual(crop.hitFrame(c,{x:.5,y:.5},360,240),{x:0,y:0});
});
test('edge drag resizes while preserving the opposite edge',()=>{
  const c=crop.defaults();
  const left=crop.resizeFrame(c,{x:-1,y:0},.2,0,0);
  assert.ok(Math.abs(left.x-.2)<1e-12);
  assert.equal(left.w,.8);assert.equal(left.x+left.w,1);
  const bottom=crop.resizeFrame(c,{x:0,y:1},0,-.25,0);
  assert.equal(bottom.h,.75);assert.equal(bottom.y,0);
});
test('locked aspect ratio survives edge dragging within image bounds',()=>{
  const c={x:.2,y:.2,w:.6,h:.6,angle:0};
  const resized=crop.resizeFrame(c,{x:1,y:0},.8,0,1);
  assert.ok(Math.abs(resized.w/resized.h-1)<1e-12);
  assert.ok(resized.x+resized.w<=1&&resized.y+resized.h<=1);
});
test('crop dimensions follow rotation and normalized frame',()=>{
  const g=crop.geometry({width:4000,height:3000},90,{x:.1,y:.2,w:.5,h:.6});
  assert.equal(g.outputW,1500);assert.equal(g.outputH,2400);
});
test('straightening covers every output corner for landscape and portrait',()=>{
  for(const image of [{width:4000,height:3000},{width:1000,height:5000}])for(const angle of [-15,-3,0,3,15]){
    const g=crop.geometry(image,0,{angle});const a=angle*Math.PI/180;
    for(const x of [-g.width/2,g.width/2])for(const y of [-g.height/2,g.height/2]){
      assert.ok(Math.abs((x*Math.cos(a)+y*Math.sin(a))/g.cover)<=image.width/2+1e-8);
      assert.ok(Math.abs((-x*Math.sin(a)+y*Math.cos(a))/g.cover)<=image.height/2+1e-8);
    }
  }
});
test('invalid recipe crop values cannot escape the image bounds',()=>{
  assert.deepEqual(crop.normalize({w:NaN}),crop.defaults());
  const c=crop.normalize({x:2,y:-1,w:5,h:-5,angle:100});
  assert.ok(c.x>=0&&c.y>=0&&c.w>0&&c.h>0&&c.x+c.w<=1&&c.y+c.h<=1);
  assert.equal(c.angle,15);
});
