// Detailed procedural character bodies (no external assets, no portrait
// trick): the lobby showcase, the TPP player overlay and character-carrying
// AI enemies all build from this one anatomy/outfit system, so the figure
// you pick in the lobby is the figure you see in game.
//
// Honest ceiling: this is still code-built low-poly, not a sculpted AAA
// asset like a Valorant agent. What code CAN do is real proportions
// (female waist/hip/shoulder lines vs BRICK's mass), a face with eyes,
// brows, nose, jaw and hair, layered clothing (jacket, MOLLE vest,
// pouches, belt, holster, knee/elbow pads, laced boots), fingers wrapped
// on the rifle grips, fabric texture, and idle/walk/run/ADS poses.
//   OPERATOR male, broad, helmet + ivory plate carrier, orange patch
//   WREN     female tracker, slim, long ponytail, teal, headset + antenna
//            + sonar pack with a glowing dish
//   HUSH     female ghost, slim, hood + face mask, dark violet cloak
//   VOLT     male engineer, lean, goggles pushed up, yellow/cyan, tool
//            backpack with cables and a battery cell
//   BRICK    heavy, tall and very wide, layered armour plates, visor
//            helmet, shield pack on the back
import * as THREE from './vendor/three.module.js';
import {watchRefit} from './refit.js?v=42.0';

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

// Rifle grip points in character space (metres, facing -Z). Arms are built
// as links ending exactly on these points and the finger groups sit on
// them, so hands-on-gun is a geometry fact a test can measure.
export const SHOWCASE_GRIPS=Object.freeze({
 trigger:Object.freeze([.14,1.24,-.30]),
 support:Object.freeze([.10,1.30,-.62])
});

// Procedural fabric: woven noise + soft camo blotches on a canvas, so
// clothing reads as cloth under light instead of flat plastic. Guarded
// for node tests where there is no document.
function fabricTexture(base,accent){
 if(typeof document==='undefined')return null;
 try{
  const c=document.createElement('canvas');c.width=c.height=128;
  const x=c.getContext('2d');x.fillStyle=base;x.fillRect(0,0,128,128);
  let seed=7;const rnd=()=>{seed=(seed*16807)%2147483647;return seed/2147483647;};
  for(let i=0;i<46;i++){x.fillStyle=i%3?accent:'#00000022';x.globalAlpha=.05+rnd()*.10;
   x.beginPath();x.ellipse(rnd()*128,rnd()*128,6+rnd()*20,4+rnd()*12,rnd()*3,0,7);x.fill();}
  x.globalAlpha=.16;x.fillStyle='#000';
  for(let i=0;i<128;i+=3)x.fillRect(0,i,128,1);
  x.globalAlpha=.10;x.fillStyle='#fff';
  for(let i=1;i<128;i+=3)x.fillRect(i,0,1,128);
  x.globalAlpha=1;
  const t=new THREE.CanvasTexture(c);
  t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(2,2);
  t.colorSpace=THREE.SRGBColorSpace;return t;
 }catch{return null;}
}
function materials(THREE,look){
 const fabric=(color,rough=.96)=>{const m=new THREE.MeshStandardMaterial({color,roughness:rough,metalness:0});
  const map=fabricTexture(color,look.accent);if(map){m.map=map;m.color.set('#ffffff');}return m;};
 const plain=(color,rough=.9,metal=0,emissive=null)=>{const m=new THREE.MeshStandardMaterial({color,roughness:rough,metalness:metal});
  if(emissive){m.emissive=new THREE.Color(emissive);m.emissiveIntensity=.9;}return m;};
 return{
  skin:plain(look.skin,.72),skinShadow:plain(new THREE.Color(look.skin).multiplyScalar(.82).getStyle(),.78),
  hair:plain(look.hair,.92),outfit:fabric(look.outfit),outfitDark:fabric(new THREE.Color(look.outfit).multiplyScalar(.72).getStyle()),
  vest:fabric(look.vest,.92),pants:fabric(look.pants),accent:plain(look.accent,.62,.08),
  dark:plain('#1b2126',.82,.18),metal:plain('#454f57',.38,.68),gunmetal:plain('#232a30',.42,.62),
  rubber:plain('#151a1d',.98),eyeWhite:plain('#e8e4da',.35),iris:plain('#2a2019',.3),
  lip:plain('#8a5a4c',.65),lens:plain('#2a6e82',.16,.72),glow:plain(look.accent,.4,0,look.accent),
  glove:plain(look.id==='volt'?'#d9a51f':'#202c27',.95)
 };
}
// Shared unit geometries; every part is a scaled instance.
const GEO={
 sphere:new THREE.SphereGeometry(1,24,18),
 sphereLo:new THREE.SphereGeometry(1,16,12),
 box:new THREE.BoxGeometry(1,1,1),
 capsule:new THREE.CapsuleGeometry(.5,.6,6,16),
 link:new THREE.CapsuleGeometry(.5,1,6,16),
 cyl:new THREE.CylinderGeometry(.5,.5,1,18),
 cone:new THREE.ConeGeometry(.5,1,18),
 torus:new THREE.TorusGeometry(.5,.09,10,28),
 hairCap:new THREE.SphereGeometry(1,26,18,0,Math.PI*2,0,Math.PI*.58),
 hoodShell:new THREE.SphereGeometry(1,26,18,0,Math.PI*2,0,Math.PI*.72)
};
function add(parent,geo,material,name,pos,scale=[1,1,1],rot=null){
 const o=new THREE.Mesh(geo,material);o.name=name;o.position.set(...pos);o.scale.set(...scale);
 if(rot)o.rotation.set(...rot);o.castShadow=o.receiveShadow=true;parent.add(o);return o;
}
const ball=(p,m,name,pos,s)=>add(p,GEO.sphere,m,name,pos,s);
const box=(p,m,name,pos,s,rot)=>add(p,GEO.box,m,name,pos,s,rot);
function link(parent,material,name,a,b,width,depth=width){
 const from=new THREE.Vector3(...a),to=new THREE.Vector3(...b),delta=to.clone().sub(from);
 const o=add(parent,GEO.link,material,name,[0,0,0],[width,delta.length()/2,depth]);
 o.position.copy(from).add(to).multiplyScalar(.5);
 o.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),delta.normalize());return o;
}
function lathe(parent,material,name,profile,pos,scale){
 const pts=profile.map(([r,y])=>new THREE.Vector2(Math.max(.001,r),y));
 return add(parent,new THREE.LatheGeometry(pts,28),material,name,pos,scale);
}
function group(parent,name,pos=[0,0,0]){const g=new THREE.Group();g.name=name;g.position.set(...pos);parent.add(g);return g;}

