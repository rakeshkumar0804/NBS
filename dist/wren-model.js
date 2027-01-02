// In-match character models: the lobby GLBs (dist/assets/lobby/*.glb —
// WREN CC BY 4.0 by BAMEN, BRICK CC BY, HUSH CC BY-NC; see
// dist/assets/lobby/SOURCES.txt) driven by the soldier animation library
// retargeted onto their Mixamo rigs. WREN, HUSH and BRICK all appear in
// matches (player TPP and AI). VOLT has no model yet: standard soldier
// with VOLT gear tint in matches, 2D artwork on the podium. Operator is
// the standard soldier. The old procedural character bodies are gone
// and are never shown anywhere.
import * as THREE from './vendor/three.module.js';
import {clone as cloneSkinned} from './vendor/utils/SkeletonUtils.js';

export const WREN_HEIGHT=1.70;
export const WREN_MODEL_URL='./assets/lobby/wren.glb';
// Every character with a real GLB, with in-match height and accent.
export const CHARACTER_GLB=Object.freeze({
 wren:Object.freeze({height:1.70,url:'./assets/lobby/wren.glb',accent:'#39d3c0'}),
 hush:Object.freeze({height:1.68,url:'./assets/lobby/hush.glb',accent:'#9a7bff'}),
 brick:Object.freeze({height:1.88,url:'./assets/lobby/brick.glb',accent:'#ff7a2f'})
});
export const hasCharacterGlb=id=>id in CHARACTER_GLB;

