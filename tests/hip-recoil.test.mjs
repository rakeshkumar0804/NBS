import test from 'node:test';
import assert from 'node:assert/strict';
import {recoilKick} from '../dist/combat-feel.js';
import {WEAPONS} from '../dist/operations.js';

const GUNS=['rifle','smg','shotgun','marksman','lmg','sidearm'];
const weapon=id=>WEAPONS.find(w=>w.id===id);

test('hip fire yaw never flips sign within a burst, any gun',()=>{
 for(const id of GUNS){
  const w=weapon(id),signs=new Set();
  for(let i=0;i<24;i++){const {yaw}=recoilKick(w,i,false,false);assert.notEqual(yaw,0,id);signs.add(Math.sign(yaw));}
  assert.equal(signs.size,1,`${id} hip yaw flips direction`);
 }
});

test('hip fire climbs mostly up: pitch dominates yaw every shot',()=>{
 for(const id of GUNS){
  const w=weapon(id);
  for(let i=0;i<24;i++){
   const k=recoilKick(w,i,false,false);
   assert.ok(k.pitch>0,id);
   assert.ok(Math.abs(k.yaw)<=k.pitch*.35,`${id} shot ${i} yaw ${k.yaw} vs pitch ${k.pitch}`);
  }
  // Drift magnitude grows smoothly (monotonic), no zigzag steps.
  let prev=0;
  for(let i=0;i<13;i++){const m=Math.abs(recoilKick(w,i,false,false).yaw);assert.ok(m>=prev,`${id} drift not smooth at ${i}`);prev=m;}
 }
});

test('hip drift direction is per-gun character: LMG walks left, others right',()=>{
 assert.ok(recoilKick(weapon('lmg'),4,false,false).yaw<0);
 for(const id of ['rifle','smg','marksman','sidearm','shotgun'])
  assert.ok(recoilKick(weapon(id),4,false,false).yaw>0,id);
});

test('hip fire stays less accurate than ADS: spread gap pinned',()=>{
 for(const id of GUNS){
  const w=weapon(id);
  assert.ok(w.spread>w.adsSpread*1.5,`${id} hip spread ${w.spread} vs ADS ${w.adsSpread}`);
 }
});

test('ADS recoil is byte-identical to the pre-change pattern',()=>{
 // Snapshot of ADS kicks from cache 45.2 (pattern*.65+yawBias)*kick*.55.
 const snap={
  rifle:[0,0.00057585,0.0011517,0.0016203,0.0010164,-0.00033825,-0.00094215,-0.0012243],
  smg:[-0.00025025,0.00055825,-0.0005726875,0.0009865625,-0.000644875,0.0008518125,0.00059675,-0.0001588125],
  lmg:[0.00075075,0.001064525,0.0003773,-0.0006853,-0.001372525,-0.00105875,-0.00011935,0.000945175],
  marksman:[0.0005577,-0.0005148,0.0006435,-0.000429,0.0007293,-0.0003432,0.0008151,-0.0002574],
 };
 for(const [id,expected] of Object.entries(snap)){
  const w=weapon(id);
  expected.forEach((yaw,i)=>{
   const k=recoilKick(w,i,true,false);
   assert.ok(Math.abs(k.yaw-yaw)<1e-9,`${id} ADS yaw shot ${i}: ${k.yaw} != ${yaw}`);
  });
 }
 // ADS pitch snapshot: kick*.55*pitchScale, rifle shot 4 climb .020.
 assert.ok(Math.abs(recoilKick(weapon('rifle'),4,true,false).pitch-.006*.55*1.08)<1e-12);
 assert.ok(Math.abs(recoilKick(weapon('lmg'),10,true,false).pitch-.007*.55*1.34)<1e-12);
});
