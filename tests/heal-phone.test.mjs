import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createGame,heal} from '../dist/engine.js';
import {healRingLayout,healTapAction,HEAL_TAP_DEBOUNCE_SECONDS} from '../dist/heal-ring.js';

const css=readFileSync(new URL('../dist/style.css',import.meta.url),'utf8');
const game=readFileSync(new URL('../dist/game.js',import.meta.url),'utf8');

// Touch button geometry from style.css (safe-area 0). Round buttons are
// circles; the ring is a circle stroke. Overlap = circles touching.
function buttons(W,H){
 const list=[];
 const rb=(n,r,b,w,h)=>list.push([n,W-r-w/2,H-b-h/2,Math.min(w,h)/2]);
 const lb=(n,l,b,w,h)=>list.push([n,l+w/2,H-b-h/2,Math.min(w,h)/2]);
 const lt=(n,l,t,w,h)=>list.push([n,l+w/2,t+h/2,Math.min(w,h)/2]);
 const rt=(n,r,t,w,h)=>list.push([n,W-r-w/2,t+h/2,Math.min(w,h)/2]);
 rb('fire',14,14,88,88);rb('ads',114,14,72,72);rb('interact',198,14,54,54);
 rb('jump',14,114,54,54);rb('reload',80,108,54,54);rb('weapon',146,94,46,46);
 rb('heal',204,80,46,46);rb('knife',146,148,46,46);
 lt('frag',8,143,44,44);lt('smoke',60,143,44,44);lt('molotov',112,143,44,44);
 lb('sprint',134,16,46,46);lb('dash/ability',134,70,46,46);lb('crouch',134,124,46,46);
 lb('peekL',164,178,44,46);lb('peekR',216,178,44,46);lb('stick',16,16,106,106);
 rt('pause',10,8,52,36);rt('gyro',70,8,52,36);
 return list;
}

test('phone ring + Interrupted text clear every touch button',()=>{
 for(const[W,H]of[[844,390],[740,360],[667,375],[568,320],[390,844]]){
  const lay=healRingLayout(W,H);
  assert.ok(lay.size>=52&&lay.size<=74,`${W}x${H} ring ${lay.size}px readable`);
  const cx=W/2,cy=H/2,ringR=lay.size/2;
  for(const[name,bx,by,br]of buttons(W,H)){
   const d=Math.hypot(bx-cx,by-cy);
   assert.ok(d>ringR+br,`${W}x${H} ring overlaps ${name}`);
   // Interrupted text: ~88px wide, 16px tall under the ring.
   const tcx=cx+lay.interruptedDx,tx=Math.max(tcx-44,Math.min(bx,tcx+44)),ty=Math.max(lay.interruptedTop,Math.min(by,lay.interruptedTop+16));
   assert.ok(Math.hypot(bx-tx,by-ty)>br,`${W}x${H} Interrupted text overlaps ${name}`);
  }
 }
 assert.equal(healRingLayout(844,390).size,74,'iPhone landscape keeps 74px');
 assert.ok(healRingLayout(568,320).size<74,'small phone ring shrinks');
 assert.match(css,/body\.touch-active #heal-ring\{width:min\(74px,19vmin\)/,'CSS mirrors layout size');
});

test('tap HEAL again cancels and keeps the medkit; bounce tap ignored',()=>{
 assert.equal(HEAL_TAP_DEBOUNCE_SECONDS,.25);
 assert.equal(healTapAction(0,0),'start');
 assert.equal(healTapAction(2.6,.1),'ignore','bounce right after start');
 assert.equal(healTapAction(2.0,.6),'cancel');
 const g=createGame({seed:3});g.phase='active';g.enemies.length=0;
 g.player.hp=30;g.player.medkits=2;g.events.length=0;
 assert.equal(heal(g),true);g.events.length=0;
 // Second tap path: engine heal() while healing cancels.
 assert.equal(heal(g),true);
 assert.equal(g.player.healing,0);assert.equal(g.player.medkits,2,'no medkit lost');
 assert.equal(g.player.hp,30);
 assert.ok(g.events.some(e=>e.type==='healCancel'),'red ring + Interrupted + tear sound');
 assert.match(game,/healTapAction\(game\.player\.healing,time-healStartedAt\)/,'touch tap debounced');
});

test('HEAL button shows CANCEL state while healing',()=>{
 assert.match(game,/hb\.classList\.toggle\('healing',on\)/);
 assert.match(game,/on\?'CANCEL':'HEAL'/);
 assert.match(game,/on\?'Cancel healing':'Use medkit'/);
 assert.match(css,/#touch-heal\.healing\{border-color:#5eeaa0/,'green healing state');
});
