// Reduced-motion flash guard: full-screen and blast flashes are the brightest
// strobes in the game, so the Reduce camera motion setting also caps them.
// Feedback stays readable (damage/heal/blast still show) at a fraction of the
// normal opacity/intensity instead of flashing at full strength.
const CAPS=Object.freeze({damage:.18,lowHp:.07,heal:.12,blast:.25,fire:.55,muzzle:.45,light:.35});
export function guardedFlash(kind,value,reducedMotion){
 const v=Number(value)||0;
 if(!reducedMotion)return v;
 const cap=CAPS[kind];
 return cap===undefined?v:Math.min(v,cap);
}
export function flashScale(kind,reducedMotion){
 if(!reducedMotion)return 1;
 const cap=CAPS[kind];
 return cap===undefined?1:cap;
}
