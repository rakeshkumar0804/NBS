import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {CHARACTERS,characterModeEligible,aiCharacterForSpawn,AI_ABILITY_CAP,
 AI_ABILITY_SHARE,createAbilityState} from '../dist/characters.js';

// Step 5 runs on Substation so the VOLT remote trigger is playable in
// Frontline/Missions, not just wired. world.js resolves the map from
// the URL at import time, so set the location before importing engine.
globalThis.location={search:'?map=substation'};
const E=await import('../dist/engine.js');
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const fighting=g=>{for(let i=0;i<400&&g.frontline?.state==='countdown';i++)E.step(g,{},1/60);g.events.length=0;return g;};

test('mode gating: frontline/daily/wave/duel in, campaign/story/practice/training out',()=>{
 assert.equal(characterModeEligible('campaign'),false,'Missions excluded on purpose');
 assert.equal(characterModeEligible('frontline'),true,'Endless/Daily/Wave');
 assert.equal(characterModeEligible('duel',{duelMap:true}),true);
 assert.equal(characterModeEligible('duel',{duelMap:false}),false,'duel needs Green Hollow');
 assert.equal(characterModeEligible('story'),false,'Story excluded on purpose');
 assert.equal(characterModeEligible('campaign',{practice:true}),false);
 assert.equal(characterModeEligible('frontline',{training:true}),false);
 assert.equal(characterModeEligible('frontline',{combatTraining:true}),false);
 for(const opts of [{runMode:'frontline'},
   {runMode:'frontline',daily:true,day:'2026-12-30'},{runMode:'frontline',wave:true}]){
  const g=E.createGame({seed:11,duelCharacter:'wren',...opts});
  assert.equal(g.char?.id,'wren',JSON.stringify(opts));
  assert.equal(g.char.locked,true,'locked at start');
  assert.equal(g.player.character,'wren');
 }
 // Rakesh's Citadel video (v41.5): VOLT + 80 HP leaked into a
 // campaign mission. Campaign and Story both play Operator-only.
 for(const runMode of ['campaign','story']){
  const g=E.createGame({runMode,seed:11,duelCharacter:'volt'});
  assert.equal(g.char,undefined,runMode+': no character state');
  assert.equal(g.player.character,'operator',runMode+': Operator behaviour');
  assert.equal(g.player.hp,100,runMode+': 100 HP, not VOLT 80');
  assert.equal(g.player.maxHp,100,runMode+': 100 max HP');
  assert.ok(g.enemies.every(e=>e.character===undefined&&e.ability===undefined),
   runMode+' enemies carry no character');
  assert.equal(E.useAbility(g),false,runMode+': P does nothing');
 }
 const story=E.createGame({runMode:'story',seed:11,duelCharacter:'volt'});
 assert.equal(story.char,undefined,'Story: no character state');
 assert.equal(story.player.character,'operator','Story: Operator behaviour');
 assert.equal(story.player.hp,100);
 assert.ok(story.enemies.every(e=>e.character===undefined&&e.ability===undefined),
  'Story enemies carry no character');
 assert.equal(E.useAbility(story),false,'Story: P does nothing');
 const practice=E.createGame({practice:true,duelCharacter:'volt'});
 assert.equal(practice.char,undefined,'explore/practice: no character');
 const def=E.createGame({runMode:'frontline',seed:11});
 assert.equal(def.char.id,'operator','default pick is Operator');
 assert.equal(E.useAbility(fighting(def)),false,'Operator has no ability');
});

