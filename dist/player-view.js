import * as THREE from './vendor/three.module.js';
import {buildWeaponModels} from './weapons-view.js?v=44.6';
import {buildMolotovModel,animateMolotovFlame} from './molotov-model.js?v=44.6';
import {buildFragModel,applyFragPin} from './frag-model.js?v=44.6';
import {buildSmokeModel,applySmokePin} from './smoke-model.js?v=44.6';
import {lookFor} from './character-models.js?v=44.6';
import {rigBoneKey,splitRigClip,retargetRigClips,TPP_GRIPS,solveArmIK,placeTppWeapon,gripWorldPoint,rigBones,createRigAnimator,loadCharacterTemplate,CHARACTER_GLB,attachGunToRightHand,updateGunOnRightHand} from './wren-model.js?v=44.6';
export {splitRigClip,retargetRigClips,TPP_GRIPS,solveArmIK,placeTppWeapon,gripWorldPoint};
// GLTFLoader + MeshoptDecoder are dynamically imported inside
// loadRiggedOperator() so ~190KB of loader code stays off the
// title-screen critical path; the model itself is already deferred.

export function chooseOperatorAnimationClips(nativeClips=[],retargetedClips=[]){
 const required=['idle','walk','run','jump'];
 const supports=clips=>required.every(name=>clips.some(clip=>clip.name===name));
 if(supports(nativeClips))return{clips:nativeClips,source:'charactercreator-native'};
 if(supports(retargetedClips))return{clips:retargetedClips,source:'mixamo-retarget'};
 throw new Error('No animation set contains the required idle/walk/run/jump locomotion clips');
}

// Jump is optional for the imported soldier. Prefer a real jump/fall loop;
// if the asset has none, keep the loaded rig and use its safe weapon-ready pose
// while airborne instead of rejecting the entire character.
export function chooseNativeJumpClip(clips=[]){
 const byName=new Map(clips.map(clip=>[clip.name,clip]));
 return ['jump_loop','jump','fall_loop','fall','JumpLoop','Jump','Fall','aim_idle','idle']
  .map(name=>byName.get(name)).find(Boolean)||null;
}

export function riggedMotionWeights(player={}){
 const vx=Number(player.vx)||0,vz=Number(player.vz)||0;
 const speed=Math.hypot(vx,vz),yaw=Number(player.yaw)||0;
 // Project world velocity onto the player's local basis.
 // Forward is (-sin(yaw), -cos(yaw)); right is (cos(yaw), -sin(yaw)).
 const forward=-vx*Math.sin(yaw)-vz*Math.cos(yaw);
 const lateral=vx*Math.cos(yaw)-vz*Math.sin(yaw);
 const weights={idle:0,walk:0,run:0,sprint:0,crouchIdle:0,crouchWalk:0,jump:0,walkBack:0,strafeLeft:0,strafeRight:0};
 if(player.grounded===false)weights.jump=1;
 else if(player.crouching||Number(player.eye||1.64)<1.40){
  const moving=Math.max(0,Math.min(1,speed/3.2));weights.crouchIdle=1-moving;weights.crouchWalk=moving;
 }else if(speed<.28)weights.idle=1;
 else if(forward<-.58*speed)weights.walkBack=1;
 else{
  const base=player.sprinting?'sprint':speed<4.4?'walk':'run';
  const strafe=Math.min(.62,Math.abs(lateral)/Math.max(speed,.001)*.78);
  weights[base]=1-strafe;
  if(strafe>.001)weights[lateral<0?'strafeLeft':'strafeRight']=strafe;
 }
 return{speed,forward,lateral,weights};
}

// Give the imported operator the same restrained charcoal / field-ivory palette as
// KINETIC's lobby artwork. Only semantically named parts are recoloured; unknown
// materials are deliberately left untouched.
export function applyOperatorPalette(bodyScene){
 const rules=[
  {pattern:/soldier_elements|patch|insignia|shoulder.?mark/i,color:'#c86d42',roughness:.75,metalness:.08},
  {pattern:/soldier_armor/i,color:'#232a2e',roughness:.58,metalness:.22},
  {pattern:/plate.?carrier|tactical.?vest|armor|armour|vest|chest.?rig|pouch/i,color:'#c8c5b6',roughness:.90,metalness:.02},
  {pattern:/soldier_glass|visor|goggle/i,color:'#2a6e82',roughness:.18,metalness:.75},
  {pattern:/soldier_metal|soldier_iron/i,color:'#3e474d',roughness:.36,metalness:.70},
  {pattern:/hair|brow/i,color:'#252321',roughness:.92,metalness:0},
  {pattern:/skin|body|flesh/i,color:'#a56f51',roughness:.88,metalness:0},
  {pattern:/soldier_fabric/i,color:'#6d614b',roughness:.86,metalness:.02},
  {pattern:/soldier_clothes/i,color:'#2e383b',roughness:.88,metalness:.04},
  {pattern:/jacket|shirt|sleeve|uniform|coat|outerwear|fabric|cloth/i,color:'#343c3b',roughness:.94,metalness:0},
  {pattern:/trouser|pants|jeans|denim|combat.?pant|boot|shoe|glove|strap|belt|holster|pack|bag/i,color:'#242c2a',roughness:.96,metalness:0}
 ];
 const cache=new Map();let recoloured=0,hidden=0;
 bodyScene.traverse(object=>{
  if(!object.isMesh)return;
  const objectName=String(object.name||'');
  if(/helmet|headwear|balaclava|face.?cover|mask/i.test(objectName)){
   object.visible=false;hidden++;return;
  }
  const wasArray=Array.isArray(object.material);
  const materials=wasArray?object.material:[object.material];
  const labels=[objectName,...materials.map(material=>String(material?.name||''))].join(' ');
  const rule=rules.find(candidate=>candidate.pattern.test(labels));
  if(!rule)return;
  const styledMaterials=materials.map(material=>{
   if(!material)return material;
   const key=material.uuid+':'+rule.color;
   if(cache.has(key))return cache.get(key);
   const styled=material.clone();
   if(styled.color)styled.color.set(rule.color);
   if('roughness'in styled)styled.roughness=rule.roughness;
   if('metalness'in styled)styled.metalness=rule.metalness;
   styled.needsUpdate=true;cache.set(key,styled);return styled;
  });
  object.material=wasArray?styledMaterials:styledMaterials[0];
  recoloured++;
 });
 return{recoloured,hidden};
}

