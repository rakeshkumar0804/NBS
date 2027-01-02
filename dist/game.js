import {buildAfterActionReport,renderAfterActionReport} from './after-action.js?v=45.2';
import {ShoulderCamera,thirdPersonLookTarget,thirdPersonClearanceSafe,cameraTerrainY} from './perspective.js?v=45.2';
import {buildPlayerView} from './player-view.js?v=45.2';
import {drawMapCard,drawMapBanner} from './map-preview.js?v=45.2';
import {createLobbyUI} from './lobby.js?v=45.2';
import {playDestination,STORY_MAPS} from './lobby-navigation.js?v=45.2';
import {createTouchControls,isTouchDevice} from './touch.js?v=45.2';
import {watchRefit} from './refit.js?v=45.2';
import {installHomeScreenHint} from './home-screen-hint.js?v=45.2';
import {createStoryUI} from './story-ui.js?v=45.2';
import {STORY_CHAPTERS,STORY_ORDER,storyChapterAccess} from './story.js?v=45.2';
import {createOpening} from './opening.js?v=45.2';
import {createFrontlineUI} from './frontline-ui.js?v=45.2';
import {createDuelUI,buildCharacterCards,syncCharacterCards} from './duel-ui.js?v=45.2';
import {chooseDuelPrimary,chooseDuelCharacter,useAbility,CHARACTERS} from './engine.js?v=45.2';
import {finishFrontline} from './frontline.js?v=45.2';
import {CITADEL} from './world-citadel.js?v=45.2';
import {SUBSTATION} from './world-substation.js?v=45.2';
import {startTraining,refillTraining,nearbyTrainingStation} from './training.js?v=45.2';
import {buildTrainingTargets} from './training-view.js?v=45.2';
import {createCombatTrainingUI} from './combat-training-ui.js?v=45.2';
import {finishCombatTraining,refillCombatTraining,nearCombatExit} from './combat-training.js?v=45.2';
import {createTrainingUI} from './training-ui.js?v=45.2';
import {AdaptiveResolution,ShadowBudget,renderProfile,buildLocalLighting} from './render-budget.js?v=45.2';
import {FrameMeter} from './frame-meter.js?v=45.2';
import {buildAgentModels} from './agents-view.js?v=45.2';
import {enemyProfile} from './enemy-profiles.js?v=45.2';
import {buildExplosionView} from './explosion-view.js?v=45.2';
import {guardedFlash,flashScale} from './flash-guard.js?v=45.2';
import {resolveReducedMotion} from './reduced-motion.js?v=45.2';
import {FIRST_CONTACT_HINT_KEY,firstContactMessage,shouldShowFirstContact} from './onboarding.js?v=45.2';
import {buildSmokeView} from './smoke-view.js?v=45.2';
import {smokeVolume,smokeExposure,smokeObscures} from './smoke.js?v=45.2';
import {buildObjectiveView} from './objective-view.js?v=45.2';
import {buildThrowArcView} from './throw-arc-view.js?v=45.2';
import {simulateThrow} from './throwables.js?v=45.2';
import {animateMolotovFlame} from './molotov-model.js?v=45.2';
import {applyFragPin,FRAG_MODEL} from './frag-model.js?v=45.2';
import {applySmokePin,SMOKE_MODEL} from './smoke-model.js?v=45.2';
import {blastShake} from './frag.js?v=45.2';
import {healRingState,healRingFlashState,HEAL_RING_CIRCUMFERENCE,healGhostState,healFillState,HEAL_FILL_SECONDS,HEAL_SOUND,healLoopDue,HEAL_INTERRUPTED_SECONDS,healTapAction} from './heal-ring.js?v=45.2';
import {feelFor} from './weapon-feel.js?v=45.2';
import {updateObjectiveUI,drawObjectiveMap} from './objective-ui.js?v=45.2';
import {GRID_SECTORS,sectorDark,FLOOR_ZONES} from './live-grid.js?v=45.2';
import { SPAWNS } from './world.js?v=45.2';
import * as THREE from './vendor/three.module.js';
import { RULES, ARENA, COVER, ZONES, PLATFORMS, RAMPS, floorHeight, zoneAt, MISSIONS, WEAPONS, weaponById, currentWeapon, currentMission, advanceMission, switchWeapon, createGame, step, shoot, quickMelee, reload, dash, heal, throwSmoke, throwFrag, throwMolotov, throwLaunch, worldImpact, resupply, nearbySupply, nearbyObjective, nearbyBreaker, objectiveGoal, traceShot, worldDistance, direction, eye, lineOfSight } from './engine.js?v=45.2';
import { buildLevel,buildDistrict } from './level.js?v=45.2';
import {buildExpedition} from './expedition-view.js?v=45.2';
import {buildCitadel} from './citadel-view.js?v=45.2';
import {buildSubstation} from './substation-view.js?v=45.2';
import {buildBallistics} from './ballistics-view.js?v=45.2';
import { CombatAudio,acousticSpace } from './audio.js?v=45.2';
import {gaitFor,surfaceFor,audibleStep,bearingFor} from './footsteps.js?v=45.2';
import { cleanProgress, unlockedMission, recordMission, DIFFICULTIES, configuredWeapon } from './operations.js?v=45.2';
import { buildWeaponModels } from './weapons-view.js?v=45.2';
import { MovementInput, keyCode, DEFAULT_BINDS, BIND_LABELS, formatBind, cleanBinds, isBindableCode, adsFovForWeapon, lookSensitivityFactor } from './input.js?v=45.2';
import {MAP,ROOFS} from './world.js?v=45.2';
import {handlingFor} from './combat-feel.js?v=45.2';
import {rockOutline} from './rock-shape.js?v=45.2';
import {MAPS,DUEL_MAP,progressStorageKey} from './map-catalog.js?v=45.2';
import {DUEL_WORLD} from './world-duel.js?v=45.2';
import * as districtLayout from './world-district.js?v=45.2';
import {HARBOR,QUARRY} from './world-expeditions.js?v=45.2';
import {loadProfile,saveProfile,award as awardXp,recordCharacterResult,characterRecordLine} from './progression.js?v=45.2';
import {deathCauseLabel,characterLine} from './characters.js?v=45.2';
import {AIM_ASSIST,angleDelta,targetAngles,lookSlowdown,applyMagnetism} from './aim-assist.js?v=45.2';
const $=id=>document.getElementById(id),canvas=$('world');
document.body.classList.toggle('training-world',MAP.training===true);
document.body.classList.toggle('combat-training-world',MAP.combatTraining===true);
let renderer;
try{renderer=new THREE.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});}catch(e){$('error').hidden=false;throw e;}
renderer.setSize(innerWidth,innerHeight);renderer.setPixelRatio(Math.min(devicePixelRatio,1.35));renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFShadowMap;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.04;renderer.outputColorSpace=THREE.SRGBColorSpace;
const scene=new THREE.Scene();scene.background=new THREE.Color('#7e8585');scene.fog=new THREE.FogExp2('#7e8585',.008);
const camera=new THREE.PerspectiveCamera(76,innerWidth/innerHeight,.045,230);camera.rotation.order='YXZ';scene.add(camera);
// Main canvas serves intro, title, lobby, game and Duel. Hoisted so the
// lobby/map captures below can refit instead of restoring a stale size.
function fitCanvas(){if(!innerWidth||!innerHeight)return;camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();applyResolution();renderer.setSize(innerWidth,innerHeight);}
let lastFrameTime=performance.now();const frameMeter=new FrameMeter();
const resolution=new AdaptiveResolution(),shadowBudget=new ShadowBudget();
const settings={adaptiveResolution:true,performance:false,sensitivity:1,fov:76,touchControls:'auto',quality:'balanced',reducedMotion:matchMedia('(prefers-reduced-motion: reduce)').matches,sound:true,music:.35,effects:.8,difficulty:'standard',peekMode:'toggle',aimAssist:true,weapon:'rifle',extendedMags:true,perspective:'fpp',shoulder:1,duelCharacter:'operator',classicMode:false,binds:{...DEFAULT_BINDS}};
const bootParams=new URLSearchParams(location.search);
// Recording mode: ?hud=0 starts with the HUD hidden; U toggles it in play.
// Session-only on purpose — never saved, so a normal visit always has a HUD.
let hudHidden=bootParams.get('hud')==='0';
const applyHudVisibility=()=>{document.body.classList.toggle('hud-hidden',hudHidden);const t=$('hud-toggle');if(t)t.checked=hudHidden;};
const FRESH_SIM=bootParams.get('fresh')==='1';
const AUTOSTART=bootParams.get('play')==='1'?'play':bootParams.get('practice')==='1'?'practice':null;
const DIRECT_LOBBY=bootParams.get('lobby')==='1'||!!AUTOSTART;
if(AUTOSTART||DIRECT_LOBBY){const u=new URL(location.href);u.searchParams.delete('play');u.searchParams.delete('practice');u.searchParams.delete('lobby');history.replaceState(null,'',u);} // ?fresh=1: brand-new player — saved settings/progress ignored, nothing written back
if(!FRESH_SIM)try{const savedSettings=JSON.parse(localStorage.getItem('kinetic-combat-settings')||'{}');if(savedSettings&&typeof savedSettings==='object'&&!Array.isArray(savedSettings)){Object.assign(settings,savedSettings);settings.reducedMotion=resolveReducedMotion(savedSettings.reducedMotion,matchMedia('(prefers-reduced-motion: reduce)').matches);}}catch{}
const clampSetting=(value,min,max,fallback)=>Number.isFinite(value)?Math.min(max,Math.max(min,value)):fallback;
settings.sensitivity=clampSetting(settings.sensitivity,.3,2.5,1);settings.fov=clampSetting(settings.fov,65,100,76);settings.music=clampSetting(settings.music,0,1,.35);settings.effects=clampSetting(settings.effects,0,1,.8);
settings.quality=['high','balanced','low'].includes(settings.quality)?settings.quality:'balanced';settings.touchControls=['auto','on','off'].includes(settings.touchControls)?settings.touchControls:'auto';settings.peekMode=['toggle','hold'].includes(settings.peekMode)?settings.peekMode:'toggle';
for(const key of['adaptiveResolution','performance','reducedMotion','sound'])settings[key]=settings[key]===true;
settings.binds=cleanBinds(settings.binds);
const bind=action=>settings.binds[action]||DEFAULT_BINDS[action];
if(!DIFFICULTIES[settings.difficulty])settings.difficulty='standard';settings.weapon=weaponById(settings.weapon).id;settings.extendedMags=settings.extendedMags!==false;settings.aimAssist=settings.aimAssist!==false;
settings.perspective=settings.perspective==='tpp'?'tpp':'fpp';settings.shoulder=settings.shoulder===-1?-1:1;
settings.duelCharacter=CHARACTERS[settings.duelCharacter]?settings.duelCharacter:'operator';settings.classicMode=settings.classicMode===true;
const tryCharacter=CHARACTERS[bootParams.get('char')]?bootParams.get('char'):null;
const progressKey=progressStorageKey(MAP.id);
let progress=cleanProgress(null);if(!FRESH_SIM)try{progress=cleanProgress(JSON.parse(localStorage.getItem(progressKey)||'null'));}catch{}
let selectedMission=unlockedMission(progress,settings.difficulty);
// Progression (XP/level/badges/streak) is local-only and cosmetic; it lives
// in kinetic-profile-v1 and never touches the existing kinetic-* saves.
let profile=loadProfile(FRESH_SIM?null:localStorage),pendingKills={count:0,headshots:0},frontlineRunStamp=Date.now(),dailyAwarded=false;
function awardDailyOnPlay(){if(dailyAwarded)return;dailyAwarded=true;const daily=awardXp(profile,{type:'dailyVisit'});profile=daily.profile;if(!FRESH_SIM&&daily.xpGained)saveProfile(localStorage,profile);if(daily.xpGained)say(`DAILY REWARD +${daily.xpGained} XP · DAY ${daily.streak} STREAK`,3);}
const saveSettings=()=>{if(FRESH_SIM)return;try{localStorage.setItem('kinetic-combat-settings',JSON.stringify(settings));}catch{}};
const sound=new CombatAudio(settings);sound.setMap(MAP.id);
let game=createGame(),mode='menu',panelFrom='menu',time=0,lastUi=0,toastUntil=0,zonePromptUntil=0,hintsShownAt=0,recoil=0,wallPull=0,footsteps=0,stepCueUntil=0,lookDragging=false,fireHeld=false,aimHeld=false,aimBlend=0,hitUntil=0,killUntil=0,damageUntil=0,lockWasActive=false,endAt=0,peekToggle=0,healUntil=0,healRingFlashUntil=0,healRingFlashKind='',lastHealProgress=0,healStartedAt=-9,healFillFrom=0,healFillTo=0,healFillStart=-9,nextHealPulse=0,sprintBlend=0,missionTelemetry={weapons:{}},scopeZoom=4,scopeZoomDisplay=4,scopeClear=false,reflexZoom=1,firstContactPending=false,firstContactSeen=false;
try{firstContactSeen=!FRESH_SIM&&localStorage.getItem(FIRST_CONTACT_HINT_KEY)==='1';}catch{firstContactSeen=true;}
const SCOPE_ZOOMS=[1.5,2,4,6,8];
const stepScopeZoom=dir=>{const i=SCOPE_ZOOMS.indexOf(scopeZoom);const next=SCOPE_ZOOMS[Math.max(0,Math.min(SCOPE_ZOOMS.length-1,(i<0?1:i)+dir))];if(next!==scopeZoom){scopeZoom=next;say(`SCOPE ${scopeZoom}×`,1.1);}};
if(typeof window!=='undefined'&&window.__kineticDebugEnabled){
 window.__kineticSetLook=(yaw=0,pitch=0)=>{
  game.player.yaw=Number(yaw)||0;
  game.player.pitch=THREE.MathUtils.clamp(Number(pitch)||0,-1.35,1.35);
  game.player.recoilYaw=0;game.player.recoilPitch=0;
 };
}
function resetMissionTelemetry(){missionTelemetry={weapons:{}};}
function showAfterActionReport(rootId,result=null){
 const index=Number.isInteger(result?.index)?result.index:game.missionIndex,mission=MISSIONS[index]||currentMission(game),base=game.missionStart||{},delta=k=>Math.max(0,(Number(game.stats[k])||0)-(Number(base[k])||0));
 const report=buildAfterActionReport({mission:mission.name,map:MAP.name,difficulty:game.difficulty,seconds:result?.seconds??game.missionTime,
  score:result?.score??delta('score'),shots:result?.shots??missionTelemetry.shots??0,hits:result?.hits??missionTelemetry.hits??0,
  kills:result?.kills??game.missionKills,headshots:result?.headshots??delta('headshots'),health:result?.health??game.player.hp,
  objectivesCompleted:result?.objectives??game.objectives.index,objectivesTotal:mission.tasks.length,missionTarget:mission.target,
  damageTaken:delta('damage'),distance:delta('distance'),healed:delta('healed'),barrelKills:delta('barrelKills'),weaponStats:missionTelemetry.weapons});
 renderAfterActionReport($(rootId),report);
}
const rangeUI=createTrainingUI({map:MAP,getGame:()=>game,getMode:()=>mode,onOpen:openRange,onLaunch:launchRange,onResume:resume,onClear:()=>{ballistics.clear();say('BULLET MARKS CLEARED');},onRefill:()=>{refillTraining(game);consumeEvents();canvas.focus();}});
const combatUI=createCombatTrainingUI({map:MAP,getGame:()=>game,getMode:()=>mode,onOpen:openCombat,onRestart:difficulty=>start(true,0,'deployment',difficulty),onResume:resume,onTitle:title,onLeave:()=>{finishCombatTraining(game);consumeEvents();updateHud();},onRefill:()=>{refillCombatTraining(game);consumeEvents();updateHud();}});
const frontlineUI=createFrontlineUI({map:MAP,getGame:()=>game,getMode:()=>mode,onOpen:openFrontline,onResume:resume,onBank:()=>{finishFrontline(game);consumeEvents();updateHud();},onRestart:()=>start(),onTitle:title,onModeChange:renderMenu});
const duelUI=createDuelUI({getGame:()=>game,getMode:()=>mode,onChooseCharacter:id=>{if(chooseDuelCharacter(game,id)){settings.duelCharacter=id;saveSettings();duelUI.show('kit');document.querySelector(`#duel-characters [data-character="${id}"]`)?.focus();}},onChoose:id=>{settings.weapon=id;saveSettings();if(chooseDuelPrimary(game,id)){clearEffects();mode='play';hidePanels();clearInput();equipView(game.player.weapon);sound.start();lock();consumeEvents();updateHud();checkOrientation();}},onResume:()=>resume(),onRematch:()=>start(),onTitle:title});
const lobbyCharacters=$('lobby-characters');
const tryHref=id=>`?map=training&return=${MAP.training||MAP.combatTraining||MAP.duel?'district':MAP.id}&char=${id}&play=1&v=45.2`;
const recordFor=id=>{const r=profile.characterStats?.[id];return r?.matches?`${r.wins}W / ${r.matches-r.wins}L`:null;};
if(lobbyCharacters)buildCharacterCards(lobbyCharacters,{compact:true,tryHref,recordFor,onPick:id=>{settings.duelCharacter=id;saveSettings();renderMenu();document.querySelector(`#lobby-characters [data-character="${id}"]`)?.focus();}});
const storyUI=createStoryUI({map:MAP,getGame:()=>game,getMode:()=>mode,getDifficulty:()=>settings.difficulty,onStart:()=>start(),onResume:resume,onTitle:title,onOpen:openStory,onFrontline:()=>{frontlineUI.choose('frontline');title();},sound});
const MAP_LAYOUTS={district:districtLayout,harbor:HARBOR,quarry:QUARRY,citadel:CITADEL,substation:SUBSTATION,duel:DUEL_WORLD};
const bannerCache=new Map(),capturedPreviews=new Set();
// Real captures persist across visits (versioned; ~100KB WebP each).
for(const m of MAPS){if(FRESH_SIM)break;try{const saved=localStorage.getItem('nbs-map-capture-34.8-'+m.id);if(saved&&saved.startsWith('data:image/')){bannerCache.set(m.id,saved);capturedPreviews.add(m.id);}}catch{}}
function mapBanner(id){
 // Instant fallback: canvas scene from layout data. A real in-game capture
 // (captureMapPreview, idle-scheduled) replaces it as soon as it renders.
 if(!bannerCache.has(id)){
  try{
   const c=document.createElement('canvas');c.width=1600;c.height=560;
   drawMapBanner(c,MAP_LAYOUTS[id],[...MAPS,DUEL_MAP].find(m=>m.id===id));
   bannerCache.set(id,c.toDataURL('image/webp',.9));
  }catch{bannerCache.set(id,null);}
 }
 return bannerCache.get(id);
}
// Real preview captures: build each non-loaded map's actual world in an
// isolated scene (own materials/helpers, so the loaded game is untouched),
// render it from the same authored camera as the loaded-map capture, keep
// the image, dispose everything. One map per idle slice, never during play.
function captureMapPreview(id){
 const map=MAPS.find(m=>m.id===id);if(!map||capturedPreviews.has(id))return;
 const previewScene=new THREE.Scene();
 previewScene.background=new THREE.Color('#7e8585');previewScene.fog=new THREE.FogExp2('#7e8585',.008);
 const mats={};
 const pmat=(name,color,metalness=.1,roughness=.7,emissive=null,intensity=1)=>mats[name]=new THREE.MeshStandardMaterial({color,metalness,roughness,...(emissive?{emissive,emissiveIntensity:intensity}:{})});
 pmat('steel','#46545b',.25,.72);pmat('dark','#263238',.18,.7);pmat('edge','#7d8989',.35,.55);pmat('wall','#b5b1a2',.05,.95);
 pmat('floor','#a3a59a',.05,.94);pmat('light','#f3f4c1',.1,.45,'#f3f4c1',3);
 pmat('lime','#d6fa7c',.35,.4,'#b9eb67',2);pmat('orange','#de8644',.4,.55,'#c56c30',.35);pmat('red','#ee603b',.25,.6,'#ff5734',2);
 pmat('teal','#9fe3cf',.3,.35,'#94d9be',1.6);pmat('pale','#aab6a0',.35,.6);pmat('black','#0c1712',.3,.8);
 const unitBox=new THREE.BoxGeometry(1,1,1);
 const pbox=(x,y,z,w,h,d,material=mats.steel,parent=previewScene)=>{const o=new THREE.Mesh(unitBox,material);o.position.set(x,y,z);o.scale.set(w,h,d);o.castShadow=true;o.receiveShadow=true;parent.add(o);return o;};
 const pcyl=(x,y,z,r,height,material=mats.steel,parent=previewScene,segments=20)=>{const o=new THREE.Mesh(new THREE.CylinderGeometry(r,r,height,segments),material);o.position.set(x,y,z);o.castShadow=true;o.receiveShadow=true;parent.add(o);return o;};
 const pring=(x,y,z,r,t,material,parent=previewScene)=>{const o=new THREE.Mesh(new THREE.TorusGeometry(r,t,8,40),material);o.position.set(x,y,z);parent.add(o);return o;};
 const plabel=(text,x,y,z,w=4,h=.65,color='#dbe6c9',bg=null,size=70)=>{
  const c=document.createElement('canvas');c.width=1024;c.height=Math.max(96,Math.round(1024*h/w));const ctx=c.getContext('2d');
  if(bg){ctx.fillStyle=bg;ctx.fillRect(0,0,c.width,c.height);}ctx.fillStyle=color;ctx.textAlign='center';ctx.textBaseline='middle';ctx.font=`bold ${size}px Arial`;ctx.fillText(text,512,c.height/2);
  const tex=new THREE.CanvasTexture(c);tex.colorSpace=THREE.SRGBColorSpace;
  const geo=new THREE.PlaneGeometry(w,h),m=new THREE.MeshBasicMaterial({map:tex,transparent:true,depthWrite:false,side:THREE.FrontSide});
  const g=new THREE.Group();const front=new THREE.Mesh(geo,m);const back=new THREE.Mesh(geo,m);back.rotation.y=Math.PI;back.position.z=-.02;g.add(front,back);g.position.set(x,y,z);previewScene.add(g);return g;
 };
 const args={THREE,scene:previewScene,box:pbox,cylinder:pcyl,ring:pring,label:plabel,mat:pmat,materials:mats,rotors:[],hazardMat:new THREE.MeshStandardMaterial({color:'#a9b58b',roughness:.85}),layout:MAP_LAYOUTS[id],mapId:id};
 const ratio=renderer.getPixelRatio();
 try{
  const built=id==='district'?buildDistrict(args):id==='citadel'?buildCitadel(args):id==='substation'?buildSubstation(args):buildExpedition(args);
  const view=map.camera,previewCamera=new THREE.PerspectiveCamera(63,2.7,.045,420);
  previewCamera.position.set(view.x,view.y,view.z);previewCamera.lookAt(view.tx,view.ty,view.tz);
  built?.environment?.update?.(0,previewCamera,false);
  renderer.setPixelRatio(1);renderer.setSize(1080,400,false);
  renderer.shadowMap.enabled=true;renderer.shadowMap.needsUpdate=true;
  renderer.render(previewScene,previewCamera);
  const shot=canvas.toDataURL('image/webp',.88);
  bannerCache.set(id,shot);
  capturedPreviews.add(id);
  if(!FRESH_SIM)try{localStorage.setItem('nbs-map-capture-34.8-'+id,shot);}catch{}
  if(mode==='menu')lobby.render();
 }catch{/* canvas fallback already cached */}
 finally{
  renderer.setPixelRatio(ratio);fitCanvas();shadowBudget.invalidate();
  previewScene.traverse(o=>{o.geometry?.dispose?.();const ms=Array.isArray(o.material)?o.material:o.material?[o.material]:[];for(const m of ms){m.map?.dispose?.();m.bumpMap?.dispose?.();m.dispose?.();}});
 }
}
let previewQueue=null;
function scheduleMapPreviews(){
 if(previewQueue||MAP.training||MAP.combatTraining)return;
 previewQueue=MAPS.map(m=>m.id).filter(id=>id!==MAP.id);
 const step=()=>{
  if(!previewQueue.length)return;
  if(mode==='play'){setTimeout(step,1500);return;} // never hitch gameplay
  const id=previewQueue.shift();
  const run=()=>{captureMapPreview(id);setTimeout(step,350);};
  if(typeof requestIdleCallback==='function')requestIdleCallback(run,{timeout:2500});else setTimeout(run,350);
 };
 setTimeout(step,600);
}
const lobby=createLobbyUI({map:MAP,settings,getRunMode:()=>frontlineUI.options().runMode,getStartHere:()=>frontlineUI.options().startHere,sound,getMapPreview:id=>({src:mapBanner(id),captured:capturedPreviews.has(id)}),onWeaponSelect:id=>{settings.weapon=id;saveSettings();renderMenu();}});
let introTracerAt=0,introLight=null;
function populateIntroSquad(){
 if(MAP.training||MAP.combatTraining||game.enemies.length>=10)return;
 const roles=['rifleman','rusher','marksman','heavy','grenadier','breacher'];
 // Intro patrols gather near the camera target so "Hostiles on the ground" reads on screen.
 const focus=MAP.camera,near=[...SPAWNS].sort((a,b)=>Math.hypot(a.x-focus.tx,a.z-focus.tz)-Math.hypot(b.x-focus.tx,b.z-focus.tz));
 for(let i=0;i<near.length&&game.enemies.length<8;i++){
  const s=near[i];
  if(game.enemies.some(e=>Math.hypot(e.x-s.x,e.z-s.z)<7))continue;
  const role=roles[i%roles.length];
  game.enemies.push({id:900+i,x:s.x,y:floorHeight(s.x,s.z),z:s.z,yaw:i*.9,vx:0,vz:0,hp:100,maxHp:100,role,state:'patrol',aim:0,deploy:0,hit:0,deadFor:0,reloadTime:0,reloadTotal:2,aimPitch:0,stance:0});
 }
}
let lobbyBootDone=false;
function ensureLobbyBoot(){if(lobbyBootDone)return;lobbyBootDone=true;renderMapPicker();renderMenu();captureLobbyMap();scheduleMapPreviews();}
const opening=createOpening({settings,sound,onEnableAudio:enabled=>setAudio(enabled),onBegin:()=>{ensureLobbyBoot();lobby.close(false);populateIntroSquad();mode='opening';$('menu').hidden=true;},onEnd:()=>{ensureLobbyBoot();mode='menu';$('menu').hidden=false;lastFrameTime=performance.now();lobby.render();$('start').focus();}});
const keys=new MovementInput(),bots=new Map(),drops=new Map(),rotors=[],cacheMeshes=new Map(),barrelMeshes=new Map(),trapMeshes=new Map();
let shieldMeshYou=null;const shieldMeshesAi=new Map();
const temp=new THREE.Vector3(),temp2=new THREE.Vector3(),muzzleWorld=new THREE.Vector3();
const materials={};
function mat(name,color,metalness=.1,roughness=.7,emissive=null,intensity=1){return materials[name]=new THREE.MeshStandardMaterial({color,metalness,roughness,...(emissive?{emissive,emissiveIntensity:intensity}:{})});}
mat('steel','#46545b',.25,.72);mat('dark','#263238',.18,.7);mat('edge','#7d8989',.35,.55);mat('wall','#b5b1a2',.05,.95);
mat('floor','#a3a59a',.05,.94);mat('light','#f3f4c1',.1,.45,'#f3f4c1',3);
mat('lime','#d6fa7c',.35,.4,'#b9eb67',2);mat('orange','#de8644',.4,.55,'#c56c30',.35);mat('red','#ee603b',.25,.6,'#ff5734',2);
mat('teal','#9fe3cf',.3,.35,'#94d9be',1.6);mat('pale','#aab6a0',.35,.6);mat('black','#0c1712',.3,.8);
const boxGeometry=new THREE.BoxGeometry(1,1,1);
function box(x,y,z,w,h,d,material=materials.steel,parent=scene){const o=new THREE.Mesh(boxGeometry,material);o.position.set(x,y,z);o.scale.set(w,h,d);o.castShadow=true;o.receiveShadow=true;parent.add(o);return o;}
function cylinder(x,y,z,r,height,material=materials.steel,parent=scene,segments=20){const o=new THREE.Mesh(new THREE.CylinderGeometry(r,r,height,segments),material);o.position.set(x,y,z);o.castShadow=true;o.receiveShadow=true;parent.add(o);return o;}
function ring(x,y,z,r,t,material,parent=scene){const o=new THREE.Mesh(new THREE.TorusGeometry(r,t,8,40),material);o.position.set(x,y,z);parent.add(o);return o;}
function label(text,x,y,z,w=4,h=.65,color='#dbe6c9',bg=null,size=70){
  const c=document.createElement('canvas');c.width=1024;c.height=Math.max(96,Math.round(1024*h/w));const ctx=c.getContext('2d');
  if(bg){ctx.fillStyle=bg;ctx.fillRect(0,0,c.width,c.height);}ctx.fillStyle=color;ctx.textAlign='center';ctx.textBaseline='middle';ctx.font=`bold ${size}px Arial`;ctx.fillText(text,512,c.height/2);
  const tex=new THREE.CanvasTexture(c);tex.colorSpace=THREE.SRGBColorSpace;
  const geo=new THREE.PlaneGeometry(w,h),mat=new THREE.MeshBasicMaterial({map:tex,transparent:true,depthWrite:false,side:THREE.FrontSide});
  const m=new THREE.Group();const front=new THREE.Mesh(geo,mat);const back=new THREE.Mesh(geo,mat);back.rotation.y=Math.PI;back.position.z=-.02;m.add(front,back);m.position.set(x,y,z);scene.add(m);return m;
}
function texture(kind){
  const c=document.createElement('canvas');c.width=c.height=256;const ctx=c.getContext('2d');
  if(kind==='hazard'){ctx.fillStyle='#b9c17e';ctx.fillRect(0,0,256,256);ctx.fillStyle='#263a2a';for(let x=-256;x<512;x+=64){ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x+30,0);ctx.lineTo(x+286,256);ctx.lineTo(x+256,256);ctx.fill();}}
  else {ctx.fillStyle='#c0c4bc';ctx.fillRect(0,0,256,256);let seed=19;for(let i=0;i<4000;i++){seed=(seed*16807)%2147483647;const x=seed%256;seed=(seed*16807)%2147483647;ctx.fillStyle=i%2?'#8a9b8655':'#c3cbb522';ctx.fillRect(x,seed%256,1,2);}ctx.strokeStyle='#87928b';ctx.lineWidth=2;ctx.strokeRect(1,1,254,254);ctx.fillStyle='#7c8780';for(const x of [8,248])for(const y of [8,248]){ctx.beginPath();ctx.arc(x,y,2,0,7);ctx.fill();}for(let i=18;i<250;i+=18){ctx.strokeStyle='#c3cbb526';ctx.beginPath();ctx.moveTo(10,i);ctx.lineTo(246,i);ctx.stroke();}}
  const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;return t;
}
const hazardMap=texture('hazard');hazardMap.repeat.set(5,1);
const hazardMat=new THREE.MeshStandardMaterial({map:hazardMap,roughness:.85,color:'#a9b58b'});

