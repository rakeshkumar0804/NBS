import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createGame,step,BLIND_FIRE,blindFirePlan,smokeBlocks,eye} from '../dist/engine.js';
import {smokeObscures} from '../dist/smoke.js';

const base=createGame().enemies[0];
const advance=(g,seconds,input={})=>{const shots=[];for(let t=0;t<seconds;t+=1/60){step(g,input,1/60);shots.push(...g.events.filter(e=>e.type==='enemyShot'));g.events.length=0;}return shots;};
// Enemy north of a thick cloud, player south of it: sight line crosses smoke.
function scene({kind='seen',contactAge=0,alert=1}={}){
 const g=createGame({practice:true,seed:7});
 Object.assign(g.player,{x:40,z:18,y:0,yaw:0,vx:0,vz:0,crouching:true});
 g.smokes=[{id:3,x:40,y:0,z:24,age:5,life:10}];
 g.enemies=[{...base,id:1,x:40,z:32,y:0,yaw:0,alert,lastSeen:{x:40,z:18},contactAge,contactKind:kind,
  searchGoal:{x:40,z:22},patrolRoute:[{x:40,z:22}],cooldown:0,deploy:0,path:[],pathTimer:0,burst:0,aim:0,reloadTime:0,stagger:0,roundsFired:0}];
 return g;
}

test('Thick smoke blocks both ways equally; thin cloud blocks neither',()=>{
 const a={x:40,y:1.6,z:32},b={x:40,y:1.6,z:18};
 const thick=[{id:3,x:40,y:0,z:24,age:5,life:10}];
 assert.equal(smokeObscures(thick,a,b),true);
 assert.equal(smokeObscures(thick,b,a),true,'same segment, same answer');
 const thin=[{id:3,x:40,y:0,z:24,age:0,life:15}];
 assert.equal(smokeObscures(thin,a,b),false);
 assert.equal(smokeObscures(thin,b,a),false);
 const g=scene();assert.equal(smokeBlocks(g,eye(g.player),eye(g.enemies[0])),true);
});

test('Blind plan: only fresh seen/heard contact, only when smoke is the blocker',()=>{
 const g=scene(),e=g.enemies[0];
 const plan=blindFirePlan(g,e,false);
 assert.ok(plan,'fresh seen contact may blind-fire');
 assert.ok(plan.burst>=1&&plan.burst<=BLIND_FIRE.maxBurst,'short burst: '+plan.burst);
 assert.ok(Math.hypot(plan.target.x-40,plan.target.z-18)<=BLIND_FIRE.seenJitter*Math.SQRT2+.01,'aimed at the snapshot, jittered');
 assert.equal(blindFirePlan(g,e,true),null,'can see = normal fire, not blind');
 e.contactAge=BLIND_FIRE.seenWindow+.1;
 assert.equal(blindFirePlan(g,e,false),null,'stale seen memory: no blind fire');
 const heard=scene({kind:'heard',contactAge:BLIND_FIRE.heardWindow-.1});
 assert.ok(blindFirePlan(heard,heard.enemies[0],false),'fresh heard contact may blind-fire');
 heard.enemies[0].contactAge=BLIND_FIRE.heardWindow+.1;
 assert.equal(blindFirePlan(heard,heard.enemies[0],false),null,'stale heard memory: no blind fire');
 const clear=scene();clear.smokes=[];
 assert.equal(blindFirePlan(clear,clear.enemies[0],false),null,'no smoke, no blind fire');
 const quiet=scene({alert:.3});
 assert.equal(blindFirePlan(quiet,quiet.enemies[0],false),null,'barely alerted AI investigates, does not spray');
 assert.ok(BLIND_FIRE.spread>=.25,'blind spread is wide, never precise: '+BLIND_FIRE.spread);
});

test('AI blind-fires at the old spot after a silent move, then stops',()=>{
 const g=scene();
 // Player slips silently sideways behind the cloud before the burst.
 Object.assign(g.player,{x:33,z:18,crouching:true,vx:0,vz:0});
 const shots=advance(g,3);
 const blind=shots.filter(s=>s.blind);
 assert.ok(blind.length>=1&&blind.length<=BLIND_FIRE.maxBurst,'one short blind burst: '+blind.length);
 for(const s of blind){
  assert.ok(Math.hypot(s.point.x-40,s.point.z-18)<Math.hypot(s.point.x-33,s.point.z-18),
   'shots stay near the last seen spot, not the moved player');
 }
 assert.equal(g.player.hp,100,'silent move inside smoke is not tracked or hit');
 // No second burst without fresh contact.
 const more=advance(g,3);
 assert.equal(more.filter(s=>s.blind).length,0,'stops and searches instead of spraying');
});

test('Sprinting in smoke is heard: fresh heard contact allows a blind burst',()=>{
 const g=scene({kind:'heard',contactAge:9,alert:.8});
 g.enemies[0].lastSeen={x:30,z:18};
 // Sprint east-west south of the cloud: footsteps carry through smoke.
 const shots=advance(g,2.5,{forward:0,strafe:1,sprint:true});
 assert.ok(g.enemies[0].contactKind==='heard');
 assert.ok(shots.some(s=>s.blind),'heard sprint draws blind fire at the heard position');
});

test('Player side: highlight, radar, aim assist, readout and tracer all respect smoke',()=>{
 const game=readFileSync(new URL('../dist/game.js',import.meta.url),'utf8');
 assert.match(game,/smokeObscures\(game\.smokes,eye\(game\.player\),eye\(e\)\)\?'off'/,'no enemy highlight through smoke');
 assert.match(game,/game\.duel\|\|smokeObscures\(game\.smokes,eye\(p\),eye\(e\)\)\)continue/,'no radar dot through smoke');
 assert.match(game,/!lineOfSight\(view,chest\)\|\|smokeObscures\(game\.smokes,view,chest\)/,'no aim assist through smoke');
 assert.match(game,/visibleTarget=!!hit\?\.enemy&&!smokeObscures/,'no target readout through smoke');
 assert.match(game,/throughSmoke\?\.18:1/,'muzzle tracer only a faint glow through smoke');
 assert.match(game,/smoke-cover'\)\.style\.opacity.*smokeExposure/,'inside-smoke white-out');
 const index=readFileSync(new URL('../dist/index.html',import.meta.url),'utf8');
 assert.match(index,/blocks sight for you and the enemy equally/,'help says both ways');
 assert.match(index,/blind burst at where it last saw or heard you/,'help explains blind fire');
});

test('Knife cannot track or land through thick smoke',()=>{
 const engine=readFileSync(new URL('../dist/engine.js',import.meta.url),'utf8');
 assert.match(engine,/knifeAware=canSee\|\|\(e\.alert>=\.55&&e\.contactAge<1\.5&&!smokeBlocks/,'no knife raise on smoke-hidden contact');
 assert.match(engine,/combatSight\(g,\{x:e\.x,y:e\.y\+1\.2,z:e\.z\},eye\(p\)\)/,'slash hit check includes smoke');
});
