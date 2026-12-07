// Starfall Salvage — headless play-test + screenshots (Node 22, stdlib
// only; no playwright package). Launches the cached Playwright Chromium
// with a debugging port, drives it over CDP with the built-in WebSocket,
// plays the game with real keyboard/mouse input twice, and captures the
// four staged screenshots as JPEGs.
//   node tools/playtest.mjs [--shots-only]
// Exits non-zero on any failure; prints a report on stdout.

import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, writeFileSync, readFileSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..');
const CHROME = `${process.env.HOME}/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome`;
const PORT = 8080;
const DEBUG_PORT = 9333;
const shotsOnly = process.argv.includes('--shots-only');

const SHOTS = JSON.parse(readFileSync(join(root, 'shots.json'), 'utf8')).shots;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function waitFor(url, timeoutMs = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return true;
    } catch {
      // Not up yet.
    }
    await sleep(200);
  }
  throw new Error(`timed out waiting for ${url}`);
}

class Cdp {
  constructor(ws) {
    this.ws = ws;
    this.nextId = 1;
    this.pending = new Map();
    this.events = [];
    ws.onmessage = (message) => {
      const data = JSON.parse(message.data);
      if (data.id && this.pending.has(data.id)) {
        const { resolve, reject } = this.pending.get(data.id);
        this.pending.delete(data.id);
        if (data.error) reject(new Error(data.error.message));
        else resolve(data.result);
      } else if (data.method) {
        this.events.push(data);
      }
    };
  }

  send(method, params = {}) {
    const id = this.nextId;
    this.nextId += 1;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }

  async evaluate(expression) {
    const result = await this.send('Runtime.evaluate', { expression, returnByValue: true });
    if (result.exceptionDetails) throw new Error(`evaluate failed: ${result.exceptionDetails.text}`);
    return result.result.value;
  }

  async waitFor(expression, timeoutMs = 15000) {
    const start = Date.now();
    while (Date.now() - start < timeoutMs) {
      try {
        if (await this.evaluate(expression)) return true;
      } catch {
        // Page is still loading.
      }
      await sleep(200);
    }
    throw new Error(`timed out waiting for: ${expression}`);
  }
}

