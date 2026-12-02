(function(root) {
  'use strict';
  function analyze(data) {
    const bins=new Uint32Array(256);let count=0,shadows=0,highlights=0;
    for(let i=0;i<data.length;i+=4) {
      if(!data[i+3])continue;
      const r=data[i],g=data[i+1],b=data[i+2];
      bins[Math.round(.2126*r+.7152*g+.0722*b)]++;count++;
      if(r===0&&g===0&&b===0)shadows++;
      if(r===255||g===255||b===255)highlights++;
    }
    return {bins,count,shadows,highlights};
  }
  function overlay(data,shadows,highlights) {
    for(let i=0;i<data.length;i+=4) {
      if(!data[i+3])continue;
      const r=data[i],g=data[i+1],b=data[i+2];
      if(highlights&&(r===255||g===255||b===255)) {data[i]=255;data[i+1]=40;data[i+2]=70;}
      else if(shadows&&r===0&&g===0&&b===0) {data[i]=30;data[i+1]=120;data[i+2]=255;}
    }
    return data;
  }
  function plot(canvas,result) {
    const ctx=canvas.getContext('2d'),w=canvas.width,h=canvas.height;
    ctx.fillStyle='#0c1013';ctx.fillRect(0,0,w,h);
    ctx.strokeStyle='#2a353e';ctx.lineWidth=1;
    for(let i=1;i<4;i++){ctx.beginPath();ctx.moveTo(w*i/4,0);ctx.lineTo(w*i/4,h);ctx.stroke();}
    const max=Math.max(1,...result.bins);ctx.fillStyle='#e1ad62';
    for(let i=0;i<256;i++){const bar=result.bins[i]/max*(h-4);ctx.fillRect(i*w/256,h-bar,Math.max(1,w/256),bar);}
  }
  root.OpenFotoAnalysis={analyze,overlay,plot};
  if(typeof module!=='undefined')module.exports=root.OpenFotoAnalysis;
})(typeof window!=='undefined'?window:globalThis);
