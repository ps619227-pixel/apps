/* Sprite-sheet ranges. Rows and columns are zero-based; partial edge cells are excluded. */
(function(root){
'use strict';
const N={};
const integer=(v,min,max)=>Number.isInteger(v)&&v>=min&&v<=max;
N.frames=(w,h,config)=>{
  const {size,row,col,count}=config||{};
  if(!integer(size,1,128)||!integer(row,0,511)||!integer(col,0,511)||!integer(count,1,16))throw Error('Use a frame size of 1–128 px and 1–16 frames.');
  const columns=Math.floor(w/size),rows=Math.floor(h/size);
  if(!columns||!rows)throw Error('The frame size is larger than this sheet.');
  if(row>=rows||col>=columns)throw Error(`Choose row 0–${rows-1} and column 0–${columns-1}.`);
  const start=row*columns+col,available=columns*rows-start;
  if(count>available)throw Error(`Only ${available} complete frame${available===1?'':'s'} remain from this cell.`);
  return Array.from({length:count},(_,i)=>{const index=start+i;return{x:index%columns*size,y:Math.floor(index/columns)*size,w:size,h:size,row:Math.floor(index/columns),col:index%columns}});
};
N.validate=(a,w,h)=>{
  if(!a||typeof a.id!=='string'||!a.id||a.id.length>100||typeof a.name!=='string'||!a.name.trim()||a.name.length>60||!integer(a.fps,1,60))throw Error('Invalid animation sequence.');
  N.frames(w,h,a);
  return{id:a.id,name:a.name,size:a.size,row:a.row,col:a.col,count:a.count,fps:a.fps};
};
N.validateList=(list,w,h)=>{
  if(!Array.isArray(list)||list.length>32)throw Error('A project supports up to 32 animation sequences.');
  const result=list.map(a=>N.validate(a,w,h));
  if(new Set(result.map(a=>a.id)).size!==result.length)throw Error('Duplicate animation sequence IDs.');
  return result;
};
// Absolute elapsed time avoids accumulated timer drift, including after a tab is suspended.
N.frameAt=(elapsed,fps,count)=>Math.floor(Math.max(0,elapsed)*fps/1000)%count;
root.PixelAnimation=N;if(typeof module!=='undefined')module.exports=N;
})(typeof globalThis!=='undefined'?globalThis:this);
