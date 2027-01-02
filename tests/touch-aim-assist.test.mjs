import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {AIM_ASSIST,angleDelta,targetAngles,assistStrength,lookSlowdown,applyMagnetism} from '../dist/aim-assist.js';

const game=readFileSync(new URL('../dist/game.js',import.meta.url),'utf8');
const agents=readFileSync(new URL('../dist/agents-view.js',import.meta.url),'utf8');
const html=readFileSync(new URL('../dist/index.html',import.meta.url),'utf8');

test('assist strength fades to zero at cone edge, ADS cone tighter',()=>{
 assert.equal(assistStrength(0,false),1);
 assert.equal(assistStrength(AIM_ASSIST.hipCone,false),0);
 assert.equal(assistStrength(AIM_ASSIST.hipCone+.05,false),0);
 assert.ok(assistStrength(.05,false)>assistStrength(.05,true),'ADS cone is tighter');
 assert.ok(assistStrength(.03,false)>assistStrength(.08,false),'stronger near centre');
});

test('look slowdown never locks the player on target',()=>{
 assert.equal(lookSlowdown(Infinity,false),1);
 assert.ok(Math.abs(lookSlowdown(0,false)-AIM_ASSIST.hipSlow)<1e-9);
 assert.ok(Math.abs(lookSlowdown(0,true)-AIM_ASSIST.adsSlow)<1e-9);
 assert.ok(lookSlowdown(0,true)>0,'player can always drag off');
});

test('magnetism is rate-capped, no snap and no overshoot',()=>{
 const one=applyMagnetism({yaw:0,pitch:0,targetYaw:.05,targetPitch:0,dt:1/60,ads:false});
 assert.ok(one.yaw>0&&one.yaw<.01,'one frame moves a fraction, not onto target');
 let yaw=0;
 for(let i=0;i<600;i++)yaw=applyMagnetism({yaw,pitch:0,targetYaw:.05,targetPitch:0,dt:1/60,ads:true}).yaw;
 assert.ok(yaw<=.05&&yaw>.049,'settles on target without passing it');
 const far=applyMagnetism({yaw:0,pitch:0,targetYaw:.5,targetPitch:0,dt:1/60,ads:true});
 assert.equal(far.yaw,0,'outside cone: no pull at all');
});

test('target angles match player yaw/pitch convention',()=>{
 const eye={x:0,y:1.6,z:0};
 const ahead=targetAngles(eye,{x:0,y:1.6,z:-10});
 assert.ok(Math.abs(angleDelta(ahead.yaw,0))<1e-9&&Math.abs(ahead.pitch)<1e-9);
 const right=targetAngles(eye,{x:10,y:1.6,z:0});
 assert.ok(right.yaw<0,'enemy to the right is negative yaw (turn right)');
 const above=targetAngles(eye,{x:0,y:6,z:-10});
 assert.ok(above.pitch>0,'enemy above is positive pitch');
});

test('assist requires line of sight and clear smoke, touch + setting gated',()=>{
 assert.match(game,/lineOfSight\(view,chest\)\|\|smokeObscures\(game\.smokes,view,chest\)/);
 assert.match(game,/assistActive=\(\)=>touchEnabled\(\)&&settings\.aimAssist/);
 assert.match(game,/settings\.aimAssist=settings\.aimAssist!==false/);
 assert.ok(html.includes('id="aim-assist"'),'settings toggle exists');
 // Desktop mouse look path carries no assist slowdown.
 const mouse=game.slice(game.indexOf("addEventListener('mousemove'"));
 assert.ok(!mouse.slice(0,400).includes('lookSlowdown'),'mouse look unchanged');
});

test('touch highlight is depth-tested emissive + bands, no wallhack material',()=>{
 assert.match(agents,/setHighlight\(b,!!highlight,\.22\)/);
 assert.match(agents,/setHighlight\(b,true,\.52\)/,'duel keeps stronger rim');
 assert.ok(!agents.includes('depthTest:false'),'highlight never renders through walls');
 assert.match(game,/smokeObscures\(game\.smokes,eye\(game\.player\),eye\(e\)\)\?'off':touchEnabled\(\)/,'highlight suppressed through smoke');
});
