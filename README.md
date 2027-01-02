# NBS: Nine Blocks Silent

<p align="center"><img src="dist/site/media/logo.png.png" alt="NBS: Nine Blocks Silent logo" width="180"></p>

A single-player tactical FPS that runs entirely in the browser — custom combat simulation, five battlegrounds plus the Green Hollow duel arena, a four-chapter story campaign, endless modes, and a 1v1 Duel mode against an elite AI. No download, no sign-up.

▶️ [Play the game](https://rakeshkumar0804.github.io/NBS/) · 🌐 [Website](https://rakeshkumar0804.github.io/NBS/site/)

![NBS lobby — Story mode, Chapter 01 on District 09](docs/screenshots/lobby.svg)

*The lobby — Story mode selected, later chapters locked until cleared. Player-facing details live on the [website](https://rakeshkumar0804.github.io/NBS/site/); this README is about how the game is built.*

![District 09 combat with the M-60](docs/screenshots/combat.svg)

*District 09 combat — Chapter 01, M-60 firefight.*

## Tech stack

- **Plain HTML, CSS and JavaScript ES modules** — no framework, no bundler, no build step. `dist/` is the editable source and the deployed site.
- **Three.js** (bundled in `dist/vendor/`) for WebGL 2 rendering.
- **Web Audio API** — all weapon sounds, music and positional audio are synthesized at runtime; no audio files are downloaded.
- **Node.js built-in test runner** for validation; the simulation runs headlessly under Node.
- **GitHub Pages** hosting, deployed from `dist/` (the official website lives in `dist/site/`).

## Architecture

Gameplay rules are separated from browser rendering, so navigation, combat, objectives and progression can be tested without a WebGL context.

| Layer | Main files | Responsibility |
| --- | --- | --- |
| Simulation | `dist/engine.js`, `dist/operations.js`, `dist/combat-feel.js` | Movement, collision, enemy behavior, weapon state, damage, difficulty, mission progression |
| World data | `dist/world.js`, `dist/map-catalog.js`, `dist/world-*.js` | Map geometry, spawns, ramps, supply caches, routes |
| Game modes | `dist/objectives.js`, `dist/story.js`, `dist/frontline.js`, `dist/training.js`, `dist/duel.js`, `dist/characters.js`, `dist/molotov.js`, `dist/live-grid.js` | Objective rules, checkpoints, endless encounters, drills, 1v1 duel rounds/zone/utility AI, characters in Duel and Endless/Daily/Wave — Operator, WREN ping, HUSH silent steps, VOLT shock trap/grid trigger, BRICK frontal shield; Missions and Story keep Operator abilities/HP but show the picked character's model, squad AI draws are capped at two ability enemies alive, Substation Live Grid breakers, electric floor and blackout, Classic mode toggle (Live Grid + abilities off), per-character win/loss records, death-cause reporting, GLB character models on the lobby podium (VOLT 2D artwork until it has a model); in matches WREN, HUSH and BRICK use their GLBs (player TPP and AI) with soldier animations retargeted to their Mixamo rigs and the gun on the right-hand bone; VOLT uses the standard soldier with VOLT gear until it has a model |
| Rendering | `dist/level.js`, `dist/weapons-view.js`, `dist/agents-view.js`, `dist/player-view.js`, `dist/ambience.js` | Procedural environments, animated weapons and opponents, effects, third-person operator whose hands IK-grip the held weapon in every pose |
| Interface | `dist/game.js`, `dist/lobby.js`, `dist/opening.js` | Input, lifecycle, lobby, HUD, menus, local persistence |
| Progression | `dist/progression.js` | XP/levels, cosmetic badges, daily streak/reward, local profile |
| Audio | `dist/audio.js` | Synthesized gun sounds, original lobby/match/combat music (ducked under footsteps), positional effects, cover muffling |
| Performance | `dist/render-budget.js`, `dist/frame-meter.js` | Adaptive resolution, shadow scheduling, mesh batching, frame diagnostics |

## Hard problems, and how they were solved

- **Weapon wall-clipping.** The held weapon used to clip into walls at close range. Retracting it on proximity only masked the problem, so the viewmodel now renders in its own overlay scene after a depth clear — the weapon physically cannot clip into world geometry.
- **ADS zoom magnifying the gun instead of the world.** The aim-down-sights FOV change was applied to the viewmodel camera too. The viewmodel FOV is now fixed, reflex zoom levels (1×/1.5×/2×) apply to the world only, and the M-14 keeps its true 1.5×–8× scope.
- **Slow first load.** The Play button was gated on a 66-file module waterfall plus a late-discovered hero image. The button is now enabled in static HTML with queued clicks and real loading progress, heavy model loading is deferred off the critical path, and duplicate module versions were removed.
- **First-visit onboarding without breaking returning players.** New players land on Story with a START HERE tag; returning players keep their remembered mode. Chapter locking is enforced in the lobby and against direct links, so a shared URL cannot skip the campaign.
- **Consistent world truth.** One map dataset drives rendering, collision, navigation and line-of-sight, so visible cover, traversable ramps and reachable objectives can never disagree. The simulation steps at a bounded 1/120 s regardless of frame rate or shadow quality.

## Run it locally

Serve `dist/` over HTTP (opening `index.html` as a `file://` URL will not work):

```sh
python3 -m http.server 8000 --directory dist
```

Then open http://localhost:8000 — desktop browser with WebGL 2, keyboard and mouse recommended. Touch controls are included (stick, drag-look, FIRE/AIM, crouch, peek, gyro aim and pause buttons).

## Tests

```sh
npm run check
npm test
```

No dependency installation needed. The suite has **600 passing automated tests** plus a source check (module syntax, relative imports, interface IDs, duplicate HTML IDs). Coverage includes weapon cadence and reload interruption, enemy perception and cover behavior, reachable spawns and full campaign progression, story checkpoints, lobby routing, bounded render resources (smoke, fire, shard and projectile effects are pooled and reused; two smokes plus one molotov fire cost 9 draw calls and 70 particles on phone Balanced), and HUD geometry (the marker, banner, radio and toast bands swept across phone sizes; see [docs/hud-layout.md](docs/hud-layout.md)).

Focused traversal checks:

```sh
node scripts/verify-map.mjs quarry --layout-only
node scripts/verify-story.mjs standard
```

## Controls (short version)

WASD move · mouse aim · click fire · right-click ADS · R reload · Shift sprint · Space jump · C crouch · X dash · Q/E peek · 1–7 weapons (7 knife, +13% speed held, Y/middle-mouse quick slash, 55 front / 150 backstab) · H medkit · G smoke · V frag · B molotov (every mode) · P character ability (Duel/Endless) · F interact · M tactical map · T pause/bank (Endless) · U hide HUD (for recording; or open with `?hud=0`). Full controls and custom keybinds are in-game.

## Scope and saves

Single-player versus AI; no online multiplayer. Settings, unlocks, story checkpoints and records are stored in browser local storage and do not sync between devices. An active Endless or Combat Academy run is not restored after reload; Story uses explicit checkpoints.

## Credits and notices

The visible operator is "FREE [Military Soldier] RIGGED" by BAMEN, licensed CC BY 4.0 (provenance in `dist/assets/characters/SOURCES.txt`). Lobby/in-match character models (provenance in `dist/assets/lobby/SOURCES.txt`): WREN is "FREE [Military Soldier Female Warrior] RIGGED" by BAMEN, CC BY 4.0; BRICK is "Modern Army Soldier with +24 pro Animations" by abdlilah ben, CC BY 4.0; HUSH is "Apocalypse: Geared Survivor [Female]" by CatBYTE Studio, CC BY-NC 4.0 — non-commercial only, so that model must be replaced before NBS earns any money. Three.js is bundled with its [MIT license notice](dist/vendor/THREE-LICENSE.txt). The project does not currently include an open-source license for the original game code or assets.

---

Built by Rakesh Kumar · Version 0.28.1 · [Play the game](https://rakeshkumar0804.github.io/NBS/) · [Visit the website](https://rakeshkumar0804.github.io/NBS/site/)
