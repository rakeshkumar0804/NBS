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
// Stateful delta tracker: smoothing (EMA with wrap), deadzone, calibration.
// feed() returns {dYaw,dPitch} to apply, or null while calibrating/paused.
export function createGyroTracker({smoothing=.45,deadzone=.0006,maxStep=.35}={}){
 let last=null,calibrating=true;
 return{
  recalibrate(){calibrating=true;last=null;},
  get calibrating(){return calibrating;},
  feed(alpha,beta,gamma,{active=true}={}){
   const cur=orientationYawPitch(alpha,beta,gamma);
   if(!cur)return null;
   if(calibrating||!last){last=cur;calibrating=false;return null;}
   if(!active){last=cur;return null;} // paused/portrait: snap, so resume has no catch-up jump
   // Smooth the absolute angles (wrap-aware) so hand tremor does not jitter.
   const sm={
    yaw:last.yaw+wrapAngle(cur.yaw-last.yaw)*smoothing,
    pitch:last.pitch+(cur.pitch-last.pitch)*smoothing
   };
   const dYaw=wrapAngle(sm.yaw-last.yaw),dPitch=sm.pitch-last.pitch;
   last=sm;
   const clampStep=v=>Math.max(-maxStep,Math.min(maxStep,v));
   const dz=v=>Math.abs(v)<deadzone?0:clampStep(v);
   const out={dYaw:dz(dYaw),dPitch:dz(dPitch)};
   return(out.dYaw||out.dPitch)?out:null;
  }
 };
}
// iOS 13+ needs requestPermission() from a user gesture; other browsers just
// fire events. Returns 'granted' | 'denied' | 'unavailable'.
export async function requestGyroPermission(env=globalThis){
 const DOE=env.DeviceOrientationEvent;
 if(typeof DOE!=='function')return'unavailable';
 if(typeof DOE.requestPermission==='function'){
  try{return(await DOE.requestPermission())==='granted'?'granted':'denied';}
  catch{return'denied';}
 }
 return'granted';
}
