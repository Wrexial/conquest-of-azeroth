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
| 17 kingdoms | **28 Acts / 84 battles** in v0.76 |
| Elemental type chart | **6-element cycle** (Fire → Frost → Storm → Iron → Fel → Shadow → Fire) |
| Kingdom facilities / upgrades | *Post-MVP* (see roadmap) |
| Recruiting defeated warriors | **Defeated act masters join your roster** |

---

## 4. Core design

### 4.1 Battlefield & turn structure

- **10 × 9 tile grid**, 4-directional movement. Tiles: floor, **wall** (blocks movement
  and line of sight), **lava** (costs 2 movement; 5 damage at end of turn, unless Fire,
  which heals 3), **rubble** (costs 2 movement), **water** (impassable to movement and
  knockback, but does not block line of sight — beams and ranged attacks cross it), and
  **high ground** (a raised dais; units standing on it deal +25% damage — Acts 3 and 7).
- **Initiative:** every alive unit acts once per round in descending **Speed** order
  (players win ties). Dead units are skipped, rounds continue until a side wins.
- **On its turn a unit may move once and act once, in either order.** Acting options:
  - **Basic attack** — range as printed, needs line of sight if range > 1.
  - **Boss Skill** — signature ability on a 3–4 turn cooldown, with one of five shapes:
    `single`, `burst` (plus-shaped area), `self` (centred on the caster), `line` (piercing
    ray), `cone` (1 tile wide at distance 1, then 3 tiles wide; each sub-ray stops at walls).
    Skills can also **knock enemies back** (1 tile directly away from the caster, blocked by
    walls, units and the board edge) and/or apply a status.
  - **Champion Skill** — one use per battle, affects the whole warband (`Rally`, `Bulwark`,
    `Windstep`, `Mend`).
  - **Champion Skill** — one use per battle, affects the whole warband (`Rally`, `Bulwark`,
    `Windstep`, `Mend` — Mend also cleanses Slow/Burn/Silence/Vulnerable). Enemy units in
    late acts can carry champions too and the AI uses them once the warbands close in.
- **Objectives:** `rout` (defeat every enemy), `assassinate` (slay the stage boss),
  `survive` (keep a unit alive for `rounds` full rounds — Act 5, with reinforcement waves
  arriving at the start of rounds 3 and 5), and `capture` (charge rune tiles: at the end
  of each round, every rune occupied by a player unit and no enemy adds 1 progress; reach
  `need` — Act 4). Defeating every enemy always wins as well.
- **Skills can also move or sustain:** knockback, **pull** (Deathwing drags enemies one
  tile closer), and **drain** (Illidan heals for 25% of Shear damage dealt).
- **Enemies block movement; allies can be moved through but not stood on.**
- **No RNG in combat** — every number is deterministic and previewed before you commit.
- **QoL**: `↩ Undo` (before acting), a **Speed** toggle in the battle header that scales
  every battle-flow timer (enemy moves, floaties, auto-end) by 0.4× and persists in the
  save, and hover previews that list both damage and the statuses a skill will apply.

### 4.7 Portraits & visual identity (added in v0.2)

Every unit is represented by an **original SVG portrait** (`assets/portraits/<boss>.svg`,
15 files since v0.3, `viewBox="0 0 100 100"`, element-tinted background, `aria-label` with
the boss name). The style is a consistent "painted medallion": bold outlines, flat tonal shading,
glowing eyes, and a signature feature per boss (Ragnaros's flame beard and crown,
Sindragosa's horned skull, Al'Akir's cloud turban, Patchwerk's stitches, the Lich King's
helm, Illidan's blindfold and horns, C'Thun's great eye, Deathwing's molten jaws, the
Flamewaker's burning hood, the Cultist's void face, the Ghoul's maw, Thunderaan's lightning
crown, Yogg-Saron's many-eyed maw, Kil'jaeden's crown and fel flames, the Stormcaller's
thundercloud hood).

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
Fire → Frost → Storm → Iron → Holy → Fel → Shadow → Fire
```

- Attacking the element you beat: **+35%** damage. Attacking the one that beats you: **−25%**.
- Each act is built so its enemies are answered by a boss you either start with or
  won in an earlier act:

| Act | Enemies | Answer you own | What it teaches |
|---|---|---|---|
| 1. The Molten Core | Ragnaros + 2 Flamewakers (Fire) | neutral (Iron/Storm) | basics, lava, walls of fire |
| 2. Icecrown Citadel | Lich King (Frost) + Ghouls (Iron) + Cultist (Shadow) | **Ragnaros (Fire)** beats Frost, Al'Akir (Storm) beats Iron | type advantage from a fresh recruit |
| 3. The Black Temple | Illidan (Fel) + Cultists (Shadow) + Ghoul | **Patchwerk (Iron)** beats Fel | tanks shut down assassins |
| 4. Ahn'Qiraj | C'Thun (Shadow) + Cultists + Ghouls | **Illidan (Fel)** beats Shadow | fast melee vs ranged casters |
| 5. Throne of the Four Winds | Thunderaan (Storm) + Stormcallers (Storm) + Ghoul (Iron) + Cultist (Shadow) | **Frost** (Sindragosa, Lich King) beats Storm | first Storm enemies; knockback and cone skills appear |
| 6. Ulduar | Yogg-Saron (Shadow) + Cultists (Shadow) + Stormcaller + Ghoul | **Fel** (Illidan) beats Shadow, **Frost** beats Storm, **Storm** beats Iron | Silenced by the cone; bring answers to three elements |
| 7. The Sunwell Plateau | Kil'jaeden (Fel) + Cultists (Shadow) + Flamewakers (Fire) | **Iron** (Patchwerk) beats Fel, **Shadow** (C'Thun) beats Fire | Burning and Vulnerable pressure |
| 8. The Dragon Soul | Deathwing (Fire, boss) + Flamewakers + Stormcaller + Ghoul | **Shadow** (C'Thun, Yogg-Saron) beats Fire | finale; objective is to slay the boss only. Tuned to assume Link levels |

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
| Thunderaan | Storm | 44 | 16 | 8 | 13 | 4 | 2 | Thunderstorm (3) — radius 2 around self, 105%, knocks enemies 1 tile away |
| Yogg-Saron | Shadow | 40 | 17 | 7 | 9 | 2 | 3 | Gaze of Madness (3) — cone length 3, 130%, Silences for 1 turn |
| Kil'jaeden | Fel | 50 | 19 | 10 | 8 | 2 | 3 | Doomfire (4) — plus-shape within 3, 155%, Burning 6 × 2 turns |

**Lesser bosses (recruitable minions):** Flamewaker (Fire, ranged caster), Cultist
(Shadow, ranged), Ghoul (Iron, fast melee), Stormcaller (Storm, ranged; Chain Lightning —
line 3, 125%, applies Vulnerable +25% for 2 turns), Abomination (Shadow, Flesh Hook pull),
Frost Wyrm (Frost, Rimefire slow), Val'kyr (Holy, Radiant Lance silence), Felguard
(Fel, melee bruiser), Blackwing Whelp (Fire, Cinder Breath burn), Scarlet Crusader (Holy,
Crusader Strike), Nerubian Ambusher (Iron, Web Spray slow) and Mana Wyrm (Storm, Arcane
Breath silence).

**Champions** (assigned per battle, one boss each): Kaelen *Rally* (+30% ATK, 2 turns),
Brenna *Bulwark* (10-point shield), Sable *Windstep* (+2 Move, 1 turn), Oren *Mend*
(heal 10 + cleanse). `SQUAD_CAP = 4` for the MVP; every boss may fight in every act.

### 4.4 Formulas

- **Damage** = `round(ATK × power × elementMult × (1 − DEF / (DEF + 40)) × vulnerability × terrain)`, minimum 1.
  `terrain` is 1.25 when the attacker stands on high ground, otherwise 1.
- **Link**: effective HP/ATK = `round(base × (1 + link/100 × 0.4))` (player units only).
- **Enemy scaling**: act `scale` multiplies enemy HP and ATK (Act 1 = 0.85, then
  1.0 → 1.05 → 1.1 → 1.15).
- **Statuses**: `Slow` (−2 Move for the unit's next turn), `Burn` (takes `dmg` at the
  end of each of its own turns; Fire bosses are immune and are never set alight),
  `Silence` (cannot use Boss Skills or Champion Skills), `Vulnerable` (+`pct`% damage
  taken, applied inside the damage formula so previews include it), `Shield` (absorbs
  damage until broken), `+ATK` (Rally, 2 of the unit's turns), `Haste` (+Move, 1 turn).
  Refreshing statuses (Slow / Burn / Silence / Vulnerable) replace the old copy rather
  than stacking. Durations tick down at the end of the affected unit's own turn; boss
  cooldowns tick at the start of the unit's own turn.
- **Undo move**: each unit remembers where its turn started (`turnX/turnY`); before it
  acts, `undoMove()` returns it there and refunds the move. Once it acts, the move is
  locked in.

### 4.5 AI

A deterministic, utility-based planner (`src/ai.js`). For each of the unit's legal
tiles and actions it scores expected damage (capped at the target's remaining HP,
bonus for kills and bosses, bonus for applying Slow), minus a threat penalty for
ending the turn in reach of enemies, minus terrain costs. If no attack is available it
advances along a BFS distance field toward the objective (all enemies, just the
stage boss on assassinate acts, or the free rune tiles on capture acts) — progress beats safety there so units never freeze
at a lava moat or on the edge of enemy range. Tie-breaks are fixed, so battles are
reproducible and testable.

### 4.6 Progression

- **Acts** unlock in order. Winning an act: marks it cleared, grants **+12% Link** to
  every boss that fought, and **recruits the act master** (at Link 10%).
- **Save**: `localStorage` key `conquest-of-azeroth.save.v1` — roster with Link
  values, cleared acts, help-seen flag. Corrupt saves fall back to a fresh profile.
- **Defeat** costs nothing but time: the warband selection is kept for a quick retry.

---

## 5. Scope (v0.78 — shipped)

**In**
- 28 acts / 84 battles (two pre-fight skirmishes + boss per act) with hand-built maps,
  distinct enemy compositions, escalating power and all objectives (rout, assassinate,
  survive, capture, plus trial escape/protect). Every element appears on the enemy side,
  and every act after the first ships with an owned counter to its host (enforced by tests).
- 47 recruitable bosses (3 starters + 28 act rewards + 16 minions), 20 relics, 11 held items, 27 medals, 8 side trials, plus enemy-only
  commanders (including 3 solo World Bosses: Fel Reaver, Oondasta, Sha of Anger), 7 champions covering all seven elements, 5 Boss Skill shapes (single, burst,
  self, line, cone), 7 champion skills (Rally, Bulwark, Windstep, Mend, Void Pull, Fel
  Brand, Dawn), knockback, **pull** and **drain** skill effects, statuses (Slow, Burn, Silence,
  Vulnerable, Root, Shield, +ATK/Haste), terrain types (floor, wall, lava, rubble, water,
  cracked walls) plus **high ground**.
- **Reinforcement waves** (Act 5 spawns ghouls at round 3 and a Stormcaller at round 5,
  with nearest-free-tile placement, one-shot wave tracking and battle-log notices).
- **Enemy champions** in late acts and skirmishes (Sunwell's Oren-led Cultist and Vexis-led
  Fel Egress cultist, Dragon Soul's Kaelen-led Deathwing and Oren-led cultist, plus
  Ulduar/Ruby Sanctum/Emerald Nightmare skirmish champions) with AI use of champion skills
  and UI display in the picker and unit cards.
- **Capture rune tiles** drawn on the canvas with holder-coloured sigils, objective progress
  in the battle header, AI rune-seeking/contesting, and **survive** rounds countdown.
- **Threat overlay** (button + T key): every tile an enemy could hit next turn from any
  reachable position, computed by the pure `threatTiles()` rules helper.
- **Keyboard play**: arrow keys move a gold cursor (inspect/preview follow it), Enter/Space
  confirms, A attack, S Boss Skill, C champion skill, U undo, E end turn, T threat.
- Full turn engine: initiative, move+act in either order, LOS, cooldowns, shields,
  hazards, deterministic damage previews, victory/defeat detection, 80-round draw guard.
- Deterministic AI with a two-phase planner; enemy turns animated step by step; AI adapts
  its goals to the act objective (boss for assassinate, runes for capture) and values
  high-ground damage and drain healing.
- War map, warband picker (boss + champion, unique champions), battle screen with
  canvas board, targeting overlays, AoE preview, damage floaties, hover inspection,
  turn-order queue and battle log, victory/defeat overlays with rewards.
- **Original SVG portraits for all 70 units**, used in every medallion across the UI and
  as clipped circular tokens on the battle canvas (with an initial-letter fallback).
- **Undo move** before acting, and a persistent **Speed (2.5×)** toggle for enemy turns.
- Link progression, recruiting, localStorage save/reset, deep links (`#/squad/<act>`).
- Help page from the top navbar (and a first-battle auto-help modal) with the element table, terrain, statuses, objectives and controls.
- Responsive layout down to phone widths; reduced-motion respected across all animations; PWA/offline support and CSP headers shipped.
- 131 engine/AI/portrait/save/daily/trial/gauntlet/bossrush/economy/energy/kingdom/story/NG+/affix/affinity/item/recruitment/audio/pre-fight/rank/theme/animation/VFX/unit-info/medal tests (`node --test`), a balance report script (sequential campaign
  with Link accumulation + fresh-roster runs + sensitivity probe), and a headless-Chrome
  smoke test that plays a whole battle through real mouse input (including Undo, Speed,
  the keyboard cursor and the Threat overlay), then seeds a full roster to check Ulduar,
  Yogg's cone targeting, and the capture/wave picker copy, and verifies every portrait loads.

