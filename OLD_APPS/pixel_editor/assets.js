/* Portable font/icon formats and pure pixel operations, shared by the UI and tests. */
(function(root){
'use strict';
const A={}, copy=v=>JSON.parse(JSON.stringify(v));
const int=(v,a,b)=>Number.isInteger(v)&&v>=a&&v<=b;
const label=v=>typeof v==='string'&&v.trim().length>0&&v.length<=60;
A.id=()=> 'asset-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,10);
A.chars=Array.from({length:95},(_,i)=>String.fromCharCode(i+32));
A.blankFont=(name,w,h)=>({id:A.id(),name,w,h,glyphs:Object.fromEntries(A.chars.map(ch=>[ch,{rows:Array(h).fill('0'.repeat(w)),advance:w+1}]))});
A.fromBuiltin=bitmap=>{const f=A.blankFont('Pixel Desk 5 × 7',5,7);f.id='builtin';for(const ch of A.chars){const rows=bitmap[ch]||Array(7).fill('00000');f.glyphs[ch]={rows:rows.map(r=>r.padEnd(5,'0')),advance:rows[0].length+1}}return f};
A.validateFont=f=>{if(!f||!label(f.name)||typeof f.id!=='string'||f.id.length>100||!int(f.w,1,16)||!int(f.h,1,16)||!f.glyphs||Array.isArray(f.glyphs)||typeof f.glyphs!=='object')throw Error('Invalid pixel font.');const entries=Object.entries(f.glyphs);if(!entries.length||entries.length>256)throw Error('A font needs 1–256 glyphs.');const glyphs=Object.create(null);for(const [ch,g] of entries){if([...ch].length!==1||!g||!int(g.advance,1,17)||!Array.isArray(g.rows)||g.rows.length!==f.h||!g.rows.every(r=>typeof r==='string'&&r.length===f.w&&/^[01]+$/.test(r)))throw Error('Invalid font glyph.');glyphs[ch]={rows:[...g.rows],advance:g.advance}}return{id:f.id,name:f.name,w:f.w,h:f.h,glyphs}};
A.validateIcon=i=>{if(!i||!label(i.name)||typeof i.id!=='string'||i.id.length>100||!int(i.w,1,128)||!int(i.h,1,128)||!Array.isArray(i.pixels)||i.pixels.length!==i.w*i.h||!i.pixels.every(p=>p===null||typeof p==='string'&&/^#[0-9a-f]{6}([0-9a-f]{2})?$/i.test(p)))throw Error('Invalid icon. Icons must be at most 128 × 128.');return{id:i.id,name:i.name,w:i.w,h:i.h,pixels:[...i.pixels]}};
A.validateLibrary=l=>{if(!l||l.format!=='pixel-desk-assets'||l.version!==1||!Array.isArray(l.fonts)||l.fonts.length>64||!Array.isArray(l.icons)||l.icons.length>128)throw Error('Invalid Pixel Desk library.');const fonts=l.fonts.map(A.validateFont),icons=l.icons.map(A.validateIcon);if([...fonts,...icons].some(a=>a.id==='builtin'))throw Error('The built-in font cannot be replaced.');for(const list of [fonts,icons])if(new Set(list.map(a=>a.id)).size!==list.length)throw Error('Duplicate asset IDs.');return{format:'pixel-desk-assets',version:1,fonts,icons}};
A.emptyLibrary=()=>({format:'pixel-desk-assets',version:1,fonts:[],icons:[]});
A.merge=(existing,incoming)=>{const out=copy(A.validateLibrary(existing)),other=A.validateLibrary(incoming);for(const key of ['fonts','icons'])for(const asset of other[key]){const old=out[key].find(a=>a.id===asset.id);if(old&&JSON.stringify(old)===JSON.stringify(asset))continue;const next=copy(asset);if(old)next.id=A.id();out[key].push(next)}return A.validateLibrary(out)};
A.text=(font,text,origin,put)=>{let x=origin.x,y=origin.y;for(const ch of [...text].slice(0,256)){if(ch==='\n'){x=origin.x;y+=font.h+1;continue}const g=font.glyphs[ch]||font.glyphs['?'];if(!g){x+=font.w+1;continue}g.rows.forEach((r,dy)=>[...r].forEach((v,dx)=>{if(v==='1')put(x+dx,y+dy)}));x+=g.advance}return{x,y}};
A.transform=(icon,flipH=false,flipV=false,turns=0)=>{let {w,h}=icon,pixels=[...icon.pixels];if(flipH||flipV)pixels=pixels.map((_,i)=>{const x=i%w,y=Math.floor(i/w);return icon.pixels[(flipV?h-1-y:y)*w+(flipH?w-1-x:x)]});for(let n=0;n<((turns%4)+4)%4;n++){const next=Array(w*h).fill(null);for(let y=0;y<h;y++)for(let x=0;x<w;x++)next[x*h+h-1-y]=pixels[y*w+x];pixels=next;[w,h]=[h,w]}return{w,h,pixels}};
A.place=(icon,origin,put,map=v=>v)=>{for(let y=0;y<icon.h;y++)for(let x=0;x<icon.w;x++){const v=icon.pixels[y*icon.w+x];if(v!==null)put(origin.x+x,origin.y+y,map(v))}};
root.PixelAssets=A;if(typeof module!=='undefined')module.exports=A;
})(typeof globalThis!=='undefined'?globalThis:this);
