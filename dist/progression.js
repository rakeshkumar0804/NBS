// Local-only player progression: XP, levels, cosmetic titles/badges and a
// daily streak. Everything here is pure and date-injectable so the streak,
// level curve and reward idempotency can be unit-tested without a browser.
// No gameplay power is granted anywhere in this module, and nothing is
// sent anywhere: the profile lives in one localStorage key on this browser
// (kinetic-profile-v1), alongside — never replacing — the existing saves.
export const PROFILE_KEY='kinetic-profile-v1';
export const MAX_LEVEL=30;

// Cosmetic titles by level reached. Display only.
export const TITLES=Object.freeze([
 [1,'Recruit'],[3,'Operator'],[5,'Veteran'],[8,'Ghost'],
 [12,'Warden'],[16,'Silent'],[20,'Nine Blocks Silent'],
]);
export const titleForLevel=level=>{let title=TITLES[0][1];for(const [at,name] of TITLES)if(level>=at)title=name;return title;};

// XP needed to go from `level` to `level+1`; cumulative totals below it.
// L1→2: 100, then +75 each level, so early levels land in a session or two
// and later ones stay a long-term goal instead of a grind wall.
export const xpForNextLevel=level=>level>=MAX_LEVEL?0:100+(Math.max(1,level)-1)*75;
export const xpForLevel=level=>{const n=Math.min(MAX_LEVEL,Math.max(1,Math.floor(level)||1))-1;return 100*n+75*n*(n-1)/2;};
export function levelForXp(xp){
 const total=Math.max(0,Number(xp)||0);let level=1;
 while(level<MAX_LEVEL&&total>=xpForLevel(level+1))level++;
 return level;
}
export function levelProgress(xp){
 const total=Math.max(0,Math.floor(Number(xp)||0)),level=levelForXp(total);
 const floor=xpForLevel(level),need=xpForNextLevel(level),into=total-floor;
 return {level,title:titleForLevel(level),xp:total,into,need,
  pct:need?Math.min(100,Math.round(into/need*100)):100,
  toNext:need?Math.max(0,need-into):0};
}

// Badge catalogue (cosmetic). Conditions live in checkBadges below.
export const BADGES=Object.freeze([
 {id:'warm-barrel',icon:'◆',label:'Warm Barrel',desc:'25 eliminations'},
 {id:'century',icon:'◆',label:'Century',desc:'100 eliminations'},
 {id:'silent-ledger',icon:'◆',label:'Silent Ledger',desc:'500 eliminations'},
 {id:'first-operation',icon:'▲',label:'First Operation',desc:'Clear a mission'},
 {id:'full-rotation',icon:'▲',label:'Full Rotation',desc:'Clear 8 different missions'},
 {id:'dead-air',icon:'●',label:'Dead Air',desc:'Clear a Black Signal chapter'},
 {id:'black-signal',icon:'●',label:'Black Signal',desc:'Clear all four chapters'},
 {id:'first-duel',icon:'✦',label:'First Duel',desc:'Win a duel vs the AI'},
 {id:'hollow-regular',icon:'✦',label:'Hollow Regular',desc:'Win 5 duels'},
 {id:'hollow-legend',icon:'✦',label:'Hollow Legend',desc:'Win 15 duels'},
 {id:'daily-drop',icon:'■',label:'Daily Drop',desc:'Finish a daily challenge'},
 {id:'streak-3',icon:'■',label:'Three-Day Streak',desc:'Play 3 days in a row'},
 {id:'streak-7',icon:'■',label:'Seven-Day Streak',desc:'Play 7 days in a row'},
 {id:'streak-30',icon:'■',label:'Thirty-Day Streak',desc:'Play 30 days in a row'},
 {id:'wave-5',icon:'▲',label:'Wave Five',desc:'Clear wave 5 in Wave Defense'},
 {id:'wave-10',icon:'▲',label:'Wave Ten',desc:'Clear wave 10 in Wave Defense'},
 {id:'zone-keeper',icon:'●',label:'Zone Keeper',desc:'Secure 10 Frontline zones'},
 {id:'level-5',icon:'✦',label:'Level 5',desc:'Reach level 5'},
 {id:'level-10',icon:'✦',label:'Level 10',desc:'Reach level 10'},
].map(b=>Object.freeze(b)));
const BADGE_IDS=new Set(BADGES.map(b=>b.id));
export const badgeById=id=>BADGES.find(b=>b.id===id)||null;

