import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from '../dist/vendor/three.module.js';
import {GLTFLoader} from '../dist/vendor/GLTFLoader.js';
import {CHARACTER_LOOKS,CHARACTER_MODELS,characterModelFor,lookFor} from '../dist/character-models.js';
import {prepareWrenScene,prepareCharacterScene,CHARACTER_GLB,createRigAnimator,cloneWrenBody,cloneCharacterBody,buildWrenRifle,buildCharacterRifle,attachGunToRightHand,updateGunOnRightHand,skinnedBounds,TPP_GRIPS,WREN_HEIGHT} from '../dist/wren-model.js';

const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const ids=Object.keys(CHARACTER_LOOKS);

test('five characters keep distinct identity metadata',()=>{
 assert.deepEqual(ids,['operator','wren','hush','volt','brick']);
 assert.equal(CHARACTER_LOOKS.wren.gender,'female');
 assert.equal(CHARACTER_LOOKS.hush.gender,'female');
 assert.equal(new Set(ids.map(id=>CHARACTER_LOOKS[id].accent)).size,5);
 assert.equal(lookFor('nope').id,'operator');
});

test('model sources: WREN/HUSH/BRICK GLB in matches, VOLT art in lobby + soldier in matches',()=>{
 for(const id of ['wren','hush','brick']){
  assert.equal(characterModelFor(id,'match'),'glb',id+' GLB in matches');
  assert.equal(characterModelFor(id,'lobby'),'glb',id+' lobby podium GLB');
 }
 assert.equal(characterModelFor('volt','lobby'),'art','VOLT keeps 2D art until it has a model');
 for(const id of ['operator','volt'])
  assert.equal(characterModelFor(id,'match'),'soldier',id+' uses the standard soldier/enemy model in matches');
 for(const id of ['operator','hush','brick'])
  assert.equal(characterModelFor(id,'lobby'),'glb',id+' lobby podium GLB');
});

test('procedural character bodies are gone from every surface',()=>{
 for(const file of ['dist/character-models.js','dist/player-view.js','dist/agents-view.js','dist/game.js','dist/index.html']){
  const src=read(file);
  assert.doesNotMatch(src,/buildCharacterModel|buildCharacterGear|attachCharacterGear|poseCharacterModel|createCharacterShowcase|characterShowcase|lobby-character-canvas/,file+' shows no procedural character');
 }
 assert.doesNotMatch(read('dist/player-view.js'),/gearGroup|applyCharacterLook/,'no gear overlay or recolouring in TPP');
 assert.doesNotMatch(read('dist/agents-view.js'),/gearGroup/,'no gear overlay on AI');
});

test('lobby podium GLBs wired, VOLT artwork fallback, credits kept',()=>{
 const agents=read('dist/lobby-agents.js'),sources=read('dist/assets/lobby/SOURCES.txt'),readme=read('README.md');
 for(const id of ['operator','wren','hush','brick'])assert.match(agents,new RegExp(id+':'));
 assert.doesNotMatch(agents,/volt:/,'VOLT keeps artwork');
 assert.match(sources,/wren\.glb[\s\S]*CC-BY-4\.0/);
 assert.match(sources,/brick\.glb[\s\S]*CC-BY-4\.0/);
 assert.match(sources,/hush\.glb[\s\S]*CC-BY-NC-4\.0/,'HUSH non-commercial note stays');
 assert.match(readme,/CC BY/);
 assert.match(readme,/CC BY-NC/,'README keeps the HUSH NC warning');
});

// HUSH/BRICK carry embedded textures; node has no image decoder, and the
// retarget test only needs geometry/bones, so stub the bitmap decode.
globalThis.self??=globalThis;
globalThis.createImageBitmap??=async()=>({width:1,height:1,close(){}});
async function loadGlb(path){
 const bytes=readFileSync(new URL('../'+path,import.meta.url));
 return new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'');
}
let templatePromise=null;
function wrenTemplate(){
 templatePromise??=(async()=>{
  const soldier=await loadGlb('dist/assets/characters/soldier.glb');
  const wren=await loadGlb('dist/assets/lobby/wren.glb');
  return prepareWrenScene(wren.scene,soldier.scene,soldier.animations);
 })();
 return templatePromise;
}

test('WREN GLB retargets soldier clips: idle/run/aim poses stay upright with feet on the ground',async()=>{
 const tpl=await wrenTemplate();
 assert.ok(Math.abs(tpl.scale*tpl.height-WREN_HEIGHT)<.01,'scaled to WREN height');
 const root=new THREE.Group();root.add(tpl.body);
 const anim=createRigAnimator(tpl.body,tpl.clips);
 for(const name of ['idle','walk','run','jump'])assert.ok(anim.lowerActions[name],name+' lower action');
 assert.ok(anim.upperActions.reload,'reload upper action');
 assert.ok(anim.deathAction,'death action for AI');
 for(const [label,weights] of [['idle',{idle:1}],['run',{run:1}],['aim',{idle:1}]]){
  const targets=new Map();
  for(const [n,w]of Object.entries(weights))targets.set(anim.lowerActions[n],w);
  targets.set(anim.upperAction,1);
  for(let i=0;i<30;i++){anim.blend(targets,1/30);anim.mixer.update(1/30);}
  root.updateMatrixWorld(true);
  const bounds=skinnedBounds(tpl.body);
  assert.ok(bounds.min.y>-.12&&bounds.min.y<.25,label+' feet near ground, minY='+bounds.min.y.toFixed(2));
  assert.ok(bounds.max.y>1.35&&bounds.max.y<1.85,label+' head height sane, maxY='+bounds.max.y.toFixed(2));
  const head=tpl.bones.head.getWorldPosition(new THREE.Vector3());
  assert.ok(Math.abs(head.x)<.25&&head.y>1.25,label+' head upright over hips');
 }
});

