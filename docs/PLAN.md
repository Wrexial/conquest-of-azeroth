# Conquest of Azeroth — Game Plan

> A tactical, grid-based boss-battler in the spirit of **Pokémon Conquest**, where the
> "creatures" you bond with are **World of Warcraft raid bosses** and the people who
> command them are your champions.

This document is the plan the MVP was built from: the design pillars, the full
target design, what shipped in v0.1, and the roadmap beyond it.

---

## 1. The one-line pitch

You are a commander who has learned to bind raid bosses to your banner. Travel across
five shattered realms, defeat each realm's master in turn-based grid combat, break
their bond, and press them into your own warband. Every boss has **one element, one
signature skill and one weakness** — learn the cycle and the realms fall in order.

## 2. Why this mashup works

Pokémon Conquest's core loop is *small squad tactics + collection + type matchups +
bonding*. WoW raid bosses already are:

- **Iconic, readable archetypes** — Ragnaros is obviously Fire, Sindragosa is obviously
  Frost, C'Thun is obviously Shadow. No explanation needed.
- **Built around signature mechanics** — every boss has a raid mechanic that maps
  naturally to a tactical skill (Sulfuras Smash = AoE nuke, Frost Breath = line + slow,
  Eye Beam = piercing beam, Remorseless Winter = aura slow).
- **Escalating encounters** — raid tiers give a natural campaign of acts with a
  big bad per act, and defeating them to recruit them is exactly Conquest's "defeat
  the warlord, take their Pokémon" loop.

**Design pillars**

1. **Readable at a glance** — one element per boss, one skill per boss, one champion
   skill. A new player should understand the board in under a minute.
2. **Every turn is a small puzzle** — move + act, cooldowns, positioning, splash
   shapes, line of sight, terrain. Depth comes from combinations, not from menus.
3. **Matchups you can learn** — a six-element cycle where each element beats exactly
   one and loses to exactly one. No hidden stats.
4. **Short, decisive fights** — battles run 4–8 rounds; a campaign act takes 2–4 minutes.
5. **Zero friction** — pure static website, no build step, no install, saves in the
   browser, works on phones.

## 3. Conquest → Azeroth mapping

| Pokémon Conquest | Conquest of Azeroth |
|---|---|
| Warlord (warrior) | **Champion** — carries one one-use battle skill |
| Pokémon partner | **Boss** — stats, element, move/range, signature Boss Skill |
| Link (bond %) | **Link** — +12% per victory, up to 100%; boosts HP and ATK (up to +40%) |
| 17 kingdoms | **5 Acts** in the MVP (designed for 8–10 later) |
| Elemental type chart | **6-element cycle** (Fire → Frost → Storm → Iron → Fel → Shadow → Fire) |
| Kingdom facilities / upgrades | *Post-MVP* (see roadmap) |
| Recruiting defeated warriors | **Defeated act masters join your roster** |

---

## 4. Core design

### 4.1 Battlefield & turn structure

- **10 × 9 tile grid**, 4-directional movement. Tiles: floor, **wall** (blocks movement
  and line of sight), **lava** (costs 2 movement; 5 damage at end of turn, unless Fire,
  which heals 3), **rubble** (costs 2 movement).
- **Initiative:** every alive unit acts once per round in descending **Speed** order
  (players win ties). Dead units are skipped, rounds continue until a side wins.
- **On its turn a unit may move once and act once, in either order.** Acting options:
  - **Basic attack** — range as printed, needs line of sight if range > 1.
  - **Boss Skill** — signature ability on a 3–4 turn cooldown, with one of four shapes:
    `single`, `burst` (plus-shaped area), `self` (centred on the caster), `line` (piercing ray).
  - **Champion Skill** — one use per battle, affects the whole warband (`Rally`, `Bulwark`,
    `Windstep`, `Mend`).
- **Enemies block movement; allies can be moved through but not stood on.**
- **No RNG in combat** — every number is deterministic and previewed before you commit.

### 4.7 Portraits & visual identity (added in v0.2)

