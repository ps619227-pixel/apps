const assert=require('node:assert/strict');
const N=require('../animation.js');
const C=require('../core.js');
const config={id:'walk',name:'Walk',size:16,row:0,col:0,count:4,fps:8};
assert.deepEqual(N.frames(128,128,config).map(f=>[f.x,f.y]),[[0,0],[16,0],[32,0],[48,0]]);
// Starting near the right edge wraps to the next row, rather than overflowing horizontally.
assert.deepEqual(N.frames(128,128,{...config,col:6}).map(f=>[f.row,f.col]),[[0,6],[0,7],[1,0],[1,1]]);
assert.deepEqual(N.frames(128,128,{...config,row:1,col:7,count:2}).map(f=>[f.x,f.y]),[[112,16],[0,32]]);
// Partial cells are excluded from indexing; unsupported ranges must not be truncated silently.
assert.deepEqual(N.frames(35,33,{...config,col:1,count:3}).map(f=>[f.x,f.y]),[[16,0],[0,16],[16,16]]);
assert.throws(()=>N.frames(128,128,{...config,row:7,col:7,count:2}),/Only 1/);
assert.throws(()=>N.frames(128,128,{...config,col:8}));
assert.throws(()=>N.frames(8,8,config));
assert.throws(()=>N.frames(128,128,{...config,size:0}));
assert.throws(()=>N.frames(128,128,{...config,count:17}));
assert.throws(()=>N.frames(128,128,{...config,row:.5}));
assert.equal(N.frameAt(0,8,4),0);
assert.equal(N.frameAt(124,8,4),0);
assert.equal(N.frameAt(125,8,4),1);
assert.equal(N.frameAt(500,8,4),0);
assert.equal(N.frameAt(3600125,8,4),1);
const doc=C.create(128,128);doc.animations=[config];
const roundtrip=C.validate(JSON.parse(JSON.stringify(doc)));
assert.deepEqual(roundtrip.animations,[config]);
// Metadata is independent of layer pixels and palette mode.
assert.ok(roundtrip.layers[0].pixels.every(p=>p===null));
C.convert(roundtrip,'rgb');assert.deepEqual(roundtrip.animations,[config]);
assert.throws(()=>C.validate({...doc,animations:[{...config,fps:0}]}));
assert.throws(()=>C.validate({...doc,animations:[config,config]}));
assert.throws(()=>C.validate({...doc,animations:[{...config,size:129}]}));
assert.equal(C.validate(C.create()).animations,undefined); // Older projects remain valid.
console.log('Animation checks passed: row wrapping, complete-cell bounds, playback timing, project metadata and backwards compatibility.');
