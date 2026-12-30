// Distinct procedural character looks (no external assets). One shared
// soldier mesh for all five characters read as "the same man recoloured",
// so every character now has its own silhouette, build, hair/hood, outfit
// palette and signature gear — in the lobby showcase, on the TPP player
// and on AI enemies carrying that character.
//   OPERATOR male, broad, helmet + ivory plate carrier, orange patch
//   WREN     female tracker, slim, long ponytail, teal, headset + antenna
//            + sonar pack with a glowing dish
//   HUSH     female ghost, slim, hood + face mask, dark violet cloak
//   VOLT     male engineer, lean, goggles pushed up, yellow/cyan, tool
//            backpack with cables and a battery cell
//   BRICK    heavy, tall and very wide, layered armour plates, visor
//            helmet, shield pack on the back
import * as THREE from './vendor/three.module.js';
import {watchRefit} from './refit.js?v=41.4';

export const CHARACTER_LOOKS=Object.freeze({
 operator:Object.freeze({id:'operator',gender:'male',role:'Rifleman',height:1.80,width:1.00,depth:1.00,
  skin:'#a56f51',hair:'#252321',hairStyle:'helmet',outfit:'#343c3b',vest:'#c8c5b6',accent:'#c86d42',pants:'#242c2a',
  gear:Object.freeze(['helmet','plate-carrier','shoulder-patch','backpack'])}),
 wren:Object.freeze({id:'wren',gender:'female',role:'Tracker',height:1.70,width:.82,depth:.86,
  skin:'#c08a63',hair:'#3a2418',hairStyle:'ponytail',outfit:'#1f4a4d',vest:'#2b6a6e',accent:'#39d3c0',pants:'#1d2f33',
  gear:Object.freeze(['ponytail','headset','antenna','sonar-pack','cap'])}),
 hush:Object.freeze({id:'hush',gender:'female',role:'Ghost',height:1.68,width:.80,depth:.84,
  skin:'#b98a68',hair:'#17131f',hairStyle:'hood',outfit:'#2a2438',vest:'#3a3152',accent:'#9a7bff',pants:'#1e1a2b',
  gear:Object.freeze(['hood','face-mask','cloak','soft-boots'])}),
 volt:Object.freeze({id:'volt',gender:'male',role:'Engineer',height:1.76,width:.92,depth:.94,
  skin:'#8d604d',hair:'#14100d',hairStyle:'short',outfit:'#4d4430',vest:'#6b5d33',accent:'#ffc233',pants:'#2e2c24',
  gear:Object.freeze(['goggles','tool-backpack','cables','battery-cell','gloves'])}),
 brick:Object.freeze({id:'brick',gender:'male',role:'Heavy',height:1.88,width:1.34,depth:1.22,
  skin:'#9c6a4b',hair:'#201a16',hairStyle:'visor-helmet',outfit:'#33302c',vest:'#4a4238',accent:'#ff7a2f',pants:'#26241f',
  gear:Object.freeze(['visor-helmet','layered-armour','shield-pack','pauldrons'])})
});
export const lookFor=id=>CHARACTER_LOOKS[id]||CHARACTER_LOOKS.operator;

// Rifle grip points in character space (metres, facing -Z). The showcase
// arms are built as links ending exactly on these points, and the TPP
// weapon-attached hands sit on the same points, so hands-on-gun is a
// geometry fact a test can measure, not a hope.
export const SHOWCASE_GRIPS=Object.freeze({
 trigger:Object.freeze([.14,1.24,-.30]),
 support:Object.freeze([.10,1.30,-.62])
});

