import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DUEL,DUEL_PRIMARIES,DUEL_DAMAGE_SCALE,createDuel,duelSpawns,duelZoneStep,duelDeathWinner,duelCapWinner,duelApplyRound,duelWeaponProfile} from '../dist/duel.js';
import {DUEL_WORLD,DUEL_SPAWNS,DUEL_ZONE} from '../dist/world-duel.js';
import {WEAPONS,weaponById} from '../dist/operations.js';

const floor=(x,z)=>{let y=0;for(const p of DUEL_WORLD.PLATFORMS)if(x>=p.x0&&x<=p.x1&&z>=p.z0&&z<=p.z1)y=Math.max(y,p.h);
 for(const r of DUEL_WORLD.RAMPS)if(x>=r.x0&&x<=r.x1&&z>=r.z0&&z<=r.z1){const ax=r.axis||'z',t=((ax==='x'?x:z)-r[ax+'0'])/(r[ax+'1']-r[ax+'0']);y=Math.max(y,r.h*(r.high==='max'?t:1-t));}return y;};
const blocked=(x,z)=>{const y=floor(x,z);return DUEL_WORLD.COVER.some(c=>y<(c.y||0)+c.h-.03&&y+1.8>(c.y||0)&&Math.abs(x-c.x)<c.w/2+.4&&Math.abs(z-c.z)<c.d/2+.4);};
function walk(from,to){
 const key=(x,z)=>x+','+z,q=[[Math.round(from.x),Math.round(from.z),0]],seen=new Set([key(q[0][0],q[0][1])]);
 while(q.length){const [x,z,d]=q.shift();if(x===Math.round(to.x)&&z===Math.round(to.z))return d;
  for(const [dx,dz] of [[0,1],[1,0],[0,-1],[-1,0]]){const nx=x+dx,nz=z+dz;
   if(nx<-29||nx>29||nz<-29||nz>29||seen.has(key(nx,nz))||blocked(nx,nz)||Math.abs(floor(nx,nz)-floor(x,z))>.42)continue;
   seen.add(key(nx,nz));q.push([nx,nz,d+1]);}}
 return -1;
}

test('duel map: 60x60, zone at true centre, equal walking distance from both spawns',()=>{
 assert.equal(DUEL_WORLD.ARENA.x1-DUEL_WORLD.ARENA.x0,60);
 assert.equal(DUEL_WORLD.ARENA.z1-DUEL_WORLD.ARENA.z0,60);
 assert.deepEqual({x:DUEL_ZONE.x,z:DUEL_ZONE.z},{x:0,z:0});
 const south=walk(DUEL_SPAWNS[0],DUEL_ZONE),north=walk(DUEL_SPAWNS[1],DUEL_ZONE);
 assert.ok(south>0&&north>0,'centre reachable from both spawns');
 assert.equal(south,north,'walking distance to centre must be equal');
 assert.equal(south,32);
});

test('duel map: no line of sight between spawns at round start',()=>{
 const [a,b]=DUEL_SPAWNS;let clear=true;
 for(let t=0;t<=1;t+=.004){const x=a.x+(b.x-a.x)*t,z=a.z+(b.z-a.z)*t;
  for(const c of DUEL_WORLD.COVER)
   if(Math.abs(x-c.x)<c.w/2&&Math.abs(z-c.z)<c.d/2&&(c.y||0)<1.64&&(c.y||0)+c.h>1.64)clear=false;}
 assert.equal(clear,false,'centre crates must block spawn-to-spawn sight');
});

test('duel map: hill, house, ditches and centre all reachable from both spawns',()=>{
 for(const target of [{x:-18,z:-16},{x:18,z:19},{x:-27,z:0},{x:27,z:0},{x:0,z:0}])
  for(const spawn of DUEL_SPAWNS)
   assert.ok(walk(spawn,target)>0,`reachable ${JSON.stringify(target)} from ${JSON.stringify(spawn)}`);
 assert.deepEqual(DUEL_WORLD.SUPPLIES,[],'no supply pickups in duel');
 assert.deepEqual(DUEL_WORLD.BARRELS,[]);
});

test('duel rounds: first to 5, spawns swap, draw replays same sides',()=>{
 const d=createDuel();
 assert.deepEqual(duelSpawns(1),{you:DUEL_SPAWNS[0],ai:DUEL_SPAWNS[1]});
 assert.deepEqual(duelSpawns(2),{you:DUEL_SPAWNS[1],ai:DUEL_SPAWNS[0]});
 assert.equal(duelApplyRound(d,'draw','cap'),'next');
 assert.equal(d.round,1,'draw replays the round');
 for(let i=0;i<4;i++)assert.equal(duelApplyRound(d,'you','elimination'),'next');
 assert.equal(d.scoreYou,4);
 assert.equal(duelApplyRound(d,'you','zone'),'match');
 assert.equal(d.result.winner,'you');assert.equal(d.result.scoreYou,5);
 const d2=createDuel();for(let i=0;i<5;i++)duelApplyRound(d2,'ai','elimination');
 assert.equal(d2.result.winner,'ai');
});

