import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
const css=readFileSync(new URL('../dist/style.css',import.meta.url),'utf8');
const ui=readFileSync(new URL('../dist/story-ui.js',import.meta.url),'utf8');
const storyCss=readFileSync(new URL('../dist/story.css',import.meta.url),'utf8');
test('touch radio is two lines max at top below objective, desktop untouched',()=>{
 assert.match(css,/body\.touch-active \.story-radio\{top:calc\(42px/);
 assert.match(css,/body\.touch-active \.story-radio p\{[^}]*-webkit-line-clamp:2/);
 assert.match(storyCss,/\.story-radio\{position:absolute;right:28px;top:202px;width:288px/,'desktop radio layout unchanged');
});
test('touch radio auto-hides after 5s, new message replaces and resets, desktop 12s',()=>{
 assert.match(ui,/radioUntil=getGame\(\)\.story\.elapsed\+\(document\.body\.classList\.contains\('touch-active'\)\?5:12\)/);
 assert.match(ui,/\$\('story-radio-line'\)\.textContent=e\.line;radioUntil=/,'new line replaces old and resets timer');
 assert.match(ui,/\$\('story-radio'\)\.hidden=!s\|\|!playing\|\|bannerUp\|\|s\.elapsed>radioUntil/);
 assert.match(ui,/if\(bannerUp&&s\.elapsed<=radioUntil\)radioUntil=Math\.max\(radioUntil,s\.elapsed\+2\)/,'radio deferred past countdown, not dropped');
});
