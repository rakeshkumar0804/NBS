import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolveReducedMotion,fireCountsFor,twoFireBudget,flameFlicker,STEADY_FLICKER} from '../dist/reduced-motion.js';
import {blastShake} from '../dist/frag.js';
import {guardedFlash} from '../dist/flash-guard.js';

const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');

test('OS preference is the default, saved toggle overrides it',()=>{
 assert.equal(resolveReducedMotion(undefined,true),true,'OS reduce, never touched toggle');
 assert.equal(resolveReducedMotion(undefined,false),false);
 assert.equal(resolveReducedMotion(false,true),false,'player turned it off in game');
 assert.equal(resolveReducedMotion(true,false),true,'player turned it on in game');
 const game=read('dist/game.js');
 assert.match(game,/resolveReducedMotion\(savedSettings\.reducedMotion,matchMedia\('\(prefers-reduced-motion: reduce\)'\)\.matches\)/);
});

test('reduced motion calms shake, flash and flame flicker to steady',()=>{
 assert.equal(blastShake(2,false,true),0,'no camera shake');
 assert.ok(blastShake(2,false,false)>0);
 assert.ok(guardedFlash('blast',1,true)<=.25,'blast flash capped');
 assert.ok(guardedFlash('damage',.7,true)<=.18,'damage flash capped, still visible');
 const seed={flick:12,phase:.3};
 for(const t of [0,.4,1.7,9])assert.equal(flameFlicker(t,seed,true),STEADY_FLICKER,'flames steady, not flickering');
 assert.notEqual(flameFlicker(0,seed,false),flameFlicker(.4,seed,false),'normal mode still flickers');
});

test('every audited effect is gated in code',()=>{
 const game=read('dist/game.js'),view=read('dist/objective-view.js'),css=read('dist/style.css');
 assert.match(game,/bob=settings\.reducedMotion\?0:/,'weapon/head bob off');
 assert.match(game,/sway=settings\.reducedMotion\?0:/,'weapon sway off');
 assert.match(game,/aimBlend=settings\.reducedMotion\?Number\(p\.ads\)/,'ADS snaps, no zoom glide');
 assert.match(game,/if\(animate&&!settings\.reducedMotion\)\{rotors/,'rotors/dust still');
 assert.match(game,/applyReducedMotion\(\)/,'body class applied');
 assert.match(css,/body\.reduced-motion \*/,'HUD/UI transitions off with in-game toggle');
 assert.match(view,/light\.visible=reducedMotion\?true:/,'fuse light steady, no strobe');
 assert.match(view,/beamMat\.opacity=reducedMotion\?\.15:/,'objective marker steady');
 assert.match(view,/diamond\.rotation\.y=reducedMotion/,'marker diamond does not spin');
 assert.match(view,/flameFlicker\(time,s,reducedMotion\)/,'fire flicker gated');
 assert.match(read('dist/lobby-3d.js'),/classList\.contains\('reduced-motion'\)/,'lobby sway honours in-game toggle, not only OS');
 assert.match(read('dist/render-budget.js'),/reducedMotion\?1:lampFlicker/,'lamp flicker steady');
 assert.match(read('dist/explosion-view.js'),/s\.reducedMotion\?0:t\*/,'blast fire planes do not spin');
});

test('two fires fit the phone budget at every quality',()=>{
 // Phone (touch) balanced is the default Rakesh plays on.
 const phone=twoFireBudget('balanced',true);
 assert.deepEqual({...phone.counts},{flames:48,embers:18,smoke:4,light:12});
 assert.equal(phone.particlesTwoFires,140);
 assert.equal(phone.drawCallsTwoFires,14,'7 instanced draws per fire');
 assert.ok(phone.trisTwoFires<500,`two fires ${phone.trisTwoFires} tris`);
 const phoneLow=twoFireBudget('low',true);
 assert.equal(phoneLow.particlesTwoFires,94);
 const desktop=twoFireBudget('high',false);
 assert.equal(desktop.counts.flames,96,'desktop high keeps full fire');
 assert.equal(desktop.particlesTwoFires,278);
 for(const q of ['high','balanced','low']){
  assert.ok(fireCountsFor(q,true).flames<fireCountsFor(q,false).flames,`${q}: touch scales down`);
  assert.ok(fireCountsFor(q,true).light<fireCountsFor(q,false).light,`${q}: touch light cheaper`);
 }
 assert.equal(fireCountsFor('nonsense',true).flames,48,'bad quality falls back to balanced');
 const game=read('dist/game.js');
 assert.match(game,/objectiveView\.setQuality\?\.\(settings\.quality,/,'quality reaches the fire view');
 assert.match(read('dist/objective-view.js'),/u\.flames\.count=fireCounts\.flames/,'instanced count scaled, no realloc');
});
