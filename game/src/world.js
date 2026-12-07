// STARFALL SALVAGE — the world: ship physics, sites, hazards, pickups,
// scanning, the log and the score. One fixed-step update; no drawing, no
// input device — the caller passes plain controls, so the same code runs
// in the browser, in tests and in the screenshot stager.

import {
  CONTRACTS, HAZARDS, MISSION_SECONDS, PICKUPS, SCAN, SECTORS, SHIP,
  SHOP, SITES, STEP, STREAK_MAX, WORLD,
} from './config.js';
import { createRandom, randomInt, randomRange } from './random.js';
import {
  allContractsDone, checkDockContracts, checkScanContracts,
  completeContract, createContracts, sectorAt, sectorLocked,
} from './contracts.js';

export const EVENT_HIT = 1;
export const EVENT_SCAN = 2;
export const EVENT_DISCOVERY = 4;
export const EVENT_CONTRACT = 8;
export const EVENT_OVER = 16;
export const EVENT_WIN = 32;
export const EVENT_DOCK = 64;
export const EVENT_PICKUP = 128;
export const EVENT_PULSE = 256;

const TAU = Math.PI * 2;

function makeShip() {
  return {
    x: 480, y: 1650, vx: 0, vy: 0, angle: -Math.PI / 2,
    fuel: SHIP.fuelMax, hull: SHIP.hullMax, invuln: 0,
    pulseCooldown: 0, thrusting: false,
    upgrades: { engine: false, shield: false, scanner: false },
  };
}

function makeSites(rng) {
  return SITES.map((site) => ({
    ...site, scanned: false, scanProgress: 0,
    wobble: rng() * TAU,
  }));
}

function makeAsteroids(rng) {
  const rocks = [];
  for (let i = 0; i < HAZARDS.asteroidCount; i += 1) {
    const inBelt = i < 18;
    rocks.push({
      x: inBelt ? randomRange(rng, 1000, 1900) : randomRange(rng, 200, WORLD.width - 200),
      y: randomRange(rng, 200, WORLD.height - 200),
      vx: randomRange(rng, -HAZARDS.asteroidSpeed[1], HAZARDS.asteroidSpeed[1]),
      vy: randomRange(rng, -HAZARDS.asteroidSpeed[1], HAZARDS.asteroidSpeed[1]),
      r: randomRange(rng, HAZARDS.asteroidRadius[0], HAZARDS.asteroidRadius[1]),
      spin: randomRange(rng, -0.6, 0.6),
      angle: rng() * TAU,
    });
  }
  return rocks;
}

function makeDrones(rng) {
  const drones = [];
  for (let i = 0; i < HAZARDS.droneCount; i += 1) {
    drones.push({
      x: randomRange(rng, 3000, 3700),
      y: randomRange(rng, 900, 2600),
      vx: 0, vy: 0, hull: HAZARDS.droneHull,
      fireT: randomRange(rng, 1, 2), alive: true,
    });
  }
  return drones;
}

function makePickups(rng) {
  const pickups = [];
  const spots = [];
  for (let i = 0; i < PICKUPS.fuelCells; i += 1) spots.push('fuel');
  for (let i = 0; i < PICKUPS.repairKits; i += 1) spots.push('repair');
  for (let i = 0; i < PICKUPS.oreCaches; i += 1) spots.push('ore');
  for (const kind of spots) {
    pickups.push({
      kind,
      x: randomRange(rng, 300, WORLD.width - 300),
      y: randomRange(rng, 300, WORLD.height - 300),
      taken: false,
      bob: rng() * TAU,
    });
  }
  return pickups;
}

