// STARFALL SALVAGE — boot, the 60 Hz loop, screens and input wiring.
// The world is stepped at a fixed 1/60 s with an accumulator, so the game
// plays the same on a fast machine and a slow one. `?shot=<name>&seed=N`
// stages a deterministic screenshot instead of the title screen, and sets
// window.__shotReady when the frame is ready to capture.

import { BEST_KEY, FIELD, SHOP, STEP } from './config.js';
import { createInput, ACTION_CONFIRM, ACTION_PAUSE, ACTION_PULSE, ACTION_MUTE } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer } from './render.js';
import { createHud } from './hud.js';
import { createWorld, EVENT_CONTRACT, EVENT_DISCOVERY, EVENT_DOCK, EVENT_HIT, EVENT_OVER, EVENT_PICKUP, EVENT_PULSE, EVENT_SCAN, EVENT_WIN } from './world.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seed = Number(params.get('seed') || '1') || 1;

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const renderer = createRenderer(canvas);
const hud = createHud(canvas);
const input = createInput(canvas);
const audio = createAudio();
const world = createWorld(seed);

let screen = shotName ? 'shot' : 'title';
let lastTime = performance.now();
let accumulator = 0;
let waypoint = null;
let best = 0;
try {
  best = Number(window.localStorage.getItem(BEST_KEY) || '0') || 0;
} catch {
  best = 0;
}

function setStatus(text) {
  if (status) status.textContent = text;
  document.title = `Starfall Salvage — ${text}`;
}

function saveBest() {
  if (world.state.score > best) {
    best = world.state.score;
    try {
      window.localStorage.setItem(BEST_KEY, String(best));
    } catch {
      // Best score is a nicety; a blocked store never stops the game.
    }
  }
}

function startGame() {
  world.reset();
  waypoint = null;
  screen = 'play';
  setStatus('Surveying the Kestrel Expanse — scan sites, finish contracts, come home.');
  audio.unlock();
}

function handleEvents(events) {
  if (events & EVENT_SCAN) audio.scanTick();
  if (events & EVENT_DISCOVERY) audio.discovery();
  if (events & EVENT_CONTRACT) audio.contract();
  if (events & EVENT_HIT) audio.damage();
  if (events & EVENT_PULSE) audio.pulse();
  if (events & EVENT_PICKUP) audio.coin();
  if (events & EVENT_DOCK) audio.coin();
  if (events & EVENT_WIN) {
    audio.win();
    saveBest();
    screen = 'won';
    setStatus(`Expedition complete — ${world.state.score} points.`);
  }
  if (events & EVENT_OVER) {
    audio.lose();
    saveBest();
    screen = 'over';
    setStatus('Expedition failed.');
  }
}

function stepPlay(dt) {
  const thrust = input.thrust();
  const actions = input.takeActions();
  const click = input.takeClick();
  const pressed = input.takePressed();
  if (actions & ACTION_PAUSE) {
    screen = 'paused';
    setStatus('Paused.');
    return;
  }
  if (actions & ACTION_MUTE) {
    const muted = audio.toggleMute();
    setStatus(muted ? 'Muted.' : 'Sound on.');
  }
  if (actions & ACTION_CONFIRM) audio.unlock();
  if (pressed.KeyR || pressed.KeyT) {
    startGame();
    return;
  }
  if (click) {
    audio.unlock();
    const cam = renderer.camera(world.state);
    const worldPoint = {
      x: click.x + (cam.x - FIELD.width / 2),
      y: click.y + (cam.y - FIELD.height / 2),
    };
    if (world.state.docked) {
      const bought = tryShopClick(click);
      if (!bought) waypoint = worldPoint;
    } else {
      waypoint = worldPoint;
    }
  }
  if (thrust.x !== 0 || thrust.y !== 0) waypoint = null;
  const controls = {
    thrust,
    scan: input.scanning(),
    brake: input.braking(),
    pulse: Boolean(actions & ACTION_PULSE),
    waypoint,
    shopKey: shopKeyFromPress(pressed),
  };
  const events = world.step(dt, controls);
  audio.setThrust(world.state.ship.thrusting);
  handleEvents(events);
}

