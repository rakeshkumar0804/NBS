// Original synthesized score state. Pure rules, no audio device needed:
// calm lobby, quiet match tension, louder only while combat is recent.
// Hard rule: music never covers footsteps. The music bus ceiling sits
// below a close enemy footstep, and audible enemy steps duck it further.
export const MUSIC_CEILING=.32; // music bus gain at slider 100%, combat, unducked
export const MUSIC_FACTORS={off:0,lobby:.45,match:.30,combat:1};
export const COMBAT_HOLD_SECONDS=6; // combat layer decays after this quiet gap
export const STEP_DUCK_FACTOR=.25; // music multiplier while an enemy step sounds
export const STEP_DUCK_SECONDS=.45;
export const GUN_DUCK_FACTOR=.3;
// Peak gain of a close enemy footstep on the effects bus (noise .18 at
// weight 1, before the effects slider) — the ceiling must stay under it
// once both sliders are at their defaults (.35 music / .8 effects).
export const FOOTSTEP_PEAK=.18;
export function musicGain({state='off',slider=0,ducked=false}={}){
 const s=Math.max(0,Math.min(1,Number(slider)||0));
 return MUSIC_CEILING*(MUSIC_FACTORS[state]??0)*s*(ducked?STEP_DUCK_FACTOR:1);
}
export class MusicDirector{
 constructor(){this.scene='off';this.combatUntil=-Infinity;this.duckUntil=-Infinity;this.state='off';}
 // scene: 'lobby' | 'match' | 'off'. Returns the audible state.
 setScene(scene,now=0){
  this.scene=['lobby','match'].includes(scene)?scene:'off';
  if(this.scene!=='match')this.combatUntil=-Infinity;
  return this.stateAt(now);
 }
 markCombat(now=0){if(this.scene==='match')this.combatUntil=Math.max(this.combatUntil,now+COMBAT_HOLD_SECONDS);return this.stateAt(now);}
 duckForStep(now=0){this.duckUntil=Math.max(this.duckUntil,now+STEP_DUCK_SECONDS);}
 stateAt(now=0){
  this.state=this.scene==='match'?(now<this.combatUntil?'combat':'match'):this.scene;
  return this.state;
 }
 duckedAt(now=0){return now<this.duckUntil;}
 gainAt(now=0,slider=0){return musicGain({state:this.stateAt(now),slider,ducked:this.duckedAt(now)});}
 // Seconds per scheduler step: lobby breathes slower than a match.
 stepSeconds(state=this.state){return state==='lobby'?60/72/2:60/96/4;}
}