const clampRange=(value,min,max)=>Math.max(min,Math.min(max,Number(value)||0));

// The rifle now follows the animated two-hand pose instead of floating at a
// hard-coded chest position. Coordinates are resolved in operator-root space,
// so turning the player does not introduce a world-space offset.
export function updateRiggedWeaponMount(THREE,mount,root,leftHand,rightHand,pose={}){
 if(!mount||!root||!leftHand||!rightHand)return false;
 root.updateMatrixWorld(true);
 const left=root.worldToLocal(leftHand.getWorldPosition(new THREE.Vector3()));
 const right=root.worldToLocal(rightHand.getWorldPosition(new THREE.Vector3()));
 const across=right.clone().sub(left);
 if(across.lengthSq()<1e-4)return false;
 const xAxis=across.normalize();
 const yAxis=new THREE.Vector3(0,1,0).addScaledVector(xAxis,-xAxis.y);
 if(yAxis.lengthSq()<1e-4)return false;
 yAxis.normalize();
 let zAxis=xAxis.clone().cross(yAxis).normalize();
 if(zAxis.z<0){xAxis.negate();zAxis.copy(xAxis).cross(yAxis).normalize();}
 yAxis.crossVectors(zAxis,xAxis).normalize();
 const frame=new THREE.Matrix4().makeBasis(xAxis,yAxis,zAxis);
 const base=new THREE.Quaternion().setFromRotationMatrix(frame);
 const pitch=new THREE.Quaternion().setFromAxisAngle(
  new THREE.Vector3(1,0,0),clampRange(pose.pitch,-1.15,1.15)
 );
 const lean=new THREE.Quaternion().setFromAxisAngle(
  new THREE.Vector3(0,0,1),clampRange(pose.lean,-1,1)*-.10
 );
 mount.position.copy(left.add(right).multiplyScalar(.5));
 mount.position.x+=clampRange(pose.peek,-1,1)*.06;
 mount.quaternion.copy(base).multiply(pitch).multiply(lean);
 return mount.position.toArray().every(Number.isFinite)&&
  mount.quaternion.toArray().every(Number.isFinite);
}


export function rebindSkinnedPart(THREE,bodyScene,mesh){
 bodyScene.updateWorldMatrix(true,true);
 mesh.updateWorldMatrix(true,false);
 const targetBones=new Map();
 bodyScene.traverse(object=>{if(object.isBone&&!targetBones.has(object.name))targetBones.set(object.name,object);});
 const original=mesh.skeleton;
 const bones=original.bones.map(bone=>targetBones.get(bone.name));
 if(bones.some(bone=>!bone))throw new Error('Character part rig does not match body');
 const skeleton=new THREE.Skeleton(bones,original.boneInverses.map(matrix=>matrix.clone()));
 mesh.bind(skeleton,mesh.bindMatrix.clone());
 bodyScene.attach(mesh);
 mesh.castShadow=true;mesh.receiveShadow=true;mesh.frustumCulled=false;
 return{bones:skeleton.bones.length,skeleton};
}

async function attachSharedRigPart(THREE,loader,bodyScene,url){
 const asset=await loader.loadAsync(url),partScene=asset.scene;
 bodyScene.updateWorldMatrix(true,true);partScene.updateWorldMatrix(true,true);
 let attached=0;
 const meshes=[];
 partScene.traverse(object=>{if(object.isSkinnedMesh)meshes.push(object);});
 if(!meshes.length)throw new Error('Character part has no skinned mesh: '+url);
 for(const mesh of meshes){
  try{rebindSkinnedPart(THREE,bodyScene,mesh);attached++;}
  catch(error){throw new Error('Could not bind character part '+url+': '+error.message);}
 }
 return attached;
}

function addOperatorPlateCarrier(THREE,bodyScene){
 const chest=bodyScene.getObjectByName('spine_03');
 if(!chest)return false;
 const group=new THREE.Group();group.name='kinetic-operator-plate-carrier';
 const ivory=new THREE.MeshStandardMaterial({color:'#c8c5b6',roughness:.90,metalness:.02});
 const dark=new THREE.MeshStandardMaterial({color:'#242c2a',roughness:.94});
 const edge=new THREE.MeshStandardMaterial({color:'#a9a798',roughness:.88});
 const orange=new THREE.MeshStandardMaterial({color:'#bd704b',roughness:.88});
 const add=(name,geometry,material,position,scale)=>{
  const mesh=new THREE.Mesh(geometry,material);mesh.name=name;mesh.position.set(...position);mesh.scale.set(...scale);
  mesh.castShadow=true;mesh.receiveShadow=true;group.add(mesh);return mesh;
 };
 const box=new THREE.BoxGeometry(1,1,1);
 const capsule=new THREE.CapsuleGeometry(.5,.25,4,10);
 // spine_03 is the upper chest joint; the carrier follows torso breathing and aim motion.
 group.position.set(0,-.015,.035);
 add('operator-front-plate',box,ivory,[0,-.005,.078],[.43,.43,.095]);
 add('operator-back-plate',box,dark,[0,-.005,-.075],[.39,.39,.075]);
 for(const x of [-.155,.155]){
  const strap=add(x<0?'operator-left-shoulder-strap':'operator-right-shoulder-strap',capsule,dark,[x,.18,.015],[.052,.19,.045]);
  strap.rotation.z=x<0?-.13:.13;
  add(x<0?'operator-left-side-cummerbund':'operator-right-side-cummerbund',box,dark,[x*1.43,-.07,0],[.105,.22,.13]);
 }
 for(const [i,x]of [-.145,0,.145].entries()){
  const pouch=add('operator-magazine-pouch-'+(i+1),box,edge,[x,-.125,.135],[.112,.145,.06]);
  pouch.rotation.x=-.04;
  add('operator-magazine-pouch-flap-'+(i+1),box,ivory,[x,-.06,.169],[.10,.035,.012]);
 }
 add('operator-shoulder-identification-patch',box,orange,[-.205,.155,.065],[.055,.055,.012]);
 // A shallow utility belt bridges the lower carrier to the jacket and trousers.
 add('operator-carrier-belt',box,dark,[0,-.255,.035],[.43,.055,.11]);
 chest.add(group);
 return true;
}

