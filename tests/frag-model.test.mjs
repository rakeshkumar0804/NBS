import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from '../dist/vendor/three.module.js';
import {FRAG_MODEL,buildFragModel,applyFragPin,fragPinState,fragSpin,makeFragBodyTexture} from '../dist/frag-model.js';
import {FRAG,fragDamage,blastMix,blastShake} from '../dist/frag.js';
import {THROW} from '../dist/throwables.js';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');

test('Grenade model: ribbed olive body, fuse, lever, pin and ring, NBS stencil',()=>{
 const grenade=buildFragModel(THREE);
 assert.equal(grenade.name,'frag-grenade');
 for(const part of FRAG_MODEL.parts)assert.ok(grenade.getObjectByName(part),'missing '+part);
 const body=grenade.getObjectByName('frag-body');
 assert.ok(body.material.map,'body texture carries ribs, stripe and stencil');
 assert.equal(FRAG_MODEL.labelText,'NBS');
 assert.ok(makeFragBodyTexture(THREE),'body texture builds headless');
 const ribs=grenade.getObjectByName('frag-ribs');
 assert.ok(ribs.children.length>=4,'raised rib rings around the body');
 const fuse=grenade.getObjectByName('frag-fuse');
 assert.ok(fuse.position.y>=0&&grenade.getObjectByName('frag-fuse-body').position.y>.05,'fuse head on top');
 const lever=grenade.getObjectByName('frag-lever');
 assert.ok(lever.getObjectByName('frag-lever-spoon'),'lever spoon down the side');
 const ring=grenade.getObjectByName('frag-ring');
 assert.ok(ring.geometry.type==='TorusGeometry','pull ring is a ring');
});

test('Pin pull sequence: pin slides out, lever held, flips only on release',()=>{
 const grenade=buildFragModel(THREE);
 const pin=grenade.getObjectByName('frag-pin'),lever=grenade.getObjectByName('frag-lever');
 applyFragPin(grenade,0,false);
 assert.equal(pin.position.x,0);assert.equal(lever.rotation.z,0,'lever held down');
 applyFragPin(grenade,.5,false);
 assert.ok(pin.position.x>.02&&pin.position.x<.085,'pin halfway out');
 assert.equal(lever.rotation.z,0,'lever still held while aiming');
 applyFragPin(grenade,1,false);
 assert.ok(Math.abs(pin.position.x-.085)<1e-9,'pin fully out');
 assert.ok(pin.visible,'pin still in hand before release');
 applyFragPin(grenade,1,true);
 assert.ok(lever.rotation.z<-1.5,'lever flips away on release');
 assert.equal(pin.visible,false,'pin gone once thrown');
 assert.deepEqual(fragPinState(0),{pinOut:0,leverAngle:0,pinVisible:true});
 assert.equal(FRAG_MODEL.pinPullSeconds,.35);
 // Fuse timing and damage unchanged: fuse starts at release.
 assert.equal(THROW.frag.fuse,2.4);
 assert.equal(FRAG.peakDamage,260);assert.equal(FRAG.innerRadius,2.75);assert.equal(FRAG.radius,10);
 assert.equal(fragDamage(1),260);assert.equal(fragDamage(10),0);
 const spinA=fragSpin(0,3),spinB=fragSpin(.5,3);
 assert.ok(Math.abs(spinB.x-spinA.x)>4,'thrown grenade tumbles');
});

test('Boom gets quieter with distance, walls muffle, shake scales',()=>{
 const near=blastMix(2),mid=blastMix(12),far=blastMix(35);
 assert.ok(near.gain>mid.gain&&mid.gain>far.gain,'gain falls with distance');
 assert.ok(near.frequency>far.frequency,'far boom is low rumble, near is sharp');
 assert.ok(near.crack>0&&far.crack===0,'crack only near');
 assert.ok(near.rumble>far.rumble);
 assert.equal(near.earRing,true);assert.equal(far.earRing,false);
 const walled=blastMix(5,true),clear=blastMix(5,false);
 assert.ok(walled.gain<clear.gain*.5,'wall cuts the boom hard');
 assert.ok(walled.frequency<1000,'wall muffles to rumble');
 assert.equal(walled.crack,0);assert.equal(walled.earRing,false);
 assert.ok(blastShake(2)>blastShake(10)&&blastShake(10)>0,'shake strong close, weaker far');
 assert.equal(blastShake(20),0);assert.equal(blastShake(30),0,'no shake far away');
 assert.ok(blastShake(4,true)<blastShake(4,false)*.5,'wall cuts shake');
 assert.equal(blastShake(2,false,true),0,'reduced motion: no shake');
});

test('Grenade visible in hand aiming, TPP, AI windup and thrown',()=>{
 const game=read('dist/game.js');
 assert.match(game,/throwAim\?\.kind==='frag'/,'aiming shows the grenade');
 assert.match(game,/fragModel\.root\.visible=true/,'in-hand viewmodel shown');
 assert.match(game,/fragPinAt=time;sound\.sound\('fragPin'\)/,'pin pull sound on aim');
 assert.match(game,/applyFragPin\(fragModel\.grenade/,'pin animation driven in hand');
 assert.match(game,/fragAim:throwAim/,'TPP told about the aim');
 assert.match(game,/blastShake\(d,!lineOfSight/,'shake scaled, wall-aware');
 const weapons=read('dist/weapons-view.js');
 assert.match(weapons,/models\.set\('frag'/,'frag viewmodel built');
 assert.match(weapons,/weapon-frag/,'named viewmodel root');
 const player=read('dist/player-view.js');
 assert.match(player,/tppFrag\.visible=!!fragAim/,'TPP grenade while aiming');
 const agents=read('dist/agents-view.js');
 assert.match(agents,/fragGrenade\.visible=\(e\.fragWindup\|\|0\)>0/,'AI grenade during windup');
 const view=read('dist/objective-view.js');
 assert.match(view,/buildFragModel\(THREE,\{scale:1\.2\}\)/,'thrown projectile is the grenade');
 assert.match(view,/applyFragPin\(grenade,1,true\)/,'thrown lever released, pin gone');
 assert.match(view,/burstLever/,'lever flies off separately');
 assert.match(view,/fragSpin\(time,b\.id\)/,'thrown grenade tumbles');
 const audio=read('dist/audio.js');
 assert.match(audio,/name==='fragPin'/,'pin pull sound exists');
 assert.match(audio,/blastMix\(position\?\.distance/,'boom uses distance mix');
 const engine=read('dist/engine.js');
 assert.match(engine,/e\.fragWindup=\.45/,'AI frag telegraphed windup');
});