export const rigBoneKey=name=>name.replace(/^mixamorig:?/,'').replace(/_\d+$/,'');
const RIG_UPPER=/(Spine|Neck|Head|Shoulder|Arm|Hand|Thumb|Index|Middle|Ring|Pinky|spine_|neck_|head|clavicle_|upperarm_|lowerarm_|hand_|thumb_|index_|middle_|ring_|pinky_)/i;
export function splitRigClip(clip,upper,baseHips=null){
 const tracks=[];
 for(const track of clip.tracks){
  const dot=track.name.lastIndexOf('.');
  const bone=track.name.slice(0,dot),property=track.name.slice(dot+1);
  // KINETIC physics owns player translation. Root-motion translation from a
  // baked animation double-translates the mesh and creates sliding/puppet gait.
  if(/^root$/i.test(bone)&&property==='position')continue;
  const isHips=bone.includes('Hips')||bone.toLowerCase().includes('pelvis');
  if(isHips){
   if(upper)continue;
   if(property==='position'&&track.values.length>=3){
    const values=track.values.slice(),y0=baseHips?baseHips[1]:values[1],z0=baseHips?baseHips[2]:values[2];
    for(let i=0;i<values.length;i+=3){
     values[i]=0;values[i+1]=y0;values[i+2]=Math.max(z0-2,Math.min(z0+2,values[i+2]));
    }
    tracks.push(new THREE.VectorKeyframeTrack(track.name,track.times.slice(),values));
    continue;
   }
   tracks.push(track);continue;
  }
  if(upper?RIG_UPPER.test(bone):!RIG_UPPER.test(bone)){
   if(property==='quaternion'&&track.values.length>=8){
    const values=track.values.slice(),n=values.length-4;
    for(let i=4;i<values.length;i+=4){
     const dot=values[i-4]*values[i]+values[i-3]*values[i+1]+values[i-2]*values[i+2]+values[i-1]*values[i+3];
     if(dot<0){values[i]=-values[i];values[i+1]=-values[i+1];values[i+2]=-values[i+2];values[i+3]=-values[i+3];}
    }
    if(/Leg|Foot|Toe/i.test(bone)){
     const wDot=values[n-4]*values[0]+values[n-3]*values[1]+values[n-2]*values[2]+values[n-1]*values[3];
     const s=wDot<0?-1:1;
     for(let k=0;k<4;k++)values[n+k]=values[k]*s;
     const count=values.length/4;
     if(count>=4){
      for(let pass=0;pass<2;pass++){
       const src=values.slice();
       for(let idx=0;idx<count-1;idx++){
        const prev=(idx===0?count-2:idx-1)*4,curr=idx*4,next=(idx+1)*4;
        for(let k=0;k<4;k++)values[curr+k]=src[prev+k]*.25+src[curr+k]*.5+src[next+k]*.25;
        const len=Math.hypot(values[curr],values[curr+1],values[curr+2],values[curr+3])||1;
        for(let k=0;k<4;k++)values[curr+k]/=len;
       }
       for(let k=0;k<4;k++)values[n+k]=values[k];
      }
     }
    }
    tracks.push(new THREE.QuaternionKeyframeTrack(track.name,track.times.slice(),values));
   }else tracks.push(track);
  }
 }
 return new THREE.AnimationClip(clip.name+(upper?'_up':'_lo'),clip.duration,tracks);
}
export function retargetRigClips(clips,sourceRoot,targetRoot){
 sourceRoot.updateMatrixWorld(true);targetRoot.updateMatrixWorld(true);
 const source=new Map(),target=new Map();
 const targetToSource={
  pelvis:'Hips',spine_01:'Spine',spine_02:'Spine1',spine_03:'Spine2',
  neck_01:'Neck',head:'Head',
  clavicle_l:'LeftShoulder',upperarm_l:'LeftArm',lowerarm_l:'LeftForeArm',hand_l:'LeftHand',
  thumb_01_l:'LeftHandThumb1',thumb_02_l:'LeftHandThumb2',thumb_03_l:'LeftHandThumb3',
  index_01_l:'LeftHandIndex1',index_02_l:'LeftHandIndex2',index_03_l:'LeftHandIndex3',
  middle_01_l:'LeftHandMiddle1',middle_02_l:'LeftHandMiddle2',middle_03_l:'LeftHandMiddle3',
  ring_01_l:'LeftHandRing1',ring_02_l:'LeftHandRing2',ring_03_l:'LeftHandRing3',
  pinky_01_l:'LeftHandPinky1',pinky_02_l:'LeftHandPinky2',pinky_03_l:'LeftHandPinky3',
  clavicle_r:'RightShoulder',upperarm_r:'RightArm',lowerarm_r:'RightForeArm',hand_r:'RightHand',
  thumb_01_r:'RightHandThumb1',thumb_02_r:'RightHandThumb2',thumb_03_r:'RightHandThumb3',
  index_01_r:'RightHandIndex1',index_02_r:'RightHandIndex2',index_03_r:'RightHandIndex3',
  middle_01_r:'RightHandMiddle1',middle_02_r:'RightHandMiddle2',middle_03_r:'RightHandMiddle3',
  ring_01_r:'RightHandRing1',ring_02_r:'RightHandRing2',ring_03_r:'RightHandRing3',
  pinky_01_r:'RightHandPinky1',pinky_02_r:'RightHandPinky2',pinky_03_r:'RightHandPinky3',
  thigh_l:'LeftUpLeg',calf_l:'LeftLeg',foot_l:'LeftFoot',ball_l:'LeftToeBase',
  thigh_r:'RightUpLeg',calf_r:'RightLeg',foot_r:'RightFoot',ball_r:'RightToeBase'
 };
 sourceRoot.traverse(o=>{if(o.isBone&&!source.has(rigBoneKey(o.name)))source.set(rigBoneKey(o.name),o);});
 targetRoot.traverse(o=>{if(o.isBone){const key=targetToSource[rigBoneKey(o.name)]||rigBoneKey(o.name);if(!target.has(key))target.set(key,o);}});
 const sh=source.get('Hips'),dh=target.get('Hips'),sf=source.get('LeftFoot'),df=target.get('LeftFoot');
 if(!sh?.parent||!dh?.parent||!sf||!df)throw new Error('Source and target rigs require Hips/pelvis and LeftFoot/foot_l bones');
 const world=o=>o.getWorldPosition(new THREE.Vector3());
 const sourceLeg=world(sh).y-world(sf).y,targetLeg=world(dh).y-world(df).y;
 if(!(sourceLeg>.1&&targetLeg>.1))throw new Error('Could not measure soldier rig proportions');
 const sourceParentQ=sh.parent.getWorldQuaternion(new THREE.Quaternion());
 const targetParentQ=dh.parent.getWorldQuaternion(new THREE.Quaternion());
 const convertQ=targetParentQ.clone().invert().multiply(sourceParentQ);
 const sourceParent=sh.parent.matrixWorld.clone(),targetParentInv=dh.parent.matrixWorld.clone().invert();
 const q=new THREE.Quaternion(),v=new THREE.Vector3(),ratio=targetLeg/sourceLeg;
 return clips.map(clip=>{
  const tracks=[];
  for(const track of clip.tracks){
   const dot=track.name.lastIndexOf('.'),node=track.name.slice(0,dot),property=track.name.slice(dot+1);
   const destination=target.get(rigBoneKey(node));if(!destination)continue;
   if(property==='quaternion'){
    const values=track.values.slice(),sourceBone=source.get(rigBoneKey(node));
    if(!sourceBone?.parent||!destination.parent)continue;
    const sourceParentQ=sourceBone.parent.getWorldQuaternion(new THREE.Quaternion());
    const targetParentQ=destination.parent.getWorldQuaternion(new THREE.Quaternion());
    const sourceRestWorld=sourceParentQ.clone().multiply(sourceBone.quaternion).normalize();
    const targetRestWorld=targetParentQ.clone().multiply(destination.quaternion).normalize();
    const inverseSourceRest=sourceRestWorld.clone().invert(),inverseTargetParent=targetParentQ.clone().invert();
    for(let i=0;i<values.length;i+=4){
     const sourceAnimatedWorld=sourceParentQ.clone().multiply(q.fromArray(values,i)).normalize();
     const deltaWorld=inverseSourceRest.clone().multiply(sourceAnimatedWorld).normalize();
     const targetAnimatedWorld=targetRestWorld.clone().multiply(deltaWorld).normalize();
     inverseTargetParent.clone().multiply(targetAnimatedWorld).normalize().toArray(values,i);
    }
    tracks.push(new THREE.QuaternionKeyframeTrack(destination.name+'.quaternion',track.times.slice(),values));
   }else if(property==='position'&&rigBoneKey(node)==='Hips'){
    const values=track.values.slice();
    for(let i=0;i<values.length;i+=3)v.fromArray(values,i).applyMatrix4(sourceParent).multiplyScalar(ratio).applyMatrix4(targetParentInv).toArray(values,i);
    tracks.push(new THREE.VectorKeyframeTrack(destination.name+'.position',track.times.slice(),values));
   }
  }
  return new THREE.AnimationClip(clip.name,clip.duration,tracks);
 });
}