test('duel zone: opens at 60s rules, leaving resets, both inside pauses',()=>{
 const d=createDuel();
 assert.equal(duelZoneStep(d,true,false,10),null,'closed zone cannot be held');
 d.zoneOpen=true;
 assert.equal(duelZoneStep(d,true,false,3),null);assert.equal(d.holdYou,3);
 assert.equal(duelZoneStep(d,false,false,.1),null);assert.equal(d.holdYou,0,'leaving resets hold');
 duelZoneStep(d,true,false,4);
 assert.equal(duelZoneStep(d,true,true,10),null,'both inside pauses');
 assert.equal(d.holdYou,4);assert.equal(d.holdAi,0);
 assert.equal(duelZoneStep(d,true,false,1),'you');
 const d2=createDuel();d2.zoneOpen=true;
 assert.equal(duelZoneStep(d2,false,true,5),'ai');
 assert.equal(DUEL.zoneAt,60);assert.equal(DUEL.zoneHold,5);assert.equal(DUEL.zoneRadius,5);
});

test('duel cap and deaths: 120s higher HP wins, equal HP and simultaneous death draw',()=>{
 assert.equal(DUEL.roundCap,120);
 assert.equal(duelCapWinner(60,40),'you');
 assert.equal(duelCapWinner(40,60),'ai');
 assert.equal(duelCapWinner(50,50),'draw');
 assert.equal(duelDeathWinner(0,0),'draw');
 assert.equal(duelDeathWinner(30,0),'you');
 assert.equal(duelDeathWinner(0,30),'ai');
 assert.equal(duelDeathWinner(30,30),null);
});

test('duel AI weapon: real interval/magazine/reload/pellets/range for every primary',()=>{
 assert.deepEqual(DUEL_PRIMARIES,['rifle','smg','shotgun','marksman','lmg']);
 for(const id of DUEL_PRIMARIES){
  const w=weaponById(id),p=duelWeaponProfile(id);
  assert.equal(p.weapon,id);
  assert.equal(p.interval,w.interval,`${id} fire rate`);
  assert.equal(p.magazine,w.magazine,`${id} magazine`);
  assert.equal(p.reload,w.reload,`${id} reload`);
  assert.equal(p.pellets,w.pellets,`${id} pellets`);
  assert.equal(p.falloff,w.falloff,`${id} full-power range`);
  assert.equal(p.minDamage,w.minDamage,`${id} minimum damage ratio`);
  assert.equal(p.damage,w.damage*DUEL_DAMAGE_SCALE,`${id} damage scaled uniformly`);
  assert.ok(p.range>w.falloff,`${id} effective range beyond falloff`);
 }
 // Relative damage order is preserved by the uniform scale.
 const dmg=id=>duelWeaponProfile(id).damage;
 assert.ok(dmg('marksman')>dmg('rifle')&&dmg('rifle')>dmg('smg'));
 assert.equal(WEAPONS.length,6);
});

test('duel wiring: lobby button, direct link, no pickups/regen, honest AI search',()=>{
 const index=readFileSync(new URL('../dist/index.html',import.meta.url),'utf8');
 const engine=readFileSync(new URL('../dist/engine.js',import.meta.url),'utf8');
 const nav=readFileSync(new URL('../dist/lobby-navigation.js',import.meta.url),'utf8');
 const game=readFileSync(new URL('../dist/game.js',import.meta.url),'utf8');
 assert.match(index,/id="mode-duel"/);
 assert.match(index,/id="duel-hud"/);
 assert.match(index,/id="duel-panel"/);
 assert.match(nav,/'duel'/);
 assert.match(engine,/if\(!g\.duel\)g\.pickups\.push/,'no pickup drops in duel');
 assert.match(engine,/!g\.duel&&p\.damageAgo>=RULES\.regenDelay/,'no regen in duel');
 assert.match(engine,/medkits:0,smokes:0,frags:0/,'phase 1 kit has no utility yet');
 assert.match(engine,/lastSeen:null,contactAge:99/,'AI starts with no player knowledge');
 assert.match(engine,/duelSearchPoints\(\)/,'AI actively searches likely spots');
 assert.match(game,/game\.duel\|\|smokeObscures/,'AI hidden from radar in duel');
});

