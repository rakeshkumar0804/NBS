import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../dist/vendor/three.module.js';
import {ambienceCount,AMBIENCE_FRACTION,lampFlicker,beaconPulse,ambienceClock} from '../dist/ambience.js';
import {renderProfile,buildLocalLighting} from '../dist/render-budget.js';
import {idlePose,flinchPose,deathPose,buildAgentModels} from '../dist/agents-view.js';
import {buildDistrict} from '../dist/level.js';
import {buildCitadel} from '../dist/citadel-view.js';
import {buildExpedition} from '../dist/expedition-view.js';
import {buildDuel} from '../dist/duel-view.js';
import {buildSubstation} from '../dist/substation-view.js';
import {HARBOR,QUARRY} from '../dist/world-expeditions.js';

// Inert 2D canvas: builders only paint procedural textures with it.
const context=new Proxy({
 createRadialGradient:()=>({addColorStop(){}}),
 createLinearGradient:()=>({addColorStop(){}}),
 measureText:t=>({width:t.length*7}),
},{get:(o,k)=>o[k]||(()=>{})});
globalThis.document={createElement:()=>({width:0,height:0,getContext:()=>context})};

function harness(){
 const scene=new THREE.Scene(),materials={},rotors=[];
 const mat=(name,color,metalness=.1,roughness=.7,emissive=null,intensity=1)=>
  materials[name]=new THREE.MeshStandardMaterial({color,metalness,roughness,
   ...(emissive?{emissive,emissiveIntensity:intensity}:{})});
 for(const name of ['steel','dark','edge','wall','floor','light','lime','orange','red','teal','pale','black','yellow'])
  mat(name,'#889999');
 const geometry=new THREE.BoxGeometry(1,1,1);
 const box=(x,y,z,w,h,d,m=materials.steel,parent=scene)=>{
  const o=new THREE.Mesh(geometry,m);o.position.set(x,y,z);o.scale.set(w,h,d);
  o.castShadow=o.receiveShadow=true;parent.add(o);return o;};
 const cylinder=(x,y,z,r,h,m=materials.steel,parent=scene,segments=20)=>{
  const o=new THREE.Mesh(new THREE.CylinderGeometry(r,r,h,segments),m);
  o.position.set(x,y,z);o.castShadow=o.receiveShadow=true;parent.add(o);return o;};
 const ring=(x,y,z,r,t,m,parent=scene)=>{
  const o=new THREE.Mesh(new THREE.TorusGeometry(r,t,8,40),m);
  o.position.set(x,y,z);parent.add(o);return o;};
 const label=(text,x,y,z,w=4,h=.65)=>{
  const o=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({transparent:true}));
  o.position.set(x,y,z);scene.add(o);return o;};
 return{THREE,scene,box,cylinder,ring,label,mat,materials,rotors,
  hazardMat:new THREE.MeshStandardMaterial()};
}
const named=(scene,name)=>{let found=null;scene.traverse(o=>{if(o.name===name)found=o;});return found;};

test('ambience counts follow the render profiles and stay inside budget',()=>{
 for(const q of ['high','balanced','low']){
  assert.equal(AMBIENCE_FRACTION[q],renderProfile(q).ambience,q);
  assert.equal(ambienceCount(q,400),Math.round(400*renderProfile(q).ambience));
 }
 assert.ok(ambienceCount('low',480)<=110,'low keeps motes cheap');
 assert.equal(ambienceCount('bogus',400),ambienceCount('balanced',400));
 const balanced=renderProfile('balanced');
 assert.ok(balanced.shadowSize>=768&&balanced.shadowHz>=6,'balanced shadows are readable');
 assert.equal(renderProfile('low').shadowSize,0,'low still drops the shadow map');
});

test('lamp flicker and beacon pulse stay bounded and deterministic',()=>{
 for(let t=0;t<60;t+=.013)for(const seed of [0,1,4,9]){
  const f=lampFlicker(t,seed);
  assert.ok(f>.72&&f<1.03,`flicker ${f} at ${t}`);
  assert.equal(f,lampFlicker(t,seed));
  const b=beaconPulse(t,seed);assert.ok(b>=0&&b<=1);
 }
 // The rare dip actually happens, so lamps are not perfectly steady.
 let min=1;for(let t=0;t<30;t+=.01)min=Math.min(min,lampFlicker(t,2));
 assert.ok(min<.9,'occasional dip present: '+min);
});

