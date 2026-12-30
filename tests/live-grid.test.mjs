import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from '../dist/vendor/three.module.js';
import {LIVE_GRID,GRID_SECTORS,sectorAt,createLiveGrid,sectorDark,breakerNear,tripSector,updateLiveGrid,visionRange,muzzleReveal,aiBreakerDecision,createAiHold,stepAiHold} from '../dist/live-grid.js';
import {buildSubstation} from '../dist/substation-view.js';

// Engine integration runs on the real Substation map: world.js resolves
// the map from the URL at import time, so set it before importing.
globalThis.location={search:'?map=substation'};
const E=await import('../dist/engine.js');

const playerAt=(x,z,y=0)=>({x,z,y,healing:0,reload:0,switching:0,throwCooldown:0,dash:0,damageAgo:99});
const holdStep=(grid,player,input={},seconds=2.1,extra={})=>{
 const events=[];
 for(let t=0;t<seconds;t+=1/60)events.push(...updateLiveGrid(grid,{player,input:{interact:true,...input},dt:1/60,...extra}));
 return events;
};

test('live grid: three sectors by thirds with the authored breakers',()=>{
 assert.equal(sectorAt(-52).id,'west');assert.equal(sectorAt(-18.01).id,'west');
 assert.equal(sectorAt(-18).id,'centre');assert.equal(sectorAt(0).id,'centre');assert.equal(sectorAt(18).id,'centre');
 assert.equal(sectorAt(18.01).id,'east');assert.equal(sectorAt(52).id,'east');
 assert.deepEqual(GRID_SECTORS.map(s=>[s.id,s.breaker.x,s.breaker.z,s.breaker.y]),
  [['west',-38,8,0],['centre',10,10,2.4],['east',38,-8,0]]);
 assert.equal(LIVE_GRID.holdSeconds,2);assert.equal(LIVE_GRID.darkSeconds,20);
});

test('live grid: substation only, other maps get no grid',()=>{
 assert.ok(createLiveGrid('substation'));
 for(const id of ['district','harbor','quarry','citadel','duel','training','combat'])
  assert.equal(createLiveGrid(id),null,id);
 assert.equal(sectorDark(null,-40),false);
 assert.equal(breakerNear(null,{x:-38,z:8,y:0}),null);
 assert.equal(visionRange(null,{x:-40},{x:40},58),58,'other maps keep profile range');
 assert.equal(muzzleReveal(null,{x:-40}).dark,false);
});

test('live grid: hold USE/F for 2s trips the sector, prompt range and height respected',()=>{
 const grid=createLiveGrid('substation');
 assert.equal(breakerNear(grid,playerAt(-38,8)).sector.id,'west');
 assert.equal(breakerNear(grid,playerAt(-38,11)),null,'out of radius');
 assert.equal(breakerNear(grid,playerAt(10,10,0)),null,'centre breaker is on the deck');
 assert.equal(breakerNear(grid,playerAt(10,10,2.4)).sector.id,'centre');
 const events=holdStep(grid,playerAt(-38,8),{},1.9);
 assert.equal(grid.sectors.west.dark,false,'not yet at 1.9s');
 assert.equal(events.length,0);
 holdStep(grid,playerAt(-38,8),{},.2);
 assert.equal(grid.sectors.west.dark,true);
 assert.ok(Math.abs(grid.sectors.west.left-20)<.2);
});

