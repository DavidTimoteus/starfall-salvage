// Starfall Salvage — screenshot staging tests (node:test, no dependencies).
// Each shot starts from the same seed and plays the real rules forward, so
// staging it twice must give the same world and the same screen.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { createWorld } from '../game/src/world.js';
import { stageShot, SHOT_NAMES } from '../game/src/shots.js';

function hashWorld(world) {
  const s = world.state;
  const reduced = {
    ship: [s.ship.x.toFixed(1), s.ship.y.toFixed(1), s.ship.fuel.toFixed(1), s.ship.hull.toFixed(1)],
    resources: s.resources,
    score: s.score,
    sites: s.sites.map((x) => x.scanned),
    contracts: s.contracts.map((c) => c.done),
    log: s.log.map((l) => l.text),
    won: s.won,
    over: s.over,
  };
  return createHash('sha256').update(JSON.stringify(reduced)).digest('hex');
}

test('every shot stages deterministically', () => {
  for (const name of SHOT_NAMES) {
    const a = createWorld(1);
    const b = createWorld(1);
    const screenA = stageShot(a, name);
    const screenB = stageShot(b, name);
    assert.equal(screenA, screenB, `${name}: screen differs`);
    assert.equal(hashWorld(a), hashWorld(b), `${name}: world differs`);
  }
});

test('play shot reaches the Keth Derelict with a full log', () => {
  const world = createWorld(1);
  const screen = stageShot(world, 'play');
  assert.equal(screen, 'play');
  const keth = world.state.sites.find((s) => s.id === 'keth');
  const d = Math.hypot(keth.x - world.state.ship.x, keth.y - world.state.ship.y);
  assert.ok(d < 300, `ship is ${Math.round(d)}px from Keth`);
  assert.ok(world.state.log.length >= 4, `log has ${world.state.log.length} entries`);
  assert.ok(world.state.resources.ore > 0 || world.state.resources.data > 0);
});

test('scan shot lands a discovery on Vyr with a banner up', () => {
  const world = createWorld(1);
  const screen = stageShot(world, 'scan');
  assert.equal(screen, 'play');
  assert.ok(world.state.stats.discoveries >= 3, `${world.state.stats.discoveries} discoveries`);
  assert.ok(world.state.banner, 'no discovery banner');
  assert.ok(world.state.banner.text.includes('VYR'), world.state.banner.text);
  assert.ok(world.state.banner.sub.includes('×3'), world.state.banner.sub);
});

test('end shot plays the whole expedition to the win', () => {
  const world = createWorld(1);
  const screen = stageShot(world, 'end');
  assert.equal(screen, 'won', `ended on ${screen} (score ${world.state.score})`);
  assert.equal(world.state.won, true);
  assert.ok(world.state.score > 500, `score ${world.state.score}`);
});
