import {test} from 'node:test';
import assert from 'node:assert/strict';
import {formatRecordLine,recordModeLabel} from '../dist/frontline-records.js';
const fmt=s=>`${Math.floor(s/60)}:${String(Math.floor(s%60)).padStart(2,'0')}`;
test('Shared scoreboard lines name mode, daily date, zones/waves and attempts',()=>{
 const daily={map:'district',difficulty:'standard',daily:true,wave:false,day:'2026-12-29',score:1234.9,seconds:125,kills:9,zones:2,attempts:3};
 assert.equal(recordModeLabel(daily),'daily 2026-12-29');
 assert.equal(formatRecordLine(daily,1,fmt),'#1 DISTRICT (standard · daily 2026-12-29): 1,234 pts | 2:05 | 9 kills | 2 zones | attempt 3');
 const wave={...daily,daily:false,wave:true,day:'',zones:7};
 assert.match(formatRecordLine(wave,2,fmt),/wave defense.*7 waves cleared/);
 assert.match(formatRecordLine({...daily,daily:false,day:''},3,fmt),/fresh run/);
});
