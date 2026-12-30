import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {CHARACTER_IDS,characterLine,deathCauseLabel} from '../dist/characters.js';
import {createLiveGrid} from '../dist/live-grid.js';
import {cleanProfile,recordCharacterResult,characterRecordLine} from '../dist/progression.js';

globalThis.location={search:'?map=substation'};
const E=await import('../dist/engine.js');
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');

test('pick card line: ability and cost in one line for every character',()=>{
 for(const id of CHARACTER_IDS){
  const line=characterLine(id);
  assert.ok(line.length>10&&line.length<60,id+': '+line);
  assert.ok(!line.includes('\n'),id+' one line');
 }
 assert.match(characterLine('wren'),/reveals you/);
 assert.match(characterLine('hush'),/no smoke/);
 assert.match(characterLine('volt'),/80 HP/);
 assert.match(characterLine('brick'),/\+25% electric/);
 assert.match(characterLine('operator'),/No ability/);
 const ui=read('dist/duel-ui.js');
 assert.match(ui,/characterLine\(id\)/,'cards render the one line');
 assert.match(ui,/Try it/,'Try it button on the card');
 assert.match(ui,/char=\$\{id\}/,'Try it carries the character');
});

test('death cause names enemy, ability trap and electric floor',()=>{
 assert.equal(deathCauseLabel({kind:'enemy',role:'rusher',character:'wren'}),
  'Killed by rusher enemy fire (WREN)');
 assert.match(deathCauseLabel({kind:'trap'}),/shock trap/);
 assert.match(deathCauseLabel({kind:'electric-floor'}),/electric floor/);
 assert.match(deathCauseLabel({kind:'own-frag'}),/your own frag/);
 assert.equal(deathCauseLabel(null),null);
 // Engine: lethal trap/floor/enemy damage records the cause.
 const g=E.createGame({runMode:'frontline',seed:7,duelCharacter:'operator'});
 for(let i=0;i<400&&g.frontline?.state==='countdown';i++)E.step(g,{},1/60);
 g.player.hp=10;g.events.length=0;
 E.damagePlayer(g,25,{x:g.player.x,z:g.player.z},{kind:'trap'});
 assert.equal(g.player.hp,0);
 assert.equal(g.deathCause.kind,'trap');
});

test('classic mode: no Live Grid, no character, Operator duel both sides',()=>{
 assert.equal(createLiveGrid('substation',false),null);
 const g=E.createGame({runMode:'frontline',seed:7,duelCharacter:'volt',classic:true});
 assert.equal(g.liveGrid,null,'grid off on Substation');
 assert.equal(g.char,undefined,'no abilities');
 assert.equal(g.player.hp,100,'not VOLT 80');
 assert.ok(g.enemies.every(e=>e.character===undefined),'AI no character');
 const html=read('dist/index.html'),game=read('dist/game.js');
 assert.match(html,/id="classic-mode"/,'settings toggle exists');
 assert.match(game,/classic:settings\.classicMode/,'toggle reaches the engine');
});

test('per-character wins tracked locally and survive profile cleaning',()=>{
 let p=cleanProfile(null);
 p=recordCharacterResult(p,'wren',true);
 p=recordCharacterResult(p,'wren',false);
 p=recordCharacterResult(p,'brick',true);
 assert.deepEqual(p.characterStats.wren,{matches:2,wins:1});
 const cleaned=cleanProfile(JSON.parse(JSON.stringify(p)));
 assert.deepEqual(cleaned.characterStats.wren,{matches:2,wins:1});
 assert.match(characterRecordLine(cleaned),/WREN 1W\/1L/);
 assert.match(characterRecordLine(cleaned),/BRICK 1W\/0L/);
 // Corrupt rows are clamped, old profiles without the field still load.
 const old=cleanProfile({version:1,xp:50});
 assert.deepEqual(old.characterStats,{});
});
