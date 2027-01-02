import {startStory,updateStory,finishStory,storyChapter,STORY_CHAPTERS} from './story.js?v=45.2';
import {FRAG,fragDamage} from './frag.js?v=45.2';
import {startFrontline,updateFrontline,recordFrontlineKill,finishFrontline,FRONTLINE_LIMITS} from './frontline.js?v=45.2';
import {startTraining,updateTraining,trainingCanShoot,recordTrainingShot,trainingTargetDown,trainingBlast} from './training.js?v=45.2';
import {startCombatTraining,updateCombatTraining,downCombatPlayer,recordCombatKill,COMBAT_LIMITS,combatCanFight} from './combat-training.js?v=45.2';
// Fixed-step combat simulation. Metres; yaw 0 faces north (-Z).
import {MAP,ARENA,PLAYER_SPAWN,ZONES,zoneAt,COVER,PLATFORMS,RAMPS,ROOFS,SUPPLIES,BARRELS,SPAWNS,floorHeight} from './world.js?v=45.2';
export {ARENA,PLAYER_SPAWN,ZONES,zoneAt,COVER,PLATFORMS,RAMPS,ROOFS,SUPPLIES,BARRELS,SPAWNS,floorHeight};
import { MISSIONS, WEAPONS, weaponById, configuredWeapon, missionAt, DIFFICULTIES } from './operations.js?v=45.2';
import {recoilKick,handlingFor,settleWeapon,playerBulletDamage,stoppingTime} from './combat-feel.js?v=45.2';
import {polygonPlanes,overlapsSolid,rayPrism} from './rock-shape.js?v=45.2';
import {enemyProfile} from './enemy-profiles.js?v=45.2';
import {DUEL,createDuel,duelSpawns,duelInZone,duelZoneStep,duelDeathWinner,duelCapWinner,duelApplyRound,duelWeaponProfile,duelSearchPoints,duelChooseCover,duelFlankRoute,duelCampStep,duelTactic,DUEL_KIT,duelUtilityDecision,duelBushBlocks} from './duel.js?v=45.2';
export {DUEL,duelWeaponProfile,MOLOTOV,CHARACTERS};
import {CHARACTERS,cleanCharacter,randomCharacter,createAbilityState,tickAbility,tryUseAbility,pingReveal,isSilent,kitForCharacter,aiAbilityDecision,characterHp,characterSpeedScale,electricDamage,shieldActive,shieldHitDistance,damageShield,characterModeEligible,aiCharacterForSpawn,characterHpScale} from './characters.js?v=45.2';
import {SMOKE,smokeObscures,smokeExposure} from './smoke.js?v=45.2';
import {gaitFor,surfaceFor,aiHearingRadius,GAIT_RADIUS} from './footsteps.js?v=45.2';
import {MOLOTOV,molotovDamage,molotovSmokeOut,molotovRadiusAt,molotovBurns} from './molotov.js?v=45.2';
import {THROW,stepThrow,warningAudible} from './throwables.js?v=45.2';
import {KNIFE,isBackstab,knifeDamage,knifeInArc,knifeSpeedScale} from './knife.js?v=45.2';
import {reloadCuesCrossed} from './weapon-feel.js?v=45.2';
import {healHearingRadius} from './heal-ring.js?v=45.2';
export {KNIFE};
import {PATROLS} from './world.js?v=45.2';
import {rampPlane,coverVolumes} from './terrain.js?v=45.2';
import {createObjectives,objectiveGoal,objectiveInRange,updateObjectives} from './objectives.js?v=45.2';
import {LIVE_GRID,GRID_SECTORS,createLiveGrid,updateLiveGrid,breakerNear,tripSector,visionRange,muzzleReveal,aiBreakerDecision,createAiHold,stepAiHold,floorDamage,floorEscape,inFloorZone,voltRemoteTarget,voltRemoteTrigger} from './live-grid.js?v=45.2';
export {LIVE_GRID};
export {objectiveGoal,objectiveInRange};
export { MISSIONS, WEAPONS, weaponById, missionAt, DIFFICULTIES };
export const RULES=Object.freeze({speed:6.9,sprint:9.6,crouchSpeed:3.5,radius:.32,eye:1.64,crouchEye:1.08,gravity:23,jump:7.8,magazine:30,reserve:150,fireInterval:.105,reload:1.85,damage:34,headDamage:100,dashCooldown:6,dashTime:.17,dashSpeed:23,rounds:8,healTime:2.6,healAmount:55,maxMedkits:3,regenDelay:6,regenCap:55,regenRate:8,peekDistance:.62,smokeTime:SMOKE.duration,smokeRadius:SMOKE.radius});
// Awareness overhaul (4 working maps): wider peripheral vision, proximity and
// footstep sensing, loud gunfire investigation, spread guard posts, aggression.
// Substation keeps this older awareness, plus Live Grid vision caps
// (live-grid.js: 56 m lit / 28 m dark); training stays gentle.
export const AWARENESS=Object.freeze({visionDot:.16,proximity:9,presence:3.5,sprintHear:15,walkHear:10,slowHear:7,crouchHear:2,landHear:14,gunshotHear:46,suppressedHear:18,radioRadius:32,retreatHp:.35});
// Footsteps are sound, not vision: heard through cover/walls, direction
// investigated. Sprint loudest, walk medium, crouch quiet but point-blank heard.
export function footstepHearing({speed=0,crouching=false,grounded=true,landNoise=0,dash=false,silent=false,occluded=false}={}){
 if(silent)return 0; // HUSH silent steps: no footstep sound at all
 if(landNoise>0)return aiHearingRadius({land:true,occluded});
 if(!grounded)return 0;
 return aiHearingRadius({gait:gaitFor({speed,crouching,dash}),occluded});
}
const awareMap=()=>!['substation'].includes(MAP.id)&&!MAP.training&&!MAP.combatTraining;
const canFight=g=>combatCanFight(g)&&(!g.frontline||g.frontline.state==='fighting')&&(!g.story||g.story.state==='fighting')&&(!g.duel||g.duel.state==='fighting');
const profileOf=e=>e.profile||enemyProfile(e.role);
// Step 5: the player's character lives on g.duel in Duel and on g.char
// in Missions/Endless/Daily/Wave. Story/training/practice have neither
// and read as Operator everywhere, so their behaviour is unchanged.
const playerCharacterId=g=>g.duel?.character||g.char?.id||'operator';
const playerAbilityState=g=>g.duel?.ability||g.char?.ability||null;
export {playerCharacterId,playerAbilityState};
const clamp=(n,a,b)=>Math.min(b,Math.max(a,n));
const len=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
function random(g){g.seed=(Math.imul(g.seed,1664525)+1013904223)>>>0;return g.seed/4294967296;}
export function direction(yaw,pitch=0){return{x:-Math.sin(yaw)*Math.cos(pitch),y:Math.sin(pitch),z:-Math.cos(yaw)*Math.cos(pitch)};}
export function eye(p){const offset=p.peek||0;return{x:p.x+Math.cos(p.yaw)*offset,y:p.y+p.eye-Math.abs(p.lean||0)*.065,z:p.z-Math.sin(p.yaw)*offset};}
export function rayBox(origin,dir,b,max=160){
 let low=0,high=max;
 for(const axis of ['x','y','z']){const a=b[axis+'0'],c=b[axis+'1'];if(Math.abs(dir[axis])<1e-8){if(origin[axis]<a||origin[axis]>c)return Infinity;continue;}let t0=(a-origin[axis])/dir[axis],t1=(c-origin[axis])/dir[axis];if(t0>t1)[t0,t1]=[t1,t0];low=Math.max(low,t0);high=Math.min(high,t1);if(low>high)return Infinity;}
 return low>=0&&low<=max?low:Infinity;
}
export const SOLIDS=[...COVER.flatMap(coverVolumes).map(c=>({x0:c.x-c.w/2,x1:c.x+c.w/2,y0:c.y||0,y1:(c.y||0)+c.h,z0:c.z-c.d/2,z1:c.z+c.d/2,...(c.polygon?{planes:polygonPlanes(c.polygon)}:{}),surface:['cargo','machine','reactor','tank','wreck','furnace','support'].includes(c.kind)?'metal':'concrete'})),...PLATFORMS.map(p=>({...p,y0:p.base||0,y1:p.h,terrain:true})),...ROOFS.map(p=>({x0:p.x-p.w/2,x1:p.x+p.w/2,z0:p.z-p.d/2,z1:p.z+p.d/2,y0:p.y-(p.thickness||.3)/2,y1:p.y+(p.thickness||.3)/2,surface:'metal'}))];
const WALLS=[{x0:ARENA.x0-1,x1:ARENA.x0,y0:-1,y1:12,z0:ARENA.z0-1,z1:ARENA.z1+1},{x0:ARENA.x1,x1:ARENA.x1+1,y0:-1,y1:12,z0:ARENA.z0-1,z1:ARENA.z1+1},{x0:ARENA.x0-1,x1:ARENA.x1+1,y0:-1,y1:12,z0:ARENA.z0-1,z1:ARENA.z0},{x0:ARENA.x0-1,x1:ARENA.x1+1,y0:-1,y1:12,z0:ARENA.z1,z1:ARENA.z1+1},{x0:ARENA.x0-1,x1:ARENA.x1+1,y0:-1,y1:0,z0:ARENA.z0-1,z1:ARENA.z1+1}];
const SHOT_SOLIDS=[...SOLIDS,...WALLS];
function raySolid(o,d,b,max){const broad=rayBox(o,d,b,max);return broad===Infinity?broad:b.planes?rayPrism(o,d,b,max):broad;}
// Clip the ray against the six half-spaces of a solid ramp wedge.
function rayRamp(o,d,r,max){let lo=0,hi=max;const {axis,slope,intercept}=rampPlane(r);for(const [nx,ny,nz,c] of [[1,0,0,r.x1],[-1,0,0,-r.x0],[0,0,1,r.z1],[0,0,-1,-r.z0],[0,-1,0,-(r.base||0)],[axis==='x'?-slope:0,1,axis==='z'?-slope:0,intercept]]){const q=nx*o.x+ny*o.y+nz*o.z-c,v=nx*d.x+ny*d.y+nz*d.z;if(Math.abs(v)<1e-8){if(q>0)return Infinity;continue;}const t=-q/v;if(v>0)hi=Math.min(hi,t);else lo=Math.max(lo,t);if(lo>hi)return Infinity;}return lo>=0&&lo<=max?lo:Infinity;}
export function worldDistance(origin,dir,max=160){let d=max;for(const b of SHOT_SOLIDS)d=Math.min(d,raySolid(origin,dir,b,d));for(const r of RAMPS)d=Math.min(d,rayRamp(origin,dir,r,d));return d;}
export function worldImpact(origin,dir,max=160){
 let distance=max,solid=null,ramp=null;
 for(const b of SHOT_SOLIDS){const d=raySolid(origin,dir,b,distance);if(d<distance){distance=d;solid=b;ramp=null;}}
 for(const r of RAMPS){const d=rayRamp(origin,dir,r,distance);if(d<distance){distance=d;ramp=r;solid=null;}}
 if(!solid&&!ramp)return null;
 const point={x:origin.x+dir.x*distance,y:origin.y+dir.y*distance,z:origin.z+dir.z*distance};let normal={x:0,y:1,z:0};
 if(solid?.planes){let gap=Math.abs(point.y-solid.y1);normal={x:0,y:1,z:0};if(Math.abs(point.y-solid.y0)<gap){gap=Math.abs(point.y-solid.y0);normal={x:0,y:-1,z:0};}for(const p of solid.planes){const v=Math.abs(p.nx*point.x+p.nz*point.z-p.c);if(v<gap){gap=v;normal={x:p.nx,y:0,z:p.nz};}}}
 else if(solid){let gap=Infinity;for(const axis of ['x','y','z'])for(const side of [0,1]){const v=Math.abs(point[axis]-solid[axis+side]);if(v<gap){gap=v;normal={x:0,y:0,z:0};normal[axis]=side?1:-1;}}}
 else{const {axis,slope}=rampPlane(ramp),length=Math.hypot(1,slope);normal={x:axis==='x'?-slope/length:0,y:1/length,z:axis==='z'?-slope/length:0};if(Math.abs(point.x-ramp.x0)<.001)normal={x:-1,y:0,z:0};else if(Math.abs(point.x-ramp.x1)<.001)normal={x:1,y:0,z:0};else if(Math.abs(point.z-ramp.z0)<.001)normal={x:0,y:0,z:-1};else if(Math.abs(point.z-ramp.z1)<.001)normal={x:0,y:0,z:1};}
 return {distance,point,normal,material:solid?.surface||'concrete'};
}
export function lineOfSight(a,b){const d=Math.hypot(b.x-a.x,b.y-a.y,b.z-a.z);return d<.01||worldDistance(a,{x:(b.x-a.x)/d,y:(b.y-a.y)/d,z:(b.z-a.z)/d},d)>=d-.02;}
export function smokeBlocks(g,a,b){return smokeObscures(g.smokes,a,b);}
export function combatSight(g,a,b){return lineOfSight(a,b)&&!smokeBlocks(g,a,b);}
// Smoke blinds both sides equally. The AI may answer with one short
// blind burst at the last position it legitimately saw or heard — a
// snapshot with wide spread, never the live player position. Seen
// memory is trusted for 4 s, heard (rounded to 2 m) for 2.5 s; after
// the burst it stops, repositions, and needs fresh contact to repeat
// (cooldown outlasts both memory windows, so one snapshot = one burst).
export const BLIND_FIRE=Object.freeze({seenWindow:4,heardWindow:2.5,maxBurst:4,spread:.30,seenJitter:.9,heardJitter:1.4,reaction:.35,cooldown:4.5,minRange:4,maxRange:34});
export function blindFirePlan(g,e,canSee){
 if(canSee||!e.lastSeen||e.alert<.55||e.cooldown>0||e.reloadTime>0||e.stagger>0||e.burst>0||e.aim>0)return null;
 if(g.time<(e.blindReadyAt||0))return null;
 const kind=e.contactKind==='seen'?'seen':'heard';
 if(e.contactAge>(kind==='seen'?BLIND_FIRE.seenWindow:BLIND_FIRE.heardWindow))return null;
 const profile=profileOf(e),dist=len(e,e.lastSeen);
 if(dist<BLIND_FIRE.minRange||dist>Math.min(BLIND_FIRE.maxRange,profile.range))return null;
 // Only when smoke is what blocks the shot: a wall still stops blind fire.
 const from={x:e.x,y:e.y+(e.eye||1.62)-.17,z:e.z},to={x:e.lastSeen.x,y:floorHeight(e.lastSeen.x,e.lastSeen.z)+1.1,z:e.lastSeen.z};
 if(!lineOfSight(from,to)||!smokeBlocks(g,from,to))return null;
 const jitter=kind==='seen'?BLIND_FIRE.seenJitter:BLIND_FIRE.heardJitter;
 return {kind,burst:Math.max(1,Math.min(profile.burst,BLIND_FIRE.maxBurst,profile.magazine-(e.roundsFired||0))),
  target:{x:e.lastSeen.x+(random(g)-.5)*2*jitter,y:to.y+(random(g)-.5)*.5,z:e.lastSeen.z+(random(g)-.5)*2*jitter}};
}
function personHit(origin,dir,p,max=160){const e=eye(p),bodyTop=e.y-.20,offset=(p.peek||0)*.55,cx=p.x+Math.cos(p.yaw)*offset,cz=p.z-Math.sin(p.yaw)*offset;const head=rayBox(origin,dir,{x0:e.x-.245,x1:e.x+.245,z0:e.z-.245,z1:e.z+.245,y0:e.y-.22,y1:e.y+.22},max);const body=rayBox(origin,dir,{x0:cx-.34,x1:cx+.34,z0:cz-.28,z1:cz+.28,y0:p.y+.05,y1:bodyTop},max);return head<=body?{distance:head,head:true}:{distance:body,head:false};}
export function traceShot(g,origin,dir){const surface=worldImpact(origin,dir);let distance=surface?.distance??160,enemy=null,head=false,barrel=null,shield=null;for(const e of g.enemies){if(e.hp<=0)continue;const sd=shieldHitDistance(e.ability,e,origin,dir);if(sd!=null&&sd<distance){distance=sd;enemy=null;head=false;shield=e;continue;}const hit=personHit(origin,dir,e,distance);if(hit.distance<distance){distance=hit.distance;enemy=e;head=hit.head;shield=null;}}
 for(const b of g.barrels){if(b.hp<=0)continue;const d=rayBox(origin,dir,{x0:b.x-.4,x1:b.x+.4,z0:b.z-.4,z1:b.z+.4,y0:b.y,y1:b.y+1.15},distance);if(d<distance){distance=d;enemy=null;head=false;barrel=b;}}
 return{distance,enemy,head,barrel,shield,surface:enemy||barrel||shield?null:surface,point:{x:origin.x+dir.x*distance,y:origin.y+dir.y*distance,z:origin.z+dir.z*distance}};
}
export function currentWeapon(g){return g.player.weapon==='knife'?KNIFE:configuredWeapon(g.player.weapon,g.player.extendedMags);}
export function currentMission(g){return g.duel?.plan||g.story?.plan||g.frontline?.plan||g.combat?.plan||missionAt(g.missionIndex);}
export function createGame({difficulty='standard',seed=Date.now()>>>0,practice=false,missionIndex=0,weapon='rifle',extendedMags=false,practiceArea='deployment',runMode='campaign',daily=false,wave=false,day,runSeed=seed,storyCheckpoint=null,duelCharacter='operator',classic=false,tryCharacter=null}={}){
 practice=practice||MAP.training===true||MAP.combatTraining===true||(MAP.duel===true&&runMode!=='duel');
 const index=practice?0:clamp(Math.floor(Number(missionIndex)||0),0,MISSIONS.length-1);
 const player={...PLAYER_SPAWN,y:0,yaw:0,pitch:0,vx:0,vz:0,vy:0,eye:RULES.eye,grounded:true,hp:100,weapon:weaponById(weapon).id,inventory:{...Object.fromEntries(WEAPONS.map(w=>[w.id,{ammo:w.magazine,reserve:w.reserve}])),knife:{ammo:0,reserve:0}},reload:0,fire:0,switching:0,dash:0,dashCooldown:0,damageAgo:99,ads:false,crouching:false,lean:0,peek:0,medkits:2,healing:0,smokes:2,molotovs:2};
 Object.assign(player,{extendedMags:!!extendedMags,shotChain:0,lastShotAt:-99,reloadTotal:0,shellTimer:0,reloadShells:0,reloadCue:0,recoilPitch:0,recoilYaw:0,bloom:0,sprintRecovery:0,sprinting:false});
 Object.defineProperties(player,{ammo:{enumerable:true,get(){return this.inventory[this.weapon].ammo;},set(n){this.inventory[this.weapon].ammo=n;}},reserve:{enumerable:true,get(){return this.inventory[this.weapon].reserve;},set(n){this.inventory[this.weapon].reserve=n;}}});
 const g={seed,difficulty:DIFFICULTIES[difficulty]?difficulty:'standard',practice,time:0,round:index+1,missionIndex:index,missionKills:0,missionSpawned:0,missionTime:0,phase:'ready',phaseTime:3,reinforcementTime:2,player,enemies:[],pickups:[],supplies:[],barrels:[],smokes:[],fires:[],events:[],stats:{kills:0,headshots:0,shots:0,hits:0,damage:0,score:0,distance:0,healed:0,medkitsUsed:0,barrelKills:0},jumpHeld:false,triggerHeld:false,serial:0,results:[]};
 g.mapId=MAP.id;g.practiceArea=practiceArea;g.runMode=runMode;g.classic=classic===true;g.deathCause=null;g.lastDamageCause=null;
 // Characters in Endless/Daily/Wave, picked before
 // the match and locked for the run. Missions/Story/training/practice get no
 // g.char at all (Operator behaviour, enemies carry no character).
 // duelCharacter is the remembered pick's existing settings field, so
 // no new save key is introduced.
 // Classic mode turns Live Grid and abilities off entirely; the
 // Target Range Try-it link is the one training exception, carrying
 // the picked character so its ability can be rehearsed safely.
 const tryId=!g.classic&&MAP.training===true&&tryCharacter?cleanCharacter(tryCharacter):null;
 if(!g.classic&&runMode!=='duel'&&(tryId||characterModeEligible(runMode,{practice,training:MAP.training===true,combatTraining:MAP.combatTraining===true,duelMap:MAP.duel===true})))
  g.char={id:tryId||cleanCharacter(duelCharacter),ability:createAbilityState(tryId||duelCharacter),reveals:[],locked:true,mode:tryId?'training':runMode};
 player.character=g.char?g.char.id:'operator';player.maxHp=characterHp(player.character);
 // Visual model = the lobby pick in EVERY mode, Missions/Story/training
 // included. Abilities/HP stay gated above (g.char); only the body the
 // player sees follows the pick. Classic mode is all-Operator by design.
 player.modelCharacter=g.classic?'operator':cleanCharacter(tryId||duelCharacter);
 prepareMission(g);if(practice){g.phase='active';g.enemies=[];g.events=[];if(practiceArea==='foundry'&&MAP.id==='district')Object.assign(g.player,{x:-34,z:-10.5,y:0,yaw:0});}if(MAP.training)startTraining(g);if(MAP.combatTraining)startCombatTraining(g);if(runMode==='frontline'&&!practice)startFrontline(g,{daily,wave,day,seed:runSeed});if(runMode==='story'&&!practice)startStory(g,storyCheckpoint);if(runMode==='duel'&&MAP.duel)startDuel(g,weapon,g.classic?'operator':duelCharacter,g.classic?'operator':null);
 if(g.char)applyPlayerCharacter(g);return g;
}
// Player character kit: VOLT 80 HP, HUSH no smoke, everyone else the
// mode's normal kit. Called at run start and on each new mission.
function applyPlayerCharacter(g){
 const p=g.player,id=playerCharacterId(g);
 p.character=id;p.maxHp=characterHp(id);p.hp=p.maxHp;
 if(id==='hush')p.smokes=0;
 if(g.char){g.char.ability=createAbilityState(id);g.char.reveals=[];}
}
function prepareMission(g){
 const m=currentMission(g),p=g.player;Object.assign(p,{...m.spawn,y:floorHeight(m.spawn.x,m.spawn.z),pitch:0,vx:0,vz:0,vy:0,hp:100,medkits:2,smokes:2,reload:0,healing:0,fire:0,switching:0,lean:0,peek:0,dash:0,dashCooldown:0,eye:RULES.eye,grounded:true,damageAgo:99,shotChain:0,lastShotAt:-99,reloadTotal:0,shellTimer:0,reloadShells:0,reloadCue:0,recoilPitch:0,recoilYaw:0,bloom:0,sprintRecovery:0,sprinting:false});
 for(const base of WEAPONS){const w=configuredWeapon(base.id,p.extendedMags);p.inventory[w.id]={ammo:w.magazine,reserve:w.reserve};}p.inventory.knife={ammo:0,reserve:0};p.knifeCooldown=0;p.knifeSwing=0;
 g.phase='ready';g.phaseTime=3;g.round=g.missionIndex+1;g.missionKills=0;g.missionSpawned=0;g.missionTime=0;g.reinforcementTime=2;g.nextAttackAt=g.time;g.missionStart={...g.stats};g.readyDistance=g.stats.distance;g.triggerHeld=false;g.triggerQueued=false;g.enemies=[];g.pickups=[];g.smokes=[];
 g.supplies=SUPPLIES.map(s=>({...s,used:false}));g.barrels=BARRELS.map((b,i)=>({...b,y:floorHeight(b.x,b.z),id:i,hp:60}));
 g.objectives=createObjectives();g.liveGrid=createLiveGrid(MAP.id,!g.classic);g.deathCause=null;g.grenades=[];g.fires=[];g.traps=[];p.frags=2;p.molotovs=2;p.throwCooldown=0;p.pumpCue=0;
 if(g.char)applyPlayerCharacter(g);
 if(!g.practice)for(let n=0;n<m.cap;n++)spawnHostile(g,true);
 g.events.push({type:'missionStart',index:g.missionIndex});
}
function spawnHostile(g,initial=false){
 const m=currentMission(g),p=g.player;if(g.missionSpawned>=m.target)return false;
 const entries=g.story?(storyChapter(g.story.mapId||g.mapId)||STORY_CHAPTERS.district).stages[g.story.stage].entries:SPAWNS;
 const pool=entries.filter(s=>len(s,p)>18&&!blocked(s.x,s.z,.42)&&!g.enemies.some(e=>e.hp>0&&len(e,s)<3));
 const hidden=pool.filter(s=>!lineOfSight(eye(p),{x:s.x,y:floorHeight(s.x,s.z)+1.62,z:s.z}));
 const choices=hidden.length?hidden:pool.filter(s=>initial||len(s,p)>34);if(!choices.length)return false;
 choices.sort((a,b)=>(len(a,p)+len(a,m.focus)*.35)-(len(b,p)+len(b,m.focus)*.35));
 const spawn=choices[Math.min(choices.length-1,Math.floor(random(g)*Math.min(3,choices.length)))],n=g.missionSpawned++,slot=g.combat||g.frontline||g.story?n%m.cap:n;
 const bossWave=g.frontline?.wave&&g.frontline.waveNumber%5===0&&!g.frontline.bossSpawned;
 const role=bossWave?(g.frontline.bossSpawned=true,'juggernaut'):g.combat||g.frontline||g.story?m.roles[n%m.roles.length]:g.missionIndex>=3&&n%7===6?'breacher':g.missionIndex>=3&&n%5===4?'heavy':g.missionIndex>=2&&n%6===5?'grenadier':g.missionIndex>=2&&n%4===3?'marksman':n%3===1?'rusher':'rifleman';
 const roleHp={rifleman:100,rusher:90,marksman:100,heavy:200,grenadier:115,breacher:140,juggernaut:450}[role];
 const id=++g.serial;
 let character=null;
 if(g.char){
  let h=(g.seed^Math.imul(id,2654435761))>>>0;h=Math.imul(h^(h>>>15),2246822519);h^=h>>>13;
  character=aiCharacterForSpawn({roll:(h>>>0)/4294967296,role,aliveCharacters:g.enemies.filter(x=>x.hp>0).map(x=>x.character)});
 }
 const hp=character?Math.round(roleHp*characterHpScale(character)):roleHp;
 const e={id,x:spawn.x,y:floorHeight(spawn.x,spawn.z),z:spawn.z,eye:1.62,hp,maxHp:hp,yaw:0,vx:0,vz:0,state:'patrol',role,alert:0,aim:0,cooldown:initial?.6+slot*.12:.65,deploy:initial?0:1.2,burst:0,shotTimer:0,strife:n%2?1:-1,lastAttackAt:-1,fireReady:false,decision:.3+slot*.2,path:[],pathTimer:0,flank:n%2?1:-1,hit:0,deadFor:0};
 const patrols=[...PATROLS].sort((a,b)=>len(a,spawn)-len(b,spawn));
 Object.assign(e,{molotovsLeft:role==='grenadier'?1:0,lastSeen:null,contactAge:99,radio:0,tacticTime:0,tacticGoal:null,searchGoal:{...patrols[0]},patrolRoute:patrols.slice(0,3),patrolIndex:0,patrolWait:0,reposition:0,stepTravel:0,roundsFired:0,reloadTime:0,stagger:0,staggerCooldown:0,stance:0,aimPitch:0,reloadTotal:0});
 if(character)Object.assign(e,{character,ability:createAbilityState(character),spawnedAt:g.time,abilityAt:g.time+1+(id%5)*.37,abilityHp:hp,suppressedUntil:0});
 if(g.combat){e.lastSeen={x:p.x,z:p.z};e.contactAge=0;e.searchGoal={x:p.x,z:p.z};e.alert=.6;e.deploy=1.2;}
 if(g.frontline||g.story){e.deploy=initial?0:1.2;
  if(awareMap()){ // Spread guards around the objective instead of stacking on it.
   const posts=[];for(let k=0;k<3;k++){const a=slot*2.399963+k*2.094,r=7+(slot%3)*3.5;let post=null;
    for(const rr of [r,r*.65,r*.35,0]){const x=clamp(m.focus.x+Math.cos(a)*rr,ARENA.x0+1.5,ARENA.x1-1.5),z=clamp(m.focus.z+Math.sin(a)*rr,ARENA.z0+1.5,ARENA.z1-1.5);if(!blocked(x,z,.42)){post={x,z};break;}}
    posts.push(post||{...m.focus});}
   e.patrolRoute=posts;e.searchGoal={...posts[0]};e.guardYaw=Math.atan2(-(posts[0].x-m.focus.x),-(posts[0].z-m.focus.z));
  }else{e.searchGoal={...m.focus};e.patrolRoute=[{...m.focus}];}}
 e.yaw=Math.atan2(-(e.searchGoal.x-e.x),-(e.searchGoal.z-e.z));
 g.enemies.push(e);if(!initial)g.events.push({type:'reinforcement',id:e.id});return true;
}
function finishMission(g){
 if(g.practice||g.phase!=='active'||g.missionKills<currentMission(g).target||!g.objectives.extracted)return false;
 const base=g.missionStart,bonus=Math.max(100,Math.round(500-g.missionTime+g.player.hp*2));g.stats.score+=bonus;
 const result={index:g.missionIndex,kills:g.missionKills,seconds:g.missionTime,score:g.stats.score-base.score,shots:g.stats.shots-base.shots,hits:g.stats.hits-base.hits,headshots:g.stats.headshots-base.headshots,health:g.player.hp,objectives:g.objectives.index,extracted:true};
 g.results.push(result);g.phase=g.missionIndex===MISSIONS.length-1?'won':'missionComplete';Object.assign(g.player,{vx:0,vz:0,healing:0,reload:0,lean:0,peek:0,dash:0});g.events.push({type:'missionComplete',result,final:g.phase==='won'});return true;
}
export function advanceMission(g){if(g.phase!=='missionComplete')return false;g.missionIndex++;prepareMission(g);return true;}
export function switchWeapon(g,id){if(g.training?.active){g.events.push({type:'notice',message:'TIMED DRILL · finish or stop with T before switching guns'});return false;}const p=g.player,w=id==='knife'?KNIFE:WEAPONS.find(w=>w.id===id);if(g.duel&&id!==g.duel.primary&&id!=='sidearm'&&id!=='knife')return false;if(!w||w.id===p.weapon||!['ready','countdown','active'].includes(g.phase))return false;cancelHeal(g);p.reload=0;p.reloadShells=0;p.pumpCue=0;p.shotChain=0;p.lastShotAt=-99;p.recoilPitch=p.recoilYaw=p.bloom=0;g.triggerQueued=false;p.weapon=w.id;p.switching=.25;p.fire=Math.max(p.fire,.25);g.events.push({type:'weapon',weapon:w.id});return true;}
function replenishAmmo(p,mags){for(const base of WEAPONS){const w=configuredWeapon(base.id,p.extendedMags),ammo=p.inventory[w.id];ammo.reserve=Math.min(w.maxReserve,ammo.reserve+w.magazine*mags);}}
function ammoFull(p){return WEAPONS.every(w=>p.inventory[w.id].reserve>=w.maxReserve);}