const ballistics=buildBallistics({THREE,scene,floorHeight});
const smokeView=buildSmokeView({THREE,scene,camera});
const explosionView=buildExplosionView({THREE,scene,floorHeight});
const agentModels=buildAgentModels({THREE,scene});
const shoulderCamera=new ShoulderCamera();
let thirdPersonActive=false,thirdPersonAutoFallback=false,blastKick=0;
const originalLights=new Set();scene.traverse(o=>{if(o.isLight)originalLights.add(o);});
const {sun,dust,environment}=buildLevel({THREE,scene,box,cylinder,ring,label,mat,materials,rotors,hazardMat,quality:settings.quality});
const authoredLights=[];scene.traverse(o=>{if(o.isPointLight&&!originalLights.has(o))authoredLights.push(o);});
const localLighting=buildLocalLighting(THREE,scene,authoredLights);
const trainingTargets=MAP.training?buildTrainingTargets({THREE,scene}):null;
const objectiveView=buildObjectiveView({THREE,scene,box,cylinder,ring,materials,floorHeight});
const throwArcView=buildThrowArcView({THREE,scene});
let throwAim=null,molotovRaiseUntil=0,fragRaiseUntil=0,fragPinAt=0,smokeRaiseUntil=0,smokePinAt=0; // {kind} while V/G/B or the touch button is held
const throwCount=kind=>kind==='frag'?game.player.frags:kind==='smoke'?game.player.smokes:game.player.molotovs;
function beginThrowAim(kind){if(mode!=='play'||endAt)return;throwAim={kind};
 // Frag: pin pull starts on aim, lever held down by the hand, fuse only
 // starts at release — holding the aim never cooks it off in hand.
 if(kind==='frag'&&throwCount('frag')>0){fragPinAt=time;sound.sound('fragPin');}
 // Smoke: same pin-pull on aim, lever held, pop fuse only at release.
 if(kind==='smoke'&&throwCount('smoke')>0){smokePinAt=time;sound.sound('smokePin');}}
function releaseThrowAim(kind){if(!throwAim||throwAim.kind!==kind)return;throwAim=null;throwArcView.hide();if(mode!=='play'||endAt)return;({frag:throwFrag,smoke:throwSmoke,molotov:throwMolotov})[kind](game);consumeEvents();updateHud();}

// Detailed, interchangeable weapon views use the same firing and reload anchors.
mat('gun','#4d5f53',.42,.4);mat('grip','#121b16',.1,.9);mat('glove','#485344',.05,.95);mat('enemy','#535e59',.5,.6);mat('enemyCloth','#27322f',.08,.9);mat('enemyArmor','#7c8986',.35,.65);
const weaponFill=new THREE.PointLight('#e4e8ed',2.2,2.3,2);weaponFill.position.set(-.25,.25,-.05);camera.add(weaponFill);
const muzzleMat=new THREE.MeshBasicMaterial({color:'#ffdf9b',transparent:true,opacity:.9,depthWrite:false});
const weaponModels=buildWeaponModels({THREE,camera,muzzleMat});
// Viewmodel overlay: the held weapon renders in its own scene after a depth
// clear, so it can never clip into walls or terrain (standard FPS practice).
const viewScene=new THREE.Scene(),viewCamera=new THREE.PerspectiveCamera(76,innerWidth/innerHeight,.01,10);
viewScene.add(new THREE.AmbientLight('#cfe0ea',1.15));
const viewKey=new THREE.DirectionalLight('#ffe2bd',1.6);viewKey.position.set(.6,1,.4);viewScene.add(viewKey);
for(const model of weaponModels.values())viewScene.add(model.root);
viewScene.add(weaponModels.get('rifle').light);viewScene.add(weaponFill);
function renderFrame(){renderer.autoClear=true;renderer.render(scene,camera);renderer.autoClear=false;renderer.clearDepth();viewCamera.fov=68;viewCamera.aspect=camera.aspect;viewCamera.updateProjectionMatrix();renderer.render(viewScene,viewCamera);renderer.autoClear=true;}
const playerView=buildPlayerView({THREE,scene,agents:agentModels,muzzleMat,renderer,camera});
const initialModel=weaponModels.get('rifle');
let rifle=initialModel.root,magazine=initialModel.magazine,muzzle=initialModel.muzzle,muzzleMesh=initialModel.flash,muzzleLight=initialModel.light,muzzleUntil=0;
function equipView(id){for(const model of weaponModels.values()){model.root.visible=false;model.muzzle.visible=false;model.light.intensity=0;model.setExtended(game.player.extendedMags);}const model=weaponModels.get(id)||initialModel;rifle=model.root;magazine=model.magazine;muzzle=model.muzzle;muzzleMesh=model.flash;muzzleLight=model.light;muzzleUntil=0;recoil=0;aimBlend=0;scopeZoom=id==='marksman'?4:2;reflexZoom=1;rifle.visible=mode==='play';}

