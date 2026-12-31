# HUD layout rules

The HUD is the part of NBS players judge first on a phone, and the part
most likely to regress when a new banner, toast or marker is added. These
are the invariants the layout code and tests enforce.

## Touch (landscape phone)

- The centre of the screen stays clear: stick bottom-left, FIRE/AIM
  bottom-right, everything else around the edges.
- Top centre is a stack of separate bands that must never overlap:
  objective heading (top ~6px), story radio (top 42px, two lines max),
  round-start countdown banner (top 84px), toast (top 140px, below the
  banner band).
- A radio line that arrives during the round-start countdown is
  deferred, not dropped: `story-ui.js` hides it while the banner is up
  and extends its display window so it appears after the countdown.
- The daily-reward toast uses the toast band, so it cannot cover the
  countdown title or the radio line at round start.
- Health sits under the minimap (top-left), ammo above the right thumb
  cluster; the weapon name (for example K-30) is part of the ammo panel.

## Objective marker

- `dist/waypoint-clamp.js` keeps the objective/zone marker out of every
  HUD exclusion rectangle for the layout (minimap/health, stick/peek,
  objective/radio/banner, pause/gyro, ammo/buttons on touch; radar,
  health, combat-top, run clock, ammo/weapons on desktop).
- The marker's half extents used by the clamp must cover the rendered
  marker: glyph, distance pill and kind label. Under-measuring them is
  what let the INTEL marker touch the K-30 ammo label.
- A non-finite projection parks the marker at screen centre instead of
  scoring edge candidates with NaN distances.

## Before changing HUD geometry

1. Update the exclusion rectangles in `waypoint-clamp.js` if a panel
   moves or grows.
2. Run the geometry tests: `tests/touch-zone-marker.test.mjs`,
   `tests/touch-round-start.test.mjs`, `tests/touch-radio.test.mjs` and
   `tests/touch-phone-ui.test.mjs` sweep phone sizes (844x390, 740x360,
   932x430 and more) and assert no overlap.
3. Bump the cache version on every changed asset, and check the result
   on a real phone: tests prove geometry, not feel.
