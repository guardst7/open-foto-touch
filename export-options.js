(function(root) {
  'use strict';
  function dimensions(width,height,longEdge) {
    const limit=Number(longEdge);
    const scale=Number.isFinite(limit)&&limit>0 ? Math.min(1,limit/Math.max(width,height)) : 1;
    return {width:Math.max(1,Math.round(width*scale)),height:Math.max(1,Math.round(height*scale))};
  }
  function filename(value) {
    const stem=String(value||'').replace(/[<>:"/\\|?*\u0000-\u001f]/g,'_').replace(/\.(jpe?g)$/i,'').replace(/[. ]+$/g,'').trim().slice(0,160)||'edited-photo';
    return `${stem}.jpg`;
  }
  function open(width,height,name,save) {
    const dialog=document.createElement('dialog');dialog.className='export-dialog';
    dialog.setAttribute('aria-labelledby','exportDialogTitle');
    dialog.innerHTML=`<form><h2 id="exportDialogTitle">Export JPEG</h2>
      <label>Filename<input name="filename" type="text" maxlength="160" required autocomplete="off"></label>
      <label>JPEG quality <output>94%</output><input name="quality" type="range" min="10" max="100" value="94"></label>
      <p>Higher quality produces larger files.</p>
      <label>Image size<select name="size"><option value="0">Full size</option><option value="2560">2560 px long edge</option><option value="1920">1920 px long edge</option><option value="1280">1280 px long edge</option><option value="custom">Custom long edge</option></select></label>
      <label class="custom-export-size" hidden>Long edge (pixels)<input name="edge" type="number" min="1" step="1" inputmode="numeric"></label>
      <p class="export-dimensions" aria-live="polite"></p><p class="export-error" role="alert"></p>
      <div class="crop-actions"><button type="button" class="btn" data-cancel>Cancel</button><button type="submit" class="btn primary">Save JPEG</button></div></form>`;
    document.body.append(dialog);
    const form=dialog.querySelector('form'),fields=form.elements;
    fields.filename.value=filename(name);
    fields.edge.value=Math.round(Math.max(width,height));fields.edge.max=Math.round(Math.max(width,height));
    function size() {return dimensions(width,height,fields.size.value==='custom'?fields.edge.value:fields.size.value);}
    function update() {
      const custom=fields.size.value==='custom';dialog.querySelector('.custom-export-size').hidden=!custom;
      fields.edge.disabled=!custom;fields.edge.required=custom;
      const d=size();dialog.querySelector('.export-dimensions').textContent=`${d.width} × ${d.height} pixels · Aspect ratio preserved · No enlargement`;
      dialog.querySelector('output').textContent=`${fields.quality.value}%`;
    }
    form.addEventListener('input',update);form.addEventListener('change',update);
    let busy=false;
    form.addEventListener('submit',async event=>{
      event.preventDefault();if(busy||!form.reportValidity())return;busy=true;
      const d=size(),options={...d,filename:filename(fields.filename.value),quality:Number(fields.quality.value)/100};
      const buttons=dialog.querySelectorAll('button');buttons.forEach(b=>b.disabled=true);
      dialog.querySelector('.export-error').textContent='Preparing JPEG…';
      try {await save(options);dialog.close();}
      catch(error){dialog.querySelector('.export-error').textContent=error.message||'Export failed. Try a smaller size.';}
      finally {busy=false;buttons.forEach(b=>b.disabled=false);}
    });
    dialog.addEventListener('cancel',event=>{if(busy)event.preventDefault();});
    dialog.querySelector('[data-cancel]').onclick=()=>dialog.close();
    const scrollX=window.scrollX,scrollY=window.scrollY,style=document.body.style.cssText;
    document.documentElement.classList.add('export-modal-open');
    Object.assign(document.body.style,{position:'fixed',top:`${-scrollY}px`,left:`${-scrollX}px`,width:'100%',overflow:'hidden'});
    const cleanup=()=>{document.body.style.cssText=style;document.documentElement.classList.remove('export-modal-open');window.scrollTo(scrollX,scrollY);dialog.remove();};
    dialog.addEventListener('close',cleanup,{once:true});
    try{dialog.showModal();update();}catch(error){cleanup();throw error;}
  }
  root.OpenFotoExport={dimensions,filename,open};
  if(typeof module!=='undefined')module.exports=root.OpenFotoExport;
})(typeof window!=='undefined'?window:globalThis);
