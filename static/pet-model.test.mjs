import test from 'node:test';
import assert from 'node:assert/strict';
import {FAMILY,addPet,parsePets,normalizePet} from './pet-model.mjs';
test('Mama and the three named puppies are residents',()=>{assert.deepEqual(FAMILY.map(p=>p.name),['Mama','Comet','Reborn','Night']);assert.equal(FAMILY.filter(p=>p.puppy).length,3);});
test('cats and dogs survive serialization with their own names',()=>{const pets=addPet(addPet([],{id:'one',name:' Luna ',species:'cat'}),{id:'two',name:'Chai',species:'dog',puppy:true});assert.deepEqual(parsePets(JSON.stringify({version:1,pets})),pets);assert.equal(pets[0].name,'Luna');});
test('species, empty names and duplicate identifiers are rejected',()=>{assert.throws(()=>normalizePet({id:'one',name:' ',species:'cat'}));assert.throws(()=>normalizePet({id:'one',name:'Bird',species:'bird'}));const pets=addPet([],{id:'one',name:'Nala',species:'cat'});assert.throws(()=>addPet(pets,pets[0]));});
test('the private corner is bounded without losing existing pets',()=>{let pets=[];for(let i=0;i<8;i++)pets=addPet(pets,{id:'pet-'+i,name:'Cat '+i,species:'cat'});assert.throws(()=>addPet(pets,{id:'ninth',name:'One more',species:'dog'}));assert.equal(pets.length,8);});