test('AI assignment: 25% share, cap 2 alive, mixed, boss is Operator',()=>{
 assert.equal(AI_ABILITY_SHARE,.25);assert.equal(AI_ABILITY_CAP,2);
 assert.equal(aiCharacterForSpawn({roll:0,role:'juggernaut'}),'operator','boss never draws');
 assert.equal(aiCharacterForSpawn({roll:0,aliveCharacters:['wren','hush']}),'operator','cap reached');
 assert.equal(aiCharacterForSpawn({roll:.9}),'operator','outside the 25% share');
 const drawn=new Set();
 for(let i=0;i<25;i++)drawn.add(aiCharacterForSpawn({roll:i/100}));
 assert.deepEqual([...drawn].sort(),['brick','hush','volt','wren'],'all four can draw');
 const mixed=aiCharacterForSpawn({roll:0,aliveCharacters:['wren']});
 assert.notEqual(mixed,'wren','no duplicate living character');
 assert.notEqual(mixed,'operator');
 // Engine spawns honour the cap and mix across many seeds.
 let sawAbility=0;
 for(let seed=1;seed<=60;seed++){
  const g=fighting(E.createGame({runMode:'frontline',seed,duelCharacter:'operator'}));
  const alive=g.enemies.filter(e=>e.hp>0&&e.character&&e.character!=='operator');
  assert.ok(alive.length<=AI_ABILITY_CAP,`seed ${seed}: ${alive.length} ability enemies`);
  assert.equal(new Set(alive.map(e=>e.character)).size,alive.length,'mixed squad');
  sawAbility+=alive.length;
  for(const e of g.enemies){
   assert.ok(e.character,'every squad enemy has a character');
   assert.equal(e.ability.character,e.character);
   if(e.character==='volt')assert.ok(e.maxHp<={rifleman:80,rusher:72,marksman:80,heavy:160,grenadier:92,breacher:112}[e.role],
    'VOLT enemy HP is role HP scaled by 0.8');
  }
 }
 assert.ok(sawAbility>20,'ability enemies actually spawn');
});

test('daily challenge: same day, same AI characters',()=>{
 const chars=()=>fighting(E.createGame({runMode:'frontline',daily:true,day:'2026-12-30',seed:1}))
  .enemies.map(e=>e.character);
 assert.deepEqual(chars(),chars());
});

test('VOLT remote playable in Frontline on Substation, free press, 30s cooldown',()=>{
 const g=fighting(E.createGame({runMode:'frontline',seed:44,duelCharacter:'volt'}));
 assert.equal(g.player.hp,80);assert.equal(g.player.maxHp,80,'VOLT 80 HP in Frontline');
 Object.assign(g.player,{x:-30,z:8});
 assert.equal(E.useAbility(g),'volt');
 assert.equal(g.liveGrid.sectors.west.dark,true,'breaker tripped from range');
 assert.equal(g.char.ability.cooldownLeft,30);
 assert.equal(E.useAbility(g),false,'cooldown blocks');
 const g2=fighting(E.createGame({runMode:'frontline',seed:44,duelCharacter:'volt'}));
 g2.phase='active';
 Object.assign(g2.player,{x:0,z:34});
 assert.equal(E.useAbility(g2),'volt','floor zone from range in Frontline too');
 assert.equal(g2.liveGrid.floor.phase,'warning','floor zone triggered');
 // No target in 15 m: press is free, no cooldown spent.
 const g3=fighting(E.createGame({runMode:'frontline',seed:44,duelCharacter:'volt'}));
 g3.liveGrid.sectors.west.dark=true;g3.liveGrid.sectors.centre.dark=true;g3.liveGrid.sectors.east.dark=true;
 g3.liveGrid.floor.phase='live';
 Object.assign(g3.player,{x:0,z:0});
 assert.equal(E.useAbility(g3),false);
 assert.equal(g3.char.ability.cooldownLeft,0,'free press');
});

test('player kits beyond Duel: HUSH no smoke ever, VOLT heal cap, BRICK slow',()=>{
 const hush=fighting(E.createGame({runMode:'frontline',seed:3,duelCharacter:'hush'}));
 assert.equal(hush.player.smokes,0);
 hush.phase='active';
 assert.equal(E.throwSmoke(hush),false,'no smoke to throw');
 assert.equal(E.useAbility(hush),'silent');
 assert.equal(hush.char.ability.silentLeft,4);
 assert.equal(hush.char.ability.cooldownLeft,20);
 const volt=fighting(E.createGame({runMode:'frontline',seed:3,duelCharacter:'volt'}));
 volt.player.hp=70;volt.player.medkits=2;
 assert.equal(E.heal(volt),true);
 for(let i=0;i<200&&volt.player.healing;i++)E.step(volt,{},1/60);
 assert.equal(volt.player.hp,80,'medkit stops at VOLT 80 HP cap');
 volt.player.hp=80;
 assert.equal(E.heal(volt),false,'full at 80');
 // BRICK sprint is 90% of Operator beyond Duel too.
 const sprint=id=>{
  const g=fighting(E.createGame({runMode:'frontline',seed:3,duelCharacter:id}));
  g.phase='active';g.enemies=[];
  Object.assign(g.player,{x:0,z:20,yaw:0});
  const z0=g.player.z;
  for(let i=0;i<60;i++)E.step(g,{forward:1,sprint:true},1/60);
  return z0-g.player.z;
 };
 const ratio=sprint('brick')/sprint('operator');
 assert.ok(Math.abs(ratio-.9)<.03,`brick/operator sprint ${ratio}`);
});