const mat=(THREE,color,rough=.9,metal=0,emissive=null)=>{
 const m=new THREE.MeshStandardMaterial({color,roughness:rough,metalness:metal});
 if(emissive){m.emissive=new THREE.Color(emissive);m.emissiveIntensity=.85;}
 return m;
};
function add(parent,THREE,geo,material,name,pos,scale=[1,1,1],rot=null){
 const o=new THREE.Mesh(geo,material);o.name=name;o.position.set(...pos);o.scale.set(...scale);
 if(rot)o.rotation.set(...rot);o.castShadow=o.receiveShadow=true;parent.add(o);return o;
}
function link(parent,THREE,material,name,a,b,width){
 const from=new THREE.Vector3(...a),to=new THREE.Vector3(...b),delta=to.clone().sub(from);
 const o=add(parent,THREE,new THREE.CapsuleGeometry(.5,1,5,12),material,name,[0,0,0],[width,delta.length()/2,width]);
 o.position.copy(from).add(to).multiplyScalar(.5);
 o.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),delta.normalize());return o;
}

// Full procedural character holding a rifle, both hands on the grips.
// Used by the lobby showcase; proportions/gear come from CHARACTER_LOOKS.
export function buildCharacterModel(THREE,id){
 const look=lookFor(id),W=look.width,H=look.height/1.8;
 const root=new THREE.Group();root.name='character-model-'+look.id;root.userData.look=look;
 const skin=mat(THREE,look.skin,.94),hair=mat(THREE,look.hair,.95),outfit=mat(THREE,look.outfit,.95),
  vest=mat(THREE,look.vest,.88),accent=mat(THREE,look.accent,.7,.05),pants=mat(THREE,look.pants,.96),
  dark=mat(THREE,'#1c2226',.8,.2),metal=mat(THREE,'#3e474d',.4,.65),
  glow=mat(THREE,look.accent,.4,0,look.accent);
 const sphere=new THREE.SphereGeometry(1,18,14),box=new THREE.BoxGeometry(1,1,1),
  capsule=new THREE.CapsuleGeometry(.5,.6,5,12),cyl=new THREE.CylinderGeometry(.5,.5,1,14);
 const body=new THREE.Group();body.name='body';body.scale.set(W,H,look.depth);root.add(body);
 // Legs + boots (BRICK wider stance, HUSH soft narrow boots).
 const stance=.14*(look.id==='brick'?1.35:1);
 for(const s of[-1,1]){
  link(body,THREE,pants,(s<0?'left':'right')+'-thigh',[s*stance,.92,0],[s*stance,.50,.01],.155);
  link(body,THREE,pants,(s<0?'left':'right')+'-shin',[s*stance,.50,.01],[s*stance,.12,0],.125);
  add(body,THREE,box,dark,(s<0?'left':'right')+'-boot',[s*stance,.05,-.05],[.13,.10,.27]);
  if(look.id==='brick')add(body,THREE,box,vest,(s<0?'left':'right')+'-shin-plate',[s*stance,.34,-.085],[.17,.34,.05]);
 }
 // Torso: tapered, width carries the silhouette (slim female / bulky heavy).
 add(body,THREE,capsule,outfit,'torso',[0,1.18,0],[.46,.62,.30]);
 add(body,THREE,box,vest,'vest-front',[0,1.22,-.155],[.40,.46,.07]);
 add(body,THREE,box,accent,'chest-stripe',[0,1.36,-.195],[.30,.045,.015]);
 for(const x of[-.12,0,.12])add(body,THREE,box,vest,'pouch',[x,1.02,-.19],[.095,.13,.05]);
 add(body,THREE,box,dark,'belt',[0,.92,0],[.42,.07,.30]);
 if(look.id==='brick'){
  for(const y of[1.06,1.22,1.38])add(body,THREE,box,vest,'armour-plate',[0,y,-.19],[.48,.13,.045]);
  for(const s of[-1,1])add(body,THREE,sphere,vest,(s<0?'left':'right')+'-pauldron',[s*.30,1.47,0],[.15,.12,.15]);
  add(body,THREE,box,metal,'shield-pack',[0,1.22,.24],[.46,.62,.07]);
  add(body,THREE,box,accent,'shield-pack-stripe',[0,1.22,.285],[.10,.50,.015]);
 }
 if(look.id==='operator'){
  add(body,THREE,box,accent,'shoulder-patch',[-.24,1.42,-.10],[.07,.07,.02]);
  add(body,THREE,box,outfit,'backpack',[0,1.20,.22],[.34,.46,.16]);
 }
 if(look.id==='wren'){
  add(body,THREE,box,dark,'sonar-pack',[0,1.22,.21],[.30,.42,.13]);
  const dish=add(body,THREE,cyl,glow,'sonar-dish',[0,1.52,.24],[.20,.03,.20],[Math.PI/2.6,0,0]);
  dish.name='sonar-dish';
  link(body,THREE,metal,'antenna',[.16,1.44,.16],[.22,1.86,.20],.012);
  add(body,THREE,sphere,glow,'antenna-tip',[.22,1.87,.20],[.022,.022,.022]);
 }
 if(look.id==='volt'){
  add(body,THREE,box,vest,'tool-backpack',[0,1.20,.23],[.36,.48,.17]);
  add(body,THREE,box,glow,'battery-cell',[0,1.24,.335],[.13,.22,.03]);
  for(const s of[-1,1])link(body,THREE,dark,'cable',[s*.14,1.42,.20],[s*.20,1.02,-.10],.022);
  for(const x of[-.10,.10])add(body,THREE,cyl,metal,'tool',[x,1.52,.23],[.035,.16,.035]);
 }
 if(look.id==='hush'){
  // Cloak: open cone shell behind the torso.
  const cloak=add(body,THREE,new THREE.CylinderGeometry(.30,.46,.95,14,1,true),outfit,'cloak',[0,1.02,.10],[1,1,.72]);
  cloak.material=outfit.clone();cloak.material.side=THREE.DoubleSide;
 }
 // Head + hair/hood/helmet — the fastest read of who this is.
 const headY=1.63;
 add(body,THREE,cyl,skin,'neck',[0,1.52,0],[.11,.14,.11]);
 add(body,THREE,sphere,skin,'head',[0,headY,0],[.125,.155,.12]);
 for(const s of[-1,1])add(body,THREE,sphere,dark,'eye',[s*.045,headY+.02,-.115],[.014,.014,.01]);
 if(look.hairStyle==='helmet'||look.hairStyle==='visor-helmet'){
  add(body,THREE,sphere,outfit,'helmet',[0,headY+.055,.01],[.15,.115,.145]);
  add(body,THREE,box,outfit,'helmet-brim',[0,headY+.01,-.12],[.27,.025,.09]);
  if(look.hairStyle==='visor-helmet')
   add(body,THREE,box,mat(THREE,'#2a6e82',.18,.7),'visor',[0,headY+.015,-.125],[.20,.055,.02]);
  else for(const s of[-1,1])add(body,THREE,box,dark,'headset',[s*.135,headY,0],[.035,.09,.07]);
 }else if(look.hairStyle==='ponytail'){
  add(body,THREE,sphere,hair,'hair',[0,headY+.05,.025],[.13,.125,.125]);
  link(body,THREE,hair,'ponytail',[0,headY+.10,.11],[.03,headY-.38,.20],.055);
  add(body,THREE,box,accent,'hair-tie',[0,headY+.10,.115],[.05,.035,.05]);
  add(body,THREE,cyl,outfit,'cap',[0,headY+.115,-.01],[.27,.05,.27]);
  add(body,THREE,box,outfit,'cap-brim',[0,headY+.085,-.155],[.17,.018,.10]);
  for(const s of[-1,1])add(body,THREE,box,dark,'headset',[s*.13,headY,0],[.03,.085,.065]);
  link(body,THREE,dark,'mic-boom',[.13,headY-.03,-.02],[.07,headY-.09,-.11],.012);
 }else if(look.hairStyle==='hood'){
  const hood=add(body,THREE,sphere,outfit,'hood',[0,headY+.045,.035],[.165,.185,.165]);
  hood.material=outfit.clone();hood.material.side=THREE.DoubleSide;
  add(body,THREE,sphere,hair,'hair-front',[0,headY+.075,-.045],[.115,.09,.10]);
  add(body,THREE,box,dark,'face-mask',[0,headY-.075,-.095],[.16,.10,.05]);
  add(body,THREE,box,accent,'mask-stripe',[0,headY-.045,-.122],[.16,.018,.01]);
 }else{ // volt short hair + goggles pushed up
  add(body,THREE,sphere,hair,'hair',[0,headY+.06,.02],[.13,.115,.125]);
  add(body,THREE,box,dark,'goggles',[0,headY+.115,-.095],[.20,.055,.045]);
  add(body,THREE,box,mat(THREE,'#ffc233',.25,.4),'goggle-lens',[0,headY+.115,-.12],[.17,.035,.012]);
 }
 // Face + outfit detail pass: brow, nose, jaw, straps, pads, panel seams.
 add(body,THREE,box,skin,'nose',[0,headY-.015,-.125],[.028,.055,.03]);
 add(body,THREE,box,skin,'jaw',[0,headY-.115,-.045],[.13,.06,.11]);
 for(const sd of[-1,1]){
  add(body,THREE,box,hair,'brow',[sd*.047,headY+.055,-.118],[.045,.012,.012]);
  add(body,THREE,box,vest,'shoulder-strap',[sd*.15,1.38,-.175],[.07,.22,.025]);
  add(body,THREE,box,dark,'knee-pad',[sd*stance,.50,-.085],[.13,.15,.045]);
  add(body,THREE,box,accent,'leg-stripe',[sd*(stance+.085),.72,-.02],[.018,.34,.10]);
  add(body,THREE,box,dark,'boot-toe',[sd*stance,.045,-.19],[.13,.07,.06]);
 }
 add(body,THREE,box,dark,'collar',[0,1.485,-.03],[.24,.07,.22]);
 add(body,THREE,box,accent,'waist-stripe',[0,.965,-.165],[.34,.025,.02]);
 if(look.gender==='female'){
  add(body,THREE,sphere,hair,'hair-side-left',[-.115,headY-.06,.01],[.045,.13,.07]);
  add(body,THREE,sphere,hair,'hair-side-right',[.115,headY-.06,.01],[.045,.13,.07]);
 }
 // Rifle held forward; arms are links shoulder -> elbow -> grip point.
 const gun=new THREE.Group();gun.name='rifle';gun.position.set(.12,1.34,-.34);root.add(gun);
 add(gun,THREE,box,metal,'receiver',[0,0,0],[.07,.11,.52]);
 add(gun,THREE,cyl,dark,'barrel',[0,.015,-.42],[.035,.34,.035],[Math.PI/2,0,0]);
 add(gun,THREE,box,dark,'stock',[0,-.01,.33],[.06,.10,.20]);
 add(gun,THREE,box,dark,'magazine',[0,-.13,-.10],[.05,.17,.08],[.15,0,0]);
 add(gun,THREE,box,accent,'gun-accent',[0,.065,-.16],[.075,.025,.20]);
 add(gun,THREE,box,dark,'optic',[0,.095,-.02],[.045,.06,.12]);
 const gripT=SHOWCASE_GRIPS.trigger,gripS=SHOWCASE_GRIPS.support;
 const shoulderR=[.24*W,1.44*H,0],shoulderL=[-.24*W,1.44*H,0];
 const elbowR=[.36*W,1.16*H,-.06],elbowL=[-.30*W,1.14*H,-.28];
 link(root,THREE,outfit,'right-upper-arm',shoulderR,elbowR,.115);
 link(root,THREE,outfit,'right-forearm',elbowR,gripT,.095);
 link(root,THREE,outfit,'left-upper-arm',shoulderL,elbowL,.115);
 link(root,THREE,outfit,'left-forearm',elbowL,gripS,.095);
 const glove=mat(THREE,look.id==='volt'?'#ffc233':'#202c27',.95);
 add(root,THREE,sphere,glove,'right-hand',[...gripT],[.055,.065,.06]);
 add(root,THREE,sphere,glove,'left-hand',[...gripS],[.055,.06,.065]);
 root.userData.grips={trigger:new THREE.Vector3(...gripT),support:new THREE.Vector3(...gripS)};
 return root;
}