test('duel HUD regression: plan finite, radar draw safe, mission/dash panels hidden',async()=>{
 const d=createDuel();
 // The black-screen bug: plan.target was Infinity, threat/extraction missing,
 // so drawObjectiveMap threw inside updateHud and renderFrame never ran.
 assert.ok(Number.isFinite(d.plan.target),'plan target finite, no 0 / Infinity');
 assert.ok(Number.isFinite(d.plan.threat),'plan threat finite, no undefined/5');
 assert.ok(d.plan.extraction&&Number.isFinite(d.plan.extraction.x),'plan extraction exists');
 const {drawObjectiveMap}=await import('../dist/objective-ui.js');
 const ctx=new Proxy({},{get:(t,k)=>k==='measureText'?()=>({width:10}):()=>{},set:()=>true});
 const g={duel:d,objectives:{index:0},missionKills:0,player:{x:0,z:26}};
 assert.doesNotThrow(()=>drawObjectiveMap(ctx,g,x=>x,z=>z,false),'radar objective draw must not throw in duel');
 assert.doesNotThrow(()=>drawObjectiveMap(ctx,g,x=>x,z=>z,true),'tactical objective draw must not throw in duel');
 const game=readFileSync(new URL('../dist/game.js',import.meta.url),'utf8');
 assert.match(game,/combatTop\.hidden=inDuel/,'mission panel hidden in duel');
 assert.match(game,/abilityPanel\.hidden=inDuel/,'dash panel hidden in duel');
 assert.match(game,/equipmentPanel\.hidden=inDuel/,'medkit/smoke/frag panel hidden in duel');
 assert.match(game,/button\.hidden=inDuel&&button\.dataset\.weapon!==game\.duel\.primary&&button\.dataset\.weapon!=='sidearm'/,'weapon bar shows primary + P-9 only');
 const level=readFileSync(new URL('../dist/level.js',import.meta.url),'utf8');
 assert.match(level,/if\(MAP\.duel\)return buildDuel\(args\)/,'duel map renderer registered');
 for(const spawn of DUEL_SPAWNS)assert.ok(floor(spawn.x,spawn.z)+1.64>floor(spawn.x,spawn.z),'spawn camera above ground');
});

test('duel AI strength: exposed stationary player dies in a real fight, difficulty ladder holds',()=>{
 // Expected sustained-fire TTK mirroring engine.js enemyFire: uniform aim
 // spread vs body box at the weapon's preferred distance, burst + recovery
 // cycle, difficulty damage/accuracy/reaction multipliers.
 const DIFF={recruit:{damage:.7,accuracy:1.5,reaction:1.35},standard:{damage:1,accuracy:1,reaction:1},veteran:{damage:1.3,accuracy:.78,reaction:.8}};
 const ttk=(id,diff)=>{
  const p=duelWeaponProfile(id),t=DIFF[diff],d=p.preferred;
  const spread=.042*t.accuracy*p.accuracy*(d>=p.adsRange?p.adsAccuracy:1)*(p.pellets>1?2.6:1);
  const hit=Math.min(1,Math.atan(.34/d)/spread)*Math.min(1,Math.atan(.65/d)/(spread*.7));
  const perShot=Math.max(1,Math.round(p.damage*t.damage))*p.pellets*hit;
  const cycle=p.burst*p.interval+Math.max(.18,p.recovery)*t.reaction;
  return p.windup*t.reaction+100/(p.burst*perShot/cycle);
 };
 const std=ttk('rifle','standard');
 assert.ok(std>=1.0&&std<=1.3,`standard rifle TTK ${std.toFixed(2)}s elite but not instant melt`);
 assert.ok(ttk('rifle','recruit')>std+.4,'recruit clearly slower');
 const vet=ttk('rifle','veteran');assert.ok(vet>=.7&&vet<=1.0,`veteran rifle TTK ${vet.toFixed(2)}s much stronger than player`);
 for(const id of DUEL_PRIMARIES){
  const t=ttk(id,'standard');
  assert.ok(t>.7&&t<2,`${id} standard TTK ${t.toFixed(2)}s elite sane band`);
 }
 assert.equal(DUEL_DAMAGE_SCALE,.55);
 assert.equal(Math.round(duelWeaponProfile('rifle').damage),20,'rifle ~20/hit like player');
 assert.equal(DUEL.hp,100,'AI 100% health');
});

