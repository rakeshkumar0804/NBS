import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {smokeStepsFor,twoSmokeOneFireBudget} from '../dist/reduced-motion.js';
import {buildSmokeView} from '../dist/smoke-view.js';
import {smokeObscures,smokeThick} from '../dist/smoke.js';

const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');

// Minimal THREE stub: counts ShaderMaterial/Mesh allocations so pooling
// is proven by numbers, not by reading the source.
function fakeTHREE(){
 const counts={materials:0,meshes:0};
 class Vector3{
  constructor(x=0,y=0,z=0){this.x=x;this.y=y;this.z=z;}
  set(x,y,z){this.x=x;this.y=y;this.z=z;return this;}
  copy(v){this.x=v.x;this.y=v.y;this.z=v.z;return this;}
  lengthSq(){return this.x*this.x+this.y*this.y+this.z*this.z;}
 }
 class Mesh{
  constructor(geometry,material){counts.meshes++;this.geometry=geometry;this.material=material;
   this.position=new Vector3();this.scale=new Vector3(1,1,1);this.visible=true;this.name='';}
  updateMatrixWorld(){}
  worldToLocal(v){v.x=(v.x-this.position.x)/this.scale.x;v.y=(v.y-this.position.y)/this.scale.y;v.z=(v.z-this.position.z)/this.scale.z;return v;}
 }
 const THREE={
  Vector3,Mesh,
  Data3DTexture:class{constructor(){this.needsUpdate=false;}dispose(){}},
  SphereGeometry:class{dispose(){}},
  ShaderMaterial:class{constructor(opts){counts.materials++;this.uniforms=opts.uniforms;this.side=0;}dispose(){}},
  UniformsUtils:{merge:parts=>Object.assign({},...parts)},
  UniformsLib:{fog:{}},
  RedFormat:1,LinearFilter:2,RepeatWrapping:3,BackSide:4,FrontSide:5,
 };
 return {THREE,counts};
}

test('smoke clouds reuse pooled mesh/material, no new allocation in steady state',()=>{
 const {THREE,counts}=fakeTHREE();
 const scene={children:[],add(m){this.children.push(m);},remove(m){this.children=this.children.filter(c=>c!==m);}};
 const camera={position:new THREE.Vector3(0,2,20)};
 const view=buildSmokeView({THREE,scene,camera});
 view.setQuality('balanced',true);
 assert.equal(view.steps(),12,'phone balanced steps');
 const cloud=id=>({id,x:0,y:0,z:0,age:3,life:12});
 // Two clouds up, both finish, two more thrown: second pair must reuse.
 view.update({smokes:[cloud(1),cloud(2)],time:1});
 assert.equal(counts.materials,2);assert.equal(counts.meshes,2);
 view.update({smokes:[],time:2});
 assert.deepEqual(view.poolStats(),{allocated:2,pooled:2,active:0});
 view.update({smokes:[cloud(3),cloud(4)],time:3});
 assert.equal(counts.materials,2,'no new ShaderMaterial for reused clouds');
 assert.equal(counts.meshes,2,'no new Mesh for reused clouds');
 assert.deepEqual(view.poolStats(),{allocated:2,pooled:0,active:2});
 // Reused cloud gets its own seed, quality steps still applied.
 view.setQuality('low',true);
 assert.equal(view.steps(),8,'phone low steps');
 view.clear();
 assert.equal(view.poolStats().pooled,2,'clear returns clouds to the pool');
});

test('two smokes + one fire fit the phone budget',()=>{
 const phone=twoSmokeOneFireBudget('balanced',true);
 assert.equal(phone.drawCalls,9,'2 smoke volumes + 7 fire draws');
 assert.equal(phone.particles,70,'fire only: 48 flames + 18 embers + 4 smoke billboards');
 assert.equal(phone.smokeStepsPerCloud,12);
 assert.equal(phone.fragmentStepsTwoClouds,24,'max fragment samples per covered pixel, both clouds');
 assert.equal(phone.pointLights,1,'smoke adds no light');
 assert.ok(phone.tris<4000,`tris ${phone.tris}`);
 const phoneLow=twoSmokeOneFireBudget('low',true);
 assert.equal(phoneLow.particles,47);
 assert.equal(phoneLow.fragmentStepsTwoClouds,16);
 const desktop=twoSmokeOneFireBudget('high',false);
 assert.equal(desktop.particles,139,'desktop high keeps full fire');
 assert.equal(desktop.smokeStepsPerCloud,20);
 for(const q of ['high','balanced','low']){
  assert.ok(smokeStepsFor(q,true)<=smokeStepsFor(q,false),`${q}: touch steps no higher`);
 }
 assert.equal(smokeStepsFor('nonsense',true),12,'bad quality falls back to balanced');
});

test('fire, shards and thrown models are pooled in the objective view',()=>{
 const view=read('dist/objective-view.js');
 assert.match(view,/const mesh=firePool\.pop\(\)\|\|buildFireRig\(\)/,'fire rig reused');
 assert.match(view,/if\(firePool\.length<4\)firePool\.push\(mesh\)/,'fire rig returned to pool');
 assert.match(view,/let m=shardPool\.pop\(\)/,'shard pieces reused');
 assert.match(view,/if\(shardPool\.length<96\)shardPool\.push\(m\)/,'shards returned, capped');
 assert.match(view,/mesh=\(projectilePool\[b\.kind\]\|\|\[\]\)\.pop\(\)/,'thrown model reused by kind');
 assert.match(view,/scorchPool\.pop\(\)/,'scorch decal reused');
 assert.doesNotMatch(view,/new THREE\.Mesh\(shardGeo/,'no per-burst shard allocation');
 assert.doesNotMatch(view,/mesh\.userData\.embers\.geometry\.dispose\(\);fires\.delete/,'fire rig no longer thrown away');
 // Already-pooled systems stay pooled.
 assert.match(read('dist/explosion-view.js'),/poolSize=4/,'explosion pool kept');
 assert.match(read('dist/ballistics-view.js'),/Fixed pools/,'ballistics pools kept');
});

test('pooling changes no sight or fire-out rule',()=>{
 const thick={id:1,x:0,y:0,z:0,age:3,life:12};
 assert.equal(smokeThick(thick),true,'thick cloud still smothers fire');
 assert.equal(smokeObscures([thick],{x:-10,y:1.7,z:0},{x:10,y:1.7,z:0}),true,'thick cloud still blocks sight');
 const thin={id:2,x:0,y:0,z:0,age:.1,life:14.9};
 assert.equal(smokeThick(thin),false,'thin wisp still does not smother');
});
