import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const css=readFileSync(new URL('../dist/style.css',import.meta.url),'utf8');
const html=readFileSync(new URL('../dist/index.html',import.meta.url),'utf8');
const game=readFileSync(new URL('../dist/game.js',import.meta.url),'utf8');
const touchBlock=css.slice(css.indexOf('/* Touch/phone HUD'));
test('phone HUD is compact and clears touch buttons, desktop rules untouched',()=>{
  // Original desktop rules still present verbatim before the touch block.
  assert.ok(css.indexOf('.combat-top{position:absolute;top:24px')<css.indexOf('/* Touch/phone HUD'));
  assert.ok(css.indexOf('.radar-wrap{position:absolute;top:77px;left:28px;width:150px')<css.indexOf('/* Touch/phone HUD'));
  assert.ok(css.indexOf('.ammo-panel{position:absolute;right:28px;bottom:40px')<css.indexOf('/* Touch/phone HUD'));
  // Every layout rule in the touch block is scoped to touch/coarse/portrait.
  for(const line of touchBlock.split('\n')){
    const t=line.trim();
    if(!t||!t.includes('{')||t.startsWith('/*')||t.startsWith('*')||t.startsWith('@media')||t.startsWith('@keyframes')||t==='}')continue;
    assert.match(t,/^(body\.touch-active|\.touch-active|#rotate-overlay)/,`unscoped touch rule: ${t}`);
  }
  assert.match(touchBlock,/body\.touch-active \.radar-wrap\{[^}]*width:78px/);
  assert.match(touchBlock,/body\.touch-active \.ammo-panel\{[^}]*bottom:calc\(196px/);
  assert.match(touchBlock,/body\.touch-active #weapon-slots\{top:/);
  assert.match(touchBlock,/env\(safe-area-inset/);
});
test('keyboard hints hidden on touch, USE prompt kept',()=>{
  assert.match(touchBlock,/body\.touch-active #hud kbd\{display:none!important\}/);
  assert.match(touchBlock,/body\.touch-active #interact-key\{display:inline-block!important\}/);
  assert.match(touchBlock,/body\.touch-active \.controls-strip/);
});
test('portrait phones pause behind rotate overlay, landscape resumes',()=>{
  assert.match(html,/id="rotate-overlay"[^>]*>.*Rotate your phone/s);
  assert.match(css,/@media\(pointer:coarse\) and \(orientation:portrait\)\{#rotate-overlay:not\(\[hidden\]\)\{display:flex\}\}/);
  assert.match(game,/portraitPhone=\(\)=>touchEnabled\(\)&&matchMedia\('\(pointer:coarse\)'\)\.matches&&innerHeight>innerWidth/);
  assert.match(game,/if\(portrait&&mode==='play'&&!endAt\)\{rotatePaused=true;pause\(\);\}/);
  assert.match(game,/else if\(!portrait&&rotatePaused\)\{rotatePaused=false;if\(mode!=='play'\)resume\(\);\}/);
  assert.match(game,/touchEnabled\(\)\?6:0/,'wider FOV on touch for enemy visibility');
  assert.match(html,/style\.css\?v=37\.5/);
});
