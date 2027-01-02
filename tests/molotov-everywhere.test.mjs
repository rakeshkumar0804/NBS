import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as E from '../dist/engine.js';
import * as S from '../dist/story.js';
import {recordFrontlineKill} from '../dist/frontline.js';
import {MOLOTOV,molotovDamage} from '../dist/molotov.js';
const advance=(g,seconds,input={})=>{for(let t=0;t<seconds-1e-7;t+=1/120)E.step(g,input,1/120);};
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');

test('Molotov in every mode with frag count rules: 2 carried, throw works outside Duel',()=>{
 for(const opts of [{},{practice:true},{runMode:'story'},{runMode:'frontline'},
   {runMode:'frontline',daily:true,day:'2027-01-02'},{runMode:'frontline',wave:true}]){
  const g=E.createGame({seed:7,...opts});
  assert.equal(g.player.molotovs,2,JSON.stringify(opts)+' starts with 2 molotovs');
  assert.equal(g.player.molotovs,g.player.frags,'same count as frags');
 }
 const g=E.createGame({seed:7});g.phase='active';
 Object.assign(g.player,{x:40,z:45,yaw:0,pitch:.1,throwCooldown:0,switching:0});
 assert.ok(E.throwMolotov(g),'campaign molotov throw works');
 assert.equal(g.player.molotovs,1,'consumed like a frag');
 advance(g,2);
 assert.ok(g.fires.length>=1,'fire ignited on impact');
 assert.equal(MOLOTOV.radius,3.2);assert.equal(MOLOTOV.duration,6,'fire balance unchanged');
 assert.ok(molotovDamage(0,1)>0&&molotovDamage(3.2,1)===0);
});

test('Resupply and rewards refill molotov exactly like frag, capped at 2',()=>{
 const g=E.createGame({practice:true});
 Object.assign(g.player,{x:-5,z:47,medkits:3,smokes:2,frags:0,molotovs:0});
 assert.ok(E.resupply(g));assert.equal(g.player.frags,1);assert.equal(g.player.molotovs,1);
 // Everything full except molotov: cache must still open for it.
 const h=E.createGame({practice:true});
 Object.assign(h.player,{x:-5,z:47,medkits:3,smokes:2,frags:2,molotovs:1});
 for(const w of E.WEAPONS)h.player.inventory[w.id].reserve=w.maxReserve;
 assert.ok(E.resupply(h),'cache opens for the missing molotov');
 assert.equal(h.player.molotovs,2);
 h.supplies.forEach(s=>s.used=false);
 assert.equal(E.resupply(h),false,'fully stocked cache stays shut');
 // Frontline ordnance streak also grants one.
 const f=E.createGame({runMode:'frontline',seed:19});f.frontline.state='fighting';
 f.player.frags=0;f.player.molotovs=0;
 for(let i=1;i<=6;i++)recordFrontlineKill(f,100);
 assert.equal(f.player.frags,1);assert.equal(f.player.molotovs,1,'streak 6 ordnance includes molotov');
});

test('Old story saves load untouched; checkpoint restore carries molotovs',()=>{
 const old={version:1,checkpoints:{standard:{chapter:S.STORY_ID,stage:2,difficulty:'standard',seed:88,elapsed:50,stats:{kills:5,score:1234}}},completed:{recruit:{score:300,seconds:60,kills:10}}};
 const save=S.cleanStorySave(JSON.parse(JSON.stringify(old)));
 assert.equal(save.checkpoints.standard.stage,2,'old checkpoint shape still valid');
 assert.equal(save.completed.recruit.score,300,'completed progress preserved');
 const g=E.createGame({runMode:'story',storyCheckpoint:save.checkpoints.standard});
 assert.equal(g.story.stage,2);assert.equal(g.player.molotovs,2,'restore gives full molotovs');
 assert.equal(g.stats.score,1234,'stats restored, progress not reset');
 assert.equal(S.STORY_SAVE_KEY,'kinetic-black-signal-v1','save key unchanged');
});

