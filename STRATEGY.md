# Strategy — best-curling-game-dec29 (HOUSECALL CURLING)

Blind rounds, judged from a contact sheet: the cover screenshot squeezed
to 768×480, three more in a row beneath, plus a short source outline. So
the game is designed backwards from the cover.

## Cover-first design

- One frame must read as a complete curling game at thumbnail size: the
  sheet from above fills the centre, the house is large in the upper
  third, red and yellow stones from both teams are already in play, a
  glowing cyan brush trail curves up the ice, and the left navy rail
  carries END 5/8, the HAMMER holder and the 4–3 score in giant type.
- The differentiator is named on screen: the **SWEEP WINDOW**. While your
  stone slides, holding mouse/Space cuts friction and curl, the brush
  trail brightens and widens, and a live **PROJECTED STOP** ghost ring —
  computed by running the same physics integrator forward — walks across
  the house. The cover catches exactly that moment, mid-draw.
- High contrast throughout: pale ice against dark navy rails, red vs
  yellow stones, no small text that matters. Shot chips (Draw / Guard /
  Takeout / Freeze), curl toggle and weight meter fill the right rail so
  depth is visible, not just claimed.

## The game underneath

- Full match: 8 ends × 8 stones per team, alternating delivery, hammer
  (last stone) to the loser of each end, blank ends keep the hammer,
  per-end scoreboard and win/lose/rematch screen.
- Physics in pixel space: sliding friction, curl that bites harder as the
  stone slows, elastic stone-on-stone collisions with overlap separation,
  spin on the handle. Draws, guards, takeouts and freezes are all real
  deliveries with distinct weights.
- Rules stated in-game (H): hog line (cross fully or removed, unless you
  hit a stone), free-guard zone protection for the first 4 stones (guard
  restored, shooter removed), closest-to-button scoring.
- Rival skip at 3 levels (Club/Pro/Skip): reads who is counting, calls
  takeouts/freezes against your shot stone, guards when counting early,
  draws for a second counter late; aim/weight error shrinks per level.
- Sound is WebAudio oscillators and filtered noise only (release, clack
  scaled by impact, sweep ticks, score jingle, whistle); M mutes.
- Static files under `game/`, zero network requests, zero libraries.
  Source split by job: `config.js` (rink + tuning), `physics.js`
  (slide/curl/collide/project), `ai.js` (rival skip), `render.js`
  (rails/sheet/trail/ghost), `audio.js`, `main.js` (match + rules + input).

## Screenshots

Real headless-Chromium renders of the game itself, seeded to honest
mid-match positions via `?demo=` (cover = sweep window mid-draw in end 5,
then takeout aim, end scoring, title over a dressed house). Never edited
or composited.

Validated locally before submission.