// --- Dates ---------------------------------------------------------------
// Streaks use the player's local calendar day; `today` is always injectable
// as a 'YYYY-MM-DD' string (or a Date) so tests never depend on the clock.
export const dayKey=(date=new Date())=>{
 const d=date instanceof Date?date:new Date(date);
 if(Number.isNaN(d.getTime()))return null;
 const pad=n=>String(n).padStart(2,'0');
 return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
};
const DAY_RE=/^\d{4}-\d{2}-\d{2}$/;
export const isDayKey=value=>{
 if(typeof value!=='string'||!DAY_RE.test(value))return false;
 const d=new Date(value+'T12:00:00Z'); // noon UTC: no timezone edge cases
 return !Number.isNaN(d.getTime())&&d.toISOString().slice(0,10)===value;
};
const dayNumber=key=>Math.round(Date.parse(key+'T12:00:00Z')/86400000);
export const daysBetween=(from,to)=>isDayKey(from)&&isDayKey(to)?dayNumber(to)-dayNumber(from):null;
export const addDays=(key,n)=>{if(!isDayKey(key))return null;const d=new Date(Date.parse(key+'T12:00:00Z')+n*86400000);return d.toISOString().slice(0,10);};
const resolveToday=today=>isDayKey(today)?today:dayKey(today instanceof Date?today:new Date());

// Daily reward grows with the streak, capped so day 30 pays like day 7.
export const dailyRewardXp=streak=>25+Math.min(Math.max(1,streak)-1,6)*5;

// --- Profile shape ---------------------------------------------------------
const STAT_KEYS=['kills','headshots','missions','chapters','duelWins','duelMatches','dailyChallenges','frontlineRuns','zones','bestWave'];
const cleanCount=value=>Math.min(10000000,Math.max(0,Math.floor(Number(value)||0)));
const cleanKeys=(value,pattern,max)=>Array.isArray(value)?[...new Set(value.filter(v=>typeof v==='string'&&pattern.test(v)))].slice(0,max):[];
export function cleanProfile(raw){
 const p={version:1,xp:0,badges:[],claimed:{},claimedEvents:[],
  streak:{count:0,best:0,lastDay:null,lastRewardDay:null},
  stats:Object.fromEntries(STAT_KEYS.map(k=>[k,0])),
  characterStats:{},chaptersCleared:[],missionsCleared:[],lastGain:null};
 if(!raw||typeof raw!=='object'||Array.isArray(raw)||raw.version!==1)return p;
 p.xp=cleanCount(raw.xp);
 p.badges=cleanKeys(raw.badges,/^[a-z0-9-]+$/,BADGES.length).filter(id=>BADGE_IDS.has(id));
 if(raw.claimed&&typeof raw.claimed==='object'&&!Array.isArray(raw.claimed))
  for(const [key,day] of Object.entries(raw.claimed).slice(0,400))
   if(/^[a-z0-9:./-]+$/i.test(key)&&isDayKey(day))p.claimed[key]=day;
 p.claimedEvents=cleanKeys(raw.claimedEvents,/^[a-z0-9:./-]+$/i,200);
 const s=raw.streak&&typeof raw.streak==='object'?raw.streak:{};
 p.streak={count:cleanCount(s.count),best:cleanCount(s.best),
  lastDay:isDayKey(s.lastDay)?s.lastDay:null,
  lastRewardDay:isDayKey(s.lastRewardDay)?s.lastRewardDay:null};
 p.streak.best=Math.max(p.streak.best,p.streak.count);
 if(raw.stats&&typeof raw.stats==='object')
  for(const k of STAT_KEYS)p.stats[k]=cleanCount(raw.stats[k]);
 if(raw.characterStats&&typeof raw.characterStats==='object')
  for(const id of ['operator','wren','hush','volt','brick']){
   const r=raw.characterStats[id];if(!r||typeof r!=='object')continue;
   const matches=cleanCount(r.matches);
   p.characterStats[id]={matches,wins:Math.min(matches,cleanCount(r.wins))};
  }
 p.chaptersCleared=cleanKeys(raw.chaptersCleared,/^[a-z]+$/,8);
 p.missionsCleared=cleanKeys(raw.missionsCleared,/^[a-z]+:\d+$/,64);
 const g=raw.lastGain;
 if(g&&typeof g==='object'&&cleanCount(g.xp)>0&&isDayKey(g.day))
  p.lastGain={xp:cleanCount(g.xp),label:String(g.label||'').slice(0,60),day:g.day};
 return p;
}
export const emptyProfile=()=>cleanProfile(null);

