// Molotov tuning shared by combat and tests. Area denial, not instant kill:
// standing in the centre for the full burn is lethal, crossing it is not.
import {SMOKE} from './smoke.js?v=39.4';
export const MOLOTOV=Object.freeze({radius:3.2,duration:6,centreDps:20,edgeDps:7});
export function molotovDps(distance){
 if(!Number.isFinite(distance)||distance>=MOLOTOV.radius)return 0;
 const t=distance/MOLOTOV.radius;
 return MOLOTOV.edgeDps+(MOLOTOV.centreDps-MOLOTOV.edgeDps)*(1-t);
}
export const molotovDamage=(distance,dt)=>molotovDps(distance)*Math.max(0,dt);
// A smoke cloud overlapping the burning area smothers the fire.
export function molotovSmokeOut(fire,clouds){
 return clouds.some(s=>s.life>0&&Math.hypot(s.x-fire.x,s.z-fire.z)<MOLOTOV.radius+SMOKE.radius*.7&&Math.abs((s.y||0)-(fire.y||0))<2.5);
}
