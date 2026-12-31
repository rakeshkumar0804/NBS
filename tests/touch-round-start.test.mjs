import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
const css=readFileSync(new URL('../dist/style.css',import.meta.url),'utf8');
test('touch round start shows only heading and countdown, bounded centre',()=>{
 assert.match(css,/body\.touch-active #zone-prompt\{top:calc\(48px[^}]*width:min\(420px,56vw\)/);
 assert.match(css,/body\.touch-active #zone-prompt small,body\.touch-active #zone-prompt span\{display:none!important\}/);
 assert.match(css,/body\.touch-active #round-banner\{top:calc\(84px[^}]*min-width:0;width:min\(420px,56vw\)/);
 assert.match(css,/body\.touch-active #banner-detail\{display:none!important\}/);
 // geometry: heading 48..72, banner 84..~134; peek buttons top at 740x360 is 136, frag row x<=156 vs banner x>=163
 for(const [w,h] of [[844,390],[740,360],[932,430]]){
   const bw=Math.min(420,w*.56),x=(w-bw)/2;
   assert.ok(x>156||h>400,`${w} banner clears frag row`);
   assert.ok(84+50<h-178-46||w===932,`${w}x${h} banner above peek buttons`);
   assert.ok(x+bw<w-122,`${w} banner clears right cluster`);
 }
 // daily-reward toast sits below the banner band (84..~134), clear of radio (42..~86)
 assert.match(css,/body\.touch-active #toast\{top:calc\(140px/);
 // desktop rules untouched: base banner still has detail styling
 assert.match(css,/#round-banner>small\{display:block/);
});
