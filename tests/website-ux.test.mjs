import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
const site = readFileSync(new URL('../dist/site/index.html', import.meta.url), 'utf8');
test('website UX: mobile play, light logos, data-saver, nav', () => {
  assert.match(site, /id="mobilePlay"/);
  assert.match(site, /media\/emblem-small\.svg/);
  assert.match(site, /media\/logo-small\.svg" alt="" loading="lazy"/);
  assert.doesNotMatch(site, /media\/(emblem|logo)\.png\.png/);
  assert.match(site, /saveData/);
  assert.match(site, /<a href="#modes">Modes<\/a>/);
  assert.ok(statSync(new URL('../dist/site/media/emblem-small.svg', import.meta.url)).size < 60000);
});
test('website UX: tabs, lightbox, fullscreen, real links', () => {
  assert.match(site, /aria-controls", "mapStage"/);
  assert.match(site, /ArrowRight/);
  assert.match(site, /id="lbPrev"/); assert.match(site, /id="lbNext"/);
  assert.match(site, /aria-modal="true"/);
  assert.match(site, /id="clipFs"/); assert.match(site, /id="mapClipFs"/);
  assert.match(site, /Play this map/); assert.doesNotMatch(site, /Scout it in the lobby/);
  assert.match(site, /mode=story/); assert.match(site, /challenge=wave/); assert.match(site, /challenge=daily/);
  assert.match(site, /mode=campaign/); assert.match(site, /map=combat/);
  assert.doesNotMatch(site, /github\.io\/NBS\/" target="_blank"/);
});
test('website UX: weapon stats from real data, controls keys', () => {
  assert.match(site, /damage:160/); assert.match(site, /rpm:923/); assert.match(site, /range:100/);
  assert.match(site, /<kbd>C<\/kbd>/); assert.match(site, /<kbd>Q<\/kbd>/); assert.match(site, /<kbd>R<\/kbd>/); assert.match(site, /<kbd>F<\/kbd>/);
});
test('website UI: two oranges, spacing tokens, one style block, no dead CSS', () => {
  assert.doesNotMatch(site, /--peach|--amber|#ffc294|#e8893c/);
  assert.match(site, /--section-pad:/); assert.match(site, /--head-gap:/);
  assert.equal((site.match(/<style>/g) || []).length, 1);
  assert.doesNotMatch(site, /\.torn|\.logo-box|\.feat-grid|\.studio-grid|\.banner-card|\.story-copy/);
  assert.doesNotMatch(site, /font-weight:(550|650|750|850)/);
  // premium clean typography: normal headings, semibold, no italic/uppercase shouting
  assert.match(site, /body\{[^}]*font-weight:400/);
  assert.match(site, /b,strong\{font-weight:600\}/);
  assert.match(site, /\.btn\{[^}]*font-weight:600;[^}]*text-transform:none;[^}]*border-radius:9px/);
  assert.match(site, /\.kicker\{[^}]*font-weight:600;letter-spacing:\.1em/);
  assert.match(site, /h1,h2,h3\{[^}]*font-style:normal;text-transform:none/);
  assert.match(site, /h2\{[^}]*font-weight:600;[^}]*letter-spacing:-\.02em/);
  assert.doesNotMatch(site, /font-style:italic|font-weight:900|letter-spacing:\.(22|3|58)em/);
  // heading accent <em> must not fall back to browser-default italic
  assert.match(site, /h1 em,h2 em,h3 em\{color:var\(--orange\);font-style:normal;font-family:inherit;font-weight:inherit\}/);
  assert.match(site, /\.hero h1\{font-weight:800/);
  assert.match(site, /\.hero-sub\{font-weight:600;[^}]*text-transform:none/);
  assert.match(site, /\.nav-links a\{[^}]*font-weight:500;[^}]*text-transform:none/);
  assert.match(site, /\.howto-name\{[^}]*font-weight:600;[^}]*text-transform:none/);
  assert.match(site, />Play free<\/a>/); assert.match(site, /Play now — free/);
  assert.match(site, /<h2>Latest news<\/h2>/);
  assert.doesNotMatch(site, />PLAY|>Play Free|>Play Now|Latest News<\/h2>/);
  assert.match(site, /Inter:wght@400;500;600;700;800&family=JetBrains\+Mono:wght@400;600&display=swap/);
  assert.doesNotMatch(site, /Archivo/);
  assert.match(site, /--font:"Inter",system-ui/);
  assert.match(site, /body\{[^}]*font-family:var\(--font\)/);
  assert.match(site, /scrollbar-width:thin/);
  assert.match(site, /\.btn:focus-visible[^}]*outline:2px solid var\(--orange\)/);
});
test('website UI: dark news, framed logo, weapon backdrop, numeral stats', () => {
  assert.doesNotMatch(site, /hero-meta/); assert.match(site, /\.news-card\{[^}]*border-radius:16px/);
  assert.match(site, /\.news-card\{background:var\(--panel\)/);
  assert.match(site, /\.logo img\{[^}]*border-radius:14px/);
  assert.match(site, /\.weapon-art\{[^}]*radial-gradient/);
  assert.match(site, /<b class="word">Free<\/b><span>To play<\/span>/);
  assert.match(site, /<b class="word">No download<\/b><span>In your browser<\/span>/);
  assert.match(site, /<b class="word">No account<\/b><span>Just open and play<\/span>/);
  assert.doesNotMatch(site, /<b>0<\/b>/);
  assert.match(site, /Real fights from District 09, Dry Dock, Redstone and Citadel/);
  assert.match(site, /shot-drydock2\.svg\?v=b801/);
  assert.match(site, /<b>Dry Dock<\/b> · B-8 shotgun/);
  assert.match(site, /<b>District 09<\/b> · K-30 rifle/);
  assert.match(site, /<b>Citadel<\/b> · M-14 marksman/);
  assert.equal((site.match(/chapter-go">Play chapter/g)||[]).length, 1);
  for (const n of ['01','02','03']) assert.match(site, new RegExp('chapter-go">Unlocks after Chapter '+n));
  assert.match(site, /<b class="word">Solo<\/b><span>vs AI<\/span>/);
  assert.doesNotMatch(site, /Player vs AI/);
  assert.match(site, /Aim down sights/);
  assert.doesNotMatch(site, /class="tag"/);
});
test('website UI follow-up: WASD row, one CTA orange, CTA gap, map thumbs, weapon space', () => {
  assert.match(site, /\.key-caps\{display:flex;gap:6px;flex-wrap:nowrap\}/);
  assert.match(site, /\.key-row\{display:grid;grid-template-columns:196px 1fr/);
  assert.match(site, /--cta:#d97c33; --cta-hover:#c96a24/);
  assert.match(site, /\.btn-orange\{background:var\(--cta\)/);
  assert.match(site, /\.btn-orange:hover\{background:var\(--cta-hover\)\}/);
  assert.match(site, /\.nav-links a\.play\{color:#1c1005;background:var\(--cta\)/);
  assert.doesNotMatch(site, /linear-gradient\(180deg,var\(--orange\),var\(--orange-deep\)\)/);
  assert.match(site, /\.cta\{background:#04070b;padding:var\(--section-pad\) 0/);
  assert.match(site, /\.map-tab img\{width:128px/);
  assert.match(site, /\.weapon-art\{[^}]*min-height:260px/);
  assert.match(site, /Math\.max\(200,Math\.min\(260,Math\.round\(w\*\.48\)\)\)/);
});
test('website UI: map tab cards filled, no sparse cluster', () => {
  assert.match(site, /\.map-tab\{[^}]*padding:0;[^}]*align-items:stretch;overflow:hidden/);
  assert.match(site, /\.map-tab img\{width:128px;align-self:stretch;object-fit:cover/);
  assert.match(site, /\.map-tab \.mt-text\{flex:1;[^}]*justify-content:center/);
  assert.match(site, /class="mt-tag">' \+ m\.tags\[0\]/);
  assert.match(site, /\.map-tab \.arr\{flex:none;display:flex;align-items:center/);
  assert.match(site, /\.map-tab\[aria-selected="true"\] \.arr\{background:var\(--cta\)/);
  assert.doesNotMatch(site, /\.map-tab \.arr\{[^}]*opacity:0/);
  assert.match(site, /@media \(max-width:480px\)\{[\s\S]*?\.map-tab img\{width:48px\}/);
});
test('website: how-to-play accordion at controls location, collapsed with + toggle', () => {
  // one merged section at the controls location, both anchors land on it
  assert.match(site, /<section class="controls" id="controls">/);
  assert.match(site, /#how-to-play\{scroll-margin-top:90px\}/);
  // collapsed by default: clean How to play row, + icon, tap to expand
  assert.match(site, /<h2 class="howto-head" id="how-to-play"><button class="howto-toggle" id="howtoToggle" aria-expanded="false" aria-controls="howtoPanel">/);
  assert.match(site, /<span class="howto-name">How to play NBS<\/span><span class="howto-icon"/);
  assert.doesNotMatch(site, /howto-sub/); // reference-clean: no subtitle clutter
  assert.match(site, /<span class="howto-icon" id="howtoIcon" aria-hidden="true">\+<\/span>/);
  assert.match(site, /<div class="howto-panel" id="howtoPanel" role="region" aria-labelledby="howtoToggle" hidden>/);
  assert.match(site, /\.howto-panel\{display:grid;grid-template-rows:0fr;transition:grid-template-rows \.45s ease\}/);
  assert.match(site, /\.howto-panel\.open\{grid-template-rows:1fr\}/);
  // plain listing row: no card box/border/background, plain + icon, hairline divider only
  assert.match(site, /\.howto-toggle\{[^}]*background:none;[^}]*border:none;border-bottom:1px solid var\(--line\);/);
  assert.doesNotMatch(site, /\.howto-toggle\{[^}]*background:var\(--panel\)/);
  assert.doesNotMatch(site, /\.howto-icon\{[^}]*border:/);
  assert.match(site, /\.howto-name\{[^}]*font-size:clamp\(1\.45rem,2\.4vw,1\.75rem\)/);
  // toggle swaps + to × and flips aria-expanded; hash arrival auto-opens
  assert.match(site, /howtoIcon\.textContent = open \? "×" : "\+"/);
  assert.match(site, /setAttribute\("aria-expanded", open \? "true" : "false"\)/);
  assert.match(site, /location\.hash === "#how-to-play" \|\| location\.hash === "#controls"/);
  assert.match(site, /addEventListener\("hashchange", howtoFromHash\)/);
  // all merged content lives inside the panel, exactly once
  const panel = site.slice(site.indexOf('id="howtoPanel"'), site.indexOf('id="news"'));
  for (const inside of ['Keyboard + mouse.', 'ctrl-summary', 'The honest bit about touch',
    'Open the game', 'class="keys reveal"', 'ctrl-meta']) {
    assert.ok(panel.includes(inside), `panel missing ${inside}`);
  }
  assert.equal((site.match(/How to play NBS/g) || []).length, 1);
  assert.match(site, /Keyboard \+ mouse\.<br><em>That's the game\.<\/em>/);
  // unique how-to-play info carried over: summary + meta, no invented release date
  assert.match(site, /free tactical FPS in your browser, solo against AI/);
  assert.match(site, /4-chapter Black Signal story across 4 maps/);
  assert.match(site, /start with Story, Chapter 01 in District 09/);
  assert.match(site, /<span>Platforms<\/span><b>Computer first · basic touch on phone<\/b>/);
  assert.match(site, /<span>Developer<\/span><b>Rakesh Kumar<\/b>/);
  assert.match(site, /<span>Version<\/span><b>0\.28\.1<\/b>/);
  assert.match(site, /<span>Last updated<\/span><b>December 2026<\/b>/);
  assert.doesNotMatch(site, /<span>Released<\/span>/);
  assert.match(site, /"@type":"VideoGame"/);
  // touch honesty card kept
  assert.match(site, /crouch, peek and gyro aim/);assert.doesNotMatch(site,/crouch and peek are keyboard-only/);
  assert.match(site, /Open the game/);
  // all 12 verified keys, one presentation only (keycaps, no table)
  for (const kbd of ['W','A','S','D','Mouse','Click','Right-click','Shift','R','C','Q','E','F','1–7','U','Esc']) {
    assert.ok(site.includes(`<kbd>${kbd}</kbd>`), `missing keycap ${kbd}`);
  }
  assert.doesNotMatch(site, /<table/);
  // placement: merged section between modes and news; nothing how-to after contact
  assert.ok(site.indexOf('id="modes"') < site.indexOf('id="controls"'));
  assert.ok(site.indexOf('id="controls"') < site.indexOf('id="news"'));
  assert.ok(site.indexOf('id="contact"') < site.indexOf('<footer>'));
  assert.ok(!site.slice(site.indexOf('id="contact"')).includes('How to play'));
  // narrow reference column: + sits near the heading, left edge aligned with site column
  assert.match(site, /\.howto-col\{max-width:960px\}/);
  assert.match(site, /<div class="wrap"><div class="howto-col">/);
  assert.doesNotMatch(site, /\.howto-col\{[^}]*margin:0 auto/);
  // Questions FAQ: plain two-column accordion rows, no boxes, honest answers
  assert.match(site, /<div class="faq" id="questions">\s*<h2>Questions<\/h2>/);
  assert.match(site, /\.faq-grid\{display:grid;grid-template-columns:1fr 1fr;/);
  assert.match(site, /@media \(max-width:760px\)\{\.faq-grid\{grid-template-columns:1fr\}\}/);
  assert.match(site, /\.faq-item\{border-bottom:1px solid var\(--line\)\}/);
  assert.doesNotMatch(site, /\.faq-item\{[^}]*background:/);
  assert.doesNotMatch(site, /\.faq-icon\{[^}]*border:/);
  for (const q of ['Is NBS free to play?','Do I need to download NBS?','Can I play NBS on my phone?',
    'Can I play NBS with friends?','Is NBS safe to play?','Who made NBS?',
    'Will my progress be saved?','What computer do I need?','Can I play offline?',
    'I have never played a shooter. Is it hard to start?','How long is the story?',
    'What are characters and Live Grid?','I found a bug. Where do I report it?']) {
    assert.ok(site.includes(q), `missing FAQ ${q}`);
  }
  assert.equal((site.match(/class="faq-q"/g) || []).length, 13);
  assert.equal((site.match(/class="faq-q" aria-expanded="false"/g) || []).length, 13);
  // player-journey order, left-to-right pairs, visible and JSON-LD alike
  const faqOrder = ['Is NBS free to play?','Do I need to download NBS?','Can I play NBS on my phone?',
    'Can I play NBS with friends?','Is NBS safe to play?','Will my progress be saved?',
    'What computer do I need?','Can I play offline?','I have never played a shooter. Is it hard to start?',
    'How long is the story?','Who made NBS?','What are characters and Live Grid?','I found a bug. Where do I report it?'];
  const visible = [...site.matchAll(/class="faq-q"[^>]*><span>([^<]+)<\/span>/g)].map(m => m[1]);
  assert.deepEqual(visible, faqOrder);
  const ld = JSON.parse(site.match(/\{"@context":"https:\/\/schema\.org","@type":"FAQPage".*?\}\n/)[0]);
  assert.deepEqual(ld.mainEntity.map(e => e.name), faqOrder);
  assert.match(site, /\.faq\{margin-top:48px\}/);
  assert.match(site, /\.faq h2\{font-size:clamp\(1\.45rem,2\.4vw,1\.75rem\)/);
  assert.match(site, /\.faq-a\{[^}]*font-size:\.95rem\}/);
  assert.equal((site.match(/Not yet\. NBS is solo against AI right now, but multiplayer with friends is being worked on\./g) || []).length, 2);
  assert.match(site, /progress is saved on your own device, in your browser/);
  assert.match(site, /Rakesh Kumar made NBS as a solo developer/);
  assert.match(site, /"@type":"FAQPage"/);
  // first-time player answers: honest, verified, in visible FAQ and JSON-LD alike
  for (const a of ['saved in the same browser on the same device',
    'browser that supports WebGL', 'you need internet to open the game',
    'practise first in Combat Academy', '4 chapters, one on each of four maps',
    'Mail rakeshchauhan6651@gmail.com']) {
    assert.equal(site.split(a).length - 1, 2, `FAQ answer not in both visible + JSON-LD: ${a}`);
  }
  // FAQ sits under How to play, before news
  assert.ok(site.indexOf('id="howtoPanel"') < site.indexOf('id="questions"'));
  assert.ok(site.indexOf('id="questions"') < site.indexOf('id="news"'));
});
test('website news cards are newest first', () => {
  const dates = [...site.matchAll(/<time>(\d{1,2} \w{3} \d{4}) ·/g)].map(m => Date.parse(m[1]));
  assert.ok(dates.length >= 3);
  assert.deepEqual(dates, [...dates].sort((a, b) => b - a));
});
test('website maps: hidden still/video stays hidden (no black box)', () => {
  // .map-clip img/video{display:block} must not override the hidden attribute,
  // or the Green Hollow still renders as a black box under every map clip
  // (and the clip as one above the still on the Duel tab).
  assert.match(site, /\.map-clip img\[hidden\],\.map-clip video\[hidden\]\{display:none\}/);
  assert.match(site, /<img id="mapStill" alt="" hidden>/);
  assert.match(site, /still\.hidden = false; mapClip\.hidden = true;/);
  assert.match(site, /still\.hidden = true; mapClip\.hidden = false;/);
});

test('website has a skip-to-content link for keyboard users',()=>{
 const site=readFileSync(new URL('../dist/site/index.html',import.meta.url),'utf8');
 assert.match(site,/<a class="skip-link" href="#game">Skip to content<\/a>/);
 assert.match(site,/\.skip-link\{position:absolute;left:-9999px/);
 assert.match(site,/\.skip-link:focus\{left:0\}/);
 assert.ok(site.indexOf('skip-link')<site.indexOf('<header'),'skip link is first focusable element');
});