test('ambience clock freezes under reduced motion instead of jumping',()=>{
 const clock=ambienceClock();
 assert.equal(clock.tick(10,true),0);
 assert.ok(Math.abs(clock.tick(12,true)-2)<1e-9);
 assert.equal(clock.tick(20,false),2);
 assert.equal(clock.tick(25,false),2);
 assert.ok(Math.abs(clock.tick(26,true)-3)<1e-9);
});

test('agent life curves: idle scan, flinch and death stay in sane bounds',()=>{
 const idle={};let maxScan=0;
 for(let t=0;t<20;t+=.05){idlePose(t,3,0,0,idle);maxScan=Math.max(maxScan,Math.abs(idle.scan));
  assert.ok(Math.abs(idle.breath)<.01&&Math.abs(idle.sway)<.03);}
 assert.ok(maxScan>.3,'unalerted agents look around');
 idlePose(5,3,1,0,idle);assert.ok(idle.scan===0,'alerted agents stop scanning');
 const flinch=flinchPose(1,1,{});assert.ok(flinch.pitch>.2&&flinch.headPitch>.3);
 assert.equal(flinchPose(0,1,{}).pitch,0);
 assert.ok(flinchPose(5,1,{}).pitch<=flinch.pitch,'flinch clamps');
 const d={};
 deathPose(0,2,d);assert.equal(d.fall,0);assert.equal(d.visible,true);
 deathPose(.5,2,d);assert.ok(d.fall>.95&&Math.abs(d.roll)>1.3,'body reaches the ground');
 deathPose(2,2,d);assert.ok(d.drop<.25,'corpse rests before sinking');
 deathPose(3.6,2,d);assert.ok(d.drop>.4,'corpse sinks instead of popping');
 deathPose(4.2,2,d);assert.equal(d.visible,false);
 assert.notEqual(deathPose(1,2,{}).roll,deathPose(1,3,{}).roll,'fall side varies by agent');
});

test('hit spring and death pose drive the live model without allocations of note',()=>{
 const scene=new THREE.Scene(),models=buildAgentModels({THREE,scene});
 const camera=new THREE.PerspectiveCamera();camera.position.set(0,1.6,10);
 const e={id:2,role:'rifleman',x:0,y:0,z:0,yaw:0,hp:100,vx:0,vz:0,stance:0,
  reloadTime:0,aimPitch:0,state:'patrol',alert:0,hit:0,deadFor:0};
 const a=models.create(e);
 models.update(a,e,.016,1,camera);
 const calmPitch=a.upper.rotation.x;
 e.hit=.16;e.state='hunting';e.alert=1;
 for(let i=0;i<6;i++){e.hit=Math.max(0,e.hit-.016);models.update(a,e,.016,1+i*.016,camera);}
 assert.ok(a.upper.rotation.x>calmPitch+.05,'flinch bends the torso: '+a.upper.rotation.x);
 e.hp=0;e.deadFor=.6;models.update(a,e,.016,2,camera);
 assert.ok(Math.abs(a.rig.rotation.z)>1.2&&a.knees[0].rotation.x>.7,'death buckles knees');
 e.hp=100;e.deadFor=0;models.update(a,e,.016,3,camera);
 assert.equal(a.rig.rotation.z,0,'respawn clears the death pose');
 models.dispose();
});

