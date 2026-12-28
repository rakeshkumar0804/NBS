import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {orientationYawPitch,createGyroTracker,requestGyroPermission,wrapAngle} from '../dist/gyro.js';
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

test('gyro tracker: calibration, smoothing, deadzone, pause no-jump',()=>{
  const t=createGyroTracker();
  assert.equal(t.feed(180,90,0),null,'first event only calibrates');
  let total=0;for(let i=1;i<=20;i++){const d=t.feed(180+i*.5,90,0);if(d)total+=d.dYaw;}
  assert.ok(total*D>8&&total*D<10.5,`smoothed total ${total*D}deg approaches 10`);
  // deadzone: microscopic tremor emits nothing
  const t2=createGyroTracker();t2.feed(180,90,0);
  assert.equal(t2.feed(180.001,90.001,0),null);
  // paused: phone moves a lot, nothing emitted, resume does not jump
  const t3=createGyroTracker();t3.feed(180,90,0);
  assert.equal(t3.feed(230,90,0,{active:false}),null);
  const after=t3.feed(230.2,90,0,{active:true});
  assert.ok(!after||Math.abs(after.dYaw*D)<1,'no jump after pause');
  t3.recalibrate();assert.equal(t3.feed(10,90,0),null,'recalibrate swallows first event');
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
