# system_prompt.md — Starfall Salvage build brief

Build a complete, original space exploration game for the make.fun
bounty "Make the best space exploration game"
(https://make.fun/bounty/best-space-exploration-game-20261204-1200):
$175, 50 places paid, deadline Mon 7 Dec 2026 19:00 WIB (12:00 UTC).

The game must run offline in a desktop browser from static files, with
keyboard + mouse. The AI judge compares games pairwise from screenshots
+ a source outline, in this order: (1) a complete game visible in the
screenshots — ship/rover on a space/surface map, planets/sites worth
reaching, a resource figure, a log of what was found; (2) fun and depth
— fuel/time making a route a decision, discoveries changing the next
move, a map rewarding going further; (3) feel and polish — visible
thrust/drift, a scan that answers, a discovery that lands; (4) look and
originality; (5) source split into files with one clear job each.

Deliverables: main.ts (Node 22) at the root; vendor/makefun-game.ts
copied from the kit unchanged; game/ (index.html + sources); 3–4
screenshots in screenshots/ (real renders); a verified, deterministic
dossier (main.ts run twice → identical bytes). Do not submit — the
submission goes through Sye after Boss approves.
