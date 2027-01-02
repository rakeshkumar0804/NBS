// One volume profile for the cloud, enemy sight, radar and inside-smoke
// feedback, so the drawn cloud and the sight block are the same thing:
// the cloud billows out over `grow` seconds from the can, holds thick,
// then thins over the last `fade` seconds and is gone at `duration`.
export const SMOKE=Object.freeze({duration:15,radius:5,height:2.5,lift:1.8,grow:2,fade:3,extinction:2.1,drift:.09,driftMax:1.1});
const clamp=n=>Math.max(0,Math.min(1,n));
const smooth=n=>{const t=clamp(n);return t*t*(3-2*t);};
// Age defaults to fully grown for legacy/test cloud shapes.
export function smokeAge(s){return s.age??SMOKE.grow;}
// 0 at the pop, 1 once billowed out. Radius starts at the can (~0.9m)
// and reaches the full 5m at `grow` seconds.
export function smokeGrowth(s){return smooth(smokeAge(s)/SMOKE.grow);}
// Density ramps a little faster than radius: the core is thick within
// the first second while the edge is still spreading, then the whole
// cloud thins together over the final fade.
export function smokeOpacity(s){
 const life=s.life??SMOKE.duration;
 return smooth(smokeAge(s)/.9)*smooth(life/SMOKE.fade);
}
export function smokeVolume(s){
 const g=smokeGrowth(s),growth=.18+.82*g;
 // Slight drift downwind, capped, same for sight and drawing. The
 // direction comes from the cloud id so every client agrees.
 const angle=(s.id||0)*2.399963,drift=Math.min(SMOKE.driftMax,SMOKE.drift*Math.max(0,smokeAge(s)-SMOKE.grow));
 return {x:s.x+Math.cos(angle)*drift,y:s.y+SMOKE.lift*growth,z:s.z+Math.sin(angle)*drift,
  radius:SMOKE.radius*growth,height:SMOKE.height*growth,opacity:smokeOpacity(s),growth:g};
}
export function smokeDensity(v,p){
 const radius=Math.hypot((p.x-v.x)/v.radius,(p.y-v.y)/v.height,(p.z-v.z)/v.radius);
 return (1-smooth((radius-.55)/.45))*v.opacity;
}
// Integrate the visible thickness of the ellipsoid, including its feathered edge.
// A grazing ray or the almost-cleared tail must not act like an invisible wall.
export function smokeOcclusion(s,a,b){
 const v=smokeVolume(s);if(v.opacity<=0)return 0;
 const dx=b.x-a.x,dy=b.y-a.y,dz=b.z-a.z,length=Math.hypot(dx,dy,dz);
 if(length<1e-6)return 0;
 const ox=(a.x-v.x)/v.radius,oy=(a.y-v.y)/v.height,oz=(a.z-v.z)/v.radius;
 const vx=dx/v.radius,vy=dy/v.height,vz=dz/v.radius;
 const aa=vx*vx+vy*vy+vz*vz,bb=ox*vx+oy*vy+oz*vz,cc=ox*ox+oy*oy+oz*oz-1,disc=bb*bb-aa*cc;
 if(disc<=0)return 0;
 const root=Math.sqrt(disc),enter=Math.max(0,(-bb-root)/aa),exit=Math.min(1,(-bb+root)/aa);
 if(exit<=enter)return 0;
 const stride=(exit-enter)/8;let density=0;
 for(let i=0;i<8;i++){const t=enter+(i+.5)*stride;density+=smokeDensity(v,{x:a.x+dx*t,y:a.y+dy*t,z:a.z+dz*t});}
 return 1-Math.exp(-density*stride*length*SMOKE.extinction);
}
export function smokeObscures(clouds,a,b){
 // Local haze blinds both observers in the dense core, including at arm's reach.
 let transmission=1-Math.max(smokeExposure(clouds,a),smokeExposure(clouds,b))*.98;
 for(const s of clouds){transmission*=1-smokeOcclusion(s,a,b);if(transmission<.09)return true;}
 return false;
}
export function smokeExposure(clouds,point){
 let clear=1;for(const s of clouds)clear*=1-smokeDensity(smokeVolume(s),point);
 return 1-clear;
}
// Thick enough to smother a molotov pool: still billowing counts once
// the core is dense, the thin tail does not.
export const SMOKE_OUT_OPACITY=.4;
export function smokeThick(s){return (s.life??SMOKE.duration)>0&&smokeOpacity(s)>=SMOKE_OUT_OPACITY;}
