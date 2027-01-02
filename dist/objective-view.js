import {objectiveGoal} from './objectives.js?v=45.1';
import {buildMolotovModel,animateMolotovFlame,molotovSpin} from './molotov-model.js?v=45.1';
import {buildFragModel,applyFragPin,fragSpin} from './frag-model.js?v=45.1';
import {buildSmokeModel,applySmokePin,smokeSpin} from './smoke-model.js?v=45.1';
import {MOLOTOV,molotovRadiusAt} from './molotov.js?v=45.1';
import {fireCountsFor,flameFlicker} from './reduced-motion.js?v=45.1';
// Small world markers and visible fused projectiles. No global enemy outlines.
export function buildObjectiveView({THREE,scene,box,cylinder,ring,materials,floorHeight=()=>0}){
 // Fire conforms to the surface it burns on: flame bases, pool glow,
 // edge ring and scorch sample the real floor height, so a pool on
 // the watchtower balcony or the stair slope never floats over the
 // edge or hangs flat across the steps. Parts of the pool that spill
 // past a drop (balcony edge) are clipped, matching the damage band.
 const surfaceDy=(f,x,z)=>{const dy=floorHeight(f.x+x,f.z+z)-f.y;return dy<-1.7?null:Math.min(1.7,dy);};
 const conformPlane=(geo,f,scale)=>{const pos=geo.attributes.position;
  for(let i=0;i<pos.count;i++){const dy=surfaceDy(f,pos.getX(i)*scale,-pos.getY(i)*scale);pos.setZ(i,dy===null?-1.7:dy);}
  pos.needsUpdate=true;};
 const root=new THREE.Group();scene.add(root);const amber=new THREE.MeshBasicMaterial({color:'#ffca78'}),green=new THREE.MeshBasicMaterial({color:'#93efbc'}),grenadeMat=new THREE.MeshStandardMaterial({color:'#5a634b',roughness:.85,metalness:.2}),lightMat=new THREE.MeshBasicMaterial({color:'#ff8d58'});
 const marker=new THREE.Group();root.add(marker);const ground=ring(0,.035,0,2.5,.06,amber,marker);ground.rotation.x=-Math.PI/2;
 const beamMat=new THREE.MeshBasicMaterial({color:'#ffb347',transparent:true,opacity:.16,blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide});
 const beam=new THREE.Mesh(new THREE.CylinderGeometry(1,1,34,24,1,true),beamMat);beam.position.y=17;beam.renderOrder=5;marker.add(beam);
 const discMat=new THREE.MeshBasicMaterial({color:'#ffb347',transparent:true,opacity:.14,blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide});
 const disc=new THREE.Mesh(new THREE.CircleGeometry(2.5,40),discMat);disc.rotation.x=-Math.PI/2;disc.position.y=.02;disc.renderOrder=4;marker.add(disc);
 const device=new THREE.Group();marker.add(device);box(0,.19,0,.5,.38,.35,materials.dark,device);box(0,.39,0,.44,.035,.28,amber,device);cylinder(0,.7,0,.024,.6,materials.edge,device,8);
 const diamond=new THREE.Mesh(new THREE.OctahedronGeometry(.18),amber);diamond.position.y=1.5;marker.add(diamond);
 const grenadeGeo=new THREE.IcosahedronGeometry(.12,1),fuses=new Map(),projectilePool={}; // thrown models pooled by kind, shared assets
 
 // Molotov fire: billboarded flame sprites with a procedural canvas texture.
 // No cone geometry anywhere in the fire — cones read as solid triangles.
 const flameTex=makeMolotovFlameTexture(THREE),softTex=makeSoftDiscTexture(THREE),scorchTex=makeScorchTexture(THREE);
 const flameGeo=new THREE.PlaneGeometry(1,1);flameGeo.translate(0,.5,0);
 const flameMat=new THREE.MeshBasicMaterial({map:flameTex,transparent:true,opacity:.75,blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide,toneMapped:false});
 const emberMat=new THREE.PointsMaterial({map:softTex,color:'#ffb347',size:.11,transparent:true,opacity:.95,blending:THREE.AdditiveBlending,depthWrite:false,sizeAttenuation:true,toneMapped:false});
 const smokeMat=new THREE.MeshBasicMaterial({map:softTex,color:'#3d3d3d',transparent:true,opacity:.20,depthWrite:false,side:THREE.DoubleSide});
 const glowMat=new THREE.SpriteMaterial({map:softTex,color:'#ff6a12',transparent:true,opacity:.20,blending:THREE.AdditiveBlending,depthWrite:false,toneMapped:false});
 const groundGlowMat=new THREE.MeshBasicMaterial({map:softTex,color:'#e64a12',transparent:true,opacity:.5,blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide,toneMapped:false});
 const fires=new Map(),scorches=new Map();let fireCounts=fireCountsFor('high',false); // full allocation; game setQuality scales count down
 const shardMat=new THREE.MeshBasicMaterial({color:'#7fd8a0',transparent:true,opacity:.9});
 const splashMat=new THREE.MeshBasicMaterial({color:'#ff8a30',transparent:true,opacity:.85,blending:THREE.AdditiveBlending,depthWrite:false,toneMapped:false});
 const shardGeo=new THREE.TetrahedronGeometry(.035);const shards=[];
 const leverMat=new THREE.MeshStandardMaterial({color:'#6b6f5e',roughness:.4,metalness:.6});
 const leverGeo=new THREE.BoxGeometry(.018,.16,.038);
 // Shard/splash/lever pieces are pooled meshes: a burst reuses dead
 // pieces (same shared geometry/material) instead of allocating 40
 // new meshes + userData objects per molotov impact.
 const shardPool=[];let shardsAllocated=0;
 function takeShard(geo,mat,name){
  let m=shardPool.pop();
  if(!m){shardsAllocated++;m=new THREE.Mesh(geo,mat);m.userData={vx:0,vy:0,vz:0,life:0,spin:0,floor:0,bounced:false};root.add(m);}
  m.geometry=geo;m.material=mat;m.name=name;m.visible=true;m.rotation.set(0,0,0);m.scale.setScalar(1);
  return m;
 }
 function setShard(m,x,y,z,vx,vy,vz,life,spin,floor,bounced){
  const u=m.userData;u.vx=vx;u.vy=vy;u.vz=vz;u.life=life;u.spin=spin;u.floor=floor;u.bounced=bounced;
  m.position.set(x,y,z);shards.push(m);
 }
 // The safety lever flips off at release and flies separately, then settles.
 function burstLever(x,y,z){setShard(takeShard(leverGeo,leverMat,'frag-lever-piece'),x,y+.1,z,1.4,2.6,.8,1.1,14,y-1.4,false);}
 // Glass shards + fuel splash on impact: fly out, bounce once on the
 // ground, glint, settle. Pooled pieces, phone-safe.
 function burstShards(x,y,z){for(let i=0;i<22;i++){const a=i/22*Math.PI*2;setShard(takeShard(shardGeo,shardMat,'molotov-shard'),x,y+.15,z,Math.cos(a)*(1.2+(i%4)*.6),2.2+(i%5)*.6,Math.sin(a)*(1.2+(i%3)*.6),.9,6+i,y+.03,false);}
  for(let i=0;i<18;i++){const a=i/18*Math.PI*2+.2;const m=takeShard(shardGeo,splashMat,'molotov-splash');m.scale.setScalar(.8);setShard(m,x,y+.2,z,Math.cos(a)*(2+(i%3)*.9),1.4+(i%4)*.5,Math.sin(a)*(2+(i%3)*.9),.5,3+i,y+.03,true);}}
 const matrix=new THREE.Matrix4(),quat=new THREE.Quaternion(),euler=new THREE.Euler(),pos=new THREE.Vector3(),scl=new THREE.Vector3(),tint=new THREE.Color();
 const FLAMES=MOLOTOV_FIRE_BUDGET.flames,EMBERS=MOLOTOV_FIRE_BUDGET.embers,SMOKE=MOLOTOV_FIRE_BUDGET.smoke;
 // Fire rigs are pooled: flames/embers/smoke instanced meshes, glow,
 // edge ring and the point light are built once per slot and reused
 // for the next molotov. Only the per-fire seed values are rewritten.
 const firePool=[],scorchPool=[];let firesAllocated=0;
 // Fixed fire-light pool, created once at startup at intensity 0 and
 // added straight to the scene (never under the toggleable root), like
 // the pooled blast light. A point light appearing/disappearing changes
 // the light count in every lit material's shader program, so the old
 // per-rig light forced a full shader recompile on every molotov
 // impact and again when the fire died. Now the count never changes
 // during gameplay: fires only move/brighten these four lights, and
 // fires past the fourth still draw flames, just without a light.
 const FIRE_LIGHTS=4,FIRE_RIGS=8,fireLights=[];
 for(let i=0;i<FIRE_LIGHTS;i++){const light=new THREE.PointLight('#ff8a30',0,11,1.6);light.name='pooled-fire-light';scene.add(light);fireLights.push(light);}
 const lightSlots=Array.from({length:16},()=>({f:null,fade:0,d2:0}));let lightSlotCount=0;
 function buildFireRig(){
  firesAllocated++;
  const mesh=new THREE.Group();mesh.name='molotov-fire';
  const ground=new THREE.Mesh(new THREE.PlaneGeometry(1,1,20,20),groundGlowMat);ground.name='molotov-ground-glow';ground.rotation.x=-Math.PI/2;ground.position.y=.045;ground.scale.setScalar(6.4);ground.renderOrder=3;mesh.add(ground);
  // Bright pool edge: the exact damage boundary, scaled with the pool.
  const edge=new THREE.Mesh(new THREE.RingGeometry(MOLOTOV.radius-.14,MOLOTOV.radius,56),new THREE.MeshBasicMaterial({color:'#ffb347',transparent:true,opacity:.55,blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide,toneMapped:false}));
  edge.name='molotov-edge';edge.rotation.x=-Math.PI/2;edge.position.y=.06;edge.renderOrder=4;mesh.add(edge);
  const flames=new THREE.InstancedMesh(flameGeo,flameMat,FLAMES);flames.name='molotov-flames';flames.instanceMatrix.setUsage(THREE.DynamicDrawUsage);flames.frustumCulled=false;flames.renderOrder=8;mesh.add(flames);
  const flameSeeds=[];
  for(let i=0;i<FLAMES;i++){flameSeeds.push({x:0,z:0,phase:0,speed:1,h:1,w:.3,flick:10,sway:0});flames.setColorAt(i,tint.set(['#ff9a3d','#ff7a1e','#ff5a12','#ffb35c'][i%4]));}
  if(flames.instanceColor)flames.instanceColor.needsUpdate=true;
  const emberGeo=new THREE.BufferGeometry();emberGeo.setAttribute('position',new THREE.BufferAttribute(new Float32Array(EMBERS*3),3).setUsage(THREE.DynamicDrawUsage));
  const embers=new THREE.Points(emberGeo,emberMat);embers.name='molotov-embers';embers.frustumCulled=false;embers.renderOrder=9;mesh.add(embers);
  const emberSeeds=[];for(let i=0;i<EMBERS;i++)emberSeeds.push({x:0,z:0,phase:0,speed:.5,drift:0});
  const smoke=new THREE.InstancedMesh(flameGeo,smokeMat,SMOKE);smoke.name='molotov-smoke';smoke.instanceMatrix.setUsage(THREE.DynamicDrawUsage);smoke.frustumCulled=false;smoke.renderOrder=7;mesh.add(smoke);
  const smokeSeeds=[];for(let i=0;i<SMOKE;i++)smokeSeeds.push({x:0,z:0,phase:0,speed:.2});
  const glow=new THREE.Sprite(glowMat.clone());glow.name='molotov-glow';glow.scale.set(5.4,2.1,1);glow.position.y=.7;glow.renderOrder=6;mesh.add(glow);
  mesh.userData={flames,flameSeeds,embers,emberSeeds,smoke,smokeSeeds,glow,edge,ground};
  mesh.visible=false;root.add(mesh);return mesh;
 }
 function seedFireRig(mesh,f){
  let seed=(f.id*2654435761)>>>0;const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
  const u=mesh.userData;
  for(let i=0;i<FLAMES;i++){
   const a=rand()*Math.PI*2,r=2.95*Math.sqrt(rand()),centre=1-r/3.4,s=u.flameSeeds[i];
   s.x=Math.cos(a)*r;s.z=Math.sin(a)*r;s.phase=rand();s.speed=.7+rand()*1.1;s.h=(.55+centre*.75)*(.65+rand()*.7);s.w=.2+rand()*.24;s.flick=8+rand()*14;s.sway=rand()*Math.PI*2;
  }
  for(let i=0;i<EMBERS;i++){const a=rand()*Math.PI*2,r=2.5*Math.sqrt(rand()),s=u.emberSeeds[i];s.x=Math.cos(a)*r;s.z=Math.sin(a)*r;s.phase=rand();s.speed=.35+rand()*.55;s.drift=rand()*Math.PI*2;}
  for(let i=0;i<SMOKE;i++){const s=u.smokeSeeds[i];s.x=(rand()-.5)*2.4;s.z=(rand()-.5)*2.4;s.phase=rand();s.speed=.16+rand()*.12;}
  for(const s of [...u.flameSeeds,...u.emberSeeds,...u.smokeSeeds])s.dy=surfaceDy(f,s.x,s.z);
  conformPlane(u.ground.geometry,f,6.4);
  conformPlane(u.edge.geometry,f,1);
  return rand;
 }
 function buildScorch(){
  const scorch=new THREE.Mesh(new THREE.PlaneGeometry(1,1,20,20),new THREE.MeshBasicMaterial({map:scorchTex,color:'#17100b',transparent:true,opacity:.88,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2}));
  scorch.name='molotov-scorch';scorch.rotation.x=-Math.PI/2;scorch.renderOrder=2;scorch.visible=false;root.add(scorch);return scorch;
 }
 // Every rig and scorch (and therefore every fire material/geometry)
 // is built once here at startup, never on impact. prepare() then
 // precompiles their shaders at load.
 for(let i=0;i<FIRE_RIGS;i++)firePool.push(buildFireRig());
 for(let i=0;i<6;i++)scorchPool.push(buildScorch());
 function buildFire(f){
  let mesh=firePool.pop();
  if(!mesh){ // more than FIRE_RIGS simultaneous fires: steal the oldest visual rig
   const oldest=fires.entries().next().value;fires.delete(oldest[0]);mesh=oldest[1];
  }
  const rand=seedFireRig(mesh,f);
  mesh.visible=true;mesh.scale.set(1,1,1);
  // Scorch is a separate pooled decal: it outlives the fire by 25s,
  // so it cannot ride inside the reused rig.
  let scorch=scorchPool.pop();
  if(!scorch){const oldest=[...scorches.entries()].find(([,sc])=>sc.deadAt)||scorches.entries().next().value;if(oldest){scorches.delete(oldest[0]);scorch=oldest[1].mesh;}}
  scorch.visible=true;scorch.material.opacity=.88;scorch.rotation.z=0;
  conformPlane(scorch.geometry,f,6.4);
  scorch.scale.setScalar(.01);scorch.position.set(f.x,f.y+.025,f.z);
  scorches.set(f.id,{mesh:scorch,deadAt:0});
  fires.set(f.id,mesh);return mesh;
 }
 function releaseFire(id,mesh){
  fires.delete(id);mesh.visible=false;firePool.push(mesh);
 }
 return{setQuality(quality,touch=false){fireCounts=fireCountsFor(quality,touch);},fireCounts:()=>fireCounts,poolStats:()=>({firesAllocated,firesPooled:firePool.length,shardsAllocated,shardsPooled:shardPool.length,scorchesPooled:scorchPool.length,fireLights:fireLights.length,fireLightsLit:fireLights.filter(l=>l.intensity>0).length}),prepare(renderer,camera){const rigs=[...firePool,...fires.values()],scs=[...scorchPool,...[...scorches.values()].map(sc=>sc.mesh)],wasRoot=root.visible,was=rigs.map(m=>m.visible),wasSc=scs.map(m=>m.visible);root.visible=true;for(const m of rigs)m.visible=true;for(const m of scs)m.visible=true;const ready=renderer.compileAsync(scene,camera);rigs.forEach((m,i)=>m.visible=was[i]);scs.forEach((m,i)=>m.visible=wasSc[i]);root.visible=wasRoot;return ready;},update(g,time,visible,camera,reducedMotion=false){
  root.visible=visible;const goal=objectiveGoal(g);marker.visible=!!goal&&visible;
  if(goal){marker.position.set(goal.x,goal.y||0,goal.z);const exfil=goal.kind==='extract';ground.scale.setScalar(goal.radius/2.5);disc.scale.setScalar(goal.radius/2.5);beam.scale.set(goal.radius*.62,1,goal.radius*.62);beamMat.color.set(exfil?'#57e89a':'#ffb347');discMat.color.set(exfil?'#57e89a':'#ffb347');beamMat.opacity=reducedMotion?.15:.13+Math.sin(time*2.4)*.035;ground.material=diamond.material=exfil?green:amber;device.visible=!exfil;diamond.rotation.y=reducedMotion?.6:time*.8;diamond.position.y=reducedMotion?1.5:1.5+Math.sin(time*2)*.08;}
  const ids=new Set(g.grenades.map(b=>b.id));
  for(const [id,mesh] of fuses)if(!ids.has(id)){if(mesh.userData.kind==='molotov'){const pool=(g.fires||[]).reduce((best,f)=>{const d=Math.hypot(f.x-mesh.position.x,f.z-mesh.position.z);return d<5&&(!best||d<best.d)?{f,d}:best;},null);
    // Shards burst and settle at the pool base, not mid-air where the
    // bottle smashed a wall above the floor the fuel ran down to.
    if(pool)burstShards(pool.f.x,pool.f.y,pool.f.z);else burstShards(mesh.position.x,mesh.position.y,mesh.position.z);}
   mesh.visible=false;fuses.delete(id);const pk=mesh.userData.kind;if((projectilePool[pk]||[]).length<3)(projectilePool[pk]||(projectilePool[pk]=[])).push(mesh);else root.remove(mesh);}
  for(let i=shards.length-1;i>=0;i--){const m=shards[i],u=m.userData;u.life-=.016;u.vy-=12*.016;m.position.x+=u.vx*.016;m.position.y+=u.vy*.016;m.position.z+=u.vz*.016;
   if(m.position.y<u.floor){m.position.y=u.floor;if(!u.bounced&&u.vy<-1){u.bounced=true;u.vy*=-.35;u.vx*=.6;u.vz*=.6;}else{u.vy=0;u.vx*=.8;u.vz*=.8;}}
   m.rotation.x+=u.spin*.016;m.rotation.y+=u.spin*.7*.016;if(u.life<=0){m.visible=false;shards.splice(i,1);if(shardPool.length<96)shardPool.push(m);else root.remove(m);}}
  for(const b of g.grenades){let mesh=fuses.get(b.id);if(!mesh){mesh=(projectilePool[b.kind]||[]).pop();if(mesh){mesh.visible=true;mesh.rotation.set(0,0,0);if(b.kind!=='molotov')burstLever(b.x,b.y,b.z);fuses.set(b.id,mesh);}else{mesh=new THREE.Group();mesh.userData.kind=b.kind;
   if(b.kind==='molotov'){mesh.add(buildMolotovModel(THREE,{scale:1.15}));}
   else if(b.kind==='frag'){const grenade=buildFragModel(THREE,{scale:1.2});applyFragPin(grenade,1,true);mesh.add(grenade);
    const light=new THREE.Mesh(grenadeGeo,lightMat);light.scale.setScalar(.2);light.position.y=.16;light.name='fuse-light';mesh.add(light);
    burstLever(b.x,b.y,b.z);}
   else{const can=buildSmokeModel(THREE,{scale:1.15});applySmokePin(can,1,true);mesh.add(can);burstLever(b.x,b.y,b.z);}
   root.add(mesh);fuses.set(b.id,mesh);}}
   mesh.position.set(b.x,b.y,b.z);
   if(b.kind==='molotov'){const spin=molotovSpin(time,b.id);mesh.rotation.set(spin.x,spin.y,spin.z);animateMolotovFlame(mesh.children[0],time,b.id);}
   else if(b.kind==='frag'){const spin=fragSpin(time,b.id);mesh.rotation.set(spin.x,spin.y,spin.z);
    const light=mesh.getObjectByName('fuse-light');if(light)light.visible=reducedMotion?true:Math.sin(time*(b.fuse<.35?44:b.fuse<1?26:14))>0;}
   else{const spin=smokeSpin(reducedMotion?0:time,b.id);mesh.rotation.set(spin.x,spin.y,reducedMotion?0:spin.z);}}
  const fireIds=new Set((g.fires||[]).map(f=>f.id));
  for(const [id,mesh] of fires)if(!fireIds.has(id)){releaseFire(id,mesh);const sc=scorches.get(id);if(sc&&!sc.deadAt)sc.deadAt=time;}
  for(const [id,sc] of scorches){if(sc.deadAt){const left=1-(time-sc.deadAt)/MOLOTOV.scorchSeconds;if(left<=0){sc.mesh.visible=false;scorches.delete(id);scorchPool.push(sc.mesh);}else sc.mesh.material.opacity=.88*left;}}
  for(const f of g.fires||[]){
   const mesh=fires.get(f.id)||buildFire(f),u=mesh.userData;
   mesh.position.set(f.x,f.y,f.z);
   // Drawn pool = damage pool: one radius function for both. The
   // mesh scales from splash to full over the spread, shrinks while
   // smoke smothers it, and the scorch keeps the largest shape reached.
   const radius=molotovRadiusAt(f),grow=radius/MOLOTOV.radius;
   const fade=f.out?Math.max(0,1-(f.outAge||0)/MOLOTOV.extinguishSeconds):Math.min(1,f.life/1.2);
   mesh.scale.set(grow,1,grow);
   const sc=scorches.get(f.id);if(sc&&!sc.deadAt)sc.mesh.scale.setScalar(Math.max(sc.mesh.scale.x||0,6.4*grow));
   u.edge.material.opacity=.55*fade;u.edge.visible=fade>.02;
   const camX=camera?camera.position.x:f.x,camZ=camera?camera.position.z:f.z+10;
   u.flames.count=fireCounts.flames;
   for(let i=0;i<fireCounts.flames;i++){
    const s=u.flameSeeds[i],cycle=reducedMotion?s.phase:(time*s.speed+s.phase)%1;
    const flick=flameFlicker(time,s,reducedMotion);
    const lx=s.x+(reducedMotion?0:Math.sin(time*3.1+s.sway+cycle*4)*.14*cycle),lz=s.z+(reducedMotion?0:Math.cos(time*2.7+s.sway)*.08*cycle);
    const yaw=Math.atan2(camX-(f.x+lx*grow),camZ-(f.z+lz*grow));
    euler.set(0,yaw,reducedMotion?0:Math.sin(time*6+s.sway)*.10);quat.setFromEuler(euler);
    pos.set(lx,(s.dy??0)+cycle*.5,lz);
    scl.set(s.dy===null?0:s.w*(1-cycle*.35),s.dy===null?0:s.h*flick*fade*(1-cycle*.42),1);
    matrix.compose(pos,quat,scl);u.flames.setMatrixAt(i,matrix);
   }
   u.flames.instanceMatrix.needsUpdate=true;u.flames.visible=fade>.02;
   const ep=u.embers.geometry.attributes.position;
   u.embers.geometry.setDrawRange(0,fireCounts.embers);
   for(let i=0;i<fireCounts.embers;i++){
    const s=u.emberSeeds[i],cycle=reducedMotion?s.phase:(time*s.speed+s.phase)%1;
    ep.setXYZ(i,s.x+(reducedMotion?0:Math.sin(time*2+s.drift+cycle*5)*.35*cycle),s.dy===null?-10:(s.dy??0)+.25+cycle*2.7,s.z+(reducedMotion?0:Math.cos(time*1.7+s.drift)*.3*cycle));
   }
   ep.needsUpdate=true;u.embers.visible=fade>.05;
   u.smoke.count=fireCounts.smoke;
   for(let i=0;i<fireCounts.smoke;i++){
    const s=u.smokeSeeds[i],cycle=reducedMotion?s.phase:(time*s.speed+s.phase)%1;
    const lx=s.x+cycle*1.1,lz=s.z-cycle*.5,yaw=Math.atan2(camX-(f.x+lx*grow),camZ-(f.z+lz*grow));
    euler.set(0,yaw,0);quat.setFromEuler(euler);
    pos.set(lx,(s.dy??0)+1.35+cycle*2.6,lz);const w=s.dy===null?0:1.1+cycle*2.3;scl.set(w,w*1.15,1);
    matrix.compose(pos,quat,scl);u.smoke.setMatrixAt(i,matrix);
   }
   u.smoke.instanceMatrix.needsUpdate=true;u.smoke.visible=fade>.12;
   u.glow.material.opacity=.20*fade;u.glow.visible=fade>.02;
   if(lightSlotCount<lightSlots.length){const slot=lightSlots[lightSlotCount++];slot.f=f;slot.fade=fade;slot.d2=(f.x-camX)**2+(f.z-camZ)**2;}
  }
  // Nearest fires get the pooled lights; the rest burn unlit. Only
  // position/intensity change, so no shader ever recompiles.
  const order=lightSlots.slice(0,lightSlotCount).sort((a,b)=>a.d2-b.d2);
  for(let i=0;i<fireLights.length;i++){const light=fireLights[i],slot=visible?order[i]:null;
   if(slot){light.position.set(slot.f.x,slot.f.y+1.2,slot.f.z);light.intensity=fireCounts.light*slot.fade*(reducedMotion?.92:0.85+Math.sin(time*13+slot.f.id)*.15);}
   else light.intensity=0;}
  lightSlotCount=0;
 }};
}

