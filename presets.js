(function(root){
  'use strict';
  const KEY='open-foto-touch:custom-presets:v1';
  function create(storage,defaults,limits) {
    function settings(input) {
      const output={...defaults};
      for(const key of Object.keys(defaults)) {
        if(key==='pictureControl') {if(['Standard','Neutral','Vivid','Monochrome','Portrait','Landscape'].includes(input?.[key]))output[key]=input[key];}
        else if(typeof input?.[key]==='number'&&Number.isFinite(input[key])) {
          const [min,max]=limits[key];output[key]=Math.max(min,Math.min(max,input[key]));
        }
      }
      return output;
    }
    function name(value) {
      const valueName=String(value||'').trim();
      if(!valueName||valueName.length>40)throw new Error('Enter a preset name between 1 and 40 characters.');
      return valueName;
    }
    function list() {
      const raw=storage.getItem(KEY);if(!raw)return [];
      let saved;try{saved=JSON.parse(raw);}catch(_){throw new Error('Saved presets could not be read. Existing data has been kept.');}
      if(saved?.version!==1||!Array.isArray(saved.presets)||saved.presets.length>50)throw new Error('Saved preset data is not supported. Existing data has been kept.');
      const ids=new Set();
      return saved.presets.map(item=>{
        if(!item||typeof item.id!=='string'||!item.id||ids.has(item.id)||typeof item.name!=='string'||!item.settings||typeof item.settings!=='object')throw new Error('Saved presets could not be read. Existing data has been kept.');
        ids.add(item.id);return {id:item.id,name:name(item.name),settings:settings(item.settings)};
      });
    }
    function write(items){storage.setItem(KEY,JSON.stringify({version:1,presets:items}));return items;}
    function unique(items,value,exclude){const n=name(value);if(items.some(p=>p.id!==exclude&&p.name.toLowerCase()===n.toLowerCase()))throw new Error('A preset with that name already exists. Choose another name.');return n;}
    return {
      list,
      save(value,input){const items=list(),n=unique(items,value);if(items.length>=50)throw new Error('You can save up to 50 presets. Delete one before adding another.');const id=root.crypto.randomUUID();write([...items,{id,name:n,settings:settings(input)}]);return id;},
      rename(id,value){const items=list(),item=items.find(p=>p.id===id);if(!item)throw new Error('Select an existing preset.');item.name=unique(items,value,id);write(items);},
      remove(id){const items=list();if(!items.some(p=>p.id===id))throw new Error('Select an existing preset.');write(items.filter(p=>p.id!==id));}
    };
  }
  root.OpenFotoPresets={create,KEY};if(typeof module!=='undefined')module.exports=root.OpenFotoPresets;
})(typeof window!=='undefined'?window:globalThis);