for(const [name,build] of [
 ['district',h=>buildDistrict(h)],
 ['citadel',h=>buildCitadel(h)],
 ['harbor',h=>buildExpedition({...h,layout:HARBOR,mapId:'harbor'})],
 ['quarry',h=>buildExpedition({...h,layout:QUARRY,mapId:'quarry'})],
 ['duel',h=>buildDuel({...h,quality:'balanced'})],
]){
 test(`${name} gets sky dome, env bounce, motes and quality scaling`,()=>{
  const h=harness(),built=build(h),camera=new THREE.PerspectiveCamera();
  assert.ok(named(h.scene,'ambience-sky'),name+' sky dome');
  assert.ok(h.scene.environment,name+' image-based fill');
  assert.ok(h.scene.environmentIntensity>0&&h.scene.environmentIntensity<.6);
  const motes=named(h.scene,'ambience-motes');assert.ok(motes,name+' motes');
  const max=motes.geometry.attributes.position.count;
  assert.ok(max<=480,name+' mote budget: '+max);
  built.environment.setQuality('high');
  assert.equal(motes.geometry.drawRange.count,max);
  built.environment.setQuality('low');
  assert.ok(motes.geometry.drawRange.count<max*.3,'low trims motes');
  assert.equal(h.scene.environment,null,'low drops env fill');
  built.environment.setQuality('balanced');
  assert.ok(h.scene.environment,'env fill returns');
  built.environment.update(3,camera,true);
  built.environment.update(9,camera,false);
  assert.ok(built.sun.shadow.radius>0,name+' soft shadow radius');
  let flags=0;h.scene.traverse(o=>{if(o.name.startsWith('ambience-'))flags++;});
  assert.ok(flags>=3,name+' ambience systems present: '+flags);
 });
}

test('duel grass tufts are scattered, not stacked at the origin',()=>{
 const h=harness();buildDuel({...h,quality:'high'});
 const grass=named(h.scene,'duel-grass');assert.ok(grass);
 const m=new THREE.Matrix4(),seen=new Set();let spread=0;
 for(let i=0;i<grass.count;i+=37){
  grass.getMatrixAt(i,m);seen.add(m.elements[12].toFixed(1)+','+m.elements[14].toFixed(1));
  spread=Math.max(spread,Math.abs(m.elements[12]),Math.abs(m.elements[14]));
 }
 assert.ok(seen.size>20,'tufts occupy distinct spots: '+seen.size);
 assert.ok(spread>15,'tufts cover the field: '+spread);
});

test('substation is dusk-lit for Live Grid, still no ambience pass',()=>{
 const h=harness(),built=buildSubstation(h);
 assert.equal(h.scene.environment??null,null,'no env fill injected');
 assert.equal(named(h.scene,'ambience-sky'),null);
 assert.equal(named(h.scene,'ambience-motes'),null);
 assert.equal(built.sun.intensity,1.35,'dim dusk sun so a tripped sector reads');
 assert.equal(h.scene.background.getHexString(),'2c3a49');
 assert.equal(built.sun.shadow.camera.left,-72);
 assert.ok(named(h.scene,'breaker-lamp-west'),'west breaker lamp built');
 assert.ok(named(h.scene,'sector-tint-east'),'east dark tint built');
});

test('local lighting keeps two slots and flickers within bounds',()=>{
 const scene=new THREE.Scene(),authored=[];
 for(let i=0;i<6;i++){
  const light=new THREE.PointLight('#ffd3a2',20,14,2);
  light.position.set(i*10,3,0);scene.add(light);authored.push(light);
 }
 const lighting=buildLocalLighting(THREE,scene,authored);
 assert.equal(lighting.lightCount,2);
 const pos=new THREE.Vector3(1,1,0);
 for(let t=0;t<8;t+=.05){
  lighting.update(pos,.05,t);
  scene.traverse(o=>{if(o.isPointLight)assert.ok(Number.isFinite(o.intensity)&&o.intensity<26);});
 }
});

test('green hollow identity: ruined house vs hill, varied cover, visual only',()=>{
 const h=harness();buildDuel({...h,quality:'balanced'});
 const rubble=named(h.scene,'duel-house-rubble');
 assert.ok(rubble&&rubble.isInstancedMesh&&rubble.count===90,'house rubble instanced');
 const flowers=named(h.scene,'duel-wildflowers');
 assert.ok(flowers&&flowers.isInstancedMesh&&flowers.count>100,'wildflower drifts');
 // Cover/landmark palette: many distinct material colours, not brown-on-green.
 const colors=new Set();
 h.scene.traverse(o=>{if(o.isMesh&&o.material&&o.material.color)colors.add('#'+o.material.color.getHexString());});
 assert.ok(colors.size>=18,'distinct scene colours: '+colors.size);
 for(const hex of ['#e3d3ae','#a35a40','#406f68','#a85c36','#bfa678','#5e6e73'])
  assert.ok(colors.has(hex),'identity colour present '+hex);
});