test('WREN gun attaches to the right-hand bone, points forward, hands on grips',async()=>{
 const tpl=await wrenTemplate();
 const {body,bones}=cloneWrenBody(tpl);
 const root=new THREE.Group();root.add(body);
 const anim=createRigAnimator(body,tpl.clips);
 const targets=new Map([[anim.lowerActions.idle,1],[anim.upperAction,1]]);
 for(let i=0;i<30;i++){anim.blend(targets,1/30);anim.mixer.update(1/30);}
 const holder=new THREE.Group(),rifle=buildWrenRifle();
 rifle.scale.setScalar(TPP_GRIPS.rifle.scale);holder.add(rifle);
 assert.ok(attachGunToRightHand(bones,holder));
 assert.equal(holder.parent,bones.rightHand,'gun holder parented to right-hand bone');
 const spec=updateGunOnRightHand({root,bones,holder,weaponId:'rifle',pose:{ads:true,pitch:0}});
 root.updateMatrixWorld(true);
 const gripWorld=holder.localToWorld(new THREE.Vector3(...spec.grip).multiplyScalar(spec.scale));
 const supportWorld=holder.localToWorld(new THREE.Vector3(...spec.support).multiplyScalar(spec.scale));
 assert.ok(bones.rightHand.getWorldPosition(new THREE.Vector3()).distanceTo(gripWorld)<.03,'right hand on trigger grip');
 assert.ok(bones.leftHand.getWorldPosition(new THREE.Vector3()).distanceTo(supportWorld)<.03,'left hand on support grip');
 const forward=new THREE.Vector3(0,0,-1).applyQuaternion(holder.getWorldQuaternion(new THREE.Quaternion()));
 assert.ok(forward.z<-.85,'gun points forward, z='+forward.z.toFixed(2));
 const muzzle=rifle.userData.muzzle.getWorldPosition(new THREE.Vector3());
 assert.ok(muzzle.z<-.5&&muzzle.y>1.1,'muzzle forward at shoulder height');
});

test('player and AI views switch every GLB character to its model',()=>{
 const player=read('dist/player-view.js'),agents=read('dist/agents-view.js');
 assert.match(player,/rigged\.glb\[currentCharacter\]/,'player TPP GLB body switch by character id');
 assert.match(player,/loadCharacterTemplate/,'player loads character GLBs');
 assert.match(player,/modelCharacter/,'player model follows the lobby pick in every mode');
 assert.match(agents,/e\.character in CHARACTER_GLB/,'AI GLB body switch by character id');
 assert.match(agents,/cloneCharacterBody/,'AI GLB instances cloned from template');
 assert.match(player,/volt-gear/,'VOLT soldier carries VOLT gear until it has a model');
});

test('HUSH and BRICK GLBs retarget soldier clips upright, gun in both hands',async()=>{
 const soldier=await loadGlb('dist/assets/characters/soldier.glb');
 for(const id of ['hush','brick']){
  const glb=await loadGlb('dist/assets/lobby/'+id+'.glb');
  const tpl=prepareCharacterScene(glb.scene,soldier.scene,soldier.animations,{height:CHARACTER_GLB[id].height,name:id});
  assert.ok(Math.abs(tpl.scale*tpl.height-CHARACTER_GLB[id].height)<.01,id+' scaled to height');
  const {body,bones}=cloneCharacterBody(tpl);
  const root=new THREE.Group();root.add(body);
  const anim=createRigAnimator(body,tpl.clips);
  for(const name of ['idle','walk','run','jump'])assert.ok(anim.lowerActions[name],id+' '+name+' lower action');
  assert.ok(anim.upperActions.reload,id+' reload upper action');
  for(const weights of [{idle:1},{run:1}]){
   const targets=new Map();
   for(const [n,w]of Object.entries(weights))targets.set(anim.lowerActions[n],w);
   targets.set(anim.upperAction,1);
   for(let i=0;i<30;i++){anim.blend(targets,1/30);anim.mixer.update(1/30);}
   root.updateMatrixWorld(true);
   const bounds=skinnedBounds(body);
   assert.ok(bounds.min.y>-.15&&bounds.min.y<.3,id+' feet near ground, minY='+bounds.min.y.toFixed(2));
   assert.ok(bounds.max.y>1.3&&bounds.max.y<2.1,id+' head height sane, maxY='+bounds.max.y.toFixed(2));
  }
  const holder=new THREE.Group(),rifle=buildCharacterRifle(CHARACTER_GLB[id].accent);
  rifle.scale.setScalar(TPP_GRIPS.rifle.scale);holder.add(rifle);
  assert.ok(attachGunToRightHand(bones,holder),id+' gun on right hand');
  const spec=updateGunOnRightHand({root,bones,holder,weaponId:'rifle',pose:{ads:true,pitch:0}});
  root.updateMatrixWorld(true);
  const gripWorld=holder.localToWorld(new THREE.Vector3(...spec.grip).multiplyScalar(spec.scale));
  const supportWorld=holder.localToWorld(new THREE.Vector3(...spec.support).multiplyScalar(spec.scale));
  assert.ok(bones.rightHand.getWorldPosition(new THREE.Vector3()).distanceTo(gripWorld)<.03,id+' right hand on grip');
  assert.ok(bones.leftHand.getWorldPosition(new THREE.Vector3()).distanceTo(supportWorld)<.03,id+' left hand on support');
 }
});
