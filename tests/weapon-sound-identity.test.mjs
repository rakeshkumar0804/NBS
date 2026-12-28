import {test} from 'node:test';
import assert from 'node:assert/strict';
import {makeGunshot} from '../dist/audio.js';
const energy=(w,a,b)=>{const d=makeGunshot(44100,17,w);let e=0;for(let i=Math.floor(a*44100);i<b*44100;i++)e+=d[i]**2;return e;};
test('Weapon voices keep distinct identities in the PCM',()=>{
 // Suppressed P-9: far less total energy and almost no late tail vs rifle.
 assert.ok(energy('sidearm',0,.48)<energy('rifle',0,.48)*.85,'sidearm quieter overall');
 assert.ok(energy('sidearm',.15,.4)<energy('rifle',.15,.4)*.2,'sidearm tail dies fast');
 // B-8: the big body rings longest; V-9 is all early crack, no tail.
 assert.ok(energy('shotgun',.15,.4)>energy('rifle',.15,.4)*3,'shotgun body rings');
 assert.ok(energy('smg',.15,.4)<energy('rifle',.15,.4)*.3,'smg tail short');
 for(const w of ['rifle','smg','shotgun','marksman','lmg','sidearm']){
  const d=makeGunshot(44100,17,w);let peak=0;for(const v of d){assert.ok(Number.isFinite(v));peak=Math.max(peak,Math.abs(v));}
  assert.ok(peak<=.89&&peak>.8,w+' normalized');
 }
});