export function cancelHeal(g,reason='Healing cancelled'){if(!g.player.healing)return false;g.player.healing=0;g.events.push({type:'healCancel',reason});return true;}
export function heal(g){const p=g.player;if(g.duel||!canFight(g))return false;if(p.healing)return cancelHeal(g);if(!['active','ready','countdown'].includes(g.phase))return false;if(p.hp>=(p.maxHp||100)||p.medkits<=0){g.events.push({type:'notice',message:p.hp>=(p.maxHp||100)?'HEALTH IS FULL':'NO MEDKITS · FIND A FIELD CACHE'});return false;}p.reload=0;p.healing=RULES.healTime;g.events.push({type:'healStart'});return true;}
export function reload(g){const p=g.player,w=currentWeapon(g);if(w.id==='knife')return false;if(g.phase!=='active'||p.reload>0||p.switching>0||p.ammo>=w.magazine||p.reserve<=0)return false;cancelHeal(g);p.reloadShells=w.shellTime?Math.min(w.magazine-p.ammo,p.reserve):0;p.shellTimer=w.shellTime?w.reloadStart+w.shellTime:0;p.reloadTotal=w.shellTime?w.reloadStart+p.reloadShells*w.shellTime+w.reloadEnd:w.reload;p.reload=p.reloadTotal;p.reloadCue=0;g.events.push({type:'reload',weapon:w.id});return true;}
export function dash(g,input={}){const p=g.player;if(g.duel||g.phase!=='active'||!canFight(g)||p.dashCooldown>0)return false;cancelHeal(g);let f=input.forward??1,s=input.strafe??0;if(f===0&&s===0)f=1;const n=Math.hypot(f,s),a=direction(p.yaw);p.dashVX=(a.x*f+Math.cos(p.yaw)*s)/n*RULES.dashSpeed;p.dashVZ=(a.z*f-Math.sin(p.yaw)*s)/n*RULES.dashSpeed;p.dash=RULES.dashTime;p.dashCooldown=RULES.dashCooldown;g.events.push({type:'dash'});return true;}
export function nearbySupply(g){return g.supplies.find(s=>!s.used&&Math.hypot(s.x-g.player.x,s.z-g.player.z,(s.y||0)-g.player.y)<2.6&&lineOfSight(eye(g.player),{x:s.x,y:(s.y||0)+.8,z:s.z}))||null;}
export function resupply(g){if(g.duel)return false;const s=nearbySupply(g),p=g.player;if(!s||!['active','ready','countdown'].includes(g.phase))return false;if(p.medkits>=3&&ammoFull(p)&&(p.smokes>=2||playerCharacterId(g)==='hush')&&p.frags>=2&&p.molotovs>=2){g.events.push({type:'notice',message:'SUPPLIES ALREADY FULL'});return false;}s.used=true;if(g.combat||g.frontline)s.cooldown=g.frontline?FRONTLINE_LIMITS.cache:COMBAT_LIMITS.cache;p.medkits=Math.min(3,p.medkits+1);replenishAmmo(p,2);if(playerCharacterId(g)!=='hush')p.smokes=Math.min(2,p.smokes+1);p.frags=Math.min(2,p.frags+1);p.molotovs=Math.min(2,(p.molotovs||0)+1);g.events.push({type:'resupply',name:s.name});return true;}
// One launch computation for the aim arc and the real throw (throwables.js
// integrates both), so the previewed landing is the actual landing.
export function throwLaunch(g,kind){
 const p=g.player,o=eye(p),d=direction(p.yaw,clamp(p.pitch+THROW.pitchLift,kind==='smoke'?-1.25:-.7,1.1));
 const offset=Math.max(0,Math.min(.45,worldDistance(o,d,.6)-.16)),spec=THROW[kind];
 return {kind,x:o.x+d.x*offset,y:o.y+d.y*offset,z:o.z+d.z*offset,
  vx:d.x*spec.speed,vy:d.y*spec.speed+THROW.upBoost,vz:d.z*spec.speed,fuse:spec.fuse,bounces:0};
}
export function throwSmoke(g){
 const p=g.player;if(g.phase!=='active'||!canFight(g))return false;if(g.training?.active){g.events.push({type:'notice',message:'TIMED DRILL · bullets only. T opens practice settings.'});return false;}if(g.training&&g.smokes.length+g.grenades.filter(b=>b.kind==='smoke').length>=3){g.events.push({type:'notice',message:'THREE CLOUDS ACTIVE · wait for smoke to clear'});return false;}
 if(p.smokes<=0){g.events.push({type:'notice',message:playerCharacterId(g)==='hush'?'HUSH CARRIES NO SMOKE':g.duel?'NO SMOKE LEFT THIS ROUND':'NO SMOKE · RESUPPLY AT A FIELD CACHE'});return false;}
 cancelHeal(g);p.reload=0;p.smokes--;p.throwCooldown=.75;p.fire=Math.max(p.fire,.45);
 // A real canister now: it flies, bounces, then pops and hisses (1 s fuse).
 g.grenades.push({id:++g.serial,...throwLaunch(g,'smoke')});
 g.events.push({type:'smokeThrow'});return true;
}
// AI lob arc: the flat-ground formula never reaches a target above the
// thrower's eye (balcony player: apex ~8m vs deck 12.55m, bottle just
// smashes the side wall). When the target floor is above the eye,
// solve the ballistic arc to land on it with railing clearance; flat
// and downhill throws keep the exact old arc.
function aiThrowVy(o,t,speed,legacy){
 const floor=floorHeight(t.x,t.z);
 if(floor<=o.y&&floor>o.y-2.5)return legacy;
 const horiz=Math.max(1,Math.hypot(t.x-o.x,t.z-o.z)),flight=horiz/speed;
 const ballistic=(floor+1.2-o.y+9*flight*flight)/flight;
 return floor>o.y?Math.max(legacy,ballistic):ballistic;
}
function deploySmoke(g,b){
 const x=clamp(b.x,ARENA.x0+.4,ARENA.x1-.4),z=clamp(b.z,ARENA.z0+.4,ARENA.z1-.4);
 const landing=worldImpact({x,y:b.y+.5,z},{x:0,y:-1,z:0},Math.max(30,b.y+1));
 const ground=landing?.point.y??floorHeight(x,z);
 // A canister that pops mid-air (lobbed up at the balcony, thrown off
 // it) clouds where it popped — snapping the base to the floor far
 // below would teleport the cloud through the deck.
 const y=Math.max(ground,b.y-SMOKE.lift);
 g.smokes.push({id:++g.serial,x,z,y,age:0,life:RULES.smokeTime,fromEnemy:!!b.fromEnemy});
 g.events.push({type:'smoke',x,y:y+1,z,fromEnemy:!!b.fromEnemy});
}
export function nearbyBreaker(g){const near=breakerNear(g.liveGrid,g.player);return near&&lineOfSight(eye(g.player),{x:near.breaker.x,y:near.breaker.y+1.1,z:near.breaker.z})?near:null;}
export function nearbyObjective(g){const goal=objectiveGoal(g);return goal&&goal.stage==='field'&&goal.kind!=='hold'&&objectiveInRange(g,goal)&&lineOfSight(eye(g.player),{x:goal.x,y:(goal.y||0)+.9,z:goal.z})?goal:null;}
export function throwFrag(g){
 if(g.training?.active){g.events.push({type:'notice',message:'TIMED DRILL · bullets only. T opens practice settings.'});return false;}
 const p=g.player;if(g.phase!=='active'||!canFight(g)||p.throwCooldown>0||p.switching>0)return false;if(p.frags<=0){if(g.duel)g.events.push({type:'notice',message:'NO FRAG LEFT THIS ROUND'});return false;}
 cancelHeal(g);p.reload=0;p.frags--;p.throwCooldown=.75;p.fire=Math.max(p.fire,.45);
 g.grenades.push({id:++g.serial,...throwLaunch(g,'frag')});
 g.events.push({type:'fragThrow'});return true;
}

