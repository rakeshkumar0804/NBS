// Gyro aim math: DeviceOrientation (alpha/beta/gamma, degrees) -> yaw/pitch
// deltas. Pure functions so tests can drive them without a real phone.
//
// The phone's camera-forward axis (-Z of the device) is rotated into the
// earth frame (X east, Y north, Z up) with the Z-X'-Y'' intrinsic rotation
// the spec defines. Yaw/pitch of that forward vector is what the player
// feels: turn your body = yaw, tilt phone up/down = pitch. Screen rotation
// (portrait vs landscape) spins around the forward axis, so it does not
// change yaw/pitch -- landscape works with no special case.
const D2R=Math.PI/180;
export const wrapAngle=a=>Math.atan2(Math.sin(a),Math.cos(a));
export function orientationYawPitch(alpha,beta,gamma){
 if(![alpha,beta,gamma].every(Number.isFinite))return null;
 const a=alpha*D2R,b=beta*D2R,g=gamma*D2R;
 // R = Rz(a) * Rx(b) * Ry(g); forward = R * (0,0,-1) = -(third column of R)
 const fx=-(Math.cos(a)*Math.sin(g)+Math.sin(a)*Math.sin(b)*Math.cos(g));
 const fy=-(-Math.sin(a)*Math.sin(g)+Math.cos(a)*Math.sin(b)*Math.cos(g));
 const fz=-(Math.cos(b)*Math.cos(g));
 return{yaw:Math.atan2(fx,fy),pitch:Math.asin(Math.max(-1,Math.min(1,fz)))};
}
// Smoothing tuning, per axis. One-Euro style adaptive low-pass: cutoff rises
// with (smoothed) angular velocity, so slow precise aim is heavily filtered
// (hand tremor dies) while a fast turn is barely filtered (no laggy float).
// Pitch gets a higher floor cutoff than yaw: pitch travel is short and
// tremor there is smaller, so it can stay tighter to the phone.
// drainRate is the render-loop interpolation rate (1/s): pending filtered
// motion is spread over frames instead of landing in one sensor-event step,
// and the rate grows with the pending amount so big turns catch up fast.
export const GYRO_TUNING={
 yaw:{minCutoff:2.2,beta:2.0,drainRate:32},
 pitch:{minCutoff:2.9,beta:1.5,drainRate:36},
 derivativeCutoff:1.6, // Hz, velocity estimate smoothing
 deadzone:.00008, // rad (~0.005 deg): only kills true standstill noise
 glitchStep:1.25 // rad per event: beyond this it is a sensor jump, resnap
};
const alphaFor=(cutoff,dt)=>1/(1+1/(2*Math.PI*cutoff*dt));
// One axis of the tracker: raw cumulative (unwrapped) -> adaptive filter ->
// pending -> drained by the render loop.
function createAxis(tune){
 let raw=null,filtered=0,applied=0,velocity=0,lastTime=null;
 return{
  snap(value,now){raw=value;filtered=value;applied=value;velocity=0;lastTime=now;},
  get pending(){return filtered-applied;},
  feed(value,now,wrap){
   const dt=lastTime===null?1/60:Math.max(1/240,Math.min(.1,(now-lastTime)/1000));
   lastTime=now;
   const delta=wrap?wrapAngle(value-raw):value-raw;
   if(Math.abs(delta)>GYRO_TUNING.glitchStep){this.snap(value,now);return;}
   raw+=delta;
   // Velocity estimate, itself low-passed so one noisy sample cannot open
   // the filter up (that is what makes plain adaptive filters jitter).
   velocity+=(delta/dt-velocity)*alphaFor(GYRO_TUNING.derivativeCutoff,dt);
   const cutoff=tune.minCutoff+tune.beta*Math.abs(velocity);
   filtered+=(raw-filtered)*alphaFor(cutoff,dt);
  },
  add(delta){if(raw===null){raw=0;filtered=0;applied=0;}raw+=delta;filtered+=delta;},
  drain(dt){
   const pending=filtered-applied;
   if(Math.abs(pending)<GYRO_TUNING.deadzone){applied=filtered;return 0;}
   // Exponential approach, faster when more motion is queued: a sensor step
   // becomes a few shrinking frame steps, a fast turn stays glued.
   const rate=Math.min(75,tune.drainRate+55*Math.abs(pending));
   const step=pending*(1-Math.exp(-rate*Math.max(0,Math.min(.05,dt))));
   applied+=step;
   return step;
  }
 };
}
// Stateful tracker: feed() sensor events in, drain(dt) once per rendered
// frame to get the {dYaw,dPitch} to apply. Separating the two is what makes
// motion smooth at any display rate: sensor steps are interpolated across
// frames instead of snapping the camera on each ~60Hz event.
// True gyro: rotationRate (deg/s around device axes x=beta,y=gamma,z=alpha)
// mapped through the screen angle, so both landscape sides feel natural.
// Screen right/up in device coords for screen angle t: R=(cos t,sin t),
// U=(-sin t,cos t). Pitch-up rate = w.R; turn-right rate = -(w.U).
// Game yaw decreases turning right, so dYaw = -turnRight, dPitch = +pitchUp.
// Rate integration has no compass drift and never fights finger drag: both
// are plain deltas added to the same yaw/pitch.
export function gyroRateYawPitch(beta,gamma,screenAngle=90){
 if(![beta,gamma].every(Number.isFinite))return null;
 const t=(Number.isFinite(screenAngle)?screenAngle:90)*D2R,c=Math.cos(t),sn=Math.sin(t);
 return{yawRate:-(beta*sn-gamma*c),pitchRate:beta*c+gamma*sn}; // deg/s, game sign
}
export function createGyroTracker(){
 const yaw=createAxis(GYRO_TUNING.yaw),pitch=createAxis(GYRO_TUNING.pitch);
 let calibrating=true,rateTime=null,biasYaw=0,biasPitch=0,rateYaw=0,ratePitch=0,biasSamples=0;
 // Bias is learned ONLY from near-still samples. Seeding it from a moving
 // phone (the old first-sample seed) baked that motion in as a permanent
 // spin. Until enough still samples arrive, bias stays 0 and the tremor
 // deadband below absorbs standstill drift.
 const learnBias=r=>{
  if(Math.hypot(r.yawRate,r.pitchRate)>3)return false; // moving: never learn
  const k=biasSamples<30?.25:.02; // wider/faster re-learn while young
  biasYaw+=(r.yawRate-biasYaw)*k;biasPitch+=(r.pitchRate-biasPitch)*k;
  biasSamples++;return true;
 };
 const feedRate=(beta,gamma,screenAngle=90,{active=true,now=Date.now()}={})=>{
  const r=gyroRateYawPitch(beta,gamma,screenAngle);if(!r)return null;
  if(calibrating||!active||rateTime===null){rateTime=now;rateYaw=0;ratePitch=0;if(calibrating){biasYaw=0;biasPitch=0;biasSamples=0;learnBias(r);}calibrating=false;return null;}
  const dt=Math.max(1/240,Math.min(.05,(now-rateTime)/1000));rateTime=now;
  learnBias(r);
  let yr=r.yawRate-biasYaw,pr=r.pitchRate-biasPitch;
  if(Math.abs(yr)<.35)yr=0;if(Math.abs(pr)<.35)pr=0; // tremor deadband deg/s
  // Adaptive smoothing on the rate: heavy when slow, light when fast.
  const ay=1/(1+1/(2*Math.PI*(3+Math.abs(yr)*.12)*dt)),ap=1/(1+1/(2*Math.PI*(3.6+Math.abs(pr)*.12)*dt));
  rateYaw+=(yr-rateYaw)*ay;ratePitch+=(pr-ratePitch)*ap;
  // Integrate into the same pending axes drain() interpolates per frame.
  yaw.add(rateYaw*D2R*dt);pitch.add(ratePitch*D2R*dt);
  return null;
 };
 const snapAll=(cur,now)=>{yaw.snap(cur.yaw,now);pitch.snap(cur.pitch,now);};
 return{
  recalibrate(){calibrating=true;rateTime=null;rateYaw=0;ratePitch=0;biasYaw=0;biasPitch=0;biasSamples=0;},
  get bias(){return{yaw:biasYaw,pitch:biasPitch,samples:biasSamples};},
  feedRate,
  get calibrating(){return calibrating;},
  feed(alpha,beta,gamma,{active=true,now=Date.now()}={}){
   const cur=orientationYawPitch(alpha,beta,gamma);
   if(!cur)return null;
   if(calibrating){snapAll(cur,now);calibrating=false;return null;}
   if(!active){snapAll(cur,now);return null;} // paused/portrait: snap, so resume has no catch-up jump
   yaw.feed(cur.yaw,now,true);
   pitch.feed(cur.pitch,now,false);
   return null; // motion comes out through drain(), once per frame
  },
  drain(dt=1/60){
   if(calibrating)return null;
   const dYaw=yaw.drain(dt),dPitch=pitch.drain(dt);
   return(dYaw||dPitch)?{dYaw,dPitch}:null;
  }
 };
}
// Dual-sensor race: motion (rotationRate) and orientation (alpha/beta/gamma)
// both listen; whichever first delivers *usable, actually-moving* data wins.
// A sensor that only ever reports null/zero (permission granted for one API
// but not the other is the classic iOS case) must never lock the other out:
// if nothing has moved within the window, the proven orientation path wins
// by default, and if the winning motion sensor later stalls while
// orientation keeps arriving, we fall back to orientation. Pure logic with
// injected timestamps so tests can drive every branch.
export function createGyroSensorRace({windowMs=800}={}){
 let source=null,startedAt=null;
 let motionUsableAt=null,motionMovedAt=null,orientationUsableAt=null,orientationMovedAt=null;
 const decide=(next,now)=>{if(source===next)return null;source=next;return{source:next,at:now};};
 return{
  get source(){return source;},
  start(now){source=null;startedAt=now;motionUsableAt=motionMovedAt=orientationUsableAt=orientationMovedAt=null;},
  stop(){source=null;startedAt=null;},
  // rotationRate beta/gamma in deg/s. Null/non-finite = not usable at all;
  // finite but ~zero forever = present but dead, never wins the race alone.
  noteMotion(beta,gamma,now){
   if(!Number.isFinite(beta)||!Number.isFinite(gamma))return null;
   motionUsableAt=now;
   if(Math.hypot(beta,gamma)>1)motionMovedAt=now;
   if(!source&&motionMovedAt!==null)return decide('motion',now);
   return null;
  },
  // moved: caller compared yaw/pitch against the first sample this window.
  noteOrientation(moved,now){
   orientationUsableAt=now;
   if(moved)orientationMovedAt=now;
   if(!source&&orientationMovedAt!==null&&motionMovedAt===null){
    // Orientation moving and motion has shown nothing real: orientation is
    // the reliable base, take it now instead of waiting out the window.
    // (If motion already moved it would have won in noteMotion.)
    if(startedAt!==null&&now-startedAt>=150)return decide('orientation',now);
   }
   return null;
  },
  // Called per frame. Window expiry picks the fallback; a stalled motion
  // winner hands over to orientation if orientation is still alive.
  tick(now){
   if(startedAt===null)return null;
   if(!source){
    if(now-startedAt<windowMs)return null;
    if(orientationUsableAt!==null)return decide('orientation',now);
    if(motionUsableAt!==null)return decide('motion',now);
    return null; // nothing usable yet; watchdog in touch.js reports it
   }
   if(source==='motion'&&orientationUsableAt!==null&&now-orientationUsableAt<windowMs){
    const lastMotion=motionUsableAt; // events stopping, not holding still
    if(lastMotion!==null&&now-lastMotion>windowMs)return decide('orientation',now);
   }
   return null;
  }
 };
}
// iOS 13+ needs requestPermission() from a user gesture; other browsers just
// fire events. Motion and orientation are separate APIs with separate
// grants: ask BOTH synchronously inside the tap, and one grant is enough --
// requiring both is how gyro died completely when only one was granted.
// Returns {motion,orientation} each 'granted'|'denied'|'unavailable'.
export async function requestGyroPermissions(env=globalThis){
 const ask=ctor=>{
  if(typeof ctor!=='function')return Promise.resolve('unavailable');
  if(typeof ctor.requestPermission!=='function')return Promise.resolve('granted');
  try{return Promise.resolve(ctor.requestPermission()).then(r=>r==='granted'?'granted':'denied',()=>'denied');}
  catch{return Promise.resolve('denied');}
 };
 // Both requestPermission calls happen synchronously, before any await,
 // so iOS still sees the tap gesture for each prompt.
 const motion=ask(env.DeviceMotionEvent),orientation=ask(env.DeviceOrientationEvent);
 return{motion:await motion,orientation:await orientation};
}
export async function requestGyroPermission(env=globalThis){
 const r=await requestGyroPermissions(env);
 if(r.motion==='granted'||r.orientation==='granted')return'granted';
 if(r.motion==='unavailable'&&r.orientation==='unavailable')return'unavailable';
 return'denied';
}
