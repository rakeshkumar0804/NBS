import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {orientationYawPitch,createGyroTracker,requestGyroPermission,wrapAngle,GYRO_TUNING} from '../dist/gyro.js';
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
  assert.match(game,/onGyro:\(dYaw,dPitch\)=>\{[^}]*const scale=1\.5\*settings\.sensitivity\*zoomFactor;game\.player\.yaw\+=dYaw\*scale;game\.player\.pitch=THREE\.MathUtils\.clamp\(game\.player\.pitch\+dPitch\*scale/);
  assert.match(game,/onLook:\(dx,dy\)=>/,'drag look still wired alongside gyro');
  const touch=readFileSync(new URL('../dist/touch.js',import.meta.url),'utf8');
  assert.match(touch,/requestGyroPermission\(\)/);
  assert.match(touch,/GYRO PERMISSION DENIED/);
  assert.match(touch,/GYRO NEEDS HTTPS/);
  assert.match(touch,/addEventListener\('deviceorientation',onOrientation\)/);
});

test('gyro regression: click gesture, alpha sign, diagnostics readout',()=>{
  const touch=readFileSync(new URL('../dist/touch.js',import.meta.url),'utf8');
  // iOS motion prompt needs a real click; touchstart+preventDefault suppressed it.
  assert.match(touch,/gyroBtn\.addEventListener\('click'/);
  assert.doesNotMatch(touch,/hold\('touch-gyro'/);
  // Listener registered before permission is requested, inside the click.
  assert.ok(touch.indexOf("addEventListener('deviceorientation'")<touch.indexOf('requestGyroPermission()'));
  // Alpha falls turning right (counter-clockwise convention): dYaw negative,
  // and game yaw += dYaw turns right (yaw decrease = right in direction()).
  assert.ok(orientationYawPitch(170,90,0).yaw<orientationYawPitch(180,90,0).yaw,'right turn lowers alpha/yaw');
  assert.match(html,/id="gyro-diag"/);
  assert.match(touch,/perm:\$\{gyroPerm\} ev:\$\{gyroEvents\}/);
  assert.match(touch,/GYRO SENSOR LIVE/);
});
