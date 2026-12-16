export const WIDTH=1000,HEIGHT=600;
const LIMIT=250,POINT_LIMIT=20000;
function validateStroke(s){
 if(!s||!/^#[0-9a-f]{6}$/i.test(s.color)||!Number.isFinite(s.width)||s.width<1||s.width>32||!Array.isArray(s.points)||!s.points.length||s.points.length>3000)throw Error('Invalid drawing stroke.');
 return {color:s.color,width:s.width,points:s.points.map(p=>{if(!Array.isArray(p)||p.length!==2||!p.every(Number.isFinite)||p[0]<0||p[0]>WIDTH||p[1]<0||p[1]>HEIGHT)throw Error('Invalid drawing point.');return p.map(n=>Math.round(n*10)/10);})};
}
export function parseDrawing(raw){
 if(!raw)return [];
 const data=JSON.parse(raw);
 if(data.version!==1||!Array.isArray(data.strokes)||data.strokes.length>LIMIT)throw Error('This saved drawing could not be read.');
 const strokes=data.strokes.map(validateStroke);
 if(strokes.reduce((n,s)=>n+s.points.length,0)>POINT_LIMIT)throw Error('Saved drawing exceeds the pad limit.');
 return strokes;
}
export function createDrawing(initial=[]){
 let strokes=initial.map(validateStroke),undo=[],redo=[];
 const remember=()=>{undo.push(strokes);if(undo.length>50)undo.shift();redo=[];};
 return {
 get strokes(){return strokes;},get canUndo(){return undo.length>0;},get canRedo(){return redo.length>0;},
 add(stroke){const next=validateStroke(stroke);if(strokes.length>=LIMIT||strokes.reduce((n,s)=>n+s.points.length,0)+next.points.length>POINT_LIMIT)throw Error('This pad is full. Download your drawing, or undo a few strokes.');remember();strokes=[...strokes,next];},
 undo(){if(!undo.length)return false;redo.push(strokes);strokes=undo.pop();return true;},
 redo(){if(!redo.length)return false;undo.push(strokes);strokes=redo.pop();return true;},
 clear(){if(!strokes.length)return;remember();strokes=[];},
 serialize(){return JSON.stringify({version:1,strokes});}
 };
}
