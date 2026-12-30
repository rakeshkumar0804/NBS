// Live Grid (step 1): Substation only. The yard is split into three
// vertical sectors; each has a breaker. Holding USE/F at a breaker for
// 2 s trips that sector dark for 20 s, then power returns on its own and
// the breaker can be tripped again. Sectors are independent.
//
// Pure simulation: no THREE, no DOM. The engine owns events and AI
// movement; substation-view owns how dark a sector looks.
//
// Vision rule: on Substation an enemy's sight range is capped at 56 m
// while both sides are lit, and at 28 m when the player OR the enemy is
// standing in a dark sector. The cap never raises a short-ranged role
// (a breacher still sees 32 m lit / 28 m dark). Hearing and lastSeen
// memory are deliberately untouched: darkness is a vision effect only.
export const LIVE_GRID=Object.freeze({
 holdSeconds:2,        // USE/F channel, same interrupts as objectives
 darkSeconds:20,       // auto-reset, then re-trippable
 radius:2.5,           // interact range, matches objective tasks
 litVision:56,
 darkVision:28,
 aiKnowledgeSeconds:10, // AI trips only on fresh seen/heard knowledge
 aiMinContactAge:.8,    // not while actively looking at the player
 aiMinKnownDistance:7,  // not when the known position is on top of it
 aiCooldown:30,         // per-enemy, after any attempt
 floorCycle:30,         // a new zone is picked every 30 s
 floorWarning:3,        // siren + sparks before it goes live
 floorLive:5,
 floorDps:15,
 blackoutSeconds:10     // once per match, centre breaker second hold
});
// Marked electric-floor zones (painted hazard plates in the view).
export const FLOOR_ZONES=Object.freeze([
 Object.freeze({id:'west-north',label:'WEST NORTH',x0:-46,x1:-24,z0:-34,z1:-12,y:0}),
 Object.freeze({id:'west-south',label:'WEST SOUTH',x0:-46,x1:-24,z0:12,z1:34,y:0}),
 Object.freeze({id:'deck',label:'TRANSFORMER DECK',x0:-11,x1:11,z0:-11,z1:11,y:2.4}),
 Object.freeze({id:'centre-south',label:'CENTRE SOUTH',x0:-14,x1:14,z0:20,z1:40,y:0}),
 Object.freeze({id:'east-north',label:'EAST NORTH',x0:24,x1:46,z0:-34,z1:-12,y:0}),
 Object.freeze({id:'east-south',label:'EAST SOUTH',x0:24,x1:46,z0:12,z1:34,y:0})
]);
export const inFloorZone=(zone,pos)=>!!zone&&!!pos&&pos.x>=zone.x0&&pos.x<=zone.x1&&pos.z>=zone.z0&&pos.z<=zone.z1&&Math.abs((pos.y||0)-zone.y)<1.2;
// Nearest point safely outside the zone (AI escape goal).
export function floorEscape(zone,pos){
 if(!inFloorZone(zone,pos))return null;
 const options=[{x:zone.x0-2.5,z:pos.z,d:pos.x-zone.x0},{x:zone.x1+2.5,z:pos.z,d:zone.x1-pos.x},
  {x:pos.x,z:zone.z0-2.5,d:pos.z-zone.z0},{x:pos.x,z:zone.z1+2.5,d:zone.z1-pos.z}];
 options.sort((a,b)=>a.d-b.d);const o=options[0];
 return {x:Math.max(-50,Math.min(50,o.x)),z:Math.max(-46,Math.min(46,o.z))};
}
export const GRID_SECTORS=Object.freeze([
 Object.freeze({id:'west',label:'WEST',x0:-52,x1:-18,breaker:Object.freeze({x:-38,z:8,y:0,cabinetX:-38.95})}),
 Object.freeze({id:'centre',label:'CENTRE',x0:-18,x1:18,breaker:Object.freeze({x:10,z:10,y:2.4,cabinetX:10.95})}),
 Object.freeze({id:'east',label:'EAST',x0:18,x1:52,breaker:Object.freeze({x:38,z:-8,y:0,cabinetX:38.95})})
]);
export const sectorAt=x=>x<-18?GRID_SECTORS[0]:x>18?GRID_SECTORS[2]:GRID_SECTORS[1];
export function createLiveGrid(mapId,enabled=true){
 if(mapId!=='substation'||!enabled)return null; // classic mode: no grid at all
 const sectors={};
 for(const s of GRID_SECTORS)sectors[s.id]={dark:false,left:0};
 return {mapId,sectors,hold:{sector:null,progress:0,engaged:false},floor:{phase:'idle',zone:null,left:0,nextIn:LIVE_GRID.floorCycle},blackout:{used:false,left:0}};
}
export const sectorDark=(grid,x)=>!!grid&&grid.sectors[sectorAt(x).id].dark;
// Breaker whose interact point is in range of a position (player or AI).
// Line of sight is the caller's job, exactly like objective prompts.
export function breakerNear(grid,pos){
 if(!grid||!pos)return null;
 for(const sector of GRID_SECTORS){
  const b=sector.breaker,distance=Math.hypot(pos.x-b.x,pos.z-b.z);
  if(distance<=LIVE_GRID.radius&&Math.abs((pos.y||0)-b.y)<1.2)
   return {sector,breaker:b,dark:grid.sectors[sector.id].dark,left:grid.sectors[sector.id].left,distance};
 }
 return null;
}
export function tripSector(grid,sectorId,by='player'){
 if(!grid)return null;
 const state=grid.sectors[sectorId];
 if(!state||state.dark)return null;
 state.dark=true;state.left=LIVE_GRID.darkSeconds;
 const sector=GRID_SECTORS.find(s=>s.id===sectorId);
 return {type:'breakerTripped',sector:sectorId,label:sector.label,by,
  x:sector.breaker.x,y:sector.breaker.y+1.1,z:sector.breaker.z};
}
// One fixed step of timers + the player's hold. `objectiveActive` makes a
// field objective win the interact key; `sight(point)` mirrors the
// objective line-of-sight check. Interrupt list is the objectives list:
// shoot, sprint, jump, heal, reload, weapon switch, throw, dash, or a
// hit taken in the last 0.2 s all reset progress to zero.
export function triggerBlackout(grid,by='player'){
 if(!grid||grid.blackout.used)return null;
 grid.blackout.used=true;grid.blackout.left=LIVE_GRID.blackoutSeconds;
 for(const sector of GRID_SECTORS){const s=grid.sectors[sector.id];s.dark=true;s.left=Math.max(s.left,LIVE_GRID.blackoutSeconds);}
 return {type:'blackout',by,x:10,y:3.5,z:10};
}
// VOLT remote trigger (step 4): from up to 15 m, trip the nearest
// lit breaker; with no lit breaker in range, start the nearest idle
// floor zone. Breakers already dark and a floor already warning/live are
// not valid targets; nothing in range returns null and the caller
// must not spend the cooldown. Distance is to the breaker cabinet
// point / the nearest point of the plate, height ignored for plates
// on the deck so VOLT can trigger the deck plate from the yard.
export function voltRemoteTarget(grid,pos,range=15){
 if(!grid||!pos)return null;
 let best=null;
 for(const sector of GRID_SECTORS){
  if(grid.sectors[sector.id].dark)continue;
  const b=sector.breaker,distance=Math.hypot(pos.x-b.x,pos.z-b.z);
  if(distance<=range&&(!best||distance<best.distance))
   best={kind:'breaker',sector:sector.id,label:sector.label,distance};
 }
 if(!best&&grid.floor.phase==='idle'){
  for(const zone of FLOOR_ZONES){
   const dx=Math.max(zone.x0-pos.x,0,pos.x-zone.x1),dz=Math.max(zone.z0-pos.z,0,pos.z-zone.z1);
   const distance=Math.hypot(dx,dz);
   if(distance<=range&&(!best||distance<best.distance))
    best={kind:'floor',zone:zone.id,label:zone.label,distance};
  }
 }
 return best;
}
export function voltRemoteTrigger(grid,pos,by='player',range=15){
 const target=voltRemoteTarget(grid,pos,range);
 if(!target)return null;
 if(target.kind==='breaker')return tripSector(grid,target.sector,by);
 const zone=FLOOR_ZONES.find(z=>z.id===target.zone);
 grid.floor.zone=zone;grid.floor.phase='warning';grid.floor.left=LIVE_GRID.floorWarning;
 return {type:'floorWarning',zone:zone.id,label:zone.label,by,
  x:(zone.x0+zone.x1)/2,y:zone.y+1,z:(zone.z0+zone.z1)/2};
}
export const floorDamage=(grid,pos,dt)=>grid&&grid.floor.phase==='live'&&inFloorZone(grid.floor.zone,pos)?LIVE_GRID.floorDps*dt:0;
export function updateLiveGrid(grid,{player,input={},dt,active=true,objectiveActive=false,sight=null,random=Math.random}={}){
 const events=[];
 if(!grid)return events;
 for(const sector of GRID_SECTORS){
  const state=grid.sectors[sector.id];
  if(!state.dark)continue;
  state.left-=dt;
  if(state.left<=0){
   state.dark=false;state.left=0;
   events.push({type:'sectorReset',sector:sector.id,label:sector.label,
    x:sector.breaker.x,y:sector.breaker.y+1.1,z:sector.breaker.z});
  }
 }
 // Electric floor cycle: pick every 30 s, 3 s warning, 5 s live.
 const floor=grid.floor;
 if(active){
  if(floor.phase==='idle'){floor.nextIn-=dt;
   if(floor.nextIn<=0){floor.zone=FLOOR_ZONES[Math.min(FLOOR_ZONES.length-1,Math.floor(random()*FLOOR_ZONES.length))];
    floor.phase='warning';floor.left=LIVE_GRID.floorWarning;
    events.push({type:'floorWarning',zone:floor.zone.id,label:floor.zone.label,x:(floor.zone.x0+floor.zone.x1)/2,y:floor.zone.y+1,z:(floor.zone.z0+floor.zone.z1)/2});}}
  else{floor.left-=dt;
   if(floor.left<=0){
    if(floor.phase==='warning'){floor.phase='live';floor.left=LIVE_GRID.floorLive;
     events.push({type:'floorLive',zone:floor.zone.id,label:floor.zone.label,x:(floor.zone.x0+floor.zone.x1)/2,y:floor.zone.y+1,z:(floor.zone.z0+floor.zone.z1)/2});}
    else{floor.phase='idle';floor.nextIn=LIVE_GRID.floorCycle-LIVE_GRID.floorWarning-LIVE_GRID.floorLive;
     events.push({type:'floorSafe',zone:floor.zone.id,label:floor.zone.label});floor.zone=null;}}}
 }
 if(grid.blackout.left>0){grid.blackout.left-=dt;
  if(grid.blackout.left<=0){grid.blackout.left=0;events.push({type:'blackoutEnd'});}}
 const hold=grid.hold,near=active&&!objectiveActive?breakerNear(grid,player):null;
 // Centre breaker second hold (while centre is dark) = total blackout.
 const blackoutHold=!!near&&near.dark&&near.sector.id==='centre'&&!grid.blackout.used;
 const canHold=!!near&&(!near.dark||blackoutHold)&&!!input.interact&&!input.shoot&&!input.sprint&&!input.jump
  &&!player.healing&&!player.reload&&player.switching<=0&&player.throwCooldown<=0
  &&player.dash<=0&&player.damageAgo>.2
  &&(!sight||sight({x:near.breaker.x,y:near.breaker.y+1.1,z:near.breaker.z}));
 if(canHold){
  if(hold.sector!==near.sector.id){hold.sector=near.sector.id;hold.progress=0;}
  hold.engaged=true;hold.progress+=dt;
  if(hold.progress>=LIVE_GRID.holdSeconds){
   const event=blackoutHold?triggerBlackout(grid,'player'):tripSector(grid,near.sector.id,'player');
   if(event)events.push(event);
   hold.sector=null;hold.progress=0;hold.engaged=false;
  }
 }else{
  hold.sector=near&&(!near.dark||blackoutHold)?near.sector.id:null;
  hold.progress=0;hold.engaged=false;
 }
 return events;
}
// Enemy sight cap on Substation; other maps keep their profile range.
export function visionRange(grid,enemy,player,profileRange){
 if(!grid)return profileRange;
 const dark=sectorDark(grid,enemy.x)||sectorDark(grid,player.x);
 return Math.min(profileRange,dark?LIVE_GRID.darkVision:LIVE_GRID.litVision);
}
// A shooter in a dark sector gives himself away: bigger, longer flash
// plus a brief depth-tested marker (rendered by agents-view, so cover
// still hides it — this is a reveal, not a wallhack).
export function muzzleReveal(grid,enemy){
 const dark=sectorDark(grid,enemy.x);
 return {dark,flashScale:dark?2.8:1,revealSeconds:dark?.22:.065};
}
// Knowledge-limited AI breaker use. The AI may trip a breaker only when
// it is standing at that breaker, is not currently looking at the
// player, and its last seen/heard position for the player is fresh and
// inside the same sector. No knowledge, stale knowledge, knowledge of
// another sector, or standing elsewhere all mean no trip.
export function aiBreakerDecision(grid,{enemy,lastSeen=null,contactAge=99,alert=0,canSee=false,ready=true}={}){
 if(!grid||!enemy||!ready||canSee||!lastSeen)return null;
 if(alert<.55||contactAge<LIVE_GRID.aiMinContactAge||contactAge>LIVE_GRID.aiKnowledgeSeconds)return null;
 const near=breakerNear(grid,enemy);
 if(!near||near.dark)return null;
 if(sectorAt(lastSeen.x).id!==near.sector.id)return null;
 if(Math.hypot(lastSeen.x-enemy.x,lastSeen.z-enemy.z)<=LIVE_GRID.aiMinKnownDistance)return null;
 return near.sector.id;
}
export const createAiHold=sectorId=>({sector:sectorId,progress:0});
// AI channels for the same 2 s as the player. Leaving the breaker,
// staggering, reloading or a grenade threat (the engine folds those
// into `valid`) interrupts and resets it.
export function stepAiHold(grid,hold,dt,valid){
 if(!grid||!hold)return 'interrupted';
 if(!valid||grid.sectors[hold.sector].dark)return 'interrupted';
 hold.progress+=dt;
 return hold.progress>=LIVE_GRID.holdSeconds?'tripped':'holding';
}
