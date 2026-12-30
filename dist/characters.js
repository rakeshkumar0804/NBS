// Characters (Live Grid steps 3-4): Duel is the first mode with
// characters. Operator is the current player with no ability. WREN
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
// for that character. Story and every other mode never read this
// file, so they are unchanged.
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
export const cleanCharacter=id=>CHARACTERS[id]?id:'operator';
// AI character draw: uniform over all five from a [0,1) roll.
export const randomCharacter=roll=>CHARACTER_IDS[Math.min(CHARACTER_IDS.length-1,Math.max(0,Math.floor((Number(roll)||0)*CHARACTER_IDS.length)))];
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
