(function(root){
  'use strict';
  function sourcePoint(x,y,metrics,view,image,geometry,rotation) {
    const scale=metrics.fitScale*view.zoom;
    const px=(x-metrics.width/2-view.panX)/scale,py=(y-metrics.height/2-view.panY)/scale;
    if(Math.abs(px)>metrics.imageW/2||Math.abs(py)>metrics.imageH/2)return null;
    const c=geometry.crop;
    const qx=px+geometry.width*(c.x+c.w/2)-geometry.width/2;
    const qy=py+geometry.height*(c.y+c.h/2)-geometry.height/2;
    const a=(rotation+c.angle)*Math.PI/180;
    const sx=(qx*Math.cos(a)+qy*Math.sin(a))/geometry.cover+image.width/2;
    const sy=(-qx*Math.sin(a)+qy*Math.cos(a))/geometry.cover+image.height/2;
    return sx>=0&&sy>=0&&sx<image.width&&sy<image.height?{x:sx,y:sy}:null;
  }
  function correction(r,g,b,exposure) {
    if(![r,g,b,exposure].every(Number.isFinite))throw new Error('Could not sample that area. Try another point.');
    if(Math.max(r,g,b)>=250||Math.min(r,g,b)<=5||(r+g+b)/3<20)throw new Error('Choose a brighter neutral area without clipped highlights or deep shadows.');
    const gain=Math.pow(2,exposure);
    const temperature=gain*(b-r)/(2*.58),tint=gain*(g-(r+b)/2)/.40;
    const clamp=n=>Math.round(Math.max(-100,Math.min(100,n)));
    return {temperature:clamp(temperature),tint:clamp(tint),limited:Math.abs(temperature)>100||Math.abs(tint)>100};
  }
  root.OpenFotoWhiteBalance={sourcePoint,correction};if(typeof module!=='undefined')module.exports=root.OpenFotoWhiteBalance;
})(typeof window!=='undefined'?window:globalThis);
