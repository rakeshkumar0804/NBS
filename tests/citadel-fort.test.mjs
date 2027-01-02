import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {CITADEL} from '../dist/world-citadel.js';

// Citadel fort-feel pass: high perimeter walls, a south gate flanked by
// tower pillars, twin north towers and taller corner towers. Tower tops are
// unreachable decoration; every route, spawn and objective stays clear.
const overlaps=(a,b)=>Math.abs(a.x-b.x)<(a.w+b.w)/2&&Math.abs(a.z-b.z)<(a.d+b.d)/2
 &&(a.y||0)<(b.y||0)+b.h&&(b.y||0)<(a.y||0)+a.h;
const fortPieces=[
 {x:-7,z:36.5,h:7.5},{x:7,z:36.5,h:7.5},
 {x:-12,z:-48,h:9},{x:12,z:-48,h:9}];

test('Citadel fort structures exist with fort heights',()=>{
 assert.equal(CITADEL.COVER.length,68,'citadel cover count');
 for(const piece of fortPieces){
  const found=CITADEL.COVER.find(c=>c.x===piece.x&&c.z===piece.z&&c.kind==='tower');
  assert.ok(found,`fort tower at ${piece.x},${piece.z}`);
  assert.equal(found.h,piece.h,`fort tower height at ${piece.x},${piece.z}`);
 }
 for(const wall of CITADEL.COVER.filter(c=>c.kind==='perimeter'))
  assert.ok(wall.h>=5,'perimeter walls are fort-high');
 const corners=CITADEL.COVER.filter(c=>c.kind==='tower'&&Math.abs(c.x)===54);
 assert.equal(corners.length,4,'four corner towers');
 assert.ok(corners.every(c=>c.h>=9),'corner towers raised');
});

test('fort pieces never overlap cover, spawns, objectives, ramps or platforms',()=>{
 const points=[CITADEL.PLAYER_SPAWN,...CITADEL.SPAWNS,...CITADEL.PATROLS,
  ...CITADEL.SUPPLIES,...CITADEL.BARRELS,
  ...CITADEL.MISSIONS.flatMap(m=>[m.spawn,...m.tasks,m.extraction])];
 for(const piece of fortPieces){
  const found=CITADEL.COVER.find(c=>c.x===piece.x&&c.z===piece.z&&c.kind==='tower');
  for(const other of CITADEL.COVER)if(other!==found)
   assert.ok(!overlaps(found,other),`fort tower ${piece.x},${piece.z} overlaps ${other.x},${other.z}`);
  for(const p of points){
   const inside=Math.abs(p.x-found.x)<=found.w/2+.6&&Math.abs(p.z-found.z)<=found.d/2+.6
    &&Math.abs((p.y||0)-(found.y||0))<2;
   assert.ok(!inside,`fort tower ${piece.x},${piece.z} sits on point ${p.x},${p.z}`);
  }
  for(const ramp of CITADEL.RAMPS)
   assert.ok(!(found.x+found.w/2>ramp.x0&&found.x-found.w/2<ramp.x1
    &&found.z+found.d/2>ramp.z0&&found.z-found.d/2<ramp.z1),
    `fort tower ${piece.x},${piece.z} blocks a ramp`);
  for(const platform of CITADEL.PLATFORMS)
   assert.ok(!(found.x+found.w/2>platform.x0&&found.x-found.w/2<platform.x1
    &&found.z+found.d/2>platform.z0&&found.z-found.d/2<platform.z1),
    `fort tower ${piece.x},${piece.z} buried in a platform`);
 }
 // The gate lane between the pillars stays wide open for the player spawn.
 const lane=CITADEL.COVER.filter(c=>(c.y||0)<1.7&&Math.abs(c.x)<4&&c.z>30&&c.z<44);
 assert.equal(lane.length,0,'south gate lane is clear');
});

test('Citadel ground routes stay open through the gate and around the towers',()=>{
 const blocked=(x,z)=>{
  if(CITADEL.PLATFORMS.some(p=>x>=p.x0&&x<=p.x1&&z>=p.z0&&z<=p.z1))return true;
  return CITADEL.COVER.some(c=>(c.y||0)<1.7&&Math.abs(x-c.x)<=c.w/2+.45&&Math.abs(z-c.z)<=c.d/2+.45);
 };
 const key=(x,z)=>x+','+z;
 const reachable=to=>{
  const seen=new Set([key(0,44)]),queue=[{x:0,z:44}];
  while(queue.length){
   const cur=queue.shift();
   if(Math.abs(cur.x-to.x)<=1&&Math.abs(cur.z-to.z)<=1)return true;
   for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]){
    const x=cur.x+dx,z=cur.z+dz;
    if(x<CITADEL.ARENA.x0+1||x>CITADEL.ARENA.x1-1||z<CITADEL.ARENA.z0+1||z>CITADEL.ARENA.z1-1)continue;
    if(seen.has(key(x,z))||blocked(x,z))continue;
    seen.add(key(x,z));queue.push({x,z});
   }
  }
  return false;
 };
 for(const target of [{x:0,z:22},{x:-40,z:17},{x:43,z:20},{x:-25,z:-8},{x:6,z:-44},{x:4,z:-44},{x:43,z:-20}])
  assert.ok(reachable(target),`route to ${target.x},${target.z} stays open`);
});

test('fort dressing is in the view at cache 35.6',()=>{
 const view=readFileSync(new URL('../dist/citadel-view.js',import.meta.url),'utf8');
 for(const token of ['merlons','fortBanner','fortStoneDark',"label('CITADEL',0,8.15"])
  assert.ok(view.includes(token),token+' in citadel view');
 const html=readFileSync(new URL('../dist/index.html',import.meta.url),'utf8');
 for(const asset of ['game.js','level.js','world.js','world-citadel.js','citadel-view.js'])
  assert.ok(html.includes(`./${asset}?v=43.4`),asset+' at 35.6 in index');
 assert.ok(!html.includes('?v=35.5'),'no stale 35.5 preloads');
});
