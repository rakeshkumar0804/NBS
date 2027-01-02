// Original procedural molotov bottle: dark green glass body, brown neck,
// worn NBS label, cloth in the mouth, small flame. No real brands, no
// external assets — geometry and textures are generated in code and shared
// by the in-hand viewmodel, TPP hands, AI windup and the thrown projectile.
export const MOLOTOV_MODEL=Object.freeze({
 labelText:'NBS',
 bodyColour:'#173d24',neckColour:'#5a3a1e',clothColour:'#d8c9a3',
 parts:Object.freeze(['molotov-body','molotov-shoulder','molotov-neck','molotov-lip','molotov-label','molotov-cloth','molotov-flame','molotov-glow']),
 height:.36,bodyRadius:.052
});
// Tumble while thrown: fast end-over-end spin with a slower yaw wobble.
export function molotovSpin(time,seed=0){
 return{x:time*11+seed,y:time*3.7+seed*1.7,z:Math.sin(time*5.3+seed)*.6};
}
export function molotovFlameScale(time,seed=0){
 return .86+Math.sin(time*17+seed*9)*.10+Math.sin(time*29+seed*23)*.06;
}
// Worn paper label: cream stock, stains, torn dark edges, skull mark + NBS.
export function makeMolotovLabelTexture(THREE,doc=globalThis.document){
 const W=256,H=160;
 if(doc&&doc.createElement){
  const canvas=doc.createElement('canvas');canvas.width=W;canvas.height=H;
  const ctx=canvas.getContext('2d');
  if(ctx&&typeof ctx.ellipse==='function'&&typeof ctx.fillText==='function'){
  ctx.fillStyle='#e6dcc0';ctx.fillRect(0,0,W,H);
  let seed=987654;const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
  for(let i=0;i<70;i++){ctx.fillStyle=`rgba(120,92,52,${.05+rand()*.16})`;ctx.beginPath();ctx.ellipse(rand()*W,rand()*H,4+rand()*26,3+rand()*12,rand()*3,0,Math.PI*2);ctx.fill();}
  ctx.strokeStyle='rgba(74,54,30,.75)';ctx.lineWidth=5;ctx.strokeRect(7,7,W-14,H-14);
  ctx.strokeStyle='rgba(150,44,24,.8)';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(18,H-26);ctx.lineTo(W-18,H-26);ctx.stroke();
  // Skull mark: cranium, jaw, two eye sockets, nose.
  ctx.fillStyle='#2c2620';ctx.beginPath();ctx.ellipse(W/2,58,30,34,0,0,Math.PI*2);ctx.fill();
  ctx.fillRect(W/2-17,82,34,20);
  ctx.fillStyle='#e6dcc0';
  for(const dx of[-13,13]){ctx.beginPath();ctx.ellipse(W/2+dx,58,8,10,0,0,Math.PI*2);ctx.fill();}
  ctx.beginPath();ctx.moveTo(W/2,68);ctx.lineTo(W/2-5,80);ctx.lineTo(W/2+5,80);ctx.closePath();ctx.fill();
  for(let i=-2;i<=2;i++)ctx.fillRect(W/2+i*7-2,90,4,10);
  ctx.fillStyle='#2c2620';ctx.font='900 44px Arial, sans-serif';ctx.textAlign='center';
  ctx.fillText(MOLOTOV_MODEL.labelText,W/2,142);
  ctx.font='700 13px Arial, sans-serif';ctx.fillStyle='rgba(74,54,30,.85)';
  ctx.fillText('NINE BLOCKS SILENT',W/2,24);
  // Worn scratches over the print.
  for(let i=0;i<46;i++){ctx.strokeStyle=`rgba(230,220,192,${.25+rand()*.5})`;ctx.lineWidth=1+rand()*2;const x=rand()*W,y=rand()*H;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+(rand()-.5)*36,y+(rand()-.5)*10);ctx.stroke();}
  const tex=new THREE.CanvasTexture(canvas);tex.colorSpace=THREE.SRGBColorSpace;tex.anisotropy=4;return tex;
  }
 }
 const pixels=new Uint8Array(W*H*4);
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){
  const k=(y*W+x)*4,edge=x<8||x>W-9||y<8||y>H-9;
  const skull=Math.hypot(x-W/2,(y-58)*1.15)<32,eye=Math.hypot(Math.abs(x-W/2)-13,y-58)<9;
  const stain=.85+.15*Math.sin(x*.09+y*.13);
  let r=230*stain,g=220*stain,b=192*stain;
  if(edge){r=74;g=54;b=30;}else if(skull&&!eye){r=44;g=38;b=32;}
  pixels[k]=r;pixels[k+1]=g;pixels[k+2]=b;pixels[k+3]=255;
 }
 const tex=new THREE.DataTexture(pixels,W,H,THREE.RGBAFormat);tex.needsUpdate=true;tex.colorSpace=THREE.SRGBColorSpace;return tex;
}
function makeFlameTexture(THREE,doc=globalThis.document){
 const W=64,H=128;
 if(doc&&doc.createElement){
  const canvas=doc.createElement('canvas');canvas.width=W;canvas.height=H;
  const ctx=canvas.getContext('2d');
  if(ctx&&typeof ctx.createLinearGradient==='function'&&ctx.createLinearGradient(0,0,0,H)?.addColorStop){ctx.clearRect(0,0,W,H);
  const layers=[[.5,'rgba(220,70,10,.85)'],[.34,'rgba(255,140,30,.95)'],[.18,'rgba(255,215,120,1)']];
  for(const[half,colour]of layers){
   const grad=ctx.createLinearGradient(0,0,0,H);grad.addColorStop(0,'rgba(255,180,60,0)');grad.addColorStop(.55,colour);grad.addColorStop(1,colour);
   ctx.fillStyle=grad;ctx.beginPath();
   ctx.moveTo(W/2,2);ctx.bezierCurveTo(W*(.5+half),H*.42,W*(.5+half*.8),H*.82,W/2,H-4);
   ctx.bezierCurveTo(W*(.5-half*.8),H*.82,W*(.5-half),H*.42,W/2,2);ctx.fill();
  }
  const tex=new THREE.CanvasTexture(canvas);tex.colorSpace=THREE.SRGBColorSpace;return tex;
  }
 }
 const pixels=new Uint8Array(W*H*4);
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){
  const v=y/(H-1),u=Math.abs(x/(W-1)*2-1),half=.55*Math.pow(1-v,.5),d=u/Math.max(.01,half);
  const a=Math.max(0,1-d),k=(y*W+x)*4,heat=Math.max(0,Math.min(1,(1-v)*.8+a*.4-.25));
  pixels[k]=200+55*heat;pixels[k+1]=40+180*Math.pow(heat,1.6);pixels[k+2]=10+100*Math.pow(heat,4);pixels[k+3]=Math.round(Math.pow(a,1.5)*255);
 }
 const tex=new THREE.DataTexture(pixels,W,H,THREE.RGBAFormat);tex.needsUpdate=true;tex.colorSpace=THREE.SRGBColorSpace;return tex;
}
let shared=null;
function sharedAssets(THREE){
 if(shared)return shared;
 const glass=new THREE.MeshPhysicalMaterial({color:MOLOTOV_MODEL.bodyColour,roughness:.16,metalness:.05,transparent:true,opacity:.9,clearcoat:.7,clearcoatRoughness:.25,emissive:'#0a2412',emissiveIntensity:.35});
 const neck=new THREE.MeshPhysicalMaterial({color:MOLOTOV_MODEL.neckColour,roughness:.22,metalness:.05,transparent:true,opacity:.94,clearcoat:.5,emissive:'#2a1606',emissiveIntensity:.3});
 const label=new THREE.MeshStandardMaterial({map:makeMolotovLabelTexture(THREE),roughness:.92,metalness:0});
 const cloth=new THREE.MeshStandardMaterial({color:MOLOTOV_MODEL.clothColour,roughness:1,metalness:0});
 const clothDark=new THREE.MeshStandardMaterial({color:'#a68f63',roughness:1,metalness:0});
 const flameTex=makeFlameTexture(THREE);
 const flame=new THREE.SpriteMaterial({map:flameTex,transparent:true,opacity:.95,blending:THREE.AdditiveBlending,depthWrite:false,toneMapped:false});
 const glow=new THREE.SpriteMaterial({map:flameTex,color:'#ff8a30',transparent:true,opacity:.32,blending:THREE.AdditiveBlending,depthWrite:false,toneMapped:false});
 // Lathe profile: base, straight body, shoulder curve into the neck.
 const pts=[];const R=MOLOTOV_MODEL.bodyRadius;
 pts.push(new THREE.Vector2(0,-.18),new THREE.Vector2(R*.82,-.18),new THREE.Vector2(R,-.165),new THREE.Vector2(R,.02));
 for(let i=1;i<=5;i++){const t=i/5;pts.push(new THREE.Vector2(R+(.021-R)*(t*t*(3-2*t)),.02+t*.075));}
 pts.push(new THREE.Vector2(.021,.135),new THREE.Vector2(.023,.15),new THREE.Vector2(.023,.165),new THREE.Vector2(.019,.17));
 shared={glass,neck,label,cloth,clothDark,flame,glow,
  bodyGeo:new THREE.LatheGeometry(pts,22),
  neckGeo:new THREE.CylinderGeometry(.0205,.024,.085,18),
  lipGeo:new THREE.TorusGeometry(.0215,.005,8,20),
  labelGeo:new THREE.CylinderGeometry(R+.0016,R+.0016,.115,22,1,true,-.65,4.6),
  clothGeo:new THREE.SphereGeometry(.021,10,8),
  stripGeo:new THREE.BoxGeometry(.026,.085,.006)};
 return shared;
}
// Bottle centred on its middle, mouth up. Scale 1 = real size (~36cm tall
// with flame); viewmodel passes a larger scale for readability.
export function buildMolotovModel(THREE,{scale=1}={}){
 const a=sharedAssets(THREE),root=new THREE.Group();root.name='molotov-bottle';root.scale.setScalar(scale);
 const add=(geo,mat,name,x=0,y=0,z=0)=>{const m=new THREE.Mesh(geo,mat);m.name=name;m.position.set(x,y,z);m.castShadow=true;root.add(m);return m;};
 add(a.bodyGeo,a.glass,'molotov-body');
 add(a.neckGeo,a.neck,'molotov-neck',0,.122,0);
 const lip=add(a.lipGeo,a.neck,'molotov-lip',0,.166,0);lip.rotation.x=Math.PI/2;
 const shoulder=add(a.neckGeo,a.neck,'molotov-shoulder',0,.062,0);shoulder.scale.set(1.55,.62,1.55);
 const label=add(a.labelGeo,a.label,'molotov-label',0,-.055,0);label.castShadow=false;
 // Cloth stuffed in the mouth: crumpled lumps plus a hanging strip.
 const cloth=new THREE.Group();cloth.name='molotov-cloth';root.add(cloth);
 for(const[x,y,z,s]of[[0,.176,0,1],[.013,.186,.006,.72],[-.012,.184,-.005,.66],[.004,.196,-.008,.55]]){
  const lump=new THREE.Mesh(a.clothGeo,a.cloth);lump.position.set(x,y,z);lump.scale.set(s,s*.82,s);lump.rotation.set(x*20,y*14,z*18);cloth.add(lump);
 }
 const strip=new THREE.Mesh(a.stripGeo,a.clothDark);strip.name='molotov-cloth-strip';
 strip.position.set(.026,.128,.008);strip.rotation.z=.28;strip.rotation.x=.12;cloth.add(strip);
 const flame=new THREE.Sprite(a.flame.clone());flame.name='molotov-flame';flame.position.set(0,.245,0);flame.scale.set(.075,.16,1);root.add(flame);
 const glow=new THREE.Sprite(a.glow.clone());glow.name='molotov-glow';glow.position.set(0,.225,0);glow.scale.set(.24,.24,1);root.add(glow);
 root.userData={flame,glow,cloth};
 return root;
}
export function animateMolotovFlame(model,time,seed=0){
 const u=model?.userData;if(!u?.flame)return;
 const s=molotovFlameScale(time,seed);
 u.flame.scale.set(.075*(2-s)*.92,.16*s,1);
 u.flame.position.x=Math.sin(time*13+seed*7)*.006;
 u.glow.material.opacity=.26+.10*Math.sin(time*11+seed*5);
 u.glow.scale.setScalar(.22+.035*Math.sin(time*9+seed*3));
}