test('live grid: every objective interrupt resets the hold',()=>{
 const interrupts=[
  [{shoot:true},{}],[{sprint:true},{}],[{jump:true},{}],[{interact:false},{}],
  [{},{player:{healing:1}}],[{},{player:{reload:.5}}],[{},{player:{switching:.2}}],
  [{},{player:{throwCooldown:.3}}],[{},{player:{dash:.1}}],[{},{player:{damageAgo:.1}}],
  [{},{extra:{objectiveActive:true}}],[{},{extra:{sight:()=>false}}],[{},{extra:{active:false}}]
 ];
 for(const [input,over] of interrupts){
  const grid=createLiveGrid('substation');
  const player=playerAt(-38,8);
  holdStep(grid,player,{},1.5);
  assert.ok(grid.hold.progress>1.4,'progress banked before interrupt');
  Object.assign(player,over.player||{});
  holdStep(grid,player,input,.1,over.extra||{});
  assert.equal(grid.hold.progress,0,JSON.stringify(input)+' '+JSON.stringify(over));
  assert.equal(grid.sectors.west.dark,false);
 }
});

test('live grid: dark sector auto-resets at 20s, re-trips, sectors independent',()=>{
 const grid=createLiveGrid('substation');
 assert.equal(tripSector(grid,'west','player').type,'breakerTripped');
 assert.equal(tripSector(grid,'west','player'),null,'already dark cannot re-trip');
 tripSector(grid,'east','ai');
 assert.equal(grid.sectors.centre.dark,false,'centre unaffected');
 let events=[];
 for(let t=0;t<19.9;t+=1/60)events.push(...updateLiveGrid(grid,{player:playerAt(0,42),input:{},dt:1/60}));
 assert.equal(grid.sectors.west.dark,true,'still dark at 19.9s');
 for(let t=0;t<.3;t+=1/60)events.push(...updateLiveGrid(grid,{player:playerAt(0,42),input:{},dt:1/60}));
 assert.equal(grid.sectors.west.dark,false,'reset at 20s');
 assert.ok(events.some(e=>e.type==='sectorReset'&&e.sector==='west'));
 holdStep(grid,playerAt(-38,8));
 assert.equal(grid.sectors.west.dark,true,'re-trippable after reset');
});

test('live grid: vision capped 56m lit and 28m when either side is dark',()=>{
 const grid=createLiveGrid('substation');
 // Rifleman profile range 58: lit cap is exactly the authored 56.
 assert.equal(visionRange(grid,{x:-30},{x:30},58),56);
 tripSector(grid,'west','player');
 assert.equal(visionRange(grid,{x:-30},{x:30},58),28,'enemy in dark sector');
 assert.equal(visionRange(grid,{x:30},{x:-30},58),28,'player in dark sector');
 assert.equal(visionRange(grid,{x:0},{x:30},58),56,'both lit again');
 // The cap never raises a short-ranged role.
 assert.equal(visionRange(grid,{x:0},{x:30},32),32,'breacher lit stays 32');
 assert.equal(visionRange(grid,{x:-30},{x:30},32),28,'breacher dark capped 28');
 assert.equal(visionRange(grid,{x:0},{x:30},76),56,'marksman lit capped 56');
});

test('live grid: muzzle reveal only for a shooter in a dark sector',()=>{
 const grid=createLiveGrid('substation');
 assert.deepEqual(muzzleReveal(grid,{x:-30}),{dark:false,flashScale:1,revealSeconds:.065});
 tripSector(grid,'west','player');
 const reveal=muzzleReveal(grid,{x:-30});
 assert.equal(reveal.dark,true);assert.ok(reveal.flashScale>2);assert.ok(reveal.revealSeconds>.2);
 assert.equal(muzzleReveal(grid,{x:30}).dark,false,'lit shooter unchanged');
});