// ---- Head: skull, face, hair/hood/helmet -------------------------------
// Built in head-local space (origin at head centre, face toward -Z) so the
// same builder serves the showcase body and the in-game gear overlay.
function buildFace(head,M,look){
 // Tapered jaw + chin under a rounded skull: a head shape, not a ball.
 ball(head,M.skin,'skull',[0,.018,.008],[.117,.142,.118]);
 lathe(head,M.skin,'jaw',[[.001,-.165],[.052,-.158],[.082,-.115],[.098,-.055],[.104,.01],[.10,.05]],
  [0,0,-.012],[1,1,.92]);
 ball(head,M.skin,'chin',[0,-.148,-.062],[.038,.026,.032]);
 for(const s of[-1,1]){
  ball(head,M.skin,s<0?'cheek-left':'cheek-right',[s*.072,-.045,-.082],[.042,.038,.034]);
  ball(head,M.skin,s<0?'ear-left':'ear-right',[s*.117,-.012,.004],[.016,.034,.026]);
  // Eye: white, iris, upper lid line, brow — reads at lobby distance.
  ball(head,M.eyeWhite,s<0?'eye-left':'eye-right',[s*.044,.022,-.108],[.021,.013,.010]);
  ball(head,M.iris,s<0?'iris-left':'iris-right',[s*.044,.022,-.117],[.0095,.0095,.006]);
  box(head,M.hair,s<0?'brow-left':'brow-right',[s*.046,.052,-.112],[.042,.010,.010],[0,0,s*-.10]);
  box(head,M.skinShadow,s<0?'eyelid-left':'eyelid-right',[s*.044,.036,-.112],[.040,.007,.008]);
 }
 // Nose: bridge, tip, nostril base.
 link(head,M.skin,'nose-bridge',[0,.030,-.112],[0,-.028,-.132],.020);
 ball(head,M.skin,'nose-tip',[0,-.040,-.128],[.020,.016,.018]);
 ball(head,M.skinShadow,'nose-base',[0,-.056,-.118],[.027,.011,.016]);
 // Lips.
 ball(head,M.lip,'lips',[0,-.098,-.104],[.030,.010,.014]);
 box(head,M.skinShadow,'mouth-line',[0,-.098,-.116],[.038,.004,.004]);
}
function buildHeadgear(head,M,look){
 const female=look.gender==='female';
 if(look.hairStyle==='helmet'||look.hairStyle==='visor-helmet'){
  const shell=add(head,GEO.hairCap,M.outfit,look.hairStyle==='visor-helmet'?'visor-helmet':'helmet',
   [0,.038,.012],[.148,.150,.150],[-.10,0,0]);
  shell.material=M.outfit;
  box(head,M.outfitDark,'helmet-brim',[0,.052,-.128],[.24,.018,.085],[-.08,0,0]);
  box(head,M.dark,'helmet-nvg-mount',[0,.105,-.128],[.045,.05,.03]);
  for(const s of[-1,1]){
   box(head,M.dark,s<0?'helmet-rail-left':'helmet-rail-right',[s*.142,.045,-.01],[.018,.035,.13]);
   ball(head,M.dark,s<0?'headset-left':'headset-right',[s*.132,-.018,.006],[.030,.052,.048]);
   link(head,M.dark,s<0?'chin-strap-left':'chin-strap-right',[s*.128,-.05,.01],[s*.045,-.145,-.045],.012);
  }
  link(head,M.dark,'mic-boom',[.132,-.045,-.01],[.065,-.105,-.105],.009);
  ball(head,M.dark,'mic',[.062,-.108,-.108],[.013,.013,.013]);
  if(look.hairStyle==='visor-helmet'){
   box(head,M.lens,'visor',[0,.012,-.122],[.185,.052,.018],[-.06,0,0]);
   box(head,M.metal,'jaw-guard',[0,-.105,-.098],[.15,.075,.035],[.18,0,0]);
   box(head,M.accent,'helmet-stripe',[0,.165,-.02],[.035,.02,.20]);
  }else{
   box(head,M.accent,'helmet-patch',[-.105,.115,-.085],[.05,.05,.012],[0,-.5,0]);
  }
 }else if(look.hairStyle==='ponytail'){
  // Hair cap with a swept fringe, side locks and a segmented ponytail.
  add(head,GEO.hairCap,M.hair,'hair',[0,.030,.018],[.126,.138,.128],[-.22,0,0]);
  ball(head,M.hair,'fringe',[-.035,.098,-.088],[.085,.040,.045]);
  for(const s of[-1,1]){
   link(head,M.hair,s<0?'hair-side-left':'hair-side-right',[s*.112,.055,-.01],[s*.118,-.115,.015],.030);
   ball(head,M.dark,s<0?'headset-left':'headset-right',[s*.130,-.015,.004],[.028,.050,.046]);
  }
  const tail=group(head,'ponytail',[0,.115,.105]);
  let p=[0,0,0];
  for(let i=0;i<5;i++){const q=[Math.sin(i*.7)*.012,-.105-i*.012,.028+i*.010];
   link(tail,M.hair,'ponytail-seg',p,[p[0]+q[0],p[1]+q[1],p[2]+q[2]],.052-i*.007);
   p=[p[0]+q[0],p[1]+q[1],p[2]+q[2]];}
  box(head,M.accent,'hair-tie',[0,.118,.108],[.045,.032,.045]);
  // Cap worn over the hair, brim forward.
  add(head,GEO.hairCap,M.outfit,'cap',[0,.062,-.006],[.134,.105,.136],[-.16,0,0]);
  box(head,M.outfit,'cap-brim',[0,.078,-.148],[.155,.014,.095],[-.10,0,0]);
  box(head,M.accent,'cap-badge',[0,.118,-.118],[.04,.028,.01],[-.3,0,0]);
  link(head,M.dark,'mic-boom',[.13,-.04,-.01],[.062,-.10,-.102],.009);
 }else if(look.hairStyle==='hood'){
  const hood=add(head,GEO.hoodShell,M.outfit,'hood',[0,.028,.030],[.158,.175,.162],[-.18,0,0]);
  hood.material=M.outfit.clone();hood.material.side=THREE.DoubleSide;
  add(head,GEO.torus,M.outfitDark,'hood-rim',[0,.005,-.085],[.235,.27,.16],[0,0,0]);
  add(head,GEO.hairCap,M.hair,'hair',[0,.045,-.005],[.120,.128,.122],[-.30,0,0]);
  for(const s of[-1,1])
   link(head,M.hair,s<0?'hair-side-left':'hair-side-right',[s*.105,.03,-.045],[s*.112,-.17,-.01],.027);
  // Face mask over nose/mouth with an accent seam.
  ball(head,M.dark,'face-mask',[0,-.078,-.082],[.088,.068,.055]);
  box(head,M.accent,'mask-stripe',[0,-.052,-.130],[.13,.014,.008]);
  for(const s of[-1,1])link(head,M.dark,'mask-strap',[s*.085,-.06,-.05],[s*.125,-.01,.02],.010);
 }else{ // volt: short hair, goggles pushed up on the forehead
  add(head,GEO.hairCap,M.hair,'hair',[0,.034,.016],[.124,.132,.126],[-.18,0,0]);
  ball(head,M.hair,'hair-quiff',[.02,.125,-.055],[.075,.038,.06]);
  for(const s of[-1,1])ball(head,M.hair,s<0?'hair-side-left':'hair-side-right',[s*.112,.01,.01],[.026,.07,.07]);
  add(head,GEO.cyl,M.dark,'goggle-strap',[0,.098,0],[.255,.045,.255]);
  box(head,M.dark,'goggles',[0,.098,-.112],[.185,.058,.042],[-.12,0,0]);
  for(const s of[-1,1])box(head,M.lens,s<0?'goggle-lens-left':'goggle-lens-right',[s*.048,.098,-.134],[.072,.040,.012],[-.12,0,0]);
  box(head,M.accent,'goggle-bridge',[0,.098,-.136],[.024,.02,.012]);
 }
 if(female&&look.hairStyle==='helmet')return;
}
// ---- Hands with fingers -------------------------------------------------
function buildHand(parent,M,name,pos,{wrap='grip',side=1}={}){
 const hand=group(parent,name,pos);
 ball(hand,M.glove,'palm',[0,0,0],[.040,.050,.046]);
 ball(hand,M.glove,'palm-back',[0,.018,.018],[.038,.036,.034]);
 // Four fingers curled around the grip/handguard, two segments each.
 for(let i=0;i<4;i++){
  const x=-.027+i*.018,len=.052-(i===3?.012:0);
  const base=[x,-.028,-.030],mid=[x,-.028-len*.55,-.030-len*.42],tip=[x,-.028-len*.72,-.030+len*.18];
  link(hand,M.glove,'finger',base,mid,.0135);
  link(hand,M.glove,'finger-tip',mid,tip,.012);
 }
 // Thumb across the other side.
 link(hand,M.glove,'thumb',[side*.038,-.005,.012],[side*.018,-.038,-.038],.015);
 link(hand,M.glove,'thumb-tip',[side*.018,-.038,-.038],[-side*.012,-.048,-.030],.013);
 if(wrap==='support')hand.rotation.set(.5,0,side*.15);else hand.rotation.set(.25,0,side*.1);
 return hand;
}

