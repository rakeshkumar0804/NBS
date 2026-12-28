import {test} from 'node:test';
import assert from 'node:assert/strict';
import {FRONTLINE_LIMITS,waveTargetFor} from '../dist/frontline.js';
test('Wave target grows early then ceilings instead of scaling forever',()=>{
 assert.equal(waveTargetFor(1,'district'),9);
 assert.equal(waveTargetFor(2,'district'),12);
 assert.equal(waveTargetFor(5,'district'),21);
 assert.equal(waveTargetFor(1,'quarry'),11,'Redstone bonus preserved');
 for(let w=1;w<60;w++)assert.ok(waveTargetFor(w+1,'district')>=waveTargetFor(w,'district'),'monotonic');
 assert.equal(waveTargetFor(14,'district'),FRONTLINE_LIMITS.maxWaveTarget);
 assert.equal(waveTargetFor(100,'quarry'),FRONTLINE_LIMITS.maxWaveTarget);
});
