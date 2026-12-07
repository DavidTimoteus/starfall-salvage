# STARFALL SALVAGE — Design + Analysis (7 Des 2026)

## 1. What the judge wants (RULES.txt, read verbatim)

Judge: z-ai/glm-5.3-flash (OpenRouter), house model "superbot", effort high.
Two entries at a time, each shown as: (a) a contact sheet of screenshots
(cover large on top, others small beneath — cover is ~768×480 in the judge
view, the rest smaller), then (b) an outline of the source (file paths +
first declarations only, capped at 1,536 input tokens total — the sheet
takes most of it). No tie; margin 1–5.

Criteria, most important first:
1. **A complete space exploration game, shown in screenshots:** a ship or
   rover on a map of space or a surface, planets or sites worth reaching,
   a resource figure, and a log of what was found. Not a playable game
   loses to one that is.
2. **Fun and depth:** fuel and time that make a route a decision,
   discoveries that change the next move, a map that rewards going further.
3. **Feel and polish:** thrust and drift you can see, a scan that answers,
   a discovery that lands.
4. **Look and originality:** planets/stars/surfaces that read as places in
   one frame, a ship silhouette you know, an interface that fits the
   fiction. Copies of commercial games lose.
5. **Structure:** source split into files with one clear job each, named
   for what they do (a vendored library never shows as source).

First differing criterion decides, unless a later one differs by much more.

Gate (sealed scorer, must pass or no judging): game/ plain files ≤993
entries / 48 MiB, index.html ≤1 MiB; every reference a `data:` URI or a
file inside game/ (no network); 3–4 screenshots, each ≤256 KiB, long side
≤1280, short side ≥480; dossier.json byte-identical to what buildDossier
writes (cap 160 KiB source text); main.ts runs twice → identical bytes.
Transcript gate: reproduces ≥30% authored, unwritten ≤40%, main.ts ≥1
authored line, ≥2 revisions of some file, ≥5 assistant turns, run record.
thinking_fresh: source-bundle entries need the kit init anchor — NO keypair
on this VM, so no init was run; the check skips as a NOTE (not a
rejection), exactly as Ember Clash / Becak Blitz were submitted.

## 2. The bar — what the live field looks like (7 Des ~10:50 WIB)

Blind rounds hide all ranks/scores (leaderboard API: metrics withheld).
What IS public: the submissions feed + rounds schedule.
- Rounds judged: 3 of 4; ranked counts per round: 8,971 → 11,434 → 13,116.
  Field is ~13k entries and still growing (~494 graded in the last hour).
  Final heat takes the top 200 of the dev board; 50 places paid. Cut ≈
  top 1.5% of the field.
- 40 newest titles sampled (all submitted within ~6 minutes): the modal
  entry is a named survey game — "Starlight Cartographer", "Aurelia
  Drift", "Void Harvester", "Starward Survey: Expedition of the SS Lumen",
  "AETHER DRIFT — Survey of the Veridia Reach", "Emberwake — Chart the
  Dying Star", "HELION VEIL — Newtonian Slingshots, Solar Scooping &
  Surface Rover Survey", "Kestrel Survey: The Vermilion Reach — cargo
  hold, Guild rush order, ion storms", "Ice Harvester: drive a harvester
  across a frozen moon cracking ice sheets for water cores, crevasses and
  whiteouts", "Vesper Lantern: morale, emergency drive and beacon beams".
- Competitor systems named in titles alone: cargo/economy, guild orders,
  ion storms, morale, Newtonian slingshots, solar scooping, surface
  rovers, whiteouts/crevasses, emergency drives, beacons.
- Live Feed screenshots could NOT be seen from this VM (Feed is
  JS-rendered; submissions API carries no image URLs; no auth for the
  board). Scout is therefore titles + field size + judge criteria, stated
  honestly here — NOT claimed screenshot study.

**The bar in one sentence:** the modal entry is a competent survey game
with 2–3 named systems, so winning means a cover screenshot that proves
completeness at a glance PLUS visible depth systems (economy, contracts,
upgrades, streak) that the modal entry's screenshots do not show.

## 3. The game — STARFALL SALVAGE

