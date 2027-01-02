import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createGame,heal,step,RULES} from '../dist/engine.js';
import {HEAL_SOUND,healHearingRadius,healLoopDue} from '../dist/heal-ring.js';

const audio=readFileSync(new URL('../dist/audio.js',import.meta.url),'utf8');
const game=readFileSync(new URL('../dist/game.js',import.meta.url),'utf8');
const engine=readFileSync(new URL('../dist/engine.js',import.meta.url),'utf8');

test('soft heal sound sequence: start, loop, done, interrupt',()=>{
 for(const name of ['healStart','healLoop','healCancel'])assert.match(audio,new RegExp(`name==='${name}'`),name);
 assert.match(audio,/name==='heal'\)\{this\.noise\(t,\.2,\.05/); // soft close + chime
 assert.ok(HEAL_SOUND.loopVolume<.06,'loop stays under footsteps');
 assert.equal(HEAL_SOUND.loopEvery,.65);
 // Wiring: start on healStart, cancel on healCancel, done on healed.
 assert.match(game,/e\.type==='healStart'\)\{healStartedAt=time;sound\.sound\('healStart'\);nextHealPulse=time\+HEAL_SOUND\.loopEvery/);
 assert.match(game,/e\.type==='healCancel'\)\{sound\.sound\('healCancel'\);nextHealPulse=0/);
 assert.match(game,/e\.type==='healed'\)\{sound\.sound\('heal'\);nextHealPulse=0/);
});

test('loop pulses only while healing and playing; stops on end/death/pause',()=>{
 assert.equal(healLoopDue(2,10,9.9),true);
 assert.equal(healLoopDue(2,9.8,9.9),false);
 assert.equal(healLoopDue(0,10,9.9),false); // complete/interrupt/death: healing=0
 assert.match(game,/mode==='play'&&healLoopDue\(p\.healing,time,nextHealPulse\)/); // pause: no pulse
});

test('hearing radius: 9m clear, 45% through walls',()=>{
 assert.equal(healHearingRadius(false),9);
 assert.ok(Math.abs(healHearingRadius(true)-4.05)<1e-9);
 assert.match(engine,/p\.healing>0\?healHearingRadius\(occluded\):0/);
});

test('nearby enemy hears healing, investigates rounded spot, no exact tracking',()=>{
 const g=createGame({seed:3});g.phase='active';g.player.hp=40;g.player.medkits=2;
 g.player.x=1.3;g.player.z=2.7;g.player.vx=g.player.vz=0;
 const e=g.enemies[0];g.enemies.length=1;
 Object.assign(e,{x:g.player.x+7,z:g.player.z,y:g.player.y,alert:0,deploy:0,lastSeen:null,contactAge:99,yaw:Math.PI});
 g.smokes=[{id:1,x:g.player.x+3.5,y:0,z:g.player.z,age:5,life:15}]; // sight blocked, sound is not
 assert.equal(heal(g),true);
 for(let i=0;i<90;i++)step(g,{},1/60);
 assert.ok(e.alert>.22,'alert rose from heal sound: '+e.alert);
 assert.equal(e.contactKind,'heard');
 assert.deepEqual(e.lastSeen,{x:2,z:2}); // 2m-rounded, not exact 1.3/2.7
});

test('enemy beyond 9m does not hear healing',()=>{
 const g=createGame({seed:3});g.phase='active';g.player.hp=40;g.player.medkits=2;
 g.player.vx=g.player.vz=0;
 const e=g.enemies[0];g.enemies.length=1;
 Object.assign(e,{x:g.player.x+14,z:g.player.z,y:g.player.y,alert:0,deploy:0,lastSeen:null,contactAge:99,yaw:Math.PI});
 g.smokes=[{id:1,x:g.player.x+7,y:0,z:g.player.z,age:5,life:15}];
 assert.equal(heal(g),true);
 for(let i=0;i<60;i++)step(g,{},1/60);
 assert.equal(e.contactKind===undefined||e.contactKind!=='heard'||e.alert<=.22,true);
 assert.ok(e.alert<=.22,'no heal alert at 14m: '+e.alert);
});
