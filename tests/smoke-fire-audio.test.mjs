import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as E from '../dist/engine.js';
import {MOLOTOV,molotovSmokeOut} from '../dist/molotov.js';
import {SMOKE,smokeVolume} from '../dist/smoke.js';
import {audibleStep,panFor} from '../dist/footsteps.js';
import {spatialMix} from '../dist/combat-feel.js';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const advance=(g,seconds)=>{for(let t=0;t<seconds-1e-7;t+=1/120)E.step(g,{},1/120);};
const thick=(x,z=0)=>({id:0,x,y:0,z,age:5,life:10});

test('Smoke puts out a fire its edge touches, centre never reaching it',()=>{
 const fire={x:0,y:0,z:0,age:2,life:6};
 // Full cloud radius 5 + pool 3.2: centres up to 8.2m apart still touch.
 // (id 0 drifts +0.27m in x by age 5, so place accordingly.)
 const edge=thick(7.8);assert.ok(Math.abs(smokeVolume(edge).x-8.07)<.01,'drifted centre 8.07m away');
 assert.equal(molotovSmokeOut(fire,[edge]),true,'edge overlap extinguishes');
 assert.equal(molotovSmokeOut(fire,[thick(8.3)]),false,'just clear of the pool does not');
 assert.equal(molotovSmokeOut(fire,[thick(0)]),true,'centred cloud still does');
 // Growing cloud: touch radius grows with the drawn cloud.
 const growing={id:0,x:4.6,y:0,z:0,age:1,life:14};
 assert.ok(smokeVolume(growing).radius<5,'still billowing');
 assert.equal(molotovSmokeOut(fire,[growing]),true,'billowing edge reaching the pool counts');
 // Height band: cloud a deck above does not smother the floor below.
 assert.equal(molotovSmokeOut(fire,[{...thick(0),y:3}]),false,'different height band');
});

test('Thin wisp and thin tail never put a fire out, even centred',()=>{
 const fire={x:0,y:0,z:0,age:2,life:6};
 assert.equal(molotovSmokeOut(fire,[{id:0,x:0,y:0,z:0,age:.2,life:14.8}]),false,'just-popped wisp');
 assert.equal(molotovSmokeOut(fire,[{id:0,x:0,y:0,z:0,age:14,life:1}]),false,'fading tail');
 assert.equal(molotovSmokeOut(fire,[{id:0,x:0,y:0,z:0,age:5,life:0}]),false,'dead cloud');
});

test('One cloud puts out every fire it touches; fire thrown into smoke smothers',()=>{
 const g=E.createGame({practice:true,seed:7});g.phase='active';g.enemies=[];g.events=[];
 const y=E.floorHeight(0,20);
 // Two pools 12m apart, one thick cloud between them touching both edges.
 g.fires=[-6,6].map((x,i)=>({id:i+1,x,y:E.floorHeight(x,20),z:20,age:2,life:6,tick:0,crackle:0,out:false,outAge:0,fromEnemy:false}));
 Object.assign(g.player,{x:0,z:34,y:E.floorHeight(0,34),hp:100});
 g.smokes.push({id:99,x:0,z:20,y,age:5,life:10});
 advance(g,.2);
 assert.equal(g.events.filter(e=>e.type==='molotovOut').length,2,'both fires hiss out');
 advance(g,1.2);assert.equal(g.fires.length,0,'both fully out');
 // Molotov landing inside an existing thick cloud: brief flare, then out,
 // never a full 6s burn.
 const h=E.createGame({practice:true,seed:7});h.phase='active';h.enemies=[];h.events=[];
 h.smokes.push({id:98,x:0,z:20,y,age:5,life:10});
 h.fires=[{id:1,x:0,y,z:20,age:0,life:6,tick:0,crackle:0,out:false,outAge:0,fromEnemy:true}];
 Object.assign(h.player,{x:0,z:34,y:E.floorHeight(0,34),hp:100});
 advance(h,.2);
 assert.ok(h.events.some(e=>e.type==='molotovOut'),'smothered on landing in smoke');
 advance(h,1.2);assert.equal(h.fires.length,0,'gone within the extinguish second');
});

test('Footsteps and shots stay audible in smoke: only walls muffle',()=>{
 // The audio model has no smoke input at all: gain/pan/frequency depend
 // on distance, pan and wall occlusion only, so inside/through/both-in
 // smoke are identical to clear air at the same geometry.
 const clear=spatialMix({distance:10,pan:.5});
 assert.ok(Math.abs(clear.gain-1/(1+7*.065))<1e-9,'shot gain at 10m: '+clear.gain);
 assert.equal(clear.pan,.5);assert.equal(clear.frequency,9600,'no lowpass muffle');
 const walled=spatialMix({distance:10,pan:.5,occluded:true});
 assert.ok(walled.gain<clear.gain*.3&&walled.frequency===950,'wall still muffles hard');
 const step=audibleStep({gait:'walk',distance:5});
 assert.equal(step.audible,true);assert.ok(Math.abs(step.volume-(1-5/16)**2)<1e-9,'step volume clear');
 assert.ok(audibleStep({gait:'walk',distance:5,occluded:true}).volume<step.volume/5,'wall quiets steps');
 assert.equal(audibleStep({gait:'sprint',distance:3,silent:true}).audible,false,'HUSH stays silent');
 assert.equal(panFor(0,5,0),1,'pan hard right');assert.equal(panFor(0,-5,0),-1,'pan hard left');
 // AI hearing likewise: smoke is not an input, walls and silence are.
 assert.equal(E.footstepHearing({speed:9.6}),15,'AI hears sprint 15m');
 assert.equal(E.footstepHearing({speed:9.6,occluded:true}),15*.45,'wall cuts AI hearing');
 assert.equal(E.footstepHearing({speed:9.6,silent:true}),0,'HUSH unheard');
 // Wiring: occlusion comes from lineOfSight (walls) only; the enemy-step
 // and enemy-shot handlers never consult smoke for sound — smoke only
 // dims the tracer/muzzle visual.
 const game=read('dist/game.js');
 assert.match(game,/occluded:!lineOfSight\(eye\(p\)/,'audio occlusion is walls only');
 assert.match(game,/Sound occlusion is walls only/,'rule stated at the source');
 const stepHandler=game.match(/if\(e\.type==='enemyStep'\)\{[^}]+\}/)[0];
 assert.doesNotMatch(stepHandler,/smoke/i,'step sound + visual cue ignore smoke');
 assert.match(game,/if\(e\.type==='enemyShot'\)\{sound\.sound\('enemy',\{\.\.\.audioPosition\(e\.origin\),weapon:e\.weapon\}\);const throughSmoke/,'shot sound unmodified by smoke');
 const index=read('dist/index.html');
 assert.match(index,/footsteps and shots stay audible inside and through it/,'help says sound stays');
 assert.match(index,/touching a molotov fire puts that fire out/,'help says touch puts fire out');
 assert.equal(SMOKE.radius,5);assert.equal(MOLOTOV.radius,3.2);
});
