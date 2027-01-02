import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as E from '../dist/engine.js';
import {MOLOTOV,molotovRadiusAt,molotovDps,molotovBurns,molotovSmokeOut} from '../dist/molotov.js';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const advance=(g,seconds)=>{for(let t=0;t<seconds-1e-7;t+=1/120)E.step(g,{},1/120);};

test('Fire spreads from splash to full pool; damage radius is the drawn radius',()=>{
 assert.equal(molotovRadiusAt({age:0}),MOLOTOV.startRadius,'starts as a splash');
 assert.equal(molotovRadiusAt({age:MOLOTOV.spreadSeconds}),MOLOTOV.radius,'full pool after spread');
 assert.equal(molotovRadiusAt({age:5}),MOLOTOV.radius,'stays full');
 let last=0;for(let age=0;age<=MOLOTOV.spreadSeconds;age+=.1){const r=molotovRadiusAt({age});assert.ok(r>=last,'spread only grows');last=r;}
 // Edge in/out at every stage of the spread, not just full size.
 for(const age of [0,.2,.4,.6,.8,2]){
  const r=molotovRadiusAt({age}),fire={x:0,y:0,z:0,age};
  assert.ok(molotovDps(r-.01,r)>0,'just inside drawn edge burns at age '+age);
  assert.equal(molotovDps(r+.01,r),0,'just outside drawn edge is safe at age '+age);
  assert.equal(molotovBurns(fire,{x:r-.01,y:0,z:0}),true);
  assert.equal(molotovBurns(fire,{x:r+.01,y:0,z:0}),false);
 }
 assert.equal(molotovBurns({x:0,y:2.4,z:0,age:2},{x:0,y:0,z:0}),false,'deck pool does not burn the floor below');
 const view=read('dist/objective-view.js');
 assert.match(view,/molotovRadiusAt\(f\)/,'view draws the same radius the engine damages with');
 assert.match(view,/molotov-edge/,'pool edge ring drawn at the damage boundary');
 assert.match(view,/molotov-splash/,'fuel splash particles on impact');
 assert.match(view,/u\.bounced=true;u\.vy\*=-.35/,'glass shards bounce once and settle');
});

test('Engine: spreading pool burns only inside its current radius, never through a wall',()=>{
 const g=E.createGame({practice:true,seed:7});g.phase='active';g.enemies=[];g.events=[];
 // Fresh fire, player 2m away: outside the splash, inside the full pool.
 g.fires=[{id:1,x:0,y:E.floorHeight(0,20),z:20,age:0,life:6,tick:0,crackle:0,out:false,outAge:0,fromEnemy:false}];
 Object.assign(g.player,{x:2,z:20,y:E.floorHeight(2,20),hp:100});
 advance(g,.3);
 assert.equal(g.player.hp,100,'not burned before the pool spreads to him');
 advance(g,1);
 assert.ok(g.player.hp<100,'burned once the drawn pool reaches him');
 // Wall block: barrier at x -22, z 38.8 (w2 d1.4 h1.2) between pool and player.
 const h=E.createGame({practice:true,seed:7});h.phase='active';h.enemies=[];h.events=[];
 h.fires=[{id:1,x:-22,y:E.floorHeight(-22,37.1),z:37.1,age:2,life:6,tick:0,crackle:0,out:false,outAge:0,fromEnemy:false}];
 Object.assign(h.player,{x:-22,z:40.1,y:E.floorHeight(-22,40.1),hp:100});
 advance(h,1);
 assert.equal(h.player.hp,100,'pool does not burn through the barrier');
});

test('Smoke grenade puts the fire out over 1s; no damage after, scorch stays',()=>{
 const fire={x:0,y:0,z:0,age:2,life:6};
 assert.equal(molotovSmokeOut(fire,[{x:MOLOTOV.radius+4.9,y:0,z:0,life:5}]),true,'cloud edge touching the pool smothers');
 assert.equal(molotovSmokeOut(fire,[{x:MOLOTOV.radius+5.1,y:0,z:0,life:5}]),false,'cloud clear of the pool does not');
 assert.ok(molotovRadiusAt({age:2,outAge:.5})<MOLOTOV.radius/2+.01,'pool shrinks while smothered');
 assert.equal(molotovRadiusAt({age:2,outAge:MOLOTOV.extinguishSeconds}),0,'pool gone after extinguish time');
 const g=E.createGame({practice:true,seed:7});g.phase='active';g.enemies=[];g.events=[];
 g.fires=[{id:1,x:0,y:E.floorHeight(0,20),z:20,age:2,life:6,tick:0,crackle:0,out:false,outAge:0,fromEnemy:false}];
 Object.assign(g.player,{x:0,z:20,y:E.floorHeight(0,20),hp:100});
 g.smokes.push({id:99,x:0,z:20,y:E.floorHeight(0,20),age:1,life:9});
 advance(g,.2);
 assert.ok(g.events.some(e=>e.type==='molotovOut'),'hiss event fired once smoke lands');
 advance(g,1.2);
 assert.equal(g.fires.length,0,'fire fully out');
 const hp=g.player.hp;advance(g,1);
 assert.equal(g.player.hp,hp,'no damage after the fire is out');
 const view=read('dist/objective-view.js');
 assert.match(view,/MOLOTOV\.scorchSeconds/,'scorch fade uses the shared duration');
 assert.equal(MOLOTOV.scorchSeconds,25,'scorch mark remains ~25s');
});

test('Impact sounds: glass shatter, crackle under footsteps, steam hiss',()=>{
 const audio=read('dist/audio.js'),game=read('dist/game.js'),engine=read('dist/engine.js');
 assert.match(audio,/Glass shatter first/,'distinct shatter before the whoosh');
 assert.match(audio,/molotovCrackle/,'burning crackle sound');
 assert.match(audio,/Steam hiss/,'extinguish hiss');
 assert.match(engine,/type:'molotovCrackle'/,'engine emits crackle while burning');
 assert.match(game,/molotovCrackle'\)sound\.sound/,'crackle wired to spatial audio');
 assert.match(game,/SMOKE PUT THE FIRE OUT/,'player told why the fire died');
});
