import {WIDTH,HEIGHT,parseDrawing,createDrawing} from './pad-model.mjs';
const $=id=>document.getElementById(id);
const canvas=$('draw-canvas'),ctx=canvas.getContext('2d'),status=$('drawing-status');
let model,dirty=false,draft=null,pointer=null,keyboardDown=false,cursor=[WIDTH/2,HEIGHT/2],focused=false,mode='notes';
try{model=createDrawing(parseDrawing(localStorage.getItem('openbook-cafe-drawing')));if(model.strokes.length)status.textContent='Your saved drawing is ready. Stored only in this browser.';}
catch{model=createDrawing();status.textContent='A saved drawing could not be loaded. Saving a new drawing will replace it.';}
function stroke(target,s){target.strokeStyle=s.color;target.fillStyle=s.color;target.lineWidth=s.width;target.lineCap='round';target.lineJoin='round';target.beginPath();target.moveTo(...s.points[0]);s.points.slice(1).forEach(p=>target.lineTo(...p));if(s.points.length===1){target.arc(...s.points[0],s.width/2,0,Math.PI*2);target.fill();}else target.stroke();}
function render(target=ctx,showCursor=true){
 target.clearRect(0,0,WIDTH,HEIGHT);target.fillStyle='#ffffff';target.fillRect(0,0,WIDTH,HEIGHT);model.strokes.forEach(s=>stroke(target,s));if(draft)stroke(target,draft);
 if(target===ctx&&showCursor&&focused&&pointer===null){target.strokeStyle='#174566';target.lineWidth=1;target.beginPath();target.arc(...cursor,9,0,Math.PI*2);target.moveTo(cursor[0]-14,cursor[1]);target.lineTo(cursor[0]+14,cursor[1]);target.moveTo(cursor[0],cursor[1]-14);target.lineTo(cursor[0],cursor[1]+14);target.stroke();}
 $('draw-undo').disabled=!model.canUndo;$('draw-redo').disabled=!model.canRedo;
}
function changed(message='Drawing changed. Save it to keep it in this browser.'){dirty=true;status.textContent=message;}
function newStroke(point){return {color:$('draw-tool').value==='eraser'?'#ffffff':$('draw-color').value,width:Number($('draw-size').value)*($('draw-tool').value==='eraser'?2:1),points:[point]};}
function finish(){if(!draft)return;try{model.add(draft);changed();}catch(e){status.textContent=e.message;}draft=null;keyboardDown=false;render();}
function setMode(next){
 finish();mode=next;
 for(const [name,id] of [['notes','notepad'],['draw','drawpad']]){
 const selected=next===name;$(id+'-tab').setAttribute('aria-selected',String(selected));$(id+'-tab').tabIndex=selected?0:-1;$(id+'-panel').hidden=!selected;
 }
}
$('notepad-tab').onclick=()=>setMode('notes');$('drawpad-tab').onclick=()=>setMode('draw');
for(const tab of [$('notepad-tab'),$('drawpad-tab')])tab.addEventListener('keydown',e=>{if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;e.preventDefault();const next=e.key==='Home'?'notes':e.key==='End'?'draw':mode==='notes'?'draw':'notes';setMode(next);$(next==='notes'?'notepad-tab':'drawpad-tab').focus();});
function point(event){const r=canvas.getBoundingClientRect();return [Math.max(0,Math.min(WIDTH,(event.clientX-r.left)*WIDTH/r.width)),Math.max(0,Math.min(HEIGHT,(event.clientY-r.top)*HEIGHT/r.height))];}
canvas.addEventListener('pointerdown',e=>{if(e.button!==0||pointer!==null)return;finish();e.preventDefault();canvas.focus({preventScroll:true});pointer=e.pointerId;canvas.setPointerCapture(pointer);cursor=point(e);draft=newStroke(cursor);render();});
canvas.addEventListener('pointermove',e=>{if(e.pointerId!==pointer||!draft)return;const p=point(e),last=draft.points.at(-1);if(draft.points.length<3000&&Math.hypot(p[0]-last[0],p[1]-last[1])>=1){draft.points.push(p);cursor=p;render();}});
function endPointer(e){if(e.pointerId!==pointer)return;if(canvas.hasPointerCapture(pointer))canvas.releasePointerCapture(pointer);pointer=null;finish();}
canvas.addEventListener('pointerup',endPointer);canvas.addEventListener('pointercancel',endPointer);
canvas.addEventListener('lostpointercapture',()=>{if(pointer!==null){pointer=null;finish();}});
canvas.addEventListener('focus',()=>{focused=true;render();});canvas.addEventListener('blur',()=>{focused=false;finish();render();});
canvas.addEventListener('keydown',e=>{
 if(e.key===' '||e.key==='Enter'){e.preventDefault();if(keyboardDown){finish();status.textContent='Pen lifted. Arrow keys move the cursor.';}else{draft=newStroke([...cursor]);keyboardDown=true;status.textContent='Pen down. Arrow keys draw; Space lifts the pen.';}render();return;}
 const delta={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];if(!delta)return;e.preventDefault();const step=e.shiftKey?30:8;cursor=[Math.max(0,Math.min(WIDTH,cursor[0]+delta[0]*step)),Math.max(0,Math.min(HEIGHT,cursor[1]+delta[1]*step))];if(keyboardDown&&draft?.points.length<3000)draft.points.push([...cursor]);render();
});
$('draw-undo').onclick=()=>{finish();if(model.undo())changed('Last change undone. Save to keep this version.');render();};
$('draw-redo').onclick=()=>{finish();if(model.redo())changed();render();};
$('draw-clear').onclick=()=>{finish();model.clear();changed('Pad cleared. Undo can restore it until you leave this page. Save to replace the stored drawing.');render();};
$('save-drawing').onclick=()=>{finish();try{localStorage.setItem('openbook-cafe-drawing',model.serialize());dirty=false;status.textContent='Drawing saved in this browser · '+model.strokes.length+(model.strokes.length===1?' stroke.':' strokes.')+' Not sent to staff or AI.';}catch{status.textContent='Browser storage is full or unavailable. Download a PNG to keep a copy.';}};
function download(blob,name){const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),10000);}
$('download-notes').onclick=()=>download(new Blob([$('cafe-notes').value],{type:'text/plain;charset=utf-8'}),'open-bookish-notes.txt');
$('download-drawing').onclick=()=>{finish();const out=document.createElement('canvas');out.width=WIDTH;out.height=HEIGHT;render(out.getContext('2d'),false);out.toBlob(blob=>{if(blob)download(blob,'open-bookish-drawing.png');else status.textContent='The drawing could not be exported. Please save it in this browser.';},'image/png');};
$('draw-size').oninput=()=>{$('draw-size-value').textContent=$('draw-size').value;};
window.addEventListener('beforeunload',event=>{if(dirty){event.preventDefault();event.returnValue='';}});
render();
$('drawpad-tab').disabled=false;
