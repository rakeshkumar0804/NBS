import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
const html=readFileSync(new URL('../dist/index.html',import.meta.url),'utf8');
const js=readFileSync(new URL('../dist/lobby-3d.js',import.meta.url),'utf8');
const agents=readFileSync(new URL('../dist/lobby-agents.js',import.meta.url),'utf8');
test('lobby 3d podium wired with cache version and artwork fallback',()=>{
 const v=html.match(/style\.css\?v=([\d.]+)/)[1];assert.ok(html.includes(`lobby-3d.js?v=${v}`),'lobby-3d carries the current cache version');
 assert.match(js,/show\(false\)/); // model load failure keeps artwork
 for(const id of ['operator','wren','hush','brick'])assert.match(agents,new RegExp(id+':'));
 assert.doesNotMatch(agents,/volt:/); // VOLT keeps artwork until a model exists
});