const clampRange=(value,min,max)=>Math.max(min,Math.min(max,Number(value)||0));

// The animated clips hold an invisible rifle angled down at low-ready, so
// aligning the gun to the hands points it at the floor. Instead the gun is
// placed forward at the shoulder and both arms are IK-solved onto its grips
// every frame: right hand on the trigger grip, left hand on the support
// point. Grip/support are weapon-model local points (see weapons-view.js).
export const TPP_GRIPS={
 rifle:{scale:.52,grip:[0,-.20,.04],support:[-.02,-.07,-.38]},
 smg:{scale:.46,grip:[0,-.20,.04],support:[-.02,-.10,-.44]},
 shotgun:{scale:.48,grip:[0,-.20,.04],support:[-.02,-.06,-.46]},
 marksman:{scale:.50,grip:[0,-.20,.04],support:[-.02,-.07,-.40]},
 lmg:{scale:.48,grip:[0,-.20,.04],support:[-.02,-.07,-.44]},
 sidearm:{scale:.50,grip:[0,-.20,.04],support:[-.03,-.26,.07]},
 knife:{scale:.9,grip:[0,-.01,.045],support:[0,-.01,.045]}
};
// Analytic two-bone IK: shoulder aims at the target, elbow bends by the
// law of cosines, pole direction taken from the animated elbow position so
// elbows point down/out naturally. Works regardless of bone axis conventions
// because rotations are applied in world space.
const _ikS=new THREE.Vector3(),_ikE=new THREE.Vector3(),_ikH=new THREE.Vector3(),_ikT=new THREE.Vector3(),_ikQ=new THREE.Quaternion(),_ikP=new THREE.Quaternion();
function rotateJointWorld(joint,quat){
 const worldQ=joint.getWorldQuaternion(new THREE.Quaternion());
 const parentQ=joint.parent.getWorldQuaternion(_ikP);
 joint.quaternion.copy(parentQ.invert().multiply(quat).multiply(worldQ)).normalize();
 joint.updateWorldMatrix(true,true);
}
export function solveArmIK(THREE,shoulder,elbow,hand,target){
 if(!shoulder||!elbow||!hand)return false;
 shoulder.updateWorldMatrix(true,true);
 const sPos=shoulder.getWorldPosition(_ikS.clone()),ePos=elbow.getWorldPosition(_ikE.clone()),hPos=hand.getWorldPosition(_ikH.clone());
 const upper=sPos.distanceTo(ePos),fore=ePos.distanceTo(hPos);
 if(upper<1e-4||fore<1e-4)return false;
 const toTarget=_ikT.copy(target).sub(sPos);
 const dist=Math.max(.05,Math.min(upper+fore-.005,toTarget.length()));
 const dir=toTarget.normalize();
 // Desired elbow position: along dir at law-of-cosines offset, pushed out
 // toward the animated elbow's pole side.
 const a=(upper*upper-fore*fore+dist*dist)/(2*dist);
 const h=Math.sqrt(Math.max(0,upper*upper-a*a));
 const pole=ePos.clone().sub(sPos).addScaledVector(dir,-ePos.clone().sub(sPos).dot(dir));
 if(pole.lengthSq()<1e-6)pole.set(0,-1,0);else pole.normalize();
 const elbowTarget=sPos.clone().addScaledVector(dir,a).addScaledVector(pole,h);
 // 1) Shoulder: swing current elbow direction onto desired elbow direction.
 const curElbowDir=ePos.clone().sub(sPos).normalize(),wantElbowDir=elbowTarget.clone().sub(sPos).normalize();
 rotateJointWorld(shoulder,_ikQ.setFromUnitVectors(curElbowDir,wantElbowDir));
 // 2) Elbow: swing forearm onto the target.
 elbow.updateWorldMatrix(true,true);hand.updateWorldMatrix(true,true);
 const eNow=elbow.getWorldPosition(new THREE.Vector3()),hNow=hand.getWorldPosition(new THREE.Vector3());
 const curFore=hNow.sub(eNow),wantFore=target.clone().sub(eNow);
 if(curFore.lengthSq()>1e-6&&wantFore.lengthSq()>1e-6)
  rotateJointWorld(elbow,_ikQ.setFromUnitVectors(curFore.normalize(),wantFore.normalize()));
 hand.updateWorldMatrix(true,false);
 return hand.getWorldPosition(new THREE.Vector3()).distanceTo(target)<.03;
}
// Place the TPP gun forward at the shoulder; hands are IK'd onto it after.
export function placeTppWeapon(THREE,mount,weaponId,pose={}){
 const spec=TPP_GRIPS[weaponId]||TPP_GRIPS.rifle;
 const ads=!!pose.ads,sprint=!!pose.sprinting;
 const pitch=clampRange(pose.pitch,-1.15,1.15);
 const gunPitch=ads?pitch:sprint?-.42:pitch*.35-.18;
 mount.position.set(.10+(pose.peek||0)*.10,(ads?1.44:sprint?1.20:1.32)-(pose.crouchDrop||0),-.12);
 mount.rotation.set(gunPitch,sprint?.18:0,-(pose.lean||0)*.10);
 mount.scale.setScalar(1);
 return spec;
}
export function gripWorldPoint(THREE,mount,spec,point){
 mount.updateWorldMatrix(true,false);
 return mount.localToWorld(new THREE.Vector3(...point).multiplyScalar(spec.scale));
}


