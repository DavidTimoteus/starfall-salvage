// Starfall Salvage — world logic tests (node:test, no dependencies).
// Run: node --test tests/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { createWorld, EVENT_DISCOVERY, EVENT_WIN, EVENT_OVER } from '../game/src/world.js';
import { STEP } from '../game/src/config.js';

const IDLE = { thrust: { x: 0, y: 0 }, scan: false, brake: false, pulse: false, waypoint: null, shopKey: null };

function hashState(world) {
  const s = world.state;
  const reduced = {
    ship: [s.ship.x.toFixed(2), s.ship.y.toFixed(2), s.ship.fuel.toFixed(2), s.ship.hull.toFixed(2)],
    resources: s.resources,
    score: s.score,
    clock: s.clock.toFixed(2),
    sites: s.sites.map((x) => x.scanned),
    contracts: s.contracts.map((c) => c.done),
    log: s.log.length,
    asteroids: s.asteroids.slice(0, 3).map((a) => [a.x.toFixed(1), a.y.toFixed(1)]),
  };
  return createHash('sha256').update(JSON.stringify(reduced)).digest('hex');
}

function drive(world, seconds, controlsFn) {
  let events = 0;
  for (let i = 0; i < seconds * 60; i += 1) {
    events |= world.step(STEP, controlsFn ? controlsFn(i) : IDLE);
    if (world.state.over || world.state.won) break;
  }
  return events;
}

test('same seed twice plays identically', () => {
  const a = createWorld(1);
  const b = createWorld(1);
  const scripted = (i) => ({
    ...IDLE,
    thrust: i < 120 ? { x: 1, y: 0 } : i < 240 ? { x: 0, y: 1 } : { x: 0, y: 0 },
    scan: i > 300,
  });
  drive(a, 10, scripted);
  drive(b, 10, scripted);
  assert.equal(hashState(a), hashState(b));
});

test('thrust burns fuel and moves the ship', () => {
  const world = createWorld(1);
  const before = world.state.ship.x;
  drive(world, 2, () => ({ ...IDLE, thrust: { x: 1, y: 0 } }));
  assert.ok(world.state.ship.x > before + 50);
  assert.ok(world.state.ship.fuel < 100);
});

test('scanning a site pays resources and raises the streak', () => {
  const world = createWorld(1);
  const cinder = world.state.sites.find((s) => s.id === 'cinder');
  world.state.ship.x = cinder.x;
  world.state.ship.y = cinder.y - cinder.radius - 40;
  const events = drive(world, 4, () => ({ ...IDLE, scan: true }));
  assert.ok(events & EVENT_DISCOVERY);
  assert.equal(cinder.scanned, true);
  assert.equal(world.state.resources.ore, 18);
  assert.equal(world.state.streak, 1);
  assert.ok(world.state.score >= 100);
});

test('a locked sector pushes the ship back until its contract is done', () => {
  const world = createWorld(1);
  world.state.ship.x = 1900;
  world.state.ship.y = 1800;
  world.state.ship.vx = 300;
  drive(world, 1, () => ({ ...IDLE, thrust: { x: 1, y: 0 } }));
  assert.ok(world.state.ship.x < 1920, `crossed the gate at ${world.state.ship.x}`);
  assert.ok(world.state.log.some((l) => l.text.includes('GATE LOCKED')));
});

test('delivering 25 ore at Port completes contract c1', () => {
  const world = createWorld(1);
  world.state.resources.ore = 25;
  world.state.ship.x = 480;
  world.state.ship.y = 1700;
  world.state.ship.vx = 0;
  world.state.ship.vy = 0;
  const events = drive(world, 2, () => IDLE);
  const c1 = world.state.contracts.find((c) => c.id === 'c1');
  assert.equal(c1.done, true);
  assert.equal(world.state.resources.credits, 60);
  assert.equal(world.state.resources.ore, 0);
  assert.ok(events & 8); // EVENT_CONTRACT
});

test('an asteroid hit costs hull and resets the streak', () => {
  const world = createWorld(1);
  world.state.streak = 3;
  const rock = world.state.asteroids[0];
  world.state.ship.x = rock.x;
  world.state.ship.y = rock.y;
  rock.vx = 0;
  rock.vy = 0;
  drive(world, 0.2, () => IDLE);
  assert.ok(world.state.ship.hull < 100);
  assert.equal(world.state.streak, 0);
});

test('an ion storm strike hurts inside the cell', () => {
  const world = createWorld(1);
  const storm = world.state.storms[0];
  storm.phase = 'strike';
  storm.t = 1.5;
  world.state.ship.x = storm.x;
  world.state.ship.y = storm.y;
  world.state.ship.vx = 0;
  world.state.ship.vy = 0;
  const hull = world.state.ship.hull;
  drive(world, 1, () => IDLE);
  assert.ok(world.state.ship.hull < hull);
});

test('the repulsor pulse kills a drone and salvages ore', () => {
  const world = createWorld(1);
  const drone = world.state.drones[0];
  drone.hull = 15;
  world.state.ship.x = drone.x - 50;
  world.state.ship.y = drone.y;
  const ore = world.state.resources.ore;
  drive(world, 0.2, () => ({ ...IDLE, pulse: true }));
  assert.equal(drone.alive, false);
  assert.equal(world.state.resources.ore, ore + 6);
});

test('the Anomalys pull slingshots a fast pass', () => {
  const world = createWorld(1);
  const well = world.state.sites.find((s) => s.id === 'anomaly');
  world.state.ship.x = well.x - 400;
  world.state.ship.y = well.y;
  world.state.ship.vx = 300;
  world.state.ship.vy = 0;
  drive(world, 2, () => IDLE);
  assert.ok(world.state.log.some((l) => l.text.includes('GRAVITY ASSIST')));
});

test('out of fuel, the rescue tug refuels the ship', () => {
  const world = createWorld(1);
  world.state.ship.fuel = 0;
  world.state.ship.vx = 0;
  world.state.ship.vy = 0;
  world.state.ship.x = 2500;
  world.state.ship.y = 1800;
  drive(world, 8, () => IDLE);
  assert.ok(world.state.ship.fuel > 0);
});

test('win: all contracts + all sites + docked at Port', () => {
  const world = createWorld(1);
  for (const c of world.state.contracts) c.done = true;
  for (const s of world.state.sites) {
    if (s.kind !== 'station') s.scanned = true;
  }
  world.state.ship.x = 480;
  world.state.ship.y = 1700;
  world.state.ship.vx = 0;
  world.state.ship.vy = 0;
  const events = drive(world, 1, () => IDLE);
  assert.ok(events & EVENT_WIN);
  assert.equal(world.state.won, true);
});

test('hull zero ends the expedition', () => {
  const world = createWorld(1);
  world.state.ship.hull = 5;
  const rock = world.state.asteroids[0];
  world.state.ship.x = rock.x;
  world.state.ship.y = rock.y;
  rock.vx = 0;
  rock.vy = 0;
  const events = drive(world, 0.5, () => IDLE);
  assert.ok(events & EVENT_OVER);
  assert.equal(world.state.over, true);
  assert.equal(world.state.overReason, 'hull');
});