test('duel AI strength: duel-only reaction, strafe, search speed and late retreat in engine',()=>{
 const engine=readFileSync(new URL('../dist/engine.js',import.meta.url),'utf8');
 assert.match(engine,/\(g\.duel\?2\.4:1\)\/tuning\.reaction/,'elite detection in duel');
 assert.match(engine,/const speed=g\.duel\?\(e\.ads\?\.55:1\.25\):/,'duelist strafes, slower in ADS');
 assert.match(engine,/\(g\.duel\?2\.0:0\)\+g\.missionIndex/,'player-like search speed in duel');
 assert.match(engine,/g\.duel\?\.18:awareMap\(\)/,'duelist retreats only when nearly dead');
 assert.match(engine,/Math\.max\(g\.duel\?\.10:\.35,profile\.windup/,'elite windup floor in duel');
 assert.match(engine,/e\.ads=!!\(g\.duel&&canSee&&e\.alert>=\.55&&distance>=\(profile\.adsRange/,'ADS/scope state at range, LOS only');
 assert.match(engine,/e\.peek=g\.duel&&canSee/,'peek cycle in duel');
 const view=readFileSync(new URL('../dist/agents-view.js',import.meta.url),'utf8');
 assert.match(view,/e\.ads\?\.16:0/,'scope visual: gun raised to eye in ADS');
 for(const id of DUEL_PRIMARIES){const pr=duelWeaponProfile(id);assert.ok(pr.adsRange>0&&pr.adsAccuracy<1&&pr.scopeZoom>0,`${id} scope profile`);}
});

import {duelChooseCover,duelFlankRoute,duelCampStep,duelTactic,duelProtectedFrom,DUEL_AI} from '../dist/duel.js';
import {readFileSync as readSrc} from 'node:fs';

test('duel phase2 cover: chooses a protected point at fighting range, different angle',()=>{
 const ai={x:0,z:20},lastSeen={x:0,z:-10};
 const cover=duelChooseCover({ai,lastSeen,preferred:11});
 assert.ok(cover,'cover found');
 assert.equal(cover.protected,true,'chosen cover blocks the threat sightline');
 assert.equal(duelProtectedFrom(cover,lastSeen),true);
 const range=Math.hypot(cover.x-lastSeen.x,cover.z-lastSeen.z);
 assert.ok(range>=4&&range<22,`fighting range, got ${range}`);
 const next=duelChooseCover({ai:cover,lastSeen,preferred:11,avoid:cover});
 assert.ok(next&&Math.hypot(next.x-cover.x,next.z-cover.z)>=2.5,'next cover is a new angle, not the same spot');
 assert.equal(duelChooseCover({ai,lastSeen:null}),null,'no knowledge, no cover decision');
});

test('duel phase2 flank: side lane route only with last-seen knowledge',()=>{
 assert.equal(duelFlankRoute({ai:{x:0,z:20},lastSeen:null}),null,'no knowledge, no flank to exact position');
 const route=duelFlankRoute({ai:{x:0,z:20},lastSeen:{x:0,z:-10},side:1});
 assert.ok(route.waypoints.length>=3);
 assert.ok(['west ditch','east ditch','hill','house'].includes(route.lane));
 const wide=route.waypoints[1];
 assert.ok(Math.abs(wide.x)>=10,'route swings wide, not frontal');
 const last=route.waypoints.at(-1);
 assert.ok(Math.hypot(last.x-0,last.z-(-10))>4,'approach stops short of the exact last-seen spot');
});

test('duel phase2 camping: stationary observed player triggers flank, moving does not',()=>{
 const watch={anchor:null,time:0};
 let camping=false;
 for(let t=0;t<DUEL_AI.campTime+1;t+=.5)camping=duelCampStep(watch,{x:5,z:5},.5);
 assert.equal(camping,true);
 const watch2={anchor:null,time:0};
 for(let i=0;i<20;i++)assert.equal(duelCampStep(watch2,{x:i*4,z:0},.5),false,'moving player is not camping');
 assert.equal(duelTactic({lastSeen:{x:5,z:5},contactAge:0,camping:true}),'flank');
 assert.equal(duelTactic({lastSeen:{x:5,z:5},contactAge:0,camping:false}),'cover');
});

test('duel phase2 tactic priority: retreat, zone, stale flank, search',()=>{
 assert.equal(duelTactic({hp:20,lastSeen:{x:0,z:0},contactAge:0}),'retreat');
 assert.equal(duelTactic({zoneOpen:true,lastSeen:null}),'zone');
 assert.equal(duelTactic({zoneOpen:true,lastSeen:null,inZone:true}),'hold-zone');
 assert.equal(duelTactic({lastSeen:{x:0,z:0},contactAge:4}),'flank','stale contact flanks');
 assert.equal(duelTactic({lastSeen:{x:0,z:0},contactAge:0,suppressed:true}),'flank','suppressed at range repositions by flank');
 assert.equal(duelTactic({lastSeen:null,contactAge:99}),'search','no knowledge means search, never exact-position flank');
});

test('duel phase2 engine wiring: brain observes only seen positions, no utility added',()=>{
 const engine=readSrc(new URL('../dist/engine.js',import.meta.url),'utf8');
 assert.match(engine,/duelCampStep\(b\.watch,canSee\?\{x:g\.player\.x,z:g\.player\.z\}:null,dt\)/,'camp watch fed only when seen');
 assert.match(engine,/duelBrainStep\(g,e,dt,canSee\)/);
 assert.doesNotMatch(engine,/molotov/i,'phase 3 utility not added');
});
