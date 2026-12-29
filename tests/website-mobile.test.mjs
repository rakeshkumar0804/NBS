import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
const html = readFileSync(new URL('../dist/site/index.html', import.meta.url), 'utf8');
test('mobile compact block exists, desktop vars unchanged', () => {
  assert.match(html, /--section-pad:clamp\(44px,6vw,72px\)/);
  const m = html.match(/mobile compact \+ tap targets[\s\S]*?@media \(max-width:760px\)\{([\s\S]*?)\n\}/);
  assert.ok(m, 'mobile block');
  assert.match(m[1], /--section-pad:30px/);
  assert.match(m[1], /\.g-shot,\.g-half\{grid-column:span 6/);
});
test('tap targets at least 44px on mobile', () => {
  for (const sel of ['.mode-go', '.foot-nav a', '.foot-small a', '.scroll-hint'])
    assert.ok(html.includes(sel), sel);
  assert.match(html, /min-height:44px;padding-top:10px/);
  assert.match(html, /\.fb-star\{min-width:44px;min-height:44px\}/);
});
test('gallery diversified, multiplayer wording exact', () => {
  assert.ok(!html.includes('Redstone cliffs</b> · M-60'));
  assert.ok(html.includes('media/shot-lobby.svg'));
  assert.ok(existsSync(new URL('../dist/site/media/shot-lobby.svg', import.meta.url)));
  assert.ok(html.includes('Not yet. NBS is solo against AI right now, but multiplayer with friends is being worked on.'));
});
test('lobby gallery image is the real lobby, not title screen', () => {
  const svg = readFileSync(new URL('../dist/site/media/shot-lobby.svg', import.meta.url), 'utf8');
  assert.match(svg, /width="1440" height="737"/);
  assert.ok(html.includes('media/shot-lobby.svg?v=lb2'));
  assert.ok(existsSync(new URL('../docs/screenshots/lobby.svg', import.meta.url)));
});
test('Green Hollow duel fight shot in gallery and maps', () => {
  assert.ok(html.includes('media/shot-duel.svg?v=gh2'));
  assert.ok(existsSync(new URL('../dist/site/media/shot-duel.svg', import.meta.url)));
  assert.ok(html.includes('<b>Green Hollow</b> · Duel')); assert.ok(!html.includes('Duel arena preview'));
  assert.ok(!html.includes('Green Hollow</b> · Combat'));
  assert.ok(html.includes('{id:"duel", name:"Green Hollow"'));
  // Maps tab plays a real clip (not just the still), with the fight frame as
  // poster and a still fallback if the clip file is unreachable
  assert.ok(html.includes('clip:"media/duel.mp4?v=gh1", poster:"media/shot-duel.svg?v=gh2", duel:true'));
  assert.ok(html.includes('duelClipFailed'));
});
