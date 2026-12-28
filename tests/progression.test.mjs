import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {
 PROFILE_KEY,BADGES,REWARDS,addDays,award,badgeById,cleanProfile,dailyRewardXp,
 dayKey,daysBetween,isDayKey,levelForXp,levelProgress,loadProfile,
 profileSummary,saveProfile,titleForLevel,waveMilestoneXp,xpForLevel,xpForNextLevel,
} from '../dist/progression.js';

test('day keys are strict and arithmetic crosses months, years and leap days',()=>{
 assert.equal(isDayKey('2026-12-28'),true);
 assert.equal(isDayKey('2026-02-31'),false,'impossible dates are rejected');
 assert.equal(isDayKey('28-12-2026'),false);
 assert.equal(isDayKey(null),false);
 assert.equal(daysBetween('2026-12-31','2027-01-01'),1);
 assert.equal(daysBetween('2028-02-28','2028-03-01'),2,'leap year');
 assert.equal(daysBetween('2026-03-01','2026-02-28'),-1);
 assert.equal(addDays('2026-12-31',1),'2027-01-01');
 assert.equal(dayKey(new Date(2026,11,28,23,59)),'2026-12-28','local calendar day');
});

test('level curve: rising costs, exact thresholds, cap and titles',()=>{
 assert.equal(xpForLevel(1),0);
 assert.equal(xpForLevel(2),100);
 assert.equal(xpForLevel(3),275);
 assert.equal(xpForNextLevel(1),100);
 assert.equal(xpForNextLevel(2),175);
 assert.ok(xpForNextLevel(10)>xpForNextLevel(5),'each level costs more than the last');
 assert.equal(levelForXp(0),1);
 assert.equal(levelForXp(99),1);
 assert.equal(levelForXp(100),2,'threshold XP levels up exactly');
 assert.equal(levelForXp(274),2);
 assert.equal(levelForXp(275),3);
 assert.deepEqual(
  (({level,into,need,pct,toNext})=>({level,into,need,pct,toNext}))(levelProgress(150)),
  {level:2,into:50,need:175,pct:29,toNext:125});
 const capped=levelProgress(10_000_000);
 assert.equal(capped.level,30);
 assert.equal(capped.pct,100);
 assert.equal(capped.toNext,0);
 assert.equal(titleForLevel(1),'Recruit');
 assert.equal(titleForLevel(5),'Veteran');
 assert.equal(titleForLevel(30),'Nine Blocks Silent');
});

test('daily streak: first visit, consecutive days, same day, missed day',()=>{
 let r=award(null,{type:'dailyVisit'},'2026-12-26');
 assert.equal(r.streak,1);
 assert.equal(r.xpGained,dailyRewardXp(1));
 assert.equal(r.profile.streak.lastDay,'2026-12-26');

 r=award(r.profile,{type:'dailyVisit'},'2026-12-27');
 assert.equal(r.streak,2,'consecutive day extends the streak');
 assert.equal(r.xpGained,dailyRewardXp(2));
 assert.ok(dailyRewardXp(2)>dailyRewardXp(1),'reward grows with the streak');
 assert.equal(dailyRewardXp(30),dailyRewardXp(7),'reward is capped');

 const xpBefore=r.profile.xp;
 r=award(r.profile,{type:'dailyVisit'},'2026-12-27');
 assert.equal(r.xpGained,0,'same-day revisit pays nothing twice');
 assert.equal(r.profile.xp,xpBefore);
 assert.equal(r.streak,2);

 r=award(r.profile,{type:'dailyVisit'},'2026-12-30');
 assert.equal(r.streak,1,'a missed day restarts the streak');
 assert.equal(r.profile.streak.best,2,'best streak is remembered');
 assert.equal(r.xpGained,dailyRewardXp(1));

 const skewed=award(r.profile,{type:'dailyVisit'},'2026-12-29');
 assert.equal(skewed.xpGained,0,'clock moving backwards pays nothing');
 assert.equal(skewed.profile.streak.lastDay,'2026-12-30','and does not rewind the streak');
});

test('summary shows a live streak, at-risk day and a lapsed streak as zero',()=>{
 const {profile}=award(null,{type:'dailyVisit'},'2026-12-28');
 assert.equal(profileSummary(profile,'2026-12-28').streak,1);
 assert.equal(profileSummary(profile,'2026-12-28').dailyClaimed,true);
 const tomorrow=profileSummary(profile,'2026-12-29');
 assert.equal(tomorrow.streak,1);
 assert.equal(tomorrow.streakAtRisk,true);
 assert.equal(tomorrow.dailyClaimed,false);
 assert.equal(profileSummary(profile,'2026-12-31').streak,0,'missed days lapse the display');
});

