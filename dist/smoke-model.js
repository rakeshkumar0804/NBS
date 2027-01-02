// Original procedural smoke canister: grey-green metal cylinder can,
// top fuse head, safety lever down the side, pull pin with ring, pale
// band and a worn NBS / SMOKE stencil. No real brand markings, no
// external assets — geometry and texture are generated in code and
// shared by the in-hand viewmodel, TPP hands, AI windup and the
// thrown canister.
export const SMOKE_MODEL=Object.freeze({
 labelText:'NBS',subText:'SMOKE',
 bodyColour:'#5c6658',leverColour:'#767a6c',pinColour:'#b9bcb2',bandColour:'#cfd2c4',
 parts:Object.freeze(['smoke-can','smoke-rims','smoke-fuse','smoke-lever','smoke-pin','smoke-ring','smoke-band']),
 height:.24,bodyRadius:.052,
 pinPullSeconds:.35
});
// Pin-pull sequence, pure so tests can pin it: the pin slides out over
// pinPullSeconds while the lever stays held down by the hand; the lever
// only flips away once the can is released (leverReleased), and the
// pop fuse starts at release — holding the aim never pops it in hand.
export function smokePinState(progress,leverReleased=false){
 const p=Math.max(0,Math.min(1,progress));
 const ease=p*p*(3-2*p);
 return{pinOut:ease,leverAngle:leverReleased?-2.0:0,pinVisible:!leverReleased};
}
// Tumble while thrown: end-over-end with a slower yaw, a touch slower
// than the frag so the can reads as a heavier tin.
export function smokeSpin(time,seed=0){
 return{x:time*8.2+seed,y:time*3.9+seed*1.7,z:Math.sin(time*4.1+seed)*.45};
}
// Can texture: grey-green paint, vertical seams, dents and scratches,
// pale identification band and a worn NBS / SMOKE stencil. Canvas when
// available, generated pixels headless (tests), never an external asset.
export function makeSmokeBodyTexture(THREE,doc=globalThis.document){
 const W=256,H=256;
 if(doc&&doc.createElement){
  const canvas=doc.createElement('canvas');canvas.width=W;canvas.height=H;
  const ctx=canvas.getContext('2d');
  if(ctx&&typeof ctx.fillText==='function'){
  ctx.fillStyle=SMOKE_MODEL.bodyColour;ctx.fillRect(0,0,W,H);
  let seed=918273;const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
  for(let i=0;i<900;i++){ctx.fillStyle=`rgba(${34+rand()*44},${40+rand()*44},${30+rand()*34},${.08+rand()*.18})`;ctx.fillRect(rand()*W,rand()*H,2+rand()*7,2+rand()*5);}
  // Vertical can seams.
  ctx.strokeStyle='rgba(24,30,24,.7)';ctx.lineWidth=3;
  for(let i=0;i<4;i++){const x=i*W/4;ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,H);ctx.stroke();}
  ctx.strokeStyle='rgba(205,212,190,.28)';ctx.lineWidth=2;
  for(let i=0;i<4;i++){const x=i*W/4+3;ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,H);ctx.stroke();}
  // Pale band near the top, worn at the edges.
  ctx.fillStyle=SMOKE_MODEL.bandColour;ctx.fillRect(0,30,W,26);
  ctx.fillStyle='rgba(40,46,38,.5)';ctx.fillRect(0,54,W,3);ctx.fillRect(0,30,W,2);
  // NBS / SMOKE stencil, worn.
  ctx.fillStyle='rgba(232,234,218,.94)';ctx.font='900 36px Arial, sans-serif';ctx.textAlign='center';
  ctx.fillText(SMOKE_MODEL.labelText,W/2,138);
  ctx.font='800 24px Arial, sans-serif';ctx.fillStyle='rgba(232,234,218,.85)';
  ctx.fillText(SMOKE_MODEL.subText,W/2,172);
  ctx.font='700 14px Arial, sans-serif';ctx.fillStyle='rgba(232,234,218,.65)';
  ctx.fillText('COVER · 15s',W/2,198);
  // Dents and scratches over the paint and stencil.
  for(let i=0;i<70;i++){ctx.strokeStyle=`rgba(52,60,48,${.3+rand()*.5})`;ctx.lineWidth=1+rand()*2;const x=rand()*W,y=rand()*H;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+(rand()-.5)*34,y+(rand()-.5)*10);ctx.stroke();}
  for(let i=0;i<26;i++){ctx.fillStyle=`rgba(20,26,20,${.12+rand()*.2})`;ctx.beginPath();ctx.ellipse(rand()*W,rand()*H,3+rand()*9,2+rand()*5,rand()*3,0,Math.PI*2);ctx.fill();}
  const tex=new THREE.CanvasTexture(canvas);tex.colorSpace=THREE.SRGBColorSpace;tex.anisotropy=4;return tex;
  }
 }
 const pixels=new Uint8Array(W*H*4);
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){
  const k=(y*W+x)*4,seam=x%(W/4)<3,band=y>=30&&y<56;
  const shade=.9+.1*Math.sin(x*.19+y*.15);
  let r=92*shade,g=102*shade,b=88*shade;
  if(seam){r*=.55;g*=.55;b*=.55;}
  if(band){r=207;g=210;b=196;}
  pixels[k]=r;pixels[k+1]=g;pixels[k+2]=b;pixels[k+3]=255;
 }
 const tex=new THREE.DataTexture(pixels,W,H,THREE.RGBAFormat);tex.needsUpdate=true;tex.colorSpace=THREE.SRGBColorSpace;return tex;
}
let shared=null;
function sharedAssets(THREE){
 if(shared)return shared;
 const body=new THREE.MeshStandardMaterial({map:makeSmokeBodyTexture(THREE),roughness:.48,metalness:.55});
 const darkMetal=new THREE.MeshStandardMaterial({color:'#454a42',roughness:.42,metalness:.62});
 const lever=new THREE.MeshStandardMaterial({color:SMOKE_MODEL.leverColour,roughness:.38,metalness:.65});
 const pin=new THREE.MeshStandardMaterial({color:SMOKE_MODEL.pinColour,roughness:.3,metalness:.8});
 const band=new THREE.MeshStandardMaterial({color:SMOKE_MODEL.bandColour,roughness:.5,metalness:.35});
 const R=SMOKE_MODEL.bodyRadius;
 shared={body,darkMetal,lever,pin,band,
  canGeo:new THREE.CylinderGeometry(R,R,.17,28,1),
  rimGeo:new THREE.TorusGeometry(R-.002,.007,8,32),
  lidGeo:new THREE.CylinderGeometry(R*.92,R,.018,28),
  baseGeo:new THREE.CylinderGeometry(R,R*.94,.016,28),
  fuseGeo:new THREE.CylinderGeometry(.02,.025,.04,16),
  fuseTopGeo:new THREE.CylinderGeometry(.012,.016,.02,12),
  leverGeo:new THREE.BoxGeometry(.015,.155,.032),
  leverTipGeo:new THREE.BoxGeometry(.015,.04,.032),
  pinGeo:new THREE.CylinderGeometry(.0035,.0035,.075,8),
  pullRingGeo:new THREE.TorusGeometry(.024,.0035,8,24),
  bandGeo:new THREE.CylinderGeometry(R+.0015,R+.0015,.026,28,1,true)};
 return shared;
}
// Can centred on the body, fuse up. Scale 1 = real size (~24cm with
// fuse); viewmodel passes a larger scale for readability.
export function buildSmokeModel(THREE,{scale=1}={}){
 const a=sharedAssets(THREE),root=new THREE.Group();root.name='smoke-canister';root.scale.setScalar(scale);
 const add=(geo,mat,name,x=0,y=0,z=0,parent=root)=>{const m=new THREE.Mesh(geo,mat);m.name=name;m.position.set(x,y,z);m.castShadow=true;parent.add(m);return m;};
 add(a.canGeo,a.body,'smoke-can');
 // Rolled rims top and bottom, lid and base caps.
 const rims=new THREE.Group();rims.name='smoke-rims';root.add(rims);
 for(const y of[.085,-.085]){const rim=add(a.rimGeo,a.darkMetal,'smoke-rim',0,y,0,rims);rim.rotation.x=Math.PI/2;}
 add(a.lidGeo,a.darkMetal,'smoke-lid',0,.092,0,rims);
 add(a.baseGeo,a.darkMetal,'smoke-base',0,-.09,0,rims);
 // Pale band around the upper can.
 add(a.bandGeo,a.band,'smoke-band',0,.055,0);
 // Fuse head on top with the smoke outlet holes around it.
 const fuse=new THREE.Group();fuse.name='smoke-fuse';root.add(fuse);
 add(a.fuseGeo,a.darkMetal,'smoke-fuse-body',0,.118,0,fuse);
 add(a.fuseTopGeo,a.lever,'smoke-fuse-top',0,.146,0,fuse);
 // Safety lever: pivot at the fuse, spoon running down the can side.
 // Held down by the hand until release, then it flips away.
 const leverPivot=new THREE.Group();leverPivot.name='smoke-lever';leverPivot.position.set(.025,.138,0);root.add(leverPivot);
 const spoon=add(a.leverGeo,a.lever,'smoke-lever-spoon',.028,-.08,0,leverPivot);spoon.rotation.z=.06;
 const tip=add(a.leverTipGeo,a.lever,'smoke-lever-tip',.024,-.165,0,leverPivot);tip.rotation.z=.3;
 // Pull pin through the fuse head with its ring hanging at the side.
 const pinGroup=new THREE.Group();pinGroup.name='smoke-pin';pinGroup.position.set(0,.132,0);root.add(pinGroup);
 const pinShaft=add(a.pinGeo,a.pin,'smoke-pin-shaft',-.01,0,0,pinGroup);pinShaft.rotation.z=Math.PI/2;
 const ring=add(a.pullRingGeo,a.pin,'smoke-ring',-.058,-.02,0,pinGroup);ring.rotation.y=.5;ring.rotation.x=.35;
 root.userData={leverPivot,pinGroup,pinBaseX:0};
 applySmokePin(root,0,false);
 return root;
}
// Drive the pin/lever from the pure sequence: progress 0..1 pulls the
// pin out sideways; leverReleased flips the spoon away and drops the pin.
export function applySmokePin(model,progress,leverReleased=false){
 const u=model?.userData;if(!u?.pinGroup)return;
 const state=smokePinState(progress,leverReleased);
 u.pinGroup.position.x=(u.pinBaseX||0)+state.pinOut*.085;
 u.pinGroup.rotation.z=-state.pinOut*.5;
 u.pinGroup.visible=state.pinVisible;
 if(u.leverPivot)u.leverPivot.rotation.z=state.leverAngle;
 return state;
}
