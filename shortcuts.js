(function(root){
  'use strict';
  function action(event){
    if(event.altKey||event.isComposing)return null;
    const key=event.key.toLowerCase(),command=event.ctrlKey||event.metaKey;
    if(command){
      if(key==='z')return event.shiftKey?'redo':'undo';
      if(key==='y'&&!event.shiftKey)return 'redo';
      return null;
    }
    if(event.key==='?')return 'help';
    if(key==='b'&&!event.shiftKey)return 'compare';
    if(key==='r')return event.shiftKey?'rotateLeft':'rotateRight';
    if(key==='f'&&!event.shiftKey)return 'fullscreen';
    if(event.key==='+'||event.key==='=')return 'zoomIn';
    if(event.key==='-')return 'zoomOut';
    if(!event.shiftKey&&key==='0')return 'fit';
    if(!event.shiftKey&&key==='1')return 'actual';
    return null;
  }
  root.OpenFotoShortcuts={action};if(typeof module!=='undefined')module.exports=root.OpenFotoShortcuts;
})(typeof window!=='undefined'?window:globalThis);
