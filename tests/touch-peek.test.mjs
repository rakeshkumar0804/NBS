import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const html=readFileSync(new URL('../dist/index.html',import.meta.url),'utf8');
const game=readFileSync(new URL('../dist/game.js',import.meta.url),'utf8');
const readme=readFileSync(new URL('../README.md',import.meta.url),'utf8');
const site=readFileSync(new URL('../dist/site/index.html',import.meta.url),'utf8');
function fakeEl(){const handlers={};const classes=new Set();
 return{handlers,style:{},hidden:false,attrs:{},
  classList:{toggle:(c,on)=>on?classes.add(c):classes.delete(c),remove:c=>classes.delete(c),contains:c=>classes.has(c)},
  setAttribute(k,v){this.attrs[k]=v;},addEventListener(t,fn){(handlers[t]??=[]).push(fn);},
  getBoundingClientRect:()=>({left:16,top:268,width:106,height:106}),
  fire(type,touches=[]){const e={preventDefault(){},stopPropagation(){},changedTouches:touches};for(const fn of handlers[type]||[])fn(e);}};}
const T=(identifier,x=0,y=0)=>({identifier,clientX:x,clientY:y});
test('touch peek buttons hold/release like Q/E and reset cleanly',async()=>{
 const ids=['touch-peek-left','touch-peek-right'];
 const els={};for(const id of['touch-hud','touch-stick','touch-knob','touch-look',...ids])els[id]=fakeEl();
 globalThis.document={getElementById:id=>els[id]||null,body:{classList:{toggle(){}}}};
 const {createTouchControls}=await import('../dist/touch.js?peek=1');
 const events=[];
 const touch=createTouchControls({onLook(){},onShoot(){},onAim(){},onReload(){},onJump(){},onHeal(){},
  onSmoke(){},onFrag(){},onMolotov(){},onDash(){},onSwitchWeapon(){},onPause(){},onInteractTap(){},
  onGyro(){},onGyroMessage(){},onPeek:(side,phase)=>events.push(side+phase)});
 els['touch-peek-left'].fire('touchstart',[T(1)]);
 assert.equal(touch.state.peek,-1,'left held');
 els['touch-peek-right'].fire('touchstart',[T(2)]);
 assert.equal(touch.state.peek,1,'right takes over');
 els['touch-peek-left'].fire('touchend',[T(1)]);
 assert.equal(touch.state.peek,1,'releasing left does not cancel right');
 els['touch-peek-right'].fire('touchend',[T(2)]);
 assert.equal(touch.state.peek,0,'release centres');
 assert.deepEqual(events,['-1down','1down','-1up','1up']);
 for(const id of ids)assert.ok(els[id].handlers.click?.length,id+' click fallback');
 els['touch-peek-left'].fire('touchstart',[T(3)]);touch.reset();
 assert.equal(touch.state.peek,0,'reset centres peek');
});
test('peek buttons wired with toggle/hold parity and claims updated everywhere',()=>{
 assert.match(html,/id="touch-peek-left"[^>]*aria-label="Peek left">PEEK◀/);
 assert.match(html,/id="touch-peek-right"[^>]*aria-label="Peek right">PEEK▶/);
 assert.match(game,/onPeek:\(side,phase\)=>\{[^}]*peekMode==='toggle'&&phase==='down'\)peekToggle=peekToggle===side\?0:side/,'toggle tap = Q/E toggle');
 assert.match(game,/peekMode==='hold'\?[^,]*\|\|touch\.state\.peek:peekToggle/,'hold mode reads held touch side');
 assert.match(game,/touch\.state\.sprint\)peekToggle=0/,'touch sprint centres peek like Shift');
 assert.doesNotMatch(html+readme+site,/peek is keyboard-only/,'no stale keyboard-only claim');
});
