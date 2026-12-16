import {VISITORS,READINGS,makeVisit,parseVisits} from './demo-visits-model.mjs';
const $=id=>document.getElementById(id),key='openbook-cafe-fictional-visits',dialog=$('demo-visits-dialog');
let visits,selected='maya',timer=null;
try{visits=parseVisits(localStorage.getItem(key)||'');}catch{visits=VISITORS.map(v=>makeVisit(v.id));}
function save(){try{localStorage.setItem(key,JSON.stringify({version:1,visits}));return true;}catch{return false;}}
function time(value){return new Date(value).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'});}
function item(tag,copy,className){const el=document.createElement(tag);el.textContent=copy;if(className)el.className=className;return el;}
function draw(strokes){
 const canvas=$('demo-drawing'),ctx=canvas.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,1000,600);
 for(const s of strokes){ctx.strokeStyle=s.color;ctx.lineWidth=s.width;ctx.lineCap='round';ctx.lineJoin='round';ctx.beginPath();ctx.moveTo(...s.points[0]);s.points.slice(1).forEach(p=>ctx.lineTo(...p));ctx.stroke();}
}
function renderTimeline(events){const list=$('demo-timeline');list.replaceChildren();for(const event of events){const row=document.createElement('li');row.append(item('time',time(event.at)),item('span',event.label));list.append(row);}}
function render(){
 const persona=VISITORS.find(v=>v.id===selected),visit=visits.find(v=>v.id===selected);
 $('demo-visitor-name').textContent=persona.name;$('demo-visitor-intro').textContent=persona.intro;
 document.querySelectorAll('[data-visitor-id]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.visitorId===selected)));
 $('demo-visit-date').textContent='Scripted sample generated '+new Date(visit.generatedAt).toLocaleString()+'. Times below describe the sample journey.';
 $('demo-visit-stats').textContent=visit.coffees.length+' virtual coffee orders · 1 saved notepad · 1 saved drawing · '+visit.readings.length+' readings marked read in this demo';
 $('demo-note').textContent=visit.note;draw(visit.drawing);
 const coffees=$('demo-coffees');coffees.replaceChildren();visit.coffees.forEach(c=>coffees.append(item('li',c.name+' · '+time(c.orderedAt)+' · no charge')));
 const readings=$('demo-readings');readings.replaceChildren();for(const id of visit.readings){const story=READINGS.find(r=>r.id===id),li=document.createElement('li'),a=document.createElement('a');a.textContent=story.title;a.href=story.url;if(story.url.startsWith('https:')){a.target='_blank';a.rel='noopener noreferrer';}else a.onclick=()=>dialog.close();li.append(a,item('small',story.kind+' · Read (scripted)'));readings.append(li);}
 renderTimeline(visit.timeline);
}
for(const v of VISITORS){const button=item('button',v.name,'secondary-button');button.type='button';button.dataset.visitorId=v.id;button.setAttribute('aria-pressed',String(v.id===selected));button.onclick=()=>{stopReplay();selected=v.id;render();};$('demo-visitor-picker').append(button);}
function stopReplay(){clearInterval(timer);timer=null;$('demo-replay').disabled=false;$('demo-visit-status').textContent='Fictional demo records only. Your own notebook and drawing are untouched.';}
$('demo-replay').onclick=()=>{
 stopReplay();const fresh=makeVisit(selected);let index=0;$('demo-replay').disabled=true;renderTimeline([]);$('demo-visit-status').textContent='Replaying a scripted visit…';
 timer=setInterval(()=>{index++;renderTimeline(fresh.timeline.slice(0,index));if(index>=fresh.timeline.length){clearInterval(timer);timer=null;visits=visits.map(v=>v.id===selected?fresh:v);const persisted=save();render();$('demo-replay').disabled=false;$('demo-visit-status').textContent=persisted?'Scripted visit complete. Demo notes, drawing, coffees, and reading history saved in this browser.':'Scripted visit complete for this session. Browser storage is unavailable.';}},650);
};
dialog.addEventListener('close',stopReplay);
$('open-demo-visits').onclick=()=>{render();if(!dialog.open)dialog.showModal();};
save();$('open-demo-visits').disabled=false;
