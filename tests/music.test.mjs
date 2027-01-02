import test from 'node:test';import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {MusicDirector,musicGain,MUSIC_CEILING,FOOTSTEP_PEAK,COMBAT_HOLD_SECONDS,STEP_DUCK_FACTOR} from '../dist/music.js';
test('music: lobby calm, match quiet, combat only while fighting is recent',()=>{
 const d=new MusicDirector();
 assert.equal(d.setScene('lobby',0),'lobby');
 assert.equal(d.setScene('match',10),'match','no combat yet: quiet tension');
 assert.equal(d.markCombat(12),'combat');
 assert.equal(d.stateAt(12+COMBAT_HOLD_SECONDS-.1),'combat');
 assert.equal(d.stateAt(12+COMBAT_HOLD_SECONDS+.1),'match','decays back after quiet gap');
 d.markCombat(30);assert.equal(d.setScene('lobby',31),'lobby','leaving match drops combat');
 assert.equal(d.setScene('match',32),'match','combat does not leak into next match');
 assert.equal(d.setScene('off',33),'off');
});
test('music: never covers footsteps — ceiling and step ducking',()=>{
 // At default sliders (.35 music / .8 effects) even combat music bus gain
 // stays below a close enemy footstep peak on the effects bus.
 assert.ok(musicGain({state:'combat',slider:.35})<FOOTSTEP_PEAK*.8,'combat music under footstep');
 assert.ok(musicGain({state:'match',slider:.35})<musicGain({state:'lobby',slider:.35}),'match quieter than lobby');
 assert.ok(musicGain({state:'lobby',slider:.35})<musicGain({state:'combat',slider:.35}),'combat is the loud layer');
 assert.equal(musicGain({state:'combat',slider:1}),MUSIC_CEILING,'slider 100% hits ceiling, no more');
 assert.equal(musicGain({state:'combat',slider:0}),0,'slider 0 is music off');
 const d=new MusicDirector();d.setScene('match',0);d.markCombat(1);
 const before=d.gainAt(1,.35);d.duckForStep(1);
 assert.ok(Math.abs(d.gainAt(1,.35)-before*STEP_DUCK_FACTOR)<1e-9,'enemy step ducks music to 25%');
 assert.equal(d.gainAt(2,.35),before,'duck releases after the step');
});
test('music: separate slider persists and scenes are wired',()=>{
 const game=readFileSync(new URL('../dist/game.js',import.meta.url),'utf8');
 const html=readFileSync(new URL('../dist/index.html',import.meta.url),'utf8');
 const audio=readFileSync(new URL('../dist/audio.js',import.meta.url),'utf8');
 assert.match(html,/id="music-volume"/,'music slider in settings');
 assert.match(game,/settings\.music=clampSetting\(settings\.music,0,1,\.35\)/,'music volume clamped + persisted in settings');
 assert.match(game,/sound\.update\(mode==='opening'\?'off':'lobby'\)/,'lobby scene, intro keeps its own ident');
 assert.match(game,/sound\.update\(mode==='play'&&!endAt\?'match':'lobby'\)/,'match scene only in play');
 assert.match(audio,/duckForStep/,'enemy steps duck the music');
 assert.match(audio,/markCombat/,'gunfire/damage raise the combat layer');
});