// Perf budget per burning molotov: 96 small flame tongues (192 tris, 1 draw),
// 36 ember points (1 draw), 7 smoke billboards (1 draw), glow sprite,
// ground glow, scorch and one point light. Textures are generated once.
export const MOLOTOV_FIRE_BUDGET=Object.freeze({flames:96,embers:36,smoke:7,drawCalls:7});
// Tongue shape caps: narrow billboards (never big flat orbs), spread plus
// half width stays inside the 3.2m damage radius so visual matches damage.
export const MOLOTOV_FLAME_TONGUES=Object.freeze({maxWidth:.44,maxHeight:1.8,spread:2.95});

// Orange-red teardrop flame with transparent edges, drawn on a canvas with
// layered gradients. Falls back to generated pixels where there is no DOM
// (tests/headless) so the texture is never an external asset.
export function makeMolotovFlameTexture(THREE,doc=globalThis.document){
 const W=128,H=256;
 if(doc&&doc.createElement){
  const canvas=doc.createElement('canvas');canvas.width=W;canvas.height=H;
  const ctx=canvas.getContext('2d');ctx.clearRect(0,0,W,H);
  const tongue=(cx,baseY,tipY,halfW,lean)=>{
   ctx.beginPath();
   ctx.moveTo(cx+lean,tipY);
   ctx.bezierCurveTo(cx+halfW,tipY+(baseY-tipY)*.38,cx+halfW*.92,baseY-(baseY-tipY)*.18,cx+halfW*.55,baseY);
   ctx.quadraticCurveTo(cx,baseY+10,cx-halfW*.55,baseY);
   ctx.bezierCurveTo(cx-halfW*.92,baseY-(baseY-tipY)*.18,cx-halfW,tipY+(baseY-tipY)*.38,cx+lean,tipY);
   ctx.closePath();
  };
  const layers=[
   {cx:64,baseY:248,tipY:8,halfW:30,lean:5,stops:[[0,'rgba(150,18,2,0)'],[.28,'rgba(201,51,13,.55)'],[.62,'rgba(244,106,18,.92)'],[1,'rgba(255,150,35,1)']]},
   {cx:60,baseY:248,tipY:52,halfW:21,lean:-4,stops:[[0,'rgba(201,51,13,0)'],[.3,'rgba(244,106,18,.65)'],[.7,'rgba(255,150,35,.96)'],[1,'rgba(255,190,70,1)']]},
   {cx:67,baseY:248,tipY:104,halfW:13,lean:3,stops:[[0,'rgba(255,120,20,0)'],[.35,'rgba(255,170,45,.8)'],[1,'rgba(255,220,120,1)']]},
   {cx:63,baseY:248,tipY:178,halfW:6,lean:0,stops:[[0,'rgba(255,190,70,0)'],[1,'rgba(255,235,165,.9)']]}
  ];
  for(const L of layers){
   const grad=ctx.createLinearGradient(0,L.tipY,0,L.baseY);
   for(const [at,colour] of L.stops)grad.addColorStop(at,colour);
   tongue(L.cx,L.baseY,L.tipY,L.halfW,L.lean);ctx.fillStyle=grad;ctx.fill();
  }
  const tex=new THREE.CanvasTexture(canvas);tex.colorSpace=THREE.SRGBColorSpace;tex.magFilter=tex.minFilter=THREE.LinearFilter;return tex;
 }
 const pixels=new Uint8Array(W*H*4);
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){
  const v=y/(H-1),u=(x/(W-1))*2-1; // DataTexture row 0 is the base (flipY off), v: 0 base, 1 tip
  const halfW=.5*Math.pow(1-v,.5);
  const lean=.10*v,d=Math.abs(u-lean)/Math.max(.001,halfW);
  const alpha=Math.max(0,1-d),a=Math.pow(alpha,1.6)*Math.min(1,(1-v)*3+.15)*Math.min(1,v*10+.75);
  const heat=Math.max(0,Math.min(1,(1-v)*.82+alpha*.38-.28)),k=(y*W+x)*4;
  pixels[k]=Math.round(170+85*heat);
  pixels[k+1]=Math.round(18+205*Math.pow(heat,1.7));
  pixels[k+2]=Math.round(2+120*Math.pow(heat,4));
  pixels[k+3]=Math.round(Math.min(1,a)*255);
 }
 const tex=new THREE.DataTexture(pixels,W,H,THREE.RGBAFormat);tex.needsUpdate=true;tex.colorSpace=THREE.SRGBColorSpace;tex.magFilter=tex.minFilter=THREE.LinearFilter;return tex;
}