**Deliberately cut / still open** (see roadmap)
- Kingdom/facility management, shops, items, boss "evolution" (M3).
- Recruiting generic enemies mid-battle, overworld travel, story/dialogue (M3).
- Remaining M2 depth: protect-an-ally/escape objectives, more skill shapes (summons),
  a two-boss finale.
- Audio FX shipped in v0.27 (`src/audio.js` WebAudio synth); token bobbing, smooth tile gliding, attack trails, skill-area flashes, death ghosts and lunge/wobble VFX shipped through v0.33.

**Explicit non-goals**
- Multiplayer, accounts, server-side saves, analytics, monetisation.

---

## 6. Technical architecture

No frameworks, no bundler, no dependencies. ES modules run by the browser directly.

```
index.html          static shell: top bar, #screen, #modal, fallback message
styles.css          design system + all screen styles (incl. .medallion portrait tokens)
assets/portraits/   15 original SVG boss portraits, one per unit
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
tests/engine.test.mjs   131 node:test cases over data, rules, AI, daily, trials, gauntlet, boss rush, economy, energy, kingdoms, story, NG+/affixes, affinity/items/evolution/recruitment/ranks/rooted, pre-fights, themes/animation/VFX, unit info metadata, medals, saves and portraits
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
| `npm test` | 137 tests: types, turns, movement, LOS, skills, champions, statuses (burn/silence/vulnerable), cone, knockback/pull/drain, cleanse, undo, lava, water, high ground, cracked walls, capture/survive objectives, waves, battlefield events, difficulty scaling, relics, ascension, realm upgrades/renown, save sanitising + import/export, enemy champions, threat tiles, enemy intent prediction, keyboard-driven AI, AI campaign, previews, portrait set |
| `npm run balance` | Plays AI-vs-AI across the campaign, reports results, rounds, survivors and act-1 squad sensitivity |
| `node scripts/smoke.mjs` | Launches Chrome headless, plays a full act through real clicks, checks save, unlocks, deep links, mobile viewport; writes `.smoke/*.png` |

---

## 7. Roadmap

### M2 — Tactical depth
*Goal: make each battle a richer puzzle without adding menus.*

**Shipped in v0.2–v0.3**
- Portraits: 15 original SVG boss portraits wired into every medallion and canvas token.
- Campaign grown from 5 to 8 acts; three new recruitable bosses (Thunderaan, Yogg-Saron,
  Kil'jaeden) and a new Storm minion (Stormcaller); every element now appears as an enemy
  and every act ships with an owned counter.
- New mechanics: **cone** skill shape, **knockback** on skills, **Burning** (DoT, Fire
  immune), **Silence** (blocks skills and champion skills), **Vulnerable** (+damage taken).
- QoL: **Undo move**, **Speed 2.5×** toggle, status durations on unit cards, skill-effect
  text in the targeting preview, new status floaties and pips.

**Shipped in v0.4**
- **Objective variety**: `survive` (Act 5: hold out 6 rounds) and `capture` (Act 4:
  charge 3 binding runes to 8), with canvas rune sigils, progress in the battle header,
  picker/help copy, AI rune-seeking/contesting and dedicated engine tests.
- **Battlefield variety**: deep **water** (impassable to movement and knockback, transparent
  to LOS/ranged beams) added to Ahn'Qiraj's map with animated rendering.
- **Enemy champions**: late acts field enemy units with champion skills (Sunwell's
  Oren-led Cultist, Dragon Soul's Kaelen-led Deathwing); the AI uses them, Silence blocks
  them, and the picker/unit cards/battle log show them.
- **Keyboard controls**: full keyboard play on the battle board (cursor, confirm,
  attack/skill/champion/undo/end) with the gold cursor drawn on the canvas and tested in
  the headless smoke run.

**Shipped in v0.78 — Discord community link in the footer**
- **Footer invite**: the page footer links to the **Alias Games Discord**
  (`https://discord.gg/as4nU8eVaw`, opens in a new tab) so players can join to
  playtest new builds and share feedback. The link sits beside the existing
  fan-project disclaimer/version line and is hidden together with the footer
  during battle. Tests 137/137, balance 28/28, prefights 56/56, gear probe 5/5.

**Shipped in v0.77 — Stable battle layout against page scrollbars**
- **Root scrollbar gutter**: `html` now uses `scrollbar-gutter: stable` (with an
  `overflow-y: scroll` fallback for browsers without support), so the page scrollbar
  appearing/disappearing during combat no longer changes the viewport width or shifts
  the centered battle board and sidebar left/right.
- **Smoke check**: the combat layout assertion now verifies the stable gutter on the
  root as well as the sidebar, inspector and battle log. Tests 137/137, balance 28/28,
  prefights 56/56, gear probe 5/5. Smoke green.

**Shipped in v0.76 — Bigger enemy hosts for survive, protect & escape**
- **Campaign acts**: all 8 survive/protect/escape acts grew from 5 to **6 enemies**
  (Four Winds, Sunwell, Naxxramas, Halls of Valor, The Nexus, Sanctum of Light, Frozen
  Necropolis, Silver Hand), each with an extra thematic defender placed on a free tile
  near the enemy line.
- **Side trials**: Frozen Escape 5→6, Hold the Skywall 5→6, Broken Rampart initial
  3→4 (plus its waves), Last Stand puzzle 4→5.
- **Pre-fights**: all 16 survive skirmishes gained one extra enemy (3→4 or 4→5).
- **Balance re-tune**: Halls of Valor scale 1.30→1.22 and The Silver Hand 1.60→1.20
  to offset the extra attackers and keep the protect objectives winnable; AI campaign
  remains 28/28, prefights 56/56, gear probe 5/5, tests 137/137. Smoke green.

**Shipped in v0.75 — Objectives enforced (no more routing non-rout missions)**
- **`checkResult` no longer lets a wiped enemy host win every mission**: the universal
  `enemies.length === 0` win was replaced by an explicit `rout` check. Only rout and
  assassinate resolve by killing enemies; survive/protect wait out their timers,
  capture/hill/domination score at round end, flag requires the banner home, and escape
  requires every surviving boss on a gate tile.
- **AI objective play**: when enemies are gone, player AI continues moving to runes,
  the flag/camp, daïs, shrines and gates for map-control objectives instead of passing;
  survive/protect correctly pass turns until their timer resolves.
- **Tests**: new engine test asserts clearing the enemy host does not win capture,
  flag, hill, domination, escape, survive or protect (and that rout/assassinate still
  win). Existing survive/protect expectations updated. 137/137 tests; balance remains
  28/28 campaign and 56/56 prefights; smoke green.

**Shipped in v0.74 — Sealed Campaign map**
- **Locked acts hidden**: `stageCard()` now renders locked acts as `.stage-card.sealed`
  placeholders (`Act N`, `???`, "Sealed chapter", unlock hint) with no boss portrait,
  name, epithet, type, enemy count, map size, prefight pills, objective, reward or
  mastery stars leaked. Unlocking the previous act reveals the full card.
- **Filters respect seals**: host-element filters only match revealed acts (sealed acts
  cannot be filtered by hidden element); Cleared/Current/Locked book filters still count
  all 28 cards.
- **Tests/tooling**: smoke verifies 27 sealed cards, no leaked names/bosses/prefights/
  objectives, a single unlocked portrait, and the updated fire-element filter count.
  Engine tests remain 136/136; balance 28/28, prefights 56/56, gear 5/5.

**Shipped in v0.73 — More world bosses, sealed books, new minions & rescue allies**
- **World bosses**: added **Oondasta** (Act 21 unlock, Iron, Crushing Stomp root) and
  **Sha of Anger** (Act 25 unlock, Shadow, Unleashed Rage vulnerability) alongside the
  Fel Reaver. `worldboss.js` now exports `WORLDBOSSES` / `WORLDBOSS_BY_ID`; save tracks
  per-boss `worldBosses` records + legacy Fel Reaver fields; each banner/picker/result
  uses its own stage, rewards and best-rounds record, and world-boss unlocks surface in
  campaign unlock lists.
- **Sealed books**: Library/Codex now hides all undiscovered entries behind `???` /
  🔒 seal cards with unlock hints (names, types, stats, skills and lore hidden);
  Chronicle locked chapters render sealed placeholders with no title/region/story leak;
  unlocked entries still show full details; filters/town Library reveal count updated.
- **More recruitable minions**: 4 new minion types — **Pyromancer** (Fire), **Stone
  Guard** (Iron), **Kvaldir Reaver** (Frost), **Faceless One** (Shadow) — join the
  roster, portraits, Bazaar contracts (16 total) and `RECRUIT` enemy entries in Acts
  11/14/15/23; totals now 47 fieldable bosses / 70 units.
- **Rescue ally missions**: 7 campaign acts field weak `sideGoal` allies (`weak: true`,
  reduced HP/ATK). They hold position; enemy AI explicitly paths toward and prioritises
  them (hit-value bonus) so players must screen them; surviving allies join the roster
  on victory. UI labels them **Rescue mission / RESCUE** with a fragile-ally note.
- **Tests/tooling**: new engine test for rescue allies + AI targeting; world-boss and
  minion tests extended; 136/136 tests, 28/28 balance, 56/56 prefights, gear 5/5, smoke
  checks 3 world-boss banners/pickers, sealed Codex/Chronicle, 16 contracts and rescue
  picker note.

**Shipped in v0.72 — Act mastery stars & Weekly Bounty Board**
- **Act mastery**: every campaign act awards 3 stars — **Clear**, **Swift** (within the
  act's `parRounds`, derived from objective type + rounds/need + book) and **Unscathed**
  (no warband boss lost). Stars persist in `save.mastery` (survive NG+), appear on act
  cards and in a victory mastery row with par-round feedback, and contribute to three
  new medals (Star Seeker 5, Master Tactician 25, Grandmaster 60; 27 medals total).
- **Weekly Bounty Board** (`src/bounty.js`): unlocks after Act 2 (Icecrown), lives in a
  new Bounties sub-tab in Challenges, and offers three deterministic weekly contracts —
  element hunt (defeat N matching enemies in wins), objective wins, flawless wins,
  champion-skill drills, or swift wins. Progress records automatically on every
  victorious battle across all modes via `recordBountyProgress`, pays Gold/Produce/
  Renown once on completion, resets each ISO week, and is surfaced on the result overlay
  and seed-sanitised in saves.
- **Tests/tooling**: 1 new engine test (mastery + bounty progression/sanitising/rewards)
  → 135/135; smoke verifies fresh lock, seeded board, Act 1 mastery result row and
  updated 27-medal/5-tab counts; balance 28/28, prefights 56/56, gear probe 5/5.

**Shipped in v0.71 — Stable sidebar scrollbars (no flicker)**
- **Reserved scrollbar gutters**: `.battle-side` uses `scrollbar-gutter: stable
  both-edges` (with zero extra right padding on desktop), while `.inspect-body` and
  `.log-list` use `scrollbar-gutter: stable`. Scrollbar appearance/disappearance no
  longer changes card widths or causes the sidebar to jump left/right.
- Smoke verifies stable gutter CSS on sidebar, inspector and log alongside the 1440 and
  1920 layout checks. Tests 134/134, balance 28/28, prefights 56/56, gear probe 5/5.

**Shipped in v0.70 — Inspecting beside the active unit**
- **Sidebar order**: left column is **Active unit → Battle log**; right column is
  **Inspecting → Turn order**, so unit/tile inspection sits directly beside the active
  card and turn order anchors the bottom-right corner. Columns still stretch/align to
  the action bar.
- Smoke verifies inspecting aligns with the top of the active card and turn order sits
  below it at 1440, plus 1920 fit/alignment. Tests 134/134, balance 28/28, prefights
  56/56, gear probe 5/5.

**Shipped in v0.69 — Swap Battle log and Inspecting cards**
- **Sidebar card swap**: the left desktop column is now **Active unit + Battle log**,
  and the right column is **Turn order + Inspecting**. Both columns still stretch to
  equal height and align with the action bar, with the log and inspector filling the
  remaining space in their columns.
- Smoke verifies the new DOM/layout order at 1440 (log under active card, inspecting
  under turn order) and 1920 fit/alignment. Tests 134/134, balance 28/28, prefights
  56/56, gear probe 5/5.

**Shipped in v0.68 — Balanced desktop combat UX**
- **Desktop layout from 1180px**: the widescreen battle layout now applies to 1440px
  laptops as well as 1920px monitors; board height still fits the viewport and the
  footer hides during combat.
- **Intentional sidebar columns**: `.battle-side` now wraps two `.side-col` stacks —
  Active unit + Inspecting in the primary column, Turn order + Battle log in the
  auxiliary column. Both columns stretch to equal height, with the battle log growing
  to fill leftover space instead of leaving a dead gap under the inspector.
- **Tighter board/sidebar cluster**: battle container capped at 1660px with a responsive
  sidebar clamp (430–620px), reducing the gap between board and sidebar and centring
  the fight on wide displays.
- **Compact terrain card**: swatch/title, description, inline move-cost/LOS pills,
  feature overlays and hint are more compact and match the unit card's visual rhythm.
- Engine tests remain 134/134; smoke (1440 and 1920 fit checks) and balance 28/28 green.

**Shipped in v0.67 — Terrain inspector**
- **Inspect any tile**: `ui.inspectTile` + `terrainInspectHtml()` show a persistent
  scrollable terrain card in the Inspecting sidebar on hover/click (and via keyboard
  cursor), with terrain icon/swatch, tile coordinates, full effect description, move
  cost for the active unit (e.g. Terrain Boots), line-of-sight rules, ice/holy/lava
  edge cases, cracked wall HP, upcoming battlefield events and objective overlays
  (binding runes, hill dais, domination shrines, escape gates, banner stand/camp).
- **Active unit tile line** now uses the same metadata (adds ice/holy descriptions);
  unit inspection remains untouched when hovering a unit; leaving the canvas keeps the
  last readout sticky; ✕/Esc clears both unit and tile inspection.
- **Tests/tooling**: smoke verifies hovering a special empty tile renders the terrain
  card with move cost + LOS and clears cleanly. Engine tests remain 134/134, balance
  28/28, prefights 56/56, gear probe 5/5.

**Shipped in v0.66 — Progressive unlocks, instant victory and widescreen combat**
- **Side systems unlock through act progression**: `SYSTEM_UNLOCKS` gates the Bazaar,
  Farmstead, Forge and Realm Courtyard behind Act 1; Training Grounds and Champions Hall
  behind Act 2; Daily Trial and existing Endless Gauntlet behind Act 3; Bastion behind
  Act 4; Shrine behind Act 5; Weekly Challenge behind Act 6; Draft Trial and Boss Rush
  behind Act 8; World Boss behind Act 10; side trials keep their per-act gates. Locked
  town nodes show 🔒 + required act, locked pages/panels show a progress card, challenge
  banners show lock notes, and campaign victory screens list newly unlocked systems
  (`unlocksForAct`). Core systems (Town, War Table, Warband, Codex, Chronicler, Medals,
  Help) stay available from the start.
- **Instant victory**: `performAttack`, `useBossSkill`, `useChampionSkill` and `moveUnit`
  now call `checkResult` immediately, so killing the last enemy (or finishing an
  assassinate/escape/flag/protect condition) ends the battle right away instead of
  requiring an extra move/End Turn. UI handles mid-action results on both player and
  enemy turns.
- **Widescreen combat layout (1920×1080)**: in-battle body class enables a 1740px wide
  layout, hides the footer during fights, constrains board height with `--board-ratio`
  so the board + compact horizontal action bar fit the viewport, and turns the sidebar
  into a sticky two-column card grid (full-width log) with no page scroll.
- **Tests/tooling**: 2 new engine tests (progressive unlock table, immediate win on last
  kill) → **134/134**; smoke adds a 1920×1080 fit check; balance remains 28/28,
  prefights 56/56 and gear probe 5/5.

**Shipped in v0.65 — Mid-battle resume, challenge modes, build depth and polish**
- **Mid-battle snapshot & resume**: each battle is snapshotted every refresh; reopening or
  refreshing restores the exact state, the campaign map shows a "Battle in progress" banner,
  and defeat screens offer **Retry battle**.
- **Mythic difficulty** (+30% enemy HP/ATK) plus the **Mythic Slayer** medal (24 medals total).
- **Weekly Challenge** (`#/challenges/daily`): deterministic per ISO week — fixed stage,
  four-boss warband, champions and two mutators; first clear pays +4 Renown.
- **Draft Trial** (`#/draft`): eight random boss+champion offers, pick four, random act at
  Link 80 with two mutators; flat Gold/XP reward and campaign clears untouched.
- **Puzzle side trials**: *The Last Stand* (fixed trio, survive 5) and *The Duel* (fixed pair,
  assassinate Nefarian), bringing side trials to 8.
- **Boss skill riders & phases**: summons (Shadowflame Breath, Frost Blast), ally shields
  (Ashbringer, Hammer of Light), terrain creation (Fel Eruption → lava), and phase-2 adds for
  Gul'dan and Archimonde; new **ice** (Slows non-Frost) and **holy** (heals 3) terrain with
  canvas artwork.
- **Combat depth**: enemy **elites**, side-goal allies that join when they survive, six more
  enemy champions; 4 new relics (20 total), 2 new held items (11 total, including Wardstone
  and Lifedew), and Rank-5 champion skills gain +25% effect.
- **Narrative & loadout UX**: champion quotes, pre-act versus lines, post-act epilogues,
  squad presets, auto-repeat for cleared acts, roster element filter/sort, codex filter/sort,
  and the Bazaar now lists 11 held items.
- **Accessibility & tooling**: hidden live board summary for screen readers, colour-blind
  terrain hatching for ice/holy, touch panning on the town map, service-worker precache of
  new modules, and a balance report with pacing/stomp watch, all 56 prefights and a
  gear-aware probe. Tests **132/132**; balance **28/28**, prefights **56/56**, smoke green.

**Shipped in v0.64 — Bigger enemy hosts & reinforcement waves**
- **More defenders in campaign fights**: 20 main acts gained an extra enemy (most late
  Acts 11–28 now field 5 units, some earlier acts 5–6), chosen from varied minions and
  placed on free walkable tiles (Ulduar kept at 5 after balance testing showed the 6th
  cultist tipped its domination fight into a loss). Skirmishes: 23 prefights grew from
  3 to 4 enemies.
- **Reinforcement waves in five more acts**: Blackrock Foundry (round 3 flamewaker),
  The Nexus (round 3 manawyrm), Throne of Thunder (round 3 stormcaller), Hellfire
  Citadel (round 3 flamewaker) and Bastion of Twilight (round 4 cultist), on top of the
  existing wave acts/survive stages.
- **Balance held**: sequential AI campaign still **28/28**, all **56** prefights stay
  winnable, and the fresh-roster probe keeps the same profile (only Dragon Soul drops at
  Link 0 among early/mid acts). Tests **131/131**, smoke green. Docs updated to v0.64.

**Shipped in v0.63 — Balance pass: tighter mid/late curve, gentler Act 1 & Ulduar**
- **Act 1 eased** 0.85 → **0.80** enemy power (gentler tutorial).
- **Ulduar domination** share target 5 → **4** so the new shrine mode is friendlier at
  Link 0 (fresh-roster probe now wins Act 6).
- **Mid/late scaling raised**: Acts 11–28 now run **1.22–1.65** (from 1.15–1.55), with
  light nudges to Acts 3–7 and 9–10; Sanctum of Light protect stays at 1.35 so the elite
  Crusader ally survives. Sequential AI campaign remains **28/28** with late fights
  tighter (Act 24/25 fresh-roster runs go 8 rounds/1 survivor); all 56 prefights remain
  winnable. Fresh-roster probe now loses only Dragon Soul at Link 0 among early/mid acts.
- **Balance harness fix**: the sensitivity probe's win tally now uses
  `${CHAMPIONS.length}` instead of a stale `/4` (7/7 rotations reported).
- Tests **131/131**, balance **28/28**, prefight balance **56/56**, smoke green.
  Docs updated to v0.63.

**Shipped in v0.62 — Variable battlefield sizes (8×7 to 12×10)**
- **Dynamic map engine**: `createBattle()` derives `state.w/state.h` and obstacle bounds from
  each stage's terrain rows; `BattleView` resizes its canvas per map (intrinsic 64px tiles,
  CSS width 100%/height auto, no fixed 10:9 aspect ratio), pointer hit-testing/ambient/terrain
  loops follow `state.w/h`, and `battleHtml` renders the canvas with the correct intrinsic
  dimensions/ARIA size. Gauntlet, Boss Rush and World Boss stay 10×9 arenas.
- **New map sizes across content**: acts now include **9×8** (Black Temple, Scarlet
  Monastery, Nexus escape), **10×8** (Sanctum of Light) and **11×9 / 11×10 / 12×10**
  (Ulduar, Ahn'Qiraj, Dragon Soul, Hellfire Citadel, Frozen Necropolis, Tomb of Sargeras)
  alongside 10×9; skirmishes also vary (**8×7** Icecrown-1/Naxxramas-2/Underhold-1, **9×8**
  Sunwell-1, **11×9** Dragon Soul-1, **12×9** Tomb of Sargeras-1). Spawns, enemies,
  objectives, waves and events were re-laid out for every resized map; stage cards and the
  picker header show `W×H`.
- **Validation/smoke**: map data tests allow 8×12 width / 7×10 height and assert at least
  four distinct map sizes in both campaign acts and prefights; smoke asserts an 11×9
  Ulduar battle uses a 704×576 canvas and that varied sizes appear on stage cards.
- Tests **131/131**, balance **28/28** and prefight balance wins all 56; smoke green.
  Docs updated to v0.62.

**Shipped in v0.61 — Nine objectives, near-zero rout campaign, new Domination mode**
- **New `domination` objective**: 3 shrine tiles drawn on the canvas with control
  tint/obelisk crests; at round end the side holding the majority of shrines scores 1
  point (contested/equal = no score); first side to `need` wins/loses. AI spreads
  across free shrines, and the battle header shows `Shrines N/need · Enemy M/need`.
- **Main acts now use all nine objectives**: only Acts 1–2 remain **rout**. Converted:
  Act 6 Ulduar, Act 17 Throne of Thunder and Act 22 Bastion of Twilight → **domination**
  (need 5); Act 11 Blackrock Foundry → **capture the flag**; Acts 12/18 → **capture
  runes**; Acts 13/16 → **escape**; Acts 14/26 → **king of the hill** (Acts 14 & 26
  central high ground raised); Acts 19/27 → **protect** an elite ally (Crusader/Val'kyr,
  link 100 + bonus HP); Acts 20/23 → **assassinate**. Campaign spread: 2 rout, 2 flag,
  3 capture, 3 survive, 3 domination, 3 hill, 2 escape, 3 protect, 7 assassinate.
- **Skirmishes decluttered further**: 56 prefights now mix **10 rout, 12 assassinate,
  16 survive, 10 capture and 8 domination** (up from 43 routs), with objective-specific
  prologues and pills/pickers advertising each objective.
- **Rules/AI/UI/tests**: `zoneControl()`, domination round scoring + win/lose checks, AI
  shrine-seeking, canvas shrine rendering, `objectiveText/Short`, picker/help copy and
  data validation all extended; new domination unit test added (131 tests).
- Tests **131/131**, balance **28/28** sequential (fresh-roster probe also wins the new
  objective acts), prefight balance wins all 56 skirmishes, smoke green (campaign and
  prefight objective labels include Dominate shrines). Docs updated to v0.61.

**Shipped in v0.60 — Varied pre-boss skirmishes**
- **56 pre-fight skirmishes now mix four objectives** instead of being all routs:
  **rout** (43), **assassinate** the commander (5 — Bone Halls, North Wind Peak,
  The Fel Egress, The Rotted Heart, Shadowflame Vault), **survive** with reinforcement
  waves (5 — Terrace Approach 3r, Observatory 3r, Thunder Gate 4r + lava event,
  Iron Docks 3r, Chapel of Light 4r) and **capture runes** (3 — Frozen Ramparts 4,
  Frozen Crypt 5, Azure Ring 4).
- **More skirmish texture**: three more enemy champions (Sable, Brenna, Mira) join the
  existing skirmish champions, Thunder Gate gains a lightning-lava battlefield event,
  and prefight cards/pickers show the objective and wave warnings. Auto-generated
  prefight prologues tailor their objective hint (slay / hold / bind / defeat).
- **Validation**: prefight data tests cover survive rounds, capture runes, waves and
  events, and assert all four prefight objective types are present. Prefight balance
  test still wins all 56 skirmishes with intended rosters; campaign AI stays 28/28.
- Tests **130/130**, balance **28/28**, smoke green (campaign map prefight pills advertise
  Bind runes, Survive rounds and Slay the boss). Docs updated to v0.60.

**Shipped in v0.59 — Side-trial scenarios graduate into main campaign acts**
- **Main acts now use all eight objectives** instead of mostly routing:
  **Act 3 The Black Temple** → capture the flag (`flag`/`flagHome` banner run on the
  terrace); **Act 7 The Sunwell Plateau** → survive 6 rounds against Kil'jaeden;
  **Act 9 The Ruby Sanctum** → king of the hill (`hill` dais + `need: 6`, centre raised
  to 2×2 high ground); **Act 15 Halls of Valor** → protect a blessed Val'kyr ally
  (`allies` + `link: 100`/`hpBonus: 30`, 6 rounds); **Act 16 The Nexus** → escape through
  four arcane `gates` while Malygos collapses the Nexus.
- **AI/scenario support**: protected NPC allies now hold their post instead of charging
  the enemy host, and enemy units on escape maps chase the player warband instead of
  walking toward gate tiles. Campaign stage validation covers flag/hill/escape/protect
  fields and maps; the act picker lists the protected ally and its hold-out rounds.
- **Campaign variety**: objective spread is now 15 rout, 5 assassinate, 4 survive,
  1 capture, 1 flag, 1 hill, 1 escape, 1 protect across 28 acts; every objective is
  represented in the campaign and the six Side Trials remain as focused remixes.
- Tests **130/130**, balance **28/28** sequential (fresh-roster probe also wins Act 15
  and Act 16), smoke green (campaign objective labels include Bind runes, Survive,
  Capture the flag, King of the hill, Reach the gate and Protect). Docs updated to v0.59.

**Shipped in v0.58 — Onboarding, town life, campaign filters, split shops & endgame rewards**
- **First-session onboarding**: fresh saves get a 3-step **coach tour** (War Table →
  Forge → Bazaar) persisted in `save.townTourSeen`, Esc/Skip dismisses; a **Start here**
  ribbon marks the central mission while the campaign is untouched and **New here? How to
  play →** links to Help under the Town title.
- **Actionable badges + evolving town**: building nodes show `!` badges when an upgrade,
  shop purchase, farm expansion, training/rest or facility commission is available; nodes
  gain `.town-node-upgraded` tiers and the SVG gains forge glow, bastion battlement, shrine
  halo and wall pennants as upgrades/acts accumulate.
- **Campaign map filtering**: 28 acts grouped into Books I (1–10), II (11–21), III (22–28)
  with All/Current/Cleared/Locked and host-element filters plus per-book progress bars.
- **Victory loop**: campaign/prefight results now offer a primary **Continue to next
  mission →** CTA (stone `upcomingMission()`), plus per-boss XP bars and LEVEL UP labels.
- **Bazaar/Farmstead split**: `#/bazaar` sells 9 held items + 12 minion contracts;
  `#/farmstead` handles plots + Produce; Town links route to each (`#/market` aliases
  Bazaar). **Training Grounds** (`#/training`) and **Champions Hall** (`#/champions`)
  remain separate from the roster page.
- **Endgame rewards**: 8 new relics for Books II/III (16 total: immunity, starting shield,
  high-ground damage, stat combos), 3 new held items (Terrain Boots, Cleansing Tonic,
  Highland Charm) with rules support, and 6 new medals (23 total: Book III, all minions,
  Town Architect, Realm Steward, Champion Legend, Colossus Breaker) with new medal metrics.
- **Mobile & a11y**: phone Town gets a **Map / List** toggle (horizontally scrollable map
  or card grid); ARIA live announcements for Town panels, focus moves to panel close and
  Esc closes it; keyboard shortcuts M/F/B/S/C/E/R for Town buildings; reduced-motion
  covers all new animation.
- **Technical polish**: service-worker registration passes `GAME_VERSION` (`sw.js?v=...`)
  so cache names version per release; dead `.map-glance`/`Market` CSS removed; docs
  screenshots refreshed from the new smoke run.
- Tests **130/130** (new items/relics mechanics test), balance **28/28**, smoke green.
  Docs updated to v0.58.

**Shipped in v0.57 — Clean Campaign map & living Town landing**
- **Campaign (`#/map`) cleanup**: removed the **Challenges at a glance** strip (and its
  path to `#/challenges`, plus the now-unused `.map-glance`/`.glance-item` CSS) so the
  page is a focused act grid with difficulty toggle; added a visible **← Town** button in
  the campaign hero (`#/town`) as an explicit way home.
- **Town landing polish**: the first screen now greets the player with a welcome/progress
  line (`N of 28 acts cleared · N of 43 bosses bound · Daily cleared`), a gold campaign
  progress bar beside Renown/Gold/Produce, three mission step pips on the central War
  Table (done/current/todo for Skirmish 1, Skirmish 2, Boss), and a breathing glow ring
  around the primary mission. The painted map also gained ambient motion: drifting
  clouds, a flowing river shimmer, rising forge/shrine sparks and floating fireflies,
  with a subtle vignette/centre glow overlay — all animation disabled under
  `prefers-reduced-motion`.
- Tests **129/129**, smoke green (asserts clean campaign: 0 glance strip, ← Town button
  returns to Town; Town landing: welcome line, progress 0/28, 3 mission pips with 1
  current; updated landing/hub counts). Docs updated to v0.57.

**Shipped in v0.56 — Minimal topbar navigation**
- **Removed redundant navbar links**: the topbar now contains only the brand, **Town**
  (`#/town`) and **Help** (`#/help`); Campaign, Warband, Challenges, Market, Codex,
  Chronicle, Medals, divider and live medal counter were removed because every one is a
  building/system reached from the Town map. `markNav()` simplified to highlight only
  Town/Help (no dead medal-counter code), and unused `.top-div`/`.nav-count` CSS dropped.
- **Navigation via the hub**: brand → Town, Town map → every system, every page header →
  `← Town`; the Help page retains save slots/export/import/reset. Smoke updated to assert
  the 2-link topbar (`town,help`), enter systems via the Town map/hash routes, verify
  battle nav-guard against the Help link, and confirm Town's Hall of Medals node reflects
  earned medals (`0/17` fresh, `1/17` after Act 1).
- Tests **129/129**, smoke green. Docs updated to v0.56.

**Shipped in v0.55 — Training Grounds & Champions Hall split into dedicated pages**
- **Separate end pages**: the Town map's **Training Grounds** now opens `#/training`
  (Produce training + Gold Rest rows with its own resource chips) and **Champions Hall**
  opens `#/champions` (champion ranks, XP bars, skill/affinity summary). Both are
  dedicated `page-screen` pages with `← Town` headers and their own document titles;
  the Warband page no longer duplicates those controls.
- **Warband page streamed down**: it now holds the roster strip, reserve hints and two
  illustrated shortcut cards linking to Training Grounds and Champions Hall. Training
  and Rest actions re-render only the Training Grounds page (preserving scroll); the
  town map nodes and shortcuts route directly to the split pages.
- Tests **129/129**, smoke green (fresh save: Warband shows 0 train/rest/champion rows
  and 2 shortcuts; Training Grounds shows 3 train/rest rows; Champions Hall shows 7
  champions; after Act 1 training/rest/ranks verified on their own pages; landing links
  include `#/training` and `#/champions`). Docs updated to v0.55.

**Shipped in v0.54 — Town map as the landing page & systems hub**
- **Default landing is now the Town map** (`#/town`, old `#/realm` still aliases; Town is
  the first navbar item and the brand links home to it). The initial route, reset helper
  and NG+ completion all return here.
- **UX hierarchy on the map**: one big central **War Table** shows the current mission
  with live act/step details and starts it directly (`Act N · Name`, `Continue · Skirmish
  M`, prefight/boss name + objective); two medium nodes promote **Challenges** and
  **Warband**; supporting buildings cover the rest of the systems — **Forge**, **Bastion**,
  **Shrine**, **Realm Courtyard** (inline panels), **Bazaar**, **Farmstead**, **Training
  Grounds**, **Champions Hall**, **Library** (Codex), **Chronicler** (Chronicle) and
  **Hall of Medals**. A subtle link under the map opens the full campaign map.
- **Every system routes through Town**: all page headers now link back to `#/town`
  (Market header simplified to a single `← Town`), and the map uses full-size/medium/
  small node tiers with distinct emoji iconography, gold glow on the primary mission,
  conference-style mobile grid (primary node spans the full row) and reduced-motion
  support.
- Tests **129/129**, smoke green (default landing assertion: Town active, 14 nodes,
  10 links + 4 panels, central mission Act 1 · Skirmish 1 href, all system links present;
  panel open/close, upgrade/commission persistence and reset-to-Town still pass). Docs
  updated to v0.54.

**Shipped in v0.53 — Map-first Town screen**
- **Town is now map-first**: the illustrated town map and compact Renown/Gold/Produce
  header fill the page. The old always-visible upgrade cards and 28-facility selector
  grid are gone from the main view — clicking **Forge**, **Bastion**, **Shrine** or
  **Realm Courtyard** opens a single management panel beneath the map (with a close
  button), while **Bazaar**, **Farmstead**, **Training Grounds** and **Champions Hall**
  remain direct map links. Upgrading keeps the panel open and refreshes its values.
- **Realm Courtyard decluttered**: the facilities panel shows only acts you have actually
  cleared, each with one facility select, plus a short count of upcoming commissions
  instead of 28 locked cards. Entering Town always lands on the map (panel closed) with
  the previous selection cleared.
- Tests **129/129**, smoke green (map-first Town assertions: zero upgrade buttons/selects
  until a building is chosen, Forge panel opens/closes, Courtyard shows only Molten Core
  after Act 1, upgrade and commission persist). Docs updated to v0.53.

**Shipped in v0.52 — Illustrated town map & 4 more recruitable minions**
- **Town map hub**: the Town tab (`#/realm`, nav label **Town**) opens with an original
  illustrated SVG town map and 8 clickable building nodes showing live values: **Forge**,
  **Bastion**, **Shrine** and **Realm Courtyard** jump to and flash their management
  panels; **Bazaar**, **Farmstead**, **Training Grounds** and **Champions Hall** open the
  Market/Warband pages. Existing upgrade cards and all 28 kingdom-facility selectors stay
  in place below the map; responsive layout collapses nodes into a grid on phones and
  respects reduced motion.
- **4 more recruitable minions** (total 12): **Blackwing Whelp** (Fire, Cinder Breath
  burn), **Scarlet Crusader** (Holy, Crusader Strike), **Nerubian Ambusher** (Iron, Web
  Spray slow) and **Mana Wyrm** (Storm, Arcane Breath silence), each with an original SVG
  portrait, Market contract and free RECRUIT target in Acts 11, 12, 13 and 16
  respectively. Roster grows to **43 recruitable bosses / 64 units**; Gauntlet minion pool
  includes all 12.
- Tests **129/129**, balance **28/28**, smoke green (64 codex entries, 12 minion contracts,
  8 town-map buildings with focus behaviour verified). Docs updated to v0.52.

**Shipped in v0.51 — Challenge navigation fix & 4 more recruitable minions**
- **Challenge modes now return to their own Challenges sub-tab**: side-trial battles
  return to `#/challenges/trials`, Gauntlet/Boss Rush to `#/challenges/endless`, World
  Boss to `#/challenges/worldboss`, and Daily Trial to `#/challenges/daily`. The same
  routing applies to the result-overlay buttons, Retreat, warband-picker back links and
  locked deep-link redirects, and the navbar keeps **Challenges** highlighted during
  challenge pickers/battles instead of highlighting Campaign.
- **4 new recruitable minions** (total 8): **Abomination** (Shadow, Flesh Hook pull),
  **Frost Wyrm** (Frost, Rimefire slow), **Val'kyr** (Holy, Radiant Lance silence) and
  **Felguard** (Fel, Legion Strike). Each has an original SVG portrait, is hireable in
  Market after its Book III act, and is a free **RECRUIT** field target in that act
  (Act 22 Abomination, Act 25 Frost Wyrm, Act 27 Val'kyr, Act 28 Felguard); the Endless
  Gauntlet minion pool now draws from every recruitable minion. Roster grows to
  **39 recruitable bosses / 60 units**.
- Tests **129/129**, balance **28/28**, smoke green (60 codex entries, 8 minion contracts,
  challenge back-links and nav highlight verified). Docs updated to v0.51.

**Shipped in v0.50 — Book III: 28 acts, 56 units**
- **Acts 22-28** continue the campaign with one new act per element: **The Bastion of
  Twilight** (Cho'gall — Shadow), **Blackwing Descent** (Nefarian — Fire), **Mimiron's
  Workshop** (Mimiron — Storm, assassinate), **The Frozen Necropolis** (Kel'Thuzad — Frost,
  survive 7 rounds with reinforcement waves), **The Underhold** (Garrosh Hellscream — Iron),
  **The Silver Hand** (Uther the Lightbringer — Holy) and the finale **The Tomb of
  Sargeras** (Gul'dan — Fel, assassinate).
- 7 new bosses with 7 original SVG portraits, 7 new themes (`twilight`, `blackwing`,
  `workshop`, `necropolis`, `underhold`, `enclave`, `tomb`), 14 new pre-fight skirmishes
  led by returning enemy commanders, new boss skills (Twilight Nova, Shadowflame Breath,
  Plasma Barrage, Frost Blast, Gorehowl Cleave, Hammer of Light, Fel Eruption) and
  mid-fight events. Campaign reaches **28 acts / 84 battles**, **35 recruitable bosses**,
  **56 units** and **4 acts of each element**.
- Balance: AI campaign wins **28/28** acts sequentially; every skirmish and act is winnable
  with the intended lineups. Tests stay **129/129**; smoke and docs updated to 28 acts /
  56 codex entries / 28 kingdom facilities.

**Shipped in v0.49 — Visible build version**
- `GAME_VERSION` in `src/data.js` is the single in-game source for the build number; the
  footer now shows a `v0.49` badge on every screen, and the version is also exposed on the
  console debug API (`__conquest.version`). `package.json` and README follow the same
  0.49 version (the GitHub commit history uses the `v0.XX` convention).

**Shipped in v0.48 — Challenges sub-tabs**
- The Challenges page is split into **Daily**, **Side trials**, **Endless** (Gauntlet +
  Boss Rush) and **World Boss** sub-tabs with deep links (`#/challenges/<tab>`), progress
  badges, remembered selection and campaign glance shortcuts.

**Shipped in v0.47 — New scenarios: Capture the Flag, King of the Hill & Survive**
- **Three new side trials** (total 6): **The Twin Banners** (`trial-flag`, Warsong Gulch,
  unlocked by Black Temple) — capture the enemy banner and carry it home; **The Highmaul
  Throne** (`trial-hill`, unlocked by Ulduar) — first side to 6 points holding the central
  dais; **The Broken Rampart** (`trial-siege`, unlocked by Sunwell) — survive 7 rounds
  against three reinforcement waves.
- **Engine support**: new `flag` and `hill` objective types in `rules.js` (flag pickup in
  `moveUnit`, carrier-death banner reset in `handleDeath`, `flagPosition()` helper,
  round-end hill scoring with `enemyProgress`, win/lose checks), new themes (`warsong`,
  `highmaul`, `siege`), objective text/short labels, and AI goal-seeking for flags
  (grab/carry/return) and hill tiles.
- **Presentation**: canvas draws hill zone tiles with control colour/crown crest plus the
  banner stand/carrier and blue home-camp ring; battle header shows live flag state and
  Hill/Enemy scores; trial cards/pickers describe the new objectives.
- Tests **129/129** (3 new scenario tests + trial validation), smoke checks 6 trial cards
  and all new picker objectives in the seeded save; docs updated.

**Shipped in v0.46 — World Boss & balance pass**
- **World Boss solo mode**: added the **Fel Reaver** (`fel-reaver`), a single massive
  Iron-type colossus with 150 base HP (284 HP at scale 1.35 with boss HP mult), 24 ATK,
  18 DEF and **Fel Inferno** (2-tile aura, 145% ATK, Burning 8 × 2). Unlock by clearing
  The Emerald Nightmare; dedicated picker/result/banner/glance strip; `src/worldboss.js`;
  `Save.isWorldBossUnlocked` / `applyWorldBossVictory` (first-clear +6 Renown/60 Gold/40 XP,
  replay rewards, fastest-round record, sanitise/NG+ behaviour) and `worldBossCleared` /
  `worldBossBestRounds` save fields. Tested with a Link-50 endgame warband (winnable).
- **HP & RPS balance pass**: `HP_MULT = { creature: 1.15, boss: 1.4 }` — all player bosses
  and enemy bosses +40% HP, enemy minions +15% HP; `SUPER_EFFECTIVE = 1.35`,
  `NOT_EFFECTIVE = 0.75` (was 1.5 / 0.67). Battles lengthened from 3–6 to mostly 5–8
  rounds; AI campaign still clears **21/21**; fresh-roster probe now loses only Sunwell
  at Link 0. Updated all UI text/help/type hints to +35% / −25%.
- 49 units (28 recruitable + 20 enemy-only commanders + Fel Reaver world boss), 49 SVG
  portraits; tests **126/126** (new world boss save/battle test), smoke green (world boss
  banner locked on fresh save, solo Fel Reaver picker unlocked in seeded save, 49 codex
  entries).
- **Deferred by request**: deterministic **facing + guard/parry/block/dodge** system
  (no RNG accuracy) — see Future ideas.

**Shipped in v0.45 — Book II complete: 21 acts, 3 per element**
- **Acts 18–21**: **Assembly of Iron** (Steelbreaker — Iron), **Sanctum of Light** (Tirion
  Fordring — Holy), **Halls of Lightning** (Loken — Storm) and the campaign finale
  **Hellfire Citadel** (Archimonde — Fel, assassinate objective), with new themes
  (`assembly`, `sanctum`, `lightning`, `hellfire`), 4 SVG portraits, 8 new pre-fight
  skirmishes and events.
- Campaign reaches **21 acts / 63 battles** with exactly **3 acts of each of the 7
  elements**: Fire 3, Frost 3, Storm 3, Iron 3, Holy 3, Fel 3, Shadow 3. 48 units
  (28 recruitable + 20 enemy-only commanders), 48 portraits.
- Balance: sequential AI campaign wins **21/21**; every act has an owned counter and a
  threatened defender; fresh-roster probe loses Sunwell/Dragon Soul at Link 0 and wins the
  rest. Tests 129/129, smoke green (21 cards, 21 facilities, 48 codex entries).

**Shipped in v0.44 — Book II continues**
- **Acts 14–17**: **The Iron Crucible** (Oregorger — Iron), **Halls of Valor** (Odyn —
  Holy), **The Nexus** (Malygos — Frost) and **Throne of Thunder** (Lei Shen — Storm), with
  4 new bosses, unique themes (`nerub`, `valhalla`, `nexus`, `thunder`), 4 SVG portraits,
  8 new skirmishes (reusing existing enemy-only commanders) and new battlefield events.
- Campaign now **17 acts / 51 battles**, 44 units, 44 portraits; balance 17/17 sequential,
  every act has an owned counter and a threatened defender; 126 tests; smoke updated for
  17 cards / 44 codex entries / 17 facilities.

**Shipped in v0.43 — Book II begins: Holy & Iron**
- **7-element cycle**: added **Holy** (Holy → Fel → Shadow → Fire → Frost → Storm → Iron →
  Holy). Iron now breaks Holy instead of Fel; Holy banishes Fel. Halion is retagged as the
  third **Fire** act boss.
- **7th champion — Aurelia · Dawnbringer** (Holy, perfect boss Whitemane): **Dawn** heals
  all allies 8 HP (12 evolved) and Silences enemies within 2 tiles for 1 turn; engine, AI
  use, preview, picker/warband and dedicated tests.
- **Acts 11–13**: **Blackrock Foundry** (Blackhand — Iron), **Scarlet Monastery**
  (High Inquisitor Whitemane — Holy), **Naxxramas** (Sapphiron — Frost) with new bosses,
  unique themes (`blackrock`, `scarlet`, `naxx`), 3 new SVG portraits, 6 new pre-fight
  skirmishes, campaign stories and events.
- Campaign is now **13 acts / 39 battles**; balance 13/13 with Link accumulation; tests
  cover 13 acts, 7 elements, 40 units; README/PLAN updated; smoke updated for 13 cards /
  13 facilities / 40 codex entries / 7 champions (129 tests).

**Shipped in v0.42**
- **Battle exit safety & sharing**: topbar navigation during a live battle now confirms
  before retreating (cancelling keeps the fight open), `beforeunload` guards refresh/close
  while a battle is unfinished, and every result overlay gets a **Share result** button
  (Web Share / clipboard fallback with structured result text).
- **Sixth champion — Vexis · Fel Brand**: Fel-affinity champion paired with Illidan
  (`felbrand` status effect: enemies within 2 tiles become Vulnerable +25% for 2 turns;
  Link-100 evolution reaches 3 tiles). Engine implementation, preview, AI use policy,
  picker/warband support, colour-coded card and dedicated engine test; champion count 5→6.
- **Third side trial — The Shattered Runes**: capture-objective trial unlocked by Black
  Temple with 3 rune tiles and `need: 8`; data/test validation extended to capture trials
  and a dedicated capture-trial engine test.
- **More enemy champions**: late-game skirmishes now carry Brenna (Ulduar), Vexis (Sunwell),
  Oren (Dragon Soul), Kaelen (Ruby Sanctum) and Mira (Emerald Nightmare) on cultist units,
  demonstrating every champion skill on the enemy side without disturbing the 10-act
  campaign balance.
- **PWA, offline & security**: `manifest.webmanifest` + SVG app icon; network-first service
  worker (`sw.js`) registered from `main.js` with offline shell fallback; external
  `boot-guard.js`; Netlify `_headers` with strict CSP (`script-src 'self'`), nosniff,
  referrer/permissions/frame policy.
- **Ambient loop & accessibility**: procedural low-volume WebAudio ambient bed toggled by
  the existing Sound setting (resumes on first gesture, stops cleanly when muted); skip
  link, `:focus-visible` outlines, live regions for banner/result, and global
  `prefers-reduced-motion` handling.
- **Docs audit**: PLAN/README refreshed to reality — 10 acts / 30 battles, 6 champions,
  3 side trials, 123 tests, 3 save slots, sound/ambient shipped, battle exit guard noted,
  stale "8/8 acts"/"no sound"/"one save slot" claims removed.

**Shipped in v0.41**
- **Warband management page**: moved **Training Grounds** (Train with Produce / Rest with
  Gold per owned boss) and **Champions** (ranks, XP bars, affinity) from Market into the
  **Warband** page via shared `trainRowsHtml()` / `championRowsHtml()` builders and
  `showMap('warband', true)` re-renders. Warband now shows Gold/Produce resource chips,
  the roster strip, and both management cards; Market is now titled **Market** and keeps
  Farmstead, held items and minion recruitment. Removed all Market train/rest listeners;
  help/README copy updated. Smoke asserts Warband has 3 training rows + 6 champion rows
  on a fresh save, Market has zero train/rest/champion rows, and training/rest still
  apply Gold/Produce/XP/Energy correctly from the Warband page (129/129 unit tests,
  zero console errors).

**Shipped in v0.40**
- **Navbar pages instead of popups**: topbar now owns all navigation — Campaign,
  Warband, Challenges, Realm, Market, Codex, Chronicle, Medals (live `earned/total`
  counter) and Help — with active-link highlighting (`markNav`) and deep-linkable hash
  routes. `#/market`, `#/codex`, `#/chronicle`, `#/medals` and `#/help` render as full
  `.page-screen` pages with page headers and `← Campaign` links; `openMarket/Codex/
  Chronicle/Medals` modals were replaced by `showMarket/showCodex/showChronicle/
  showMedals`. Help content was extracted to `helpBodyHtml()`/`bindHelpActions()` shared
  by the Help page and the existing first-battle auto-help modal (`openHelp` retained so
  it overlays a fight without losing it). Campaign map header keeps only Continue +
  resources; internal map tabs and tool buttons were removed, and Warband/Challenges/
  Realm use page headers instead of the repeated game hero. Mobile topbar wraps with a
  horizontally scrollable nav row. Smoke updated to navigate topbar links and assert the
  new page selectors/states — all flows green, zero console errors, 129/129 unit tests.

**Shipped in v0.39**
- **Combat inspect tooltip UX**: `#inspect-card` is now a persistent, independently
  scrollable tooltip (`inspect-head` + scrollable `.inspect-body`, max-height 340px)
  with a clear **✕** button and Esc/right-click clearing. Hovering a unit switches
  inspection; moving off the board or across empty tiles no longer clears it, so the
  player can scroll the details and keep hovering/reading enemies. Scroll position is
  preserved across `refresh()` re-renders via `ui.inspectScroll`; sidebar and inspect
  body get visible custom scrollbars; battle sidebar is sticky viewport-height on
  desktop. Smoke tests assert scrollable tooltip, persistence off-board, and clear
  button; zero console errors, 129/129 unit tests.

**Shipped in v0.38**
- **War-map split into tabbed screens**: `showMap(section)` now renders one focused view at
  a time under a compact shared header — **Campaign** (`#/map`, acts + difficulty +
  challenges glance), **Warband** (`#/warband`), **Challenges** (`#/challenges`: daily,
  side trials, gauntlet, Boss Rush) and **Realm** (`#/realm`: upgrades + kingdom
  facilities). Tabs are hash-routed, deep-linkable, and persist through modal refreshes
  (`app.mapSection`). The big hero title/intro block was compacted: title + primary
  Continue CTA + compact tool buttons on one row, resource line below, then tabs; the
  lede copy was removed from the map. Challenges/Realm modal hubs from v0.37 were
  replaced by these full screens. Smoke tests updated for tab navigation and portrait
  counts (Warband 3, Campaign 10, chronicle min 10) — all flows green, zero console
  errors, 129/129 unit tests.

**Shipped in v0.37**
- **War-map declutter / UI cleanup**: extracted the daily-trial, side-trial, gauntlet and
  Boss Rush blocks into a **Challenges hub modal** (`openChallenges`) and the realm
  upgrades + kingdom facilities into a **Realm hub modal** (`openRealm`); the map now
  shows the hero header (with Difficulty + menu buttons), campaign acts, a compact
  `map-glance` strip summarizing Daily/Side Trials/Gauntlet/Boss Rush with an Open
  Challenges button, and your warband. Shared section builders (dailyBannerHtml,
  trialsGridHtml, gauntletBannerHtml, bossrushBannerHtml, buildingGridHtml,
  realmFacilitiesHtml) keep modal contents identical to the old map; hub actions refresh
  both modal and map (`showMap(true)` preserves scroll). Smoke tests updated to exercise
  both modal hubs and all previous flows; zero console errors.

**Shipped in v0.36**
- **New Game+ enemy affixes**: `NG_PLUS_AFFIXES` (`swift` at NG+1 +1 Move, `warded` at
  NG+2 +3 DEF, `vampiric` at NG+3 15% attack lifesteal, `frenzied` at NG+5 +10% ATK),
  exposed through `affixesForNgPlus`. `makeUnit`/`createBattle` apply cumulative affixes to
  enemy units (and every dynamic spawn: reinforcement waves, gauntlet waves, Boss Rush
  bosses, Deathwing's brood); `performAttack` sums Vampiric lifesteal with the Vampiric Fang
  relic. Picker enemy panel shows active NG+ affix chips, enemy unit cards show each
  affix, help explains thresholds; engine test covers unlock levels, stat mods, lifesteal
  and that normal battles are unaffected.

**Shipped in v0.35**
- **Medals / achievements wall**: 17 permanent milestones (`MEDALS` / `MEDAL_BY_ID`)
  covering act clears (1/5/all), 10 skirmishes, 10/17 roster, Link 100, Level 5, 4/8 relics,
  all champions Rank 3, both trials, a Daily clear, 5/10 gauntlet waves, Boss Rush clear and
  New Game+. `medalMetrics`, `syncMedals` (called automatically from `persistSave`) and
  `medalStatus` persist earned medals in `save.medals` (sanitised, exported/imported, kept
  through NG+ even if metrics reset). War-map **Medals N/17** button opens a grid modal
  with earned badges, progress bars and descriptions; smoke checks 17 cards/0 earned on a
  fresh save and First Blood (1/17) after Act 1; engine test covers every metric threshold,
  permanence, auto-sync and sanitising.

**Shipped in v0.34**
- **Rich selected/inspected unit information**: `unitCardHtml` now shows unit meta
  (Link/Lv/Energy for friends, enemy commander label), HP + Shield, status tags with
  tooltips and plain-language status notes, effective stats with high-ground/rooted
  markers, standing-tile effect card, element strong/weak chips plus a direct
  damage-modifier comparison against the active opposing unit, Boss Skill shape/range/
  power/cooldown/effects, phase-2/recruit/protect warnings, champion rank + XP bar +
  affinity/perfect-boss line, and existing relic/item tags. Clicking any unit in idle
  selects it in the Inspecting panel; inspected units overlay their next-turn attack
  range on the canvas (blue for allies, orange for enemies). `STATUS_INFO` metadata is
  tested and the smoke run verifies active-card, click-to-inspect and enemy panels.

**Shipped in v0.33**
- **More animations & VFX**: `useBossSkill` now emits a `skillfx` event with the affected
  tile area + element, rendered as fading coloured area flashes (`drawSkillFx`); kill
  events carry `bossId/team/unitType` and leave shrinking, fading portrait ghosts
  (`drawDeaths`); damage events drive attacker lunges and victim hit wobble, shield-absorb
  sparks, enhanced glowing projectile trails (halo orb), plus existing bursts/shake/ambient
  particles. Tests validate skillfx tiles, trail origin fields and kill portrait metadata;
  smoke renders every battle with zero console errors.

**Shipped in v0.32**
- **Act 9 & 10 / new regions**: The Ruby Sanctum (Halion, rout objective, ruby theme, 5 enemies)
  and The Emerald Nightmare (Xavius, assassinate objective, emerald theme, round-3
  all-Vulnerable event), with 2 prefights each. Four new enemy commanders (`baltharus`,
  `saviana`, `nythendra`, `ilgynoth`), two new act bosses (`halion`, `xavius`), 6 new
  portrait SVGs (37 total), story prologues, theme palettes `ruby`/`emerald` and balance
  lineups. Prefight/data/theme/campaign tests extended to 10 acts / 20 skirmishes.
- **More champion/skill mechanics**: **Rooted** status (`root` refreshing; `moveRange=0`;
  still acts; cleansed by Mend/Full Restore; pips/tags/help; skills from Baltharus, Halion,
  Xavius), plus fifth champion **Mira · Void Pull** (`voidpull` pulls every enemy within
  3 tiles 1 tile toward her; evolution at perfect boss Xavius Link 100 extends to 4;
  enemy-affecting champion skill; previews/tests).
- **Additional challenge mode — Boss Rush**: `src/bossrush.js` (unlocked after clearing The
  Dragon Soul) chains every act boss (with one minion each, scaled 80% of act scale) in one
  battle with no healing; `bossrush` objective spawns the next boss at round start via
  `spawnNextBossrushBoss`, wins only after all bosses, loses on wipe. Save tracks
  `bossRushBest`/`bossRushCleared`; `applyBossRushResult` pays 12 Gold and 4 XP per
  defeated boss (+10 base XP, Heroic +5 Gold), farm/realm Produce, +1 Renown for a new best
  on a failed run and +5 Renown on the first full clear. War-map Boss Rush banner, shared
  picker, `Boss X / N · cleared` progress, win/loss result overlays, help copy and engine
  tests (encounters, progression, wipe, rewards, sanitising).

**Shipped in v0.31**
- **Animation polish**: `battleView` keeps per-unit visual positions and eases them toward
  current tiles (`updateVisualPositions`, ~55ms time constant) so movement, knockback,
  pulls and summons glide; units bob idly with deterministic phase and their shadow stays
  grounded; damage events now include `fromUid/fromType/fromX/fromY` and spawn element-
  coloured dotted trails + glowing orbs (`drawTrails`) from attacker to target. Engine test
  validates the trail payload; smoke plays battles cleanly with zero errors.

**Shipped in v0.30**
- **Visual polish**: `THEMES` palettes and ambient particle styles (`embers`, `snow`,
  `fel`, `sand`, `wind`, `stars`, `motes`, `ash`) assigned to all 8 acts, inherited by
  their pre-fights, trials, and the gauntlet arena. `battleView` now draws themed wall/floor
  colours, deterministic ambient particles behind units, particle bursts for damage/
  heal/kill/phase/break/revive/recruit/status events, and subtle screen shake on strong
  hits, kills and phase transitions. Tests assert every stage/trial/prefight/gauntlet maps
  to a valid theme palette and all 8 acts are distinct; smoke renders battles cleanly with
  zero console errors.

**Shipped in v0.29**
- **Champion / Warlord ranks**: save `championXp` map (sanitised, capped at
  `CHAMPION_RANK_XP=[0,20,50,90,140]`); `championRankInfo/Of/grantChampionXP`; every
  campaign/prefight/trial/gauntlet XP award also grants XP to unique champions in the
  squad and returns `championXpGains`; ranks stack on the paired boss in `makeUnit`
  (+2% HP/ATK per rank above 1 via `CHAMPION_RANK_BONUS`, passed through
  `createBattle({ championRanks })`). Picker champion options/notes, battle unit-card
  notes, Market & Training Champion ranks section with XP bars, result "Champion growth"
  notices; help/README/PLAN updated. NG+ keeps champion ranks. Tests cover thresholds,
  sanitising, all reward hooks, paired-boss scaling, and smoke checks the champion rows
  and three Rank 2 champions after Act 1.

**Shipped in v0.28**
- **Pre-fight skirmishes & many new bosses**: 16 new enemy commanders (`garr`, `geddon`,
  `anubarak`, `marrowgar`, `supremus`, `gorefiend`, `ossirian`, `viscidus`, `anshal`, `nezir`,
  `algalon`, `vezax`, `brutallus`, `felmyst`, `hagara`, `ultraxion`) each with stats, signature
  skills and newly authored SVG portraits (31 total). Every act now has two skirmishes
  (`PREFIGHTS`, 16 total) with unique maps, intros, 3-line prologues and scales from 0.55 to
  1.25; save `prefights` tracks clears, `isPrefightUnlocked` chains them, and
  `isStageUnlocked` gates each act boss behind both skirmishes. `applyPrefightVictory` pays
  Link (+5 base, +Shrine/realm/facility/Perfect Link), Gold, XP, Produce and 1 Renown on
  first clear. War-map act cards show skirmish pills, progress and a CTA pointing at the next
  skirmish or boss; squad picker/result overlay support prefight stages; NG+ and save
  sanitising reset/filter prefights. New test verifies data validity, progression gating,
  rewards, and a full 16-skirmish + 8-boss balance simulation; smoke plays Act 1's three
  battles end-to-end.
- **Testing reset commands**: `window.__conquestReset()` wipes the active save slot,
  `window.__conquestResetAll()` wipes all three slots; both reset app state, sound setting
  and return to a fresh war map. Exposed on `window.__conquest.resetProgress` too, documented
  in README/help, and covered by the smoke run.

**Shipped in v0.27**
- **Audio polish**: `src/audio.js` — original zero-asset WebAudio synth (oscillator/noise
  tones for hit/strong/kill/heal/buff/debuff/phase/break/recruit/revive/victory/defeat/
  move/skill/click) with lazy context, user-gesture resume and try/catch safety. Save
  `sound` flag defaults off, sanitised, persisted; battle header **Sound** toggle wired to
  `setSoundEnabled`; app maps battle events to one sound per category (deduped, no AoE
  stacking), plays victory/defeat in `finishBattle`, move clicks, and enemy moves/skills.
  Help/README/PLAN document it; engine test covers save default/sanitise + headless audio
  safety; smoke verifies off→on→off persistence.

**Shipped in v0.26**
- **Two-phase finale boss**: `BOSSES.deathwing.phase2` — once per battle, when enemy
  Deathwing would fall he rises as **Deathwing, the Worldbreaker** at 45% HP, +5% ATK,
  cooldown reset, and summons two Flamewakers on free tiles. Shared `handleDeath` handles
  revive/phase2/recruit/kill ordering; assassinate only wins after phase 2 falls. UI:
  `2-PHASE` picker tag, `PHASE 2` unit-card tag, red phase aura + floaty on canvas,
  enemy list indicator, updated help. Act 8 scale retuned 1.25 → 0.95 to keep the AI
  sequential campaign 8/8 while the fresh-roster probe still loses the finale. Engine
  test covers phase transition, stats, summoned brood, spawn uniqueness and second-phase win.

**Shipped in v0.25**
- **Expanded held items**: Full Restore (45g, heals 40 + cleanses Slow/Burn/Silence/
  Vulnerable once at ≤50% HP), Revive Sigil (50g, revives once at 30% HP via a shared
  `handleDeath` used by attacks, Burn and lava), Calling Horn (45g, adds an AI-controlled
  Ghoul ally `h0` with `npc`/`summoned` flags on the nearest free spawn tile at battle
  start, included in turn order). Canvas revive floaty, shop/stock/sanitise support via
  the existing item system; tests cover all three triggers and the shop count/stock list.

**Shipped in v0.24**
- **Field recruitment**: enemy entries marked `recruit: true` (Act 1 Flamewaker, Act 2 Ghoul,
  Act 3 Cultist, Act 5 Stormcaller) become `recruitTarget` units in battle. Killing one
  emits a `recruit` event (teal dashed ring + plus badge on canvas, `RECRUIT` tags in the
  picker enemy list/unit card and a floaty); on victory `finishBattle` passes defeated
  recruit bossIds into `applyVictory`, which adds each previously unowned minion to the
  roster at Link 10% and returns `recruited`. The result overlay shows the new field
  recruit(s). Market hiring remains as the paid alternative. Tests cover flag coverage
  (all 4 minions), the kill event and victory bookkeeping; smoke verifies Flamewaker joins
  after Act 1 and updates roster-dependent checks.

**Shipped in v0.23**
- **Story prologues & Chronicle**: every campaign act has a 3-line `story` array with
  narrator lines and a speaker boss (validated by tests). The warband picker shows an
  open **Story prologue** details block with speaker medallions; the war map's
  **Chronicle** modal lists all 8 chapters — open ones reveal their story, cleared ones
  add their reward line as an outcome, locked ones hide spoilers behind the previous act
  name. Smoke verifies the chronicle modal (8 chapters, 7 locked, story lines, portraits)
  and the picker prologue.

**Shipped in v0.22**
- **Kingdom facilities** (Conquest-style per-realm commissions): `REALM_FACILITIES`
  (Bank +3 Gold, Granary +1 Produce, Dojo +2 XP, Shrine +1 Link) assigned one per cleared
  act in `save.realmFacilities` (sanitised to cleared acts/valid ids; reset on New Game+).
  War-map Kingdom facilities grid with per-act selects and an active-bonus summary;
  `realmFacilityTotals` feeds `applyVictory`, `applyTrialVictory` and
  `applyGauntletResult` (campaign/trial Link included; gauntlet gets Gold/Produce/XP).
  Engine tests cover unlocking, toggling, stacking, sanitising and NG+ reset; smoke
  commissions the Bank for Molten Core after Act 1.

**Shipped in v0.21**
- **Energy / stamina & resting**: `ENERGY_MAX=5`, `ENERGY_BATTLE_COST=1`,
  `ENERGY_BENCH_RECOVERY=1`, `REST_COST=10`, `REST_AMOUNT=2`; save `energy` map
  sanitised/clamped. `startBattle` spends 1 Energy per deployed boss (campaign/trial/
  gauntlet; daily fixed warband exempt), pickers show Energy and drop/disable 0-Energy
  bosses as Resting, winners recover 1 Energy for every benched boss in
  `applyVictory`/`applyTrialVictory`/`applyGauntletResult` (returned as `rested`), and
  Market & Training rows show Energy with a Rest button (`restBoss`). Map roster cards,
  picker cards, help, smoke and engine tests updated.

**Shipped in v0.20**
- **Endless Gauntlet** (M3 meta mode): `src/gauntlet.js` with deterministic escalating waves
  (`gauntletWave`: 2→6 enemies, +12% scale per wave, boss wave every 3rd with a boss from
  the roster, unique right-side spawn spots) on a dedicated arena map. Rules: new
  `gauntlet` objective never wins from clearing a wave; `checkResult` sets
  `gauntletPending`; `startRound` spawns the next wave with unique uids; wiping loses.
  Save: `gauntletBest` record, unlock after Act 3 (`isGauntletUnlocked`),
  `applyGauntletResult` paying 6 Gold + 4 XP per cleared wave (10 base XP, Heroic +5 Gold),
  Produce from farm plots and +2 Renown for a new best (0 waves pays nothing). UI:
  war-map Gauntlet banner with best record/lock state, shared picker support, wave
  progress (`Wave X · N cleared`), gauntlet result overlay with rewards/best and retry;
  smoke checks fresh lock banner + seeded unlocked picker. Tests cover wave determinism,
  map validity, wave advance and rewards/sanitising.

**Shipped in v0.19**
- **Champion/Warlord evolution**: each champion has a `perfectBoss` (Kaelen→Ragnaros,
  Brenna→Patchwerk, Sable→Al'Akir, Oren→Sindragosa) and an `evolve` skill block; pairing
  the two at Link 100 sets `championEvolved`, upgrading Rally to +45% / Bulwark to 18 /
  Windstep to +3 / Mend to 18 HP + cleanse through `championSkillFor` in the engine and
  unit cards/picker hints.
- **Minion recruitment**: `MINION_RECRUITS` (Flamewaker 35g after Molten Core, Ghoul 40g
  and Cultist 45g after Icecrown, Stormcaller 50g after Four Winds); `canRecruitMinion`,
  `recruitMinion`, `minionRecruitInfo` add hired minions to the roster at Link 10% (once
  each) and deduct Gold. Market & Training gained a Recruit minions section; the boss
  count now covers all 15 units; hired minions work everywhere including XP/training,
  relics, items, ascension and the codex. Tests + smoke coverage.

**Shipped in v0.18 — Pokémon Conquest mechanics audit pass**
- **Champion type affinity + Perfect Link**: each champion has an element (Kaelen/Fire,
  Brenna/Iron, Sable/Storm, Oren/Frost); pairing a champion with a same-element boss marks
  a Perfect Link and grants +2 extra Link per campaign/trial victory. UI hints on the
  picker, tags in warband/unit cards and result rows; battle stat effect intentionally
  omitted because the AI balance campaign is tuned around base stats.
- **Mid-Link evolution**: Link 50–99 grants +8% HP/ATK (`EVOLUTION`), replaced by the
  existing +10% Ascension at Link 100; evolved medallion ring/✦, canvas halo, roster/
  picker/codex/card tags and result `EVOLVED ✦` notice.
- **Held items shop**: Potion (20g, auto-heal 25 HP once at ≤50%), Guard Charm (25g,
  starts with a 15 Shield), Omni Booster (35g, +3 ATK/+3 DEF). `save.items`/`itemEquip`
  sanitised and stock-limited; equip on the picker, consumed at battle start via
  `consumeItemForBattle`; engine effects in `makeUnit`/`damageUnit`; Market section and
  battle item card blocks; smoke covers equip, battle application and consumption.

**Shipped in v0.17**
- **New Game+** (M3): `save.ngPlus` (sanitised 0–10) with `canBeginNewGamePlus` /
  `beginNewGamePlus` (requires all 8 acts cleared; resets `cleared` only, keeping roster,
  Link, levels, relics, equipment, buildings, renown, gold, produce, farm, trials and
  daily record). Enemy scale is multiplied by `1 + 0.15×ngPlus` in `createBattle` on top
  of stage scale and Heroic, with player stats untouched; campaign victories pay +5 Gold
  per NG+ level. War map shows the NG+ badge, a confirm-guarded Begin New Game+ button
  when complete, picker/battle headers show NG+, and result copy explains the next lap.
  Engine/save tests cover gating, kept progress, scaling/clamping and Gold bonus.

**Shipped in v0.16**
- **Economy, farming & levelling** (M3): `gold`, `produce`, `farm` plots (0–3) and per-boss
  `xp` in the save (sanitised, slot-aware, exported/imported). Campaign and trial victories
  award Gold, Produce per plot and XP to every participant (Heroic adds bonuses); per-boss
  levels 1–5 (thresholds 0/20/50/90/140) add +2 HP / +1 ATK per level in `playerStats`,
  `makeUnit` and `createBattle({ levels })`, stacking with Link, Ascension, facilities and
  relics and never applying to enemies. New war-map **Market & Training** modal buys farm
  plots (30/60/100 Gold), buys Produce (15 Gold), and spends Produce to train bosses
  (+15 XP). Map roster/picker/codex show level + XP bars; result overlays show Gold/Produce
  and level-ups. Engine + smoke tests cover spoils, thresholds, purchases, training and UI.

**Shipped in v0.15**
- **Side Trials with escape & protect objectives** (M2): `TRIALS`/`TRIAL_BY_ID` with two
  unlockable missions (`trial-escape` after Icecrown, `trial-protect` after Four Winds).
  Engine: `state.gates`, `state.allies` as AI-controlled player-team NPCs (`npc`/`protected`),
  `checkResult` for escape (all living players on gate tiles) and protect (ally death loses;
  hold out `rounds` or rout wins), AI gate-seeking goals. UI: war-map Side trials cards,
  shared warband picker support for trial ids, gate portal rendering + protected ally ring
  and tags, objective progress (`Gate X/Y`, `Hold X/Y`), NPC auto-turns in the battle flow,
  trial-specific result overlays, Link + Renown rewards with once-per-trial first-clear
  bonus and save `trials` sanitising. Engine tests + smoke checks for trial cards/picker.

**Shipped in v0.14**
- **Multiple save slots** (M3): 3 independent slots — slot 1 keeps the legacy key,
  slots 2/3 use `.s2`/`.s3`; active slot stored in `conquest-of-azeroth.slot` with
  fallback to slot 1 when garbage. `loadSave/persistSave/resetSave/slotInfo` are slot-aware;
  the How to play Save data panel shows per-slot progress, switches slots (resetting the
  app state and returning to the map) and the war map shows the active slot. Node tests
  use an in-memory localStorage to cover key isolation, reset scope, slot info and meta
  validation; smoke verifies the 3-slot UI.

**Shipped in v0.13**
- **Daily Trial** (M3 meta mode): `src/daily.js` derives a deterministic daily challenge
  from the local date (stage, 4 unique bosses from the 11-boss pool, unique champion
  assignment, fixed Link 80, Normal). War-map banner shows today's challenge and squad;
  `Start daily trial` launches a flagged battle with your relics/upgrades, result overlay
  is daily-specific, and `recordDaily` persists the day's cleared/best result in the save
  and awards +2 Renown once per day for the first win. Engine tests cover determinism,
  validity, date keys, Renown-once rules and save sanitising; smoke checks the banner.

**Shipped in v0.12**
- **Boss Codex** modal from the war map: all 15 unit entries with portrait, epithet,
  element, bound/starter/claim/minion status, computed stats for owned bosses (Link,
  Ascension, realm upgrades), skill + cooldown, lore blurb, equipped relic and act/region
  reward line. Tested in the headless smoke run (15 cards, 3 owned on a fresh save).

**Shipped in v0.11**
- **Renown & realm upgrades** (M3): victories award Renown (`firstClear 4 / replay 2 /
  Heroic +2`), sanitised in the save; three facilities (Forge +1 ATK/lvl, Bastion +4 HP/lvl,
  Shrine +2 Link/win/lvl) with rising costs and 3 levels each, bought from the war map's
  Realm upgrades panel and shown in the battle result. Forge/Bastion apply to player stats
  in `playerStats`/`makeUnit`/`createBattle({upgrades})` and never to enemies; Shrine boosts
  `applyVictory` Link gains. Smoke covers the panel and buying Forge after Act 1.

**Shipped in v0.10**
- **Save export/import as text** (M3): `exportSaveText()` / `importSaveText()` in the save
  layer (imports always run through `sanitise`, rejecting malformed JSON/arrays/primitives);
  a Save data panel in **How to play** with Export / Import buttons, a textarea and status
  message; import replaces the live save, persists it and returns to the war map.
  Engine tests cover round-tripping and sanitising dirty imports; smoke verifies export.

**Shipped in v0.9**
- **Ascension at Link 100** (M3): `ASCENSION` constants (+10% HP/ATK, +15% skill power,
  −1 skill cooldown min 1); player units with link 100 get `ascended`, `playerStats` and
  `makeUnit` apply the stats (stacking with relic cooldown reduction, floored at 1),
  previews/skill damage/AI scoring use `skillPowerOf`, and the gold medallion/tag/halo
  + result "ASCENDED ★" feedback are wired through map, picker, warband list, unit cards,
  queue, canvas and the smoke-seeded roster.

**Shipped in v0.8**
- **Relics** (M3): 8 relics, one unlocked per act clear; equip one per boss on the warband
  picker (one boss per relic, persisted in `save.equipment`, validated in `sanitise`).
  Effects: +ATK, +max HP, +DEF, +Move, +Range, −1 Boss Skill cooldown (min 1), 15% basic
  attack lifesteal (Vampiric Fang), and a +20 HP/+4 ATK shard. Shown on map roster cards,
  warband list and unit cards; applied in `makeUnit` for player units only.

**Shipped in v0.7**
- **Destructible cracked walls** (`x`, 20 HP) on the Ulduar and Sunwell maps: block
  movement and LOS/beams until broken, can be targeted by basic attacks in Attack mode
  (with damage preview) or chipped by skill blasts in their area, then become floor.
  Canvas renders fissures + an HP bar; crack/break floaties; engine, preview and LOS
  tests; campaign balance re-verified.

**Shipped in v0.6**
- **Difficulty select**: Normal / Heroic (×1.15 enemy HP/ATK via the battle scale, persisted
  in the save, shown in the picker power readout and battle header); sanitising tested.
- **Battlefield events** scheduled per act: Ulduar's whispers Silence every unit for round 3,
  and Dragon Soul's lava eruption turns `(4,6) (5,6) (6,7)` into lava at round 3. Terrain
  events are persistent; status pulses use the normal status/expiry rules; both log and are
  validated by data-integrity tests.
- **Enemy intent prediction**: hovering an enemy in battle shows its deterministic next-turn
  plan in the Inspecting card (`predictAiIntent()` clones the battle so live state is never
  touched), including champion skills, target/attack damage and skill hit lists.

**Shipped in v0.5**
- **High ground** terrain (`^`, +25% outgoing damage; previews and AI scoring include it,
  rendered as a raised gold-rimmed dais in Acts 3 and 7).
- **Reinforcement waves** (Act 5 survive act: ghouls at round 3, Stormcaller at round 5;
  nearest-free-tile fallback, unique uids, battle-log notice, picker note).
- **Skill effects**: **pull** (Deathwing's Cataclysm drags enemies 1 tile closer), **drain**
  (Illidan's Shear heals 25% of damage dealt, capped at max HP), **cleanse** (Oren's Mend
  strips Slow/Burn/Silence/Vulnerable while keeping shields and buffs).
- **Enemy Threat overlay** (header button + T key): highlights every tile an enemy could
  attack next turn from any reachable position; pure `threatTiles()` helper + engine tests.

**Remaining for M2**
- More objective variety: escort variants beyond the six side trials remain open.
- Battlefield variety: frost zones and other act-specific mechanics.
- More skill shapes (summons) and a two-boss finale act.

### M3 — Campaign & collection
*Goal: give the loop between battles weight.*

- ~~**Kingdom management**~~ — shipped in v0.11 as Renown + Forge/Bastion/Shrine realm upgrades (Market/relics already shipped in v0.8).
- ~~**Relics**~~ — shipped in v0.8 (8 relics unlocked per act, equipped per boss).
- ~~**Ascension**~~ — shipped in v0.9 (automatic at Link 100 with gold medallion + skill upgrade).
- **Mid-battle recruiting**: optional side objective to recruit a lesser boss.
- **Story beats**: short dialogue vignettes before/after each act; ~~boss codex~~ shipped in v0.12.
- **Conquest systems still open**: audio/art polish and additional boss mechanics.
- ~~**Daily seeded challenge**~~ — shipped in v0.13 as the Daily Trial (fixed squad/map,
  once-per-day Renown); endless gauntlet and New Game+ affixes remain open.
- ~~**Multiple save slots**~~ shipped in v0.14; ~~save export/import~~ shipped in v0.10.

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
  and stalemates. Act 1 was set to 85% enemy power after the AI player lost 10 of 16 test
  lineups at 100%; v0.63 eases it further to 80%.
- **v0.50 balance**: Book III scales climb from 1.42 to 1.55 while the sequential AI
  campaign still wins **28/28** acts; the fresh-roster probe still loses only Sunwell at
  Link 0 and wins the new acts.
- **v0.63 balance pass**: eased Act 1 from 0.85 to 0.80 enemy power; lowered Ulduar's
  shrine-domination target from 5 to 4; raised mid/late Act 11–28 scales from 1.15–1.55 to
  **1.22–1.65** (with light nudges to Acts 3–7 and 9–10) so late fights stop ending with
  four untouched survivors. Fixed the balance probe label (`/4` → `/${CHAMPIONS.length}`,
  now reports **7/7** rotations). Sequential AI campaign remains **28/28**; prefight
  balance remains **56/56**; fresh-roster probe now loses only Dragon Soul at Link 0 among
  early/mid acts (late Link-0 acts naturally drop off). Heroic stays +15%.
- **v0.46 balance**: HP_MULT (+15% creatures, +40% bosses) and softened type swings
  (+35% / −25%) established the base curve; the sequential campaign still wins **21/21
  acts** at that point, with most fights lasting 5–8 rounds. World Boss (solo Fel Reaver,
  scale 1.35) is winnable with a Link-50 endgame warband.
- **Current enemy power by act (v0.63)**: 0.80, 1.0, 1.08, 1.12, 1.12, 1.18, 1.22, 0.95,
  1.30, 1.32, 1.22, 1.25, 1.26, 1.28, 1.30, 1.35, 1.36, 1.38, 1.35, 1.42, 1.45, 1.50,
  1.52, 1.54, 1.56, 1.58, 1.60, 1.65.
- **New-mechanic coverage**: cone targeting/hits, knockback (incl. blockers and diagonal
  targets), pull, drain, cleanse, Burn (tick timing, expiry, Fire immunity), Silence
  (skills, champion skills, AI planning, expiry), Vulnerable (damage formula, preview,
  expiry), Undo, water (movement/knockback blocked, LOS/ranged attacks pass), high ground
  (damage + preview + AI value), capture/survive objectives (scoring, contention, win/lose
  timing), reinforcement waves (timing, once-only, occupancy fallback, unique uids), AI
  capture pathing, threat tiles, and enemy champion use all have dedicated engine tests;
  an invariant test checks every offered skill target on every act map actually hits at
  least one enemy. A balance test fails if the AI campaign ever stops being 28/28 winnable.
- **Known limitations of v0.78**: enemy champions cover several late-act and
  skirmish units but not every act; the Threat overlay covers basic attacks (not enemy
  Boss Skills) while the inspect panel shows the full predicted plan; Heroic adds Renown
  but no exclusive cosmetic/reward track; line-of-sight sampling can be blocked by walls
  that only clip a corner of a diagonal beam (rare and consistent); the PWA caches after
  first online visit and has no background sync/leaderboards; maps vary from 8×7 to
  12×10 (the canvas scales to the map's intrinsic ratio;
  gauntlet/Boss Rush/World Boss remain 10×9 arenas); this remains a free fan tribute using
  Blizzard's names.
- **Stalemate guard**: if both sides somehow avoid each other for 80 rounds the battle
  is declared a draw and treated as a defeat. The AI's path-field approach makes this
  practically unreachable (covered by tests).

## 8b. Future ideas / deferred
- **Deterministic facing + guard/parry/block/dodge (saved for later)**: not in Pokémon
  Conquest (which has no facing/accuracy/parry/block), but a possible depth layer here:
  units face their last move/attack direction; rear attacks get a bonus; front-facing
  units may spend a limited **Guard/Parry** charge to reduce the next hit; **Dodge** as
  deterministic evade tokens or speed thresholds rather than RNG accuracy, with all
  outcomes shown in the preview. Deferred by request; revisit after the 28-act campaign.
- World Boss variants / leaderboards, more side trials, additional act-specific terrain
  (frost zones, consecrated ground), and a PWA share card are also candidates.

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

1. ~~8+ acts shipped, each with a new tactical idea, all passing the AI-vs-AI
   termination test~~ — 8 acts done; the sequential AI campaign is asserted 8/8 in tests.
2. ~~At least three new skill shapes/mechanics and three new statuses, unit-tested~~ —
   cone, knockback, burn, silence, vulnerable done.
3. ~~Undo-move and keyboard controls~~ — both shipped.
4. ~~Objective variety live in at least two acts~~ — survive (Act 5) and capture (Act 4) live.
5. ~~Enemy champions and battlefield variety~~ — enemy champions, deep water, high ground
   and destructible cracked walls shipped.
6. `npm test`, `npm run balance`, `node scripts/smoke.mjs` all green; deployed to
   Netlify from `main` on merge (kept green every milestone).
