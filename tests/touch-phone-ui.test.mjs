import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const css=readFileSync(new URL('../dist/style.css',import.meta.url),'utf8');
const html=readFileSync(new URL('../dist/index.html',import.meta.url),'utf8');
const game=readFileSync(new URL('../dist/game.js',import.meta.url),'utf8');
const touchBlock=css.slice(css.indexOf('/* Touch/phone HUD'));
test('phone HUD is compact and clears touch buttons, desktop rules untouched',()=>{
  // Original desktop rules still present verbatim before the touch block.
  assert.ok(css.indexOf('.combat-top{position:absolute;top:24px')<css.indexOf('/* Touch/phone HUD'));
  assert.ok(css.indexOf('.radar-wrap{position:absolute;top:77px;left:28px;width:150px')<css.indexOf('/* Touch/phone HUD'));
  assert.ok(css.indexOf('.ammo-panel{position:absolute;right:28px;bottom:40px')<css.indexOf('/* Touch/phone HUD'));
  // Every layout rule in the touch block is scoped to touch/coarse/portrait.
  for(const line of touchBlock.split('\n')){
    const t=line.trim();
    if(!t||!t.includes('{')||t.startsWith('/*')||t.startsWith('*')||t.startsWith('@media')||t.startsWith('@keyframes')||t==='}')continue;
    assert.match(t,/^(body\.touch-active|\.touch-active|#rotate-overlay)/,`unscoped touch rule: ${t}`);
  }
  assert.match(touchBlock,/body\.touch-active \.radar-wrap\{[^}]*width:78px/);
  assert.match(touchBlock,/body\.touch-active \.ammo-panel\{[^}]*bottom:calc\(178px/);
  assert.match(touchBlock,/body\.touch-active #weapon-slots\{display:none!important\}/);
  assert.match(touchBlock,/env\(safe-area-inset/);
});
test('keyboard hints hidden on touch, USE prompt kept',()=>{
  assert.match(touchBlock,/body\.touch-active #hud kbd\{display:none!important\}/);
  assert.match(touchBlock,/body\.touch-active #interact-key\{display:inline-block!important\}/);
  assert.match(touchBlock,/body\.touch-active \.controls-strip/);
});
test('portrait phones pause behind rotate overlay, landscape resumes',()=>{
  assert.match(html,/id="rotate-overlay"[^>]*>.*Rotate your phone/s);
  assert.match(css,/@media\(pointer:coarse\) and \(orientation:portrait\)\{#rotate-overlay:not\(\[hidden\]\)\{display:flex\}\}/);
  assert.match(game,/portraitPhone=\(\)=>touchEnabled\(\)&&matchMedia\('\(pointer:coarse\)'\)\.matches&&innerHeight>innerWidth/);
  assert.match(game,/if\(portrait&&mode==='play'&&!endAt\)\{rotatePaused=true;pause\(\);\}/);
  assert.match(game,/else if\(!portrait&&rotatePaused\)\{rotatePaused=false;if\(mode!=='play'\)resume\(\);\}/);
  assert.match(game,/touchEnabled\(\)\?6:0/,'wider FOV on touch for enemy visibility');
  assert.match(html,/style\.css\?v=41.9/);
});

test('touch HUD shows only health, ammo+weapon, minimap, one-line objective',()=>{
  for(const sel of ['#weapon-slots','.equipment-panel','.round-chip','.remaining','.run-clock','.assignment-panel','#frontline-hud','#heal-hint','#peek-state'])
    assert.match(touchBlock,new RegExp('body\\.touch-active '+sel.replace(/[.#]/g,'\\$&')+'[,{][^}]*display:none!important'),sel+' hidden on touch');
  // one-line objective: track + pressure line gone, title nowrap ellipsis
  assert.match(touchBlock,/\.objective-track,body\.touch-active \.round-objective>small\{display:none!important\}/);
  assert.match(touchBlock,/\.round-objective h2\{[^}]*white-space:nowrap[^}]*text-overflow:ellipsis/);
  // current weapon name shown with ammo, mode/caliber text hidden
  assert.match(touchBlock,/\.ammo-panel \.stat-label\{display:block/);
  assert.match(touchBlock,/body\.touch-active #weapon-mode,body\.touch-active #ammo-state\{display:none\}/);
  assert.match(html,/id="weapon-name"/);
  // health + minimap still present and compact
  assert.match(touchBlock,/body\.touch-active \.health-panel\{/);
  assert.match(touchBlock,/body\.touch-active \.radar-wrap\{[^}]*width:78px/);
});
test('equipment counts live on touch buttons as badges, incl duel molotov',()=>{
  for(const id of ['touch-heal-count','touch-frag-count','touch-smoke-count','touch-molotov-count'])
    assert.match(html,new RegExp('class="touch-count" id="'+id+'"'),id+' badge in button');
  assert.match(touchBlock,/body\.touch-active \.touch-count\{position:absolute/);
  assert.match(touchBlock,/body\.touch-active \.touch-btn\.empty\{opacity:/);
  // same update path as desktop tiles, so badges can never drift
  assert.match(game,/\['touch-heal','touch-heal-count',p\.medkits\]/);
  assert.match(game,/\['touch-frag','touch-frag-count',p\.frags\]/);
  assert.match(game,/\['touch-smoke','touch-smoke-count',p\.smokes\]/);
  assert.match(game,/\['touch-molotov','touch-molotov-count',p\.molotovs\?\?0\]/);
  assert.match(game,/classList\.toggle\('empty',count<1\)/);
});

test('thumb layout: no overlaps, centre clear, at phone landscape sizes',()=>{
  const ids=['touch-fire','touch-ads','touch-interact','touch-jump','touch-reload','touch-weapon','touch-heal','touch-frag','touch-smoke','touch-molotov','touch-sprint','touch-dash','touch-pause','touch-crouch','touch-gyro','touch-peek-left','touch-peek-right'];
  const geom={};
  for(const id of ids){
    const m=touchBlock.match(new RegExp('body\\.touch-active #'+id+'\\{([^}]*)\\}'));
    assert.ok(m,id+' has explicit touch geometry');
    const d={};for(const part of m[1].split(';')){const[k,v]=part.split(':');if(k&&v)d[k.trim()]=v.trim();}
    const px=k=>{const mm=(d[k]||'').match(/(\d+)px/);return mm?+mm[1]:null;};
    geom[id]={w:px('width'),h:px('height'),right:px('right'),left:px('left'),bottom:px('bottom'),top:px('top')};
    assert.ok(geom[id].w&&geom[id].h,id+' sized');
    assert.match(m[1],/env\(safe-area-inset/,id+' respects safe area');
  }
  // FIRE and AIM are the two largest; everything else is smaller.
  assert.ok(geom['touch-fire'].w>=84&&geom['touch-ads'].w>=68);
  for(const id of ids)if(!['touch-fire','touch-ads'].includes(id))assert.ok(geom[id].w<=54,id+' smaller than FIRE/AIM');
  for(const[W,H]of[[844,390],[740,360],[932,430]])for(const inset of[0,47]){
    const rects={stick:{x:16+inset,y:H-16-106,w:106,h:106}};
    for(const id of ids){const g=geom[id];
      rects[id]={x:g.left!=null?g.left+inset:W-g.right-inset-g.w,
                 y:g.top!=null?g.top:H-g.bottom-g.h,w:g.w,h:g.h};}
    const names=Object.keys(rects);
    for(let i=0;i<names.length;i++)for(let j=i+1;j<names.length;j++){
      const a=rects[names[i]],b=rects[names[j]];
      const overlap=a.x<b.x+b.w&&b.x<a.x+a.w&&a.y<b.y+b.h&&b.y<a.y+a.h;
      assert.ok(!overlap,`${names[i]} overlaps ${names[j]} at ${W}x${H} inset ${inset}`);
    }
    // centre of screen (crosshair zone) clear of every control
    const cx={x:W*0.42,y:H*0.38,w:W*0.16,h:H*0.24};
    for(const n of names){const a=rects[n];
      assert.ok(!(a.x<cx.x+cx.w&&cx.x<a.x+a.w&&a.y<cx.y+cx.h&&cx.y<a.y+a.h),n+' intrudes on centre at '+W+'x'+H+' inset '+inset);}
    // stick bottom-left, FIRE bottom-right
    assert.ok(rects.stick.x<W/3&&rects.stick.y>H/2);
    assert.ok(rects['touch-fire'].x>W*2/3&&rects['touch-fire'].y>H/2);
    assert.ok(rects['touch-ads'].x>W/2&&rects['touch-ads'].y>H/2);
  }
});

test('safe-area audit: 390x844 portrait overlay, toast clears notch at landscape sizes',()=>{
  // rotate overlay padding respects every inset (portrait top/bottom, landscape sides)
  for(const side of ['top','right','bottom','left'])
    assert.match(touchBlock,new RegExp('#rotate-overlay\\{[^}]*env\\(safe-area-inset-'+side+'\\)'),'rotate overlay '+side+' inset');
  // toast max-width subtracts both side insets: at 844/932 with 47px insets the
  // old 92vw left only ~34/37px margin, i.e. under the notch; now >=16px inside safe area
  assert.match(touchBlock,/body\.touch-active #toast\{[^}]*max-width:calc\(100vw - env\(safe-area-inset-left\) - env\(safe-area-inset-right\) - 32px\)/);
  for(const W of [844,932])assert.ok((W-(W-47-47-32))/2>=47+16,'toast inside safe area at '+W);
  // centred HUD (objective/radio) stays inside 47px side insets at both landscape sizes
  for(const W of [844,932]){
    assert.ok((W-Math.min(360,W*0.46))/2>47,'objective inside safe area at '+W);
    assert.ok((W-Math.min(520,W*0.72))/2>47,'radio inside safe area at '+W);
  }
  // viewport-fit=cover is what makes env(safe-area-inset-*) non-zero on iOS
  assert.match(html,/viewport-fit=cover/);
});

test('health sits below minimap, clear of FRAG/SMK and top HUD',()=>{
  assert.match(touchBlock,/body\.touch-active \.health-panel\{left:calc\(8px \+ env\(safe-area-inset-left\)\);top:calc\(90px \+ env\(safe-area-inset-top\)\);bottom:auto;width:122px[^}]*pointer-events:none\}/);
  for(const id of ['touch-frag','touch-smoke','touch-molotov'])
    assert.match(touchBlock,new RegExp('body\\.touch-active #'+id+'\\{[^}]*top:calc\\(143px'),id+' below health');
  // health height ~47px (6+23+8+4+6); minimap 6..84, health 90..137, utility 143..187
  for(const[W,H]of[[844,390],[740,360],[932,430]])for(const inset of[0,47]){
    const health={x:8+inset,y:90,w:122,h:47};
    const rects={
      minimap:{x:8+inset,y:6,w:78,h:78},
      frag:{x:8+inset,y:143,w:44,h:44},smoke:{x:60+inset,y:143,w:44,h:44},molotov:{x:112+inset,y:143,w:44,h:44},
      objective:{x:(W-Math.min(360,W*0.46))/2,y:6,w:Math.min(360,W*0.46),h:30},
      radio:{x:(W-Math.min(520,W*0.72))/2,y:42,w:Math.min(520,W*0.72),h:44},
      stick:{x:16+inset,y:H-122,w:106,h:106},
      crouch:{x:134+inset,y:H-170,w:46,h:46},
      peekLeft:{x:164+inset,y:H-224,w:44,h:46}};
    for(const[n,r]of Object.entries(rects))
      assert.ok(!(health.x<r.x+r.w&&r.x<health.x+health.w&&health.y<r.y+r.h&&r.y<health.y+health.h),
        `health overlaps ${n} at ${W}x${H} inset ${inset}`);
    // utility row clear of stick/crouch/peek too
    for(const u of ['frag','smoke','molotov'])for(const n of ['stick','crouch','peekLeft']){
      const a=rects[u],b=rects[n];
      assert.ok(!(a.x<b.x+b.w&&b.x<a.x+a.w&&a.y<b.y+b.h&&b.y<a.y+a.h),`${u} overlaps ${n} at ${W}x${H} inset ${inset}`);
    }
    assert.ok(health.x+health.w<W*0.42,'health clear of centre at '+W);
  }
});