export function throwMolotov(g){
 const p=g.player;if(g.phase!=='active'||!canFight(g)||p.throwCooldown>0||p.switching>0)return false;
 if(!(p.molotovs>0)){g.events.push({type:'notice',message:g.duel?'NO MOLOTOV LEFT THIS ROUND':'NO MOLOTOV · RESUPPLY AT A FIELD CACHE'});return false;}
 cancelHeal(g);p.reload=0;p.molotovs--;p.throwCooldown=.75;p.fire=Math.max(p.fire,.45);
 g.grenades.push({id:++g.serial,...throwLaunch(g,'molotov')});
 g.events.push({type:'molotovThrow'});return true;
}
function igniteMolotov(g,b,point,normal=null){
 // Pool where the fuel lands, never floating: a top-surface hit pools
 // on that surface (deck, ramp slope); a side hit (balcony wall,
 // screen, railing, stair flank) splashes and runs down, so the pool
 // forms at the foot of the wall on the floor below the impact —
 // floorHeight(x,z) alone would teleport it up onto the deck above.
 let x=point.x,z=point.z,y;
 if(normal&&normal.y<=.5){
  x+=normal.x*.45;z+=normal.z*.45;
  y=Math.min(floorHeight(x,z),point.y);
 }else y=normal?point.y:floorHeight(x,z);
 g.fires.push({id:++g.serial,x,y,z,age:0,life:MOLOTOV.duration,tick:0,crackle:0,out:false,outAge:0,fromEnemy:!!b.fromEnemy});
 g.events.push({type:'molotovFire',x,y:y+.4,z,fromEnemy:!!b.fromEnemy});
}
function updateFires(g,dt){
 for(const f of g.fires){
  f.age+=dt;f.life-=dt;
  // Smoke smothers: hiss once, pool shrinks to nothing over
  // extinguishSeconds (drawn radius and damage radius shrink together).
  if(!f.out&&molotovSmokeOut(f,g.smokes)){f.out=true;f.outAge=0;g.events.push({type:'molotovOut',x:f.x,y:f.y+.4,z:f.z});}
  if(f.out){f.outAge+=dt;f.life-=dt*5;}
  const radius=molotovRadiusAt(f);
  f.crackle=(f.crackle||0)+dt;
  if(f.crackle>=.45&&radius>.2){f.crackle=0;g.events.push({type:'molotovCrackle',x:f.x,y:f.y+.4,z:f.z});}
  f.tick+=dt;
  if(f.tick>=.25&&f.life>0&&radius>0){
   const step=f.tick;f.tick=0;const p=g.player;
   // Damage area = drawn pool, and never through a wall: a low ray
   // from the pool centre must reach the body.
   const burns=body=>molotovBurns(f,body)&&lineOfSight({x:f.x,y:f.y+.35,z:f.z},{x:body.x,y:body.y+.5,z:body.z});
   const pd=Math.hypot(p.x-f.x,p.z-f.z);
   if(burns(p))damagePlayer(g,molotovDamage(pd,step,radius),f,{kind:f.fromEnemy?'enemy-molotov':'own-molotov'});
   for(const e of g.enemies){
    if(e.hp<=0)continue;const ed=Math.hypot(e.x-f.x,e.z-f.z);
    if(burns(e)){
     e.hp-=molotovDamage(ed,step,radius);e.hit=.25;e.alert=Math.max(e.alert,.8);e.reposition=1;
     if(e.hp<=0)kill(g,e,false);
    }
   }
  }
 }
 g.fires=g.fires.filter(f=>f.life>0&&!(f.out&&f.outAge>=MOLOTOV.extinguishSeconds));
}
export function explodeFrag(g,b){
 trainingBlast(g,b);const origin={x:b.x,y:b.y+.12,z:b.z};g.events.push({type:'explosion',...origin});
 if(!b.fromEnemy)for(const e of g.enemies){const d=Math.hypot(e.x-b.x,e.z-b.z,e.y+.8-b.y);if(e.hp<=0||d>=FRAG.radius||!lineOfSight(origin,{x:e.x,y:e.y+1,z:e.z}))continue;const damage=fragDamage(d);e.hp-=damage;e.hit=.25;e.lastSeen={x:g.player.x,z:g.player.z};e.contactAge=0;e.alert=1;e.stagger=.4;e.aim=0;e.burst=0;g.events.push({type:'hit',head:false,armored:e.role==='heavy',damage,x:e.x,y:e.y+1,z:e.z});if(e.hp<=0)kill(g,e,false);}
 const p=g.player,d=Math.hypot(p.x-b.x,p.z-b.z,p.y+.8-b.y);if(d<FRAG.radius&&lineOfSight(origin,eye(p)))damagePlayer(g,fragDamage(d,true),b,{kind:b.fromEnemy?'enemy-frag':'own-frag'});
 for(const barrel of g.barrels)if(barrel.hp>0&&len(barrel,b)<5&&lineOfSight(origin,{x:barrel.x,y:barrel.y+.7,z:barrel.z}))detonate(g,barrel);
}
function updateGrenades(g,dt){
 for(const b of g.grenades){
  const {impact,beep,expired}=stepThrow(b,dt,(o,d,m)=>worldImpact(o,d,m));
  if(impact&&b.kind==='molotov'){igniteMolotov(g,b,impact.point,impact.normal);b.fuse=0;continue;}
  if(impact&&impact.speed>1.2&&(b.bounceAt??-9)<g.time-.1){
   b.bounceAt=g.time;b.bounces=(b.bounces||0)+1;
   const surface=impact.normal.y>.7?surfaceFor(MAP.id,impact.point.y):impact.material;
   g.events.push({type:b.kind==='smoke'?'smokeBounce':'fragBounce',x:b.x,y:b.y,z:b.z,surface,strength:Math.min(1,impact.speed/9),roll:impact.normal.y>.7&&impact.speed<4});
  }
  if(beep!==null)g.events.push({type:'fragBeep',x:b.x,y:b.y,z:b.z,fuse:beep});
  if(expired){if(b.kind==='molotov')igniteMolotov(g,b,b);else if(b.kind==='smoke')deploySmoke(g,b);else explodeFrag(g,b);}
 }
 g.grenades=g.grenades.filter(b=>b.fuse>0);
}
function kill(g,e,head){if(e.state==='dead')return;if(e.trainingTarget){trainingTargetDown(g,e,head);return;}e.hp=0;e.state='dead';e.aim=0;g.stats.kills++;recordCombatKill(g);if(!g.practice&&!g.frontline&&!g.story&&!g.duel)g.missionKills++;if(head)g.stats.headshots++;const score=recordFrontlineKill(g,e.role==='juggernaut'?500:head?150:100);g.stats.score+=score;g.events.push({type:'kill',id:e.id,role:e.role,head,score,x:e.x,y:e.y+1,z:e.z});if(!g.duel)g.pickups.push({id:e.id,x:e.x,y:e.y,z:e.z,type:e.role==='juggernaut'||g.stats.kills%2===0?'medkit':'ammo',active:true,createdAt:g.time});if(e.role==='juggernaut')g.pickups.push({id:e.id+0.5,x:e.x+.6,y:e.y,z:e.z,type:'ammo',active:true,createdAt:g.time});if((g.combat||g.frontline)&&g.pickups.length>COMBAT_LIMITS.pickups)g.pickups.splice(0,g.pickups.length-COMBAT_LIMITS.pickups);}
export function damagePlayer(g,amount,source,cause=null){if(g.training||!canFight(g)||g.combat?.protection>0)return;if(!(amount>0))return;const p=g.player;if(['won','lost','missionComplete','trainingComplete','frontlineComplete','storyComplete'].includes(g.phase))return;cancelHeal(g,'Hit taken · healing interrupted');p.hp=Math.max(0,p.hp-amount);p.damageAgo=0;g.stats.damage+=amount;g.lastDamageCause=cause||{kind:'enemy',role:source?.role,character:source?.character};g.events.push({type:'damage',x:source.x,z:source.z,amount,cause:g.lastDamageCause});if(p.hp===0){g.deathCause=g.lastDamageCause;if(g.duel){/* round end resolved in updateDuel so simultaneous deaths draw */}else if(g.story)finishStory(g,'defeated');else if(g.frontline)finishFrontline(g,'defeated');else if(g.combat)downCombatPlayer(g);else{g.phase='lost';g.events.push({type:'lost'});}}}
function detonate(g,b){if(b.hp<0)return;b.hp=-1;const origin={x:b.x,y:b.y+.7,z:b.z};g.events.push({type:'explosion',...origin});for(const e of g.enemies){const d=Math.hypot(e.x-b.x,e.z-b.z,e.y-b.y);if(e.hp<=0||d>=7||!lineOfSight(origin,{x:e.x,y:e.y+1,z:e.z}))continue;e.hp-=Math.round(150*(1-d/7));e.hit=.2;e.alert=1;if(e.hp<=0){kill(g,e,false);g.stats.barrelKills++;}}
 const p=g.player,d=Math.hypot(p.x-b.x,p.z-b.z,p.y-b.y);if(d<7&&lineOfSight(origin,eye(p)))damagePlayer(g,Math.round(90*(1-d/7)),b,{kind:'barrel'});for(const other of g.barrels)if(other.hp>0&&len(b,other)<4&&lineOfSight(origin,{x:other.x,y:other.y+.7,z:other.z}))detonate(g,other);
}

