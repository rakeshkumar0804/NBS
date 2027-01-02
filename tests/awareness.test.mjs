import test from 'node:test';
import assert from 'node:assert/strict';
import {createGame,step,shoot,switchWeapon,AWARENESS,footstepHearing} from '../dist/engine.js';

const advance=(g,seconds,input={})=>{for(let t=0;t<seconds;t+=1/60)step(g,input,1/60);};
const base=createGame().enemies[0];
function encounter(px,pz,ex=40,ez=30,yaw=0){
 const g=createGame({practice:true});
 Object.assign(g.player,{x:px,z:pz,yaw:0,vx:0,vz:0});
 g.enemies=[{...base,id:1,x:ex,z:ez,y:0,yaw,alert:0,lastSeen:null,contactAge:99,
  searchGoal:{x:ex,z:ez-10},patrolRoute:[{x:ex,z:ez-10}],cooldown:99,deploy:0,path:[],pathTimer:0}];
 return g;
}

test('awareness: enemy notices player beside and behind at close range',()=>{
 const side=encounter(45,30);advance(side,.6);
 assert.ok(side.enemies[0].alert>.5,'side proximity should alert');
 const behind=encounter(40,34);advance(behind,.6);
 assert.ok(behind.enemies[0].alert>.5,'close behind should alert');
 const far=encounter(40,45);advance(far,.5);
 assert.ok(far.enemies[0].alert<.2,'stationary player far behind stays hidden (no wallhack)');
});

test('awareness: peripheral vision catches a player off-axis',()=>{
 const g=encounter(11.3,25.9,0,30,0);advance(g,.5);
 assert.ok(g.enemies[0].alert>.4,'70 degrees off-axis at 12m should be seen');
 assert.ok(AWARENESS.visionDot<.42);
});

test('awareness: smoke still blocks sight at proximity range',()=>{
 const g=encounter(48,30);g.smokes=[{id:9,x:44,y:0,z:30,life:10}];advance(g,.8);
 assert.equal(g.enemies[0].alert,0);
});

test('awareness: loud gunfire alerts far, suppressed only near',()=>{
 const far=encounter(40,45,40,5);far.player.yaw=Math.PI;shoot(far,{perfect:true});
 assert.ok(far.enemies[0].alert>=.6,'rifle at 40m investigates');
 assert.ok(far.enemies[0].lastSeen);
 const quiet=encounter(40,45,40,20);quiet.player.yaw=Math.PI;
 switchWeapon(quiet,'sidearm');advance(quiet,.4);shoot(quiet,{perfect:true});
 assert.equal(quiet.enemies[0].alert,0,'suppressed at 25m stays quiet');
 const near=encounter(40,45,40,32);near.player.yaw=Math.PI;
 switchWeapon(near,'sidearm');advance(near,.4);shoot(near,{perfect:true});
 assert.ok(near.enemies[0].alert>=.7,'suppressed at 13m is heard');
});

test('awareness: wounding one enemy alerts nearby allies to engage',()=>{
 const g=encounter(40,45,40,35);
 g.enemies.push({...base,id:2,x:25,z:35,y:0,yaw:0,alert:0,lastSeen:null,contactAge:99,
  searchGoal:{x:25,z:25},patrolRoute:[{x:25,z:25}],cooldown:99,deploy:0,path:[]});
 shoot(g,{perfect:true});
 assert.ok(g.enemies[0].hp<100);
 assert.ok(g.enemies[1].alert>=.65,'ally radios in and engages');
 assert.ok(g.enemies[1].lastSeen);
});

test('awareness: one bullet does not send a healthy enemy into retreat',()=>{
 const g=encounter(40,45,40,32);
 Object.assign(g.enemies[0],{hp:60,alert:1,lastSeen:{x:40,z:45},contactAge:0,reposition:1,tacticTime:0});
 advance(g,.3);
 assert.notEqual(g.enemies[0].state,'retreating');
 assert.ok(!g.enemies[0].tacticGoal||Math.hypot(g.enemies[0].tacticGoal.x-40,g.enemies[0].tacticGoal.z-45)<16,
  'tactic goal stays in fighting range');
});

