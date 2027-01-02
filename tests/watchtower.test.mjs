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
 // Cabin collider blocks through the cabin; railing top is below
 // standing eyes (exposed) but above jump apex (condition 5).
 assert.equal(E.lineOfSight({x:-43,y:13.6,z:-24},{x:-43,y:13.6,z:-12}),false);
 const rail=QUARRY.COVER.find(c=>c.z===-12.95);
 assert.equal(rail.h,1.45);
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

// Condition 4 (Rakesh): grenade, molotov and smoke behave correctly on
// the balcony and stairs — no fire floating in the air.
function throwSim(kind,x,y,z,vx=0,vy=0,vz=0,fuse=6){
 const g=E.createGame({missionIndex:1,seed:11});g.phase='active';g.missionSpawned=999;g.enemies=[];
 Object.assign(g.player,{x:0,z:40,y:E.floorHeight(0,40),hp:100});
 g.grenades.push({id:999,kind,x,y,z,vx,vy,vz,fuse,bounces:0});
 let fire=null,smoke=null,boom=null;
 for(let n=0;n<8*60;n++){E.step(g,{},1/60);
  for(const e of g.events.splice(0))if(e.type==='explosion')boom=e;
  if(!fire&&g.fires[0])fire={...g.fires[0]};
  if(!smoke&&g.smokes[0])smoke={...g.smokes[0]};}
 return {g,fire,smoke,boom};
}

test('watchtower throwables: molotov pools on the surface it lands on',()=>{
 // Deck, landing and both stair slopes: pool base = that surface.
 assert.equal(throwSim('molotov',-42.6,14,-14.6).fire.y,12.55,'balcony deck pool');
 assert.equal(throwSim('molotov',-51.75,12,-14.25).fire.y,10.3,'landing pool');
 const f1=throwSim('molotov',-51.75,E.floorHeight(-51.75,-6.5)+1.5,-6.5).fire;
 assert.ok(Math.abs(f1.y-E.floorHeight(f1.x,f1.z))<.01,'flight 1 pool on the slope');
 const f2=throwSim('molotov',-47.45,E.floorHeight(-47.45,-14.25)+1.5,-14.25).fire;
 assert.ok(Math.abs(f2.y-E.floorHeight(f2.x,f2.z))<.01,'flight 2 pool on the slope');
 // Side hits run down to the foot of the wall — never teleport up
 // onto the deck above the impact.
 const side=throwSim('molotov',-42.6,7,-9,0,6,-7).fire;
 assert.equal(side.y,5.4,'balcony side wall: pool on the mesa at its foot');
 assert.ok(side.z>-12.8,'pool outside the balcony footprint');
 const flank=throwSim('molotov',-47,7,-6.5,-8,2,0).fire;
 assert.equal(flank.y,5.4,'stair flank: pool at the foot of the flight');
 // Screen/cabin hits from the balcony pool on the deck at their foot.
 const screen=throwSim('molotov',-42.6,13.8,-14.6,8,1,0).fire;
 assert.equal(screen.y,12.55,'east screen: pool stays on deck');
 assert.ok(screen.x<-40.95,'pool on the balcony side of the screen');
 const cabin=throwSim('molotov',-42.6,13.8,-14.6,0,1,-8).fire;
 assert.equal(cabin.y,12.55,'cabin wall: pool on deck');
 // From the balcony down: pool on the mesa.
 assert.equal(throwSim('molotov',-42.6,14,-13.5,0,2,9).fire.y,5.4,'thrown down pools below');
 // A balcony pool does not burn the player underneath it.
 const g=E.createGame({missionIndex:1,seed:11});g.phase='active';g.enemies=[];
 Object.assign(g.player,{x:-42.6,z:-11,y:5.4,hp:100});
 g.fires.push({id:1,x:-42.6,y:12.55,z:-13.2,age:1,life:6,tick:0,out:false,outAge:0});
 for(let n=0;n<2*60;n++)E.step(g,{},1/60);
 assert.equal(g.player.hp,100,'no burn through the deck');
});

