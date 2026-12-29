// Duel HUD + kit/result/pause panel. The panel opens between rounds
// (kit choice), on pause, and at match end; the score HUD stays in play.
import {WEAPONS} from './operations.js?v=39.5';
import {DUEL,DUEL_PRIMARIES} from './duel.js?v=39.5';
const $=id=>document.getElementById(id);
const clock=s=>{s=Math.max(0,Math.ceil(s));return Math.floor(s/60)+':'+String(s%60).padStart(2,'0');};

export function createDuelUI({getGame,getMode,onChoose,onResume,onRematch,onTitle}){
 const kit=$('duel-kit');
 kit.replaceChildren(...DUEL_PRIMARIES.map(id=>{
  const w=WEAPONS.find(x=>x.id===id),b=document.createElement('button');
  b.dataset.weapon=id;
  b.innerHTML=`${w.name}<small>${w.type} · ${w.magazine} RDS · STANDARD MAG</small>`;
  b.setAttribute('aria-label',`Choose ${w.name} ${w.type}`);
  b.onclick=()=>onChoose(id);
  return b;
 }));
 $('duel-resume').onclick=onResume;
 $('duel-rematch').onclick=onRematch;
 $('duel-title').onclick=onTitle;
 return{
  show(kind){
   const g=getGame(),d=g.duel;if(!d)return;
   const kitMode=kind==='kit',done=kind==='complete';
   $('duel-panel-status').textContent=done?'DUEL / MATCH COMPLETE':kitMode?`DUEL / ROUND ${d.round} · YOU ${d.scoreYou} — ${d.scoreAi} AI · ${(g.difficulty||'standard').toUpperCase()}`:'DUEL / PAUSED';
   $('duel-panel-title').textContent=done?(d.result.winner==='you'?'You win the duel.':'The AI takes it.'):kitMode?'Pick your primary.':'Take a breath.';
   $('duel-panel-detail').textContent=done
    ?`Final score ${d.scoreYou} — ${d.scoreAi}${d.draws?` · ${d.draws} drawn round${d.draws>1?'s':''}`:''}. ${d.result.winner==='you'?'Green Hollow is yours.':'Run it back.'}`
    :kitMode?'Same primary for the AI, P-9 pistol, 1 frag (V), 1 smoke (G), 1 molotov (B) for both. No medkits, no regen. Centre zone opens at 1:00.'
    :`Round ${d.round} · YOU ${d.scoreYou} — ${d.scoreAi} AI · first to ${DUEL.winRounds}.`;
   kit.hidden=!kitMode;
   $('duel-resume').hidden=kind!=='pause';
   $('duel-rematch').hidden=!done;
   $('duel-feedback').hidden=!done;
   if(kitMode)kit.querySelector(`[data-weapon="${d.primary}"]`)?.focus();
   else if(done)$('duel-rematch').focus();
   else $('duel-resume').focus();
  },
  update(){
   const g=getGame(),d=g.duel,hud=$('duel-hud');
   hud.hidden=!d||getMode()!=='play';
   if(!d)return;
   $('duel-score-you').textContent=d.scoreYou;
   $('duel-score-ai').textContent=d.scoreAi;
   $('duel-round-label').textContent=d.state==='countdown'?`ROUND ${d.round} · ${Math.ceil(d.countdown)}`:`ROUND ${d.round} · FIRST TO ${DUEL.winRounds}`;
   $('duel-clock').textContent=clock(DUEL.roundCap-d.timer);
   const label=$('duel-zone-label'),fill=$('duel-zone-fill');
   if(!d.zoneOpen){
    label.textContent=`Centre zone opens in ${clock(DUEL.zoneAt-d.timer)}`;
    fill.style.width=Math.min(100,d.timer/DUEL.zoneAt*100)+'%';
   }else if(d.holdYou>0&&d.holdAi>0){label.textContent='ZONE CONTESTED';fill.style.width='100%';}
   else if(d.holdYou>0){label.textContent=`HOLDING ZONE · ${(DUEL.zoneHold-d.holdYou).toFixed(1)}s`;fill.style.width=(d.holdYou/DUEL.zoneHold*100)+'%';}
   else if(d.holdAi>0){label.textContent=`AI HOLDING ZONE · ${(DUEL.zoneHold-d.holdAi).toFixed(1)}s`;fill.style.width=(d.holdAi/DUEL.zoneHold*100)+'%';fill.style.background='#ee603b';}
   else{label.textContent='CENTRE ZONE OPEN · HOLD 5s TO WIN THE ROUND';fill.style.width='0%';fill.style.background='#a8d58a';}
   if(d.holdAi<=0)fill.style.background='#a8d58a';
   // Objective chip follows the duel instead of mission text.
   $('round').textContent=String(d.round).padStart(2,'0');
   $('objective').textContent=d.zoneOpen?'Hold the centre zone':'Win the round';
   $('remaining').textContent=`${d.scoreYou} — ${d.scoreAi}`;
   $('target-label').textContent='DUEL SCORE';
   $('enemy-pressure').textContent=d.state==='fighting'?'1V1 · SAME KIT BOTH SIDES':d.state==='countdown'?'GET READY':'';
  }
 };
}
