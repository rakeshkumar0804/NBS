import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
const html=readFileSync(new URL('../dist/index.html',import.meta.url),'utf8');
const js=readFileSync(new URL('../dist/lobby-3d.js',import.meta.url),'utf8');
const agents=readFileSync(new URL('../dist/lobby-agents.js',import.meta.url),'utf8');
test('lobby 3d podium wired with cache version and artwork fallback',()=>{
 assert.match(html,/lobby-3d\.js\?v=41\.7/);
 assert.match(js,/show\(false\)/); // model load failure keeps artwork
 for(const id of ['operator','wren','hush','brick'])assert.match(agents,new RegExp(id+':'));
 assert.doesNotMatch(agents,/volt:/); // VOLT keeps artwork until a model exists
});
