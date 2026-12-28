import {test} from 'node:test';
import assert from 'node:assert/strict';
import {STORY_CHAPTERS,STORY_ORDER} from '../dist/story.js';
test('The mole thread is planted, named and closed across chapters',()=>{
 const lines=STORY_ORDER.flatMap(id=>STORY_CHAPTERS[id].stages.map(s=>s.line));
 assert.match(lines[2],/someone on our side told them/,'planted in Ch.01 ambush');
 assert.match(STORY_CHAPTERS.harbor.completeCopy,/someone inside Control/,'Ch.02 confirms an insider');
 assert.ok(lines.some(l=>/WREN/.test(l)&&/mole/.test(l)),'Ch.03 names the callsign');
 assert.match(lines.at(-1),/WREN transmissions stop/,'closed at extraction');
 assert.match(STORY_CHAPTERS.citadel.completeCopy,/mole signing as WREN/);
 for(const id of STORY_ORDER)for(const s of STORY_CHAPTERS[id].stages)assert.equal(s.speaker,'CONTROL / MIRA');
});
