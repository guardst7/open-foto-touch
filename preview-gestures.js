(function(root){
  'use strict';
  function createTapTracker(){
    const active=new Map();let last=null;
    return {
      reset(){active.clear();last=null;},
      down(e){
        if(e.pointerType==='mouse'&&e.button!==0){last=null;return;}
        if(active.size){last=null;for(const p of active.values())p.cancelled=true;}
        active.set(e.pointerId,{x:e.clientX,y:e.clientY,time:e.timeStamp,type:e.pointerType,cancelled:active.size>0});
      },
      move(e){const p=active.get(e.pointerId);if(p&&Math.hypot(e.clientX-p.x,e.clientY-p.y)>10){p.cancelled=true;last=null;}},
      cancel(e){if(active.has(e.pointerId)){active.delete(e.pointerId);last=null;}},
      up(e){
        const p=active.get(e.pointerId);active.delete(e.pointerId);
        if(!p)return false;
        if(p.cancelled||active.size||e.timeStamp-p.time>300||Math.hypot(e.clientX-p.x,e.clientY-p.y)>10){last=null;return false;}
        const tap={x:e.clientX,y:e.clientY,time:e.timeStamp,type:p.type};
        const double=last&&tap.type===last.type&&tap.time-last.time<=350&&Math.hypot(tap.x-last.x,tap.y-last.y)<=24;
        last=double?null:tap;return !!double;
      }
    };
  }
  root.OpenFotoGestures={createTapTracker};if(typeof module!=='undefined')module.exports=root.OpenFotoGestures;
})(typeof window!=='undefined'?window:globalThis);
