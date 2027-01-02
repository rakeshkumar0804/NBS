import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createGame,heal,cancelHeal,step,RULES} from '../dist/engine.js';
import {healGhostState,healFillState,HEAL_FILL_SECONDS} from '../dist/heal-ring.js';
import {CHARACTERS} from '../dist/characters.js';

const html=readFileSync(new URL('../dist/index.html',import.meta.url),'utf8');
const css=readFileSync(new URL('../dist/style.css',import.meta.url),'utf8');
const game=readFileSync(new URL('../dist/game.js',import.meta.url),'utf8');

test('ghost previews exactly the HP the medkit will restore, capped at max',()=>{
 const g=healGhostState(30,100,RULES.healTime,RULES.healAmount);
 assert.equal(g.visible,true);assert.equal(g.ghostHp,55);assert.equal(g.targetHp,85);
 assert.equal(g.solidPct,30);assert.equal(g.ghostLeftPct,30);assert.ok(Math.abs(g.ghostWidthPct-55)<1e-9);
 // Overheal: ghost only to full, never past the bar end.
 const over=healGhostState(80,100,RULES.healTime,RULES.healAmount);
 assert.equal(over.ghostHp,20);assert.equal(over.targetHp,100);
 assert.equal(over.ghostLeftPct+over.ghostWidthPct,100);
 // Not healing: no ghost. Full HP: no ghost.
 assert.equal(healGhostState(30,100,0,RULES.healAmount).visible,false);
 assert.equal(healGhostState(100,100,RULES.healTime,RULES.healAmount).visible,false);
});

test('VOLT ghost respects 80 max; BRICK shield is not part of the health bar',()=>{
 const voltMax=CHARACTERS.volt.hp;assert.equal(voltMax,80);
 const g=healGhostState(40,voltMax,RULES.healTime,RULES.healAmount);
 assert.equal(g.ghostHp,40);assert.equal(g.targetHp,80);
 assert.equal(g.ghostLeftPct+g.ghostWidthPct,100);
 // BRICK: 100 HP body, 300 shield lives on the ability bar, untouched.
 assert.equal(CHARACTERS.brick.hp,100);
 assert.doesNotMatch(game,/health-ghost[^;]*shield/i);
});

test('interrupt clears the ghost and keeps the medkit; completion lands on the ghost target',()=>{
 const g=createGame({seed:3});g.phase='active';g.enemies.length=0;g.player.damageAgo=0;g.player.hp=30;g.player.medkits=2;
 assert.equal(heal(g),true);
 let ghost=healGhostState(g.player.hp,g.player.maxHp||100,g.player.healing,RULES.healAmount);
 assert.equal(ghost.targetHp,85);
 assert.equal(cancelHeal(g),true);
 ghost=healGhostState(g.player.hp,g.player.maxHp||100,g.player.healing,RULES.healAmount);
 assert.equal(ghost.visible,false);assert.equal(g.player.hp,30);assert.equal(g.player.medkits,2);
 // Complete a heal: HP lands exactly where the ghost edge was.
 assert.equal(heal(g),true);
 for(let i=0;i<200&&g.player.healing;i++)step(g,{},.05);
 assert.equal(g.player.hp,85);assert.equal(g.player.medkits,1);
});

test('completion fill sweeps into the ghost with a pulse; reduced motion is instant and pulseless',()=>{
 const start=healFillState(30,85,100,0);
 assert.equal(start.active,true);assert.equal(start.solidPct,30);assert.ok(Math.abs(start.ghostWidthPct-55)<1e-9);
 const mid=healFillState(30,85,100,HEAL_FILL_SECONDS/2);
 assert.ok(mid.solidPct>30&&mid.solidPct<85);
 assert.ok(Math.abs(mid.solidPct+mid.ghostWidthPct-85)<1e-9);
 assert.ok(mid.pulse>.99); // green pulse peaks mid-fill
 const done=healFillState(30,85,100,HEAL_FILL_SECONDS);
 assert.equal(done.active,false);assert.equal(done.solidPct,85);assert.equal(done.pulse,0);
 const reduced=healFillState(30,85,100,0,true);
 assert.equal(reduced.active,false);assert.equal(reduced.solidPct,85);assert.equal(reduced.pulse,0);
});

test('ghost element sits in the health track inside #hud; regen label tells the truth',()=>{
 assert.match(html,/id="health-track"><i id="health-ghost" hidden><\/i><i id="health-fill">/);
 assert.ok(html.indexOf('id="hud"')<html.indexOf('id="health-ghost"')); // HUD-free hides it
 assert.match(css,/#health-ghost\{position:absolute/);
 assert.match(css,/\.health-track\.heal-pulse #health-fill\{[^}]*#5eeaa0/);
 assert.match(css,/body\.reduced-motion \.health-track\.heal-pulse #health-fill\{box-shadow:none\}/);
 // Phone health panel (under minimap) reuses the same track/ghost.
 assert.match(css,/body\.touch-active \.health-panel\{/);
 // Wiring: ghost from heal state, fill captured on completion, cleared on cancel.
 assert.match(game,/healGhostState\(p\.hp,p\.maxHp\|\|100,p\.healing,RULES\.healAmount\)/);
 assert.match(game,/healFillFrom=Math\.max\(0,game\.player\.hp-e\.amount\)/);
 // Label truth: regen cap is 55 in RULES, label derives from it, no stale 70.
 assert.equal(RULES.regenCap,55);
 assert.doesNotMatch(game,/RECOVERING TO 70/);
 assert.match(game,/RECOVERING TO \$\{Math\.min\(RULES\.regenCap,p\.maxHp\|\|100\)\}/);
});
