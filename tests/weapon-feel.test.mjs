import {test} from 'node:test';
import assert from 'node:assert/strict';
import {WEAPON_FEEL,feelFor,reloadCuesCrossed,recoilCharacter} from '../dist/weapon-feel.js';
import {recoilKick} from '../dist/combat-feel.js';
import {WEAPONS,weaponById} from '../dist/operations.js';
import {createGame,step,shoot,reload,switchWeapon} from '../dist/engine.js';

const GUNS=['rifle','smg','shotgun','marksman','lmg','sidearm'];
test('Part 5: every gun has a distinct voice, recoil character and reload choreography',()=>{
 const voices=new Set(GUNS.map(id=>feelFor(id).voice));
 assert.equal(voices.size,6,'six distinct voices');
 const cueSets=new Set(GUNS.map(id=>feelFor(id).reloadCues.map(c=>c[1]).join(',')));
 assert.equal(cueSets.size,6,'six distinct reload cue sequences');
 // Signature cues: bolt for M-14, belt for M-60, slide for P-9, slap for V-9.
 assert.ok(feelFor('marksman').reloadCues.some(c=>c[1]==='boltBack'));
 assert.ok(feelFor('lmg').reloadCues.some(c=>c[1]==='beltRattle'));
 assert.ok(feelFor('sidearm').reloadCues.some(c=>c[1]==='slide'));
 assert.ok(feelFor('smg').reloadCues.some(c=>c[1]==='magSlap'));
 for(const id of GUNS)for(const [at] of feelFor(id).reloadCues)assert.ok(at>0&&at<1,id+' cue inside reload');
});
test('Part 5: recoil character — first shot untouched, sustained fire climbs per gun, ADS/crouch still soften',()=>{
 for(const id of GUNS){
  const w=weaponById(id),first=recoilKick(w,0,false,false);
  assert.equal(first.pitch,w.kick,id+' first-shot pitch unchanged');
 }
 // M-60 climbs hardest in a long burst, V-9 stays flattest, B-8/M-14 single-shot guns do not climb.
 assert.ok(recoilCharacter('lmg',10).pitchScale>recoilCharacter('rifle',10).pitchScale);
 assert.ok(recoilCharacter('rifle',10).pitchScale>recoilCharacter('smg',10).pitchScale);
 assert.equal(recoilCharacter('shotgun',10).pitchScale,1);
 assert.equal(recoilCharacter('marksman',10).pitchScale,1);
 // Drift character differs in sign: V-9 walks right, M-60 walks left.
 assert.ok(recoilCharacter('smg',8).yawBias>0&&recoilCharacter('lmg',8).yawBias<0);
 const w=weaponById('rifle');
 assert.ok(recoilKick(w,4,true,false).pitch<recoilKick(w,4,false,false).pitch,'ADS reduces recoil');
 assert.ok(recoilKick(w,4,false,true).pitch<recoilKick(w,4,false,false).pitch,'crouch reduces recoil');
});
test('Part 5: damage, fire rate and magazines are untouched',()=>{
 const pinned={rifle:[36,.105,30,1.85],smg:[26,.065,40,1.5],shotgun:[20,.5,8,4.15],marksman:[78,.34,12,2.25],lmg:[34,.125,60,2.9],sidearm:[32,.14,15,1.25]};
 for(const w of WEAPONS)assert.deepEqual([w.damage,w.interval,w.magazine,w.reload],pinned[w.id],w.id+' balance pinned');
});
test('Part 5: reload cues fire in order during a real reload, shells cue per shell',()=>{
 for(const id of ['rifle','marksman','lmg','sidearm']){
  const g=createGame({practice:true,weapon:id});shoot(g);
  for(let i=0;i<40;i++)step(g,{},1/60);
  g.events=[];assert.ok(reload(g),id+' reload starts');
  const cues=[];
  for(let i=0;i<60*5&&g.player.reload>0;i++){step(g,{},1/60);for(const e of g.events)if(e.type==='reloadCue')cues.push(e.cue);g.events=[];}
  assert.deepEqual(cues,feelFor(id).reloadCues.map(c=>c[1]),id+' cues in order');
 }
 const g=createGame({practice:true,weapon:'shotgun'});shoot(g);
 for(let i=0;i<40;i++)step(g,{},1/60);
 g.events=[];assert.ok(reload(g));
 let shells=0;for(let i=0;i<60*6&&g.player.reload>0;i++){step(g,{},1/60);shells+=g.events.filter(e=>e.type==='shellLoaded').length;g.events=[];}
 assert.equal(shells,1,'one shell loaded for one fired');
 assert.deepEqual(reloadCuesCrossed('rifle',0,1),['magOut','magIn','charge']);
 assert.deepEqual(reloadCuesCrossed('rifle',.5,.6),['magIn']);
});
