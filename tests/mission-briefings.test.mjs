import {test} from 'node:test';
import assert from 'node:assert/strict';
import {CAMPAIGN_EXPANSION} from '../dist/campaign-expansion.js';
test('Expansion missions each carry their own briefing and intel',()=>{
 const all=Object.values(CAMPAIGN_EXPANSION).flat();
 assert.equal(all.length,9);
 assert.equal(new Set(all.map(m=>m.brief)).size,9,'briefs unique');
 assert.equal(new Set(all.map(m=>m.intel)).size,9,'intel unique');
 for(const m of all){assert.ok(m.brief.length>40&&m.intel.length>40,m.id);assert.doesNotMatch(m.brief,/counterattack has reopened/);}
});
