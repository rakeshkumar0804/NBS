// Duel HUD + kit/result/pause panel. The panel opens between rounds
// (kit choice), on pause, and at match end; the score HUD stays in play.
// Characters (steps 3-4) are picked on the first kit screen, before the
// match; the choice locks for the match. The AI draws its own character
// (revealed at round start, so there is no free counter-pick).
// Step 5 reuses the same character cards in the lobby for Missions and
// Endless/Daily/Wave (compact variant: name + ability, detail line
// underneath), so both pickers always show identical numbers.
import {WEAPONS} from './operations.js?v=44.5';
import {DUEL,DUEL_PRIMARIES} from './duel.js?v=44.5';
import {CHARACTERS,CHARACTER_IDS,characterLine,deathCauseLabel} from './characters.js?v=44.5';
const $=id=>document.getElementById(id);
const clock=s=>{s=Math.max(0,Math.ceil(s));return Math.floor(s/60)+':'+String(s%60).padStart(2,'0');};

export function buildCharacterCards(container,{onPick,compact=false,tryHref=null,recordFor=null}={}){
 container.replaceChildren(...CHARACTER_IDS.map(id=>{
  const c=CHARACTERS[id],wrap=document.createElement('div'),b=document.createElement('button');
  wrap.className='character-card';
  b.type='button';
  b.dataset.character=id;
  const rec=recordFor?.(id);
  b.innerHTML=`<img class="character-portrait" src="./characters/${id}.svg?v=44.5" alt="" loading="lazy">${c.name}<small>${characterLine(id)}</small>${rec?`<small class="character-record">${rec}</small>`:''}`;
  b.setAttribute('aria-label',`Play as ${c.name}. ${characterLine(id)}. ${c.detail}`);
  b.onclick=()=>onPick?.(id);
  wrap.append(b);
  if(tryHref&&id!=='operator'){
   const a=document.createElement('a');
   a.className='character-try';a.textContent='Try it →';a.href=tryHref(id);
   a.setAttribute('aria-label',`Try ${c.name} in the Target Range`);
   wrap.append(a);
  }
  return wrap;
 }));
 return container;
}
export function syncCharacterCards(container,selectedId){
 for(const b of container.querySelectorAll('[data-character]')){
  const selected=b.dataset.character===selectedId;
  b.classList.toggle('selected',selected);
  b.setAttribute('aria-pressed',String(selected));
 }
}
export function createDuelUI({getGame,getMode,onChoose,onChooseCharacter,onResume,onRematch,onTitle}){
 const kit=$('duel-kit'),chars=$('duel-characters');
 kit.replaceChildren(...DUEL_PRIMARIES.map(id=>{
  const w=WEAPONS.find(x=>x.id===id),b=document.createElement('button');
  b.dataset.weapon=id;
  b.innerHTML=`${w.name}<small>${w.type} · ${w.magazine} RDS · STANDARD MAG</small>`;
  b.setAttribute('aria-label',`Choose ${w.name} ${w.type}`);
  b.onclick=()=>onChoose(id);
  return b;
 }));
 buildCharacterCards(chars,{onPick:onChooseCharacter,tryHref:id=>`?map=training&return=district&char=${id}&play=1&v=44.5`});
 $('duel-resume').onclick=onResume;
 $('duel-rematch').onclick=onRematch;
 $('duel-title').onclick=onTitle;
 return{
  show(kind){
   const g=getGame(),d=g.duel;if(!d)return;
   const kitMode=kind==='kit',done=kind==='complete';
   const c=CHARACTERS[d.character],aiC=CHARACTERS[d.aiCharacter];
   $('duel-panel-status').textContent=done?'DUEL / MATCH COMPLETE':kitMode?`DUEL / ROUND ${d.round} · YOU ${d.scoreYou} — ${d.scoreAi} AI · ${(g.difficulty||'standard').toUpperCase()}`:'DUEL / PAUSED';
   $('duel-panel-title').textContent=done?(d.result.winner==='you'?'You win the duel.':'The AI takes it.'):kitMode?(d.characterLocked?'Pick your primary.':'Pick your character, then your primary.'):'Take a breath.';
   const cause=deathCauseLabel(g.deathCause);
   $('duel-panel-detail').textContent=done
    ?`Final score ${d.scoreYou} — ${d.scoreAi}${d.draws?` · ${d.draws} drawn round${d.draws>1?'s':''}`:''}. ${d.result.winner==='you'?'Green Hollow is yours.':(cause?cause+'. ':'')+'Run it back.'}`
    :kitMode?`You play ${c.name}. ${c.tag} ${c.detail} The AI draws its own character (Operator, WREN, HUSH, VOLT or BRICK) with the same ability numbers, HP and speed — revealed when the round starts. Same primary for the AI, P-9 pistol, 1 frag (V), ${d.character==='hush'?'no smoke for you':'1 smoke (G)'}, 1 molotov (B). Ability on P. No medkits, no regen. Centre zone opens at 0:30.${d.characterLocked?` Characters locked: you ${c.name}, AI ${aiC.name}.`:''}`
    :`Round ${d.round} · YOU ${d.scoreYou} — ${d.scoreAi} AI · first to ${DUEL.winRounds}. You: ${c.name} · AI: ${aiC.name}.`;
   kit.hidden=!kitMode;
   chars.hidden=!kitMode;
   for(const b of chars.querySelectorAll('[data-character]')){
    const selected=b.dataset.character===d.character;
    b.classList.toggle('selected',selected);
    b.setAttribute('aria-pressed',String(selected));
    b.disabled=!!d.characterLocked||!!g.classic;
   }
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
   $('enemy-pressure').textContent=d.state==='fighting'?`1V1 · ${CHARACTERS[d.character].name} vs ${CHARACTERS[d.aiCharacter].name}`:d.state==='countdown'?'GET READY':'';
  }
 };
}