export function findRigBone(root,...names){
 const wanted=new Set(names.map(rigBoneKey));let found=null;
 root.traverse(object=>{
  if(!found&&object.isBone&&wanted.has(rigBoneKey(object.name)))found=object;
 });
 return found;
}



// Bones the gun/IK system drives, found by Mixamo name (suffix-tolerant).
export function rigBones(root){
 return{
  leftHand:findRigBone(root,'LeftHand','hand_l'),
  rightHand:findRigBone(root,'RightHand','hand_r'),
  leftArm:findRigBone(root,'LeftArm','upperarm_l'),
  leftFore:findRigBone(root,'LeftForeArm','lowerarm_l'),
  rightArm:findRigBone(root,'RightArm','upperarm_r'),
  rightFore:findRigBone(root,'RightForeArm','lowerarm_r'),
  head:findRigBone(root,'Head','head')
 };
}
// Skinned bounds from actual deformed vertices (Box3.setFromObject reads
// bind-pose geometry and lies for skinned meshes).
export function skinnedBounds(root){
 root.updateMatrixWorld(true);
 const box=new THREE.Box3(),v=new THREE.Vector3();let seen=false;
 root.traverse(o=>{
  if(!o.isSkinnedMesh)return;
  o.skeleton.update();
  const p=o.geometry.attributes.position;
  for(let i=0;i<p.count;i+=3){o.getVertexPosition(i,v).applyMatrix4(o.matrixWorld);box.expandByPoint(v);seen=true;}
 });
 return seen?box:null;
}
// Prepare a loaded WREN scene: reset to bind pose, retarget the soldier
// clips onto her rig while both rigs are still untransformed, then wrap
// her facing -Z (game forward) at WREN_HEIGHT with feet at y=0.
export function prepareCharacterScene(scene,soldierScene,soldierClips,{height=WREN_HEIGHT,name='character'}={}){
 scene.traverse(o=>{if(o.isSkinnedMesh)o.frustumCulled=false;});
 poseToBind(scene);
 const clips=retargetBindPoseClips(soldierClips,soldierScene,scene);
 const bounds=skinnedBounds(scene);
 if(!bounds)throw new Error(name+' model has no skinned mesh');
 const size=bounds.getSize(new THREE.Vector3()),mid=bounds.getCenter(new THREE.Vector3());
 const rawHeight=Math.max(.1,size.y),scale=height/rawHeight;
 scene.position.set(-mid.x,-bounds.min.y,-mid.z);
 const body=new THREE.Group();body.name=name+'-body';
 body.rotation.y=Math.PI;body.scale.setScalar(scale);body.add(scene);
 body.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;if(o.isSkinnedMesh)o.frustumCulled=false;}});
 return{body,clips,scale,height:rawHeight,bones:rigBones(body)};
}
export const prepareWrenScene=(scene,soldierScene,soldierClips)=>prepareCharacterScene(scene,soldierScene,soldierClips,{height:WREN_HEIGHT,name:'wren'});
// A fresh character instance (own skeleton) sharing the retargeted clips.
export function cloneCharacterBody(template){
 const body=cloneSkinned(template.body);
 body.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;if(o.isSkinnedMesh)o.frustumCulled=false;}});
 return{body,bones:rigBones(body)};
}
export const cloneWrenBody=cloneCharacterBody;
export async function loadCharacterTemplate(loader,soldierScene,soldierClips,id,url){
 const spec=CHARACTER_GLB[id];if(!spec)throw new Error('No GLB model for character '+id);
 const gltf=await loader.loadAsync(url||new URL(spec.url,import.meta.url).href);
 return prepareCharacterScene(gltf.scene,soldierScene,soldierClips,{height:spec.height,name:id});
}
export async function loadWrenTemplate(loader,soldierScene,soldierClips,wrenUrl){
 return loadCharacterTemplate(loader,soldierScene,soldierClips,'wren',wrenUrl);
}

