import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');

test('shared refit helper covers every viewport signal with retries',()=>{
 const refit=read('dist/refit.js');
 for(const sig of ["'resize'","'orientationchange'","'pageshow'","visualViewport?.addEventListener('resize'"])
  assert.ok(refit.includes(sig),sig);
 assert.match(refit,/\[0,150,500\]/);
 assert.match(refit,/refit\(\);/);
});

test('every WebGL renderer uses the shared refit',()=>{
 // Main canvas: intro, title, lobby, game and Duel share it.
 assert.match(read('dist/game.js'),/watchRefit\(fitCanvas\)/);
 // Lobby armory weapon preview.
 assert.match(read('dist/armory-preview.js'),/watchRefit\(draw\)/);
 // Website weapon model renderer.
 assert.match(read('dist/site/index.html'),/watchRefit\(draw\)/);
});

test('lobby captures refit instead of restoring a stale size',()=>{
 const game=read('dist/game.js');
 assert.ok(!game.includes('renderer.setSize(size.x,size.y'), 'no stale-size restore');
 assert.equal((game.match(/fitCanvas\(\);shadowBudget\.invalidate\(\)/g)||[]).length,2);
});