test('live grid: AI trips only with fresh knowledge of the same sector',()=>{
 const grid=createLiveGrid('substation');
 const atBreaker={x:-38,z:8,y:0};
 const known={enemy:atBreaker,lastSeen:{x:-30,z:20},contactAge:3,alert:.8,canSee:false,ready:true};
 assert.equal(aiBreakerDecision(grid,known),'west','knowledgeable AI at the breaker may trip');
 assert.equal(aiBreakerDecision(grid,{...known,lastSeen:null}),null,'no knowledge, no trip');
 assert.equal(aiBreakerDecision(grid,{...known,contactAge:11}),null,'stale knowledge');
 assert.equal(aiBreakerDecision(grid,{...known,contactAge:.2}),null,'actively tracking: fight instead');
 assert.equal(aiBreakerDecision(grid,{...known,canSee:true}),null,'can see the player: fight');
 assert.equal(aiBreakerDecision(grid,{...known,lastSeen:{x:30,z:20}}),null,'knowledge of another sector');
 assert.equal(aiBreakerDecision(grid,{...known,lastSeen:{x:-36,z:10}}),null,'known position on top of it');
 assert.equal(aiBreakerDecision(grid,{...known,enemy:{x:-20,z:8,y:0}}),null,'not at a breaker');
 assert.equal(aiBreakerDecision(grid,{...known,alert:.3}),null,'not alerted');
 assert.equal(aiBreakerDecision(grid,{...known,ready:false}),null,'cooldown');
 tripSector(grid,'west','player');
 assert.equal(aiBreakerDecision(grid,known),null,'already dark');
});

test('live grid: AI channel takes 2s and interrupts reset it',()=>{
 const grid=createLiveGrid('substation');
 const hold=createAiHold('east');
 for(let t=0;t<1.9;t+=1/60)assert.equal(stepAiHold(grid,hold,1/60,true),'holding');
 assert.equal(stepAiHold(grid,hold,.2,true),'tripped');
 const interrupted=createAiHold('centre');
 stepAiHold(grid,interrupted,1,true);
 assert.equal(stepAiHold(grid,interrupted,1/60,false),'interrupted');
});

test('live grid engine: substation game holds, trips, resets and re-trips',()=>{
 const g=E.createGame({seed:7});
 assert.equal(g.mapId,'substation');assert.ok(g.liveGrid);
 g.phase='active';g.enemies=[];
 Object.assign(g.player,{x:38,z:-8,y:0,yaw:0});
 assert.equal(E.nearbyBreaker(g).sector.id,'east');
 for(let i=0;i<130;i++)E.step(g,{interact:true},1/60);
 assert.equal(g.liveGrid.sectors.east.dark,true);
 assert.ok(g.events.some(e=>e.type==='breakerTripped'&&e.by==='player'&&e.sector==='east'));
 g.events.length=0;
 for(let i=0;i<60*21;i++)E.step(g,{},1/60);
 assert.equal(g.liveGrid.sectors.east.dark,false,'auto-reset in engine');
 assert.ok(g.events.some(e=>e.type==='sectorReset'&&e.sector==='east'));
});

function encounter(px,pz,ex,ez,yaw){
 const g=E.createGame({seed:3});
 g.phase='active';
 Object.assign(g.player,{x:px,z:pz,y:0,yaw:0,vx:0,vz:0});
 const base=g.enemies[0];
 g.enemies=[{...base,id:1,x:ex,z:ez,y:0,yaw,alert:0,lastSeen:null,contactAge:99,
  searchGoal:{x:ex,z:ez},patrolRoute:[{x:ex,z:ez}],cooldown:99,deploy:0,path:[],pathTimer:0}];
 return g;
}
const advance=(g,seconds,input={})=>{for(let t=0;t<seconds;t+=1/60)E.step(g,input,1/60);};

test('live grid engine: enemy sees 40m lit, not 40m dark, sees 26m dark',()=>{
 const lit=encounter(-30,38,-30,-2,Math.PI);
 advance(lit,.5);
 assert.ok(lit.enemies[0].alert>0,'40m lit is inside the 56m cap');
 const dark=encounter(-30,38,-30,-2,Math.PI);
 tripSector(dark.liveGrid,'west','player');
 advance(dark,.5);
 assert.equal(dark.enemies[0].alert,0,'40m with both in the dark sector is beyond 28m');
 assert.equal(dark.enemies[0].lastSeen,null);
 const close=encounter(-30,38,-30,12,Math.PI);
 tripSector(close.liveGrid,'west','player');
 advance(close,.5);
 assert.ok(close.enemies[0].alert>0,'26m dark is inside the 28m cap');
 const playerDark=encounter(-50,38,-10,38,-Math.PI/2);
 tripSector(playerDark.liveGrid,'west','player');
 advance(playerDark,.5);
 assert.equal(playerDark.enemies[0].alert,0,'lit enemy, player in dark sector at 40m: no sight');
});

