import * as THREE from './vendor/three.module.js';
import {GLTFLoader} from './vendor/GLTFLoader.js';
import {MeshoptDecoder} from './vendor/meshopt_decoder.module.js';
import {poseToBind} from './wren-model.js?v=43.6';
export const LOBBY_AGENTS={operator:{color:0xeef2f5},wren:{color:0x54e6d8,h:1.68},hush:{color:0x9b6bff,h:1.7},brick:{color:0xff8a3d,h:1.84}};
const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder),wp=o=>o.getWorldPosition(new THREE.Vector3());
// Lower the arms on any rig: find the chain by bone position (widest hand on each side).
function relax(root){
 const bones=[];root.traverse(o=>{if(o.isBone)bones.push(o);});root.updateMatrixWorld(true);
 for(const side of[-1,1]){
  const up=bones.filter(b=>/upper_?arm|(left|right)arm($|_)|arm_?(l|r)($|_)/i.test(b.name)&&!/fore|twist|roll|lower/i.test(b.name)&&Math.sign(wp(b).x)===side)[0];
  if(!up)continue;
  const kid=b=>b.children.filter(c=>c.isBone&&!/twist|roll/i.test(c.name)).sort((p,q)=>wp(q).distanceTo(wp(b))-wp(p).distanceTo(wp(b)))[0];
  const fore=kid(up),hand=fore&&kid(fore);if(!hand)continue;
  for(const[b,c,d]of[[up,fore,[side*.22,-1,0]],[fore,hand,[side*.08,-1,.2]]]){
   root.updateMatrixWorld(true);const q=new THREE.Quaternion().setFromUnitVectors(wp(c).sub(wp(b)).normalize(),new THREE.Vector3(...d).normalize()),p=b.parent.getWorldQuaternion(new THREE.Quaternion());
   b.quaternion.premultiply(p.clone().invert().multiply(q).multiply(p));}
 }
 root.updateMatrixWorld(true);
}
export async function loadAgent(id,base='./assets/lobby/'){
 const gltf=await loader.loadAsync(id==='operator'?'./assets/characters/soldier.glb':base+id+'.glb'),model=gltf.scene;
 model.traverse(o=>{if(o.isSkinnedMesh)o.frustumCulled=false;});if(id==='wren')poseToBind(model);
 relax(model);
 const box=new THREE.Box3(),v=new THREE.Vector3();model.traverse(o=>{if(o.isSkinnedMesh){o.skeleton.update();const p=o.geometry.attributes.position;for(let i=0;i<p.count;i+=3){o.getVertexPosition(i,v).applyMatrix4(o.matrixWorld);box.expandByPoint(v);}}});
 const k=(LOBBY_AGENTS[id].h||1.78)/(box.max.y-box.min.y),mid=box.getCenter(new THREE.Vector3()),inner=new THREE.Group(),out=new THREE.Group();
 model.position.x-=mid.x;model.position.y-=box.min.y;model.position.z-=mid.z;inner.add(model);inner.scale.setScalar(k);out.add(inner);return out;
}