// ---- Torso clothing layers (body-local, origin at ground) ---------------
function buildTorso(body,M,look){
 const female=look.gender==='female',brick=look.id==='brick';
 // Anatomical taper: shoulders -> chest -> waist -> hips. Female profile
 // carries the waist/hip line; BRICK is mass all the way down.
 const profile=female
  ?[[.001,.80],[.165,.82],[.205,.90],[.190,.99],[.152,1.08],[.168,1.20],[.198,1.32],[.205,1.40],[.150,1.47],[.070,1.51],[.001,1.52]]
  :brick
  ?[[.001,.78],[.205,.80],[.245,.90],[.238,1.02],[.252,1.16],[.272,1.32],[.268,1.42],[.195,1.49],[.085,1.53],[.001,1.54]]
  :[[.001,.80],[.180,.82],[.205,.90],[.188,1.00],[.178,1.10],[.200,1.24],[.228,1.36],[.222,1.43],[.160,1.49],[.072,1.52],[.001,1.53]];
 lathe(body,M.outfit,'torso',profile,[0,0,0],[1,1,.66]);
 // Pelvis / trouser top bridging torso to legs.
 ball(body,M.pants,'pelvis',[0,.875,.005],[female?.195:.205,.115,.135]);
 // Jacket: open front panels, zipper, collar, hem.
 for(const s of[-1,1]){
  const panel=box(body,M.outfitDark,s<0?'jacket-panel-left':'jacket-panel-right',
   [s*(female?.128:.145),1.20,-.118],[.105,.42,.035],[.03,s*-.28,s*.04]);
  panel.name=s<0?'jacket-panel-left':'jacket-panel-right';
  ball(body,M.outfit,s<0?'shoulder-left':'shoulder-right',[s*(female?.205:.235),1.435,0],
   brick?[.105,.095,.105]:[.082,.075,.085]);
 }
 box(body,M.dark,'zipper',[0,1.22,-.148],[.016,.40,.012]);
 add(body,GEO.torus,M.outfitDark,'collar',[0,1.495,-.005],[.20,.13,.20],[Math.PI/2,0,0]);
 box(body,M.outfitDark,'jacket-hem',[0,.965,0],[female?.36:.40,.055,.24]);
 // Plate carrier / vest with MOLLE rows, pouches, cummerbund, straps.
 const vestW=brick?.46:female?.34:.39;
 ball(body,M.vest,'vest-front',[0,1.235,-.128],[vestW/2,.205,.062]);
 ball(body,M.vest,'vest-back',[0,1.235,.128],[vestW/2-.015,.20,.058]);
 for(let r=0;r<4;r++)box(body,M.outfitDark,'molle-row',[0,1.335-r*.062,-.188],[vestW-.07,.016,.010]);
 for(const x of[-.115,0,.115]){
  box(body,M.vest,'pouch',[x*(brick?1.25:1),1.055,-.175],[.095,.125,.05]);
  box(body,M.outfitDark,'pouch-flap',[x*(brick?1.25:1),1.108,-.202],[.09,.032,.012]);
  ball(body,M.dark,'pouch-button',[x*(brick?1.25:1),1.085,-.206],[.011,.011,.008]);
 }
 for(const s of[-1,1]){
  box(body,M.vest,s<0?'cummerbund-left':'cummerbund-right',[s*(vestW/2+.01),1.16,0],[.045,.24,.20]);
  const strap=box(body,M.outfitDark,s<0?'shoulder-strap-left':'shoulder-strap-right',
   [s*.135,1.435,-.085],[.065,.045,.20],[.5,0,s*.08]);
  strap.name=s<0?'shoulder-strap-left':'shoulder-strap-right';
 }
 box(body,M.accent,'chest-stripe',[0,1.385,-.190],[vestW-.12,.030,.010]);
 box(body,M.dark,'name-tape',[.085,1.425,-.178],[.11,.026,.008]);
 // Radio on the chest with a whip antenna; grenades + med pouch on belt.
 box(body,M.dark,'radio',[-.155,1.315,-.165],[.055,.095,.04]);
 link(body,M.dark,'radio-antenna',[-.155,1.36,-.165],[-.175,1.60,-.15],.005);
 add(body,GEO.cyl,M.dark,'belt',[0,.925,0],[female?.40:.44,.055,female?.27:.29]);
 box(body,M.metal,'belt-buckle',[0,.925,-.145],[.07,.045,.014]);
 for(const x of[-.16,.16])ball(body,M.outfitDark,'grenade',[x,.90,-.125],[.032,.042,.032]);
 box(body,M.vest,'med-pouch',[.185,.905,-.06],[.075,.10,.055]);
 box(body,M.accent,'med-cross-v',[.185,.905,-.09],[.016,.05,.008]);
 box(body,M.accent,'med-cross-h',[.185,.905,-.09],[.05,.016,.008]);
 // Signature back gear.
 if(look.id==='operator'){
  box(body,M.outfitDark,'backpack',[0,1.21,.205],[.32,.44,.15]);
  box(body,M.vest,'backpack-flap',[0,1.40,.245],[.28,.10,.05]);
  for(const y of[1.08,1.20])box(body,M.dark,'backpack-strap',[0,y,.285],[.30,.018,.01]);
  box(body,M.accent,'shoulder-patch',[-.245,1.40,-.075],[.02,.075,.075]);
 }else if(look.id==='wren'){
  box(body,M.dark,'sonar-pack',[0,1.22,.195],[.28,.40,.12]);
  box(body,M.accent,'sonar-pack-stripe',[0,1.22,.26],[.05,.34,.012]);
  add(body,GEO.cyl,M.glow,'sonar-dish',[0,1.505,.215],[.19,.028,.19],[Math.PI/2.6,0,0]);
  ball(body,M.dark,'sonar-hub',[0,1.49,.20],[.035,.035,.035]);
  link(body,M.metal,'antenna',[.14,1.42,.15],[.205,1.86,.19],.006);
  ball(body,M.glow,'antenna-tip',[.205,1.87,.19],[.016,.016,.016]);
  for(const s of[-1,1])box(body,M.accent,'arm-band',[s*.225,1.33,-.02],[.03,.05,.13]);
 }else if(look.id==='volt'){
  box(body,M.vest,'tool-backpack',[0,1.20,.21],[.34,.46,.16]);
  box(body,M.glow,'battery-cell',[0,1.24,.30],[.125,.22,.028]);
  for(let i=0;i<3;i++)box(body,M.dark,'battery-bar',[0,1.17+i*.07,.317],[.09,.018,.008]);
  for(const s of[-1,1]){
   link(body,M.dark,'cable',[s*.13,1.42,.19],[s*.21,1.24,.02],.013);
   link(body,M.dark,'cable',[s*.21,1.24,.02],[s*.185,1.05,-.11],.013);
   add(body,GEO.cyl,M.metal,'tool',[s*.09,1.50,.21],[.032,.17,.032]);
   box(body,M.accent,'tool-pouch',[s*.20,.93,.02],[.07,.12,.09]);
  }
 }else if(look.id==='brick'){
  for(const y of[1.075,1.225,1.375]){
   box(body,M.vest,'armour-plate',[0,y,-.175],[.47,.125,.045]);
   box(body,M.metal,'armour-plate-edge',[0,y-.058,-.185],[.47,.014,.02]);
  }
  for(const s of[-1,1]){
   ball(body,M.vest,s<0?'pauldron-left':'pauldron-right',[s*.315,1.455,0],[.135,.105,.135]);
   box(body,M.accent,s<0?'pauldron-stripe-left':'pauldron-stripe-right',[s*.315,1.50,-.06],[.16,.025,.10]);
  }
  box(body,M.metal,'shield-pack',[0,1.22,.235],[.45,.62,.065]);
  box(body,M.accent,'shield-pack-stripe',[0,1.22,.275],[.095,.50,.014]);
  box(body,M.dark,'shield-pack-frame',[0,1.22,.205],[.49,.66,.03]);
 }else if(look.id==='hush'){
  // Cloak: shoulder cape + open shell falling behind the legs.
  add(body,GEO.cone,M.outfit,'cloak-cape',[0,1.36,.045],[.62,.34,.50]);
  const cloak=add(body,new THREE.CylinderGeometry(.27,.44,.98,20,1,true),M.outfit,'cloak',[0,.98,.085],[1,1,.74]);
  cloak.material=M.outfit.clone();cloak.material.side=THREE.DoubleSide;
  box(body,M.accent,'cloak-clasp',[0,1.44,-.135],[.05,.05,.02]);
  for(const s of[-1,1])link(body,M.accent,'cloak-cord',[s*.03,1.42,-.13],[s*.075,1.24,-.155],.008);
 }
}
// ---- Legs: pivot groups so walk/run poses actually move -----------------
function buildLeg(body,M,look,side){
 const female=look.gender==='female',brick=look.id==='brick';
 const stance=.135*(brick?1.4:female?.92:1),s=side==='left'?-1:1;
 const hip=group(body,side+'-hip',[s*stance,.93,0]);
 const thighW=brick?.105:female?.082:.092;
 link(hip,M.pants,side+'-thigh',[0,.02,0],[0,-.40,.012],thighW,thighW*1.12);
 ball(hip,M.pants,side+'-thigh-muscle',[0,-.16,-.028],[thighW*.92,.17,thighW]);
 box(hip,M.outfitDark,side+'-cargo-pocket',[s*(thighW+.012),-.20,.005],[.035,.15,.13]);
 box(hip,M.dark,side+'-cargo-flap',[s*(thighW+.032),-.145,.005],[.012,.045,.12]);
 if(side==='right'){ // thigh holster + sidearm
  box(hip,M.dark,'holster',[s*(thighW+.035),-.13,-.02],[.045,.17,.075]);
  box(hip,M.gunmetal,'sidearm-grip',[s*(thighW+.04),-.045,-.045],[.035,.07,.045],[.3,0,0]);
  box(hip,M.dark,'holster-strap',[0,-.07,0],[thighW*2.15,.03,thighW*2.2]);
 }
 const knee=group(hip,side+'-knee',[0,-.42,.012]);
 ball(knee,M.dark,side+'-knee-pad',[0,-.01,-.075],[.068,.075,.038]);
 box(knee,M.accent,side+'-knee-stripe',[0,-.055,-.105],[.09,.016,.01]);
 const shinW=brick?.09:female?.064:.072;
 link(knee,M.pants,side+'-shin',[0,0,0],[0,-.36,-.005],shinW,shinW*1.1);
 ball(knee,M.pants,side+'-calf',[0,-.13,.038],[shinW*.9,.13,shinW*.95]);
 if(brick)box(knee,M.vest,side+'-shin-plate',[0,-.20,-.075],[.15,.30,.04]);
 add(knee,GEO.cyl,M.outfitDark,side+'-ankle-cuff',[0,-.375,-.005],[shinW*2.05,.07,shinW*2.05]);
 // Boot: toe box, heel, sole with tread, laces, ankle collar.
 const boot=group(knee,side+'-boot',[0,-.455,-.045]);
 ball(boot,M.rubber,side+'-boot-body',[0,.045,.01],[.062,.052,.115]);
 ball(boot,M.rubber,side+'-boot-toe',[0,.032,-.105],[.060,.040,.055]);
 box(boot,M.dark,side+'-boot-sole',[0,-.012,-.02],[.125,.028,.27]);
 box(boot,M.dark,side+'-boot-heel',[0,-.018,.085],[.115,.04,.07]);
 for(let i=0;i<4;i++)box(boot,M.outfitDark,side+'-boot-lace',[0,.075-i*.012,-.055-i*.022],[.07,.008,.012],[-.5,0,0]);
 add(boot,GEO.cyl,M.rubber,side+'-boot-collar',[0,.105,.045],[.125,.09,.125]);
 return{hip,knee};
}
// ---- Rifle with real grip geometry ---------------------------------------
function buildRifle(M,look){
 const gun=group(new THREE.Group(),'rifle',[.12,1.34,-.34]);
 box(gun,M.gunmetal,'receiver',[0,0,0],[.068,.105,.46]);
 box(gun,M.dark,'receiver-top-rail',[0,.062,-.02],[.045,.022,.40]);
 for(let i=0;i<6;i++)box(gun,M.metal,'rail-slot',[0,.076,.14-i*.062],[.05,.012,.028]);
 box(gun,M.gunmetal,'handguard',[0,-.005,-.335],[.062,.085,.24]);
 for(let i=0;i<4;i++)for(const s of[-1,1])
  box(gun,M.dark,'handguard-slot',[s*.033,-.01,-.26-i*.05],[.006,.028,.026]);
 add(gun,GEO.cyl,M.metal,'barrel',[0,.012,-.545],[.030,.20,.030],[Math.PI/2,0,0]);
 add(gun,GEO.cyl,M.dark,'muzzle-brake',[0,.012,-.665],[.042,.075,.042],[Math.PI/2,0,0]);
 box(gun,M.dark,'front-sight',[0,.075,-.44],[.014,.055,.02]);
 box(gun,M.gunmetal,'stock',[0,-.012,.315],[.058,.095,.19]);
 ball(gun,M.dark,'cheek-rest',[0,.045,.30],[.034,.028,.085]);
 box(gun,M.rubber,'butt-pad',[0,-.012,.42],[.062,.115,.025]);
 // Pistol grip exactly under the trigger hand, angled like a real grip.
 box(gun,M.dark,'pistol-grip',[.02,-.105,.045],[.048,.115,.062],[.42,0,0]);
 box(gun,M.metal,'trigger-guard',[.005,-.072,-.015],[.012,.045,.09]);
 // Curved magazine from three segments.
 box(gun,M.dark,'magazine',[0,-.125,-.085],[.046,.13,.07],[.10,0,0]);
 box(gun,M.dark,'magazine-curve',[0,-.205,-.105],[.044,.09,.064],[.28,0,0]);
 box(gun,M.metal,'magazine-base',[0,-.25,-.125],[.05,.022,.07],[.28,0,0]);
 // Optic with glass, mount, adjustment turrets.
 box(gun,M.dark,'optic-mount',[0,.085,-.03],[.04,.035,.09]);
 add(gun,GEO.cyl,M.dark,'optic',[0,.125,-.03],[.052,.15,.052],[Math.PI/2,0,0]);
 add(gun,GEO.cyl,M.lens,'optic-lens',[0,.125,-.108],[.044,.012,.044],[Math.PI/2,0,0]);
 add(gun,GEO.cyl,M.metal,'optic-turret',[0,.16,-.03],[.032,.03,.032]);
 box(gun,M.accent,'gun-accent',[0,.045,-.20],[.072,.02,.16]);
 box(gun,M.metal,'charging-handle',[0,.03,.245],[.07,.02,.035]);
 box(gun,M.dark,'ejection-port',[.037,.015,.02],[.008,.04,.09]);
 // Sling from stock to handguard, sagging in two segments.
 link(gun,M.outfitDark,'sling',[0,-.05,.36],[.01,-.17,.02],.011);
 link(gun,M.outfitDark,'sling',[-.01,-.17,.02],[0,-.06,-.40],.011);
 return gun;
}

