// Duel mode rules (Phase 1): 1v1 against one AI on Green Hollow.
// Pure round logic lives here so it is testable without the engine;
// engine.js wires it to the simulation (spawn, reset, AI, HUD events).
import {WEAPONS,weaponById} from './operations.js?v=41.2';
import {DUEL_SPAWNS,DUEL_ZONE,DUEL_SEARCH,DUEL_WORLD,DUEL_BUSHES} from './world-duel.js?v=41.2';
import {cleanCharacter,createAbilityState} from './characters.js?v=41.2';

export const DUEL=Object.freeze({
 winRounds:5,roundCap:120,zoneAt:30,zoneHold:5,zoneRadius:DUEL_ZONE.radius,
 countdown:3,roundEndPause:3,hp:100
});
export const DUEL_PRIMARIES=WEAPONS.filter(w=>w.id!=='sidearm').map(w=>w.id);

// The AI gets the same primary the player picks, with the weapon's real
// behaviour: fire interval, magazine, reload time, pellet count and
// full-power range (falloff + minimum damage) all come straight from the
// player weapon data in operations.js. Damage is scaled by one uniform
// factor so relative damage between weapons stays true while a single
// AI burst cannot melt 100 HP in one frame; Rakesh asked for an opponent
// stronger than him, so the scale is elite (.65, eased from .75 on
// 2026-12-29 because rounds ended before the zone ever opened) and difficulty
// then multiplies damage/reaction/aim as in every other mode.
export const DUEL_DAMAGE_SCALE=.65;
const ROLE_BY_WEAPON={rifle:'rifleman',smg:'rusher',shotgun:'breacher',marksman:'marksman',lmg:'heavy',sidearm:'rifleman'};
const BURST_BY_WEAPON={rifle:8,smg:12,shotgun:1,marksman:1,lmg:14,sidearm:5};
const PREFERRED_BY_WEAPON={rifle:11,smg:7,shotgun:6,marksman:20,lmg:12,sidearm:9};
export function duelWeaponProfile(weaponId){
 const w=weaponById(weaponId);
 return{
  name:'DUELIST',weapon:w.id,gun:w.name,role:ROLE_BY_WEAPON[w.id]||'rifleman',
  damage:w.damage*DUEL_DAMAGE_SCALE,headDamage:w.headDamage*DUEL_DAMAGE_SCALE,
  pellets:w.pellets,interval:w.interval,magazine:w.magazine,reload:w.reload,
  falloff:w.falloff,minDamage:w.minDamage,range:Math.max(34,Math.min(128,w.falloff+28)),
  burst:BURST_BY_WEAPON[w.id]||3,windup:w.id==='marksman'?.12:w.id==='shotgun'?.1:.08,
  recovery:w.id==='marksman'?.22:w.mode==='SEMI'?.2:.3,accuracy:w.id==='marksman'?.1:w.id==='shotgun'?.4:w.id==='smg'?.32:w.id==='lmg'?.27:.27,
  adsRange:w.id==='marksman'?12:w.id==='shotgun'?7:w.id==='smg'?8:10,adsAccuracy:.5,scopeZoom:w.zoom,
  preferred:PREFERRED_BY_WEAPON[w.id]||12,muzzle:.8,
  jacket:'#5c6e46',trousers:'#3d4438',armour:'#2f362c',accent:'#d8e6a0'
 };
}

