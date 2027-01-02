import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {QUARRY,WATCHTOWER_ACCESS,watchtowerAccessParts} from '../dist/world-expeditions.js';
import {rampHeight,rampPlane} from '../dist/terrain.js';

// Engine integration on the real Redstone map.
globalThis.location={search:'?map=quarry'};
const E=await import('../dist/engine.js');
const {objectiveInRange}=await import('../dist/objectives.js');
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');

test('watchtower: one switch gates the whole feature',()=>{
 assert.equal(WATCHTOWER_ACCESS,true);
 assert.deepEqual(watchtowerAccessParts(false),{cover:[],platforms:[],ramps:[]});
 const parts=watchtowerAccessParts(true);
 assert.equal(parts.cover.length,5);
 assert.equal(parts.platforms.length,2);
 assert.equal(parts.ramps.length,2);
 // Everything in the live map came from the switch, nothing else moved.
 for(const c of parts.cover)assert.ok(QUARRY.COVER.some(q=>q.x===c.x&&q.z===c.z&&q.y===c.y));
 for(const p of parts.platforms)assert.ok(QUARRY.PLATFORMS.some(q=>q.x0===p.x0&&q.h===p.h&&q.watchtower));
 for(const r of parts.ramps)assert.ok(QUARRY.RAMPS.some(q=>q.x0===r.x0&&q.z0===r.z0&&q.watchtower));
 assert.match(read('dist/world-expeditions.js'),/WATCHTOWER_ACCESS=true/);
});

test('watchtower: ramp base offset leaves existing ramps unchanged',()=>{
 // Old-style ramp (no base): identical heights to the original formula.
 const old={x0:-49,x1:-42,z0:10,z1:32,h:5.4};
 assert.equal(rampHeight(old,-45,10),5.4);
 assert.equal(rampHeight(old,-45,32),0);
 assert.ok(Math.abs(rampHeight(old,-45,21)-2.7)<1e-9);
 // New flights: mesa -> landing -> balcony, nav-safe slopes.
 const [f1,f2]=watchtowerAccessParts(true).ramps;
 assert.equal(rampHeight(f1,-51.75,0),5.4);
 assert.equal(rampHeight(f1,-51.75,-13),10.3);
 assert.equal(rampHeight(f2,-50.5,-14.25),10.3);
 assert.equal(rampHeight(f2,-44.4,-14.25),12.55);
 for(const r of [f1,f2]){
  const axis=r.axis||'z',run=r[axis+'1']-r[axis+'0'];
  assert.ok((r.h-r.base)/run<=0.4,'slope within AI nav limit');
  const plane=rampPlane(r);
  assert.ok(Math.abs(plane.slope)<=0.4);
 }
 assert.equal(E.floorHeight(-43,-14),12.55,'balcony floor');
 assert.equal(E.floorHeight(-51.75,-14.25),10.3,'landing floor');
});

test('watchtower: player walks mesa -> stairs -> balcony, AI path exists',()=>{
 const g=E.createGame({practice:true});
 Object.assign(g.player,{x:-48,z:-8,y:E.floorHeight(-48,-8),yaw:0});
 const route=E.findPath(g.player,{x:-43,z:-14});
 assert.ok(route.length,'nav route to balcony');
 assert.ok(route.some(p=>p.y>12),'route climbs to deck height');
 let i=0;
 for(let n=0;n<60*90&&i<route.length;n++){
  const p=route[i],dx=p.x-g.player.x,dz=p.z-g.player.z;
  if(Math.hypot(dx,dz)<.16){i++;continue;}
  g.player.yaw=Math.atan2(-dx,-dz);
  E.step(g,{forward:1},1/60);
 }
 assert.equal(i,route.length,JSON.stringify({next:route[i],player:g.player}));
 assert.ok(g.player.y>12.4,'standing on the balcony');
 // AI uses the same nav grid: mesa spawn can path up after the player.
 assert.ok(E.findPath({x:-48,z:-8},{x:-43,z:-14}).length,'AI path mesa -> deck');
 // And back down / mesa lanes still connect around the stairs.
 assert.ok(E.findPath({x:-48,z:-8},{x:-38,z:-23}).length,'mesa spawn -> hold point');
 assert.ok(E.findPath({x:-48,z:45},{x:-48,z:-8}).length,'base camp -> mesa supply');
});