// ---- Full character -------------------------------------------------------
export function buildCharacterModel(THREE,id){
 const look=lookFor(id),W=look.width,H=look.height/1.8,M=materials(THREE,look);
 const root=new THREE.Group();root.name='character-model-'+look.id;root.userData.look=look;
 const body=group(root,'body');body.scale.set(W,H,look.depth);
 const legL=buildLeg(body,M,look,'left'),legR=buildLeg(body,M,look,'right');
 buildTorso(body,M,look);
 // Neck, traps, head.
 add(body,GEO.cyl,M.skin,'neck',[0,1.525,0],[.105,.15,.105]);
 for(const s of[-1,1])link(body,M.outfit,s<0?'trap-left':'trap-right',[s*.045,1.545,.01],[s*.20,1.455,0],.045);
 const head=group(body,'head',[0,1.665,-.005]);
 buildFace(head,M,look);buildHeadgear(head,M,look);
 // Arms + rifle live in one aim rig so sway/ADS moves hands and gun
 // together and the grip contact can never break.
 const aim=group(root,'aim-rig');
 const gun=buildRifle(M,look);aim.add(gun);
 const gripT=SHOWCASE_GRIPS.trigger,gripS=SHOWCASE_GRIPS.support;
 const female=look.gender==='female';
 const shoulderR=[(female?.205:.235)*W,1.435*H,0],shoulderL=[-(female?.205:.235)*W,1.435*H,0];
 const elbowR=[(female?.315:.355)*W,1.155*H,-.045],elbowL=[-(female?.265:.305)*W,1.13*H,-.27];
 const upperW=look.id==='brick'?.082:female?.056:.066,foreW=look.id==='brick'?.070:female?.047:.056;
 for(const[side,sh,el,grip]of[['right',shoulderR,elbowR,gripT],['left',shoulderL,elbowL,gripS]]){
  link(aim,M.outfit,side+'-upper-arm',sh,el,upperW,upperW*1.08);
  ball(aim,M.outfit,side+'-bicep',[(sh[0]+el[0])/2,(sh[1]+el[1])/2+.01,(sh[2]+el[2])/2],
   [upperW*1.02,.11,upperW*1.02]);
  ball(aim,M.dark,side+'-elbow-pad',el,[.058,.058,.052]);
  link(aim,M.outfit,side+'-forearm',el,grip,foreW,foreW*1.05);
  // Sleeve cuff just before the glove.
  const cuff=[el[0]+(grip[0]-el[0])*.82,el[1]+(grip[1]-el[1])*.82,el[2]+(grip[2]-el[2])*.82];
  link(aim,M.outfitDark,side+'-cuff',cuff,grip,foreW*1.12);
  if(side==='left'&&look.id==='wren')box(aim,M.dark,'wrist-console',[cuff[0],cuff[1]+.045,cuff[2]],[.07,.02,.09]);
  if(side==='right'&&look.id==='volt')box(aim,M.glow,'wrist-cell',[cuff[0],cuff[1]+.04,cuff[2]],[.055,.018,.07]);
 }
 buildHand(aim,M,'right-hand',[...gripT],{wrap:'grip',side:1});
 buildHand(aim,M,'left-hand',[...gripS],{wrap:'support',side:-1});
 root.userData.grips={trigger:new THREE.Vector3(...gripT),support:new THREE.Vector3(...gripS)};
 root.userData.parts={body,head,aim,gun,legL,legR,
  ponytail:head.getObjectByName('ponytail'),cloak:body.getObjectByName('cloak')};
 root.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;}});
 return root;
}
// Animation poses for the lobby showcase (and any preview): idle breathing,
// walk, run and ADS. Legs swing from the hip/knee pivots; the aim rig keeps
// both hands welded to the grips in every pose.
export function poseCharacterModel(model,mode='idle',t=0){
 const p=model?.userData?.parts;if(!p)return model;
 const {body,head,aim,legL,legR}=p;
 const speed=mode==='run'?9.5:mode==='walk'?5.2:0;
 const swing=speed?Math.sin(t*speed):0,swing2=speed?Math.sin(t*speed+Math.PI):0;
 const amp=mode==='run'?.62:mode==='walk'?.42:0;
 legL.hip.rotation.x=swing*amp;legR.hip.rotation.x=swing2*amp;
 legL.knee.rotation.x=Math.max(0,-swing)*amp*1.25+(mode==='ads'?.10:0);
 legR.knee.rotation.x=Math.max(0,-swing2)*amp*1.25+(mode==='ads'?.16:0);
 legL.hip.rotation.z=.012;legR.hip.rotation.z=-.012;
 const bob=speed?Math.abs(Math.sin(t*speed))*(mode==='run'?.045:.025):Math.sin(t*1.9)*.006;
 body.position.y=bob-(mode==='ads'?.035:0);
 body.rotation.x=mode==='run'?.14:mode==='walk'?.05:mode==='ads'?.07:Math.sin(t*1.9)*.008;
 body.rotation.z=speed?Math.sin(t*speed)*.035:Math.sin(t*.7)*.012;
 body.rotation.y=speed?Math.sin(t*speed)*.06:Math.sin(t*.5)*.05;
 // ADS: rifle up to the eye line, head down behind the optic, slight cant.
 const ads=mode==='ads'?1:0;
 aim.position.set(ads*-.055,ads*.085+bob*.7,ads*.045);
 aim.rotation.set(ads*-.045+(speed?Math.sin(t*speed*2)*.02:Math.sin(t*1.9)*.006),
  ads*.03,ads*-.05+(speed?Math.sin(t*speed)*.025:0));
 head.rotation.set(ads*.16+Math.sin(t*.9)*.02,ads*-.10+(mode==='idle'?Math.sin(t*.55)*.16:0),
  ads*.10+Math.sin(t*.8)*.015);
 if(p.ponytail)p.ponytail.rotation.x=(speed?.25+Math.sin(t*speed)*.18:Math.sin(t*1.9)*.05);
 if(p.cloak)p.cloak.rotation.x=speed?.10+Math.sin(t*speed)*.04:Math.sin(t*1.4)*.02;
 return model;
}
export const SHOWCASE_POSES=Object.freeze(['idle','walk','ads','run']);

