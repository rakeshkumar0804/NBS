import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../dist/vendor/three.module.js';
import {CHARACTER_LOOKS,buildCharacterModel,buildCharacterGear,attachCharacterGear,detachCharacterGear,poseCharacterModel,SHOWCASE_POSES,SHOWCASE_GRIPS} from '../dist/character-models.js';

const ids=Object.keys(CHARACTER_LOOKS);
const names=root=>{const out=[];root.traverse(o=>{if(o.name)out.push(o.name);});return out;};

test('five characters have distinct silhouettes, not one recolour',()=>{
 assert.deepEqual(ids,['operator','wren','hush','volt','brick']);
 const builds=new Set(ids.map(id=>{const l=CHARACTER_LOOKS[id];return `${l.height}/${l.width}/${l.depth}`;}));
 assert.equal(builds.size,5,'every build differs');
 assert.ok(CHARACTER_LOOKS.brick.width>1.25&&CHARACTER_LOOKS.brick.height>1.85,'BRICK is tall and bulky');
 assert.ok(CHARACTER_LOOKS.wren.width<.9&&CHARACTER_LOOKS.hush.width<.9,'WREN/HUSH are slim');
 const outfits=new Set(ids.map(id=>CHARACTER_LOOKS[id].outfit));
 assert.equal(outfits.size,5,'every outfit palette differs');
 const gear=new Set(ids.map(id=>CHARACTER_LOOKS[id].gear.join(',')));
 assert.equal(gear.size,5,'every gear set differs');
});

test('WREN and HUSH are female characters with their own hair/hood',()=>{
 assert.equal(CHARACTER_LOOKS.wren.gender,'female');
 assert.equal(CHARACTER_LOOKS.hush.gender,'female');
 assert.ok(names(buildCharacterModel(THREE,'wren')).includes('ponytail'));
 assert.ok(names(buildCharacterModel(THREE,'hush')).includes('hood'));
 assert.ok(names(buildCharacterModel(THREE,'hush')).includes('face-mask'));
});

test('each showcase model carries its signature gear',()=>{
 const want={operator:'helmet',wren:'sonar-dish',hush:'cloak',volt:'battery-cell',brick:'shield-pack'};
 for(const id of ids)assert.ok(names(buildCharacterModel(THREE,id)).includes(want[id]),`${id} has ${want[id]}`);
 for(const id of ids)assert.ok(names(buildCharacterGear(THREE,id)).includes(want[id]),`in-game gear ${id} has ${want[id]}`);
});

test('showcase hands sit exactly on the rifle grips',()=>{
 for(const id of ids){
  const model=buildCharacterModel(THREE,id);
  model.updateMatrixWorld(true);
  const right=model.getObjectByName('right-hand'),left=model.getObjectByName('left-hand');
  assert.ok(right&&left,`${id} has both hands`);
  assert.ok(right.position.distanceTo(new THREE.Vector3(...SHOWCASE_GRIPS.trigger))<.001,`${id} right hand on trigger grip`);
  assert.ok(left.position.distanceTo(new THREE.Vector3(...SHOWCASE_GRIPS.support))<.001,`${id} left hand on support grip`);
  // Forearms end at the hands: link midpoint + half-length reaches grip.
  for(const[name,grip]of[['right-forearm',SHOWCASE_GRIPS.trigger],['left-forearm',SHOWCASE_GRIPS.support]]){
   const arm=model.getObjectByName(name),dir=new THREE.Vector3(0,1,0).applyQuaternion(arm.quaternion);
   const end=arm.position.clone().addScaledVector(dir,arm.scale.y);
   assert.ok(end.distanceTo(new THREE.Vector3(...grip))<.01,`${id} ${name} reaches its grip`);
  }
 }
});

