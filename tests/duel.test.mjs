import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DUEL,DUEL_PRIMARIES,DUEL_DAMAGE_SCALE,createDuel,duelSpawns,duelZoneStep,duelDeathWinner,duelCapWinner,duelApplyRound,duelWeaponProfile} from '../dist/duel.js';
import {duelBushBlocks,duelBushChord,DUEL_PERF,duelGrassCount} from '../dist/duel.js';
import {DUEL_WORLD,DUEL_SPAWNS,DUEL_ZONE,DUEL_BUSHES} from '../dist/world-duel.js';
import {WEAPONS,weaponById} from '../dist/operations.js';
import * as THREE from '../dist/vendor/three.module.js';
import {buildObjectiveView,makeMolotovFlameTexture,MOLOTOV_FIRE_BUDGET,MOLOTOV_FLAME_TONGUES} from '../dist/objective-view.js';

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

test('duel pace: approach cover rows break every straight lane, symmetric, zone reachable',()=>{
 // 2026-12-29: rounds ended in seconds down open lanes and the centre
 // zone never opened. Tall staggered walls now sit between each spawn
 // and the centre; every straight mirrored lane must hit cover, the new
 // pieces must come in rotational pairs, and none may sit in the zone.
 const rows=DUEL_WORLD.COVER.filter(c=>c.kind==='wall'&&c.h===1.9);
 assert.equal(rows.length,8,'four approach walls per side');
 const key=c=>[c.x,c.z,c.w,c.d,c.h].join(',');
 const set=new Set(rows.map(key));
 for(const c of rows){
  assert.ok(set.has(key({...c,x:-c.x,z:-c.z})),`rotational twin for ${key(c)}`);
  assert.ok(Math.hypot(c.x,c.z)>DUEL_ZONE.radius+3,'approach cover stays out of the zone');
 }
 const los=(a,b)=>{for(let t=0;t<=1;t+=.002){const x=a.x+(b.x-a.x)*t,z=a.z+(b.z-a.z)*t;
  for(const c of DUEL_WORLD.COVER)
   if(Math.abs(x-c.x)<c.w/2&&Math.abs(z-c.z)<c.d/2&&(c.y||0)<1.64&&(c.y||0)+c.h>1.64)return false;}return true;};
 for(const x of [-20,-14,-10,-7,-4,0,4,7,10,14,20])
  assert.equal(los({x,z:26},{x:-x,z:-26}),false,`lane x=${x} must be broken by cover`);
 assert.equal(walk(DUEL_SPAWNS[0],DUEL_ZONE),walk(DUEL_SPAWNS[1],DUEL_ZONE),'equal route to zone');
 assert.ok(DUEL.zoneAt<DUEL.roundCap/2,'zone opens well before the cap');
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

test('duel zone: opens at 30s rules, leaving resets, both inside pauses',()=>{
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
 assert.equal(DUEL.zoneAt,30,'zone opens inside a tactical round, not after it');assert.equal(DUEL.zoneHold,5);assert.equal(DUEL.zoneRadius,5);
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
 assert.match(engine,/medkits:0,smokes:kit\.smoke,frags:kit\.frag,molotovs:kit\.molotov/,'no medkits, character kit (HUSH: no smoke)');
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
 assert.match(game,/equipmentPanel\.children\[0\]\.hidden=inDuel/,'medkit slot hidden in duel, kit counts shown');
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
 assert.ok(std>=.55&&std<=.75,`standard rifle TTK ${std.toFixed(2)}s elite but not instant melt`);
 assert.ok(ttk('rifle','recruit')>std+.25,'recruit clearly slower');
 const vet=ttk('rifle','veteran');assert.ok(vet>=.4&&vet<=.55,`veteran rifle TTK ${vet.toFixed(2)}s much stronger than player`);
 for(const id of DUEL_PRIMARIES){
  const t=ttk(id,'standard');
  assert.ok(t>.45&&t<1.6,`${id} standard TTK ${t.toFixed(2)}s elite sane band`);
 }
 assert.equal(DUEL_DAMAGE_SCALE,.65,'eased 2026-12-29: rounds ended before the zone opened');
 assert.equal(Math.round(duelWeaponProfile('rifle').damage),23,'rifle ~23/hit: five hits, still elite with reaction/accuracy');
 assert.equal(DUEL.hp,100,'AI 100% health');
});

test('duel AI strength: duel-only reaction, strafe, search speed and late retreat in engine',()=>{
 const engine=readFileSync(new URL('../dist/engine.js',import.meta.url),'utf8');
 assert.match(engine,/\(g\.duel\?2\.4:1\)\/tuning\.reaction/,'elite detection in duel');
 assert.match(engine,/g\.duel\?\(e\.ads\?\.55:1\.25\)/,'duelist strafes, slower in ADS');
 assert.match(engine,/\(g\.duel\?2\.0:0\)\+g\.missionIndex/,'player-like search speed in duel');
 assert.match(engine,/g\.duel\?\.18:awareMap\(\)/,'duelist retreats only when nearly dead');
 assert.match(engine,/Math\.max\(g\.duel\?\.10:\.35,profile\.windup/,'elite windup floor in duel');
 assert.match(engine,/e\.ads=!!\(g\.duel&&canSee&&e\.alert>=\.55&&distance>=\(profile\.adsRange/,'ADS/scope state at range, LOS only');
 assert.match(engine,/e\.peek=\(g\.duel\|\|awareMap\(\)\)&&canSee/,'peek cycle in duel');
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

test('duel phase2 engine wiring: brain observes only seen positions',()=>{
 const engine=readSrc(new URL('../dist/engine.js',import.meta.url),'utf8');
 assert.match(engine,/duelCampStep\(b\.watch,canSee\?\{x:g\.player\.x,z:g\.player\.z\}:null,dt\)/,'camp watch fed only when seen');
 assert.match(engine,/duelBrainStep\(g,e,dt,canSee\)/);
});

import {MOLOTOV,molotovDps,molotovDamage,molotovSmokeOut} from '../dist/molotov.js';
import {DUEL_KIT,duelUtilityDecision} from '../dist/duel.js';
import {createGame,step,throwMolotov} from '../dist/engine.js';

test('duel phase3 molotov: area denial damage, duration, smoke puts it out',()=>{
 assert.ok(molotovDps(0)>molotovDps(2),'centre burns hotter than edge');
 assert.equal(molotovDps(MOLOTOV.radius),0,'no damage outside the burning area');
 assert.ok(molotovDamage(0,1)<25,'not instant kill: one second in centre is survivable');
 assert.ok(molotovDamage(0,MOLOTOV.duration)>100,'standing in centre for the full burn is lethal');
 assert.ok(molotovDamage(MOLOTOV.radius-.2,MOLOTOV.duration)<60,'crossing the edge is survivable');
 const fire={x:0,y:0,z:0,life:MOLOTOV.duration};
 assert.equal(molotovSmokeOut(fire,[{x:1,y:0,z:0,life:5}]),true,'smoke over fire smothers it');
 assert.equal(molotovSmokeOut(fire,[{x:20,y:0,z:0,life:5}]),false,'far smoke does not');
 assert.equal(molotovSmokeOut(fire,[{x:0,y:0,z:0,life:0}]),false,'dead smoke does not');
});

test('duel phase3 molotov in engine: throw arc, break, burn both sides, smoke-out',()=>{
 const g=createGame({practice:true,seed:7});
 g.phase='active';g.enemies=[];g.events=[];
 Object.assign(g.player,{x:0,z:20,y:0,yaw:0,pitch:.1,hp:100,molotovs:1,throwCooldown:0,switching:0});
 assert.equal(throwMolotov(g),true);
 assert.equal(g.player.molotovs,0,'molotov consumed');
 assert.equal(throwMolotov(g),false,'only one per round');
 for(let i=0;i<240&&!g.fires.length;i++)step(g,{},1/60);
 assert.equal(g.fires.length,1,'bottle broke and ignited a burning area');
 const fire=g.fires[0];
 assert.ok(fire.life>0&&fire.life<=MOLOTOV.duration);
 // Thrower standing in own fire takes damage too.
 Object.assign(g.player,{x:fire.x,z:fire.z,y:fire.y,hp:100});
 for(let i=0;i<60;i++)step(g,{},1/60);
 assert.ok(g.player.hp<100,'own molotov burns the thrower');
 assert.ok(g.player.hp>60,'one second is not instant death');
 // Smoke over the fire puts it out fast.
 g.smokes.push({id:999,x:fire.x,z:fire.z,y:fire.y,age:1,life:9});
 const before=fire.life;
 for(let i=0;i<30;i++)step(g,{},1/60);
 assert.ok(!g.fires.length||g.fires[0].life<before-1.5,'smoke extinguishes the fire');
});

test('duel phase3 kit: 1 frag, 1 smoke, 1 molotov both sides, reset each round',()=>{
 assert.deepEqual({...DUEL_KIT},{frag:1,smoke:1,molotov:1});
 const engine=readSrc(new URL('../dist/engine.js',import.meta.url),'utf8');
 assert.match(engine,/kit=kitForCharacter\(DUEL_KIT,d\.character\)/,'player kit from character, reset every round');
 assert.match(engine,/kit:kitForCharacter\(DUEL_KIT,d\.aiCharacter\)/,'AI kit from its character, reset every round');
 assert.match(engine,/g\.fires=\[\]/,'fires cleared between rounds');
 const game=readSrc(new URL('../dist/game.js',import.meta.url),'utf8');
 assert.match(game,/releaseThrowAim\('molotov'\)/,'molotov hold-release wired');
 assert.match(game,/onMolotov:/,'touch molotov wired');
 assert.match(game,/INCOMING MOLOTOV/,'warning indicator for AI molotov');
 const html=readSrc(new URL('../dist/index.html',import.meta.url),'utf8');
 assert.match(html,/id="molotov-count"/,'HUD molotov count');
 assert.match(html,/id="touch-molotov"/,'touch molotov button');
});

test('duel phase3 AI utility: honest triggers only',()=>{
 const kit={frag:1,smoke:1,molotov:1},seen={x:0,z:0};
 assert.equal(duelUtilityDecision({kit,lastSeen:null,contactAge:99}),null,'no knowledge, no throw at hidden player');
 assert.equal(duelUtilityDecision({kit,lastSeen:seen,contactAge:0,canSee:true,camping:true,distance:15}),'frag','camper gets fragged');
 assert.equal(duelUtilityDecision({kit:{frag:0,smoke:1,molotov:1},lastSeen:seen,contactAge:0,canSee:true,camping:true,distance:15}),'molotov','camper gets molotov when frag spent');
 assert.equal(duelUtilityDecision({kit,lastSeen:seen,contactAge:3,canSee:false,distance:16}),'molotov','known cover position gets flushed');
 assert.equal(duelUtilityDecision({kit,lastSeen:seen,contactAge:0,canSee:true,distance:15,hp:25}),'smoke','low HP retreat smoke');
 assert.equal(duelUtilityDecision({kit,lastSeen:seen,contactAge:0,canSee:true,distance:18,crossing:true}),'smoke','crossing open ground under fire');
 assert.equal(duelUtilityDecision({kit:{frag:0,smoke:0,molotov:0},lastSeen:seen,contactAge:0,canSee:true,camping:true,distance:15}),null,'spent kit throws nothing');
 const engine=readSrc(new URL('../dist/engine.js',import.meta.url),'utf8');
 assert.match(engine,/Escape the burning area first/,'AI escapes fire');
 assert.match(engine,/push through it, do not wait/,'AI pushes through smoke');
});


test('duel phase4 bushes hide both sides equally (symmetric concealment)',()=>{
 assert.ok(DUEL_BUSHES.length>=10&&DUEL_BUSHES.every(b=>b.r>1&&b.h>1.6),'bush volumes sized to hide a crouched/standing fighter');
 for(const b of DUEL_BUSHES){
  // Player inside bush, AI outside looking in — and the reverse.
  const inside={x:b.x,y:1.2,z:b.z},outside={x:b.x+9,y:1.62,z:b.z};
  assert.equal(duelBushBlocks(outside,inside),true,'AI cannot see player in bush');
  assert.equal(duelBushBlocks(inside,outside),true,'player cannot see AI through bush (same test)');
  assert.equal(duelBushBlocks(outside,inside),duelBushBlocks(inside,outside),'symmetry');
 }
 // Clear sightline away from bushes is not blocked, either direction.
 const a={x:0,y:1.62,z:20},c={x:0,y:1.62,z:8};
 assert.equal(duelBushBlocks(a,c),duelBushBlocks(c,a));
 // Looking over the top from the hill is not blocked.
 const bush=DUEL_BUSHES[0];
 assert.equal(duelBushChord({x:bush.x-8,y:4.5,z:bush.z},{x:bush.x+8,y:4.5,z:bush.z},bush),0,'over the top');
 // Point blank rustling gives you away.
 assert.equal(duelBushBlocks({x:bush.x,y:1.62,z:bush.z},{x:bush.x+1.5,y:1.62,z:bush.z}),false,'close range');
 assert.equal(duelBushBlocks({x:DUEL_BUSHES[1].x-3,y:1.62,z:DUEL_BUSHES[1].z+1.2},{x:DUEL_BUSHES[1].x+3,y:1.62,z:DUEL_BUSHES[1].z+1.2}),false,'grazing the bush edge does not hide');
 const engine=readSrc(new URL('../dist/engine.js',import.meta.url),'utf8');
 assert.match(engine,/duelBushBlocks\(origin,body\)/,'AI perception uses bush concealment');
});

test('duel phase4 performance budget: instanced grass, quality counts, draw calls',()=>{
 assert.equal(duelGrassCount('high'),3600);
 assert.equal(duelGrassCount('balanced'),1800);
 assert.equal(duelGrassCount('low'),600);
 assert.equal(duelGrassCount('nonsense'),1800,'unknown quality falls back to balanced');
 assert.ok(DUEL_PERF.grass.high*DUEL_PERF.grassTriangles<=DUEL_PERF.maxGrassTriangles,'grass triangle budget');
 const view=readSrc(new URL('../dist/duel-view.js',import.meta.url),'utf8');
 assert.match(view,/new THREE\.InstancedMesh\(tuftGeometry/,'grass is one InstancedMesh');
 assert.match(view,/duel-bushes/,'bushes instanced');
 assert.match(view,/duel-canopy/,'tree canopy instanced');
 assert.match(view,/batchMeshSiblings\(THREE,root\)/,'static boxes batched');
 assert.match(view,/setQuality\(q\)/,'quality changes drawn grass count');
 assert.match(view,/\.27,dz\*\.35/,'grass tuft half height');
 assert.match(view,/patchNoise/,'patchy grass distribution');
 assert.match(view,/centre field almost clear/,'centre field almost clear');
 const agents=readSrc(new URL('../dist/agents-view.js',import.meta.url),'utf8');
 assert.match(agents,/duelOpponent/,'duel opponent visibility treatment');
 assert.match(agents,/highlight-vest-front/,'bright vest band');
 assert.doesNotMatch(agents,/duelRimMat[^;]*depthTest:false/,'no wallhack marker');
 assert.match(agents,/duel-outline-torso-left/,'duel silhouette outline strips');
 assert.match(agents,/duel-outline-shin-/,'outline runs down the legs');
 assert.match(agents,/setHighlight\(b,true,\.52\)/,'duel brighter than touch highlight');
 assert.match(agents,/intensity>=\.3\?1\.08:1\.04/,'duel opponent slightly larger, touch unchanged');
 assert.ok(!agents.includes('depthTest:false'),'outline depth-tested, no wallhack');
 const eng=readSrc(new URL('../dist/engine.js',import.meta.url),'utf8');
 assert.match(eng,/duelOpponent:true/,'duel enemy marked for visibility');
 assert.doesNotMatch(view,/update\(time\)\{[^}]*new /,'no per-frame allocation in environment update');
 const game=readSrc(new URL('../dist/game.js',import.meta.url),'utf8');
 assert.match(game,/quality:settings\.quality/,'quality passed to level build');
 assert.match(game,/environment\.setQuality\?\.\(settings\.quality\)/,'quality change reaches grass');
});

test('duel phase4 website and README tell the truth about modes',()=>{
 const site=readSrc(new URL('../dist/site/index.html',import.meta.url),'utf8');
 assert.match(site,/Eight ways in/,'eight modes heading');
 assert.match(site,/Mode 06<\/span><h3>Duel — 1v1 vs AI/,'duel mode row');
 assert.match(site,/Green Hollow — grassland, duel-only/,'duel-only arena note in maps');
 assert.match(site,/Duel is here: 1v1 against the AI/,'news card');
 assert.match(site,/multiplayer with friends is being worked on/,'multiplayer FAQ wording unchanged');
 assert.doesNotMatch(site,/Six ways in|6 modes/,'no stale six-mode claim');
 const readme=readSrc(new URL('../README.md',import.meta.url),'utf8');
 assert.match(readme,/Green Hollow duel arena/,'README mentions duel arena');
 assert.match(readme,/dist\/duel\.js/,'README architecture lists duel');
});

test('duel clouds are white, soft, high and slow',()=>{
 const view=readSrc(new URL('../dist/duel-view.js',import.meta.url),'utf8');
 assert.match(view,/MeshBasicMaterial\(\{color:'#ffffff',transparent:true,opacity:\.62,depthWrite:false,fog:false\}\)/,'unlit white translucent cloud material, no dark underside');
 assert.doesNotMatch(view,/duel-clouds[\s\S]{0,400}MeshStandardMaterial/,'clouds not lit standard material');
 assert.match(view,/SphereGeometry\(1,18,12\)/,'rounded cloud puffs');
 assert.match(view,/clusters=14,per=6/,'puffs grouped in clusters');
 assert.match(view,/cy=62\+rand\(\)\*22/,'clouds high');
 assert.match(view,/Math\.sin\(time\*\.003\)\*9/,'slow drift');
});

test('molotov fire is billboarded flame sprites, no cone triangles',()=>{
 const view=readSrc(new URL('../dist/objective-view.js',import.meta.url),'utf8');
 assert.doesNotMatch(view,/ConeGeometry/,'no cone geometry anywhere in the fire');
 assert.match(view,/createLinearGradient/,'procedural canvas gradient flame texture');
 assert.match(view,/rgba\(201,51,13/,'deep red in flame gradient');
 assert.match(view,/rgba\(244,106,18/,'orange in flame gradient');
 assert.doesNotMatch(view,/#fff0b0/,'no white-yellow triangles');
 assert.match(view,/molotov-scorch/,'scorch disc on ground');
 assert.match(view,/\(time-sc\.deadAt\)\/MOLOTOV\.scorchSeconds/,'scorch fades after fire ends');
 assert.deepEqual({...MOLOTOV_FIRE_BUDGET},{flames:96,embers:36,smoke:7,drawCalls:7},'perf budget per fire: many small tongues, still 1 instanced draw');
 assert.ok(MOLOTOV_FLAME_TONGUES.spread+MOLOTOV_FLAME_TONGUES.maxWidth/2<=MOLOTOV.radius,'flame spread stays inside damage radius');
 assert.equal(MOLOTOV.radius,3.2,'damage radius unchanged');
 // Canvas path: layered teardrop tongues painted with orange-red gradients.
 const stops=[];const fakeCtx={clearRect(){},beginPath(){},moveTo(){},bezierCurveTo(){},quadraticCurveTo(){},closePath(){},fill(){},createLinearGradient(){return{addColorStop(at,c){stops.push(c);}};}};
 const fakeDoc={createElement(){return{width:0,height:0,getContext(){return fakeCtx;}};}};
 const canvasTex=makeMolotovFlameTexture(THREE,fakeDoc);
 assert.ok(canvasTex.isCanvasTexture,'canvas texture in browser');
 assert.ok(stops.some(c=>c.includes('201,51,13')),'canvas gradient has deep red');
 assert.ok(stops.some(c=>c.includes('244,106,18')),'canvas gradient has orange');
 // Fallback pixels (no DOM): orange-red centre, transparent edges and tip.
 const tex=makeMolotovFlameTexture(THREE,null),{data,width,height}=tex.image;
 const px=(x,y)=>{const k=(y*width+x)*4;return[data[k],data[k+1],data[k+2],data[k+3]];};
 const base=px(64,6),mid=px(64,110),corner=px(2,2),tip=px(64,height-3);
 assert.ok(base[3]>180&&base[0]>200&&base[0]>base[1]&&base[1]>base[2],'hot orange base: '+base);
 assert.ok(mid[3]>60&&mid[0]>mid[1]&&mid[1]>=mid[2],'orange-red body: '+mid);
 assert.equal(corner[3],0,'transparent edge');
 assert.ok(tip[3]<90,'transparent tip: '+tip);
 // Runtime: one instanced billboard mesh, embers, glow, scorch, zero cones.
 const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera();camera.position.set(0,2,12);
 const ring=(x,y,z)=>{const m=new THREE.Mesh(new THREE.RingGeometry(2.4,2.5,24),new THREE.MeshBasicMaterial());m.position.set(x,y,z);return m;};
 const ov=buildObjectiveView({THREE,scene,box(){},cylinder(){},ring,materials:{dark:new THREE.MeshBasicMaterial(),edge:new THREE.MeshBasicMaterial()}});
 const g={practice:true,grenades:[],fires:[{id:7,x:0,y:0,z:0,age:1,life:5}]};
 ov.update(g,1.25,true,camera);
 let cones=0,flames=null,embers=null,scorch=null,glow=null;
 scene.traverse(o=>{if(o.geometry&&o.geometry.type==='ConeGeometry')cones++;if(o.name==='molotov-flames')flames=o;if(o.name==='molotov-embers')embers=o;if(o.name==='molotov-scorch')scorch=o;if(o.name==='molotov-glow')glow=o;});
 assert.equal(cones,0,'zero cone meshes in scene');
 assert.ok(flames&&flames.isInstancedMesh&&flames.count===96,'96 instanced flame tongues');
 assert.equal(flames.geometry.type,'PlaneGeometry','flames are planes');
 assert.ok(flames.material.map,'flames use the procedural texture');
 assert.ok(flames.instanceMatrix.array.every(Number.isFinite),'flame matrices finite');
 {const m=new THREE.Matrix4(),widths=[],heights=[];for(let i=0;i<flames.count;i++){flames.getMatrixAt(i,m);widths.push(Math.hypot(m.elements[0],m.elements[1],m.elements[2]));heights.push(Math.hypot(m.elements[4],m.elements[5],m.elements[6]));}
 assert.ok(Math.max(...widths)<=MOLOTOV_FLAME_TONGUES.maxWidth+.001,'no big flat orbs: max tongue width '+Math.max(...widths));
 assert.ok(Math.max(...heights)<=MOLOTOV_FLAME_TONGUES.maxHeight+.2,'tongue height capped');
 assert.ok(new Set(heights.map(h=>h.toFixed(2))).size>20,'tongue heights varied, not uniform');}
 assert.ok(embers&&embers.isPoints&&embers.geometry.attributes.position.count===36,'36 ember points');
 assert.ok(scorch,'scorch disc present');
 assert.ok(glow&&glow.isSprite,'glow sprite present');
 assert.ok(glow.scale.x<=5.4&&glow.scale.y<=2.1,'glow halo shrunk, not a big orb');
 assert.equal(scorch.geometry.parameters.width*scorch.scale.x,MOLOTOV.radius*2,'scorch drawn size matches damage diameter (pooled unit plane, scaled)');
 // Billboard yaw follows the camera around the fire.
 const m0=new THREE.Matrix4();flames.getMatrixAt(0,m0);
 camera.position.set(12,2,0);ov.update(g,1.25,true,camera);
 const m1=new THREE.Matrix4();flames.getMatrixAt(0,m1);
 assert.notDeepEqual([...m1.elements],[...m0.elements],'flames re-billboard when camera moves');
});

test('lobby Duel preview shows Green Hollow immediately, not District 09',()=>{
 const lobby=readSrc(new URL('../dist/lobby.js',import.meta.url),'utf8');
 const game=readSrc(new URL('../dist/game.js',import.meta.url),'utf8');
 const preview=readSrc(new URL('../dist/map-preview.js',import.meta.url),'utf8');
 assert.match(lobby,/const bannerMap=duel\?DUEL_MAP:sel/,'duel banner uses Green Hollow map');
 assert.match(lobby,/getMapPreview\?\.\(bannerMap\.id\)/,'duel preview image requested for Green Hollow');
 assert.match(lobby,/const active=duel\?false:/,'no battlefield card selected in duel');
 assert.match(lobby,/Green Hollow selected — Play starts the 1v1 duel/,'duel map note');
 assert.match(game,/duel:DUEL_WORLD/,'duel layout available for banner');
 assert.match(game,/\[\.\.\.MAPS,DUEL_MAP\]\.find/,'duel banner metadata lookup');
 assert.match(preview,/duel:\{sky:/,'green duel banner mood');
 assert.match(lobby,/start\.textContent='PLAY DUEL'/,'Play still starts duel');
});

test('green hollow identity pass changed no collision: cover count pinned',()=>{
 assert.equal(DUEL_WORLD.COVER.length,61,'visual pass adds no collision pieces');
 assert.deepEqual(DUEL_WORLD.PLATFORMS,[{x0:-24,x1:-12,z0:-22,z1:-10,h:2.2}],'hill platform unchanged');
 assert.deepEqual(DUEL_WORLD.ROOFS,[{x:18,z:13,w:12.6,d:6.6,y:3.25}],'house footprint unchanged');
});
