import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as DISTRICT from '../dist/world-district.js';
import {QUARRY} from '../dist/world-expeditions.js';
import {CITADEL} from '../dist/world-citadel.js';
import {CAMPAIGN_EXPANSION} from '../dist/campaign-expansion.js';

// Small cleanup/detail pass: tasteful cover breaks open lanes on District 09,
// Redstone and Citadel. Dry Dock was done at 35.3; Substation stays untouched
// for Rakesh's planned 1v1 Duel arena.
const MAPS=[
 {name:'District 09',data:DISTRICT,count:107,added:[
   {x:42,z:32,kind:'barrier'},{x:44,z:16,kind:'barrier'},{x:-18,z:-6,kind:'barrier'},
   {x:12,z:-22,kind:'barrier'},{x:-12,z:32,kind:'barrier'}],
  points:[DISTRICT.PLAYER_SPAWN,...DISTRICT.SPAWNS,...DISTRICT.SUPPLIES,...DISTRICT.BARRELS,
   ...CAMPAIGN_EXPANSION.district.flatMap(m=>[m.spawn,...m.tasks,m.extraction]),
   {x:3,z:-8},{x:-35,z:-20},{x:0,z:-42,y:3.6}],
  start:{x:0,z:46},
  targets:[{x:-18,z:20},{x:22,z:10},{x:-34,z:-10},{x:0,z:-32},{x:36,z:-32},{x:-40,z:6}]},
 {name:'Redstone',data:QUARRY,count:60,added:[
   {x:0,z:50,kind:'rock'},{x:38,z:-18,kind:'rock'},{x:44,z:-50,kind:'barrier'},
   {x:-56,z:30,kind:'rock'},{x:18,z:36,kind:'barrier'}],
  points:[QUARRY.PLAYER_SPAWN,...QUARRY.SPAWNS,...QUARRY.PATROLS,...QUARRY.SUPPLIES,...QUARRY.BARRELS,
   ...QUARRY.MISSIONS.flatMap(m=>[m.spawn,...m.tasks,m.extraction]),
   ...CAMPAIGN_EXPANSION.quarry.flatMap(m=>[m.spawn,...m.tasks,m.extraction])],
  start:{x:-48,z:45},
  targets:[{x:26,z:27},{x:41,z:17},{x:40,z:-35},{x:-7,z:-40},{x:44,z:22}]},
 {name:'Citadel',data:CITADEL,count:68,added:[
   {x:-18,z:30,kind:'crate'},{x:18,z:32,kind:'crate'},{x:-14,z:-44,kind:'barrier'},
   {x:38,z:-12,kind:'crate'},{x:-38,z:-14,kind:'barrier'},{x:-11,z:-20,kind:'crate',y:3}],
  points:[CITADEL.PLAYER_SPAWN,...CITADEL.SPAWNS,...CITADEL.PATROLS,...CITADEL.SUPPLIES,...CITADEL.BARRELS,
   ...CITADEL.MISSIONS.flatMap(m=>[m.spawn,...m.tasks,m.extraction])],
  start:{x:0,z:44},
  targets:[{x:-40,z:17},{x:43,z:20},{x:-25,z:-8},{x:6,z:-44},{x:43,z:-20},{x:0,z:10}]}
];
const overlaps=(a,b)=>Math.abs(a.x-b.x)<(a.w+b.w)/2&&Math.abs(a.z-b.z)<(a.d+b.d)/2
 &&(a.y||0)<(b.y||0)+b.h&&(b.y||0)<(a.y||0)+a.h;

for(const map of MAPS){
 test(`${map.name} detail cover exists and never overlaps cover, spawns or objectives`,()=>{
  assert.equal(map.data.COVER.length,map.count,`${map.name} cover count`);
  const added=map.added.map(n=>{
   const found=map.data.COVER.find(c=>c.x===n.x&&c.z===n.z&&c.kind===n.kind&&(c.y||0)===(n.y||0));
   assert.ok(found,`${map.name} detail cover at ${n.x},${n.z}`);
   return found;
  });
  for(const piece of added){
   for(const other of map.data.COVER)if(other!==piece)
    assert.ok(!overlaps(piece,other),`${map.name} cover ${piece.x},${piece.z} overlaps ${other.x},${other.z}`);
   for(const p of map.points){
    const inside=Math.abs(p.x-piece.x)<=piece.w/2+.6&&Math.abs(p.z-piece.z)<=piece.d/2+.6
     &&Math.abs((p.y||0)-(piece.y||0))<2;
    assert.ok(!inside,`${map.name} cover ${piece.x},${piece.z} sits on point ${p.x},${p.z}`);
   }
   for(const ramp of map.data.RAMPS){
    const onRamp=piece.x+piece.w/2>ramp.x0&&piece.x-piece.w/2<ramp.x1
     &&piece.z+piece.d/2>ramp.z0&&piece.z-piece.d/2<ramp.z1&&(piece.y||0)===0;
    assert.ok(!onRamp,`${map.name} cover ${piece.x},${piece.z} blocks a ramp`);
   }
   for(const platform of map.data.PLATFORMS){
    const insidePlatform=piece.x+piece.w/2>platform.x0&&piece.x-piece.w/2<platform.x1
     &&piece.z+piece.d/2>platform.z0&&piece.z-piece.d/2<platform.z1&&(piece.y||0)<platform.h;
    assert.ok(!insidePlatform,`${map.name} cover ${piece.x},${piece.z} buried in a platform`);
   }
  }
 });

 test(`${map.name} ground routes stay open after the detail pass`,()=>{
  const blocked=(x,z)=>{
   if(map.data.PLATFORMS.some(p=>x>=p.x0&&x<=p.x1&&z>=p.z0&&z<=p.z1))return true;
   return map.data.COVER.some(c=>(c.y||0)<1.7&&Math.abs(x-c.x)<=c.w/2+.45&&Math.abs(z-c.z)<=c.d/2+.45);
  };
  const key=(x,z)=>x+','+z;
  const reachable=to=>{
   const seen=new Set([key(map.start.x,map.start.z)]),queue=[map.start];
   while(queue.length){
    const cur=queue.shift();
    if(Math.abs(cur.x-to.x)<=1&&Math.abs(cur.z-to.z)<=1)return true;
    for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]){
     const x=cur.x+dx,z=cur.z+dz;
     if(x<map.data.ARENA.x0+1||x>map.data.ARENA.x1-1||z<map.data.ARENA.z0+1||z>map.data.ARENA.z1-1)continue;
     if(seen.has(key(x,z))||blocked(x,z))continue;
     seen.add(key(x,z));queue.push({x,z});
    }
   }
   return false;
  };
  for(const target of map.targets)
   assert.ok(reachable(target),`${map.name} route to ${target.x},${target.z} stays open`);
 });
}

test('map detail pass is cache-busted at 35.6 with no stale module versions',()=>{
 const html=readFileSync(new URL('../dist/index.html',import.meta.url),'utf8');
 for(const asset of ['game.js','level.js','world.js','world-district.js','world-expeditions.js','world-citadel.js','citadel-view.js','expedition-view.js'])
  assert.ok(html.includes(`./${asset}?v=38.2`),asset+' at 35.6 in index');
 assert.ok(!html.includes('?v=35.3'),'no stale 35.3 preloads');
});
