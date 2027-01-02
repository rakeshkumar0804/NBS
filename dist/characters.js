// Characters (Live Grid steps 3-5): Duel first, then (step 5) every
// squad mode that shares the engine — Missions (campaign) and Endless /
// Daily Challenge / Wave Defense (frontline). Story is deliberately
// excluded: no pick, Operator behaviour, enemies get no character.
// Training, Combat Academy and free-roam practice are excluded too.
// Operator is the current player with no ability. WREN
// trades information both ways with a sonar ping; HUSH trades its
// smoke grenade for silent steps; VOLT is fragile (80 HP) and either
// remote-triggers the Live Grid on Substation or lays a shock trap
// elsewhere; BRICK is slow, takes extra electric damage, and deploys
// a frontal shield. Pure rules only: no THREE, no DOM. The engine
// owns events, AI knowledge (lastSeen) and movement; game.js/duel-ui
// own the HUD.
//
// The Duel AI gets its own character, drawn at random from the same
// five each match and revealed when round 1 starts (showing it on the
// pick screen would hand the player a free counter-pick). Its ability,
// cooldown, HP, speed and kit cost are exactly the player's numbers
// for that character.
//
// Step 5 squad balance: a whole squad of ability users would overwhelm
// one player, so only a fraction of spawns draw a non-Operator
// character, at most AI_ABILITY_CAP of them are alive at once, no two
// living enemies share the same non-Operator character (mixed squad),
// and the Wave Defense juggernaut boss is always Operator (450 HP plus
// a 300 HP shield would be a wall, not a fight). Cooldowns, speed
// scale and electric scale are the player's numbers; enemy HP keeps
// its role value scaled by characterHp/100, so a VOLT heavy is 160 HP
// (fragile for its role) instead of collapsing every role to 80/100.
// The player pick is made in the lobby before the match, remembered in
// the existing settings (no new save key), and locked once the run
// starts; the next mission of a campaign chain keeps the same pick.
export const CHARACTERS=Object.freeze({
 operator:Object.freeze({id:'operator',name:'OPERATOR',ability:null,cooldown:0,hp:100,speedScale:1,electricScale:1,
  tag:'No ability. The current kit, unchanged.',
  detail:'Primary, P-9, frag, smoke, molotov.'}),
 wren:Object.freeze({id:'wren',name:'WREN',ability:'ping',abilityName:'SONAR PING',cooldown:25,hp:100,speedScale:1,electricScale:1,
  pingRange:20,revealSeconds:2,
  tag:'Sonar ping: enemies within 20 m marked for 2 s.',
  detail:'The ping also reveals your position to the enemy. 25 s cooldown.'}),
 hush:Object.freeze({id:'hush',name:'HUSH',ability:'silent',abilityName:'SILENT STEPS',cooldown:20,hp:100,speedScale:1,electricScale:1,
  silentSeconds:4,
  tag:'Silent steps for 4 s. No smoke grenade.',
  detail:'Footsteps make no sound and a WREN ping misses you while active. 20 s cooldown.'}),
 volt:Object.freeze({id:'volt',name:'VOLT',ability:'volt',abilityName:'SHOCK TRAP / GRID TRIGGER',cooldown:30,
  hp:80,speedScale:1,electricScale:1,remoteRange:15,trapDamage:25,trapSlowSeconds:1,trapSlowScale:.45,trapRadius:1.25,
  tag:'80 HP. Shock trap: 25 damage and 1 s slow.',
  detail:'On Substation, triggers a breaker or floor zone from 15 m instead. 30 s cooldown.'}),
 brick:Object.freeze({id:'brick',name:'BRICK',ability:'shield',abilityName:'FRONTAL SHIELD',cooldown:35,
  hp:100,speedScale:.9,electricScale:1.25,shieldHp:300,shieldSeconds:8,
  tag:'300 HP frontal shield for 8 s. 10% slower.',
  detail:'Takes 25% more electric damage. The shield only blocks shots from the front. 35 s cooldown.'})
});
export const CHARACTER_IDS=Object.freeze(Object.keys(CHARACTERS));
// One line on the pick card: ability and its cost together, so the
// trade is readable before the match, never discovered mid-fight.
export const CHARACTER_LINES=Object.freeze({
 operator:'No ability · full kit, no cost',
 wren:'Ping 20 m / 2 s · reveals you too · 25 s',
 hush:'Silent steps 4 s · no smoke · 20 s',
 volt:'Shock trap 25 + slow · 80 HP · 30 s',
 brick:'Shield 300 HP / 8 s · slow, +25% electric · 35 s'
});
export const characterLine=id=>CHARACTER_LINES[cleanCharacter(id)];
// Death cause: every damage path names itself, so a death never reads
// as random. Fall damage does not exist in NBS, so there is no fall
// cause to show.
export function deathCauseLabel(cause){
 if(!cause)return null;
 const who=cause.character&&cause.character!=='operator'?` (${CHARACTERS[cleanCharacter(cause.character)].name})`:'';
 switch(cause.kind){
  case 'enemy':return `Killed by ${cause.role?cause.role+' ':''}enemy fire${who}`;
  case 'enemy-frag':return 'Killed by an enemy frag grenade';
  case 'enemy-molotov':return 'Killed by enemy molotov fire';
  case 'own-frag':return 'Killed by your own frag grenade';
  case 'own-molotov':return 'Killed by your own molotov fire';
  case 'barrel':return 'Killed by an exploding barrel';
  case 'knife':return `Killed by a knife slash${who}`;
  case 'backstab':return `Backstabbed with a knife${who}`;
  case 'trap':return 'Killed by a VOLT shock trap (25 damage + slow)';
  case 'electric-floor':return 'Killed by the electric floor (15 damage/s)';
  default:return null;
 }
}
export const cleanCharacter=id=>CHARACTERS[id]?id:'operator';
// AI character draw: uniform over all five from a [0,1) roll.
export const randomCharacter=roll=>CHARACTER_IDS[Math.min(CHARACTER_IDS.length-1,Math.max(0,Math.floor((Number(roll)||0)*CHARACTER_IDS.length)))];
// Mode gating. runMode is the engine's mode string: 'frontline'
// covers Endless, Daily Challenge and Wave Defense (daily/wave are
// flags on it), 'duel' already had characters. 'campaign' (Missions)
// and 'story' are excluded on purpose — both play as Operator with
// 100 HP and no ability, player and AI alike — as are
// practice/training worlds (the engine passes those flags; they are
// not runModes). This one gate drives g.char, which in turn drives
// player HP/kit, AI character assignment, the ability HUD and P.
export const CHARACTER_RUN_MODES=Object.freeze(['frontline','duel']);
export function characterModeEligible(runMode,{practice=false,training=false,combatTraining=false,duelMap=false}={}){
 if(practice||training||combatTraining)return false;
 if(runMode==='duel')return !!duelMap;
 return runMode==='frontline';
}
// Squad AI assignment (step 5): 25% of spawns draw a non-Operator
// character (uniform among the four), capped at 2 ability enemies
// alive at once and never duplicating a living enemy's character, so
// the squad stays mixed and one player is not pinged/shielded/trapped
// by four enemies at once. (40% was tried first: the scripted
// Operator campaign bot died on Quarry mission 4, so the share came
// down to one in four — roughly one ability enemy in a typical squad,
// and the human player has an ability of their own.) The juggernaut
// boss is always Operator.
// `roll` is a [0,1) value the engine derives from a hash of the run
// seed and spawn serial, so assignment never consumes the gameplay
// RNG stream (Daily Challenge seeds stay stable in shape).
export const AI_ABILITY_SHARE=.25;
export const AI_ABILITY_CAP=2;
export function aiCharacterForSpawn({roll=0,role=null,aliveCharacters=[]}={}){
 if(role==='juggernaut')return 'operator';
 const alive=aliveCharacters.filter(id=>id&&id!=='operator');
 if(alive.length>=AI_ABILITY_CAP)return 'operator';
 const r=Math.min(.999999,Math.max(0,Number(roll)||0));
 if(r>=AI_ABILITY_SHARE)return 'operator';
 const pool=CHARACTER_IDS.slice(1);
 let pick=pool[Math.floor(r/AI_ABILITY_SHARE*pool.length)];
 // Mixed squad: if that character is already alive, take the next
 // one that is not (cap 2 of 4, so one always exists).
 for(let i=0;i<pool.length&&alive.includes(pick);i++)pick=pool[(pool.indexOf(pick)+1)%pool.length];
 return pick;
}
// Enemy HP in squad modes: role HP scaled by the character's HP
// fraction (VOLT 0.8, everyone else 1). Duel keeps flat character HP.
export const characterHpScale=id=>CHARACTERS[cleanCharacter(id)].hp/100;
export const characterHp=id=>CHARACTERS[cleanCharacter(id)].hp;
export const characterSpeedScale=id=>CHARACTERS[cleanCharacter(id)].speedScale;
// Electric damage (floor plates, shock traps): BRICK takes 25% more,
// every other character takes the printed number, both sides alike.
export const electricDamage=(amount,character)=>amount*CHARACTERS[cleanCharacter(character)].electricScale;

