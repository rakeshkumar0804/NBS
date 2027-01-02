// Original procedural frag grenade: ribbed olive oval body, fuse head,
// safety lever (spoon) down the side, pull pin with ring, yellow stripe
// and a small NBS stencil. No real brand markings, no external assets —
// geometry and texture are generated in code and shared by the in-hand
// viewmodel, TPP hands, AI windup and the thrown projectile.
export const FRAG_MODEL=Object.freeze({
 labelText:'NBS',
 bodyColour:'#4a5238',leverColour:'#6b6f5e',pinColour:'#b9bcb2',stripeColour:'#c9a227',
 parts:Object.freeze(['frag-body','frag-ribs','frag-fuse','frag-lever','frag-pin','frag-ring','frag-stripe']),
 height:.21,bodyRadius:.055,
 pinPullSeconds:.35
});
// Pin-pull sequence, pure so tests can pin it: the pin slides out over
// pinPullSeconds while the lever stays held down by the hand; the lever
// only flips away once the grenade is released (leverReleased).
export function fragPinState(progress,leverReleased=false){
 const p=Math.max(0,Math.min(1,progress));
 const ease=p*p*(3-2*p);
 return{pinOut:ease,leverAngle:leverReleased?-2.0:0,pinVisible:!leverReleased};
}
// Tumble while thrown: end-over-end with a slower yaw.
export function fragSpin(time,seed=0){
 return{x:time*9.5+seed,y:time*4.3+seed*1.9,z:Math.sin(time*4.7+seed)*.5};
}
// Body texture: olive paint, dark rib grid, worn scratches, yellow
// identification stripe and a small NBS stencil. Canvas when available,
// generated pixels headless (tests), never an external asset.
export function makeFragBodyTexture(THREE,doc=globalThis.document){
 const W=256,H=256;
 if(doc&&doc.createElement){
  const canvas=doc.createElement('canvas');canvas.width=W;canvas.height=H;
  const ctx=canvas.getContext('2d');
  if(ctx&&typeof ctx.fillText==='function'){
  ctx.fillStyle=FRAG_MODEL.bodyColour;ctx.fillRect(0,0,W,H);
  let seed=424243;const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
  for(let i=0;i<900;i++){ctx.fillStyle=`rgba(${20+rand()*40},${26+rand()*40},${14+rand()*26},${.08+rand()*.18})`;ctx.fillRect(rand()*W,rand()*H,2+rand()*7,2+rand()*5);}
  // Rib grid: vertical + horizontal grooves read as segmentation.
  ctx.strokeStyle='rgba(18,22,12,.85)';ctx.lineWidth=5;
  for(let i=0;i<8;i++){const x=i*W/8;ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,H);ctx.stroke();}
  for(let i=0;i<5;i++){const y=18+i*(H-36)/4;ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(W,y);ctx.stroke();}
  ctx.strokeStyle='rgba(190,198,160,.35)';ctx.lineWidth=2;
  for(let i=0;i<8;i++){const x=i*W/8+4;ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,H);ctx.stroke();}
  // Yellow stripe near the shoulder.
  ctx.fillStyle=FRAG_MODEL.stripeColour;ctx.fillRect(0,26,W,13);
  ctx.fillStyle='rgba(30,30,20,.55)';ctx.fillRect(0,37,W,3);
  // NBS stencil, worn.
  ctx.fillStyle='rgba(226,228,210,.92)';ctx.font='900 34px Arial, sans-serif';ctx.textAlign='center';
  ctx.fillText(FRAG_MODEL.labelText,W/2,150);
  ctx.font='700 15px Arial, sans-serif';ctx.fillStyle='rgba(226,228,210,.75)';
  ctx.fillText('FRAG · 2.4s',W/2,176);
  for(let i=0;i<60;i++){ctx.strokeStyle=`rgba(74,82,56,${.3+rand()*.5})`;ctx.lineWidth=1+rand()*2;const x=rand()*W,y=rand()*H;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+(rand()-.5)*30,y+(rand()-.5)*8);ctx.stroke();}
  const tex=new THREE.CanvasTexture(canvas);tex.colorSpace=THREE.SRGBColorSpace;tex.anisotropy=4;return tex;
  }
 }
 const pixels=new Uint8Array(W*H*4);
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){
  const k=(y*W+x)*4,groove=x%(W/8)<4||(y-18)%((H-36)/4)<4,stripe=y>=26&&y<39;
  const shade=.9+.1*Math.sin(x*.21+y*.17);
  let r=74*shade,g=82*shade,b=56*shade;
  if(groove){r*=.45;g*=.45;b*=.45;}
  if(stripe){r=201;g=162;b=39;}
  pixels[k]=r;pixels[k+1]=g;pixels[k+2]=b;pixels[k+3]=255;
 }
 const tex=new THREE.DataTexture(pixels,W,H,THREE.RGBAFormat);tex.needsUpdate=true;tex.colorSpace=THREE.SRGBColorSpace;return tex;
}
let shared=null;
function sharedAssets(THREE){
 if(shared)return shared;
 const body=new THREE.MeshStandardMaterial({map:makeFragBodyTexture(THREE),roughness:.62,metalness:.28});
 const darkMetal=new THREE.MeshStandardMaterial({color:'#3c4038',roughness:.45,metalness:.55});
 const lever=new THREE.MeshStandardMaterial({color:FRAG_MODEL.leverColour,roughness:.4,metalness:.6});
 const pin=new THREE.MeshStandardMaterial({color:FRAG_MODEL.pinColour,roughness:.3,metalness:.8});
 const stripe=new THREE.MeshStandardMaterial({color:FRAG_MODEL.stripeColour,roughness:.55,metalness:.2});
 // Ribbed oval profile: radius ripples along the height so the lathe
 // itself carries horizontal segmentation, not only the texture.
 const pts=[],R=FRAG_MODEL.bodyRadius;
 for(let i=0;i<=28;i++){
  const t=i/28,y=-.075+t*.15;
  const oval=Math.sin(Math.PI*Math.min(1,Math.max(0,t)))**.62;
  const rib=1-.055*Math.abs(Math.sin(t*Math.PI*5));
  pts.push(new THREE.Vector2(Math.max(.004,R*oval*rib),y));
 }
 shared={body,darkMetal,lever,pin,stripe,
  bodyGeo:new THREE.LatheGeometry(pts,26),
  ringGeo:new THREE.TorusGeometry(1,.09,8,30),
  fuseGeo:new THREE.CylinderGeometry(.021,.026,.042,16),
  fuseTopGeo:new THREE.CylinderGeometry(.013,.017,.02,12),
  leverGeo:new THREE.BoxGeometry(.016,.15,.034),
  leverTipGeo:new THREE.BoxGeometry(.016,.045,.034),
  pinGeo:new THREE.CylinderGeometry(.0035,.0035,.075,8),
  pullRingGeo:new THREE.TorusGeometry(.024,.0035,8,24),
  stripeGeo:new THREE.TorusGeometry(.049,.006,8,30)};
 return shared;
}
// Grenade centred on the body, fuse up. Scale 1 = real size (~21cm with
// fuse); viewmodel passes a larger scale for readability.
export function buildFragModel(THREE,{scale=1}={}){
 const a=sharedAssets(THREE),root=new THREE.Group();root.name='frag-grenade';root.scale.setScalar(scale);
 const add=(geo,mat,name,x=0,y=0,z=0,parent=root)=>{const m=new THREE.Mesh(geo,mat);m.name=name;m.position.set(x,y,z);m.castShadow=true;parent.add(m);return m;};
 add(a.bodyGeo,a.body,'frag-body');
 // Raised rib rings around the body.
 const ribs=new THREE.Group();ribs.name='frag-ribs';root.add(ribs);
 for(const[y,r]of[[-.045,.0495],[-.015,.0545],[.015,.0545],[.045,.0495]]){
  const ring=add(a.ringGeo,a.darkMetal,'frag-rib',0,y,0,ribs);
  ring.scale.set(r,r,r);ring.rotation.x=Math.PI/2;
 }
 const stripe=add(a.stripeGeo,a.stripe,'frag-stripe',0,.058,0);stripe.rotation.x=Math.PI/2;stripe.scale.set(1,1,.7);
 // Fuse head on top.
 const fuse=new THREE.Group();fuse.name='frag-fuse';root.add(fuse);
 add(a.fuseGeo,a.darkMetal,'frag-fuse-body',0,.088,0,fuse);
 add(a.fuseTopGeo,a.lever,'frag-fuse-top',0,.116,0,fuse);
 // Safety lever: pivot at the fuse, spoon running down the body side.
 // Held down by the hand until release, then it flips away.
 const leverPivot=new THREE.Group();leverPivot.name='frag-lever';leverPivot.position.set(.026,.108,0);root.add(leverPivot);
 const spoon=add(a.leverGeo,a.lever,'frag-lever-spoon',.026,-.072,0,leverPivot);spoon.rotation.z=.10;
 const tip=add(a.leverTipGeo,a.lever,'frag-lever-tip',.018,-.152,0,leverPivot);tip.rotation.z=.42;
 // Pull pin through the fuse head with its ring hanging at the side.
 const pinGroup=new THREE.Group();pinGroup.name='frag-pin';pinGroup.position.set(0,.102,0);root.add(pinGroup);
 const pinShaft=add(a.pinGeo,a.pin,'frag-pin-shaft',-.01,0,0,pinGroup);pinShaft.rotation.z=Math.PI/2;
 const ring=add(a.pullRingGeo,a.pin,'frag-ring',-.058,-.02,0,pinGroup);ring.rotation.y=.5;ring.rotation.x=.35;
 root.userData={leverPivot,pinGroup,pinBaseX:0};
 applyFragPin(root,0,false);
 return root;
}
// Drive the pin/lever from the pure sequence: progress 0..1 pulls the
// pin out sideways; leverReleased flips the spoon away and drops the pin.
export function applyFragPin(model,progress,leverReleased=false){
 const u=model?.userData;if(!u?.pinGroup)return;
 const state=fragPinState(progress,leverReleased);
 u.pinGroup.position.x=(u.pinBaseX||0)+state.pinOut*.085;
 u.pinGroup.rotation.z=-state.pinOut*.5;
 u.pinGroup.visible=state.pinVisible;
 if(u.leverPivot)u.leverPivot.rotation.z=state.leverAngle;
 return state;
}