// Shared rig animator: lower-body locomotion + upper-body weapon-ready /
// reload split, exactly as the soldier TPP has always run, plus an
// optional full-body death clip for AI. Works for soldier and WREN alike
// because both clip sets carry the same names.
export function createRigAnimator(body,clips){
 const clipMap=new Map(clips.map(clip=>[clip.name,clip]));
 const pick=(...names)=>names.map(name=>clipMap.get(name)).find(Boolean)||null;
 const full={
  idle:pick('idle','aim_idle'),walk:pick('walk','aim_walk'),
  run:pick('run','aim_run','walk'),sprint:pick('sprint','run','aim_sprint'),
  crouchIdle:pick('crouch_idle','aim_crouch_idle','idle'),
  crouchWalk:pick('crouch_walk','aim_crouch_walk','walk'),
  walkBack:pick('walk_back','aim_walk_back','walk'),
  strafeLeft:pick('strafe_left','aim_strafe_left','walk'),
  strafeRight:pick('strafe_right','aim_strafe_right','walk'),
  jump:pick('jump_loop','jump','fall_loop','fall','aim_idle','idle')
 };
 const idleRef=pick('aim_idle','idle');
 const hipsTrack=idleRef?.tracks.find(t=>/Hips\.position$/i.test(t.name));
 const baseHips=hipsTrack&&hipsTrack.values.length>=3?[hipsTrack.values[0],hipsTrack.values[1],hipsTrack.values[2]]:null;
 const mixer=new THREE.AnimationMixer(body),lowerActions={},uniqueLower=new Map();
 for(const [name,clip]of Object.entries(full)){
  if(!clip)continue;
  const lower=splitRigClip(clip,false,baseHips);if(!lower.tracks.length)continue;
  const key=clip.name+'_lower';
  let action=uniqueLower.get(key);
  if(!action){action=mixer.clipAction(lower);action.setLoop(THREE.LoopRepeat,Infinity);action.play();action.setEffectiveWeight(0);uniqueLower.set(key,action);}
  lowerActions[name]=action;
 }
 const upperActions={},uniqueUpper=new Map();
 for(const [name,clip]of Object.entries(full)){
  if(!clip)continue;
  const uClip=name==='sprint'?pick('ready_sprint','aim_sprint','sprint'):name==='run'?pick('ready_run','aim_run','run'):name==='walk'?pick('ready_walk','aim_walk','walk'):name==='crouchIdle'?pick('aim_crouch_idle','crouch_idle','ready_idle'):name==='crouchWalk'?pick('aim_crouch_walk','crouch_walk','ready_walk'):pick('ready_idle','aim_idle','idle');
  if(!uClip)continue;
  const upperSplit=splitRigClip(uClip,true);if(!upperSplit.tracks.length)continue;
  const key=uClip.name+'_upper';
  let uAction=uniqueUpper.get(key);
  if(!uAction){uAction=mixer.clipAction(upperSplit);uAction.setLoop(THREE.LoopRepeat,Infinity);uAction.play();uAction.setEffectiveWeight(0);uniqueUpper.set(key,uAction);}
  upperActions[name]=uAction;
 }
 const weaponReadyClip=pick('aim_idle');
 if(!weaponReadyClip)throw new Error('Animation library is missing aim_idle weapon-ready pose');
 const upper=splitRigClip(weaponReadyClip,true);
 if(!upper.tracks.length)throw new Error('aim_idle clip has no upper-body tracks');
 const upperAction=mixer.clipAction(upper);
 upperAction.setLoop(THREE.LoopRepeat,Infinity);upperAction.play();upperAction.setEffectiveWeight(1);
 if(lowerActions.idle)lowerActions.idle.setEffectiveWeight(1);
 const reloadClip=pick('reload');
 if(reloadClip){const rSplit=splitRigClip(reloadClip,true);if(rSplit.tracks.length){const rAction=mixer.clipAction(rSplit);rAction.setLoop(THREE.LoopRepeat,Infinity);rAction.play();rAction.setEffectiveWeight(0);upperActions.reload=rAction;}}
 let deathAction=null;
 const deathClip=pick('death');
 if(deathClip){deathAction=mixer.clipAction(deathClip);deathAction.setLoop(THREE.LoopOnce,1);deathAction.clampWhenFinished=true;deathAction.play();deathAction.setEffectiveWeight(0);}
 const actionWeights=new Map();
 for(const action of new Set([...Object.values(lowerActions),...Object.values(upperActions),upperAction,...(deathAction?[deathAction]:[])]))
  actionWeights.set(action,action.getEffectiveWeight());
 return{mixer,lowerActions,upperActions,upperAction,deathAction,actionWeights,
  weaponReadyPose:weaponReadyClip.name,
  // Blend every action toward its target weight (missing = 0).
  blend(targets,dt,rate=14){
   const k=1-Math.exp(-Math.max(0,dt)*rate);
   for(const [action,current]of actionWeights){
    const next=current+((targets.get(action)||0)-current)*k;
    action.setEffectiveWeight(next);actionWeights.set(action,next);
   }
  }};
}

