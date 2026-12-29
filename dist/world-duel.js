// Green Hollow — the Duel arena. 60x60 m grassland, original layout.
// The map is 180-degree rotationally symmetric: every cover piece at (x,z)
// has a twin at (-x,-z), the hill (NW) mirrors the broken house (SE), and
// the two spawns are the same walking distance from the true centre zone.
// Spawns swap every round, so neither side keeps the hill/house advantage.
const c=(x,z,w,d,h=1.2,kind='barrier',y=0)=>({x,z,w,d,h,kind,y});
// Rotational twin helper: pair(x,z,...) emits both (x,z) and (-x,-z).
const pair=(x,z,w,d,h,kind)=>[c(x,z,w,d,h,kind),c(-x,-z,w,d,h,kind)];
export const DUEL_SPAWNS=[{x:0,z:26,yaw:0},{x:0,z:-26,yaw:Math.PI}];
export const DUEL_ZONE={x:0,z:0,radius:5,label:'Centre zone'};
// Bushes (Phase 4): no collision (you can walk through), but the foliage
// volume hides both sides equally — duelBushBlocks() in duel.js runs the
// same segment test whichever direction you look, and the rendered foliage
// is opaque, so the player cannot see the AI through a bush either.
export const DUEL_BUSHES=[[-27,-6],[-27,4],[-25,10],[27,6],[27,-4],[25,-10],[-9,24],[9,-24],[22,-24],[-22,24],[-24,-4],[24,4]].map(([x,z])=>({x,z,r:1.35,h:1.8}));
export const DUEL_SEARCH=[{x:-18,z:-16},{x:18,z:16},{x:6,z:-6},{x:-6,z:6},{x:-27,z:0},{x:27,z:0},{x:-14,z:8},{x:14,z:-8},{x:0,z:-14},{x:0,z:14}];
export const DUEL_WORLD={
 ARENA:{x0:-30,x1:30,z0:-30,z1:30},PLAYER_SPAWN:{x:0,z:26},
 ZONES:[{name:'SOUTH SPAWN',x:0,z:26},{name:'NORTH SPAWN',x:0,z:-26},{name:'CENTRE FIELD',x:0,z:0},{name:'THE HILL',x:-18,z:-16},{name:'BROKEN HOUSE',x:18,z:16},{name:'WEST DITCH',x:-27,z:0},{name:'EAST DITCH',x:27,z:0}],
 COVER:[
  c(-29.7,0,.6,60,3,'perimeter'),c(29.7,0,.6,60,3,'perimeter'),c(0,-29.7,60,.6,3,'perimeter'),c(0,29.7,60,.6,3,'perimeter'),
  // Centre field: two tall crates break the spawn-to-spawn sightline, so
  // neither side sees the other at round start. Logs and low walls give
  // crossing cover without making the middle safe.
  ...pair(0,-3,4,1.6,2,'crate'),...pair(-4.5,0,1.6,2,1.3,'crate'),...pair(0,-6,4,1,1,'log'),...pair(-8,-3,1,5,1.25,'wall'),
  ...pair(-14,2,3,3,1.8,'rock'),...pair(-10,12,2,2,1.15,'crate'),...pair(20,2,2.4,2.4,1.3,'crate'),
  ...pair(-4,18,3,1,1.15,'log'),...pair(-20,14,.55,.55,4.2,'tree'),...pair(-6,-20,.55,.55,4.2,'tree'),
  ...pair(16,-18,.55,.55,4.2,'tree'),...pair(-16,22,3,1.4,1.25,'wall'),...pair(10,20,2,2,1.15,'crate'),
  ...pair(-22,-2,2,2,1.15,'crate'),
  // Approach rows (2026-12-29): tall staggered walls between each spawn and
  // the centre, so the run in is cover-to-cover instead of one open lane
  // where the first burst ends the round. Rotational pairs keep both
  // approaches identical; gaps at x=0 and the far sides keep routes open.
  ...pair(-7,10,4.5,1.2,1.9,'wall'),...pair(7,16,4.5,1.2,1.9,'wall'),
  ...pair(-14,17,1.2,5,1.9,'wall'),...pair(14,7,1.2,5,1.9,'wall'),
  // Broken house (SE): solid cover, two doors and a window — three ways in,
  // so one grenade or one angle never seals it. Half roof (ROOFS below).
  c(14.5,10,5,.55,3,'wall'),c(22,10,4,.55,3,'wall'),
  c(13.5,22,3,.55,3,'wall'),c(21,22,6,.55,3,'wall'),
  c(12,12.5,.55,5,3,'wall'),c(12,20,.55,4,3,'wall'),
  c(24,12.5,.55,5,3,'wall'),c(24,19.5,.55,5,3,'wall'),
  c(24,16,.55,2,1,'wall'),c(24,16,.55,2,1.3,'wall',1.7),
  c(18,16,2,2,1.15,'crate'),c(15,13,1.6,1.6,1,'crate'),
  // Hill dressing (NW): rocks and a crate on top, low wall at the foot.
  c(-21,-19,2.4,2.4,1.4,'rock',2.2),c(-15,-13,2,2,1.15,'crate',2.2),c(-18,-8.5,5,1,1.1,'wall'),
  // Ditches (west/east edges): low banks form a hidden flank lane that is
  // longer than the centre route. Gaps at both ends and the middle.
  c(-28.4,-9,.7,10,.95,'wall'),c(-28.4,9,.7,10,.95,'wall'),c(-25.6,-1,.7,8,.95,'wall'),
  c(28.4,9,.7,10,.95,'wall'),c(28.4,-9,.7,10,.95,'wall'),c(25.6,1,.7,8,.95,'wall')
 ],
 PLATFORMS:[{x0:-24,x1:-12,z0:-22,z1:-10,h:2.2}],
 // Two ways up the hill: south slope and east slope. Climbing either one
 // leaves you exposed, which is the price of the long sight lines on top.
 RAMPS:[{x0:-20,x1:-16,z0:-10,z1:-4,h:2.2},{x0:-12,x1:-6,z0:-18,z1:-14,h:2.2,axis:'x',high:'min'}],
 ROOFS:[{x:18,z:13,w:12.6,d:6.6,y:3.25}],
 SUPPLIES:[],BARRELS:[],
 SPAWNS:DUEL_SPAWNS.map(s=>({x:s.x,z:s.z})),
 PATROLS:DUEL_SEARCH,
 MISSIONS:[{id:'duel',name:'Duel — Green Hollow',area:'1v1 vs AI',target:1,cap:1,threat:3,spawn:{x:0,z:26,yaw:0},focus:{x:0,z:0},tasks:[{kind:'hold',label:'Centre zone',x:0,z:0,y:0,seconds:5,radius:5}],extraction:{x:0,z:0,label:'Centre zone'},brief:'First to 5 rounds. Same kit both sides.',intel:'No medkits, no regen. At 30s the centre zone opens.'}]
};
