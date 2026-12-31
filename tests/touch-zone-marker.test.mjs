import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
import {clampWaypoint,waypointExclusions} from '../dist/waypoint-clamp.js';
const ui=readFileSync(new URL('../dist/objective-ui.js',import.meta.url),'utf8');
function assertClears(width,height,touch){
 const halfW=38,halfH=touch?46:48,rects=waypointExclusions(width,height,touch);
 for(let lp=0;lp<=100;lp+=4)for(let tp=0;tp<=100;tp+=4){
  const{left,top}=clampWaypoint(lp,tp,{width,height,touch});
  const x=left/100*width,y=top/100*height;
  for(const r of rects)
   assert.ok(x+halfW<=r.x||x-halfW>=r.x+r.w||y+halfH<=r.y||y-halfH>=r.y+r.h,
    `marker ${lp},${tp} -> ${x.toFixed(0)},${y.toFixed(0)} overlaps ${r.name} at ${width}x${height} touch=${touch}`);
 }
}
test('zone marker never overlaps HUD areas on phone landscape sizes',()=>{
 for(const[w,h]of[[844,390],[740,360],[932,430]])assertClears(w,h,true);
 // the reported case: far right + low projection must leave the ammo/buttons corner
 const{left,top}=clampWaypoint(84,72,{width:844,height:390,touch:true});
 assert.ok(left/100*844+38<=844-300||top/100*390+46<=390-270,'marker clear of K-30 ammo label corner');
});
test('zone marker stays directionally useful and desktop clears its HUD too',()=>{
 const right=clampWaypoint(95,50,{width:844,height:390,touch:true});
 const left=clampWaypoint(5,50,{width:844,height:390,touch:true});
 assert.ok(right.left>55,'right objective still points right');
 assert.ok(left.left<45,'left objective still points left');
 const centre=clampWaypoint(50,50,{width:844,height:390,touch:true});
 assert.ok(Math.abs(centre.left-50)<2&&Math.abs(centre.top-50)<2,'centred objective unchanged');
 for(const[w,h]of[[1920,1080],[1366,768],[1280,720]])assertClears(w,h,false);
});
test('objective UI routes marker through the clamp with touch detection',()=>{
 assert.match(ui,/clampWaypoint\(left,top,\{width:innerWidth,height:innerHeight,touch:document\.body\.classList\.contains\('touch-active'\)\}\)/);
});

test('marker clamp survives non-finite projections and more screen sizes',()=>{
 for(const bad of [[NaN,50],[50,Infinity],[-Infinity,NaN]])
  assert.deepEqual(clampWaypoint(bad[0],bad[1],{width:844,height:390,touch:true}),{left:50,top:50});
 assert.deepEqual(clampWaypoint(50,50,{width:0,height:0}),{left:50,top:50});
 for(const[w,h]of[[667,375],[1024,768],[1180,820]])assertClears(w,h,true);
 for(const[w,h]of[[2560,1080],[1024,600]])assertClears(w,h,false);
});
