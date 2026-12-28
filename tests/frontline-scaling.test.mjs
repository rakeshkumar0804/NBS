import {test} from 'node:test';
import assert from 'node:assert/strict';
import {FRONTLINE_LIMITS,waveTargetFor,pressureCapFor,reinforceDelayFor} from '../dist/frontline.js';
test('Wave target grows early then ceilings instead of scaling forever',()=>{
 assert.equal(waveTargetFor(1,'district'),9);
 assert.equal(waveTargetFor(2,'district'),12);
 assert.equal(waveTargetFor(5,'district'),21);
 assert.equal(waveTargetFor(1,'quarry'),11,'Redstone bonus preserved');
 for(let w=1;w<60;w++)assert.ok(waveTargetFor(w+1,'district')>=waveTargetFor(w,'district'),'monotonic');
 assert.equal(waveTargetFor(14,'district'),FRONTLINE_LIMITS.maxWaveTarget);
 assert.equal(waveTargetFor(100,'quarry'),FRONTLINE_LIMITS.maxWaveTarget);
});
test('Endless/Wave pressure cap and reinforcement pace both ceiling',()=>{
 assert.equal(pressureCapFor('standard','district',1),5);
 assert.equal(pressureCapFor('standard','quarry',1),6);
 assert.equal(pressureCapFor('veteran','quarry',99),FRONTLINE_LIMITS.maxEnemies);
 assert.equal(pressureCapFor('recruit','district',99),10);
 assert.equal(reinforceDelayFor(1),1.7);assert.equal(reinforceDelayFor(99),1);
 assert.equal(reinforceDelayFor(1,true),1.42);assert.equal(reinforceDelayFor(99,true),.8);
 for(let n=1;n<40;n++){assert.ok(pressureCapFor('standard','district',n+1)>=pressureCapFor('standard','district',n));assert.ok(reinforceDelayFor(n+1)<=reinforceDelayFor(n));}
});