test('WREN ping in squad modes: marks in range, misses silent HUSH, cost paid',()=>{
 const g=fighting(E.createGame({runMode:'frontline',seed:5,duelCharacter:'wren'}));
 g.phase='active';
 const [a,b,c]=g.enemies;
 Object.assign(g.player,{x:0,z:10});
 Object.assign(a,{x:0,z:-5});                 // 15 m: found
 Object.assign(b,{x:0,z:-30});                // 40 m: not found
 Object.assign(c,{x:3,z:0});                  // in range but silent HUSH
 c.character='hush';c.ability=createAbilityState('hush');c.ability.silentLeft=3;
 for(const e of g.enemies){e.lastSeen=null;e.contactAge=99;}
 assert.equal(E.useAbility(g),'ping');
 assert.equal(g.char.reveals.length,1,'only the in-range, non-silent enemy is marked');
 assert.deepEqual({x:g.char.reveals[0].x,z:g.char.reveals[0].z},{x:0,z:-5});
 assert.equal(g.char.ability.cooldownLeft,25,'same 25s cooldown');
 assert.equal(E.useAbility(g),false,'cooldown blocks re-ping');
 for(const e of g.enemies)assert.deepEqual(e.lastSeen,{x:0,z:10},
  'every living enemy learns the pinger snapshot');
 const ev=g.events.find(x=>x.type==='abilityPing');
 assert.equal(ev.found,true);assert.equal(ev.count,1);
 g.char.reveals[0].left=.01;E.step(g,{},1/30);
 assert.equal(g.char.reveals.length,0,'markers expire after 2s');
});

test('AI WREN pings on lost contact, reveals itself, same cooldown',()=>{
 const g=fighting(E.createGame({runMode:'frontline',seed:8,duelCharacter:'operator'}));
 const e=g.enemies[0];
 e.character='wren';e.ability=createAbilityState('wren');
 Object.assign(e,{x:-20,z:-20,lastSeen:null,contactAge:99,alert:0,spawnedAt:g.time-10,abilityAt:0});
 Object.assign(g.player,{x:26,z:26});
 for(const other of g.enemies.slice(1))other.hp=0;
 for(let i=0;i<120&&!g.events.some(x=>x.type==='abilityPing');i++)E.step(g,{},1/60);
 const ev=g.events.find(x=>x.type==='abilityPing');
 assert.ok(ev&&ev.by==='ai','AI pinged while searching');
 assert.ok(g.char.reveals.length,'pinger marked on player radar');
 assert.ok(e.ability.cooldownLeft>20,'same 25s cooldown');
});

test('AI BRICK shield in squad modes blocks player fire from the front',()=>{
 const g=fighting(E.createGame({runMode:'frontline',seed:6,duelCharacter:'operator'}));
 const e=g.enemies[0];
 e.character='brick';e.ability=createAbilityState('brick');
 e.hp=e.maxHp*.5;e.spawnedAt=g.time-10;e.abilityAt=0;
 Object.assign(g.player,{x:8,z:10,yaw:0,pitch:0});
 Object.assign(e,{x:8,z:2,yaw:Math.PI,alert:1,lastSeen:{x:8,z:10},contactAge:0});
 for(const other of g.enemies.slice(1))other.hp=0;
 for(let i=0;i<120&&e.ability.shieldHp<=0;i++)E.step(g,{},1/60);
 assert.equal(e.ability.shieldHp,300,'AI raised the shield when hurt and seen');
 assert.ok(e.ability.cooldownLeft>30,'same 35s cooldown');
 const hit=E.traceShot(g,E.eye(g.player),E.direction(0,0));
 assert.equal(hit.shield,e,'player trace meets the shield plane');
});

test('AI VOLT remote-triggers Substation grid in Frontline',()=>{
 const g=fighting(E.createGame({runMode:'frontline',seed:9,duelCharacter:'operator'}));
 const e=g.enemies[0];
 e.character='volt';e.ability=createAbilityState('volt');
 // Near the west breaker, known approach 14 m away, player unseen.
 Object.assign(e,{x:-30,z:8,yaw:Math.PI,state:'flanking',alert:.6,
  lastSeen:{x:-16,z:8},contactAge:3,spawnedAt:g.time-10,abilityAt:0});
 Object.assign(g.player,{x:30,z:34});
 for(const other of g.enemies.slice(1))other.hp=0;
 for(let i=0;i<120&&g.liveGrid.sectors.west.dark!==true;i++)E.step(g,{},1/60);
 assert.equal(g.liveGrid.sectors.west.dark,true,'AI VOLT tripped the west breaker remotely');
 assert.ok(g.events.some(x=>x.type==='abilityVolt'&&x.by==='ai'));
 assert.ok(e.ability.cooldownLeft>25,'same 30s cooldown');
});

