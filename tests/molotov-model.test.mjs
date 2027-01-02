import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from '../dist/vendor/three.module.js';
import {MOLOTOV_MODEL,buildMolotovModel,animateMolotovFlame,molotovSpin,molotovFlameScale,makeMolotovLabelTexture} from '../dist/molotov-model.js';
import {MOLOTOV} from '../dist/molotov.js';
import {simulateThrow,THROW} from '../dist/throwables.js';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');

test('Bottle model: green body, brown neck, NBS label, cloth, flame',()=>{
 const bottle=buildMolotovModel(THREE);
 assert.equal(bottle.name,'molotov-bottle');
 for(const part of MOLOTOV_MODEL.parts)assert.ok(bottle.getObjectByName(part),'missing '+part);
 const body=bottle.getObjectByName('molotov-body');
 assert.equal('#'+body.material.color.getHexString(),MOLOTOV_MODEL.bodyColour,'dark green glass');
 assert.ok(body.material.transparent&&body.material.opacity<1,'glass is translucent');
 const neck=bottle.getObjectByName('molotov-neck');
 assert.equal('#'+neck.material.color.getHexString(),MOLOTOV_MODEL.neckColour,'brown neck');
 assert.ok(neck.position.y>body.position.y,'neck above body');
 const label=bottle.getObjectByName('molotov-label');
 assert.ok(label.material.map,'label has a drawn texture');
 assert.equal(MOLOTOV_MODEL.labelText,'NBS');
 assert.ok(makeMolotovLabelTexture(THREE),'label texture builds headless');
 const cloth=bottle.getObjectByName('molotov-cloth');
 assert.ok(cloth.children.length>=4,'cloth lumps + strip in the mouth');
 assert.ok(cloth.children.every(c=>c.position.y>.1),'cloth sits in the mouth');
 const flame=bottle.getObjectByName('molotov-flame');
 assert.ok(flame.isSprite&&flame.position.y>.2,'small flame above the cloth');
 animateMolotovFlame(bottle,1.3,2);
 assert.ok(flame.scale.y>0&&flame.scale.y<.25,'flame flickers at small size');
 assert.notEqual(molotovFlameScale(0),molotovFlameScale(.4),'flame scale animates');
});

test('Thrown bottle spins and breaks on first impact, fire unchanged',()=>{
 const a=molotovSpin(0,4),b=molotovSpin(.5,4);
 assert.ok(Math.abs(b.x-a.x)>4,'end-over-end tumble in flight');
 assert.notEqual(a.y,b.y,'yaw wobble too');
 // Arc/physics: molotov ends at first impact (breaks, never bounces).
 const collide=(o,dir,max)=>o.y-dir.y*max<=0?{point:{x:o.x+dir.x*max,y:0,z:o.z+dir.z*max},normal:{x:0,y:1,z:0},material:'concrete'}:null;
 const sim=simulateThrow({kind:'molotov',x:0,y:1.6,z:0,vx:0,vy:5,vz:-12,fuse:THROW.molotov.fuse},collide);
 assert.ok(sim.landing&&sim.flightTime<THROW.molotov.fuse,'breaks on impact before fuse');
 assert.equal(MOLOTOV.radius,3.2);assert.equal(MOLOTOV.duration,6,'fire balance unchanged');
 const view=read('dist/objective-view.js');
 assert.match(view,/buildMolotovModel\(THREE,\{scale:1\.15\}\)/,'thrown projectile is the bottle');
 assert.match(view,/molotovSpin\(time,b\.id\)/,'thrown bottle spins');
 assert.match(view,/burstShards/,'glass shards burst on break');
});

test('Bottle visible in hand aiming, TPP and AI windup',()=>{
 const game=read('dist/game.js');
 assert.match(game,/throwAim\?\.kind==='molotov'/,'aiming shows the bottle');
 assert.match(game,/molotovModel\.root\.visible=true/,'in-hand viewmodel shown');
 assert.match(game,/molotovRaiseUntil/,'tap-throw raise animation');
 assert.match(game,/molotovAim:throwAim/,'TPP told about the aim');
 const weapons=read('dist/weapons-view.js');
 assert.match(weapons,/models\.set\('molotov'/,'molotov viewmodel built');
 assert.match(weapons,/weapon-molotov/,'named viewmodel root');
 const player=read('dist/player-view.js');
 assert.match(player,/tppMolotov\.visible=!!molotovAim/,'TPP bottle while aiming');
 const agents=read('dist/agents-view.js');
 assert.match(agents,/molotovBottle\.visible=\(e\.molotovWindup\|\|0\)>0/,'AI bottle during windup');
 // Frag/smoke thrown models untouched.
 const view=read('dist/objective-view.js');
 assert.match(view,/grenadeGeo,b\.kind==='smoke'\?smokeMat2:grenadeMat/,'frag/smoke models unchanged');
});