test('live grid engine: hearing and lastSeen are unchanged by darkness',()=>{
 const g=encounter(-30,38,-30,8,Math.PI); // 30m: inside substation's 34m gunshot hearing
 tripSector(g.liveGrid,'west','player');
 g.player.yaw=Math.PI; // fire away: the shot is heard, not seen
 E.shoot(g,{perfect:true});
 assert.ok(g.enemies[0].lastSeen,'gunshot still heard at 30m in the dark');
 assert.ok(g.enemies[0].alert>=.5);
 const memory=encounter(-30,38,-30,-2,Math.PI);
 tripSector(memory.liveGrid,'west','player');
 memory.enemies[0].lastSeen={x:-30,z:38};memory.enemies[0].contactAge=2;memory.enemies[0].alert=.8;
 advance(memory,1);
 assert.ok(memory.enemies[0].lastSeen,'lastSeen memory survives darkness');
});

test('live grid engine: knowledgeable AI at a breaker trips it, ignorant AI does not',()=>{
 const g=encounter(-30,20,-38,8,0);
 Object.assign(g.enemies[0],{alert:.8,lastSeen:{x:-30,z:20},contactAge:3,cooldown:99});
 // Player hides where the AI cannot see him during the channel.
 Object.assign(g.player,{x:-30,z:38});
 advance(g,2.6);
 assert.equal(g.liveGrid.sectors.west.dark,true,'AI tripped the west sector');
 assert.ok(g.events.some(e=>e.type==='breakerTripped'&&e.by==='ai'));
 const ignorant=encounter(-30,38,-38,8,0);
 advance(ignorant,2.6);
 assert.equal(ignorant.liveGrid.sectors.west.dark,false,'no knowledge, no trip');
});

test('live grid engine: frontline and practice on substation stay playable',()=>{
 const frontline=E.createGame({runMode:'frontline',seed:44});
 advance(frontline,4.1);
 assert.equal(frontline.frontline.state,'fighting');
 assert.ok(frontline.liveGrid);
 frontline.enemies=[];
 Object.assign(frontline.player,{x:38,z:-8,y:0});
 advance(frontline,2.2,{interact:true});
 assert.equal(frontline.liveGrid.sectors.east.dark,true,'breaker works in Endless');
 const practice=E.createGame({practice:true});
 assert.ok(practice.liveGrid);
 Object.assign(practice.player,{x:-38,z:8,y:0});
 advance(practice,2.2,{interact:true});
 assert.equal(practice.liveGrid.sectors.west.dark,true,'breaker works while exploring');
});

