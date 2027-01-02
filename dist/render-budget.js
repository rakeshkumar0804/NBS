// Fixed graphics work, independent of simulation difficulty or combat accuracy.
import {lampFlicker} from './ambience.js?v=43.9';
export class AdaptiveResolution{
 constructor(){this.reset();}
 reset(){this.scale=1;this.total=0;this.samples=[];this.slow=0;this.fast=0;this.warmup=2;}
 sample(milliseconds,active=true){
  if(!active||milliseconds>250||milliseconds<=0){this.samples.length=0;this.total=0;return false;}
  if(this.warmup>0){this.warmup-=milliseconds/1000;return false;}
  this.samples.push(milliseconds);this.total+=milliseconds;if(this.total<900)return false;
  const ordered=this.samples.sort((a,b)=>a-b),trim=Math.floor(ordered.length*.1),middle=ordered.slice(trim,ordered.length-trim||undefined);
  const average=middle.reduce((sum,n)=>sum+n,0)/middle.length;this.samples.length=0;this.total=0;
  this.slow=average>20?this.slow+1:0;this.fast=average<14?this.fast+1:0;
  const previous=this.scale;
  if(this.slow>=2){this.scale=Math.max(.66,Math.round((this.scale-.08)*100)/100);this.slow=0;this.fast=0;}
  if(this.fast>=6){this.scale=Math.min(1,Math.round((this.scale+.04)*100)/100);this.fast=0;}
  return previous!==this.scale;
 }
}
// ambience scales dust/pollen particle counts (see ambience.js). Balanced
// shadows step up from 512px/4Hz — visibly blocky on every map — to
// 768px/6Hz, paid for by the tighter per-map shadow cameras; low is
// unchanged (no shadow map at all).
const RENDER_PROFILES={high:{pixelRatio:1.5,shadowSize:2048,shadowHz:24,ambience:1},balanced:{pixelRatio:1,shadowSize:768,shadowHz:6,ambience:.55},low:{pixelRatio:.9,shadowSize:0,shadowHz:0,ambience:.22}};
export const renderProfile=value=>RENDER_PROFILES[value]||RENDER_PROFILES.balanced;
export class ShadowBudget{
 constructor(){this.next=0;this.dirty=true;}
 invalidate(){this.dirty=true;}
 update(now,hz,animated){if(!hz)return false;if(this.dirty||animated&&now>=this.next){this.next=now+1000/hz;this.dirty=false;return true;}return false;}
}

// Merge opaque siblings without crossing an animation or visibility boundary.
export function batchMeshSiblings(THREE,parent,exclude=new Set()){
 const groups=new Map();
 for(const o of parent.children){
  if(!o.isMesh||o.isInstancedMesh||exclude.has(o)||Array.isArray(o.material)||o.material.transparent||!o.visible)continue;
  const signature=Object.entries(o.geometry.attributes).map(([name,a])=>name+':'+a.itemSize).sort().join('/');
  const key=o.material.uuid+':'+o.castShadow+':'+o.receiveShadow+':'+signature;
  if(!groups.has(key))groups.set(key,[]);groups.get(key).push(o);
 }
 let removed=0;
 for(const objects of groups.values()){
  if(objects.length<2)continue;const parts=[];
  for(const o of objects){o.updateMatrix();let g=o.geometry.clone().applyMatrix4(o.matrix);if(g.index){const flat=g.toNonIndexed();g.dispose();g=flat;}parts.push(g);}
  const geometry=new THREE.BufferGeometry();
  for(const name of Object.keys(parts[0].attributes)){
   const count=parts.reduce((n,g)=>n+g.attributes[name].array.length,0),ArrayType=parts[0].attributes[name].array.constructor,data=new ArrayType(count);let offset=0;
   for(const g of parts){data.set(g.attributes[name].array,offset);offset+=g.attributes[name].array.length;}
   const a=parts[0].attributes[name];geometry.setAttribute(name,new THREE.BufferAttribute(data,a.itemSize,a.normalized));
  }
  for(const g of parts)g.dispose();geometry.computeBoundingSphere();
  const first=objects[0],mesh=new THREE.Mesh(geometry,first.material);mesh.name='static-detail-batch';mesh.castShadow=first.castShadow;mesh.receiveShadow=first.receiveShadow;
  for(const o of objects)parent.remove(o);parent.add(mesh);removed+=objects.length-1;
 }
 return removed;
}

// Authored lamp positions stay intact. Only two nearby lamps contribute to lit
// shaders; a fixed light count prevents recompiles as the player crosses a map.
export function buildLocalLighting(THREE,scene,authored){
 const sources=authored.map((light,i)=>{light.updateWorldMatrix(true,false);const position=new THREE.Vector3();light.getWorldPosition(position);return{position,color:light.color.clone(),intensity:light.intensity,distance:light.distance,decay:light.decay,seed:i*1.37+1};});
 for(const light of authored)light.removeFromParent();
 const slots=Array.from({length:Math.min(2,sources.length)},()=>{const light=new THREE.PointLight(0xffffff,0,14,2);light.name='local-map-light';scene.add(light);return{light,source:null};});let next=0;
 // Preallocated ranking buffers: the 5Hz re-rank allocates nothing.
 const scores=new Float64Array(sources.length),order=new Int32Array(sources.length);
 for(let i=0;i<order.length;i++)order[i]=i;
 const isSelected=source=>{for(let i=0;i<slots.length;i++)if(sources[order[i]]===source)return true;return false;};
 return {
  sourceCount:sources.length,lightCount:slots.length,
  update(position,dt,time,reducedMotion=false){
   if(time>=next){next=time+.2;
    for(let i=0;i<sources.length;i++){const source=sources[i];scores[i]=source.position.distanceToSquared(position)/(source.distance*source.distance||1);}
    order.sort((a,b)=>scores[a]-scores[b]);
    let free=0;const nextFree=()=>{while(free<slots.length&&slots.some(slot=>slot.source===sources[order[free]]))free++;return free<slots.length?sources[order[free++]]:null;};
    for(const slot of slots)if(!slot.source||!isSelected(slot.source)){slot.source=nextFree();if(!slot.source)slot.light.intensity=0;}
   }
   for(const {light,source}of slots){if(!source)continue;light.position.copy(source.position);light.color.copy(source.color);light.distance=source.distance;light.decay=source.decay;
    // Practical lamps breathe with a faint mains flicker; the smoothing
    // keeps slot hand-overs and dips from popping.
    const target=source.intensity*(reducedMotion?1:lampFlicker(time,source.seed));
    light.intensity+=(target-light.intensity)*(1-Math.exp(-dt*9));}
  }
 };
}
