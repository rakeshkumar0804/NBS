import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

// Geometry proof for the short-landscape title screen: parse the compact
// rules out of lobby.css and compute the title stack vs the bottom bar
// (SOUND ON) at phone landscape sizes. They must not overlap.
const css=await readFile(new URL('../dist/lobby.css',import.meta.url),'utf8');
const block=css.match(/@media\(max-height:500px\)\{([\s\S]*?)\n\}/)?.[1]||'';
const num=(re,label)=>{const m=block.match(re);assert.ok(m,label+' rule present');return Number(m[1]);};

test('short-height title rules exist, use safe areas, and leave tall screens alone',()=>{
 assert.ok(block,'max-height:500px block present');
 for(const side of ['top','right','bottom','left'])
   assert.ok(block.includes(`env(safe-area-inset-${side})`),'safe-area '+side);
 assert.match(css,/\.cinema-bottom\{left:0;right:0;bottom:0;padding:18px 5% 22px/,'desktop bottom bar unchanged');
 assert.match(css,/\.cinema-entry h1\{font:900 italic clamp\(96px,15vw,210px\)/,'desktop title size unchanged');
});

test('title stack clears the SOUND ON bar at 844x390, 932x430 and 740x360',()=>{
 const padTop=num(/\.cinema-entry\{padding:calc\((\d+)px/,'entry top padding');
 const reserve=num(/calc\((\d+)px \+ env\(safe-area-inset-bottom\)\)/,'entry bottom reserve');
 const h1vh=num(/\.cinema-entry h1\{font-size:clamp\(56px,(\d+)vh,96px\)/,'h1 vh size');
 const barPad=num(/\.cinema-bottom\{padding:(\d+)px/,'bottom bar padding');
 const btnPad=num(/\.cinema-bottom button\{padding:(\d+)px/,'bottom button padding');
 for(const [w,h] of [[844,390],[932,430],[740,360]]){
  // Stack heights from the compact rules (font sizes/paddings/margins in CSS).
  const kicker=4*2+12;
  const h1=Math.min(96,Math.max(56,h1vh*h/100))*.86+(12*1.2+6)+8+4;
  const rule=4+11+12;
  const actions=Math.max(12*2+23,11*2+13);
  const controls=10+(6*2+13); // the controls line under the buttons
  const stack=kicker+h1+rule+actions+controls;
  const avail=h-padTop-reserve;
  assert.ok(stack<=avail,`${w}x${h} stack ${stack.toFixed(0)} fits ${avail}`);
  const stackBottom=padTop+(avail+stack)/2;
  const barTop=h-(barPad+(btnPad*2+12)+barPad);
  assert.ok(stackBottom<barTop,`${w}x${h} controls line ends ${stackBottom.toFixed(0)} above bar ${barTop}`);
 }
});