test('live grid view: dusk yard, dark sector dims walls/props, lamp turns red',()=>{
 const scene=new THREE.Scene(),materials={};
 const mat=(name,color,metalness=.1,roughness=.7,emissive=null,intensity=1)=>
  materials[name]=new THREE.MeshStandardMaterial({color,metalness,roughness,...(emissive?{emissive,emissiveIntensity:intensity}:{})});
 mat('yellow','#eac482');
 const geometry=new THREE.BoxGeometry(1,1,1);
 const box=(x,y,z,w,h,d,m,parent=scene)=>{const o=new THREE.Mesh(geometry,m);o.position.set(x,y,z);o.scale.set(w,h,d);o.castShadow=o.receiveShadow=true;parent.add(o);return o;};
 const cylinder=(x,y,z,r,h,m,parent=scene,segments=20)=>{const o=new THREE.Mesh(new THREE.CylinderGeometry(r,r,h,segments),m);o.position.set(x,y,z);parent.add(o);return o;};
 const ring=(x,y,z,r,t,m,parent=scene)=>{const o=new THREE.Mesh(new THREE.TorusGeometry(r,t,8,40),m);o.position.set(x,y,z);parent.add(o);return o;};
 const label=(text,x,y,z,w=4,h=.65)=>{const o=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({transparent:true}));o.position.set(x,y,z);scene.add(o);return o;};
 const built=buildSubstation({THREE,scene,box,cylinder,ring,label,mat,materials,hazardMat:new THREE.MeshStandardMaterial()});
 assert.ok(built.sun.intensity<1.6,'dusk sun, was 2.8');
 assert.equal(scene.background.getHexString(),'2c3a49');
 const grid=createLiveGrid('substation');
 const westWall=built.liveGridView.sectorMats.west.wall.color.clone();
 const centreWall=built.liveGridView.sectorMats.centre.wall.color.clone();
 tripSector(grid,'west','player');
 built.environment.update(10,null,false,grid);
 assert.equal(built.liveGridView.factors.west,.16);
 assert.ok(built.liveGridView.sectorMats.west.wall.color.r<westWall.r*.3,'west walls dimmed');
 assert.ok(built.liveGridView.sectorMats.west.floor.color.r<westWall.r,'west floor dimmed');
 assert.ok(built.liveGridView.sectorMats.west.glow.emissiveIntensity<.1,'west lamp glow dead');
 assert.equal(built.liveGridView.sectorMats.centre.wall.color.getHexString(),centreWall.getHexString(),'centre stays lit');
 assert.equal(built.liveGridView.breakers.west.lampMat.emissive.getHexString(),'ff4038','tripped lamp red');
 assert.equal(built.liveGridView.breakers.centre.lampMat.emissive.getHexString(),'2fe07a','live lamp green');
 let tint=null;scene.traverse(o=>{if(o.name==='sector-tint-west')tint=o;});
 assert.ok(tint&&tint.material.opacity>.25,'dark tint sheet visible');
 grid.sectors.west.dark=false;
 built.environment.update(11,null,false,grid);
 assert.equal(built.liveGridView.factors.west,1,'power restored relights the sector');
 assert.equal(built.liveGridView.sectorMats.west.wall.color.getHexString(),westWall.getHexString());
});