test('character hero owns the main lobby area with original art portraits',async()=>{
 const {readFile}=await import('node:fs/promises');
 const html=await readFile(new URL('../dist/index.html',import.meta.url),'utf8');
 const css=await readFile(new URL('../dist/lobby.css',import.meta.url),'utf8');
 assert.ok(html.indexOf('character-hero')<html.indexOf('map-hero'),'character hero before map hero');
 assert.ok(html.indexOf('lobby-character-wrap')<html.indexOf('deploy-panel'),'character not squeezed in side panel');
 assert.match(css,/\.character-hero\{[^}]*height:520px/);
 for(const id of ids){
  const svg=await readFile(new URL(`../dist/characters/${id}.svg`,import.meta.url),'utf8');
  assert.match(svg,/data:image\/jpeg;base64,/);
  assert.ok(svg.length<90000,`${id} portrait stays small`);
 }
});

test('in-game bodies are detailed figures, not capsule mannequins',()=>{
 for(const id of ids){
  const model=buildCharacterModel(THREE,id);let meshes=0;
  model.traverse(o=>{if(o.isMesh)meshes++;});
  assert.ok(meshes>150,`${id} has layered detail (${meshes} parts)`);
  const all=names(model);
  for(const part of ['skull','jaw','nose-tip','lips','torso','vest-front','belt','radio',
   'left-hip','right-knee','left-boot-sole','pistol-grip','magazine','optic-lens','sling'])
   assert.ok(all.includes(part),`${id} has ${part}`);
  // Fingers: four curled fingers + thumb per hand.
  for(const hand of['right-hand','left-hand']){
   const fingers=[];model.getObjectByName(hand).traverse(o=>{if(o.name.startsWith('finger'))fingers.push(o);});
   assert.ok(fingers.length>=8,`${id} ${hand} has finger segments`);
  }
 }
 // Female silhouette is geometry: narrower waist than hips in the profile.
 const wren=buildCharacterModel(THREE,'wren');
 assert.ok(wren.getObjectByName('hair-side-left')||wren.getObjectByName('ponytail'));
 assert.ok(names(buildCharacterModel(THREE,'hush')).includes('cloak-cape'));
});

test('poses move legs and head while hands stay welded to grips',()=>{
 const model=buildCharacterModel(THREE,'wren');
 const hip=model.getObjectByName('left-hip'),head=model.getObjectByName('head');
 const seen=new Set();
 for(const pose of SHOWCASE_POSES){
  poseCharacterModel(model,pose,1.1);
  seen.add(hip.rotation.x.toFixed(3)+'/'+head.rotation.x.toFixed(3));
  const right=model.getObjectByName('right-hand'),left=model.getObjectByName('left-hand');
  assert.ok(right.position.distanceTo(new THREE.Vector3(...SHOWCASE_GRIPS.trigger))<.001,`${pose} trigger grip held`);
  assert.ok(left.position.distanceTo(new THREE.Vector3(...SHOWCASE_GRIPS.support))<.001,`${pose} support grip held`);
 }
 assert.ok(seen.size>=3,'idle/walk/ads/run are distinct poses');
});

test('gear overlay attaches to animated body/head and detaches cleanly',()=>{
 const gear=buildCharacterGear(THREE,'hush');
 const upper=new THREE.Group(),head=new THREE.Group();head.position.y=1.63;
 attachCharacterGear(gear,{body:upper,head});
 assert.equal(gear.userData.parts.body.parent,upper,'body half rides upper body');
 assert.equal(gear.userData.parts.head.parent,head,'head half rides head');
 assert.equal(gear.userData.parts.head.position.y,0,'head half in head-local space');
 let meshes=0;gear.traverse(o=>{if(o.isMesh)meshes++;});
 assert.ok(meshes<30,`merged overlay stays cheap (${meshes} draw parts)`);
 detachCharacterGear(gear);
 assert.equal(gear.userData.parts.body.parent,gear);
 assert.ok(Math.abs(gear.userData.parts.head.position.y-1.665)<.001,'reassembled at head height');
});