test('awareness: story guards spread around the objective, not one spot',()=>{
 const g=createGame({runMode:'story',seed:12});advance(g,9);
 assert.ok(g.enemies.length>1);
 const posts=g.enemies.map(e=>`${Math.round(e.searchGoal.x)},${Math.round(e.searchGoal.z)}`);
 assert.ok(new Set(posts).size>1,'guard posts differ');
 const focus=g.story.plan.focus;
 assert.ok(g.enemies.some(e=>Math.hypot(e.searchGoal.x-focus.x,e.searchGoal.z-focus.z)>3),
  'at least some guards hold off the objective point');
 assert.ok(g.enemies.every(e=>e.patrolRoute.length===3),'guards patrol between posts');
});

test('movement: enemies in contact strafe instead of standing still to be headshot',()=>{
 for(const role of ['rifleman','heavy','marksman','grenadier','breacher']){
  const g=encounter(0,33,0,20,Math.PI);
  Object.assign(g.enemies[0],{role,alert:1,cooldown:0,deploy:0,hp:500,maxHp:500,lastSeen:{x:0,z:33},contactAge:0});
  const x0=g.enemies[0].x,z0=g.enemies[0].z;let travel=0,px=x0,pz=z0;
  for(let t=0;t<2.5;t+=1/60){step(g,{},1/60);const e=g.enemies[0];travel+=Math.hypot(e.x-px,e.z-pz);px=e.x;pz=e.z;}
  assert.ok(travel>1.2,`${role} should keep moving in contact, travelled ${travel.toFixed(2)}m`);
 }
});
test('movement: taking damage sends enemy to a new angle, not the same spot',()=>{
 const g=encounter(40,45,40,32,Math.PI);
 Object.assign(g.enemies[0],{alert:1,cooldown:99,deploy:0,hp:500,maxHp:500});
 shoot(g,{perfect:true});
 const e=g.enemies[0];assert.ok(e.hp<500);
 advance(g,.4);
 assert.ok(e.tacticGoal&&Math.hypot(e.tacticGoal.x-40,e.tacticGoal.z-32)>2.5,'reposition goal is away from the spot where it was shot');
});

test('footsteps: radii by movement, crouch quiet, landing loud',()=>{
 assert.equal(footstepHearing({speed:9.6}),15,'sprint heard 15m');
 assert.equal(footstepHearing({speed:6.9}),10,'walk heard 10m');
 assert.equal(footstepHearing({speed:3.6}),7,'slow/ADS walk heard 7m');
 assert.equal(footstepHearing({speed:3.5,crouching:true}),2,'crouch nearly silent: heard only 2m');
 assert.ok(footstepHearing({speed:9.6,occluded:true})<footstepHearing({speed:9.6}),'walls shrink hearing radius');
 assert.equal(footstepHearing({speed:0}),0,'standing still is silent');
 assert.equal(footstepHearing({speed:6,grounded:false}),0,'airborne makes no steps');
 assert.equal(footstepHearing({landNoise:.5}),14,'landing thud heard 14m');
});
test('footsteps: walking behind an enemy is heard and investigated',()=>{
 const g=encounter(40,38,40,30,0); // player behind, enemy faces north
 advance(g,.7,{forward:1}); // walk toward/past the enemy
 const e=g.enemies[0];
 assert.ok(e.alert>.5,`walk behind should alert, got ${e.alert}`);
 assert.ok(e.lastSeen,'enemy investigates footstep direction');
});
test('footsteps: heard through smoke/cover without line of sight',()=>{
 const g=encounter(40,40,40,30,0);
 g.smokes=[{id:9,x:40,y:0,z:35,life:10}]; // sight blocked, sound is not
 advance(g,.8,{forward:1});
 assert.ok(g.enemies[0].alert>.4,'footsteps through smoke alert the enemy');
});
test('footsteps: crouching far stays quiet, crouching close is heard',()=>{
 const far=encounter(40,44,40,30,0);advance(far,.8,{forward:1,crouch:true});
 assert.ok(far.enemies[0].alert<.35,'crouch at ~7m+ stays quiet');
 const near=encounter(40,34,40,30,0);advance(near,.8,{forward:1,crouch:true});
 assert.ok(near.enemies[0].alert>.5,'crouch point-blank is heard');
});
test('footsteps: sprinting alerts from farther than walking',()=>{
 const g=encounter(40,46,40,30,0);advance(g,.5,{forward:1,sprint:true});
 assert.ok(g.enemies[0].alert>.25,'sprint at ~13m is heard');
});
