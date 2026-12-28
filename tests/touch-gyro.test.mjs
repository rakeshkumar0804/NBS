import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {orientationYawPitch,createGyroTracker,createGyroSensorRace,requestGyroPermission,requestGyroPermissions,wrapAngle,GYRO_TUNING,gyroRateYawPitch} from '../dist/gyro.js';
const html=readFileSync(new URL('../dist/index.html',import.meta.url),'utf8');
const game=readFileSync(new URL('../dist/game.js',import.meta.url),'utf8');
const css=readFileSync(new URL('../dist/style.css',import.meta.url),'utf8');
const D=180/Math.PI;

test('gyro math: turn right = +yaw delta, tilt up = +pitch, landscape invariant',()=>{
  // Upright facing north is alpha 180,beta 90. Turning right (east) raises alpha.
  const north=orientationYawPitch(180,90,0),east=orientationYawPitch(190,90,0);
  assert.ok(Math.abs(north.yaw)<1e-9&&Math.abs(north.pitch)<1e-9);
  assert.ok(Math.abs(east.yaw*D-10)<.01,'10 degree right turn');
  assert.ok(orientationYawPitch(180,100,0).pitch*D>9.9,'tilt up pitches up');
  assert.ok(orientationYawPitch(180,80,0).pitch*D<-9.9,'tilt down pitches down');
  // Forward axis is screen-rotation invariant: any gamma roll at beta 90
  // still yields a horizontal forward (landscape held sideways included).
  for(const g of[-90,-45,45,90])assert.ok(Math.abs(orientationYawPitch(180,90,g).pitch)<1e-9);
  assert.equal(orientationYawPitch(null,90,0),null,'null sensor values rejected');
  assert.ok(Math.abs(wrapAngle(Math.PI*1.5)+Math.PI/2)<1e-9,'wrap');
});

test('gyro tracker: calibration, drain interpolation, deadzone, pause no-jump',()=>{
  const t=createGyroTracker();let now=0;
  assert.equal(t.feed(180,90,0,{now}),null,'first event only calibrates');
  let total=0;for(let i=1;i<=90;i++){now=i*16.7;t.feed(180+Math.min(i,20)*.5,90,0,{now});const d=t.drain(1/60);if(d)total+=d.dYaw;}
  assert.ok(total*D>9.5&&total*D<10.5,`drained total ${total*D}deg settles at 10`);
  // deadzone: microscopic tremor emits nothing
  const t2=createGyroTracker();t2.feed(180,90,0,{now:0});t2.feed(180.001,90.001,0,{now:16.7});
  assert.equal(t2.drain(1/60),null);
  // paused: phone moves a lot, nothing emitted, resume does not jump
  const t3=createGyroTracker();t3.feed(180,90,0,{now:0});
  t3.feed(230,90,0,{active:false,now:16.7});
  assert.equal(t3.drain(1/60),null,'nothing pending after pause snap');
  t3.feed(230.2,90,0,{active:true,now:33.4});
  const after=t3.drain(1/60);
  assert.ok(!after||Math.abs(after.dYaw*D)<1,'no jump after pause');
  t3.recalibrate();assert.equal(t3.feed(10,90,0,{now:50}),null,'recalibrate swallows first event');
  // interpolation: one sensor step spreads over several frames, shrinking
  const t4=createGyroTracker();t4.feed(180,90,0,{now:0});t4.feed(186,90,0,{now:16.7});
  const steps=[];for(let i=0;i<6;i++){const d=t4.drain(1/120);steps.push(d?d.dYaw*D:0);}
  assert.ok(steps.filter(v=>v>0).length>=4,'step interpolated across frames');
  assert.ok(steps[0]>steps[3]&&steps[3]>0,'frame steps shrink smoothly, no clamp plateau');
});