test('mission and chapter rewards: first-clear bonus is once, replays still pay',()=>{
 const first=award(null,{type:'missionComplete',mapId:'district',index:0,difficulty:'standard',eventId:'run-1'},'2026-12-28');
 assert.equal(first.xpGained,REWARDS.missionBase+REWARDS.missionFirstClear);
 assert.ok(first.newBadges.some(b=>b.id==='first-operation'));

 const replay=award(first.profile,{type:'missionComplete',mapId:'district',index:0,difficulty:'standard',eventId:'run-2'},'2026-12-28');
 assert.equal(replay.xpGained,REWARDS.missionBase,'replay pays base XP, not the first-clear bonus');
 assert.equal(replay.profile.stats.missions,2);

 const veteran=award(replay.profile,{type:'missionComplete',mapId:'district',index:0,difficulty:'veteran',eventId:'run-3'},'2026-12-28');
 assert.ok(veteran.xpGained>REWARDS.missionBase,'veteran pays more, with its own first-clear bonus');

 const chapter=award(null,{type:'chapterComplete',mapId:'district',difficulty:'standard',eventId:'ch-1'},'2026-12-28');
 assert.equal(chapter.xpGained,REWARDS.chapter+REWARDS.chapterFirstClear);
 const chapterReplay=award(chapter.profile,{type:'chapterComplete',mapId:'district',difficulty:'standard',eventId:'ch-2'},'2026-12-28');
 assert.equal(chapterReplay.xpGained,REWARDS.chapter);
 assert.deepEqual(chapterReplay.profile.chaptersCleared,['district'],'chapter recorded once');
});

test('a duplicated completion event pays exactly once',()=>{
 const event={type:'duelComplete',winner:'you',eventId:'duel-42'};
 const first=award(null,event,'2026-12-28');
 assert.equal(first.xpGained,REWARDS.duelWin+REWARDS.duelFirstWin);
 assert.ok(first.newBadges.some(b=>b.id==='first-duel'));
 const again=award(first.profile,event,'2026-12-28');
 assert.equal(again.duplicate,true);
 assert.equal(again.xpGained,0);
 assert.equal(again.profile.xp,first.profile.xp);
 assert.equal(again.profile.stats.duelWins,1,'stats are not double-counted either');

 const loss=award(again.profile,{type:'duelComplete',winner:'ai',eventId:'duel-43'},'2026-12-28');
 assert.equal(loss.xpGained,REWARDS.duelPlayed,'a played duel still earns something');
 assert.equal(loss.profile.stats.duelMatches,2);
});

test('daily challenge bonus pays once per day and needs a genuine run',()=>{
 const run={type:'frontlineComplete',daily:true,day:'2026-12-28',zones:2,kills:12,seconds:300};
 const first=award(null,{...run,eventId:'daily-1'},'2026-12-28');
 assert.ok(first.xpGained>=REWARDS.dailyChallenge);
 assert.equal(first.profile.stats.dailyChallenges,1);
 assert.ok(first.newBadges.some(b=>b.id==='daily-drop'));

 const retry=award(first.profile,{...run,eventId:'daily-2'},'2026-12-28');
 assert.equal(retry.xpGained,first.xpGained-REWARDS.dailyChallenge,
  'same-day retry pays run XP only, never the daily bonus twice');
 assert.equal(retry.profile.stats.dailyChallenges,1);

 const nextDay=award(retry.profile,{...run,day:'2026-12-29',eventId:'daily-3'},'2026-12-29');
 assert.equal(nextDay.xpGained,first.xpGained,'a new day pays the bonus again');

 const instant=award(null,{...run,kills:0,seconds:10,eventId:'daily-4'},'2026-12-28');
 assert.equal(instant.xpGained,0,'banking instantly farms nothing');
 assert.equal(instant.profile.stats.dailyChallenges,0,'and does not burn the daily bonus');
});

test('endless and wave milestones pay at real thresholds only',()=>{
 assert.equal(waveMilestoneXp(4),0);
 assert.ok(waveMilestoneXp(5)>0);
 assert.ok(waveMilestoneXp(10)>waveMilestoneXp(5));
 let r=award(null,{type:'waveClear',wave:5,eventId:'run:wave:5'},'2026-12-28');
 assert.equal(r.xpGained,waveMilestoneXp(5));
 assert.ok(r.newBadges.some(b=>b.id==='wave-5'));
 r=award(r.profile,{type:'waveClear',wave:6,eventId:'run:wave:6'},'2026-12-28');
 assert.equal(r.xpGained,0,'non-milestone waves pay through the run reward instead');
 assert.equal(r.profile.stats.bestWave,6);

 const zone=award(null,{type:'zoneSecured',runZones:3,eventId:'run:zone:3'},'2026-12-28');
 assert.equal(zone.xpGained,REWARDS.zoneSecured+REWARDS.zoneMilestone);
 const waveRun=award(null,{type:'frontlineComplete',wave:true,zones:7,kills:40,seconds:600,eventId:'wave-run'},'2026-12-28');
 assert.ok(waveRun.xpGained>REWARDS.frontlineBase);
 assert.ok(waveRun.xpGained<=REWARDS.runCap,'run XP is capped');
 assert.equal(waveRun.profile.stats.bestWave,7);
});

