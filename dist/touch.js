import {createGyroTracker,createGyroSensorRace,orientationYawPitch,requestGyroPermissions} from './gyro.js?v=45.2';
const $=id=>document.getElementById(id);
export const isTouchDevice=()=>typeof matchMedia==='function'&&matchMedia('(pointer:coarse)').matches;
export function createTouchControls({onLook,onShoot,onAim,onReload,onJump,onHeal,onSmoke,onFrag,onMolotov,onDash,onAbility,onSwitchWeapon,onKnife,onPause,onInteractTap,onGyro,onGyroMessage,onPeek}){
 const root=$('touch-hud'),stick=$('touch-stick'),knob=$('touch-knob'),look=$('touch-look');
 const state={forward:0,strafe:0,interact:false,sprint:false,ads:false,shoot:false,crouch:false,gyro:false,peek:0};
 const gyroTracker=createGyroTracker();let gyroListening=false,gyroActive=false,gyroEventSeen=false,gyroWatchdog=null;
 let stickId=null,stickCenter={x:0,y:0},lookId=null,lookLast={x:0,y:0};
 const reset=()=>{
  stickId=null;lookId=null;state.forward=0;state.strafe=0;state.interact=false;
  if(state.shoot){state.shoot=false;onShoot(false);}
  if(state.ads){state.ads=false;onAim(false);}
  state.sprint=false;state.crouch=false;state.peek=0;
  for(const id of['touch-ads','touch-sprint','touch-crouch','touch-peek-left','touch-peek-right']){const el=$(id);el?.classList.remove('active');el?.setAttribute('aria-pressed','false');}
  if(knob)knob.style.transform='translate(0px,0px)';
 };
 const updateStick=t=>{
  const r=42,dx=t.clientX-stickCenter.x,dy=t.clientY-stickCenter.y,dist=Math.hypot(dx,dy)||1,clamped=Math.min(r,dist),nx=dx/dist*clamped,ny=dy/dist*clamped;
  if(knob)knob.style.transform=`translate(${nx.toFixed(1)}px,${ny.toFixed(1)}px)`;
  state.strafe=Math.abs(nx)<6?0:nx/r;
  state.forward=Math.abs(ny)<6?0:-ny/r;
 };
 if(stick){
  stick.addEventListener('touchstart',e=>{
   e.preventDefault();if(stickId!==null)return;
   const t=e.changedTouches[0],rect=stick.getBoundingClientRect();
   stickId=t.identifier;stickCenter={x:rect.left+rect.width/2,y:rect.top+rect.height/2};
   updateStick(t);
  },{passive:false});
  stick.addEventListener('touchmove',e=>{
   e.preventDefault();
   for(const t of e.changedTouches)if(t.identifier===stickId)updateStick(t);
  },{passive:false});
  const endStick=e=>{
   for(const t of e.changedTouches)if(t.identifier===stickId){stickId=null;state.forward=0;state.strafe=0;if(knob)knob.style.transform='translate(0px,0px)';}
  };
  stick.addEventListener('touchend',endStick,{passive:false});
  stick.addEventListener('touchcancel',endStick,{passive:false});
 }
 if(look){
  look.addEventListener('touchstart',e=>{
   e.preventDefault();
   if(lookId!==null&&e.touches&&![...e.touches].some(t=>t.identifier===lookId))lookId=null; // lost finger never blocks drag
   if(lookId!==null)return;
   const t=e.changedTouches[0];lookId=t.identifier;lookLast={x:t.clientX,y:t.clientY};
  },{passive:false});
  look.addEventListener('touchmove',e=>{
   e.preventDefault();
   for(const t of e.changedTouches)if(t.identifier===lookId){
    onLook(t.clientX-lookLast.x,t.clientY-lookLast.y);
    lookLast={x:t.clientX,y:t.clientY};
   }
  },{passive:false});
  const endLook=e=>{for(const t of e.changedTouches)if(t.identifier===lookId)lookId=null;};
  look.addEventListener('touchend',endLook,{passive:false});
  look.addEventListener('touchcancel',endLook,{passive:false});
 }
 const hold=(id,down,up)=>{
  const el=$(id);if(!el)return;
  const fingers=new Set();let lastTouch=0;
  el.addEventListener('touchstart',e=>{e.preventDefault();e.stopPropagation();lastTouch=Date.now();const wasEmpty=!fingers.size;for(const t of e.changedTouches)fingers.add(t.identifier);if(wasEmpty)down();},{passive:false});
  const end=e=>{e.preventDefault();e.stopPropagation();lastTouch=Date.now();for(const t of e.changedTouches)fingers.delete(t.identifier);if(!fingers.size)up?.();};
  el.addEventListener('touchend',end,{passive:false});
  el.addEventListener('touchcancel',end,{passive:false});
  // Mouse / VoiceOver / Switch Control send click, not touchstart. Real
  // touches preventDefault above, so this never double-fires on a phone.
  el.addEventListener('click',e=>{if(Date.now()-lastTouch<700)return;e.stopPropagation();down();if(up)setTimeout(up,140);});
 };
 const clearSprint=()=>{if(!state.sprint)return;state.sprint=false;const el=$('touch-sprint');el?.classList.remove('active');el?.setAttribute('aria-pressed','false');};
 hold('touch-fire',()=>{state.shoot=true;onShoot(true);},()=>{state.shoot=false;onShoot(false);});
 hold('touch-interact',()=>{clearSprint();state.interact=true;onInteractTap?.();},()=>{state.interact=false;});
 hold('touch-ads',()=>{state.ads=!state.ads;onAim(state.ads);const el=$('touch-ads');el?.classList.toggle('active',state.ads);el?.setAttribute('aria-pressed',String(state.ads));});
 hold('touch-sprint',()=>{state.sprint=!state.sprint;const el=$('touch-sprint');el?.classList.toggle('active',state.sprint);el?.setAttribute('aria-pressed',String(state.sprint));});
 // Peek mirrors Q/E: game decides toggle vs hold from settings.peekMode;
 // state.peek carries the held side for hold mode.
 const peekHold=(id,side)=>hold(id,()=>{state.peek=side;onPeek?.(side,'down');},()=>{if(state.peek===side)state.peek=0;onPeek?.(side,'up');});
 peekHold('touch-peek-left',-1);peekHold('touch-peek-right',1);
 hold('touch-crouch',()=>{state.crouch=!state.crouch;const el=$('touch-crouch');el?.classList.toggle('active',state.crouch);el?.setAttribute('aria-pressed',String(state.crouch));});
 hold('touch-reload',onReload);
 hold('touch-jump',onJump);
 hold('touch-heal',()=>{clearSprint();onHeal();});
 hold('touch-smoke',()=>onSmoke('down'),()=>onSmoke('up'));
 hold('touch-frag',()=>onFrag('down'),()=>onFrag('up'));
 hold('touch-molotov',()=>onMolotov('down'),()=>onMolotov('up'));
 hold('touch-dash',onDash);
 hold('touch-ability',onAbility);
 hold('touch-weapon',onSwitchWeapon);
 hold('touch-knife',onKnife);
 hold('touch-pause',onPause);

 const setGyroButton=()=>{const el=$('touch-gyro');el?.classList.toggle('active',state.gyro);el?.setAttribute('aria-pressed',String(state.gyro));};
 // Dual-sensor race (see gyro.js): both APIs listen, whichever first gives
 // usable moving data feeds the tracker. The old code let the first motion
 // event lock orientation out forever, so a motion API that only reported
 // null/zero killed gyro completely. Orientation is the proven fallback.
 const gyroRace=createGyroSensorRace({windowMs:800});
 let gyroPending=false,gyroFirstSample=null,gyroToasted=null,gyroGeneration=0;
 const gyroOff=(message)=>{gyroGeneration++;state.gyro=false;gyroPending=false;gyroRace.stop();gyroFirstSample=null;gyroToasted=null;gyroTracker.recalibrate();if(gyroWatchdog){clearTimeout(gyroWatchdog);gyroWatchdog=null;}setGyroButton();if(message)onGyroMessage?.(message);};
 const gyroDecided=(decision)=>{
  if(!decision)return;
  gyroTracker.recalibrate(); // switch/start from here: no jump
  if(gyroToasted!==decision.source){gyroToasted=decision.source;onGyroMessage?.(decision.source==='motion'?'GYRO ON — MOTION SENSOR':'GYRO ON — ORIENTATION SENSOR');}
 };
 const onOrientation=e=>{
  if(!state.gyro&&!gyroPending)return;
  const cur=orientationYawPitch(e.alpha,e.beta,e.gamma);
  if(!cur)return; // null sensor values: not usable, never locks motion out
  gyroEventSeen=true;
  if(!gyroFirstSample)gyroFirstSample=cur;
  const moved=Math.abs(cur.yaw-gyroFirstSample.yaw)>.005||Math.abs(cur.pitch-gyroFirstSample.pitch)>.005;
  gyroDecided(gyroRace.noteOrientation(moved,Date.now()));
  if(state.gyro&&gyroRace.source==='orientation')gyroTracker.feed(e.alpha,e.beta,e.gamma,{active:gyroActive});
 };
 const screenAngle=()=>{const a=(typeof screen!=='undefined'&&screen.orientation&&Number.isFinite(screen.orientation.angle))?screen.orientation.angle:(typeof orientation!=='undefined'&&Number.isFinite(orientation)?orientation:(typeof innerWidth!=='undefined'&&innerWidth>=innerHeight?90:0));return a;};
 const onMotion=e=>{
  if(!state.gyro&&!gyroPending)return;
  const r=e.rotationRate;
  if(!r)return;
  // Only real rotationRate counts. Null beta/gamma = no usable motion data,
  // and zero-forever never wins the race (see createGyroSensorRace).
  const decision=gyroRace.noteMotion(r.beta,r.gamma,Date.now());
  if(Number.isFinite(r.beta)&&Number.isFinite(r.gamma))gyroEventSeen=true;
  gyroDecided(decision);
  if(state.gyro&&gyroRace.source==='motion')gyroTracker.feedRate(r.beta,r.gamma,screenAngle(),{active:gyroActive});
 };
 const toggleGyro=()=>{
  if(state.gyro||gyroPending){gyroOff('GYRO OFF');return;}
  if(typeof isSecureContext!=='undefined'&&!isSecureContext){onGyroMessage?.('GYRO NEEDS HTTPS');return;}
  // Register both listeners first, then request both permissions
  // synchronously inside this click (iOS needs the real click gesture).
  // One grant is enough; the race uses whichever sensor actually delivers.
  if(!gyroListening&&typeof addEventListener==='function'){addEventListener('deviceorientation',onOrientation);addEventListener('devicemotion',onMotion);gyroListening=true;}
  gyroPending=true;gyroEventSeen=false;gyroFirstSample=null;gyroToasted=null;
  gyroRace.start(Date.now());
  const generation=++gyroGeneration;
  requestGyroPermissions().then(result=>{
   if(generation!==gyroGeneration)return; // toggled off while prompt was open: stay off
   gyroPending=false;
   if(result.motion!=='granted'&&result.orientation!=='granted'){
    gyroRace.stop();
    onGyroMessage?.(result.motion==='unavailable'&&result.orientation==='unavailable'?'GYRO NOT AVAILABLE ON THIS PHONE':'GYRO PERMISSION DENIED — ALLOW MOTION IN SAFARI SETTINGS');
    return;
   }
   state.gyro=true;gyroTracker.recalibrate();setGyroButton();
   // Race may already have decided from events during the prompt.
   if(gyroRace.source)gyroDecided({source:gyroRace.source});
   gyroWatchdog=setTimeout(()=>{if(state.gyro&&!gyroEventSeen)gyroOff('GYRO NO SENSOR EVENTS — CHECK MOTION ACCESS');},3000);
  });
 };
 const gyroBtn=$('touch-gyro');
 if(gyroBtn){gyroBtn.addEventListener('click',e=>{e.stopPropagation();toggleGyro();});}
 return{
  state,
  recalibrateGyro:()=>gyroTracker.recalibrate(),
  updateGyro(dt){
   if(!state.gyro)return;
   gyroDecided(gyroRace.tick(Date.now())); // 800ms fallback / stall switch
   if(!gyroActive)return;
   const d=gyroTracker.drain(dt);
   if(d)onGyro?.(d.dYaw,d.dPitch);
  },
  reset,
  update(enabled,keepClass=false){
   if(!root)return;
   if(enabled&&!gyroActive)gyroTracker.recalibrate(); // resume/round start: no jump
   gyroActive=!!enabled;
   root.hidden=!enabled;
   // Paused panels keep the touch HUD layout (no desktop-layout flash /
   // masthead return) while the buttons themselves stay hidden.
   document.body.classList.toggle('touch-active',!!enabled||!!keepClass);
   if(!enabled)reset();
  }
 };
}
