const test=require('node:test'),assert=require('node:assert/strict');
const {action}=require('../shortcuts.js');
test('undo and redo accept Windows and Mac modifiers',()=>{
  assert.equal(action({key:'z',ctrlKey:true}),'undo');
  assert.equal(action({key:'Z',metaKey:true,shiftKey:true}),'redo');
  assert.equal(action({key:'y',ctrlKey:true}),'redo');
});
test('browser/OS commands and IME input do not trigger photo actions',()=>{
  for(const key of ['r','f','b','+','0'])assert.equal(action({key,ctrlKey:true}),null);
  assert.equal(action({key:'r',altKey:true}),null);
  assert.equal(action({key:'b',isComposing:true}),null);
  assert.equal(action({key:'B',shiftKey:true}),null);
  assert.equal(action({key:'r'}),'rotateRight');
  assert.equal(action({key:'R',shiftKey:true}),'rotateLeft');
  assert.equal(action({key:'?',shiftKey:true}),'help');
});