export function createDuel(primary='rifle',character='operator',aiCharacter=null){
 const picked=cleanCharacter(character);
 return{
  state:'kit',round:1,scoreYou:0,scoreAi:0,draws:0,
  // Characters (step 3): player picks before the match, locked once
  // round 1 starts. The AI character is drawn separately (engine) and
  // revealed at round start; defaults to the player's pick for tests.
  character:picked,aiCharacter:cleanCharacter(aiCharacter??picked),characterLocked:false,
  ability:createAbilityState(picked),reveal:null,
  primary:DUEL_PRIMARIES.includes(primary)?primary:'rifle',
  timer:0,countdown:0,pause:0,zoneOpen:false,holdYou:0,holdAi:0,
  lastRound:null,result:null,
  // Plan mirrors the mission-plan shape the shared HUD/radar code reads:
  // every numeric field must be finite and extraction must exist, or the
  // radar draw throws and the whole frame (3D view included) never renders.
  plan:{name:'Duel — Green Hollow',area:'1v1 vs AI',target:DUEL.winRounds,threat:3,cap:1,roles:['rifleman'],
   focus:{x:DUEL_ZONE.x,z:DUEL_ZONE.z},
   tasks:[{kind:'hold',label:'Centre zone',x:DUEL_ZONE.x,z:DUEL_ZONE.z,y:0,seconds:DUEL.zoneHold,radius:DUEL.zoneRadius}],
   extraction:{x:DUEL_ZONE.x,z:DUEL_ZONE.z,label:'Centre zone'},
   brief:'First to 5 rounds. Same kit both sides: primary, P-9, frag, smoke, molotov.',intel:'No medkits, no regen. At 30s the centre zone opens.',
   spawn:DUEL_SPAWNS[0]}
 };
}
// Round 1: player south, AI north. Sides swap every round after that
// (a drawn round is replayed from the same sides).
export const duelSpawns=round=>round%2===1
 ?{you:DUEL_SPAWNS[0],ai:DUEL_SPAWNS[1]}
 :{you:DUEL_SPAWNS[1],ai:DUEL_SPAWNS[0]};
export const duelInZone=p=>Math.hypot(p.x-DUEL_ZONE.x,p.z-DUEL_ZONE.z)<=DUEL.zoneRadius&&Math.abs(p.y||0)<1.2;

// Zone hold: leaving resets your own 5 s; both inside pauses both timers.
export function duelZoneStep(d,youIn,aiIn,dt){
 if(!d.zoneOpen)return null;
 if(youIn&&aiIn)return null;
 d.holdYou=youIn?d.holdYou+dt:0;
 d.holdAi=aiIn?d.holdAi+dt:0;
 if(d.holdYou>=DUEL.zoneHold)return'you';
 if(d.holdAi>=DUEL.zoneHold)return'ai';
 return null;
}
// Deaths: both down together is a draw, never a win for either side.
export function duelDeathWinner(youHp,aiHp){
 if(youHp<=0&&aiHp<=0)return'draw';
 if(aiHp<=0)return'you';
 if(youHp<=0)return'ai';
 return null;
}
// 120 s hard cap: higher HP takes the round; equal HP is a draw.
export function duelCapWinner(youHp,aiHp){
 if(youHp===aiHp)return'draw';
 return youHp>aiHp?'you':'ai';
}
// Apply a round outcome. Returns 'match' when someone reaches 5.
export function duelApplyRound(d,winner,reason){
 d.lastRound={winner,reason,round:d.round};
 if(winner==='you')d.scoreYou++;
 else if(winner==='ai')d.scoreAi++;
 else d.draws++;
 if(d.scoreYou>=DUEL.winRounds||d.scoreAi>=DUEL.winRounds){
  d.result={winner:d.scoreYou>d.scoreAi?'you':'ai',scoreYou:d.scoreYou,scoreAi:d.scoreAi,draws:d.draws,rounds:d.round};
  return'match';
 }
 if(winner!=='draw')d.round++;
 return'next';
}
export const duelSearchPoints=()=>DUEL_SEARCH.map(p=>({...p}));

