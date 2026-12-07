# VERIFICATION — Starfall Salvage (7 Des 2026, ~12:30 WIB)

## What was checked, and the result

| Check | Result |
|---|---|
| Unit tests (`node --test tests/*.test.mjs`) | **16/16 PASS** — determinism, thrust/fuel, scan payout + streak, gate lock, contract c1 delivery, asteroid hit, storm strike, pulse kill, gravity assist, rescue tug, win, hull-zero loss, all 4 shots deterministic + their screens |
| Headless play-test, live, real input (2 runs) | **PASS** — title → Enter → play; W thrust 2 s moved the ship 592 px / 586 px, fuel 100 → 95; click set an autopilot waypoint; P paused and resumed |
| Console errors in both runs + all 4 shots | **0** |
| External (non-localhost) requests | **0** — fully offline, no network references |
| Screenshots (4, 1280×800 JPEG) | 1-play.jpg 48,112 B · 2-scan.jpg 58,819 B · 3-start.jpg 36,606 B · 4-end.jpg 47,710 B — all ≤256 KiB, all viewed by a human (this agent) |
| Dossier determinism (main.ts run twice) | **byte-identical** (`diff -r out out2` clean) — dossier.json sha256 `75a14e5161f1cdefc4f2e714bba62cc5c7d4c7ca2bf6d763aa7674a04d8f9e48` |
| Dossier caps | schema makefun/dossier/v1; cover = image 0 (1-play.jpg); 11 source files, 84,069 bytes; text 84,851 bytes (cap 160 KiB); 4 images; game/ 12 entries (cap 993) |
| Win path, end-to-end (autopilot) | **WON in 119 s, score 3,202**, hull 94 — all 6 sites scanned, all 3 contracts done, docked home |
| Kit check | Not run here (needs the kit CLI + a keypair for init) — Sye runs `kit check` at bundle time; the dossier was built with the kit's own `buildDossier` and passed its caps |
| Vendor file | `vendor/makefun-game.ts` byte-identical to the kit's copy, sha256 `dc67187521b24025ff952f8c231485a6eb92d6d71d29edd2a08154ffb4376129` |

## Screenshot review (viewed, not just measured)

- **1-play.jpg (cover):** ship by the Keth Derelict, ion-storm cell in frame, full HUD (fuel/hull bars, clock, credits/ore/data/relics, streak ×4), discovery log with 3 entries, Guild contracts (First Haul ✓), minimap. All four judge-required elements visible at a glance.
- **2-scan.jpg:** discovery landing on Vyr — banner "DISCOVERED — VYR +22 ORE · +360 PTS · STREAK ×3", scan ring + green scanned marker, storm charging below, log + contracts.
- **3-start.jpg:** title screen, objectives, controls, "Press ENTER or CLICK to launch".
- **4-end.jpg:** "EXPEDITION COMPLETE", score 3,202, scans 6, drones down 3, all contracts ✓, shop panel visible (docked).

## Honest gaps (do not hide these)

1. **No live mock-judge run.** No OpenRouter key on this VM, so the judge model (z-ai/glm-5.3-flash) never scored this entry. MOCK_JUDGE.md is a structured self-review against the 5 criteria + the live field — not a model verdict.
2. **Live top entries' screenshots were NOT seen.** Blind rounds hide ranks; the Feed is JS-rendered and the submissions API carries no image URLs. The bar in DESIGN.md comes from 40 newest titles + field size (~13,116 ranked by round 3) + the judge criteria, stated as such.
3. **Audio was never heard by a human.** The WebAudio synth (thrust hum, scan blip, discovery chime, alarm) is code-reviewed only; headless Chromium produces no audible output here.
4. **No kit init anchor.** This VM holds no make.fun credentials/keypair, so `kit init` could not run. Per RULES.txt, thinking_fresh then skips as a NOTE, not a rejection — the same pattern as Ember Clash / Becak Blitz, which were submitted and accepted without init.
5. **The autopilot is a test pilot, not a player.** It proves the win path is reachable; a human player's experience (difficulty, fun) was not play-tested by a human.
6. **Balance is tuned by simulation, not by feel.** Fuel economy, storm damage and the 12:00 clock were tuned until the autopilot wins with margin (fuel 29, hull 94 at the win). A skilled human should find it comfortable; a careless one will lose — that is the intent.

## How to re-verify (Sye)

```sh
cd ~/workspace/makefun-x/space-game
node --test "tests/*.test.mjs"   # 16/16
node tools/playtest.mjs          # 2 live runs + 4 screenshots, PASS
MAKEFUN_OUTPUT_DIR=out node main.ts   # twice; diff -r must be clean
```

## Bundle flags for Sye

`--mcp none --provider meta --model muse-spark-1.3 --effort default --no-discover`
