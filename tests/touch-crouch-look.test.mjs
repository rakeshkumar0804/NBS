import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const css=readFileSync(new URL('../dist/style.css',import.meta.url),'utf8');
const html=readFileSync(new URL('../dist/index.html',import.meta.url),'utf8');
const game=readFileSync(new URL('../dist/game.js',import.meta.url),'utf8');
const touchBlock=css.slice(css.indexOf('/* Touch/phone HUD'));

function fakeEl(){
  const handlers={};const classes=new Set();
  return{handlers,style:{},hidden:false,attrs:{},
    classList:{toggle:(c,on)=>on?classes.add(c):classes.delete(c),remove:c=>classes.delete(c),contains:c=>classes.has(c)},
    setAttribute(k,v){this.attrs[k]=v;},
    addEventListener(type,fn){(handlers[type]??=[]).push(fn);},
    getBoundingClientRect:()=>({left:16,top:268,width:106,height:106}),
    fire(type,touches){const e={preventDefault(){},stopPropagation(){},changedTouches:touches};for(const fn of handlers[type]||[])fn(e);}
  };
}
const T=(identifier,x,y)=>({identifier,clientX:x,clientY:y});

test('crouch button toggles, shows state, feeds engine input, resets clean',async()=>{
  const els={};for(const id of['touch-hud','touch-stick','touch-knob','touch-look','touch-fire','touch-interact','touch-ads','touch-sprint','touch-crouch','touch-reload','touch-jump','touch-heal','touch-smoke','touch-frag','touch-molotov','touch-dash','touch-weapon','touch-pause'])els[id]=fakeEl();
  globalThis.document={getElementById:id=>els[id]||null,body:{classList:{toggle(){}}}};
  const {createTouchControls}=await import('../dist/touch.js');
  const calls={look:[],shoot:[],aim:[]};
  const touch=createTouchControls({onLook:(dx,dy)=>calls.look.push([dx,dy]),onShoot:v=>calls.shoot.push(v),onAim:v=>calls.aim.push(v),
    onReload(){},onJump(){},onHeal(){},onSmoke(){},onFrag(){},onMolotov(){},onDash(){},onSwitchWeapon(){},onPause(){}});
  assert.match(html,/id="touch-crouch"[^>]*aria-pressed="false"[^>]*>CRCH</);
  assert.match(game,/crouch:keys\.has\(bind\('crouch'\)\)\|\|keys\.has\('ControlLeft'\)\|\|touch\.state\.crouch/);
  // toggle on/off with visual + aria state
  els['touch-crouch'].fire('touchstart',[T(9,150,200)]);
  assert.equal(touch.state.crouch,true);
  assert.ok(els['touch-crouch'].classList.contains('active'));
  assert.equal(els['touch-crouch'].attrs['aria-pressed'],'true');
  els['touch-crouch'].fire('touchend',[T(9,150,200)]);
  assert.equal(touch.state.crouch,true,'toggle: releasing finger keeps crouch');
  els['touch-crouch'].fire('touchstart',[T(9,150,200)]);
  assert.equal(touch.state.crouch,false);
  assert.ok(!els['touch-crouch'].classList.contains('active'));
  // multi-touch: joystick (id1) + look drag right half (id2) + fire (id3) at once
  els['touch-crouch'].fire('touchend',[T(9,150,200)]);els['touch-crouch'].fire('touchstart',[T(9,150,200)]); // crouch on again
  els['touch-stick'].fire('touchstart',[T(1,69,290)]);    // push stick up = forward
  els['touch-look'].fire('touchstart',[T(2,600,180)]);
  els['touch-fire'].fire('touchstart',[T(3,780,330)]);
  els['touch-look'].fire('touchmove',[T(2,650,170),T(3,780,330),T(1,69,290)]);
  els['touch-stick'].fire('touchmove',[T(1,90,285)]);
  assert.deepEqual(calls.look,[[50,-10]],'look drag reports delta, other fingers ignored');
  assert.deepEqual(calls.shoot,[true]);
  assert.ok(touch.state.forward>0&&touch.state.strafe>0,'joystick live during look+fire');
  assert.equal(touch.state.crouch,true,'crouch holds through move/fire/look');
  // ending look finger does not kill stick or fire
  els['touch-look'].fire('touchend',[T(2,650,170)]);
  els['touch-look'].fire('touchmove',[T(2,700,170)]);
  assert.equal(calls.look.length,1);
  assert.equal(touch.state.shoot,true);
  // reset (pause/end) clears every toggle so nothing sticks
  touch.reset();
  assert.equal(touch.state.crouch,false);assert.equal(touch.state.shoot,false);
  assert.ok(!els['touch-crouch'].classList.contains('active'));
  assert.equal(els['touch-crouch'].attrs['aria-pressed'],'false');
});
test('look drag is right half, buttons stay on top, sensitivity scoped',()=>{
  assert.match(touchBlock,/body\.touch-active #touch-look\{top:110px;left:50%\}/);
  // buttons are later in DOM than look layer and take pointer events; actions wrapper does not block drag
  assert.ok(html.indexOf('id="touch-look"')<html.indexOf('class="touch-actions"'));
  assert.match(touchBlock,/body\.touch-active #touch-hud \.touch-actions\{position:absolute;inset:0;pointer-events:none\}/);
  assert.match(touchBlock,/body\.touch-active \.touch-btn\{position:absolute;pointer-events:auto/);
  // 100px drag = 0.35 rad at sensitivity 1, calmer while aiming/scoped
  assert.match(game,/onLook:\(dx,dy\)=>\{[^}]*const scale=\.0035\*settings\.sensitivity\*zoomFactor/);
  assert.match(game,/aimHeld&&game\.player\.weapon==='marksman'\?Math\.min\(\.64,1\.2\/scopeZoom\)/);
  // crouch geometry scoped to touch only
  assert.match(touchBlock,/body\.touch-active #touch-crouch\{left:calc\(134px \+ env\(safe-area-inset-left\)\);bottom:calc\(124px \+ env\(safe-area-inset-bottom\)\);width:46px;height:46px\}/);
});
