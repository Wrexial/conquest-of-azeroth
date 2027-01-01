# Conquest of Azeroth

**A tactical boss-battler in the spirit of Pokémon Conquest, starring World of Warcraft raid bosses.**

You are a commander who has learned to bind raid bosses to your banner. Defeat each
realm's master in turn-based grid combat, break their bond, and press them into your
own warband. Every boss has **one element, one signature skill and one weakness** —
learn the cycle and the realms fall in order.

🎮 **Play online:** <https://conquest-of-azeroth.netlify.app>

![Town map](docs/screenshots/map.png)

## Highlights

- **Turn-based squad tactics on variable maps (8×7 to 12×10)** — units act in Speed order; each may move
  once and act once per turn (attack, Boss Skill on cooldown, or a champion's one-use skill).
- **A readable seven-element cycle** — Fire → Frost → Storm → Iron → Holy → Fel → Shadow
  → Fire. Hit the element you beat for **+35%**; the one that beats you deals **−25%**.
- **47 bosses you can field** (3 starters, all 28 act masters and 16 recruitable minions),
  plus 23 enemy-only commanders including three solo **world bosses** — each with
  its own stats and signature skill: plus-shape blasts, piercing beams and lines, **cone**
  sweeps, self-centred auras, **knockback**, **pull**, and **drain** (Illidan's Shear
  heals for 25% of damage dealt).
- **Deep status play** — Slowed, **Burning** (damage over time; Fire bosses are immune),
  **Silenced** (no skills), **Vulnerable** (+25% damage taken), Shields, Rally and Windstep,
  all shown with remaining turns on the unit cards.
- **Hand-drawn portraits for every unit** — 70 original SVG illustrations (bosses,
  pre-fight commanders and minions), drawn as element-tinted circular tokens on the war
  map, in the warband picker, on the battle board and in the turn order.
- **Visual themes & effects** — each act has its own battlefield palette and ambient
  particles, plus impact bursts, hit-shake, **element-coloured skill-area flashes**,
  **attack lunges and hit wobble**, shield-break sparks, **fading portrait ghosts** when
  units fall, **glowing projectile trails** from attacker to target, smooth tile gliding
  and idle bobbing.
- **Quality of life** — leaving a battle via the navbar now asks for confirmation, and refreshes/closes are guarded while a fight is live; the result overlay has a **Share result** button (Web Share/clipboard). **↩ Undo** takes back a move before you act, a **Speed** toggle
  makes enemy turns and animations 2.5× faster (remembered between sessions), an enemy
  **Threat** overlay shows every tile foes can hit next turn, full **keyboard play**
  (arrows move a gold cursor, Enter confirms, A/S/C/U/E/T for actions), and an optional
  **Sound** toggle (original synthesized WebAudio battle effects plus a subtle procedural ambient loop, off by default and saved). Challenge modes now return to their own **Challenges** sub-tab (with the navbar keeping Challenges highlighted) instead of dropping you back on Campaign.
- **7 champions** covering all seven elements, each with a one-use warband skill: **Kaelen · Rally**, **Brenna · Bulwark**, **Sable · Windstep**, **Oren · Mend** (heals and cleanses Slow/Burn/Silence/Vulnerable/Rooted), **Mira · Void Pull**, **Vexis · Fel Brand** (marks nearby enemies Vulnerable) and **Aurelia · Dawn** (heals the warband and Silences nearby enemies). The type cycle is Fire → Frost → Storm → Iron → Holy → Fel → Shadow → Fire. Late acts and skirmishes field **enemy champions** too — silence or kill them before their skills land.
- **Terrain that matters** — walls block line of sight, lava burns (Fire units heal on it),
  rubble slows you down, deep **water** blocks movement and knockback while beams and
  ranged attacks still fly across it, **high ground** gives +25% damage, and **cracked
  walls** (20 HP) block movement and LOS until you smash them with an attack or a blast.
- **Nine scenario objectives across the main campaign, skirmishes and Trials** — rout,
  assassinate, **survive**, **bind runes**, **capture the flag**, **king of the hill**,
  **dominate shrines** (hold the majority of 3 shrines at round end — first side to the
  target points wins), **escape** and **protect**. Flag, hill, shrine, rune, gate and
  protected-ally markers are drawn on the battlefield with live progress in the header
  and AI goal-seeking for each objective. Only rout and assassinate are won by defeating
  enemies — wiping the enemy host does not skip survive, capture, flag, hill, domination,
  escape or protect objectives.
- **Eight Side Trials** — unlockable fixed missions: **The Frozen Escape** (escape),
  **Hold the Skywall** (protect), **The Shattered Runes** (bind runes), **The Twin
  Banners** (capture the flag), **The Highmaul Throne** (king of the hill) and **The
  Broken Rampart** (survive 7 rounds with reinforcement waves), each with Renown + Link
  rewards and cleared marks.
- **World Bosses — solo duels** — three lone colossi stalk the World Boss sub-tab of
  Challenges: the **Fel Reaver** after Act 10 (Emerald Nightmare), **Oondasta** after
  Act 21 (Hellfire Citadel), and the **Sha of Anger** after Act 25 (Frozen Necropolis).
  No escorts, huge HP and signature area skills; each has independent rewards and
  fastest-clear records. Bring strong counters and a long-fight warband.
- **Rescue missions & new minions** — 4 new recruitable minion types (**Pyromancer,
  Stone Guard, Kvaldir Reaver, Faceless One**) appear as `RECRUIT` enemies in Acts
  11/14/15/23 and in the Bazaar, and several acts now include **weak rescue allies** who
  hold their post, are prioritised by enemy AI, and join your roster if they survive.
- **Sealed Library & Chronicle** — undiscovered Codex entries and locked Chronicle
  chapters are hidden behind `???` / Sealed placeholders until you clear the act where
  they appear, so browsing the books no longer spoils later bosses or story beats.
- **Longer, less RPS-heavy fights** — all creatures have **+15% HP**, bosses **+40% HP**,
  and type swings were softened to **+35% / −25%**, so battles last 5–9 rounds and skill
  cooldowns, positioning, shields and statuses matter more than bringing one hard counter.
  **v0.65** adds **mid-battle save & resume** (refresh the tab and resume from the round
  you left off, with a banner on the campaign map and quick Retry on defeat), **Mythic**
  difficulty (+30% enemy HP/ATK, with the Mythic Slayer medal), a deterministic **Weekly
  Challenge** with rotating mutators, a **Draft Trial** (pick four bosses from eight random
  offers), two fixed-squad **Puzzle** side trials, boss skill riders (summons, ally shields,
  terrain creation), two-phase bosses, new **ice/holy terrain**, enemy elites and side-goal
  allies, **squad presets**, **auto-repeat** for cleared acts, codex/roster filter & sort,
  four new relics, two new held items, champion quotes/versus lines/epilogues, rank-5
  champion skill upgrades, and a richer balance report (pacing, prefights, gear probe).

  **v0.78** adds a community invite: the footer now links to the **Alias Games
  Discord** for playtesting new builds and sharing feedback.

  **v0.77** stabilises the whole battle screen against page scrollbars: the root
  element now reserves a permanent scrollbar gutter, so scrollbar appearance or
  disappearance no longer shifts the centered combat layout left and right.

  **v0.76** reinforces survive/protect/escape missions: campaign survive/protect/escape
  acts now field **6 enemies** (up from 5), their side trials are larger (**6** for
  escape/protect, 4–5 for survive), and every survive pre-fight skirmish gains an extra
  defender (4–5 enemies). Halls of Valor and The Silver Hand were re-scaled to keep the
  AI campaign at **28/28** and prefights at **56/56**.

  **v0.75** enforces objective rules: only **rout** and **assassinate** missions can be
  won by defeating enemies. Survive, capture, flag, hill, domination, escape and protect
  now require their actual objective — wiping the enemy host early no longer ends the
  battle. AI objective play was updated to keep completing runes/flags/daïs/shrines/gates
  after enemies fall, and balance remains **28/28 campaign**, **56/56 prefights**.

  **v0.74** seals the Campaign map too: locked acts now render as **??? / Sealed**
  placeholders with no boss portrait, region, skirmish pills, objective, reward or map
  size leaked; element filters only match revealed acts. Clearing the previous act
  reveals the next act's fights.

  **v0.73** adds **2 more world bosses** (Oondasta after Act 21, Sha of Anger after Act 25 —
  3 total with independent records/rewards), **sealed Codex & Chronicle** hiding all
  undiscovered entries and locked chapters until unlocked, **4 new recruitable minions**
  (Pyromancer, Stone Guard, Kvaldir Reaver, Faceless One — 16 contracts, 47 fieldable
  bosses, 70 units), and **weak rescue allies** in seven acts: they hold their post, are
  targeted first by enemy AI, and join your roster if they survive the battle.

  **v0.72** adds more to the long-term loop: **Act Mastery stars** on every campaign
  act (Clear / Swift within par rounds / Unscathed without losing a warband boss, shown
  on act cards and the victory screen, with 3 new mastery medals) and the **Weekly
  Bounty Board** in Challenges (unlocks after Act 2; three deterministic weekly
  contracts tracked automatically across all victorious battles for bonus Gold, Produce
  and Renown).

  **v0.71** stabilises combat side-panel scrollbars: `scrollbar-gutter: stable
  both-edges` on the sidebar and `stable` on the inspector body and battle log reserve
  scrollbar space up front, so appearing/disappearing scrollbars no longer shift or
  flicker the sidebar left/right.

  **v0.70** refines the sidebar order: **Inspecting** now sits at top-right beside the
  active-unit card, with **Turn order** below it; the left column remains Active unit →
  Battle log.

  **v0.69** swaps the sidebar cards: the **Battle log** now sits directly under the
  active-unit card (left column) and the **Inspecting** panel moves under Turn order
  (right column), keeping both desktop columns balanced and aligned with the action bar.

  **v0.68** rebalances the combat screen: the desktop layout now activates from
  1180px wide (so 1440×900/1080 laptops get the two-column sidebar too), the sidebar
  is grouped into intentional **Active + Inspecting** and **Turn order + Battle log**
  columns with the log filling the remaining height, the board/sidebar cluster is
  tighter and centred, and the terrain inspector card is compacted with inline
  move/LOS pills.

  **v0.67** adds a **terrain inspector**: hover or click any battlefield tile to read
  its terrain label and full effect, move cost for the active unit (including Terrain
  Boots), line-of-sight rules, cracked-wall HP, next battlefield event, and special
  objective overlays (runes, King of the Hill dais, domination shrines, escape gates,
  banner stands/camps). The active unit tile readout also covers the new ice and holy
  terrain.

  **v0.66** adds **progressive side-system unlocks** (locked town buildings, challenges
  and modes show the act that opens them; Act 1 opens Bazaar/Farmstead/Forge/Courtyard,
  Act 2 Training Grounds & Champions Hall, Act 3 Daily Trial & Gauntlet, Acts 4–6
  Bastion/Shrine/Weekly, Act 8 Draft & Boss Rush, Act 10 World Boss, plus trials and
  campaign-victory unlock banners), **immediate victory** the moment the last enemy or
  target falls (no more moving/ending turn after a rout), and a **widescreen 1920×1080
  combat layout** that fits the board, action bar and two-column sidebar into the viewport.

  A **v0.63 balance pass** eased Act 1 to 80% enemy power, lowered Ulduar's shrine
  domination target to 4, lifted mid/late Act 11–28 scales to 1.22–1.65 (with light
  nudges through Acts 3–7/9–10), and fixed the balance probe's champion-rotation report
  (now 7/7). The sequential AI campaign still clears 28/28; the fresh-roster probe now
  wins Ulduar and loses only Dragon Soul at Link 0 among the early/mid acts.
- **Difficulty & battlefield events** — switch **Normal / Heroic** (enemies +15% HP/ATK)
  on the war map; Ulduar's whispers Silence everyone for round 3, and Dragon Soul's lava
  erupts mid-fight. Hovering an enemy now shows its **predicted next-turn intent**.
- **Bigger hosts & reinforcements** — 20 main acts now field an extra defender
  (5–6 enemies in late fights), 23 skirmishes grew to four enemies, and five acts gain
  mid-fight reinforcement waves (Blackrock Foundry, The Nexus, Throne of Thunder,
  Hellfire Citadel and Bastion of Twilight) using varied minions and the new Book III
  units.
- **Varied pre-boss skirmishes** — the 56 pre-fight skirmishes spread across five
  objectives: **rout** (10), **assassinate** (12), **survive with reinforcement waves**
  (16), **capture runes** (10) and **dominate shrines** (8). Skirmishes also feature
  rift/lava events and enemy champions (Sable, Brenna and Mira among them), and every
  prefight pill and picker advertises its objective.
- **28 acts, 84 battles** — every act has **two pre-fight skirmishes** against enemy
  commanders before its boss (clear both to unlock the boss), then the act's hand-built boss
  battle; escalating power, a two-phase "slay Deathwing" finale (the Destroyer rises as
  **Deathwing, the Worldbreaker** with summoned brood), **The Ruby Sanctum** (Halion, Fire),
  **The Emerald Nightmare** (Xavius), and Book II: **Blackrock Foundry** (Blackhand — Iron),
  **Scarlet Monastery** (Whitemane — Holy), **Naxxramas** (Sapphiron — Frost), **The Iron
  Crucible** (Oregorger — Iron), **Halls of Valor** (Odyn — Holy), **The Nexus** (Malygos —
  Frost), **Throne of Thunder** (Lei Shen — Storm), **Assembly of Iron** (Steelbreaker —
  Iron), **Sanctum of Light** (Tirion Fordring — Holy), **Halls of Lightning** (Loken —
  Storm) and **Hellfire Citadel** (Archimonde — Fel). Book III continues the campaign:
  **The Bastion of Twilight** (Cho'gall — Shadow), **Blackwing Descent** (Nefarian — Fire),
  **Mimiron's Workshop** (Mimiron — Storm, assassinate), **The Frozen Necropolis**
  (Kel'Thuzad — Frost, survive 7 rounds with waves), **The Underhold** (Garrosh Hellscream —
  Iron), **The Silver Hand** (Uther the Lightbringer — Holy) and the finale **The Tomb of
  Sargeras** (Gul'dan — Fel, assassinate). Every element has **four acts**.
  Maps vary in size — tight 9×8 rooms (Black Temple, Scarlet Monastery, Nexus) through 11×9/11×10 halls (Ahn'Qiraj, Ulduar, Hellfire Citadel, Frozen Necropolis) to sprawling 12×10 finales (Dragon Soul, Tomb of Sargeras), and skirmishes range from 8×7 to 12×9; field sizes appear on every act card and picker. Only Acts 1–2 are plain routs — the other 26 acts use every objective type: Acts 3 & 11
  **capture the flag**, Acts 4/12/18 **bind runes**, Acts 5/7/25 **survive**, Acts 6/17/22
  **dominate three shrines** (new mode: hold the majority at round end, first to 5
  points), Acts 9/14/26 **king of the hill**, Acts 13/16 **escape**, Acts 15/19/27
  **protect** a marked ally, and 7 **assassinate** acts (Deathwing, Xavius, Loken,
  Archimonde, Nefarian, Mimiron, Gul'dan).
- **Bonding & collection** — victories raise each participating boss's **Link** (+12%, up to
  100%, boosting HP and ATK) and recruit that act's master to your roster.
- **3 save slots** — each slot keeps its own bosses, Link, Renown, relics, upgrades and
  Daily Trial record; switch slots from **Help → Save data** (slot 1 keeps the
  original storage key). The war map shows which slot is active.
- **Energy & rest** — bosses have 5 Energy and spend 1 to deploy in campaign, trial or
  gauntlet battles; benched bosses recover 1 after a victory, and **Rest** at the Training Grounds
  costs 10 Gold for +2 Energy. Bosses at 0 Energy show as Resting and can't be
  picked until rested.
- **Endless Gauntlet** — after clearing Act 3, enter the Maelstrom Arena for endless
  deterministic waves (boss waves every 3rd, escalating scale). Cleared waves pay Gold,
  XP and Produce; setting a new best wave adds +2 Renown. Runs end when the warband falls.
- **Daily Trial** — every day the war map offers a fresh deterministic challenge: a fixed
  map, four bosses at Link 80 with fixed champions; the first daily win awards +2 Renown
  and your relics/realm upgrades apply.
- **Chronicle & story prologues** — every act opens with a short character vignette
  (visible on the warband picker) and the war-map **Chronicle** archives all 28 chapters,
  revealing cleared outcomes as you progress.
- **Minimal topbar, Town-led navigation** — the sticky topbar keeps only the brand,
  **Town** (`#/town`, the landing hub) and **Help** (`#/help`, field manual + save data).
  Every other system is a building on the Town map: **War Table** (Campaign), **Challenges**,
  **Warband**, **Training Grounds**, **Champions Hall**, **Bazaar** / **Farmstead**,
  **Forge**, **Bastion**, **Shrine**, **Realm Courtyard**, **Library** (Codex),
  **Chronicler** (Chronicle) and **Hall of Medals** — no redundant navbar links. Every
  page has its own header with a `← Town` link, active nav state only highlights Town/Help,
  every page is deep-linkable, and Help stays available as an in-battle modal for the
  first-time prompt. The Campaign page groups acts by Book I/II/III with filters and has a **← Town**
  button (no leftover challenge shortcuts).
- **Scrollable combat inspection** — hovering a unit opens a rich **Inspecting**
  tooltip card (stats, terrain, matchups, skill breakdown, enemy intent) with its own
  scrollable body and sticky header. It stays open when the pointer leaves the board
  so you can scroll/read it and still hover other enemies; click **✕** or press **Esc**
  to clear it (clicking a unit also pins it). Scrollbars are restyled to stay visible.
- **PWA, offline & safety** — installable web app (`manifest.webmanifest`, service worker
  with network-first caching so the game keeps working offline after a first visit),
  Netlify `_headers` with a strict Content-Security-Policy and security headers, plus an
  accessibility pass (skip link, visible `:focus-visible` outlines, live result/banner
  regions and `prefers-reduced-motion` support).
- **Medals** — 27 permanent achievements (First Blood → Realm Unifier, Book III, minion
  collector, Town Architect, Realm Steward, Champion Legend, Colossus Breaker, relics,
  Perfect Pair, Level Capped, Champion Circle, Trial Runner, gauntlet waves, Boss Rush,
  Daily, New Game+), shown in a war-map Medals modal with progress bars.
- **Boss Codex** — open it from the Town map's Library to browse 70 units (47 recruitable +
  23 enemy-only commanders/world bosses). Bound and unlocked entries show stats (with
  Link, Ascension and realm upgrades), signatures, lore, relics and where claimed;
  undiscovered entries stay sealed until you clear the act where they appear.
- **Champion ranks** — champions earn battle XP and grow from Rank 1–5 (0/20/50/90/140);
  each rank above 1 gives their paired boss **+2% HP and ATK**; shown on the picker,
  battle unit cards, the Champions Hall and result screens.
- **New mechanics** — **Rooted** (a unit cannot move on its next turn, still acts) on new
  Act 9/10 bosses; **Mira · Void Pull** (pulls every enemy within 3 tiles
  1 tile toward her; Link-100 evolution extends it to 4 tiles). **Vexis · Fel Brand** (6th champion) brands nearby enemies Vulnerable for 2 turns (radius 2, or 3 when evolved with Illidan). **Boss Rush** unlocks after
  The Dragon Soul: every act master returns back-to-back in one battle with no healing,
  paying Gold/XP per boss and +5 Renown for a full clear.
- **Perfect Link & Evolution** — champions have elemental affinities; pairing a champion
  with a same-element boss forms a **Perfect Link** (+2 extra Link per victory), and each
  champion has a **perfect boss** they evolve with at Link 100 (stronger Rally/Bulwark/
  Windstep/Mend). Bosses **evolve at Link 50** (+8% HP/ATK) before **Ascension at Link 100**.
- **Recruit minions** — cleared acts make their lesser minions (Flamewaker, Ghoul, Cultist,
  Stormcaller, Blackwing Whelp, Scarlet Crusader, Nerubian Ambusher, Mana Wyrm, Abomination,
  Frost Wyrm, Val’kyr, Felguard) hireable for Gold at the Bazaar, joining at Link 10%; they gain
  Link, XP, levels, relics and training like any other boss. Minions marked **RECRUIT** can
  also be won for free by defeating them during a victorious campaign battle (Act 1
  Flamewaker, Act 2 Ghoul, Act 3 Cultist, Act 5 Stormcaller, Act 11 Blackwing Whelp, Act 12
  Scarlet Crusader, Act 13 Nerubian Ambusher, Act 16 Mana Wyrm, Act 22 Abomination, Act 25
  Frost Wyrm, Act 27 Val’kyr, Act 28 Felguard).
- **Held items** — buy eleven items with Gold at the **Bazaar**, equip one per boss on
  the warband picker, and they are consumed at battle start: **Potion** (auto-heal 25),
  **Guard Charm** (15 Shield), **Omni Booster** (+3 ATK/DEF), **Full Restore** (heal 40
  + cleanse at low HP), **Revive Sigil** (auto-revive once at 30% HP), **Calling Horn**
  (summons an AI-controlled Ghoul ally at battle start), **Terrain Boots** (rubble/lava
  cost 1, ignores lava damage), **Cleansing Tonic** (auto-cleanse + 8 Shield at low HP)
  and **Highland Charm** (+15% damage on high ground).
- **New Game+** — clear all 28 acts to unlock a fresh campaign lap: acts lock again,
  enemies gain **+15% power per NG+ level** (up to NG+10, stacking with Heroic), and you
  keep every boss, Link, level, relic, building, resource and trial clear; extra Gold per lap.
  NG+ also unlocks cumulative enemy **affixes**: NG+1 **Swift** (+1 Move), NG+2 **Warded**
  (+3 DEF), NG+3 **Vampiric** (15% attack lifesteal) and NG+5 **Frenzied** (+10% ATK).
- **Economy, farming & levelling** — victories pay **Gold**, **Renown** and **XP** to
  every participating boss (levels 1–5 give +2 HP / +1 ATK each); victory overlays now
  show per-boss XP bars and level-ups plus a **Continue to next mission →** CTA.
  **Bazaar** (`#/bazaar`) is its own page for held items and minion contracts, while
  **Farmstead** (`#/farmstead`) handles farm plots and Produce purchases; **Training
  Grounds** (`#/training`) spends Produce on XP and Gold on Rest, and **Champions Hall**
  (`#/champions`) tracks champion ranks/affinities. The **Warband** page keeps the roster
  and shortcuts to both.
- **Town map is the landing page** — the very first screen (`#/town`) is an illustrated,
  living map of your realm and the hub for every system. A fresh save gets a **3-step
  coach tour** spotlighting the War Table → Forge → Bazaar (persisted as seen, Esc skips),
  a **Start here** ribbon on the mission, and a **New here? How to play** link under the
  title. Buildings show **action badges** when something is ready (upgrade affordable,
  shop/farm/training available, facility unassigned), and the painted town visibly
  evolves as Forge/Bastion/Shrine level up and acts are cleared (glows, towers, shrine
  halo, wall pennants). The **War Table** is big, central and
  unmissable: it shows your current mission (`Act 2 · Icecrown Citadel — Continue ·
  Skirmish 1`) and starts it on click, with a link to browse all 28 acts on the campaign
  map. Surrounding buildings open **Challenges**, **Warband**, **Bazaar**,
  **Farmstead**, **Training Grounds**, **Champions Hall**, **Forge**, **Bastion**,
  **Shrine**, **Realm Courtyard**, **Library** (Codex), **Chronicler** and **Hall of
  Medals**, and every page header links back to Town. Clicking an upgrade or facility
  building opens its panel beneath the map; upgrade cards and facility selectors stay
  hidden until chosen (the Courtyard lists only acts you have actually cleared).
  **Campaign** (`#/map`) groups acts by Book I/II/III with All/Current/Cleared/Locked
  and host-element filters, keeps the ← Town button, and has no challenge shortcuts.
  The landing view is alive: a welcome line and gold campaign-progress bar sit beside
  your Renown/Gold/Produce, the War Table shows three step pips for the current act and
  a soft breathing glow, and the painted map animates drifting clouds, a flowing river
  highlight, forge/shrine sparks and floating fireflies (all disabled under reduced
  motion). On phones a **Map / List** toggle switches between a horizontally pannable
  map and a compact card grid; Town also has keyboard shortcuts (M/F/B/S/C/E/R) and Esc
  closes an open panel. Victories earn **Renown** (first clears, replays, +bonus on Heroic); spend it on a
  **Forge** (+1 ATK/level to every boss), **Bastion** (+4 max HP/level) and **Shrine**
  (+2 Link per win/level), each up to level 3.
- **Ascension** — a boss at **Link 100** awakens: +10% HP/ATK, +15% Boss Skill power,
  −1 Boss Skill cooldown, a gold medallion and a halo on the battlefield (stacks with relics).
- **Kingdom facilities** — each cleared act commissions one facility on the town map:
  **Bank** (+3 Gold per victory), **Granary** (+1 Produce), **Dojo** (+2 XP per
  participating boss) or **Shrine** (+1 Link per participating boss); bonuses stack across
  cleared acts.
- **Relics** — 20 relics now span all three Books: the original 8 plus **Obsidian Scale**
  (DEF + Burning immunity), **Dreamleaf Ward** (HP + Silence immunity), **Boneward Charm**,
  **Stormcaller's Edge**, **Aegis of Dawn** (starting Shield), **Titanforged Heart**
  (high-ground damage), **Silver Hand Sigil**, **Sargeras' Ember**, **Frostbrand Rune** (basic attacks Slow),
  **Inferno Core** (basic attacks Burn), **Verdant Heart** (end-of-turn regen) and
  **Executioner's Edge** (+30% vs targets below 35% HP). Equip one relic
  per boss on the warband picker; effects stack stats, cooldowns, high-ground damage,
  immunity and shields.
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
   - **↩ Undo** — takes back this turn's move any time before the unit acts.
   - **End Turn** — you can also act first and move after.
3. **Win** by completing the stated objective — routing the host, slaying the marked
   boss, surviving the timer, holding runes/the dais/shrines, carrying the banner home,
   reaching the gates, or protecting your ally. Killing every enemy only wins rout and
   assassinate missions; other objectives still have to be completed. If your warband
   falls, the act is lost (nothing is lost but time; your squad selection is kept).
4. **Grow** — each win raises the Link of everyone who fought, awards Gold, Produce (from farm plots), Renown and XP, and unlocks the next act. Spend Gold/Produce/Renown at the **Bazaar**, **Farmstead**, **Training Grounds**, **Champions Hall** and **Town** map.

**Selected / inspected unit panels:** active and hovered/clicked units show a full
breakdown — HP + shield, statuses with plain-language explanations, effective stats,
standing tile effect (high ground, lava, rubble), element matchups *and* damage
modifiers versus the active unit, Boss Skill shape/range/power/cooldown/status effects,
loadout (relic, held item, Perfect Link, Ascended/Evolved, champion rank + XP bar),
enemy next-turn intent, recruit/protect/phase-2 warnings, and a **range preview overlay**
of every tile the inspected unit can hit next turn. Click any friendly or enemy unit to
keep it selected; hover/tap any unit to inspect it.

**Statuses:** Slowed (−2 Move on its next turn), Rooted (cannot move but can act),
Burning (damage at the end of each of its own turns; Fire is immune), Silenced (no Boss or
Champion Skills), Vulnerable (+25% damage taken), Shield (absorbs damage until broken),
Rally (+30% ATK, 2 turns), Windstep (+2 Move, 1 turn). Mend heals 10 HP and cleanses
Slowed, Burning, Silenced, Vulnerable and Rooted. Hover a skill target to preview damage
*and* the statuses it will apply.

**Controls:** mouse/touch to select and target, or play entirely from the keyboard —
arrow keys move the gold cursor (hover/inspect and preview follow it), `Enter`/`Space`
confirms, `A` attack, `S` Boss Skill, `C` champion skill, `U` undo move, `E` end turn, `T` toggles
the Threat overlay.
`Esc` or right-click cancels targeting; hover (or tap) any unit to inspect it. The sidebar
shows the active unit, the unit you're inspecting, this round's turn order and the battle
log. The **Speed** button (top right of a battle) toggles 2.5× faster enemy turns. A full
rules refresher lives behind the **How to play** button.

## Screenshots

| Battle & skill preview | Ulduar: Yogg-Saron's cone preview |
|---|---|
| ![Battle](docs/screenshots/battle.png) | ![Cone targeting](docs/screenshots/cone.png) |

| Warband picker (Act 2) | Ulduar warband (Act 6) | Victory & recruiting |
|---|---|---|
| ![Warband](docs/screenshots/warband.png) | ![Ulduar](docs/screenshots/ulduar.png) | ![Victory](docs/screenshots/victory.png) |

The whole unit roster (70 original SVG portraits):

![Portraits](docs/screenshots/portraits.png)

Help modal (rules refresher, element table, statuses):

![Help](docs/screenshots/help.png)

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
| `npm test` | 131 headless tests over the data, rules engine, AI, save layer and portrait set (`node --test`, no dependencies) |
| `npm run balance` | AI-vs-AI report: a sequential 8-act campaign with Link/recruits accumulating, each act from a fresh roster, plus a lineup/champion sensitivity probe (`node scripts/balance.mjs <act> --log` for a full battle log) |
| `node scripts/smoke.mjs` | End-to-end smoke test: drives a real Chrome/Edge headlessly via DevTools, plays all three Act 1 battles (two new pre-fights + Ragnaros) with real mouse clicks (including Undo, Speed, keyboard cursor, Threat overlay, enemy intent and Sound), then seeds a full roster and checks Ulduar, relics, items, trials/gauntlet pickers, Yogg's cone targeting, and finally exercises `__conquestReset()`. Verifies saves, unlocks, deep links, mobile layout and every portrait; writes screenshots to `.smoke/`. Set `SMOKE_URL` to run it against the deployed site |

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
assets/portraits/        70 original SVG portraits (bosses, pre-fight commanders, minions)
src/
  data.js                elements & cycle, bosses, champions, acts (maps as ASCII), helpers
  rules.js               pure rules engine — turns, movement, LOS, targeting, damage, statuses
  ai.js                  pure AI planner, champion-use policy, simulateBattle()
  save.js                localStorage save, sanitising, victory rewards
  portraits.js           portrait URLs + preload/cache for DOM medallions and canvas tokens
  battleView.js          canvas renderer + pointer mapping (no rules)
  app.js                 hash router, map / warband / battle screens, flow orchestration
  main.js                boot + error fallback
tests/engine.test.mjs    137 tests (data integrity, chart, turns, moves, LOS, skills, statuses/rooted, story, objectives, terrain/themes, cracked walls, waves, events, enemy champions, champion Mira/voidpull, Vexis/felbrand and Aurelia/radiance, capture trial, flag/hill/siege scenarios, world boss, affinity/evolution, champion evolution/ranks, held items/triggers/summon, minion/field recruitment, two-phase boss, pre-fights/new commanders, energy/rest, kingdom facilities, difficulty, relics, ascension, realm upgrades, economy/farming/levels, new game+ & affixes, daily trial, side trials, endless gauntlet, boss rush, medals, save slots + import/export, audio/sound, animation/VFX events, AI, previews, portraits, unit info metadata)
scripts/smoke.mjs        headless-browser end-to-end playthrough
scripts/balance.mjs      AI-vs-AI balance report
server.mjs               zero-dependency local static server
docs/PLAN.md             full game plan: design, MVP scope, roadmap, risks
docs/screenshots/        captures from the smoke test
netlify.toml             publish config
```

## Plan & roadmap

The current build is v0.78 (shown in the footer as a version badge). The full design document — pillars, systems spec,
deliberate cuts, and the M2/M3/M4 roadmap (more acts, more skill shapes and statuses,
objectives, kingdom facilities, relics, ascension at Link 100, daily challenges, art and
audio) — lives in **[docs/PLAN.md](docs/PLAN.md)**. A future **facing + deterministic
guard/parry/block/dodge** system is noted there as a deferred idea (not implemented).

## Notes

- **Testing reset:** open the browser console and run `__conquestReset()` to wipe the active
  save slot, or `__conquestResetAll()` to wipe all three slots and return to a fresh map.
- **Save data** lives under `conquest-of-azeroth.save.v1` in `localStorage`. *How to play →
  Erase saved progress* resets it; *How to play → Export / Import progress* copies your
  save as text and restores it (imports are always sanitised).
- **Fan project disclaimer:** this is a free, non-commercial fan-made tribute. World of
  Warcraft and its characters are trademarks of Blizzard Entertainment. No Blizzard art,
  audio or other assets are used: every visual is original — the boss portraits are
  hand-authored SVG illustrations in `assets/portraits/`, and the board, tiles and
  effects are drawn procedurally on a canvas. The game is inspired by the mechanics of
  Pokémon Conquest (a Nintendo / Tecmo Koei game) without reusing any of its code or assets.
