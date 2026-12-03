'use strict';
const N=PixelAnimation;
let animationConfig={size:16,row:0,col:0,count:4,fps:8},animationId='',animationFrames=[],animationFrame=0,animationPlaying=false,animationPicking=false;
let animationSignature=null,animationStarted=0,animationRAF=0,animationError='';
const panel=$('animationpanel');
$('animationcount').replaceChildren(...Array.from({length:16},(_,i)=>new Option(String(i+1),String(i+1),false,i===3)));
function defaultAnimation(){const size=Math.min(16,doc.w,doc.h);return{size,row:0,col:0,count:Math.min(4,Math.floor(doc.w/size)*Math.floor(doc.h/size)),fps:8}}
function animationFields(){for(const key of ['size','row','col','count','fps'])$('animation'+key).value=animationConfig[key]}
function syncAnimation(){
  const sig=JSON.stringify([doc.w,doc.h,doc.animations||[]]);
  if(sig!==animationSignature){
    animationSignature=sig;const sequences=doc.animations||[];
    let saved=sequences.find(a=>a.id===animationId);
    if(!saved&&sequences.length&&!animationId)saved=sequences[0];
    animationId=saved?.id||'';animationConfig=saved?{...saved}:defaultAnimation();
    $('animationlist').replaceChildren(new Option('New sequence',''),...sequences.map(a=>new Option(a.name,a.id)));
    $('animationlist').value=animationId;animationFields();resetAnimation();
  }
}
function resetAnimation(){
  pauseAnimation();animationFrame=0;animationError='';
  try{animationFrames=N.frames(doc.w,doc.h,animationConfig)}catch(e){animationFrames=[];animationError=e.message}
  $('animationframes').replaceChildren();
  animationFrames.forEach((f,i)=>{const b=document.createElement('button');b.title=`Frame ${i+1} · row ${f.row}, column ${f.col}`;b.setAttribute('aria-label',b.title);const c=document.createElement('canvas');c.width=f.w;c.height=f.h;b.append(c);const label=document.createElement('small');label.textContent=String(i+1);b.append(label);b.onclick=()=>{pauseAnimation();animationFrame=i;refreshAnimationPixels()};$('animationframes').append(b)});
  $('animationhint').textContent=animationError||'Rows / columns start at 0. Frames wrap to the next row. Save sequence keeps these settings in the project.';
  $('animationhint').classList.toggle('animerror',!!animationError);
  for(const id of ['animationplay','animationprev','animationnext','animationexport','animationsave'])$(id).disabled=!animationFrames.length;
  $('animationdelete').disabled=!animationId;$('animationsave').textContent=animationId?'Update sequence':'Save sequence';
  refreshAnimationPixels();
}
function pauseAnimation(){animationPlaying=false;cancelAnimationFrame(animationRAF);animationRAF=0;$('animationplay').textContent='Play'}
function toggleAnimation(open=panel.hidden){
  panel.hidden=!open;$('animationtoggle').setAttribute('aria-expanded',String(open));$('animationtoggle').classList.toggle('active',open);
  if(!open){pauseAnimation();animationPicking=false;$('animationpick').classList.remove('active')}
  else{syncAnimation();resetAnimation();document.body.classList.remove('showpanels')}
  if(open)fit();else render();
}
function drawAnimationOutlines(context,x,y){
  if(panel.hidden||!$('animationoutlines').checked)return;
  context.save();context.lineWidth=1;context.font='10px ui-monospace,monospace';context.textBaseline='top';
  for(let i=0;i<animationFrames.length;i++){const f=animationFrames[i],left=x+f.x*zoom,top=y+f.y*zoom,width=f.w*zoom,height=f.h*zoom;
    context.setLineDash([]);context.strokeStyle='#111';context.strokeRect(left+.5,top+.5,width-1,height-1);
    context.setLineDash([4,3]);context.strokeStyle='#fff';context.strokeRect(left+1.5,top+1.5,width-3,height-3);
    if(width>=18&&height>=15){context.setLineDash([]);context.fillStyle='#202020e6';context.fillRect(left+2,top+2,16,13);context.fillStyle='#fff';context.fillText(String(i+1),left+5,top+3)}
  }
  context.restore();
}
function refreshAnimationPixels(){
  if(panel.hidden)return;
  const c=$('animationcanvas'),f=animationFrames[animationFrame];
  const size=f?.w||16;c.width=c.height=size;const scale=Math.max(1,Math.min(8,Math.floor(112/size)));
  c.style.width=c.style.height=size*scale+'px';
  if(f&&buffer.width===doc.w&&buffer.height===doc.h)c.getContext('2d').drawImage(buffer,f.x,f.y,f.w,f.h,0,0,f.w,f.h);
  $('animationposition').textContent=f?`Frame ${animationFrame+1} / ${animationFrames.length}`:'No valid frames';
  document.querySelectorAll('#animationframes button').forEach((b,i)=>{b.classList.toggle('active',i===animationFrame);const thumb=b.querySelector('canvas'),g=animationFrames[i];thumb.getContext('2d').clearRect(0,0,g.w,g.h);if(buffer.width===doc.w&&buffer.height===doc.h)thumb.getContext('2d').drawImage(buffer,g.x,g.y,g.w,g.h,0,0,g.w,g.h)})
}
function animationTick(now){
  if(!animationPlaying||panel.hidden)return;
  const frame=N.frameAt(now-animationStarted,animationConfig.fps,animationFrames.length);
  if(frame!==animationFrame){animationFrame=frame;refreshAnimationPixels()}
  animationRAF=requestAnimationFrame(animationTick);
}
function chooseAnimationStart(p){
  animationPicking=false;$('animationpick').classList.remove('active');
  animationConfig.row=Math.floor(p.y/animationConfig.size);animationConfig.col=Math.floor(p.x/animationConfig.size);
  animationFields();resetAnimation();render();
  if(animationFrames.length)toast(`Start: row ${animationConfig.row}, column ${animationConfig.col}`)
}
$('animationtoggle').onclick=()=>toggleAnimation();$('animationclose').onclick=()=>toggleAnimation(false);
for(const key of ['size','row','col','count','fps'])$('animation'+key).onchange=()=>{
  const el=$('animation'+key),min=key==='row'||key==='col'?0:1,max=key==='size'?128:key==='count'?16:key==='fps'?60:511;
  animationConfig[key]=Math.max(min,Math.min(max,Math.round(+el.value||min)));animationFields();resetAnimation();render()
};
function adjustAnimationFPS(delta){animationConfig.fps=Math.max(1,Math.min(60,animationConfig.fps+delta));$('animationfps').value=animationConfig.fps;if(animationPlaying)animationStarted=performance.now()-animationFrame*1000/animationConfig.fps}
$('animationfpsminus').onclick=()=>adjustAnimationFPS(-1);$('animationfpsplus').onclick=()=>adjustAnimationFPS(1);
$('animationplay').onclick=()=>{
  if(animationPlaying){pauseAnimation();return}if(!animationFrames.length)return;
  animationPlaying=true;$('animationplay').textContent='Pause';animationStarted=performance.now()-animationFrame*1000/animationConfig.fps;animationRAF=requestAnimationFrame(animationTick)
};
function stepAnimation(delta){if(!animationFrames.length)return;pauseAnimation();animationFrame=(animationFrame+delta+animationFrames.length)%animationFrames.length;refreshAnimationPixels()}
$('animationprev').onclick=()=>stepAnimation(-1);$('animationnext').onclick=()=>stepAnimation(1);
$('animationoutlines').onchange=render;
$('animationpick').onclick=()=>{animationPicking=!animationPicking;$('animationpick').classList.toggle('active',animationPicking);if(animationPicking){setTool('select');pauseAnimation();toast('Tap the first sprite cell on the sheet. Fingers still pan.')}};
$('animationlist').onchange=()=>{
  animationId=$('animationlist').value;const saved=(doc.animations||[]).find(a=>a.id===animationId);
  animationConfig=saved?{...saved}:defaultAnimation();animationFields();resetAnimation();render()
};
$('animationnew').onclick=()=>{animationId='';$('animationlist').value='';animationConfig=defaultAnimation();animationFields();resetAnimation();render()};
$('animationsave').onclick=async()=>{
  if(!animationFrames.length)return;
  if(!animationId&&(doc.animations||[]).length>=32){toast('A project holds up to 32 sequences.');return}
  const result=ask('Save animation sequence','<p>The sheet stays as it is. These settings will be kept in your project file.</p><label>Name <input id="animationname" maxlength="60"></label>','Save sequence');
  $('animationname').value=(doc.animations||[]).find(a=>a.id===animationId)?.name||`Animation ${(doc.animations||[]).length+1}`;
  if(!await result)return;
  const sequence=N.validate({...animationConfig,id:animationId||PixelAssets.id(),name:$('animationname').value.trim()||'Animation'},doc.w,doc.h);
  remember();doc.animations=doc.animations||[];const i=doc.animations.findIndex(a=>a.id===sequence.id);
  if(i>=0)doc.animations[i]=sequence;else doc.animations.push(sequence);
  animationId=sequence.id;changed();toast('Sequence saved · Save project to keep it')
};
$('animationdelete').onclick=async()=>{
  if(!animationId||!await ask('Remove sequence?','<p>Only the preview settings are removed. All sprite pixels remain on the sheet. You can undo this.</p>','Remove'))return;
  remember();doc.animations=doc.animations.filter(a=>a.id!==animationId);animationId='';changed()
};
$('animationexport').onclick=()=>{
  if(!animationFrames.length)return;flatten();const size=animationConfig.size,c=document.createElement('canvas');c.width=size*animationFrames.length;c.height=size;
  const b=c.getContext('2d');animationFrames.forEach((f,i)=>b.drawImage(buffer,f.x,f.y,f.w,f.h,i*size,0,size,size));
  const name=((doc.animations||[]).find(a=>a.id===animationId)?.name||'animation').replace(/[^a-z0-9 _-]/gi,'_');
  c.toBlob(blob=>{if(blob)download(blob,`${filename()}-${name}-${size}x${size}-${animationFrames.length}frames.png`)},'image/png');
  toast(`PNG strip exported · ${c.width} × ${c.height} px · ${animationConfig.fps} FPS preview`)
};
document.addEventListener('visibilitychange',()=>{if(document.hidden)pauseAnimation()});
