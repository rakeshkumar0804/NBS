import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {CHARACTERS,CHARACTER_IDS,cleanCharacter,randomCharacter,createAbilityState,
 abilityReady,isSilent,tickAbility,tryUseAbility,pingReveal,hearingWithAbility,
 kitForCharacter,aiAbilityDecision} from '../dist/characters.js';
import {DEFAULT_BINDS,BIND_LABELS,cleanBinds,keyCode} from '../dist/input.js';

// Engine integration runs on the real Duel map: world.js resolves the map
// from the URL at import time (duel.js reaches it via operations.js), so
// set the location before importing either.
globalThis.location={search:'?map=duel'};
const E=await import('../dist/engine.js');
const {DUEL_KIT,createDuel}=await import('../dist/duel.js');
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');

test('characters: Operator default, WREN ping 20m/2s/25s, HUSH silent 4s/20s',()=>{
 assert.deepEqual([...CHARACTER_IDS],['operator','wren','hush']);
 assert.equal(cleanCharacter(undefined),'operator');
 assert.equal(cleanCharacter('volt'),'operator','VOLT is not in step 3');
 assert.equal(CHARACTERS.operator.ability,null);
 assert.equal(CHARACTERS.wren.pingRange,20);
 assert.equal(CHARACTERS.wren.revealSeconds,2);
 assert.equal(CHARACTERS.wren.cooldown,25);
 assert.equal(CHARACTERS.hush.silentSeconds,4);
 assert.equal(CHARACTERS.hush.cooldown,20);
 // AI draw covers all three, uniform thirds
 assert.equal(randomCharacter(0),'operator');
 assert.equal(randomCharacter(.34),'wren');
 assert.equal(randomCharacter(.67),'hush');
 assert.equal(randomCharacter(.999),'hush');
});

test('cooldowns: Operator never fires, WREN 25s, HUSH silent 4s inside 20s',()=>{
 const op=createAbilityState('operator');
 assert.equal(abilityReady(op),false);
 assert.equal(tryUseAbility(op),null);
 assert.equal(op.cooldownLeft,0);
 const w=createAbilityState('wren');
 assert.equal(tryUseAbility(w),'ping');
 assert.equal(w.cooldownLeft,25);
 assert.equal(tryUseAbility(w),null,'cooldown blocks re-ping');
 tickAbility(w,24.9);assert.equal(abilityReady(w),false);
 tickAbility(w,.2);assert.equal(abilityReady(w),true);
 const h=createAbilityState('hush');
 assert.equal(tryUseAbility(h),'silent');
 assert.equal(h.silentLeft,4);assert.equal(h.cooldownLeft,20);
 assert.equal(isSilent(h),true);
 tickAbility(h,4.01);
 assert.equal(isSilent(h),false,'silent steps end at 4s');
 assert.equal(abilityReady(h),false,'cooldown still running');
 tickAbility(h,16);assert.equal(abilityReady(h),true);
});

test('ping: 20m edge, silent HUSH missed, snapshot does not track',()=>{
 const from={x:0,z:0};
 assert.equal(pingReveal(from,[{x:20,z:0}]).length,1,'exactly 20m is found');
 assert.equal(pingReveal(from,[{x:20.01,z:0}]).length,0,'past 20m is safe');
 assert.equal(pingReveal(from,[{x:12,z:16}]).length,1,'diagonal 20m found');
 assert.equal(pingReveal(from,[{x:5,z:0,silent:true}]).length,0,'active silent steps beat the ping');
 assert.equal(pingReveal(from,[{x:5,z:0,silent:false}]).length,1);
 const target={x:10,z:0},found=pingReveal(from,[target])[0];
 target.x=99;
 assert.equal(found.x,10,'marker is the ping-moment snapshot');
});

test('silent steps: footstep hearing radius is 0, landing included',()=>{
 const h=createAbilityState('hush');tryUseAbility(h);
 assert.equal(hearingWithAbility(15,h),0);
 assert.equal(hearingWithAbility(15,createAbilityState('wren')),15);
 assert.equal(E.footstepHearing({speed:9.6,silent:true}),0,'sprint is silent');
 assert.equal(E.footstepHearing({speed:0,landNoise:.6,silent:true}),0,'landing is silent');
 assert.equal(E.footstepHearing({speed:9.6}),15,'normal sprint still heard at 15m');
 assert.equal(E.footstepHearing({speed:6.9}),10,'normal walk still heard at 10m');
});