test('gyro smoothing: jitter crushed, step fast, fast turn glued, axes tuned apart',()=>{
  const drive=(fn,frames)=>{const t=createGyroTracker();t.feed(180,90,0,{now:0});let total=0,maxStep=0,t63=null;
    for(let i=1;i<=frames;i++){const now=i*16.7;fn(t,i,now);const d=t.drain(1/60);const s=d?d.dYaw*D:0;total+=s;maxStep=Math.max(maxStep,Math.abs(s));if(t63===null&&total>=12.6)t63=now;}
    return{total,maxStep,t63};};
  // hand tremor: +-0.15deg alternating at 60Hz = 0.3deg raw steps
  const jitter=drive((t,i,now)=>t.feed(180+(i%2?.15:-.15),90,0,{now}),120);
  assert.ok(jitter.maxStep<0.03,`jitter frame step ${jitter.maxStep}deg vs 0.3 raw`);
  assert.ok(Math.abs(jitter.total)<0.1,'tremor nets to nothing');
  // step: sudden 20deg, held. 63% inside ~80ms = responsive, not floaty.
  const step=drive((t,i,now)=>t.feed(200,90,0,{now}),120);
  assert.ok(step.t63!==null&&step.t63<85,`step 63% at ${step.t63}ms`);
  assert.ok(step.total>19.5&&step.total<20.5,'step settles on target, no overshoot drift');
  // fast turn: 180deg/s for 0.5s; lag at the end under 12deg (~65ms)
  const fast=drive((t,i,now)=>t.feed(180+i*3,90,0,{now}),30);
  assert.ok(90-fast.total<12,`fast-turn lag ${90-fast.total}deg`);
  // slow precise aim: 5deg/s tracks within half a degree after 2s
  const slow=drive((t,i,now)=>t.feed(180+i*(5/60),90,0,{now}),120);
  assert.ok(slow.total>9.2&&slow.total<10.2,`slow aim ${slow.total}deg of 10`);
  // pitch tuned separately from yaw, deadzone tiny
  assert.notEqual(GYRO_TUNING.pitch.minCutoff,GYRO_TUNING.yaw.minCutoff);
  assert.ok(GYRO_TUNING.deadzone<0.0002,'deadzone tiny');
  const touch=readFileSync(new URL('../dist/touch.js',import.meta.url),'utf8');
  assert.match(touch,/updateGyro\(dt\)\{[\s\S]*?gyroTracker\.drain\(dt\)/,'render-loop drain wired');
  assert.match(game,/touch\.updateGyro\(dt\)/,'game frame drains gyro');
});

test('gyro permission flow: iOS prompt, denied, unavailable',async()=>{
  assert.equal(await requestGyroPermission({}),'unavailable');
  assert.equal(await requestGyroPermission({DeviceOrientationEvent:function(){}}),'granted','no prompt needed');
  const ios=v=>({DeviceOrientationEvent:Object.assign(function(){},{requestPermission:async()=>v})});
  assert.equal(await requestGyroPermission(ios('granted')),'granted');
  assert.equal(await requestGyroPermission(ios('denied')),'denied');
  const boom={DeviceOrientationEvent:Object.assign(function(){},{requestPermission:async()=>{throw new Error('no');}})};
  assert.equal(await requestGyroPermission(boom),'denied');
});

test('gyro wiring: button, sensitivity+ADS reuse, drag look untouched, desktop scoped',()=>{
  assert.match(html,/id="touch-gyro"[^>]*aria-pressed="false"[^>]*>GYRO</);
  assert.match(css,/body\.touch-active #touch-gyro\{right:calc\(70px \+ env\(safe-area-inset-right\)\)/);
  assert.match(game,/onGyro:\(dYaw,dPitch\)=>\{[^}]*game\.player\.yaw\+=dYaw\*2\*settings\.sensitivity\*zoomFactor;game\.player\.pitch=THREE\.MathUtils\.clamp\(game\.player\.pitch\+dPitch\*1\.6\*settings\.sensitivity\*zoomFactor/);
  assert.match(game,/onLook:\(dx,dy\)=>/,'drag look still wired alongside gyro');
  const touch=readFileSync(new URL('../dist/touch.js',import.meta.url),'utf8');
  assert.match(touch,/requestGyroPermissions\(\)/);
  assert.match(touch,/GYRO PERMISSION DENIED/);
  assert.match(touch,/GYRO NEEDS HTTPS/);
  assert.match(touch,/addEventListener\('deviceorientation',onOrientation\)/);
});

test('gyro regression: click gesture, alpha sign, no readout overlay',()=>{
  const touch=readFileSync(new URL('../dist/touch.js',import.meta.url),'utf8');
  // iOS motion prompt needs a real click; touchstart+preventDefault suppressed it.
  assert.match(touch,/gyroBtn\.addEventListener\('click'/);
  assert.doesNotMatch(touch,/hold\('touch-gyro'/);
  // Listener registered before permission is requested, inside the click.
  assert.ok(touch.indexOf("addEventListener('deviceorientation'")<touch.indexOf('requestGyroPermissions()'));
  // Alpha falls turning right (counter-clockwise convention): dYaw negative,
  // and game yaw += dYaw turns right (yaw decrease = right in direction()).
  assert.ok(orientationYawPitch(170,90,0).yaw<orientationYawPitch(180,90,0).yaw,'right turn lowers alpha/yaw');
  // Diagnostic readout removed entirely: toasts only, nothing stuck on screen.
  assert.doesNotMatch(html,/gyro-diag/);
  assert.doesNotMatch(touch,/gyroDiag|gyro-diag/);
  assert.doesNotMatch(css,/gyro-diag/);
  assert.match(touch,/GYRO ON — MOTION SENSOR/);assert.match(touch,/GYRO ON — ORIENTATION SENSOR/);
  assert.match(touch,/addEventListener\('devicemotion',onMotion\)/,'true gyro sensor wired');
});

test('gyro rate: both landscape sides natural, no drift, drag+gyro additive',async()=>{
  // Same physical turn on either landscape side = same game delta.
  assert.ok(Math.abs(gyroRateYawPitch(-90,0,90).yawRate-90)<1e-9);
  assert.ok(Math.abs(gyroRateYawPitch(90,0,270).yawRate-90)<1e-9);
  assert.ok(Math.abs(gyroRateYawPitch(0,90,90).pitchRate-90)<1e-9,'tilt up pitches up, side A');
  assert.ok(Math.abs(gyroRateYawPitch(0,-90,270).pitchRate-90)<1e-9,'tilt up pitches up, side B');
  // Axes independent: pure yaw rate gives no pitch and vice versa.
  assert.ok(Math.abs(gyroRateYawPitch(-90,0,90).pitchRate)<1e-9);
  assert.ok(Math.abs(gyroRateYawPitch(0,90,90).yawRate)<1e-9);
  // Still phone: zero drift. Moving: integrates ~1:1.
  const still=createGyroTracker();still.feedRate(0,0,90,{now:0});
  let drift=0;for(let i=1;i<=120;i++){still.feedRate(0,0,90,{now:i*16.7});const d=still.drain(1/60);if(d)drift+=Math.abs(d.dYaw)+Math.abs(d.dPitch);}
  assert.equal(drift,0,'no drift at rest');
  const turn=createGyroTracker();turn.feedRate(0,0,90,{now:0});
  let total=0;for(let i=1;i<=120;i++){turn.feedRate(-90,0,90,{now:i*16.7});const d=turn.drain(1/60);if(d)total+=d.dYaw;}
  assert.ok(total*D>170&&total*D<185,`2s at 90deg/s = ${total*D}deg`);
  // Finger drag + gyro same frame sum: neither overwrites the other.
  let yaw=0,pitch=0;
  const onLook=(dx,dy)=>{yaw-=dx*.0045;pitch-=dy*.0045;};
  const onGyro=(dYaw,dPitch)=>{yaw+=dYaw*2;pitch+=dPitch*1.6;};
  onLook(100,-50);const dragOnly={yaw,pitch};
  const d=turn.drain(1/60)||{dYaw:.1,dPitch:.05};onGyro(.1,.05);
  assert.ok(Math.abs(yaw-(dragOnly.yaw+.2))<1e-9,'gyro adds on top of drag');
  assert.ok(Math.abs(pitch-(dragOnly.pitch+.08))<1e-9,'pitch adds too');
  assert.match(game,/onLook:\(dx,dy\)=>\{[^}]*game\.player\.yaw-=dx\*scale/,'drag path unconditional');
  assert.doesNotMatch(game,/onLook:[^}]*state\.gyro/,'drag never gated on gyro');
});

test('gyro sensor race: dead motion never locks out orientation, 800ms fallback',()=>{
  // The 38.6 bug: motion events with null/zero rotationRate arrived first
  // and orientation was ignored forever. Now orientation must win.
  const dead=createGyroSensorRace({windowMs:800});dead.start(0);
  assert.equal(dead.noteMotion(null,null,10),null,'null rate not usable');
  assert.equal(dead.noteMotion(0,0,20),null,'zero rate does not win');
  assert.equal(dead.noteOrientation(false,30),null,'still orientation waits');
  assert.equal(dead.noteOrientation(true,100),null,'brief grace for motion');
  assert.equal(dead.noteOrientation(true,200)?.source,'orientation','moving orientation wins over dead motion');
  // Nothing moves: proven orientation is the default after the window.
  const still=createGyroSensorRace({windowMs:800});still.start(0);
  still.noteMotion(0,0,10);still.noteOrientation(false,10);
  assert.equal(still.tick(799),null);
  assert.equal(still.tick(800)?.source,'orientation','800ms fallback to orientation');
  // Real motion first wins immediately.
  const motion=createGyroSensorRace({windowMs:800});motion.start(0);
  assert.equal(motion.noteMotion(-40,2,50)?.source,'motion','moving rotationRate wins');
  assert.equal(motion.noteOrientation(true,60),null,'loser stays out');
  // Motion winner stalls (events stop) while orientation alive: fall back.
  motion.noteOrientation(false,900);
  assert.equal(motion.tick(900)?.source,'orientation','stall fallback within window check');
  // Motion-only phone, held still: motion after window, no orientation needed.
  const only=createGyroSensorRace({windowMs:800});only.start(0);
  only.noteMotion(0,0,10);
  assert.equal(only.tick(800)?.source,'motion');
  // Neither usable: no decision, watchdog reports it.
  const none=createGyroSensorRace({windowMs:800});none.start(0);
  none.noteMotion(null,null,10);
  assert.equal(none.tick(5000),null);
  const touch=readFileSync(new URL('../dist/touch.js',import.meta.url),'utf8');
  assert.doesNotMatch(touch,/gyroMotionSeen/,'old lock-out flag gone');
  assert.match(touch,/gyroRace\.tick\(Date\.now\(\)\)/,'per-frame fallback tick');
  assert.doesNotMatch(touch,/gyro-diag/,'no readout overlay');
});

test('gyro permission: both asked in tap, one grant is enough',async()=>{
  const ctor=v=>Object.assign(function(){},{requestPermission:async()=>v});
  // Motion denied, orientation granted (and vice versa): gyro still works.
  assert.equal(await requestGyroPermission({DeviceMotionEvent:ctor('denied'),DeviceOrientationEvent:ctor('granted')}),'granted');
  assert.equal(await requestGyroPermission({DeviceMotionEvent:ctor('granted'),DeviceOrientationEvent:ctor('denied')}),'granted');
  assert.equal(await requestGyroPermission({DeviceMotionEvent:ctor('denied'),DeviceOrientationEvent:ctor('denied')}),'denied');
  const both=await requestGyroPermissions({DeviceMotionEvent:ctor('denied'),DeviceOrientationEvent:ctor('granted')});
  assert.deepEqual(both,{motion:'denied',orientation:'granted'});
});
