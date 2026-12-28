import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {FIRST_CONTACT_HINT_KEY,firstContactMessage,shouldShowFirstContact} from '../dist/onboarding.js';
const game=readFileSync(new URL('../dist/game.js',import.meta.url),'utf8');
test('first-contact hint: new player + contact + eligible mode only, once',()=>{
 const base={seen:false,returning:false,contact:true,eligibleMode:true};
 assert.equal(shouldShowFirstContact(base),true);
 assert.equal(shouldShowFirstContact({...base,seen:true}),false,'once only');
 assert.equal(shouldShowFirstContact({...base,returning:true}),false,'returning players never nagged');
 assert.equal(shouldShowFirstContact({...base,returning:undefined}),false,'unknown history skips');
 assert.equal(shouldShowFirstContact({...base,contact:false}),false,'no contact, no hint');
 assert.equal(shouldShowFirstContact({...base,eligibleMode:false}),false,'training/duel excluded by caller');
 assert.match(FIRST_CONTACT_HINT_KEY,/^kinetic-/,'own kinetic-* key');
});
test('hint wording matches the input the player actually has',()=>{
 assert.match(firstContactMessage({touch:false}),/Q \/ E PEEK/);
 assert.match(firstContactMessage({touch:true}),/PEEK◀ ▶/);
 assert.doesNotMatch(firstContactMessage({touch:true}),/Q \/ E|SHIFT|RIGHT-CLICK/);
});
test('game wiring is conservative: eligible modes, busy toast respected, fresh sim writes nothing',()=>{
 assert.match(game,/!game\.practice&&!game\.duel&&!game\.combat&&!MAP\.training/);
 assert.match(game,/\(e\.alert\|\|0\)>=1/,'full alert, not a glimpse');
 assert.match(game,/firstContactPending&&time>toastUntil/,'never overwrites a live toast');
 assert.match(game,/if\(!FRESH_SIM\)try\{localStorage\.setItem\(FIRST_CONTACT_HINT_KEY,'1'\)/);
 // seen-flag init must come after its let declaration (TDZ would break boot)
 assert.ok(game.indexOf('firstContactSeen=false;')<game.indexOf('localStorage.getItem(FIRST_CONTACT_HINT_KEY)'),'init after declaration');
});