test('watchtower: balcony cannot cheese the mesa hold, AI can shoot up',()=>{
 const g=E.createGame({missionIndex:1,seed:7}); // west-cut: hold -38,-23 y5.4
 Object.assign(g.player,{x:-43,z:-14,y:12.55});
 const hold={kind:'hold',x:-38,z:-23,y:5.4,radius:5,seconds:12};
 assert.equal(objectiveInRange(g,hold),false);
 // Exposed perch: clear sight from the mesa up to the balcony and back.
 assert.ok(E.lineOfSight({x:-51.75,y:10.3+1.62,z:-14.25},{x:-42.6,y:12.55+1.62,z:-14})); // AI climbing the stairs sees the perch
 assert.ok(E.lineOfSight({x:-42.6,y:5.4+1.62,z:-6},{x:-42.6,y:12.55+1.62,z:-13.2})); // at the railing, the player is exposed
 // Cabin collider blocks through the cabin; railing is only crouch height.
 assert.equal(E.lineOfSight({x:-43,y:13.6,z:-24},{x:-43,y:13.6,z:-12}),false);
 const rail=QUARRY.COVER.find(c=>c.z===-12.95);
 assert.equal(rail.h,1);
 // No enemy spawn or supply on the deck.
 for(const s of [...QUARRY.SPAWNS,...QUARRY.SUPPLIES])
  assert.ok(!(s.x>=-44.4&&s.x<=-40.8&&s.z>=-16.4&&s.z<=-12.8),'nothing spawns on balcony');
});

test('watchtower: balcony covers two lanes only, two places below shoot up',()=>{
 // Standing eyes anywhere on the balcony (corners + centre).
 const eyes=[[-42.6,-13.4],[-41.3,-13.3],[-43.9,-13.3],[-41.3,-15.9],[-43.9,-15.9],[-42.6,-14.6]]
  .map(([x,z])=>({x,y:12.55+1.62,z}));
 const sees=(x,z)=>{const fy=E.floorHeight(x,z);return eyes.some(e=>E.lineOfSight(e,{x,y:fy+1.62,z}));};
 // Covered lanes: High Mesa / south-ramp approach and the canyon bend.
 assert.ok(sees(-45,32),'mesa south ramp foot covered');
 assert.ok(sees(-48,45),'base camp approach covered');
 assert.ok(sees(-19,22),'canyon bend covered');
 // Screened off: east lane, crusher, arch, cave, north pass, mesa hold.
 for(const [name,x,z] of [['east lane',44,22],['crusher',43,0],['stone arch',23,27],
  ['cave',38,-30],['north pass',-6,-44],['mesa hold',-38,-23],['arch approach',14,38]])
  assert.equal(sees(x,z),false,`${name} screened off`);
 // Screens are tall built walls, gated by the same switch.
 const parts=watchtowerAccessParts(true);
 const screens=parts.cover.filter(c=>c.kind==='wall'&&c.h>=2.2);
 assert.equal(screens.length,2,'east + west screen walls');
 assert.deepEqual(watchtowerAccessParts(false).cover,[],'flag off removes screens too');
 // Two named places below have clear shots up at a standing player:
 // (1) canyon-bend barrier, (2) High Mesa top south of the tower.
 const standing={x:-42.6,y:12.55+1.62,z:-13.4};
 assert.ok(E.lineOfSight({x:-19,y:1.62,z:22},standing),'canyon bend shoots up');
 assert.ok(E.lineOfSight({x:-43,y:5.4+1.62,z:-6},standing),'mesa top shoots up');
 // Crouched behind the south railing, the mesa-top shot is blocked.
 assert.equal(E.lineOfSight({x:-43,y:5.4+1.62,z:-6},{x:-43.6,y:12.55+1.1,z:-13.6}),false,'crouch cover works');
 // Jump-down gap in the south railing: no cover piece spans it.
 assert.ok(!parts.cover.some(c=>c.z===-12.95&&Math.abs(-42.3-c.x)<c.w/2),'railing gap open');
 // AI path up and mesa lanes unchanged by the screens.
 assert.ok(E.findPath({x:-48,z:-8},{x:-43,z:-14}).length,'AI path mesa -> deck');
 assert.ok(E.findPath({x:-48,z:-8},{x:-38,z:-23}).length,'mesa spawn -> hold point');
});

