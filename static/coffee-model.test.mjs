import test from 'node:test';
import assert from 'node:assert/strict';
import {CUP_DURATION,freshCup,readCup,cupProgress} from './coffee-model.mjs';
test('cup drains over exactly thirty minutes and clamps at empty',()=>{const c=freshCup('Arabica',1000);assert.equal(CUP_DURATION,1800000);assert.equal(cupProgress(c,1000).level,1);assert.equal(cupProgress(c,1000+CUP_DURATION/2).level,.5);assert.equal(cupProgress(c,1000+CUP_DURATION).empty,true);assert.equal(cupProgress(c,1000+CUP_DURATION*2).level,0);});
test('reload preserves the original start time and elapsed progress',()=>{const c=freshCup('Robusta',1000);const restored=readCup(JSON.stringify(c),601000);assert.equal(restored.startedAt,1000);assert.equal(cupProgress(restored,601000).remaining,1200000);});
test('refill creates a fresh full cup with the selected coffee',()=>{const old=freshCup('Arabica',1000),next=freshCup('Espresso',1000000);assert.equal(cupProgress(next,1000000).level,1);assert.notEqual(next.startedAt,old.startedAt);assert.equal(next.name,'Espresso');});
test('invalid saved clocks and future timestamps do not create stuck timers',()=>{assert.equal(readCup('broken'),null);assert.equal(readCup('{"version":1,"name":"Cup","startedAt":9999999}',1000),null);assert.equal(readCup('{"version":2,"name":"Cup","startedAt":0}',1000),null);assert.equal(cupProgress(freshCup('Cup',1000),0).level,1);});
