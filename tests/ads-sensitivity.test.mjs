import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {adsFovForWeapon,lookSensitivityFactor} from '../dist/input.js';
const game=readFileSync(new URL('../dist/game.js',import.meta.url),'utf8');
const factor=(opts)=>lookSensitivityFactor({baseFov:76,adsFov:adsFovForWeapon({baseFov:76,...opts}),aimBlend:1});
test('hip fire sensitivity is unscaled and ADS scales by actual zoom',()=>{
 assert.equal(lookSensitivityFactor({baseFov:76,adsFov:49,aimBlend:0}),1);
 const rifle=factor({weaponZoom:27}),reflex=factor({weaponZoom:27,reflexZoom:2});
 assert.ok(rifle<.65&&rifle>.5,'rifle ADS slower than hip: '+rifle);
 assert.ok(reflex<rifle*.6,'reflex 2x slows much more than plain ADS: '+reflex+' vs '+rifle);
 const scope15=factor({scoped:true,scopeZoom:1.5}),scope4=factor({scoped:true,scopeZoom:4}),scope8=factor({scoped:true,scopeZoom:8});
 assert.ok(scope15>scope4&&scope4>scope8,'scope sensitivity falls as zoom rises');
 assert.ok(scope8<.15,'8x is fine-aim slow: '+scope8);
 // Wider-zoom weapons keep more speed than tighter ones at the same base FOV.
 assert.ok(factor({weaponZoom:20})>factor({weaponZoom:27}),'shotgun/sidearm ADS faster than rifle');
});
test('factor blends with the sight picture and stays finite at extremes',()=>{
 const half=lookSensitivityFactor({baseFov:76,adsFov:19,aimBlend:.5});
 const full=lookSensitivityFactor({baseFov:76,adsFov:19,aimBlend:1});
 assert.ok(half>full&&half<1,'mid-blend sits between hip and full ADS');
 for(const bad of [{},{baseFov:NaN,adsFov:NaN,aimBlend:NaN},{baseFov:1000,adsFov:-5,aimBlend:9}]){
  const f=lookSensitivityFactor(bad);assert.ok(Number.isFinite(f)&&f>=.05&&f<=1,JSON.stringify(bad));
 }
});
test('mouse, touch, gyro and IJKL all share the zoom factor',()=>{
 assert.equal((game.match(/const zoomFactor=lookZoomFactor\(\)/g)||[]).length,3,'three look handlers');
 assert.doesNotMatch(game,/aimHeld\?\.64:1/,'flat ADS factor gone');
 assert.match(game,/lookRate=lookZoomFactor\(\)/,'keyboard look scaled too');
 assert.match(game,/scoped:!thirdPersonActive&&w\.id==='marksman'/,'scope FOV only in FPP marksman, matching renderer');
});