test('watchtower throwables: smoke clouds at deck/stair height, blocks both ways',()=>{
 assert.equal(throwSim('smoke',-42.6,13.2,-14.6,0,0,0,1).smoke.y,12.55,'balcony cloud base on deck');
 const stair=throwSim('smoke',-47.45,E.floorHeight(-47.45,-14.25)+.6,-14.25,0,0,0,1).smoke;
 assert.ok(Math.abs(stair.y-E.floorHeight(stair.x,stair.z))<.01,'stair cloud base on the slope it settled on');
 // Popped mid-air on the way up: cloud stays at the can, not snapped
 // down through the deck to the mesa.
 const air=throwSim('smoke',-42.6,7,-6,0,11,-6.5,1).smoke;
 assert.ok(air.y>6.5&&air.y<9,`mid-air pop clouds at the can (${air.y.toFixed(2)})`);
 const g=E.createGame({missionIndex:1,seed:11});
 g.smokes.push({id:1,x:-42.6,y:12.55,z:-13.6,age:3,life:12});
 assert.ok(E.smokeBlocks(g,{x:-42.6,y:7,z:-6},{x:-42.6,y:14.17,z:-13.4}),'blocks mesa looking up');
 assert.ok(E.smokeBlocks(g,{x:-42.6,y:14.17,z:-13.4},{x:-42.6,y:7,z:-6}),'blocks balcony looking down');
});

test('watchtower throwables: frag settles/explodes on deck and stairs, rolls down',()=>{
 const deck=throwSim('frag',-42.6,13.2,-14.6,0,0,0,2.4).boom;
 assert.ok(Math.abs(deck.y-12.55)<.4,'explodes on the balcony deck');
 const f2=throwSim('frag',-47.45,E.floorHeight(-47.45,-14.25)+.6,-14.25,0,0,0,2.4).boom;
 assert.ok(Math.abs(f2.y-E.floorHeight(f2.x,f2.z))<.4,'explodes on the stair surface, not through it');
 const f1=throwSim('frag',-51.75,E.floorHeight(-51.75,-6.5)+.6,-6.5,0,0,0,2.4).boom;
 assert.ok(f1.z>-6.5,'rolls/bounces down flight 1');
 assert.ok(Math.abs(f1.y-E.floorHeight(f1.x,f1.z))<.4,'explodes on the surface below');
 // Deck blocks blast both ways.
 for(const [py,gy] of [[12.55,5.6],[5.4,12.7]]){
  const g=E.createGame({missionIndex:1,seed:11});g.phase='active';g.enemies=[];
  Object.assign(g.player,{x:-42.6,z:py>10?-13.4:-11,y:py,hp:100});
  g.grenades.push({id:1,kind:'frag',x:-42.6,y:gy,z:py>10?-11:-13.4,vx:0,vy:0,vz:0,fuse:.01,bounces:0});
  for(let n=0;n<60;n++)E.step(g,{},1/60);
  assert.equal(g.player.hp,100,'no blast through the deck');
 }
});

test('watchtower throwables: AI grenadier arcs molotov onto the balcony',()=>{
 const g=E.createGame({missionIndex:1,seed:11});g.phase='active';g.missionSpawned=999;
 g.enemies=g.enemies.slice(0,1);const e=g.enemies[0];
 Object.assign(g.player,{x:-42.6,z:-13.4,y:12.55,hp:1000,maxHp:1000});
 Object.assign(e,{role:'grenadier',x:-42.6,z:-1,y:5.4,hp:500,alert:1,deploy:0,path:[],pathTimer:0,
  lastSeen:{x:-42.6,z:-13.4},contactAge:0,contactKind:'seen',molotovsLeft:1,radio:99,grenadeAt:0,climbGoal:null});
 let fire=null;
 for(let n=0;n<12*30;n++){g.player.hp=1000;E.step(g,{},1/30);g.events.length=0;
  if(!fire&&g.fires[0])fire={...g.fires[0]};}
 assert.ok(fire,'grenadier throws');
 assert.equal(fire.y,12.55,'molotov lands on the balcony, not smashed on its side wall');
 assert.ok(Math.hypot(fire.x+42.6,fire.z+13.4)<3.2,'pool reaches the player position');
});