// Field dressing held in both hands while a medkit is applied.
mat('medical','#dce6de',.1,.8);mat('medicalGreen','#63ddb0',.1,.5,'#3bba91',.4);
const medModel=new THREE.Group();viewScene.add(medModel);
box(0,0,0,.38,.23,.13,materials.medical,medModel);box(0,.015,.072,.20,.047,.012,materials.medicalGreen,medModel);box(0,.015,.073,.047,.16,.014,materials.medicalGreen,medModel);
for(const x of [-.24,.24]){box(x,-.055,.01,.14,.13,.2,materials.glove,medModel);box(x,-.14,.15,.14,.15,.25,materials.enemyCloth,medModel);}
medModel.visible=false;
function disposeDrop(group){group.traverse(o=>{if(o.geometry&&o.geometry!==boxGeometry)o.geometry.dispose();});scene.remove(group);}
function disposeBot(bot){agentModels.remove(bot);}
function syncBots(dt){
 const ids=new Set(game.enemies.map(e=>e.id));for(const [id,b]of bots)if(!ids.has(id)){disposeBot(b);bots.delete(id);}
 for(const e of game.enemies){if(e.trainingTarget)continue;let b=bots.get(e.id);if(!b){b=agentModels.create(e);bots.set(e.id,b);}b.darkSector=sectorDark(game.liveGrid,e.x);agentModels.update(b,e,dt,time,camera,settings.reducedMotion,smokeObscures(game.smokes,eye(game.player),eye(e))?'off':touchEnabled());}
 for(const item of game.pickups){let mesh=drops.get(item.id);if(!mesh){mesh=new THREE.Group();const m=item.type==='medkit'||item.type==='health'?materials.medicalGreen:materials.orange;box(0,0,0,.45,.24,.32,materials.dark,mesh);if(item.type==='health'||item.type==='medkit'){box(0,.13,0,.30,.018,.08,m,mesh);box(0,.13,0,.08,.018,.23,m,mesh);}else for(const x of [-.12,0,.12])box(x,.13,0,.04,.02,.23,m,mesh);ring(0,-.1,0,.35,.015,m,mesh).rotation.x=-Math.PI/2;scene.add(mesh);drops.set(item.id,mesh);}mesh.visible=item.active;mesh.position.set(item.x,(item.y||0)+.28+Math.sin(time*3)*.04,item.z);mesh.rotation.y=time*.7;}
 for(const[id,mesh]of drops)if(!game.pickups.some(i=>i.id===id)){disposeDrop(mesh);drops.delete(id);}
}
const dimPropMats=new Map();
function dimPropMaterial(material){
 if(!material?.color)return material;
 if(!dimPropMats.has(material.uuid)){const dim=material.clone();dim.color.copy(material.color).multiplyScalar(.30);if(dim.emissiveIntensity!==undefined)dim.emissiveIntensity*=.08;dimPropMats.set(material.uuid,dim);}
 return dimPropMats.get(material.uuid);
}
function syncFieldProps(){
 for(const s of game.supplies){let mesh=cacheMeshes.get(s.id);if(!mesh){mesh=new THREE.Group();box(0,.35,0,1.25,.7,.7,materials.dark,mesh);box(0,.72,0,1.3,.08,.76,materials.medical,mesh);box(0,.45,.37,.45,.1,.02,materials.medicalGreen,mesh);box(0,.45,.38,.1,.4,.02,materials.medicalGreen,mesh);const marker=ring(0,1.7,0,.24,.025,materials.medicalGreen,mesh);marker.name='marker';scene.add(mesh);cacheMeshes.set(s.id,mesh);}mesh.position.set(s.x,s.y||0,s.z);mesh.visible=!s.used;const supplyDark=sectorDark(game.liveGrid,s.x);mesh.traverse(o=>{if(o.isMesh){o.userData.litMaterial??=o.material;o.material=supplyDark?dimPropMaterial(o.userData.litMaterial):o.userData.litMaterial;}});mesh.getObjectByName('marker').lookAt(camera.position);}
 // VOLT shock traps: small glowing plate, cyan yours / orange AI's.
 for(const trap of game.traps||[]){let mesh=trapMeshes.get(trap.id);if(!mesh){mesh=new THREE.Group();const m=new THREE.MeshBasicMaterial({color:trap.by==='you'?'#67e8f9':'#fb923c',transparent:true,opacity:.85});cylinder(0,.05,0,.42,.1,materials.dark,mesh,12);const disc=cylinder(0,.11,0,.34,.03,m,mesh,16);disc.castShadow=false;for(let i=0;i<4;i++){const a=i*Math.PI/2;box(Math.sin(a)*.3,.16,Math.cos(a)*.3,.07,.14,.07,m,mesh);}scene.add(mesh);trapMeshes.set(trap.id,mesh);}mesh.position.set(trap.x,trap.y,trap.z);mesh.visible=true;}
 for(const[id,mesh]of trapMeshes)if(!(game.traps||[]).some(t=>t.id===id)){disposeDrop(mesh);trapMeshes.delete(id);}
 // BRICK frontal shields: translucent plane 1.05 m ahead of the owner,
 // matching the engine shieldHitDistance bounds exactly.
 const shieldSync=(mesh,state,owner,color,opacity)=>{const on=!!(state&&state.shieldLeft>0&&state.shieldHp>0&&owner&&owner.hp>0);if(!on){if(mesh)mesh.visible=false;return mesh;}if(!mesh){mesh=new THREE.Group();const m=new THREE.MeshBasicMaterial({color,transparent:true,opacity,side:THREE.DoubleSide,depthWrite:false});const plane=new THREE.Mesh(new THREE.PlaneGeometry(2.3,2.1),m);plane.position.y=1.05;plane.castShadow=false;mesh.add(plane);const edge=new THREE.MeshBasicMaterial({color,transparent:true,opacity:Math.min(1,opacity*3)});box(0,2.1,0,2.3,.06,.03,edge,mesh);box(0,0,0,2.3,.06,.03,edge,mesh);box(-1.15,1.05,0,.06,2.1,.03,edge,mesh);box(1.15,1.05,0,.06,2.1,.03,edge,mesh);scene.add(mesh);}mesh.visible=true;mesh.position.set(owner.x-Math.sin(owner.yaw)*1.05,owner.y,owner.z-Math.cos(owner.yaw)*1.05);mesh.rotation.y=owner.yaw;return mesh;};
 shieldMeshYou=shieldSync(shieldMeshYou,game.duel?.ability||game.char?.ability,game.player,'#67e8f9',.13);
 for(const e of game.enemies){const mesh=shieldSync(shieldMeshesAi.get(e.id)||null,e.ability,e,'#fb923c',.22);if(mesh)shieldMeshesAi.set(e.id,mesh);}
 for(const[id,mesh]of shieldMeshesAi)if(!game.enemies.some(e=>e.id===id&&e.hp>0)){mesh.visible=false;shieldMeshesAi.delete(id);}
 for(const b of game.barrels){let mesh=barrelMeshes.get(b.id);if(!mesh){mesh=new THREE.Group();cylinder(0,.55,0,.4,1.1,materials.cargoOrange,mesh,14);for(const y of [.12,.87])ring(0,y,0,.41,.035,materials.dark,mesh).rotation.x=Math.PI/2;box(0,.6,.405,.22,.25,.02,materials.yellow,mesh);box(0,.6,.42,.03,.14,.02,materials.dark,mesh);scene.add(mesh);barrelMeshes.set(b.id,mesh);}mesh.position.set(b.x,b.y,b.z);mesh.visible=b.hp>0;const barrelDark=sectorDark(game.liveGrid,b.x);mesh.traverse(o=>{if(o.isMesh){o.userData.litMaterial??=o.material;o.material=barrelDark?dimPropMaterial(o.userData.litMaterial):o.userData.litMaterial;}});}

}
function fmt(t){return `${String(Math.floor(t/60)).padStart(2,'0')}:${String(Math.floor(t%60)).padStart(2,'0')}`;}
function say(message,seconds=2.4){$('toast').textContent=message;$('toast').classList.add('visible');toastUntil=time+seconds;}
function showZonePrompt(label){const z=game.frontline?.zone;if(!z)return;const d=Math.round(Math.hypot(game.player.x-z.x,game.player.z-z.z));$('zone-prompt-title').textContent='GET TO '+label.toUpperCase();$('zone-prompt-distance').textContent=d+' m · follow the light beam · hold the zone 15s';$('zone-prompt').hidden=false;$('zone-prompt').classList.add('visible');zonePromptUntil=time+4.5;}
function showPanel(id){$('lobby-navigation').inert=true;$('overlay').hidden=false;for(const n of $('overlay').children)n.hidden=n.id!==id;}
function hidePanels(){$('lobby-navigation').inert=false;$('overlay').hidden=true;for(const n of $('overlay').children)n.hidden=true;}
function clearInput(){keys.clear();peekToggle=0;fireHeld=aimHeld=lookDragging=false;throwAim=null;throwArcView.hide();}
function unlock(){if(document.pointerLockElement)document.exitPointerLock();lockWasActive=false;}
function lock(){
 if(mode!=='play')return;
 if(typeof touchEnabled==='function'&&touchEnabled()){$('pointer-hint').hidden=true;return;}
 canvas.focus({preventScroll:true});
 // The automated visual test must not request pointer lock: Chromium recentres
 // the cursor when locking and generates synthetic mouse deltas. Real gameplay
 // still uses pointer lock; only the opt-in CI debug harness skips it.
 if(typeof window!=='undefined'&&window.__kineticDebugEnabled){$('pointer-hint').hidden=true;return;}
 try{const promise=canvas.requestPointerLock?.();promise?.catch?.(()=>{$('pointer-hint').hidden=false;});}catch{$('pointer-hint').hidden=false;}
}
function pause(){if(mode!=='play')return;if(game.duel){openDuel();return;}if(game.story){openStory();return;}if(game.frontline){openFrontline();return;}if(game.combat){openCombat();return;}mode='pause';clearInput();unlock();showPanel('pause-panel');$('resume').focus();}
function resume(){if(game.combat?.result||game.frontline?.result||game.story?.result||game.duel?.result)return;lastFrameTime=performance.now();mode='play';hidePanels();clearInput();sound.start();lock();checkOrientation();}
function clearEffects(){blastKick=0;ballistics.clear();smokeView.clear();$('smoke-cover').style.opacity='0';document.body.classList.remove('low-health');explosionView.clear();shadowBudget.invalidate();for(const b of bots.values()){disposeBot(b);}bots.clear();for(const d of drops.values())disposeDrop(d);drops.clear();$('kill-feed').replaceChildren();$('toast').classList.remove('visible');hitUntil=killUntil=damageUntil=0;recoil=0;aimBlend=0;endAt=0;healUntil=0;healRingFlashUntil=0;healRingFlashKind='';lastHealProgress=0;healFillStart=-9;const hr=$('heal-ring');if(hr)hr.hidden=true;}
// Map cards select in place; Play is the only lobby action that may load a
// different map, and it lands straight in the run (no title/lobby flash).
function navigateToPlay(mapId,runMode,practice=false){
 const o=frontlineUI.options();
 location.href=playDestination(mapId,runMode,{daily:o.daily,wave:o.wave,practice,fresh:FRESH_SIM,debug:bootParams.get('debug')==='1',hud:hudHidden});
}
function storySaves(){
 if(FRESH_SIM)return {};
 const saves={};
 for(const id of STORY_ORDER){try{saves[id]=JSON.parse(localStorage.getItem(STORY_CHAPTERS[id].saveKey)||'null');}catch{saves[id]=null;}}
 return saves;
}
function playFromLobby(){
 const runMode=frontlineUI.options().runMode,selected=lobby.selectedMapId;
 if(runMode==='duel'){if(MAP.id!=='duel'){navigateToPlay('duel','duel');return;}start();return;}
 if(runMode==='story'){
  // The picked map is the chapter Play starts. Substation has no chapter:
  // its button plays Endless there. Locked chapters never start.
  if(selected==='substation'){frontlineUI.choose('frontline');navigateToPlay('substation','frontline');return;}
  if(storyChapterAccess(selected,storySaves())?.locked)return;
  if(selected!==MAP.id){navigateToPlay(selected,'story');return;}
  start();return;
 }
 if(selected!==MAP.id){navigateToPlay(selected,runMode);return;}
 start();
}
function exploreFromLobby(){
 const selected=lobby.selectedMapId;
 if(selected!==MAP.id){navigateToPlay(selected,frontlineUI.options().runMode,true);return;}
 start(true);
}
function start(practice=false,index=selectedMission,practiceArea='deployment',combatDifficulty=settings.difficulty){if(!practice&&frontlineUI.options().runMode==='story'){if(!STORY_MAPS.includes(MAP.id)){frontlineUI.choose('frontline');navigateToPlay(MAP.id,'frontline');return;}const access=storyChapterAccess(MAP.id,storySaves());if(access?.locked){mode='menu';$('menu').hidden=false;renderMenu();say(`CHAPTER ${access.chapter.number} IS LOCKED — CLEAR CHAPTER ${access.clearFirst} FIRST`);return false;}}if(!playerView.isAvailable()){say('OPERATOR PREPARING — TRY AGAIN IN A MOMENT');return false;}if(!practice&&!MAP.training&&!MAP.combatTraining)frontlineUI.rememberMode();shoulderCamera.reset();thirdPersonAutoFallback=false;lobby.close(false);clearEffects();game=createGame({difficulty:MAP.combatTraining?combatDifficulty:settings.difficulty,practice:practice===true,missionIndex:index,weapon:settings.weapon,extendedMags:settings.extendedMags,duelCharacter:settings.duelCharacter,classic:settings.classicMode,tryCharacter,practiceArea,...(practice?{}:{...frontlineUI.options(),...storyUI.options()})});resetMissionTelemetry();if(MAP.training){const options=rangeUI.options();startTraining(game,options.drill,options);}storyUI.launched();lastFrameTime=performance.now();mode='play';hintsShownAt=time;$('hud').classList.remove('hints-faded');$('menu').hidden=true;$('hud').hidden=false;document.body.classList.add('playing');equipView(game.player.weapon);hidePanels();clearInput();sound.start();awardDailyOnPlay();if(game.duel){openDuel('kit');}else lock();consumeEvents();updateHud();checkOrientation();return true;}
function openStory(){if(!game.story||!['play','pause','story'].includes(mode))return;mode='story';clearInput();unlock();storyUI.show();showPanel('story-panel');const nextLink=game.story.result?.reason==='extracted'&&!$('story-next').hidden?$('story-next').querySelector('a'):null;(nextLink||$(game.story.result?game.story.result.reason==='extracted'?'story-replay':'story-retry':'story-resume')).focus();}
function openFrontline(){if(!game.frontline||!['play','pause','frontline'].includes(mode))return;mode='frontline';clearInput();unlock();frontlineUI.show();showPanel('frontline-session-panel');$(game.frontline.result?'frontline-retry':'frontline-resume').focus();}
function openDuel(kind){if(!game.duel)return;mode='duel';clearInput();unlock();duelUI.show(kind||(game.duel.result?'complete':game.duel.state==='kit'?'kit':'pause'));showPanel('duel-panel');}
function openCombat(){if(!game.combat||!['play','pause','combat'].includes(mode))return;mode='combat';clearInput();unlock();combatUI.show();showPanel('combat-session-panel');$(game.combat.result?'combat-retry':'combat-resume').focus();}
function openRange(station){if(!game.training||!['play','pause','range'].includes(mode))return;mode='range';clearInput();unlock();rangeUI.show(station);showPanel('range-panel');$('range-launch').focus();}
function launchRange(options){if(!game.training)return;clearEffects();startTraining(game,options.drill,options);mode='play';hidePanels();clearInput();equipView(game.player.weapon);sound.start();lock();updateHud();checkOrientation();}
function renderMenu(){
 const focusWeapon=document.activeElement?.dataset.weapon,focusMission=document.activeElement?.dataset.mission;
 const wordmark=document.querySelector('.wordmark');wordmark.href='?map='+MAP.id+'&lobby=1'+(FRESH_SIM?'&fresh=1':'');
 wordmark.onclick=e=>{if(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;e.preventDefault();if(mode==='menu'){lobby.selectMap(MAP.id);renderMenu();}else title();};
 $('operation-map').textContent='OPERATION / '+MAP.name.toUpperCase();
 $('map-name').textContent=MAP.name; $('map-description').textContent=MAP.description;
 $('map-size').textContent=MAP.tag+' · '+MAP.size;$('map-playstyle').textContent=MAP.style+' · '+MAP.route;document.documentElement.style.setProperty('--map-accent',MAP.color);
 $('menu-location').textContent=MAP.name.toUpperCase()+' / SOLO CAMPAIGN';
 $('tactical-title').textContent=MAP.name; $('tactical-eyebrow').textContent=MAP.tag+' / TACTICAL OVERVIEW';
 $('foundry-tour').hidden=MAP.id!=='district';
 $('survival-note').textContent=settings.difficulty==='recruit'?'Gentler damage · 2 active shooters':settings.difficulty==='standard'?'Fast bursts · up to 3 active shooters':'Intense crossfire · up to 4 active shooters';
 const unlocked=unlockedMission(progress,settings.difficulty),m=MISSIONS[selectedMission],done=progress.completed[settings.difficulty]||{},record=done[m.id],weapon=configuredWeapon(settings.weapon,settings.extendedMags);
 $('campaign-progress').textContent=`${Object.keys(done).length} / ${MISSIONS.length} CLEARED`;
 $('mission-list').innerHTML=MISSIONS.map((mission,i)=>`<button class="mission-card ${i===selectedMission?'selected':''} ${i>unlocked?'locked':''} ${done[mission.id]?'cleared':''}" data-mission="${i}" aria-pressed="${i===selectedMission}" aria-label="Mission ${i+1}: ${mission.name}, ${mission.target} kills${i>unlocked?', locked':''}"><span class="mission-number">${done[mission.id]?'✓':String(i+1).padStart(2,'0')}</span><span><strong>${mission.name}</strong><small>${i>unlocked?'LOCKED · CLEAR MISSION '+String(i).padStart(2,'0'):done[mission.id]?'CLEARED · REPLAY AVAILABLE':mission.area.toUpperCase()}</small></span><span class="mission-target">${mission.target}<small>KILLS</small></span></button>`).join('');
 for(const button of $('mission-list').querySelectorAll('button'))button.onclick=()=>{selectedMission=Number(button.dataset.mission);renderMenu();};
 $('brief-area').textContent=m.area.toUpperCase();$('brief-threat').textContent=`THREAT ${m.threat} / 5`;$('mission-brief').textContent=m.brief;$('mission-intel').textContent=m.intel;
 $('brief-objectives').innerHTML=m.tasks.map(t=>`<li><span>${t.kind==='hold'?'HOLD':t.kind==='intel'?'INTEL':'SABOTAGE'}</span>${t.label}</li>`).join('')+`<li class=exfil><span>EXTRACT</span>${m.extraction.label}</li>`;
 $('mission-record').textContent=record?`BEST ${record.score.toLocaleString()} · ${fmt(record.seconds)}`:selectedMission>unlocked?'COMPLETE THE PREVIOUS MISSION':'FIRST DEPLOYMENT';
 $('deployment-name').textContent=m.name.toUpperCase();$('deployment-detail').textContent=`MISSION ${String(selectedMission+1).padStart(2,'0')} · ${m.target} KILLS + FIELD OBJECTIVES`;
 $('start').disabled=selectedMission>unlocked;$('start').querySelector('span').textContent=selectedMission>unlocked?'PREVIOUS MISSION REQUIRED':`DEPLOY MISSION ${String(selectedMission+1).padStart(2,'0')}`;
 $('loadout-description').textContent=weapon.description;$('loadout-summary').textContent=weapon.name+' / '+(weapon.extended?'EXTENDED':'STANDARD');
 $('weapon-power').textContent=`${weapon.damage}${weapon.pellets>1?' × '+weapon.pellets:''} BODY · ${weapon.headDamage}${weapon.pellets>1?' / PELLET':''} HEAD · ${weapon.falloff} M FULL POWER`;
 const base=weaponById(weapon.id),extended=configuredWeapon(weapon.id,true);
 $('magazine-setup').value=settings.extendedMags?'extended':'standard';
 $('magazine-setup').options[0].textContent=`Standard / ${base.magazine} rounds`;
 $('magazine-setup').options[1].textContent=`Extended / ${extended.magazine} rounds`;
 $('magazine-note').textContent=`Applies to all six guns · ${settings.extendedMags?'+'+(extended.reload-base.reload).toFixed(2)+'s full reload on '+weapon.name:'standard reload speed'}`;
 $('loadout-options').innerHTML=WEAPONS.map(w=>`<button class="loadout-option ${w.id===weapon.id?'selected':''}" data-weapon="${w.id}" aria-pressed="${w.id===weapon.id}" aria-label="${w.name} ${w.type}"><b>${w.name}</b><small>${w.mode} / ${configuredWeapon(w.id,settings.extendedMags).magazine}</small></button>`).join('');
 for(const button of $('loadout-options').querySelectorAll('button'))button.onclick=()=>{settings.weapon=button.dataset.weapon;saveSettings();renderMenu();};
 rangeUI.menu();combatUI.menu(settings.difficulty);frontlineUI.menu(settings.difficulty);storyUI.menu(frontlineUI.options().runMode);lobby.render(weapon);
 if(lobbyCharacters){syncCharacterCards(lobbyCharacters,settings.duelCharacter);const art=$('lobby-character-art');if(art&&art.dataset.character!==settings.duelCharacter){art.dataset.character=settings.duelCharacter;art.src=`./characters/${settings.duelCharacter}.svg?v=45.2`;art.alt=CHARACTERS[settings.duelCharacter].name+' character artwork';}$('lobby-character-title').textContent=CHARACTERS[settings.duelCharacter].name;$('lobby-character-role').textContent=CHARACTERS[settings.duelCharacter].tag||'';const c=CHARACTERS[settings.duelCharacter];const runMode=frontlineUI.options().runMode;const applies=runMode==='frontline'||runMode==='duel';$('lobby-character-detail').textContent=settings.classicMode?'Classic mode is on: Live Grid and abilities are off. Turn it off in Settings to pick a character.':`${c.name} · ${characterLine(c.id)}.${applies?' Locked when the run starts.':' Your character shows in every mode; the ability works in Duel and Endless/Daily/Wave.'} Some enemies carry characters too, at most two at a time. On phone the ability button takes the dash slot. Your record: ${characterRecordLine(profile)}.`;}
 if(focusWeapon)$('loadout-options').querySelector('[data-weapon="'+focusWeapon+'"]')?.focus();
 if(focusMission)$('mission-list').querySelector('[data-mission="'+focusMission+'"]')?.focus();
}
function flushKillXp(){
 if(!pendingKills.count)return;
 const batch=pendingKills;pendingKills={count:0,headshots:0};
 awardProgress({type:'kills',count:batch.count,headshots:batch.headshots},true);
}
let completionNonce=0;
const completionId=prefix=>`${prefix}:${Date.now().toString(36)}:${++completionNonce}`;
function awardProgress(event,quiet=false){
 if(event.type!=='kills')flushKillXp();
 const result=awardXp(profile,event);profile=result.profile;
 if(!FRESH_SIM&&!result.duplicate)saveProfile(localStorage,profile);
 if(!quiet&&result.leveledUp)say(`LEVEL ${result.levelAfter} · ${result.title.toUpperCase()}`,3.5);
 else if(!quiet&&result.newBadges.length)say(`BADGE UNLOCKED · ${result.newBadges[0].label.toUpperCase()}`,3.5);
 else if(!quiet&&result.xpGained>=50)say(`+${result.xpGained} XP · ${result.label.toUpperCase()}`,2.6);
 return result;
}
window.addEventListener('beforeunload',flushKillXp);
function completeMission(event){
 const r0=event.result;
 awardProgress({type:'missionComplete',mapId:MAP.id,index:r0.index,difficulty:game.difficulty,eventId:completionId(`mission:${MAP.id}:${r0.index}:${game.difficulty}`)});
 const r=event.result;progress=recordMission(progress,game.difficulty,r.index,r.score,r.seconds);if(!FRESH_SIM)try{localStorage.setItem(progressKey,JSON.stringify(progress));}catch{}
 selectedMission=Math.min(MISSIONS.length-1,r.index+1);clearInput();unlock();showAfterActionReport('mission-debrief',r);
 if(event.final){endGame(true);return;}
 mode='mission';showPanel('mission-panel');const next=MISSIONS[r.index+1];
 $('clear-title').textContent=MISSIONS[r.index].name+' cleared.';$('clear-kills').textContent=`${r.kills} / ${MISSIONS[r.index].target}`;$('clear-time').textContent=fmt(r.seconds);$('clear-accuracy').textContent=`${r.shots?Math.round(r.hits/r.shots*100):0}%`;$('clear-score').textContent=r.score.toLocaleString();
 $('next-name').textContent=`${String(r.index+2).padStart(2,'0')} / ${next.name}`;$('next-intel').textContent=`${next.target} kills · ${next.tasks.length} field objective${next.tasks.length>1?'s':''} · extraction. ${next.intel}`;$('next-mission').focus();
}
function nextMission(){if(!advanceMission(game))return;resetMissionTelemetry();clearEffects();mode='play';hidePanels();clearInput();equipView(game.player.weapon);sound.start();lock();consumeEvents();updateHud();checkOrientation();}
function openMap(){if(mode!=='play')return;mode='map';clearInput();unlock();showPanel('map-panel');drawTactical();$('close-map').focus();}
function title(){flushKillXp();lobby.close(false);mode='menu';clearInput();unlock();hidePanels();$('menu').hidden=false;$('hud').hidden=true;document.body.classList.remove('playing');rifle.visible=false;clearEffects();game=createGame({missionIndex:selectedMission});game.events.length=0;renderMenu();$('start').focus();}
function settingsPanel(){panelFrom=mode;const fromPlay=mode==='play';mode='settings';clearInput();if(fromPlay)unlock();showPanel('settings-panel');$('settings-panel').scrollTop=0;$('sensitivity').focus({preventScroll:true});}
function closeSettings(){hidePanels();if(panelFrom==='menu'||panelFrom==='help'){mode='menu';}else if(panelFrom==='result'){mode='result';showPanel('result-panel');}else if(panelFrom==='mission'){mode='mission';showPanel('mission-panel');}else if(panelFrom==='story'){mode='story';showPanel('story-panel');}else if(panelFrom==='frontline'){mode='frontline';showPanel('frontline-session-panel');}else if(panelFrom==='combat'){mode='combat';showPanel('combat-session-panel');}else if(panelFrom==='duel'){mode='duel';showPanel('duel-panel');}else{mode='pause';showPanel('pause-panel');}}
function setAudio(value){settings.sound=value;sound.start();sound.levels();$('sound').classList.toggle('sound-on',value);$('sound').setAttribute('aria-label',value?'Mute sound':'Enable sound');$('audio-enabled').checked=value;saveSettings();}
function applyResolution(){const profile=renderProfile(settings.quality);renderer.setPixelRatio(Math.min(devicePixelRatio,profile.pixelRatio)*(settings.adaptiveResolution?resolution.scale:1));}
function applyReducedMotion(){document.body.classList.toggle('reduced-motion',settings.reducedMotion);document.body.classList.toggle('lobby-reduced',settings.reducedMotion);}
function setQuality(value){settings.quality=['high','balanced','low'].includes(value)?value:'balanced';const profile=renderProfile(settings.quality);resolution.reset();applyResolution();renderer.shadowMap.enabled=profile.shadowHz>0;renderer.shadowMap.autoUpdate=false;sun.shadow.mapSize.set(profile.shadowSize||1024,profile.shadowSize||1024);if(sun.shadow.map){sun.shadow.map.dispose();sun.shadow.map=null;}shadowBudget.invalidate();environment.setQuality?.(settings.quality);objectiveView.setQuality?.(settings.quality,settings.touchControls==='on'||(settings.touchControls==='auto'&&isTouchDevice()));smokeView.setQuality(settings.quality,settings.touchControls==='on'||(settings.touchControls==='auto'&&isTouchDevice()));saveSettings();}
const burst=(point,color,count=7)=>ballistics.burst(point,color,count);
const tracer=(a,b,enemy=false)=>ballistics.tracer(a,b,enemy);
function addKillFeed(e){const row=document.createElement('div');row.innerHTML=`<span>YOU</span><b>${e.head?'⌖':'›'}</b><span>${enemyProfile(e.role).name}</span>`;if(e.head)row.classList.add('headshot');$('kill-feed').prepend(row);while($('kill-feed').children.length>3)$('kill-feed').lastElementChild.remove();setTimeout(()=>row.remove(),4500);}
function endGame(won){
 mode='result';clearInput();unlock();showPanel('result-panel');showAfterActionReport('result-debrief',won?(game.results.at(-1)||null):null);
 $('result-label').textContent=won?'OPERATION COMPLETE':'OPERATION FAILED';$('result-title').textContent=won?'Sector secured.':'Run it back.';
 $('result-description').textContent=won?`Extraction complete. ${game.stats.kills} hostiles eliminated in this run. Every mission is now available to replay.`:`${deathCauseLabel(game.deathCause)?deathCauseLabel(game.deathCause)+'. ':''}${currentMission(game).name}: ${game.missionKills} / ${currentMission(game).target} kills. Retry this mission with fresh supplies. Earlier mission unlocks are kept.`;
 $('result-score').textContent=game.stats.score.toLocaleString();$('result-distance').textContent=`${Math.round(game.stats.distance)} M COVERED · ${fmt(game.time)} IN COMBAT · ${Math.round(game.stats.healed)} HP RESTORED`;$('result-kills').textContent=game.stats.kills;$('result-headshots').textContent=game.stats.headshots;$('result-accuracy').textContent=`${game.stats.shots?Math.round(game.stats.hits/game.stats.shots*100):0}%`;
 let best=0;const key=`kinetic-missions-best-${MAP.id==='district'?'':MAP.id+'-'}${game.difficulty}-${game.missionIndex}`;if(!FRESH_SIM)try{best=Number(localStorage.getItem(key)||0);if(game.stats.score>best)localStorage.setItem(key,String(game.stats.score));}catch{}
 $('personal-best').textContent=FRESH_SIM?'FRESH SIMULATION · SCORE NOT SAVED':game.stats.score>best?'NEW PERSONAL BEST':`BEST ${best.toLocaleString()} · ${settings.difficulty.toUpperCase()}`;$('result-frontline').textContent='PLAY ENDLESS FRONTLINE →';$('play-again').firstChild.textContent=won?'REPLAY LAST MISSION ':'RETRY MISSION ';$('play-again').focus();
}
function consumeEvents(){
 if(!game.practice&&!game.frontline&&!game.story&&!game.combat&&!game.duel){for(const e of game.events){if(e.type!=='shot')continue;const row=missionTelemetry.weapons[e.weapon]||(missionTelemetry.weapons[e.weapon]={shots:0,hits:0,damage:0,headHits:0});row.shots++;row.hits+=e.hit?1:0;row.damage+=Math.max(0,Number(e.damage)||0);row.headHits+=e.headHit?1:0;missionTelemetry.shots=(missionTelemetry.shots||0)+1;missionTelemetry.hits=(missionTelemetry.hits||0)+(e.hit?1:0);}}
 const hits=game.events.filter(e=>e.type==='hit');if(hits.length){const head=hits.some(e=>e.head),armored=hits.some(e=>e.armored);hitUntil=time+.24;$('hitmarker').classList.toggle('headshot',head);$('hitmarker').classList.toggle('armored',armored&&!head);$('hit-detail').textContent=`${head?'HEADSHOT':armored?'ARMOR HIT':'HIT'} · ${Math.round(hits.reduce((sum,e)=>sum+(e.damage||0),0))}`;sound.sound(head?'head':armored?'armor':'hit');}
 for(const e of game.events){
  if(e.type.startsWith('story')){storyUI.event(e);if(e.type==='storyComplete'){if(e.result.reason==='extracted')awardProgress({type:'chapterComplete',mapId:MAP.id,difficulty:e.result.difficulty,eventId:completionId(`chapter:${MAP.id}:${e.result.difficulty}`)});sound.sound(e.result.reason==='extracted'?'won':'lost');openStory();}else if(e.type==='storyCheckpoint'){sound.sound('pickup');}}
  if(e.type==='shot'){const w=weaponById(e.weapon);sound.sound('shot',{weapon:e.weapon,space:acousticSpace(eye(game.player),ROOFS)});recoil=Math.min(.2,recoil+w.recoil*feelFor(w.id).viewKick);muzzleUntil=time+feelFor(w.id).muzzleTime;if(thirdPersonActive){playerView.muzzlePosition(muzzleWorld);playerView.fire(time);}else muzzle.getWorldPosition(muzzleWorld);for(const point of e.points||[e.point])tracer(muzzleWorld,point);const model=weaponModels.get(e.weapon);if(!thirdPersonActive){model.eject.getWorldPosition(temp);ballistics.eject(temp,camera.quaternion,e.weapon);}for(const impact of e.impacts){ballistics.impact(impact,w.pellets>1);burst(impact.point,impact.material==='metal'?'#ffd58b':'#a79f8e',w.pellets>1?1:4);}if(e.impacts.length)sound.sound('impact',{...audioPosition(e.impacts[0].point),material:e.impacts[0].material});}
  if(e.type==='trainingTarget'){killUntil=time+1;$('kill-confirm').querySelector('b').textContent=e.head?'HEADSHOT':'TARGET DOWN';$('kill-confirm').querySelector('span').textContent='RANGE';sound.sound('kill');}
  if(e.type==='frontlineStart'){frontlineRunStamp++;sound.sound('round');showZonePrompt(game.frontline.zone.label);}
  if(e.type==='frontlineZone'){sound.sound('round');showZonePrompt(e.label);}
  if(e.type==='frontlineSecured'){awardProgress({type:'zoneSecured',runZones:game.frontline.zones,eventId:`zone:${frontlineRunStamp}:${game.frontline.zones}`},true);shadowBudget.invalidate();sound.sound('pickup');say('ZONE SECURED · +250 · FIELD SUPPLIES RESTORED',3.5);}
  if(e.type==='frontlineStreak'){sound.sound('pickup');say(`${e.streak}× STREAK · ${e.reward}`,2.6);}
  if(e.type==='enemyGrenade'){sound.sound('fragThrow');say('INCOMING FRAG · MOVE',1.8);}
  if(e.type==='enemyUtility'){sound.sound(e.kind==='molotov'?'molotovThrow':e.kind==='smoke'?'smoke':'fragThrow',audioPosition(e));say(e.kind==='molotov'?'INCOMING MOLOTOV · MOVE':e.kind==='smoke'?'AI SMOKE · IT IS MOVING':'INCOMING FRAG · MOVE',1.8);}
  if(e.type==='molotovThrow'){sound.sound('molotovThrow');molotovRaiseUntil=time+.38;}
  if(e.type==='fragThrow')fragRaiseUntil=time+.38;
  if(e.type==='molotovFire'){sound.sound('molotovFire',audioPosition(e));if(e.fromEnemy)say('FIRE ON THE GROUND · DO NOT STAND IN IT',2);}
  if(e.type==='molotovOut'){sound.sound('molotovOut',audioPosition(e));say('SMOKE PUT THE FIRE OUT',1.6);}
  if(e.type==='molotovCrackle')sound.sound('molotovCrackle',audioPosition(e));
  if(e.type==='frontlinePressure'){sound.sound('round');say(`PRESSURE ${e.tier} · UP TO ${e.cap} HOSTILES`,3);}
  if(e.type==='frontlineWave'){sound.sound(e.boss?'signal':'round');say(e.boss?`WAVE ${e.wave} · BOSS JUGGERNAUT INBOUND`:`WAVE ${e.wave} · ${e.target} HOSTILES`,3.5);}
  if(e.type==='frontlineWaveClear'){awardProgress({type:'waveClear',wave:e.wave,eventId:`wave:${frontlineRunStamp}:${e.wave}`},true);sound.sound('pickup');say(`WAVE ${e.wave} CLEARED · +35 HP · +300`,3);}
  if(e.type==='frontlineComplete'){if(game.char&&!FRESH_SIM){profile=recordCharacterResult(profile,game.char.id,e.result.reason!=='defeated');saveProfile(localStorage,profile);}awardProgress({type:'frontlineComplete',daily:e.result.daily,wave:e.result.wave,day:e.result.day,zones:e.result.zones,kills:e.result.kills,seconds:e.result.seconds,eventId:completionId(`frontline:${e.result.seed}`)});frontlineUI.completed(e.result);sound.sound(e.result.reason==='defeated'?'lost':'round');openFrontline();}
  if(e.type==='duelKit'){openDuel('kit');}
  if(e.type==='duelRound'){say(`ROUND ${e.round} · ${weaponById(e.primary).name} BOTH SIDES · AI: ${CHARACTERS[e.aiCharacter].name}`,2.8);sound.sound('round');}
  if(e.type==='duelFight'){say('FIGHT',1.2);sound.sound('round');}
  if(e.type==='duelZoneOpen'){say('CENTRE ZONE OPEN · HOLD 5s TO WIN THE ROUND',3);sound.sound('round');}
  if(e.type==='duelRoundEnd'){say(e.winner==='draw'?'DRAW · REPLAY THE ROUND':e.winner==='you'?`ROUND YOURS · ${e.scoreYou} — ${e.scoreAi}`:`ROUND TO THE AI · ${e.scoreYou} — ${e.scoreAi}`,3);sound.sound(e.winner==='you'?'won':'lost');}
  if(e.type==='abilityPing'){sound.sound('ping');say(e.by==='you'?(e.found?'PING · CONTACT ON RADAR · YOUR POSITION REVEALED':'PING · NO CONTACT IN 20M · YOUR POSITION REVEALED'):((game.duel?.ability||game.char?.ability)?.silentLeft>0?'ENEMY PING · HUSH KEPT YOU HIDDEN · AI MARKED ON RADAR':'ENEMY PING · AI MARKED ON RADAR'),2.6);}
  if(e.type==='abilitySilent'&&e.by==='you'){sound.sound('silent');say('SILENT STEPS · 4s · NO FOOTSTEP SOUND',2);}
  if(e.type==='abilityTrap'){sound.sound('ping',audioPosition(e));say(e.by==='you'?'SHOCK TRAP SET · 25 DMG + SLOW':'ENEMY SHOCK TRAP SET · WATCH THE GROUND',2.2);}
  if(e.type==='abilityVolt'){sound.sound('breaker',audioPosition(e));say('VOLT · GRID TRIGGERED FROM RANGE',2.2);}
  if(e.type==='abilityShield'){sound.sound('silent',audioPosition(e));say(e.by==='you'?'SHIELD UP · 300 HP · 8s · FRONT ONLY':'ENEMY SHIELD UP · FLANK IT',2.2);}
  if(e.type==='trapTriggered'){sound.sound('floorLive',audioPosition(e));say(e.by==='you'?`TRAP HIT · ${e.damage} DMG · ENEMY SLOWED`:`SHOCK TRAP · ${e.damage} DMG · SLOWED`,2.2);}
  if(e.type==='shieldHit'&&e.shieldHp<=0)say(e.by==='you'?'ENEMY SHIELD DOWN':'YOUR SHIELD IS DOWN',1.8);
  if(e.type==='duelComplete'){if(!game.classic&&!FRESH_SIM){profile=recordCharacterResult(profile,game.duel.character,e.result.winner==='you');saveProfile(localStorage,profile);}awardProgress({type:'duelComplete',winner:e.result.winner,eventId:completionId(`duel:${e.result.winner}`)});sound.sound(e.result.winner==='you'?'won':'lost');openDuel('complete');}
  if(e.type==='combatStart'){sound.sound('round');say(`ENDLESS TRAINING · UP TO ${e.cap} OPPONENTS · T TO LEAVE`,3);}
  if(e.type==='combatDown'){clearInput();say('RESPAWNING · YOUR SESSION CONTINUES',3);}
  if(e.type==='combatRespawn'){hintsShownAt=time;$('hud').classList.remove('hints-faded');clearInput();shadowBudget.invalidate();sound.sound('heal');say('BACK IN · FULL SUPPLIES · 3s SPAWN PROTECTION',3);}
  if(e.type==='combatComplete'){sound.sound('round');openCombat();}
  if(e.type==='trainingComplete'){rangeUI.completed(e.result);sound.sound('round');openRange();}
  if(e.type==='weapon'){equipView(e.weapon);sound.sound('weapon');say(e.weapon==='knife'?'KNIFE · MELEE · +13% SPEED':`${weaponById(e.weapon).name} · ${weaponById(e.weapon).type}`,1.2);}
  if(e.type==='knifeSwing')sound.sound('knifeSwing',e.by==='ai'?audioPosition(e):undefined);
  if(e.type==='knifeRaise'){sound.sound('knifeRaise',audioPosition(e));say('KNIFE RAISED · MOVE',1);}
  if(e.type==='knifeHit'){sound.sound('knifeHit',e.by==='ai'?audioPosition(e):undefined);if(e.by==='you'&&e.backstab)say('BACKSTAB · 150',1.4);}
  if(e.type==='hit')burst(e,e.head?'#f6d99a':'#ffb17c',hits.length>1?2:7);
  if(e.type==='kill'){killUntil=time+1.5;$('kill-confirm').querySelector('b').textContent=game.duel?'DUELIST DOWN':e.role==='juggernaut'?'JUGGERNAUT ELIMINATED':e.head?'HEADSHOT':'HOSTILE DOWN';$('kill-confirm').querySelector('span').textContent=`+${e.score}`;addKillFeed(e);sound.sound('kill');if(!game.practice&&!game.duel&&!game.combat&&!MAP.training){pendingKills.count++;if(e.head)pendingKills.headshots++;if(pendingKills.count>=25)flushKillXp();}}
  if(e.type==='enemyShot'){sound.sound('enemy',{...audioPosition(e.origin),weapon:e.weapon});const throughSmoke=smokeObscures(game.smokes,eye(game.player),e.origin);tracer(e.origin,e.point,true,throughSmoke?.18:1);const b=bots.get(e.id);if(b&&!throughSmoke){b.fireUntil=time+(e.dark?.22:.065);if(e.dark)b.darkFlashUntil=time+.22;}if(e.impact){ballistics.impact(e.impact,true);burst(e.point,e.impact.material==='metal'?'#ffd39a':'#a59c88',3);}}
  if(e.type==='damage'){damageUntil=time+.38;sound.sound('damage');const angle=Math.atan2(e.x-game.player.x,-(e.z-game.player.z))+game.player.yaw;$('damage-direction').style.transform=`translate(-50%,-50%) rotate(${angle}rad)`;}
  if(['reload','loaded','dash','shellLoaded','fragThrow','shotgunPump'].includes(e.type))sound.sound(e.type,{weapon:e.weapon});
  if(e.type==='reloadCue')sound.sound('reloadCue',{weapon:e.weapon,cue:e.cue});
  if(e.type==='enemyReload'||e.type==='fragBounce'||e.type==='smokeBounce'||e.type==='fragBeep')sound.sound(e.type,{...audioPosition(e),surface:e.surface,heavy:e.heavy,strength:e.strength,roll:e.roll,fuse:e.fuse,weapon:e.weapon,duration:e.duration});
  if(e.type==='smokeThrow'){sound.sound('smokeThrow');smokeRaiseUntil=time+.38;}
  if(e.type==='enemyStep'){const pos=audioPosition(e),hear=audibleStep({gait:e.gait||'walk',distance:pos.distance,occluded:pos.occluded});if(hear.audible){sound.sound('enemyStep',{...pos,surface:e.surface,heavy:e.heavy,volume:.25+.75*hear.volume});const cue=$('step-cue');if(cue){cue.style.transform=`translate(-50%,-50%) rotate(${bearingFor(game.player.yaw,e.x-game.player.x,e.z-game.player.z)}rad)`;cue.style.opacity=String(.25+.65*hear.closeness);stepCueUntil=time+.55;}}}
  if(e.type==='pickup'){sound.sound('pickup');say(e.item==='medkit'?'+1 MEDKIT · H TO APPLY':e.item==='health'?'+35 HEALTH':'AMMO PACK · ALL WEAPONS',1.8);}
  if(e.type==='healStart'){healStartedAt=time;sound.sound('healStart');nextHealPulse=time+HEAL_SOUND.loopEvery;healRingFlashUntil=0;lastHealProgress=0;healFillStart=-9;}if(e.type==='healCancel'){sound.sound('healCancel');nextHealPulse=0;healRingFlashKind='interrupted';healRingFlashUntil=time+HEAL_INTERRUPTED_SECONDS;healFillStart=-9;}if(e.type==='healed'){sound.sound('heal');nextHealPulse=0;healUntil=time+.7;healRingFlashKind='complete';healRingFlashUntil=time+.45;healFillTo=game.player.hp;healFillFrom=Math.max(0,game.player.hp-e.amount);healFillStart=settings.reducedMotion?-9:time;say(`+${e.amount} HEALTH`,2);}
  if(e.type==='notice')say(e.message,2);if(e.type==='resupply'){shadowBudget.invalidate();sound.sound('pickup');say('RESUPPLIED · MEDKIT / AMMO / SMOKE / FRAG',2.5);}
  if(e.type==='smoke'){sound.sound('smoke',audioPosition(e));if(!e.fromEnemy)say('SMOKE DEPLOYED · BREAK LINE OF SIGHT',1.8);}
  if(e.type==='explosion'){shadowBudget.invalidate();frameMeter.beginBlast(performance.now());sound.sound('explosion',audioPosition(e));explosionView.burst(e,{reducedMotion:settings.reducedMotion});const d=Math.hypot(e.x-game.player.x,e.y-game.player.y,e.z-game.player.z);blastKick=Math.max(blastKick,blastShake(d,!lineOfSight(eye(game.player),e),settings.reducedMotion));}
  if(e.type==='land')sound.sound('step',{surface:surfaceFor(MAP.id,game.player.y),volume:1});
  if(e.type==='objectiveComplete'){sound.sound('pickup');say(`${e.label.toUpperCase()} · +250`,3);}
  if(e.type==='breakerTripped'){sound.sound('breaker',audioPosition(e));say(e.by==='ai'?`HOSTILE TRIPPED THE ${e.label} BREAKER · SECTOR DARK 20s`:`${e.label} SECTOR DARK · POWER RETURNS IN 20s`,3.2);shadowBudget.invalidate();}
  if(e.type==='floorWarning'){sound.sound('floorSiren',audioPosition(e));say(`⚠ ELECTRIC FLOOR · ${e.label} LIVE IN 3s · GET OFF THE PLATE`,3);shadowBudget.invalidate();}
  if(e.type==='floorLive'){sound.sound('floorLive',audioPosition(e));say(`⚡ ${e.label} FLOOR LIVE · 5s`,2.2);}
  if(e.type==='floorSafe')say(`${e.label} FLOOR SAFE`,1.6);
  if(e.type==='blackout'){sound.sound('blackout');say('TOTAL BLACKOUT · 10s · muzzle flash, footsteps and eye glow give you away',3.4);shadowBudget.invalidate();}
  if(e.type==='blackoutEnd')say('BLACKOUT OVER',1.8);
  if(e.type==='sectorReset'){sound.sound('breakerReset',audioPosition(e));say(`${e.label} SECTOR POWER RESTORED`,2.4);shadowBudget.invalidate();}
  if(e.type==='extractReady'){sound.sound('round');say('OBJECTIVES CLEAR · REACH THE GREEN EXTRACTION POINT',3.5);}
  if(e.type==='missionStart'){sound.sound('round');}if(e.type==='ready'){sound.sound('pickup');}
  if(e.type==='fight'){say(`${currentMission(game).name.toUpperCase()} · FOLLOW THE OBJECTIVE DIAMOND`,2.5);sound.sound('round');}
  if(e.type==='missionComplete'){sound.sound(e.final?'won':'round');toastUntil=time;completeMission(e);}
  if(e.type==='lost'){flushKillXp();sound.sound('lost');endAt=time+.8;clearInput();}
 }game.events.length=0;
}
// Sound occlusion is walls only (lineOfSight ignores smoke): footsteps
// and shots stay audible inside and through a smoke cloud, pan intact.
function audioPosition(point){const p=game.player,dx=point.x-p.x,dz=point.z-p.z,d=Math.hypot(dx,dz);return{distance:d,space:acousticSpace(point,ROOFS),occluded:!lineOfSight(eye(p),{x:point.x,y:point.y??floorHeight(point.x,point.z)+1,z:point.z}),pan:THREE.MathUtils.clamp((Math.cos(p.yaw)*dx-Math.sin(p.yaw)*dz)/Math.max(d,1),-1,1)};}
const radar=$('radar').getContext('2d'),tactical=$('tactical-map').getContext('2d');
function drawCover(c,b,sx,sz,scale){if(b.kind!=='rock'){c.fillRect(sx(b.x-b.w/2),sz(b.z-b.d/2),b.w*scale,b.d*scale);return;}c.beginPath();rockOutline(b).forEach((p,i)=>i?c.lineTo(sx(p.x),sz(p.z)):c.moveTo(sx(p.x),sz(p.z)));c.closePath();c.fill();}
function drawMap(c,full=false){const width=c.canvas.width,height=c.canvas.height,pad=full?36:10,scale=Math.min((width-pad*2)/(ARENA.x1-ARENA.x0),(height-pad*2)/(ARENA.z1-ARENA.z0)),sx=x=>width/2+x*scale,sz=z=>height/2+z*scale,p=game.player;
 c.clearRect(0,0,width,height);c.fillStyle='#111d27';c.fillRect(0,0,width,height);c.strokeStyle='#a6bfd418';c.lineWidth=1;for(let x=ARENA.x0;x<=ARENA.x1;x+=8){c.beginPath();c.moveTo(sx(x),sz(ARENA.z0));c.lineTo(sx(x),sz(ARENA.z1));c.stroke();}for(let z=ARENA.z0;z<=ARENA.z1;z+=8){c.beginPath();c.moveTo(sx(ARENA.x0),sz(z));c.lineTo(sx(ARENA.x1),sz(z));c.stroke();}
 c.fillStyle='#253b46';for(const r of [...PLATFORMS,...RAMPS])c.fillRect(sx(r.x0),sz(r.z0),(r.x1-r.x0)*scale,(r.z1-r.z0)*scale);c.fillStyle='#7b8d9699';for(const b of COVER)drawCover(c,b,sx,sz,scale);
 if(game.liveGrid?.floor?.zone&&game.liveGrid.floor.phase!=='idle'){const z=game.liveGrid.floor.zone;c.fillStyle=game.liveGrid.floor.phase==='live'?'rgba(120,230,255,.55)':'rgba(255,176,46,.55)';c.fillRect(sx(z.x0),sz(z.z0),(z.x1-z.x0)*scale,(z.z1-z.z0)*scale);}
 if(game.liveGrid)for(const sector of GRID_SECTORS)if(game.liveGrid.sectors[sector.id].dark){c.fillStyle='rgba(2,6,12,.62)';c.fillRect(sx(sector.x0),sz(ARENA.z0),(sector.x1-sector.x0)*scale,(ARENA.z1-ARENA.z0)*scale);}
 for(const s of game.supplies){if(s.used)continue;c.fillStyle='#81e8be';c.font=`bold ${full?18:10}px monospace`;c.textAlign='center';c.fillText('+',sx(s.x),sz(s.z)+3);}
 for(const fire of game.fires||[]){c.fillStyle='rgba(255,122,40,.55)';c.beginPath();c.arc(sx(fire.x),sz(fire.z),3.2*scale,0,Math.PI*2);c.fill();}
 for(const smoke of game.smokes){const v=smokeVolume(smoke);c.fillStyle=`rgba(202,219,221,${v.opacity*.28})`;c.beginPath();c.arc(sx(v.x),sz(v.z),v.radius*scale,0,Math.PI*2);c.fill();}
 for(const e of game.enemies){if(e.hp<=0||game.duel||smokeObscures(game.smokes,eye(p),eye(e)))continue;c.fillStyle=e.state==='aiming'?'#ffdda9':'#ff795c';c.beginPath();c.arc(sx(e.x),sz(e.z),full?4.5:2.5,0,Math.PI*2);c.fill();}
 for(const trap of game.traps||[]){if(trap.by!=='you')continue;c.strokeStyle='#67e8f9';c.lineWidth=2;c.beginPath();c.arc(sx(trap.x),sz(trap.z),full?7:4,0,Math.PI*2);c.stroke();}
 for(const r of[game.duel?.reveal,...(game.char?.reveals||[])].filter(Boolean)){const rx=sx(r.x),rz=sz(r.z),pulse=full?9:6;c.strokeStyle='#ffd166';c.lineWidth=2;c.beginPath();c.moveTo(rx,rz-pulse);c.lineTo(rx+pulse,rz);c.lineTo(rx,rz+pulse);c.lineTo(rx-pulse,rz);c.closePath();c.stroke();c.fillStyle='#ffd166';c.beginPath();c.arc(rx,rz,2,0,Math.PI*2);c.fill();}
 drawObjectiveMap(c,game,sx,sz,full);
 c.save();c.translate(sx(p.x),sz(p.z));c.rotate(-p.yaw);c.fillStyle='#a0e8eb';c.beginPath();const r=full?10:5;c.moveTo(0,-r);c.lineTo(r*.65,r*.7);c.lineTo(0,r*.3);c.lineTo(-r*.65,r*.7);c.closePath();c.fill();c.restore();
 if(full){c.font='bold 13px monospace';c.textAlign='center';for(const zone of ZONES){const x=sx(zone.x),y=sz(zone.z);const measured=c.measureText(zone.name).width;c.fillStyle='#0b1825dd';c.fillRect(x-measured/2-6,y-26,measured+12,20);c.fillStyle='#e0e9ed';c.fillText(zone.name,x,y-12);}}c.fillStyle='#b9cdd7';c.font=`${full?14:9}px monospace`;c.textAlign='center';c.fillText('N',width/2,full?20:9);
}
function drawRadar(){drawMap(radar);}
function drawTactical(){drawMap(tactical,true);}
const combatTop=document.querySelector('.combat-top'),abilityPanel=document.querySelector('.ability-panel'),equipmentPanel=document.querySelector('.equipment-panel'),runClock=document.querySelector('.run-clock'),controlsStrip=document.querySelector('.controls-strip');
function renderHealRing(){
 const ring=$('heal-ring');if(!ring)return;
 const p=game.player,state=healRingState(p.healing,RULES.healTime);
 if(state.visible){if(mode==='play'&&healLoopDue(p.healing,time,nextHealPulse)){sound.sound('healLoop');nextHealPulse=time+HEAL_SOUND.loopEvery;}lastHealProgress=state.progress;ring.hidden=false;ring.classList.remove('complete','interrupted');$('heal-interrupted').hidden=true;
  const fill=$('heal-ring-fill');fill.style.strokeDasharray=String(HEAL_RING_CIRCUMFERENCE);fill.style.strokeDashoffset=String(state.dashOffset);
  $('heal-seconds').textContent=state.secondsText;ring.setAttribute('aria-valuenow',String(Math.round(state.progress*100)));return;}
 if(time<healRingFlashUntil&&healRingFlashKind){const flash=healRingFlashState(healRingFlashKind,lastHealProgress);
  ring.hidden=false;ring.classList.toggle('complete',flash.kind==='complete');ring.classList.toggle('interrupted',flash.kind==='interrupted');
  const fill=$('heal-ring-fill');fill.style.strokeDasharray=String(HEAL_RING_CIRCUMFERENCE);fill.style.strokeDashoffset=String(flash.dashOffset);
  $('heal-seconds').textContent=flash.symbol;$('heal-interrupted').hidden=!flash.label;$('heal-interrupted').textContent=flash.label;ring.setAttribute('aria-valuenow',String(Math.round(flash.progress*100)));return;}
 ring.hidden=true;ring.classList.remove('complete','interrupted');$('heal-interrupted').hidden=true;
}
function updateHud(){
 document.body.classList.toggle('frontline-mode',!!game.frontline&&mode==='play');
 // Duel has its own score HUD: hide the mission panel, dash (off in duel)
 // and the eliminations clock. Equipment shows the duel kit instead:
 // frag/smoke/molotov counts, no medkit slot.
 const inDuel=!!game.duel;
 // Character HUD in Duel and in Endless/Daily/Wave.
 const charId=game.duel?.character||game.char?.id||null;
 const duelChar=charId?CHARACTERS[charId]:null;
 const charAbility=duelChar?.ability?game.duel?.ability||game.char?.ability:null;
 if(combatTop)combatTop.hidden=inDuel;
 // The dash panel becomes the character ability panel when the pick
 // has an ability (dash is off in Duel; in squad modes the panel also
 // reports dash state). Operator keeps the plain dash panel.
 if(abilityPanel)abilityPanel.hidden=inDuel&&!duelChar.ability;
 if(equipmentPanel)equipmentPanel.hidden=false;
 if(equipmentPanel?.children[0])equipmentPanel.children[0].hidden=inDuel;
 if(equipmentPanel?.children[1])equipmentPanel.children[1].hidden=charId==='hush';
 const molotovSlot=$('molotov-slot');if(molotovSlot)molotovSlot.hidden=false;
 if(runClock)runClock.hidden=inDuel;
 if(controlsStrip)controlsStrip.hidden=inDuel;
 // Phone: the ability button reuses the dash slot exactly, so dash
 // hides whenever an ability button is shown (Operator keeps dash).
 const touchDash=$('touch-dash');if(touchDash)touchDash.hidden=inDuel||!!charAbility;
 const touchHeal=$('touch-heal');if(touchHeal)touchHeal.hidden=inDuel;
 const touchMolotov=$('touch-molotov');if(touchMolotov)touchMolotov.hidden=false;
 const touchSmoke=$('touch-smoke');if(touchSmoke)touchSmoke.hidden=charId==='hush';
 const touchAbility=$('touch-ability');
 if(touchAbility){touchAbility.hidden=!charAbility;
  if(charAbility){const a=charAbility,ready=a.cooldownLeft<=0;
   touchAbility.textContent=a.silentLeft>0?`SILNT ${a.silentLeft.toFixed(0)}`:a.shieldLeft>0?`SHLD ${Math.ceil(a.shieldHp)}`:ready?({ping:'PING',silent:'HUSH',volt:'TRAP',shield:'SHLD'}[duelChar.ability]||'ABL'):`${Math.ceil(a.cooldownLeft)}s`;
   touchAbility.style.setProperty('--cd',String(ready?1:1-a.cooldownLeft/duelChar.cooldown));
   touchAbility.setAttribute('aria-label',`${duelChar.name} ${duelChar.abilityName}${ready?', ready':`, ready in ${Math.ceil(a.cooldownLeft)} seconds`}`);}}
 const p=game.player,remaining=game.enemies.filter(e=>e.hp>0).length,m=currentMission(game),w=currentWeapon(game);
 updateObjectiveUI(game,mode,camera,THREE);$('frag-count').textContent=p.frags;
 $('medkit-count').textContent=p.medkits;$('smoke-count').textContent=p.smokes;const molotovCount=$('molotov-count');if(molotovCount)molotovCount.textContent=p.molotovs??0;for(const[btn,badge,count]of[['touch-heal','touch-heal-count',p.medkits],['touch-frag','touch-frag-count',p.frags],['touch-smoke','touch-smoke-count',p.smokes],['touch-molotov','touch-molotov-count',p.molotovs??0]]){const b=$(badge);if(b)b.textContent=count;$(btn)?.classList.toggle('empty',count<1);}{const hb=$('touch-heal');if(hb){const on=!!p.healing;hb.classList.toggle('healing',on);if(hb.firstChild)hb.firstChild.textContent=on?'CANCEL':'HEAL';hb.setAttribute('aria-label',on?'Cancel healing':'Use medkit');}} $('heal-hint').hidden=p.hp>60||p.hp<=0||p.medkits<1||!!p.healing;
 $('peek-state').hidden=Math.abs(p.lean)<.1;$('peek-state').textContent=p.lean<0?'Q · PEEK LEFT':'E · PEEK RIGHT';for(const[id,side]of[['touch-peek-left',-1],['touch-peek-right',1]]){const b=$(id);if(b){const on=settings.peekMode==='hold'?touch.state.peek===side:peekToggle===side;b.classList.toggle('active',on);b.setAttribute('aria-pressed',String(on));}}const task=nearbyObjective(game),breaker=task?null:nearbyBreaker(game),supply=task||breaker?null:nearbySupply(game),holdKey=touchEnabled()?'USE':'F',gridHold=game.liveGrid?.hold,holdProgress=task?Math.min(1,Math.max(0,game.objectives.progress/task.seconds)):breaker&&(!breaker.dark||breaker.sector.id==='centre'&&!game.liveGrid.blackout.used)?Math.min(1,(gridHold?.progress||0)/2):0,holding=task?!!game.objectives.engaged:!!breaker&&!!gridHold?.engaged;$('interact-hint').hidden=!task&&!breaker&&!supply;$('interact-hint').classList.toggle('engaged',holding);$('interact-key').textContent=holdKey;$('interact-name').textContent=task?.label||(breaker?breaker.sector.label+' BREAKER':supply?.name||'');$('interact-detail').textContent=task?holding?`KEEP HOLDING ${holdKey} · ${game.objectives.progress.toFixed(1)} / ${task.seconds.toFixed(1)}s`:`HOLD ${holdKey} · ${task.seconds}s · watch the bar fill`:breaker?breaker.dark&&breaker.sector.id==='centre'&&!game.liveGrid.blackout.used?(holding?`KEEP HOLDING ${holdKey} · TOTAL BLACKOUT 10s · once per match`:`HOLD ${holdKey} · 2s · TOTAL BLACKOUT (once per match)`):breaker.dark?`${breaker.sector.label} SECTOR DARK · POWER IN ${Math.ceil(breaker.left)}s`:holding?`KEEP HOLDING ${holdKey} · ${(gridHold?.progress||0).toFixed(1)} / 2.0s`:`HOLD ${holdKey} · 2s · trip the ${breaker.sector.label.toLowerCase()} sector`:`PRESS ${holdKey} · Medkit + ammunition + smoke + frag + molotov`;$('interact-progress').hidden=!task&&!(breaker&&(!breaker.dark||breaker.sector.id==='centre'&&!game.liveGrid.blackout.used));$('interact-progress').setAttribute('aria-valuenow',String(Math.round(holdProgress*100)));$('interact-fill').style.width=(holdProgress*100)+'%';
 const activeSmoke=game.smokes.reduce((best,s)=>!best||s.life>best.life?s:best,null);
 $('smoke-status').textContent=activeSmoke?`${activeSmoke.life<1.6?'FADING':'COVER'} · ${Math.ceil(activeSmoke.life)}s`:'SMOKE';$('smoke-status').classList.toggle('active',!!activeSmoke);
 $('round').innerHTML=game.practice?'∞':`${String(game.missionIndex+1).padStart(2,'0')} <small>/ ${String(MISSIONS.length).padStart(2,'0')}</small>`;$('remaining').textContent=game.practice?'FREE':`${game.missionKills} / ${m.target}`;$('target-label').textContent=game.practice?'TRAINING':'KILL TARGET';$('objective').textContent=game.practice?'Explore / test your weapons':m.name;
 $('objective-fill').style.width=(game.practice?0:Math.min(1,(game.missionKills/m.target+game.objectives.index/m.tasks.length+Number(game.objectives.extracted))/3)*100)+'%';$('enemy-pressure').textContent=game.practice?MAP.name.toUpperCase()+' · ALL SIX WEAPONS':game.phase==='ready'?'MOVE OUT TO BEGIN':['missionComplete','won'].includes(game.phase)?'EXTRACTION CONFIRMED':`${remaining} ACTIVE · ${game.objectives.index}/${m.tasks.length} OBJECTIVES · ${game.objectives.stage==='extract'?'EXTRACT NOW':'THREAT '+m.threat+'/5'}`;
 $('weapon-name').textContent=w.name;$('weapon-mode').textContent=p.switching>0?'DRAWING':w.mode+(w.extended?' · EXT':'');for(const button of $('weapon-slots').children){button.hidden=inDuel&&button.dataset.weapon!==game.duel.primary&&button.dataset.weapon!=='sidearm'&&button.dataset.weapon!=='knife';button.classList.toggle('selected',button.dataset.weapon===w.id);button.setAttribute('aria-pressed',button.dataset.weapon===w.id);}
 const recovering=p.hp>0&&p.hp<RULES.regenCap&&!p.healing&&p.damageAgo>=RULES.regenDelay;
 $('recovery-state').textContent=game.duel?'NO REGEN · NO MEDKITS':p.healing?'MEDKIT IN PROGRESS':p.hp<=0?'DOWN':p.hp<RULES.regenCap?(recovering?`RECOVERING TO ${Math.min(RULES.regenCap,p.maxHp||100)}`:`RECOVERY IN ${Math.max(0,Math.ceil(RULES.regenDelay-p.damageAgo))}s · FIND COVER`):p.hp<(p.maxHp||100)?'H · MEDKIT TO FULL':'HEALTH READY';
 $('recovery-state').classList.toggle('recovering',recovering);
 const healthMax=document.querySelector('.health-max');if(healthMax)healthMax.textContent=`/ ${p.maxHp||100}`;
 // Ghost preview while healing; on completion the solid bar sweeps into
 // the ghost with a green pulse. Interrupt clears both (healing=0).
 const ghost=healGhostState(p.hp,p.maxHp||100,p.healing,RULES.healAmount);
 const fillAnim=!p.healing&&time-healFillStart<HEAL_FILL_SECONDS?healFillState(healFillFrom,healFillTo,p.maxHp||100,time-healFillStart,settings.reducedMotion):null;
 const bar=fillAnim?.active?fillAnim:ghost;
 $('health').textContent=Math.ceil(fillAnim?.active?fillAnim.displayHp:p.hp);
 $('health-fill').style.width=bar.solidPct+'%';
 const ghostEl=$('health-ghost');
 if(ghostEl){const showGhost=p.healing?ghost.visible:!!fillAnim?.active&&fillAnim.ghostWidthPct>0;
  ghostEl.hidden=!showGhost;ghostEl.style.left=bar.ghostLeftPct+'%';ghostEl.style.width=bar.ghostWidthPct+'%';
  ghostEl.classList.toggle('filling',!!fillAnim?.active);}
 const track=$('health-track');
 if(track){track.classList.toggle('heal-pulse',!!fillAnim?.active);track.style.setProperty('--heal-pulse',String(fillAnim?.pulse||0));}
 document.body.classList.toggle('low-health',p.hp<=30);
 $('ammo').textContent=w.id==='knife'?'∞':String(p.ammo).padStart(2,'0');$('reserve').textContent=w.id==='knife'?'':`/ ${p.reserve}`;$('ammo-state').textContent=w.id==='knife'?'MELEE · +13% SPEED · BACKSTAB 150':p.reload>0?w.shellTime?'LOADING SHELLS · FIRE TO STOP':'RELOADING…':p.sprintRecovery>0?'RAISING WEAPON':w.id==='shotgun'&&p.fire>0?`PUMP · ${p.fire.toFixed(1)}s`:p.ammo===0?'R · RELOAD':p.ammo<=Math.ceil(w.magazine*.2)?'LOW AMMO · R TO RELOAD':w.ammoLabel;
 $('ammo-panel')?.classList.toggle('low-ammo',w.id!=='knife'&&p.ammo<=Math.ceil(w.magazine*.2));$('reload-fill').style.width=p.reload>0?`${(1-p.reload/p.reloadTotal)*100}%`:'0%';
 if(charAbility){const a=charAbility;
  $('ability-key').textContent=formatBind(bind('ability'));
  $('ability-name').textContent=`${duelChar.name} · ${duelChar.abilityName}`;
  $('dash-state').textContent=(a.silentLeft>0?`SILENT ${a.silentLeft.toFixed(1)}s`:a.shieldLeft>0?`SHIELD ${Math.ceil(a.shieldHp)} HP · ${a.shieldLeft.toFixed(1)}s`:a.cooldownLeft>0?`${a.cooldownLeft.toFixed(1)}s`:'READY')+(inDuel?'':p.dashCooldown>0?` · DASH ${p.dashCooldown.toFixed(1)}s`:' · DASH READY');
  $('dash-fill').style.width=(a.cooldownLeft>0?(1-a.cooldownLeft/duelChar.cooldown)*100:100)+'%';
 }else{$('ability-key').textContent=formatBind(bind('dash'));$('ability-name').textContent='NBS DASH';
  $('dash-state').textContent=p.dashCooldown>0?`${p.dashCooldown.toFixed(1)}s`:'READY';$('dash-fill').style.width=(1-p.dashCooldown/RULES.dashCooldown)*100+'%';}
 $('kills').textContent=game.stats.kills;$('timer').textContent=fmt(game.time);
 const boss=mode==='play'?game.enemies.find(e=>e.role==='juggernaut'&&e.hp>0):null;
 $('boss-bar').hidden=!boss;
 if(boss){$('boss-hp').textContent=`${Math.ceil(boss.hp)} / ${boss.maxHp}`;$('boss-fill').style.width=`${Math.max(0,boss.hp/boss.maxHp*100)}%`;}
 const banner=['ready','countdown'].includes(game.phase);$('round-banner').hidden=!banner;
 if(banner){$('banner-label').textContent=`MISSION ${game.missionIndex+1} / ${m.name.toUpperCase()}`;$('banner-main').textContent=game.phase==='ready'?'COMPLETE THE OPERATION':Math.ceil(game.phaseTime);$('banner-detail').textContent=game.phase==='ready'?`${m.target} kills + ${m.tasks.length} field objective${m.tasks.length>1?'s':''} + extraction. WASD to move. Follow the amber diamond.`:`${m.area} · ${m.intel}`;}
 $('combat-tip').classList.toggle('subtle',game.stats.distance>10);$('zone-name').textContent=zoneAt(p);
 const speed=Math.hypot(p.vx,p.vz);$('motion-status').textContent=speed>.1?`${p.crouching?'CROUCHING':speed>7?'SPRINTING':'MOVING'} · ${speed.toFixed(1)} M/S`:game.stats.distance<1?'WASD / ARROWS TO MOVE':'HOLD POSITION';
 $('motion-status').classList.toggle('moving',speed>.1);$('practice-badge').hidden=!game.practice;$('travel-distance').textContent=`${Math.floor(game.stats.distance)} m explored`;
 const degrees=(((-p.yaw*180/Math.PI)%360)+360)%360;$('heading').textContent=`${String(Math.round(degrees)%360).padStart(3,'0')}°`;$('compass').textContent=['N','NE','E','SE','S','SW','W','NW'][Math.round(degrees/45)%8];drawRadar();rangeUI.update();combatUI.update();frontlineUI.update();storyUI.update();duelUI.update();
}
$('start').onclick=playFromLobby;$('practice').onclick=()=>start(true);$('lobby-explore-map').onclick=exploreFromLobby;$('foundry-tour').onclick=()=>start(true,0,'foundry');$('resume').onclick=resume;$('restart').onclick=()=>start(game.practice,game.missionIndex,game.practiceArea,game.difficulty);$('play-again').onclick=()=>start(false,game.missionIndex);$('quit').onclick=title;$('result-quit').onclick=title;$('mission-quit').onclick=title;$('next-mission').onclick=nextMission;
$('weapon-slots').innerHTML=[...WEAPONS,{id:'knife',name:'KNIFE',type:'MELEE',key:'7'}].map(w=>`<button data-weapon="${w.id}" aria-label="Equip ${w.name} ${w.type}"><kbd>${w.key}</kbd>${w.name}</button>`).join('');for(const button of $('weapon-slots').children)button.onclick=()=>{if(mode==='play'){switchWeapon(game,button.dataset.weapon);consumeEvents();canvas.focus();}};
$('sound').onclick=()=>setAudio(!settings.sound);addEventListener('pointerdown',()=>sound.start(),{once:true});addEventListener('keydown',()=>sound.start(),{once:true});$('settings-button').onclick=settingsPanel;$('pause-settings').onclick=settingsPanel;$('close-settings').onclick=closeSettings;
$('map-button').onclick=openMap;$('close-map').onclick=resume;
$('controls-button').onclick=()=>{mode='help';showPanel('help-panel');$('help-panel').scrollTop=0;$('close-help').focus({preventScroll:true});};$('close-help').onclick=()=>{mode='menu';hidePanels();$('start').focus();};
$('magazine-setup').onchange=e=>{settings.extendedMags=e.target.value==='extended';saveSettings();renderMenu();};
for(const button of document.querySelectorAll('.difficulty')){button.classList.toggle('selected',button.dataset.level===settings.difficulty);button.setAttribute('aria-pressed',button.dataset.level===settings.difficulty);button.onclick=()=>{settings.difficulty=button.dataset.level;document.querySelectorAll('.difficulty').forEach(b=>{b.classList.toggle('selected',b===button);b.setAttribute('aria-pressed',b===button);});saveSettings();selectedMission=unlockedMission(progress,settings.difficulty);renderMenu();};}
const perspectiveSelect=$('perspective');perspectiveSelect.value=settings.perspective;
function setPerspective(value,source='unknown'){
 const normalized=value==='tpp'?'tpp':'fpp';
 shoulderCamera.reset();thirdPersonAutoFallback=false;settings.perspective=normalized;perspectiveSelect.value=normalized;saveSettings();
 if(typeof window!=='undefined'&&window.__kineticDebugEnabled){
  const history=window.__kineticPerspectiveChanges||[];
  history.push({source,value:normalized,mode,at:Math.round(performance.now())});
  window.__kineticPerspectiveChanges=history.slice(-12);
 }
 say(normalized==='tpp'?'TPP · RIGHT CLICK TO AIM · Z SWAPS SHOULDER':'FPP · FIRST PERSON');
}
perspectiveSelect.onchange=e=>setPerspective(e.target.value,'settings-select');
$('peek-mode').value=settings.peekMode;$('peek-mode').onchange=e=>{settings.peekMode=e.target.value;peekToggle=0;saveSettings();};
$('sensitivity').value=settings.sensitivity;$('sensitivity-value').textContent=settings.sensitivity.toFixed(1)+'×';$('sensitivity').oninput=e=>{settings.sensitivity=Number(e.target.value);$('sensitivity-value').textContent=settings.sensitivity.toFixed(1)+'×';saveSettings();};
settings.fov=Math.min(100,Math.max(65,Number(settings.fov)||76));
$('fov').value=settings.fov;$('fov-value').textContent=settings.fov+'°';$('fov').oninput=e=>{settings.fov=Number(e.target.value);$('fov-value').textContent=settings.fov+'°';saveSettings();};
$('export-saves').onclick=()=>{if(FRESH_SIM){say('FRESH SIMULATION · NOTHING TO EXPORT',2.5);return;}const data={};for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(k?.startsWith('kinetic-'))data[k]=localStorage.getItem(k);}const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));a.download='nbs-saves.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);};
$('import-saves').onclick=()=>$('import-saves-file').click();
$('import-saves-file').onchange=async e=>{const f=e.target.files?.[0];if(!f)return;if(FRESH_SIM){say('FRESH SIMULATION · IMPORT DISABLED',2.5);e.target.value='';return;}try{if(f.size>1048576)throw new Error('save file too large');const data=JSON.parse(await f.text());if(!data||typeof data!=='object'||Array.isArray(data))throw new Error('invalid save file');const entries=Object.entries(data).filter(([k,v])=>k.startsWith('kinetic-')&&typeof v==='string'&&v.length<=262144);if(!entries.length)throw new Error('no saves in file');if(!confirm(`Import ${entries.length} saved item(s)? This replaces ALL your current NBS progress and settings on this browser.`))return;const backup={};for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(k?.startsWith('kinetic-'))backup[k]=localStorage.getItem(k);}try{for(const k of Object.keys(backup))localStorage.removeItem(k);for(const [k,v]of entries)localStorage.setItem(k,v);}catch(err){for(let i=localStorage.length-1;i>=0;i--){const k=localStorage.key(i);if(k?.startsWith('kinetic-'))localStorage.removeItem(k);}for(const [k,v]of Object.entries(backup))localStorage.setItem(k,v);throw err;}location.reload();}catch{say('INVALID SAVE FILE',2.5);}finally{e.target.value='';}};
let listeningBind=null;
function renderBinds(){
 const list=$('keybind-list');list.replaceChildren();
 const custom=Object.keys(DEFAULT_BINDS).some(k=>bind(k)!==DEFAULT_BINDS[k]);
 $('binds-summary').textContent=custom?'CUSTOM':'DEFAULT';
 for(const action of Object.keys(DEFAULT_BINDS)){
  const label=document.createElement('span');label.textContent=BIND_LABELS[action];
  const btn=document.createElement('button');btn.type='button';btn.className='secondary';btn.style.minWidth='84px';
  btn.textContent=listeningBind===action?'PRESS KEY...':formatBind(bind(action));
  btn.onclick=()=>{listeningBind=action;renderBinds();};
  list.append(label,btn);
 }
}
renderBinds();
$('reset-binds').onclick=()=>{settings.binds={...DEFAULT_BINDS};listeningBind=null;saveSettings();renderBinds();};
for(const channel of ['music','effects']){$(channel+'-volume').value=settings[channel];$(channel+'-value').textContent=Math.round(settings[channel]*100)+'%';$(channel+'-volume').oninput=e=>{settings[channel]=Number(e.target.value);$(channel+'-value').textContent=Math.round(settings[channel]*100)+'%';sound.start();sound.levels();saveSettings();};}
$('adaptive-resolution').checked=settings.adaptiveResolution;$('adaptive-resolution').onchange=e=>{settings.adaptiveResolution=e.target.checked;resolution.reset();applyResolution();saveSettings();};
$('performance-toggle').checked=settings.performance;$('performance-toggle').onchange=e=>{settings.performance=e.target.checked;saveSettings();};
$('hud-toggle').checked=hudHidden;$('hud-toggle').onchange=e=>{hudHidden=e.target.checked;applyHudVisibility();};applyHudVisibility();
$('aim-assist').checked=settings.aimAssist;$('aim-assist').onchange=e=>{settings.aimAssist=e.target.checked;saveSettings();};
$('classic-mode').checked=settings.classicMode;$('classic-mode').onchange=e=>{settings.classicMode=e.target.checked;saveSettings();renderMenu();say(settings.classicMode?'CLASSIC MODE ON · LIVE GRID AND ABILITIES OFF NEXT RUN':'LIVE GRID AND ABILITIES ON NEXT RUN',2.5);};
$('quality').value=settings.quality;$('quality').onchange=e=>setQuality(e.target.value);$('reduced-motion').checked=settings.reducedMotion;$('reduced-motion').onchange=e=>{settings.reducedMotion=e.target.checked;saveSettings();applyReducedMotion();lobby.render();};$('audio-enabled').checked=settings.sound;$('audio-enabled').onchange=e=>setAudio(e.target.checked);$('sound').classList.toggle('sound-on',settings.sound);$('sound').setAttribute('aria-label',settings.sound?'Mute sound':'Enable sound');
$('mobile-dismiss').onclick=()=>{$('mobile-note').hidden=true;};$('mobile-note').hidden=true; // no second ENTER gate over title/lobby/game
const touchEnabled=()=>settings.touchControls==='on'||(settings.touchControls==='auto'&&isTouchDevice());
// Touch aim assist state, refreshed each frame in play. assistAngle is the
// angle to the nearest visible enemy; look input slows near it and a capped
// magnetism pulls toward it. Desktop mouse look never uses either.
let assistAngle=Infinity;
const assistActive=()=>touchEnabled()&&settings.aimAssist;
function updateAimAssist(dt){
 assistAngle=Infinity;
 if(!assistActive()||mode!=='play'||endAt)return;
 const p=game.player,view=eye(p),ads=aimHeld||aimBlend>.5;
 let best=null;
 for(const e of game.enemies){
  if(e.hp<=0||e.trainingTarget)continue;
  const chest={x:e.x,y:e.y+1.25,z:e.z};
  const t=targetAngles(view,chest);
  if(t.distance>AIM_ASSIST.maxRange||t.distance<1.2)continue;
  const angle=Math.hypot(angleDelta(t.yaw,p.yaw),t.pitch-p.pitch);
  if(angle>Math.max(AIM_ASSIST.hipCone,AIM_ASSIST.adsCone)*1.6)continue;
  // No wallhack: cover or dense smoke between eye and chest kills assist.
  if(!lineOfSight(view,chest)||smokeObscures(game.smokes,view,chest))continue;
  if(!best||angle<best.angle)best={...t,angle};
 }
 if(!best)return;
 assistAngle=best.angle;
 const pulled=applyMagnetism({yaw:p.yaw,pitch:p.pitch,targetYaw:best.yaw,targetPitch:best.pitch,dt,ads});
 p.yaw=pulled.yaw;p.pitch=Math.max(-1.35,Math.min(1.35,pulled.pitch));
}
// One zoom factor for mouse, touch drag, gyro and IJKL look: derived from the
// same base/ads FOV the renderer uses below, blended by aimBlend so the
// slowdown arrives with the sight picture instead of snapping on right-click.
const lookZoomFactor=()=>{const w=currentWeapon(game);const baseFov=Math.min(100,(thirdPersonActive?Math.max(58,(settings.fov||76)-12):(settings.fov||76))+(touchEnabled()?6:0));const adsFov=adsFovForWeapon({baseFov,weaponZoom:w.zoom,reflexZoom,scopeZoom:scopeZoomDisplay,scoped:!thirdPersonActive&&w.id==='marksman'});return lookSensitivityFactor({baseFov,adsFov,aimBlend:aimHeld?Math.max(aimBlend,.35):aimBlend});};
$('touch-controls').value=settings.touchControls||'auto';$('touch-controls').onchange=e=>{settings.touchControls=e.target.value;saveSettings();touch.update(mode==='play'&&touchEnabled());};
installHomeScreenHint();
const touch=createTouchControls({
 onLook:(dx,dy)=>{if(mode!=='play'||endAt)return;const zoomFactor=lookZoomFactor();const scale=.0045*settings.sensitivity*zoomFactor*(assistActive()?lookSlowdown(assistAngle,aimHeld):1);game.player.yaw-=dx*scale;game.player.pitch=THREE.MathUtils.clamp(game.player.pitch-dy*scale,-1.35,1.35);},
 onShoot:active=>{if(mode!=='play'||endAt)return;sound.start();fireHeld=active;game.triggerHeld=active;if(active){if(game.player.weapon==='marksman'&&game.player.sprintRecovery>0)game.triggerQueued=true;shoot(game,{ads:aimHeld,moving:Math.hypot(game.player.vx,game.player.vz)>1});consumeEvents();}},
 onAim:active=>{aimHeld=active;},
 onReload:()=>{if(mode==='play'&&!endAt){reload(game);consumeEvents();}},
 onJump:()=>{if(mode==='play'&&!endAt)touchJumpQueued=true;},
 onHeal:()=>{if(mode==='play'&&!endAt){if(healTapAction(game.player.healing,time-healStartedAt)==='ignore')return;heal(game);consumeEvents();updateHud();}},
 onSmoke:phase=>phase==='up'?releaseThrowAim('smoke'):beginThrowAim('smoke'),
 onFrag:phase=>phase==='up'?releaseThrowAim('frag'):beginThrowAim('frag'),
 onMolotov:phase=>phase==='up'?releaseThrowAim('molotov'):beginThrowAim('molotov'),
 onDash:()=>{if(mode==='play'&&!endAt){dash(game,movement());consumeEvents();}},
 onAbility:()=>{if(mode==='play'&&!endAt){useAbility(game);consumeEvents();updateHud();}},
 onSwitchWeapon:()=>{if(mode==='play'&&!endAt){const allowed=[...(game.duel?WEAPONS.filter(w=>w.id===game.duel.primary||w.id==='sidearm'):WEAPONS),{id:'knife'}];const idx=allowed.findIndex(w=>w.id===game.player.weapon);switchWeapon(game,allowed[(idx+1)%allowed.length].id);consumeEvents();}},
 onKnife:()=>{if(mode==='play'&&!endAt){quickMelee(game);consumeEvents();}},
 onPause:()=>{if(mode==='play')pause();},
 onInteractTap:()=>{if(mode!=='play'||endAt)return;if(nearCombatExit(game)){finishCombatTraining(game);consumeEvents();updateHud();return;}const station=nearbyTrainingStation(game);if(station)openRange(station.id);else if(!nearbyObjective(game)&&nearbyBreaker(game)?.dark!==false)resupply(game);consumeEvents();},
 onGyro:(dYaw,dPitch)=>{if(mode!=='play'||endAt)return;const zoomFactor=lookZoomFactor()*(assistActive()?lookSlowdown(assistAngle,aimHeld):1);game.player.yaw+=dYaw*2*settings.sensitivity*zoomFactor;game.player.pitch=THREE.MathUtils.clamp(game.player.pitch+dPitch*1.6*settings.sensitivity*zoomFactor,-1.35,1.35);},
 onGyroMessage:message=>say(message,2.6),
 onPeek:(side,phase)=>{if(mode!=='play'||endAt)return;if(settings.peekMode==='toggle'&&phase==='down')peekToggle=peekToggle===side?0:side;}
});
const movement=()=>{const m=keys.movement();return{forward:Math.max(-1,Math.min(1,m.forward+touch.state.forward)),strafe:Math.max(-1,Math.min(1,m.strafe+touch.state.strafe))};};
canvas.addEventListener('contextmenu',e=>e.preventDefault());
canvas.addEventListener('mousedown',e=>{if(mode!=='play'||endAt)return;sound.start();if(document.pointerLockElement!==canvas){lookDragging=true;lock();}if(e.button===0){fireHeld=true;game.triggerHeld=true;if(game.player.weapon==='marksman'&&game.player.sprintRecovery>0)game.triggerQueued=true;shoot(game,{ads:aimHeld,moving:Math.hypot(game.player.vx,game.player.vz)>1});consumeEvents();}if(e.button===2)aimHeld=true;if(e.button===1){e.preventDefault();quickMelee(game);consumeEvents();}});
addEventListener('mouseup',e=>{if(e.button===0){fireHeld=false;game.triggerHeld=false;}if(e.button===2)aimHeld=false;lookDragging=false;});
addEventListener('wheel',e=>{if(mode!=='play'||endAt||!aimHeld)return;const weapon=game.player.weapon;if(weapon==='marksman'){e.preventDefault();stepScopeZoom(e.deltaY<0?1:-1);return;}if(!['rifle','smg','lmg'].includes(weapon))return;e.preventDefault();const levels=[1,1.5,2],i=levels.indexOf(reflexZoom),next=levels[Math.max(0,Math.min(levels.length-1,(i<0?0:i)+(e.deltaY<0?1:-1)))];if(next!==reflexZoom){reflexZoom=next;say(`REFLEX ${reflexZoom}×`,1.1);}} ,{passive:false});
addEventListener('mousemove',e=>{if(mode!=='play')return;if(document.pointerLockElement===canvas||lookDragging){const zoomFactor=lookZoomFactor();const scale=.002*settings.sensitivity*zoomFactor;game.player.yaw-=e.movementX*scale;game.player.pitch=THREE.MathUtils.clamp(game.player.pitch-e.movementY*scale,-1.35,1.35);}});
document.addEventListener('pointerlockchange',()=>{const locked=document.pointerLockElement===canvas;if(locked&&mode==='play')canvas.focus({preventScroll:true});$('pointer-hint').hidden=locked||mode!=='play';if(!locked&&lockWasActive&&mode==='play'&&!endAt)pause();lockWasActive=locked;});
document.addEventListener('pointerlockerror',()=>{if(mode==='play')$('pointer-hint').hidden=false;});
// Capture keyboard input before embedding-page shortcuts can consume it.
window.addEventListener('keydown',e=>{
 const code=keyCode(e);if(listeningBind&&mode==='settings'){e.preventDefault();e.stopPropagation();if(code==='Escape'){listeningBind=null;renderBinds();return;}if(!isBindableCode(code)){say('THAT KEY IS RESERVED — PICK ANOTHER',2);return;}const other=Object.keys(settings.binds).find(a=>a!==listeningBind&&settings.binds[a]===code);if(other)settings.binds[other]=settings.binds[listeningBind];settings.binds[listeningBind]=code;saveSettings();listeningBind=null;renderBinds();return;}
 if(!e.repeat&&mode==='play'&&!endAt&&aimHeld&&game.player.weapon==='marksman'){if(e.code==='Equal'||e.code==='NumpadAdd'){e.preventDefault();stepScopeZoom(1);return;}if(e.code==='Minus'||e.code==='NumpadSubtract'){e.preventDefault();stepScopeZoom(-1);return;}if(e.code==='KeyY'){e.preventDefault();scopeClear=!scopeClear;say(scopeClear?'SCOPE: CLEAR':'SCOPE: FULL',1.1);return;}}
 if(!code)return;
 if(opening.active){if(code==='Escape'){e.preventDefault();opening.skip();}return;}
 if(lobby.active&&mode==='menu'){if(code==='Escape'){e.preventDefault();lobby.close();}return;}
 if(code==='KeyT'&&game.story){e.preventDefault();if(!e.repeat){if(mode==='story')resume();else if(mode==='play'||mode==='pause')openStory();}return;}
 if(code==='F3'){e.preventDefault();if(!e.repeat){settings.performance=!settings.performance;$('performance-toggle').checked=settings.performance;saveSettings();}return;}
 if(code==='KeyT'&&game.duel){e.preventDefault();if(!e.repeat){if(mode==='duel'&&game.duel.state!=='kit'&&!game.duel.result)resume();else if(mode==='play')openDuel();}return;}
 if(code==='KeyT'&&game.frontline){e.preventDefault();if(!e.repeat){if(mode==='frontline')resume();else if(mode==='play'||mode==='pause')openFrontline();}return;}
 if(code==='KeyT'&&game.combat){e.preventDefault();if(!e.repeat){if(mode==='combat')resume();else if(mode==='play'||mode==='pause')openCombat();}return;}
 if(code==='KeyT'&&game.training){e.preventDefault();if(!e.repeat){if(mode==='range')resume();else if(mode==='play'||mode==='pause')openRange();}return;}
 if(code==='KeyU'&&!Object.values(settings.binds).includes('KeyU')){e.preventDefault();if(!e.repeat&&(mode==='play'||mode==='pause')){hudHidden=!hudHidden;applyHudVisibility();if(!hudHidden)say('HUD ON · U HIDES IT FOR RECORDING',1.4);}return;}
 if(code==='KeyM'){e.preventDefault();if(mode==='play')openMap();else if(mode==='map')resume();return;}
 if(code==='Escape'){if(mode==='map'||mode==='range'||mode==='combat'||mode==='frontline'||mode==='story'||(mode==='duel'&&game.duel?.state!=='kit'&&!game.duel?.result))resume();else if(mode==='play')pause();else if(mode==='pause')resume();else if(mode==='settings')closeSettings();else if(mode==='help')$('close-help').click();return;}
 if(mode!=='play'||endAt)return;
 e.preventDefault();e.stopPropagation();keys.down(e);
 if(e.repeat)return;if(code===bind('shoulder')&&settings.perspective==='tpp'){settings.shoulder*=-1;saveSettings();say(settings.shoulder<0?'LEFT SHOULDER':'RIGHT SHOULDER');}if(code===bind('perspective'))setPerspective(settings.perspective==='fpp'?'tpp':'fpp','KeyN');if(/^Digit[1-6]$/.test(code))switchWeapon(game,WEAPONS[Number(code.slice(-1))-1].id);if(code==='Digit7')switchWeapon(game,'knife');if(code===bind('melee'))quickMelee(game);if(code===bind('reload'))reload(game);if(code===bind('dash'))dash(game,movement());if(code===bind('heal'))heal(game);if(code===bind('smoke'))beginThrowAim('smoke');if(code===bind('frag'))beginThrowAim('frag');if(code===bind('molotov'))beginThrowAim('molotov');if(code===bind('ability')){if((game.duel?.character||game.char?.id)==='operator')say('OPERATOR HAS NO ABILITY · PICK ANOTHER CHARACTER IN THE LOBBY',2);else useAbility(game);}if(code==='KeyO'&&game.training)refillTraining(game);if(code==='KeyO'&&game.combat)refillCombatTraining(game);if(code===bind('interact')){if(nearCombatExit(game)){finishCombatTraining(game);consumeEvents();updateHud();return;}const station=nearbyTrainingStation(game);if(station)openRange(station.id);else if(!nearbyObjective(game)&&nearbyBreaker(game)?.dark!==false)resupply(game);}
 if((code===bind('peekLeft')||code===bind('peekRight'))&&settings.peekMode==='toggle'){const side=code===bind('peekLeft')?-1:1;peekToggle=peekToggle===side?0:side;}consumeEvents();
},{capture:true});
window.addEventListener('keyup',e=>{keys.up(e);const code=keyCode(e);if(code&&mode==='play'){for(const kind of['smoke','frag','molotov'])if(code===bind(kind))releaseThrowAim(kind);}if(mode==='play'&&code){e.preventDefault();e.stopPropagation();}},{capture:true});
addEventListener('blur',()=>{if(mode==='play')pause();else clearInput();});document.addEventListener('visibilitychange',()=>{if(document.hidden&&mode==='play')pause();});
watchRefit(fitCanvas);
let rotatePaused=false,touchJumpQueued=false;
const portraitPhone=()=>touchEnabled()&&matchMedia('(pointer:coarse)').matches&&innerHeight>innerWidth;
function checkOrientation(){const inGame=['play','pause','story','frontline','duel','range','combat','map'].includes(mode);const portrait=inGame&&portraitPhone(),overlay=$('rotate-overlay');if(overlay)overlay.hidden=!portrait;if(portrait&&mode==='play'&&!endAt){rotatePaused=true;pause();}else if(!portrait&&rotatePaused){rotatePaused=false;if(mode!=='play')resume();}}
addEventListener('resize',checkOrientation);addEventListener('orientationchange',()=>setTimeout(checkOrientation,60));checkOrientation();
canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();pause();$('error').hidden=false;$('error-message').textContent='The graphics context was interrupted. Reload to restore the arena. Your best score is saved.';});
applyReducedMotion();setQuality(settings.quality);
function frame(){
 requestAnimationFrame(frame);const debugFrameStart=typeof window!=='undefined'&&window.__kineticDebugEnabled?performance.now():0;const debugPhaseTimes={};let debugPerfCursor=debugFrameStart;const stampDebugPhase=name=>{if(debugFrameStart){const at=performance.now();debugPhaseTimes[name]=at-debugPerfCursor;debugPerfCursor=at;}};const now=performance.now(),elapsed=now-lastFrameTime,dt=Math.min(elapsed/1000,.05);frameMeter.sample(now,elapsed,mode==='play');if(settings.adaptiveResolution&&resolution.sample(elapsed,mode==='play'&&!document.hidden&&document.hasFocus()))applyResolution();lastFrameTime=now;time+=dt;
 // The lobby uses one captured arena image. Do not render the hidden world every frame.
 if(mode!=='play')touch.update(false,touchEnabled()&&!['menu','opening'].includes(mode));
 const introPlaying=mode==='opening'&&$('opening')?.dataset.state==='playing';
 if(mode==='opening')opening.update(Math.min(1,elapsed/1000));
 if(!introPlaying&&(mode==='menu'||mode==='opening'||mode==='help'||mode==='settings'&&['menu','help'].includes(panelFrom))){sound.update(mode==='opening'?'off':'lobby');return;}
 if(mode==='play'){
  touch.update(!endAt&&touchEnabled());
  if(!endAt)touch.updateGyro(dt); // gyro motion interpolated per frame
  if(!endAt){if(game.combat&&!game.combat.result)game.combat.elapsed+=Math.max(0,elapsed/1000-dt);{const lookRate=lookZoomFactor();if(keys.has('KeyJ'))game.player.yaw+=dt*1.5*lookRate;if(keys.has('KeyL'))game.player.yaw-=dt*1.5*lookRate;if(keys.has('KeyI'))game.player.pitch=Math.min(1.35,game.player.pitch+dt*lookRate);if(keys.has('KeyK'))game.player.pitch=Math.max(-1.35,game.player.pitch-dt*lookRate);}
   if(keys.has(bind('sprint'))||keys.has('ShiftRight')||touch.state.sprint)peekToggle=0;
   updateAimAssist(dt);
   step(game,{...movement(),interact:keys.has(bind('interact'))||touch.state.interact,peek:settings.peekMode==='hold'?(Number(keys.has(bind('peekRight')))-Number(keys.has(bind('peekLeft'))))||touch.state.peek:peekToggle,jump:keys.has(bind('jump'))||touchJumpQueued,sprint:keys.has(bind('sprint'))||keys.has('ShiftRight')||touch.state.sprint,crouch:keys.has(bind('crouch'))||keys.has('ControlLeft')||touch.state.crouch,ads:aimHeld,shoot:fireHeld},dt);touchJumpQueued=false;consumeEvents();
   // Onboarding: first full alert (or first damage) for a brand-new player.
   if(!firstContactSeen&&!firstContactPending&&!game.practice&&!game.duel&&!game.combat&&!MAP.training){
    const contact=time<damageUntil||game.enemies.some(e=>e.hp>0&&!e.trainingTarget&&(e.alert||0)>=1);
    if(shouldShowFirstContact({seen:firstContactSeen,returning:window.__nbsInitialMode?.returning,contact,eligibleMode:true}))firstContactPending=true;
   }
   if(firstContactPending&&time>toastUntil){firstContactPending=false;firstContactSeen=true;if(!FRESH_SIM)try{localStorage.setItem(FIRST_CONTACT_HINT_KEY,'1');}catch{}say(firstContactMessage({touch:touchEnabled()}),4.5);}
  }stampDebugPhase('simulation');
  const p=game.player,w=currentWeapon(game),moving=Math.hypot(p.vx,p.vz),bob=settings.reducedMotion?0:Math.sin(time*(moving>6?14:10))*Math.min(moving/6,1)*.018*(p.grounded?1:0)*(aimHeld?.25:1);
  const scopedWeapon=w.id==='marksman'||w.id==='rifle'||w.id==='lmg';
  const view=eye(p),wantsThirdPerson=settings.perspective==='tpp'&&!(aimHeld&&scopedWeapon);
  const traceCamera=(o,d,max)=>{let limit=worldDistance(o,d,max);for(let t=.08;t<limit;t+=.08){if(o.y+d.y*t<floorHeight(o.x+d.x*t,o.z+d.z*t)+.2){limit=t;break;}}return limit;};
  const cameraProbeStarted=debugFrameStart?performance.now():0;
  const orbit=wantsThirdPerson?shoulderCamera.update(view,p.yaw,p.pitch,traceCamera,{dt,shoulder:settings.shoulder,aim:aimHeld,sprint:p.sprinting,reducedMotion:settings.reducedMotion,floorHeight}):null;
  const cameraProbeMs=debugFrameStart?performance.now()-cameraProbeStarted:0;
  thirdPersonActive=!!(wantsThirdPerson&&orbit&&thirdPersonClearanceSafe(orbit.distance,thirdPersonAutoFallback));
  thirdPersonAutoFallback=!!(wantsThirdPerson&&!thirdPersonActive);
  if(!thirdPersonActive)shoulderCamera.reset();
  camera.position.set(thirdPersonActive?orbit.x:view.x,thirdPersonActive?orbit.y:view.y+bob,thirdPersonActive?orbit.z:view.z);
  // Final terrain guard for both views: peek/bob/smoothing must never put the eye inside a ramp or platform edge.
  camera.position.y=cameraTerrainY(camera.position,floorHeight);
  const playerViewStarted=debugFrameStart?performance.now():0;
  playerView.update(p,w,{dt,time,camera,reducedMotion:settings.reducedMotion,visible:thirdPersonActive,distance:thirdPersonActive?orbit.distance:0,molotovAim:throwAim?.kind==='molotov'&&throwCount('molotov')>0,fragAim:throwAim?.kind==='frag'&&throwCount('frag')>0,fragPin:Math.min(1,Math.max(0,(time-fragPinAt)/FRAG_MODEL.pinPullSeconds)),smokeAim:throwAim?.kind==='smoke'&&throwCount('smoke')>0,smokePin:Math.min(1,Math.max(0,(time-smokePinAt)/SMOKE_MODEL.pinPullSeconds))});
  const playerViewMs=debugFrameStart?performance.now()-playerViewStarted:0;
  stampDebugPhase('cameraAndRig');if(debugFrameStart)window.__kineticTPPLastPhaseTimes={cameraProbeMs,playerViewMs};
  $('view-indicator').textContent=(thirdPersonActive?`TPP · ${settings.shoulder<0?'LEFT':'RIGHT'}${aimHeld?' · AIM':''} · Z SWAP`:settings.perspective==='tpp'&&aimHeld&&w.id==='marksman'?'TPP · SCOPE':thirdPersonAutoFallback?'FPP · COVER':'FPP')+' · N';
  let tppLookTarget=null;
  if(thirdPersonActive){
   tppLookTarget=thirdPersonLookTarget(p,{yaw:p.yaw+(p.recoilYaw||0),pitch:p.pitch+(p.recoilPitch||0)});
   camera.lookAt(tppLookTarget.x,tppLookTarget.y,tppLookTarget.z);
   camera.rotation.z=-p.lean*.10;
  }else{
   camera.rotation.set(p.pitch+(p.recoilPitch||0),p.yaw+(p.recoilYaw||0),-p.lean*.10,'YXZ');
  }
  if(typeof window!=='undefined'&&window.__kineticDebugEnabled)window.__kineticCameraDebug={
   perspective:settings.perspective,mode,phase:game.phase,thirdPersonActive,requestedThirdPerson:wantsThirdPerson,autoFallback:thirdPersonAutoFallback,
   player:{x:p.x,y:p.y,z:p.z,eye:p.eye,yaw:p.yaw,pitch:p.pitch,vx:p.vx,vz:p.vz,grounded:p.grounded},
   orbit:orbit?{x:orbit.x,y:orbit.y,z:orbit.z,distance:orbit.distance}:null,
   camera:{x:camera.position.x,y:camera.position.y,z:camera.position.z,rotation:camera.rotation.toArray()},
   lookTarget:tppLookTarget,
   model:playerView.debugState()
  };
  aimBlend=settings.reducedMotion?Number(p.ads):aimBlend+(Number(p.ads)-aimBlend)*(1-Math.exp(-dt*handlingFor(w).adsSpeed));scopeZoomDisplay=settings.reducedMotion?scopeZoom:scopeZoomDisplay+(scopeZoom-scopeZoomDisplay)*(1-Math.exp(-dt*14));const baseFov=Math.min(100,(thirdPersonActive?Math.max(58,(settings.fov||76)-12):(settings.fov||76))+(touchEnabled()?6:0));const scopedAds=!thirdPersonActive&&w.id==='marksman';const adsFov=scopedAds?Math.max(10,baseFov/scopeZoomDisplay):(baseFov-w.zoom)/reflexZoom;const fov=(baseFov+(adsFov-baseFov)*aimBlend)+(p.dash>0&&!settings.reducedMotion?8:0);camera.fov=settings.reducedMotion?fov:camera.fov+(fov-camera.fov)*(1-Math.exp(-dt*12));camera.updateProjectionMatrix();
  if(!settings.reducedMotion){camera.rotation.x+=Math.sin(time*63)*blastKick;camera.rotation.z+=Math.cos(time*49)*blastKick*.6;}blastKick*=Math.exp(-dt*13);
  sprintBlend+=((p.sprinting||p.sprintRecovery>0?1:0)-sprintBlend)*(1-Math.exp(-dt*10));
  const reloadT=p.reload>0?1-p.reload/p.reloadTotal:0,tilt=p.reload>0?Math.sin(Math.PI*reloadT):0,handling=handlingFor(w),sway=settings.reducedMotion?0:Math.sin(time*1.8)*.0025*handling.sway*(1-aimBlend*.85),weight=handling.weight;
  medModel.visible=p.healing>0&&!thirdPersonActive;const medBob=settings.reducedMotion?0:1;medModel.position.set(0,-.3+Math.sin(time*6)*.008*medBob,-.65);medModel.rotation.z=Math.sin(time*4)*.025*medBob;rifle.visible=!thirdPersonActive&&!p.healing&&!(w.id==='marksman'&&aimBlend>.55);
  // Wall proximity: retract and raise the viewmodel instead of clipping into geometry.
  const eyePos=eye(p),clearance=worldDistance(eyePos,direction(p.yaw,p.pitch),1.15),sideClearance=worldDistance(eyePos,{x:Math.cos(p.yaw),y:0,z:-Math.sin(p.yaw)},.85);
  const pullTarget=thirdPersonActive?0:Math.max(0,Math.min(1,Math.max((1.05-clearance)/.75,(.72-sideClearance)/.5)));
  wallPull+=(pullTarget-wallPull)*(1-Math.exp(-dt*14));
  rifle.position.set(.28*(1-aimBlend)+sway-wallPull*.16,-.25+aimBlend*.055-bob*.4*weight-tilt*.12-p.switching*.7-sprintBlend*.12-wallPull*.10,-.70+aimBlend*.15+recoil+tilt*.09+wallPull*.38);rifle.rotation.set(.14*(1-aimBlend)+recoil*.4+tilt*.35+sprintBlend*.35+sway*.4+wallPull*.55,.16*(1-aimBlend)-tilt*.25+wallPull*.18,tilt*-.45+(settings.reducedMotion?0:Math.sin(time*7)*.004*moving)*(1-aimBlend));
  const swingPhase=p.knifeSwing>0?1-p.knifeSwing/.28:-1;if(swingPhase>=0&&!thirdPersonActive&&!p.healing){const km=weaponModels.get('knife');if(w.id!=='knife'){rifle.visible=false;km.root.visible=true;}km.root.position.set(.34-swingPhase*.5,-.18+Math.sin(swingPhase*Math.PI)*.16,-.62);km.root.rotation.set(.2,-.5+swingPhase*1.1,-.9+swingPhase*1.7);}else if(w.id!=='knife')weaponModels.get('knife').root.visible=false;
  const molotovHeld=(throwAim?.kind==='molotov'&&throwCount('molotov')>0)||time<molotovRaiseUntil;
  const molotovModel=weaponModels.get('molotov');
  if(molotovHeld&&!thirdPersonActive&&!p.healing){rifle.visible=false;molotovModel.root.visible=true;
   const raise=time<molotovRaiseUntil?Math.max(0,(molotovRaiseUntil-time)/.38):0;
   molotovModel.root.position.set(.30,-.24+raise*.16+Math.sin(time*2.2)*.006,-.62);
   molotovModel.root.rotation.set(-.15-raise*.7,.25,-.12-raise*.5);
   animateMolotovFlame(molotovModel.bottle,time,3);
  }else molotovModel.root.visible=false;
  const fragHeld=(throwAim?.kind==='frag'&&throwCount('frag')>0)||time<fragRaiseUntil;
  const fragModel=weaponModels.get('frag');
  if(fragHeld&&!thirdPersonActive&&!p.healing){rifle.visible=false;fragModel.root.visible=true;
   const raise=time<fragRaiseUntil?Math.max(0,(fragRaiseUntil-time)/.38):0;
   fragModel.root.position.set(.30,-.22+raise*.16+Math.sin(time*2.2)*.006,-.62);
   fragModel.root.rotation.set(-.15-raise*.7,.25,-.12-raise*.5);
   // Pin slides out while aiming; on the tap-throw raise it finishes
   // pulling and the lever flips as the grenade leaves the hand.
   const pinProgress=time<fragRaiseUntil?Math.min(1,1-raise*1.6):Math.min(1,Math.max(0,(time-fragPinAt)/FRAG_MODEL.pinPullSeconds));
   applyFragPin(fragModel.grenade,pinProgress,time<fragRaiseUntil&&raise<.35);
  }else fragModel.root.visible=false;
  const smokeHeld=(throwAim?.kind==='smoke'&&throwCount('smoke')>0)||time<smokeRaiseUntil;
  const smokeModel=weaponModels.get('smoke');
  if(smokeHeld&&!thirdPersonActive&&!p.healing){rifle.visible=false;smokeModel.root.visible=true;
   const raise=time<smokeRaiseUntil?Math.max(0,(smokeRaiseUntil-time)/.38):0;
   smokeModel.root.position.set(.30,-.23+raise*.16+Math.sin(time*2.2)*.006,-.62);
   smokeModel.root.rotation.set(-.15-raise*.7,.25,-.12-raise*.5);
   // Pin slides out while aiming; on the tap-throw raise it finishes
   // pulling and the lever flips as the can leaves the hand.
   const pinProgress=time<smokeRaiseUntil?Math.min(1,1-raise*1.6):Math.min(1,Math.max(0,(time-smokePinAt)/SMOKE_MODEL.pinPullSeconds));
   applySmokePin(smokeModel.can,pinProgress,time<smokeRaiseUntil&&raise<.35);
  }else smokeModel.root.visible=false;
  const model=weaponModels.get(w.id);model.animateBolt(p.fire>0?Math.max(0,1-(w.interval-p.fire)/.07):0);model.animateReload(p,w,reloadT);if(model.handguard){const cycle=w.interval-p.fire;model.handguard.position.z=w.id==='shotgun'&&!p.reload&&p.fire>0&&cycle>.10&&cycle<.42?Math.sin((cycle-.10)/.32*Math.PI)*.18:0;}recoil*=Math.exp(-dt*(20/Math.sqrt(weight)));
  if(moving>1.5&&p.grounded){footsteps+=dt;if(footsteps>(moving>6?.29:.42)){if(!((game.duel?.ability||game.char?.ability)?.silentLeft>0)){const gait=gaitFor({speed:moving,crouching:p.crouching,ads:aimHeld,dash:p.dash>0});sound.sound('step',{surface:surfaceFor(MAP.id,p.y),volume:{crouch:.12,slow:.4,walk:.7,sprint:1}[gait]??.7});}footsteps=0;}}
  ballistics.update(dt);
  if(endAt&&time>=endAt)endGame(game.phase==='won');stampDebugPhase('weaponAndBallistics');
 }else if(mode==='menu'||mode==='opening'||mode==='help'||mode==='settings'&&panelFrom==='menu'){
  playerView.hide();const view=MAP.camera;
  if(mode==='opening'&&$('opening')?.dataset.state==='playing'&&!settings.reducedMotion){
   const p=Math.min(1,Math.max(0,parseFloat($('opening').style.getPropertyValue('--film-progress'))||0));
   const ease=p*p*(3-2*p),angle=ease*1.05;
   const rx=view.x-view.tx,rz=view.z-view.tz,radius=Math.max(15,Math.hypot(rx,rz)*(1-ease*.40)),baseAngle=Math.atan2(rx,rz);
   camera.position.set(view.tx+Math.sin(baseAngle+angle)*radius,Math.max(8.5,view.y*(1-ease*.25)),view.tz+Math.cos(baseAngle+angle)*radius);
   camera.lookAt(view.tx,view.ty+1,view.tz);camera.fov=68-ease*12;camera.updateProjectionMatrix();
   // Patrols and distant tracer fire: the map is occupied, not empty.
   const patrol=game.enemies.filter(e=>e.id>=900);
   for(const e of patrol){e.yaw+=Math.sin(time*.35+e.id)*dt*.18;e.vx=-Math.sin(e.yaw)*1.15;e.vz=-Math.cos(e.yaw)*1.15;e.x+=e.vx*dt;e.z+=e.vz*dt;if(Math.abs(e.x)>42||Math.abs(e.z)>50)e.yaw+=Math.PI;e.y=floorHeight(e.x,e.z);}
   if(p>.42&&patrol.length>2&&time>introTracerAt){introTracerAt=time+(p<.85?.4+Math.random()*.35:.85+Math.random()*.7);const a=patrol[Math.floor(Math.random()*patrol.length)],b=patrol[Math.floor(Math.random()*patrol.length)];if(a!==b){const from={x:a.x,y:(a.y||0)+1.45,z:a.z},to={x:b.x+(Math.random()-.5)*6,y:(b.y||0)+1.1,z:b.z+(Math.random()-.5)*6};ballistics.tracer(from,to,true);ballistics.burst(from,'#ffd39a',5);ballistics.burst(to,'#ffd39a',8);}}
   // Warm rim light behind the patrol so the figures read against the dusk; intro only.
   if(!introLight){introLight=new THREE.PointLight('#ffb066',0,52,1.6);scene.add(introLight);}
   if(patrol.length){const cx=patrol.reduce((s,e)=>s+e.x,0)/patrol.length,cz=patrol.reduce((s,e)=>s+e.z,0)/patrol.length,dx=cx-camera.position.x,dz=cz-camera.position.z,dl=Math.hypot(dx,dz)||1;introLight.position.set(cx+dx/dl*7,6.5,cz+dz/dl*7);introLight.intensity=110*Math.min(1,Math.max(0,(p-.42)/.14))*(p>.92?Math.max(0,(1-p)/.08):1);}
   ballistics.update(dt);
  }else{
   if(introLight)introLight.intensity=0;
   camera.position.set(view.x+(settings.reducedMotion?0:Math.sin(time*.08)*.8),view.y,view.z);camera.lookAt(view.tx,view.ty,view.tz);camera.fov=63;camera.updateProjectionMatrix();
  }
 }
 if(mode!=='play'){medModel.visible=false;playerView.hide();}const showScope=mode==='play'&&!thirdPersonActive&&game.player.weapon==='marksman'&&aimBlend>.55&&!game.player.healing;$('scope-overlay').hidden=!showScope;$('crosshair').hidden=showScope;$('scope-overlay').classList.toggle('clear-scope',scopeClear);if(showScope){const swayScale=settings.reducedMotion?0:(game.player.crouching?1.4:3.6);$('scope-overlay').style.setProperty('--sway-x',`${Math.sin(time*1.5)*swayScale}px`);$('scope-overlay').style.setProperty('--sway-y',`${Math.cos(time*2.1)*swayScale*.75}px`);$('scope-label').textContent=`${currentWeapon(game).name} / ${scopeZoom}× OPTIC · SCROLL ZOOM · Y ${scopeClear?'FULL':'CLEAR'}`;}
 const animate=mode==='play'||mode==='menu'||mode==='opening'||mode==='help';if(animate&&!settings.reducedMotion){rotors.forEach(f=>f.rotation.z+=dt*3.5);dust.rotation.y=Math.sin(time*.02)*.015;}environment.update(time,camera,animate&&!settings.reducedMotion,game.liveGrid);
 syncBots(animate?dt:0);trainingTargets?.update(game,mode!=='menu'&&mode!=='opening'&&mode!=='help'&&!(mode==='settings'&&panelFrom==='menu'),camera);syncFieldProps();smokeView.update(game,settings.reducedMotion,!['menu','opening','help'].includes(mode)&&!(mode==='settings'&&panelFrom==='menu'));objectiveView.update(game,time,mode!=='menu'&&mode!=='opening'&&mode!=='help'&&!(mode==='settings'&&panelFrom==='menu'),camera,settings.reducedMotion);
 if(throwAim&&mode==='play'&&!endAt&&throwCount(throwAim.kind)>0){const sim=simulateThrow(throwLaunch(game,throwAim.kind),(o,d,m)=>worldImpact(o,d,m));throwArcView.show(throwAim.kind,sim.points,sim.landing,time);}else throwArcView.hide();
 explosionView.update(mode==='play'?dt:0,camera);stampDebugPhase('worldAndAgentSync');
 muzzle.visible=mode==='play'&&!thirdPersonActive&&time<muzzleUntil;muzzleLight.intensity=muzzle.visible?2.6*flashScale('light',settings.reducedMotion):0;if(muzzle.visible){muzzleMesh.rotation.y=Math.random()*Math.PI;muzzleMesh.scale.setScalar((.85+Math.random()*.4)*feelFor(game.player.weapon).muzzleScale*flashScale('muzzle',settings.reducedMotion));muzzle.getWorldPosition(muzzleLight.position);}
 const hit=mode==='play'?traceShot(game,eye(game.player),direction(game.player.yaw+(game.player.recoilYaw||0),game.player.pitch+(game.player.recoilPitch||0))):null;
 const visibleTarget=!!hit?.enemy&&!smokeObscures(game.smokes,eye(game.player),hit.point);
 $('target-readout').hidden=!visibleTarget||mode!=='play';if(visibleTarget){$('target-role').textContent=hit.enemy.trainingTarget?'RANGE TARGET · 100 HP':enemyProfile(hit.enemy.role).name+' · '+enemyProfile(hit.enemy.role).gun+(hit.enemy.character&&hit.enemy.character!=='operator'?' · '+CHARACTERS[hit.enemy.character].name:'');$('target-health').style.width=Math.max(0,hit.enemy.hp/(hit.enemy.maxHp||100)*100)+'%';}
 $('hit-detail').style.opacity=time<hitUntil?'1':'0';
 if(thirdPersonActive&&hit){camera.updateMatrixWorld();temp.set(hit.point.x,hit.point.y,hit.point.z).project(camera);const x=Math.max(3,Math.min(97,(temp.x+1)*50)),y=Math.max(3,Math.min(97,(1-temp.y)*50));for(const id of ['crosshair','hitmarker']){$(id).style.left=`${x}%`;$(id).style.top=`${y}%`;}$('crosshair').classList.toggle('cover-blocked',hit.distance<1.5&&!hit.enemy);}else{for(const id of ['crosshair','hitmarker']){$(id).style.left='50%';$(id).style.top='50%';}$('crosshair').classList.remove('cover-blocked');}
 $('crosshair').classList.toggle('shotgun',game.player.weapon==='shotgun');
 $('crosshair').classList.toggle('on-enemy',visibleTarget);$('crosshair').classList.toggle('aiming',aimHeld);$('crosshair').style.setProperty('--spread',`${(game.player.weapon==='shotgun'?(aimHeld?12:20):4)+recoil*80+game.player.bloom*9+Math.min(Math.hypot(game.player.vx,game.player.vz),7)}px`);
 $('hitmarker').style.opacity=time<hitUntil?'1':'0';$('hitmarker').classList.toggle('pop',!settings.reducedMotion&&hitUntil-time>.14);$('kill-confirm').classList.toggle('visible',time<killUntil);$('damage-direction').style.opacity=time<damageUntil?'1':'0';if(time>stepCueUntil&&$('step-cue'))$('step-cue').style.opacity='0';$('flash').style.opacity=String(time<damageUntil?guardedFlash('damage',.7,settings.reducedMotion):game.player.hp<30&&mode==='play'?guardedFlash('lowHp',.14,settings.reducedMotion):0);$('speed-lines').style.opacity=mode==='play'&&game.player.dash>0&&!settings.reducedMotion?'1':'0';
 if(time>toastUntil)$('toast').classList.remove('visible');if(time>zonePromptUntil){$('zone-prompt').classList.remove('visible');$('zone-prompt').hidden=true;}if(mode==='play'&&time-hintsShownAt>10)$('hud').classList.add('hints-faded');if(time-lastUi>.08&&mode!=='menu'){updateHud();lastUi=time;}
 renderHealRing();$('heal-flash').style.opacity=String(time<healUntil?guardedFlash('heal',.4,settings.reducedMotion):0);
 $('smoke-cover').style.opacity=mode==='play'?String(smokeExposure(game.smokes,camera.position)*.98):'0';
 $('performance-meter').hidden=!settings.performance;$('performance-meter').textContent=frameMeter.text()+(settings.adaptiveResolution?' · RES '+Math.round(resolution.scale*100)+'%':'');
 localLighting.update(camera.position,dt,time,settings.reducedMotion);stampDebugPhase('hudAndLighting');
 renderer.shadowMap.needsUpdate=shadowBudget.update(now,renderProfile(settings.quality).shadowHz,mode==='play');
 const renderStarted=debugFrameStart?performance.now():0;
 sound.update(mode==='play'&&!endAt?'match':'lobby');renderFrame();
 if(debugFrameStart){
  const renderMs=performance.now()-renderStarted;stampDebugPhase('render');
  const frameDiagnostic={phases:{...debugPhaseTimes},renderMs,frameMs:performance.now()-debugFrameStart};
  window.__kineticTPPFramePerfLatest=frameDiagnostic;window.__kineticTPPFramePerf=frameDiagnostic;
  const previous=window.__kineticTPPFramePerfMax;if(!previous||frameDiagnostic.frameMs>previous.frameMs)window.__kineticTPPFramePerfMax=frameDiagnostic;
 }
}
let sessionEntered=false;try{sessionEntered=sessionStorage.getItem('kinetic-lobby-entered-v2')==='1';}catch{}
const directEntry=MAP.training||MAP.combatTraining||DIRECT_LOBBY;
if(directEntry||sessionEntered)ensureLobbyBoot();
opening.auto(directEntry);
if(AUTOSTART){
 // The rigged model may still be loading; retry briefly instead of
 // dropping the player in the lobby after pressing Play on another map.
 let autostartTries=0;
 const tryAutostart=()=>{if(mode==='play'||mode==='duel')return;const started=start(AUTOSTART==='practice');if(started||mode==='play'||mode==='duel')return;
  // Locked chapter: start() already explained once — never retry-loop it.
  if(frontlineUI.options().runMode==='story'&&storyChapterAccess(MAP.id,storySaves())?.locked)return;
  if(++autostartTries<60)setTimeout(tryAutostart,250);};
 tryAutostart();
}
// Lobby picker/menu and the captured arena preview are not needed for the
// title screen; build them once the browser is idle so ENTER LOBBY is
// responsive immediately. ensureLobbyBoot() also runs synchronously if the
// player enters before the idle callback fires.
if(typeof requestIdleCallback==='function')requestIdleCallback(ensureLobbyBoot,{timeout:1500});else setTimeout(ensureLobbyBoot,350);
Promise.allSettled([agentModels.prepare(renderer,camera),explosionView.prepare(renderer,camera),ballistics.prepare(renderer,camera),objectiveView.prepare(renderer,camera),trainingTargets?.prepare(renderer,camera)]);
frame();

