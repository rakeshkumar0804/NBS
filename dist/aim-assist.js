// Touch aim assist: gentle magnetism + look slowdown near a visible enemy.
// Pure math, no snap/lock: the pull is rate-capped and fades to zero at the
// edge of the cone, so the player's finger/gyro always wins. LOS and smoke
// are checked by the caller — assist never knows about hidden enemies.
export const AIM_ASSIST={
 hipCone:.11,        // ~6.3° magnetism cone, hip fire
 adsCone:.075,       // ~4.3° while aiming (zoom already magnifies)
 hipPull:.32,        // rad/s max pull toward target, hip
 adsPull:.42,        // rad/s max pull while ADS (stronger, still capped)
 hipSlow:.45,        // look-input scale at cone centre, hip
 adsSlow:.35,        // look-input scale at cone centre, ADS
 maxRange:60,
};
export function angleDelta(a,b){return Math.atan2(Math.sin(a-b),Math.cos(a-b));}
// Direction from eye to a point, in player yaw/pitch convention:
// forward = (-sin yaw * cos pitch, sin pitch, -cos yaw * cos pitch).
export function targetAngles(eye,point){
 const dx=point.x-eye.x,dy=point.y-eye.y,dz=point.z-eye.z;
 const flat=Math.hypot(dx,dz);
 return{yaw:Math.atan2(-dx,-dz),pitch:Math.atan2(dy,Math.max(.001,flat)),distance:Math.hypot(flat,dy)};
}
// 0 at cone edge -> 1 at centre, smooth (cosine) so there is no step.
export function assistStrength(angle,ads){
 const cone=ads?AIM_ASSIST.adsCone:AIM_ASSIST.hipCone;
 if(!Number.isFinite(angle)||angle>=cone)return 0;
 const t=1-angle/cone;
 return t*t*(3-2*t);
}
// Look-input multiplier: 1 far from any enemy, down to hipSlow/adsSlow on
// target. Never 0 — the player can always drag off the enemy.
export function lookSlowdown(angle,ads){
 const s=assistStrength(angle,ads);
 const floor=ads?AIM_ASSIST.adsSlow:AIM_ASSIST.hipSlow;
 return 1-(1-floor)*s;
}
// One frame of magnetism. Pulls yaw/pitch toward the target by at most
// pull*strength*dt and never past the target (no overshoot, no snap).
export function applyMagnetism({yaw,pitch,targetYaw,targetPitch,dt,ads}){
 const dyaw=angleDelta(targetYaw,yaw),dpitch=targetPitch-pitch;
 const angle=Math.hypot(dyaw,dpitch);
 const strength=assistStrength(angle,ads);
 if(strength<=0||dt<=0)return{yaw,pitch,strength:0,angle};
 const maxStep=(ads?AIM_ASSIST.adsPull:AIM_ASSIST.hipPull)*strength*dt;
 const step=Math.min(angle,maxStep);
 const k=angle>0?step/angle:0;
 return{yaw:yaw+dyaw*k,pitch:pitch+dpitch*k,strength,angle};
}
