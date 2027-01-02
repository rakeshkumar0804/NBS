import test from 'node:test';import assert from 'node:assert/strict';
import {gaitFor,surfaceFor,panFor,bearingFor,audibleStep,aiHearingRadius,WALL_FACTOR} from '../dist/footsteps.js';
import {footstepHearing} from '../dist/engine.js';
test('footsteps: gait by speed, crouch nearly silent, sprint loud',()=>{
 assert.equal(gaitFor({speed:9.6}),'sprint');assert.equal(gaitFor({speed:6.9}),'walk');
 assert.equal(gaitFor({speed:3.6}),'slow');assert.equal(gaitFor({speed:3.5,crouching:true}),'crouch');
 assert.equal(gaitFor({speed:0}),'still');
 assert.ok(aiHearingRadius({gait:'crouch'})<=2,'AI hears crouch only point-blank');
 assert.ok(aiHearingRadius({gait:'sprint'})>aiHearingRadius({gait:'walk'}));
 assert.equal(footstepHearing({speed:3.5,crouching:true}),2);
});
test('footsteps: surface per map, elevated is metal',()=>{
 assert.equal(surfaceFor('duel',0),'grass');assert.equal(surfaceFor('district',0),'concrete');
 assert.equal(surfaceFor('citadel',0),'concrete');assert.equal(surfaceFor('harbor',0),'concrete');
 assert.equal(surfaceFor('substation',0),'concrete');assert.equal(surfaceFor('quarry',0),'sand');
 assert.equal(surfaceFor('harbor',2.4),'metal');assert.equal(surfaceFor('duel',2),'metal');
});
test('footsteps: pan and cue bearing left/right/ahead',()=>{
 assert.ok(panFor(0,5,0)>.9,'east of north-facing listener pans right');
 assert.ok(panFor(0,-5,0)<-.9,'west pans left');
 assert.equal(panFor(0,0,-5),0,'ahead is centred');
 assert.ok(bearingFor(0,5,0)>1.4,'cue sector right');assert.ok(bearingFor(0,-5,0)<-1.4,'cue sector left');
 assert.equal(bearingFor(0,0,-5),0,'cue ahead');
});
test('footsteps: player hears enemy by gait, walls muffle, HUSH silent',()=>{
 assert.ok(audibleStep({gait:'sprint',distance:20}).audible,'sprint heard far');
 assert.ok(!audibleStep({gait:'crouch',distance:8}).audible,'crouch not heard at 8m');
 assert.ok(audibleStep({gait:'walk',distance:12}).audible);
 assert.ok(!audibleStep({gait:'walk',distance:12,occluded:true}).audible,'wall cuts walk radius');
 assert.ok(audibleStep({gait:'walk',distance:6,occluded:true}).volume<audibleStep({gait:'walk',distance:6}).volume,'wall quieter');
 assert.ok(!audibleStep({gait:'sprint',distance:3,silent:true}).audible,'HUSH step inaudible');
 assert.equal(aiHearingRadius({gait:'sprint',silent:true}),0,'AI hears no HUSH step');
 assert.equal(aiHearingRadius({gait:'walk',occluded:true}),10*WALL_FACTOR);
});
