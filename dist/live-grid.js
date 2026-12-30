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
 aiCooldown:30          // per-enemy, after any attempt
});
export const GRID_SECTORS=Object.freeze([
 Object.freeze({id:'west',label:'WEST',x0:-52,x1:-18,breaker:Object.freeze({x:-38,z:8,y:0,cabinetX:-38.95})}),
 Object.freeze({id:'centre',label:'CENTRE',x0:-18,x1:18,breaker:Object.freeze({x:10,z:10,y:2.4,cabinetX:10.95})}),
 Object.freeze({id:'east',label:'EAST',x0:18,x1:52,breaker:Object.freeze({x:38,z:-8,y:0,cabinetX:38.95})})
]);
export const sectorAt=x=>x<-18?GRID_SECTORS[0]:x>18?GRID_SECTORS[2]:GRID_SECTORS[1];
export function createLiveGrid(mapId){
 if(mapId!=='substation')return null;
 const sectors={};
 for(const s of GRID_SECTORS)sectors[s.id]={dark:false,left:0};
 return {mapId,sectors,hold:{sector:null,progress:0,engaged:false}};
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
export function updateLiveGrid(grid,{player,input={},dt,active=true,objectiveActive=false,sight=null}={}){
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
 const hold=grid.hold,near=active&&!objectiveActive?breakerNear(grid,player):null;
 const canHold=!!near&&!near.dark&&!!input.interact&&!input.shoot&&!input.sprint&&!input.jump
  &&!player.healing&&!player.reload&&player.switching<=0&&player.throwCooldown<=0
  &&player.dash<=0&&player.damageAgo>.2
  &&(!sight||sight({x:near.breaker.x,y:near.breaker.y+1.1,z:near.breaker.z}));
 if(canHold){
  if(hold.sector!==near.sector.id){hold.sector=near.sector.id;hold.progress=0;}
  hold.engaged=true;hold.progress+=dt;
  if(hold.progress>=LIVE_GRID.holdSeconds){
   const event=tripSector(grid,near.sector.id,'player');
   if(event)events.push(event);
   hold.sector=null;hold.progress=0;hold.engaged=false;
  }
 }else{
  hold.sector=near&&!near.dark?near.sector.id:null;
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
