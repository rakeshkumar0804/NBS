// Damage tuning is shared by combat and tests; range practice keeps its scoring rules.
export const FRAG=Object.freeze({radius:10,innerRadius:2.75,peakDamage:260,edgeDamage:12,selfPeak:100});
export function fragDamage(distance,self=false){
 if(!Number.isFinite(distance)||distance>=FRAG.radius)return 0;
 const peak=self?FRAG.selfPeak:FRAG.peakDamage;
 if(distance<=FRAG.innerRadius)return peak;
 const t=(distance-FRAG.innerRadius)/(FRAG.radius-FRAG.innerRadius);
 return Math.round(FRAG.edgeDamage+(peak-FRAG.edgeDamage)*(1-t)**1.25);
}
// Boom mix: sharp crack near, low rumble far, walls muffle hard. Gain
// falls with distance so a far blast never sounds like a close one.
export function blastMix(distance,occluded=false){
 const d=Math.max(0,Number.isFinite(distance)?distance:0);
 return{
  gain:(occluded?.30:1)/(1+Math.max(0,d-2)*.11),
  frequency:occluded?650:Math.max(850,9500-d*230),
  crack:occluded?0:Math.max(0,1-d/16),
  rumble:Math.min(1,9/(d+4))*(occluded?.8:1),
  earRing:d<7&&!occluded
 };
}
// Camera shake from a blast: strong close, nothing past 20m, walls cut
// it to a third, reduced motion turns it off entirely.
export function blastShake(distance,occluded=false,reducedMotion=false){
 if(reducedMotion)return 0;
 const d=Math.max(0,Number.isFinite(distance)?distance:0);
 if(d>=20)return 0;
 return .052*Math.pow(1-d/20,1.6)*(occluded?.35:1);
}
