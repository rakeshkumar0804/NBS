import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createGyroTracker} from '../dist/gyro.js';
import {mapDestination,trainingDestination} from '../dist/lobby-navigation.js';
import {resolveInitialMode} from '../dist/frontline-ui.js';
import {cleanBinds,isBindableCode} from '../dist/input.js';
import {OpeningFlow} from '../dist/opening-flow.js';
import {parseHtmlIds} from '../scripts/check-source.mjs';

const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const html=read('dist/index.html'),css=read('dist/style.css'),game=read('dist/game.js'),
 site=read('dist/site/index.html'),readme=read('README.md'),lobby=read('dist/lobby.js'),
 touch=read('dist/touch.js'),frontline=read('dist/frontline-ui.js'),ambience=read('dist/ambience.js');

test('HIGH masthead hidden in touch play, map button hidden, PAUSE/GYRO 44px',()=>{
 assert.match(css,/body\.touch-active\.playing #masthead\{display:none!important\}/);
 assert.match(css,/body\.touch-active #map-button\{display:none!important\}/);
 assert.match(css,/#touch-pause,body\.touch-active #touch-gyro\{height:44px/);
});
test('HIGH training/story HUD compact + pointer-events none on touch, no T hint',()=>{
 assert.match(css,/body\.touch-active #range-hud,body\.touch-active #combat-training-hud\{[^}]*pointer-events:none/);
 assert.match(css,/body\.touch-active #story-hud\{[^}]*pointer-events:none/);
 assert.match(css,/body\.touch-active #story-menu-button\{display:none!important\}/);
 assert.doesNotMatch(html,/T · PAUSE \/ CHECKPOINT/);
});
test('HIGH gyro bias never learned from a moving phone',()=>{
 const tr=createGyroTracker();
 // Calibrate while rotating fast (screenAngle 90: yawRate=-beta)
 tr.feedRate(40,0,90,{now:0});
 for(let i=1;i<=60;i++)tr.feedRate(40,0,90,{now:i*16});
 assert.equal(tr.bias.samples,0,'moving samples teach no bias');
 assert.equal(tr.bias.yaw,0);
 // Now hold still with a real sensor offset: bias re-learns wider/faster.
 const tr2=createGyroTracker();
 tr2.feedRate(1.2,0,90,{now:0});
 for(let i=1;i<=40;i++)tr2.feedRate(1.2,0,90,{now:i*16});
 assert.ok(tr2.bias.samples>10);
 assert.ok(Math.abs(tr2.bias.yaw-(-1.2))<.2,'bias converges to still offset, got '+tr2.bias.yaw);
 const d=tr2.drain(1/60);
 assert.ok(!d||Math.abs(d.dYaw)<.01,'no permanent spin at standstill');
});
test('HIGH mission panel HTML valid + DOM-parse ID check catches malformed attrs',()=>{
 assert.match(html,/<div class="next-brief">/);
 assert.doesNotMatch(html,/class="next-brief>/);
 const ids=parseHtmlIds(html);
 assert.ok(ids.includes('next-name')&&ids.includes('next-mission'));
 assert.throws(()=>parseHtmlIds('<div class="next-brief><span id="x"></span></div>'),/swallows markup|mismatched/);
 assert.throws(()=>parseHtmlIds('<div id=x></div>'),/unquoted/);
 assert.throws(()=>parseHtmlIds('<div><span></div>'),/mismatched/);
});
test('MED rotate overlay rechecked on start and resume',()=>{
 assert.match(game,/function resume\(\)\{[^}]*checkOrientation\(\)/);
 assert.match(game,/awardDailyOnPlay\(\);if\(game\.duel\)\{openDuel\('kit'\);\}else lock\(\);consumeEvents\(\);updateHud\(\);checkOrientation\(\)/);
});
test('MED sky low skips octaves, balanced one extra, high all',()=>{
 assert.match(ambience,/if\(uCloudDetail>\.25\)n\+=noise\(p\*2\.13/);
 assert.match(ambience,/if\(uCloudDetail>\.75\)n\+=noise\(p\*4\.31/);
 assert.match(ambience,/uCloudDetail\.value=quality==='low'\?0:quality==='balanced'\?\.5:1/);
 assert.doesNotMatch(ambience,/uCloudDetail\.value=quality==='low'\?\.55/);
});
test('MED progression eventIds carry a per-completion nonce',()=>{
 assert.match(game,/const completionId=prefix=>/);
 for(const kind of ['mission:','chapter:','frontline:','duel:'])
  assert.ok(game.includes('eventId:completionId(`'+kind),kind+' nonce');
 assert.doesNotMatch(game,/eventId:`mission:[^`]*\$\{r0\.score\}/);
});
test('MED cache versions unified to one version',()=>{
 const versions=new Set([...(html+game).matchAll(/\?v=(\d+\.\d+)/g)].map(m=>m[1]));
 assert.deepEqual([...versions],['39.3']);
 assert.match(site,/weapons-view\.js\?v=39\.3/);
});
test('MED fresh=1 leaks closed: cinematic, map capture, training links, export/import',()=>{
 const flow=new OpeningFlow({getItem:()=>'1',setItem(){throw new Error('write')}},null,true);
 assert.equal(flow.seen,false);flow.finish(); // must not write
 assert.match(game,/for\(const m of MAPS\)\{if\(FRESH_SIM\)break;/);
 assert.equal((game.match(/if\(!FRESH_SIM\)try\{localStorage\.setItem\('nbs-map-capture/g)||[]).length,2);
 assert.equal(trainingDestination('range','district',true),'?map=training&return=district&v=39.3&fresh=1');
 assert.match(lobby,/trainingDestination\('range',returnMap,freshSim\)/);
 assert.match(game,/FRESH SIMULATION · NOTHING TO EXPORT/);
 assert.match(game,/FRESH SIMULATION · IMPORT DISABLED/);
});
test('MED story Substation drawer + hrefs + wave href',()=>{
 assert.match(lobby,/No story chapter/);
 assert.match(lobby,/NO STORY CHAPTER ON SUBSTATION/);
 assert.match(mapDestination('harbor','frontline',false,false,true),/challenge=wave/);
 assert.doesNotMatch(mapDestination('harbor','story',false,false,true),/challenge/);
 assert.match(lobby,/frontline-wave'\)\?\.getAttribute\('aria-pressed'\)/);
});
test('LOW gyro toggle cancel, reduced-motion rotate, touch pause layout',()=>{
 assert.match(touch,/gyroGeneration/);
 assert.match(touch,/if\(generation!==gyroGeneration\)return; \/\/ toggled off/);
 assert.match(css,/@media\(prefers-reduced-motion:reduce\)\{#rotate-overlay \.rotate-phone\{animation:none\}\}/);
 assert.match(touch,/update\(enabled,keepClass=false\)/);
 assert.match(game,/touch\.update\(false,touchEnabled\(\)&&!\[.menu.,.opening.\]\.includes\(mode\)\)/);
});
test('LOW duel saved mode restores from any map; wave/daily guard',()=>{
 assert.equal(resolveInitialMode({requestedMode:null,mapId:'district',savedMode:'duel',returning:true}).mode,'duel');
 assert.match(frontline,/const challengeOk=selectedMode==='frontline'/);
 assert.match(frontline,/if\(mode!=='frontline'\)\{daily=false;wave=false;\}/);
});
test('LOW boot dead buttons, sound label, retry text',()=>{
 assert.match(html,/audioBtn\.addEventListener\('click'/);
 assert.match(html,/skipBtn\.addEventListener\('click'/);
 assert.match(html,/boot\.sound=snd/);
 assert.match(html,/RETRY LOADING/);
 assert.match(read('dist/opening.js'),/boot\.sound!==settings\.sound/);
});
test('LOW streak awarded on play not load; end labels; import replace + NBS text',()=>{
 assert.doesNotMatch(game,/if\(!FRESH_SIM\)\{const daily=awardXp/);
 assert.match(game,/function awardDailyOnPlay\(\)/);
 assert.match(game,/FRESH SIMULATION · SCORE NOT SAVED/);
 assert.match(frontline,/WAVES CLEARED/);
 assert.match(frontline,/RETRY WAVE DEFENSE/);
 assert.match(game,/replaces ALL your current NBS progress/);
 assert.match(game,/for\(const k of Object\.keys\(backup\)\)localStorage\.removeItem\(k\)/);
 assert.match(game,/nbs-saves\.json/);
 assert.doesNotMatch(game,/KINETIC progress/);
});
test('LOW dead keys rejected, duplicates swapped/cleaned',()=>{
 assert.equal(isBindableCode('KeyT'),false);
 assert.equal(isBindableCode('Digit3'),false);
 assert.equal(isBindableCode('KeyP'),true);
 const binds=cleanBinds({reload:'KeyT',heal:'KeyR',smoke:'KeyR'});
 assert.equal(binds.reload,'KeyR','reserved saved bind falls back');
 assert.notEqual(binds.heal,binds.smoke,'duplicates cleaned');
 assert.match(game,/THAT KEY IS RESERVED/);
});
test('LOW locked autostart does not retry-loop',()=>{
 assert.match(game,/Locked chapter: start\(\) already explained once/);
 assert.match(game,/storyChapterAccess\(MAP\.id,storySaves\(\)\)\?\.locked\)return;/);
});
test('LOW badge labels visible + last XP date',()=>{
 assert.match(lobby,/badge\.icon\} \$\{badge\.label\}/);
 assert.match(lobby,/summary\.lastGain\.day\}/);
});
test('LOW stale copy: 1-6 weapons, field guide, crouch touch claims',()=>{
 assert.doesNotMatch(html,/1–5 (switch|weapons)/);
 assert.match(html,/Duel, touch and progression/);
 assert.match(html,/40 in total/);
 assert.doesNotMatch(site+readme,/crouch and peek are keyboard-only/);
 assert.match(readme,/crouch, peek, gyro aim/);
});
test('LOW daily same-fight, eight ways, Mira quote, progression news, substation clip cache',()=>{
 assert.doesNotMatch(site,/same fight for everyone/);
 assert.match(site,/same seeded fight on the same map and difficulty/);
 assert.match(site,/Eight ways in/);
 assert.match(site,/Mode 08/);
 assert.match(site,/Hold your ground or move fast/);
 assert.doesNotMatch(site,/bringing you home/);
 assert.match(site,/XP, levels, badges and a daily streak/);
 assert.match(site,/substation\.mp4\?v=hud1/);
});

test('desktop deep-check: hidden entry, duel briefing/headers/cards, HUD bounds, labels, site minors',()=>{
 const style=css,lobbyCss=read('dist/lobby.css'),nav=read('dist/lobby-navigation.js'),player=read('dist/player-view.js'),duelUi=read('dist/duel-ui.js');
 assert.match(style,/\[hidden\]\{display:none!important\}/,'Watch/Replay intro entry actually hides');
 assert.match(html,/id="duel-board"[^>]*>[\s\S]*GREEN HOLLOW[\s\S]*First to 5 rounds/);
 assert.match(lobby,/'duel-board'/);assert.match(frontline,/duelBoard\.hidden=selectedMode!=='duel'/);
 assert.match(lobby,/runMode==='duel'\?DUEL_MAP:selectedMap\(\)/,'drawer header follows duel/selection');
 assert.match(lobby,/headerMap=duel\?DUEL_MAP:sel/,'legacy panel headers follow duel/selection');
 assert.match(style,/#zone-prompt\{top:42%/);assert.match(style,/#toast\{top:14%/);
 assert.match(game,/\$\('help-panel'\)\.scrollTop=0/);assert.match(game,/close-help'\)\.focus\(\{preventScroll:true\}\)/);
 assert.match(lobby,/ROUNDS'\+?\(weapon\.extended\?' · EXTENDED'/);
 assert.match(duelUi,/STANDARD MAG/);
 assert.match(player,/rifle:\{scale:\.62,pos:\[\.20,-\.02,-\.44\]\}/);
 assert.match(player,/frustumCulled=false/);
 assert.match(style,/\.compass\{[^}]*background:#0d1b26cc/);
 assert.match(style,/#duel-hud\{max-width:min\(92vw,560px\)/);
 assert.match(style,/#kill-feed\{max-width:min\(320px,38vw\)\}/);
 assert.match(lobbyCss,/#opening\[data-state=title\]\{background-position:62% center\}/);
 assert.match(lobby,/duel-disabled/);assert.match(lobby,/getRunMode\(\)==='duel'\)\{e\.preventDefault\(\);return;\}/);
 assert.match(nav,/BUILD_VERSION='39\.3'/);assert.match(nav,/v:BUILD_VERSION/);
 assert.doesNotMatch(html+site,/1–5|1-5 weapons/);
 assert.match(lobby,/chapterCheckpoint&&!freshSim/);
 assert.match(html,/Back to lobby/);assert.doesNotMatch(html,/Back to title/);
 assert.match(style,/brightness\(1\.14\)/);assert.match(lobbyCss,/brightness\(1\.16\)/);
 assert.doesNotMatch(site,/<a class="chapter reveal" data-n="0[234]"/,'locked site chapters are not links');
 assert.match(site,/chapter-locked/);
 assert.match(site,/\.wstat b\{[^}]*white-space:nowrap/);
 assert.match(site,/aria-current/);
});
