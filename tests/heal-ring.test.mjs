import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createGame,heal,RULES} from '../dist/engine.js';
import {createDuel} from '../dist/duel.js';
import {healRingState,healRingFlashState,HEAL_RING_CIRCUMFERENCE} from '../dist/heal-ring.js';

const html=readFileSync(new URL('../dist/index.html',import.meta.url),'utf8');
const css=readFileSync(new URL('../dist/style.css',import.meta.url),'utf8');
const game=readFileSync(new URL('../dist/game.js',import.meta.url),'utf8');

test('ring progress and seconds track the heal timer exactly',()=>{
 const start=healRingState(RULES.healTime,RULES.healTime);
 assert.equal(start.visible,true);assert.equal(start.progress,0);
 assert.equal(start.secondsText,'2.6');
 assert.ok(Math.abs(start.dashOffset-HEAL_RING_CIRCUMFERENCE)<1e-9);
 const mid=healRingState(1.3,RULES.healTime);
 assert.equal(mid.progress,.5);assert.equal(mid.secondsText,'1.3');
 assert.ok(Math.abs(mid.dashOffset-HEAL_RING_CIRCUMFERENCE/2)<1e-9);
 const end=healRingState(.04,RULES.healTime);
 assert.equal(end.secondsText,'0.0');assert.ok(end.progress>.98);
 assert.equal(healRingState(0,RULES.healTime).visible,false);
 assert.equal(healRingFlashState('complete',.4).progress,1);
 assert.equal(healRingFlashState('interrupted',.4).progress,.4);
});

test('big heal box and line are gone; small ring sits on the crosshair',()=>{
 for(const src of [html,css,game]){
  assert.doesNotMatch(src,/heal-progress|healing-track|heal-fill|APPLYING MEDKIT/);
 }
 assert.match(html,/id="heal-ring" hidden role="progressbar"/);
 assert.match(html,/id="heal-ring-fill" cx="32" cy="32" r="26"/);
 assert.match(html,/id="heal-seconds">2\.6</);
 // Inside #hud, so recording mode (hud-hidden) hides it with the rest.
 assert.ok(html.indexOf('id="hud"')<html.indexOf('id="heal-ring"'));
 assert.match(css,/body\.hud-hidden #hud/);
 assert.match(css,/#heal-ring\{position:absolute;left:50%;top:50%;width:64px;height:64px/);
 assert.match(css,/#heal-ring\[hidden\]\{display:none\}/);
 assert.match(css,/body\.touch-active #heal-ring\{width:min\(74px,19vmin\);height:min\(74px,19vmin\)\}/);
 // Distinct from the pale footstep arc: heal green fill.
 assert.match(css,/#heal-ring-fill\{stroke:#5eeaa0/);
 assert.match(game,/renderHealRing\(\);/);
 assert.match(game,/healRingFlashKind='interrupted'/);
 assert.match(game,/healRingFlashKind='complete'/);
});

test('reduced motion keeps the ring steady, no flash animation',()=>{
 assert.match(css,/body\.reduced-motion \*,body\.reduced-motion \*::before,body\.reduced-motion \*::after\{animation:none!important/);
 assert.match(css,/@media\(prefers-reduced-motion:reduce\)\{#heal-ring\{transition:none!important;animation:none!important\}\}/);
});

test('healing starts in every mode that has medkits; Duel has none',()=>{
 for(const opts of [{},{runMode:'story'},{runMode:'frontline'},{runMode:'frontline',daily:true},{runMode:'frontline',wave:true},{practice:true}]){
  const g=createGame({seed:3,...opts});
  g.phase='active';if(g.story)g.story.state='fighting';if(g.frontline)g.frontline.state='fighting';g.player.hp=40;g.player.medkits=2;g.events.length=0;
  assert.equal(heal(g),true,JSON.stringify(opts));
  assert.equal(g.player.healing,RULES.healTime);
  assert.equal(healRingState(g.player.healing,RULES.healTime).visible,true);
 }
 const duel=createGame({seed:3});
 duel.duel=createDuel();duel.duel.state='fighting';
 duel.phase='active';duel.player.hp=40;duel.player.medkits=0;
 assert.equal(heal(duel),false,'Duel: no medkits, no ring');
 assert.equal(duel.player.healing,0);
});