export function makeSoftDiscTexture(THREE,doc=globalThis.document){
 const S=128;
 if(doc&&doc.createElement){
  const canvas=doc.createElement('canvas');canvas.width=canvas.height=S;
  const ctx=canvas.getContext('2d');
  const grad=ctx.createRadialGradient(S/2,S/2,2,S/2,S/2,S/2);
  grad.addColorStop(0,'rgba(255,255,255,1)');grad.addColorStop(.4,'rgba(255,255,255,.55)');grad.addColorStop(1,'rgba(255,255,255,0)');
  ctx.fillStyle=grad;ctx.fillRect(0,0,S,S);
  const tex=new THREE.CanvasTexture(canvas);tex.magFilter=tex.minFilter=THREE.LinearFilter;return tex;
 }
 const pixels=new Uint8Array(S*S*4);
 for(let y=0;y<S;y++)for(let x=0;x<S;x++){const dx=(x-(S-1)/2)/((S-1)/2),dy=(y-(S-1)/2)/((S-1)/2),r=Math.hypot(dx,dy),k=(y*S+x)*4;pixels[k]=pixels[k+1]=pixels[k+2]=255;pixels[k+3]=Math.round(Math.pow(Math.max(0,1-r),1.6)*255);}
 const tex=new THREE.DataTexture(pixels,S,S,THREE.RGBAFormat);tex.needsUpdate=true;tex.magFilter=tex.minFilter=THREE.LinearFilter;return tex;
}