export function createAbilityState(character){
 return {character:cleanCharacter(character),cooldownLeft:0,silentLeft:0,shieldLeft:0,shieldHp:0};
}
export const abilityOf=state=>CHARACTERS[cleanCharacter(state?.character)].ability;
export const abilityReady=state=>!!abilityOf(state)&&(state.cooldownLeft||0)<=0;
export const isSilent=state=>(state?.silentLeft||0)>0;
export const shieldActive=state=>(state?.shieldLeft||0)>0&&(state?.shieldHp||0)>0;
export function tickAbility(state,dt){
 if(!state)return state;
 state.cooldownLeft=Math.max(0,(state.cooldownLeft||0)-dt);
 state.silentLeft=Math.max(0,(state.silentLeft||0)-dt);
 state.shieldLeft=Math.max(0,(state.shieldLeft||0)-dt);
 if(state.shieldLeft<=0)state.shieldHp=0;
 return state;
}
// Fire the ability if it exists and the cooldown is done. Returns the
// ability kind ('ping' | 'silent' | 'volt' | 'shield') or null
// (Operator / still cooling). VOLT's caller checks for a remote target
// first on Substation, so a press with nothing in 15 m costs nothing.
export function tryUseAbility(state){
 if(!state||!abilityReady(state))return null;
 const c=CHARACTERS[state.character];
 state.cooldownLeft=c.cooldown;
 if(c.ability==='silent')state.silentLeft=c.silentSeconds;
 if(c.ability==='shield'){state.shieldLeft=c.shieldSeconds;state.shieldHp=c.shieldHp;}
 return c.ability;
}
// BRICK shield geometry: a 2.3 m wide, 2.1 m tall plane 1.05 m in
// front of the owner, facing where the owner faces. Only shots that
// cross that plane inside its bounds are blocked; flank and rear
// shots pass, and the owner can still shoot out through it.
export const SHIELD=Object.freeze({width:2.3,height:2.1,front:1.05});
export function shieldHitDistance(state,owner,origin,dir){
 if(!shieldActive(state)||!owner||!origin||!dir)return null;
 const fx=-Math.sin(owner.yaw||0),fz=-Math.cos(owner.yaw||0);
 if((origin.x-owner.x)*fx+(origin.z-owner.z)*fz<=0)return null; // shooter behind the owner
 const cx=owner.x+fx*SHIELD.front,cz=owner.z+fz*SHIELD.front;
 const denom=dir.x*fx+dir.z*fz;
 if(Math.abs(denom)<1e-9)return null;
 const t=((cx-origin.x)*fx+(cz-origin.z)*fz)/denom;
 if(t<=0)return null;
 const px=origin.x+dir.x*t,pz=origin.z+dir.z*t,py=origin.y+dir.y*t;
 const side=(px-cx)*Math.cos(owner.yaw||0)-(pz-cz)*Math.sin(owner.yaw||0);
 if(Math.abs(side)>SHIELD.width/2)return null;
 if(py<(owner.y||0)||py>(owner.y||0)+SHIELD.height)return null;
 return t;
}
// Absorb bullet damage into the shield. Returns what the shield ate;
// overflow past 300 HP is lost with the shield (the shot that breaks
// it does not carry through), same both sides.
export function damageShield(state,amount){
 if(!shieldActive(state)||!(amount>0))return 0;
 const absorbed=Math.min(state.shieldHp,amount);
 state.shieldHp-=absorbed;
 if(state.shieldHp<=0){state.shieldHp=0;state.shieldLeft=0;}
 return absorbed;
}
// Who a ping finds: targets inside pingRange, except a HUSH whose silent
// steps are active. Returns snapshot positions (copies) — a ping marks
// where the target was at the ping moment, it does not track movement.
export function pingReveal(from,targets=[]){
 const range=CHARACTERS.wren.pingRange,found=[];
 for(const t of targets){
  if(!t||t.silent)continue;
  const distance=Math.hypot(t.x-from.x,t.z-from.z);
  if(distance<=range)found.push({x:t.x,z:t.z,distance});
 }
 return found;
}
// Silent steps zero the footstep hearing radius (landing thuds included:
// the steps are silent, not just quiet). Presence/vision are untouched.
export const hearingWithAbility=(baseRadius,state)=>isSilent(state)?0:baseRadius;
// Kit cost: HUSH carries no smoke grenade, both sides alike.
export function kitForCharacter(baseKit,character){
 const kit={...baseKit};
 if(cleanCharacter(character)==='hush')kit.smoke=0;
 return kit;
}
// Knowledge-limited AI ability use. Inputs are only what the AI can know:
// whether it currently sees the player, the age/distance of its last
// seen-or-heard position, its tactic mode and the round clock. It never
// receives the player's live position, so it cannot time a ping or a
// silent approach off hidden information.
//  WREN pings when contact is lost (or never made) and it is searching.
//  HUSH goes silent while closing on a known position or pushing the
//  open zone, never while already looking at the player.
//  VOLT lays its trap on a known approach (fresh contact, mid range,
//  repositioning) or on the open zone — never blind at spawn.
//  BRICK raises the shield when it can see the player and is hurt or
//  under fire, or while holding the open zone under fresh contact.
export function aiAbilityDecision({character,ready=false,canSee=false,contactAge=99,roundTime=0,mode='search',lastSeenDistance=null,zoneOpen=false,hpFraction=1,underFire=false,inZone=false}={}){
 const id=cleanCharacter(character);
 if(!ready||id==='operator')return null;
 if(id==='brick'){
  if(canSee&&(hpFraction<.75||underFire))return 'shield';
  if(zoneOpen&&inZone&&contactAge<5)return 'shield';
  return null;
 }
 if(canSee)return null;
 if(id==='volt'){
  if(roundTime<5)return null;          // no spawn-instant trap
  const known=lastSeenDistance!=null&&contactAge<10;
  if(known&&(mode==='flank'||mode==='cover'||mode==='retreat'||mode==='zone')&&lastSeenDistance>=7&&lastSeenDistance<=26)
   return 'volt';
  if(zoneOpen&&mode==='zone')return 'volt'; // zone position is public knowledge
  return null;
 }
 if(id==='wren'){
  if(roundTime<6)return null;          // no spawn-instant ping
  if(contactAge<5)return null;         // contact is still fresh: hunt, don't ping
  return 'ping';
 }
 // hush
 const known=lastSeenDistance!=null&&contactAge<14;
 if(known&&(mode==='flank'||mode==='cover'||mode==='zone')&&lastSeenDistance>=6&&lastSeenDistance<=24)
  return 'silent';
 if(zoneOpen&&mode==='zone')return 'silent'; // zone position is public knowledge
 return null;
}