// Lobby showcase: the SAME detailed model, large, cycling idle/walk/ADS/run
// so the player sees the actual in-game body move. Drag to spin.
export function createCharacterShowcase(canvas,labelEl=null){
 let renderer=null,model=null,current=null,raf=0,angle=.55,dragging=false,lastX=0,lastT=0,poseT=0;
 const scene=new THREE.Scene();
 const camera=new THREE.PerspectiveCamera(31,1,.1,30);
 camera.position.set(0,1.18,3.15);camera.lookAt(0,.92,0);
 scene.add(new THREE.HemisphereLight('#d8e9ff','#33393d',1.9));
 const key=new THREE.DirectionalLight('#fff1db',3.8);key.position.set(-2.2,3.6,3);scene.add(key);
 const rim=new THREE.DirectionalLight('#f4b276',2.8);rim.position.set(2.6,2.0,-2.6);scene.add(rim);
 const fill=new THREE.DirectionalLight('#9fd8ff',1.1);fill.position.set(2.4,.8,2.6);scene.add(fill);
 const floor=new THREE.Mesh(new THREE.CircleGeometry(.92,44),
  new THREE.MeshStandardMaterial({color:'#16222b',roughness:.85,metalness:.1}));
 floor.rotation.x=-Math.PI/2;floor.position.y=.001;floor.receiveShadow=true;scene.add(floor);
 const ring=new THREE.Mesh(new THREE.RingGeometry(.86,.92,56),
  new THREE.MeshBasicMaterial({color:'#f3b27e',transparent:true,opacity:.8,side:THREE.DoubleSide}));
 ring.rotation.x=-Math.PI/2;ring.position.y=.004;scene.add(ring);
 const ring2=new THREE.Mesh(new THREE.RingGeometry(.55,.565,48),
  new THREE.MeshBasicMaterial({color:'#72e8ff',transparent:true,opacity:.35,side:THREE.DoubleSide}));
 ring2.rotation.x=-Math.PI/2;ring2.position.y=.004;scene.add(ring2);
 function prepare(){
  if(renderer)return true;
  try{
   renderer=new THREE.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'low-power'});
   renderer.setClearColor(0,0);renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.75));
   renderer.outputColorSpace=THREE.SRGBColorSpace;
   renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.28;
   renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
   key.castShadow=true;key.shadow.mapSize.set(1024,1024);
   return true;
  }catch{renderer=null;canvas.hidden=true;return false;}
 }
 function frame(t){
  raf=0;
  if(!canvas.getClientRects().length||!prepare())return;
  const w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h)return;
  renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();
  const dt=Math.min(.05,(t-lastT)/1000||0);lastT=t;poseT+=dt;
  if(model&&!dragging)angle+=dt*.45;
  if(model){
   model.rotation.y=angle;
   const pose=SHOWCASE_POSES[Math.floor(poseT/3.4)%SHOWCASE_POSES.length];
   poseCharacterModel(model,pose,poseT);
   if(labelEl&&model.userData.poseLabel!==pose){
    model.userData.poseLabel=pose;
    const look=lookFor(current);
    labelEl.textContent=`${look.id.toUpperCase()} · ${look.role} · ${pose.toUpperCase()} · drag to spin`;
   }
  }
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


