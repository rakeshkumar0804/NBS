// Duel mode rules (Phase 1): 1v1 against one AI on Green Hollow.
// Pure round logic lives here so it is testable without the engine;
// engine.js wires it to the simulation (spawn, reset, AI, HUD events).
import {WEAPONS,weaponById} from './operations.js?v=36.2';
import {DUEL_SPAWNS,DUEL_ZONE,DUEL_SEARCH} from './world-duel.js?v=36.2';

export const DUEL=Object.freeze({
 winRounds:5,roundCap:120,zoneAt:60,zoneHold:5,zoneRadius:DUEL_ZONE.radius,
 countdown:3,roundEndPause:3,hp:100
});
export const DUEL_PRIMARIES=WEAPONS.filter(w=>w.id!=='sidearm').map(w=>w.id);

// The AI gets the same primary the player picks, with the weapon's real
// behaviour: fire interval, magazine, reload time, pellet count and
// full-power range (falloff + minimum damage) all come straight from the
// player weapon data in operations.js. Damage is scaled by one uniform
// factor so relative damage between weapons stays true while a single
// AI burst cannot melt 100 HP in one frame; Rakesh asked for an opponent
// stronger than him, so the scale is elite (.55) and difficulty
// then multiplies damage/reaction/aim as in every other mode.
export const DUEL_DAMAGE_SCALE=.55;
const ROLE_BY_WEAPON={rifle:'rifleman',smg:'rusher',shotgun:'breacher',marksman:'marksman',lmg:'heavy',sidearm:'rifleman'};
const BURST_BY_WEAPON={rifle:6,smg:10,shotgun:1,marksman:1,lmg:12,sidearm:4};
const PREFERRED_BY_WEAPON={rifle:11,smg:7,shotgun:6,marksman:20,lmg:12,sidearm:9};
export function duelWeaponProfile(weaponId){
 const w=weaponById(weaponId);
 return{
  name:'DUELIST',weapon:w.id,gun:w.name,role:ROLE_BY_WEAPON[w.id]||'rifleman',
  damage:w.damage*DUEL_DAMAGE_SCALE,headDamage:w.headDamage*DUEL_DAMAGE_SCALE,
  pellets:w.pellets,interval:w.interval,magazine:w.magazine,reload:w.reload,
  falloff:w.falloff,minDamage:w.minDamage,range:Math.max(34,Math.min(128,w.falloff+28)),
  burst:BURST_BY_WEAPON[w.id]||3,windup:w.id==='marksman'?.2:w.id==='shotgun'?.18:.14,
  recovery:w.id==='marksman'?.3:w.mode==='SEMI'?.28:.42,accuracy:w.id==='marksman'?.16:w.id==='shotgun'?.55:w.id==='smg'?.45:w.id==='lmg'?.38:.38,
  adsRange:w.id==='marksman'?12:w.id==='shotgun'?7:w.id==='smg'?8:10,adsAccuracy:.5,scopeZoom:w.zoom,
  preferred:PREFERRED_BY_WEAPON[w.id]||12,muzzle:.8,
  jacket:'#5c6e46',trousers:'#3d4438',armour:'#2f362c',accent:'#d8e6a0'
 };
}

export function createDuel(primary='rifle'){
 return{
  state:'kit',round:1,scoreYou:0,scoreAi:0,draws:0,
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
   brief:'First to 5 rounds. Same kit both sides.',intel:'No medkits, no regen. At 60s the centre zone opens.',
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
