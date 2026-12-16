export const PET_LIMIT=8;
export const FAMILY=[
 {id:'mama',name:'Mama',species:'dog',puppy:false},
 {id:'comet',name:'Comet',species:'dog',puppy:true},
 {id:'reborn',name:'Reborn',species:'dog',puppy:true},
 {id:'night',name:'Night',species:'dog',puppy:true}
];
export function normalizePet(p){
 if(!p||typeof p.name!=='string'||typeof p.id!=='string'||!['cat','dog'].includes(p.species)||!/^[-a-zA-Z0-9]{1,80}$/.test(p.id))throw Error('Choose a cat or dog and give them a name.');
 const name=p.name.trim().replace(/\s+/g,' ');
 if(!name||Array.from(name).length>24||/[\u0000-\u001f\u007f]/.test(name))throw Error('Use a name between 1 and 24 characters.');
 return {id:p.id,name,species:p.species,puppy:p.species==='dog'&&p.puppy===true};
}
export function parsePets(raw){
 if(!raw)return [];
 const d=JSON.parse(raw);if(d.version!==1||!Array.isArray(d.pets)||d.pets.length>PET_LIMIT)throw Error('Saved companions could not be loaded.');
 const pets=d.pets.map(normalizePet);if(new Set(pets.map(p=>p.id)).size!==pets.length)throw Error('Duplicate companion identifiers.');return pets;
}
export function addPet(pets,pet){
 if(pets.length>=PET_LIMIT)throw Error('Your corner has room for eight companions. Enjoy the company already here.');
 const next=normalizePet(pet);if(pets.some(p=>p.id===next.id))throw Error('That companion is already here.');
 return [...pets,next];
}