// Storage helpers take an injected storage-like object (localStorage in the
// game, a Map-backed stub in tests). Failures never throw into gameplay.
export function loadProfile(storage){
 try{return cleanProfile(JSON.parse(storage?.getItem(PROFILE_KEY)||'null'));}
 catch{return emptyProfile();}
}
export function saveProfile(storage,profile){
 try{storage?.setItem(PROFILE_KEY,JSON.stringify(cleanProfile(profile)));return true;}
 catch{return false;}
}

// --- Badges ----------------------------------------------------------------
function badgeEarned(p,id){
 const s=p.stats;
 switch(id){
  case 'warm-barrel':return s.kills>=25;
  case 'century':return s.kills>=100;
  case 'silent-ledger':return s.kills>=500;
  case 'first-operation':return s.missions>=1;
  case 'full-rotation':return p.missionsCleared.length>=8;
  case 'dead-air':return p.chaptersCleared.length>=1;
  case 'black-signal':return p.chaptersCleared.length>=4;
  case 'first-duel':return s.duelWins>=1;
  case 'hollow-regular':return s.duelWins>=5;
  case 'hollow-legend':return s.duelWins>=15;
  case 'daily-drop':return s.dailyChallenges>=1;
  case 'streak-3':return p.streak.best>=3;
  case 'streak-7':return p.streak.best>=7;
  case 'streak-30':return p.streak.best>=30;
  case 'wave-5':return s.bestWave>=5;
  case 'wave-10':return s.bestWave>=10;
  case 'zone-keeper':return s.zones>=10;
  case 'level-5':return levelForXp(p.xp)>=5;
  case 'level-10':return levelForXp(p.xp)>=10;
  default:return false;
 }
}
function checkBadges(p){
 const fresh=[];
 for(const badge of BADGES)
  if(!p.badges.includes(badge.id)&&badgeEarned(p,badge.id)){p.badges.push(badge.id);fresh.push(badge);}
 return fresh;
}

// --- Rewards ---------------------------------------------------------------
// Reward table, exported so the lobby/tests can quote the same numbers the
// game actually pays. Difficulty scales mission/chapter XP only.
export const REWARDS=Object.freeze({
 kill:2,headshotBonus:1,
 missionBase:50,missionPerIndex:10,missionFirstClear:40,
 chapter:150,chapterFirstClear:100,
 duelWin:80,duelPlayed:25,duelFirstWin:50,
 dailyChallenge:100,zoneSecured:10,zoneMilestone:20,
 frontlineBase:15,frontlinePerZone:15,wavePerClear:20,runKillCap:40,runCap:220,
});
const DIFFICULTY_SCALE={recruit:.8,standard:1,veteran:1.3};
const scaled=(xp,difficulty)=>Math.round(xp*(DIFFICULTY_SCALE[difficulty]??1));
export const WAVE_MILESTONES=Object.freeze([5,10,15,20,25,30]);
export const waveMilestoneXp=wave=>WAVE_MILESTONES.includes(wave)?30+wave*5:0;

