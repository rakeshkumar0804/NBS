import test from 'node:test';import assert from 'node:assert/strict';
import {KNIFE,isBackstab,knifeDamage,knifeInArc,knifeSpeedScale} from '../dist/knife.js';
import {createGame,step,switchWeapon,quickMelee,knifeSlash,currentWeapon,footstepHearing} from '../dist/engine.js';
import {createAbilityState,tryUseAbility,deathCauseLabel} from '../dist/characters.js';
import {DEFAULT_BINDS,BIND_LABELS} from '../dist/input.js';

function arena(enemyYaw=Math.PI){
 const g=createGame({seed:12});g.practice=true;g.phase='active';g.events=[];
 Object.assign(g.player,{x:40,y:0,z:45,yaw:0,pitch:0,hp:100,weapon:'rifle',knifeCooldown:0,switching:0});
 const e={id:99,role:'rifleman',character:'operator',ability:createAbilityState('operator'),
  x:40,y:0,z:44.1,eye:1.62,hp:100,maxHp:100,yaw:enemyYaw,vx:0,vz:0,state:'patrol',alert:0,aim:0,
  cooldown:0,deploy:0,burst:0,shotTimer:0,strife:1,lastAttackAt:-1,fireReady:false,decision:.5,
  path:[],pathTimer:999,flank:1,hit:0,deadFor:0,roundsFired:0,reloadTime:0,stagger:0,stance:0,
  lastSeen:null,contactAge:99,radio:0,tacticTime:0,reposition:0,stepTravel:0};
 g.enemies=[e];return {g,e};
}

test('knife: numbers pinned — speed, damage, range, cooldown',()=>{
 assert.equal(KNIFE.speedScale,1.13);assert.equal(knifeSpeedScale(true),1.13);assert.equal(knifeSpeedScale(false),1);
 assert.equal(KNIFE.frontDamage,55);assert.equal(KNIFE.backstabDamage,150);
 assert.equal(KNIFE.range,2.2);assert.equal(KNIFE.cooldown,.45);assert.equal(KNIFE.aiWindup,.35);
 assert.equal(DEFAULT_BINDS.melee,'KeyY');assert.equal(BIND_LABELS.melee,'Quick knife');
 const codes=Object.values(DEFAULT_BINDS);assert.equal(new Set(codes).size,codes.length,'binds unique');
});

test('knife: backstab only from behind, arc and range enforced',()=>{
 const atk={x:0,y:0,z:0,yaw:0};
 assert.ok(isBackstab(atk,{x:0,y:0,z:-1.5,yaw:0}),'target facing away = backstab');
 assert.ok(!isBackstab(atk,{x:0,y:0,z:-1.5,yaw:Math.PI}),'target facing attacker = front');
 assert.equal(knifeDamage(atk,{x:0,y:0,z:-1.5,yaw:0}),150);
 assert.equal(knifeDamage(atk,{x:0,y:0,z:-1.5,yaw:Math.PI}),55);
 assert.ok(knifeInArc(atk,{x:0,y:0,z:-2}));
 assert.ok(!knifeInArc(atk,{x:0,y:0,z:-2.5}),'out of range');
 assert.ok(!knifeInArc(atk,{x:0,y:0,z:1.5}),'behind attacker');
 assert.ok(!knifeInArc(atk,{x:1.8,y:0,z:-.4}),'outside arc');
});

test('knife: equip on 7-slot, +13% movement, quick melee keeps weapon',()=>{
 const {g,e}=arena();
 assert.ok(switchWeapon(g,'knife'));assert.equal(currentWeapon(g).id,'knife');
 g.player.switching=0;
 const x0=g.player.x,z0=g.player.z;
 step(g,{forward:1},1/60);
 const knifeSpeed=Math.hypot(g.player.x-x0,g.player.z-z0)*60;
 assert.ok(Math.abs(knifeSpeed-6.9*1.13)<.05,`knife walk ${knifeSpeed}`);
 // back to rifle, quick slash still lands and rifle stays equipped
 assert.ok(switchWeapon(g,'rifle'));g.player.switching=0;g.player.knifeCooldown=0;
 Object.assign(g.player,{x:40,z:45,yaw:0});
 const r=quickMelee(g);
 assert.ok(r.hit);assert.equal(e.hp,45,'front slash 55');
 assert.equal(g.player.weapon,'rifle','quick melee returns to weapon');
 assert.equal(quickMelee(g),null,'cooldown blocks instant second slash');
});

test('knife: backstab kills, BRICK shield eats front slash only',()=>{
 const {g,e}=arena(0); // enemy facing north, player behind
 const r=knifeSlash(g);
 assert.ok(r.backstab);assert.equal(e.hp,0,'150 backstab kills 100 HP');
 const s=arena(Math.PI);s.e.character='brick';s.e.ability=createAbilityState('brick');tryUseAbility(s.e.ability);
 const r2=knifeSlash(s.g);
 assert.ok(r2.shield);assert.equal(s.e.hp,100,'shield ate the front slash');
 assert.equal(s.e.ability.shieldHp,245,'shield lost 55');
 const b=arena(0);b.e.character='brick';b.e.ability=createAbilityState('brick');tryUseAbility(b.e.ability);
 const r3=knifeSlash(b.g);
 assert.ok(r3.backstab&&!r3.shield);assert.equal(b.e.hp,0,'backstab bypasses shield');
});

test('knife: AI raises first, then slashes for the same damage',()=>{
 const {g,e}=arena(Math.PI);e.alert=1;e.lastSeen={x:40,z:45};e.contactAge=0;
 step(g,{},1/60);
 assert.ok(g.events.some(ev=>ev.type==='knifeRaise'),'telegraph event');
 assert.equal(g.player.hp,100,'no instant damage during windup');
 for(let i=0;i<40;i++)step(g,{},1/60);
 assert.equal(g.player.hp,45,'AI front slash 55 after windup');
 assert.equal(deathCauseLabel({kind:'knife',role:'rifleman'}),'Killed by a knife slash');
 assert.equal(deathCauseLabel({kind:'backstab',character:'hush'}),'Backstabbed with a knife (HUSH)');
});

test('knife: AI does not slash what it cannot know about',()=>{
 const {g,e}=arena(Math.PI);e.alert=0;e.lastSeen=null;e.contactAge=99;
 // Player behind the enemy, silent: no raise from nowhere.
 Object.assign(g.player,{x:40,z:45});e.yaw=0;
 g.smokes=[{id:1,x:40,y:0,z:45.0,life:10}]; // sight blocked, no contact yet
 step(g,{},1/60);
 assert.ok(!g.events.some(ev=>ev.type==='knifeRaise'));
 assert.equal(g.player.hp,100);
});

test('knife: HUSH silence unchanged at knife speed',()=>{
 assert.equal(footstepHearing({speed:9.6*1.13,silent:true}),0);
 assert.ok(footstepHearing({speed:9.6*1.13})>=15,'knife sprint still loud');
});
