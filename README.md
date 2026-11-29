# Topple Yard — Physics Sandbox

[![make.fun · best-physics-sandbox-game-20261129-0300](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/abitaceng2221-cmyk/best-physics-sandbox-game-20261129-0300/rank.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/abitaceng2221-cmyk/best-physics-sandbox-game-20261129-0300/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)

An original 2D physics sandbox game built for the make.fun bounty
[Make the best physics sandbox game](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300).

## The game

Build structures from blocks, beams, balls, wheels and ropes in a construction
yard, then watch gravity do its work: towers lean, bridges sag, and wrecking
balls smash crate stacks. Everything runs on a small verlet physics engine
written for this game — no physics library is vendored.

**Modes**

- **Free Play** — pure sandbox. Place anything, drag parts around, bomb it.
- **Tower Challenge** — build a tower that reaches the red line and holds
  still for 3 seconds.
- **Knockdown** — swing the crane's wrecking ball and knock the golden star
  off its perch.
- **Bridge Challenge** — span the gap with beams so the red ball rolls across
  to the green flag.

**Controls:** mouse to place and drag parts; keys 1–5 select parts, B bomb,
E erase, U undo, C clear, Space pause. Best scores are kept in localStorage.

## Play it

Serve `game/` with any static server and open `game/index.html` in a desktop
browser — it plays fully offline:

```sh
cd game && python3 -m http.server 8080
```

## Layout

- `game/` — the game: `index.html` plus `src/` (`physics.js`, `parts.js`,
  `levels.js`, `tools.js`, `audio.js`, `render.js`, `game.js`)
- `screenshots/` — renders of the game taken in a browser
- `main.ts` — copies `game/` and `screenshots/` to `/output` and writes
  `dossier.json` with `buildDossier` from `vendor/makefun-game.ts`
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged

## License

MIT — see [LICENSE](LICENSE).