// One entry point for every XP source. Pure: the input profile is not
// mutated. `event.eventId` makes a single completion instance idempotent
// (a duplicated event dispatch pays once); first-clear and daily-challenge
// bonuses are idempotent per key/day forever, while replays still pay the
// base reward so coming back is always worth something.
export function award(rawProfile,event={},today){
 const p=cleanProfile(rawProfile),day=resolveToday(today);
 const levelBefore=levelForXp(p.xp);
 const done=(xp,label,extra={})=>{
  p.xp=cleanCount(p.xp+Math.max(0,Math.floor(xp)||0));
  if(xp>0)p.lastGain={xp:Math.floor(xp),label,day};
  const newBadges=checkBadges(p),levelAfter=levelForXp(p.xp);
  return {profile:p,xpGained:Math.max(0,Math.floor(xp)||0),label,
   levelBefore,levelAfter,leveledUp:levelAfter>levelBefore,
   title:titleForLevel(levelAfter),newBadges,duplicate:false,...extra};
 };
 if(event.eventId){
  const id=String(event.eventId);
  if(p.claimedEvents.includes(id))
   return {profile:p,xpGained:0,label:'',levelBefore,levelAfter:levelBefore,
    leveledUp:false,title:titleForLevel(levelBefore),newBadges:[],duplicate:true};
  p.claimedEvents=[...p.claimedEvents,id].slice(-200);
 }
 // One-time bonus helper: pays only the first time `key` is ever claimed.
 const once=(key,bonus)=>{if(p.claimed[key])return 0;p.claimed[key]=day;return bonus;};
 // Keep the claimed map bounded: dated daily keys older than 90 days go.
 for(const key of Object.keys(p.claimed)){
  const match=/^daily-challenge:(\d{4}-\d{2}-\d{2})$/.exec(key);
  if(match&&daysBetween(match[1],day)>90)delete p.claimed[key];
 }
 switch(event.type){
  case 'dailyVisit':{
   const s=p.streak,gap=s.lastDay?daysBetween(s.lastDay,day):null;
   if(gap===0||(gap!==null&&gap<0)) // same day, or clock moved backwards
    return done(0,'Daily reward already claimed',{streak:s.count,claimedToday:s.lastRewardDay===day});
   s.count=gap===1?s.count+1:1; // consecutive day extends, a miss restarts
   s.best=Math.max(s.best,s.count);s.lastDay=day;
   if(s.lastRewardDay===day)return done(0,'Daily reward already claimed',{streak:s.count,claimedToday:true});
   s.lastRewardDay=day;
   return done(dailyRewardXp(s.count),`Daily reward · day ${s.count}`,{streak:s.count,claimedToday:true});
  }
  case 'kills':{
   const count=Math.min(500,cleanCount(event.count));
   const heads=Math.min(count,cleanCount(event.headshots));
   if(!count)return done(0,'');
   p.stats.kills+=count;p.stats.headshots+=heads;
   return done(count*REWARDS.kill+heads*REWARDS.headshotBonus,'Eliminations');
  }
  case 'missionComplete':{
   const index=Math.max(0,Math.min(15,Math.floor(Number(event.index)||0)));
   const mapId=/^[a-z]+$/.test(event.mapId||'')?event.mapId:'district';
   p.stats.missions++;
   const key=`${mapId}:${index}`;
   if(!p.missionsCleared.includes(key))p.missionsCleared.push(key);
   const xp=scaled(REWARDS.missionBase+index*REWARDS.missionPerIndex,event.difficulty)
    +once(`first:mission:${mapId}:${index}:${event.difficulty||'standard'}`,REWARDS.missionFirstClear);
   return done(xp,'Mission cleared');
  }
  case 'chapterComplete':{
   const mapId=/^[a-z]+$/.test(event.mapId||'')?event.mapId:'district';
   p.stats.chapters++;
   if(!p.chaptersCleared.includes(mapId))p.chaptersCleared.push(mapId);
   const xp=scaled(REWARDS.chapter,event.difficulty)
    +once(`first:chapter:${mapId}`,REWARDS.chapterFirstClear);
   return done(xp,'Chapter cleared');
  }
  case 'duelComplete':{
   p.stats.duelMatches++;
   if(event.winner!=='you')return done(REWARDS.duelPlayed,'Duel played');
   p.stats.duelWins++;
   return done(REWARDS.duelWin+once('first:duel-win',REWARDS.duelFirstWin),'Duel won');
  }
  case 'zoneSecured':{
   p.stats.zones++;
   const runZones=cleanCount(event.runZones);
   const milestone=runZones>0&&runZones%3===0?REWARDS.zoneMilestone:0;
   return done(REWARDS.zoneSecured+milestone,milestone?'Zone milestone':'Zone secured');
  }
  case 'waveClear':{
   const wave=cleanCount(event.wave);
   p.stats.bestWave=Math.max(p.stats.bestWave,wave);
   const xp=waveMilestoneXp(wave);
   return done(xp,xp?`Wave ${wave} milestone`:'');
  }
  case 'frontlineComplete':{
   const zones=cleanCount(event.zones),kills=cleanCount(event.kills);
   const seconds=Math.max(0,Number(event.seconds)||0);
   p.stats.frontlineRuns++;
   if(event.wave)p.stats.bestWave=Math.max(p.stats.bestWave,zones);
   // Banking instantly must not farm XP: a real run takes time or kills.
   if(seconds<45&&kills<5)return done(0,'Run too short for XP');
   let xp=Math.min(REWARDS.runCap,REWARDS.frontlineBase
    +zones*(event.wave?REWARDS.wavePerClear:REWARDS.frontlinePerZone)
    +Math.min(REWARDS.runKillCap,Math.floor(kills/2)));
   let label=event.wave?'Wave Defense run':'Endless run';
   if(event.daily){
    const challengeDay=isDayKey(event.day)?event.day:day;
    // The daily bonus needs a genuine attempt, and pays once per day;
    // retrying the same seed still pays the ordinary run XP above.
    if(seconds>=60&&kills>=3){
     const bonus=once(`daily-challenge:${challengeDay}`,REWARDS.dailyChallenge);
     if(bonus){p.stats.dailyChallenges++;xp+=bonus;label='Daily challenge';}
    }
   }
   return done(xp,label);
  }
  default:return done(0,'');
 }
}