test('live grid wiring: prompt priority, minimap, toast/clunk, enemy dim and reveal',()=>{
 const game=readFileSync(new URL('../dist/game.js',import.meta.url),'utf8');
 const objectiveUi=readFileSync(new URL('../dist/objective-ui.js',import.meta.url),'utf8');
 const agents=readFileSync(new URL('../dist/agents-view.js',import.meta.url),'utf8');
 const audio=readFileSync(new URL('../dist/audio.js',import.meta.url),'utf8');
 assert.match(game,/const task=nearbyObjective\(game\),breaker=task\?null:nearbyBreaker\(game\)/,'objective prompt wins over breaker');
 assert.match(game,/HOLD \$\{holdKey\} · 2s · trip the/,'breaker hold prompt');
 assert.match(game,/breakerTripped.*HOSTILE TRIPPED/s,'AI trip toast');
 assert.match(game,/sound\('breaker',audioPosition\(e\)\)/,'trip clunk');
 assert.match(game,/darkSector=sectorDark\(game\.liveGrid,e\.x\)/,'enemies dim in dark sectors');
 assert.match(game,/e\.dark\?\.22:\.065/,'dark muzzle flash lasts longer');
 assert.match(game,/rgba\(2,6,12,\.62\)/,'minimap dark-sector shade');
 assert.match(objectiveUi,/#51e88a.*#ff5148|#ff5148.*#51e88a/s,'minimap breaker dots green/red');
 assert.match(agents,/multiplyScalar\(\.30\)/,'enemy materials dimmed in the dark');
 assert.match(agents,/darkFlash\?2\.8:1/,'dark muzzle flash scaled up');
 assert.ok(!agents.includes('depthTest:false'),'reveal marker stays depth-tested, no wallhack');
 assert.match(audio,/name==='breaker'/,'breaker clunk synthesized');
});

import {FLOOR_ZONES,inFloorZone,floorEscape,floorDamage,triggerBlackout} from '../dist/live-grid.js';

test('live grid step2: floor cycle warning 3s, live 5s, damage 15/s both sides',()=>{
 const grid=createLiveGrid('substation');
 grid.floor.nextIn=.01;
 let events=updateLiveGrid(grid,{player:playerAt(0,42),input:{},dt:.02,random:()=>0});
 assert.equal(events[0].type,'floorWarning');assert.equal(grid.floor.zone.id,'west-north');
 const inside=playerAt(-35,-23),outside=playerAt(0,42);
 assert.equal(floorDamage(grid,inside,1),0,'no damage during warning');
 for(let t=0;t<3;t+=1/60)events=updateLiveGrid(grid,{player:outside,input:{},dt:1/60});
 assert.equal(grid.floor.phase,'live');
 assert.equal(floorDamage(grid,inside,1),15);
 assert.equal(floorDamage(grid,outside,1),0);
 assert.equal(floorDamage(grid,playerAt(-35,-23,2.4),1),0,'height respected');
 for(let t=0;t<5;t+=1/60)updateLiveGrid(grid,{player:outside,input:{},dt:1/60});
 assert.equal(grid.floor.phase,'idle');
 assert.ok(Math.abs(grid.floor.nextIn-22)<.1,'next pick 30s after previous pick');
});

test('live grid step2: escape point is outside the zone',()=>{
 const zone=FLOOR_ZONES[0],escape=floorEscape(zone,{x:-35,z:-23,y:0});
 assert.ok(escape&&!inFloorZone(zone,{...escape,y:0}));
 assert.equal(floorEscape(zone,{x:0,z:42,y:0}),null);
});

test('live grid step2: blackout once, all dark 10s, centre second hold',()=>{
 const grid=createLiveGrid('substation');
 tripSector(grid,'centre','player');
 const events=holdStep(grid,playerAt(10,10,2.4),{},2.1);
 assert.ok(events.some(e=>e.type==='blackout'));
 assert.ok(['west','centre','east'].every(id=>grid.sectors[id].dark));
 assert.equal(triggerBlackout(grid),null,'once per match');
 for(let t=0;t<10.1;t+=1/60)updateLiveGrid(grid,{player:playerAt(0,42),input:{},dt:1/60});
 assert.equal(grid.blackout.left,0);
});

test('live grid step2: engine floor damages player and AI, AI flees live zone',()=>{
 const g=E.createGame({map:'substation',mode:'frontline'});
 g.phase='active';if(g.frontline)g.frontline.state='fighting';
 g.liveGrid.floor.phase='live';g.liveGrid.floor.zone=FLOOR_ZONES[0];g.liveGrid.floor.left=5;
 Object.assign(g.player,{x:-35,z:-23,y:0,hp:100});
 const e=g.enemies[0]||E.spawnHostile?.(g);
 if(e){Object.assign(e,{x:-35,z:-20,y:0,hp:100,alert:0,lastSeen:null});}
 const php=g.player.hp,ehp=e?.hp;
 for(let t=0;t<1;t+=1/60)E.step(g,{},1/60);
 assert.ok(g.player.hp<php-10,'player took floor damage: '+g.player.hp);
 if(e){assert.ok(e.hp<ehp||!inFloorZone(FLOOR_ZONES[0],e),'AI damaged or escaped');
  for(let t=0;t<3;t+=1/60)E.step(g,{},1/60);
  assert.ok(e.hp<=0||!inFloorZone(FLOOR_ZONES[0],e),'AI never idles in live zone');}
});
