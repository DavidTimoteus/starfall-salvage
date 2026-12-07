// The world scene on canvas: space, sectors, sites, hazards, the ship.
// One job only — no HUD, no screens (those live in hud.js). Everything
// drawn here is deterministic: star positions come from a fixed seed, and
// flicker/blink use the world's clock, never Math.random, so a staged
// screenshot is the same frame every time.

import { FIELD, HAZARDS, PALETTE, WORLD } from './config.js';
import { createRandom } from './random.js';
import { sectorAt } from './contracts.js';

const TAU = Math.PI * 2;

/** Star layers: [parallax, count, size, alpha]. */
const STAR_LAYERS = [
  { par: 0.15, count: 130, size: 1, alpha: 0.5 },
  { par: 0.35, count: 90, size: 1.6, alpha: 0.75 },
  { par: 0.6, count: 50, size: 2.4, alpha: 1 },
];

const NEBULAE = [
  { x: 900, y: 900, r: 900, color: 'rgba(27, 35, 80, 0.55)' },
  { x: 2300, y: 2400, r: 1000, color: 'rgba(58, 28, 77, 0.5)' },
  { x: 3600, y: 1000, r: 850, color: 'rgba(14, 47, 58, 0.5)' },
  { x: 4300, y: 2900, r: 900, color: 'rgba(58, 28, 77, 0.45)' },
  { x: 1500, y: 3000, r: 700, color: 'rgba(27, 35, 80, 0.4)' },
];

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const starRng = createRandom(99);
  const layers = STAR_LAYERS.map((layer) => ({
    ...layer,
    stars: Array.from({ length: layer.count }, () => ({
      x: starRng() * FIELD.width,
      y: starRng() * FIELD.height,
    })),
  }));

  function fit() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = canvas.clientWidth || FIELD.width;
    const h = canvas.clientHeight || FIELD.height;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(canvas.width / FIELD.width, 0, 0, canvas.height / FIELD.height, 0, 0);
  }

  function camera(state) {
    const ship = state.ship;
    const shake = state.trauma * 10;
    const sx = Math.sin(state.time * 47) * shake;
    const sy = Math.cos(state.time * 39) * shake;
    return {
      x: Math.max(FIELD.width / 2, Math.min(WORLD.width - FIELD.width / 2, ship.x)) + sx,
      y: Math.max(FIELD.height / 2, Math.min(WORLD.height - FIELD.height / 2, ship.y)) + sy,
    };
  }

  function worldToScreen(cam, x, y) {
    return { x: x - (cam.x - FIELD.width / 2), y: y - (cam.y - FIELD.height / 2) };
  }

  function drawBackground(cam) {
    ctx.fillStyle = PALETTE.backdrop;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    for (const layer of layers) {
      ctx.fillStyle = `rgba(238, 241, 245, ${layer.alpha})`;
      for (const star of layer.stars) {
        let sx = (star.x - cam.x * layer.par) % FIELD.width;
        let sy = (star.y - cam.y * layer.par) % FIELD.height;
        if (sx < 0) sx += FIELD.width;
        if (sy < 0) sy += FIELD.height;
        ctx.fillRect(sx, sy, layer.size, layer.size);
      }
    }
    for (const nebula of NEBULAE) {
      const p = worldToScreen(cam, nebula.x, nebula.y);
      const grad = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, nebula.r);
      grad.addColorStop(0, nebula.color);
      grad.addColorStop(1, 'rgba(7, 10, 24, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(p.x - nebula.r, p.y - nebula.r, nebula.r * 2, nebula.r * 2);
    }
  }

  function drawSectorLines(cam, state) {
    ctx.save();
    ctx.font = '600 13px ' + 'system-ui, sans-serif';
    ctx.textAlign = 'center';
    for (const sector of [
      { id: 1, x0: 0, x1: 960, name: 'PORT APPROACH' },
      { id: 2, x0: 960, x1: 1920, name: 'EMBER BELT' },
      { id: 3, x0: 1920, x1: 2880, name: 'VEIL NEBULA' },
      { id: 4, x0: 2880, x1: 3840, name: 'FROST REACHES' },
      { id: 5, x0: 3840, x1: 4800, name: 'THE MAW' },
    ]) {
      const a = worldToScreen(cam, sector.x0, 0);
      const b = worldToScreen(cam, sector.x1, 0);
      const locked = state && sector.id > 1 && state.contracts
        && ((sector.id === 3 && !state.contracts[0].done)
          || (sector.id === 4 && !state.contracts[1].done)
          || (sector.id === 5 && !state.contracts[2].done));
      ctx.strokeStyle = locked ? 'rgba(229, 83, 75, 0.5)' : 'rgba(154, 163, 184, 0.22)';
      ctx.setLineDash([8, 8]);
      ctx.beginPath();
      ctx.moveTo(a.x, 0);
      ctx.lineTo(a.x, FIELD.height);
      ctx.stroke();
      ctx.setLineDash([]);
      if (b.x > 0 && a.x < FIELD.width) {
        // The top corners hold the HUD panels (fuel/hull left, resources
        // right), so a sector label only draws when its centre sits in
        // the clear gap between them.
        const cx = (Math.max(a.x, 0) + Math.min(b.x, FIELD.width)) / 2;
        if (cx >= 500 && cx <= 840) {
          ctx.fillStyle = locked ? 'rgba(229, 83, 75, 0.75)' : 'rgba(154, 163, 184, 0.55)';
          ctx.fillText(locked ? `${sector.name} — LOCKED` : sector.name, cx, 24);
        }
      }
    }
    ctx.restore();
  }

  function drawSite(cam, site, time) {
    const p = worldToScreen(cam, site.x, site.y);
    if (p.x < -120 || p.x > FIELD.width + 120 || p.y < -120 || p.y > FIELD.height + 120) return;
    const r = site.radius;
    if (site.kind === 'station') {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(time * 0.15);
      ctx.strokeStyle = '#f2c94c';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, TAU);
      ctx.stroke();
      ctx.strokeStyle = '#8a6d1f';
      ctx.lineWidth = 3;
      for (let i = 0; i < 4; i += 1) {
        ctx.rotate(Math.PI / 2);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(r, 0);
        ctx.stroke();
      }
      ctx.rotate(-time * 0.15);
      ctx.fillStyle = '#f2c94c';
      ctx.beginPath();
      ctx.arc(0, 0, 12, 0, TAU);
      ctx.fill();
      ctx.restore();
    } else if (site.kind === 'anomaly') {
      const grad = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r * 2.2);
      grad.addColorStop(0, 'rgba(224, 123, 255, 0.5)');
      grad.addColorStop(0.5, 'rgba(120, 40, 160, 0.25)');
      grad.addColorStop(1, 'rgba(7, 10, 24, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(p.x, p.y, r * 2.2, 0, TAU);
      ctx.fill();
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(time * 0.4);
      ctx.strokeStyle = '#e07bff';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 1.5, r * 0.55, 0, 0, TAU);
      ctx.stroke();
      ctx.restore();
      ctx.fillStyle = '#05030c';
      ctx.beginPath();
      ctx.arc(p.x, p.y, r * 0.62, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = '#e07bff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(p.x, p.y, r * 0.62, 0, TAU);
      ctx.stroke();
    } else if (site.kind === 'derelict') {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(Math.sin(site.wobble) * 0.2);
      ctx.fillStyle = '#6d7688';
      ctx.fillRect(-r, -r * 0.32, r * 2, r * 0.64);
      ctx.fillStyle = '#8b93a3';
      ctx.fillRect(-r * 0.5, -r * 0.55, r * 0.5, r * 0.4);
      const blink = Math.sin(time * 3 + site.wobble) > 0;
      ctx.fillStyle = blink ? '#ff5e4d' : '#5a2020';
      ctx.beginPath();
      ctx.arc(r * 0.7, 0, 4, 0, TAU);
      ctx.fill();
      ctx.restore();
    } else {
      const grad = ctx.createRadialGradient(p.x - r * 0.35, p.y - r * 0.35, r * 0.1, p.x, p.y, r);
      grad.addColorStop(0, site.color);
      grad.addColorStop(1, '#0a0d1a');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(p.x, p.y, r, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = site.color;
      ctx.globalAlpha = 0.35;
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(p.x, p.y, r + 5, 0, TAU);
      ctx.stroke();
      ctx.globalAlpha = 1;
      if (site.kind === 'planet') {
        ctx.strokeStyle = 'rgba(238, 241, 245, 0.5)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(p.x, p.y, r * 1.35, r * 0.32, -0.35, 0, TAU);
        ctx.stroke();
      }
      // Craters: fixed dots from the site's own wobble seed.
      ctx.fillStyle = 'rgba(7, 10, 24, 0.35)';
      for (let i = 0; i < 4; i += 1) {
        const a = site.wobble + i * 1.7;
        ctx.beginPath();
        ctx.arc(p.x + Math.cos(a) * r * 0.45, p.y + Math.sin(a) * r * 0.4, r * 0.13, 0, TAU);
        ctx.fill();
      }
    }
    if (site.scanned) {
      ctx.strokeStyle = '#5fd68a';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(p.x, p.y, r + 12, 0, TAU);
      ctx.stroke();
      ctx.fillStyle = '#5fd68a';
      ctx.font = '700 13px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('✓', p.x + r + 16, p.y - r - 6);
    }
    ctx.fillStyle = '#eef1f5';
    ctx.font = '600 14px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(site.name.toUpperCase(), p.x, p.y + r + 22);
  }

  function drawShip(cam, state) {
    const ship = state.ship;
    const p = worldToScreen(cam, ship.x, ship.y);
    if (ship.invuln > 0 && Math.floor(state.time * 10) % 2 === 0) return;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(ship.angle);
    if (ship.thrusting) {
      const flick = 14 + Math.sin(state.time * 42) * 6;
      ctx.fillStyle = PALETTE.flame;
      ctx.beginPath();
      ctx.moveTo(-14, 6);
      ctx.lineTo(-14 - flick, 0);
      ctx.lineTo(-14, -6);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = PALETTE.ship;
    ctx.beginPath();
    ctx.moveTo(20, 0);
    ctx.lineTo(-12, 10);
    ctx.lineTo(-6, 0);
    ctx.lineTo(-12, -10);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = PALETTE.shipDark;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#0a0d1a';
    ctx.beginPath();
    ctx.arc(4, 0, 4, 0, TAU);
    ctx.fill();
    ctx.restore();
    if (ship.upgrades.shield) {
      ctx.strokeStyle = 'rgba(127, 231, 255, 0.6)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 24 + Math.sin(state.time * 3) * 2, 0, TAU);
      ctx.stroke();
    }
  }

  function drawHazards(cam, state) {
    for (const rock of state.asteroids) {
      const p = worldToScreen(cam, rock.x, rock.y);
      if (p.x < -40 || p.x > FIELD.width + 40 || p.y < -40 || p.y > FIELD.height + 40) continue;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(rock.angle);
      ctx.fillStyle = '#5b6478';
      ctx.beginPath();
      for (let i = 0; i < 7; i += 1) {
        const a = (i / 7) * TAU;
        const rr = rock.r * (0.8 + 0.25 * Math.sin(i * 2.7));
        if (i === 0) ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
        else ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
      }
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#3a4152';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();
    }
    for (const storm of state.storms) {
      const p = worldToScreen(cam, storm.x, storm.y);
      if (p.x < -220 || p.x > FIELD.width + 220 || p.y < -220 || p.y > FIELD.height + 220) continue;
      const alpha = storm.phase === 'calm' ? 0.1 : storm.phase === 'charge' ? 0.3 + 0.2 * Math.sin(state.time * 8) : 0.45;
      const grad = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, storm.radius);
      grad.addColorStop(0, `rgba(155, 123, 234, ${alpha})`);
      grad.addColorStop(1, 'rgba(155, 123, 234, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(p.x, p.y, storm.radius, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = storm.phase === 'strike' ? '#e07bff' : 'rgba(155, 123, 234, 0.6)';
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.arc(p.x, p.y, storm.radius, 0, TAU);
      ctx.stroke();
      ctx.setLineDash([]);
      if (storm.phase !== 'calm') {
        ctx.fillStyle = '#eef1f5';
        ctx.font = '700 12px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(storm.phase === 'charge' ? 'ION STORM CHARGING' : 'ION STORM!', p.x, p.y - storm.radius - 8);
      }
    }
    for (const drone of state.drones) {
      if (!drone.alive) continue;
      const p = worldToScreen(cam, drone.x, drone.y);
      if (p.x < -40 || p.x > FIELD.width + 40 || p.y < -40 || p.y > FIELD.height + 40) continue;
      const angle = Math.atan2(state.ship.y - drone.y, state.ship.x - drone.x);
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(angle);
      ctx.fillStyle = '#e5534b';
      ctx.beginPath();
      ctx.moveTo(14, 0);
      ctx.lineTo(-10, 8);
      ctx.lineTo(-10, -8);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      ctx.fillStyle = '#3a0d0d';
      ctx.fillRect(p.x - 14, p.y - 22, 28, 4);
      ctx.fillStyle = '#e5534b';
      ctx.fillRect(p.x - 14, p.y - 22, 28 * Math.max(0, drone.hull / 30), 4);
    }
    for (const shot of state.shots) {
      const p = worldToScreen(cam, shot.x, shot.y);
      ctx.fillStyle = shot.friendly ? '#7fe7ff' : '#ff6b5e';
      ctx.beginPath();
      ctx.arc(p.x, p.y, 4, 0, TAU);
      ctx.fill();
    }
    for (const pickup of state.pickups) {
      if (pickup.taken) continue;
      const p = worldToScreen(cam, pickup.x, pickup.y);
      if (p.x < -30 || p.x > FIELD.width + 30 || p.y < -30 || p.y > FIELD.height + 30) continue;
      const bob = Math.sin(state.time * 2 + pickup.bob) * 3;
      ctx.save();
      ctx.translate(p.x, p.y + bob);
      if (pickup.kind === 'fuel') {
        ctx.fillStyle = '#f2c94c';
        ctx.fillRect(-7, -9, 14, 18);
        ctx.fillStyle = '#0a0d1a';
        ctx.font = '700 11px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('F', 0, 4);
      } else if (pickup.kind === 'repair') {
        ctx.fillStyle = '#5fd68a';
        ctx.fillRect(-3, -9, 6, 18);
        ctx.fillRect(-9, -3, 18, 6);
      } else {
        ctx.fillStyle = '#c9d4e8';
        ctx.beginPath();
        ctx.moveTo(0, -9);
        ctx.lineTo(8, 0);
        ctx.lineTo(0, 9);
        ctx.lineTo(-8, 0);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }
  }

  function drawParticles(cam, state) {
    for (const p of state.particles) {
      const s = worldToScreen(cam, p.x, p.y);
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.fillRect(s.x - p.size / 2, s.y - p.size / 2, p.size, p.size);
    }
    ctx.globalAlpha = 1;
  }

  function drawScan(cam, state) {
    const target = state.sites.find((s) => !s.scanned && s.kind !== 'station' && s.scanProgress > 0);
    if (!target) return;
    const p = worldToScreen(cam, target.x, target.y);
    const ship = worldToScreen(cam, state.ship.x, state.ship.y);
    const seconds = state.ship.upgrades.scanner ? 1.1 : 2.0;
    const frac = Math.min(1, target.scanProgress / seconds);
    ctx.strokeStyle = 'rgba(127, 231, 255, 0.85)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(p.x, p.y, target.radius + 20, -Math.PI / 2, -Math.PI / 2 + frac * TAU);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(127, 231, 255, 0.35)';
    ctx.setLineDash([4, 6]);
    ctx.beginPath();
    ctx.moveTo(ship.x, ship.y);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#7fe7ff';
    ctx.font = '700 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`SCANNING ${target.name.toUpperCase()} ${Math.round(frac * 100)}%`, p.x, p.y - target.radius - 30);
  }

  function drawWaypoint(cam, waypoint, time) {
    if (!waypoint) return;
    const p = worldToScreen(cam, waypoint.x, waypoint.y);
    const pulse = 10 + Math.sin(time * 4) * 3;
    ctx.strokeStyle = 'rgba(242, 201, 76, 0.9)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y - pulse);
    ctx.lineTo(p.x + pulse, p.y);
    ctx.lineTo(p.x, p.y + pulse);
    ctx.lineTo(p.x - pulse, p.y);
    ctx.closePath();
    ctx.stroke();
  }

  return {
    fit,
    camera,
    worldToScreen,
    draw(state, waypoint) {
      fit();
      const cam = camera(state);
      drawBackground(cam);
      drawSectorLines(cam, state);
      for (const site of state.sites) drawSite(cam, site, state.time);
      drawHazards(cam, state);
      drawParticles(cam, state);
      drawScan(cam, state);
      drawWaypoint(cam, waypoint, state.time);
      drawShip(cam, state);
      return cam;
    },
  };
}