test('kit cost: HUSH carries no smoke, others keep the duel kit',()=>{
 assert.deepEqual(kitForCharacter(DUEL_KIT,'hush'),{frag:1,smoke:0,molotov:1});
 assert.deepEqual(kitForCharacter(DUEL_KIT,'wren'),{frag:1,smoke:1,molotov:1});
 assert.deepEqual(kitForCharacter(DUEL_KIT,'operator'),{frag:1,smoke:1,molotov:1});
 assert.deepEqual({...DUEL_KIT},{frag:1,smoke:1,molotov:1},'base kit untouched');
});

test('AI ability decision: knowledge-limited, no omniscient timing',()=>{
 const base={ready:true,canSee:false,contactAge:99,roundTime:10,mode:'search',lastSeenDistance:null,zoneOpen:false};
 assert.equal(aiAbilityDecision({...base,character:'operator'}),null);
 assert.equal(aiAbilityDecision({...base,character:'wren',ready:false}),null,'cooldown respected');
 assert.equal(aiAbilityDecision({...base,character:'wren',canSee:true}),null,'no ping while looking at the player');
 assert.equal(aiAbilityDecision({...base,character:'wren',roundTime:3}),null,'no spawn-instant ping');
 assert.equal(aiAbilityDecision({...base,character:'wren',contactAge:2,lastSeenDistance:12}),null,'fresh contact: hunt, do not ping');
 assert.equal(aiAbilityDecision({...base,character:'wren',contactAge:6,lastSeenDistance:12}),'ping','lost contact: ping');
 assert.equal(aiAbilityDecision({...base,character:'wren'}),'ping','never found the player, searching: ping');
 assert.equal(aiAbilityDecision({...base,character:'hush'}),null,'no knowledge, no silent approach');
 assert.equal(aiAbilityDecision({...base,character:'hush',contactAge:3,mode:'flank',lastSeenDistance:12}),'silent');
 assert.equal(aiAbilityDecision({...base,character:'hush',contactAge:3,mode:'cover',lastSeenDistance:30}),null,'too far to spend it');
 assert.equal(aiAbilityDecision({...base,character:'hush',contactAge:20,mode:'flank',lastSeenDistance:12}),null,'stale knowledge does not count');
 assert.equal(aiAbilityDecision({...base,character:'hush',canSee:true,contactAge:0,mode:'flank',lastSeenDistance:12}),null,'already seen: pointless');
 assert.equal(aiAbilityDecision({...base,character:'hush',mode:'zone',zoneOpen:true}),'silent','zone push is public knowledge');
});

test('ability bind: P by default, free of conflicts, rebindable',()=>{
 assert.equal(DEFAULT_BINDS.ability,'KeyP');
 assert.equal(BIND_LABELS.ability,'Character ability (Duel)');
 const codes=Object.values(DEFAULT_BINDS);
 assert.equal(new Set(codes).size,codes.length,'no default bind collisions (Z stays shoulder)');
 assert.equal(DEFAULT_BINDS.shoulder,'KeyZ');
 assert.equal(keyCode({code:'KeyP',key:'p'}),'KeyP');
 assert.equal(cleanBinds({ability:'KeyO'}).ability,'KeyO','saved rebind survives');
 assert.equal(cleanBinds({}).ability,'KeyP','old saves gain the default');
});

function duelGame(character,aiCharacter){
 const g=E.createGame({runMode:'duel',weapon:'rifle',duelCharacter:character,seed:7});
 assert.equal(g.duel.state,'kit');
 if(aiCharacter)g.duel.aiCharacter=aiCharacter;
 return g;
}
function fight(g){
 assert.equal(E.chooseDuelPrimary(g,'rifle'),true);
 for(let i=0;i<200&&g.duel.state==='countdown';i++)E.step(g,{},1/60);
 assert.equal(g.duel.state,'fighting');
 g.events.length=0;
 return g.enemies[0];
}

test('duel flow: pick before match, lock at round 1, AI has its own character',()=>{
 const g=duelGame('operator','hush');
 assert.equal(g.duel.character,'operator','default remembered pick applied');
 assert.equal(g.player.smokes,1);
 assert.equal(E.chooseDuelCharacter(g,'hush'),true);
 assert.equal(g.duel.character,'hush');
 assert.equal(g.duel.aiCharacter,'hush','changing your pick does not move the AI draw');
 assert.equal(g.player.smokes,0,'HUSH player kit has no smoke');
 assert.equal(E.chooseDuelCharacter(g,'wren'),true);
 assert.equal(g.player.smokes,1);
 const e=fight(g);
 assert.equal(g.duel.characterLocked,true);
 assert.equal(E.chooseDuelCharacter(g,'hush'),false,'locked for the match');
 assert.equal(e.character,'hush');
 assert.equal(e.kit.smoke,0,'HUSH AI kit has no smoke either');
 assert.equal(e.kit.frag,1);assert.equal(e.kit.molotov,1);
});

