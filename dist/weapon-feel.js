// Part 5: each gun's identity — sound character, recoil behaviour and reload
// choreography. Damage, fire rate and magazine sizes live in operations.js
// and are deliberately untouched here; this module only shapes feel.
// Reload cues are [fraction of reload, kind] pairs the engine emits as
// reloadCue events so audio and animation stay in step with the timer.
export const WEAPON_FEEL=Object.freeze({
 rifle:Object.freeze({voice:'sharp crack',climb:.020,drift:.012,viewKick:1,muzzleScale:1,muzzleTime:.045,ejectSpeed:1.7,ejectUp:1.1,
  reloadCues:Object.freeze([[.06,'magOut'],[.52,'magIn'],[.82,'charge']])}),
 smg:Object.freeze({voice:'fast rattle',climb:.008,drift:.030,viewKick:.72,muzzleScale:.78,muzzleTime:.034,ejectSpeed:2.1,ejectUp:1.3,
  reloadCues:Object.freeze([[.06,'magOut'],[.44,'magSlap'],[.74,'charge']])}),
 shotgun:Object.freeze({voice:'deep boom and pump',climb:0,drift:0,viewKick:1.45,muzzleScale:1.55,muzzleTime:.07,ejectSpeed:1.15,ejectUp:.8,
  reloadCues:Object.freeze([[.97,'pump']])}), // shells cue individually via shellLoaded
 marksman:Object.freeze({voice:'heavy thump and bolt',climb:0,drift:.006,viewKick:1.3,muzzleScale:1.3,muzzleTime:.06,ejectSpeed:1.5,ejectUp:1.5,
  reloadCues:Object.freeze([[.06,'magOut'],[.46,'magIn'],[.70,'boltBack'],[.88,'boltForward']])}),
 lmg:Object.freeze({voice:'deep chug and belt',climb:.034,drift:-.016,viewKick:1.12,muzzleScale:1.22,muzzleTime:.052,ejectSpeed:1.9,ejectUp:.7,
  reloadCues:Object.freeze([[.05,'coverOpen'],[.30,'beltRattle'],[.56,'beltSeat'],[.79,'coverClose'],[.92,'charge']])}),
 sidearm:Object.freeze({voice:'suppressed snap',climb:.010,drift:.008,viewKick:.62,muzzleScale:.5,muzzleTime:.03,ejectSpeed:1.35,ejectUp:1.25,
  reloadCues:Object.freeze([[.08,'magOut'],[.48,'magIn'],[.78,'slide']])})
});
export const feelFor=id=>WEAPON_FEEL[id]||WEAPON_FEEL.rifle;
// Cues crossed moving from prevFrac to frac of a reload (both 0..1).
export function reloadCuesCrossed(id,prevFrac,frac){
 return feelFor(id).reloadCues.filter(([at])=>prevFrac<at&&frac>=at).map(([,kind])=>kind);
}
// Sustained-fire character: first shot is untouched (chain 0 = scale 1),
// then each gun climbs and drifts its own way. ADS/crouch scaling is
// applied by the caller on top of this.
export function recoilCharacter(id,chain=0){
 const f=feelFor(id),n=Math.min(Math.max(chain,0),12);
 return {pitchScale:1+n*f.climb,yawBias:n*f.drift};
}
