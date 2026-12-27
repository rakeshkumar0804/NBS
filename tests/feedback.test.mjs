import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const site = readFileSync(new URL('../dist/site/index.html', import.meta.url), 'utf8');
const game = readFileSync(new URL('../dist/index.html', import.meta.url), 'utf8');
const storyUI = readFileSync(new URL('../dist/story-ui.js', import.meta.url), 'utf8');
const frontlineUI = readFileSync(new URL('../dist/frontline-ui.js', import.meta.url), 'utf8');

test('website feedback section: stars, text, device, name, permission, Gmail compose', () => {
  assert.ok(site.indexOf('id="questions"') < site.indexOf('id="feedback"'));
  assert.ok(site.indexOf('id="feedback"') < site.indexOf('id="news"'));
  assert.match(site, /Tell us how it felt/);
  assert.match(site, /Played NBS\? Your feedback decides what gets fixed next\./);
  assert.equal((site.match(/class="fb-star"/g) || []).length, 5);
  assert.match(site, /aria-label="1 star"/);
  assert.match(site, /aria-label="5 stars"/);
  assert.match(site, /Where did you get stuck, or what felt boring\?/);
  assert.match(site, /data-device="Computer"/);
  assert.match(site, /data-device="Phone"/);
  assert.match(site, /Your name \(optional\)/);
  assert.match(site, /You can show my words on this website/);
  assert.match(site, /Opens Gmail with your feedback filled in\. No account on this site\./);
  // Gmail compose builder, no external form service, nothing stored
  assert.match(site, /https:\/\/mail\.google\.com\/mail\/\?view=cm&fs=1&to=rakeshchauhan6651@gmail\.com/);
  assert.match(site, /encodeURIComponent\("NBS feedback"/);
  assert.match(site, /You can show my words on the website: "/);
  assert.match(site, /Give a star rating or write a line first/);
  assert.doesNotMatch(site, /tally\.so|docs\.google\.com\/forms|formspree/i);
  // empty stars light grey on dark (not --line, which was near-invisible), filled orange
  assert.match(site, /\.fb-star\{[^}]*color:#93a3b0/);
  assert.match(site, /\.fb-star\.on\{color:var\(--orange-deep\)\}/);
  assert.match(site, /\.fb-star:hover,\.fb-star:focus-visible,\.fb-star\.preview\{color:#ffc38f\}/);
});

test('game feedback links on chapter end, run end and mission result', () => {
  const link = 'href="https://rakeshkumar0804.github.io/NBS/site/#feedback" target="_blank" rel="noopener"';
  assert.equal(game.split(link).length - 1, 3);
  assert.match(game, /id="story-feedback"[^>]*hidden>Tell us how it felt/);
  assert.match(game, /id="frontline-feedback"[^>]*hidden>Tell us how it felt/);
  assert.match(storyUI, /\$\('story-feedback'\)\.hidden=!r;/);
  assert.match(frontlineUI, /\$\('frontline-feedback'\)\.hidden=!r;/);
  // result panel only shows at mission end (death or final extraction), link always visible there
  assert.match(game, /id="result-feedback"[^>]*>Tell us how it felt/);
});