// Display-ready summary for the lobby. The streak shown is the live one:
// it reads 0 once a day has been missed, even before the next visit
// resets the stored count.
export function profileSummary(rawProfile,today){
 const p=cleanProfile(rawProfile),day=resolveToday(today);
 const gap=p.streak.lastDay?daysBetween(p.streak.lastDay,day):null;
 const streak=gap===0||gap===1?p.streak.count:0;
 return {...levelProgress(p.xp),streak,bestStreak:p.streak.best,
  streakAtRisk:gap===1,dailyClaimed:p.streak.lastRewardDay===day||gap<0,
  badges:p.badges.map(badgeById).filter(Boolean),badgeTotal:BADGES.length,
  stats:{...p.stats},lastGain:p.lastGain};
}

// Per-character record (local only, same profile key): matches and wins
// in character modes, so balance can be compared from real play.
export function recordCharacterResult(profile,character,won){
 const id=['operator','wren','hush','volt','brick'].includes(character)?character:'operator';
 const next=cleanProfile(profile);
 const row=next.characterStats[id]||{matches:0,wins:0};
 row.matches++;if(won)row.wins++;
 next.characterStats[id]=row;
 return next;
}
export function characterRecordLine(profile){
 const stats=cleanProfile(profile).characterStats;
 return ['operator','wren','hush','volt','brick'].map(id=>{
  const r=stats[id]||{matches:0,wins:0};
  return `${id.toUpperCase()} ${r.wins}W/${r.matches-r.wins}L`;
 }).join(' · ');
}
