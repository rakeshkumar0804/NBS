import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const site=readFileSync(new URL('../dist/site/index.html',import.meta.url),'utf8');
const readme=readFileSync(new URL('../README.md',import.meta.url),'utf8');
test('Website/README claims match the shipped game',()=>{
 assert.doesNotMatch(site,/story across 5 maps/,'story is 4 chapter maps; Substation has none');
 assert.match(site,/story across 4 maps/);
 assert.match(site,/Computer first · basic touch/);
 for(const key of ['H medkit','X dash','M tactical map','T pause/bank'])assert.ok(readme.includes(key),key+' in README controls');
 assert.match(readme,/no online multiplayer/);
});
