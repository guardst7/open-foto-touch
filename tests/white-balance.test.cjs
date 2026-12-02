const test=require('node:test'),assert=require('node:assert/strict');
const wb=require('../white-balance.js'),crop=require('../crop.js'),core=require('../core.js');
test('neutral picker correction removes warm and green casts using the existing controls',()=>{
  for(const sample of [[160,150,120],[100,135,120]]) {
    const result=wb.correction(...sample,0);
    const pixel={data:new Uint8ClampedArray([...sample,255])};core.adjustPixels(pixel,result);
    assert.ok(Math.max(...pixel.data.slice(0,3))-Math.min(...pixel.data.slice(0,3))<=1);
  }
  assert.throws(()=>wb.correction(255,240,240,0),/Choose/);
  assert.throws(()=>wb.correction(10,12,10,0),/Choose/);
  assert.equal(wb.correction(200,100,30,0).limited,true);
});
test('picker maps display points through crop, straighten, pan, zoom and quarter rotation',()=>{
  const image={width:4000,height:3000},view={zoom:2,panX:30,panY:-20};
  for(const rotation of [0,90,180,270]) {
    const g=crop.geometry(image,rotation,{x:.1,y:.15,w:.7,h:.6,angle:7});
    const m={width:800,height:600,imageW:g.outputW,imageH:g.outputH,fitScale:Math.min(800/g.outputW,600/g.outputH)};
    const x=410,y=280,source=wb.sourcePoint(x,y,m,view,image,g,rotation);
    assert.ok(source);
    const a=(rotation+7)*Math.PI/180,dx=(source.x-image.width/2)*g.cover,dy=(source.y-image.height/2)*g.cover;
    const rx=dx*Math.cos(a)-dy*Math.sin(a)+g.width/2-g.width*(g.crop.x+g.crop.w/2);
    const ry=dx*Math.sin(a)+dy*Math.cos(a)+g.height/2-g.height*(g.crop.y+g.crop.h/2);
    assert.ok(Math.abs(rx*m.fitScale*view.zoom+m.width/2+view.panX-x)<1e-8);
    assert.ok(Math.abs(ry*m.fitScale*view.zoom+m.height/2+view.panY-y)<1e-8);
  }
  const g=crop.geometry(image,0,{});
  assert.equal(wb.sourcePoint(0,0,{width:800,height:800,imageW:4000,imageH:3000,fitScale:.2},{zoom:1,panX:0,panY:0},image,g,0),null);
});
