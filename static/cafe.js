/* The café is local-first; no conversations or notebooks leave this browser. */
(()=>{
'use strict';
const byId=id=>document.getElementById(id);
const text=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function read(key,fallback=''){try{return localStorage.getItem('openbook-cafe-'+key)??fallback;}catch{return fallback;}}
function save(key,value){try{localStorage.setItem('openbook-cafe-'+key,value);return true;}catch{return false;}}
const notes=byId('cafe-notes');
notes.value=read('notes');
const cup=read('cup');
function chooseCup(value){document.querySelectorAll('[data-coffee]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.coffee===value)));byId('cup-status').textContent=value+' ☕ — your virtual cup is ready. Take your time.';}
if(cup&&Array.from(document.querySelectorAll('[data-coffee]')).some(b=>b.dataset.coffee===cup))chooseCup(cup);
document.querySelectorAll('[data-coffee]').forEach(button=>button.addEventListener('click',()=>{chooseCup(button.dataset.coffee);save('cup',button.dataset.coffee);}));
byId('save-notebook').addEventListener('click',()=>{byId('notebook-status').textContent=save('notes',notes.value)?'Saved in this browser only. Not sent to staff or AI. Shared devices may expose this notebook.':'Browser storage is unavailable. Keep a copy before you leave this page.';});
notes.addEventListener('input',()=>{byId('notebook-status').textContent='You have unsaved changes. Save to keep these thoughts in this browser.';});
function bringToNotebook(title,prompt){byId('table-heading').textContent=title;byId('table-prompt').textContent=prompt;location.hash='tables';notes.focus({preventScroll:true});}
document.querySelectorAll('[data-table]').forEach(button=>button.addEventListener('click',()=>bringToNotebook(button.dataset.table,button.querySelector('p').textContent)));
document.querySelectorAll('[data-concept]').forEach(button=>button.addEventListener('click',()=>bringToNotebook(button.dataset.concept,button.closest('article').querySelector('p').textContent)));
const prompts=['What is one thing you wish you could ask about more openly?','What would a kind, manageable next step look like?','Which assumption could you test with a small experiment?','Who might have a different perspective that would help?','What is already working that you would like to protect?'];
let promptIndex=0;
byId('reflection-prompt').addEventListener('click',()=>{byId('reflection-text').textContent=prompts[promptIndex++%prompts.length];});
const pause=byId('cat-motion');
pause.checked=read('pause')==='true'||matchMedia('(prefers-reduced-motion: reduce)').matches;
function motion(){document.body.classList.toggle('pause-cats',pause.checked);}
motion();pause.addEventListener('change',()=>{motion();save('pause',String(pause.checked));});
// Audio is synthesized; all channels are off until an explicit click.
let context=null,channels={},timer=null,active=false;
const sliders=Array.from(document.querySelectorAll('[data-sound]'));
const level=name=>Number(sliders.find(s=>s.dataset.sound===name).value)/100;
function updateGains(){if(!context)return;for(const [name,node]of Object.entries(channels))node.gain.setTargetAtTime(level(name)*.11,context.currentTime,.12);}
function chirp(kind){
 if(!context||!active||level(kind)===0)return;
 const now=context.currentTime,o=context.createOscillator(),g=context.createGain();
 o.type=kind==='birds'?'sine':'triangle';
 o.frequency.setValueAtTime(kind==='birds'?1600+Math.random()*900:370,now);
 o.frequency.exponentialRampToValueAtTime(kind==='birds'?2800:640,now+.13);
 o.frequency.exponentialRampToValueAtTime(kind==='birds'?1700:260,now+(kind==='birds'?.28:.7));
 const end=kind==='birds'?.35:.85;
 g.gain.setValueAtTime(0,now);g.gain.linearRampToValueAtTime(.045,now+.06);g.gain.exponentialRampToValueAtTime(.0001,now+end);
 o.connect(g);g.connect(channels[kind]);o.start(now);o.stop(now+end+.02);
}
function roomNoise(name,type,frequency){
 const buffer=context.createBuffer(1,context.sampleRate*3,context.sampleRate),data=buffer.getChannelData(0);
 let brown=0;for(let i=0;i<data.length;i++){const white=Math.random()*2-1;brown=(brown+.02*white)/1.02;data[i]=name==='fire'?(Math.random()>.998?white: brown*2):name==='water'?brown*3.5:white*.3;}
 const source=context.createBufferSource(),filter=context.createBiquadFilter();source.buffer=buffer;source.loop=true;filter.type=type;filter.frequency.value=frequency;source.connect(filter);filter.connect(channels[name]);source.start();
}
function audioUI(){byId('ambient-toggle').textContent=active?'Stop ambient sound':'Start ambient sound';byId('ambient-toggle').setAttribute('aria-pressed',String(active));byId('sound-status').textContent=active?'Sound is on. Adjust each channel to taste.':'Sound is off.';}
async function stopAudio(){active=false;clearInterval(timer);timer=null;const old=context;context=null;channels={};audioUI();if(old)await old.close();}
byId('ambient-toggle').addEventListener('click',async()=>{
 if(active){await stopAudio();return;}
 byId('ambient-toggle').disabled=true;
 try{
 const Audio=window.AudioContext||window.webkitAudioContext;if(!Audio)throw Error('unsupported');
 context=new Audio();await context.resume();
 for(const name of ['water','fire','birds','cats','cafe']){channels[name]=context.createGain();channels[name].gain.value=0;channels[name].connect(context.destination);}
 active=true;updateGains();roomNoise('water','lowpass',900);roomNoise('fire','lowpass',1500);roomNoise('cafe','bandpass',500);
 let tick=0;timer=setInterval(()=>{if(!active)return;tick++;if(tick%3===0)chirp('birds');if(tick%11===0)chirp('cats');},1000);audioUI();
 }catch{await stopAudio();byId('sound-status').textContent='Audio could not start in this browser. The café works without sound.';}finally{byId('ambient-toggle').disabled=false;}
});
sliders.forEach(s=>s.addEventListener('input',updateGains));
document.addEventListener('visibilitychange',()=>{if(document.hidden&&active)stopAudio();});
window.addEventListener('pagehide',()=>{if(active)stopAudio();});
// Read immutable daily editions produced by the scheduled publishing workflow.
function safeURL(value){try{const u=new URL(value);return u.protocol==='https:'?u.href:null;}catch{return null;}}
let editionIndex=null;
async function displayEdition(id){
 const status=byId('edition-status'),paper=byId('newspaper');
 if(!/^\d{4}-\d{2}-\d{2}$/.test(id))return;
 status.textContent='Opening edition…';paper.replaceChildren();
 try{
 const response=await fetch('/static/news/editions/'+id+'.json',{cache:'no-cache'});if(!response.ok)throw Error('unavailable');const edition=await response.json();
 if(!Array.isArray(edition.items)||edition.date!==id)throw Error('invalid edition');
 status.textContent='Edition '+id+' · UTC · retrieved '+new Date(edition.generated_at).toLocaleString();
 const intro=document.createElement('p');intro.textContent='Source headlines, not AI summaries. Follow each link for the full story and context. Editions preserve what was collected on their date; article dates may be earlier.';paper.append(intro);
 const grid=document.createElement('div');grid.className='paper-grid';
 for(const item of edition.items){
 const url=safeURL(item.url);if(!url)continue;
 const article=document.createElement('article');article.innerHTML='<p class="paper-source">'+text(item.source)+'</p><h3><a target="_blank" rel="noopener noreferrer" href="'+text(url)+'">'+text(item.title)+'</a></h3><small>Published '+text(item.published_at?new Date(item.published_at).toLocaleDateString():'date unavailable')+'</small>';
 const button=document.createElement('button');button.className='cafe-link';button.textContent='Reflect on this story ↗';button.addEventListener('click',()=>bringToNotebook('From the newsstand',item.title+' — What does this bring to mind?'));article.append(button);grid.append(article);
 }
 paper.append(grid);
 if(edition.unavailable_sources?.length){const note=document.createElement('p');note.textContent='This edition could not retrieve: '+edition.unavailable_sources.join(', ')+'. Other sources appear above.';paper.append(note);}
 if(edition.corrections?.length){const note=document.createElement('p');note.textContent='Corrections: '+edition.corrections.join(' ');paper.append(note);}
 }catch{status.textContent='This edition could not be opened. Please try another date or return later.';}
}
byId('edition-select').addEventListener('change',e=>displayEdition(e.target.value));
async function openNewsstand(){
 try{
 const response=await fetch('/static/news/index.json',{cache:'no-store'});if(!response.ok)throw Error('unavailable');editionIndex=await response.json();
 const editions=(editionIndex.editions||[]).filter(d=>/^\d{4}-\d{2}-\d{2}$/.test(d)).sort().reverse();
 const select=byId('edition-select');select.replaceChildren();
 if(!editions.length){select.add(new Option('First edition pending',''));select.disabled=true;byId('edition-status').textContent='The first daily edition is being prepared. The world and events links below are available now.';return;}
 select.disabled=false;editions.forEach(d=>select.add(new Option(d+' · UTC',d)));await displayEdition(editions[0]);
 }catch{byId('edition-select').disabled=true;byId('edition-status').textContent='The newsstand is temporarily unavailable. You can still explore the event calendars below.';}
}
openNewsstand();
})();