// Merge static overlay parts by material (keeping signature pieces named)
// so a character enemy costs a handful of draw calls, not sixty.
const KEEP_NAMED=new Set(['helmet','visor-helmet','visor','ponytail','hood','face-mask','cloak','cloak-cape',
 'sonar-dish','sonar-pack','antenna','battery-cell','tool-backpack','shield-pack','pauldron-left','pauldron-right',
 'plate-carrier','vest-front','backpack','cap','goggles','hair','hair-tie']);
function mergeStatic(parent){
 const buckets=new Map();
 for(const o of[...parent.children]){
  if(!o.isMesh||KEEP_NAMED.has(o.name))continue;
  o.updateMatrix();
  const g=o.geometry.clone().applyMatrix4(o.matrix);
  const flat=g.index?g.toNonIndexed():g;if(g!==flat)g.dispose();
  const list=buckets.get(o.material)||[];list.push(flat);buckets.set(o.material,list);
  parent.remove(o);
 }
 for(const[material,list]of buckets){
  let count=0;for(const g of list)count+=g.attributes.position.count;
  const pos=new Float32Array(count*3),nor=new Float32Array(count*3),uv=new Float32Array(count*2);
  let off=0;
  for(const g of list){
   pos.set(g.attributes.position.array,off*3);
   nor.set(g.attributes.normal.array,off*3);
   if(g.attributes.uv)uv.set(g.attributes.uv.array,off*2);
   off+=g.attributes.position.count;g.dispose();
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.BufferAttribute(pos,3));
  g.setAttribute('normal',new THREE.BufferAttribute(nor,3));
  g.setAttribute('uv',new THREE.BufferAttribute(uv,2));
  g.computeBoundingSphere();
  add(parent,g,material,'gear-merged',[0,0,0]);
 }
}