// Condition 3 (Rakesh): AI must path up the stairs without getting stuck,
// and must not stand idle below. These run the real engine simulation.
function climbSim({role='rusher',ex=-43,ez=-6,px=-42.6,pz=-13.4,seen=true,secs=30,input={},onStep=null,count=1}={}){
 const g=E.createGame({missionIndex:1,seed:11});
 g.phase='active';g.missionSpawned=999;g.enemies=g.enemies.slice(0,1);
 while(g.enemies.length<count)g.enemies.push({...g.enemies[0],id:100+g.enemies.length,path:[],ability:null,character:null});
 Object.assign(g.player,{x:px,z:pz,y:E.floorHeight(px,pz),hp:100000,maxHp:100000,vx:0,vz:0});
 g.enemies.forEach((e,i)=>Object.assign(e,{id:2+i,role,x:ex-i*1.2,z:ez+i*.8,y:E.floorHeight(ex-i*1.2,ez+i*.8),
  hp:500,maxHp:500,alert:1,deploy:0,cooldown:0,path:[],pathTimer:0,tacticTime:0,tacticGoal:null,reposition:0,
  investigate:seen?0:1,contactAge:seen?0:1,contactKind:seen?'seen':'heard',lastSeen:{x:px,z:pz},
  flank:i%2?-1:1,radio:99,grenadeAt:999,molotovsLeft:0,climbGoal:null}));
 const arrive=g.enemies.map(()=>-1);let shots=0,moved=0,px0=g.enemies[0].x,pz0=g.enemies[0].z;
 for(let n=0;n<secs*30;n++){
  g.player.hp=100000;if(onStep)onStep(g);
  E.step(g,input,1/30);
  shots+=g.events.filter(ev=>ev.type==='enemyShot').length;g.events.length=0;
  moved+=Math.hypot(g.enemies[0].x-px0,g.enemies[0].z-pz0);px0=g.enemies[0].x;pz0=g.enemies[0].z;
  g.enemies.forEach((e,i)=>{if(arrive[i]<0&&e.y>12)arrive[i]=g.time;});
 }
 return {g,arrive,shots,moved};
}

test('watchtower AI: hidden player is investigated up the stairs, no idle below',()=>{
 for(const role of ['rifleman','rusher','grenadier','breacher']){
  const {g,arrive}=climbSim({role,px:-43.6,pz:-13.6,seen:false,secs:25,input:{crouch:true}});
  assert.ok(arrive[0]>0&&arrive[0]<20,`${role} reaches balcony (${arrive[0]})`);
  assert.ok(g.enemies[0].y>12,`${role} ends on the balcony engaging`);
 }
});

test('watchtower AI: seen close-assault climbs, seen rifleman shoots up instead of idling',()=>{
 for(const role of ['rusher','breacher']){
  const {arrive}=climbSim({role,secs:35});
  assert.ok(arrive[0]>0&&arrive[0]<30,`${role} climbs to a seen player (${arrive[0]})`);
 }
 const {shots,moved}=climbSim({role:'rifleman',secs:20});
 assert.ok(shots>10&&moved>10,`rifleman shoots up and repositions (${shots} shots, ${moved.toFixed(0)}m)`);
});

test('watchtower AI: three climbers queue on the stairs without permanent block',()=>{
 const {arrive,g}=climbSim({role:'rusher',secs:30,count:3});
 assert.ok(arrive.every(t=>t>0&&t<20),`all three arrive (${arrive.map(t=>t.toFixed(1))})`);
 assert.ok(g.enemies.every(e=>e.y>12),'all three end on the balcony');
});

test('watchtower AI: player jumps down, climber follows back down; silent move is not tracked',()=>{
 let jumped=false;
 const {g}=climbSim({role:'rusher',secs:40,onStep:g=>{
  if(g.time>=6&&!jumped){jumped=true;Object.assign(g.player,{x:-43,z:-4,y:5.4});}}});
 const e=g.enemies[0];
 assert.equal(e.climbGoal,null,'climb latch clears when the player is seen below');
 assert.ok(e.y<6&&Math.hypot(e.x-g.player.x,e.z-g.player.z)<8,'enemy comes back down and engages');
 let goalAt5=null;
 climbSim({role:'rifleman',px:-43.6,pz:-13.6,seen:false,secs:8,input:{crouch:true},onStep:g=>{
  if(g.time>=3)Object.assign(g.player,{x:-41.2,z:-15.8,y:12.55});
  if(g.time>=5&&!goalAt5)goalAt5=g.enemies[0].climbGoal&&{...g.enemies[0].climbGoal};}});
 assert.deepEqual({x:goalAt5.x,z:goalAt5.z},{x:-43.6,z:-13.6},'goal stays the remembered spot, no wallhack');
});
