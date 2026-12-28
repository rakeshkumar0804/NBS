const MAP_IDS=['district','harbor','quarry','citadel','substation'],DIFFICULTIES=['recruit','standard','veteran'];
export const FRONTLINE_RECORDS_KEY='kinetic-frontline-records-v1';
export const frontlineRecordKey=r=>`${r.map}/${r.difficulty}/${r.daily?r.day:r.wave?'wave':'fresh'}`;
const valid=r=>r&&MAP_IDS.includes(r.map)&&DIFFICULTIES.includes(r.difficulty)&&[r.score,r.seconds,r.kills,r.zones].every(n=>Number.isFinite(n)&&n>=0)&&(!r.daily||/^\d{4}-\d{2}-\d{2}$/.test(r.day));
export function cleanFrontlineRecords(raw){
 const result={version:1,runs:{}};if(raw?.version!==1||!raw.runs)return result;
 for(const [key,r]of Object.entries(raw.runs)){if(!valid(r)||key!==frontlineRecordKey(r))continue;result.runs[key]={map:r.map,difficulty:r.difficulty,daily:!!r.daily,wave:!!r.wave,day:r.day||'',score:Math.floor(r.score),seconds:r.seconds,kills:Math.floor(r.kills),zones:Math.floor(r.zones),attempts:Math.max(1,Math.floor(Number.isFinite(r.attempts)?r.attempts:1))};}
 // Keep at most 14 daily dates. Fresh-run records remain separate and permanent.
 const dates=[...new Set(Object.values(result.runs).filter(r=>r.daily).map(r=>r.day))].sort().reverse().slice(0,14);
 for(const [key,r]of Object.entries(result.runs))if(r.daily&&!dates.includes(r.day))delete result.runs[key];
 return result;
}
export function recordFrontlineRun(raw,run){
 const result=cleanFrontlineRecords(raw);if(!valid(run))return result;
 const key=frontlineRecordKey(run),old=result.runs[key];
 const best=!old||run.score>=old.score?run:old;
 result.runs[key]={map:run.map,difficulty:run.difficulty,daily:!!run.daily,wave:!!run.wave,day:run.day||'',score:Math.floor(best.score),seconds:best.seconds,kills:Math.floor(best.kills),zones:Math.floor(best.zones),attempts:(old?.attempts||0)+1};
 return cleanFrontlineRecords(result);
}
// One shareable line per record: daily runs carry their date and wave runs
// say so, so a pasted scoreboard never mixes modes up.
export const recordModeLabel=r=>r.daily?`daily ${r.day}`:r.wave?'wave defense':'fresh run';
export function formatRecordLine(r,rank,formatTime){
 const zones=r.wave?`${r.zones} waves cleared`:`${r.zones} zones`;
 return `#${rank} ${r.map.toUpperCase()} (${r.difficulty} · ${recordModeLabel(r)}): ${Math.floor(r.score).toLocaleString()} pts | ${formatTime(r.seconds)} | ${r.kills} kills | ${zones} | attempt ${r.attempts||1}`;
}