test('kills batch into XP and badges unlock at their thresholds',()=>{
 const r=award(null,{type:'kills',count:25,headshots:5},'2026-12-28');
 assert.equal(r.xpGained,25*REWARDS.kill+5*REWARDS.headshotBonus);
 assert.ok(r.newBadges.some(b=>b.id==='warm-barrel'));
 assert.equal(award(r.profile,{type:'kills',count:0},'2026-12-28').xpGained,0);
 const capped=award(null,{type:'kills',count:99999,headshots:99999},'2026-12-28');
 assert.equal(capped.profile.stats.kills,500,'a corrupt batch cannot mint unlimited XP');
 assert.equal(badgeById('century').label,'Century');
 assert.equal(new Set(BADGES.map(b=>b.id)).size,BADGES.length,'badge ids are unique');
});

test('level-ups are reported and award never mutates its input',()=>{
 const before=cleanProfile(null);
 const r=award(before,{type:'chapterComplete',mapId:'harbor',difficulty:'veteran',eventId:'ch-x'},'2026-12-28');
 assert.equal(before.xp,0,'input profile untouched');
 assert.equal(r.levelBefore,1);
 assert.ok(r.levelAfter>r.levelBefore);
 assert.equal(r.leveledUp,true);
 assert.equal(r.title,titleForLevel(r.levelAfter));
});

test('corrupt or foreign saves clean to a safe profile under the new key only',()=>{
 assert.equal(PROFILE_KEY,'kinetic-profile-v1');
 assert.deepEqual(cleanProfile(null),cleanProfile('nonsense'));
 assert.deepEqual(cleanProfile({version:2,xp:999}),cleanProfile(null));
 const cleaned=cleanProfile({version:1,xp:-50,badges:['century','made-up','century'],
  claimed:{'first:duel-win':'2026-12-28','bad key!':'2026-12-28'},
  streak:{count:3,best:1,lastDay:'not-a-day'},stats:{kills:'12',duelWins:-2}});
 assert.equal(cleaned.xp,0);
 assert.deepEqual(cleaned.badges,['century']);
 assert.deepEqual(Object.keys(cleaned.claimed),['first:duel-win']);
 assert.equal(cleaned.streak.best,3,'best is at least the current count');
 assert.equal(cleaned.streak.lastDay,null);
 assert.equal(cleaned.stats.kills,12);
 assert.equal(cleaned.stats.duelWins,0);

 const store=new Map([['kinetic-black-signal-v1','{"keep":true}']]);
 const storage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)};
 const {profile}=award(loadProfile(storage),{type:'dailyVisit'},'2026-12-28');
 assert.equal(saveProfile(storage,profile),true);
 assert.equal(loadProfile(storage).xp,profile.xp,'round-trips through storage');
 assert.equal(store.get('kinetic-black-signal-v1'),'{"keep":true}','existing saves untouched');
 assert.equal(saveProfile({setItem(){throw new Error('full');}},profile),false,'storage failure is reported, not thrown');
});

test('game hooks award XP at real completions and the lobby shows the profile',()=>{
 const game=readFileSync(new URL('../dist/game.js',import.meta.url),'utf8');
 assert.match(game,/from '\.\/progression\.js\?v=38\.8'/);
 for(const hook of ['dailyVisit','missionComplete','chapterComplete','duelComplete','frontlineComplete','waveClear','zoneSecured','kills'])
  assert.match(game,new RegExp(`type:'${hook}'`),`game awards ${hook}`);
 assert.match(game,/FRESH_SIM/,'fresh simulation stays write-free');
 const lobby=readFileSync(new URL('../dist/lobby.js',import.meta.url),'utf8');
 assert.match(lobby,/profileSummary/);
 assert.match(lobby,/lobby-profile/);
 const css=readFileSync(new URL('../dist/lobby.css',import.meta.url),'utf8');
 assert.match(css,/\.lobby-profile\{/);
 assert.match(css,/@media\(max-width:560px\)\{\.lobby-profile/,'profile wraps on phones instead of overlapping');
});
