import {createGyroTracker,requestGyroPermission} from './gyro.js?v=38.4';
const $=id=>document.getElementById(id);
export const isTouchDevice=()=>typeof matchMedia==='function'&&matchMedia('(pointer:coarse)').matches;
export function createTouchControls({onLook,onShoot,onAim,onReload,onJump,onHeal,onSmoke,onFrag,onMolotov,onDash,onSwitchWeapon,onPause,onInteractTap,onGyro,onGyroMessage}){
 const root=$('touch-hud'),stick=$('touch-stick'),knob=$('touch-knob'),look=$('touch-look');
 const state={forward:0,strafe:0,interact:false,sprint:false,ads:false,shoot:false,crouch:false,gyro:false};
 const gyroTracker=createGyroTracker();let gyroListening=false,gyroActive=false,gyroEventSeen=false,gyroWatchdog=null;
 let stickId=null,stickCenter={x:0,y:0},lookId=null,lookLast={x:0,y:0};
 const reset=()=>{
  stickId=null;lookId=null;state.forward=0;state.strafe=0;state.interact=false;
  if(state.shoot){state.shoot=false;onShoot(false);}
  if(state.ads){state.ads=false;onAim(false);}
  state.sprint=false;state.crouch=false;
  for(const id of['touch-ads','touch-sprint','touch-crouch']){const el=$(id);el?.classList.remove('active');el?.setAttribute('aria-pressed','false');}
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
   e.preventDefault();if(lookId!==null)return;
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
 hold('touch-crouch',()=>{state.crouch=!state.crouch;const el=$('touch-crouch');el?.classList.toggle('active',state.crouch);el?.setAttribute('aria-pressed',String(state.crouch));});
 hold('touch-reload',onReload);
 hold('touch-jump',onJump);
 hold('touch-heal',()=>{clearSprint();onHeal();});
 hold('touch-smoke',onSmoke);
 hold('touch-frag',onFrag);
 hold('touch-molotov',onMolotov);
 hold('touch-dash',onDash);
 hold('touch-weapon',onSwitchWeapon);
 hold('touch-pause',onPause);

 const setGyroButton=()=>{const el=$('touch-gyro');el?.classList.toggle('active',state.gyro);el?.setAttribute('aria-pressed',String(state.gyro));};
 // Visible diagnostics (touch only): permission result, event count and live
 // alpha/beta/gamma + applied totals, so a screenshot shows where gyro broke.
 let gyroPerm='-',gyroEvents=0,gyroAppliedYaw=0,gyroAppliedPitch=0,gyroLastDiag=0,gyroPending=false;
 const gyroDiag=(e,force)=>{
  const el=$('gyro-diag');if(!el)return;
  const now=Date.now();if(!force&&now-gyroLastDiag<250)return;gyroLastDiag=now;
  const f=v=>Number.isFinite(v)?Math.round(v):'--';
  el.hidden=false;
  el.textContent=`GYRO ${state.gyro?'ON':'OFF'} perm:${gyroPerm} ev:${gyroEvents} a:${f(e?.alpha)} b:${f(e?.beta)} g:${f(e?.gamma)} applied yaw:${Math.round(gyroAppliedYaw*57.3)}° pitch:${Math.round(gyroAppliedPitch*57.3)}°`;
 };
 const gyroOff=(message)=>{state.gyro=false;gyroPending=false;gyroTracker.recalibrate();if(gyroWatchdog){clearTimeout(gyroWatchdog);gyroWatchdog=null;}setGyroButton();gyroDiag(null,true);if(message)onGyroMessage?.(message);};
 const onOrientation=e=>{
  if(!state.gyro&&!gyroPending)return;
  if(e.alpha!==null&&e.beta!==null&&e.gamma!==null){
   if(!gyroEventSeen&&state.gyro)onGyroMessage?.('GYRO SENSOR LIVE — MOVE PHONE');
   gyroEventSeen=true;gyroEvents++;
  }
  // Sensor events only feed the filter; motion is applied once per rendered
  // frame in updateGyro(), interpolated between events, so the camera does
  // not step at the sensor's ~60Hz cadence.
  if(state.gyro)gyroTracker.feed(e.alpha,e.beta,e.gamma,{active:gyroActive});
  gyroDiag(e);
 };
 const toggleGyro=()=>{
  if(state.gyro||gyroPending){gyroOff('GYRO OFF');return;}
  if(typeof isSecureContext!=='undefined'&&!isSecureContext){gyroPerm='no-https';gyroDiag(null,true);onGyroMessage?.('GYRO NEEDS HTTPS');return;}
  // Register the listener first, then request permission synchronously inside
  // this click. iOS only shows the motion prompt for a real click gesture:
  // the old touchstart+preventDefault path suppressed the click, so
  // requestPermission ran without user activation and silently failed.
  if(!gyroListening&&typeof addEventListener==='function'){addEventListener('deviceorientation',onOrientation);gyroListening=true;}
  gyroPending=true;gyroEventSeen=false;gyroEvents=0;gyroAppliedYaw=0;gyroAppliedPitch=0;gyroPerm='asking';gyroDiag(null,true);
  requestGyroPermission().then(result=>{
   gyroPerm=result;gyroPending=false;
   if(result!=='granted'){gyroDiag(null,true);onGyroMessage?.(result==='denied'?'GYRO PERMISSION DENIED — ALLOW MOTION IN SAFARI SETTINGS':'GYRO NOT AVAILABLE ON THIS PHONE');return;}
   state.gyro=true;gyroTracker.recalibrate();setGyroButton();gyroDiag(null,true);
   onGyroMessage?.('GYRO ON — MOVE PHONE TO AIM');
   gyroWatchdog=setTimeout(()=>{if(state.gyro&&!gyroEventSeen)gyroOff('GYRO NO SENSOR EVENTS — CHECK MOTION ACCESS');},3000);
  });
 };
 const gyroBtn=$('touch-gyro');
 if(gyroBtn){gyroBtn.addEventListener('click',e=>{e.stopPropagation();toggleGyro();});}
 return{
  state,
  recalibrateGyro:()=>gyroTracker.recalibrate(),
  updateGyro(dt){
   if(!state.gyro||!gyroActive)return;
   const d=gyroTracker.drain(dt);
   if(d){gyroAppliedYaw+=d.dYaw;gyroAppliedPitch+=d.dPitch;onGyro?.(d.dYaw,d.dPitch);}
  },
  reset,
  update(enabled){
   if(!root)return;
   if(enabled&&!gyroActive)gyroTracker.recalibrate(); // resume/round start: no jump
   gyroActive=!!enabled;
   root.hidden=!enabled;
   document.body.classList.toggle('touch-active',!!enabled);
   if(!enabled)reset();
  }
 };
}
