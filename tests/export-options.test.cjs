const test=require('node:test');
const assert=require('node:assert/strict');
const options=require('../export-options.js');
test('export sizing fits portrait and landscape without enlargement',()=>{
  assert.deepEqual(options.dimensions(4000,3000,1920),{width:1920,height:1440});
  assert.deepEqual(options.dimensions(3000,4000,1280),{width:960,height:1280});
  assert.deepEqual(options.dimensions(600,400,2560),{width:600,height:400});
  assert.deepEqual(options.dimensions(600,400,0),{width:600,height:400});
  assert.deepEqual(options.dimensions(4000,1,1),{width:1,height:1});
});
test('export filenames produce a safe JPG basename',()=>{
  assert.equal(options.filename('My edited photo.JPEG'),'My edited photo.jpg');
  assert.equal(options.filename(''),'edited-photo.jpg');
  assert.equal(options.filename('../photo?*'), '.._photo__.jpg');
});