// ---- Phase 2: smarter AI tactics (cover, flank, camping response) ----
// Pure decision logic: the AI only ever receives positions it has seen or
// heard (lastSeen). With no lastSeen there is no flank target at all, so it
// can never run to the player's exact hidden position.
export const DUEL_AI=Object.freeze({
 campTime:6,campRadius:3.2,flankStale:2.5,retreatHp:.35,coverRange:26,
 lanes:[{name:'west ditch',x:-27,z:0},{name:'east ditch',x:27,z:0},{name:'hill',x:-18,z:-16},{name:'house',x:18,z:16}]
});
// Candidate cover points: standing spots beside solid cover pieces.
export function duelCoverPoints(cover=DUEL_WORLD.COVER){
 const points=[];
 for(const c of cover){
  if(c.kind==='perimeter'||c.kind==='tree'||c.h<.9)continue;
  for(const [x,z] of [[c.x-c.w/2-.85,c.z],[c.x+c.w/2+.85,c.z],[c.x,c.z-c.d/2-.85],[c.x,c.z+c.d/2+.85]])
   if(Math.abs(x)<29&&Math.abs(z)<29)points.push({x,z,cover:c});
 }
 return points;
}
// 2D segment vs axis-aligned rect (cover footprint, slightly shrunk so
// grazing the edge does not count as protection).
function segmentHitsRect(a,b,c){
 const x0=c.x-c.w/2+.05,x1=c.x+c.w/2-.05,z0=c.z-c.d/2+.05,z1=c.z+c.d/2-.05;
 let t0=0,t1=1;const dx=b.x-a.x,dz=b.z-a.z;
 for(const [p,q] of [[-dx,a.x-x0],[dx,x1-a.x],[-dz,a.z-z0],[dz,z1-a.z]]){
  if(Math.abs(p)<1e-9){if(q<0)return false;continue;}
  const r=q/p;if(p<0)t0=Math.max(t0,r);else t1=Math.min(t1,r);
  if(t0>t1)return false;
 }
 return true;
}
// Is a standing point protected from a threat position by tall cover?
export function duelProtectedFrom(point,threat,cover=DUEL_WORLD.COVER){
 if(!threat)return false;
 return cover.some(c=>c.h>=1.05&&c.kind!=='tree'&&segmentHitsRect(threat,point,c));
}
// Pick the next cover point: protected from lastSeen, near preferred range,
// reachable-ish (not too far), and a different angle from the current spot
// so the AI keeps moving cover-to-cover instead of sitting on one angle.
export function duelChooseCover({ai,lastSeen,preferred=11,avoid=null,cover=DUEL_WORLD.COVER}={}){
 if(!ai||!lastSeen)return null;
 let best=null,score=Infinity;
 for(const point of duelCoverPoints(cover)){
  const toAi=Math.hypot(point.x-ai.x,point.z-ai.z);
  if(toAi<1.6||toAi>DUEL_AI.coverRange)continue;
  if(avoid&&Math.hypot(point.x-avoid.x,point.z-avoid.z)<2.5)continue;
  const toThreat=Math.hypot(point.x-lastSeen.x,point.z-lastSeen.z);
  if(toThreat<4)continue;
  const protectedSpot=duelProtectedFrom(point,lastSeen,cover);
  const rangeCost=Math.abs(toThreat-preferred);
  const angleCost=Math.abs(Math.atan2(point.z-lastSeen.z,point.x-lastSeen.x)-Math.atan2(ai.z-lastSeen.z,ai.x-lastSeen.x));
  const s=toAi*.55+rangeCost*.8-angleCost*2.2+(protectedSpot?-9:7);
  if(s<score){score=s;best={x:point.x,z:point.z,protected:protectedSpot};}
 }
 return best;
}
// Flank route: swing wide through a side lane (ditch/hill/house), then come
// at the last-seen spot from the side. No lastSeen -> no flank (no wallhack).
export function duelFlankRoute({ai,lastSeen,side=1}={}){
 if(!ai||!lastSeen)return null;
 const dx=lastSeen.x-ai.x,dz=lastSeen.z-ai.z,d=Math.max(1,Math.hypot(dx,dz));
 const px=-dz/d*side,pz=dx/d*side;
 const wide={x:Math.max(-27,Math.min(27,lastSeen.x+px*15)),z:Math.max(-27,Math.min(27,lastSeen.z+pz*15))};
 const lane=DUEL_AI.lanes.reduce((best,l)=>{
  const s=Math.hypot(l.x-wide.x,l.z-wide.z)+Math.hypot(l.x-ai.x,l.z-ai.z)*.35;
  return !best||s<best.s?{...l,s}:best;
 },null);
 const approach={x:Math.max(-28,Math.min(28,lastSeen.x+px*8-dx/d*3)),z:Math.max(-28,Math.min(28,lastSeen.z+pz*8-dz/d*3))};
 return{lane:lane.name,waypoints:[{x:lane.x,z:lane.z},wide,approach]};
}
// Camping watch: fed only with observed positions (seen/heard). The player
// counts as camping after staying inside a small radius for campTime.
export function duelCampStep(watch,observed,dt){
 if(!observed){watch.time=Math.max(0,watch.time-dt*.35);return watch.time>=DUEL_AI.campTime;}
 if(!watch.anchor||Math.hypot(observed.x-watch.anchor.x,observed.z-watch.anchor.z)>DUEL_AI.campRadius){
  watch.anchor={x:observed.x,z:observed.z};watch.time=0;return false;
 }
 watch.time+=dt;
 return watch.time>=DUEL_AI.campTime;
}
// One decision, in priority order. Inputs are only what the AI can know:
// its HP, last-seen position and its age, camping watch, zone state.
export function duelTactic({hp=100,maxHp=100,lastSeen=null,contactAge=99,camping=false,suppressed=false,zoneOpen=false,inZone=false}={}){
 if(hp<maxHp*DUEL_AI.retreatHp&&lastSeen)return'retreat';
 if(zoneOpen&&(!lastSeen||contactAge>5))return inZone?'hold-zone':'zone';
 if(lastSeen&&camping)return'flank';
 if(lastSeen&&suppressed&&contactAge<3)return'flank';
 if(lastSeen&&contactAge>=DUEL_AI.flankStale&&contactAge<14)return'flank';
 if(lastSeen)return'cover';
 return'search';
}

