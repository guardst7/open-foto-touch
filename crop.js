(function (root) {
  'use strict';
  const defaults = () => ({ x:0, y:0, w:1, h:1, angle:0 });
  function normalize(value) {
    const c = { ...defaults(), ...value };
    for (const key of Object.keys(c)) c[key] = Number(c[key]);
    if (![c.x,c.y,c.w,c.h,c.angle].every(Number.isFinite)) return defaults();
    c.x = Math.max(0, Math.min(.95, c.x)); c.y = Math.max(0, Math.min(.95, c.y));
    c.w = Math.max(.05, Math.min(1-c.x, c.w)); c.h = Math.max(.05, Math.min(1-c.y, c.h));
    c.angle = Math.max(-15, Math.min(15,c.angle));
    return c;
  }
  function geometry(image, rotation, value) {
    const c = normalize(value), quarter = rotation % 180 !== 0;
    const width = quarter ? image.height : image.width, height = quarter ? image.width : image.height;
    const a = Math.abs(c.angle * Math.PI / 180);
    // Enlarge around the centre so straightening never reveals empty corners.
    const cover = Math.max(Math.cos(a) + height/width*Math.sin(a), Math.cos(a) + width/height*Math.sin(a));
    return { width, height, cover, crop:c, outputW:width*c.w, outputH:height*c.h };
  }
  function draw(ctx,image,rotation,value) {
    const g = geometry(image,rotation,value), c=g.crop;
    ctx.save();
    ctx.translate(-g.width*(c.x+c.w/2), -g.height*(c.y+c.h/2));
    ctx.translate(g.width/2,g.height/2);
    ctx.rotate((rotation+c.angle)*Math.PI/180);
    ctx.scale(g.cover,g.cover);
    ctx.drawImage(image,-image.width/2,-image.height/2);
    ctx.restore();
  }
  root.OpenFotoCrop = { defaults, normalize, geometry, draw };
  root.OpenFotoCrop.open = function(image,rotation,current,onApply) {
    const dialog = document.createElement('dialog');
    dialog.className = 'crop-dialog';
    dialog.setAttribute('aria-label','Crop and straighten');
    dialog.innerHTML = `<h2>Crop &amp; straighten</h2><p>Drag a corner to resize the frame. Drag inside it to move it. Sliders also resize the crop.</p>
      <div class="crop-preview"><canvas aria-label="Crop preview"></canvas></div>
      <div class="crop-controls"><label>Aspect ratio <select><option value="0">Free</option><option value="original">Original</option><option value="1">Square</option><option value="1.333333333">4:3</option><option value="0.8">4:5</option><option value="1.777777778">16:9</option></select></label>
      <label>Straighten <output>0°</output><input type="range" min="-15" max="15" step="0.1" aria-label="Straighten angle"></label>
      <label>Crop width <input type="range" min="5" max="100" aria-label="Crop width"></label><label>Crop height <input type="range" min="5" max="100" aria-label="Crop height"></label></div>
      <div class="crop-actions"><button type="button" class="btn" data-action="reset">Reset crop</button><button type="button" class="btn" data-action="cancel">Cancel</button><button type="button" class="btn primary" data-action="apply">Apply</button></div>`;
    document.body.append(dialog);
    const canvas = dialog.querySelector('canvas'), ctx=canvas.getContext('2d');
    const select=dialog.querySelector('select'), inputs=dialog.querySelectorAll('input');
    let draft=normalize(current), gesture=null;
    const base=geometry(image,rotation,defaults());
    canvas.width=Math.max(1,Math.round(base.width*Math.min(1,1000/base.width,700/base.height)));
    canvas.height=Math.max(1,Math.round(canvas.width*base.height/base.width));
    function ratio() { return select.value==='original' ? base.width/base.height : Number(select.value); }
    function constrain(c) {
      c=normalize(c); const r=ratio();
      if(r) {
        c.h=c.w*base.width/(r*base.height);
        if(c.h>1-c.y) { c.h=1-c.y; c.w=c.h*r*base.height/base.width; }
      }
      return normalize(c);
    }
    function paint() {
      ctx.clearRect(0,0,canvas.width,canvas.height);
      ctx.save(); ctx.translate(canvas.width/2,canvas.height/2); ctx.scale(canvas.width/base.width,canvas.height/base.height);
      draw(ctx,image,rotation,{...defaults(),angle:draft.angle}); ctx.restore();
      const x=draft.x*canvas.width,y=draft.y*canvas.height,w=draft.w*canvas.width,h=draft.h*canvas.height;
      ctx.fillStyle='#0009'; ctx.beginPath();ctx.rect(0,0,canvas.width,canvas.height);ctx.rect(x,y,w,h);ctx.fill('evenodd');
      ctx.strokeStyle='white';ctx.lineWidth=2;ctx.strokeRect(x,y,w,h);
      ctx.fillStyle='white';for(const px of [x,x+w])for(const py of [y,y+h])ctx.fillRect(px-6,py-6,12,12);
      ctx.lineWidth=1;ctx.beginPath();
      for(let i=1;i<3;i++){ctx.moveTo(x+w*i/3,y);ctx.lineTo(x+w*i/3,y+h);ctx.moveTo(x,y+h*i/3);ctx.lineTo(x+w,y+h*i/3);}ctx.stroke();
      inputs[0].value=draft.angle; inputs[1].value=Math.round(draft.w*100);inputs[2].value=Math.round(draft.h*100);
      inputs[2].disabled=!!ratio();dialog.querySelector('output').textContent=`${draft.angle.toFixed(1)}°`;
    }
    function point(event) {const r=canvas.getBoundingClientRect(); return {x:Math.max(0,Math.min(1,(event.clientX-r.left)/r.width)),y:Math.max(0,Math.min(1,(event.clientY-r.top)/r.height))};}
    canvas.addEventListener('pointerdown',event=>{
      if(gesture) return; const p=point(event);
      const rect=canvas.getBoundingClientRect();
      const cornerX=Math.abs(p.x-draft.x)<24/rect.width ? draft.x : Math.abs(p.x-draft.x-draft.w)<24/rect.width ? draft.x+draft.w : null;
      const cornerY=Math.abs(p.y-draft.y)<24/rect.height ? draft.y : Math.abs(p.y-draft.y-draft.h)<24/rect.height ? draft.y+draft.h : null;
      const corner=cornerX!==null&&cornerY!==null;
      gesture={...p,c:{...draft},move:!corner&&p.x>draft.x&&p.x<draft.x+draft.w&&p.y>draft.y&&p.y<draft.y+draft.h};
      if(corner){gesture.x=cornerX===draft.x?draft.x+draft.w:draft.x;gesture.y=cornerY===draft.y?draft.y+draft.h:draft.y;}
      canvas.setPointerCapture(event.pointerId);
    });
    canvas.addEventListener('pointermove',event=>{
      if(!gesture) return; const p=point(event),g=gesture;
      if(g.move) draft={...draft,x:Math.max(0,Math.min(1-draft.w,g.c.x+p.x-g.x)),y:Math.max(0,Math.min(1-draft.h,g.c.y+p.y-g.y))};
      else draft=constrain({...draft,x:Math.min(g.x,p.x),y:Math.min(g.y,p.y),w:Math.max(.05,Math.abs(p.x-g.x)),h:Math.max(.05,Math.abs(p.y-g.y))});
      paint();
    });
    ['pointerup','pointercancel','lostpointercapture'].forEach(name=>canvas.addEventListener(name,()=>{gesture=null;}));
    select.addEventListener('change',()=>{draft=constrain(draft);paint();});
    inputs[0].addEventListener('input',()=>{draft.angle=Number(inputs[0].value);paint();});
    inputs[1].addEventListener('input',()=>{draft=constrain({...draft,w:Number(inputs[1].value)/100});paint();});
    inputs[2].addEventListener('input',()=>{draft=constrain({...draft,h:Number(inputs[2].value)/100});paint();});
    dialog.querySelector('[data-action="reset"]').onclick=()=>{draft=defaults();select.value='0';paint();};
    dialog.querySelector('[data-action="cancel"]').onclick=()=>dialog.close();
    dialog.querySelector('[data-action="apply"]').onclick=()=>{onApply(normalize(draft));dialog.close();};
    const scrollX=window.scrollX, scrollY=window.scrollY;
    const bodyStyle=document.body.style.cssText;
    const page=document.documentElement;
    const wasLocked=page.classList.contains('crop-modal-open');
    function unlockPage() {
      document.body.style.cssText=bodyStyle;
      if(!wasLocked) page.classList.remove('crop-modal-open');
      window.scrollTo(scrollX,scrollY);
      dialog.remove();
    }
    // Fixed body prevents mobile browsers from scrolling the document under a modal.
    page.classList.add('crop-modal-open');
    Object.assign(document.body.style,{position:'fixed',top:`${-scrollY}px`,left:`${-scrollX}px`,width:'100%',overflow:'hidden'});
    dialog.querySelector('.crop-preview').addEventListener('touchmove',event=>event.preventDefault(),{passive:false});
    dialog.addEventListener('close',unlockPage,{once:true});
    try { dialog.showModal(); paint(); } catch(error) { unlockPage(); throw error; }
  };
  if (typeof module !== 'undefined') module.exports = root.OpenFotoCrop;
})(typeof window !== 'undefined' ? window : globalThis);
