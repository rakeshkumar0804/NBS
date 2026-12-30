import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../dist/vendor/three.module.js';
import {CHARACTER_LOOKS,buildCharacterModel,buildCharacterGear,SHOWCASE_GRIPS} from '../dist/character-models.js';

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
