// Characters (Live Grid step 3): Duel is the first mode with characters.
// Operator is the current player with no ability. WREN trades information
// both ways with a sonar ping; HUSH trades its smoke grenade for silent
// steps. Pure rules only: no THREE, no DOM. The engine owns events, AI
// knowledge (lastSeen) and movement; game.js/duel-ui own the HUD.
//
// The Duel AI gets its own character, drawn at random from the same
// three each match and revealed when round 1 starts (showing it on the
// pick screen would hand the player a free counter-pick). Its ability,
// cooldown and kit cost are exactly the player's numbers for that
// character. Story and every other mode never read this file, so they
// are unchanged.
export const CHARACTERS=Object.freeze({
 operator:Object.freeze({id:'operator',name:'OPERATOR',ability:null,cooldown:0,
  tag:'No ability. The current kit, unchanged.',
  detail:'Primary, P-9, frag, smoke, molotov.'}),
 wren:Object.freeze({id:'wren',name:'WREN',ability:'ping',abilityName:'SONAR PING',cooldown:25,
  pingRange:20,revealSeconds:2,
  tag:'Sonar ping: enemies within 20 m marked for 2 s.',
  detail:'The ping also reveals your position to the enemy. 25 s cooldown.'}),
 hush:Object.freeze({id:'hush',name:'HUSH',ability:'silent',abilityName:'SILENT STEPS',cooldown:20,
  silentSeconds:4,
  tag:'Silent steps for 4 s. No smoke grenade.',
  detail:'Footsteps make no sound and a WREN ping misses you while active. 20 s cooldown.'})
});
export const CHARACTER_IDS=Object.freeze(Object.keys(CHARACTERS));
export const cleanCharacter=id=>CHARACTERS[id]?id:'operator';
// AI character draw: uniform over Operator/WREN/HUSH from a [0,1) roll.
export const randomCharacter=roll=>CHARACTER_IDS[Math.min(2,Math.max(0,Math.floor((Number(roll)||0)*3)))];

export function createAbilityState(character){
 return {character:cleanCharacter(character),cooldownLeft:0,silentLeft:0};
}
export const abilityOf=state=>CHARACTERS[cleanCharacter(state?.character)].ability;
export const abilityReady=state=>!!abilityOf(state)&&(state.cooldownLeft||0)<=0;
export const isSilent=state=>(state?.silentLeft||0)>0;
export function tickAbility(state,dt){
 if(!state)return state;
 state.cooldownLeft=Math.max(0,(state.cooldownLeft||0)-dt);
 state.silentLeft=Math.max(0,(state.silentLeft||0)-dt);
 return state;
}
// Fire the ability if it exists and the cooldown is done. Returns the
// ability kind ('ping' | 'silent') or null (Operator / still cooling).
export function tryUseAbility(state){
 if(!state||!abilityReady(state))return null;
 const c=CHARACTERS[state.character];
 state.cooldownLeft=c.cooldown;
 if(c.ability==='silent')state.silentLeft=c.silentSeconds;
 return c.ability;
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
export function aiAbilityDecision({character,ready=false,canSee=false,contactAge=99,roundTime=0,mode='search',lastSeenDistance=null,zoneOpen=false}={}){
 const id=cleanCharacter(character);
 if(!ready||canSee||id==='operator')return null;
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
