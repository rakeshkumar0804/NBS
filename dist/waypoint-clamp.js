// Keep the objective/zone marker out of HUD areas. The projected point is
// first clamped to a central band, then moved to the nearest candidate
// position whose marker box clears every HUD exclusion rect for the layout.
// Direction is preserved as closely as possible: candidates are scored by
// distance from the original projected point.
export function waypointExclusions(width,height,touch){
 if(touch)return[
  {name:'minimap-health-utility',x:0,y:0,w:265,h:195},
  {name:'stick-peek',x:0,y:height-235,w:270,h:235},
  {name:'objective-radio-banner',x:width/2-285,y:0,w:570,h:140},
  {name:'pause-gyro',x:width-145,y:0,w:145,h:60},
  {name:'ammo-buttons',x:width-300,y:height-270,w:300,h:270},
 ];
 return[
  {name:'radar-assignment',x:0,y:0,w:330,h:Math.min(430,height*.62)},
  {name:'health-equipment',x:0,y:height-250,w:360,h:250},
  {name:'combat-top',x:width/2-330,y:0,w:660,h:120},
  {name:'run-clock',x:width-300,y:0,w:300,h:150},
  {name:'ammo-weapons',x:width-450,y:height-255,w:450,h:255},
 ];
}
export function clampWaypoint(leftPct,topPct,{width=1280,height=720,touch=false}={}){
 // A non-finite projection (degenerate camera math) must park the marker
 // at screen centre, never at a NaN-scored edge candidate.
 if(!Number.isFinite(leftPct)||!Number.isFinite(topPct)||!(width>0)||!(height>0))return{left:50,top:50};
 const halfW=touch?38:38,halfH=touch?46:48;
 const minX=touch?width*.20:width*.16,maxX=touch?width*.80:width*.84;
 const minY=touch?height*.24:height*.23,maxY=touch?height*.68:height*.72;
 const ox=Math.max(minX,Math.min(maxX,leftPct/100*width));
 const oy=Math.max(minY,Math.min(maxY,topPct/100*height));
 const rects=waypointExclusions(width,height,touch);
 const clears=(x,y)=>x-halfW>=4&&x+halfW<=width-4&&y-halfH>=4&&y+halfH<=height-4&&
  rects.every(r=>x+halfW<=r.x||x-halfW>=r.x+r.w||y+halfH<=r.y||y-halfH>=r.y+r.h);
 if(clears(ox,oy))return{left:ox/width*100,top:oy/height*100};
 const xs=new Set([ox]),ys=new Set([oy]);
 for(const r of rects){xs.add(r.x-halfW-6);xs.add(r.x+r.w+halfW+6);ys.add(r.y-halfH-6);ys.add(r.y+r.h+halfH+6);}
 let best=null;
 for(const x of xs)for(const y of ys){
  const cx=Math.max(halfW+4,Math.min(width-halfW-4,x));
  const cy=Math.max(halfH+4,Math.min(height-halfH-4,y));
  if(!clears(cx,cy))continue;
  const d=(cx-ox)**2+(cy-oy)**2;
  if(!best||d<best.d)best={x:cx,y:cy,d};
 }
 // Fallback: screen centre always clears the side/top/bottom HUD zones.
 const fx=best?best.x:width/2,fy=best?best.y:height/2;
 return{left:fx/width*100,top:fy/height*100};
}
