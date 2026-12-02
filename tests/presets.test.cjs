const test=require('node:test');const assert=require('node:assert/strict');
const {create,KEY}=require('../presets.js');
const defaults={exposure:0,sharpness:0,pictureControl:'Standard'},limits={exposure:[-3,3],sharpness:[0,100]};
function memory(){const data=new Map();return {getItem:k=>data.get(k)||null,setItem:(k,v)=>data.set(k,v)};}
test('presets survive reload and only store allowed bounded adjustment values',()=>{
  const storage=memory(),store=create(storage,defaults,limits);
  const id=store.save(' Warm ',{exposure:12,sharpness:40,pictureControl:'Vivid',crop:{x:.2},rotation:90});
  const loaded=create(storage,defaults,limits).list();
  assert.equal(loaded[0].id,id);assert.equal(loaded[0].name,'Warm');
  assert.deepEqual(loaded[0].settings,{exposure:3,sharpness:40,pictureControl:'Vivid'});
});
test('rename preserves settings and duplicate names cannot silently overwrite presets',()=>{
  const storage=memory(),store=create(storage,defaults,limits),id=store.save('First',{exposure:1});
  assert.throws(()=>store.save('FIRST',{}),/already exists/);
  store.rename(id,'Second');assert.equal(store.list()[0].name,'Second');assert.equal(store.list()[0].settings.exposure,1);
  store.remove(id);assert.deepEqual(store.list(),[]);
});
test('corrupt or inaccessible storage is reported without replacing existing data',()=>{
  const storage=memory();storage.setItem(KEY,'broken');const store=create(storage,defaults,limits);
  assert.throws(()=>store.save('New',{}),/could not be read/);assert.equal(storage.getItem(KEY),'broken');
  const blocked={getItem:()=>null,setItem:()=>{throw new Error('Storage full');}};
  assert.throws(()=>create(blocked,defaults,limits).save('New',{}),/Storage full/);
});
