import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {guardedFlash,flashScale} from '../dist/flash-guard.js';
const game=readFileSync(new URL('../dist/game.js',import.meta.url),'utf8');
const blast=readFileSync(new URL('../dist/explosion-view.js',import.meta.url),'utf8');
const agents=readFileSync(new URL('../dist/agents-view.js',import.meta.url),'utf8');
test('reduced motion caps every flash kind, normal play untouched',()=>{
 for(const[kind,normal]of[['damage',.7],['lowHp',.14],['heal',.4],['blast',1],['muzzle',.92]]){
  assert.equal(guardedFlash(kind,normal,false),normal,kind+' normal');
  const capped=guardedFlash(kind,normal,true);
  assert.ok(capped>0&&capped<normal,kind+' capped but still visible: '+capped);
 }
 assert.equal(flashScale('light',false),1);
 assert.ok(flashScale('light',true)<.5,'blast/muzzle light dimmed');
 assert.equal(guardedFlash('unknown',.9,true),.9,'unknown kinds pass through');
 assert.equal(guardedFlash('damage',NaN,true),0,'non-finite stays 0');
});
test('all flash surfaces route through the guard',()=>{
 assert.match(game,/guardedFlash\('damage',\.7,settings\.reducedMotion\)/);
 assert.match(game,/guardedFlash\('heal',\.4,settings\.reducedMotion\)/);
 assert.match(game,/explosionView\.burst\(e,\{reducedMotion:settings\.reducedMotion\}\)/);
 assert.match(game,/flashScale\('light',settings\.reducedMotion\)/,'player muzzle light');
 assert.match(game,/classList\.toggle\('pop',!settings\.reducedMotion/,'hitmarker pop skipped');
 assert.match(blast,/guardedFlash\('blast'/);
 assert.match(blast,/flashScale\('fire',s\.reducedMotion\)/);
 assert.match(agents,/guardedFlash\('muzzle',\.92,reducedMotion\)/,'enemy muzzle flash');
});
