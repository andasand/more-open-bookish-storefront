import {FAMILY,parsePets,addPet} from './pet-model.mjs';
const $=id=>document.getElementById(id),status=$('pet-status');
let pets=[],lastRemoved=null;
try{pets=parsePets(localStorage.getItem('openbook-cafe-pets'));}catch{status.textContent='Saved companions could not be loaded. New additions will replace that saved list.';}
function persist(){try{localStorage.setItem('openbook-cafe-pets',JSON.stringify({version:1,pets}));return true;}catch{return false;}}
function companion(p,resident=false){
 const card=document.createElement('article');card.className='companion-card'+(p.puppy?' puppy':'');
 const hello=document.createElement('button');hello.className='companion-hello';hello.setAttribute('aria-label','Say hello to '+p.name);
 const icon=document.createElement('span');icon.className='companion-motion';icon.setAttribute('aria-hidden','true');icon.textContent=p.species==='cat'?'🐈':'🐕';
 const name=document.createElement('strong');name.textContent=p.name;const kind=document.createElement('small');kind.textContent=p.puppy?'Puppy':p.species==='cat'?'Cat':'Dog';
 hello.append(icon,name,kind);hello.addEventListener('click',()=>{if($('cat-motion').checked){status.textContent=p.name+' is keeping you quiet company.';return;}card.classList.toggle('greeting');status.textContent=p.name+(p.species==='dog'?' gives a little tail-wagging welcome.':' stretches and comes over to say hello.');});card.append(hello);
 if(!resident){const remove=document.createElement('button');remove.className='cafe-link';remove.textContent='Back to the basket';remove.addEventListener('click',()=>{lastRemoved={pet:p,index:pets.findIndex(x=>x.id===p.id)};pets=pets.filter(x=>x.id!==p.id);const saved=persist();render();$('pet-undo').hidden=false;status.textContent=p.name+' is resting offstage.'+(saved?' You can undo this.':' This change could not be saved.');});card.append(remove);}
 return card;
}
function render(){const list=$('guest-pets');list.replaceChildren();pets.forEach(p=>list.append(companion(p)));$('pet-count').textContent=pets.length+' of 8 companions in your private corner.';}
FAMILY.forEach(p=>$('family-pets').append(companion(p,true)));render();
$('pet-form').addEventListener('submit',event=>{
 event.preventDefault();const name=$('pet-name').value,species=$('pet-species').value;
 try{pets=addPet(pets,{id:crypto.randomUUID(),name,species,puppy:$('pet-puppy').checked});const saved=persist();render();status.textContent=pets.at(-1).name+' has joined your corner.'+(saved?' Remembered in this browser.':' Browser storage is unavailable; this visit only.');$('pet-form').reset();$('pet-puppy').disabled=true;}
 catch(e){status.textContent=e.message;}
});
$('pet-undo').onclick=()=>{if(!lastRemoved||pets.length>=8)return;pets.splice(Math.max(0,lastRemoved.index),0,lastRemoved.pet);const name=lastRemoved.pet.name;lastRemoved=null;persist();render();$('pet-undo').hidden=true;status.textContent=name+' is back beside you.';};
$('pet-species').onchange=()=>{$('pet-puppy').disabled=$('pet-species').value!=='dog';if($('pet-puppy').disabled)$('pet-puppy').checked=false;};
