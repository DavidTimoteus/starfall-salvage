# STARFALL SALVAGE

A space exploration game: chart seven sites across five sectors, finish three
Guild contracts, and come home — before the mission clock runs out.

## Play

Open `game/index.html` in a browser (or serve the folder with any static
server, e.g. `node serve.ts`) and press **Start Expedition**.

- **Fly** — WASD / arrow keys to thrust, **S / Space** to brake.
- **Scan** — hold **E** near an unscanned site to chart it.
- **Pulse** — **Q** fires a repulsor blast that shoves drones and asteroids away.
- **Dock** — drift slowly into Port Halcyon to open the shop (keys **1–5**).
- **Map** — click the minimap to set an autopilot course.

## The expedition

- **7 sites** to scan: planets, a derelict, the Anomaly — each with its own
  intel, resources and points. Scanning in a streak multiplies the score.
- **3 Guild contracts** gate the sectors: finish a contract to unlock the
  next sector (Veil Nebula, Frost Reaches, The Maw).
- **Hazards**: an asteroid belt, cycling ion storms, pirate drones, and the
  Anomaly's gravity well — pull, slingshot, or swallow.
- **Fuel is life**: thrust burns fuel; fuel cells, repair kits and ore caches
  drift through the field. Run dry and the Guild sends a rescue tug — for a
  price.
- **Win**: all contracts done, all sites scanned, docked at Port Halcyon.
  The remaining mission clock becomes a time bonus.

## Tech

- Vanilla JavaScript + Canvas 2D, no build step, no external assets.
- One fixed-step simulation (`game/src/world.js`) shared by the browser, the
  tests and the screenshot stager — the same code runs everywhere.
- Deterministic world: seeded RNG, clock-driven flicker, no `Math.random`
  in rendering, so staged screenshots are the same frame every time.
- WebAudio synth SFX (no audio files); HUD, minimap, start/end screens and
  the mission log are all in-game.

## Files

```
game/
  index.html        entry point
  src/
    main.js         game loop, screens, input wiring
    world.js        physics, sites, hazards, scanning, score
    render.js       canvas scene: space, sectors, ship, hazards
    hud.js          HUD, minimap, log, banners, screens
    config.js       tuning: ship, world, hazards, shop, contracts
    contracts.js    contract state machine
    audio.js        WebAudio synth SFX
    input.js        keyboard + pointer controls
    random.js       seeded RNG
    shots.js        staged screenshot scenes
tools/playtest.mjs  headless play-test + screenshot generator
tests/              node:test suites (world + shots)
```

## Tests

```sh
node --test tests/*.test.mjs   # 16 tests
node tools/playtest.mjs        # headless play-through + screenshots
```

## Credits

Built for the make.fun "Best Space Exploration Game" bounty.
