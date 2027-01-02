import {SUBSTATION} from './world-substation.js?v=44.0';
import {batchMeshSiblings} from './render-budget.js?v=44.0';
import {buildRamp} from './terrain-view.js?v=44.0';
import {GRID_SECTORS,sectorAt,FLOOR_ZONES} from './live-grid.js?v=44.0';
// Substation at dusk, built for Live Grid: the whole yard is dim blue
// with a low warm sun, so a sector whose breaker has tripped reads
// instantly. Every wall, prop, lamp head and floor slab uses a
// per-sector material clone; environment.update(grid) scales those
// materials toward near-black for a dark sector (no extra lights, and
// batching still merges each sector's meshes by material). Breaker
// lamps and labels stay readable in the dark on purpose: green = live,
// red = tripped, so the player can always find the panel again.
export function buildSubstation({THREE,scene,box,cylinder,ring,label:makeLabel,mat,materials,hazardMat}){
 const root=new THREE.Group();root.name='substation-grid';scene.add(root);
 const label=(...args)=>{const sign=makeLabel(...args);sign.traverse(o=>{if(o.isMesh)o.material.side=THREE.FrontSide;});return sign;};
 scene.background=new THREE.Color('#2c3a49');scene.fog=new THREE.Fog('#2c3a49',78,205);
 scene.add(new THREE.HemisphereLight('#7d97b5','#232b30',.62));
 const sun=new THREE.DirectionalLight('#ffb37a',1.35);sun.position.set(-58,27,34);sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);Object.assign(sun.shadow.camera,{left:-72,right:72,top:72,bottom:-72,near:1,far:180});sun.shadow.bias=-.0003;sun.shadow.normalBias=.05;scene.add(sun,sun.target);
 // Per-sector material sets. `dimmables` records each material's lit
 // colour/emissive so a dark sector is a scale, never a repaint.
 const dimmables={west:[],centre:[],east:[]},sectorMats={};
 const track=(sector,material)=>{dimmables[sector].push({material,color:material.color.clone(),emissive:material.emissiveIntensity??1});return material;};
 for(const sector of GRID_SECTORS){
  const id=sector.id,set={};
  set.floor=track(id,mat('subFloor-'+id,'#46525c',.04,.96));
  set.wall=track(id,mat('subWall-'+id,'#66757f',.1,.88));
  set.steel=track(id,mat('subSteel-'+id,'#2b3842',.35,.55));
  set.accent=track(id,mat('subAccent-'+id,'#40708c',.2,.7));
  set.trim=track(id,mat('subTrim-'+id,'#9fb2bc',.25,.65));
  set.glow=track(id,mat('subGlow-'+id,'#9be7ff',.08,.5,'#57c8ff',2.1));
  set.crate=track(id,materials.yellow?materials.yellow.clone():mat('subCrate-'+id,'#c9a45c',.15,.8)); // yellow is district-authored; absent here
  set.hazard=track(id,hazardMat.clone());
  sectorMats[id]=set;
 }
 const matsAt=x=>sectorMats[sectorAt(x).id];
 mat('subGround','#2e3835',0,1);
 // Floor in three sector slabs so the ground itself goes dark.
 for(const sector of GRID_SECTORS){
  const w=sector.x1-sector.x0;
  box((sector.x0+sector.x1)/2,-.25,0,w,.5,96,sectorMats[sector.id].floor,root).castShadow=false;
 }
 box(0,-.65,0,300,.4,300,materials.subGround,root).castShadow=false;
 // Sector boundary strips: a dim cyan seam at x=+-18, lit by whichever
 // sector owns that side, so the thirds are readable at a glance.
 for(const x of [-18,18])box(x,.02,0,.14,.04,95.6,matsAt(x<0?-19:19).glow,root).castShadow=false;
 for(const c of SUBSTATION.COVER){
  const y=c.y||0;
  // The north/south perimeter walls span all three sectors: draw them
  // in sector pieces or one sector's darkness would paint the whole wall.
  const pieces=c.w>40&&c.d<1?GRID_SECTORS.map(s=>({x:(Math.max(c.x-c.w/2,s.x0)+Math.min(c.x+c.w/2,s.x1))/2,w:Math.min(c.x+c.w/2,s.x1)-Math.max(c.x-c.w/2,s.x0)})):[{x:c.x,w:c.w}];
  for(const piece of pieces){
   const set=matsAt(piece.x);
   const base=['rail','machine'].includes(c.kind)?set.steel:c.kind==='cargo'?set.accent:c.kind==='crate'?set.crate:set.wall;
   box(piece.x,y+c.h/2,c.z,piece.w,c.h,c.d,base,root);
   box(piece.x,y+c.h-.06,c.z,piece.w+.03,.12,c.d+.03,set.trim,root);
   if(c.kind==='barrier')box(piece.x,y+c.h-.2,c.z+c.d/2+.02,piece.w-.1,.2,.025,set.hazard,root);
  }
  if(c.kind==='machine'){const set=matsAt(c.x);cylinder(c.x,y+c.h+.6,c.z,.55,1.2,set.steel,root,12);ring(c.x,y+c.h+.9,c.z,.7,.08,set.glow,root).rotation.x=Math.PI/2;}
 }
 for(const p of SUBSTATION.PLATFORMS){const set=matsAt((p.x0+p.x1)/2);box((p.x0+p.x1)/2,p.h/2,(p.z0+p.z1)/2,p.x1-p.x0,p.h,p.z1-p.z0,set.wall,root);box((p.x0+p.x1)/2,p.h+.008,(p.z0+p.z1)/2,p.x1-p.x0,.016,p.z1-p.z0,set.floor,root);}
 for(const r of SUBSTATION.RAMPS)buildRamp({THREE,scene:root,box},r,sectorMats.centre.wall,sectorMats.centre.crate);
 for(const x of [-44,44])for(const z of [-36,0,36]){const set=matsAt(x);cylinder(x,5.5,z,.35,11,set.steel,root,10);box(x,10.8,z,2.4,.2,.8,set.glow,root);}
 // Dark tint sheets: a translucent black layer over each sector's floor
 // (and the deck) that fades in with the material dimming, so the
 // boundary of a dead sector is unmistakable from across the yard.
 const tints={};
 for(const sector of GRID_SECTORS){
  const material=new THREE.MeshBasicMaterial({color:'#01040a',transparent:true,opacity:0,depthWrite:false});
  const sheet=box((sector.x0+sector.x1)/2,.03,0,sector.x1-sector.x0,.02,95.8,material,root);
  sheet.castShadow=sheet.receiveShadow=false;sheet.renderOrder=2;sheet.name='sector-tint-'+sector.id;
  tints[sector.id]=[material];
 }
 const deckTint=new THREE.MeshBasicMaterial({color:'#01040a',transparent:true,opacity:0,depthWrite:false});
 const deckSheet=box(0,2.43,0,24,.02,24,deckTint,root);
 deckSheet.castShadow=deckSheet.receiveShadow=false;deckSheet.renderOrder=2;deckSheet.name='sector-tint-deck';
 tints.centre.push(deckTint);
 // Breaker cabinets, offset from the interact point so the player (or
 // an AI) stands in front of the panel instead of inside it.
 const breakers={},dynamic=new Set();
 for(const sector of GRID_SECTORS){
  const b=sector.breaker,set=sectorMats[sector.id],face=b.cabinetX<b.x?1:-1;
  const cabinet=box(b.cabinetX,b.y+.85,b.z,.55,1.7,1.15,set.steel,root);cabinet.name='breaker-cabinet-'+sector.id;
  box(b.cabinetX+face*.29,b.y+.92,b.z,.04,1.3,.92,set.accent,root);
  const lever=box(b.cabinetX+face*.36,b.y+.78,b.z,.07,.62,.12,set.trim,root);
  lever.name='breaker-lever-'+sector.id;lever.rotation.z=face*-.5;dynamic.add(lever);
  const lampMat=new THREE.MeshStandardMaterial({color:'#123524',emissive:'#2fe07a',emissiveIntensity:2.4,roughness:.4});
  const lamp=box(b.cabinetX+face*.34,b.y+1.52,b.z,.1,.18,.34,lampMat,root);
  lamp.name='breaker-lamp-'+sector.id;dynamic.add(lamp);
  const sign=label(sector.label+' BREAKER',b.cabinetX,b.y+2.05,b.z,3.4,.42,'#cfe9f5','#1d2f3d',72);
  sign.rotation.y=face>0?Math.PI/2:-Math.PI/2;
  breakers[sector.id]={lever,lampMat,face};
 }
 const signs=[
  label('SUBSTATION / GRID 05',0,5.2,-47.5,24,1.3,'#b9d4e6','#22384a',90),
  label('TRANSFORMER DECK',0,4.8,0,12,.75,'#c4dcea','#263f52',90),
  label('WEST CONDUIT',-44,3.8,0,10,.65,'#c9d6de','#273d4b',85),
  label('EAST TURBINE',44,3.8,0,10,.65,'#c9d6de','#273d4b',85)
 ];
 signs[2].rotation.y=Math.PI/2;signs[3].rotation.y=-Math.PI/2;
 // Wall signs dim with their sector too (MeshBasic colour scale).
 for(const sign of signs)sign.traverse(o=>{
  if(o.isMesh&&o.material?.color)track(sectorAt(sign.position.x).id,o.material);
 });
 // Electric-floor plates: hazard border always visible (marked zone),
 // amber overlay on warning, cyan-white on live. Steady colours only —
 // reduced-motion safe, no flashing. Sparks are short line segments
 // shown during warning/live, jittered unless reduced motion (animate
 // flag off keeps them static).
 const floorViews={};
 for(const zone of FLOOR_ZONES){
  const w=zone.x1-zone.x0,d=zone.z1-zone.z0,cx=(zone.x0+zone.x1)/2,cz=(zone.z0+zone.z1)/2,set=matsAt(cx);
  for(const [bx,bz,bw,bd] of [[cx,zone.z0,w,.35],[cx,zone.z1,w,.35],[zone.x0,cz,.35,d],[zone.x1,cz,.35,d]])
   box(bx,zone.y+.03,bz,bw,.06,bd,set.hazard,root).castShadow=false;
  const overlayMat=new THREE.MeshBasicMaterial({color:'#ffb02e',transparent:true,opacity:0,depthWrite:false});
  const overlay=box(cx,zone.y+.05,cz,w,.02,d,overlayMat,root);
  overlay.castShadow=overlay.receiveShadow=false;overlay.renderOrder=3;overlay.name='floor-overlay-'+zone.id;dynamic.add(overlay);
  const sparkGeo=new THREE.BufferGeometry(),positions=new Float32Array(24*2*3),seeds=[];
  for(let i=0;i<24;i++)seeds.push([zone.x0+Math.random()*w,zone.z0+Math.random()*d,Math.random()*6.28]);
  sparkGeo.setAttribute('position',new THREE.BufferAttribute(positions,3));
  const sparks=new THREE.LineSegments(sparkGeo,new THREE.LineBasicMaterial({color:'#bdf3ff',transparent:true,opacity:.9}));
  sparks.visible=false;sparks.name='floor-sparks-'+zone.id;root.add(sparks);dynamic.add(sparks);
  floorViews[zone.id]={overlayMat,sparks,seeds,zone};
 }
 batchMeshSiblings(THREE,root,dynamic);
 const dust=new THREE.Group();scene.add(dust);
 // Smoothly scale each sector between lit (1) and dark (0.16). The
 // floor tint and breaker lamp/lever follow the same factor.
 const factors={west:1,centre:1,east:1};let lastTime=null;
 function applySector(id,factor){
  for(const entry of dimmables[id]){
   entry.material.color.copy(entry.color).multiplyScalar(factor);
   if(entry.material.emissiveIntensity!==undefined)entry.material.emissiveIntensity=entry.emissive*factor*factor;
  }
  for(const material of tints[id])material.opacity=.34*(1-factor);
  const breaker=breakers[id],dark=factor<.6;
  breaker.lampMat.emissive.set(dark?'#ff4038':'#2fe07a');
  breaker.lever.rotation.z=breaker.face*(dark?.5:-.5);
 }
 for(const sector of GRID_SECTORS)applySector(sector.id,1);
 const environment={update(time=0,camera,animate=true,grid=null){
  const dt=lastTime===null||time<lastTime?.016:Math.min(.05,Math.max(0,time-lastTime));
  lastTime=time;
  const blackout=grid?.blackout?.left>0;
  for(const sector of GRID_SECTORS){
   const target=blackout?.07:grid?.sectors[sector.id].dark?.16:1;
   const next=animate?factors[sector.id]+(target-factors[sector.id])*Math.min(1,dt*7):target;
   if(Math.abs(next-factors[sector.id])>.0005||next===target&&factors[sector.id]!==target){
    factors[sector.id]=next;applySector(sector.id,next);
   }
  }
  for(const zone of FLOOR_ZONES){
   const view=floorViews[zone.id],active=grid?.floor?.zone?.id===zone.id,phase=active?grid.floor.phase:'idle';
   view.overlayMat.color.set(phase==='live'?'#9feaff':'#ffb02e');
   view.overlayMat.opacity=phase==='live'?.30:phase==='warning'?.20:0;
   view.sparks.visible=phase==='warning'||phase==='live';
   if(view.sparks.visible){
    const pos=view.sparks.geometry.attributes.position;
    view.seeds.forEach(([sx,sz,seed],i)=>{
     const jx=animate?Math.sin(time*23+seed)*.35:0,jz=animate?Math.cos(time*19+seed)*.35:0;
     pos.setXYZ(i*2,sx,zone.y+.06,sz);
     pos.setXYZ(i*2+1,sx+jx,zone.y+.55+Math.abs(Math.sin(seed))*.5,sz+jz);});
    pos.needsUpdate=true;
   }
  }
 }};
 return{sun,dust,environment,liveGridView:{factors,breakers,sectorMats,floorViews}};
}
