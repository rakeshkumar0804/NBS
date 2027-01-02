// Shared footstep model: one gait/surface/hearing rule for both sides.
// Player hears enemies and AI hears the player from the same numbers,
// so neither side gets sound the other would not.
export const GAIT_RADIUS=Object.freeze({crouch:2,slow:7,walk:10,sprint:15,land:14});
// How far the player can hear an enemy step, by that enemy's gait.
export const ENEMY_STEP_RADIUS=Object.freeze({crouch:4,slow:11,walk:16,sprint:22,land:18});
export const WALL_FACTOR=.45; // through a wall: radius and volume shrink
export function gaitFor({speed=0,crouching=false,ads=false,dash=false}={}){
 if(dash||speed>8)return 'sprint';
 if(crouching)return speed>1?'crouch':'still';
 if(speed>4)return 'walk';
 if(speed>1)return 'slow';
 return 'still';
}
export function surfaceFor(mapId,y=0){
 if(y>.3)return 'metal'; // decks, catwalks, rooftops, containers
 if(mapId==='duel')return 'grass';
 if(mapId==='quarry')return 'sand';
 return 'concrete'; // district, harbor ground, citadel, substation yard
}
// Stereo pan: -1 hard left, +1 hard right, from the listener's facing.
export function panFor(yaw,dx,dz){
 const d=Math.hypot(dx,dz);if(d<.01)return 0;
 return Math.max(-1,Math.min(1,(Math.cos(yaw)*dx-Math.sin(yaw)*dz)/d));
}
// Bearing sector for the visual cue: 0 ahead, +right, -left (radians).
export function bearingFor(yaw,dx,dz){
 const fwd=-Math.sin(yaw)*dx-Math.cos(yaw)*dz,right=Math.cos(yaw)*dx-Math.sin(yaw)*dz;
 return Math.atan2(right,fwd);
}
export function audibleStep({gait='walk',distance=0,occluded=false,silent=false}={}){
 if(silent||gait==='still')return {audible:false,volume:0,radius:0,closeness:0};
 const radius=(ENEMY_STEP_RADIUS[gait]??ENEMY_STEP_RADIUS.walk)*(occluded?WALL_FACTOR:1);
 const closeness=Math.max(0,Math.min(1,1-distance/Math.max(radius,.01)));
 return {audible:distance<=radius,radius,closeness,volume:closeness*closeness*(occluded?.5:1)};
}
// AI side: same gaits, wall-attenuated radius. Returns metres.
export function aiHearingRadius({gait='walk',occluded=false,silent=false,land=false}={}){
 if(silent||gait==='still')return 0;
 const base=land?GAIT_RADIUS.land:(GAIT_RADIUS[gait]??GAIT_RADIUS.walk);
 return base*(occluded?WALL_FACTOR:1);
}
