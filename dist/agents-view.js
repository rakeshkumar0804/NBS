import {enemyProfile,ENEMY_PROFILES} from './enemy-profiles.js?v=44.4';
import {buildMolotovModel,animateMolotovFlame} from './molotov-model.js?v=44.4';
import {buildFragModel,applyFragPin} from './frag-model.js?v=44.4';
import {buildSmokeModel,applySmokePin} from './smoke-model.js?v=44.4';
import {guardedFlash} from './flash-guard.js?v=44.4';
import {cloneCharacterBody,createRigAnimator,loadCharacterTemplate,buildCharacterRifle,CHARACTER_GLB,attachGunToRightHand,updateGunOnRightHand,TPP_GRIPS} from './wren-model.js?v=44.4';

// Standard enemy agents. Templates share their geometry and materials
// across reinforcements; articulated limbs remain separate for live posing.
// Character enemies: WREN uses her GLB (wren-model.js); HUSH/VOLT/BRICK
// and Operator use this standard enemy model until their in-match GLB
// step. The old procedural character bodies/gear are never shown.

// Pure pose curves for enemy life. Kept allocation-free at the call site by
// writing into a caller-owned object; exported so tests can bound them.
export function idlePose(time,id,alert,moving,out){
 const calm=(1-Math.min(1,alert))*(1-moving);
 out.breath=Math.sin(time*1.9+id*2.7)*.006*(0.4+calm);
 out.sway=Math.sin(time*.62+id*1.9)*.022*calm;
 out.weightShift=Math.sin(time*.62+id*1.9)*.028*calm;
 // Unalerted agents scan their sector; alerted ones lock onto the fight.
 out.scan=(Math.sin(time*.43+id*3.1)*.5+Math.sin(time*1.13+id)*.18)*calm;
 out.headTilt=Math.sin(time*.81+id*1.3)*.045*calm;
 return out;
}
export function flinchPose(amount,side,out){
 const a=Math.max(0,Math.min(1,amount));
 out.pitch=a*.30;out.roll=side*a*.20;out.headPitch=a*.42;out.headRoll=side*a*.30;
 out.armDrop=a*.55;out.drop=a*.045;
 return out;
}
export function deathPose(deadFor,id,out){
 const t=Math.max(0,Math.min(1,deadFor*2.1)),fall=1-Math.pow(1-t,3);
 // Overshoot-and-settle once the body lands, then sink away instead of
 // popping out of existence at the old 4s cutoff.
 const settle=t>=1?Math.sin(Math.min(1,(deadFor-.48)*5)*Math.PI)*.035*Math.exp(-Math.max(0,deadFor-.48)*3):0;
 const sink=Math.max(0,Math.min(1,(deadFor-3.05)/.8));
 const side=id%2?1:-1;
 out.fall=fall;out.roll=side*(fall*1.44-settle);out.pitch=-fall*.34+settle*.6;
 out.drop=fall*.17+sink*sink*.6;out.knee=fall*.95;out.armDrop=fall;
 out.headLoll=side*fall*.55;out.visible=deadFor<3.9;
 return out;
}

