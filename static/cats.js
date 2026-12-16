(()=>{'use strict';
const stage=document.getElementById('cat-playground'),label=document.getElementById('cat-behavior'),pause=document.getElementById('cat-motion'),button=document.getElementById('cat-pause');
const scenes=[['watch','Tig watches the birds while Beans guards the wool.'],['stretch','A long stretch. A tiny yawn. Important cat business.'],['chase','Zoomies! Beans leads a chase across the café.'],['tussle','A playful tussle: paws, a tumble, and absolutely no winner.'],['groom','Beans tidies up while Tig pretends nothing happened.'],['nap','Both cats have decided that doing nothing is the next activity.']];
let index=0;
function next(){index=(index+1)%scenes.length;stage.dataset.behavior=scenes[index][0];label.textContent=scenes[index][1];}
function sync(){button.textContent=pause.checked?'Resume cats':'Pause cats';button.setAttribute('aria-pressed',String(pause.checked));document.getElementById('cat-next').disabled=pause.checked;}
button.onclick=()=>{pause.checked=!pause.checked;pause.dispatchEvent(new Event('change'));};
pause.addEventListener('change',sync);
document.getElementById('cat-next').onclick=next;
document.getElementById('cat-tig').onclick=()=>{if(!pause.checked){index=0;next();}};
document.getElementById('cat-beans').onclick=()=>{if(!pause.checked){index=3;next();}};
const timer=setInterval(()=>{if(!pause.checked&&!document.hidden)next();},10000);
window.addEventListener('pagehide',()=>clearInterval(timer));sync();
})();