// Simple rifle for AI WREN, built in weapon-local space (barrel -Z, grips
// at the TPP_GRIPS.rifle points) so the same IK targets hold it.
export function buildCharacterRifle(accentColor='#39d3c0'){
 const gun=new THREE.Group();gun.name='wren-rifle';
 const metal=new THREE.MeshStandardMaterial({color:'#232a30',roughness:.42,metalness:.62});
 const dark=new THREE.MeshStandardMaterial({color:'#151a1d',roughness:.9});
 const accent=new THREE.MeshStandardMaterial({color:accentColor,roughness:.5,metalness:.1});
 const box=(name,m,x,y,z,w,h,d,rx=0)=>{const o=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m);o.name=name;o.position.set(x,y,z);o.rotation.x=rx;o.castShadow=true;gun.add(o);return o;};
 box('receiver',metal,0,0,-.08,.13,.20,.88);
 box('handguard',dark,0,-.01,-.62,.12,.16,.46);
 box('stock',dark,0,-.02,.48,.11,.18,.36);
 box('pistol-grip',dark,0,-.20,.04,.09,.24,.12,.42);
 box('magazine',dark,0,-.26,-.18,.09,.34,.14,.16);
 box('optic',dark,0,.20,-.05,.10,.14,.30);
 box('accent',accent,0,.07,-.40,.14,.035,.30);
 const barrel=new THREE.Mesh(new THREE.CylinderGeometry(.03,.03,.42,10),metal);
 barrel.name='barrel';barrel.position.set(0,.02,-1.02);barrel.rotation.x=Math.PI/2;barrel.castShadow=true;gun.add(barrel);
 const muzzle=new THREE.Group();muzzle.name='wren-muzzle';muzzle.position.set(0,.02,-1.24);gun.add(muzzle);
 gun.userData.muzzle=muzzle;
 return gun;
}
// The gun holder lives on the right-hand bone. Each frame its local
// transform is solved so the gun sits forward at the shoulder in root
// space (placeTppWeapon) with both hands IK'd onto the grips — attached
// to the hand, but never pointing wherever the hand bone happens to aim.
export function attachGunToRightHand(bones,holder){
 if(!bones?.rightHand||!holder)return false;
 bones.rightHand.add(holder);holder.name=holder.name||'gun-holder';
 return true;
}
const _mount=new THREE.Group();
export function updateGunOnRightHand({root,bones,holder,weaponId='rifle',pose={},reload=false}){
 if(!root||!bones?.rightHand||!holder?.parent)return null;
 const spec=placeTppWeapon(THREE,_mount,weaponId,pose);
 root.updateMatrixWorld(true);
 const desiredPos=_mount.position.clone(),desiredQuat=_mount.quaternion.clone();
 const gripWorld=root.localToWorld(desiredPos.clone().add(new THREE.Vector3(...spec.grip).multiplyScalar(spec.scale).applyQuaternion(desiredQuat)));
 const supportWorld=root.localToWorld(desiredPos.clone().add(new THREE.Vector3(...spec.support).multiplyScalar(spec.scale).applyQuaternion(desiredQuat)));
 for(let pass=0;pass<2;pass++){
  solveArmIK(THREE,bones.rightArm,bones.rightFore,bones.rightHand,gripWorld);
  if(!reload)solveArmIK(THREE,bones.leftArm,bones.leftFore,bones.leftHand,supportWorld);
 }
 // Solve holder-local transform for the desired root-space gun transform.
 root.updateMatrixWorld(true);
 const worldPos=root.localToWorld(desiredPos.clone());
 const worldQuat=root.getWorldQuaternion(new THREE.Quaternion()).multiply(desiredQuat);
 const parent=holder.parent;parent.updateWorldMatrix(true,false);
 holder.position.copy(parent.worldToLocal(worldPos.clone()));
 holder.quaternion.copy(parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(worldQuat)).normalize();
 const rootScale=root.getWorldScale(new THREE.Vector3()).x||1;
 const parentScale=parent.getWorldScale(new THREE.Vector3()).x||1;
 holder.scale.setScalar(rootScale/Math.max(1e-6,parentScale));
 holder.updateWorldMatrix(true,true);
 return spec;
}

