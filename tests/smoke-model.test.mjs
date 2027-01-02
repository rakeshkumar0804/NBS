import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from '../dist/vendor/three.module.js';
import * as E from '../dist/engine.js';
import {SMOKE_MODEL,buildSmokeModel,applySmokePin,smokePinState,smokeSpin,makeSmokeBodyTexture} from '../dist/smoke-model.js';
import {SMOKE} from '../dist/smoke.js';
import {THROW} from '../dist/throwables.js';
import {DUEL_KIT} from '../dist/duel.js';
import {kitForCharacter} from '../dist/characters.js';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const advance=(g,seconds)=>{for(let t=0;t<seconds-1e-7;t+=1/120)E.step(g,{},1/120);};

test('Smoke can model: grey-green metal can, rims, fuse, lever, pin, ring, band, NBS mark',()=>{
 const can=buildSmokeModel(THREE);
 assert.equal(can.name,'smoke-canister');
 for(const part of SMOKE_MODEL.parts)assert.ok(can.getObjectByName(part),'missing '+part);
 const body=can.getObjectByName('smoke-can');
 assert.ok(body.material.map,'can texture carries seams, band and stencil');
 assert.equal(body.geometry.type,'CylinderGeometry','metal can, not an oval grenade');
 assert.equal(SMOKE_MODEL.labelText,'NBS');assert.equal(SMOKE_MODEL.subText,'SMOKE');
 assert.ok(makeSmokeBodyTexture(THREE),'can texture builds headless');
 const rims=can.getObjectByName('smoke-rims');
 assert.ok(rims.children.length>=4,'rolled rims, lid and base');
 assert.ok(can.getObjectByName('smoke-fuse-body').position.y>.08,'fuse head on top');
 assert.ok(can.getObjectByName('smoke-lever-spoon'),'lever spoon down the side');
 assert.equal(can.getObjectByName('smoke-ring').geometry.type,'TorusGeometry','pull ring is a ring');
 assert.ok(can.getObjectByName('smoke-band'),'pale identification band');
});

test('Pin pull sequence: pin slides out, lever held, flips only on release; pop unchanged',()=>{
 const can=buildSmokeModel(THREE);
 const pin=can.getObjectByName('smoke-pin'),lever=can.getObjectByName('smoke-lever');
 applySmokePin(can,0,false);
 assert.equal(pin.position.x,0);assert.equal(lever.rotation.z,0,'lever held down');
 applySmokePin(can,.5,false);
 assert.ok(pin.position.x>.02&&pin.position.x<.085,'pin halfway out');
 assert.equal(lever.rotation.z,0,'lever still held while aiming');
 applySmokePin(can,1,false);
 assert.ok(Math.abs(pin.position.x-.085)<1e-9,'pin fully out');
 assert.ok(pin.visible,'pin still in hand before release — holding never pops it');
 applySmokePin(can,1,true);
 assert.ok(lever.rotation.z<-1.5,'lever flips away on release');
 assert.equal(pin.visible,false,'pin gone once thrown');
 assert.deepEqual(smokePinState(0),{pinOut:0,leverAngle:0,pinVisible:true});
 assert.equal(SMOKE_MODEL.pinPullSeconds,.35);
 // Pop timing and cloud unchanged.
 assert.equal(THROW.smoke.fuse,1);assert.equal(SMOKE.radius,5);assert.equal(SMOKE.duration,15);assert.equal(SMOKE.grow,2);
 const spinA=smokeSpin(0,3),spinB=smokeSpin(.5,3);
 assert.ok(Math.abs(spinB.x-spinA.x)>3,'thrown can tumbles');
});

test('Smoke in every mode and map with frag count rules; HUSH exception only',()=>{
 for(const opts of [{},{practice:true},{runMode:'story'},{runMode:'frontline'},
   {runMode:'frontline',daily:true,day:'2027-01-02'},{runMode:'frontline',wave:true}]){
  const g=E.createGame({seed:7,...opts});
  assert.equal(g.player.smokes,2,JSON.stringify(opts)+' starts with 2 smokes');
  assert.equal(g.player.smokes,g.player.frags,'same count as frags');
 }
 assert.equal(DUEL_KIT.smoke,1,'Duel kit: 1 smoke both sides, parity');
 assert.equal(kitForCharacter(DUEL_KIT,'hush').smoke,0,'HUSH carries no smoke');
 assert.equal(kitForCharacter(DUEL_KIT,'operator').smoke,1);
 // HUD counter + phone button in all modes, hidden only for HUSH.
 const game=read('dist/game.js');
 assert.match(game,/touchSmoke\.hidden=charId==='hush'/,'phone SMK hidden only for HUSH');
 assert.match(game,/'smoke-count'\)\.textContent=p\.smokes/,'HUD counter wired');
 // Throw works outside Duel and the canister pops on the 1s fuse.
 const g=E.createGame({seed:7});g.phase='active';
 Object.assign(g.player,{x:40,z:45,yaw:0,pitch:.1,throwCooldown:0,switching:0});
 assert.ok(E.throwSmoke(g),'campaign smoke throw works');
 assert.equal(g.player.smokes,1,'consumed like a frag');
 assert.ok(g.events.some(e=>e.type==='smokeThrow'),'throw event for raise + lever sound');
 advance(g,1.2);
 assert.ok(g.smokes.length>=1,'canister popped into a cloud');
});

