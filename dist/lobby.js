import {createArmoryPreview} from './armory-preview.js?v=43.2';
import {mapDestination,trainingDestination,STORY_MAPS} from './lobby-navigation.js?v=43.2';
import {MAPS,DUEL_MAP,progressStorageKey} from './map-catalog.js?v=43.2';
import {STORY_CHAPTERS,STORY_ORDER,storyChapterAccess,cleanStorySave} from './story.js?v=43.2';
import {loadProfile,profileSummary} from './progression.js?v=43.2';
const $=id=>document.getElementById(id);
// Banner line follows the selected mode so it never describes story flow
// while Endless/Missions is selected.
export function bannerLine(map,runMode){
 if(map.training||map.combatTraining||map.duel)return map.route||map.description;
 if(runMode==='duel')return 'Pick a primary → win 5 rounds → centre zone at 30s';
 if(runMode==='story')return map.route||map.description;
 if(runMode==='campaign')return 'Eight operations → clear objectives → earn your exit';
 return 'Survive → hold zones → bank your score';
}
const CHAPTER_LABEL={district:['CHAPTER 01','Dead Air'],harbor:['CHAPTER 02','Unlisted Cargo'],quarry:['CHAPTER 03','Dustline'],citadel:['CHAPTER 04','The Signal Source']};
export function createLobbyUI({map,settings,getRunMode,getStartHere,sound,onWeaponSelect,onMapSelect,getMapPreview}){
 let pane=null,returnFocus=null,preview=null;
 // The loaded map (world/engine) is fixed at boot. Card clicks only change
 // this selection in place: no reload, no title flash. Play on a different
 // map navigates once, straight into the run. In Story the picked map IS
 // the chapter you play (locked until the previous chapter is cleared);
 // Substation has no chapter, so its button plays Endless there.
 let selectedMapId=map.id;
 const selectedMap=()=>MAPS.find(m=>m.id===selectedMapId)||map;
 const freshSim=new URLSearchParams(location.search).get('fresh')==='1';
 const move=(id,slot)=>$(slot).append($(id));
 move('game-mode-switch','lobby-mode-slot');move('start','lobby-start-slot');move('map-options','lobby-map-slot');
 $('lobby-difficulty-slot').append(document.querySelector('.difficulty-row'));move('survival-note','lobby-difficulty-slot');
 move('loadout-options','lobby-weapons-slot');$('lobby-magazine-slot').append(document.querySelector('.magazine-row'));
 move('lobby-loadout','lobby-armory-slot');$('lobby-loadout').open=true;
 $('lobby-run-slot').append(document.querySelector('.frontline-run-choice'));move('training-menu-options','lobby-drill-slot');
 for(const id of ['story-board','campaign-board','duel-board','training-menu','combat-training-menu'])move(id,'lobby-deployment-pane');
 move('training-link','lobby-range-slot');move('practice','lobby-explore-slot');move('foundry-tour','lobby-explore-slot');
 $('training-link').querySelector('span').textContent='Target range';$('training-link').querySelector('small').textContent='Aim, recoil & grenade drills';
 move('opening-replay','lobby-replay-slot');move('controls-button','lobby-guide-slot');
 $('controls-button').textContent='CONTROLS';$('opening-replay').textContent='Replay intro ▷';
 const profileEl=document.createElement('section');profileEl.className='lobby-profile';profileEl.setAttribute('aria-label','Operator profile');
 // Profile (LV / XP bar / streak / badges) lives in the top bar now,
 // between the wordmark and the sound/settings actions.
 const profileSlot=$('lobby-profile-slot');
 if(profileSlot)profileSlot.append(profileEl);
 else{const lobbyHeading=document.querySelector('.lobby-heading');lobbyHeading?.after?.(profileEl);}
 function renderProfile(){
  const summary=profileSummary(loadProfile(freshSim?null:localStorage));
  profileEl.replaceChildren();
  const el=(tag,className,text)=>{const node=document.createElement(tag);if(className)node.className=className;if(text!==undefined)node.textContent=text;return node;};
  const add=(parent,...kids)=>{for(const kid of kids)parent.appendChild(kid);};
  const level=el('div','profile-level');add(level,el('b',null,'LV '+summary.level),el('span',null,summary.title));
  const xp=el('div','profile-xp'),xpRow=el('div','profile-xp-row');
  add(xpRow,el('span',null,summary.xp.toLocaleString()+' XP'),
   el('span',null,summary.need?summary.toNext.toLocaleString()+' to LV '+(summary.level+1):'MAX LEVEL'));
  const bar=el('div','profile-bar'),fill=el('i');fill.style.width=summary.pct+'%';bar.appendChild(fill);
  bar.setAttribute('role','progressbar');bar.setAttribute('aria-valuenow',String(summary.pct));
  bar.setAttribute('aria-valuemin','0');bar.setAttribute('aria-valuemax','100');
  bar.setAttribute('aria-label',`Level ${summary.level} progress`);
  add(xp,xpRow,bar);
  if(summary.lastGain)xp.appendChild(el('small','profile-last',`Last: +${summary.lastGain.xp} XP · ${summary.lastGain.label} · ${summary.lastGain.day}`));
  const streak=el('div','profile-streak');
  add(streak,el('b',null,String(summary.streak)),el('span',null,'day streak'),
   el('small',null,summary.dailyClaimed?'Daily reward claimed ✓':summary.streakAtRisk?'Play today to keep it':'Daily reward waiting'));
  const badges=el('div','profile-badges');
  if(summary.badges.length){
   for(const badge of summary.badges.slice(-8)){
    const chip=el('span','profile-badge',`${badge.icon} ${badge.label}`);chip.title=`${badge.label} — ${badge.desc}`;chip.setAttribute('aria-label',`${badge.label}: ${badge.desc}`);badges.appendChild(chip);
   }
   badges.appendChild(el('small',null,`${summary.badges.length}/${summary.badgeTotal} badges`));
  }else badges.appendChild(el('small',null,'No badges yet — clear a mission'));
  add(profileEl,level,xp,streak,badges);
 }
 $('lobby-map-name').textContent=map.name;$('lobby-map-description').textContent=map.route||map.description;
 $('lobby-map-tag').textContent=map.training?'TARGET RANGE':map.combatTraining?'COMBAT TRAINING':map.tag;
 // Mode/Map setup panel: the map cards, mode/weapon/difficulty/mission
 // controls live in an expandable panel above the bottom bar, so the
 // stage and character rail own the lobby. START stays outside it.
 const setupPanel=$('lobby-setup-panel'),setupToggle=$('lobby-setup-toggle');
 const closeSetup=()=>{if(setupPanel)setupPanel.hidden=true;setupToggle?.setAttribute('aria-expanded','false');};
 if(setupToggle&&setupPanel){
  setupToggle.onclick=()=>{const open=setupPanel.hidden;setupPanel.hidden=!open;setupToggle.setAttribute('aria-expanded',String(open));sound.start();sound.sound('weapon');};
  setupPanel.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();closeSetup();setupToggle.focus();}});
 }
 const close=(restore=true)=>{
  closeSetup();
  if(!pane)return;pane=null;$('lobby-drawer').hidden=true;$('lobby-shell').inert=false;$('masthead').inert=false;
  $('lobby-armory').setAttribute('aria-expanded','false');$('lobby-training').setAttribute('aria-expanded','false');
  if(restore&&returnFocus?.isConnected&&!returnFocus.closest('[hidden]'))returnFocus.focus();
 };
 const open=which=>{
  closeSetup();
  returnFocus=document.activeElement;pane=which;sound.start();sound.sound('weapon');
  $('lobby-drawer').hidden=false;$('lobby-shell').inert=true;$('masthead').inert=true;
  for(const name of ['armory','training','deployment'])$('lobby-'+name+'-pane').hidden=name!==which;
  const runMode=getRunMode(),headerMap=runMode==='duel'?DUEL_MAP:selectedMap();
  const titles={armory:'Weapon details',training:'Training',deployment:map.training?'Target range':map.combatTraining?'Combat academy':runMode==='duel'?'Duel briefing':runMode==='story'?'Black Signal':runMode==='frontline'?'Endless: rules & records':'Mission briefing'};
  $('lobby-drawer-title').textContent=titles[which];$('lobby-drawer-eyebrow').textContent='NBS / '+(map.training||map.combatTraining?map.name:headerMap.name).toUpperCase();
  $('lobby-drawer-summary').textContent=which==='armory'?'Choose your weapon in the lobby. Switch with 1–7 in a match (7 is the knife).':which==='training'?'Choose a dedicated aim range, live-fire arena or free-roam route.':'Your progress is saved on this browser.';
  $('lobby-armory').setAttribute('aria-expanded',String(which==='armory'));$('lobby-training').setAttribute('aria-expanded',String(which==='training'));
  $('lobby-drawer-close').focus();$('lobby-drawer').querySelector('.drawer-scroll').scrollTop=0;
  if(which==='armory'){preview??=createArmoryPreview($('lobby-weapon-canvas'));preview.show(settings.weapon,settings.extendedMags);}
 };
 $('lobby-armory').onclick=()=>open('armory');$('lobby-loadout-shortcut').onclick=()=>open('armory');
 for(const button of $('armory-weapon-options').querySelectorAll('button[data-weapon]'))button.onclick=()=>onWeaponSelect?.(button.dataset.weapon);
 $('lobby-training').onclick=()=>open('training');
 $('lobby-configure').onclick=()=>open('deployment');$('lobby-play').onclick=()=>{close();closeSetup();$('start').focus();};
 $('lobby-mission-select').onchange=e=>$('mission-list').querySelector('[data-mission="'+e.target.value+'"]')?.click();
 for(const id of ['lobby-drawer-close','lobby-drawer-backdrop','lobby-drawer-done'])$(id).onclick=()=>close();
 $('lobby-drawer').addEventListener('keydown',e=>{
  if(e.key!=='Tab')return;
  const items=[...$('lobby-drawer').querySelectorAll('button:not([disabled]),a[href],select,input,summary')].filter(el=>el.tabIndex>=0&&el.getClientRects().length),first=items[0],last=items.at(-1);
  if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}
 });
 $('training-menu-options').addEventListener('click',()=>render());
 // Map cards are real links (shareable, middle-click works) but a plain
 // click selects in place. Training worlds keep navigation: leaving the
 // range for a battlefield is a different world, not a selection change.
 $('map-options').addEventListener('click',e=>{
  if(map.training||map.combatTraining)return;
  if(getRunMode()==='duel'){e.preventDefault();return;}
  if(e.defaultPrevented||e.button>0||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;
  const link=e.target.closest?.('a.map-choice');if(!link)return;
  const id=link.dataset.map||new URL(link.href).searchParams.get('map');
  if(!MAPS.some(m=>m.id===id))return;
  e.preventDefault();
  selectMap(id);
 });
 function selectMap(id){
  if(!MAPS.some(m=>m.id===id))return;
  selectedMapId=id;
  const url=new URL(location.href);
  url.searchParams.set('map',id);
  url.searchParams.delete('play');url.searchParams.delete('practice');url.searchParams.delete('lobby');
  if(getStartHere?.())url.searchParams.delete('mode');else url.searchParams.set('mode',getRunMode());
  history.replaceState(null,'',url);
  sound.sound?.('weapon');
  onMapSelect?.(id);
  render();
 }
 function clearedCount(mapId){
  if(freshSim)return 0;
  try{
   const progress=JSON.parse(localStorage.getItem(progressStorageKey(mapId))||'null');
   return Object.keys(progress?.completed?.[settings.difficulty]||{}).length;
  }catch{return 0;}
 }
 function storySaves(){
  if(freshSim)return {};
  const saves={};
  for(const id of STORY_ORDER){try{saves[id]=JSON.parse(localStorage.getItem(STORY_CHAPTERS[id].saveKey)||'null');}catch{saves[id]=null;}}
  return saves;
 }
 // Banner image + name/tag/description/badge swap together, only once the
 // new image is decoded — never new text over the previous map's picture.
 let bannerToken=0;
 function setBanner({src,alt,badge,name,tag,description}){
  const hero=$('lobby-map-preview'),badgeEl=document.querySelector('.map-hero-badge'),token=++bannerToken;
  const apply=()=>{
   if(token!==bannerToken)return;
   if(src){hero.src=src;hero.alt=alt||'';hero.hidden=false;}else hero.hidden=true;
   if(badgeEl&&badge)badgeEl.textContent=badge;
   $('lobby-map-name').textContent=name;$('lobby-map-tag').textContent=tag;$('lobby-map-description').textContent=description;
  };
  if(src&&typeof Image!=='undefined'&&hero.src!==src){
   const probe=new Image();
   probe.onload=apply;probe.onerror=apply;probe.src=src;
   if(probe.complete)apply();
  }else apply();
 }
 function render(weapon){
  renderProfile();
  document.body.classList.toggle('lobby-reduced',settings.reducedMotion);
  const run=getRunMode(),training=map.training||map.combatTraining,duel=!training&&run==='duel',story=!training&&run==='story',frontline=!training&&run==='frontline',missions=!training&&run==='campaign';
  const sel=training?map:selectedMap(),previewing=!training&&sel.id!==map.id;
  // Story: the picked map is the chapter the button plays. Later chapters
  // stay locked until the previous one is cleared (any difficulty).
  const access=story?storyChapterAccess(sel.id,storySaves()):null;
  const chapterSave=access?cleanStorySave(storySaves()[sel.id],access.chapter.id):null;
  const chapterCheckpoint=chapterSave?.checkpoints[settings.difficulty]||null;
  const hero=$('lobby-map-preview');
  // Duel always previews Green Hollow, even while District 09 is the
  // loaded/selected battlefield map underneath.
  const bannerMap=duel?DUEL_MAP:sel;
  const bannerText={name:bannerMap.name,tag:training?(map.training?'TARGET RANGE':'COMBAT TRAINING'):bannerMap.tag,description:bannerLine(bannerMap,run)};
  if(previewing||(duel&&map.id!=='duel')){
   // Real in-game capture of that map once rendered (idle, cached by
   // caller); until then a wide canvas scene from layout data. Never the
   // small card thumbnail stretched across the hero.
   const preview=getMapPreview?.(bannerMap.id),banner=typeof preview==='string'?preview:preview?.src;
   if(banner)setBanner({src:banner,alt:bannerMap.name+(preview?.captured?' arena, captured from the game':' overview'),badge:preview?.captured?'IN-GAME VIEW':'MAP OVERVIEW',...bannerText});
   else{
    const card=[...$('map-options').querySelectorAll('a')].find(a=>(a.dataset.map||new URL(a.href).searchParams.get('map'))===bannerMap.id);
    const thumb=card?.querySelector('canvas');
    setBanner({src:thumb?thumb.toDataURL():null,alt:bannerMap.name+' layout',badge:'MAP OVERVIEW',...bannerText});
   }
  }else if(hero.dataset.capturedSrc){
   setBanner({src:hero.dataset.capturedSrc,alt:map.name+' arena, captured from the game',badge:hero.dataset.capturedBadge||'IN-GAME VIEW',...bannerText});
  }else setBanner({src:null,...bannerText});
  const returnMap=training?(new URLSearchParams(location.search).get('return')||'district'):sel.id;
  $('training-link').hidden=false;$('training-link').href=trainingDestination('range',returnMap,freshSim);
  $('lobby-combat-link').href=trainingDestination('combat',returnMap,freshSim);
  $('drawer-training-range').href=trainingDestination('range',returnMap,freshSim);$('drawer-training-combat').href=trainingDestination('combat',returnMap,freshSim);
  $('training-link').classList.toggle('selected',!!map.training);$('lobby-combat-link').classList.toggle('selected',!!map.combatTraining);
  $('lobby-selection-tag').textContent=duel?'1V1 VS AI':training?'TRAINING':story?(access?CHAPTER_LABEL[sel.id][0]+(access.locked?' · LOCKED':''):'NO STORY CHAPTER'):frontline?'NO KILL LIMIT':previewing?`${clearedCount(sel.id)} / 8 CLEARED`:$('campaign-progress').textContent;
  $('lobby-selection-name').textContent=duel?'Duel — Green Hollow':training?(map.training?'Choose a drill':'Live combat practice'):story?(access?CHAPTER_LABEL[sel.id][1]:'Endless on Substation'):frontline?'Endless combat':$('deployment-name').textContent.toLowerCase().replace(/(^|\s)\S/g,c=>c.toUpperCase());
  $('lobby-selection-detail').textContent=duel?'First to 5 rounds. Same kit both sides, spawns swap every round. Centre zone opens at 30 seconds.':training?(map.training?'Practice with unlimited ammo. No incoming damage.':'Armed enemies, automatic respawns. Leave whenever you want.'):story?(access?(access.locked?`Clear Chapter ${access.clearFirst} first to unlock Chapter ${access.chapter.number} on ${sel.name}.`:`Chapter ${access.chapter.number} on ${sel.name}: ${access.chapter.route.map(r=>r[0]).join(' → ')}. Checkpoints save your progress.`):'Substation has no story chapter. Play Endless here, or pick a chapter map.'):frontline?'One life. Hold zones, earn supplies, beat your best score.':previewing?`Eight operations on ${sel.name}. Progress saves per map.`:$('deployment-detail').textContent;
  $('lobby-explore-map').hidden=!!training;
  $('lobby-run-slot').hidden=!frontline;$('lobby-mission-row').hidden=!missions;$('lobby-drill-slot').hidden=!map.training;
  // Characters are always visible in the lobby (showcase + pick), so
  // the five designs can be inspected in any mode. The pick itself
  // applies to Duel and Endless/Daily/Wave; Missions and Story still
  // play as Operator (detail line says so).
  const charWrap=$('lobby-character-wrap');if(charWrap)charWrap.hidden=false;
  $('lobby-mission-select').replaceChildren(...[...$('mission-list').querySelectorAll('button')].map(b=>{
   const o=document.createElement('option');o.value=b.dataset.mission;o.textContent=String(+b.dataset.mission+1).padStart(2,'0')+' · '+b.querySelector('strong').textContent+(b.classList.contains('locked')?' — locked':b.classList.contains('cleared')?' ✓':'');o.disabled=b.classList.contains('locked');o.selected=b.getAttribute('aria-pressed')==='true';return o;
  }));
  // Mission list belongs to the loaded map; while previewing another map
  // it cannot be picked here — Play loads that map at its next mission.
  $('lobby-mission-select').disabled=previewing;
  for(const link of $('map-options').querySelectorAll('a')){
   const id=link.dataset.map||new URL(link.href).searchParams.get('map');
   link.href=mapDestination(id,training?'frontline':run,$('frontline-daily').getAttribute('aria-pressed')==='true',!!getStartHere?.(),$('frontline-wave')?.getAttribute('aria-pressed')==='true');
   const active=duel?false:training?id===map.id:id===sel.id;
   link.classList.toggle('selected',active);
   link.classList.toggle('chapter-locked',story&&!!storyChapterAccess(id,storySaves())?.locked);
   link.classList.toggle('duel-disabled',duel);if(duel){link.setAttribute('aria-disabled','true');link.tabIndex=-1;}else{link.removeAttribute?.('aria-disabled');link.tabIndex=0;}
   if(active)link.setAttribute('aria-current','true');else link.removeAttribute?.('aria-current');
  }
  $('lobby-map-note').textContent=duel?'Green Hollow selected — Play starts the 1v1 duel. Battlefield maps return in Story, Endless and Missions.':story?(access?(access.locked?`Chapter ${access.chapter.number} is locked — clear Chapter ${access.clearFirst} first. Story: District 09 (Ch. 01) → Dry Dock (Ch. 02) → Redstone (Ch. 03) → Citadel (Ch. 04).`:`${CHAPTER_LABEL[sel.id][0]} on ${sel.name} selected — Play starts this chapter. Progress saves on this browser.`):'Substation has no story chapter — Play starts Endless on Substation.'):training?'Choose any battlefield above to return to the game.':previewing?`${sel.name} selected — it loads when you press Play.`:'Every map supports Endless and Missions.';
  $('lobby-configure-label').textContent=training?'Training guide':duel?'Duel briefing & rules':story?(access?'Chapter details & checkpoint':'Rules & personal records'):frontline?'Rules & personal records':'Mission briefing & objectives';
  const setupSummary=$('lobby-setup-summary');
  if(setupSummary)setupSummary.textContent=(duel?'Duel':training?(map.training?'Target range':'Combat academy'):story?'Story':frontline?($('frontline-daily').getAttribute('aria-pressed')==='true'?'Daily challenge':$('frontline-wave')?.getAttribute('aria-pressed')==='true'?'Wave defense':'Endless'):'Missions')+' · '+bannerMap.name;
  $('lobby-deployment-note').textContent=story?(access?(access.locked?`LOCKED · CLEAR CHAPTER ${access.clearFirst} FIRST`:chapterCheckpoint?`CHECKPOINT SAVED · ${access.chapter.stages[chapterCheckpoint.stage].name.toUpperCase()}`:access.completed?'CHAPTER COMPLETE · REPLAY AVAILABLE':'FOUR CHECKPOINTS · PROGRESS SAVES ON THIS BROWSER'):'NO STORY CHAPTER ON SUBSTATION'):'';
  if(story&&!access){
   // Substation drawer must not show another map's chapter.
   const board=$('story-board');
   board.querySelector('.chapter-number').textContent='—';
   board.querySelector('.chapter-art-caption span').textContent='SUBSTATION';
   board.querySelector('.chapter-art-caption b').textContent='No story chapter';
   board.querySelector('.chapter-coordinate').textContent='BLACK SIGNAL / NO CHAPTER HERE';
   board.querySelector('.chapter-brief p').textContent='Substation has no Black Signal chapter. Play starts Endless here, or pick District 09, Dry Dock, Redstone or Citadel for the story.';
   $('story-chapter-status').textContent='NO STORY CHAPTER';
   $('story-save-status').textContent='NO STORY CHAPTER ON SUBSTATION';
   $('story-new').hidden=true;
   const future=board.querySelector('.story-future');
   if(future){future.querySelector('b').textContent='01 / DISTRICT 09';future.querySelector('small').textContent='Story starts there';}
   for(const step of Array.from($('story-route').children)){step.querySelector('b').textContent='—';step.querySelector('small').textContent='No chapter on Substation';step.classList.remove('done','current');}
  }
  if(story&&access){
   // Chapter-details drawer follows the picked chapter, not the loaded map.
   const board=$('story-board'),chapter=access.chapter;
   board.querySelector('.chapter-number').textContent=chapter.number;
   board.querySelector('.chapter-art-caption span').textContent=chapter.mapName;
   board.querySelector('.chapter-art-caption b').textContent=chapter.name;
   board.querySelector('.chapter-coordinate').textContent=`BLACK SIGNAL / FIELD RECORD 00${Number(chapter.number)}`;
   board.querySelector('.chapter-brief p').textContent=chapter.stages[0].line;
   $('story-chapter-status').textContent=access.locked?`LOCKED · CLEAR CHAPTER ${access.clearFirst} FIRST`:access.completed?'COMPLETED / REPLAYABLE':chapterCheckpoint?'IN PROGRESS':'AVAILABLE NOW';
   $('story-save-status').textContent=$('lobby-deployment-note').textContent;
   $('story-new').hidden=!(sel.id===map.id&&chapterCheckpoint&&chapterCheckpoint.stage>0);
   const future=board.querySelector('.story-future'),nextId=STORY_ORDER[STORY_ORDER.indexOf(sel.id)+1];
   if(future){if(nextId){const next=STORY_CHAPTERS[nextId];future.querySelector('b').textContent=`${next.number} / ${next.mapName}`;future.querySelector('small').textContent=access.completed?'Next chapter · unlocked':'Next chapter · clear this chapter to unlock';}else{future.querySelector('b').textContent='CAMPAIGN COMPLETE';future.querySelector('small').textContent='The signal ends here';}}
   for(const [i,step] of Array.from($('story-route').children).entries()){const [title,sub]=chapter.route[i];step.querySelector('b').textContent=title;step.querySelector('small').textContent=sub;step.classList.toggle('done',!!chapterCheckpoint&&i<chapterCheckpoint.stage);step.classList.toggle('current',i===(chapterCheckpoint?.stage||0));}
  }
  if(!training){const headerMap=duel?DUEL_MAP:sel;$('menu-location').textContent=headerMap.name.toUpperCase()+(duel?' / DUEL':story?' / BLACK SIGNAL':frontline?' / FRONTLINE':' / SOLO CAMPAIGN');$('operation-map').textContent='OPERATION / '+headerMap.name.toUpperCase();$('map-name').textContent=headerMap.name;$('map-description').textContent=headerMap.description;$('map-size').textContent=headerMap.tag+' · '+headerMap.size;$('map-playstyle').textContent=headerMap.style+' · '+headerMap.route;}
  const start=$('start').querySelector('span');
  if(duel){$('start').disabled=false;start.textContent='PLAY DUEL';}
  else if(training)start.textContent=map.training?'START TRAINING':'START COMBAT TRAINING';
  else if(frontline){$('start').disabled=false;start.textContent=$('frontline-daily').getAttribute('aria-pressed')==='true'?'PLAY DAILY CHALLENGE':$('frontline-wave')?.getAttribute('aria-pressed')==='true'?'PLAY WAVE DEFENSE' :'PLAY ENDLESS';}
  else if(story){
   if(!access){$('start').disabled=false;start.textContent='PLAY ENDLESS';}
   else if(access.locked){$('start').disabled=true;start.textContent=`CLEAR CHAPTER ${access.clearFirst} FIRST`;}
   else{$('start').disabled=false;start.textContent=((chapterCheckpoint&&!freshSim)?'CONTINUE':access.completed?'REPLAY':'PLAY')+` CH. ${access.chapter.number}`;}
  }
  else if(previewing){$('start').disabled=false;start.textContent='PLAY MISSIONS';}
  else if(!$('start').disabled)start.textContent='PLAY MISSION '+String(+$('lobby-mission-select').value+1).padStart(2,'0');
  if(weapon){$('lobby-armory-name').textContent=weapon.name;$('lobby-armory-type').textContent=weapon.type+' / '+weapon.magazine+' ROUNDS'+(weapon.extended?' · EXTENDED':'');if(pane==='armory')preview?.show(weapon.id,settings.extendedMags);}
  for(const button of $('armory-weapon-options').querySelectorAll('button[data-weapon]')){const selected=button.dataset.weapon===(weapon?.id||settings.weapon);button.classList.toggle('selected',selected);button.setAttribute('aria-pressed',String(selected));}
 }
 return {render,close,open,closeSetup,selectMap,get active(){return !!pane;},get selectedMapId(){return selectedMapId;}};
}