test('watchtower throwables: drawn fire conforms, nothing floats past the edge',async()=>{
 const THREE=await import('../dist/vendor/three.module.js');
 const {buildObjectiveView}=await import('../dist/objective-view.js');
 const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera();camera.position.set(-42.6,14,-4);
 const ring=(x,y,z)=>{const m=new THREE.Mesh(new THREE.RingGeometry(2.4,2.5,24),new THREE.MeshBasicMaterial());m.position.set(x,y,z);return m;};
 const ov=buildObjectiveView({THREE,scene,box(){},cylinder(){},ring,
  materials:{dark:new THREE.MeshBasicMaterial(),edge:new THREE.MeshBasicMaterial()},floorHeight:E.floorHeight});
 const g={practice:true,grenades:[],fires:[{id:7,x:-42.6,y:12.55,z:-14.6,age:1,life:5}]};
 ov.update(g,1.25,true,camera);
 let flames=null,edge=null,scorch=null;
 scene.traverse(o=>{if(o.name==='molotov-flames')flames=o;if(o.name==='molotov-edge')edge=o;if(o.name==='molotov-scorch')scorch=o;});
 // Every visible flame base sits on a real surface at deck height or
 // the slope below it — none hangs at deck height past the edge.
 const m=new THREE.Matrix4();let visible=0,clipped=0;
 for(let i=0;i<flames.count;i++){flames.getMatrixAt(i,m);
  const lx=m.elements[12],ly=m.elements[13],lz=m.elements[14];
  const h=Math.hypot(m.elements[4],m.elements[5],m.elements[6]);
  if(h<.01){clipped++;continue;}
  visible++;
  const surface=E.floorHeight(-42.6+lx,-14.6+lz);
  assert.ok(Math.abs(12.55+ly-surface)<1.75,`flame base near its surface (local y ${ly.toFixed(2)}, surface ${surface})`);
  assert.ok(surface>10,'no visible flame past the balcony drop');}
 assert.ok(visible>20&&clipped>0,`pool clipped at the edge (${visible} visible, ${clipped} clipped)`);
 // Edge ring + scorch vertices follow the surface (skirt at the drop).
 for(const [name,mesh,scale] of [['edge',edge,1],['scorch',scorch,6.4]]){
  const pos=mesh.geometry.attributes.position;let skirt=0;
  for(let i=0;i<pos.count;i++){const dy=pos.getZ(i);
   assert.ok(dy>=-1.71&&dy<=1.71,`${name} vertex conformed (${dy.toFixed(2)})`);
   if(dy<=-1.69)skirt++;}
  assert.ok(skirt>0,`${name} wraps the balcony drop instead of floating flat`);}
});