// Lobby showcase: rotating 3D preview of the selected character.
// Renders only while its canvas is on screen; drag to spin.
export function createCharacterShowcase(canvas,labelEl=null){
 let renderer=null,model=null,current=null,raf=0,angle=.55,dragging=false,lastX=0,lastT=0;
 const scene=new THREE.Scene();
 const camera=new THREE.PerspectiveCamera(34,1,.1,30);
 camera.position.set(0,1.25,3.4);camera.lookAt(0,.95,0);
 scene.add(new THREE.HemisphereLight('#d8e9ff','#3c4245',2.2));
 const key=new THREE.DirectionalLight('#fff1db',3.6);key.position.set(-2,3.4,3);scene.add(key);
 const rim=new THREE.DirectionalLight('#f4b276',2.6);rim.position.set(2.4,1.8,-2.4);scene.add(rim);
 const floor=new THREE.Mesh(new THREE.CircleGeometry(.85,36),
  new THREE.MeshStandardMaterial({color:'#1a262e',roughness:.9}));
 floor.rotation.x=-Math.PI/2;floor.position.y=.001;scene.add(floor);
 const ring=new THREE.Mesh(new THREE.RingGeometry(.80,.85,48),
  new THREE.MeshBasicMaterial({color:'#f3b27e',transparent:true,opacity:.75,side:THREE.DoubleSide}));
 ring.rotation.x=-Math.PI/2;ring.position.y=.004;scene.add(ring);
 function prepare(){
  if(renderer)return true;
  try{
   renderer=new THREE.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'low-power'});
   renderer.setClearColor(0,0);renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.5));
   renderer.outputColorSpace=THREE.SRGBColorSpace;
   renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.25;
   return true;
  }catch{renderer=null;canvas.hidden=true;return false;}
 }
 function frame(t){
  raf=0;
  if(!canvas.getClientRects().length||!prepare())return;
  const w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h)return;
  renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();
  const dt=Math.min(.05,(t-lastT)/1000||0);lastT=t;
  if(model&&!dragging)angle+=dt*.55;
  if(model)model.rotation.y=angle;
  renderer.render(scene,camera);
  raf=requestAnimationFrame(frame);
 }
 function kick(){if(!raf&&typeof requestAnimationFrame==='function')raf=requestAnimationFrame(frame);}
 canvas.addEventListener?.('pointerdown',e=>{dragging=true;lastX=e.clientX;canvas.setPointerCapture?.(e.pointerId);});
 canvas.addEventListener?.('pointermove',e=>{if(dragging){angle+=(e.clientX-lastX)*.012;lastX=e.clientX;}});
 canvas.addEventListener?.('pointerup',()=>{dragging=false;});
 const stopRefit=watchRefit(kick);
 return{
  show(id){
   const look=lookFor(id);
   if(current!==look.id){
    if(model)scene.remove(model);
    model=buildCharacterModel(THREE,look.id);scene.add(model);current=look.id;
    ring.material.color.set(look.accent);
    if(labelEl)labelEl.textContent=`${look.id.toUpperCase()} · ${look.role} · drag to spin`;
   }
   kick();
  },
  dispose(){if(raf)cancelAnimationFrame(raf);stopRefit();renderer?.dispose();}
 };
}

