# NBS on itch.io — page kit

Everything needed to publish NBS on itch.io, kept in the repo so the page
copy stays honest and in sync with the game. Nothing here is live until
Rakesh creates the page himself.

## How to publish (HTML5 embed)

NBS is a static site (`dist/`), so itch.io can host it directly:

1. Zip the **contents** of `dist/` (so `index.html` is at the zip root,
   not inside a `dist/` folder). Do not include `dist/site/` marketing
   pages in the game zip if size matters; the game itself does not need
   them, but feedback links point at the website, so keep them reachable.
2. On itch.io: **Create new project → Kind of project: HTML**.
3. Upload the zip and tick **"This file will be played in the browser"**.
4. Embed options: **Embed in page**, viewport **1280 × 720** (the game
   scales to the frame), **Fullscreen button: on**, **Mobile friendly:
   on** (touch controls exist; landscape is required on phones).
5. Set pricing to **Free** (or "No payments") — the game has nothing to
   buy, and the website says so.

## Page copy (paste-ready)

**Title:** NBS: Nine Blocks Silent

**Short description (tagline):**
A free tactical FPS in your browser — 4-chapter story, 5 maps, 6 weapons,
solo vs AI. No download.

**Description:**

> Nine blocks went silent at 04:17. Shoot loud.
>
> NBS: Nine Blocks Silent is a single-player tactical first-person
> shooter that runs entirely in your browser. Fight through the
> 4-chapter Black Signal story (District 09, Dry Dock, Redstone Quarry,
> The Citadel), then keep going in Endless Frontline, Wave Defense, the
> Daily Challenge, 40 missions, a 1v1 Duel against an elite AI, Combat
> Academy and the Target Range.
>
> - 5 battlefields + the Green Hollow duel arena
> - 6 weapons with distinct handling, ADS and recoil
> - Enemies that hear footsteps, use cover and call out your position
> - XP, levels, badges and a daily streak, saved on your device
> - Keyboard + mouse first; basic touch controls on phone/tablet
>
> Solo against AI — no online multiplayer yet. Progress saves in the
> same browser on the same device. Best played fullscreen on a computer.

**Genre:** Shooter · **Tags:** fps, tactical, browser, singleplayer,
story, webgl, free · **Platforms:** HTML5 (browser)

## Assets already in this repo

| itch.io slot | File |
| --- | --- |
| Cover image (630 × 500) | Export from `dist/site/media/shot-lobby.svg` or use a fresh lobby screenshot; keep the skull emblem clear of the edges |
| Screenshots | `docs/screenshots/combat.svg`, `dist/site/media/shot-*.svg` (district, drydock, redstone, citadel, lobby) |
| Icon / favicon | `dist/favicon.svg` (skull emblem) |
| Social preview | The website's 1200 × 630 preview image |

Screenshots must show the current build. If a shot still shows old HUD
labels (e.g. the Dry Dock clip's KNT tag), re-record before uploading —
do not publish stale media as current gameplay.

## Honest-claims checklist (before pressing Publish)

- [ ] No multiplayer claim: solo vs AI, multiplayer only as "being worked on"
- [ ] No offline claim: the game loads in the browser, internet required
- [ ] Touch described as basic; keyboard + mouse is the real fight
- [ ] Saves described as same-browser, same-device
- [ ] Links point at https://rakeshkumar0804.github.io/NBS/ and /site/