// Knife slash (Part 4): same range/arc/damage for player and AI.
// BRICK's frontal shield eats a front slash; a backstab lands behind
// the shield and bypasses it.
export function knifeSlash(g){
 const p=g.player;
 if(!canFight(g)||g.phase!=='active'||(p.knifeCooldown||0)>0||p.switching>0)return null;
 cancelHeal(g);p.knifeCooldown=KNIFE.cooldown;p.knifeSwing=KNIFE.swingSeconds;p.fire=Math.max(p.fire,KNIFE.cooldown);
 g.events.push({type:'knifeSwing',by:'you',x:p.x,y:p.y+1.2,z:p.z});
 let best=null,bestD=Infinity;
 for(const e of g.enemies){if(e.hp<=0)continue;const d=len(e,p);if(d<bestD&&knifeInArc(p,e)&&lineOfSight(eye(p),{x:e.x,y:e.y+1,z:e.z})){best=e;bestD=d;}}
 if(!best)return {hit:false};
 const backstab=isBackstab(p,best),damage=knifeDamage(p,best);
 if(!backstab&&shieldActive(best.ability)){
  const absorbed=damageShield(best.ability,damage);
  g.events.push({type:'shieldHit',by:'you',knife:true,damage:Math.round(absorbed),shieldHp:Math.round(best.ability.shieldHp),x:best.x,y:best.y+1,z:best.z});
  return {hit:true,shield:true,backstab:false,damage:absorbed};
 }
 best.hp-=damage;best.hit=.25;best.alert=1;best.lastSeen={x:Math.round(p.x/2)*2,z:Math.round(p.z/2)*2};best.contactAge=0;best.contactKind='heard';best.stagger=Math.max(best.stagger||0,.3);best.aim=0;best.burst=0;
 g.events.push({type:'hit',head:false,knife:true,backstab,armored:best.role==='heavy',damage,x:best.x,y:best.y+1,z:best.z});
 g.events.push({type:'knifeHit',by:'you',backstab,x:best.x,y:best.y+1,z:best.z});
 if(best.hp<=0)kill(g,best,false);
 return {hit:true,backstab,damage};
}
// Quick melee: slash from any weapon, weapon stays equipped.
export function quickMelee(g){return knifeSlash(g);}
export function shoot(g,{ads=false,moving=false,perfect=false}={}){
 const p=g.player,w=currentWeapon(g);if(w.id==='knife')return knifeSlash(g);if(!trainingCanShoot(g)||!canFight(g)||g.phase!=='active'||p.fire>0||p.switching>0||p.sprintRecovery>0)return null;
 if(p.reload>0){if(w.shellTime&&p.ammo>0){p.reload=0;p.reloadShells=0;p.fire=.08;g.events.push({type:'reloadCancel'});}return null;}
 cancelHeal(g);if(p.ammo<=0){reload(g);return null;}if(!g.training?.infiniteAmmo)p.ammo--;p.fire=w.interval;g.stats.shots++;if(g.time-p.lastShotAt>.32)p.shotChain=0;const kick=recoilKick(w,p.shotChain++,ads,p.crouching);p.lastShotAt=g.time;if(w.id==='shotgun')p.pumpCue=.16;
 // Nearby opponents investigate an approximate gunshot location, even out of sight.
 const hearR=awareMap()?(w.id==='sidearm'?AWARENESS.suppressedHear:AWARENESS.gunshotHear):(w.id==='sidearm'?12:34);
 for(const e of g.enemies)if(e.hp>0&&len(e,p)<hearR){e.lastSeen={x:Math.round(p.x/2)*2,z:Math.round(p.z/2)*2};e.contactAge=0;e.contactKind='heard';e.alert=Math.max(e.alert||0,awareMap()?(len(e,p)<28?.82:.6):.55);if(awareMap()){e.investigate=1;e.reposition=1;e.tacticTime=0;}}
 const origin=eye(p),spread=perfect?0:((ads?w.adsSpread:w.spread)+(moving?w.moveSpread*(ads?.4:1):0)+(p.bloom||0)*handlingFor(w).bloom)*(p.crouching?.82:1),hits=[];let connected=false,representative=null,totalDamage=0,headHit=false,hitDistance=0;
 const pelletRotation=w.pellets>1?random(g)*Math.PI*2:0;
 for(let n=0;n<w.pellets;n++){
  const angle=w.pellets>1?pelletRotation+n*2.399963:random(g)*Math.PI*2,radius=w.pellets>1?Math.sqrt((n+.3)/w.pellets)*spread:Math.sqrt(random(g))*spread,dy=w.pellets>1?Math.sin(angle)*radius:(random(g)-.5)*spread*2,dx=w.pellets>1?Math.cos(angle)*radius:(random(g)-.5)*spread*2;
  const d=direction(p.yaw+dx+(perfect?0:p.recoilYaw||0),p.pitch+dy+(perfect?0:p.recoilPitch||0)),hit=traceShot(g,origin,d);hits.push(hit);representative??=hit;
  const falloff=clamp(1-Math.max(0,hit.distance-w.falloff)/(w.falloff*2),w.minDamage,1);
  if(hit.shield){connected=true;const absorbed=damageShield(hit.shield.ability,playerBulletDamage(w,false,hit.distance,hit.shield.role));totalDamage+=absorbed;hitDistance=hit.distance;g.events.push({type:'shieldHit',by:'you',damage:Math.round(absorbed),shieldHp:Math.round(hit.shield.ability.shieldHp),...hit.point});}
  if(hit.enemy){connected=true;if(!representative.enemy)representative=hit;const damage=playerBulletDamage(w,hit.head,hit.distance,hit.enemy.role);totalDamage+=damage;headHit||=hit.head;hitDistance=hit.distance;hit.enemy.hp-=damage;hit.enemy.hit=.16;hit.enemy.alert=1;hit.enemy.reposition=1;hit.enemy.flank*=-1;hit.enemy.strife*=-1;hit.enemy.tacticTime=0;hit.enemy.lastSeen={x:p.x,z:p.z};hit.enemy.contactAge=0;if(!(hit.enemy.staggerCooldown>0)){hit.enemy.stagger=stoppingTime(w,hit.enemy.role);hit.enemy.staggerCooldown=2;hit.enemy.aim=0;hit.enemy.burst=0;}g.events.push({type:'hit',head:hit.head,armored:hit.enemy.role==='heavy',damage:Math.round(damage),...hit.point});if(hit.enemy.hp<=0)kill(g,hit.enemy,hit.head);}
  if(hit.barrel){hit.barrel.hp-=w.damage*falloff;if(hit.barrel.hp<=0){hit.barrel.hp=0;detonate(g,hit.barrel);}}
 }
 if(awareMap()&&representative?.point)for(const e of g.enemies){if(e.hp<=0)continue;
  // A bullet cracking past / impacting nearby gives the shooter away.
  if(Math.hypot(e.x-representative.point.x,e.z-representative.point.z)<7&&len(e,p)>=hearR){e.lastSeen={x:Math.round(p.x/2)*2,z:Math.round(p.z/2)*2};e.contactAge=0;e.contactKind='heard';e.alert=Math.max(e.alert||0,.9);e.investigate=1;e.reposition=1;e.tacticTime=0;}
  // A wounded enemy radios the contact: allies engage, they do not just hide.
  if(connected&&e.alert>=1)for(const ally of g.enemies)if(ally!==e&&ally.hp>0&&len(ally,e)<AWARENESS.radioRadius){ally.lastSeen={x:Math.round(p.x/2)*2,z:Math.round(p.z/2)*2};ally.contactAge=0;ally.contactKind='heard';ally.alert=Math.max(ally.alert||0,.68);ally.investigate=1;ally.reposition=1;ally.tacticTime=0;}}
 recordTrainingShot(g,connected,totalDamage,headHit,hitDistance);if(connected)g.stats.hits++;p.recoilPitch=clamp((p.recoilPitch||0)+kick.pitch,0,.11);p.recoilYaw=clamp((p.recoilYaw||0)+kick.yaw,-.035,.035);p.bloom=Math.min(1,(p.bloom||0)+.14);g.events.push({type:'shot',weapon:w.id,origin,point:representative.point,points:hits.map(h=>h.point),impacts:hits.map(h=>h.surface).filter(Boolean),kick,hit:connected,damage:Math.round(totalDamage),headHit});return representative;
}
function blocked(x,z,r=.35){if(x<ARENA.x0+r||x>ARENA.x1-r||z<ARENA.z0+r||z>ARENA.z1-r)return true;const y=floorHeight(x,z);return SOLIDS.some(b=>y<b.y1-.03&&y+1.8>b.y0&&overlapsSolid(b,x,z,r));}
// Routes use the inside of ramps. Edge nodes can cut diagonally across a raised
// side before a character has actually reached the slope.
function rampEdge(x,z){return RAMPS.some(r=>{if(x<r.x0||x>r.x1||z<r.z0||z>r.z1||floorHeight(x,z)<.01)return false;const axis=r.axis==='x'?'z':'x',v=axis==='x'?x:z;return v-r[axis+'0']<.45||r[axis+'1']-v<.45;});}
const NODES=new Map();for(let z=ARENA.z0+1;z<ARENA.z1;z++)for(let x=ARENA.x0+1;x<ARENA.x1;x++)if(!blocked(x,z,.40)&&!rampEdge(x,z))NODES.set(`${x},${z}`,{x,z,y:floorHeight(x,z)});
function nearestNode(p){const ground=floorHeight(p.x,p.z),sameLevel=n=>n&&Math.abs(n.y-ground)<=.42;let n=NODES.get(`${Math.round(p.x)},${Math.round(p.z)}`);if(sameLevel(n))return n;let best=null,d=Infinity;for(let r=1;r<=5;r++){for(let z=Math.round(p.z)-r;z<=Math.round(p.z)+r;z++)for(let x=Math.round(p.x)-r;x<=Math.round(p.x)+r;x++){n=NODES.get(`${x},${z}`);if(sameLevel(n)){const s=(n.x-p.x)**2+(n.z-p.z)**2;if(s<d){best=n;d=s;}}}if(best)return best;}for(const v of NODES.values()){const s=(v.x-p.x)**2+(v.z-p.z)**2;if(s<d){d=s;best=v;}}return best;}
class Heap{constructor(){this.a=[];}push(v){const a=this.a;let i=a.length;a.push(v);while(i){const p=(i-1)>>1;if(a[p].f<=v.f)break;a[i]=a[p];i=p;}a[i]=v;}pop(){const a=this.a,first=a[0],v=a.pop();if(a.length){let i=0;while(i*2+1<a.length){let c=i*2+1;if(c+1<a.length&&a[c+1].f<a[c].f)c++;if(a[c].f>=v.f)break;a[i]=a[c];i=c;}a[i]=v;}return first;}}
export function findPath(from,to,{maxVisited=Infinity,maxSteps=Infinity}={}){let visited=0;const a=nearestNode(from),b=nearestNode(to);if(!a||!b)return[];const key=p=>`${p.x},${p.z}`,start=key(a),goal=key(b),open=new Heap(),cost=new Map([[start,0]]),came=new Map([[start,null]]);open.push({n:a,g:0,f:0});while(open.a.length&&visited++<maxVisited){const {n,g}=open.pop(),k=key(n);if(g!==cost.get(k))continue;if(k===goal)break;if(g>=maxSteps)continue;for(const [dx,dz]of [[0,1],[1,0],[0,-1],[-1,0]]){const nk=`${n.x+dx},${n.z+dz}`,v=NODES.get(nk);if(!v||Math.abs(n.y-v.y)>.4)continue;const ng=g+1;if(ng>=(cost.get(nk)??Infinity))continue;cost.set(nk,ng);came.set(nk,k);open.push({n:v,g:ng,f:ng+Math.abs(v.x-b.x)+Math.abs(v.z-b.z)});}}
 if(!came.has(goal))return[];const path=[];let k=goal;while(k!==start){path.push(NODES.get(k));k=came.get(k);}path.reverse();if(len(from,a)>.18)path.unshift(a);return path;}
function supportHeight(x,z){return Math.max(floorHeight(x,z),floorHeight(x-.18,z),floorHeight(x+.18,z),floorHeight(x,z-.18),floorHeight(x,z+.18));}
// Push out through the nearest face, not the face opposite the move:
// a body already inside a solid's radius shadow (landing, knockback,
// separation) must never be teleported through the far side.
function moveBody(p,dx,dz,r){const moveAxis=(axis,delta)=>{const old=p[axis],oldY=p.y;p[axis]+=delta;p.x=clamp(p.x,ARENA.x0+r,ARENA.x1-r);p.z=clamp(p.z,ARENA.z0+r,ARENA.z1-r);const floor=supportHeight(p.x,p.z);if(floor>p.y+.42){p[axis]=old;return;}if(p.grounded!==false&&floor>p.y)p.y=floor;for(const b of SOLIDS){if(p.y>=b.y1-(b.terrain?.42:.03)||p.y+(p.eye||1.64)+.16<=b.y0)continue;if(overlapsSolid(b,p.x,p.z,r)){if(b.planes){const end=p[axis];let lo=0,hi=1;for(let i=0;i<12;i++){const t=(lo+hi)/2,x=axis==='x'?old+(end-old)*t:p.x,z=axis==='z'?old+(end-old)*t:p.z;if(overlapsSolid(b,x,z,r))hi=t;else lo=t;}p[axis]=old+(end-old)*lo;}else if(axis==='x')p.x=p.x<(b.x0+b.x1)/2?b.x0-r:b.x1+r;else p.z=p.z<(b.z0+b.z1)/2?b.z0-r:b.z1+r;p.y=oldY;}}};if(dx)moveAxis('x',dx);if(dz)moveAxis('z',dz);}
function updatePlayer(g,input,dt){const p=g.player;p.slowLeft=Math.max(0,(p.slowLeft||0)-dt);p.landNoise=Math.max(0,(p.landNoise||0)-dt);p.fire=Math.max(0,p.fire-dt);p.switching=Math.max(0,p.switching-dt);p.knifeCooldown=Math.max(0,(p.knifeCooldown||0)-dt);p.knifeSwing=Math.max(0,(p.knifeSwing||0)-dt);p.dashCooldown=Math.max(0,p.dashCooldown-dt);p.throwCooldown=Math.max(0,p.throwCooldown-dt);p.damageAgo+=dt;settleWeapon(p,currentWeapon(g),g.time,dt);if(p.pumpCue>0){p.pumpCue=Math.max(0,p.pumpCue-dt);if(!p.pumpCue&&p.weapon==='shotgun'&&!p.reload)g.events.push({type:'shotgunPump'});}
 if(p.healing&&(input.shoot||input.sprint||input.jump||p.dash>0))cancelHeal(g,'Action interrupted healing');
 if(p.healing){p.healing=Math.max(0,p.healing-dt);if(!p.healing){const amount=Math.min(RULES.healAmount,(p.maxHp||100)-p.hp);p.hp+=amount;p.medkits--;g.stats.healed+=amount;g.stats.medkitsUsed++;g.events.push({type:'healed',amount});}}
 if(p.reload>0){const w=currentWeapon(g),prevFrac=p.reloadTotal?1-p.reload/p.reloadTotal:0;p.reload=Math.max(0,p.reload-dt);
  if(w.shellTime){p.shellTimer-=dt;if(p.shellTimer<=1e-8&&p.reloadShells>0){p.ammo++;p.reserve--;p.reloadShells--;p.shellTimer+=w.shellTime;g.events.push({type:'shellLoaded',weapon:w.id});}}
  // Per-gun reload choreography: mag out/in, bolt, belt, slide cues fire at
  // their own fraction of the timer so sound matches the animation.
  for(const cue of reloadCuesCrossed(w.id,prevFrac,p.reloadTotal?1-p.reload/p.reloadTotal:1)){g.events.push({type:'reloadCue',weapon:w.id,cue});if(cue==='magIn'||cue==='magSlap'||cue==='beltSeat')g.events.push({type:'magInserted',weapon:w.id});}
  if(!p.reload){if(!w.shellTime){const n=Math.min(w.magazine-p.ammo,p.reserve);p.ammo+=n;p.reserve-=n;}g.events.push({type:'loaded',weapon:w.id});}
 }
 p.ads=!!input.ads&&!p.healing&&!p.reload&&p.weapon!=='knife';p.crouching=!!input.crouch&&p.grounded;p.eye+=((p.crouching?RULES.crouchEye:RULES.eye)-p.eye)*Math.min(1,dt*14);
 const leanTarget=input.sprint||p.dash>0||p.healing?0:clamp(input.peek||0,-1,1);p.lean+=(leanTarget-p.lean)*(1-Math.exp(-dt*14));
 p.sprinting=!!input.sprint&&!input.shoot&&!input.ads&&!p.crouching&&!p.healing&&Math.hypot(input.forward||0,input.strafe||0)>0;
 p.sprintRecovery=p.sprinting?handlingFor(currentWeapon(g)).sprintOut:Math.max(0,(p.sprintRecovery||0)-dt);
 const speed=(p.healing?2.1:p.crouching?RULES.crouchSpeed:input.sprint&&!p.ads&&!input.shoot?RULES.sprint:p.ads||Math.abs(p.lean)>.2?3.6:RULES.speed)*characterSpeedScale(playerCharacterId(g))*knifeSpeedScale(p.weapon==='knife')*(p.slowLeft>0?CHARACTERS.volt.trapSlowScale:1);
 let f=input.forward||0,s=input.strafe||0;const length=Math.max(1,Math.hypot(f,s));f/=length;s/=length;const v=direction(p.yaw);let vx=(v.x*f+Math.cos(p.yaw)*s)*speed,vz=(v.z*f-Math.sin(p.yaw)*s)*speed;
 if(p.dash>0){vx=p.dashVX;vz=p.dashVZ;p.dash=Math.max(0,p.dash-dt);}const bx=p.x,bz=p.z;moveBody(p,vx*dt,vz*dt,RULES.radius);p.vx=(p.x-bx)/dt;p.vz=(p.z-bz)/dt;g.stats.distance+=Math.hypot(p.x-bx,p.z-bz);
 const wasGrounded=p.grounded;
 if(input.jump&&!g.jumpHeld&&p.grounded){p.vy=RULES.jump;p.grounded=false;g.events.push({type:'jump'});}g.jumpHeld=!!input.jump;
 const prevY=p.y;p.vy-=RULES.gravity*dt;p.y+=p.vy*dt;let floor=supportHeight(p.x,p.z);for(const b of SOLIDS)if(overlapsSolid(b,p.x,p.z,.2)&&prevY>=b.y1-.04)floor=Math.max(floor,b.y1);if(p.y<=floor||(wasGrounded&&p.grounded&&p.vy<=0&&p.y-floor<=.65)){if(!p.grounded&&p.vy<-5){g.events.push({type:'land'});p.landNoise=.6;}p.y=floor;p.vy=0;p.grounded=true;}else p.grounded=false;
 const amount=Math.abs(p.lean)*RULES.peekDistance,sign=Math.sign(p.lean),side={x:Math.cos(p.yaw)*sign,y:0,z:-Math.sin(p.yaw)*sign};p.peek=sign*Math.max(0,Math.min(amount,worldDistance({x:p.x,y:p.y+p.eye,z:p.z},side,amount+.12)-.12));
 const pressed=!!input.shoot&&!g.triggerHeld,semi=currentWeapon(g).mode==='SEMI';if(!input.shoot)g.triggerQueued=false;else if(semi&&pressed&&p.sprintRecovery>0)g.triggerQueued=true;
 if(input.shoot&&(!semi||pressed||g.triggerQueued&&!p.sprintRecovery)){if(shoot(g,{ads:p.ads,moving:Math.hypot(vx,vz)>1}))g.triggerQueued=false;}g.triggerHeld=!!input.shoot;
 for(const item of g.pickups){if(!item.active||Math.hypot(p.x-item.x,p.z-item.z,p.y-(item.y||0))>1.3)continue;if(item.type==='medkit'&&p.medkits>=3||item.type==='ammo'&&ammoFull(p))continue;if(item.type==='health'&&p.hp>=(p.maxHp||100))continue;item.active=false;if(item.type==='medkit')p.medkits++;else if(item.type==='health')p.hp=Math.min(p.maxHp||100,p.hp+35);else replenishAmmo(p,1);g.events.push({type:'pickup',item:item.type});}
 if(!g.duel&&p.damageAgo>=RULES.regenDelay&&p.hp>0&&p.hp<Math.min(RULES.regenCap,p.maxHp||100)&&!p.healing){const amount=Math.min(Math.min(RULES.regenCap,p.maxHp||100)-p.hp,dt*RULES.regenRate);p.hp+=amount;g.stats.healed+=amount;}
}
function enemyTarget(g,e){const p=g.player,origin={x:e.x,y:e.y+(e.eye||1.62)-.17,z:e.z},body={x:p.x,y:p.y+p.eye*.72,z:p.z},head=eye(p);
 // Vision cone: an unalerted enemy cannot see behind itself, so flanking and
 // the suppressed sidearm have a job. Engaged enemies track normally.
 const dx=p.x-e.x,dz=p.z-e.z,dist=Math.hypot(dx,dz),dot=(-Math.sin(e.yaw)*dx-Math.cos(e.yaw)*dz)/Math.max(.01,dist);
 e.seenDot=dot;e.seenDist=dist;
 const facing=awareMap()?(dist<AWARENESS.proximity||e.alert>=.55||(e.contactAge??99)<2||dot>AWARENESS.visionDot):(dist<6||e.alert>=1||(e.contactAge??99)<2||dot>.42);
 if(!facing)return null;
 // Phase 4 bushes hide both sides equally: same segment test either way.
 if(g.duel&&duelBushBlocks(origin,body)&&duelBushBlocks(origin,head))return null;
 if(combatSight(g,origin,body)&&!(g.duel&&duelBushBlocks(origin,body)))return body;
 if(combatSight(g,origin,head)&&!(g.duel&&duelBushBlocks(origin,head)))return head;return null;}
