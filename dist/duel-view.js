// Green Hollow render (Phase 4 polish): instanced grass, foliage trees and
// bushes, dirt paths, warm daylight. Shapes still match collision exactly;
// foliage is visual + concealment only (duelBushBlocks in duel.js), never
// solid. Everything repeated is instanced or batched: grass is ONE
// InstancedMesh whose drawn count follows the render quality setting.
import {DUEL_WORLD,DUEL_BUSHES,DUEL_ZONE} from './world-duel.js?v=39.6';
import {duelGrassCount,DUEL_PERF} from './duel.js?v=39.6';
import {buildRamp} from './terrain-view.js?v=39.6';
import {batchMeshSiblings} from './render-budget.js?v=39.6';
import {buildSky,buildMotes,buildFlag,ambienceClock} from './ambience.js?v=39.6';

// Deterministic scatter so every load (and every screenshot) looks the same.
function rng(seed){let s=seed>>>0;return()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return s/4294967296;};}
const inRect=(x,z,r,m=0)=>x>r.x0-m&&x<r.x1+m&&z>r.z0-m&&z<r.z1+m;
const HOUSE={x0:11.5,x1:24.5,z0:9.5,z1:22.5};
// Patchy clumps: smooth deterministic noise, bare ground between patches.
function patchNoise(x,z){return Math.sin(x*.34+1.7)+Math.sin(z*.29-.6)+Math.sin((x+z)*.13);}
function grassSpot(x,z){
 if(Math.abs(x)>29.2||Math.abs(z)>29.2)return false;
 if(inRect(x,z,HOUSE,.4))return false;                    // house interior
 if(Math.abs(x)<13&&Math.abs(z)<13&&patchNoise(x,z)<2.25)return false; // centre field almost clear
 if(Math.abs(x)<2.4&&Math.abs(z)>6)return false;          // spawn-centre paths
 if(Math.abs(x)<5.6&&Math.abs(Math.abs(z)-24)<5.6)return false; // spawn pads
 if(patchNoise(x,z)<.15)return false;                      // patchy: bare ground between clumps
 for(const c of DUEL_WORLD.COVER)
  if(Math.abs(x-c.x)<c.w/2+.25&&Math.abs(z-c.z)<c.d/2+.25)return false;
 return true;
}
function hillHeight(x,z){
 for(const p of DUEL_WORLD.PLATFORMS)if(inRect(x,z,p))return p.h;
 for(const r of DUEL_WORLD.RAMPS)if(inRect(x,z,r)){
  const ax=r.axis||'z',t=((ax==='x'?x:z)-r[ax+'0'])/(r[ax+'1']-r[ax+'0']);
  return r.h*(r.high==='max'?t:1-t);
 }
 return 0;
}
// One crossed-quad tuft (2 quads = 4 triangles), tapered toward the top.
function tuftGeometry(THREE){
 const pos=[],nor=[],idx=[];
 for(const a of [0,Math.PI/2]){
  const dx=Math.cos(a)*.13,dz=Math.sin(a)*.13,base=pos.length/3;
  pos.push(-dx,0,-dz, dx,0,dz, dx*.35,.27,dz*.35, -dx*.35,.27,-dz*.35);
  for(let i=0;i<4;i++)nor.push(0,1,0);
  idx.push(base,base+1,base+2,base,base+2,base+3);
 }
 const g=new THREE.BufferGeometry();
 g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
 g.setAttribute('normal',new THREE.Float32BufferAttribute(nor,3));
 g.setIndex(idx);return g;
}

