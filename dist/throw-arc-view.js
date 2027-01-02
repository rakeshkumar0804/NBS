// Dotted throw-arc preview: pooled instanced dots + a landing ring.
// Points come from simulateThrow (throwables.js), the same integrator the
// real projectile uses, so the ring marks the true first impact.
const COLOURS={frag:'#ffb347',smoke:'#d7e6e8',molotov:'#ff7a2e'};
export function buildThrowArcView({THREE,scene}){
 const MAX=40,root=new THREE.Group();root.name='throw-arc';root.visible=false;scene.add(root);
 const dotGeo=new THREE.SphereGeometry(.055,8,6);
 const dotMat=new THREE.MeshBasicMaterial({color:'#ffb347',transparent:true,opacity:.9,depthWrite:false});
 const dots=new THREE.InstancedMesh(dotGeo,dotMat,MAX);
 dots.instanceMatrix.setUsage(THREE.DynamicDrawUsage);dots.frustumCulled=false;dots.renderOrder=9;root.add(dots);
 const ringMat=new THREE.MeshBasicMaterial({color:'#ffb347',transparent:true,opacity:.95,depthWrite:false,side:THREE.DoubleSide});
 const ring=new THREE.Mesh(new THREE.RingGeometry(.32,.44,28),ringMat);
 ring.rotation.x=-Math.PI/2;ring.renderOrder=9;root.add(ring);
 const matrix=new THREE.Matrix4(),quat=new THREE.Quaternion(),pos=new THREE.Vector3(),scl=new THREE.Vector3();
 return {
  show(kind,points,landing,time=0){
   const colour=COLOURS[kind]||COLOURS.frag;
   dotMat.color.set(colour);ringMat.color.set(colour);
   const n=Math.min(MAX,points.length);
   for(let i=0;i<MAX;i++){
    if(i<n){const p=points[i],s=1-i/n*.45;pos.set(p.x,p.y,p.z);scl.setScalar(s);}
    else{pos.set(0,-50,0);scl.setScalar(.001);}
    matrix.compose(pos,quat,scl);dots.setMatrixAt(i,matrix);
   }
   dots.instanceMatrix.needsUpdate=true;
   ring.position.set(landing.x,landing.y+.06,landing.z);
   const pulse=1+Math.sin(time*7)*.12;ring.scale.setScalar(pulse);
   root.visible=true;
  },
  hide(){root.visible=false;},
  get visible(){return root.visible;},
  dispose(){scene.remove(root);dotGeo.dispose();dotMat.dispose();ring.geometry.dispose();ringMat.dispose();dots.dispose();}
 };
}
