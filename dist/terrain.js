import {rockOutline} from './rock-shape.js?v=44.9';
// One terrain definition drives rendering, navigation and bullet collision.
// A ramp may sit on a raised base (watchtower stairs start on the mesa);
// base defaults to 0, so every existing ramp is unchanged. h is the top.
export function rampHeight(r,x,z){const axis=r.axis||'z',t=((axis==='x'?x:z)-r[axis+'0'])/(r[axis+'1']-r[axis+'0']),base=r.base||0;return base+(r.h-base)*(r.high==='max'?t:1-t);}
export function rampPlane(r){const axis=r.axis||'z',base=r.base||0,slope=(r.h-base)/(r[axis+'1']-r[axis+'0'])*(r.high==='max'?1:-1);return{axis,slope,intercept:(r.high==='max'?base:r.h)-slope*r[axis+'0']};}
export function coverVolumes(c){
 if(c.kind!=='rock')return[c];
 if(c.h<4)return[{...c,polygon:rockOutline(c)}];
 const levels=[0,2.6,c.h*.58,c.h*.82,c.h].sort((a,b)=>a-b),width=[1,.96,.87,.72];
 return width.map((scale,i)=>({...c,w:c.w*scale,d:c.d*scale,y:(c.y||0)+levels[i],h:levels[i+1]-levels[i],polygon:rockOutline(c,scale)}));
}
export function rampVertices(r){const a=[r.x0,rampHeight(r,r.x0,r.z0),r.z0],b=[r.x1,rampHeight(r,r.x1,r.z0),r.z0],c=[r.x0,rampHeight(r,r.x0,r.z1),r.z1],d=[r.x1,rampHeight(r,r.x1,r.z1),r.z1],e=[r.x0,r.base||0,r.z0],f=[r.x1,r.base||0,r.z0],g=[r.x0,r.base||0,r.z1],h=[r.x1,r.base||0,r.z1];return[...a,...c,...b,...b,...c,...d,...a,...e,...c,...c,...e,...g,...b,...d,...f,...d,...h,...f,...a,...b,...e,...b,...f,...e,...c,...g,...d,...d,...g,...h];}
