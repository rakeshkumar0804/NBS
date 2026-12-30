import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {shouldShowHomeScreenHint,isIosSafari,PAUSE_PANEL_IDS} from '../dist/home-screen-hint.js';

const iphone='Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
const chromeIos=iphone.replace('Version/18.0 Mobile/15E148 Safari/604.1','CriOS/130.0 Mobile/15E148 Safari/604.1');
const android='Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/130.0 Mobile Safari/537.36';
const desktop='Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/18.0 Safari/605.1.15';

test('hint only for touch iOS Safari, not standalone/dismissed/other browsers',()=>{
 assert.equal(shouldShowHomeScreenHint({touch:true,userAgent:iphone}),true);
 assert.equal(shouldShowHomeScreenHint({touch:false,userAgent:iphone}),false,'desktop unchanged');
 assert.equal(shouldShowHomeScreenHint({touch:true,userAgent:iphone,standalone:true}),false);
 assert.equal(shouldShowHomeScreenHint({touch:true,userAgent:iphone,dismissed:true}),false);
 assert.equal(shouldShowHomeScreenHint({touch:true,userAgent:chromeIos}),false);
 assert.equal(shouldShowHomeScreenHint({touch:true,userAgent:android}),false);
 assert.equal(isIosSafari({userAgent:desktop,platform:'MacIntel',maxTouchPoints:0}),false);
 assert.equal(isIosSafari({userAgent:desktop,platform:'MacIntel',maxTouchPoints:5}),true,'iPad desktop UA');
});
test('manifest and apple meta present, hint wired into pause panels',()=>{
 const html=readFileSync(new URL('../dist/index.html',import.meta.url),'utf8');
 const manifest=JSON.parse(readFileSync(new URL('../dist/manifest.webmanifest',import.meta.url),'utf8'));
 assert.equal(manifest.display,'fullscreen');
 assert.equal(manifest.orientation,'landscape');
 assert.ok(manifest.icons.length>=1);
 for(const s of ['rel="manifest"','apple-mobile-web-app-capable','apple-mobile-web-app-status-bar-style','apple-touch-icon'])assert.ok(html.includes(s),s);
 for(const id of PAUSE_PANEL_IDS)assert.ok(html.includes(`id="${id}"`),id);
 const game=readFileSync(new URL('../dist/game.js',import.meta.url),'utf8');
 assert.match(game,/installHomeScreenHint\(\)/);
 const css=readFileSync(new URL('../dist/style.css',import.meta.url),'utf8');
 assert.match(css,/\.home-screen-hint-close\{[^}]*width:44px;height:44px/);
});
test('canvas refits on every viewport signal (Home Screen half-screen bug)',()=>{
 const game=readFileSync(new URL('../dist/game.js',import.meta.url),'utf8');
 const refit=readFileSync(new URL('../dist/refit.js',import.meta.url),'utf8');
 assert.match(game,/function fitCanvas\(\)\{if\(!innerWidth\|\|!innerHeight\)return;camera\.aspect=innerWidth\/innerHeight;camera\.updateProjectionMatrix\(\);applyResolution\(\);renderer\.setSize\(innerWidth,innerHeight\);\}/);
 assert.match(game,/watchRefit\(fitCanvas\);/);
 assert.match(refit,/const refit=\(\)=>\[0,150,500\]\.forEach\(t=>setTimeout\(fit,t\)\);/);
 for(const ev of ['resize','orientationchange','pageshow'])assert.match(refit,new RegExp(`addEventListener\\('${ev}',refit\\)`),ev);
 assert.match(refit,/visualViewport\?\.addEventListener\('resize',refit\)/);
 assert.match(refit,/refit\(\);/,'initial refit on load');
 assert.equal((game.match(/watchRefit\(fitCanvas\)/g)||[]).length,1,'no double refit watcher for canvas');
});
