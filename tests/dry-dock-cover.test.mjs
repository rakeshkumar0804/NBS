import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {HARBOR} from '../dist/world-expeditions.js';

// Dock dressing pass: pallet crate stacks, a forklift and one extra container
// break up Dry Dock's open central yard, deck and east pier lanes.
const NEW_COVER=[
 {x:18,z:2,kind:'barrier'},{x:30,z:-15,kind:'barrier'},{x:42,z:2,kind:'machine'},
 {x:-16,z:-11,kind:'cargo'},{x:-12,z:29,kind:'barrier'},{x:52,z:11,kind:'barrier'},
 {x:15,z:-19,kind:'barrier',y:3.2},{x:38,z:-20,kind:'barrier',y:3.2}
];
const overlaps=(a,b)=>Math.abs(a.x-b.x)<(a.w+b.w)/2&&Math.abs(a.z-b.z)<(a.d+b.d)/2
 &&(a.y||0)<(b.y||0)+b.h&&(b.y||0)<(a.y||0)+a.h;

test('Dry Dock dressing cover exists and never overlaps other cover, spawns or objectives',()=>{
 assert.equal(HARBOR.COVER.length,57,'49 authored cover + 8 dressing pieces');
 const added=NEW_COVER.map(n=>{
  const found=HARBOR.COVER.find(c=>c.x===n.x&&c.z===n.z&&c.kind===n.kind&&(c.y||0)===(n.y||0));
  assert.ok(found,`dressing cover at ${n.x},${n.z}`);
  return found;
 });
 for(const piece of added){
  for(const other of HARBOR.COVER)if(other!==piece)
   assert.ok(!overlaps(piece,other),`cover ${piece.x},${piece.z} overlaps ${other.x},${other.z}`);
  const points=[HARBOR.PLAYER_SPAWN,...HARBOR.SPAWNS,...HARBOR.PATROLS,...HARBOR.SUPPLIES,...HARBOR.BARRELS,
   ...HARBOR.MISSIONS.flatMap(m=>[m.spawn,...m.tasks,m.extraction])];
  for(const p of points){
   const inside=Math.abs(p.x-piece.x)<=piece.w/2+.6&&Math.abs(p.z-piece.z)<=piece.d/2+.6
    &&Math.abs((p.y||0)-(piece.y||0))<2;
   assert.ok(!inside,`cover ${piece.x},${piece.z} sits on point ${p.x},${p.z}`);
  }
  for(const ramp of HARBOR.RAMPS){
   const onRamp=piece.x+piece.w/2>ramp.x0&&piece.x-piece.w/2<ramp.x1
    &&piece.z+piece.d/2>ramp.z0&&piece.z-piece.d/2<ramp.z1&&(piece.y||0)===0;
   assert.ok(!onRamp,`cover ${piece.x},${piece.z} blocks a ramp`);
  }
 }
});

test('Dry Dock ground routes stay open between spawn, objectives and extraction',()=>{
 // 1 m grid over the arena; ground cover and the raised deck block movement,
 // ramps and the deck itself are handled by the full campaign test.
 const blocked=(x,z)=>{
  if(HARBOR.PLATFORMS.some(p=>x>=p.x0&&x<=p.x1&&z>=p.z0&&z<=p.z1))return true;
  return HARBOR.COVER.some(c=>(c.y||0)<1.7&&Math.abs(x-c.x)<=c.w/2+.45&&Math.abs(z-c.z)<=c.d/2+.45);
 };
 const key=(x,z)=>x+','+z;
 const reachable=(from,to)=>{
  const seen=new Set([key(from.x,from.z)]),queue=[from];
  while(queue.length){
   const cur=queue.shift();
   if(Math.abs(cur.x-to.x)<=1&&Math.abs(cur.z-to.z)<=1)return true;
   for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]){
    const x=cur.x+dx,z=cur.z+dz;
    if(x<HARBOR.ARENA.x0+1||x>HARBOR.ARENA.x1-1||z<HARBOR.ARENA.z0+1||z>HARBOR.ARENA.z1-1)continue;
    if(seen.has(key(x,z))||blocked(x,z))continue;
    seen.add(key(x,z));queue.push({x,z});
   }
  }
  return false;
 };
 const start={x:-52,z:22};
 for(const target of [{x:-43,z:-13},{x:9,z:10},{x:51,z:24},{x:50,z:-11},{x:-52,z:24},{x:41,z:20}])
  assert.ok(reachable(start,target),`route to ${target.x},${target.z} stays open`);
});

test('Dry Dock dressing is cache-busted at 35.4 with no stale module versions',()=>{
 const html=readFileSync(new URL('../dist/index.html',import.meta.url),'utf8');
 for(const asset of ['game.js','level.js','expedition-view.js','world.js','world-expeditions.js'])
  assert.ok(html.includes(`./${asset}?v=35.4`),asset+' at 35.4 in index');
 const expedition=readFileSync(new URL('../dist/expedition-view.js',import.meta.url),'utf8');
 assert.match(expedition,/mooring bollards/,'dock dressing rendered');
 assert.ok(!expedition.includes('KNT'),'container labels stay NBS');
});