test('AI smoke is telegraphed: windup with can in hand, then lobbed canister',()=>{
 const g=E.createGame({seed:11});g.phase='active';g.time=5;
 const e={id:99,role:'grenadier',x:0,y:0,z:28,eye:1.62,hp:115,maxHp:115,yaw:0,vx:0,vz:0,state:'patrol',alert:1,aim:0,cooldown:0,deploy:0,burst:0,shotTimer:0,strife:1,lastAttackAt:-1,fireReady:false,decision:.5,path:[],pathTimer:0,flank:1,hit:0,deadFor:0,roundsFired:0,reloadTime:0};
 g.enemies=[e];g.grenades=[];
 Object.assign(g.player,{x:0,z:46,y:0});
 // Drive the windup state the Duel utility decision sets, then step it out.
 e.smokeWindup=.45;e.smokeTarget={x:0,z:37};
 E.step(g,{},1/60);
 assert.equal(g.grenades.filter(b=>b.kind==='smoke').length,0,'windup before release');
 advance(g,.6);
 const can=g.grenades.find(b=>b.kind==='smoke'&&b.fromEnemy);
 assert.ok(can,'canister released after windup');
 assert.ok(can.fuse<=THROW.smoke.fuse,'pop fuse unchanged');
 const engine=read('dist/engine.js');
 assert.match(engine,/e\.smokeWindup=\.45;e\.smokeTarget=/,'utility decision starts the windup');
});

test('Can visible in hand aiming, TPP, AI windup and thrown; hollow tin bounce',()=>{
 const game=read('dist/game.js');
 assert.match(game,/throwAim\?\.kind==='smoke'/,'aiming shows the can');
 assert.match(game,/smokeModel\.root\.visible=true/,'in-hand viewmodel shown');
 assert.match(game,/smokePinAt=time;sound\.sound\('smokePin'\)/,'pin pull sound on aim');
 assert.match(game,/applySmokePin\(smokeModel\.can/,'pin animation driven in hand');
 assert.match(game,/smokeAim:throwAim/,'TPP told about the aim');
 assert.match(game,/smokeRaiseUntil=time\+\.38/,'tap-throw raise');
 const weapons=read('dist/weapons-view.js');
 assert.match(weapons,/models\.set\('smoke'/,'smoke viewmodel built');
 assert.match(weapons,/weapon-smoke/,'named viewmodel root');
 const player=read('dist/player-view.js');
 assert.match(player,/tppSmoke\.visible=!!smokeAim/,'TPP can while aiming');
 assert.match(player,/applySmokePin\(tppSmoke,smokePin,false\)/,'TPP pin pull');
 const agents=read('dist/agents-view.js');
 assert.match(agents,/b\.smokeCan\.visible=\(e\.smokeWindup\|\|0\)>0/,'AI can during windup');
 assert.match(agents,/applySmokePin\(b\.smokeCan/,'AI pin pull');
 const objective=read('dist/objective-view.js');
 assert.match(objective,/buildSmokeModel\(THREE,\{scale:1\.15\}\)/,'thrown can is the real model');
 assert.match(objective,/applySmokePin\(can,1,true\)/,'lever released in flight');
 assert.match(objective,/smokeSpin\(reducedMotion\?0:time,b\.id\)/,'thrown can tumbles, reduced motion still');
 const audio=read('dist/audio.js');
 assert.match(audio,/name==='smokeBounce'/,'bounce sound event');
 assert.match(audio,/Hollow tin can/,'distinct hollow tin, not the frag thud');
 assert.match(audio,/name==='smokePin'/,'pin pull sound');
 assert.match(audio,/name==='smokeThrow'/,'lever click on throw');
});