/** A shop number key (1–5) buys while docked; returns the key or null. */
function shopKeyFromPress(pressed) {
  if (!world.state.docked) return null;
  for (const item of SHOP) {
    if (pressed[`Digit${item.key}`]) return item.key;
  }
  return null;
}

/** Clicking a shop row while docked buys it; true when a row was hit. */
function tryShopClick(click) {
  const x = 340, y = 560, w = 600;
  if (click.x < x || click.x > x + w || click.y < y || click.y > y + 150) return false;
  const row = Math.floor((click.y - y - 48) / 20);
  if (row >= 0 && row < SHOP.length) {
    world.buyShop(SHOP[row].key);
    return true;
  }
  return false;
}

function stepTitle(dt) {
  const actions = input.takeActions();
  const click = input.takeClick();
  if (click) audio.unlock();
  if ((actions & ACTION_CONFIRM) || click) {
    startGame();
    return;
  }
  // The world drifts behind the title (attract mode, no clock, no damage).
  world.step(dt, { thrust: { x: Math.cos(world.state.time * 0.2), y: Math.sin(world.state.time * 0.2) * 0.4 }, scan: false, brake: false, pulse: false, waypoint: null, shopKey: null }, true);
}

function stepOver(dt) {
  const actions = input.takeActions();
  const click = input.takeClick();
  const pressed = input.takePressed();
  if ((actions & ACTION_CONFIRM) || click || pressed.KeyR) startGame();
}

function stepPaused() {
  const actions = input.takeActions();
  const pressed = input.takePressed();
  if ((actions & ACTION_PAUSE) || pressed.KeyR) {
    if (pressed.KeyR) {
      startGame();
      return;
    }
    screen = 'play';
    setStatus('Surveying the Kestrel Expanse.');
  }
}

function frame(now) {
  requestAnimationFrame(frame);
  const elapsed = Math.min(0.1, (now - lastTime) / 1000);
  lastTime = now;
  accumulator += elapsed;
  while (accumulator >= STEP) {
    accumulator -= STEP;
    if (screen === 'play') stepPlay(STEP);
    else if (screen === 'title') stepTitle(STEP);
    else if (screen === 'paused') stepPaused();
    else if (screen === 'over' || screen === 'won') stepOver(STEP);
  }
  renderer.draw(world.state, waypoint);
  hud.draw(world.state, screen === 'shot' ? 'play' : screen, best);
}

function boot() {
  renderer.fit();
  // A read-only handle for play-tests and debugging (not part of play).
  window.__game = {
    get state() { return world.state; },
    get screen() { return screen; },
    get best() { return best; },
    get waypoint() { return waypoint; },
  };
  window.addEventListener('resize', () => renderer.fit());
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === 'play') {
      screen = 'paused';
      setStatus('Paused.');
    }
  });
  if (shotName) {
    try {
      const shotScreen = stageShot(world, shotName);
      screen = shotScreen === 'title' ? 'title' : shotScreen;
      if (shotScreen === 'title') {
        renderer.draw(world.state, null);
        hud.draw(world.state, 'title', best);
      } else {
        renderer.draw(world.state, null);
        hud.draw(world.state, shotScreen, best);
      }
      setStatus(`Shot ${shotName} staged — ${shotScreen}.`);
    } catch (error) {
      setStatus(`Shot failed: ${error.message}`);
      renderer.draw(world.state, null);
      hud.draw(world.state, 'title', best);
    }
    window.__shotReady = true;
    return;
  }
  setStatus('Starfall Salvage — press Enter or click to launch.');
  requestAnimationFrame(frame);
}

boot();