export function buildAgentModels({THREE,scene}){
 const geometries=new Set(),materials=new Set(),templates=new Map(),live=new Set();
 const own=g=>(geometries.add(g),g),material=(colour,roughness=.88,metalness=0)=>{const m=new THREE.MeshStandardMaterial({color:colour,roughness,metalness});materials.add(m);return m;};
 const sphere=own(new THREE.SphereGeometry(1,20,16)),capsule=own(new THREE.CapsuleGeometry(.5,1,6,16));
 const cylinder=own(new THREE.CylinderGeometry(.5,.5,1,18)),torsoGeo=own(new THREE.CylinderGeometry(.5,.39,1,18));
 const box=own(new THREE.BoxGeometry(1,1,1)),ringGeo=own(new THREE.TorusGeometry(.10,.012,6,24));
 const metal=material('#475057',.48,.45),edge=material('#909b9d',.42,.55),black=material('#172329'),rubber=material('#1e292c'),eyeWhite=material('#c7ccc2'),iris=material('#222c2c'),lip=material('#815b4e');
 const flashMat=new THREE.MeshBasicMaterial({color:'#ffcf86',transparent:true,opacity:.92,depthWrite:false});materials.add(flashMat);
 const warningMat=new THREE.MeshBasicMaterial({color:'#ffc784'});materials.add(warningMat);
 const flashGeo=own(new THREE.ConeGeometry(.08,.24,6));flashGeo.rotateX(-Math.PI/2);
 const up=new THREE.Vector3(0,1,0),from=new THREE.Vector3(),to=new THREE.Vector3(),delta=new THREE.Vector3(),norm=new THREE.Vector3();
 function mesh(parent,g,m,x,y,z,w,h,d,name){const o=new THREE.Mesh(g,m);o.position.set(x,y,z);o.scale.set(w,h,d);o.castShadow=o.receiveShadow=true;if(name)o.name=name;parent.add(o);return o;}
 const oval=(p,m,x,y,z,w,h,d,name)=>mesh(p,sphere,m,x,y,z,w/2,h/2,d/2,name);
 const block=(p,m,x,y,z,w,h,d,name)=>mesh(p,box,m,x,y,z,w,h,d,name);
 const tube=(p,m,x,y,z,w,h,d,name)=>mesh(p,cylinder,m,x,y,z,w,h,d,name);
 function group(parent,name,x=0,y=0,z=0){const g=new THREE.Group();g.name=name;g.position.set(x,y,z);parent.add(g);return g;}
 function setLink(o,a,b,width,depth=width){from.set(a[0],a[1],a[2]);to.set(b[0],b[1],b[2]);delta.copy(to).sub(from);o.position.copy(from).add(to).multiplyScalar(.5);o.quaternion.setFromUnitVectors(up,norm.copy(delta).normalize());o.scale.set(width,delta.length()/2,depth);}
 function link(parent,m,a,b,width,depth,name){const o=mesh(parent,capsule,m,0,0,0,1,1,1,name);setLink(o,a,b,width,depth);return o;}
 // Merge static details by finish, keeping faces and pouches inexpensive to draw.
 function mergeParts(parent){
  const buckets=new Map();for(const o of [...parent.children])if(o.isMesh){o.updateMatrix();const g=o.geometry.clone().applyMatrix4(o.matrix),flat=g.index?g.toNonIndexed():g;g!==flat&&g.dispose();const list=buckets.get(o.material)||[];list.push(flat);buckets.set(o.material,list);parent.remove(o);}
  for(const [m,list]of buckets){let count=0;for(const g of list)count+=g.attributes.position.count;const positions=new Float32Array(count*3),normals=new Float32Array(count*3);let offset=0;
   for(const g of list){positions.set(g.attributes.position.array,offset);normals.set(g.attributes.normal.array,offset);offset+=g.attributes.position.array.length;g.dispose();}
   const g=own(new THREE.BufferGeometry());g.setAttribute('position',new THREE.BufferAttribute(positions,3));g.setAttribute('normal',new THREE.BufferAttribute(normals,3));g.computeBoundingSphere();mesh(parent,g,m,0,0,0,1,1,1);
  }
 }
 function makeHand(parent,name,m,x,y,z){const h=group(parent,name,x,y,z);oval(h,m,0,0,0,.09,.11,.09);for(let n=0;n<4;n++)oval(h,m,-.029+n*.019,-.021,-.035,.018,.063,.037);oval(h,m,-.049,.008,.005,.028,.065,.035).rotation.z=-.5;mergeParts(h);return h;}
 for(const role of Object.keys(ENEMY_PROFILES)){
  const profile=enemyProfile(role),heavy=role==='heavy'||role==='juggernaut',fast=role==='rusher',sniper=role==='marksman';
  const skin=material(heavy?'#b98261':fast?'#c99574':sniper?'#8d604d':'#c18b69',.94),hair=material(fast?'#332622':'#2d2928'),cloth=material(profile.jacket),pants=material(profile.trousers),armour=material(profile.armour),accent=material(profile.accent),glove=material('#41443d');
  const root=new THREE.Group();root.name='agent-'+role;if(role==='juggernaut')root.scale.setScalar(1.16);const rig=group(root,'rig'),upper=group(rig,'upper'),hips=group(rig,'hips',0,.82,0);
  // A tapered jacket, soft shoulders, utility vest and an exposed collar/neck.
  mesh(upper,torsoGeo,cloth,0,1.15,0,heavy?.57:.49,.53,.31);
  oval(upper,cloth,-.245,1.37,0,.23,.22,.28);oval(upper,cloth,.245,1.37,0,.23,.22,.28);
  tube(upper,skin,0,1.48,0,.13,.18,.13);oval(upper,cloth,0,1.43,.015,.33,.075,.29);
  oval(upper,armour,0,1.15,-.148,heavy?.49:.40,heavy?.46:.37,.14);oval(upper,armour,0,1.18,.158,.39,.39,.12);
  for(const x of [-.18,.18]){block(upper,armour,x,1.37,-.11,.06,.22,.09).rotation.z=x>0?-.12:.12;block(upper,armour,x,1.37,.12,.06,.20,.07);}
  block(upper,accent,-.105,1.29,-.228,.095,.034,.008);block(upper,black,.10,1.23,-.221,.06,.095,.025);tube(upper,black,.115,1.34,-.21,.012,.12,.012);
  for(const x of [-.135,0,.135]){oval(upper,armour,x,1.055,-.208,.108,.18,.07);block(upper,accent,x,1.11,-.247,.072,.018,.008);}
  oval(upper,cloth,0,.89,.025,.40,.17,.29);tube(upper,black,0,.88,0,.43,.065,.32);block(upper,edge,0,.88,-.169,.065,.048,.014);
  if(sniper){oval(upper,cloth,0,1.46,-.02,.36,.15,.32);for(const x of [-.14,.14])oval(upper,cloth,x,.73,.14,.24,.40,.13);}
  if(heavy){for(const x of [-.27,.27])oval(upper,armour,x,1.36,-.015,.22,.19,.30);for(const x of [-.12,0,.12])block(upper,accent,x,1.19,-.226,.07,.015,.012);}
  mergeParts(upper);
  const head=group(upper,'head',0,1.63,-.005);
  oval(head,skin,0,0,0,.285,.385,.29);oval(head,skin,0,-.122,-.023,.215,.105,.23);
  for(const x of [-.148,.148])oval(head,skin,x,.003,.008,.037,.078,.052);
  oval(head,skin,0,-.012,-.148,.046,.083,.055);oval(head,skin,0,-.039,-.161,.060,.032,.035);
  for(const x of [-.062,.062]){oval(head,eyeWhite,x,.038,-.128,.048,.021,.019);oval(head,iris,x,.038,-.140,.014,.018,.008);block(head,hair,x,.068,-.129,.056,.013,.015).rotation.z=x<0?-.06:.06;}
  oval(head,lip,0,-.091,-.136,.070,.013,.013);
  if(heavy){oval(head,armour,0,.140,.008,.34,.22,.33);block(head,armour,0,.098,-.148,.28,.038,.08);for(const x of [-.154,.154])oval(head,black,x,-.005,.026,.045,.115,.09);link(head,black,[.15,-.025,-.02],[.075,-.076,-.17],.012,.012);}
  else{
   oval(head,hair,0,.142,.021,.305,.16,.29);oval(head,hair,0,.064,.108,.29,.23,.08);
   for(const x of [-.134,.134])oval(head,hair,x,.082,.018,.025,.15,.14);
   if(fast){oval(head,hair,0,.19,.12,.11,.11,.12);oval(head,hair,0,.12,.19,.09,.20,.10).rotation.x=-.25;}
   else if(sniper){oval(head,cloth,0,.15,.02,.32,.19,.32);block(head,accent,.08,.10,-.133,.044,.04,.016);}
   else{oval(head,hair,.02,.155,-.095,.21,.08,.10).rotation.z=-.15;oval(head,hair,0,-.132,-.11,.115,.041,.035);}
  }
  mergeParts(head);
  oval(hips,pants,0,-.01,.01,.41,.23,.31);for(const x of [-.21,.21])oval(hips,armour,x,-.07,.035,.09,.20,.15);mergeParts(hips);
  for(const [side,x]of [['left',-.14],['right',.14]]){
   const thigh=group(hips,side+'-thigh',x,-.02,0);link(thigh,pants,[0,0,0],[0,-.36,0],heavy?.20:.185,.20);oval(thigh,cloth,x<0?-.075:.075,-.18,.01,.055,.15,.15);mergeParts(thigh);
   const knee=group(thigh,side+'-knee',0,-.36,0);link(knee,pants,[0,0,0],[0,-.31,0],.155,.16);oval(knee,armour,0,-.012,-.075,.15,.13,.065);oval(knee,rubber,0,-.335,-.038,.17,.16,.29);block(knee,black,0,-.402,-.035,.17,.035,.29);for(const y of [-.29,-.32,-.35])block(knee,edge,0,y,-.145,.085,.009,.01);mergeParts(knee);
  }
  const pose=group(upper,'pose',0,1.30,0);
  link(pose,cloth,[-.245,.075,0],[-.32,-.17,-.17],.16,.17,'left-upper-arm');
  link(pose,fast||sniper?skin:cloth,[-.32,-.17,-.17],[.12,-.07,-.55],.12,.13,'left-forearm');
  link(pose,cloth,[.245,.075,0],[.35,-.16,.035],.16,.17,'right-upper-arm');
  link(pose,fast?skin:cloth,[.35,-.16,.035],[.18,-.10,-.20],.12,.13,'right-forearm');
  oval(pose,accent,-.32,-.04,-.08,.17,.075,.17);makeHand(pose,'left-hand',glove,.12,-.07,-.55);makeHand(pose,'right-hand',glove,.18,-.10,-.20);
  const gun=group(pose,'weapon',.18,-.07,-.25),end=-(profile.muzzle-.25);
  block(gun,metal,0,.01,-.01,heavy?.14:.105,.115,fast?.31:.40);block(gun,black,0,-.055,.015,.095,.04,.31);block(gun,edge,.055,.025,-.035,.008,.028,.10);
  block(gun,rubber,0,-.13,.10,.075,.18,.085).rotation.x=-.2;block(gun,black,0,.015,.245,.065,.075,.23);block(gun,rubber,0,-.025,.35,.09,.18,.055);block(gun,metal,0,.045,.27,.10,.055,.17);
  const front=fast?-.22:-.27;block(gun,metal,0,.012,front,.105,.095,fast?.16:.23);
  for(let n=0;n<4;n++){block(gun,black,0,.076,.10-n*.09,.10,.018,.035);for(const x of [-.055,.055])block(gun,black,x,.016,front+.07-n*.044,.012,.036,.018);}
  const barrel=tube(gun,metal,0,.018,(front+end)/2,.033,Math.abs(end-front),.033);barrel.rotation.x=Math.PI/2;
  tube(gun,black,0,.018,end+.035,.047,.07,.047).rotation.x=Math.PI/2;
  block(gun,black,0,.10,front-.035,.022,.067,.025);
  if(sniper){tube(gun,black,0,.16,-.08,.082,.31,.082).rotation.x=Math.PI/2;tube(gun,edge,0,.16,-.24,.10,.05,.10).rotation.x=Math.PI/2;block(gun,black,0,.22,-.08,.04,.05,.04);}
  else{const optic=mesh(gun,ringGeo,black,0,.14,.03,.39,.39,.39);block(gun,black,0,.09,.03,.07,.025,.09);}
  if(heavy){for(const x of [-.055,.055])link(gun,black,[x,-.03,-.30],[x*1.8,-.10,-.50],.018,.018);block(gun,black,.085,.08,-.01,.06,.04,.18);}
  mergeParts(gun);
  const magazine=group(gun,'magazine',0,-.13,-.075);block(magazine,heavy?cloth:black,0,0,0,heavy?.16:fast?.055:.08,heavy?.20:fast?.24:.21,heavy?.18:fast?.065:.115).rotation.x=fast?0:.12;block(magazine,metal,0,-.11,.01,heavy?.17:.085,.022,heavy?.19:.12);mergeParts(magazine);
  const fire=group(gun,'fire',0,.018,end);const flash=mesh(fire,flashGeo,flashMat,0,0,-.10,1,1,1);flash.castShadow=flash.receiveShadow=false;fire.visible=false;
  const indicator=mesh(root,ringGeo,warningMat,0,2.01,0,1,1,1,'indicator');indicator.castShadow=indicator.receiveShadow=false;indicator.visible=false;
  templates.set(role,root);
 }
 const duelRimMat=new THREE.MeshBasicMaterial({color:'#ff7300'});materials.add(duelRimMat);
 const eyeGlowMat=new THREE.MeshBasicMaterial({color:'#ffe9a8'});materials.add(eyeGlowMat);
 const duelBandMat=new THREE.MeshBasicMaterial({color:'#ffc233'});materials.add(duelBandMat);
 // Enemy highlight (Duel always, touch play on phone): orange emissive +
 // bright bands + slight scale so small figures read on a phone screen.
 // All materials are normal depth-tested meshes — no wallhack, an enemy
 // behind cover stays hidden. Toggled per agent so switching touch/desktop
 // or Duel/story never leaves a stale glow.
 // Appearance state combines the touch/Duel highlight with Live Grid
 // darkness: an enemy standing in a dark sector is scaled toward
 // near-black (bands hidden, no scale-up), even on touch, so tripping
 // a breaker genuinely hurts the player's visibility. All variants are
 // normal depth-tested materials — cover still hides the enemy.
 function ensureMats(agent){
  if(agent.originalMats)return;
  agent.highlightMats=new Map();agent.dimMats=new Map();agent.darkHighlightMats=new Map();agent.originalMats=new Map();
  agent.root.traverse(o=>{if(o.isMesh&&o.material&&o.material.isMeshStandardMaterial&&!agent.bands.includes(o)&&!o.userData.noHighlight){
   agent.originalMats.set(o,o.material);
   if(!agent.highlightMats.has(o.material.uuid)){
    const lit=o.material.clone();lit.emissive=new THREE.Color('#ff6a00');materials.add(lit);agent.highlightMats.set(o.material.uuid,lit);
    const dim=o.material.clone();dim.color.copy(o.material.color).multiplyScalar(.30);dim.emissive=new THREE.Color('#000000');dim.emissiveIntensity=0;materials.add(dim);agent.dimMats.set(o.material.uuid,dim);
    const darkLit=o.material.clone();darkLit.color.copy(o.material.color).multiplyScalar(.45);darkLit.emissive=new THREE.Color('#ff6a00');darkLit.emissiveIntensity=.10;materials.add(darkLit);agent.darkHighlightMats.set(o.material.uuid,darkLit);
   }}});
 }
 function applyAppearance(agent){
  const on=agent.highlightOn,dark=agent.darkSector,intensity=agent.highlightIntensity;
  for(const band of agent.bands)band.visible=((on&&!dark)||(agent.characterId==='volt'&&!dark&&band.name==='highlight-shoulder-band'))&&(!band.name.startsWith('duel-outline')||(intensity>=.3&&!agent.glbOn)); // leg outline strips ride the standard rig; on WREN they would float
  const grow=on&&!dark?(intensity>=.3?1.08:1.04):1;
  agent.root.scale.setScalar(agent.baseScale*grow);
  if(!on&&!dark){if(agent.originalMats)for(const[o,original]of agent.originalMats)o.material=original;return;}
  ensureMats(agent);
  const set=dark?(on?agent.darkHighlightMats:agent.dimMats):agent.highlightMats;
  for(const[o,original]of agent.originalMats){const m=set.get(original.uuid);if(on&&!dark)m.emissiveIntensity=intensity;o.material=m;}
 }
 function setHighlight(agent,on,intensity){
  if(agent.highlightOn===on&&agent.highlightIntensity===intensity)return;
  agent.highlightOn=on;agent.highlightIntensity=intensity;applyAppearance(agent);
 }
 function setDark(agent,on){
  if(agent.darkSector===on)return;
  agent.darkSector=on;applyAppearance(agent);
  // Faint eye glow in darkness/blackout: depth-tested, cover still hides.
  if(agent.eyeGlow)for(const eye of agent.eyeGlow)eye.visible=on;
 }
 // Character GLB templates (WREN/HUSH/BRICK), loaded once with soldier
 // clips retargeted to their rigs. Until one arrives that enemy shows
 // the standard enemy model. VOLT: standard model + yellow chest band.
 const glbTemplates={},glbErrors={};let glbLoading=false;
 function ensureGlbLoad(){
  if(glbLoading||typeof window==='undefined')return;
  if(Object.keys(glbTemplates).length+Object.keys(glbErrors).length>=Object.keys(CHARACTER_GLB).length)return;
  glbLoading=true;
  (async()=>{
   try{
    const [{GLTFLoader},{MeshoptDecoder}]=await Promise.all([
     import('./vendor/GLTFLoader.js?v=44.4'),
     import('./vendor/meshopt_decoder.module.js?v=44.4')]);
    const loader=new GLTFLoader();loader.setMeshoptDecoder(MeshoptDecoder);
    const soldier=await loader.loadAsync(new URL('./assets/characters/soldier.glb',import.meta.url).href);
    for(const glbId of Object.keys(CHARACTER_GLB)){
     if(glbTemplates[glbId]||glbErrors[glbId])continue;
     try{glbTemplates[glbId]=await loadCharacterTemplate(loader,soldier.scene,soldier.animations,glbId);}
     catch(error){glbErrors[glbId]=String(error);console.error(glbId.toUpperCase()+' enemy model failed to load; standard enemy stays.',error);}
    }
   }catch(error){for(const glbId of Object.keys(CHARACTER_GLB))glbErrors[glbId]=String(error);console.error('Character enemy models failed to load; standard enemies stay.',error);}
   glbLoading=false;
  })();
 }
 if(typeof window!=='undefined'){
  const preload=()=>ensureGlbLoad();
  if(typeof requestIdleCallback==='function')requestIdleCallback(preload,{timeout:4000});else setTimeout(preload,2500);
 }
 function setGlb(b,characterId){
  const template=glbTemplates[characterId];
  if(template&&b.glbId!==characterId){
   if(b.glb){b.root.remove(b.glb.body);}
   const {body,bones}=cloneCharacterBody(template);
   const holder=new THREE.Group();holder.name=characterId+'-gun-holder';
   const rifle=buildCharacterRifle(CHARACTER_GLB[characterId].accent);rifle.scale.setScalar(TPP_GRIPS.rifle.scale);
   rifle.traverse(o=>{if(o.isMesh)o.userData.noHighlight=true;});
   holder.add(rifle);
   const flash=new THREE.Mesh(flashGeo,flashMat);flash.name=characterId+'-flash';
   flash.position.set(0,.02,-.68);flash.castShadow=flash.receiveShadow=false;flash.visible=false;
   flash.userData.noHighlight=true;holder.add(flash);
   b.root.add(body);attachGunToRightHand(bones,holder);
   b.glb={body,bones,holder,rifle,flash,animator:createRigAnimator(body,template.clips)};
   b.glbId=characterId;
  }
  const show=!!(template&&b.glb&&b.glbId===characterId);
  if(b.glbOn===show&&(!show||b.glbShownId===characterId))return show;
  b.glbOn=show;b.glbShownId=show?characterId:null;
  if(b.glb)b.glb.body.visible=show;
  // Standard rig hides except highlight bands / eye glow riding on it.
  b.rig.traverse(o=>{if(o.isMesh)o.visible=!show||b.bands.includes(o)||b.eyeGlow.includes(o);});
  if(show)b.fire.visible=false;
  b.originalMats=null;b.highlightMats=null;b.dimMats=null;b.darkHighlightMats=null;
  applyAppearance(b);
  return show;
 }
 function create(e){
  const root=(templates.get(e.role)||templates.get('rifleman')).clone(true);scene.add(root);live.add(root);
  const upper=root.getObjectByName('upper'),head=root.getObjectByName('head'),hips=root.getObjectByName('hips');
  const bands=[
   block(upper,duelRimMat,0,1.24,-.21,.50,.34,.055,'highlight-vest-front'),
   block(upper,duelRimMat,0,1.24,.21,.50,.34,.055,'highlight-vest-back'),
   block(upper,duelBandMat,0,1.42,0,.66,.11,.38,'highlight-shoulder-band'),
   block(head,duelBandMat,0,.13,0,.37,.11,.37,'highlight-helmet-band'),
   block(hips,duelRimMat,0,.02,0,.50,.12,.38,'highlight-belt-band'),
   // Duel-only silhouette outline: bright edge strips down both sides of
   // torso and legs so the figure reads at Green Hollow distance. Normal
   // depth-tested meshes — cover still hides him, no wallhack.
   block(upper,duelRimMat,-.315,1.16,0,.075,.66,.35,'duel-outline-torso-left'),
   block(upper,duelRimMat,.315,1.16,0,.075,.66,.35,'duel-outline-torso-right'),
   block(hips,duelRimMat,-.245,-.02,0,.07,.26,.33,'duel-outline-hip-left'),
   block(hips,duelRimMat,.245,-.02,0,.07,.26,.33,'duel-outline-hip-right'),
  ];
  for(const side of ['left','right']){
   const thigh=root.getObjectByName(side+'-thigh'),knee=root.getObjectByName(side+'-knee'),sign=side==='left'?-1:1;
   bands.push(block(thigh,duelRimMat,sign*.105,-.18,0,.055,.38,.21,'duel-outline-thigh-'+side));
   bands.push(block(knee,duelBandMat,sign*.09,-.16,0,.05,.34,.18,'duel-outline-shin-'+side));
  }
  for(const band of bands)band.visible=false;
  const eyeGlow=[-.062,.062].map(x=>block(head,eyeGlowMat,x,.038,-.145,.03,.014,.01,'eye-glow'));
  for(const eye of eyeGlow)eye.visible=false;
  const get=name=>root.getObjectByName(name),agent={root,rig:get('rig'),upper:get('upper'),hips:get('hips'),head:get('head'),pose:get('pose'),weapon:get('weapon'),magazine:get('magazine'),fire:get('fire'),indicator:get('indicator'),leftHand:get('left-hand'),leftArm:get('left-forearm'),leftUpper:get('left-upper-arm'),legs:[get('left-thigh'),get('right-thigh')],knees:[get('left-knee'),get('right-knee')],fireUntil:0,yaw:e.yaw,gait:0,posePitch:0,poseRoll:0,flinch:0,flinchVel:0,prevHit:0,leanF:0,leanS:0,prevVx:0,prevVz:0,idle:{breath:0,sway:0,weightShift:0,scan:0,headTilt:0},flinchPose:{pitch:0,roll:0,headPitch:0,headRoll:0,armDrop:0,drop:0},death:{fall:0,roll:0,pitch:0,drop:0,knee:0,armDrop:0,headLoll:0,visible:true},bands,baseScale:root.scale.x,highlightOn:false,highlightIntensity:0,darkSector:false,eyeGlow,darkFlashUntil:0,highlightMats:null,dimMats:null,darkHighlightMats:null,originalMats:null,characterId:null,glb:null,glbId:null,glbOn:false,glbShownId:null};
  agent.molotovBottle=buildMolotovModel(THREE,{scale:1.1});agent.molotovBottle.visible=false;
  agent.molotovBottle.position.set(.38,1.58,-.18);agent.molotovBottle.rotation.set(-.3,0,.25);root.add(agent.molotovBottle);
  agent.fragGrenade=buildFragModel(THREE,{scale:1.2});agent.fragGrenade.visible=false;
  agent.fragGrenade.position.set(.38,1.56,-.18);agent.fragGrenade.rotation.set(-.3,0,.25);root.add(agent.fragGrenade);
  agent.smokeCan=buildSmokeModel(THREE,{scale:1.15});agent.smokeCan.visible=false;
  agent.smokeCan.position.set(.38,1.57,-.18);agent.smokeCan.rotation.set(-.3,0,.25);root.add(agent.smokeCan);
  root.rotation.y=e.yaw;if(e.duelOpponent)setHighlight(agent,true,.52);return agent;
 }
 return {
  create,
  wrenState:()=>({loaded:!!glbTemplates.wren,loading:glbLoading,error:glbErrors.wren||null}),
  glbState:()=>({loaded:Object.keys(glbTemplates),loading:glbLoading,errors:glbErrors}),
  remove(agent){scene.remove(agent.root);live.delete(agent.root);},
  update(b,e,dt,time,camera,reducedMotion=false,highlight=false){
   // WREN/HUSH/BRICK enemies get their GLB; VOLT/Operator standard enemy.
   const wantGlb=e.character in CHARACTER_GLB;
   if(wantGlb)ensureGlbLoad();
   if(b.characterId!==(e.character||'operator')){
    b.characterId=e.character||'operator';
    b.baseScale=e.role==='juggernaut'?1.16:1;
    b.root.scale.setScalar(b.baseScale);
    b.originalMats=null;b.highlightMats=null;b.dimMats=null;b.darkHighlightMats=null;
    applyAppearance(b);
   }
   const glbOn=setGlb(b,wantGlb?e.character:null);
   // Duel opponent keeps its stronger rim; touch play gets a lighter one.
   // 'off' = smoke between camera and enemy: no highlight through smoke.
    if(highlight==='off')setHighlight(b,false,0);else if(e.duelOpponent)setHighlight(b,true,.52);else setHighlight(b,!!highlight,.22);
   setDark(b,!!b.darkSector);
   b.root.position.set(e.x+Math.cos(e.yaw)*(e.peek||0),e.y,e.z-Math.sin(e.yaw)*(e.peek||0));const turn=Math.atan2(Math.sin(e.yaw-b.yaw),Math.cos(e.yaw-b.yaw));b.yaw+=turn*(1-Math.exp(-dt*14));b.root.rotation.y=b.yaw;
   if(glbOn){
    const w=b.glb,anim=w.animator,targets=new Map();
    if(e.hp<=0){
     if(anim.deathAction)targets.set(anim.deathAction,1);
     anim.blend(targets,dt,10);anim.mixer.update(dt);
     const sink=Math.max(0,Math.min(1,(e.deadFor-3.05)/.8));
     w.body.position.y=-sink*sink*.6;
     b.root.visible=e.deadFor<3.9;b.indicator.visible=false;w.flash.visible=false;b.molotovBottle.visible=false;b.fragGrenade.visible=false;return;
    }
    w.body.position.y=0;b.root.visible=true;
    const speed=Math.hypot(e.vx,e.vz),stance=e.stance||0,loading=e.reloadTime>0;
    const forward=speed>.01?(-Math.sin(e.yaw)*e.vx-Math.cos(e.yaw)*e.vz)/speed:1;
    const loco=stance>.5?(speed<.28?'crouchIdle':'crouchWalk')
     :speed<.28?'idle':forward<-.58?'walkBack':speed<4.4?'walk':'run';
    if(anim.lowerActions[loco])targets.set(anim.lowerActions[loco],1);
    const aiming=e.ads||e.state==='aiming'||time<b.fireUntil;
    if(loading&&anim.upperActions.reload){
     targets.set(anim.upperActions.reload,1);
     const profile=enemyProfile(e.role);
     anim.upperActions.reload.timeScale=Math.max(.5,Math.min(2,(anim.upperActions.reload.getClip().duration||1)/Math.max(.4,e.reloadTotal||profile.reload)));
    }else if(aiming)targets.set(anim.upperAction,1);
    else if(anim.upperActions[loco])targets.set(anim.upperActions[loco],1);
    anim.blend(targets,dt);
    const scaleTime=(name,denominator,min,max)=>{const a=anim.lowerActions[name];if(a&&targets.get(a))a.timeScale=Math.max(min,Math.min(max,speed/denominator));};
    scaleTime('walk',2.6,.78,1.15);scaleTime('run',5.6,.85,1.20);scaleTime('crouchWalk',1.8,.82,1.15);scaleTime('walkBack',2.6,.78,1.15);
    anim.mixer.update(dt);
    // Gun on the right-hand bone, solved forward; arms IK onto grips.
    updateGunOnRightHand({root:b.root,bones:w.bones,holder:w.holder,weaponId:'rifle',
     pose:{ads:aiming,sprinting:speed>5.5&&!aiming,pitch:e.aimPitch||0,peek:e.peek||0,crouchDrop:stance*.25},
     reload:loading});
    const darkFlash=time<(b.darkFlashUntil||0);
    b.molotovBottle.visible=(e.molotovWindup||0)>0;if(b.molotovBottle.visible)animateMolotovFlame(b.molotovBottle,time,e.id);
    b.fragGrenade.visible=(e.fragWindup||0)>0;if(b.fragGrenade.visible)applyFragPin(b.fragGrenade,1-(e.fragWindup||0)/.45,false);
    b.smokeCan.visible=(e.smokeWindup||0)>0;if(b.smokeCan.visible)applySmokePin(b.smokeCan,1-(e.smokeWindup||0)/.45,false);
    if(w.holder)w.holder.visible=!b.molotovBottle.visible&&!b.fragGrenade.visible&&!b.smokeCan.visible;
    w.flash.visible=time<b.fireUntil&&!b.molotovBottle.visible&&!b.fragGrenade.visible&&!b.smokeCan.visible;w.flash.scale.setScalar(darkFlash?2.8:1);
    b.indicator.visible=e.state==='aiming'||e.deploy>0||darkFlash;
    b.indicator.lookAt(camera.position);b.indicator.scale.setScalar(.80+Math.min(1,e.aim||0)*.45);
    return;
   }
   if(e.hp<=0){
    const d=deathPose(e.deadFor,e.id,b.death);
    b.rig.rotation.z=d.roll;b.rig.rotation.x=d.pitch;b.rig.position.y=-d.drop;
    b.knees[0].rotation.x=d.knee;b.knees[1].rotation.x=d.knee*.82;
    b.legs[0].rotation.x=-d.fall*.32;b.legs[1].rotation.x=d.fall*.18;
    b.pose.rotation.x=d.armDrop*.85;b.pose.rotation.z=d.roll*.22;
    b.head.rotation.z=d.headLoll;b.head.rotation.x=d.fall*.3;
    b.root.visible=d.visible;b.indicator.visible=b.fire.visible=false;b.molotovBottle.visible=false;b.fragGrenade.visible=false;return;
   }
   // Alive again (duel respawn reuses the model): clear the death pose.
   b.rig.rotation.set(0,0,0);b.rig.position.y=0;b.root.visible=true;
   const speed=Math.hypot(e.vx,e.vz),moving=Math.min(1,speed/3),stance=e.stance||0,loading=e.reloadTime>0;
   // Hit reaction: a spring kicked on the rising edge of the engine's hit
   // timer, so bursts stack into a stagger instead of restarting a clip.
   if(e.hit>b.prevHit+.01&&dt>0)b.flinchVel+=5.2+Math.min(3,e.hit*9);
   b.prevHit=e.hit||0;
   if(dt>0){b.flinchVel+=(-95*b.flinch-11*b.flinchVel)*dt;b.flinch+=b.flinchVel*dt;}
   const flinch=flinchPose(reducedMotion?b.flinch*.45:b.flinch,e.id%2?1:-1,b.flinchPose);
   const staggered=e.state==='staggered';
   // Lean into acceleration (strafe changes read as weight, not sliding).
   if(dt>0){
    const ax=(e.vx-b.prevVx)/dt,az=(e.vz-b.prevVz)/dt;
    const fwdA=(-Math.sin(e.yaw)*ax-Math.cos(e.yaw)*az),sideA=(Math.cos(e.yaw)*ax-Math.sin(e.yaw)*az);
    const k=1-Math.exp(-dt*7);
    b.leanF+=(Math.max(-.09,Math.min(.09,fwdA*.012))-b.leanF)*k;
    b.leanS+=(Math.max(-.11,Math.min(.11,sideA*.014))-b.leanS)*k;
   }
   b.prevVx=e.vx;b.prevVz=e.vz;
   const idle=reducedMotion?idlePose(0,e.id,1,1,b.idle):idlePose(time,e.id,e.alert||0,moving,b.idle);
   b.gait+=speed*dt*2.6;const stride=b.gait+e.id,forward=(-Math.sin(e.yaw)*e.vx-Math.cos(e.yaw)*e.vz)/Math.max(.01,speed),side=(Math.cos(e.yaw)*e.vx-Math.sin(e.yaw)*e.vz)/Math.max(.01,speed),walk=Math.sin(stride)*moving;
   b.upper.position.y=-stance*.4+idle.breath+Math.abs(Math.sin(stride))*.02*moving*(1-stance)-flinch.drop;
   b.hips.position.y=.82-stance*.24;b.hips.position.x=idle.weightShift;
   b.upper.rotation.x=(staggered?.17:0)+flinch.pitch-b.leanF+(speed>4.5?-.10:0);
   b.upper.rotation.z=idle.sway+flinch.roll+b.leanS+Math.sin(e.yaw)*e.vx*.006+Math.cos(e.yaw)*e.vz*.006;
   for(let n=0;n<2;n++){const phase=n?-walk:walk;b.legs[n].rotation.x=phase*.46*forward-stance*.42;b.legs[n].rotation.z=phase*.24*side;b.knees[n].rotation.x=Math.max(0,-phase)*.65+stance*.82;}
   const profile=enemyProfile(e.role),reloadT=loading?1-e.reloadTime/(e.reloadTotal||profile.reload):0,reach=loading?Math.sin(Math.PI*Math.min(1,reloadT*1.15)):0;
   // Aiming agents hold a near-steady sight picture; ADS is steadier still.
   const aimSway=reducedMotion||loading?0:Math.sin(time*1.7+e.id*2.2)*.006*(e.ads?.35:1);
   const desiredPitch=loading?-.32:e.state==='evading'||e.state==='retreating'?-.25:(e.aimPitch||0);
   b.posePitch+=(desiredPitch-b.posePitch)*(1-Math.exp(-dt*14));b.poseRoll+=((loading?-.10:0)-b.poseRoll)*(1-Math.exp(-dt*14));
   b.pose.rotation.x=b.posePitch+aimSway+flinch.armDrop*.6+(staggered?.22:0);
   b.pose.rotation.z=b.poseRoll+idle.sway*.55+flinch.roll*.5;
   b.weapon.position.z=-.25+(time<b.fireUntil?.045:0)+(e.ads?-.06:0);b.weapon.position.x=.18-(e.ads?.10:0);
   b.weapon.position.y=-.07+(e.ads?.16:0)+Math.sin(stride*2)*.011*moving+((e.knifeWindup||0)>0?.28:0);
   b.molotovBottle.visible=(e.molotovWindup||0)>0;if(b.molotovBottle.visible)animateMolotovFlame(b.molotovBottle,time,e.id);
   b.fragGrenade.visible=(e.fragWindup||0)>0;if(b.fragGrenade.visible)applyFragPin(b.fragGrenade,1-(e.fragWindup||0)/.45,false);
    b.smokeCan.visible=(e.smokeWindup||0)>0;if(b.smokeCan.visible)applySmokePin(b.smokeCan,1-(e.smokeWindup||0)/.45,false);
   b.weapon.visible=!b.molotovBottle.visible&&!b.fragGrenade.visible&&!b.smokeCan.visible;
   b.weapon.rotation.x=(e.knifeWindup||0)>0?-.9:(e.knifeSwing||0)>0?.7*Math.sin((1-e.knifeSwing/.28)*Math.PI):0;
   b.magazine.position.y=-.13-reach*.10;
   const hx=loading?.13-reach*.10:.12,hy=loading?-.12-reach*.25:-.07,hz=loading?-.30+reach*.20:(e.role==='rusher'?-.44:-.55);
   b.leftHand.position.set(hx,hy,hz);
   // setLink takes array-likes; reuse the hand position components inline.
   from.set(-.32,-.17,-.17);to.set(hx,hy,hz);delta.copy(to).sub(from);
   b.leftArm.position.copy(from).add(to).multiplyScalar(.5);
   b.leftArm.quaternion.setFromUnitVectors(up,norm.copy(delta).normalize());
   b.leftArm.scale.set(.12,delta.length()/2,.13);
   b.head.rotation.y=(loading?-.10:e.ads?.12:0)+idle.scan-flinch.headRoll*.4;
   b.head.rotation.x=(loading?.10:e.ads?.16-(e.aimPitch||0)*.25:-(e.aimPitch||0)*.25)+flinch.headPitch+(staggered?.16:0);
   b.head.rotation.z=idle.headTilt+flinch.headRoll;
   flashMat.opacity=guardedFlash('muzzle',.92,reducedMotion);b.fire.visible=time<b.fireUntil;const darkFlash=time<(b.darkFlashUntil||0);b.fire.scale.setScalar(darkFlash?2.8:1);b.indicator.visible=e.state==='aiming'||e.deploy>0||darkFlash;b.indicator.lookAt(camera.position);b.indicator.scale.setScalar(.80+Math.min(1,e.aim||0)*.45);
  },
  prepare(renderer,camera){for(const root of templates.values())scene.add(root);const ready=renderer.compileAsync(scene,camera);for(const root of templates.values())scene.remove(root);return ready;},
  dispose(){for(const root of live)scene.remove(root);live.clear();for(const g of geometries)g.dispose();for(const m of materials)m.dispose();}
 };
}
