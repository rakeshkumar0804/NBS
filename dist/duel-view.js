// Green Hollow greybox render (Phase 1): grass/dirt ground, simple shapes
// for every dataset cover piece, trees and bush markers. Polish (instanced
// grass, real foliage) is Phase 4; shapes here match collision exactly.
import {DUEL_WORLD,DUEL_BUSHES,DUEL_ZONE} from './world-duel.js?v=36.3';
import {buildRamp} from './terrain-view.js?v=36.3';

export function buildDuel({THREE,scene,box,cylinder,ring,mat,materials}){
 const root=new THREE.Group();root.name='duel-green-hollow';scene.add(root);
 scene.background=new THREE.Color('#a9c8d8');scene.fog=new THREE.Fog('#a9c8d8',85,190);
 scene.add(new THREE.HemisphereLight('#dff0e2','#5d6b45',1.7));
 const sun=new THREE.DirectionalLight('#ffe6b8',3.2);sun.position.set(-34,52,26);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);
 Object.assign(sun.shadow.camera,{left:-42,right:42,top:42,bottom:-42,near:1,far:150});sun.shadow.bias=-.0003;sun.shadow.normalBias=.045;scene.add(sun,sun.target);
 mat('duelGrass','#6f9450',0,1);mat('duelGrassDark','#5b7f42',0,1);mat('duelDirt','#8a7355',0,1);
 mat('duelWood','#8a6a48',0,.95);mat('duelWoodDark','#6d5236',0,.95);mat('duelStone','#9a968c',0,.95);
 mat('duelRock','#8d8a80',0,1);mat('duelLeaf','#4e7a3a',0,1);mat('duelLeafLight','#63914a',0,1);
 mat('duelHouse','#c9b294',0,.95);
 // Ground: grass field, dirt centre and spawn pads, darker ditch lanes.
 box(0,-.22,0,60,.44,60,materials.duelGrass,root).castShadow=false;
 box(0,-.5,0,220,.3,220,materials.duelGrassDark,root).castShadow=false;
 box(0,.012,0,15,.024,15,materials.duelDirt,root).castShadow=false;
 box(0,.012,24,9,.024,9,materials.duelDirt,root).castShadow=false;
 box(0,.012,-24,9,.024,9,materials.duelDirt,root).castShadow=false;
 box(-27,.012,0,4.4,.024,26,materials.duelDirt,root).castShadow=false;
 box(27,.012,0,4.4,.024,26,materials.duelDirt,root).castShadow=false;
 // Centre zone ring, always visible so both sides know where it opens.
 const zoneRing=ring(DUEL_ZONE.x,.06,DUEL_ZONE.z,DUEL_ZONE.radius,.14,materials.duelLeafLight,root);
 zoneRing.rotation.x=Math.PI/2;zoneRing.castShadow=false;
 for(const c of DUEL_WORLD.COVER){
  const y=c.y||0;
  if(c.kind==='tree'){
   cylinder(c.x,y+c.h/2,c.z,.28,c.h,materials.duelWoodDark,root,8);
   const canopy=new THREE.Mesh(new THREE.IcosahedronGeometry(1.9,0),materials.duelLeaf);
   canopy.position.set(c.x,y+c.h+1.1,c.z);canopy.castShadow=true;root.add(canopy);
   const top=new THREE.Mesh(new THREE.IcosahedronGeometry(1.25,0),materials.duelLeafLight);
   top.position.set(c.x+.7,y+c.h+2.1,c.z-.4);top.castShadow=true;root.add(top);
   continue;
  }
  if(c.kind==='rock'){
   const rock=new THREE.Mesh(new THREE.IcosahedronGeometry(Math.max(c.w,c.d)*.62,0),materials.duelRock);
   rock.position.set(c.x,y+c.h/2,c.z);rock.scale.y=c.h/Math.max(c.w,c.d)*1.15;rock.castShadow=true;rock.receiveShadow=true;root.add(rock);
   continue;
  }
  if(c.kind==='log'){
   const log=cylinder(c.x,y+c.h/2,c.z,c.h/2,Math.max(c.w,c.d),materials.duelWood,root,10);
   log.rotation.z=c.w>=c.d?Math.PI/2:0;if(c.w<c.d)log.rotation.x=Math.PI/2;
   continue;
  }
  const base=c.kind==='crate'?materials.duelWood:c.kind==='perimeter'?materials.duelWoodDark:materials.duelStone;
  box(c.x,y+c.h/2,c.z,c.w,c.h,c.d,base,root);
  if(c.kind==='crate')box(c.x,y+c.h+.03,c.z,c.w+.06,.07,c.d+.06,materials.duelWoodDark,root);
  if(c.kind==='perimeter')for(let t=-28;t<=28;t+=4){
   if(c.w>c.d)box(t,c.h+.35,c.z,.22,.7,.22,materials.duelWoodDark,root);
   else box(c.x,c.h+.35,t,.22,.7,.22,materials.duelWoodDark,root);
  }
 }
 // Hill platform + ramps (grass-topped), broken house half roof.
 for(const p of DUEL_WORLD.PLATFORMS){
  box((p.x0+p.x1)/2,p.h/2,(p.z0+p.z1)/2,p.x1-p.x0,p.h,p.z1-p.z0,materials.duelDirt,root);
  box((p.x0+p.x1)/2,p.h+.02,(p.z0+p.z1)/2,p.x1-p.x0,.05,p.z1-p.z0,materials.duelGrass,root);
 }
 for(const r of DUEL_WORLD.RAMPS)buildRamp({THREE,scene:root,box},r,materials.duelGrassDark,materials.duelDirt);
 for(const r of DUEL_WORLD.ROOFS){
  box(r.x,r.y,r.z,r.w,.22,r.d,materials.duelWoodDark,root);
  for(let x=r.x-r.w/2+.6;x<r.x+r.w/2;x+=1.8)box(x,r.y+.16,r.z,.14,.12,r.d,materials.duelWood,root);
 }
 // Bush markers: leafy blobs, no collision in Phase 1.
 for(const b of DUEL_BUSHES){
  const bush=new THREE.Mesh(new THREE.IcosahedronGeometry(.95,0),materials.duelLeaf);
  bush.position.set(b.x,.62,b.z);bush.scale.y=.72;bush.castShadow=true;root.add(bush);
  const puff=new THREE.Mesh(new THREE.IcosahedronGeometry(.6,0),materials.duelLeafLight);
  puff.position.set(b.x+.55,.85,b.z+.3);puff.castShadow=true;root.add(puff);
 }
 const dust=new THREE.Group();scene.add(dust);return{sun,dust,environment:{update(){}}};
}
