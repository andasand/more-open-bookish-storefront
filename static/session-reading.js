import {POEMS,STORIES,chooseReadings} from './session-reading-model.mjs';
const $=id=>document.getElementById(id),sessionKey='openbook-cafe-reading-session',cursorKey='openbook-cafe-reading-cursor';
let selection=null;
function previous(){try{return JSON.parse(sessionStorage.getItem(sessionKey)||'null');}catch{return null;}}
function cursor(){try{const value=localStorage.getItem(cursorKey);return value===null?-1:Number(value);}catch{return -1;}}
function remember(renewed=false){try{sessionStorage.setItem(sessionKey,JSON.stringify(selection));if(renewed)localStorage.setItem(cursorKey,String(selection.index));return true;}catch{return false;}}
function display(kind,entry){
 $(kind+'-title').textContent=entry.title;$(kind+'-author').textContent=entry.author;
 const body=$(kind+'-text');body.replaceChildren();
 for(const paragraph of entry.paragraphs){const p=document.createElement('p');p.textContent=paragraph;body.append(p);}
 $(kind+'-credit').textContent=entry.credit;
 const link=$(kind+'-source');link.href=entry.source;
 const reflection=$(kind+'-reflect');reflection.dataset.reading=entry.title;reflection.dataset.question=entry.question;
}
function startSession(){
 const result=chooseReadings(selection||previous(),cursor());
 selection=result.selection;const remembered=remember(result.renewed);
 display('session-poem',POEMS.find(p=>p.id===selection.poemId));display('session-story',STORIES.find(s=>s.id===selection.storyId));
 $('session-reading-status').textContent=remembered?'A poem and a story for this visit. Refreshing keeps this pair; a new tab session or thirty minutes away brings another selection.':'A poem and a story for this visit. Browser storage is unavailable, so refreshing may change the selection.';
}
function touch(){if(selection){selection.lastSeen=Date.now();remember();}}
startSession();
let heartbeat;
function beginHeartbeat(){clearInterval(heartbeat);heartbeat=setInterval(()=>{if(!document.hidden)touch();},15000);}
beginHeartbeat();
document.addEventListener('visibilitychange',()=>{if(document.hidden)touch();else startSession();});
window.addEventListener('pagehide',()=>{touch();clearInterval(heartbeat);});
window.addEventListener('pageshow',event=>{if(event.persisted){startSession();beginHeartbeat();}});