// Capture the actual arena once. Restore all renderer settings before gameplay.
function captureLobbyMap(){
 const ratio=renderer.getPixelRatio(),fov=camera.fov,shadows=renderer.shadowMap.enabled;
 const position=camera.position.clone(),rotation=camera.quaternion.clone();
 try{
  playerView.hide();const view=MAP.camera;camera.position.set(view.x,view.y,view.z);camera.lookAt(view.tx,view.ty,view.tz);camera.fov=63;camera.aspect=2.7;camera.updateProjectionMatrix();
  renderer.setPixelRatio(1);renderer.setSize(1080,400,false);renderer.shadowMap.enabled=true;renderer.shadowMap.needsUpdate=true;
  environment.update(0,camera,false);localLighting.update(camera.position,1,0);renderFrame();
  const img=$('lobby-map-preview'),shot=canvas.toDataURL('image/webp',.88);img.dataset.capturedSrc=shot;img.dataset.capturedBadge='IN-GAME VIEW';
  bannerCache.set(MAP.id,shot);capturedPreviews.add(MAP.id);if(!FRESH_SIM)try{localStorage.setItem('nbs-map-capture-34.8-'+MAP.id,shot);}catch{}
 }catch{
  const banner=mapBanner(MAP.id);
  if(banner){const img=$('lobby-map-preview');img.dataset.capturedSrc=banner;img.dataset.capturedBadge='MAP OVERVIEW';}
 }finally{
  lobby.render();
  renderer.shadowMap.enabled=shadows;renderer.setPixelRatio(ratio);camera.position.copy(position);camera.quaternion.copy(rotation);camera.fov=fov;fitCanvas();shadowBudget.invalidate();
 }
}