test('AI character draw: random among the three, same numbers as the player',()=>{
 const seen=new Set();
 for(let seed=1;seed<=60;seed++){
  const g=E.createGame({runMode:'duel',weapon:'rifle',seed});
  seen.add(g.duel.aiCharacter);
  assert.ok(CHARACTER_IDS.includes(g.duel.aiCharacter));
 }
 assert.deepEqual([...seen].sort(),['hush','operator','wren'],'all three can be drawn');
 const d=createDuel('rifle','wren');
 assert.equal(d.aiCharacter,'wren','pure default mirrors for unit use');
});

test('WREN ping: found inside 20m, cost paid, cooldown blocks, marker expires',()=>{
 const g=duelGame('wren','operator'),e=fight(g);
 Object.assign(g.player,{x:0,z:10});Object.assign(e,{x:0,z:-5,lastSeen:null,contactAge:99,alert:0});
 assert.equal(E.useAbility(g),'ping');
 assert.deepEqual({x:g.duel.reveal.x,z:g.duel.reveal.z},{x:0,z:-5});
 assert.equal(g.duel.reveal.left,2);
 assert.deepEqual(e.lastSeen,{x:0,z:10},'AI learns the pinger position at the ping moment');
 assert.equal(e.contactAge,0);
 const ev=g.events.find(x=>x.type==='abilityPing');
 assert.equal(ev.by,'you');assert.equal(ev.found,true);
 assert.equal(E.useAbility(g),false,'25s cooldown');
 Object.assign(e,{x:20,z:20});
 assert.deepEqual({x:g.duel.reveal.x,z:g.duel.reveal.z},{x:0,z:-5},'marker does not track movement');
 g.duel.reveal.left=.01;E.step(g,{},1/30);
 assert.equal(g.duel.reveal,null,'marker gone after 2s');
});

test('WREN ping: out of range finds nothing but still reveals the pinger',()=>{
 const g=duelGame('wren','operator'),e=fight(g);
 Object.assign(g.player,{x:0,z:26});Object.assign(e,{x:0,z:-26,lastSeen:null,contactAge:99});
 assert.equal(E.useAbility(g),'ping');
 assert.equal(g.duel.reveal,null,'52m apart: no contact');
 assert.deepEqual(e.lastSeen,{x:0,z:26},'the cost is paid anyway');
 assert.equal(g.events.find(x=>x.type==='abilityPing').found,false);
});

test('WREN ping misses a HUSH AI with silent steps active',()=>{
 const g=duelGame('wren','hush'),e=fight(g);
 Object.assign(g.player,{x:0,z:5});Object.assign(e,{x:0,z:-5});
 e.ability.silentLeft=3;
 assert.equal(E.useAbility(g),'ping');
 assert.equal(g.duel.reveal,null,'silent HUSH is not marked');
 assert.equal(g.events.find(x=>x.type==='abilityPing').found,false);
});

test('HUSH player: silent steps, no smoke to throw, steps make no AI hearing',()=>{
 const g=duelGame('hush','operator'),e=fight(g);
 assert.equal(g.player.smokes,0);
 assert.equal(E.throwSmoke(g),false,'no smoke grenade as HUSH');
 assert.equal(E.useAbility(g),'silent');
 assert.equal(g.duel.ability.silentLeft,4);
 assert.equal(g.duel.ability.cooldownLeft,20);
 // Sprinting 8m behind the AI: normally heard at 15m, silent now.
 Object.assign(g.player,{x:e.x,z:e.z+8,vx:0,vz:-9.6,sprinting:true});
 Object.assign(e,{lastSeen:null,contactAge:99,alert:0,yaw:Math.PI});
 for(let i=0;i<30;i++)E.step(g,{forward:0},1/60);
 assert.equal(e.hearRadius,0,'hearing radius zero while silent');
});

test('Operator: no ability in duel, kit unchanged',()=>{
 const g=duelGame('operator','wren'),e=fight(g);
 assert.equal(g.player.smokes,1);
 assert.equal(E.useAbility(g),false);
 assert.equal(g.duel.ability.cooldownLeft,0);
 assert.equal(g.events.some(x=>x.type==='abilityPing'||x.type==='abilitySilent'),false);
 assert.equal(e.character,'wren');
});