export function enemyBulletDamage(g,e,distance=0){
 const profile=profileOf(e),base=profile.damage;
 const falloff=e.profile?clamp(1-Math.max(0,distance-profile.falloff)/(profile.falloff*2),profile.minDamage,1):clamp(1-Math.max(0,distance-profile.falloff)/100,.65,1);
 return Math.max(1,Math.round(base*DIFFICULTIES[g.difficulty].damage*(1)*falloff));
}
function enemyFire(g,e,target,{blind=false}={}){
 const p=g.player,profile=profileOf(e),forward=direction(e.yaw),origin={x:e.x+forward.x*profile.muzzle+Math.cos(e.yaw)*.18,y:e.y+(e.eye||1.62)-.39,z:e.z+forward.z*profile.muzzle-Math.sin(e.yaw)*.18};
 if(!lineOfSight({x:e.x,y:e.y+(e.eye||1.62)-.22,z:e.z},origin))return;
 const dx=target.x-origin.x,dy=target.y-origin.y,dz=target.z-origin.z,dist=Math.hypot(dx,dy,dz);
 const accuracy=(blind?BLIND_FIRE.spread:.042)*DIFFICULTIES[g.difficulty].accuracy*profile.accuracy*(e.ads?(profile.adsAccuracy??.5):1)*(1+Math.min(3,Math.hypot(e.vx,e.vz))*(g.duel?.05:.18))/(1+g.missionIndex*.09);
 e.roundsFired=(e.roundsFired||0)+1;
 for(let pellet=0;pellet<(profile.pellets||1);pellet++){
  const spread=profile.pellets>1?accuracy*2.6:accuracy;
  const yaw=Math.atan2(-dx,-dz)+(random(g)-.5)*spread*2,pitch=Math.atan2(dy,Math.hypot(dx,dz))+(random(g)-.5)*spread*1.4,dir=direction(yaw,pitch);
  const wall=worldDistance(origin,dir),hit=personHit(origin,dir,p,wall);
  const shieldDist=shieldHitDistance(playerAbilityState(g),p,origin,dir);
  const shieldBlocked=shieldDist!=null&&shieldDist<Math.min(wall,hit.distance);
  const didHit=!shieldBlocked&&hit.distance<wall,distance=shieldBlocked?shieldDist:didHit?hit.distance:Math.min(wall,dist+3),point={x:origin.x+dir.x*distance,y:origin.y+dir.y*distance,z:origin.z+dir.z*distance};
  g.events.push({type:'enemyShot',id:e.id,blind,weapon:profile.weapon,dark:muzzleReveal(g.liveGrid,e).dark,origin,point,impact:!didHit&&!shieldBlocked&&wall<=dist+3?worldImpact(origin,dir,wall+.01):null});
  if(shieldBlocked){const absorbed=damageShield(playerAbilityState(g),enemyBulletDamage(g,e,dist));g.events.push({type:'shieldHit',by:'ai',damage:Math.round(absorbed),shieldHp:Math.round(playerAbilityState(g).shieldHp),...point});}
  else if(didHit)damagePlayer(g,enemyBulletDamage(g,e,dist),e,{kind:'enemy',role:e.role,character:e.character,weapon:profile.weapon});
 }
}
function shareContact(g,e){
 for(const ally of g.enemies){
  if(ally===e||ally.hp<=0||len(ally,e)>(awareMap()?AWARENESS.radioRadius:22))continue;
  // Radio shares the observed location; it never follows a player behind cover.
  ally.lastSeen={x:Math.round(e.lastSeen.x/4)*4,z:Math.round(e.lastSeen.z/4)*4};ally.contactAge=0;ally.contactKind='heard';ally.alert=Math.max(ally.alert,awareMap()?.65:.55);if(awareMap()){ally.investigate=1;ally.reposition=1;ally.tacticTime=0;}
 }
 e.radio=1.25;
}
function chooseCombatPosition(g,e,contact,retreat=false){
 const d=Math.max(1,len(e,contact)),dx=(contact.x-e.x)/d,dz=(contact.z-e.z)/d;
 if(retreat){
  let best=null,score=Infinity;
  for(const c of COVER){
   if(Math.hypot(c.x-e.x,c.z-e.z)>11||c.h<1.6||(c.y||0)>e.y+.4)continue;
   for(const [x,z] of [[c.x-c.w/2-.85,c.z],[c.x+c.w/2+.85,c.z],[c.x,c.z-c.d/2-.85],[c.x,c.z+c.d/2+.85]]){
    if(blocked(x,z,.42)||Math.hypot(x-contact.x,z-contact.z)<7)continue;
    const point={x,z,y:floorHeight(x,z)+1.35};
    if(lineOfSight({x:contact.x,z:contact.z,y:e.y+1.4},point))continue;
    const cost=Math.hypot(x-e.x,z-e.z);if(cost<score){score=cost;best={x,z};}
   }
  }
  if(best)return best;
 }
 // Rushers swing wide; the other roles keep standoff distance and crossfire angles.
 const side=e.role==='rusher'?8:5,range=e.profile?e.profile.preferred:awareMap()?(e.role==='marksman'?22:e.role==='heavy'?12:e.role==='rusher'?4:e.role==='breacher'?6:e.role==='grenadier'?14:10):(e.role==='marksman'?25:e.role==='heavy'?15:e.role==='rusher'?4:11);
 const wanted={x:clamp(contact.x-dx*range+dz*e.flank*side,ARENA.x0+1,ARENA.x1-1),z:clamp(contact.z-dz*range-dx*e.flank*side,ARENA.z0+1,ARENA.z1-1)};
 const node=nearestNode(wanted);let goal=node?{x:node.x,z:node.z}:{...contact};
 if(awareMap()&&Math.hypot(goal.x-e.x,goal.z-e.z)<3){const alt=nearestNode({x:clamp(e.x+dz*e.flank*5,ARENA.x0+1,ARENA.x1-1),z:clamp(e.z-dx*e.flank*5,ARENA.z0+1,ARENA.z1-1)});if(alt)goal={x:alt.x,z:alt.z};}
 return goal;
}
// Defensive decisions run before aiming and bursts. Perception is sampled and
// remembers only the last visible grenade position, never hidden player motion.
export function planGrenadeEscape(e,threat){
 const start=nearestNode(e);if(!start)return null;
 const key=n=>`${n.x},${n.z}`,queue=[{node:start,parent:-1,depth:0}],seen=new Set([key(start)]);
 let best=-1,bestScore=-Infinity,visited=0;
 // One bounded local flood replaces twelve independent A* searches per agent.
 for(let index=0;index<queue.length&&index<420;index++){
  const entry=queue[index],node=entry.node;visited++;
  const safe=len(node,threat),upperScore=safe+5-entry.depth*.28;
  if(entry.depth>=3&&safe>len(e,threat)+1.5&&upperScore>bestScore){
   const sheltered=!lineOfSight({x:threat.x,y:threat.y+.15,z:threat.z},{x:node.x,y:node.y+1,z:node.z});
   const score=safe+(sheltered?5:0)-entry.depth*.28;if(score>bestScore){bestScore=score;best=index;}
  }
  if(entry.depth>=11)continue;
  for(const [dx,dz]of [[0,1],[1,0],[0,-1],[-1,0]]){
   const id=`${node.x+dx},${node.z+dz}`,next=NODES.get(id);
   if(!next||seen.has(id)||Math.abs(node.y-next.y)>.4||queue.length>=420)continue;
   seen.add(id);queue.push({node:next,parent:index,depth:entry.depth+1});
  }
 }
 if(best<0)return null;
 const goal=queue[best].node,path=[];for(let index=best;queue[index].parent>=0;index=queue[index].parent)path.push(queue[index].node);
 return {goal:{x:goal.x,z:goal.z},path:path.reverse(),visited};
}
function beginEnemyReload(g,e){
 const profile=profileOf(e);e.reloadTotal=e.reloadTime=profile.reload;e.aim=e.burst=0;e.state='reloading';
 g.events.push({type:'enemyReload',id:e.id,weapon:profile.weapon,duration:e.reloadTotal,x:e.x,y:e.y+1.2,z:e.z});
 if(!e.lastSeen||e.climbGoal)return;
 const goal=chooseCombatPosition(g,e,e.lastSeen,true);
 if(len(e,goal)>11||len(e,goal)<.8||lineOfSight({x:e.lastSeen.x,y:e.y+1.4,z:e.lastSeen.z},{x:goal.x,y:floorHeight(goal.x,goal.z)+1.3,z:goal.z}))return;
 const path=findPath(e,goal,{maxVisited:350,maxSteps:17});
 if(path.length){e.path=path;e.defendGoal=goal;e.defendUntil=g.time+e.reloadTime;e.defendKind='reloading';}
}
const enemySpeedScale=e=>characterSpeedScale(e.character)*knifeSpeedScale((e.knifeHeld||0)>0)*((e.slowLeft||0)>0?CHARACTERS.volt.trapSlowScale:1);
const ROLE_STRAFE={rusher:1.45,breacher:1.3,rifleman:1.1,grenadier:1.0,heavy:.75,marksman:.65,juggernaut:.55};
function strafeBurst(g,e,dt,scale=1){
 const diff=g.difficulty==='veteran'?1.2:g.difficulty==='recruit'?.75:1;
 const speed=(g.duel?(e.ads?.55:1.25):awareMap()?(ROLE_STRAFE[e.role]??1.1)*diff:e.role==='rusher'?1.0:e.role==='rifleman'?.55:0)*scale*enemySpeedScale(e);if(!speed)return;
 const oldX=e.x,oldZ=e.z;moveBody(e,Math.cos(e.yaw)*e.strife*speed*dt,-Math.sin(e.yaw)*e.strife*speed*dt,.36);
 e.y=supportHeight(e.x,e.z);e.vx=(e.x-oldX)/dt;e.vz=(e.z-oldZ)/dt;
}
function moveDefensively(g,e,dt){
 if(g.time>=(e.senseAt||0)){
  e.senseAt=g.time+.12;
  const threat=g.grenades.find(b=>(b.kind==='frag'||!b.kind)&&!b.fromEnemy&&b.fuse>.18&&Math.abs(b.y-e.y)<5&&
   (len(e,b)<10&&lineOfSight({x:e.x,y:e.y+1.45,z:e.z},{x:b.x,y:b.y+.12,z:b.z})||
    // Heard, not seen: the fuse beep carries through walls, muffled.
    b.fuse<=1.0&&warningAudible('beep',len(e,b),!lineOfSight({x:e.x,y:e.y+1.45,z:e.z},{x:b.x,y:b.y+.12,z:b.z}))));
  if(!threat){const fire=g.fires?.find(f=>Math.hypot(e.x-f.x,e.z-f.z)<molotovRadiusAt(f)+.9&&Math.abs(e.y-f.y)<1.7);
   if(fire&&e.threatId!=='fire'+fire.id){e.threatId='fire'+fire.id;e.threat={x:fire.x,y:fire.y,z:fire.z};e.reactAt=g.time;e.dangerUntil=g.time+1.4;e.escapePicked=false;e.escapeReplanned=false;}}
  if(threat&&e.threatId!==threat.id){e.threatId=threat.id;e.threat={x:threat.x,y:threat.y,z:threat.z};e.reactAt=g.time+(e.role==='heavy'?.35:.22)*DIFFICULTIES[g.difficulty].reaction;e.dangerUntil=g.time+threat.fuse+.25;e.escapePicked=false;e.escapeReplanned=false;}
  else if(threat&&e.threat&&len(e.threat,threat)>2.5&&!e.escapeReplanned){Object.assign(e.threat,{x:threat.x,y:threat.y,z:threat.z});e.escapePicked=false;e.escapeReplanned=true;}
 }
 if(e.threat&&g.time>e.dangerUntil){e.threat=null;e.defendUntil=0;e.escapeReplanned=false;}
 if(e.threat&&g.time>=e.reactAt&&!e.escapePicked){
  e.escapePicked=true;const escape=planGrenadeEscape(e,e.threat);
  if(escape){e.defendGoal=escape.goal;e.path=escape.path;e.defendUntil=e.dangerUntil;e.defendKind='evading';e.burst=e.aim=0;}
 }
 if(!e.threat&&e.hp<e.maxHp*(g.duel?.18:awareMap()?.3:.45)&&e.lastSeen&&g.time>=(e.retreatReadyAt||0)&&g.time>=(e.defendUntil||0)){
  e.retreatReadyAt=g.time+9;const goal=chooseCombatPosition(g,e,e.lastSeen,true),path=findPath(e,goal);
  if(len(e,goal)>1.5&&path.length&&path.length<18){e.defendGoal=goal;e.path=path;e.defendUntil=g.time+3.3;e.defendKind='retreating';e.burst=e.aim=0;}
 }
 if(!(e.defendUntil>g.time))return false;
 e.state=e.defendKind;e.burst=e.aim=0;e.cooldown=Math.max(e.cooldown,.35);
 // A defensive move can finish an already-started reload without extra shots.
 if(e.reloadTime>0){e.reloadTime=Math.max(0,e.reloadTime-dt);if(!e.reloadTime)e.roundsFired=0;}
 while(e.path.length&&len(e,e.path[0])<.28)e.path.shift();
 const next=e.path[0];if(next){
  const distance=Math.max(.01,len(e,next)),speed=(e.defendKind==='reloading'?3.2:e.role==='heavy'?3.2:5.1)*enemySpeedScale(e),oldX=e.x,oldZ=e.z;
  moveBody(e,(next.x-e.x)/distance*speed*dt,(next.z-e.z)/distance*speed*dt,.36);e.y=supportHeight(e.x,e.z);e.vx=(e.x-oldX)/dt;e.vz=(e.z-oldZ)/dt;
  e.yaw=Math.atan2(-e.vx,-e.vz);
 }else if(e.defendKind==='retreating')e.defendUntil=Math.min(e.defendUntil,g.time+.45);
 e.stepTravel=(e.stepTravel||0)+Math.hypot(e.vx,e.vz)*dt;
 if(e.stepTravel>=1.55){e.stepTravel=0;if(!isSilent(e.ability))g.events.push({type:'enemyStep',x:e.x,y:e.y+.12,z:e.z,surface:surfaceFor(MAP.id,e.y),gait:gaitFor({speed:Math.hypot(e.vx||0,e.vz||0),crouching:(e.stance||0)>.6}),heavy:e.role==='heavy'});}
 return true;
}
// Duel Phase 3 utility: the AI throws only at seen/heard positions.
function duelThrowUtility(g,e,kind){
 if(!e.kit||e.kit[kind]<=0)return false;
 const p=g.player,target=e.lastSeen||{x:p.x,z:p.z};
 const err=kind==='smoke'?0:1.1;
 const tx=target.x+(random(g)-.5)*2*err,tz=target.z+(random(g)-.5)*2*err;
 e.kit[kind]--;e.utilityAt=g.time+4;e.cooldown=Math.max(e.cooldown,1);e.aim=0;e.burst=0;
 if(kind==='frag'){
  // Telegraphed windup: grenade visible in hand, pin pulling, thrown at
  // the last-seen snapshot after 0.45s — same fairness as the molotov.
  e.fragWindup=.45;e.fragTarget={x:tx,z:tz};
  g.events.push({type:'enemyUtility',kind,x:e.x,y:e.y+1.4,z:e.z});
  return true;
 }
 if(kind==='smoke'){
  // Smoke between the AI and the player: cover to push, retreat or cross.
  // Telegraphed windup like the frag: can visible in hand, pin pulling,
  // lobbed to the cover point after 0.45s — never instant.
  const dx=p.x-e.x,dz=p.z-e.z,d=Math.max(1,Math.hypot(dx,dz)),step=e.hp<e.maxHp*.4?3:Math.min(7,d*.55);
  const x=clamp(e.x+dx/d*step,ARENA.x0+.4,ARENA.x1-.4),z=clamp(e.z+dz/d*step,ARENA.z0+.4,ARENA.z1-.4);
  e.smokeWindup=.45;e.smokeTarget={x,z};
  g.events.push({type:'enemyUtility',kind,x:e.x,y:e.y+1.4,z:e.z});
  return true;
 }
 const o={x:e.x,y:e.y+e.eye-.2,z:e.z},dx=tx-o.x,dz=tz-o.z,horiz=Math.max(1,Math.hypot(dx,dz));
 const speed=Math.min(17,Math.max(8,horiz*1.02));
 g.grenades.push({id:++g.serial,kind,x:o.x,y:o.y,z:o.z,vx:dx/horiz*speed,vy:Math.max(4.5,horiz*.3+(floorHeight(tx,tz)-o.y)*.5),vz:dz/horiz*speed,fuse:kind==='molotov'?6:2.6,bounces:0,fromEnemy:true});
 g.events.push({type:'enemyUtility',kind,x:e.x,y:e.y+1.4,z:e.z});
 return true;
}
// Duel Phase 2 brain: cover-to-cover, flank routes, camping response.
// It only receives observed info (canSee position, lastSeen, damage taken),
// never the player's hidden position. Utility response is Phase 3.
function duelBrainStep(g,e,dt,canSee){
 if(!g.duel)return;
 const b=e.brain??(e.brain={watch:{anchor:null,time:0},mode:'search',goal:null,waypoints:[],side:1,decideAt:0,movingUntil:0,coverUntil:0,atCover:false,suppressedUntil:0,lastHp:e.hp,lane:null});
 const profile=profileOf(e);
 const camping=duelCampStep(b.watch,canSee?{x:g.player.x,z:g.player.z}:null,dt);
 if(e.hp<b.lastHp-.01){b.suppressedUntil=g.time+2.5;e.reposition=1;}
 b.lastHp=e.hp;
 const fire=g.fires?.find(f=>Math.hypot(e.x-f.x,e.z-f.z)<molotovRadiusAt(f)+.9&&Math.abs(e.y-f.y)<1.7);
 if(fire){ // Escape the burning area first, whatever the tactic was.
  const dx=e.x-fire.x,dz=e.z-fire.z,d=Math.max(.5,Math.hypot(dx,dz));
  b.mode='flee';b.waypoints=[];b.goal={x:clamp(e.x+dx/d*7,ARENA.x0+1,ARENA.x1-1),z:clamp(e.z+dz/d*7,ARENA.z0+1,ARENA.z1-1)};
  e.tacticGoal=b.goal;e.tacticTime=3;e.pathTimer=0;e.reposition=0;return;
 }
 while(b.waypoints.length&&len(e,b.waypoints[0])<1.6)b.waypoints.shift();
 const goal=b.waypoints[0]||b.goal;
 if(b.mode==='cover'&&goal&&len(e,goal)<1.1&&!b.atCover){b.atCover=true;b.coverUntil=g.time+3.5;}
 const coverStale=b.mode==='cover'&&b.atCover&&g.time>=b.coverUntil;
 if(g.time<b.decideAt&&!e.reposition&&goal&&!coverStale)return;
 b.decideAt=g.time+1.1;
 const prevMode=b.mode;
 const tactic=duelTactic({hp:e.hp,maxHp:e.maxHp,lastSeen:e.lastSeen,contactAge:e.contactAge,camping,
  suppressed:g.time<b.suppressedUntil&&len(e,g.player)>profile.preferred,
  zoneOpen:g.duel.zoneOpen,inZone:duelInZone(e)});
 b.mode=tactic;
 if(g.time>=(e.utilityAt||0)){
  const crossing=(tactic==='flank'||tactic==='zone')&&canSee;
  const kind=duelUtilityDecision({kit:e.kit,lastSeen:e.lastSeen,contactAge:e.contactAge,canSee,camping,
   distance:len(e,g.player),hp:e.hp,maxHp:e.maxHp,zoneOpen:g.duel.zoneOpen,inZone:duelInZone(e),crossing});
  if(kind)duelThrowUtility(g,e,kind);
 }
 // Character ability (step 3): same cooldowns/costs as the player, decided
 // only from seen/heard knowledge (lastSeen age/distance, tactic, clock).
 const abilityKind=aiAbilityDecision({character:e.character,ready:(e.ability?.cooldownLeft||0)<=0,
  canSee,contactAge:e.contactAge,roundTime:g.duel.timer,mode:tactic,
  lastSeenDistance:e.lastSeen?len(e,e.lastSeen):null,zoneOpen:g.duel.zoneOpen,
  hpFraction:e.hp/Math.max(1,e.maxHp),underFire:g.time<b.suppressedUntil,inZone:duelInZone(e)});
 if(abilityKind)aiUseAbility(g,e,abilityKind);
 // Player hiding in smoke with fresh contact: push through it, do not wait.
 if(!canSee&&e.lastSeen&&e.contactAge<5&&smokeExposure(g.smokes,{x:e.lastSeen.x,y:e.y+1,z:e.lastSeen.z})>.3){
  const dx=e.lastSeen.x-e.x,dz=e.lastSeen.z-e.z,d=Math.max(1,Math.hypot(dx,dz));
  b.mode='flank';b.waypoints=[{x:e.lastSeen.x-dx/d*3.5,z:e.lastSeen.z-dz/d*3.5}];b.goal=b.waypoints[0];
  e.tacticGoal=b.goal;e.tacticTime=5;e.pathTimer=0;e.reposition=0;return;
 }
 if(tactic==='flank'&&e.lastSeen){
  if(!b.waypoints.length){const route=duelFlankRoute({ai:e,lastSeen:e.lastSeen,side:b.side});
   if(route){b.waypoints=route.waypoints;b.lane=route.lane;b.side*=-1;}}
  b.goal=b.waypoints[0]||null;b.atCover=false;
  e.tacticGoal=b.goal;e.tacticTime=6;e.pathTimer=0;e.reposition=0;return;
 }
 b.waypoints=[];
 if(tactic==='cover'||tactic==='retreat'){
  if(e.reposition||!b.goal||coverStale||prevMode!==tactic){
   const cover=duelChooseCover({ai:e,lastSeen:e.lastSeen,
    preferred:tactic==='retreat'?profile.preferred+7:profile.preferred,avoid:coverStale||e.reposition?b.goal:null});
   if(cover){b.goal=cover;b.atCover=false;b.movingUntil=g.time+5;e.tacticGoal=cover;e.tacticTime=5;e.pathTimer=0;}
  }
  e.reposition=0;return;
 }
 if(tactic==='zone'){
  let goal=e.lastSeen?duelChooseCover({ai:e,lastSeen:e.lastSeen,preferred:8}):null;
  if(!goal)goal={x:0,z:0};
  const d=Math.hypot(goal.x,goal.z);if(d>6)goal={x:goal.x/d*6,z:goal.z/d*6};
  b.goal=goal;b.atCover=false;e.tacticGoal=goal;e.tacticTime=4;e.pathTimer=0;e.reposition=0;return;
 }
 if(tactic==='hold-zone'){b.goal={x:e.x,z:e.z};e.reposition=0;return;}
 b.goal=null;e.reposition=0;
}
function updateEnemies(g,dt){
 const p=g.player,tuning=DIFFICULTIES[g.difficulty];
 for(const e of g.enemies){
  e.fireReady=false;e.slowLeft=Math.max(0,(e.slowLeft||0)-dt);if(e.ability)tickAbility(e.ability,dt);e.hit=Math.max(0,e.hit-dt);e.staggerCooldown=Math.max(0,(e.staggerCooldown||0)-dt);if(e.hp<=0){e.deadFor+=dt;continue;}if(g.phase!=='active'||!canFight(g))break;
  const profile=profileOf(e),reloadMoving=e.defendKind==='reloading'&&e.defendUntil>g.time&&e.path?.length;
  e.stance=(e.stance||0)+((e.reloadTime>0&&!reloadMoving||g.duel&&e.ads&&len(e,p)>14?1:0)-(e.stance||0))*(1-Math.exp(-dt*10));e.eye=1.62-e.stance*.4;
  if(e.deploy>0){e.deploy=Math.max(0,e.deploy-dt);e.vx=e.vz=0;continue;}
  const distance=len(e,p),target=distance<visionRange(g.liveGrid,e,p,profile.range)?enemyTarget(g,e):null,canSee=!!target;
  if(target)e.aimPitch=Math.atan2(target.y-(e.y+e.eye-.39),Math.max(.1,distance));
  // Duel elite: scope/ADS like the player at range — tighter aim, slower strafe, crouch-aim far out, peek cycle from cover.
  e.ads=!!(g.duel&&canSee&&e.alert>=.55&&distance>=(profile.adsRange??10));
  e.peek=(g.duel||awareMap())&&canSee&&distance>8?Math.sin(g.time*1.7+e.id)*.32:0;
  e.cooldown=Math.max(0,e.cooldown-dt);e.knifeCooldown=Math.max(0,(e.knifeCooldown||0)-dt);e.knifeHeld=Math.max(0,(e.knifeHeld||0)-dt);e.knifeSwing=Math.max(0,(e.knifeSwing||0)-dt);e.pathTimer-=dt;e.decision-=dt;e.radio=Math.max(0,(e.radio||0)-dt);e.contactAge=(e.contactAge??99)+dt;e.tacticTime=Math.max(0,(e.tacticTime||0)-dt);e.vx=e.vz=0;
  if(canSee){const centre=.45+.55*Math.max(0,e.seenDot??1),distRate=distance<8?2.8:distance<18?1.85:distance<32?1.3:.9;
   e.alert=Math.min(1,e.alert+dt*(awareMap()?distRate*centre:1.8)*(g.duel?2.4:1)/tuning.reaction);e.lastSeen={x:p.x,z:p.z};e.contactAge=0;e.contactKind='seen';if(!e.radio)shareContact(g,e);}
  else if(awareMap()&&(()=>{const occluded=!lineOfSight({x:e.x,y:e.y+(e.eye||1.62),z:e.z},eye(p));
   const hear=Math.max(footstepHearing({speed:Math.hypot(p.vx||0,p.vz||0),crouching:p.crouching,grounded:p.grounded,landNoise:p.landNoise||0,dash:p.dash>0,silent:isSilent(playerAbilityState(g)),occluded}),p.healing>0?healHearingRadius(occluded):0);
   e.hearRadius=hear;return distance<AWARENESS.presence||distance<hear;})()){
   // Footsteps beside/behind/through a wall: turn toward the sound and
   // investigate its direction. Closer steps alert much faster.
   const closeness=clamp(1-distance/Math.max(1,e.hearRadius||AWARENESS.presence),0,1);
   e.alert=Math.min(1,e.alert+dt*(.7+2.2*closeness)/tuning.reaction);
   e.heardAt={x:Math.round(p.x/2)*2,z:Math.round(p.z/2)*2};
   if(e.alert>.22){e.lastSeen={...e.heardAt};e.contactAge=0;e.contactKind='heard';e.investigate=1;
    e.yaw=Math.atan2(-(e.heardAt.x-e.x),-(e.heardAt.z-e.z));}}
  else{e.alert=Math.max(0,e.alert-dt*(awareMap()&&e.alert>=.55?.06:.12));if(e.contactAge>(e.climbGoal?25:awareMap()?14:10)){e.lastSeen=null;}}
  const contact=e.lastSeen||e.searchGoal||currentMission(g).focus;
  // Elevated contact (watchtower balcony, decks): close-assault roles climb
  // after a seen player, and anyone who cannot see the contact climbs to
  // investigate the remembered spot instead of milling around below until
  // the memory decays. The goal is a snapshot of legitimate knowledge
  // (seen/heard/damage) — it never tracks a silently moved player — and it
  // latches until arrival or 25 s so alert decay cannot turn the climber
  // back halfway up the stairs. Roles that can see and shoot from below
  // (rifleman/marksman/heavy/grenadier) keep shooting up.
  if(awareMap()&&!g.duel){
   const contactY=e.lastSeen?floorHeight(contact.x,contact.z):e.y;
   if(e.climbGoal&&(g.time>e.climbGoal.until||len(e,e.climbGoal)<1.4&&Math.abs(e.y-e.climbGoal.y)<1&&!canSee))e.climbGoal=null;
   if(e.lastSeen&&contactY-e.y>1.6&&e.alert>=.55&&(e.role==='rusher'||e.role==='breacher'||!canSee))
    e.climbGoal={x:contact.x,z:contact.z,y:contactY,until:g.time+25};
   else if(canSee&&e.climbGoal&&contactY<e.climbGoal.y-1.6)e.climbGoal=null; // seen back at ground level: chase normally
   else if(canSee&&e.climbGoal&&contactY>=e.climbGoal.y-1.6)Object.assign(e.climbGoal,{x:contact.x,z:contact.z,y:contactY,until:g.time+25}); // seen still up there: engage on the deck, never path back down to a standoff
   if(e.burst>0||e.aim>0||e.reloadTime>0){e.climbAnchor=null;e.climbStuck=0;}
  }
  if(canSee||e.alert>=.55&&e.lastSeen||!awareMap())e.yaw=Math.atan2(-(contact.x-e.x),-(contact.z-e.z));
  else if(e.searchGoal&&len(e,e.searchGoal)>1.3)e.yaw=Math.atan2(-(e.searchGoal.x-e.x),-(e.searchGoal.z-e.z));
  duelBrainStep(g,e,dt,canSee);
  squadAbilityStep(g,e,canSee);
  // Live Grid electric floor: siren warning or live plate = get off it.
  // The AI hears the siren like the player; it never idles in a live zone.
  if(g.liveGrid&&(g.liveGrid.floor.phase==='warning'||g.liveGrid.floor.phase==='live')){
   const escape=floorEscape(g.liveGrid.floor.zone,e);
   if(escape){e.state='fleeing-floor';e.aim=0;e.burst=0;e.gridHold=null;
    if(e.pathTimer<=0){e.path=findPath(e,escape);e.pathTimer=.4;}
    while(e.path.length&&len(e,e.path[0])<.22)e.path.shift();
    const goal=e.path[0]||escape,n=Math.max(.01,len(e,goal));
    e.vx=(goal.x-e.x)/n*4.6*enemySpeedScale(e);e.vz=(goal.z-e.z)/n*4.6*enemySpeedScale(e);
    e.yaw=Math.atan2(-(goal.x-e.x),-(goal.z-e.z));
    const ox=e.x,oz=e.z;moveBody(e,e.vx*dt,e.vz*dt,.36);e.y=supportHeight(e.x,e.z);
    e.vx=(e.x-ox)/dt;e.vz=(e.z-oz)/dt;continue;}
  }
  // Live Grid: a knowledgeable AI at a breaker channels 2 s to trip its
  // sector (see aiBreakerDecision for the knowledge limits). Stagger,
  // reload, a grenade threat or leaving the breaker interrupts it.
  if(g.liveGrid&&e.gridHold){
   e.stagger=Math.max(0,(e.stagger||0)-dt);
   const sector=GRID_SECTORS.find(s=>s.id===e.gridHold.sector),valid=!!breakerNear(g.liveGrid,e)&&e.stagger<=0&&e.reloadTime<=0&&!e.threat;
   const result=stepAiHold(g.liveGrid,e.gridHold,dt,valid);
   e.state='tripping';e.aim=0;e.burst=0;
   if(sector)e.yaw=Math.atan2(-(sector.breaker.cabinetX-e.x),-(sector.breaker.z-e.z));
   if(result==='tripped'){const event=tripSector(g.liveGrid,e.gridHold.sector,'ai');if(event)g.events.push(event);e.gridHold=null;}
   else if(result==='interrupted')e.gridHold=null;
   continue;
  }
  if(g.liveGrid&&!e.gridHold){
   const sectorId=aiBreakerDecision(g.liveGrid,{enemy:e,lastSeen:e.lastSeen,contactAge:e.contactAge,alert:e.alert,canSee,ready:g.time>=(e.gridReadyAt||0)&&e.reloadTime<=0&&e.stagger<=0&&!e.threat});
   if(sectorId){e.gridHold=createAiHold(sectorId);e.gridReadyAt=g.time+LIVE_GRID.aiCooldown;e.state='tripping';e.aim=0;e.burst=0;continue;}
  }
  if(e.stagger>0){e.stagger=Math.max(0,e.stagger-dt);e.state='staggered';e.aim=0;e.burst=0;e.cooldown=Math.max(e.cooldown,.15);continue;}

  // Knife (Part 4): up close the AI slashes instead of shooting, with a
  // visible/audible 0.35 s raise first. It only acts on knowledge it
  // legitimately has (sees the player, or fresh contact), same damage,
  // range and backstab rules as the player.
  if((e.knifeWindup||0)>0){
   e.knifeWindup-=dt;e.state='knife';e.aim=0;e.burst=0;if(canSee)e.yaw=Math.atan2(-(p.x-e.x),-(p.z-e.z));
   if(e.knifeWindup<=0){
    e.knifeCooldown=KNIFE.aiCooldown;e.knifeSwing=KNIFE.swingSeconds;
    g.events.push({type:'knifeSwing',by:'ai',id:e.id,x:e.x,y:e.y+1.2,z:e.z});
    if(len(e,p)<=KNIFE.range+.3&&Math.abs(e.y-p.y)<=1.2&&combatSight(g,{x:e.x,y:e.y+1.2,z:e.z},eye(p))){
     const backstab=isBackstab(e,p),damage=knifeDamage(e,p);
     if(!backstab&&shieldActive(playerAbilityState(g))){
      const absorbed=damageShield(playerAbilityState(g),damage);
      g.events.push({type:'shieldHit',by:'ai',knife:true,damage:Math.round(absorbed),shieldHp:Math.round(playerAbilityState(g).shieldHp),x:p.x,y:p.y+1,z:p.z});
     }else{
      g.events.push({type:'knifeHit',by:'ai',backstab,x:p.x,y:p.y+1,z:p.z});
      damagePlayer(g,damage,e,{kind:backstab?'backstab':'knife',role:e.role,character:e.character});
     }
    }
   }
   continue;
  }
  const knifeAware=canSee||(e.alert>=.55&&e.contactAge<1.5&&!smokeBlocks(g,{x:e.x,y:e.y+1.2,z:e.z},eye(p)));
  if(knifeAware&&!(e.climbGoal&&Math.abs(e.y-p.y)>1.2)&&(e.knifeCooldown||0)<=0&&distance<=KNIFE.aiApproach&&(distance<=KNIFE.aiRange||e.role==='rusher'||g.duel||e.reloadTime>0)){
   e.knifeHeld=2.5;
   if(distance<=KNIFE.aiRange&&Math.abs(e.y-p.y)<=1.2){
    e.knifeWindup=KNIFE.aiWindup;e.state='knife';e.aim=0;e.burst=0;
    g.events.push({type:'knifeRaise',by:'ai',id:e.id,x:e.x,y:e.y+1.4,z:e.z});
    continue;
   }
   if(canSee&&distance>KNIFE.range){
    e.state='knife';e.yaw=Math.atan2(-(p.x-e.x),-(p.z-e.z));
    const n=Math.max(.01,distance),sp=5.2*enemySpeedScale(e),ox=e.x,oz=e.z;
    moveBody(e,(p.x-e.x)/n*sp*dt,(p.z-e.z)/n*sp*dt,.36);e.y=supportHeight(e.x,e.z);
    e.vx=(e.x-ox)/dt;e.vz=(e.z-oz)/dt;
    e.stepTravel=(e.stepTravel||0)+Math.hypot(e.x-ox,e.z-oz);
    if(e.stepTravel>=1.55){e.stepTravel%=1.55;if(!isSilent(e.ability))g.events.push({type:'enemyStep',x:e.x,y:e.y+.12,z:e.z,surface:surfaceFor(MAP.id,e.y),gait:gaitFor({speed:Math.hypot(e.vx||0,e.vz||0),crouching:false}),heavy:e.role==='heavy'});}
    continue;
   }
  }
  if(moveDefensively(g,e,dt))continue;
  if(e.reloadTime>0){e.state='reloading';e.reloadTime=Math.max(0,e.reloadTime-dt);e.aim=0;if(canSee&&!e.climbGoal)strafeBurst(g,e,dt,.5);if(!e.reloadTime){e.roundsFired=0;e.cooldown=Math.max(e.cooldown,.3);}continue;}
  if(e.burst>0){
   e.state='firing';e.shotTimer-=dt;if(canSee&&!e.climbGoal)strafeBurst(g,e,dt);
   const blind=!canSee&&e.blindBurst>0&&!!e.blindTarget;
   if(!canSee&&!blind){e.burst=0;e.cooldown=.2;}
   else if(e.shotTimer<=0){enemyFire(g,e,blind?e.blindTarget:target,{blind});e.burst--;if(blind)e.blindBurst--;e.shotTimer=profile.interval;
    if(!e.burst){e.cooldown=Math.max(g.duel?.18:.4,profile.recovery-g.missionIndex*.035)*tuning.reaction+random(g)*(g.duel?.03:.15);e.reposition=1;e.flank*=-1;
     if(blind){e.blindTarget=null;e.blindReadyAt=g.time+BLIND_FIRE.cooldown;e.cooldown=Math.max(e.cooldown,1.2);}
     if(e.roundsFired>=profile.magazine)beginEnemyReload(g,e);}}
   continue;
  }
  // Rotate firing slots by last engagement, so an early array entry cannot
  // repeatedly jump the queue. Readiness from later agents is at most one tick old.
  // Grenadier molotov (every mode): one per enemy, 0.5 s telegraphed
  // windup with the INCOMING MOLOTOV warning, thrown at the last-seen
  // snapshot (never live tracking), never onto a teammate or its own feet.
  if((e.fragWindup||0)>0){
   e.fragWindup-=dt;e.state='throwing';e.aim=0;e.burst=0;
   if(e.fragWindup<=0&&e.fragTarget){
    const t=e.fragTarget;e.fragTarget=null;
    const o={x:e.x,y:e.y+e.eye-.2,z:e.z},dx=t.x-o.x,dz=t.z-o.z,horiz=Math.max(1,Math.hypot(dx,dz)),speed=Math.min(18,Math.max(8,horiz*1.05));
    g.grenades.push({id:++g.serial,kind:'frag',x:o.x,y:o.y,z:o.z,vx:dx/horiz*speed,vy:aiThrowVy(o,t,speed,Math.max(4.5,horiz*.28+((t.y??p.y)-o.y)*.5)),vz:dz/horiz*speed,fuse:2.6,bounces:0,fromEnemy:true});
   }
   continue;
  }
  if((e.smokeWindup||0)>0){
   e.smokeWindup-=dt;e.state='throwing';e.aim=0;e.burst=0;
   if(e.smokeWindup<=0&&e.smokeTarget){
    const t=e.smokeTarget;e.smokeTarget=null;
    // Same canister physics as the player: lobbed to the cover point, pops on fuse.
    const o={x:e.x,y:e.y+e.eye-.2,z:e.z},flight=.8;
    g.grenades.push({id:++g.serial,kind:'smoke',x:o.x,y:o.y,z:o.z,vx:(t.x-o.x)/flight,vz:(t.z-o.z)/flight,
     vy:(floorHeight(t.x,t.z)+(floorHeight(t.x,t.z)>o.y?1:0)-o.y+9*flight*flight)/flight,fuse:THROW.smoke.fuse,bounces:0,fromEnemy:true});
   }
   continue;
  }
  if((e.molotovWindup||0)>0){
   e.molotovWindup-=dt;e.state='throwing';e.aim=0;e.burst=0;
   if(e.molotovWindup<=0&&e.molotovTarget){
    const t=e.molotovTarget;e.molotovTarget=null;
    const o={x:e.x,y:e.y+e.eye-.2,z:e.z},dx=t.x-o.x,dz=t.z-o.z,horiz=Math.max(1,Math.hypot(dx,dz)),speed=Math.min(17,Math.max(8,horiz*1.02));
    g.grenades.push({id:++g.serial,kind:'molotov',x:o.x,y:o.y,z:o.z,vx:dx/horiz*speed,vy:aiThrowVy(o,t,speed,Math.max(4.5,horiz*.3+(floorHeight(t.x,t.z)-o.y)*.5)),vz:dz/horiz*speed,fuse:6,bounces:0,fromEnemy:true});
   }
   continue;
  }
  if(e.role==='grenadier'&&canSee&&e.alert>=1&&distance>=(awareMap()?12:9)&&distance<=28&&g.time>=(e.grenadeAt??4)&&e.aim===0&&e.cooldown<=0){
   const allyNear=g.enemies.some(a=>a!==e&&a.hp>0&&Math.hypot(a.x-p.x,a.z-p.z)<4);
   if((e.molotovsLeft||0)>0&&distance>=10&&distance<=24&&!allyNear){
    e.molotovsLeft--;e.molotovWindup=.5;e.molotovTarget={x:p.x,z:p.z};
    e.grenadeAt=g.time+(profile.grenadeCooldown||12);e.cooldown=Math.max(e.cooldown,1.1);
    g.events.push({type:'enemyUtility',kind:'molotov',id:e.id,x:e.x,y:e.y+1.4,z:e.z});
    continue;
   }
   e.grenadeAt=g.time+(profile.grenadeCooldown||12);e.cooldown=Math.max(e.cooldown,1.1);
   // 0.45s telegraphed windup: grenade in hand, pin pulling, warning
   // first, thrown at the snapshot — never instant, never tracking.
   e.fragWindup=.45;e.fragTarget={x:p.x,z:p.z,y:p.y};
   g.events.push({type:'enemyGrenade',id:e.id,x:e.x,y:e.y+1.4,z:e.z});
   continue;
  }
  const blindPlan=e.climbGoal&&e.y<e.climbGoal.y-1?null:blindFirePlan(g,e,canSee); // a climber keeps climbing, no blind bursts on the stairs
  if(blindPlan){
   const shooters=g.enemies.filter(ally=>ally!==e&&ally.hp>0&&(ally.burst>0||ally.aim>0)).length;
   if(shooters<tuning.attackers){e.blindBurst=blindPlan.burst;e.burst=blindPlan.burst;e.blindTarget=blindPlan.target;e.shotTimer=BLIND_FIRE.reaction;e.state='firing';
    e.yaw=Math.atan2(-(blindPlan.target.x-e.x),-(blindPlan.target.z-e.z));e.lastAttackAt=g.time;continue;}
  }
  e.fireReady=canSee&&e.alert>=1&&e.cooldown<=0&&e.aim===0;
  const attackers=g.enemies.filter(ally=>ally!==e&&ally.hp>0&&(ally.burst>0||ally.aim>0)).length;
  const hasPriority=!g.enemies.some(ally=>ally!==e&&ally.hp>0&&ally.fireReady&&((ally.lastAttackAt??-1)<(e.lastAttackAt??-1)||((ally.lastAttackAt??-1)===(e.lastAttackAt??-1)&&ally.id<e.id)));
  if(canSee&&!(e.climbGoal&&e.y<e.climbGoal.y-1)&&e.alert>=1&&e.cooldown<=0&&(e.aim>0||hasPriority&&attackers<tuning.attackers&&g.time>=(g.nextAttackAt||0))){
   if(e.aim===0){g.nextAttackAt=g.time+tuning.attackSpacing;e.lastAttackAt=g.time;e.fireReady=false;}
   e.state='aiming';e.aim+=dt;if(!e.climbGoal)strafeBurst(g,e,dt,e.role==='marksman'?.3:.4);
   const windup=Math.max(g.duel?.10:.35,profile.windup-g.missionIndex*.045)*tuning.reaction;
   if(e.aim>=windup){e.aim=0;e.burst=Math.min(profile.burst,profile.magazine-(e.roundsFired||0));e.shotTimer=0;}
   continue;
  }
  e.aim=0;
  if(e.lastSeen&&!e.climbGoal&&(e.reposition||!e.tacticTime)){
   const retreat=e.role!=='rusher'&&e.hp<e.maxHp*(g.duel?.2:awareMap()?AWARENESS.retreatHp:.65);
   e.tacticGoal=chooseCombatPosition(g,e,contact,retreat);e.tacticTime=retreat?2.2:e.investigate?1.6:2.8+random(g);e.investigate=0;e.pathTimer=0;e.reposition=0;
  }
  const brainGoal=g.duel?(e.brain?.waypoints[0]||e.brain?.goal):null;
  const duelMove=!!brainGoal&&len(e,brainGoal)>1.1&&e.brain.mode!=='hold-zone'&&(e.brain.mode!=='cover'||!canSee||g.time<e.brain.movingUntil);
  const flanking=e.lastSeen&&(e.role==='rusher'||e.id%3===0||e.hp<e.maxHp*(g.duel?.2:awareMap()?AWARENESS.retreatHp:.65)||!canSee)||duelMove&&e.brain.mode==='flank';
  const coveredPush=e.role==='rusher'&&e.lastSeen&&e.contactAge<3&&g.enemies.some(a=>a!==e&&a.hp>0&&len(a,e)<28&&(a.aim>0||a.burst>0));
  e.state=e.climbGoal?'climbing':duelMove?(e.brain.mode==='flee'?'fleeing-fire':e.brain.mode==='flank'?'flanking':e.brain.mode==='retreat'?'retreating':e.brain.mode==='zone'?'zone':'cover'):coveredPush?'pushing':flanking?'flanking':canSee?'hunting':'searching';
  const atTacticGoal=e.tacticGoal&&len(e,e.tacticGoal)<1.4;
  if(canSee&&!e.climbGoal&&(!flanking||awareMap()&&atTacticGoal)&&!duelMove&&distance<34&&Math.abs(e.y-p.y)<.5){
   if(e.decision<=0){e.strife=random(g)>.5?1:-1;e.decision=awareMap()?(g.difficulty==='veteran'?.4:g.difficulty==='recruit'?.8:.55)+random(g)*.7:.65+random(g)*1.2;}
   const desired=awareMap()?Math.max(6,profile.preferred-2):profile.preferred,away=distance<desired-(awareMap()?5:4)?(awareMap()?-.55:-1):distance>desired+3?(awareMap()?1:.7):0,n=Math.max(.1,distance);
   e.vx=((p.x-e.x)/n*away*(g.duel?4.6:awareMap()?3.2:2.7)+(p.z-e.z)/n*e.strife*(g.duel?(e.ads?1.5:3.0):awareMap()?(ROLE_STRAFE[e.role]??1.1)*1.25:1.6))*enemySpeedScale(e);e.vz=((p.z-e.z)/n*away*(g.duel?4.6:awareMap()?3.2:2.7)-(p.x-e.x)/n*e.strife*(g.duel?(e.ads?1.5:3.0):awareMap()?(ROLE_STRAFE[e.role]??1.1)*1.25:1.6))*enemySpeedScale(e);
  }else{
   if(!e.lastSeen&&e.patrolRoute?.length&&len(e,contact)<1.3){e.patrolWait=(e.patrolWait||0)+dt;e.yaw=(e.guardYaw??e.yaw)+Math.sin(g.time*.8+e.id*1.7)*(awareMap()?.95:0);if(e.patrolWait>(g.duel?.25:awareMap()?(g.difficulty==='veteran'?.2:.35):1.2)){e.patrolIndex=(e.patrolIndex+1)%e.patrolRoute.length;e.searchGoal={...e.patrolRoute[e.patrolIndex]};e.patrolWait=0;e.pathTimer=0;}else continue;}
   let goal=e.climbGoal||(duelMove?brainGoal:e.lastSeen?(e.tacticTime>0?e.tacticGoal:contact):e.searchGoal||contact);
   // Reaching an empty firing angle triggers a search of the last observed position.
   if(goal&&len(e,goal)<1&&!canSee)goal=contact;
   if(e.pathTimer<=0){e.path=findPath(e,goal||contact);e.pathTimer=e.climbGoal?.35:.75+random(g)*.5;}
   while(e.path.length&&len(e,e.path[0])<.22)e.path.shift();
   if(e.path.length){const n=e.path[0],d=Math.max(.01,len(e,n)),speed=((e.role==='rusher'?(coveredPush?5.35:4.9):e.role==='heavy'?2.65:e.role==='marksman'?3.0:3.7)+(awareMap()&&e.alert>=.55?.35:0)+(g.duel?2.0:0)+g.missionIndex*.12)*enemySpeedScale(e);e.vx=(n.x-e.x)/d*speed;e.vz=(n.z-e.z)/d*speed;
    // Unstick a climber wedged on a landing turn, screen wall or a queued
    // ally: if it barely moved for 1.2 s while pathing up, sidestep and
    // repath instead of grinding against the corner forever.
    if(e.climbGoal){
     if(!e.climbAnchor)e.climbAnchor={x:e.x,z:e.z};
     e.climbStuck=(e.climbStuck||0)+dt;
     if(e.climbStuck>=1.2){
      if(Math.hypot(e.x-e.climbAnchor.x,e.z-e.climbAnchor.z)<.35){
       e.unstickUntil=g.time+.45;e.unstickDir={x:-(n.z-e.z)/d*e.flank,z:(n.x-e.x)/d*e.flank};e.flank*=-1;e.pathTimer=0;
      }
      e.climbAnchor={x:e.x,z:e.z};e.climbStuck=0;
     }
     if(g.time<(e.unstickUntil||0)&&e.unstickDir){e.vx=e.unstickDir.x*3+(n.x-e.x)/d*1.5;e.vz=e.unstickDir.z*3+(n.z-e.z)/d*1.5;}
    }}
  }
  // Separation prevents a squad from standing inside one another at a corner.
  for(const ally of g.enemies){if(ally===e||ally.hp<=0)continue;const d=len(e,ally);if(d>.01&&d<.85){e.vx+=(e.x-ally.x)/d*(.85-d)*3;e.vz+=(e.z-ally.z)/d*(.85-d)*3;}}
  const oldX=e.x,oldZ=e.z;moveBody(e,e.vx*dt,e.vz*dt,.36);e.y=supportHeight(e.x,e.z);e.vx=(e.x-oldX)/dt;e.vz=(e.z-oldZ)/dt;
  e.stepTravel=(e.stepTravel||0)+Math.hypot(e.x-oldX,e.z-oldZ);if(e.stepTravel>=1.55){e.stepTravel%=1.55;if(!isSilent(e.ability))g.events.push({type:'enemyStep',x:e.x,y:e.y+.12,z:e.z,surface:surfaceFor(MAP.id,e.y),gait:gaitFor({speed:Math.hypot(e.vx||0,e.vz||0),crouching:(e.stance||0)>.6}),heavy:e.role==='heavy'});}
  const separation=len(e,p);if(separation<.85&&separation>.001)moveBody(e,(e.x-p.x)/separation*(.85-separation),(e.z-p.z)/separation*(.85-separation),.36);
 }
}

