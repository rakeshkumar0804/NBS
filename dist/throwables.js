// Shared throwable physics: the aim arc and the real projectile step through
// this exact integrator, so the preview can never lie about the landing.
// Gravity is softer than the player (18 vs 23) for a readable lob.
export const THROW=Object.freeze({
 gravity:18,
 frag:Object.freeze({speed:15,fuse:2.4,bounce:.77}),
 molotov:Object.freeze({speed:14,fuse:6,bounce:.77}),
 smoke:Object.freeze({speed:13,fuse:1.0,bounce:.55}),
 pitchLift:.18,upBoost:2.5,radius:.13
});
// Fuse warning beeps: sparse early, urgent in the last half second.
export const FUSE_BEEPS=Object.freeze([1.0,.75,.5,.35,.2]);
export function beepDue(prevFuse,fuse){
 for(const mark of FUSE_BEEPS)if(prevFuse>mark&&fuse<=mark)return mark;
 return null;
}
// How far a warning sound carries; walls muffle it like footsteps.
export function warningAudible(kind,distance,occluded=false){
 const radius=(kind==='beep'?15:kind==='bounce'?11:9)*(occluded?.45:1);
 return distance<=radius;
}
// One physics step. collide(origin,dir,max) -> {point,normal,material}|null.
// Returns the impact (if any) so callers can sound/react; mutates b.
export function stepThrow(b,dt,collide){
 const prevFuse=b.fuse;b.fuse-=dt;b.vy-=THROW.gravity*dt;
 const speed=Math.hypot(b.vx,b.vy,b.vz)||.0001;
 const dir={x:b.vx/speed,y:b.vy/speed,z:b.vz/speed};
 const hit=collide(b,dir,speed*dt+THROW.radius);
 let impact=null;
 if(hit){
  impact={point:hit.point,normal:hit.normal,material:hit.material||'concrete',speed};
  if(b.kind!=='molotov'){
   const n=hit.normal,dot=b.vx*n.x+b.vy*n.y+b.vz*n.z,rest=THROW[b.kind]?.bounce??.77;
   Object.assign(b,{x:hit.point.x+n.x*.14,y:hit.point.y+n.y*.14,z:hit.point.z+n.z*.14});
   b.vx=(b.vx-1.48*dot*n.x)*rest;b.vy=(b.vy-1.48*dot*n.y)*rest;b.vz=(b.vz-1.48*dot*n.z)*rest;
   // Rolling: ground contact with little energy left settles instead of jittering.
   if(n.y>.7&&Math.abs(b.vy)<1.1){b.vy=0;b.vx*=.82;b.vz*=.82;}
  }
 }else{b.x+=b.vx*dt;b.y+=b.vy*dt;b.z+=b.vz*dt;}
 return {impact,beep:b.kind==='frag'?beepDue(prevFuse,b.fuse):null,expired:b.fuse<=0};
}
// Preview the whole flight: dotted points, first-impact landing, end point.
// Molotov ends at first impact (it ignites); frag/smoke run to fuse end.
export function simulateThrow(start,collide,{dt=1/60,maxTime=3}={}){
 const b={...start},points=[{x:b.x,y:b.y,z:b.z}];let landing=null,elapsed=0;
 while(elapsed<maxTime){
  const {impact,expired}=stepThrow(b,dt,collide);elapsed+=dt;
  if(impact&&!landing)landing={...impact.point,material:impact.material};
  if(points.length<40&&elapsed*60%2<1)points.push({x:b.x,y:b.y,z:b.z});
  if(b.kind==='molotov'&&impact)break;
  if(expired)break;
 }
 points.push({x:b.x,y:b.y,z:b.z});
 return {points,landing:landing||{x:b.x,y:b.y,z:b.z},end:{x:b.x,y:b.y,z:b.z},flightTime:elapsed};
}