const grenadier=(extra={})=>({id:99,role:'grenadier',x:0,y:0,z:28,eye:1.62,hp:115,maxHp:115,yaw:0,vx:0,vz:0,state:'patrol',alert:1,aim:0,cooldown:0,deploy:0,burst:0,shotTimer:0,strife:1,lastAttackAt:-1,fireReady:false,decision:.5,path:[],pathTimer:0,flank:1,hit:0,deadFor:0,roundsFired:0,reloadTime:0,molotovsLeft:1,...extra});

test('AI grenadier: telegraphed molotov once, then frag; knowledge-gated',()=>{
 const g=E.createGame({seed:42});g.phase='active';g.time=5;g.enemies=[grenadier()];g.grenades=[];
 Object.assign(g.player,{x:0,z:46,y:0});
 E.step(g,{},1/60);
 assert.ok(g.events.some(e=>e.type==='enemyUtility'&&e.kind==='molotov'),'INCOMING MOLOTOV warning first');
 assert.equal(g.grenades.length,0,'windup before release');
 advance(g,.7);
 const mol=g.grenades.find(b=>b.kind==='molotov'&&b.fromEnemy);
 assert.ok(mol,'molotov released after windup');
 assert.equal(g.enemies[0].molotovsLeft,0,'one per enemy');
 // Cooldown over: next utility is a frag, count limit holds.
 g.grenades=[];g.events=[];g.time+=13;g.enemies[0].cooldown=0;g.enemies[0].aim=0;
 Object.assign(g.player,{x:0,z:46,y:0,hp:100});
 E.step(g,{},1/60);
 assert.ok(g.events.some(e=>e.type==='enemyGrenade'),'frag warning first');
 advance(g,.7);
 assert.ok(g.grenades.some(b=>b.kind==='frag'&&b.fromEnemy),'then back to frags');
 // No knowledge, no throw: unseen player far away.
 const h=E.createGame({seed:42});h.phase='active';h.time=5;h.grenades=[];
 h.enemies=[grenadier({alert:0})];Object.assign(h.player,{x:40,z:46,y:0});
 advance(h,1);
 assert.equal(h.grenades.length,0,'never throws at a hidden player');
 // Teammate beside the target: frag instead of burning its own side.
 const k=E.createGame({seed:42});k.phase='active';k.time=5;k.grenades=[];
 k.enemies=[grenadier(),grenadier({id:100,x:1,z:45,role:'rifleman',molotovsLeft:0})];
 Object.assign(k.player,{x:0,z:46,y:0});
 E.step(k,{},1/60);
 assert.ok(!k.events.some(e=>e.type==='enemyUtility'&&e.kind==='molotov'),'no molotov onto a teammate');
});

test('AI flees fire on the ground, whoever threw it',()=>{
 const g=E.createGame({seed:42});g.phase='active';g.time=5;
 const e=grenadier({role:'rifleman',molotovsLeft:0,x:0,z:20,alert:0});
 g.enemies=[e];Object.assign(g.player,{x:40,z:46,y:0});
 g.fires=[{id:1,x:0,y:0,z:20,age:0,life:6,tick:0,fromEnemy:false}];
 advance(g,1.2);
 assert.ok(Math.hypot(e.x,e.z-20)>2,'enemy moved out of the burning area');
});

test('HUD, phone button and help show molotov in every mode; refill moved to O',()=>{
 const game=read('dist/game.js'),html=read('dist/index.html'),readme=read('README.md');
 assert.ok(!game.includes("kind==='molotov'&&!game.duel"),'no Duel gate on throw aim');
 assert.match(game,/molotovSlot\.hidden=false/,'HUD slot always shown');
 assert.match(game,/touchMolotov\.hidden=false/,'phone MOL button always shown');
 assert.match(html,/id="molotov-slot"><kbd>B<\/kbd><b id="molotov-count">2</,'slot visible, count 2');
 assert.match(html,/id="touch-molotov"/,'phone button exists');
 assert.ok(!html.includes('MOL (molotov, Duel)'),'help no longer Duel-only');
 assert.match(readme,/B molotov \(every mode\)/);
 assert.match(game,/code==='KeyO'&&game\.training/,'training refill on O, B stays molotov');
});