test('AI WREN pings on lost contact and reveals itself to the player',()=>{
 const g=duelGame('operator','wren'),e=fight(g);
 // Player hidden far away, AI has no contact and the round clock is past 6s.
 Object.assign(g.player,{x:26,z:26});Object.assign(e,{x:-20,z:-20,lastSeen:null,contactAge:99,alert:0});
 g.duel.timer=7;e.brain.decideAt=0;e.utilityAt=999;
 for(let i=0;i<90&&!g.events.some(x=>x.type==='abilityPing');i++)E.step(g,{},1/60);
 const ev=g.events.find(x=>x.type==='abilityPing');
 assert.ok(ev,'AI pinged while searching');
 assert.equal(ev.by,'ai');
 assert.ok(g.duel.reveal,'AI position marked for the player');
 assert.equal(e.ability.cooldownLeft>20,true,'same 25s cooldown');
});

test('AI HUSH goes silent closing on a known position, steps unheard',()=>{
 const g=duelGame('operator','hush'),e=fight(g);
 Object.assign(g.player,{x:0,z:14});
 Object.assign(e,{x:0,z:0,lastSeen:{x:0,z:14},contactAge:3,alert:.6});
 g.duel.timer=8;e.brain.decideAt=0;e.utilityAt=999;
 for(let i=0;i<90&&e.ability.silentLeft<=0;i++)E.step(g,{},1/60);
 assert.ok(e.ability.silentLeft>0,'AI activated silent steps');
 assert.ok(e.ability.cooldownLeft>15,'same 20s cooldown');
 assert.equal(g.events.some(x=>x.type==='enemyStep'&&e.ability.silentLeft>0),false);
});

test('story and other modes untouched: no character state outside Duel',()=>{
 const g=E.createGame({practice:true});
 assert.equal(g.duel,undefined);
 assert.equal(E.useAbility(g),false,'no ability outside Duel');
 assert.equal(E.chooseDuelCharacter(g,'wren'),false);
 for(const f of ['dist/story.js','dist/frontline.js','dist/training.js','dist/combat-training.js'])
  assert.ok(!read(f).includes('characters.js'),f+' does not import characters');
});

test('HUD wiring: cards, ability panel, touch button ring, radar marker',()=>{
 const html=read('dist/index.html'),css=read('dist/style.css'),game=read('dist/game.js'),
  ui=read('dist/duel-ui.js'),touch=read('dist/touch.js');
 assert.match(html,/id="duel-characters"/);
 assert.match(html,/id="touch-ability"[^>]*hidden/);
 assert.match(html,/id="ability-key"/);assert.match(html,/id="ability-name"/);
 assert.match(html,/P · ABILITY/);
 assert.match(ui,/CHARACTER_IDS\.map/,'cards built from character data');
 assert.match(ui,/b\.disabled=!!d\.characterLocked/,'cards lock for the match');
 assert.match(game,/onChooseCharacter:id=>\{if\(chooseDuelCharacter\(game,id\)\)\{settings\.duelCharacter=id;saveSettings\(\);/,'pick remembered');
 assert.match(game,/duelCharacter:settings\.duelCharacter/,'remembered pick passed at start');
 assert.match(game,/code===bind\('ability'\)/,'P key wired through binds');
 assert.match(game,/onAbility:\(\)=>\{if\(mode==='play'/,'touch ability wired');
 assert.match(touch,/hold\('touch-ability',onAbility\)/);
 assert.match(game,/game\.duel\?\.reveal/,'radar ping marker drawn');
 assert.match(game,/touchAbility\.style\.setProperty\('--cd'/,'cooldown ring fraction fed');
 assert.match(css,/body\.touch-active #touch-ability\{[^}]*conic-gradient\(rgba\(168,213,138,\.55\) calc\(var\(--cd,1\)\*1turn\)/,'cooldown ring');
 // Touch ability occupies the dash slot exactly (dash is hidden in Duel),
 // so the phone geometry that already passes cannot gain an overlap.
 const geom=id=>css.match(new RegExp('body\\.touch-active #'+id+'\\{([^}]*)\\}'))[1];
 const slot=s=>s.match(/left:calc\((\d+)px[^}]*bottom:calc\((\d+)px[^}]*width:(\d+)px;height:(\d+)px/).slice(1).join('/');
 assert.equal(slot(geom('touch-ability')),slot(geom('touch-dash')),'ability reuses the dash slot');
 assert.match(game,/for\(const id of\['touch-dash','touch-heal'\]\)\{const b=\$\(id\);if\(b\)b\.hidden=inDuel;\}/,'dash hidden in duel');
 assert.match(game,/touchAbility\.hidden=!\s*\(inDuel&&duelChar\.ability\)/,'ability button only in duel with an ability');
});
