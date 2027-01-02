// Reduced motion + fire quality budget (item 5).
// One place decides: OS preference is the default, a saved in-game
// toggle overrides it, and molotov fire particle counts scale by
// render quality and touch so two burning pools stay cheap on a phone.

// saved: boolean|undefined (undefined = player never touched the toggle)
// osReduced: matchMedia('(prefers-reduced-motion: reduce)').matches
export function resolveReducedMotion(saved,osReduced){
 return typeof saved==='boolean'?saved:!!osReduced;
}

// Per-fire particle counts. Flames/embers/smoke are each ONE instanced
// draw, so counts change fill/overdraw and per-frame matrix maths, not
// draw calls. Light intensity drops on the smallest tiers: two point
// lights are the real phone cost, not the tongues.
const FIRE_COUNTS=Object.freeze({
 high:Object.freeze({flames:96,embers:36,smoke:7,light:18}),
 balanced:Object.freeze({flames:72,embers:27,smoke:6,light:16}),
 low:Object.freeze({flames:48,embers:18,smoke:4,light:12}),
});
const FIRE_COUNTS_TOUCH=Object.freeze({
 high:Object.freeze({flames:64,embers:24,smoke:5,light:14}),
 balanced:Object.freeze({flames:48,embers:18,smoke:4,light:12}),
 low:Object.freeze({flames:32,embers:12,smoke:3,light:9}),
});
export function fireCountsFor(quality,touch=false){
 const table=touch?FIRE_COUNTS_TOUCH:FIRE_COUNTS;
 return table[quality]||table.balanced;
}

// Draws per fire: flames, embers, smoke, glow sprite, ground glow,
// edge ring, scorch = 7. The point light adds no draw call.
export const FIRE_DRAW_CALLS=7;
export function twoFireBudget(quality,touch=false){
 const c=fireCountsFor(quality,touch);
 const particlesPerFire=c.flames+c.embers+c.smoke;
 // Triangles: 2 per flame tongue, 2 per smoke billboard, edge ring
 // 56 segments = 112, ground/glow/scorch planes 2 each, embers points.
 const trisPerFire=c.flames*2+c.smoke*2+112+6;
 return Object.freeze({
  quality:['high','balanced','low'].includes(quality)?quality:'balanced',
  touch:!!touch,
  counts:c,
  particlesPerFire,
  particlesTwoFires:particlesPerFire*2,
  drawCallsTwoFires:FIRE_DRAW_CALLS*2,
  trisTwoFires:trisPerFire*2,
  pointLights:2,
 });
}

// Steady values used when reduced motion is on: flames keep their shape
// and boundary, they just stop flickering/swaying.
export const STEADY_FLICKER=.9;
export function flameFlicker(time,seed,reducedMotion){
 if(reducedMotion)return STEADY_FLICKER;
 return .84+(Math.sin(time*seed.flick+seed.phase*17)*.18+Math.sin(time*(seed.flick*2.1)+seed.phase*29)*.08);
}

// Smoke cloud fragment steps per cloud (one draw call either way).
// Phone takes fewer, softer steps; the cloud stays thick because
// extinction, not step count, sets opacity.
export function smokeStepsFor(quality,touch=false){
 if(quality==='high')return 20;
 if(quality==='low')return touch?8:10;
 return touch?12:14;
}
export const SMOKE_DRAW_CALLS=1;
// SphereGeometry(1,40,24) index count: 40*(24-2)*2 cap tris + 2*40.
export const SMOKE_SPHERE_TRIS=1840;

// Worst phone moment Rakesh asked about: two smoke clouds + one
// molotov fire on screen together. Smoke adds no particles (shader
// volume) and no point light; its cost is fragment steps over the
// pixels the cloud covers, so steps are reported per covered pixel.
export function twoSmokeOneFireBudget(quality,touch=false){
 const c=fireCountsFor(quality,touch),steps=smokeStepsFor(quality,touch);
 const fireParticles=c.flames+c.embers+c.smoke;
 const fireTris=c.flames*2+c.smoke*2+112+6;
 return Object.freeze({
  quality:['high','balanced','low'].includes(quality)?quality:'balanced',
  touch:!!touch,
  counts:c,
  smokeStepsPerCloud:steps,
  fragmentStepsTwoClouds:steps*2,
  particles:fireParticles,
  drawCalls:SMOKE_DRAW_CALLS*2+FIRE_DRAW_CALLS,
  tris:SMOKE_SPHERE_TRIS*2+fireTris,
  pointLights:1,
 });
}