export function makeScorchTexture(THREE,doc=globalThis.document){
 const S=256;
 if(doc&&doc.createElement){
  const canvas=doc.createElement('canvas');canvas.width=canvas.height=S;
  const ctx=canvas.getContext('2d');ctx.clearRect(0,0,S,S);
  let seed=1234567;const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
  for(let i=0;i<26;i++){
   const a=rand()*Math.PI*2,r=rand()*S*.30,cx=S/2+Math.cos(a)*r,cy=S/2+Math.sin(a)*r,rad=S*(.14+rand()*.24);
   const grad=ctx.createRadialGradient(cx,cy,2,cx,cy,rad);
   grad.addColorStop(0,'rgba(10,6,4,.85)');grad.addColorStop(.7,'rgba(23,16,11,.5)');grad.addColorStop(1,'rgba(23,16,11,0)');
   ctx.fillStyle=grad;ctx.beginPath();ctx.arc(cx,cy,rad,0,Math.PI*2);ctx.fill();
  }
  const tex=new THREE.CanvasTexture(canvas);tex.magFilter=tex.minFilter=THREE.LinearFilter;return tex;
 }
 const pixels=new Uint8Array(S*S*4);
 for(let y=0;y<S;y++)for(let x=0;x<S;x++){
  const dx=(x-(S-1)/2)/((S-1)/2),dy=(y-(S-1)/2)/((S-1)/2),r=Math.hypot(dx,dy);
  const blotch=.82+.18*Math.sin(x*.11+Math.sin(y*.09)*3)+.12*Math.cos(y*.13-x*.05);
  const k=(y*S+x)*4;pixels[k]=23;pixels[k+1]=16;pixels[k+2]=11;
  pixels[k+3]=Math.round(Math.pow(Math.max(0,1-r),1.35)*blotch*255);
 }
 const tex=new THREE.DataTexture(pixels,S,S,THREE.RGBAFormat);tex.needsUpdate=true;tex.magFilter=tex.minFilter=THREE.LinearFilter;return tex;
}
