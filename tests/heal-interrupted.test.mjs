import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createGame,heal,step,dash,damagePlayer,RULES} from '../dist/engine.js';
import {healRingFlashState,HEAL_INTERRUPTED_TEXT,HEAL_INTERRUPTED_SECONDS} from '../dist/heal-ring.js';

const html=readFileSync(new URL('../dist/index.html',import.meta.url),'utf8');
const css=readFileSync(new URL('../dist/style.css',import.meta.url),'utf8');
const game=readFileSync(new URL('../dist/game.js',import.meta.url),'utf8');

function healingGame(){
 const g=createGame({seed:3});g.phase='active';g.enemies.length=0;
 g.player.damageAgo=0;g.player.hp=30;g.player.medkits=2;g.events.length=0;
 assert.equal(heal(g),true);g.events.length=0;
 return g;
}
function assertInterrupted(g,hp=30){
 assert.equal(g.player.healing,0,'heal stopped');
 assert.equal(g.player.medkits,2,'no medkit lost');
 assert.equal(g.player.hp,hp,'no heal HP landed');
 assert.ok(g.events.some(e=>e.type==='healCancel'),'healCancel event drives red ring + word');
}

test('interrupted flash state: red ring, exact word, 0.8s',()=>{
 const flash=healRingFlashState('interrupted',.4);
 assert.equal(flash.kind,'interrupted');
 assert.equal(flash.label,'Interrupted');
 assert.equal(HEAL_INTERRUPTED_TEXT,'Interrupted');
 assert.equal(flash.seconds,.8);assert.equal(HEAL_INTERRUPTED_SECONDS,.8);
 assert.equal(flash.symbol,'✕');assert.equal(flash.progress,.4);
 const done=healRingFlashState('complete',.4);
 assert.equal(done.label,'','completion shows no Interrupted word');
 assert.equal(done.seconds,.45);
});

test('hit, fire, sprint, jump, dash and H all interrupt and keep the medkit',()=>{
 // Hit: even a small tick cancels before HP is applied.
 let g=healingGame();damagePlayer(g,1,{x:g.player.x+3,z:g.player.z});assertInterrupted(g,29);
 // Fire: cancels and the shot still fires (one round spent, by design).
 g=healingGame();const ammo=g.player.ammo;
 step(g,{shoot:true},1/60);assertInterrupted(g);
 assert.equal(g.player.ammo,ammo-1,'cancel shot still fires');
 // Sprint: immediate cancel.
 g=healingGame();step(g,{sprint:true,forward:1},1/60);assertInterrupted(g);
 // Jump.
 g=healingGame();step(g,{jump:true},1/60);assertInterrupted(g);
 // Dash.
 g=healingGame();assert.equal(dash(g,{forward:1}),true);assertInterrupted(g);
 // H again cancels.
 g=healingGame();heal(g);assertInterrupted(g);
});

test('completion is the only path that consumes a medkit',()=>{
 const g=healingGame();
 for(let i=0;i<200&&g.player.healing;i++)step(g,{},.05);
 assert.equal(g.player.hp,85);assert.equal(g.player.medkits,1);
 assert.ok(g.events.some(e=>e.type==='healed'));
 assert.ok(!g.events.some(e=>e.type==='healCancel'));
});

test('word sits under the ring, exact text, hidden otherwise, HUD-free hides it',()=>{
 assert.match(html,/<span id="heal-interrupted" hidden>Interrupted<\/span>/);
 // Inside #hud with the ring, so recording mode hides both.
 assert.ok(html.indexOf('id="hud"')<html.indexOf('id="heal-interrupted"'));
 assert.match(css,/#heal-interrupted\{position:absolute;left:50%;top:calc\(100% \+ 7px\)/);
 assert.match(css,/#heal-interrupted\[hidden\]\{display:none\}/);
 assert.match(css,/#heal-ring\.interrupted\{animation:heal-ring-flash \.8s/);
 assert.match(css,/#heal-ring\.interrupted #heal-ring-fill\{stroke:#ff7a66\}/);
 assert.match(css,/body\.touch-active #heal-interrupted\{font-size:13px\}/);
 // Reduced motion: steady, no flash animation (existing global + media rules).
 assert.match(css,/@media\(prefers-reduced-motion:reduce\)\{#heal-ring\{transition:none!important;animation:none!important\}\}/);
 // Wiring: label from flash state, hidden while healing and after fade,
 // flash lasts HEAL_INTERRUPTED_SECONDS, no reason toast any more.
 assert.match(game,/\$\('heal-interrupted'\)\.hidden=!flash\.label/);
 assert.match(game,/\$\('heal-interrupted'\)\.textContent=flash\.label/);
 assert.match(game,/healRingFlashUntil=time\+HEAL_INTERRUPTED_SECONDS/);
 assert.doesNotMatch(game,/say\(e\.reason/);
 assert.equal(RULES.healTime,2.6);
});