// Condition 5 (Rakesh): crouch and jump must not let anyone clip
// through railings. The 1.45 m railing (1 m panel + bars + top rail)
// is above jump apex (1.32 m), so segments cannot be cleared, landed
// on, or stood on; the gap is the only way down.
test('watchtower railings: no crouch/jump/dash clip, gap still exits, AI too',()=>{
 const rails=watchtowerAccessParts(true).cover.filter(c=>c.rail);
 assert.equal(rails.length,2,'both south segments are railings');
 assert.ok(rails.every(c=>c.h>1.32&&c.h<1.64),'above jump apex, below standing eyes');
 assert.deepEqual(watchtowerAccessParts(false).cover,[],'flag off removes railings too');
 const insideRail=p=>rails.some(c=>Math.abs(p.x-c.x)<c.w/2&&Math.abs(p.z-c.z)<c.d/2&&p.y<c.y+c.h&&p.y+1.8>c.y);
 const sim=(name,{x,z,yaw=Math.PI,secs=2.5,input={},setup=null})=>{
  const g=E.createGame({missionIndex:1,seed:11});g.phase='active';g.enemies=[];g.missionSpawned=999;
  Object.assign(g.player,{x,z,y:E.floorHeight(x,z),yaw,hp:1000,maxHp:1000,vy:0,grounded:true});
  if(setup)setup(g);
  let inside=0,stoodOnRail=0,maxZ=-99;
  for(let n=0;n<secs*60;n++){
   E.step(g,typeof input==='function'?input(n/60):input,1/60);
   const p=g.player;maxZ=Math.max(maxZ,p.z);
   if(insideRail(p))inside++;
   if(p.grounded&&p.y>12.6)stoodOnRail++;
  }
  return {g,inside,stoodOnRail,maxZ};
 };
 // Every approach at a segment stays on the balcony, never inside it.
 const blocked=[
  ['walk',{x:-43.6,z:-14.5,input:{forward:1}}],
  ['crouch',{x:-43.6,z:-14.5,input:{forward:1,crouch:true}}],
  ['sprint',{x:-43.6,z:-15.5,input:{forward:1,sprint:true}}],
  ['jump walk',{x:-43.6,z:-14.2,input:t=>({forward:1,jump:t>.35&&t<.5})}],
  ['jump sprint',{x:-43.6,z:-15.5,input:t=>({forward:1,sprint:true,jump:t>.25&&t<.4})}],
  ['jump+crouch',{x:-43.6,z:-14.2,input:t=>({forward:1,crouch:true,jump:t>.5&&t<.65})}],
  ['hop onto rail',{x:-43.6,z:-13.6,input:t=>({forward:t<.28?1:(t>.68?-1:0),jump:t<.1})}],
  ['dash',{x:-43.6,z:-15,setup:g=>E.dash(g,{forward:1}),input:{forward:1}}],
  ['dash+jump',{x:-43.6,z:-15,setup:g=>E.dash(g,{forward:1}),input:t=>({forward:1,jump:t>.05&&t<.2})}],
  ['east segment jump',{x:-41.3,z:-14.2,input:t=>({forward:1,sprint:true,jump:t>.2&&t<.35})}],
 ];
 for(const [name,opts] of blocked){
  const r=sim(name,opts);
  assert.equal(r.inside,0,`${name}: never inside the railing`);
  assert.equal(r.stoodOnRail,0,`${name}: never stands on the railing`);
  assert.ok(r.maxZ<-12.8,`${name}: segment not crossed (maxZ ${r.maxZ.toFixed(2)})`);
  assert.ok(r.g.player.y>12.4,`${name}: ends back on the balcony`);
 }
 // Crouch-walking along the railing slides, does not sink in.
 const along=sim('crouch along',{x:-44,z:-13.45,yaw:-Math.PI/2,secs:1.2,input:{forward:1,crouch:true}});
 assert.equal(along.inside,0,'crouch along: never inside');
 assert.ok(along.g.player.x>-43,'crouch along: slides east');
 // Screens and cabin cannot be jumped through either.
 for(const [name,opts] of [
  ['east screen',{x:-42.2,z:-14.6,yaw:-Math.PI/2,input:t=>({forward:1,jump:t>.2&&t<.35})}],
  ['west screen',{x:-43.6,z:-15.5,yaw:Math.PI/2,input:t=>({forward:1,jump:t>.2&&t<.35})}],
  ['cabin',{x:-42.6,z:-15.2,yaw:0,input:t=>({forward:1,jump:t>.2&&t<.35})}],
 ]){
  const r=sim(name,opts);
  assert.ok(r.g.player.y>12.4&&r.inside===0,`${name}: jump blocked, stays on balcony`);
 }
 // The gap is still the exit: walk and jump through it, land below.
 for(const [name,input] of [['gap walk',{forward:1}],['gap jump',t=>({forward:1,jump:t>.3&&t<.45})]]){
  const r=sim(name,{x:-42.3,z:-14.5,secs:3,input});
  assert.ok(r.g.player.y<6,`${name}: exits through the gap to the mesa`);
 }
 // AI on the deck engaging a player below never clips the railing.
 const g=E.createGame({missionIndex:1,seed:11});g.phase='active';g.missionSpawned=999;
 g.enemies=g.enemies.slice(0,1);
 Object.assign(g.player,{x:-42.3,z:-6,y:5.4,hp:100000,maxHp:100000});
 const e=g.enemies[0];
 Object.assign(e,{role:'rusher',x:-43.6,z:-14.6,y:12.55,hp:500,alert:1,deploy:0,path:[],
  lastSeen:{x:-42.3,z:-6},contactAge:0,radio:99,grenadeAt:999});
 let aiInside=0;
 for(let n=0;n<20*30;n++){g.player.hp=100000;E.step(g,{},1/30);g.events.length=0;
  if(insideRail(e))aiInside++;}
 assert.equal(aiInside,0,'AI never inside the railing');
});