async function main() {
  const failures = [];
  const notes = [];

  const server = spawn('node', ['serve.ts'], { cwd: root, stdio: ['ignore', 'pipe', 'pipe'] });
  let chrome = null;
  try {
    await waitFor(`http://localhost:${PORT}/`);
    notes.push('server up on :8080');

    chrome = spawn(CHROME, [
      '--headless=new',
      `--remote-debugging-port=${DEBUG_PORT}`,
      '--window-size=1280,800',
      '--force-device-scale-factor=1',
      '--hide-scrollbars',
      '--no-sandbox',
      '--disable-gpu',
      `--user-data-dir=/tmp/starfall-playtest-profile`,
      'about:blank',
    ], { stdio: 'ignore' });
    await waitFor(`http://localhost:${DEBUG_PORT}/json/version`);

    const targets = await (await fetch(`http://localhost:${DEBUG_PORT}/json/list`)).json();
    const page = targets.find((t) => t.type === 'page');
    if (!page) throw new Error('no page target');
    const ws = new WebSocket(page.webSocketDebuggerUrl);
    await new Promise((resolve, reject) => {
      ws.onopen = resolve;
      ws.onerror = reject;
    });
    const cdp = new Cdp(ws);
    await cdp.send('Runtime.enable');
    await cdp.send('Log.enable');
    await cdp.send('Network.enable');
    await cdp.send('Page.enable');

    const consoleErrors = [];
    const externalRequests = [];
    // Poll events through the array (Cdp stores every event).
    const drain = () => {
      for (const event of cdp.events.splice(0)) {
        if (event.method === 'Runtime.exceptionThrown') {
          consoleErrors.push(event.params.exceptionDetails?.text || 'exception');
        }
        if (event.method === 'Runtime.consoleAPICalled' && event.params.type === 'error') {
          consoleErrors.push(event.params.args.map((a) => a.value ?? a.description ?? '').join(' '));
        }
        if (event.method === 'Network.requestWillBeSent') {
          const url = event.params.request.url;
          if (!url.startsWith(`http://localhost:${PORT}`) && !url.startsWith('data:')) {
            externalRequests.push(url);
          }
        }
      }
    };

    async function key(code, keyName, vk, holdMs = 0) {
      await cdp.send('Input.dispatchKeyEvent', { type: 'keyDown', code, key: keyName, windowsVirtualKeyCode: vk });
      if (holdMs > 0) await sleep(holdMs);
      await cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', code, key: keyName, windowsVirtualKeyCode: vk });
    }

    async function click(x, y) {
      await cdp.send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 });
      await cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 });
    }

    async function navigate(url) {
      await cdp.send('Page.navigate', { url });
      await cdp.waitFor(`window.__game && document.getElementById('status').textContent.length > 0`);
      await sleep(300);
      drain();
    }

    // ---- Live play, twice, with real input ----
    if (!shotsOnly) {
      for (let run = 1; run <= 2; run += 1) {
        await navigate(`http://localhost:${PORT}/`);
        const titleScreen = await cdp.evaluate(`window.__game.screen`);
        if (titleScreen !== 'title') failures.push(`run ${run}: expected title, got ${titleScreen}`);
        await key('Enter', 'Enter', 13);
        await sleep(300);
        const playScreen = await cdp.evaluate(`window.__game.screen`);
        if (playScreen !== 'play') failures.push(`run ${run}: expected play after Enter, got ${playScreen}`);
        const before = await cdp.evaluate(`({ x: window.__game.state.ship.x, y: window.__game.state.ship.y, fuel: window.__game.state.ship.fuel })`);
        await cdp.send('Input.dispatchKeyEvent', { type: 'keyDown', code: 'KeyW', key: 'w', windowsVirtualKeyCode: 87 });
        await sleep(2000);
        await cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', code: 'KeyW', key: 'w', windowsVirtualKeyCode: 87 });
        const after = await cdp.evaluate(`({ x: window.__game.state.ship.x, y: window.__game.state.ship.y, fuel: window.__game.state.ship.fuel })`);
        const moved = Math.hypot(after.x - before.x, after.y - before.y);
        if (moved < 50) failures.push(`run ${run}: ship barely moved (${moved.toFixed(0)}px)`);
        if (after.fuel >= before.fuel) failures.push(`run ${run}: thrust did not burn fuel`);
        await click(640, 400);
        await sleep(200);
        const waypoint = await cdp.evaluate(`window.__game.waypoint`);
        if (!waypoint) failures.push(`run ${run}: click did not set a waypoint`);
        await key('KeyP', 'p', 80);
        await sleep(200);
        if ((await cdp.evaluate(`window.__game.screen`)) !== 'paused') failures.push(`run ${run}: P did not pause`);
        await key('KeyP', 'p', 80);
        await sleep(200);
        if ((await cdp.evaluate(`window.__game.screen`)) !== 'play') failures.push(`run ${run}: P did not resume`);
        drain();
        notes.push(`run ${run}: moved ${moved.toFixed(0)}px, fuel ${before.fuel.toFixed(0)} → ${after.fuel.toFixed(0)}, waypoint ${waypoint ? 'set' : 'missing'}`);
      }
    }

    // ---- Staged screenshots ----
    mkdirSync(join(root, 'screenshots'), { recursive: true });
    for (const shot of SHOTS) {
      await navigate(shot.url);
      await cdp.waitFor(`window.__shotReady === true`);
      await sleep(400);
      const screen = await cdp.evaluate(`window.__game.screen`);
      if (screen !== shot.screen) failures.push(`${shot.file}: expected screen ${shot.screen}, got ${screen}`);
      const capture = await cdp.send('Page.captureScreenshot', { format: 'jpeg', quality: 82 });
      const buffer = Buffer.from(capture.data, 'base64');
      const path = join(root, 'screenshots', shot.file);
      writeFileSync(path, buffer);
      const bytes = statSync(path).size;
      if (bytes > 262144) failures.push(`${shot.file}: ${bytes} bytes over the 256 KiB cap`);
      notes.push(`${shot.file}: ${bytes} bytes, screen ${screen}`);
      drain();
    }

    drain();
    if (consoleErrors.length > 0) failures.push(`console errors: ${consoleErrors.slice(0, 3).join(' | ')}`);
    if (externalRequests.length > 0) failures.push(`external requests: ${externalRequests.slice(0, 3).join(', ')}`);
    notes.push(`console errors: ${consoleErrors.length}, external requests: ${externalRequests.length}`);
  } finally {
    if (chrome) chrome.kill();
    server.kill();
  }

  console.log('--- Starfall Salvage play-test ---');
  for (const note of notes) console.log(`  ${note}`);
  if (failures.length === 0) {
    console.log('PASS — all checks green');
  } else {
    console.log('FAIL:');
    for (const failure of failures) console.log(`  ✗ ${failure}`);
    process.exitCode = 1;
  }
}

main().catch((error) => {
  console.error(`play-test crashed: ${error.message}`);
  process.exitCode = 1;
});