// Signature gear overlay for an existing body (TPP rigged player or an
// AI agent): ponytail/hood/antenna/goggles/armour/shield-pack positioned
// in character space, facing -Z, so the five read apart in game too.
export function buildCharacterGear(THREE,id){
 const look=lookFor(id),g=new THREE.Group();g.name='character-gear-'+look.id;
 const hair=mat(THREE,look.hair,.95),outfit=mat(THREE,look.outfit,.95),vest=mat(THREE,look.vest,.88),
  accent=mat(THREE,look.accent,.7,.05),dark=mat(THREE,'#1c2226',.8,.2),
  metal=mat(THREE,'#3e474d',.4,.65),glow=mat(THREE,look.accent,.4,0,look.accent);
 const sphere=new THREE.SphereGeometry(1,16,12),box=new THREE.BoxGeometry(1,1,1),
  cyl=new THREE.CylinderGeometry(.5,.5,1,12);
 if(look.id==='wren'){
  link(g,THREE,hair,'ponytail',[0,1.74,.13],[.03,1.30,.24],.06);
  add(g,THREE,box,accent,'hair-tie',[0,1.73,.135],[.055,.04,.055]);
  add(g,THREE,cyl,outfit,'cap',[0,1.79,-.01],[.28,.055,.28]);
  add(g,THREE,box,outfit,'cap-brim',[0,1.755,-.16],[.18,.02,.11]);
  for(const s of[-1,1])add(g,THREE,box,dark,'headset',[s*.145,1.66,0],[.035,.09,.07]);
  add(g,THREE,box,dark,'sonar-pack',[0,1.24,.24],[.30,.42,.13]);
  add(g,THREE,cyl,glow,'sonar-dish',[0,1.55,.27],[.20,.03,.20],[Math.PI/2.6,0,0]);
  link(g,THREE,metal,'antenna',[.16,1.46,.18],[.23,1.92,.22],.013);
  add(g,THREE,sphere,glow,'antenna-tip',[.23,1.93,.22],[.024,.024,.024]);
  add(g,THREE,box,accent,'chest-stripe',[0,1.38,-.20],[.30,.05,.02]);
 }else if(look.id==='hush'){
  const hood=add(g,THREE,sphere,outfit,'hood',[0,1.70,.04],[.175,.195,.175]);
  hood.material=outfit.clone();hood.material.side=THREE.DoubleSide;
  add(g,THREE,box,dark,'face-mask',[0,1.575,-.105],[.17,.11,.05]);
  add(g,THREE,box,accent,'mask-stripe',[0,1.605,-.133],[.17,.02,.012]);
  const cloak=add(g,THREE,new THREE.CylinderGeometry(.31,.48,.98,14,1,true),outfit,'cloak',[0,1.04,.11],[1,1,.72]);
  cloak.material=outfit.clone();cloak.material.side=THREE.DoubleSide;
 }else if(look.id==='volt'){
  add(g,THREE,box,dark,'goggles',[0,1.79,-.10],[.21,.06,.05]);
  add(g,THREE,box,mat(THREE,'#ffc233',.25,.4),'goggle-lens',[0,1.79,-.13],[.18,.04,.014]);
  add(g,THREE,box,vest,'tool-backpack',[0,1.22,.26],[.37,.49,.17]);
  add(g,THREE,box,glow,'battery-cell',[0,1.26,.365],[.14,.23,.03]);
  for(const s of[-1,1])link(g,THREE,dark,'cable',[s*.15,1.45,.22],[s*.21,1.04,-.11],.024);
  add(g,THREE,box,accent,'chest-stripe',[0,1.38,-.20],[.30,.05,.02]);
 }else if(look.id==='brick'){
  add(g,THREE,sphere,outfit,'visor-helmet',[0,1.72,.01],[.165,.13,.16]);
  add(g,THREE,box,mat(THREE,'#2a6e82',.18,.7),'visor',[0,1.675,-.14],[.21,.06,.02]);
  for(const s of[-1,1])add(g,THREE,sphere,vest,(s<0?'left':'right')+'-pauldron',[s*.33,1.50,0],[.16,.13,.16]);
  for(const y of[1.08,1.24,1.40])add(g,THREE,box,vest,'armour-plate',[0,y,-.21],[.50,.13,.045]);
  add(g,THREE,box,metal,'shield-pack',[0,1.24,.27],[.48,.64,.07]);
  add(g,THREE,box,accent,'shield-pack-stripe',[0,1.24,.315],[.11,.52,.015]);
 }else{
  add(g,THREE,sphere,outfit,'helmet',[0,1.72,.01],[.16,.125,.155]);
  add(g,THREE,box,outfit,'helmet-brim',[0,1.675,-.13],[.29,.028,.10]);
  add(g,THREE,box,vest,'plate-carrier',[0,1.24,-.20],[.42,.47,.06]);
  add(g,THREE,box,accent,'shoulder-patch',[-.26,1.45,-.11],[.075,.075,.02]);
  add(g,THREE,box,outfit,'backpack',[0,1.22,.25],[.35,.47,.16]);
 }
 g.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;}});
 return g;
}
