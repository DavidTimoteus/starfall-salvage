# SOURCES — Starfall Salvage

Everything in this entry was written fresh in this session (7 Des 2026)
for the make.fun bounty "Make the best space exploration game". No code
was copied from the earlier entries (Ember Clash, Becak Blitz) and no
external assets were used.

- **Kit:** downloaded fresh from
  `https://make.fun/c/best-space-exploration-game-20261204-1200/kit`
  (8.9 MB, 7 Des 2026). RULES.txt (466 lines) and competition.yaml read
  in full before building. `vendor/makefun-game.ts` is the kit's file,
  copied byte-identical (sha256
  `dc67187521b24025ff952f8c231485a6eb92d6d71d29edd2a08154ffb4376129`).
- **Game code:** `game/src/*.js` + `game/index.html` — original, written
  in this session. No libraries, no frameworks, no images, no audio
  files; all art is canvas drawing, all sound is WebAudio synthesis.
- **Names and fiction:** original (SS Halcyon, Port Halcyon, Salvage
  Guild, Kestrel Expanse, Cinder, Tessell, Vyr, Keth, Ostro, the
  Anomaly). No commercial game's names, art, or music.
- **Screenshots:** real renders of this code, staged deterministically
  from seed 1 via `game/src/shots.js` and captured in headless Chromium
  (`tools/playtest.mjs`). No hand-made images.
- **Tests:** `tests/*.test.mjs` — node:test, no dependencies.
- **Design + judging analysis:** `DESIGN.md` (judge criteria, live-field
  bar from the public submissions feed, design decisions) and
  `MOCK_JUDGE.md` (structured pre-build review; no OpenRouter key was
  available, so no live model run — stated honestly in VERIFICATION.md).
