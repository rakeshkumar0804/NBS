// Knife rules (Part 4): one shared model for player and AI.
// Pure rules only: no THREE, no DOM. The engine owns positions and
// damage application; this file owns the numbers so tests can pin them.
export const KNIFE=Object.freeze({
 id:'knife',name:'KNIFE',type:'MELEE',key:'7',mode:'SLASH',
 magazine:0,reserve:0,interval:.45,reload:0,damage:55,headDamage:55,
 pellets:1,spread:0,adsSpread:0,moveSpread:0,falloff:2.2,minDamage:1,
 recoil:0,kick:0,zoom:0,color:'#c8ccd0',ammoLabel:'MELEE · +13% SPEED',
 description:'Fast feet, quiet work. 55 damage from the front, 150 from behind.',
 range:2.2,arcDot:.34,frontDamage:55,backstabDamage:150,
 backstabDot:-.35,speedScale:1.13,cooldown:.45,swingSeconds:.28,
 aiWindup:.35,aiCooldown:1.1,aiRange:2.7,aiApproach:4.5
});
export const knifeSpeedScale=held=>held?KNIFE.speedScale:1;
// Facing vector for a yaw (yaw 0 faces north, -Z), matching engine.direction.
const facing=yaw=>({x:-Math.sin(yaw),z:-Math.cos(yaw)});
// Backstab: the attacker stands behind the target — the direction from
// target to attacker points opposite the way the target faces.
export function isBackstab(attacker,target){
 const dx=attacker.x-target.x,dz=attacker.z-target.z,d=Math.hypot(dx,dz);
 if(d<.01)return false;
 const f=facing(target.yaw||0);
 return (f.x*dx+f.z*dz)/d<KNIFE.backstabDot;
}
export const knifeDamage=(attacker,target)=>isBackstab(attacker,target)?KNIFE.backstabDamage:KNIFE.frontDamage;
// Is the target inside the attacker's slash arc and reach?
export function knifeInArc(attacker,target,range=KNIFE.range){
 const dx=target.x-attacker.x,dz=target.z-attacker.z,d=Math.hypot(dx,dz);
 if(d>range||Math.abs((target.y||0)-(attacker.y||0))>1.2)return false;
 if(d<.01)return true;
 const f=facing(attacker.yaw||0);
 return (f.x*dx+f.z*dz)/d>KNIFE.arcDot;
}
