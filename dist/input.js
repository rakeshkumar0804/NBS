// Physical codes plus key-value fallback support different layouts and embedded browsers.
export const DEFAULT_BINDS=Object.freeze({reload:'KeyR',heal:'KeyH',smoke:'KeyG',frag:'KeyV',molotov:'KeyB',dash:'KeyX',interact:'KeyF',crouch:'KeyC',jump:'Space',sprint:'ShiftLeft',peekLeft:'KeyQ',peekRight:'KeyE',perspective:'KeyN',shoulder:'KeyZ',ability:'KeyP',melee:'KeyY'});
export const BIND_LABELS=Object.freeze({reload:'Reload',heal:'Use medkit',smoke:'Throw smoke',frag:'Throw frag',molotov:'Throw molotov',dash:'Tactical dash',interact:'Interact / Resupply',crouch:'Crouch',jump:'Jump',sprint:'Sprint',peekLeft:'Peek left',peekRight:'Peek right',perspective:'Toggle FPP / TPP',shoulder:'Swap shoulder',ability:'Character ability',melee:'Quick knife'});
export const formatBind=code=>!code?'—':code.startsWith('Key')?code.slice(3):code.startsWith('Digit')?code.slice(5):code==='Space'?'SPACE':code.replace(/Left$|Right$/,'').toUpperCase();
const KEY_CODES={F3:'F3','1':'Digit1','2':'Digit2','3':'Digit3','4':'Digit4','5':'Digit5','6':'Digit6','7':'Digit7',y:'KeyY',n:'KeyN',z:'KeyZ',p:'KeyP',w:'KeyW',a:'KeyA',s:'KeyS',d:'KeyD',q:'KeyQ',e:'KeyE',x:'KeyX',h:'KeyH',g:'KeyG',v:'KeyV',m:'KeyM',t:'KeyT',b:'KeyB',u:'KeyU',r:'KeyR',f:'KeyF',c:'KeyC',i:'KeyI',j:'KeyJ',k:'KeyK',l:'KeyL',' ':'Space',Spacebar:'Space',Shift:'ShiftLeft',Control:'ControlLeft',Escape:'Escape',Esc:'Escape',ArrowUp:'ArrowUp',ArrowDown:'ArrowDown',ArrowLeft:'ArrowLeft',ArrowRight:'ArrowRight'};
const GAME_CODES=new Set([...Object.values(KEY_CODES),'ShiftRight','ControlRight',...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').map(c=>'Key'+c)]);
export function keyCode(event){const code=event.code;if(GAME_CODES.has(code))return code;return KEY_CODES[event.key]||KEY_CODES[String(event.key||'').toLowerCase()]||null;}
export class MovementInput{
 constructor(now=()=>performance.now()){this.now=now;this.downKeys=new Map();this.taps=new Map();}
 down(event){const code=keyCode(event);if(!code)return null;if(!this.downKeys.has(code))this.downKeys.set(code,{started:this.now(),sampled:false});this.taps.delete(code);return code;}
 up(event){const code=keyCode(event);if(!code)return;const held=this.downKeys.get(code);this.downKeys.delete(code);if(held&&(!held.sampled||this.now()-held.started<45))this.taps.set(code,{until:held.started+45,pending:!held.sampled});}
 // A press that begins and ends between rendered frames must be sampled once,
 // even if a slow frame took longer than the minimum tap duration.
 has(code){const held=this.downKeys.get(code);if(held){held.sampled=true;return true;}const tap=this.taps.get(code);if(tap){const active=tap.pending||tap.until>this.now();tap.pending=false;if(active)return true;}this.taps.delete(code);return false;}
 clear(){this.downKeys.clear();this.taps.clear();}
 movement(){return{forward:Number(this.has('KeyW')||this.has('ArrowUp'))-Number(this.has('KeyS')||this.has('ArrowDown')),strafe:Number(this.has('KeyD')||this.has('ArrowRight'))-Number(this.has('KeyA')||this.has('ArrowLeft'))};}
}

// Reserved keys drive fixed systems (pause/map/HUD/weapons/movement/look);
// binding an action to one makes that action dead or double-fires, so the
// settings UI rejects them and saved dead binds fall back to defaults.
export const RESERVED_BIND_CODES=Object.freeze(new Set(['Escape','F3','KeyT','KeyM','KeyU','KeyW','KeyA','KeyS','KeyD','KeyI','KeyJ','KeyK','KeyL','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Digit1','Digit2','Digit3','Digit4','Digit5','Digit6','Digit7']));
export const isBindableCode=code=>typeof code==='string'&&code.length>0&&!RESERVED_BIND_CODES.has(code);
export function cleanBinds(raw){
 const binds={...DEFAULT_BINDS};
 if(raw&&typeof raw==='object')for(const action of Object.keys(DEFAULT_BINDS)){
  const code=raw[action];
  if(isBindableCode(code))binds[action]=code;
 }
 // Duplicates: first action (in DEFAULT_BINDS order) keeps the key, later
 // ones revert to their default unless that collides too.
 const seen=new Set();
 for(const action of Object.keys(DEFAULT_BINDS)){
  if(seen.has(binds[action]))binds[action]=isBindableCode(DEFAULT_BINDS[action])&&!seen.has(DEFAULT_BINDS[action])?DEFAULT_BINDS[action]:binds[action];
  seen.add(binds[action]);
 }
 return binds;
}

// ADS look sensitivity scales with the zoom actually on screen. The factor is
// the tan(FOV/2) ratio between the current (aim-blended) FOV and hip FOV, so
// the same mouse travel crosses the same fraction of the screen at any zoom:
// reflex 2x and an 8x scope slow down far more than a plain iron-sight ADS,
// instead of every weapon sharing one flat factor.
export function adsFovForWeapon({baseFov=76,weaponZoom=0,reflexZoom=1,scopeZoom=4,scoped=false}={}){
 const base=Math.min(120,Math.max(30,Number(baseFov)||76));
 if(scoped)return Math.max(10,base/Math.max(1,Number(scopeZoom)||1));
 return Math.max(10,(base-(Number(weaponZoom)||0))/Math.max(1,Number(reflexZoom)||1));
}
export function lookSensitivityFactor({baseFov=76,adsFov=76,aimBlend=0}={}){
 const base=Math.min(120,Math.max(30,Number(baseFov)||76));
 const ads=Math.min(base,Math.max(5,Number(adsFov)||base));
 const blend=Math.min(1,Math.max(0,Number(aimBlend)||0));
 const current=base+(ads-base)*blend;
 const ratio=Math.tan(current*Math.PI/360)/Math.tan(base*Math.PI/360);
 return Math.min(1,Math.max(.05,ratio));
}
