import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const html=readFileSync(new URL('../dist/index.html',import.meta.url),'utf8');
const site=readFileSync(new URL('../dist/site/index.html',import.meta.url),'utf8');
test('Touch help names every button that actually exists',()=>{
 const buttons=[...html.matchAll(/id="touch-[a-z-]+" class="touch-btn[^"]*"[^>]*>([A-Z]+)/g)].map(m=>m[1]);
 assert.ok(buttons.length>=15,buttons.join(','));
 const help=html.slice(html.indexOf('Duel, touch and progression'));
 for(const b of buttons)assert.ok(help.includes(b),b+' named in in-game help');
 for(const b of ['RUN','JMP','RLD','WEAP','USE','HEAL','FRAG','SMK','MOL','DASH','PAUSE'])assert.ok(site.includes(b),b+' named on website');
});

test('medkit and regen help numbers match RULES',async()=>{
 const {RULES}=await import('../dist/engine.js');
 const html=readFileSync(new URL('../dist/index.html',import.meta.url),'utf8');
 assert.ok(html.includes(`+${RULES.healAmount} health in ${RULES.healTime} seconds`));
 assert.ok(html.includes(`+${RULES.healAmount} HP in ${RULES.healTime}s`));
 assert.ok(html.includes(`After ${RULES.regenDelay} seconds without damage, health regenerates at ${RULES.regenRate} HP/s up to ${RULES.regenCap}`));
});