// ---- In-game outfit overlay ----------------------------------------------
// Split into gear-body (torso space, origin at ground) and gear-head
// (head-local space) so callers can parent each half to the animated part
// it belongs to — the old single static overlay floated while the body
// crouched, flinched and scanned. The overlay carries the full outfit
// shell (jacket, vest, silhouette) so a female character is not just a
// scaled male soldier with a ponytail glued on.
export function buildCharacterGear(THREE,id){
 const look=lookFor(id),M=materials(THREE,look);
 const g=new THREE.Group();g.name='character-gear-'+look.id;g.userData.look=look;
 const body=group(g,'gear-body'),head=group(g,'gear-head',[0,1.665,-.005]);
 buildTorso(body,M,look);
 buildHeadgear(head,M,look);
 // Female hair volume under the headgear line, visible from behind/side.
 if(look.gender==='female'&&look.hairStyle!=='hood'){
  for(const s of[-1,1])link(head,M.hair,'hair-fall',[s*.10,.02,.055],[s*.115,-.24,.085],.034);
 }
 body.scale.set(1.14,1,1.22);head.scale.setScalar(1.08);
 mergeStatic(body);mergeStatic(head);
 g.userData.parts={body,head};
 g.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;}});
 return g;
}
// Parent gear halves to animated body/head groups. Body group must use
// ground-origin torso space (enemy/player `upper`), head group head-centre
// space. Returns the gear root for later detach.
export function attachCharacterGear(gear,{body=null,head=null}={}){
 const parts=gear?.userData?.parts;if(!parts)return gear;
 if(body&&parts.body.parent!==body){body.add(parts.body);parts.body.position.set(0,0,0);}
 if(head&&parts.head.parent!==head){head.add(parts.head);parts.head.position.set(0,0,0);}
 return gear;
}
export function detachCharacterGear(gear){
 const parts=gear?.userData?.parts;if(!parts)return gear;
 for(const part of[parts.body,parts.head]){
  if(part.parent&&part.parent!==gear)gear.add(part);
 }
 parts.body.position.set(0,0,0);parts.head.position.set(0,1.665,-.005);
 gear.removeFromParent?.();
 return gear;
}
