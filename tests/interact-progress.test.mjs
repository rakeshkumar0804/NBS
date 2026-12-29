import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const html=readFileSync(new URL('../dist/index.html',import.meta.url),'utf8');
const css=readFileSync(new URL('../dist/style.css',import.meta.url),'utf8');
const game=readFileSync(new URL('../dist/game.js',import.meta.url),'utf8');
const objectives=readFileSync(new URL('../dist/objectives.js',import.meta.url),'utf8');
const story=readFileSync(new URL('../dist/story.js',import.meta.url),'utf8');

test('interact prompt has a filling hold progress bar',()=>{
  assert.ok(html.includes('id="interact-progress"'));
  assert.ok(html.includes('id="interact-fill"'));
  assert.ok(html.includes('role="progressbar"'));
  assert.ok(css.includes('#interact-progress{'));
  assert.ok(css.includes('#interact-fill{'));
});

test('bar follows real hold progress and resets when not engaged',()=>{
  assert.ok(game.includes('game.objectives.progress/task.seconds'));
  assert.ok(game.includes("$('interact-fill').style.width=(holdProgress*100)+'%'"));
  assert.ok(game.includes('KEEP HOLDING'));
  assert.ok(game.includes('watch the bar fill'));
  // Release/interruption zeroes progress in both mission and story holds.
  assert.ok(objectives.includes('s.progress=s.engaged?s.progress+dt:0'));
  assert.ok(story.includes('o.progress=o.engaged?o.progress+dt:0'));
});

test('touch prompt says USE and bar hides for press-only prompts',()=>{
  assert.ok(game.includes("touchEnabled()?'USE':'F'"));
  assert.ok(game.includes("$('interact-progress').hidden=!task"));
  assert.ok(html.includes('./game.js?v=39.8'));
  assert.ok(html.includes('./style.css?v=39.8'));
});
