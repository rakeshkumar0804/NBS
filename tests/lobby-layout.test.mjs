import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const html=read('dist/index.html'),css=read('dist/lobby.css'),lobby=read('dist/lobby.js');

// Rakesh sketch: LV/XP/streak + sound/settings on top, PLAY/WEAPONS/
// TRAINING/CONTROLS down the left, 3D agent on a podium centre, character
// list right, Mode·Map selector + START along the bottom.
test('lobby layout follows the sketch: top profile, left nav, stage, character rail, bottom bar',()=>{
 const at=id=>html.indexOf(`id="${id}"`);
 // Profile slot sits in the masthead, before sound/settings.
 assert.ok(at('lobby-profile-slot')>html.indexOf('id="masthead"'));
 assert.ok(at('lobby-profile-slot')<at('sound')&&at('lobby-profile-slot')<at('settings-button'));
 assert.match(lobby,/profileSlot\.append\(profileEl\)/,'profile strip renders into the top bar');
 // Left rail nav, renamed WEAPONS, controls slot kept for the guide button.
 assert.ok(html.indexOf('class="lobby-rail"')<at('lobby-navigation'));
 assert.match(html,/id="lobby-armory"[^>]*>WEAPONS</);
 assert.doesNotMatch(html,/WEAPON DETAILS/);
 for(const id of ['lobby-play','lobby-armory','lobby-training','lobby-guide-slot'])
  assert.ok(at(id)>at('lobby-navigation')&&at(id)<at('lobby-character-wrap'),id+' in left nav');
 // Centre stage with podium, character cards in the right rail.
 assert.match(html,/class="podium-ring"/);
 assert.ok(at('lobby-character-canvas')<at('lobby-characters'),'stage before character rail');
 assert.ok(html.indexOf('lobby-character-rail')<at('lobby-characters'));
 // Bottom bar: setup toggle + START, after the setup panel.
 assert.ok(at('lobby-setup-panel')<at('lobby-setup-toggle'));
 assert.ok(at('lobby-setup-toggle')<at('lobby-start-slot'),'START in the bottom bar');
 assert.match(html,/id="lobby-setup-toggle"[^>]*aria-expanded="false" aria-controls="lobby-setup-panel"/);
 assert.match(html,/id="lobby-setup-panel" class="lobby-setup-panel" hidden/);
 assert.match(css,/grid-template-areas:'rail stage chars'/);
 assert.match(css,/\.lobby-character-rail \.duel-characters\.lobby-characters\{display:flex;flex-direction:column/,'vertical character list');
 assert.match(css,/\.lobby-setup-panel\[hidden\]\{display:none\}/,'hidden panel cannot be overridden by display rules');
});

test('every pre-redesign lobby control survives inside the setup panel or bottom bar',()=>{
 const panel=html.slice(html.indexOf('id="lobby-setup-panel"'),html.indexOf('class="lobby-bottombar"'));
 for(const id of ['lobby-map-preview','lobby-map-tag','lobby-map-name','lobby-map-description',
  'lobby-explore-map','lobby-map-slot','lobby-map-note','lobby-training-shortcut','lobby-range-slot',
  'lobby-combat-link','lobby-selection-tag','lobby-mode-slot','lobby-selection-name',
  'lobby-selection-detail','lobby-run-slot','lobby-mission-row','lobby-mission-select',
  'lobby-drill-slot','lobby-loadout-shortcut','lobby-weapons-slot','lobby-magazine-slot',
  'lobby-difficulty-slot','lobby-deployment-note','lobby-configure','lobby-configure-label'])
  assert.ok(panel.includes(`id="${id}"`),id+' reachable in setup panel');
 for(const id of ['lobby-character-art','lobby-character-role','lobby-character-title',
  'lobby-character-detail','lobby-character-canvas','lobby-character-name','lobby-characters',
  'lobby-replay-slot','lobby-drawer','lobby-armory-pane','lobby-training-pane','lobby-deployment-pane'])
  assert.ok(html.includes(`id="${id}"`),id+' preserved');
 // Toggle wiring + summary follows mode/map; drawer/Play close the panel.
 assert.match(lobby,/setupToggle\.onclick=/);
 assert.match(lobby,/setupPanel\.hidden=!open/);
 assert.match(lobby,/lobby-setup-summary/);
 assert.match(lobby,/bannerMap\.name/,'summary names the selected map');
 assert.match(lobby,/const open=which=>\{\s*closeSetup\(\)/,'drawer opens over a closed setup panel');
 assert.match(css,/@media\(max-width:900px\)\{[\s\S]*?grid-template-areas:'rail' 'stage' 'chars' 'footer'/,'phone stacks top, stage, character row');
 assert.match(css,/@media\(max-width:900px\)\{[\s\S]*?\.lobby-bottombar\{left:3%;width:94%\}/,'phone bottom bar stays fixed full-width');
});
