export const CUP_DURATION=30*60*1000;
export function freshCup(name,now=Date.now()){
 if(!Number.isFinite(now)||now<0)throw Error('Invalid cup time.');
 return {version:1,name:typeof name==='string'&&name.trim()?name.trim().slice(0,80):'Your coffee',startedAt:now};
}
export function readCup(raw,now=Date.now()){
 if(!raw)return null;
 try{const s=JSON.parse(raw);if(s.version!==1||typeof s.name!=='string'||!s.name.trim()||s.name.length>80||!Number.isFinite(s.startedAt)||s.startedAt<0||s.startedAt>now+60000)return null;return {version:1,name:s.name,startedAt:s.startedAt};}catch{return null;}
}
export function cupProgress(cup,now=Date.now()){
 const elapsed=Math.max(0,now-cup.startedAt),remaining=Math.max(0,CUP_DURATION-elapsed);
 return {remaining,level:remaining/CUP_DURATION,empty:remaining===0};
}
