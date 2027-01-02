import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {QUARRY,HARBOR} from '../dist/world-expeditions.js';

// PART 6 Redstone pass: cover hops on every long crossing, landmarks for
// callouts, colour-coded lanes. Redstone only — other maps untouched.
const NEW_COVER=[
 {x:-22,z:52,kind:'barrier'},{x:-8,z:42,kind:'rock'},{x:16,z:50,kind:'barrier'},
 {x:14,z:38,kind:'barrier'},{x:-38,z:18,kind:'barrier'},{x:-26,z:14,kind:'rock'},
 {x:-22,z:-6,kind:'barrier'},{x:24,z:-20,kind:'barrier'},
 {x:30,z:-18,kind:'rock'},{x:58,z:-14,kind:'rock'},{x:58,z:-44,kind:'rock'},
 {x:-12,z:-27,kind:'barrier'},{x:4,z:-44,kind:'rock'},{x:-2,z:-52,kind:'barrier'},
 {x:-40,z:-2,kind:'barrier',y:5.4},{x:-40,z:44,kind:'barrier'}
];
const overlaps=(a,b)=>Math.abs(a.x-b.x)<(a.w+b.w)/2&&Math.abs(a.z-b.z)<(a.d+b.d)/2
 &&(a.y||0)<(b.y||0)+b.h&&(b.y||0)<(a.y||0)+a.h;

test('Redstone cover hops exist, mix crouch and standing heights, and sit on nothing',()=>{
 const added=NEW_COVER.map(n=>{
  const found=QUARRY.COVER.find(c=>c.x===n.x&&c.z===n.z&&c.kind===n.kind&&(c.y||0)===(n.y||0));
  assert.ok(found,`cover at ${n.x},${n.z}`);
  return found;
 });
 assert.ok(added.some(c=>c.h<=1.3),'crouch cover present');
 assert.ok(added.some(c=>c.h>=1.8),'standing cover present');
 for(const piece of added){
  for(const other of QUARRY.COVER)if(other!==piece)
   assert.ok(!overlaps(piece,other),`cover ${piece.x},${piece.z} overlaps ${other.x},${other.z}`);
  const points=[QUARRY.PLAYER_SPAWN,...QUARRY.SPAWNS,...QUARRY.PATROLS,...QUARRY.SUPPLIES,...QUARRY.BARRELS,
   ...QUARRY.MISSIONS.flatMap(m=>[m.spawn,...m.tasks,m.extraction])];
  for(const p of points){
   const inside=Math.abs(p.x-piece.x)<=piece.w/2+.6&&Math.abs(p.z-piece.z)<=piece.d/2+.6
    &&Math.abs((p.y||0)-(piece.y||0))<2;
   assert.ok(!inside,`cover ${piece.x},${piece.z} sits on point ${p.x},${p.z}`);
  }
  for(const ramp of QUARRY.RAMPS){
   const onRamp=piece.x+piece.w/2>ramp.x0&&piece.x-piece.w/2<ramp.x1
    &&piece.z+piece.d/2>ramp.z0&&piece.z-piece.d/2<ramp.z1&&(piece.y||0)===0;
   assert.ok(!onRamp,`cover ${piece.x},${piece.z} blocks a ramp`);
  }
 }
});

test('Redstone lanes stay walkable between spawn, arch, crusher, cave and north pass',()=>{
 const blocked=(x,z)=>{
  if(QUARRY.PLATFORMS.some(p=>x>=p.x0&&x<=p.x1&&z>=p.z0&&z<=p.z1))return true;
  return QUARRY.COVER.some(c=>(c.y||0)<1.7&&Math.abs(x-c.x)<=c.w/2+.45&&Math.abs(z-c.z)<=c.d/2+.45);
 };
 const key=(x,z)=>x+','+z;
 const reachable=(from,to)=>{
  const start={x:Math.round(from.x),z:Math.round(from.z)},goal={x:Math.round(to.x),z:Math.round(to.z)};
  const seen=new Set([key(start.x,start.z)]),queue=[start];
  while(queue.length){
   const cur=queue.shift();
   if(cur.x===goal.x&&cur.z===goal.z)return true;
   for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]){
    const nx=cur.x+dx,nz=cur.z+dz;
    if(nx<QUARRY.ARENA.x0||nx>QUARRY.ARENA.x1||nz<QUARRY.ARENA.z0||nz>QUARRY.ARENA.z1)continue;
    if(seen.has(key(nx,nz))||blocked(nx,nz))continue;
    seen.add(key(nx,nz));queue.push({x:nx,z:nz});
   }
  }
  return false;
 };
 const stops=[QUARRY.PLAYER_SPAWN,{x:26,z:27},{x:41,z:17},{x:40,z:-35},{x:-7,z:-40},{x:53,z:-43}];
 for(let i=0;i<stops.length-1;i++)
  assert.ok(reachable(stops[i],stops[i+1]),`lane ${i} open`);
 for(const m of QUARRY.MISSIONS)
  for(const target of [...m.tasks,m.extraction])
   if((target.y||0)===0)assert.ok(reachable(m.spawn,target),`${m.id} objective reachable`);
});

test('Redstone landmarks and colour-coded lanes are built; harbor cover untouched',()=>{
 const view=readFileSync(new URL('../dist/expedition-view.js',import.meta.url),'utf8');
 for(const name of ['EXCAVATOR','WATCHTOWER','SILO'])assert.ok(view.includes(`label('${name}'`),name+' label');
 assert.ok(view.includes('laneColours'),'colour-coded lanes');
 assert.ok(view.includes('tealPaint')&&view.includes('ochrePaint'),'muted paint variety');
 assert.equal(HARBOR.COVER.length,57,'harbor cover count unchanged');
});
