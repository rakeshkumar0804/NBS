// Medkit ring around the crosshair: pure state so progress, seconds and
// the drawn arc can never disagree with the heal timer.
export const HEAL_RING_RADIUS=26;
export const HEAL_RING_CIRCUMFERENCE=2*Math.PI*HEAL_RING_RADIUS;
const clamp01=v=>Math.min(1,Math.max(0,v));
export function healRingState(healing,total){
 const left=Math.max(0,Number(healing)||0),span=Math.max(.01,Number(total)||0);
 const progress=left>0?clamp01(1-left/span):0;
 return{visible:left>0,progress,secondsText:left.toFixed(1),
  dashOffset:HEAL_RING_CIRCUMFERENCE*(1-progress)};
}
export function healRingFlashState(kind,lastProgress){
 const progress=kind==='complete'?1:clamp01(Number(lastProgress)||0);
 return{visible:true,kind,progress,symbol:kind==='complete'?'\u2713':'\u2715',
  dashOffset:HEAL_RING_CIRCUMFERENCE*(1-progress)};
}
