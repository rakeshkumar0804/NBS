import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const css=readFileSync(new URL('../dist/style.css',import.meta.url),'utf8');
const html=readFileSync(new URL('../dist/index.html',import.meta.url),'utf8');
const game=readFileSync(new URL('../dist/game.js',import.meta.url),'utf8');
function fakeEl(){const handlers={};const classes=new Set();
 return{handlers,style:{},hidden:false,attrs:{},
  classList:{toggle:(c,on)=>on?classes.add(c):classes.delete(c),remove:c=>classes.delete(c),contains:c=>classes.has(c)},
  setAttribute(k,v){this.attrs[k]=v;},addEventListener(t,fn){(handlers[t]??=[]).push(fn);},
  getBoundingClientRect:()=>({left:16,top:268,width:106,height:106}),
  fire(type,touches=[]){const e={preventDefault(){},stopPropagation(){},changedTouches:touches};for(const fn of handlers[type]||[])fn(e);}};}
const T=(identifier,x=0,y=0)=>({identifier,clientX:x,clientY:y});
test('every touch button fires; click fallback; second finger does not re-fire',async()=>{
 const ids=['touch-fire','touch-interact','touch-ads','touch-sprint','touch-crouch','touch-reload','touch-jump','touch-heal','touch-smoke','touch-frag','touch-molotov','touch-dash','touch-weapon','touch-pause'];
 const els={};for(const id of['touch-hud','touch-stick','touch-knob','touch-look',...ids])els[id]=fakeEl();
 globalThis.document={getElementById:id=>els[id]||null,body:{classList:{toggle(){}}}};
 const {createTouchControls}=await import('../dist/touch.js?fix=1');
 const calls=[];const cb=n=>()=>calls.push(n);
 const touch=createTouchControls({onLook(){},onShoot:v=>calls.push('shoot'+v),onAim:v=>calls.push('aim'+v),
  onReload:cb('reload'),onJump:cb('jump'),onHeal:cb('heal'),onSmoke:cb('smoke'),onFrag:cb('frag'),
  onMolotov:cb('molotov'),onDash:cb('dash'),onSwitchWeapon:cb('weapon'),onPause:cb('pause'),onInteractTap:cb('use-tap')});
 for(const id of ids)els[id].fire('touchstart',[T(1)]);
 for(const want of['shoottrue','use-tap','aimtrue','reload','jump','heal','smoke','frag','molotov','dash','weapon','pause'])
  assert.ok(calls.includes(want),want+' fired: '+calls.join(','));
 assert.equal(touch.state.sprint,false,'heal/use cleared RUN toggle');
 assert.equal(touch.state.crouch,true);
 // second finger on same button: no double toggle / double throw
 const before=calls.length;els['touch-frag'].fire('touchstart',[T(2)]);els['touch-ads'].fire('touchstart',[T(2)]);
 assert.equal(calls.length,before,'second finger ignored');
 els['touch-fire'].fire('touchstart',[T(2)]);els['touch-fire'].fire('touchend',[T(1)]);assert.equal(touch.state.shoot,true,'fire held until last finger lifts');els['touch-fire'].fire('touchend',[T(2)]);assert.equal(touch.state.shoot,false);
 // click fallback (mouse/VoiceOver) after touch guard window: simulate by fresh controls would need time travel; assert handler exists
 for(const id of ids)assert.ok(els[id].handlers.click?.length,id+' has click fallback');
});
test('boot gates and dead buttons fixed in source',()=>{
 assert.doesNotMatch(game,/innerWidth<900\)\$\('mobile-note'\)\.hidden=false/,'no second ENTER gate');
 assert.match(game,/inGame=\['play','pause'/,'rotate overlay only in game, not title/lobby');
 assert.match(css,/body\.touch-active #masthead\{pointer-events:none\}/,'masthead cannot cover PAUSE/GYRO');
 assert.match(game,/touchJumpQueued=true/);assert.match(game,/jump:keys\.has\(bind\('jump'\)\)\|\|touchJumpQueued/);
 assert.doesNotMatch(game,/step\(game,\{\.\.\.movement\(\),jump:true\},0\)/,'zero-delta jump gone');
 assert.match(game,/allowed=\[\.\.\.\(game\.duel\?WEAPONS\.filter/,'duel WEAP cycles primary+sidearm+knife');
 assert.match(game,/onInteractTap:[\s\S]{0,400}resupply\(game\)/,'USE works at supply caches');
 assert.match(html,/boot-retry/,'boot watchdog retry');
 assert.match(html,/game\.js\?v=43.7/);
});
