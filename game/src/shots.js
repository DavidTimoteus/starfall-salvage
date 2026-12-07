// Deterministic staged screenshots. Each shot starts from the same seed,
// then plays the real rules forward with an autopilot (waypoints, scans,
// docking, shop, dodges) — nothing is faked, nothing is posed by hand.
// The frame a shot returns is a frame the game really reaches.
//
// Shot list (see shots.json):
//   start — title screen, ship drifting by Port Halcyon (attract mode).
//   play  — mid-expedition by the Keth Derelict: log full, storm in frame.
//   scan  — the moment a discovery lands on Vyr (banner + streak ×3).
//   end   — the full expedition played to the win (or, if the pilot fails,
//           to the game-over screen — still a real ending).

import { HAZARDS, SCAN, SHIP, STEP } from './config.js';
import { EVENT_DISCOVERY, EVENT_WIN, EVENT_OVER } from './world.js';
import { sectorLocked } from './contracts.js';

const TAU = Math.PI * 2;

function siteById(world, id) {
  return world.state.sites.find((s) => s.id === id);
}

/**
 * An autopilot that flies a list of goals. Goals:
 *   { type: 'scan', site: id } — fly to the site, hold E until scanned.
 *   { type: 'dock' } — fly to Port Halcyon, dock, buy fuel if affordable.
 *   { type: 'goto', x, y } — fly to a point.
 * Returns the controls for this step; `done()` is true when the list ends.
 */
function createPilot(world, goals) {
  let index = 0;
  let dockTimer = 0;
  let fuelDivert = null;

  function current() {
    return goals[index] || null;
  }

  function advance() {
    index += 1;
    dockTimer = 0;
    fuelDivert = null;
  }

  function controlsFor() {
    const state = world.state;
    const ship = state.ship;
    const controls = {
      thrust: { x: 0, y: 0 },
      scan: false,
      brake: false,
      pulse: false,
      waypoint: null,
      shopKey: null,
    };
    if (!current()) return controls;

    // Pirates close in: fire the repulsor.
    for (const drone of state.drones) {
      if (!drone.alive) continue;
      if (Math.hypot(drone.x - ship.x, drone.y - ship.y) < 160) controls.pulse = true;
    }

    // An ion storm charging or striking overhead: leave the cell NOW,
    // with direct thrust away — a waypoint turn is too slow at full speed.
    for (const storm of state.storms) {
      if (storm.phase === 'calm') continue;
      const d = Math.hypot(storm.x - ship.x, storm.y - ship.y);
      if (d < storm.radius + 160) {
        const away = Math.atan2(ship.y - storm.y, ship.x - storm.x);
        controls.thrust = { x: Math.cos(away), y: Math.sin(away) };
        controls.waypoint = null;
        controls.scan = false;
        return controls;
      }
    }

    // Low fuel: divert to the nearest fuel cell first.
    if (ship.fuel < 28 && !fuelDivert) {
      let best = null;
      let bestDist = 1300;
      for (const pickup of state.pickups) {
        if (pickup.taken || pickup.kind !== 'fuel') continue;
        const d = Math.hypot(pickup.x - ship.x, pickup.y - ship.y);
        if (d < bestDist) { best = pickup; bestDist = d; }
      }
      if (best) fuelDivert = best;
    }
    if (fuelDivert) {
      if (fuelDivert.taken) fuelDivert = null;
      else {
        controls.waypoint = blendWaypoint(world, { x: fuelDivert.x, y: fuelDivert.y });
        return controls;
      }
    }

    const goal = current();
    if (goal.type === 'ore') {
      // Top the hold up to 25 ORE so the First Haul delivery can complete.
      if (state.resources.ore >= 25) { advance(); return controlsFor(); }
      let best = null;
      let bestDist = Infinity;
      for (const pickup of state.pickups) {
        if (pickup.taken || pickup.kind !== 'ore') continue;
        const d = Math.hypot(pickup.x - ship.x, pickup.y - ship.y);
        if (d < bestDist) { best = pickup; bestDist = d; }
      }
      if (!best) { advance(); return controlsFor(); }
      controls.waypoint = blendWaypoint(world, { x: best.x, y: best.y });
      return controls;
    }

    if (goal.type === 'scan') {
      const site = siteById(world, goal.site);
      if (!site) { advance(); return controlsFor(); }
      if (site.scanned) { advance(); return controlsFor(); }
      // Never ram a locked gate: if the site's sector is still locked,
      // hold position instead of burning fuel against the boundary.
      if (sectorLocked(state.contracts, site.sector)) {
        controls.brake = true;
        return controls;
      }
      const d = Math.hypot(site.x - ship.x, site.y - ship.y) - site.radius;
      if (d < 140) {
        // A rock drifting in while the ship holds still: break off and
        // slide away, then come back — the scan resumes where it paused.
        const near = nearestRock(world);
        if (near.dist < 130 && near.rock) {
          const away = Math.atan2(ship.y - near.rock.y, ship.x - near.rock.x);
          controls.waypoint = blendWaypoint(world, {
            x: ship.x + Math.cos(away) * 220,
            y: ship.y + Math.sin(away) * 220,
          });
          return controls;
        }
        controls.scan = true;
        controls.brake = true;
        if (site.id === 'anomaly') {
          // Hold station against the well's pull while scanning.
          const away = Math.atan2(ship.y - site.y, ship.x - site.x);
          controls.thrust = { x: Math.cos(away) * 0.9, y: Math.sin(away) * 0.9 };
          controls.brake = false;
        }
        return controls;
      }
      controls.waypoint = blendWaypoint(world, approachPoint(ship, site));
      return controls;
    }

    if (goal.type === 'dock') {
      const port = siteById(world, 'port');
      const d = Math.hypot(port.x - ship.x, port.y - ship.y);
      const speed = Math.hypot(ship.vx, ship.vy);
      if (state.docked) {
        dockTimer += STEP;
        if (ship.fuel < 60 && state.resources.credits >= 30) controls.shopKey = '1';
        if (dockTimer > 1.2) advance();
        return controls;
      }
      if (d < 260 && speed > 120) controls.brake = true;
      controls.waypoint = blendWaypoint(world, { x: port.x, y: port.y });
      return controls;
    }

    if (goal.type === 'goto') {
      const d = Math.hypot(goal.x - ship.x, goal.y - ship.y);
      if (d < 60) { advance(); return controlsFor(); }
      controls.waypoint = blendWaypoint(world, { x: goal.x, y: goal.y });
      return controls;
    }
    return controls;
  }

  return {
    controlsFor,
    done() {
      return index >= goals.length;
    },
  };
}