export function createWorld(seed) {
  const rng = createRandom(seed);
  let state = null;

  function reset() {
    const fresh = createRandom(seed);
    const storms = HAZARDS.stormCells.map((cell) => ({
      ...cell, phase: 'calm', t: fresh() * HAZARDS.stormCalm,
    }));
    state = {
      seed,
      time: 0,
      clock: MISSION_SECONDS,
      score: 0,
      ship: makeShip(),
      resources: { credits: 0, ore: 0, data: 0, relics: 0 },
      sites: makeSites(fresh),
      contracts: createContracts(),
      asteroids: makeAsteroids(fresh),
      storms,
      drones: makeDrones(fresh),
      shots: [],
      pickups: makePickups(fresh),
      particles: [],
      log: [],
      streak: 0,
      docked: false,
      wasDocked: false,
      banner: null,
      over: false,
      overReason: null,
      won: false,
      trauma: 0,
      gateWarnAt: -10,
      rescueAt: -10,
      assistReady: true,
      stats: { scans: 0, kills: 0, discoveries: 0, distance: 0, contracts: 0 },
    };
    logLine('Guild dispatch: chart all 7 sites, finish 3 contracts, come home.');
    logLine('Fuel is life. Scan with E. Click the map to set a course.');
  }

  function logLine(text, kind = 'info') {
    state.log.push({ t: state.time, text, kind });
    if (state.log.length > 40) state.log.shift();
  }

  function addScore(points, label) {
    state.score += points;
    if (label) logLine(`${label} +${points}`, 'score');
  }

  function spawnParticles(x, y, count, color, speed) {
    for (let i = 0; i < count; i += 1) {
      const angle = (i / count) * TAU + state.time;
      const v = speed * (0.4 + ((i * 37) % 10) / 14);
      state.particles.push({
        x, y, vx: Math.cos(angle) * v, vy: Math.sin(angle) * v,
        life: 0.5, maxLife: 0.5, color, size: 2 + ((i * 13) % 3),
      });
    }
    if (state.particles.length > 320) state.particles.splice(0, state.particles.length - 320);
  }

  function damageShip(amount, cause) {
    const ship = state.ship;
    if (ship.invuln > 0 || state.over || state.won) return EVENT_HIT;
    ship.hull -= amount;
    ship.invuln = SHIP.invulnerable;
    state.streak = 0;
    state.trauma = Math.min(1, state.trauma + 0.45);
    spawnParticles(ship.x, ship.y, 14, '#ff6b5e', 160);
    logLine(`HULL -${amount} — ${cause}`, 'danger');
    if (ship.hull <= 0) {
      ship.hull = 0;
      state.over = true;
      state.overReason = 'hull';
      return EVENT_HIT | EVENT_OVER;
    }
    return EVENT_HIT;
  }

  function scanTarget() {
    const ship = state.ship;
    const range = ship.upgrades.scanner ? SCAN.upgradedRange : SCAN.range;
    let best = null;
    let bestDist = Infinity;
    for (const site of state.sites) {
      if (site.scanned || site.kind === 'station') continue;
      const d = Math.hypot(site.x - ship.x, site.y - ship.y) - site.radius;
      if (d < range && d < bestDist) {
        best = site;
        bestDist = d;
      }
    }
    return best;
  }

  function finishScan(site) {
    const ship = state.ship;
    const multiplier = 1 + Math.min(STREAK_MAX - 1, state.streak);
    site.scanned = true;
    site.scanProgress = 0;
    state.streak += 1;
    state.stats.scans += 1;
    state.stats.discoveries += 1;
    const points = site.points * multiplier;
    if (site.resource === 'ore') state.resources.ore += site.amount;
    if (site.resource === 'data') state.resources.data += site.amount;
    if (site.resource === 'relics') state.resources.relics += site.amount;
    state.score += points;
    state.banner = {
      text: `DISCOVERED — ${site.name.toUpperCase()}`,
      sub: `+${site.amount} ${site.resource.toUpperCase()}  ·  +${points} PTS  ·  STREAK ×${multiplier}`,
      until: state.time + 3.2,
    };
    logLine(`SCANNED ${site.name} — +${site.amount} ${site.resource} ×${multiplier}`, 'good');
    logLine(site.intel, 'info');
    spawnParticles(site.x, site.y, 26, site.color, 200);
    const contract = checkScanContracts(state.contracts, site.id);
    let events = EVENT_DISCOVERY;
    if (contract) {
      const { credits, unlocks } = completeContract(contract);
      state.resources.credits += credits;
      state.stats.contracts += 1;
      logLine(`CONTRACT COMPLETE: ${contract.name} +${credits} CR — Sector ${unlocks} open`, 'good');
      events |= EVENT_CONTRACT;
    }
    return events;
  }

  function firePulse() {
    const ship = state.ship;
    if (ship.pulseCooldown > 0 || ship.fuel < SHIP.pulseCost) return 0;
    ship.fuel -= SHIP.pulseCost;
    ship.pulseCooldown = SHIP.pulseCooldown;
    let events = EVENT_PULSE;
    spawnParticles(ship.x, ship.y, 22, '#7fe7ff', 260);
    for (const drone of state.drones) {
      if (!drone.alive) continue;
      const d = Math.hypot(drone.x - ship.x, drone.y - ship.y);
      if (d < SHIP.pulseRange) {
        drone.hull -= SHIP.pulseDamage;
        const push = 260;
        drone.vx += ((drone.x - ship.x) / (d || 1)) * push;
        drone.vy += ((drone.y - ship.y) / (d || 1)) * push;
        if (drone.hull <= 0) {
          drone.alive = false;
          state.stats.kills += 1;
          state.resources.ore += HAZARDS.droneOreDrop;
          state.score += 25;
          logLine(`Drone destroyed — +${HAZARDS.droneOreDrop} ORE salvaged`, 'good');
          spawnParticles(drone.x, drone.y, 20, '#ffb347', 200);
        }
      }
    }
    for (const rock of state.asteroids) {
      const d = Math.hypot(rock.x - ship.x, rock.y - ship.y);
      if (d < SHIP.pulseRange + rock.r) {
        rock.vx += ((rock.x - ship.x) / (d || 1)) * 200;
        rock.vy += ((rock.y - ship.y) / (d || 1)) * 200;
      }
    }
    return events;
  }

  function buyShop(key) {
    const ship = state.ship;
    if (!state.docked) return false;
    const item = SHOP.find((i) => i.key === key);
    if (!item || state.resources.credits < item.cost) return false;
    if (item.key === '3' && ship.upgrades.engine) return false;
    if (item.key === '4' && ship.upgrades.shield) return false;
    if (item.key === '5' && ship.upgrades.scanner) return false;
    state.resources.credits -= item.cost;
    if (item.key === '1') ship.fuel = Math.min(SHIP.fuelMax, ship.fuel + 50);
    if (item.key === '2') ship.hull = Math.min(SHIP.hullMax, ship.hull + 40);
    if (item.key === '3') ship.upgrades.engine = true;
    if (item.key === '4') ship.upgrades.shield = true;
    if (item.key === '5') ship.upgrades.scanner = true;
    logLine(`Bought ${item.name} — ${item.cost} CR`, 'good');
    return true;
  }

  function step(dt, controls, attract = false) {
    if (!state || state.over || state.won) return 0;
    const ship = state.ship;
    let events = 0;
    state.time += dt;
    if (!attract) state.clock -= dt;
    if (state.clock <= 0 && !attract) {
      state.clock = 0;
      state.over = true;
      state.overReason = 'time';
      logLine('Mission clock expired — the Guild calls the expedition.', 'danger');
      return EVENT_OVER;
    }

    const burn = ship.upgrades.engine ? SHIP.fuelBurn * 0.65 : SHIP.fuelBurn;
    const thrust = controls.thrust || { x: 0, y: 0 };
    const thrusting = (thrust.x !== 0 || thrust.y !== 0) && ship.fuel > 0;
    if (thrusting) {
      const len = Math.hypot(thrust.x, thrust.y) || 1;
      ship.vx += (thrust.x / len) * SHIP.thrust * dt;
      ship.vy += (thrust.y / len) * SHIP.thrust * dt;
      ship.angle = Math.atan2(thrust.y, thrust.x);
      if (!attract) ship.fuel = Math.max(0, ship.fuel - burn * dt);
      if (state.time % 0.12 < dt) {
        state.particles.push({
          x: ship.x - Math.cos(ship.angle) * 18, y: ship.y - Math.sin(ship.angle) * 18,
          vx: -Math.cos(ship.angle) * 90 + (ship.vx * 0.2), vy: -Math.sin(ship.angle) * 90 + (ship.vy * 0.2),
          life: 0.4, maxLife: 0.4, color: '#ffb347', size: 3,
        });
      }
    }
    ship.thrusting = thrusting;

    // Autopilot waypoint: steer toward it; arriving clears it.
    const waypoint = controls.waypoint;
    if (waypoint && !thrusting) {
      const dx = waypoint.x - ship.x;
      const dy = waypoint.y - ship.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 30) {
        if (controls.onArrive) controls.onArrive();
      } else if (ship.fuel > 0) {
        const want = Math.atan2(dy, dx);
        let diff = want - ship.angle;
        while (diff > Math.PI) diff -= TAU;
        while (diff < -Math.PI) diff += TAU;
        if (Math.abs(diff) < 1.1) {
          ship.vx += Math.cos(want) * SHIP.thrust * dt;
          ship.vy += Math.sin(want) * SHIP.thrust * dt;
          ship.angle = want;
          if (!attract) ship.fuel = Math.max(0, ship.fuel - burn * dt);
          ship.thrusting = true;
        } else {
          ship.angle += Math.sign(diff) * SHIP.turnRate * dt;
        }
      }
    }

    if (controls.brake) {
      ship.vx *= Math.max(0, 1 - SHIP.brake * dt);
      ship.vy *= Math.max(0, 1 - SHIP.brake * dt);
    }
    const dragK = Math.max(0, 1 - SHIP.drag * dt);
    ship.vx *= dragK;
    ship.vy *= dragK;
    const speed = Math.hypot(ship.vx, ship.vy);
    if (speed > SHIP.maxSpeed) {
      ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
      ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
    }
    state.stats.distance += speed * dt;

    const prevX = ship.x;
    const prevY = ship.y;
    ship.x += ship.vx * dt;
    ship.y += ship.vy * dt;

    // Sector gates: a locked sector pushes the ship back.
    const prevSector = sectorAt(prevX);
    const nextSector = sectorAt(ship.x);
    if (nextSector !== prevSector && sectorLocked(state.contracts, nextSector)) {
      ship.x = prevX;
      ship.y = prevY;
      ship.vx *= -0.3;
      ship.vy *= -0.3;
      if (state.time - state.gateWarnAt > 3) {
        state.gateWarnAt = state.time;
        const need = SECTORS.find((s) => s.id === nextSector).needs;
        const contract = CONTRACTS.find((c) => c.id === need);
        logLine(`GATE LOCKED — Sector ${nextSector} needs contract: ${contract ? contract.name : need}`, 'danger');
      }
    }

    // World bounds: soft bounce.
    if (ship.x < 20) { ship.x = 20; ship.vx = Math.abs(ship.vx) * 0.4; }
    if (ship.x > WORLD.width - 20) { ship.x = WORLD.width - 20; ship.vx = -Math.abs(ship.vx) * 0.4; }
    if (ship.y < 20) { ship.y = 20; ship.vy = Math.abs(ship.vy) * 0.4; }
    if (ship.y > WORLD.height - 20) { ship.y = WORLD.height - 20; ship.vy = -Math.abs(ship.vy) * 0.4; }

    // Planets and the station are solid: push the ship out to the surface.
    for (const site of state.sites) {
      const dx = ship.x - site.x;
      const dy = ship.y - site.y;
      const d = Math.hypot(dx, dy);
      const min = site.radius + SHIP.radius;
      if (d < min && d > 0.01) {
        const nx = dx / d;
        const ny = dy / d;
        ship.x = site.x + nx * min;
        ship.y = site.y + ny * min;
        const inward = ship.vx * nx + ship.vy * ny;
        if (inward < 0) {
          ship.vx -= inward * nx;
          ship.vy -= inward * ny;
        }
      }
    }

    if (ship.invuln > 0) ship.invuln -= dt;
    if (ship.pulseCooldown > 0) ship.pulseCooldown -= dt;
    if (state.trauma > 0) state.trauma = Math.max(0, state.trauma - dt * 1.4);
    if (state.banner && state.time > state.banner.until) state.banner = null;

    // Out of fuel, dead in space: the Guild sends a rescue tug.
    if (ship.fuel <= 0 && speed < 5 && state.time - state.rescueAt > 6 && !attract) {
      state.rescueAt = state.time;
      if (state.resources.credits >= 20) {
        state.resources.credits -= 20;
        ship.fuel = 30;
        logLine('RESCUE TUG — fuel +30 (−20 CR). Fly careful.', 'danger');
      } else {
        ship.fuel = 30;
        state.score = Math.max(0, state.score - 50);
        logLine('RESCUE TUG — fuel +30 (−50 PTS). Fly careful.', 'danger');
      }
    }

    // Asteroids drift and hit.
    for (const rock of state.asteroids) {
      rock.x += rock.vx * dt;
      rock.y += rock.vy * dt;
      rock.angle += rock.spin * dt;
      if (rock.x < 0) rock.x = WORLD.width;
      if (rock.x > WORLD.width) rock.x = 0;
      if (rock.y < 0) rock.y = WORLD.height;
      if (rock.y > WORLD.height) rock.y = 0;
      if (attract) continue;
      const d = Math.hypot(rock.x - ship.x, rock.y - ship.y);
      if (d < rock.r + SHIP.radius) {
        events |= damageShip(HAZARDS.asteroidDamage, 'asteroid impact');
        const push = 200;
        ship.vx += ((ship.x - rock.x) / (d || 1)) * push;
        ship.vy += ((ship.y - rock.y) / (d || 1)) * push;
      }
    }

    // Ion storms cycle calm → charge → strike.
    for (const storm of state.storms) {
      storm.t -= dt;
      if (storm.t <= 0) {
        if (storm.phase === 'calm') { storm.phase = 'charge'; storm.t = HAZARDS.stormCharge; }
        else if (storm.phase === 'charge') {
          storm.phase = 'strike'; storm.t = HAZARDS.stormStrike;
          if (Math.hypot(storm.x - ship.x, storm.y - ship.y) < storm.radius + 60) {
            logLine('ION STORM STRIKE — clear the cell!', 'danger');
          }
        } else { storm.phase = 'calm'; storm.t = HAZARDS.stormCalm; }
      }
      if (storm.phase === 'strike' && !attract && !ship.upgrades.shield) {
        const d = Math.hypot(storm.x - ship.x, storm.y - ship.y);
        if (d < storm.radius) {
          ship.hull -= HAZARDS.stormDamage * dt;
          if (ship.hull <= 0) {
            ship.hull = 0;
            state.over = true;
            state.overReason = 'storm';
            logLine('Hull lost to the ion storm.', 'danger');
            return events | EVENT_OVER;
          }
        }
      }
    }

    // Pirate drones chase and shoot.
    for (const drone of state.drones) {
      if (!drone.alive) continue;
      const dx = ship.x - drone.x;
      const dy = ship.y - drone.y;
      const d = Math.hypot(dx, dy);
      if (!attract && d < HAZARDS.droneSight) {
        drone.vx += (dx / (d || 1)) * 260 * dt;
        drone.vy += (dy / (d || 1)) * 260 * dt;
        drone.fireT -= dt;
        if (drone.fireT <= 0 && d < 520) {
          drone.fireT = HAZARDS.droneFireEvery;
          state.shots.push({
            x: drone.x, y: drone.y,
            vx: (dx / (d || 1)) * HAZARDS.droneShotSpeed,
            vy: (dy / (d || 1)) * HAZARDS.droneShotSpeed,
            life: 3, friendly: false,
          });
        }
      } else {
        drone.vx *= 0.98;
        drone.vy *= 0.98;
      }
      const ds = Math.hypot(drone.vx, drone.vy);
      if (ds > HAZARDS.droneSpeed) {
        drone.vx = (drone.vx / ds) * HAZARDS.droneSpeed;
        drone.vy = (drone.vy / ds) * HAZARDS.droneSpeed;
      }
      drone.x += drone.vx * dt;
      drone.y += drone.vy * dt;
      if (!attract && d < 26 + SHIP.radius) {
        events |= damageShip(6, 'drone ram');
      }
    }

    // Enemy shots fly and hit.
    for (const shot of state.shots) {
      shot.x += shot.vx * dt;
      shot.y += shot.vy * dt;
      shot.life -= dt;
      if (!attract && !shot.friendly) {
        const d = Math.hypot(shot.x - ship.x, shot.y - ship.y);
        if (d < SHIP.radius + 4) {
          shot.life = 0;
          events |= damageShip(HAZARDS.droneDamage, 'drone fire');
        }
      }
    }
    state.shots = state.shots.filter((s) => s.life > 0);

    // The Anomaly's gravity well: pull, slingshot, or swallow.
    const well = state.sites.find((s) => s.id === 'anomaly');
    if (well) {
      const dx = well.x - ship.x;
      const dy = well.y - ship.y;
      const d = Math.hypot(dx, dy);
      if (d < HAZARDS.wellRadius) {
        const pull = HAZARDS.wellPull * (1 - d / HAZARDS.wellRadius);
        ship.vx += (dx / (d || 1)) * pull * dt;
        ship.vy += (dy / (d || 1)) * pull * dt;
        if (d < HAZARDS.wellKillRadius && !attract) {
          events |= damageShip(HAZARDS.wellDamage, "the Anomaly's grip");
          ship.vx += ((ship.x - well.x) / (d || 1)) * 420;
          ship.vy += ((ship.y - well.y) / (d || 1)) * 420;
          state.assistReady = true;
        } else if (d > 200 && d < 500 && speed > 240 && state.assistReady && !attract) {
          state.assistReady = false;
          state.score += 25;
          logLine('GRAVITY ASSIST — the Anomaly throws you onward +25', 'good');
          spawnParticles(ship.x, ship.y, 16, '#e07bff', 220);
        } else if (d > 560) {
          state.assistReady = true;
        }
      }
    }

    // Pickups.
    for (const pickup of state.pickups) {
      if (pickup.taken) continue;
      const d = Math.hypot(pickup.x - ship.x, pickup.y - ship.y);
      if (d < 34) {
        pickup.taken = true;
        events |= EVENT_PICKUP;
        if (pickup.kind === 'fuel') {
          ship.fuel = Math.min(SHIP.fuelMax, ship.fuel + PICKUPS.fuelAmount);
          logLine(`Fuel cell +${PICKUPS.fuelAmount} FUEL`, 'good');
        } else if (pickup.kind === 'repair') {
          ship.hull = Math.min(SHIP.hullMax, ship.hull + PICKUPS.repairAmount);
          logLine(`Repair kit +${PICKUPS.repairAmount} HULL`, 'good');
        } else {
          state.resources.ore += PICKUPS.oreAmount;
          logLine(`Ore cache +${PICKUPS.oreAmount} ORE`, 'good');
        }
      }
    }

    // Pulse (repulsor blast).
    if (controls.pulse) events |= firePulse();

    // Docking at Port Halcyon: slow + close.
    const port = state.sites.find((s) => s.id === 'port');
    const portDist = Math.hypot(port.x - ship.x, port.y - ship.y);
    const wasDocked = state.docked;
    state.docked = portDist < 110 && speed < 70;
    if (state.docked && !wasDocked) {
      events |= EVENT_DOCK;
      logLine('Docked at Port Halcyon — shop open (keys 1–5), contracts on the board.', 'info');
    }
    if (controls.shopKey) buyShop(controls.shopKey);
    const dockContract = checkDockContracts(state.contracts, state);
    if (dockContract) {
      const { credits, unlocks } = completeContract(dockContract);
      state.resources.ore -= 25;
      state.resources.credits += credits;
      state.stats.contracts += 1;
      logLine(`CONTRACT COMPLETE: ${dockContract.name} +${credits} CR — Sector ${unlocks} open`, 'good');
      events |= EVENT_CONTRACT;
    }

    // Scanning: hold E near an unscanned site.
    const target = scanTarget();
    for (const site of state.sites) {
      if (site !== target) site.scanProgress = 0;
    }
    if (target && controls.scan && !attract) {
      const seconds = ship.upgrades.scanner ? SCAN.upgradedSeconds : SCAN.seconds;
      const before = Math.floor((target.scanProgress / seconds) * 4);
      target.scanProgress += dt;
      const after = Math.floor((target.scanProgress / seconds) * 4);
      if (after > before) events |= EVENT_SCAN;
      if (target.scanProgress >= seconds) {
        events |= finishScan(target);
      }
    }

    // Win: all contracts + all sites scanned + docked at home.
    if (!attract && allContractsDone(state.contracts)
      && state.sites.every((s) => s.scanned || s.kind === 'station')
      && state.docked) {
      state.won = true;
      const timeBonus = Math.round(state.clock) * 2;
      state.score += timeBonus;
      logLine(`EXPEDITION COMPLETE — time bonus +${timeBonus}`, 'good');
      return events | EVENT_WIN;
    }

    // Particles age.
    for (const p of state.particles) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
    }
    state.particles = state.particles.filter((p) => p.life > 0);

    return events;
  }

  reset();

  return {
    get state() {
      return state;
    },
    reset,
    step,
    buyShop,
    sectorAt: (x) => sectorAt(x),
    sectorLocked: (sectorId) => sectorLocked(state.contracts, sectorId),
    scanTarget,
    logLine,
  };
}
