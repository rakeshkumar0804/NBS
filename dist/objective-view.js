import {objectiveGoal} from './objectives.js?v=37.1';
// Small world markers and visible fused projectiles. No global enemy outlines.
export function buildObjectiveView({THREE,scene,box,cylinder,ring,materials}){
 const root=new THREE.Group();scene.add(root);const amber=new THREE.MeshBasicMaterial({color:'#ffca78'}),green=new THREE.MeshBasicMaterial({color:'#93efbc'}),grenadeMat=new THREE.MeshStandardMaterial({color:'#5a634b',roughness:.85,metalness:.2}),lightMat=new THREE.MeshBasicMaterial({color:'#ff8d58'});
 const marker=new THREE.Group();root.add(marker);const ground=ring(0,.035,0,2.5,.06,amber,marker);ground.rotation.x=-Math.PI/2;
 const beamMat=new THREE.MeshBasicMaterial({color:'#ffb347',transparent:true,opacity:.16,blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide});
 const beam=new THREE.Mesh(new THREE.CylinderGeometry(1,1,34,24,1,true),beamMat);beam.position.y=17;beam.renderOrder=5;marker.add(beam);
 const discMat=new THREE.MeshBasicMaterial({color:'#ffb347',transparent:true,opacity:.14,blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide});
 const disc=new THREE.Mesh(new THREE.CircleGeometry(2.5,40),discMat);disc.rotation.x=-Math.PI/2;disc.position.y=.02;disc.renderOrder=4;marker.add(disc);
 const device=new THREE.Group();marker.add(device);box(0,.19,0,.5,.38,.35,materials.dark,device);box(0,.39,0,.44,.035,.28,amber,device);cylinder(0,.7,0,.024,.6,materials.edge,device,8);
 const diamond=new THREE.Mesh(new THREE.OctahedronGeometry(.18),amber);diamond.position.y=1.5;marker.add(diamond);
 const grenadeGeo=new THREE.IcosahedronGeometry(.12,1),fuses=new Map();
 const molotovMat=new THREE.MeshStandardMaterial({color:'#7a4a1e',roughness:.4,metalness:.1,emissive:'#ff6a00',emissiveIntensity:.55});
 const fireDiscMat=new THREE.MeshBasicMaterial({color:'#e64a12',transparent:true,opacity:.42,blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide});
 // Layered flames: deep red outer, orange body, small yellow core only.
 const flameOuterMat=new THREE.MeshBasicMaterial({color:'#c9330d',transparent:true,opacity:.55,blending:THREE.AdditiveBlending,depthWrite:false});
 const flameMat=new THREE.MeshBasicMaterial({color:'#f46a12',transparent:true,opacity:.72,blending:THREE.AdditiveBlending,depthWrite:false});
 const flameCoreMat=new THREE.MeshBasicMaterial({color:'#ffc93c',transparent:true,opacity:.8,blending:THREE.AdditiveBlending,depthWrite:false});
 const smokeWispMat=new THREE.MeshBasicMaterial({color:'#4a4a4a',transparent:true,opacity:.28,depthWrite:false});
 const fires=new Map(),scorches=new Map();
 return{update(g,time,visible){
  root.visible=visible;const goal=objectiveGoal(g);marker.visible=!!goal&&visible;
  if(goal){marker.position.set(goal.x,goal.y||0,goal.z);const exfil=goal.kind==='extract';ground.scale.setScalar(goal.radius/2.5);disc.scale.setScalar(goal.radius/2.5);beam.scale.set(goal.radius*.62,1,goal.radius*.62);beamMat.color.set(exfil?'#57e89a':'#ffb347');discMat.color.set(exfil?'#57e89a':'#ffb347');beamMat.opacity=.13+Math.sin(time*2.4)*.035;ground.material=diamond.material=exfil?green:amber;device.visible=!exfil;diamond.rotation.y=time*.8;diamond.position.y=1.5+Math.sin(time*2)*.08;}
  const ids=new Set(g.grenades.map(b=>b.id));for(const [id,mesh] of fuses)if(!ids.has(id)){root.remove(mesh);fuses.delete(id);}
  for(const b of g.grenades){let mesh=fuses.get(b.id);if(!mesh){mesh=new THREE.Group();mesh.add(new THREE.Mesh(grenadeGeo,b.kind==='molotov'?molotovMat:grenadeMat));const light=new THREE.Mesh(grenadeGeo,lightMat);light.scale.setScalar(.27);light.position.y=.13;mesh.add(light);root.add(mesh);fuses.set(b.id,mesh);}mesh.position.set(b.x,b.y,b.z);mesh.rotation.set(time*7,time*4,0);mesh.children[1].visible=b.kind==='molotov'||Math.sin(time*(b.fuse<.65?32:14))>0;}
  const fireIds=new Set((g.fires||[]).map(f=>f.id));
  for(const [id,mesh] of fires)if(!fireIds.has(id)){root.remove(mesh);fires.delete(id);const sc=scorches.get(id);if(sc&&!sc.deadAt)sc.deadAt=time;}
  for(const [id,sc] of scorches){if(sc.deadAt){const left=1-(time-sc.deadAt)/12;if(left<=0){root.remove(sc.mesh);sc.mesh.material.dispose();scorches.delete(id);}else sc.mesh.material.opacity=.78*left;}}
  for(const f of g.fires||[]){
   let mesh=fires.get(f.id);
   if(!mesh){
    mesh=new THREE.Group();
    const scorch=new THREE.Mesh(new THREE.CircleGeometry(3.1,36),new THREE.MeshBasicMaterial({color:'#17100b',transparent:true,opacity:.78,depthWrite:false}));
    scorch.rotation.x=-Math.PI/2;scorch.position.set(f.x,f.y+.025,f.z);scorch.renderOrder=3;root.add(scorch);scorches.set(f.id,{mesh:scorch,deadAt:0});
    const disc=new THREE.Mesh(new THREE.CircleGeometry(3.2,36),fireDiscMat);disc.rotation.x=-Math.PI/2;disc.position.y=.04;disc.renderOrder=4;mesh.add(disc);
    for(let i=0;i<14;i++){
     const a=i/14*Math.PI*2,r=i%4===0?.45:i%2?1.15:2.05,h=i%4===0?1.55:i%2?1.2:.9;
     const flame=new THREE.Group();
     const outer=new THREE.Mesh(new THREE.ConeGeometry(.42,h,7),flameOuterMat);outer.position.y=h/2;flame.add(outer);
     const body=new THREE.Mesh(new THREE.ConeGeometry(.28,h*.78,7),flameMat);body.position.y=h*.39;flame.add(body);
     const core=new THREE.Mesh(new THREE.ConeGeometry(.13,h*.42,6),flameCoreMat);core.position.y=h*.21;flame.add(core);
     flame.position.set(Math.cos(a)*r,0,Math.sin(a)*r);flame.userData={phase:i*1.7,h};mesh.add(flame);
    }
    for(let i=0;i<5;i++){const wisp=new THREE.Mesh(new THREE.SphereGeometry(.42,10,8),smokeWispMat);wisp.userData={phase:i*1.31,smoke:true};mesh.add(wisp);}
    const light=new THREE.PointLight('#ff8a30',18,11,1.6);light.position.y=1.2;mesh.add(light);
    root.add(mesh);fires.set(f.id,mesh);
   }
   mesh.position.set(f.x,f.y,f.z);
   const fade=Math.min(1,f.life/1.2),grow=Math.min(1,f.age*3+.25);
   mesh.scale.set(grow,1,grow);
   for(const child of mesh.children){
    if(child.isGroup&&child.userData.h){
     const flick=.82+Math.sin(time*11+child.userData.phase)*.24+Math.sin(time*23+child.userData.phase*2)*.08;
     child.scale.set(1,flick*fade,1);child.rotation.z=Math.sin(time*7+child.userData.phase)*.09;child.rotation.x=Math.cos(time*6+child.userData.phase)*.07;
    }
    if(child.isMesh&&child.userData.smoke){const rise=((time*.55+child.userData.phase)%1);child.position.set(Math.sin(child.userData.phase*7+rise*3)*.8,1.5+rise*2.2,Math.cos(child.userData.phase*5)*.8);child.scale.setScalar(.7+rise*1.5);child.visible=fade>.15;}
    if(child.isPointLight)child.intensity=18*fade*(0.85+Math.sin(time*13+f.id)*.15);
   }
  }
 }};
}
