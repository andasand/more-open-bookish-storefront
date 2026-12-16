import {parseDrawing} from './pad-model.mjs';
export const READINGS=[
 {id:'bradbury',title:'Ray Bradbury: The Art of Fiction No. 203',kind:'Interview',url:'https://www.theparisreview.org/interviews/6012/the-art-of-fiction-no-203-ray-bradbury'},
 {id:'reading',title:'What We See When We Read',kind:'Essay',url:'https://www.theparisreview.org/blog/2014/08/14/what-we-see-when-we-read/'},
 {id:'hope',title:'Hope is the thing with feathers',kind:'Poem by Emily Dickinson',url:'https://poets.org/poem/hope-thing-feathers-254'}
];
const line=(color,width,points)=>({color,width,points});
const circle=(cx,cy,r)=>Array.from({length:49},(_,i)=>[cx+Math.cos(i*Math.PI/24)*r,cy+Math.sin(i*Math.PI/24)*r]);
export const VISITORS=[
 {id:'maya',name:'Maya Chen',intro:'A designer making room for a small personal project.',coffee:['Ethiopian Arabica','Italian-style Espresso'],reading:['bradbury','hope'],
 note:'A small beginning\n\nI keep waiting for a whole free weekend to start my idea. What if I gave it twenty quiet minutes instead?\n\nThis week: sketch a tiny community bookshelf, ask one friend what they would put on it, and see what happens.',
 drawing:{version:1,strokes:[line('#174566',7,[[180,470],[180,160],[790,160],[790,470],[180,470]]),line('#009edb',6,[[180,315],[790,315]]),line('#a55c42',24,[[240,280],[240,205]]),line('#009edb',30,[[300,280],[300,210]]),line('#405845',28,[[365,280],[350,210]]),line('#174566',6,[[265,430],[425,400],[425,435],[590,410]])]},
 steps:[['coffee','Ordered Ethiopian Arabica — virtual cup, no charge.'],['read','Read the Bradbury interview (scripted).'],['note','Saved a notepad about making room for a personal project.'],['drawing','Saved a sketch of a community bookshelf.'],['read','Read Hope is the thing with feathers (scripted).'],['coffee','Ordered a fresh Italian-style Espresso.']]},
 {id:'leo',name:'Leo Martins',intro:'An engineer thinking about a more open way to work.',coffee:['Sumatran Robusta'],reading:['reading'],
 note:'A clearer working week\n\nWhat do I know, what am I assuming, and who has not had a chance to speak?\n\nAt the next planning conversation, I want to ask one honest question and write down the answer before proposing a solution.',
 drawing:{version:1,strokes:[line('#009edb',6,circle(500,290,130)),line('#174566',7,[[370,290],[630,290]]),line('#a55c42',7,[[500,160],[500,420]]),line('#009edb',6,[[230,475],[365,400],[500,475],[635,400],[770,475]])]},
 steps:[['coffee','Ordered Sumatran Robusta — virtual cup, no charge.'],['read','Read What We See When We Read (scripted).'],['note','Saved a notepad with questions for the next planning conversation.'],['drawing','Saved a drawing of a round table and connected paths.'],['quiet','Spent a quiet moment beside Tig and Nala.']]}
];
export function makeVisit(id,now=Date.now()){
 const visitor=VISITORS.find(v=>v.id===id);if(!visitor||!Number.isFinite(now))throw Error('Unknown demo visitor.');
 const startedAt=now-25*60000;
 return {id,generatedAt:now,note:visitor.note,drawing:parseDrawing(JSON.stringify(visitor.drawing)),coffees:visitor.coffee.map((name,i)=>({name,orderedAt:startedAt+visitor.steps.map((step,index)=>step[0]==='coffee'?index:-1).filter(index=>index>=0)[i]*4*60000})),readings:[...visitor.reading],timeline:visitor.steps.map(([kind,label],i)=>({kind,label,at:startedAt+i*4*60000}))};
}
export function parseVisits(raw){
 const data=JSON.parse(raw);if(data.version!==1||!Array.isArray(data.visits)||data.visits.length!==2)throw Error('Invalid demo visits.');
 if(new Set(data.visits.map(v=>v.id)).size!==2)throw Error('Duplicate demo visitors.');
 return data.visits.map(v=>{
 if(!VISITORS.some(p=>p.id===v.id)||typeof v.note!=='string'||v.note.length>12000||!Number.isFinite(v.generatedAt)||!Array.isArray(v.readings)||v.readings.some(id=>!READINGS.some(r=>r.id===id))||!Array.isArray(v.coffees)||v.coffees.length>8||v.coffees.some(c=>typeof c.name!=='string'||c.name.length>80||!Number.isFinite(c.orderedAt))||!Array.isArray(v.timeline)||v.timeline.length>20||v.timeline.some(e=>typeof e.label!=='string'||e.label.length>400||typeof e.kind!=='string'||!Number.isFinite(e.at)))throw Error('Invalid saved demo visitor.');
 return {...v,drawing:parseDrawing(JSON.stringify({version:1,strokes:v.drawing}))};
 });
}