function renderMapPicker(){
 const layouts=MAP_LAYOUTS;
 const poster=$('chapter-map').getContext('2d'),scale=2.5,sx=x=>300+x*scale,sz=z=>135+z*scale;poster.fillStyle='#152b2f';poster.fillRect(0,0,600,270);poster.strokeStyle='#8ebbb826';for(let x=0;x<600;x+=30){poster.beginPath();poster.moveTo(x,0);poster.lineTo(x,270);poster.stroke();}poster.fillStyle='#92b8ae6b';for(const b of districtLayout.COVER)drawCover(poster,b,sx,sz,scale);poster.strokeStyle='#ecc590';poster.lineWidth=2;poster.setLineDash([4,5]);poster.beginPath();[[0,46],[3,-8],[-35,-20],[0,-42]].forEach(([x,z],i)=>{if(i)poster.lineTo(sx(x),sz(z));else poster.moveTo(sx(x),sz(z));});poster.stroke();poster.setLineDash([]);for(const [x,z]of [[0,46],[3,-8],[-35,-20],[0,-42]]){poster.fillStyle='#f3ce9c';poster.beginPath();poster.arc(sx(x),sz(z),4,0,Math.PI*2);poster.fill();}
 $('map-options').innerHTML=MAPS.map(m=>`<a class="map-choice ${m.id===MAP.id?'selected':''}" data-map="${m.id}" href="?map=${m.id}" ${m.id===MAP.id?'aria-current="true"':''} aria-label="Choose map ${m.name}"><canvas width="420" height="230" aria-hidden="true"></canvas><span><b>${m.name}</b><small>${m.style}</small></span></a>`).join('');
 for(const [i,card] of Array.from($('map-options').children).entries())drawMapCard(card.querySelector('canvas'),layouts[MAPS[i].id],MAPS[i]);
}
