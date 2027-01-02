import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from '../dist/vendor/three.module.js';
import {buildObjectiveView} from '../dist/objective-view.js';

const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const ring=(x,y,z)=>{const m=new THREE.Mesh(new THREE.RingGeometry(2.4,2.5,24),new THREE.MeshBasicMaterial());m.position.set(x,y,z);return m;};
const visiblePointLights=scene=>{let n=0;scene.traverse(o=>{if(o.isPointLight){let v=true,p=o;while(p){if(!p.visible){v=false;break;}p=p.parent;}if(v)n++;}});return n;};

test('molotov fire lights are a fixed startup pool: light count never changes on impact',async()=>{
 const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera();camera.position.set(0,2,12);
 const ov=buildObjectiveView({THREE,scene,box(){},cylinder(){},ring,materials:{dark:new THREE.MeshBasicMaterial(),edge:new THREE.MeshBasicMaterial()}});
 // Pool exists before any fire, all at intensity 0, rigs prebuilt.
 assert.equal(ov.poolStats().fireLights,4,'four pooled fire lights at startup');
 assert.equal(ov.poolStats().fireLightsLit,0,'all dark before any fire');
 assert.equal(ov.poolStats().firesAllocated,8,'all fire rigs built at startup');
 assert.equal(visiblePointLights(scene),4,'shader light count fixed from the start');
 // Precompile at load shows the pooled rigs, then restores visibility.
 let compiled=0,visibleDuringCompile=0;
 await ov.prepare({compileAsync:async()=>{compiled++;scene.traverse(o=>{if(o.name==='molotov-fire'&&o.visible)visibleDuringCompile++;});}},camera);
 assert.equal(compiled,1,'prepare precompiles');
 assert.equal(visibleDuringCompile,8,'every pooled rig shown for precompile');
 let visibleAfter=0;scene.traverse(o=>{if(o.name==='molotov-fire'&&o.visible)visibleAfter++;});
 assert.equal(visibleAfter,0,'visibility restored after precompile');
 const fire=id=>({id,x:id*4,y:0,z:0,age:.1,life:5.9});
 const counts=[];
 for(const fires of [[],[fire(1)],[fire(1),fire(2)],[fire(1),fire(2),fire(3),fire(4),fire(5),fire(6)],[],[fire(7)]]){
  ov.update({practice:true,grenades:[],fires},1,true,camera);
  counts.push(visiblePointLights(scene));
 }
 assert.deepEqual(counts,[4,4,4,4,4,4],'no light-count change = no shader recompile on impact or release');
 assert.equal(ov.poolStats().firesAllocated,8,'no rig allocated during gameplay');
 // Six fires: nearest four lit, the rest still draw flames unlit.
 ov.update({practice:true,grenades:[],fires:[fire(1),fire(2),fire(3),fire(4),fire(5),fire(6)]},1,true,camera);
 assert.equal(ov.poolStats().fireLightsLit,4,'only the pooled four are lit');
 let flameMeshes=0;scene.traverse(o=>{if(o.name==='molotov-flames'&&o.visible&&o.parent.visible)flameMeshes++;});
 assert.equal(flameMeshes,6,'fires past the light pool still draw');
 // Menu/hidden: lights go dark but stay in the scene.
 ov.update({practice:true,grenades:[],fires:[fire(1)]},1,false,camera);
 assert.equal(ov.poolStats().fireLightsLit,0,'hidden view = dark lights');
 assert.equal(visiblePointLights(scene),4,'lights never leave the scene');
});

test('fire light pool wiring: one construction site, precompile at load',()=>{
 const view=read('dist/objective-view.js');
 assert.equal((view.match(/new THREE\.PointLight/g)||[]).length,1,'PointLight constructed only in the startup pool');
 assert.match(view,/pooled-fire-light/,'named pooled lights');
 assert.match(view,/prepare\(renderer,camera\)/,'prepare precompiles fire materials');
 assert.match(read('dist/game.js'),/objectiveView\.prepare\(renderer,camera\)/,'game precompiles at load');
});
