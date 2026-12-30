import {CITADEL} from './world-citadel.js?v=40.4';
import {batchMeshSiblings} from './render-budget.js?v=40.4';
import {buildSky,buildMotes,buildFlag,ambienceClock,lampFlicker,beaconPulse} from './ambience.js?v=40.4';
import {buildRamp} from './terrain-view.js?v=40.4';
export function buildCitadel({THREE,scene,box,cylinder,ring,label:makeLabel,mat,materials}){
 const root=new THREE.Group();root.name='citadel-garrison';scene.add(root);
 const label=(...args)=>{const sign=makeLabel(...args);sign.traverse(o=>{if(o.isMesh)o.material.side=THREE.FrontSide;});return sign;};
 // Highland daylight: pale sky dome with slow cloud drift and image-based
 // bounce, warmer/stronger sun for shadow contrast, tighter shadow camera.
 scene.background=new THREE.Color('#a9bfc9');scene.fog=new THREE.Fog('#a9bfc9',95,220);
 const sky=buildSky(THREE,scene,{top:'#5f87a8',horizon:'#cfdde2',ground:'#4c5545',
  sunColor:'#ffe7c4',cloudColor:'#e8eef0',sunDir:[-.58,.62,.33],cloudAmount:.38,envIntensity:.42});
 scene.add(new THREE.HemisphereLight('#c9e1f0','#4c5545',1.22));
 const sun=new THREE.DirectionalLight('#ffe7c4',3.2);sun.position.set(-42,55,24);sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);Object.assign(sun.shadow.camera,{left:-66,right:66,top:60,bottom:-60,near:1,far:180});sun.shadow.bias=-.0002;sun.shadow.normalBias=.04;sun.shadow.radius=2.5;scene.add(sun,sun.target);
 const fill=new THREE.DirectionalLight('#9fc3d8',.4);fill.position.set(36,22,-30);scene.add(fill);
 mat('fortFloor','#697371',0,.98);mat('fortWall','#939f9e',.05,.92);mat('fortSlate','#3d505c',.18,.83);mat('fortOlive','#68765a',.12,.87);mat('fortTrim','#bac4b3',.18,.78);mat('fortPaint','#d3c39a',0,.95);mat('fortGlass','#284857',.45,.35);mat('fortLight','#ffd39b',.05,.7,'#ffce8b',1.3);mat('fortEarth','#627065',0,1);
 mat('fortStone','#7e8b88',.04,.95);mat('fortStoneDark','#5d6d6c',.04,.95);mat('fortBanner','#c65a28',0,.9);
 // Repeatable granular concrete, authored once and shared by every floor panel.
 let seed=401;const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
 const canvas=document.createElement('canvas');canvas.width=canvas.height=256;const ctx=canvas.getContext('2d');ctx.fillStyle='#bcc3bb';ctx.fillRect(0,0,256,256);for(let i=0;i<6000;i++){ctx.fillStyle=i%2?'#17252720':'#fff2d421';ctx.fillRect(rand()*256,rand()*256,1+rand()*2,1+rand()*2);}ctx.strokeStyle='#32423a25';ctx.strokeRect(1,1,254,254);const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;texture.wrapS=texture.wrapT=THREE.RepeatWrapping;texture.repeat.set(20,18);materials.fortFloor.map=texture;
 box(0,-.25,0,120,.5,104,materials.fortFloor,root).castShadow=false;box(0,-.65,0,320,.4,320,materials.fortEarth,root).castShadow=false;
 // Battlements: merlons along a wall top edge, inside the solid footprint.
 const merlons=(x,z,w,d,top,step)=>{const alongX=w>=d,len=Math.max(w,d);
  for(let t=-len/2+step/2;t<len/2;t+=step)
   box(alongX?x+t:x,top+.32,alongX?z:z+t,alongX?step*.55:Math.min(w,.55),.64,alongX?Math.min(d,.55):step*.55,materials.fortStoneDark,root);};
 for(const c of CITADEL.COVER){const y=c.y||0,stoneHash=Math.abs(Math.round(c.x*3+c.z*7))%3,
  base=c.kind==='rail'?materials.fortSlate:c.kind==='tower'||c.kind==='perimeter'?[materials.fortStone,materials.fortWall,materials.fortStoneDark][stoneHash]:['cargo','crate','machine'].includes(c.kind)?materials.fortOlive:c.kind==='wall'&&stoneHash===0?materials.fortStone:materials.fortWall;
  box(c.x,y+c.h/2,c.z,c.w,c.h,c.d,base,root);
  box(c.x,y+c.h-.08,c.z,c.w+.035,.16,c.d+.035,materials.fortTrim,root);
  if(['wall','perimeter'].includes(c.kind)){box(c.x,y+.3,c.z,c.w+.025,.6,c.d+.025,materials.fortSlate,root);}
  if(c.kind==='perimeter')merlons(c.x,c.z,c.w,c.d,y+c.h,4);
  if(c.kind==='wall'&&c.h>=4)merlons(c.x,c.z,c.w,c.d,y+c.h,2.2);
  if(c.kind==='tower'){for(const face of [-1,1]){box(c.x,y+c.h-1.4,c.z+face*(c.d/2+.025),c.w*.75,.8,.04,materials.fortGlass,root);box(c.x,y+c.h-2,c.z+face*(c.d/2+.05),c.w*.8,.06,.08,materials.fortLight,root);}
   box(c.x,y+c.h+.12,c.z,c.w+.5,.24,c.d+.5,materials.fortSlate,root);
   for(let band=3;band<c.h-1;band+=3)box(c.x,y+band,c.z,c.w+.06,.18,c.d+.06,materials.fortTrim,root);
   merlons(c.x,c.z-c.d/2+.28,c.w,.55,y+c.h+.24,1.5);merlons(c.x,c.z+c.d/2-.28,c.w,.55,y+c.h+.24,1.5);
   merlons(c.x-c.w/2+.28,c.z,.55,c.d,y+c.h+.24,1.5);merlons(c.x+c.w/2-.28,c.z,.55,c.d,y+c.h+.24,1.5);}
  if(['crate','cargo'].includes(c.kind)){for(const x of [-.32,.32])box(c.x+c.w*x,y+c.h/2,c.z+c.d/2+.025,.08,c.h-.1,.05,materials.fortTrim,root);box(c.x,y+c.h*.66,c.z+c.d/2+.035,c.w*.6,.05,.035,materials.fortPaint,root);}
  if(c.kind==='barrier')for(let x=c.x-c.w/2+.2;x<c.x+c.w/2-.1;x+=.65)box(x,y+c.h-.3,c.z+c.d/2+.02,.28,.18,.03,materials.fortPaint,root);
 }
 // South gate: stone lintel spans the two gate pillars well above head
 // height, so the entrance lane stays open; banners mark the fort identity.
 box(0,8.15,36.5,17.6,1.3,3.1,materials.fortStoneDark,root);
 box(0,8.92,36.5,18,.24,3.4,materials.fortSlate,root);
 merlons(0,36.5,17.6,3.1,9.04,2.2);
 const banners=[];
 const banner=(x,y,z,ry=0)=>banners.push(buildFlag(THREE,root,{x,y:y+1.6,z,w:1.25,h:3.2,
  color:'#c65a28',stripe:'#d3c39a',ry,seed:banners.length+1,hanging:true,poleColor:'#3d505c'}));
 banner(-7,5.2,37.86);banner(7,5.2,37.86);
 banner(-12,6.2,-45.68,Math.PI);banner(12,6.2,-45.68,Math.PI);
 banner(-2.9,8.6,-20.93);banner(2.9,8.6,-20.93);
 for(const p of CITADEL.PLATFORMS){box((p.x0+p.x1)/2,p.h/2,(p.z0+p.z1)/2,p.x1-p.x0,p.h,p.z1-p.z0,materials.fortWall,root);box((p.x0+p.x1)/2,p.h+.008,(p.z0+p.z1)/2,p.x1-p.x0,.016,p.z1-p.z0,materials.fortFloor,root);}
 for(const r of CITADEL.RAMPS)buildRamp({THREE,scene:root,box},r,materials.fortWall,materials.fortPaint);
 for(const r of CITADEL.ROOFS){box(r.x,r.y,r.z,r.w,.3,r.d,materials.fortSlate,root);for(let x=r.x-r.w/2+.7;x<r.x+r.w/2;x+=2)box(x,r.y+.19,r.z,.09,.09,r.d,materials.fortTrim,root);for(const z of [r.z-6,r.z+6]){box(r.x,r.y-.3,z,r.w-2,.06,.16,materials.fortLight,root);const light=new THREE.PointLight('#ffd2a0',21,17,2);light.position.set(r.x,r.y-.7,z);scene.add(light);}}
 // Parade stripes, yard parking bays and fort paving make routes readable.
 for(const x of [-24,25])for(let z=-44;z<44;z+=5)box(x,.022,z,.12,.02,2,materials.fortPaint,root).castShadow=false;
 for(let z=14;z<=46;z+=6)box(0,.025,z,.12,.02,2.4,materials.fortPaint,root).castShadow=false;
 for(const z of [-31,-26,-21,-16,-11])box(0,3.022,z,29,.02,.035,materials.fortTrim,root).castShadow=false;
 for(const x of [-10,-5,5,10])box(x,3.022,-20,.035,.02,27,materials.fortTrim,root).castShadow=false;
 for(const z of [11,16,21,26])box(43,.025,z,10,.02,.08,materials.fortPaint,root).castShadow=false;
 // Landmark radar is above the solid command tower, never an invisible obstacle.
 cylinder(0,12.5,-24,.5,1,materials.fortSlate,root,12);const radar=new THREE.Mesh(new THREE.SphereGeometry(2.8,16,10,0,Math.PI*2,0,Math.PI/2),materials.fortTrim);radar.position.set(0,12.7,-24);radar.castShadow=true;root.add(radar);
 const sweep=new THREE.Group();sweep.position.set(0,13.15,-24);root.add(sweep);
 box(1.15,0,0,2.3,.07,.16,materials.fortSlate,sweep);box(2.25,.14,0,.1,.34,.1,materials.fortBanner,sweep);
 mat('fortBeacon','#ff5a3c',.1,.5,'#ff4a2a',2);
 cylinder(2.8,15,-24,.06,6,materials.fortSlate,root,8);box(2.8,17.8,-24,.18,.2,.18,materials.fortBeacon,root);
 for(const [x,z]of [[-23,38],[24,38],[-28,-34],[29,-35],[34,-16]]){box(x,4.5,z,.15,9,.15,materials.fortSlate,root);box(x,8.9,z,1.2,.16,.6,materials.fortLight,root);}
 label('CITADEL',0,8.15,38.22,9,1.05,'#e3e5d2','#324957',88);
 label('CITADEL / HIGHLANDS',0,3.9,-51.5,16,1.1,'#e3e5d2','#324957',88);
 label('01 / BARRACKS',-40,4.05,28.34,13,.65,'#ede5c8','#344b58',80);
 label('02 / MOTOR POOL',41,4.35,28.34,13,.65,'#ede5c8','#344b58',76);
 label('FORT COURT',0,6.2,-20.94,7,.7,'#e1e9d9','#354b57',93);
 label('RELAY / EAST',43,3.25,-24.78,10,.65,'#ede5c8','#344b58',85);
 label('SOUTH CHECKPOINT',-13,3.3,34.39,12,.6,'#e9debf','#344b58',75);
 const groundLabel=label('CITADEL',0,.04,42,8,1.4,'#cfc6a5',null,120);groundLabel.rotation.x=-Math.PI/2;
 // Mountains and an instanced pine treeline are outside the playable boundary.
 const mountainMat=new THREE.MeshStandardMaterial({color:'#6c858b',roughness:1});for(let i=0;i<14;i++){const a=i/14*Math.PI*2;const m=new THREE.Mesh(new THREE.ConeGeometry(24+rand()*24,38+rand()*45,5),mountainMat);m.position.set(Math.sin(a)*(135+rand()*25),8,Math.cos(a)*(125+rand()*25));root.add(m);}
 const pines=new THREE.InstancedMesh(new THREE.ConeGeometry(2.6,10,6),new THREE.MeshStandardMaterial({color:'#3f5b53',roughness:1}),100),matrix=new THREE.Matrix4();for(let i=0;i<100;i++){const a=i/100*Math.PI*2,r=80+rand()*24,h=.7+rand()*.6;matrix.compose(new THREE.Vector3(Math.sin(a)*r,3,Math.cos(a)*r),new THREE.Quaternion(),new THREE.Vector3(h,h,h));pines.setMatrixAt(i,matrix);}pines.computeBoundingSphere();root.add(pines);
 batchMeshSiblings(THREE,root);
 const motes=buildMotes(THREE,scene,{count:360,bounds:{x:58,z:50,y0:.2,y1:8},
  color:'#dfe9e4',size:1.8,opacity:.11,wind:[.7,.02,.3],seed:401});
 const clock=ambienceClock(),dust=new THREE.Group();scene.add(dust);
 return{sun,dust,environment:{
  setQuality(quality){sky.setQuality(quality);motes.setQuality(quality);},
  update(time,camera,motion=true){
   const t=clock.tick(time,motion);
   sky.update(t,camera);motes.update(t);
   for(const banner of banners)banner.update(t);
   sweep.rotation.y=t*.55;
   materials.fortLight.emissiveIntensity=1.3*lampFlicker(t,3);
   materials.fortBeacon.emissiveIntensity=.25+beaconPulse(t,1.3)*3.2;
  }}};
}