// Bind-pose world matrices from inverse bind matrices. This matters:
// WREN's node rest pose is a baked action pose (one hand up, leg kicked),
// not her bind pose, so rest-pose delta retargeting twists her. The
// soldier's rest pose is his bind pose. Bind matrices are the truth.
export function bindWorldMatrices(root){
 const map=new Map();
 root.traverse(o=>{
  if(!o.isSkinnedMesh)return;
  o.skeleton.bones.forEach((bone,i)=>{
   const key=rigBoneKey(bone.name);
   if(!map.has(key))map.set(key,o.skeleton.boneInverses[i].clone().invert());
  });
 });
 root.updateMatrixWorld(true);
 root.traverse(o=>{if(o.isBone&&!map.has(rigBoneKey(o.name)))map.set(rigBoneKey(o.name),o.matrixWorld.clone());});
 return map;
}
// Put every bone at its bind-pose local transform (Skeleton.pose()
// decomposes bind world matrices as locals and collapses the hierarchy
// scale, so it cannot be used on these rigs).
export function poseToBind(root){
 const bind=bindWorldMatrices(root);
 root.updateMatrixWorld(true);
 const bones=[];
 root.traverse(o=>{if(o.isBone)bones.push(o);});
 bones.sort((a,b)=>{const d=o=>{let n=0;while(o.parent){n++;o=o.parent;}return n;};return d(a)-d(b);});
 for(const bone of bones){
  const world=bind.get(rigBoneKey(bone.name));if(!world)continue;
  const parentWorld=bone.parent?bone.parent.matrixWorld:new THREE.Matrix4();
  const local=parentWorld.clone().invert().multiply(world);
  local.decompose(bone.position,bone.quaternion,bone.scale);
  bone.updateMatrixWorld(true);
 }
 root.updateMatrixWorld(true);
 return root;
}
// Retarget clips between Mixamo rigs via bind-pose world deltas:
// targetWorld = targetBind * (sourceBind^-1 * sourceAnimatedWorld).
// Resampled at 30fps; hips translation scaled by leg-length ratio.
export function retargetBindPoseClips(clips,sourceRoot,targetRoot){
 const sBind=bindWorldMatrices(sourceRoot),tBind=bindWorldMatrices(targetRoot);
 const boneMap=root=>{const m=new Map();root.traverse(o=>{if(o.isBone&&!m.has(rigBoneKey(o.name)))m.set(rigBoneKey(o.name),o);});return m;};
 const sBones=boneMap(sourceRoot),tBones=boneMap(targetRoot);
 if(!sBones.has('Hips')||!tBones.has('Hips'))throw new Error('Retarget rigs require Hips bones');
 const decompose=map=>{const q=new Map(),p=new Map();
  for(const [k,m]of map){const pos=new THREE.Vector3(),quat=new THREE.Quaternion(),sc=new THREE.Vector3();
   m.decompose(pos,quat,sc);q.set(k,quat.normalize());p.set(k,pos);}return{q,p};};
 const sB=decompose(sBind),tB=decompose(tBind);
 const leg=(b)=>b.p.get('Hips').y-b.p.get('LeftFoot').y;
 const ratio=leg(tB)/leg(sB);
 if(!(ratio>.05&&ratio<20))throw new Error('Could not measure rig proportions for retarget');
 const depth=o=>{let n=0;while(o.parent){n++;o=o.parent;}return n;};
 const sOrdered=[...sBones.entries()].sort((a,b)=>depth(a[1])-depth(b[1]));
 const tOrdered=[...tBones.entries()].sort((a,b)=>depth(a[1])-depth(b[1]));
 sourceRoot.updateMatrixWorld(true);targetRoot.updateMatrixWorld(true);
 const staticParentQ=bone=>bone.parent?bone.parent.getWorldQuaternion(new THREE.Quaternion()):new THREE.Quaternion();
 return clips.map(clip=>{
  const fps=30,n=Math.max(2,Math.round(clip.duration*fps)+1),times=[];
  for(let i=0;i<n;i++)times.push(Math.min(clip.duration,i/fps));
  const sTracks=new Map();
  for(const t of clip.tracks){
   const dot=t.name.lastIndexOf('.'),node=t.name.slice(0,dot),prop=t.name.slice(dot+1);
   sTracks.set(rigBoneKey(node)+'.'+prop,t.createInterpolant());
  }
  const outQ=new Map(tOrdered.map(([key])=>[key,[]])),outHips=[];
  for(const time of times){
   const sWorld=new Map();
   for(const [key,bone]of sOrdered){
    const interp=sTracks.get(key+'.quaternion');
    const local=interp?new THREE.Quaternion().fromArray(interp.evaluate(time)):bone.quaternion.clone();
    const parentQ=bone.parent?.isBone?sWorld.get(rigBoneKey(bone.parent.name)):staticParentQ(bone);
    sWorld.set(key,parentQ.clone().multiply(local).normalize());
   }
   const tWorld=new Map();
   for(const [key,bone]of tOrdered){
    const world=sWorld.has(key)&&sB.q.has(key)&&tB.q.has(key)
     ?tB.q.get(key).clone().multiply(sB.q.get(key).clone().invert()).multiply(sWorld.get(key)).normalize()
     :(tB.q.get(key)||new THREE.Quaternion()).clone();
    tWorld.set(key,world);
    const parentQ=bone.parent?.isBone?tWorld.get(rigBoneKey(bone.parent.name)):staticParentQ(bone);
    outQ.get(key).push(...parentQ.clone().invert().multiply(world).normalize().toArray());
   }
   const hipsInterp=sTracks.get('Hips.position');
   if(hipsInterp){
    const sHips=sBones.get('Hips'),tHips=tBones.get('Hips');
    const worldPos=new THREE.Vector3().fromArray(hipsInterp.evaluate(time)).applyMatrix4(sHips.parent.matrixWorld);
    const targetWorld=tB.p.get('Hips').clone().add(worldPos.sub(sB.p.get('Hips')).multiplyScalar(ratio));
    outHips.push(...targetWorld.applyMatrix4(tHips.parent.matrixWorld.clone().invert()).toArray());
   }
  }
  const tracks=[];
  for(const [key,bone]of tOrdered){
   if(!sBones.has(key))continue;
   tracks.push(new THREE.QuaternionKeyframeTrack(bone.name+'.quaternion',times.slice(),outQ.get(key)));
  }
  if(outHips.length)tracks.push(new THREE.VectorKeyframeTrack(tBones.get('Hips').name+'.position',times.slice(),outHips));
  return new THREE.AnimationClip(clip.name,clip.duration,tracks);
 });
}

export const buildWrenRifle=()=>buildCharacterRifle('#39d3c0');
