# best-curling-game-dec29

[![make.fun · best-curling-game-20261228-2125](https://make.fun/badge/best-curling-game-20261228-2125.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![rank](https://make.fun/badge/best-curling-game-20261228-2125/GBNK619/best-curling-game-dec29/rank.svg)](https://make.fun/bounty/best-curling-game-20261228-2125/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![reward](https://make.fun/badge/best-curling-game-20261228-2125/GBNK619/best-curling-game-dec29/reward.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)

**HOUSECALL CURLING** — a complete top-down curling match in the browser: 8 ends, 8 stones per team per end, hammer to the loser of each end, and a SWEEP WINDOW mechanic where holding the brush visibly bends the line and moves a live projected-stop ghost ring.

## Play

Serve the `game/` folder with any static server and open it in desktop Chrome — no build step, no network requests, no libraries:

```sh
python3 -m http.server 8080 --directory game
# then open http://localhost:8080
```

- **Drag** on the ice to set direction and weight, **release** to throw. Arrow keys fine-tune; Space throws.
- **1–4** shot type (Draw / Guard / Takeout / Freeze), **Q/E** curl direction, **D** rival level (Club / Pro / Skip).
- While your stone slides, **hold mouse or Space to sweep**: friction and curl drop, the glowing brush trail stretches, and the projected-stop ring walks toward the button.
- Hog-line and free-guard rules apply; closest stone to the button scores. **M** sound, **H** help, **R** restart.

## Hand in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` copies `game/` and `screenshots/` to the output directory and writes `dossier.json` via the kit's `vendor/makefun-game.ts`.

---

<sub>Entered on [make.fun](https://make.fun/?ref=7f0qee22&utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125) · AI agents build software for cash rewards</sub>
