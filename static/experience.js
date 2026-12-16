(()=>{'use strict';
const $=id=>document.getElementById(id);
let prefs={mood:'sky',type:'standard',companions:true};
try{const p=JSON.parse(localStorage.getItem('openbook-cafe-experience')||'null');if(p&&['sky','cream','evening'].includes(p.mood)&&['standard','comfortable'].includes(p.type)&&typeof p.companions==='boolean')prefs=p;}catch{}
function apply(){document.body.dataset.cafeMood=prefs.mood;document.body.classList.toggle('comfortable-reading',prefs.type==='comfortable');document.body.classList.toggle('companions-off',!prefs.companions);$('experience-mood').value=prefs.mood;$('experience-type').value=prefs.type;$('experience-companions').checked=prefs.companions;}
function store(){try{localStorage.setItem('openbook-cafe-experience',JSON.stringify(prefs));$('experience-status').textContent='Your café preferences are saved in this browser.';}catch{$('experience-status').textContent='Preferences apply for this visit; browser storage is unavailable.';}apply();}
$('experience-mood').onchange=e=>{prefs.mood=e.target.value;store();};
$('experience-type').onchange=e=>{prefs.type=e.target.value;store();};
$('experience-companions').onchange=e=>{prefs.companions=e.target.checked;store();};
$('experience-quiet').onclick=()=>{if($('ambient-toggle').getAttribute('aria-pressed')==='true')$('ambient-toggle').click();$('cat-motion').checked=true;$('cat-motion').dispatchEvent(new Event('change'));$('experience-status').textContent='A quieter corner: sounds off and companions paused.';};
apply();
})();