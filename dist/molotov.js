// Molotov tuning shared by combat, view and tests. One radius function
// drives BOTH the drawn pool and the damage check, so what burns on
// screen is exactly what hurts: the pool spreads from a splash to the
// full radius, and shrinks back when smoke smothers it.
import {SMOKE,smokeVolume,smokeThick} from './smoke.js?v=43.6';
export const MOLOTOV=Object.freeze({radius:3.2,duration:6,centreDps:20,edgeDps:7,spreadSeconds:.8,startRadius:.7,extinguishSeconds:1,scorchSeconds:25});
const clamp01=n=>Math.max(0,Math.min(1,n));
const smooth=n=>{const t=clamp01(n);return t*t*(3-2*t);};
// Current pool radius for a fire {age,outAge}. No age (legacy/test
// shapes) means a fully spread pool.
export function molotovRadiusAt(fire={}){
 const age=fire.age??MOLOTOV.spreadSeconds;
 let radius=MOLOTOV.startRadius+(MOLOTOV.radius-MOLOTOV.startRadius)*smooth(age/MOLOTOV.spreadSeconds);
 if(fire.outAge>0)radius*=1-clamp01(fire.outAge/MOLOTOV.extinguishSeconds);
 return radius;
}
export function molotovDps(distance,radius=MOLOTOV.radius){
 if(!Number.isFinite(distance)||radius<=0||distance>=radius)return 0;
 const t=distance/radius;
 return MOLOTOV.edgeDps+(MOLOTOV.centreDps-MOLOTOV.edgeDps)*(1-t);
}
export const molotovDamage=(distance,dt,radius=MOLOTOV.radius)=>molotovDps(distance,radius)*Math.max(0,dt);
// Inside the drawn pool (same height band as before: decks burn, the
// floor below a deck pool does not).
export function molotovBurns(fire,point){
 return Math.hypot(point.x-fire.x,point.z-fire.z)<molotovRadiusAt(fire)&&Math.abs((point.y||0)-(fire.y||0))<1.7;
}
// A smoke cloud overlapping the burning area smothers the fire: the
// cloud centre within pool radius + 70% of the smoke radius, same
// height band. The pool then shrinks to nothing over extinguishSeconds.
export function molotovSmokeOut(fire,clouds){
 // Only a thick cloud smothers: a just-popped wisp or the thin fading
 // tail does not. Centre is the drifted drawn centre.
 return clouds.some(s=>{if(!smokeThick(s))return false;const v=smokeVolume(s);
  return Math.hypot(v.x-fire.x,v.z-fire.z)<molotovRadiusAt(fire)+v.radius*.7&&Math.abs((s.y||0)-(fire.y||0))<2.5;});
}