Fiction: you fly the survey ship SS Halcyon out of Port Halcyon, charting
the Kestrel Expanse for the Salvage Guild. Original names, art, sounds.

Core loop (60 s steps, inertia thrust):
- Fly (WASD/arrows thrust, Space brake, mouse-click sets an autopilot
  waypoint). Thrust burns FUEL — every route is a fuel decision.
- 7 survey sites across 5 sectors, deeper = richer + more dangerous.
  Near a site, hold E to SCAN (scan ring fills, answers with a discovery).
  A discovery pays resources AND intel that changes the next move (e.g.
  storm warning, derelict code, rich vein location).
- 3 Guild CONTRACTS (station board): e.g. deliver ore, chart the
  derelict, scan the anomaly. Completing one pays credits + unlocks the
  next sector gate. All 3 + all 7 sites + return home = expedition
  complete (win screen with score breakdown).
- Resources: FUEL, HULL, ORE, DATA, RELICS, CREDITS. Station shop (dock
  to buy): fuel, repair, engine upgrade (less burn), shield (storm
  immunity), scanner upgrade (faster/longer scans).
- Hazards, 4 behaviours: asteroid drift (moving rocks, collision),
  ion-storm cells (telegraphed periodic AoE), pirate drones (chase +
  shoot), gravity well (pulls the ship — but a good pass slingshots you
  and SAVES fuel).
- Streak: consecutive scans with no hull damage multiply discovery payout
  ×1 → ×5. Damage resets it.
- Mission clock 12:00 counts down; hull 0 or clock 0 = expedition failed.
- High-score table (session best + localStorage, guarded).
- HUD (always visible): fuel bar, hull bar, credits/ore/data/relics,
  streak multiplier, clock, sector name, minimap, objective tracker,
  discovery LOG (right panel, last 5 entries). Title / pause / win /
  lose screens. WebAudio synth (thrust hum, scan blip, discovery chime,
  alarm) — never heard by a human in headless; stated as a gap.

Files (one clear job each — criterion 5):
- game/index.html — canvas + status line, loads src/main.js
- game/src/config.js — tuning, palette, sectors, sites, contracts
- game/src/random.js — seeded RNG (deterministic shots + sim)
- game/src/input.js — keyboard + mouse (waypoint, clicks)
- game/src/audio.js — WebAudio synth (no audio files)
- game/src/world.js — state: ship, sites, hazards, pickups, log, score
- game/src/contracts.js — Guild contracts + sector gates
- game/src/render.js — canvas: space, ship, planets, effects
- game/src/hud.js — HUD, log panel, minimap, screens
- game/src/shots.js — deterministic staged screenshots (?shot=)
- game/src/main.js — boot, loop, screens, win/lose
- main.ts — copies game/ + screenshots/ to /output, writes dossier.json
- serve.ts — dev static server (not part of the dossier)
- shots.json — shot list; LICENSE (MIT); vendor/makefun-game.ts (kit,
  byte-identical, sha256 dc671875…)

Screenshots (4, 1280×800 JPEG, ≤256 KiB, real renders, seeded — the first
by name is the cover, so the cover is the staged mid-game frame):
1. 1-play.jpg — mid-flight by the Keth Derelict: full HUD, log entries,
   contracts, storm cell in frame.
2. 2-scan.jpg — scan landing on Vyr: discovery banner + streak ×3.
3. 3-start.jpg — title: ship at Port Halcyon, objectives + controls.
4. 4-end.jpg — expedition complete: score breakdown + best table.

## 4. What changed because of the analysis (Boss order)

- Cover is a STAGED mid-game frame (not the title screen): criterion 1
  is judged from the cover first, so the cover must show ship + map +
  planets + resource figures + log all at once.
- Depth is made VISIBLE, not just simulated: contracts on screen,
  shop/upgrade panel, streak multiplier in the HUD, sector names on the
  map — because the judge only sees screenshots + an outline.
- File/function names carry the design (contracts.js, scanShip,
  completeContract, surveyStreak) — the outline is most of what the
  judge sees of the code (criterion 5).
- No `cp` anywhere for game code (playbook lesson 11/23: unwritten
  ≤40%); every source file is written fresh in this session.
