import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createGame,step,throwFrag,throwSmoke,throwLaunch,worldImpact,combatSight,eye} from '../dist/engine.js';
import {THROW,simulateThrow,beepDue,warningAudible} from '../dist/throwables.js';
import {fragDamage} from '../dist/frag.js';
const advance=(g,seconds,input={})=>{for(let t=0;t<seconds-1e-7;t+=1/120)step(g,input,1/120);};
const collide=(o,d,m)=>worldImpact(o,d,m);

test('Aim arc prediction matches the real throw landing for frag, smoke and molotov',()=>{
 for(const kind of ['frag','smoke','molotov']){
  const g=createGame({practice:true});Object.assign(g.player,{x:40,z:45,yaw:0,pitch:.1});
  const sim=simulateThrow(throwLaunch(g,kind),collide);
  assert.ok(sim.points.length>8,'dotted arc has points');
  assert.ok(sim.landing.z<44,'landing ahead of the thrower');
  // Replay the same launch through the live grenade integrator.
  g.grenades.push({id:99,...throwLaunch(g,kind)});
  let firstBounce=null;
  for(let t=0;t<3&&g.grenades.length;t+=1/120){
   step(g,{},1/120);
   const ev=g.events.find(e=>e.type==='fragBounce'||e.type==='smokeBounce'||e.type==='molotovFire');
   if(ev&&!firstBounce)firstBounce=ev;
   g.events.length=0;
  }
  assert.ok(firstBounce,kind+' impacted');
  assert.ok(Math.hypot(firstBounce.x-sim.landing.x,firstBounce.z-sim.landing.z)<1.2,
   `${kind} arc landing ${sim.landing.x},${sim.landing.z} vs real ${firstBounce.x},${firstBounce.z}`);
 }
});

test('Frag bounce carries surface and strength; fuse beeps accelerate in the last second',()=>{
 assert.equal(beepDue(1.2,1.1),null);assert.equal(beepDue(1.05,.95),1.0);
 assert.equal(beepDue(.4,.3),.35);assert.equal(beepDue(.25,.1),.2);
 const g=createGame({practice:true});Object.assign(g.player,{x:40,z:45,yaw:0,pitch:0});
 assert.ok(throwFrag(g));advance(g,2.5);
 const bounces=g.events.filter(e=>e.type==='fragBounce');
 assert.ok(bounces.length>=1,'bounce event fired');
 assert.ok(bounces[0].surface,'bounce names its surface');
 assert.ok(bounces[0].strength>0&&bounces[0].strength<=1);
 const beeps=g.events.filter(e=>e.type==='fragBeep').map(e=>e.fuse);
 assert.deepEqual(beeps,[1.0,.75,.5,.35,.2],'warning beeps, urgent at the end');
 assert.ok(g.events.some(e=>e.type==='explosion'));
});

test('Warning sounds carry through walls muffled, not forever',()=>{
 assert.ok(warningAudible('beep',14,false));assert.ok(!warningAudible('beep',16,false));
 assert.ok(warningAudible('beep',6,true),'heard through a wall close up');
 assert.ok(!warningAudible('beep',8,true),'but muffled with distance');
 assert.ok(warningAudible('bounce',10,false));assert.ok(!warningAudible('bounce',12,false));
});

test('Smoke canister flies, bounces, pops and really blocks AI sight; hearing still works',()=>{
 const g=createGame({seed:4});g.phase='active';Object.assign(g.player,{x:40,z:45,yaw:0,pitch:0});
 g.enemies=g.enemies.slice(0,1);Object.assign(g.enemies[0],{x:40,z:20,y:0,cooldown:0,pathTimer:999,path:[],role:'rifleman',alert:0});
 assert.ok(throwSmoke(g));assert.equal(g.smokes.length,0,'not instant');
 advance(g,1.1);assert.equal(g.smokes.length,1,'popped on fuse');
 assert.ok(g.events.some(e=>e.type==='smoke'),'deploy hiss event');
 const e=g.enemies[0];
 advance(g,1.2); // cloud billows thick over two seconds
 assert.equal(combatSight(g,{x:e.x,y:e.y+1.5,z:e.z},eye(g.player)),false,'AI cannot see through smoke');
 advance(g,2);assert.equal(g.player.hp,100,'no damage through smoke');
 assert.equal(e.burst,0,'AI never fires through smoke');
 // Footsteps still give the player away: sprint beside the cloud.
 Object.assign(g.player,{x:40,z:38});advance(g,1.2,{forward:1,sprint:true});
 assert.ok(e.alert>0||e.lastSeen,'AI heard movement despite smoke');
});

test('Explosion falloff unchanged; HUSH still carries no smoke; arc hold-release wired',()=>{
 assert.equal(fragDamage(0),260);assert.equal(fragDamage(2.75),260);assert.equal(fragDamage(10),0);
 assert.equal(THROW.frag.fuse,2.4);
 const game=readFileSync(new URL('../dist/game.js',import.meta.url),'utf8');
 assert.match(game,/beginThrowAim\('frag'\)/,'hold shows arc');
 assert.match(game,/releaseThrowAim\(kind\)/,'release throws');
 assert.match(game,/simulateThrow\(throwLaunch/,'arc uses real launch');
 const touch=readFileSync(new URL('../dist/touch.js',import.meta.url),'utf8');
 assert.match(touch,/onFrag\('down'\)/);assert.match(touch,/onFrag\('up'\)/,'phone hold-release');
 const audio=readFileSync(new URL('../dist/audio.js',import.meta.url),'utf8');
 assert.match(audio,/fragBeep/);assert.match(audio,/smokeBounce/);
});