Every unit is represented by an **original SVG portrait** (`assets/portraits/<boss>.svg`,
11 files, `viewBox="0 0 100 100"`, element-tinted background, `aria-label` with the boss
name). The style is a consistent "painted medallion": bold outlines, flat tonal shading,
glowing eyes, and a signature feature per boss (Ragnaros's flame beard and crown,
Sindragosa's horned skull, Al'Akir's cloud turban, Patchwerk's stitches, the Lich King's
helm, Illidan's blindfold and horns, C'Thun's great eye, Deathwing's molten jaws, the
Flamewaker's burning hood, the Cultist's void face, the Ghoul's maw).

- **In the DOM**, portraits sit inside `.medallion` tokens at four sizes (28 / 36 / 46 / 58 px)
  surrounded by a ring tinted with the boss's element colour, with an inner bezel and
  gloss overlay. They appear on the war map, the warband picker, the enemy host list,
  the active/inspect cards, the turn-order queue, the warband summary and the victory screen.
- **On the canvas**, the portrait is drawn clipped to a circle (r ≈ 19 px of the 64 px tile)
  inside an element-coloured rim, a dark bezel and the blue/red team ring, with the element
  badge on top. While an image is still loading (or if it fails) the token falls back to a
  dark disc with the boss's initial.
- `src/portraits.js` is the single registry: `portraitUrl()` for markup, `portraitImage()`
  for cached `HTMLImageElement`s used by canvas `drawImage`, and `preloadPortraits()` at boot.
- All art is original and vector: tiny payloads, crisp at any DPI, no Blizzard assets.

### 4.2 Elements (the cycle)

```
Fire → Frost → Storm → Iron → Fel → Shadow → Fire
```

- Attacking the element you beat: **+50%** damage. Attacking the one that beats you: **−33%**.
- Each act is built so its enemies are answered by a boss you either start with or
  won in an earlier act:

| Act | Enemies | Answer you own | What it teaches |
|---|---|---|---|
| 1. The Molten Core | Ragnaros + 2 Flamewakers (Fire) | neutral (Iron/Storm) | basics, lava, walls of fire |
| 2. Icecrown Citadel | Lich King (Frost) + Ghouls (Iron) + Cultist (Shadow) | **Ragnaros (Fire)** beats Frost, Al'Akir (Storm) beats Iron | type advantage from a fresh recruit |
| 3. The Black Temple | Illidan (Fel) + Cultists (Shadow) + Ghoul | **Patchwerk (Iron)** beats Fel | tanks shut down assassins |
| 4. Ahn'Qiraj | C'Thun (Shadow) + Cultists + Ghouls | **Illidan (Fel)** beats Shadow | fast melee vs ranged casters |
| 5. The Dragon Soul | Deathwing (Fire, boss) + Flamewakers + Ghoul | **C'Thun (Shadow)** beats Fire | use the last recruit; objective is to slay the boss only |

### 4.3 The roster

**Player-start bosses**

| Boss | Element | HP | ATK | DEF | SPD | MV | RNG | Boss Skill (CD) |
|---|---|---|---|---|---|---|---|---|
| Patchwerk | Iron | 64 | 13 | 15 | 5 | 2 | 1 | Hateful Cleave (3) — 150% in a plus around self |
| Sindragosa | Frost | 42 | 15 | 8 | 10 | 3 | 2 | Frost Breath (3) — line 3, 140%, applies Slow |
| Al'Akir | Storm | 36 | 15 | 6 | 15 | 5 | 2 | Wind Shear (3) — line 3, 130%, applies Slow |

**Recruited bosses**

| Boss | Element | HP | ATK | DEF | SPD | MV | RNG | Boss Skill (CD) |
|---|---|---|---|---|---|---|---|---|
| Ragnaros | Fire | 46 | 17 | 9 | 9 | 3 | 1 | Sulfuras Smash (3) — plus-shape within 2, 180% |
| The Lich King | Frost | 58 | 16 | 14 | 8 | 2 | 1 | Remorseless Winter (4) — radius 2 around self, 125%, Slow |
| Illidan | Fel | 42 | 16 | 9 | 14 | 4 | 1 | Shear (3) — adjacent, 220% |
| C'Thun | Shadow | 38 | 18 | 7 | 8 | 2 | 3 | Eye Beam (3) — line 5, 160% |
| Deathwing | Fire | 80 | 20 | 16 | 7 | 2 | 3 | Cataclysm (4) — plus-shape within 3, 210% |

**Lesser bosses (enemy-only):** Flamewaker (Fire, ranged caster), Cultist (Shadow, ranged),
Ghoul (Iron, fast melee).

**Champions** (assigned per battle, one boss each): Kaelen *Rally* (+30% ATK, 2 turns),
Brenna *Bulwark* (10-point shield), Sable *Windstep* (+2 Move, 1 turn), Oren *Mend*
(heal 10). `SQUAD_CAP = 4` for the MVP; every boss may fight in every act.

### 4.4 Formulas

- **Damage** = `round(ATK × power × elementMult × (1 − DEF / (DEF + 40)))`, minimum 1.
- **Link**: effective HP/ATK = `round(base × (1 + link/100 × 0.4))` (player units only).
- **Enemy scaling**: act `scale` multiplies enemy HP and ATK (Act 1 = 0.85, then
  1.0 → 1.05 → 1.1 → 1.15).
- **Statuses**: `Slow` (−2 Move for the unit's next turn), `Shield` (absorbs damage
  until broken), `+ATK` (Rally, 2 of the unit's turns), `Haste` (+Move, 1 turn).
  Durations tick down at the end of the affected unit's own turn; boss cooldowns tick
  at the start of the unit's own turn.

### 4.5 AI

A deterministic, utility-based planner (`src/ai.js`). For each of the unit's legal
tiles and actions it scores expected damage (capped at the target's remaining HP,
bonus for kills and bosses, bonus for applying Slow), minus a threat penalty for
ending the turn in reach of enemies, minus terrain costs. If no attack is available it
advances along a BFS distance field toward the objective (all enemies, or just the
stage boss on assassinate acts) — progress beats safety there so units never freeze
at a lava moat or on the edge of enemy range. Tie-breaks are fixed, so battles are
reproducible and testable.

### 4.6 Progression

- **Acts** unlock in order. Winning an act: marks it cleared, grants **+12% Link** to
  every boss that fought, and **recruits the act master** (at Link 10%).
- **Save**: `localStorage` key `conquest-of-azeroth.save.v1` — roster with Link
  values, cleared acts, help-seen flag. Corrupt saves fall back to a fresh profile.
- **Defeat** costs nothing but time: the warband selection is kept for a quick retry.

---

## 5. MVP scope (v0.1 — shipped)

**In**
- 5 acts with hand-built maps, distinct enemy compositions, escalating power and two
  objective types (rout, assassinate).
- 8 player-usable bosses + 3 minion bosses, 4 champions, 4 Boss Skill shapes, 4
  champion skills, 2 statuses, 3 terrain types.
- Full turn engine: initiative, move+act in either order, LOS, cooldowns, shields,
  hazards, deterministic damage previews, victory/defeat detection, 80-round draw guard.
- Deterministic AI with a two-phase planner; enemy turns animated step by step.
- War map, warband picker (boss + champion, unique champions), battle screen with
  canvas board, targeting overlays, AoE preview, damage floaties, hover inspection,
  turn-order queue and battle log, victory/defeat overlays with rewards.
- **Original SVG portraits for all 11 units**, used in every medallion across the UI and
  as clipped circular tokens on the battle canvas (with an initial-letter fallback).
- Link progression, recruiting, localStorage save/reset, deep links (`#/squad/<act>`).
- Help modal with the element table, terrain, statuses and controls.
- Responsive layout down to phone widths; reduced-motion respected on the backdrop.
- 37 engine/AI/portrait tests (`node --test`), a balance report script, and a headless-Chrome
  smoke test that plays a whole battle through real mouse input and verifies every portrait loads.

**Deliberately cut from v0.1** (see roadmap)
- Kingdom/facility management, shops, items, boss "evolution".
- Recruiting generic enemies mid-battle, overworld travel, story/dialogue.
- More than 5 acts, more skill shapes, enemy champions, undo, difficulty select.
- Audio, animated sprites and per-region tile art (v0.1/v0.2 use original SVG boss portraits + procedural canvas terrain).

**Explicit non-goals for v0.1**
- Multiplayer, accounts, server-side saves, analytics, monetisation.

---

## 6. Technical architecture

No frameworks, no bundler, no dependencies. ES modules run by the browser directly.

```
index.html          static shell: top bar, #screen, #modal, fallback message
styles.css          design system + all screen styles (incl. .medallion portrait tokens)
assets/portraits/   11 original SVG boss portraits, one per unit
src/
  data.js           pure data: elements, bosses, champions, stages, helpers
  rules.js          pure rules engine: battle creation, turns, movement, LOS,
                    targeting, damage, statuses, actions, previews, end conditions
  ai.js             pure AI planner + simulateBattle + champion-use policy
  save.js           localStorage load/sanitise/persist, victory rewards, queries
  portraits.js      portrait URLs, preload + cache for DOM and canvas
  battleView.js     canvas renderer + pointer input mapping (no rules)
  app.js            hash router, screens (map / picker / battle), DOM refresh,
                    battle flow orchestration, timers and teardown
  main.js           boot + error fallback
tests/engine.test.mjs   37 node:test cases over data, rules, AI and portraits
scripts/smoke.mjs       headless-Chrome end-to-end playthrough with screenshots
scripts/balance.mjs     AI-vs-AI campaign + sensitivity report
server.mjs              zero-dependency local static server (`npm start`)
netlify.toml            publish = "." + security/cache headers
```

**Why this shape**

- The rules engine is pure and deterministic → every mechanic is unit-testable
  headlessly and the AI can drive both sides in tests.
- The UI keeps a single mutable `app` object; the canvas view reads state every frame
  and reports clicks; battle flow lives in `app.js` as small timer-driven steps.
- No build step means instant deploys to Netlify/GitHub Pages and trivial contribution.

**Verification**

| Command | What it does |
|---|---|
| `npm test` | 37 tests: types, turns, movement, LOS, skills, champions, lava, win conditions, AI, previews, portrait set |
| `npm run balance` | Plays AI-vs-AI across the campaign, reports results, rounds, survivors and act-1 squad sensitivity |
| `node scripts/smoke.mjs` | Launches Chrome headless, plays a full act through real clicks, checks save, unlocks, deep links, mobile viewport; writes `.smoke/*.png` |

---

## 7. Roadmap

### M2 — Tactical depth (next)
*Goal: make each battle a richer puzzle without adding menus.*

- **More bosses and 8–10 acts**, including a Storm/Iron-themed arc so every element
  gets an act where it shines, and a two-boss finale.
- **More skill shapes**: cone, cross/line variants, pull/push (knockback), drain
  (damage + self-heal), cleanse/dispel, stances, summons (e.g. totems, ghouls).
- **More statuses**: Burn (damage over time), Root (can't move), Taunt (must target),
  Silence (no skills), Vulnerable (+damage taken). Show durations on the unit card.
- **Enemy champions**: elite enemies carry champion skills so the player must respect
  auras; adds variety without new bosses.
- **Objective variety**: survive N rounds, protect an ally, capture two runes, escape
  through a gate, waves/reinforcements.
- **Battlefield variety**: high ground (+/− damage & LOS), water, brambles, destructible
  walls, act-specific mechanics (lava floods, frost zones, madness whispers).
- **Quality-of-life**: undo last move before acting, damage-range previews on hover,
  keyboard controls, "enemy intent" highlights, speed-up toggle for AI turns.

### M3 — Campaign & collection
*Goal: give the loop between battles weight.*

- **Kingdom management**: each act unlocks a realm with one building slot — Forge
  (+ATK training), Bastion (+HP), Shrine (+Link gain), Market (relics/items).
- **Relics**: equippable one-per-boss items that add a passive or modify a skill.
- **Ascension**: a boss at Link 100 can take a harder "Heroic" variant — new medallion,
  +skill effect, visual upgrade (the Conquest "evolution" beat).
- **Mid-battle recruiting**: optional side objective to recruit a lesser boss.
- **Story beats**: short dialogue vignettes before/after each act, boss codex.
- **Meta modes**: daily seeded challenge (fixed squad, fixed map, highest survival),
  endless gauntlet, New Game+ with enemy affixes.
- **Multiple save slots** and save export/import as text.

### M4 — Feel & launch
- Portrait upgrades: alternate "ascended" portraits for Link-100 bosses, idle/blink
  animation, larger full-body art in the picker; per-region tile art; hit/impact
  animations and particle bursts; ambient audio and a small music loop (mute by default,
  respects `prefers-reduced-motion`).
- Accessibility pass: full keyboard play, colour-blind-safe element symbols (already
  shape-coded), screen-reader labels for unit cards, adjustable animation speed.
- PWA (installable + offline) and a share card for victory screens.
- Analytics only if desired (privacy-friendly, opt-in), error reporting, CSP headers.
- **Legal/IP pass** before any wider promotion: this is a fan project using Blizzard's
  names; options are (a) keep it free, non-commercial and clearly labelled as a fan
  tribute, (b) rename and re-art everything for a commercial release.

---

## 8. Balance approach & known limitations

- **Balance harness**: `npm run balance` plays the campaign with the AI controlling
  both sides. The AI player is a *rush* player — it sends its fastest unit forward
  first — so it underestimates human performance but reliably flags unwinnable acts
  and stalemates. Act 1 was lowered from 100% to 85% enemy power after the AI player
  lost 10 of 16 test lineups; at 85% it wins 15 of 16. Act 5 is intentionally hard at
  115% (the AI player splits roughly 50/50 without Link levels and wins consistently
  with the Link levels a player naturally accumulates by then).
- **Known limitations of v0.1**: no undo; no sound; the AI does not use champion
  skills (enemies have no champions); line-of-sight sampling can be blocked by walls
  that only clip a corner of a diagonal beam (rare and consistent); the map is
  fixed 10×9; battles in progress are not saved across a refresh; only one save slot.
- **Stalemate guard**: if both sides somehow avoid each other for 80 rounds the battle
  is declared a draw and treated as a defeat. The AI's path-field approach makes this
  practically unreachable (covered by tests).

## 9. Risks & mitigations

| Risk | Mitigation |
|---|---|
| IP / fan-project takedown or confusion | Clear fan-tribute disclaimer, no Blizzard art/audio assets, no monetisation; rename plan ready if it ever goes commercial |
| Scope creep (Conquest is huge) | Strict MVP cut, act-by-act content pipeline, rules engine decoupled from content data |
| Tactical stalemates / passive AI | Pure distance-field approach + aggression scoring, AI-vs-AI termination test per act, 80-round draw guard |
| Balance regressions | Deterministic sim harness + unit tests on formulas; act power `scale` is a single knob |
| Mobile playability | Canvas scales by CSS, sidebar collapses under the board, hit targets are whole tiles (≥ 36 px), smoke test captures a phone viewport |
| Browser-storage loss | All state derivable from one versioned JSON blob; reset is explicit; export/import planned in M3 |

## 10. Definition of done for the next milestone (M2)

1. 8+ acts shipped, each with a new tactical idea, all passing the AI-vs-AI
   termination test and beatable by the AI player with a fresh roster.
2. At least three new skill shapes and three new statuses, unit-tested.
3. Objective variety live in at least two acts.
4. Undo-move and keyboard controls shipped.
5. `npm test`, `npm run balance`, `node scripts/smoke.mjs` all green; deployed to
   Netlify from `main` on merge.
