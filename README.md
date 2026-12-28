# Conquest of Azeroth

**A tactical boss-battler in the spirit of Pokémon Conquest, starring World of Warcraft raid bosses.**

You are a commander who has learned to bind raid bosses to your banner. Defeat each
realm's master in turn-based grid combat, break their bond, and press them into your
own warband. Every boss has **one element, one signature skill and one weakness** —
learn the cycle and the five realms fall in order.

🎮 **Play online:** <https://conquest-of-azeroth.netlify.app>

![War map](docs/screenshots/map.png)

## Highlights

- **Turn-based squad tactics on a 10×9 grid** — units act in Speed order; each may move
  once and act once per turn (attack, Boss Skill on cooldown, or a champion's one-use skill).
- **A readable six-element cycle** — Fire → Frost → Storm → Iron → Fel → Shadow → Fire.
  Hit the element you beat for +50%; the one that beats you deals −33%.
- **8 bosses you can field** (Patchwerk, Sindragosa, Al'Akir, Ragnaros, The Lich King,
  Illidan, C'Thun, Deathwing) plus three minion types, each with its own stats and
  signature skill — plus-shape blasts, piercing beams, self-centred auras, slows.
- **Hand-drawn portraits for every unit** — 11 original SVG illustrations (one per boss
  and minion), drawn as element-tinted circular tokens on the war map, in the warband
  picker, on the battle board and in the turn order.
- **4 champions** with one-use warband skills (Rally, Bulwark, Windstep, Mend), one per boss.
- **Terrain that matters** — walls block line of sight, lava burns (Fire units heal on it),
  rubble slows you down.
- **5 acts** with hand-built maps, escalating power, and a final "slay Deathwing" objective.
- **Bonding & collection** — victories raise each participating boss's **Link** (+12%, up to
  100%, boosting HP and ATK) and recruit that act's master to your roster.
- **No RNG in combat** — damage previews are exact and shown before you commit.
- **Instant play** — static site, no build step, no accounts; progress saves in your browser.
  Works on desktop and phones.

![Battle](docs/screenshots/battle.png)

## How to play

1. **Pick a warband** of up to 4 bosses and pair each with a champion on the warband screen.
   The screen tells you which elements you own that beat this act's host — and which of
   your bosses the host will hurt.
2. **On your turn**, click a blue tile to move (allies can be passed through, enemies block),
   click an enemy in range to attack, or use the action bar:
   - **Attack** — then click a target (hover first to preview damage).
   - **Boss Skill** — on a 3–4 turn cooldown; pick a tile for line/burst skills, or fire
     immediately for self-centred ones.
   - **Champion Skill** — one use per battle, affects your whole warband.
   - **End Turn** — you can also act first and move after.
3. **Win** by routing every enemy — or on the final act, by slaying Deathwing. If your
   warband falls, the act is lost (nothing is lost but time; your squad selection is kept).
4. **Grow** — each win raises the Link of everyone who fought and unlocks the next act.

**Statuses:** Slowed (−2 Move on the unit's next turn), Shield (absorbs damage until
broken), +30% ATK for 2 turns (Rally), +2 Move for 1 turn (Windstep).

**Controls:** mouse/touch to select and target; `Esc` or right-click cancels targeting;
hover (or tap) any unit to inspect it. The sidebar shows the active unit, the unit you're
inspecting, this round's turn order and the battle log. A full rules refresher lives behind
the **How to play** button.

## Screenshots

| Warband picker | Victory & recruiting | Help |
|---|---|---|
| ![Warband](docs/screenshots/warband.png) | ![Victory](docs/screenshots/victory.png) | ![Help](docs/screenshots/help.png) |

## Run it locally

Requires Node 18+ (or any static file server — the game is plain ES modules).

```bash
npm start          # serves the folder at http://localhost:8080 (no dependencies)
# or: python -m http.server 8080
```

Opening `index.html` directly from disk will not work because browsers block ES modules on
`file://`; the page explains this if you try.

## Tests & tooling

| Command | What it does |
|---|---|
| `npm test` | 37 headless tests over the data, rules engine, AI and portrait set (`node --test`, no dependencies) |
| `npm run balance` | AI-vs-AI report: outcome, length and survivors for every act, plus act-1 lineup sensitivity (`node scripts/balance.mjs <act> --log` for a full battle log) |
| `node scripts/smoke.mjs` | End-to-end smoke test: drives a real Chrome/Edge headlessly via DevTools, plays a full act with real mouse clicks, checks saves/unlocks/deep links/mobile layout, writes screenshots to `.smoke/` |

The smoke test needs Chrome or Edge installed (override the path with `CHROME_PATH`).

## Deployment

Configured for Netlify as a pure static site (`netlify.toml` publishes the repo root, adds
security/cache headers):

```bash
netlify deploy --prod        # or connect the GitHub repo in Netlify; no build command, publish dir "."
```

Any static host works (GitHub Pages, Cloudflare Pages, S3…). The site has no backend and no
build step; `#/map` and `#/squad/<act>` are hash routes, so no rewrite rules are needed.

## Project structure

```
index.html               shell: top bar, screen container, help modal root, fallback message
styles.css               design system + all screen styles (dark parchment/gold theme)
assets/portraits/        11 original SVG boss portraits (ragnaros.svg, lichking.svg, …)
src/
  data.js                elements & cycle, bosses, champions, acts (maps as ASCII), helpers
  rules.js               pure rules engine — turns, movement, LOS, targeting, damage, statuses
  ai.js                  pure AI planner, champion-use policy, simulateBattle()
  save.js                localStorage save, sanitising, victory rewards
  portraits.js           portrait URLs + preload/cache for DOM medallions and canvas tokens
  battleView.js          canvas renderer + pointer mapping (no rules)
  app.js                 hash router, map / warband / battle screens, flow orchestration
  main.js                boot + error fallback
tests/engine.test.mjs    37 tests (data integrity, chart, turns, moves, LOS, skills, AI, previews, portraits)
scripts/smoke.mjs        headless-browser end-to-end playthrough
scripts/balance.mjs      AI-vs-AI balance report
server.mjs               zero-dependency local static server
docs/PLAN.md             full game plan: design, MVP scope, roadmap, risks
docs/screenshots/        captures from the smoke test
netlify.toml             publish config
```

## Plan & roadmap

The MVP (v0.1) is what you see here. The full design document — pillars, systems spec,
deliberate cuts, and the M2/M3/M4 roadmap (more acts, more skill shapes and statuses,
objectives, kingdom facilities, relics, ascension at Link 100, daily challenges, art and
audio) — lives in **[docs/PLAN.md](docs/PLAN.md)**.

## Notes

- **Save data** lives under `conquest-of-azeroth.save.v1` in `localStorage`. *How to play →
  Erase saved progress* resets it.
- **Fan project disclaimer:** this is a free, non-commercial fan-made tribute. World of
  Warcraft and its characters are trademarks of Blizzard Entertainment. No Blizzard art,
  audio or other assets are used: every visual is original — the boss portraits are
  hand-authored SVG illustrations in `assets/portraits/`, and the board, tiles and
  effects are drawn procedurally on a canvas. The game is inspired by the mechanics of
  Pokémon Conquest (a Nintendo / Tecmo Koei game) without reusing any of its code or assets.
