import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from '../dist/vendor/three.module.js';
import {SMOKE,smokeVolume,smokeOpacity,smokeGrowth,smokeObscures,smokeThick} from '../dist/smoke.js';
import {molotovSmokeOut} from '../dist/molotov.js';
import {buildSmokeView} from '../dist/smoke-view.js';
const cloud=(age,life=SMOKE.duration-age)=>({id:7,x:0,y:0,z:0,age,life});
const across=[{x:0,y:1.6,z:10},{x:0,y:1.6,z:-10}];

test('Cloud grows over two seconds, holds thick, fades out at fifteen',()=>{
 assert.equal(SMOKE.duration,15);assert.equal(SMOKE.grow,2);assert.equal(SMOKE.fade,3);
 const r=age=>smokeVolume(cloud(age)).radius;
 assert.ok(r(0)<1.2,'starts at the can: '+r(0));
 assert.ok(r(.5)>r(0)&&r(1)>r(.5)&&r(1.5)>r(1),'monotonic billow');
 assert.ok(r(1)<5&&r(2)===5&&r(8)===5,'full 5m from two seconds');
 assert.equal(smokeGrowth(cloud(2)),1);
 assert.equal(smokeOpacity(cloud(0)),0);
 assert.ok(smokeOpacity(cloud(.45))>.4,'core thick inside the first second');
 assert.equal(smokeOpacity(cloud(2)),1);assert.equal(smokeOpacity(cloud(12)),1,'holds thick to twelve');
 assert.ok(smokeOpacity(cloud(13.5))<.6&&smokeOpacity(cloud(13.5))>0,'fading');
 assert.equal(smokeOpacity(cloud(15)),0,'gone at fifteen');
});

test('Sight block follows the drawn cloud: thin wisp and tail do not block',()=>{
 assert.equal(smokeObscures([cloud(0)],...across),false,'just popped, no invisible wall');
 assert.equal(smokeObscures([cloud(1)],...across),true,'thick core blocks while spreading');
 assert.equal(smokeObscures([cloud(5)],...across),true,'full cloud blocks');
 assert.equal(smokeObscures([cloud(14.6)],...across),false,'faded tail lets sight through');
});

test('Cloud drifts slightly and sight uses the drifted centre',()=>{
 const a=smokeVolume(cloud(2)),b=smokeVolume(cloud(12));
 const moved=Math.hypot(b.x-a.x,b.z-a.z);
 assert.ok(moved>.5&&moved<=SMOKE.driftMax+.001,'slight capped drift: '+moved);
 assert.equal(smokeVolume(cloud(12)).x,b.x,'deterministic');
});

test('Only a thick cloud puts the molotov fire out',()=>{
 const fire={x:0,y:0,z:0,age:1};
 assert.equal(molotovSmokeOut(fire,[cloud(3)]),true,'thick cloud smothers');
 assert.equal(molotovSmokeOut(fire,[cloud(0)]),false,'just-popped wisp does not');
 assert.equal(molotovSmokeOut(fire,[cloud(14.5)]),false,'thin tail does not');
 assert.equal(smokeThick(cloud(1)),true);
});

test('Hiss start, soft shader and 15s claims are wired',()=>{
 const audio=readFileSync(new URL('../dist/audio.js',import.meta.url),'utf8');
 const view=readFileSync(new URL('../dist/smoke-view.js',import.meta.url),'utf8');
 const model=readFileSync(new URL('../dist/smoke-model.js',import.meta.url),'utf8');
 const index=readFileSync(new URL('../dist/index.html',import.meta.url),'utf8');
 assert.match(audio,/name==='smoke'[\s\S]{0,400}2\.1,\.16,3400/,'two-second hiss');
 assert.match(view,/smoothstep\(\.28,1\.05/,'feathered envelope, no hard edge');
 assert.match(view,/swirl/,'internal movement');
 assert.match(model,/COVER · 15s/,'can label says 15s');
 assert.match(index,/15s cloud/,'armory says 15s');
 assert.doesNotMatch(index,/10-second cloud|10s cloud/);
});

test('Two clouds stay in budget: one draw each, steps scale by quality',()=>{
 const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera();camera.position.set(0,1.6,20);
 const view=buildSmokeView({THREE,scene,camera});
 const g={time:3,smokes:[cloud(3),{...cloud(3),id:8,x:12}]};
 view.setQuality('balanced',true);assert.equal(view.steps(),12,'phone balanced steps');
 view.update(g);assert.equal(scene.children.length,2,'one draw per cloud');
 view.setQuality('low',true);assert.equal(view.steps(),8,'phone low steps');
 view.setQuality('high',false);assert.equal(view.steps(),20,'desktop high steps');
 view.dispose();
});
