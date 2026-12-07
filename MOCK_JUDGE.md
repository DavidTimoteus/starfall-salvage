# MOCK-JUDGE — structured pre-build review (7 Des 2026, ~11:00 WIB)

Method: playbook lesson 6 (Irvan) adapted — no OpenRouter key on this VM,
so no live mock-judge run; this is a structured self-review against the
judge's 5 criteria (RULES.txt, verbatim) + the live field sampled from the
submissions feed. Honest about that limit in VERIFICATION.md too.

Plan judged: STARFALL SALVAGE (see DESIGN.md).
Opponent: the modal live entry — a named survey game ("Survey of the X
Reach") with 2–3 systems, as sampled from 40 newest titles.

## Criterion 1 — Complete game, shown in screenshots (decides first)

| Required element | Plan shows it? | Where |
|---|---|---|
| Ship on a map of space | Yes — SS Halcyon, camera-followed, star map + minimap | Cover (2-play staged) |
| Planets / sites worth reaching | Yes — 7 named sites, 5 sectors, site markers + labels | Cover + 3-scan |
| A resource figure | Yes — FUEL bar, HULL bar, CREDITS / ORE / DATA / RELICS counts | HUD, every shot |
| A log of what was found | Yes — right-panel discovery log, last 5 entries with times | Cover + 2-play + 3-scan |

Verdict: PLAN WINS on C1 **if** the cover is the staged mid-game frame
(2-play), not the title screen. Title-screen covers hide the log and the
resources. → DECIDED: cover = 1-play.jpg is the staged mid-game frame;
title screen is 1-start.jpg only as a supporting shot. (Shot order in
screenshots/: 1-play, 2-scan, 3-start, 4-end — first by name is the cover.)

Risk: at 768×480 in the judge view, small HUD text may blur. Mitigation:
HUD uses large bars + big numerals; log entries are short; the scan shot
has one big discovery banner.

## Criterion 2 — Fun and depth

| Judge's words | Plan answers? |
|---|---|
| Fuel and time make a route a decision | Fuel burns on thrust; mission clock 12:00; autopilot burns fuel too — route = fuel + time |
| Discoveries change the next move | Each discovery pays resources AND intel (storm warning / vein location / derelict code) that re-routes the player; contracts unlock sector gates |
| Map rewards going further | 5 sectors, deeper = richer finds + worse hazards; best relics only in sector 5 |

Vs modal competitor: modal entries name 2–3 systems (cargo, storms,
morale). We name 5+ visible systems (fuel, contracts, shop/upgrades,
streak, gravity slingshot, gates). Verdict: PLAN WINS on C2 on paper —
but only if the systems are VISIBLE in screenshots (contract board,
shop panel, streak ×N in HUD) and NAMED in the outline (contracts.js,
completeContract, surveyStreak, gravityAssist). A system the judge
cannot see does not exist.

Weakness (honest): competitors had 3 days; we have ~5 hours. Raw system
count is not our edge — readability + completeness is. We do NOT claim
to out-depth a 3-day build; we claim to out-show it.

## Criterion 3 — Feel and polish

- Thrust and drift you can see: inertia physics + engine flame +
  particle trail + screen shake on hit. Visible in 2-play.
- A scan that answers: scan ring fills, then a discovery banner + chime
  + log line. Visible in 3-scan.
- A discovery that lands: banner + streak jump + resource counters
  ticking up. Visible in 3-scan.
Verdict: PLAN WINS on C3 if the staged scan shot catches the banner
mid-flight. → DECIDED: 3-scan stages the frame at the exact moment a
discovery lands (banner + streak ×3 + log line appearing).

## Criterion 4 — Look and originality

- Palette: deep indigo space + amber/gold UI + teal ship — one fiction,
  distinct from the starter's flat blue/red.
- Planets read as places: each site has its own colour, ring/atmosphere
  treatment and label (lava Cinder, crystal Tessell, storm giant Vyr,
  ice Ostro, derelict Keth, anomaly, home port).
- Ship silhouette: a distinct dart/arrow hull with engine glow, drawn
  once and reused (readable at small size).
- Original names: STARFALL SALVAGE, SS Halcyon, Port Halcyon, Salvage
  Guild, Kestrel Expanse. No commercial game's names/art/music.
Verdict: PLAN DRAWS with the modal entry on C4 (both original); our edge
is the single-fiction UI (amber on indigo) vs generic survey screens.

## Criterion 5 — Structure

Files split by job, named for what they do: config / random / input /
audio / world / contracts / render / hud / shots / main. The outline will
show: createWorld, stepWorld, scanSite, completeContract, surveyStreak,
gravityAssist, drawShip, drawHud, stageShot. Vendored: only
vendor/makefun-game.ts (kit, unchanged).
Verdict: PLAN WINS on C5 vs a single-file build; draws with any
well-split competitor.

## Overall mock verdict

PLAN BEATS the modal entry on C1 (cover composition), C2 (visible
systems), C3 (staged discovery), C5 (structure); draws on C4.
**The plan is worth building — with the three decisions above locked in:**
(1) cover = staged mid-game frame; (2) depth systems visible on screen
and named in code; (3) scan shot catches the discovery landing.

## What would still lose, and why (premortem, one line each)

- A top-200 entry with a full economy + story + 10+ systems out-depths
  us on C2 by a lot — accepted risk, cannot be closed in 5 hours.
- If the cover's HUD text blurs at 768px, C1 weakens — mitigated by big
  bars/numerals (check the 300px-style legibility in verification).
- If a screenshot shows an empty sector (no site/log in frame), C1
  drops — mitigated by staging every shot around a site + the log.
