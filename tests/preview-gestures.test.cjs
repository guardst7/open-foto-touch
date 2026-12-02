const test=require('node:test'),assert=require('node:assert/strict');
const {createTapTracker}=require('../preview-gestures.js');
const event=(time,x=100,y=100,id=1,type='touch')=>({timeStamp:time,clientX:x,clientY:y,pointerId:id,pointerType:type,button:0});
function tap(tracker,time,x=100,type='touch'){tracker.down(event(time,x,100,1,type));return tracker.up(event(time+40,x,100,1,type));}
test('nearby quick touch taps and mouse clicks each toggle once',()=>{
  for(const type of ['touch','mouse']){const t=createTapTracker();assert.equal(tap(t,0,100,type),false);assert.equal(tap(t,140,110,type),true);assert.equal(tap(t,260,100,type),false);}
});
test('drag, long press, distant taps and cancelled pointers are not double taps',()=>{
  const t=createTapTracker();tap(t,0);t.down(event(100));t.move(event(120,130));assert.equal(t.up(event(140,130)),false);
  t.reset();tap(t,0);assert.equal(tap(t,150,200),false);
  t.reset();tap(t,0);t.down(event(150));assert.equal(t.up(event(600)),false);
  t.reset();tap(t,0);t.down(event(100));t.cancel(event(120));assert.equal(t.up(event(140)),false);
});
test('pinch and reset clear tap history without retriggering on capture release',()=>{
  const t=createTapTracker();tap(t,0);t.down(event(100));t.down(event(110,120,120,2));assert.equal(t.up(event(140)),false);assert.equal(t.up(event(150,120,120,2)),false);
  assert.equal(tap(t,200),false);t.cancel(event(250));assert.equal(tap(t,300),true);
  t.reset();assert.equal(tap(t,400),false);
});
