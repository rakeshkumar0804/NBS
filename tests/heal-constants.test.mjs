import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createGame,heal,step,RULES} from '../dist/engine.js';
import {healRingState,healGhostState,healFillState} from '../dist/heal-ring.js';

const css=readFileSync(new URL('../dist/style.css',import.meta.url),'utf8');
const game=readFileSync(new URL('../dist/game.js',import.meta.url),'utf8');
const html=readFileSync(new URL('../dist/index.html',import.meta.url),'utf8');

function healToEnd(g){
 g.events.length=0;assert.equal(heal(g),true);
 assert.equal(g.player.healing,2.6,'heal time pinned');
 for(let t=0;t<3&&g.player.healing>0;t+=.1)step(g,{},.1);
 assert.equal(g.player.healing,0);
}

test('heal amount +55 and time 2.6s pinned, every character cap',()=>{
 assert.equal(RULES.healAmount,55);assert.equal(RULES.healTime,2.6);
 for(const[id,maxHp]of[['operator',100],['volt',80],['brick',100]]){
  const g=createGame({seed:3});g.phase='active';g.enemies.length=0;
  g.player.maxHp=maxHp;g.player.hp=10;g.player.medkits=2;
  healToEnd(g);
  assert.equal(g.player.hp,Math.min(maxHp,65),`${id} +55 capped at ${maxHp}`);
  assert.equal(g.player.medkits,1);
 }
 // Ghost/ring/seconds derive from the same constants.
 assert.equal(healGhostState(10,100,RULES.healTime,RULES.healAmount).targetHp,65);
 assert.equal(healRingState(RULES.healTime,RULES.healTime).secondsText,'2.6');
 assert.match(game,/healRingState\(p\.healing,RULES\.healTime\)/);
 assert.match(game,/healGhostState\(p\.hp,p\.maxHp\|\|100,p\.healing,RULES\.healAmount\)/);
 assert.match(html,/\+55 health in 2\.6 seconds/,'help text agrees');
});

test('reduced motion: heal UI steady, seconds still update, sounds unchanged',()=>{
 // Ring flash + Interrupted: in-game toggle kills all animation, OS too.
 assert.match(css,/body\.reduced-motion \*,body\.reduced-motion \*::before,body\.reduced-motion \*::after\{animation:none!important;transition:none!important\}/);
 assert.match(css,/@media\(prefers-reduced-motion:reduce\)\{#heal-ring\{transition:none!important;animation:none!important\}\}/);
 // Completion fill instant, no pulse.
 const fill=healFillState(30,85,100,.1,true);
 assert.equal(fill.active,false);assert.equal(fill.pulse,0);assert.equal(fill.displayHp,85);
 assert.match(game,/healFillStart=settings\.reducedMotion\?-9:time/);
 assert.match(css,/body\.reduced-motion \.health-track\.heal-pulse #health-fill\{box-shadow:none\}/);
 // In-hand medkit model does not bob/sway.
 assert.match(game,/const medBob=settings\.reducedMotion\?0:1;medModel\.position\.set\(0,-\.3\+Math\.sin\(time\*6\)\*\.008\*medBob/);
 // Seconds are information: they keep counting under reduced motion.
 assert.equal(healRingState(1.3,RULES.healTime).secondsText,'1.3');
 assert.equal(healRingState(.4,RULES.healTime).secondsText,'0.4');
 // Sounds are not motion: heal sound wiring has no reduced-motion gate.
 assert.doesNotMatch(game,/reducedMotion[^\n]*heal(Sound|Start|Loop|Cancel)/);
});
