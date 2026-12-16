import {freshCup,readCup,cupProgress} from './coffee-model.mjs';
const $=id=>document.getElementById(id),key='openbook-cafe-coffee-clock';
function stored(name){try{return localStorage.getItem(name);}catch{return null;}}
let cup=readCup(stored(key))||freshCup(stored('openbook-cafe-cup')||'Your coffee');
let wasEmpty=false;
function persist(){try{localStorage.setItem(key,JSON.stringify(cup));}catch{}}
function render(){
 const {remaining,level,empty}=cupProgress(cup),seconds=Math.ceil(remaining/1000);
 $('coffee-name').textContent=cup.name;
 $('coffee-remaining').textContent=empty?'Time for a refill?':Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0')+' remaining';
 const height=Math.max(0,96*level);
 $('coffee-liquid').setAttribute('y',String(145-height));$('coffee-liquid').setAttribute('height',String(height));
 $('coffee-level').setAttribute('aria-valuenow',String(Math.round(level*100)));
 $('coffee-level').setAttribute('aria-valuetext',Math.round(level*100)+' percent full');
 $('coffee-dock').dataset.empty=String(empty);
 if(empty&&!wasEmpty)$('coffee-cup-status').textContent='Your cup is empty. Refill whenever you like.';
 wasEmpty=empty;
}
function refill(name){cup=freshCup(name||cup.name);persist();render();$('coffee-cup-status').textContent='A fresh virtual cup. Enjoy the next thirty minutes.';}
$('coffee-refill').onclick=()=>refill();
window.addEventListener('openbook:coffee',event=>{if(typeof event.detail?.name==='string')refill(event.detail.name);});
window.addEventListener('storage',event=>{if(event.key!==key)return;const update=readCup(event.newValue);if(update){cup=update;render();}});
$('coffee-minimize').onclick=()=>{const minimized=$('coffee-cup-body').hidden;$('coffee-cup-body').hidden=!minimized;$('coffee-minimize').setAttribute('aria-expanded',String(minimized));$('coffee-minimize').textContent=minimized?'Minimize cup':'☕ Show my cup';};
persist();render();
const tick=setInterval(render,1000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)render();});
window.addEventListener('pagehide',()=>clearInterval(tick));
window.addEventListener('pageshow',event=>{if(event.persisted)location.reload();});
