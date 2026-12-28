import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
const doc=readFileSync(new URL('../docs/itch-io.md',import.meta.url),'utf8');
test('itch.io kit exists, is honest and points at real assets/links',()=>{
 for(const token of ['HTML','1280 × 720','Fullscreen','solo vs AI','no online multiplayer','rakeshkumar0804.github.io/NBS/'])assert.ok(doc.includes(token),token);
 assert.doesNotMatch(doc,/play (online )?with friends|offline play|controller support/i);
 for(const f of ['dist/favicon.svg','docs/screenshots/combat.svg','dist/site/media/shot-lobby.svg'])
  assert.ok(existsSync(new URL('../'+f,import.meta.url)),f+' exists');
});