export function buildDuel({THREE,scene,box,cylinder,ring,mat,materials,quality='balanced'}){
 const root=new THREE.Group();root.name='duel-green-hollow';scene.add(root);
 const rand=rng(20261228);
 // Warm daylight: pale sky, soft fog, sun + hemisphere + cool fill.
 scene.background=new THREE.Color('#b7d3de');scene.fog=new THREE.Fog('#c3d8d2',70,175);
 const sky=buildSky(THREE,scene,{top:'#7fb2d9',horizon:'#dcebd8',ground:'#5d6b45',
  sunColor:'#ffe3ae',cloudColor:'#ffffff',sunDir:[-.5,.62,.38],cloudAmount:.22,envIntensity:.42});
 scene.add(new THREE.HemisphereLight('#e8f3e4','#5d6b45',1.45));
 const sun=new THREE.DirectionalLight('#ffe3ae',3.7);sun.position.set(-34,52,26);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);
 Object.assign(sun.shadow.camera,{left:-40,right:40,top:40,bottom:-40,near:1,far:150});sun.shadow.bias=-.0002;sun.shadow.normalBias=.04;sun.shadow.radius=2.2;scene.add(sun,sun.target);
 const fill=new THREE.DirectionalLight('#9fc3d8',.5);fill.position.set(30,20,-34);scene.add(fill);
 mat('duelGrass','#82a75e',0,1);mat('duelGrassDark','#587c3e',0,1);mat('duelDirt','#8a7355',0,1);
 mat('duelDirtLight','#a08660',0,1);mat('duelWood','#8a6a48',0,.95);mat('duelWoodDark','#6d5236',0,.95);
 mat('duelStone','#9a968c',0,.95);mat('duelRock','#8d8a80',0,1);mat('duelLeaf','#4e7a3a',0,1);
 mat('duelLeafLight','#63914a',0,1);mat('duelHouse','#c9b294',0,.95);mat('duelRoof','#7a5a40',0,.95);
 // Ground: grass field, dirt centre/spawn pads/ditch lanes, worn paths.
 box(0,-.22,0,60,.44,60,materials.duelGrass,root).castShadow=false;
 box(0,-.5,0,260,.3,260,materials.duelGrassDark,root).castShadow=false;
 box(0,.012,0,15,.024,15,materials.duelDirt,root).castShadow=false;
 for(const z of [24,-24])box(0,.012,z,9,.024,9,materials.duelDirt,root).castShadow=false;
 for(const x of [-27,27])box(x,.012,0,4.4,.024,26,materials.duelDirt,root).castShadow=false;
 // Dirt paths spawn->centre and centre->hill/house (visual only, flat).
 const path=(x,z,w,d)=>box(x,.016,z,w,.02,d,materials.duelDirtLight,root).castShadow=false;
 path(0,15,2.6,13);path(0,-15,2.6,13);path(-9,-8,15,2.2);path(9,8,15,2.2);
 // Ground variation patches: one instanced draw, dirt/dry-grass tones.
 {
  const geo=new THREE.CircleGeometry(1,10),m=new THREE.MeshStandardMaterial({roughness:1});
  const patches=new THREE.InstancedMesh(geo,m,240),d=new THREE.Object3D(),col=new THREE.Color();
  const tones=['#7d9a52','#87a05a','#97835e','#6b8c49','#a08660'];
  for(let i=0;i<240;i++){
   const x=(rand()-.5)*58,z=(rand()-.5)*58;
   d.position.set(x,.014+hillHeight(x,z),z);d.rotation.set(-Math.PI/2,0,rand()*Math.PI);
   const s=.8+rand()*2.4;d.scale.set(s,s*(.6+rand()*.6),1);d.updateMatrix();
   patches.setMatrixAt(i,d.matrix);patches.setColorAt(i,col.set(tones[i%tones.length]));
  }
  patches.receiveShadow=true;patches.name='duel-ground-patches';root.add(patches);
 }
 // Centre zone ring, always visible so both sides know where it opens.
 const zoneRing=ring(DUEL_ZONE.x,.06,DUEL_ZONE.z,DUEL_ZONE.radius,.14,materials.duelLeafLight,root);
 zoneRing.rotation.x=Math.PI/2;zoneRing.castShadow=false;
 // Distant hills + clouds outside the arena (instanced, no collision).
 {
  const hills=new THREE.InstancedMesh(new THREE.ConeGeometry(1,1,7),
   new THREE.MeshStandardMaterial({color:'#6d8a5c',roughness:1,flatShading:true}),26);
  const d=new THREE.Object3D();
  for(let i=0;i<26;i++){const a=i/26*Math.PI*2+rand()*.15,r=95+rand()*45,h=14+rand()*20;
   d.position.set(Math.sin(a)*r,h/2-1,Math.cos(a)*r);d.scale.set(26+rand()*22,h,26+rand()*22);
   d.rotation.y=rand()*Math.PI;d.updateMatrix();hills.setMatrixAt(i,d.matrix);}
  hills.name='duel-distant-hills';root.add(hills);
 }
 const clouds=new THREE.Group();clouds.name='duel-clouds';scene.add(clouds);
 {
  // White soft clouds: unlit basic material (no dark shaded underside),
  // rounded overlapping puffs in clusters, translucent, high and slow.
  const cm=new THREE.MeshBasicMaterial({color:'#ffffff',transparent:true,opacity:.62,depthWrite:false,fog:false});
  const clusters=14,per=6,puff=new THREE.InstancedMesh(new THREE.SphereGeometry(1,18,12),cm,clusters*per),d=new THREE.Object3D();
  let n=0;
  for(let i=0;i<clusters;i++){
   const cx=(rand()-.5)*260,cz=(rand()-.5)*260,cy=62+rand()*22,spread=7+rand()*7;
   for(let j=0;j<per;j++){
    const t=j/(per-1)-.5,r=spread*(.55-Math.abs(t)*.55)*(0.85+rand()*.3);
    d.position.set(cx+t*spread*1.7,cy+(rand()-.5)*2.2-Math.abs(t)*1.6,cz+(rand()-.5)*spread*.55);
    d.scale.set(r,r*.48,r*.72);d.rotation.set(0,rand()*Math.PI,0);d.updateMatrix();
    puff.setMatrixAt(n++,d.matrix);
   }
  }
  puff.name='duel-cloud-puffs';puff.renderOrder=-1;clouds.add(puff);
 }
 // Cover pieces. Foliage (tree canopies) is collected for one instanced draw.
 const canopySpots=[];
 for(const c of DUEL_WORLD.COVER){
  const y=c.y||0;
  if(c.kind==='tree'){
   cylinder(c.x,y+c.h/2,c.z,.26,c.h,materials.duelWoodDark,root,8);
   const branch=cylinder(c.x+.45,y+c.h-.5,c.z,.11,1.6,materials.duelWoodDark,root,6);
   branch.rotation.z=-.7;
   canopySpots.push([c.x,y+c.h+1.15,c.z,2.0],[c.x+.85,y+c.h+1.9,c.z-.45,1.35],
    [c.x-.8,y+c.h+1.7,c.z+.5,1.2],[c.x+.1,y+c.h+2.6,c.z+.15,1.05]);
   continue;
  }
  if(c.kind==='rock'){
   const rock=new THREE.Mesh(new THREE.IcosahedronGeometry(Math.max(c.w,c.d)*.62,0),materials.duelRock);
   rock.position.set(c.x,y+c.h/2,c.z);rock.scale.y=c.h/Math.max(c.w,c.d)*1.15;
   rock.rotation.y=(c.x*7+c.z*3)%Math.PI;rock.castShadow=true;rock.receiveShadow=true;root.add(rock);
   continue;
  }
  if(c.kind==='log'){
   const log=cylinder(c.x,y+c.h/2,c.z,c.h/2,Math.max(c.w,c.d),materials.duelWood,root,10);
   log.rotation.z=c.w>=c.d?Math.PI/2:0;if(c.w<c.d)log.rotation.x=Math.PI/2;
   continue;
  }
  const inHouse=c.kind==='wall'&&c.h>=3;
  const base=c.kind==='crate'?materials.duelWood:c.kind==='perimeter'?materials.duelWoodDark
   :inHouse?materials.duelHouse:materials.duelStone;
  box(c.x,y+c.h/2,c.z,c.w,c.h,c.d,base,root);
  if(c.kind==='crate'){box(c.x,y+c.h+.03,c.z,c.w+.06,.07,c.d+.06,materials.duelWoodDark,root);
   box(c.x,y+c.h/2,c.z+(c.d/2+.02),c.w*.9,.12,.03,materials.duelWoodDark,root);}
  if(inHouse){ // stone foundation + timber top beam on house walls
   box(c.x,.28,c.z,c.w+.1,.56,c.d+.1,materials.duelStone,root);
   box(c.x,c.h-.12,c.z,c.w+.08,.24,c.d+.08,materials.duelWoodDark,root);
  }
  if(c.kind==='perimeter')for(let t=-28;t<=28;t+=4){
   if(c.w>c.d)box(t,c.h+.35,c.z,.22,.7,.22,materials.duelWoodDark,root);
   else box(c.x,c.h+.35,t,.22,.7,.22,materials.duelWoodDark,root);
  }
 }
 // Hill platform (strata sides, grass top) + ramps, broken house half roof.
 for(const p of DUEL_WORLD.PLATFORMS){
  box((p.x0+p.x1)/2,p.h/2,(p.z0+p.z1)/2,p.x1-p.x0,p.h,p.z1-p.z0,materials.duelDirt,root);
  box((p.x0+p.x1)/2,p.h*.45,(p.z0+p.z1)/2,p.x1-p.x0+.15,.35,p.z1-p.z0+.15,materials.duelStone,root);
  box((p.x0+p.x1)/2,p.h+.02,(p.z0+p.z1)/2,p.x1-p.x0,.05,p.z1-p.z0,materials.duelGrass,root);
 }
 for(const r of DUEL_WORLD.RAMPS)buildRamp({THREE,scene:root,box},r,materials.duelGrassDark,materials.duelDirt);
 for(const r of DUEL_WORLD.ROOFS){
  box(r.x,r.y,r.z,r.w,.22,r.d,materials.duelRoof,root);
  for(let x=r.x-r.w/2+.6;x<r.x+r.w/2;x+=1.8)box(x,r.y+.16,r.z,.14,.12,r.d,materials.duelWood,root);
  // Broken edge: a few fallen planks inside the house.
  for(let i=0;i<4;i++){const plank=box(14.5+i*2.2,.09,18.5+(i%2)*1.4,1.9,.09,.32,materials.duelWood,root);
   plank.rotation.y=.4+i*.5;}
 }
 // Bushes: dense opaque foliage clusters matching the concealment volumes,
 // one instanced draw. Both sides are hidden equally (see duel.js).
 {
  const spots=[];
  for(const b of DUEL_BUSHES){
   spots.push([b.x,.78,b.z,1.18],[b.x+.72,.62,b.z+.4,.82],[b.x-.72,.66,b.z-.35,.86],
    [b.x+.3,1.28,b.z-.45,.78],[b.x-.35,1.22,b.z+.5,.74],[b.x,.45,b.z+.75,.7]);
  }
  const geo=new THREE.IcosahedronGeometry(1,1);
  const m=new THREE.MeshStandardMaterial({roughness:1,flatShading:true});
  const bushes=new THREE.InstancedMesh(geo,m,spots.length),d=new THREE.Object3D(),col=new THREE.Color();
  const tones=['#4e7a3a','#5c8a42','#426e33','#63914a'];
  spots.forEach(([x,y,z,s],i)=>{
   d.position.set(x,y,z);d.scale.set(s,s*.82,s);d.rotation.y=rand()*Math.PI;d.updateMatrix();
   bushes.setMatrixAt(i,d.matrix);bushes.setColorAt(i,col.set(tones[i%tones.length]));
  });
  bushes.castShadow=true;bushes.receiveShadow=true;bushes.name='duel-bushes';root.add(bushes);
 }
 // Tree canopies: one instanced draw.
 {
  const geo=new THREE.IcosahedronGeometry(1,1);
  const m=new THREE.MeshStandardMaterial({roughness:1,flatShading:true});
  const canopy=new THREE.InstancedMesh(geo,m,canopySpots.length),d=new THREE.Object3D(),col=new THREE.Color();
  const tones=['#4e7a3a','#63914a','#557f3c','#6d9a4e'];
  canopySpots.forEach(([x,y,z,s],i)=>{
   d.position.set(x,y,z);d.scale.set(s,s*.85,s);d.rotation.y=rand()*Math.PI;d.updateMatrix();
   canopy.setMatrixAt(i,d.matrix);canopy.setColorAt(i,col.set(tones[i%tones.length]));
  });
  canopy.castShadow=true;canopy.name='duel-canopy';root.add(canopy);
 }
 // Instanced grass: allocated once at the high count, drawn count follows
 // quality. No per-frame work — static matrices, instance colours.
 const grassMax=DUEL_PERF.grass.high;
 const grassMat=new THREE.MeshStandardMaterial({roughness:1,side:THREE.DoubleSide});
 const windUniform={value:0};
 grassMat.onBeforeCompile=shader=>{
  shader.uniforms.uWindTime=windUniform;
  shader.vertexShader='uniform float uWindTime;\n'+shader.vertexShader.replace(
   '#include <begin_vertex>',`#include <begin_vertex>
   #ifdef USE_INSTANCING
    {float phase=instanceMatrix[3].x*.35+instanceMatrix[3].z*.27;
     float bend=transformed.y*transformed.y*2.4;
     transformed.x+=sin(uWindTime*2.2+phase)*bend*.16;
     transformed.z+=cos(uWindTime*1.7+phase*1.3)*bend*.10;}
   #endif`);
 };
 grassMat.customProgramCacheKey=()=>'duel-grass-wind';
 const grass=new THREE.InstancedMesh(tuftGeometry(THREE),grassMat,grassMax);
 grass.name='duel-grass';grass.castShadow=false;grass.receiveShadow=true;
 {
  const d=new THREE.Object3D(),col=new THREE.Color(),tones=['#9cbc74','#8fb268','#a9c67f','#84a862','#b5cf8d'];
  let placed=0,guard=0;
  while(placed<grassMax&&guard++<grassMax*14){
   const x=(rand()-.5)*58.6,z=(rand()-.5)*58.6;
   if(!grassSpot(x,z))continue;
   const s=.7+rand()*.55;
   d.position.set(x,hillHeight(x,z),z);d.rotation.y=rand()*Math.PI;
   d.scale.set(s,s*(0.55+rand()*.45),s); // max ~0.34m tall
d.updateMatrix();
   grass.setMatrixAt(placed,d.matrix);
   grass.setColorAt(placed,col.set(tones[(rand()*tones.length)|0]));
   placed++;
  }
  grass.count=Math.min(placed,duelGrassCount(quality));
  grass.userData.placed=placed;
 }
 root.add(grass);
 // Batch the many static boxes into a few draws (instanced meshes skipped).
 root.updateMatrixWorld(true);batchMeshSiblings(THREE,root);
 // Pollen motes, corner pennants on the perimeter fence, drifting clouds
 // and grass wind — all driven from one frozen-when-reduced-motion clock.
 const motes=buildMotes(THREE,scene,{count:300,bounds:{x:29,z:29,y0:.3,y1:4},
  color:'#fff3c4',size:1.6,opacity:.32,wind:[.4,.03,.16],seed:99});
 const flags=[
  buildFlag(THREE,scene,{x:28.6,y:3.1,z:28.6,w:1.6,h:.5,color:'#c65a28',stripe:'#f2e8d0',ry:-.7,seed:11,pole:2}),
  buildFlag(THREE,scene,{x:-28.6,y:3.1,z:-28.6,w:1.6,h:.5,color:'#3c6b74',stripe:'#f2e8d0',ry:2.4,seed:12,pole:2}),
 ];
 const clock=ambienceClock(),dust=new THREE.Group();scene.add(dust);
 const environment={
  grass,
  setQuality(q){grass.count=Math.min(grass.userData.placed,duelGrassCount(q));sky.setQuality(q);motes.setQuality(q);},
  update(now,camera,motion=true){
   const time=clock.tick(now,motion);
   sky.update(time,camera);motes.update(time);windUniform.value=time;
   for(const flag of flags)flag.update(time);
   clouds.position.x=Math.sin(time*.003)*9;
  }
 };
 return{sun,dust,environment};
}
