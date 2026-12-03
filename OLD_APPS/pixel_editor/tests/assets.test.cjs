const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const A=require('../assets.js');
const C=require('../core.js');
const bitmap=vm.runInNewContext(fs.readFileSync(require.resolve('../font.js'),'utf8')+';FONT');
const built=A.fromBuiltin(bitmap);
assert.equal(A.validateFont(built).h,7);
assert.equal(Object.keys(built.glyphs).length,95);
// The embedded font preserves exact bitmap text, including proportional spacing.
for(const ch of Object.keys(bitmap)){
  const expected=[];bitmap[ch].forEach((r,y)=>[...r].forEach((v,x)=>{if(v==='1')expected.push([x,y])}));
  const actual=[];A.text(built,ch,{x:0,y:0},(x,y)=>actual.push([x,y]));
  assert.deepEqual(actual,expected,ch);
}
const font=A.blankFont('Tiny',2,3);
font.glyphs.A={rows:['10','11','10'],advance:3};
font.glyphs['?']={rows:['11','01','10'],advance:3};
let points=[];A.text(font,'A\nA',{x:4,y:5},(x,y)=>points.push([x,y]));
assert.deepEqual(points.slice(0,4),[[4,5],[4,6],[5,6],[4,7]]);
assert.deepEqual(points.slice(4),[[4,9],[4,10],[5,10],[4,11]]);
let doc=C.create(8,8);doc.font=font;
assert.deepEqual(JSON.parse(JSON.stringify(C.validate(JSON.parse(JSON.stringify(doc))))),doc);
// Asymmetric icon catches swapped dimensions, incorrect flips and lost transparency.
const icon={id:'icon-1',name:'Flag',w:3,h:2,pixels:['#ff0000',null,'#00ff00','#0000ff',null,null]};
assert.deepEqual(A.transform(icon,true).pixels,['#00ff00',null,'#ff0000',null,null,'#0000ff']);
const rotated=A.transform(icon,false,false,1);
assert.equal(rotated.w,2);assert.equal(rotated.h,3);
assert.deepEqual(rotated.pixels,['#0000ff','#ff0000',null,null,null,'#00ff00']);
assert.deepEqual(A.transform(icon,false,false,4).pixels,icon.pixels);
assert.deepEqual(A.transform({...icon,...A.transform(icon,false,false,1)},false,false,3).pixels,icon.pixels);
doc=C.create(4,3,['#000000','#ff0000','#00ff00','#0000ff']);
A.place(icon,{x:2,y:1},(x,y,v)=>C.set(doc,x,y,v),hex=>C.nearest(hex,doc.palette));
assert.equal(doc.layers[0].pixels[6],1);assert.equal(doc.layers[0].pixels[7],null);assert.equal(doc.layers[0].pixels[10],3);
// Libraries merge atomically; ID conflicts retain both assets and malformed imports fail.
let library=A.emptyLibrary();library.fonts.push(font);library.icons.push(icon);
assert.equal(A.merge(library,JSON.parse(JSON.stringify(library))).icons.length,1);
let incoming=JSON.parse(JSON.stringify(library));incoming.icons[0].name='Different flag';
const merged=A.merge(library,incoming);
assert.equal(merged.icons.length,2);assert.notEqual(merged.icons[0].id,merged.icons[1].id);
assert.equal(library.icons.length,1);
incoming.icons[0].pixels[0]='invalid';assert.throws(()=>A.merge(library,incoming));
let bad=JSON.parse(JSON.stringify(font));bad.glyphs.A.rows[0]='111';assert.throws(()=>A.validateFont(bad));
bad=JSON.parse(JSON.stringify(font));bad.w=10000;assert.throws(()=>A.validateFont(bad));
assert.throws(()=>C.validate({...doc,font:bad}));
console.log('Asset checks passed: bitmap fidelity, custom font layout, project round-trip, icon transforms, clipped placement, library merging and invalid imports.');
