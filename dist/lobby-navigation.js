// Story chapters live on District 09, Dry Dock, Redstone and Citadel; Substation has no chapter (its Story button plays Endless there).
export const STORY_MAPS=['district','harbor','quarry','citadel'];
export const BUILD_VERSION='41.2';
export function mapDestination(mapId,mode='frontline',daily=false,omitMode=false,wave=false){
 const selected=['story','campaign','frontline','duel'].includes(mode)?mode:'frontline';
 const query=new URLSearchParams({map:selected==='duel'?'duel':selected==='story'&&!STORY_MAPS.includes(mapId)?'district':mapId});
 query.set('v',BUILD_VERSION);
 if(!omitMode)query.set('mode',selected);
 if(daily&&selected==='frontline')query.set('challenge','daily');
 else if(wave&&selected==='frontline')query.set('challenge','wave');
 return '?'+query.toString();
}

// Map cards select in place; only pressing Play on a map that is not loaded
// navigates, and it lands straight in the run (play=1 skips title + lobby)
// instead of flashing the title screen and re-rendering the lobby.
export function playDestination(mapId,mode='frontline',{daily=false,wave=false,practice=false,fresh=false,debug=false,hud=false}={}){
 const selected=['story','campaign','frontline','duel'].includes(mode)?mode:'frontline';
 const query=new URLSearchParams({map:selected==='duel'?'duel':selected==='story'&&!STORY_MAPS.includes(mapId)?'district':mapId,mode:selected,v:BUILD_VERSION});
 if(daily&&selected==='frontline')query.set('challenge','daily');
 else if(wave&&selected==='frontline')query.set('challenge','wave');
 query.set(practice?'practice':'play','1');
 if(fresh)query.set('fresh','1');
 if(debug)query.set('debug','1');
 if(hud)query.set('hud','0');
 return '?'+query.toString();
}

const TRAINING_MAPS=['district','harbor','quarry','citadel','substation'];
export function trainingDestination(kind='range',returnMap='district',fresh=false){
 const target=kind==='combat'?'combat':'training',back=TRAINING_MAPS.includes(returnMap)?returnMap:'district';
 return `?map=${target}&return=${encodeURIComponent(back)}&v=${BUILD_VERSION}${fresh?'&fresh=1':''}`;
}
