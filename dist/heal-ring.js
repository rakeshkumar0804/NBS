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
// Interrupted heal: red ring, exact word under the crosshair, medkit
// kept (consumed only on completion in the engine). One label, no reason
// variants, so the player reads the same word whatever cancelled it.
export const HEAL_INTERRUPTED_TEXT='Interrupted';
export const HEAL_INTERRUPTED_SECONDS=.8;
export function healRingFlashState(kind,lastProgress){
 const progress=kind==='complete'?1:clamp01(Number(lastProgress)||0);
 return{visible:true,kind,progress,symbol:kind==='complete'?'\u2713':'\u2715',
  label:kind==='interrupted'?HEAL_INTERRUPTED_TEXT:'',
  seconds:kind==='interrupted'?HEAL_INTERRUPTED_SECONDS:.45,
  dashOffset:HEAL_RING_CIRCUMFERENCE*(1-progress)};
}

// Health-bar ghost: the HP a running medkit will restore, shown faint
// ahead of the solid bar. Pure so preview, cap and fill cannot disagree
// with the heal mechanic (HP lands at completion, ghost previews it).
export function healGhostState(hp,maxHp,healing,healAmount){
 const max=Math.max(1,Number(maxHp)||100),cur=Math.min(max,Math.max(0,Number(hp)||0));
 const ghostHp=healing>0?Math.min(Math.max(0,Number(healAmount)||0),max-cur):0;
 return{visible:ghostHp>0,solidPct:cur/max*100,ghostLeftPct:cur/max*100,
  ghostWidthPct:ghostHp/max*100,ghostHp,targetHp:cur+ghostHp};
}
// Completion fill: solid bar sweeps from the pre-heal HP into the ghost
// over ~0.5s with a green pulse peaking mid-fill. Reduced motion: the
// bar is simply at the healed value, no pulse, no sweep.
export const HEAL_FILL_SECONDS=.5;
export function healFillState(fromHp,toHp,maxHp,elapsed,reducedMotion=false){
 const max=Math.max(1,Number(maxHp)||100);
 const from=Math.min(max,Math.max(0,Number(fromHp)||0)),to=Math.min(max,Math.max(from,Number(toHp)||0));
 if(reducedMotion||!(elapsed>=0)||elapsed>=HEAL_FILL_SECONDS)
  return{active:false,solidPct:to/max*100,ghostLeftPct:to/max*100,ghostWidthPct:0,pulse:0,displayHp:to};
 const t=clamp01(elapsed/HEAL_FILL_SECONDS),ease=1-Math.pow(1-t,3);
 const shown=from+(to-from)*ease;
 return{active:true,solidPct:shown/max*100,ghostLeftPct:shown/max*100,
  ghostWidthPct:(to-shown)/max*100,pulse:Math.sin(Math.PI*t),displayHp:shown};
}

// Heal sounds + enemy hearing: soft kit-open, quiet loop pulses under
// footsteps, soft done, abrupt interrupt. Nearby enemies hear the kit
// (9 m clear, 45% through walls) and investigate a 2 m-rounded spot —
// never exact tracking. HUSH silence is footsteps only, healing is audible.
export const HEAL_SOUND=Object.freeze({loopEvery:.65,loopVolume:.045,startVolume:.11,doneVolume:.09,hearRadius:9,wallFactor:.45});
export function healHearingRadius(occluded=false){return HEAL_SOUND.hearRadius*(occluded?HEAL_SOUND.wallFactor:1);}
export function healLoopDue(healing,now,nextAt){return healing>0&&now>=nextAt;}

// Phone layout: ring centred on the crosshair, sized by the smaller
// screen side so it shrinks on small phones and never reaches the
// thumb buttons. CSS mirrors this with min(74px,19vmin).
export function healRingLayout(width,height){
 const w=Math.max(1,Number(width)||0),h=Math.max(1,Number(height)||0);
 const size=Math.min(74,Math.max(52,Math.min(w,h)*.19));
 return{size,left:w/2-size/2,top:h/2-size/2,
  interruptedTop:h/2+size/2+7,interruptedHeight:16,
  interruptedDx:h<=340?-22:0}; // small phones: word shifts left, clear of HEAL
}
// Tap HEAL again to cancel, but a tap bounce right after starting must
// not cancel the heal the player just asked for.
export const HEAL_TAP_DEBOUNCE_SECONDS=.25;
export function healTapAction(healing,secondsSinceStart){
 if(!(healing>0))return'start';
 return (Number(secondsSinceStart)||0)<HEAL_TAP_DEBOUNCE_SECONDS?'ignore':'cancel';
}
