import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {QUARRY} from '../dist/world-expeditions.js';
import {CAMPAIGN_EXPANSION} from '../dist/campaign-expansion.js';
import {STORY_STAGES_CH03} from '../dist/story.js';
import {createGame} from '../dist/engine.js';

// Redstone bigger pass: colour variety, details, clear paths and a little
// more enemies because it is the largest arena (124x112 m).
test('Redstone cover grew to 76 with the new lane pieces and no overlaps',()=>{
 assert.equal(QUARRY.COVER.length,76);
 const added=[[-20,46],[36,46],[48,18],[16,-24],[-24,8],[56,-34]];
 for(const [x,z] of added){
  const piece=QUARRY.COVER.find(c=>c.x===x&&c.z===z);
  assert.ok(piece,`cover at ${x},${z}`);
  for(const other of QUARRY.COVER)if(other!==piece){
   const overlap=Math.abs(piece.x-other.x)<(piece.w+other.w)/2
    &&Math.abs(piece.z-other.z)<(piece.d+other.d)/2
    &&(piece.y||0)<(other.y||0)+other.h&&(other.y||0)<(piece.y||0)+piece.h;
   assert.ok(!overlap,`cover ${x},${z} overlaps ${other.x},${other.z}`);
  }
 }
 assert.equal(QUARRY.BARRELS.length,7);
});

test('Redstone routes to every key zone stay open',()=>{
 const blocked=(x,z)=>QUARRY.PLATFORMS.some(p=>x>=p.x0&&x<=p.x1&&z>=p.z0&&z<=p.z1)
  ||QUARRY.COVER.some(c=>(c.y||0)<1.7&&Math.abs(x-c.x)<=c.w/2+.45&&Math.abs(z-c.z)<=c.d/2+.45);
 const reachable=to=>{
  const start={x:-48,z:45},seen=new Set([start.x+','+start.z]),queue=[start];
  while(queue.length){
   const cur=queue.shift();
   if(Math.abs(cur.x-to.x)<=1&&Math.abs(cur.z-to.z)<=1)return true;
   for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]){
    const x=cur.x+dx,z=cur.z+dz;
    if(x<QUARRY.ARENA.x0+1||x>QUARRY.ARENA.x1-1||z<QUARRY.ARENA.z0+1||z>QUARRY.ARENA.z1-1)continue;
    if(seen.has(x+','+z)||blocked(x,z))continue;
    seen.add(x+','+z);queue.push({x,z});
   }
  }
  return false;
 };
 for(const target of [{x:26,z:27},{x:41,z:17},{x:40,z:-35},{x:-7,z:-40},{x:44,z:22},{x:53,z:-43},{x:-19,z:18}])
  assert.ok(reachable(target),`route to ${target.x},${target.z}`);
});

test('Redstone fields a little more enemies in story, missions and frontline',()=>{
 // Story Chapter 03: waves 5+5+6+(4+4 reserve) = 24, up from 20.
 const waves=STORY_STAGES_CH03.map(s=>s.wave+(s.reserve||0));
 assert.deepEqual(waves,[5,5,6,8]);
 for(const stage of STORY_STAGES_CH03)
  assert.equal(stage.roles.length,stage.wave+(stage.reserve||0),'roles match wave size');
 // Missions: +2 hostiles each, 190 total across all 8.
 const targets=[...QUARRY.MISSIONS,...CAMPAIGN_EXPANSION.quarry].map(m=>m.target);
 assert.deepEqual(targets,[12,17,22,27,32,22,26,32]);
 assert.equal(targets.reduce((a,b)=>a+b,0),190);
 // Frontline/wave/daily: one extra active hostile, wave target +2.
 // (Map is page-global; verify-map.mjs exercises the live quarry cap.)
 const frontline=readFileSync(new URL('../dist/frontline.js',import.meta.url),'utf8');
 assert.ok(frontline.includes("mapCapBonus=mapId=>mapId==='quarry'?1:0"));
 assert.ok(frontline.includes('waveTarget:waveTargetFor(1,g.mapId)'),'wave 1 uses the capped helper (9, +2 on Redstone)');
 const d=createGame({runMode:'frontline',seed:7});
 assert.equal(d.frontline.plan.cap,5,'district cap unchanged');
});

test('Redstone palette, signs and route paint are in the view at cache 35.6',()=>{
 const view=readFileSync(new URL('../dist/expedition-view.js',import.meta.url),'utf8');
 for(const token of ["mat('rust'","mat('cream'","mat('slate'","ARCH / CRUSHER >","MESA RAMP","DRILL CAMP >","chevrons"])
  assert.ok(view.includes(token),token+' present');
 const html=readFileSync(new URL('../dist/index.html',import.meta.url),'utf8');
 for(const asset of ['game.js','world-expeditions.js','expedition-view.js','story.js','frontline.js'])
  assert.ok(html.includes(`./${asset}?v=44.5`),asset+' at 35.6');
 assert.ok(!html.includes('?v=35.4'),'no stale 35.4 preloads');
});