test('VOLT trap in squad modes triggers on the opposing side only',()=>{
 const g=fighting(E.createGame({runMode:'frontline',seed:7,duelCharacter:'volt'}));
 g.liveGrid=null; // off Substation: trap instead of remote
 Object.assign(g.player,{x:0,z:10,yaw:0});
 assert.equal(E.useAbility(g),'volt');
 assert.equal(g.traps.length,1);
 const e=g.enemies[0],hp0=e.hp;
 Object.assign(g.player,{x:g.traps[0].x,z:g.traps[0].z,y:g.traps[0].y});
 E.step(g,{},1/30);
 assert.equal(g.traps.length,1,'own trap does not trigger on VOLT');
 Object.assign(e,{x:g.traps[0].x,z:g.traps[0].z,y:g.traps[0].y,character:'operator'});
 E.step(g,{},1/30);
 assert.equal(g.traps.length,0,'enemy stepping on it triggers it');
 assert.ok(Math.abs(e.hp-(hp0-25))<.01,'25 trap damage');
 assert.ok(e.slowLeft>0,'slow applied');
});

test('frontline chain keeps the locked pick on the next mission',()=>{
 const g=fighting(E.createGame({runMode:'frontline',seed:4,duelCharacter:'volt'}));
 g.char.ability.cooldownLeft=12;
 g.phase='missionComplete';
 assert.equal(E.advanceMission(g),true);
 assert.equal(g.char.id,'volt','same character next mission');
 assert.equal(g.player.hp,80,'fresh 80 HP');
 assert.equal(g.char.ability.cooldownLeft,0,'ability refreshed per mission');
});

test('lobby pick wiring: podium GLB/art always visible, pick applies Duel/Endless, shared save',()=>{
 const html=read('dist/index.html'),lobby=read('dist/lobby.js'),game=read('dist/game.js');
 assert.match(html,/id="lobby-characters"/);
 assert.match(html,/id="lobby-character-art"/,'character artwork behind the GLB podium');
 assert.doesNotMatch(html,/lobby-character-canvas/,'procedural showcase canvas removed');
 assert.match(html,/lobby-3d\.js\?v=/,'GLB podium script wired');
 assert.match(lobby,/charWrap\.hidden=false/,
  'characters visible in the lobby in every mode');
 assert.match(game,/Your character shows in every mode/,
  'detail line states where the pick applies');
 assert.match(game,/buildCharacterCards\(lobbyCharacters,\{compact:true/,
  'lobby reuses the Duel character cards');
 assert.match(game,/settings\.duelCharacter=id;saveSettings\(\);renderMenu\(\)/,
  'pick remembered in the existing settings field, no new save key');
 assert.match(game,/duelCharacter:settings\.duelCharacter/,
  'remembered pick passed at run start');
 assert.match(game,/touchDash\.hidden=inDuel\|\|!!charAbility/,
  'phone ability button reuses the dash slot, no overlap');
});

test('picked character model shows in every mode, abilities stay gated',()=>{
 for(const opts of [{runMode:'campaign'},{runMode:'story'},{runMode:'frontline'},{runMode:'frontline',daily:true},{runMode:'frontline',wave:true}]){
  const g=E.createGame({seed:7,duelCharacter:'brick',...opts});
  assert.equal(g.player.modelCharacter,'brick',JSON.stringify(opts)+' shows BRICK body');
 }
 const missions=E.createGame({seed:7,runMode:'campaign',duelCharacter:'hush'});
 assert.equal(missions.player.modelCharacter,'hush');
 assert.equal(missions.player.character,'operator','Missions ability/HP still Operator');
 assert.equal(missions.player.maxHp,100);
 assert.equal(missions.char,undefined,'no ability state in Missions');
 const classic=E.createGame({seed:7,runMode:'frontline',duelCharacter:'brick',classic:true});
 assert.equal(classic.player.modelCharacter,'operator','Classic mode is all-Operator');
});