/** A point just off a site's surface, on the ship's side of it. */
function approachPoint(ship, site) {
  const dx = ship.x - site.x;
  const dy = ship.y - site.y;
  const d = Math.hypot(dx, dy) || 1;
  const stand = site.radius + 60;
  return { x: site.x + (dx / d) * stand, y: site.y + (dy / d) * stand };
}

/** Blend a waypoint away from nearby asteroids (potential field): the
 * ship keeps flying at its goal but curves around rocks instead of
 * committing to a hard dodge that can chain into a wall. */
function blendWaypoint(world, waypoint) {
  const ship = world.state.ship;
  let wx = waypoint.x;
  let wy = waypoint.y;
  for (const rock of world.state.asteroids) {
    const dx = ship.x - rock.x;
    const dy = ship.y - rock.y;
    const d = Math.hypot(dx, dy);
    const R = 280;
    if (d > R || d < 0.01) continue;
    const strength = (1 - d / R) * 320;
    wx += (dx / d) * strength;
    wy += (dy / d) * strength;
  }
  return { x: wx, y: wy };
}

/** The nearest asteroid, and how close it is. */
function nearestRock(world) {
  const ship = world.state.ship;
  let best = null;
  let bestDist = Infinity;
  for (const rock of world.state.asteroids) {
    const d = Math.hypot(rock.x - ship.x, rock.y - ship.y);
    if (d < bestDist) { best = rock; bestDist = d; }
  }
  return { rock: best, dist: bestDist };
}


function runSteps(world, pilot, maxSeconds, stopWhen) {
  let elapsed = 0;
  const controls = { thrust: { x: 0, y: 0 }, scan: false, brake: false, pulse: false, waypoint: null, shopKey: null };
  while (elapsed < maxSeconds) {
    const next = pilot ? pilot.controlsFor() : controls;
    const events = world.step(STEP, next);
    elapsed += STEP;
    if (stopWhen && stopWhen(events, elapsed)) return { events, elapsed };
    if (pilot && pilot.done()) return { events, elapsed };
    if (world.state.over || world.state.won) return { events, elapsed };
  }
  return { events: 0, elapsed };
}

/**
 * Stage one shot and return the screen it should be captured on.
 * The world is reset first, so every call is reproducible from the seed.
 */
export function stageShot(world, name) {
  world.reset();
  if (name === 'start') {
    // Attract mode: the ship drifts in a slow circle by the port.
    for (let i = 0; i < 5 * 60; i += 1) {
      world.step(STEP, { thrust: { x: Math.cos(i / 60), y: Math.sin(i / 60) * 0.4 }, scan: false, brake: false, pulse: false, waypoint: null, shopKey: null }, true);
    }
    return 'title';
  }
  if (name === 'play') {
    const pilot = createPilot(world, [
      { type: 'scan', site: 'cinder' },
      { type: 'ore' },
      { type: 'dock' },
      { type: 'scan', site: 'tessell' },
      { type: 'scan', site: 'vyr' },
      { type: 'scan', site: 'keth' },
    ]);
    const keth = siteById(world, 'keth');
    runSteps(world, pilot, 200, (events, elapsed) => {
      const d = Math.hypot(keth.x - world.state.ship.x, keth.y - world.state.ship.y);
      // Close enough that the derelict sits near the ship in the frame,
      // not half-cut at its edge.
      return d < 260;
    });
    return 'play';
  }
  if (name === 'scan') {
    const pilot = createPilot(world, [
      { type: 'scan', site: 'cinder' },
      { type: 'ore' },
      { type: 'dock' },
      { type: 'scan', site: 'tessell' },
      { type: 'scan', site: 'vyr' },
    ]);
    let discoveredAt = -1;
    runSteps(world, pilot, 200, (events, elapsed) => {
      if (events & EVENT_DISCOVERY) {
        if (world.state.stats.discoveries >= 3) {
          if (discoveredAt < 0) discoveredAt = elapsed;
          return elapsed - discoveredAt > 0.35;
        }
      }
      return false;
    });
    return 'play';
  }
  if (name === 'end') {
    const pilot = createPilot(world, [
      { type: 'scan', site: 'cinder' },
      { type: 'ore' },
      { type: 'dock' },
      { type: 'scan', site: 'tessell' },
      { type: 'scan', site: 'vyr' },
      { type: 'scan', site: 'keth' },
      { type: 'scan', site: 'ostro' },
      { type: 'scan', site: 'anomaly' },
      { type: 'dock' },
    ]);
    runSteps(world, pilot, 600, null);
    if (world.state.won) return 'won';
    if (world.state.over) return 'over';
    return 'play';
  }
  throw new Error(`unknown shot: ${name}`);
}

export const SHOT_NAMES = ['start', 'play', 'scan', 'end'];