// ---- Phase 3: utility (frag, smoke, molotov) both sides ----
export const DUEL_KIT=Object.freeze({frag:1,smoke:1,molotov:1});
// One honest utility decision. The AI only acts on what it has seen/heard:
// without a last-seen position (or eyes on the player) it never throws at
// the player's hidden spot. Camping/known cover -> frag or molotov to flush;
// low HP, crossing open ground or pushing the zone under fire -> smoke.
export function duelUtilityDecision({kit={},lastSeen=null,contactAge=99,canSee=false,camping=false,distance=99,hp=100,maxHp=100,zoneOpen=false,inZone=false,crossing=false}={}){
 const known=!!lastSeen&&contactAge<14;
 if(known&&camping&&distance>=8&&distance<=27){
  if(kit.frag>0&&distance>=10)return'frag';
  if(kit.molotov>0)return'molotov';
  if(kit.frag>0)return'frag';
 }
 if(known&&!canSee&&contactAge>=1.5&&contactAge<8&&distance>=8&&distance<=24&&kit.molotov>0)return'molotov';
 if(kit.smoke>0&&canSee&&hp<maxHp*.4)return'smoke';
 if(kit.smoke>0&&canSee&&crossing&&distance>=10)return'smoke';
 if(kit.smoke>0&&zoneOpen&&!inZone&&canSee&&distance>=12)return'smoke';
 return null;
}

// ---- Phase 4: bush concealment, symmetric both ways ----
// A bush is a foliage cylinder (radius r, height h). Sight between two eye
// points is blocked when the segment passes through enough foliage below the
// bush top. The test is pure segment geometry, so bushBlocks(a,b) always
// equals bushBlocks(b,a): the AI cannot see the player through a bush, and
// the opaque rendered foliage means the player cannot see the AI either.
// Bullets still pass (foliage is not solid cover) for both sides.
export const DUEL_BUSH=Object.freeze({chord:1.55,closeRange:4});
export function duelBushChord(a,b,bush){
 const dx=b.x-a.x,dz=b.z-a.z,len2=dx*dx+dz*dz;
 if(len2<1e-9)return 0;
 const t=Math.max(0,Math.min(1,((bush.x-a.x)*dx+(bush.z-a.z)*dz)/len2));
 const px=a.x+dx*t,pz=a.z+dz*t,py=(a.y??1.62)+((b.y??1.62)-(a.y??1.62))*t;
 if(py>bush.h)return 0; // looking over the top (hill / standing tall line)
 const d2=(bush.x-px)**2+(bush.z-pz)**2;
 if(d2>=bush.r*bush.r)return 0;
 return 2*Math.sqrt(bush.r*bush.r-d2);
}
export function duelBushBlocks(a,b,bushes=DUEL_BUSHES){
 if(Math.hypot(b.x-a.x,b.z-a.z)<DUEL_BUSH.closeRange)return false; // point blank: rustling gives you away
 let total=0;
 for(const bush of bushes){total+=duelBushChord(a,b,bush);if(total>=DUEL_BUSH.chord)return true;}
 return false;
}
// Render budget for Green Hollow polish (Phase 4). Grass is one
// InstancedMesh; quality only changes how many instances draw.
export const DUEL_PERF=Object.freeze({
 grass:{high:3600,balanced:1800,low:600},
 grassTriangles:4, // one crossed-quad tuft = 4 triangles
 maxGrassTriangles:14400,maxDrawCalls:140
});
export const duelGrassCount=q=>DUEL_PERF.grass[q]??DUEL_PERF.grass.balanced;
