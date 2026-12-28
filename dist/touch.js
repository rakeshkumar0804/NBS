import {createGyroTracker,requestGyroPermission} from './gyro.js?v=38.1';
const $=id=>document.getElementById(id);
export const isTouchDevice=()=>typeof matchMedia==='function'&&matchMedia('(pointer:coarse)').matches;
export function createTouchControls({onLook,onShoot,onAim,onReload,onJump,onHeal,onSmoke,onFrag,onMolotov,onDash,onSwitchWeapon,onPause,onGyro,onGyroMessage}){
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
  el.addEventListener('touchstart',e=>{e.preventDefault();e.stopPropagation();down();},{passive:false});
  const end=e=>{e.preventDefault();e.stopPropagation();up?.();};
  el.addEventListener('touchend',end,{passive:false});
  el.addEventListener('touchcancel',end,{passive:false});
 };
 hold('touch-fire',()=>{state.shoot=true;onShoot(true);},()=>{state.shoot=false;onShoot(false);});
 hold('touch-interact',()=>{state.interact=true;},()=>{state.interact=false;});
 hold('touch-ads',()=>{state.ads=!state.ads;onAim(state.ads);const el=$('touch-ads');el?.classList.toggle('active',state.ads);el?.setAttribute('aria-pressed',String(state.ads));});
 hold('touch-sprint',()=>{state.sprint=!state.sprint;const el=$('touch-sprint');el?.classList.toggle('active',state.sprint);el?.setAttribute('aria-pressed',String(state.sprint));});
 hold('touch-crouch',()=>{state.crouch=!state.crouch;const el=$('touch-crouch');el?.classList.toggle('active',state.crouch);el?.setAttribute('aria-pressed',String(state.crouch));});
 hold('touch-reload',onReload);
 hold('touch-jump',onJump);
 hold('touch-heal',onHeal);
 hold('touch-smoke',onSmoke);
 hold('touch-frag',onFrag);
 hold('touch-molotov',onMolotov);
 hold('touch-dash',onDash);
 hold('touch-weapon',onSwitchWeapon);
 hold('touch-pause',onPause);

 const setGyroButton=()=>{const el=$('touch-gyro');el?.classList.toggle('active',state.gyro);el?.setAttribute('aria-pressed',String(state.gyro));};
 const gyroOff=(message)=>{state.gyro=false;gyroTracker.recalibrate();if(gyroWatchdog){clearTimeout(gyroWatchdog);gyroWatchdog=null;}setGyroButton();if(message)onGyroMessage?.(message);};
 const onOrientation=e=>{
  if(!state.gyro)return;
  const d=gyroTracker.feed(e.alpha,e.beta,e.gamma,{active:gyroActive});
  if(e.alpha!==null&&e.beta!==null&&e.gamma!==null)gyroEventSeen=true;
  if(d)onGyro?.(d.dYaw,d.dPitch);
 };
 const toggleGyro=async()=>{
  if(state.gyro){gyroOff('GYRO OFF');return;}
  if(typeof isSecureContext!=='undefined'&&!isSecureContext){onGyroMessage?.('GYRO NEEDS HTTPS');return;}
  // requestPermission must run inside this tap (user gesture) on iOS.
  const result=await requestGyroPermission();
  if(result!=='granted'){onGyroMessage?.(result==='denied'?'GYRO PERMISSION DENIED':'GYRO NOT AVAILABLE ON THIS PHONE');return;}
  state.gyro=true;gyroEventSeen=false;gyroTracker.recalibrate();setGyroButton();
  if(!gyroListening&&typeof addEventListener==='function'){addEventListener('deviceorientation',onOrientation);gyroListening=true;}
  onGyroMessage?.('GYRO ON — MOVE PHONE TO AIM');
  gyroWatchdog=setTimeout(()=>{if(state.gyro&&!gyroEventSeen)gyroOff('GYRO NOT AVAILABLE ON THIS PHONE');},2500);
 };
 hold('touch-gyro',()=>{toggleGyro();});
 return{
  state,
  recalibrateGyro:()=>gyroTracker.recalibrate(),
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