// Player-only human rig. The imported tactical soldier is preferred; the standard soldier body remains a fallback.
export function buildPlayerView({THREE,scene,agents,muzzleMat,renderer,camera}){
 const agent=agents.create({role:'rifleman',yaw:0});
 agent.root.name='player-agent';agent.root.visible=false;

 const hideDirectMeshes=group=>{for(const child of [...group.children])if(child.isMesh)child.visible=false;};
 hideDirectMeshes(agent.upper);
 agent.head.traverse(o=>{if(o.isMesh)o.visible=false;});
 hideDirectMeshes(agent.hips);
 for(const limb of agent.legs)hideDirectMeshes(limb);
 for(const joint of agent.knees)hideDirectMeshes(joint);

 const sphere=new THREE.SphereGeometry(1,20,16);
 const capsule=new THREE.CapsuleGeometry(.5,.42,6,14);
 const linkGeometry=new THREE.CapsuleGeometry(.5,1,6,14);
 const smallCapsule=new THREE.CapsuleGeometry(.5,.20,5,12);
 const box=new THREE.BoxGeometry(1,1,1);
 const torsoProfile=[
  [0,-.42],[.16,-.42],[.21,-.34],[.235,-.20],[.25,-.04],
  [.295,.16],[.30,.27],[.235,.36],[.13,.40],[0,.40]
 ].map(([radius,y])=>new THREE.Vector2(radius,y));
 const torsoGeometry=new THREE.LatheGeometry(torsoProfile,24);

 const shirt=new THREE.MeshStandardMaterial({color:'#435044',roughness:.96});
 const shirtDark=new THREE.MeshStandardMaterial({color:'#303d34',roughness:.98});
 const pants=new THREE.MeshStandardMaterial({color:'#333d35',roughness:.97});
 const vest=new THREE.MeshStandardMaterial({color:'#2c3931',roughness:.94});
 const vestEdge=new THREE.MeshStandardMaterial({color:'#52604b',roughness:.9});
 const straps=new THREE.MeshStandardMaterial({color:'#495647',roughness:.96});
 const skin=new THREE.MeshStandardMaterial({color:'#a56f51',roughness:.94});
 const helmetMat=new THREE.MeshStandardMaterial({color:'#52624a',roughness:.82,metalness:.025});
 const trim=new THREE.MeshStandardMaterial({color:'#26332d',roughness:.82});
 const lens=new THREE.MeshStandardMaterial({color:'#345451',roughness:.28,metalness:.18});
 const glove=new THREE.MeshStandardMaterial({color:'#202c27',roughness:.98});
 const boot=new THREE.MeshStandardMaterial({color:'#202a27',roughness:.95});
 const sole=new THREE.MeshStandardMaterial({color:'#111b19',roughness:1});
 const accent=new THREE.MeshStandardMaterial({color:'#c1d77f',roughness:.82});

 const add=(parent,geometry,material,name,position,scale,rotation=null)=>{
  const mesh=new THREE.Mesh(geometry,material);mesh.name=name;mesh.position.set(...position);mesh.scale.set(...scale);
  if(rotation)mesh.rotation.set(...rotation);mesh.castShadow=true;mesh.receiveShadow=true;parent.add(mesh);return mesh;
 };
 const link=(parent,material,name,a,b,width,depth=width)=>{
  const from=new THREE.Vector3(...a),to=new THREE.Vector3(...b),delta=to.clone().sub(from);
  const mesh=add(parent,linkGeometry,material,name,[0,0,0],[width,delta.length()/2,depth]);
  mesh.position.copy(from).add(to).multiplyScalar(.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),delta.normalize());return mesh;
 };

 // Natural torso taper: broader chest and shoulders, narrower waist.
 add(agent.upper,torsoGeometry,shirt,'player-human-torso',[0,1.12,0],[1,1,1]);
 add(agent.upper,smallCapsule,shirtDark,'player-shirt-collar',[0,1.49,0],[.15,.26,.15]);
 add(agent.upper,capsule,vest,'player-chest-rig',[0,1.19,-.145],[.225,.245,.055]);
 for(const x of [-.145,.145]){
  const strap=add(agent.upper,smallCapsule,straps,x<0?'player-harness-left':'player-harness-right',[x,1.22,-.188],[.024,.30,.015]);
  strap.rotation.z=x<0?-.12:.12;
 }
 for(const x of [-.145,0,.145]){
  add(agent.upper,smallCapsule,vestEdge,x<0?'player-chest-pouch-left':x>0?'player-chest-pouch-right':'player-chest-pouch-centre',
   [x,1.075,-.205],[.047,.115,.035]);
 }
 // Compact back panel and field pack; the pack no longer dominates the silhouette.
 add(agent.upper,capsule,shirtDark,'player-back-panel',[0,1.15,.151],[.19,.22,.055]);
 add(agent.upper,capsule,vest,'player-backpack',[0,1.16,.205],[.135,.215,.055]);
 for(const y of [1.08,1.20,1.31])add(agent.upper,box,vestEdge,'player-pack-seam',[0,y,.253],[.18,.012,.009]);
 add(agent.upper,smallCapsule,accent,'player-pack-marker',[0,1.23,.261],[.055,.028,.008]);

 // Belt and pelvis bridge the torso and legs like clothing, not stacked armour blocks.
 add(agent.hips,sphere,pants,'player-pelvis',[0,.005,0],[.205,.112,.145]);
 add(agent.hips,new THREE.TorusGeometry(.195,.022,7,28),trim,'player-utility-belt',[0,.015,0],[1,.8,1],[Math.PI/2,0,0]);
 for(const x of [-.19,.19]){
  add(agent.hips,smallCapsule,vestEdge,x<0?'player-hip-pouch-left':'player-hip-pouch-right',[x,-.005,-.015],[.045,.10,.035]);
 }

 // Rebuild trousers, knee joints and boots inside the existing animated leg groups.
 for(let i=0;i<2;i++){
  const side=i===0?'left':'right',thigh=agent.legs[i],knee=agent.knees[i];
  link(thigh,pants,'player-'+side+'-thigh',[0,0,0],[0,-.35,0],.155,.17);
  add(thigh,smallCapsule,shirtDark,'player-'+side+'-thigh-pocket',[i===0?-.105:.105,-.16,-.105],[.045,.105,.018]);
  link(knee,pants,'player-'+side+'-shin',[0,0,0],[0,-.30,0],.125,.14);
  add(knee,sphere,vestEdge,'player-'+side+'-knee-pad',[0,-.015,-.095],[.118,.09,.035]);
  add(knee,sphere,boot,'player-'+side+'-boot',[0,-.315,-.065],[.137,.082,.205]);
  add(knee,box,sole,'player-'+side+'-boot-sole',[0,-.375,-.06],[.14,.027,.19]);
  for(let n=0;n<3;n++)add(knee,box,vestEdge,'player-'+side+'-boot-lace',[0,-.28+n*.018,-.225],[.075,.006,.006]);
 }

 // Exposed neck and a smaller head/helmet. Face points toward -Z, the weapon direction.
 add(agent.upper,smallCapsule,skin,'player-neck',[0,1.535,0],[.075,.18,.075]);
 const head=agent.head;
 add(head,sphere,skin,'player-human-head',[0,-.018,0],[.128,.165,.123]);
 for(const x of [-.126,.126])add(head,sphere,skin,x<0?'player-ear-left':'player-ear-right',[x,-.02,0],[.027,.045,.035]);
 add(head,sphere,skin,'player-nose',[0,-.012,-.119],[.022,.032,.025]);
 add(head,sphere,shirtDark,'player-face-wrap',[0,-.105,-.095],[.096,.062,.043]);
 for(const x of [-.061,.061]){
  add(head,sphere,lens,x<0?'player-goggle-left':'player-goggle-right',[x,.035,-.103],[.052,.027,.018]);
  add(head,box,trim,x<0?'player-goggle-bridge-left':'player-goggle-bridge-right',[x,.073,-.107],[.058,.012,.012]);
 }
 add(head,box,trim,'player-goggle-frame',[0,.038,-.116],[.265,.055,.022]);
 add(head,sphere,helmetMat,'player-helmet',[0,.125,.012],[.158,.108,.15]);
 add(head,box,helmetMat,'player-helmet-brim',[0,.058,-.098],[.30,.022,.078]);
 add(head,box,trim,'player-helmet-band',[0,.005,.139],[.23,.032,.018]);
 for(const x of [-.12,.12]){
  add(head,box,trim,x<0?'player-helmet-strap-left':'player-helmet-strap-right',[x,-.035,.035],[.014,.14,.018]);
  add(head,sphere,trim,x<0?'player-headset-left':'player-headset-right',[x,-.005,.015],[.035,.052,.046]);
 }
 add(head,smallCapsule,trim,'player-helmet-rail-left',[-.125,.08,0],[.018,.12,.018]);
 add(head,smallCapsule,trim,'player-helmet-rail-right',[.125,.08,0],[.018,.12,.018]);

 // Keep the weapon-ready arm pose and animation, but dress its articulated limbs as sleeves.
 const armEntries=[
  [agent.leftUpper,'player-upper-sleeve-left'],
  [agent.leftArm,'player-forearm-sleeve-left'],
  [agent.pose.getObjectByName('right-upper-arm'),'player-upper-sleeve-right'],
  [agent.pose.getObjectByName('right-forearm'),'player-forearm-sleeve-right']
 ];
 for(const [arm,name]of armEntries){
  if(!arm)continue;arm.name=name;arm.material=shirt;
  if(name.includes('upper')){arm.scale.x*=.92;arm.scale.z*=.92;}
 }
 for(const [side,x,z]of [['left',-.32,-.17],['right',.35,.035]]){
  add(agent.pose,sphere,shirtDark,'player-'+side+'-elbow-pad',[x,-.17,z],[.075,.07,.065]);
 }
 for(const handName of ['left-hand','right-hand']){
  const hand=agent.pose.getObjectByName(handName);if(hand)hand.traverse(o=>{if(o.isMesh)o.material=glove;});
 }

 const holder=new THREE.Group();agent.pose.add(holder);
 const guns=buildWeaponModels({THREE,camera:holder,muzzleMat,displayOnly:true});
 for(const model of guns.values()){
  model.root.position.set(.16,.02,-.23);model.root.scale.setScalar(.72);
  model.root.traverse(o=>{if(o.isMesh){o.castShadow=o.receiveShadow=true;o.frustumCulled=false;}});
 }
 const tppMolotov=buildMolotovModel(THREE,{scale:1.1});tppMolotov.visible=false;scene.add(tppMolotov);
 const tppFrag=buildFragModel(THREE,{scale:1.2});tppFrag.visible=false;scene.add(tppFrag);
 const tppSmoke=buildSmokeModel(THREE,{scale:1.15});tppSmoke.visible=false;scene.add(tppSmoke);
 const medkit=new THREE.Group();agent.pose.add(medkit);medkit.position.set(.08,-.13,-.35);
 add(medkit,box,new THREE.MeshStandardMaterial({color:'#dbe3d8',roughness:.85}),'player-medkit-body',[0,0,0],[.23,.15,.12]);
 const medical=new THREE.MeshStandardMaterial({color:'#66c99e',roughness:.75});
 for(const [w,h]of [[.12,.025],[.025,.10]])add(medkit,box,medical,'player-medkit-cross',[0,0,.064],[w,h,.008]);
 medkit.visible=false;

 const TPP_WEAPON_POSE=Object.fromEntries(Object.entries(TPP_GRIPS).map(([id,g])=>[id,{scale:g.scale,pos:[0,0,0]}]));
 let active=guns.get('rifle'),fireUntil=0;
 const riggedLoadStarted=typeof performance!=='undefined'?performance.now():0;const rigged={root:new THREE.Group(),ready:false,prewarmed:false,prewarmMs:0,weaponMount:null,soldier:null,glb:{},glbErrors:{},wren:null,wrenError:null,character:'operator',parts:[],animationSource:'none',loadError:null,debugMetrics:null,weaponReadyPose:null};
 rigged.root.name='player-rigged-operator';rigged.root.visible=false;scene.add(rigged.root);
 // Character body switch: WREN/HUSH/BRICK get their GLB, VOLT the
 // standard soldier with VOLT gear (yellow pack + cables, no model yet),
 // Operator the standard soldier unchanged. No procedural bodies.
 let currentCharacter='operator';
 const activeRig=()=>rigged.glb[currentCharacter]||rigged.soldier;
 const voltGear=new THREE.Group();voltGear.name='volt-gear';voltGear.visible=false;
 {const packMat=new THREE.MeshStandardMaterial({color:'#2b2f26',roughness:.85});
  const voltMat=new THREE.MeshStandardMaterial({color:'#ffc233',roughness:.45,metalness:.15,emissive:'#6b4e00',emissiveIntensity:.35});
  const pack=new THREE.Mesh(new THREE.BoxGeometry(.34,.44,.16),packMat);pack.position.set(0,1.28,.24);voltGear.add(pack);
  for(const x of[-.09,.09]){const cell=new THREE.Mesh(new THREE.CylinderGeometry(.045,.045,.3,10),voltMat);cell.position.set(x,1.3,.35);voltGear.add(cell);}
  const stripe=new THREE.Mesh(new THREE.BoxGeometry(.36,.07,.02),voltMat);stripe.position.set(0,1.42,-.21);voltGear.add(stripe);
  voltGear.traverse(o=>{if(o.isMesh){o.castShadow=true;o.frustumCulled=false;}});}
 rigged.root.add(voltGear);
 function setCharacter(id){
  currentCharacter=lookFor(id).id;rigged.character=currentCharacter;
  const rig=activeRig();if(!rig)return;
  if(rigged.soldier)rigged.soldier.body.visible=rig===rigged.soldier;
  for(const[glbId,glbRig]of Object.entries(rigged.glb))glbRig.body.visible=rig===glbRig;
  voltGear.visible=currentCharacter==='volt'&&rig===rigged.soldier;
  if(rigged.weaponMount)attachGunToRightHand(rig.bones,rigged.weaponMount);
 }
 // Weapon-attached grip hands: glove shells sitting exactly on the
 // trigger grip and support point, so the gun is visibly held even
 // where the rigged hand mesh ends short of the grip.
 const gripHands=new THREE.Group();gripHands.name='tpp-grip-hands';
 const gloveMat=new THREE.MeshStandardMaterial({color:'#202c27',roughness:.95});
 const makeGripHand=name=>{const h=new THREE.Group();h.name=name;
  const palm=new THREE.Mesh(new THREE.SphereGeometry(1,14,10),gloveMat);palm.scale.set(.052,.062,.058);h.add(palm);
  for(let i=0;i<4;i++){const f=new THREE.Mesh(new THREE.CapsuleGeometry(.011,.035,3,8),gloveMat);
   f.position.set(-.03+i*.02,-.045,-.035);f.rotation.x=.7;h.add(f);}
  h.traverse(o=>{if(o.isMesh){o.castShadow=true;o.frustumCulled=false;}});gripHands.add(h);return h;};
 const triggerHand=makeGripHand('trigger-grip-hand'),supportHand=makeGripHand('support-grip-hand');
 const assetRoot=new URL('./assets/characters/',import.meta.url);

 async function loadRiggedOperator(){
  let source=null,bodyScene=null;
  try{
   const [{GLTFLoader},{MeshoptDecoder}]=await Promise.all([
    import('./vendor/GLTFLoader.js?v=44.6'),
    import('./vendor/meshopt_decoder.module.js?v=44.6')
   ]);
   const loader=new GLTFLoader();loader.setMeshoptDecoder(MeshoptDecoder);
   // Use the complete soldier with its own native animation rig. The separate
   // tactical-suit GLB has an incompatible skeleton and is not retargeted.
   source=await loader.loadAsync(new URL('soldier.glb',assetRoot).href);
   bodyScene=source.scene;
   const clips=source.animations;
   const hasAny=(...names)=>names.some(name=>clips.some(clip=>clip.name===name));
   if(!hasAny('aim_idle','idle'))throw new Error('Soldier model is missing a weapon-ready idle pose');
   if(!hasAny('aim_walk','walk'))throw new Error('Soldier model is missing a walking clip');
   rigged.animationSource='soldier-native';
   rigged.parts=['soldier character'];
   // Character GLBs with soldier clips retargeted to their Mixamo rigs,
   // while all rigs are still in rest pose. A load failure for one
   // character keeps the soldier for that character only.
   const glbTemplates={};
   for(const glbId of Object.keys(CHARACTER_GLB)){
    try{
     glbTemplates[glbId]=await loadCharacterTemplate(loader,bodyScene,clips,glbId);
     rigged.parts.push(glbId+' character');
    }catch(error){rigged.glbErrors[glbId]=String(error);if(glbId==='wren')rigged.wrenError=String(error);console.error(glbId.toUpperCase()+' model failed to load; soldier model stays for that character.',error);}
   }
   bodyScene.updateMatrixWorld(true);
   const bounds=new THREE.Box3().setFromObject(bodyScene);
   let minY=bounds.min.y,maxY=bounds.max.y;
   bodyScene.traverse(o=>{
    if(o.isBone&&rigBoneKey(o.name)==='HeadTop_End'){
     const y=o.getWorldPosition(new THREE.Vector3()).y;
     if(Number.isFinite(y))maxY=Math.max(maxY,y);
    }
   });
   const height=Math.max(.1,maxY-minY),scale=1.8/height;
   const size=bounds.getSize(new THREE.Vector3());
   rigged.debugMetrics={unscaledHeight:height,scale,bounds:{x:size.x,y:size.y,z:size.z},minY,maxY};
   bodyScene.scale.setScalar(scale);
   bodyScene.position.y=-minY*scale;
   bodyScene.rotation.y=Math.PI;
   bodyScene.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;if(o.isSkinnedMesh)o.frustumCulled=false;}});
   rigged.soldier={body:bodyScene,bones:rigBones(bodyScene),animator:createRigAnimator(bodyScene,clips)};
   rigged.root.add(bodyScene);
   for(const[glbId,template]of Object.entries(glbTemplates)){
    rigged.glb[glbId]={body:template.body,bones:template.bones,animator:createRigAnimator(template.body,template.clips)};
    rigged.glb[glbId].body.visible=false;rigged.root.add(template.body);
   }
   rigged.wren=rigged.glb.wren||null;
   rigged.weaponReadyPose=rigged.soldier.animator.weaponReadyPose;
   for(const rig of [rigged.soldier,...Object.values(rigged.glb)])if(rig){rig.animator.mixer.update(1/60);rig.animator.mixer.setTime(0);}
   const missingActions=['idle','walk','run','jump'].filter(name=>!rigged.soldier.animator.lowerActions[name]);
   if(missingActions.length)throw new Error('Soldier model is missing required locomotion clips: '+missingActions.join(', '));
   rigged.weaponMount=new THREE.Group();
   rigged.weaponMount.name='operator-weapon-mount';
   rigged.weaponMount.position.set(0,1.30,0);
   rigged.weaponMount.add(gripHands);
   for(const [id,model]of guns.entries()){if(id==='molotov'||id==='frag')continue;
    const pose=TPP_WEAPON_POSE[id]||TPP_WEAPON_POSE.rifle;
    model.root.position.set(...pose.pos);
    model.root.scale.setScalar(pose.scale);
    model.root.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;o.frustumCulled=false;}});
    rigged.weaponMount.add(model.root);
   }
   setCharacter(currentCharacter);
   const warmStarted=performance.now();
   rigged.root.visible=true;for(const r of Object.values(rigged.glb))r.body.visible=true;rigged.soldier.body.visible=true;voltGear.visible=true;
   const hiddenMeshes=[];
   const isOperatorMesh=object=>rigged.root.getObjectById(object.id)===object;
   try{
    scene.traverse(object=>{if(object.isMesh&&!isOperatorMesh(object)){hiddenMeshes.push([object,object.visible]);object.visible=false;}});
    const warmCamera=camera.clone();
    warmCamera.position.set(rigged.root.position.x+.72,rigged.root.position.y+2.02,rigged.root.position.z+4.2);
    warmCamera.lookAt(rigged.root.position.x,rigged.root.position.y+.95,rigged.root.position.z);
    warmCamera.updateMatrixWorld(true);
    if(renderer&&typeof renderer.compileAsync==='function')await renderer.compileAsync(scene,warmCamera);
    else if(renderer&&typeof renderer.compile==='function')renderer.compile(scene,warmCamera);
    if(renderer){
     const target=new THREE.WebGLRenderTarget(16,16,{depthBuffer:true,stencilBuffer:false});
     const previousTarget=renderer.getRenderTarget(),previousAutoClear=renderer.autoClear;
     const shadowMap=renderer.shadowMap,previousShadowAuto=shadowMap?.autoUpdate,previousShadowNeeds=shadowMap?.needsUpdate;
     try{
      renderer.setRenderTarget(target);renderer.autoClear=true;
      if(shadowMap?.enabled){shadowMap.autoUpdate=true;shadowMap.needsUpdate=true;}
      renderer.render(scene,warmCamera);
     }finally{
      renderer.setRenderTarget(previousTarget);renderer.autoClear=previousAutoClear;
      if(shadowMap){shadowMap.autoUpdate=previousShadowAuto;shadowMap.needsUpdate=previousShadowNeeds;}
      target.dispose();
     }
    }
    rigged.prewarmed=!!renderer;
   }finally{
    for(const [object,visible]of hiddenMeshes)object.visible=visible;
    rigged.root.visible=false;setCharacter(currentCharacter);
   }
   rigged.prewarmMs=performance.now()-warmStarted;
   if(!rigged.prewarmed)throw new Error('Operator renderer warm-up could not be completed');
   rigged.ready=true;
   agent.root.visible=false;
   if(typeof window!=='undefined')window.dispatchEvent(new CustomEvent('kinetic:operator-ready',{detail:{
    parts:rigged.parts.slice(),weaponReadyPose:rigged.weaponReadyPose,animationSource:rigged.animationSource,
    prewarmed:rigged.prewarmed,prewarmMs:rigged.prewarmMs,actions:Object.keys(rigged.soldier.animator.lowerActions),upperActions:Object.keys(rigged.soldier.animator.upperActions),wren:!!rigged.wren,glb:Object.keys(rigged.glb)
   }}));
  }catch(error){
   rigged.loadError=String(error);
   console.error('KINETIC human operator failed to load; keeping the standard soldier fallback.',error);
   if(typeof window!=='undefined')window.dispatchEvent(new CustomEvent('kinetic:operator-fallback',{detail:{reason:rigged.loadError}}));
  }
 }
 // Defer the 3.1MB operator model until the page has loaded and gone idle,
 // so it never competes with the title screen artwork or module downloads.
 // start() already refuses politely until isAvailable() turns true.
 if(typeof window==='undefined'||typeof document==='undefined')loadRiggedOperator();
 else{
  const beginLoad=()=>{if(typeof requestIdleCallback==='function')requestIdleCallback(()=>loadRiggedOperator(),{timeout:2000});else setTimeout(loadRiggedOperator,600);};
  if(document.readyState==='complete')beginLoad();else window.addEventListener('load',beginLoad,{once:true});
 }
 return{
  agent,
  isAvailable(){if(!rigged.ready&&!rigged.loadError&&performance.now()-riggedLoadStarted>9000)rigged.loadError='operator load timeout';return rigged.ready||!!rigged.loadError;},
  isOperatorReady(){return rigged.ready&&rigged.prewarmed;},
  debugState(){const rig=activeRig(),anim=rig?.animator;return{
   ready:rigged.ready,prewarmed:rigged.prewarmed,prewarmMs:rigged.prewarmMs,rootVisible:rigged.root.visible,
   character:currentCharacter,wrenReady:!!rigged.wren,wrenError:rigged.wrenError,glbReady:Object.keys(rigged.glb),glbErrors:rigged.glbErrors,
   rootPosition:rigged.root.position.toArray(),rootRotationY:rigged.root.rotation.y,
   bodyScale:rig?.body.scale.toArray()||null,bodyPosition:rig?.body.position.toArray()||null,
   metrics:rigged.debugMetrics,weaponReadyPose:rigged.weaponReadyPose,
   motion:rigged.currentMotion?{speed:rigged.currentMotion.speed,forward:rigged.currentMotion.forward,lateral:rigged.currentMotion.lateral,weights:{...rigged.currentMotion.weights}}:null,
   lowerActions:anim?Object.keys(anim.lowerActions):[],lowerWeights:anim?Object.fromEntries(Object.entries(anim.lowerActions).map(([name,action])=>[name,action.getEffectiveWeight()])):{},upperActions:anim?Object.keys(anim.upperActions):[],upperWeights:anim?Object.fromEntries(Object.entries(anim.upperActions).map(([name,action])=>[name,action.getEffectiveWeight()])):{},
   leftHand:rig?.bones.leftHand?.getWorldPosition(new THREE.Vector3()).toArray()||null,
   rightHand:rig?.bones.rightHand?.getWorldPosition(new THREE.Vector3()).toArray()||null,
   gunParent:rigged.weaponMount?.parent?.name||null
  };},
  muzzlePosition(out){(rigged.ready?rigged.root:agent.root).updateMatrixWorld(true);return active.muzzle.getWorldPosition(out);},
  fire(time){fireUntil=time+.35;},
  hide(){agent.root.visible=false;rigged.root.visible=false;tppMolotov.visible=false;tppFrag.visible=false;tppSmoke.visible=false;},
  update(p,w,{dt,time,camera,reducedMotion,visible,distance,molotovAim=false,fragAim=false,fragPin=0,smokeAim=false,smokePin=0}){
   if(!visible){agent.root.visible=false;rigged.root.visible=false;tppMolotov.visible=false;tppFrag.visible=false;tppSmoke.visible=false;return;}
   if(rigged.ready){
    agent.root.visible=false;rigged.root.visible=distance>.72;
    rigged.root.position.set(p.x||0,p.y||0,p.z||0);rigged.root.rotation.y=p.yaw||0;
    setCharacter(p.modelCharacter||p.character||'operator');
    const rig=activeRig(),anim=rig.animator;
    const motion=riggedMotionWeights(p);rigged.currentMotion=motion;const targets=new Map();
    rig.body.rotation.y=Math.PI;
    rig.body.rotation.x=p.sprinting?-.06:0;
    const wts={...motion.weights};
    if((wts.run>0||wts.sprint>0)&&anim.lowerActions.strafeLeft===anim.lowerActions.walk){
     const s=wts.strafeLeft+wts.strafeRight;
     if(s>0){if(wts.sprint>0)wts.sprint+=s;else wts.run+=s;wts.strafeLeft=0;wts.strafeRight=0;}
    }
    for(const [name,action]of Object.entries(anim.lowerActions)){
     targets.set(action,Math.max(targets.get(action)||0,wts[name]||0));
    }
    const firingReady=time<fireUntil||p.ads;
    if(p.reload>0&&anim.upperActions.reload){
     targets.set(anim.upperActions.reload,1);
     anim.upperActions.reload.timeScale=Math.max(.5,Math.min(2,(anim.upperActions.reload.getClip().duration||1)/Math.max(.4,p.reloadTotal||2)));
    }else if(firingReady){
     targets.set(anim.upperAction,1);
    }else{
     for(const [name,action]of Object.entries(anim.upperActions)){
      if(name==='weaponReady')continue;
      targets.set(action,Math.max(targets.get(action)||0,wts[name]||0));
     }
    }
    anim.blend(targets,dt);
    const scaleTime=(name,denominator,min,max)=>{
     if(wts[name]<=0)return;
     const value=Math.max(min,Math.min(max,motion.speed/denominator));
     const lower=anim.lowerActions[name];if(lower)lower.timeScale=value;
     const upper=anim.upperActions[name];if(upper){upper.timeScale=value;if(lower&&Math.abs(upper.getClip().duration-lower.getClip().duration)<.02)upper.time=lower.time;}
    };
    scaleTime('walk',2.6,.78,1.15);scaleTime('run',5.6,.85,1.20);scaleTime('sprint',7.5,.90,1.25);scaleTime('crouchWalk',1.8,.82,1.15);scaleTime('walkBack',2.6,.78,1.15);scaleTime('strafeLeft',2.8,.80,1.15);scaleTime('strafeRight',2.8,.80,1.15);
    anim.mixer.update(dt);
    // Gun sits forward at the shoulder; both arms IK onto its grips so the
    // hands actually hold it in every pose. Reload frees the left hand.
    const crouchDrop=Math.max(0,1.64-(p.eye||1.64))*.48;
    // Gun holder is attached to the right-hand bone; its transform is
    // solved forward at the shoulder and both arms IK onto the grips.
    const spec=updateGunOnRightHand({root:rigged.root,bones:rig.bones,holder:rigged.weaponMount,weaponId:w.id,pose:{ads:firingReady,sprinting:p.sprinting&&!firingReady,pitch:p.pitch,peek:p.peek,lean:p.lean,crouchDrop},reload:p.reload>0});
    triggerHand.position.set(spec.grip[0]*spec.scale,spec.grip[1]*spec.scale,spec.grip[2]*spec.scale);
    supportHand.position.set(spec.support[0]*spec.scale,spec.support[1]*spec.scale,spec.support[2]*spec.scale);
    triggerHand.visible=supportHand.visible=!p.healing;
    supportHand.visible=supportHand.visible&&!(p.reload>0);

   }else{
    setCharacter(p.modelCharacter||p.character||'operator');
    rigged.root.visible=false;agent.root.visible=true;
    // Standard soldier fallback body only — never a procedural character.
    agents.update(agent,{...p,character:'operator',id:0,role:'rifleman',state:'active',stance:Math.max(0,(1.64-p.eye)/.4),reloadTime:p.reload,reloadTotal:p.reloadTotal,aimPitch:p.pitch,hit:0},dt,time,camera,reducedMotion);
    agent.root.rotation.y=p.yaw;agent.upper.rotation.z=-p.lean*.18;agent.upper.position.x=(p.peek||0)*.18;
    agent.weapon.visible=false;agent.indicator.visible=false;agent.root.visible=distance>.72;
   }
   medkit.visible=p.healing>0;active=guns.get(w.id)||guns.get('rifle');
   for(const model of guns.values())model.root.visible=model===active&&!p.healing&&!molotovAim&&!fragAim&&!smokeAim;
   // Bottle raised in the right hand while aiming a molotov throw (TPP).
   tppMolotov.visible=!!molotovAim&&!p.healing&&distance>.72;
   // Grenade raised in the right hand while aiming a frag throw (TPP),
   // pin sliding out as the pull progresses, lever still held down.
   tppFrag.visible=!!fragAim&&!p.healing&&distance>.72;
   // Smoke can raised in the right hand while aiming (TPP), pin out.
   tppSmoke.visible=!!smokeAim&&!p.healing&&distance>.72;
   if(tppSmoke.visible){
    const fx=-Math.sin(p.yaw),fz=-Math.cos(p.yaw),rx=Math.cos(p.yaw),rz=-Math.sin(p.yaw);
    tppSmoke.position.set(p.x+rx*.36+fx*.22,(p.y||0)+1.51+Math.sin(time*2.2)*.012,p.z+rz*.36+fz*.22);
    tppSmoke.rotation.set(-.3,p.yaw,.25);applySmokePin(tppSmoke,smokePin,false);
   }
   if(tppFrag.visible){
    const fx=-Math.sin(p.yaw),fz=-Math.cos(p.yaw),rx=Math.cos(p.yaw),rz=-Math.sin(p.yaw);
    tppFrag.position.set(p.x+rx*.36+fx*.22,(p.y||0)+1.50+Math.sin(time*2.2)*.012,p.z+rz*.36+fz*.22);
    tppFrag.rotation.set(-.3,p.yaw,.25);applyFragPin(tppFrag,fragPin,false);
   }
   if(tppMolotov.visible){
    const fx=-Math.sin(p.yaw),fz=-Math.cos(p.yaw),rx=Math.cos(p.yaw),rz=-Math.sin(p.yaw);
    tppMolotov.position.set(p.x+rx*.36+fx*.22,(p.y||0)+1.52+Math.sin(time*2.2)*.012,p.z+rz*.36+fz*.22);
    tppMolotov.rotation.set(-.25,p.yaw,.22);animateMolotovFlame(tppMolotov,time,5);
   }
   active.setExtended(p.extendedMags);active.muzzle.visible=time<fireUntil;
   const cycle=Math.max(0,w.interval-p.fire);active.animateBolt(p.fire>0?Math.max(0,1-cycle/.07):0);
   const reloadT=p.reload>0?1-p.reload/Math.max(.001,p.reloadTotal):0;
   active.magazine.position.y=-.19-(p.reload>0&&w.id!=='shotgun'?Math.sin(Math.PI*reloadT)*.25:0);
   const firing=time<fireUntil;
   if(rigged.ready){active.root.position.set(0,0,firing?.015:0);}
   else{active.root.position.x=0;active.root.position.z=-.23+(firing?.02:0);}
   if(active.handguard&&w.id==='shotgun')active.handguard.position.z=p.fire>0&&cycle>.10&&cycle<.42?Math.sin((cycle-.10)/.32*Math.PI)*.18:0;
   if(p.sprinting){agent.pose.rotation.x=-.4;agent.upper.rotation.x=-.12;}
   if(p.healing){agent.pose.rotation.x=-.55;agent.head.rotation.x=.25;}
   if(!p.grounded){for(const leg of agent.legs)leg.rotation.x=-.25;for(const knee of agent.knees)knee.rotation.x=.75;}
  }
 };
}