// ---- Duel (Phase 1): 1v1 rounds vs one AI on Green Hollow ----
function resetDuelRound(g){
 const d=g.duel,p=g.player,spawns=duelSpawns(d.round),kit=kitForCharacter(DUEL_KIT,d.character);
 d.ability=createAbilityState(d.character);d.reveal=null;p.character=d.character;p.modelCharacter=d.character;g.traps=[];p.slowLeft=0;p.maxHp=characterHp(d.character);
 Object.assign(p,{x:spawns.you.x,z:spawns.you.z,y:floorHeight(spawns.you.x,spawns.you.z),yaw:spawns.you.yaw,pitch:0,vx:0,vz:0,vy:0,hp:characterHp(d.character),medkits:0,smokes:kit.smoke,frags:kit.frag,molotovs:kit.molotov,throwCooldown:0,reload:0,reloadTotal:0,reloadShells:0,healing:0,fire:0,switching:0,lean:0,peek:0,dash:0,dashCooldown:0,eye:RULES.eye,grounded:true,damageAgo:99,shotChain:0,lastShotAt:-99,extendedMags:false,weapon:d.primary});
 for(const w of WEAPONS)p.inventory[w.id]=(w.id===d.primary||w.id==='sidearm')?{ammo:w.magazine,reserve:w.magazine*4}:{ammo:0,reserve:0};p.inventory.knife={ammo:0,reserve:0};p.knifeCooldown=0;p.knifeSwing=0;
 g.enemies=[];g.pickups=[];g.smokes=[];g.grenades=[];g.fires=[];g.supplies=[];g.barrels=[];
 d.timer=0;d.zoneOpen=false;d.holdYou=0;d.holdAi=0;g.triggerHeld=false;g.triggerQueued=false;
}
function spawnDuelEnemy(g){
 const d=g.duel,spawns=duelSpawns(d.round),profile=duelWeaponProfile(d.primary);
 const e={id:++g.serial,x:spawns.ai.x,y:floorHeight(spawns.ai.x,spawns.ai.z),z:spawns.ai.z,eye:1.62,hp:characterHp(d.aiCharacter),maxHp:characterHp(d.aiCharacter),slowLeft:0,yaw:spawns.ai.yaw,vx:0,vz:0,state:'searching',duelOpponent:true,role:profile.role,profile,alert:0,aim:0,ads:false,peek:0,cooldown:.15,deploy:0,burst:0,shotTimer:0,strife:1,lastAttackAt:-1,fireReady:false,decision:.3,path:[],pathTimer:0,flank:1,hit:0,deadFor:0};
 // Honest AI: no knowledge of the player at round start. It actively
 // searches likely spots (hill, house, centre, ditches) and never idles.
 const points=duelSearchPoints(),shift=(d.round*3)%points.length;
 const route=[...points.slice(shift),...points.slice(0,shift)];
 Object.assign(e,{character:d.aiCharacter,ability:createAbilityState(d.aiCharacter),kit:kitForCharacter(DUEL_KIT,d.aiCharacter),utilityAt:2.5,brain:{watch:{anchor:null,time:0},mode:'search',goal:null,waypoints:[],side:d.round%2?1:-1,decideAt:0,movingUntil:0,coverUntil:0,atCover:false,suppressedUntil:0,lastHp:characterHp(d.aiCharacter),lane:null},lastSeen:null,contactAge:99,radio:0,tacticTime:0,tacticGoal:null,searchGoal:{...route[0]},patrolRoute:route,patrolIndex:0,patrolWait:0,reposition:0,stepTravel:0,roundsFired:0,reloadTime:0,stagger:0,staggerCooldown:0,stance:0,aimPitch:0,reloadTotal:0});
 g.enemies.push(e);return e;
}
export function startDuel(g,primary='rifle',character='operator',aiCharacter=null){
 if(g.mapId!=='duel')return false;
 g.practice=false;g.phase='active';g.missionIndex=0;g.missionKills=0;g.missionSpawned=0;g.missionTime=0;g.results=[];g.events=[];g.nextAttackAt=g.time;
 // AI character: random among all five each match, same ability
 // numbers and kit costs as the player would get for that character.
 g.duel=createDuel(primary,character,aiCharacter??randomCharacter(random(g)));
 for(const key of Object.keys(g.stats))g.stats[key]=0;
 resetDuelRound(g);
 g.events.push({type:'duelKit',round:g.duel.round});
 return true;
}
// Character pick happens before the match (first kit screen); once round
// 1 starts the pick is locked for the whole match, both sides alike.
export function chooseDuelCharacter(g,id){
 const d=g.duel;if(!d||d.state!=='kit'||d.characterLocked||g.classic)return false;
 d.character=cleanCharacter(id);
 resetDuelRound(g);
 g.events.push({type:'duelCharacter',character:d.character,aiCharacter:d.aiCharacter});
 return true;
}
export function chooseDuelPrimary(g,id){
 const d=g.duel;if(!d||d.state!=='kit')return false;
 if(!WEAPONS.some(w=>w.id===id&&id!=='sidearm'))return false;
 d.primary=id;d.characterLocked=true;resetDuelRound(g);spawnDuelEnemy(g);
 d.state='countdown';d.countdown=DUEL.countdown;
 g.events.push({type:'duelRound',round:d.round,primary:id,character:d.character,aiCharacter:d.aiCharacter});
 return true;
}
// ---- Characters (steps 3-5): abilities in Duel and squad modes ----
// A ping finds opponents only inside 20 m and never through active
// silent steps; markers are 2 s snapshots. The cost is symmetric: the
// other side learns the pinger's exact position at the ping moment
// (enemies store it as lastSeen, the player gets the same 2 s radar
// marker), however far away they are. Nothing beyond that moment is
// revealed. In squad modes a player ping marks every enemy in range
// and every living enemy learns the pinger's snapshot; an AI ping
// teaches only the pinger, and marks the pinger for the player.
function resolvePing(g,by,enemy=null){
 const p=g.player;
 if(by==='you'){
  const targets=g.enemies.filter(e=>e.hp>0);
  const found=pingReveal(p,targets.map(e=>({x:e.x,z:e.z,silent:isSilent(e.ability)})));
  if(g.duel)g.duel.reveal=found[0]?{x:found[0].x,z:found[0].z,left:CHARACTERS.wren.revealSeconds}:null;
  else if(g.char)g.char.reveals=found.map(f=>({x:f.x,z:f.z,left:CHARACTERS.wren.revealSeconds}));
  for(const e of targets){e.lastSeen={x:p.x,z:p.z};e.contactAge=0;e.alert=Math.max(e.alert,.55);}
  g.events.push({type:'abilityPing',by,found:found.length>0,count:found.length,x:p.x,z:p.z});
  return found.length>0;
 }
 const e=enemy||g.enemies[0];if(!e)return false;
 const found=pingReveal(e,[{x:p.x,z:p.z,silent:isSilent(playerAbilityState(g))}])[0];
 if(found){e.lastSeen={x:p.x,z:p.z};e.contactAge=0;e.alert=Math.max(e.alert,.55);}
 if(g.duel)g.duel.reveal={x:e.x,z:e.z,left:CHARACTERS.wren.revealSeconds};
 else if(g.char)g.char.reveals=[...(g.char.reveals||[]),{x:e.x,z:e.z,left:CHARACTERS.wren.revealSeconds}].slice(-12);
 g.events.push({type:'abilityPing',by,found:!!found,x:e.x,z:e.z});
 return !!found;
}
// VOLT trap: one live trap per owner, laid 1.4 m ahead. It only
// triggers on the opposing side; the owner (and, for an AI trap, its
// allies) can stand on it safely.
function placeTrap(g,owner,by){
 const fx=-Math.sin(owner.yaw||0),fz=-Math.cos(owner.yaw||0);
 const x=clamp(owner.x+fx*1.4,ARENA.x0+.4,ARENA.x1-.4),z=clamp(owner.z+fz*1.4,ARENA.z0+.4,ARENA.z1-.4);
 const ownerId=by==='you'?'you':owner.id;
 g.traps=(g.traps||[]).filter(t=>t.ownerId!==ownerId);
 const trap={id:++g.serial,by,ownerId,x,y:floorHeight(x,z),z};
 g.traps.push(trap);
 g.events.push({type:'abilityTrap',by,x,y:trap.y+.2,z});
 return trap;
}
function updateTraps(g){
 if(!g.traps?.length||(!g.duel&&!g.char))return;
 const p=g.player,v=CHARACTERS.volt;
 for(const trap of [...g.traps]){
  const victim=trap.by==='you'
   ?g.enemies.find(e=>e.hp>0&&Math.hypot(e.x-trap.x,e.z-trap.z)<=v.trapRadius&&Math.abs((e.y||0)-trap.y)<1.2)
   :(p.hp>0&&Math.hypot(p.x-trap.x,p.z-trap.z)<=v.trapRadius&&Math.abs((p.y||0)-trap.y)<1.2?p:null);
  if(!victim)continue;
  g.traps=g.traps.filter(t=>t!==trap);
  const damage=electricDamage(v.trapDamage,trap.by==='you'?victim.character:playerCharacterId(g));
  victim.slowLeft=v.trapSlowSeconds;
  g.events.push({type:'trapTriggered',by:trap.by,damage:Math.round(damage),x:trap.x,y:trap.y+.3,z:trap.z});
  if(trap.by==='you'){victim.hp-=damage;victim.hit=.25;victim.alert=1;victim.lastSeen={x:p.x,z:p.z};victim.contactAge=0;if(victim.hp<=0)kill(g,victim,false);}
  else damagePlayer(g,damage,trap,{kind:'trap'});
 }
}
export function useAbility(g){
 const p=g.player;if(p.hp<=0)return false;
 let state,character;
 if(g.duel){if(g.duel.state!=='fighting')return false;state=g.duel.ability;character=g.duel.character;}
 else if(g.char){if(g.phase!=='active'||!canFight(g))return false;state=g.char.ability;character=g.char.id;}
 else return false;
 // VOLT on Substation remote-triggers the grid; with no breaker or
 // idle floor zone inside 15 m the press is free (no cooldown spent).
 // Everywhere else VOLT lays the shock trap instead.
 if(character==='volt'&&g.liveGrid){
  if(!voltRemoteTarget(g.liveGrid,p,CHARACTERS.volt.remoteRange)){
   g.events.push({type:'notice',message:'VOLT · NO BREAKER OR FLOOR ZONE WITHIN 15M'});return false;}
  if(tryUseAbility(state)!=='volt')return false;
  const event=voltRemoteTrigger(g.liveGrid,p,'player',CHARACTERS.volt.remoteRange);
  if(event)g.events.push(event);
  g.events.push({type:'abilityVolt',by:'you',x:p.x,z:p.z});
  return 'volt';
 }
 const kind=tryUseAbility(state);
 if(!kind)return false;
 if(kind==='ping')resolvePing(g,'you');
 else if(kind==='silent')g.events.push({type:'abilitySilent',by:'you',x:p.x,z:p.z});
 else if(kind==='volt')placeTrap(g,p,'you');
 else if(kind==='shield')g.events.push({type:'abilityShield',by:'you',x:p.x,z:p.z});
 return kind;
}
function aiUseAbility(g,e,kind){
 if(e.hp<=0||!e.ability)return false;
 if(g.duel){if(g.duel.state!=='fighting')return false;}
 else if(!g.char)return false;
 // AI VOLT on Substation remote-triggers the grid when a breaker or
 // idle floor zone is inside 15 m; with nothing in range it lays the
 // shock trap instead, so the ability is never wasted blind.
 if(kind==='volt'&&g.liveGrid&&voltRemoteTarget(g.liveGrid,e,CHARACTERS.volt.remoteRange)){
  if(tryUseAbility(e.ability)!=='volt')return false;
  const event=voltRemoteTrigger(g.liveGrid,e,'ai',CHARACTERS.volt.remoteRange);
  if(event)g.events.push(event);
  g.events.push({type:'abilityVolt',by:'ai',x:e.x,z:e.z});
  return 'volt';
 }
 if(tryUseAbility(e.ability)!==kind)return false;
 if(kind==='ping')resolvePing(g,'ai',e);
 else if(kind==='silent')g.events.push({type:'abilitySilent',by:'ai',x:e.x,z:e.z});
 else if(kind==='volt')placeTrap(g,e,'ai');
 else if(kind==='shield')g.events.push({type:'abilityShield',by:'ai',x:e.x,z:e.z});
 return kind;
}
// Squad AI ability use (step 5): same knowledge limits and cooldowns
// as Duel. The decision only sees seen/heard knowledge (canSee,
// lastSeen age/distance), the enemy's own state mapped to a tactic,
// its age since spawn (no spawn-instant ping/trap), HP and recent
// damage. The Frontline zone position is public knowledge, like the
// Duel centre zone. Throttled per enemy so a squad never fires every
// ability on the same tick.
function squadAbilityStep(g,e,canSee){
 if(!g.char||!e.ability||e.character==='operator')return;
 if(e.hp<(e.abilityHp??e.hp)-.01)e.suppressedUntil=g.time+2.5;
 e.abilityHp=e.hp;
 if(g.time<(e.abilityAt||0))return;
 e.abilityAt=g.time+.5+(e.id%4)*.13;
 const zone=g.frontline&&!g.frontline.wave?g.frontline.zone:null;
 const mode=e.state==='flanking'||e.state==='pushing'?'flank'
  :e.state==='retreating'||e.state==='fleeing-fire'?'retreat'
  :zone&&e.lastSeen&&len(e,zone)<zone.radius+2?'zone'
  :e.lastSeen?'cover':'search';
 const kind=aiAbilityDecision({character:e.character,ready:(e.ability.cooldownLeft||0)<=0,
  canSee,contactAge:e.contactAge,roundTime:g.time-(e.spawnedAt||0),mode,
  lastSeenDistance:e.lastSeen?len(e,e.lastSeen):null,zoneOpen:!!zone,
  hpFraction:e.hp/Math.max(1,e.maxHp),underFire:g.time<(e.suppressedUntil||0),
  inZone:!!zone&&len(e,zone)<zone.radius});
 if(kind)aiUseAbility(g,e,kind);
}
function endDuelRound(g,winner,reason){
 const d=g.duel;if(d.state!=='fighting')return;
 const outcome=duelApplyRound(d,winner,reason);
 g.triggerHeld=false;g.triggerQueued=false;
 if(outcome==='match'){d.state='complete';g.events.push({type:'duelComplete',result:d.result});}
 else{d.state='roundEnd';d.pause=DUEL.roundEndPause;g.events.push({type:'duelRoundEnd',winner,reason,scoreYou:d.scoreYou,scoreAi:d.scoreAi,round:d.lastRound.round});}
}
function updateDuel(g,dt,updateEnemies){
 const d=g.duel;if(!d||d.state==='complete')return;
 if(d.state==='kit')return;
 if(d.state==='roundEnd'){
  d.pause-=dt;
  if(d.pause<=0){d.state='kit';resetDuelRound(g);g.events.push({type:'duelKit',round:d.round});}
  return;
 }
 if(d.state==='countdown'){
  d.countdown-=dt;
  if(d.countdown<=0){d.state='fighting';d.timer=0;g.events.push({type:'duelFight',round:d.round});}
  return;
 }
 // fighting
 d.timer+=dt;
 tickAbility(d.ability,dt);
 if(d.reveal){d.reveal.left-=dt;if(d.reveal.left<=0)d.reveal=null;}
 if(!d.zoneOpen&&d.timer>=DUEL.zoneAt){d.zoneOpen=true;g.events.push({type:'duelZoneOpen'});}
 const e=g.enemies[0];
 if(e&&e.hp>0&&d.zoneOpen&&(!e.lastSeen||e.contactAge>6)){
  // No fresh contact: head for the centre zone and hold it.
  e.lastSeen=null;e.searchGoal={x:0,z:0};e.patrolRoute=[{x:0,z:0}];e.patrolIndex=0;
 }
 updateEnemies(g,dt);
 const death=duelDeathWinner(g.player.hp,e?e.hp:0);
 if(death){endDuelRound(g,death,death==='draw'?'simultaneous':'elimination');return;}
 if(d.zoneOpen){
  const winner=duelZoneStep(d,duelInZone(g.player),!!e&&e.hp>0&&duelInZone(e),dt);
  if(winner){endDuelRound(g,winner,'zone');return;}
 }
 if(d.timer>=DUEL.roundCap)endDuelRound(g,duelCapWinner(g.player.hp,e?e.hp:0),'cap');
}
function tick(g,input,dt){
 if(['won','lost','missionComplete','trainingComplete','frontlineComplete','storyComplete'].includes(g.phase))return;
 for(const smoke of g.smokes){smoke.life=Math.max(0,smoke.life-dt);smoke.age=(smoke.age??SMOKE.grow)+dt;}g.smokes=g.smokes.filter(s=>s.life>0);
 if(g.phase==='ready'){updatePlayer(g,{...input,shoot:false},dt);if(g.stats.distance-g.readyDistance>=1.5){g.phase='countdown';g.phaseTime=3;g.events.push({type:'ready'});}return;}
 if(g.phase==='countdown'){g.phaseTime=Math.max(0,g.phaseTime-dt);updatePlayer(g,{...input,shoot:false},dt);if(!g.phaseTime){g.phase='active';g.events.push({type:'fight',round:g.round});}return;}
 g.time+=dt;g.missionTime+=dt;
 if(g.duel){
  if(g.duel.state==='fighting'){updatePlayer(g,input,dt);updateGrenades(g,dt);updateFires(g,dt);updateTraps(g);}
  else if(g.duel.state==='countdown')updatePlayer(g,{...input,forward:0,strafe:0,shoot:false,jump:false,sprint:false},dt);
  updateDuel(g,dt,updateEnemies);return;
 }
 if(g.combat?.state!=='respawning')updatePlayer(g,input,dt);updateGrenades(g,dt);updateFires(g,dt);
 if(g.char){tickAbility(g.char.ability,dt);for(const r of g.char.reveals)r.left-=dt;g.char.reveals=g.char.reveals.filter(r=>r.left>0);updateTraps(g);}
 if(g.liveGrid){const goal=objectiveGoal(g);for(const event of updateLiveGrid(g.liveGrid,{player:g.player,input,dt,active:g.phase==='active'&&(!g.frontline||g.frontline.state==='fighting'),objectiveActive:!!goal&&objectiveInRange(g,goal),sight:point=>lineOfSight(eye(g.player),point),random:()=>random(g)}))g.events.push(event);
  // Electric floor hurts both sides equally.
  const fd=electricDamage(floorDamage(g.liveGrid,g.player,dt),playerCharacterId(g));if(fd>0)damagePlayer(g,fd,{x:g.player.x,z:g.player.z},{kind:'electric-floor'});
  for(const e of g.enemies){if(e.hp<=0)continue;const ed=electricDamage(floorDamage(g.liveGrid,e,dt),e.character);
   if(ed>0){e.hp-=ed;e.hit=.2;e.alert=Math.max(e.alert,.8);if(e.hp<=0)kill(g,e,false);}}}if(g.training){updateTraining(g,dt);return;}if(g.combat){updateCombatTraining(g,dt,spawnHostile,updateEnemies);return;}if(g.frontline){updateFrontline(g,dt,spawnHostile,updateEnemies,lineOfSight);return;}if(g.story){updateStory(g,input,dt,spawnHostile,updateEnemies,lineOfSight);return;}if(g.phase!=='active')return;updateEnemies(g,dt);if(g.phase!=='active')return;updateObjectives(g,input,dt,lineOfSight);if(finishMission(g))return;
 if(!g.practice){g.enemies=g.enemies.filter(e=>e.hp>0||e.deadFor<5);g.reinforcementTime-=dt;const m=currentMission(g);if(g.reinforcementTime<=0&&g.enemies.filter(e=>e.hp>0).length<m.cap&&g.missionSpawned<m.target){spawnHostile(g);g.reinforcementTime=2.3-g.missionIndex*.25;}}
}
export function step(g,input={},delta=1/60){let left=Math.min(.1,Math.max(0,delta));while(left>1e-8){const dt=Math.min(left,1/120);tick(g,input,dt);left-=dt;}}
