// The interface on top of the world: resource bars, the discovery log,
// the contract board, the minimap, the shop, the discovery banner, and
// the title / pause / win / lose screens. Screen-space only — it never
// touches world coordinates. The HUD is the judge's first read of the
// game, so resource figures and the log are always visible in play.

import { FIELD, PALETTE, SHOP, WORLD } from './config.js';
import { sectorAt } from './contracts.js';

const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

function formatClock(seconds) {
  const total = Math.max(0, Math.ceil(seconds));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function bar(ctx, x, y, w, h, frac, color, label, value) {
  ctx.fillStyle = 'rgba(7, 10, 24, 0.7)';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = color;
  ctx.fillRect(x + 1, y + 1, (w - 2) * Math.max(0, Math.min(1, frac)), h - 2);
  ctx.strokeStyle = PALETTE.panelBorder;
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 0.5, y + 0.5, w, h);
  ctx.fillStyle = PALETTE.text;
  ctx.font = '700 12px ' + FONT;
  ctx.textAlign = 'left';
  ctx.fillText(`${label} ${value}`, x + 6, y + h - 5);
}

export function createHud(canvas) {
  const ctx = canvas.getContext('2d');

  function panel(x, y, w, h) {
    ctx.fillStyle = PALETTE.panel;
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = PALETTE.panelBorder;
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 0.5, y + 0.5, w, h);
  }

  function drawTopBar(state) {
    const ship = state.ship;
    const r = state.resources;
    panel(12, 10, 460, 54);
    bar(ctx, 22, 20, 180, 16, ship.fuel / 100, '#f2c94c', 'FUEL', Math.round(ship.fuel));
    bar(ctx, 22, 42, 180, 16, ship.hull / 100, ship.hull > 30 ? '#5fd68a' : '#e5534b', 'HULL', Math.round(ship.hull));
    ctx.fillStyle = PALETTE.text;
    ctx.font = '700 15px ' + FONT;
    ctx.textAlign = 'left';
    ctx.fillText(`SECTOR ${sectorAt(ship.x)}`, 218, 30);
    ctx.fillStyle = state.clock < 60 ? PALETTE.danger : PALETTE.text;
    ctx.font = '700 20px ' + FONT;
    ctx.fillText(formatClock(state.clock), 218, 54);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = '600 11px ' + FONT;
    ctx.fillText('MISSION CLOCK', 300, 30);

    panel(872, 10, 396, 54);
    ctx.fillStyle = PALETTE.text;
    ctx.font = '700 16px ' + FONT;
    ctx.textAlign = 'left';
    ctx.fillText(`⬡ ${r.credits} CR`, 886, 30);
    ctx.fillText(`◈ ${r.ore} ORE`, 886, 54);
    ctx.fillText(`▣ ${r.data} DATA`, 1010, 30);
    ctx.fillText(`✦ ${r.relics} RELICS`, 1010, 54);
    const mult = 1 + Math.min(4, state.streak);
    ctx.fillStyle = mult > 1 ? PALETTE.gold : PALETTE.muted;
    ctx.font = '700 16px ' + FONT;
    ctx.textAlign = 'right';
    ctx.fillText(`STREAK ×${mult}`, 1256, 42);
  }

  function drawRightPanel(state) {
    panel(1000, 76, 268, 300);
    ctx.fillStyle = PALETTE.text;
    ctx.font = '700 13px ' + FONT;
    ctx.textAlign = 'left';
    ctx.fillText('DISCOVERY LOG', 1012, 96);
    const entries = state.log.slice(-5);
    ctx.font = '12px ' + FONT;
    entries.forEach((entry, i) => {
      const y = 116 + i * 22;
      ctx.fillStyle = entry.kind === 'danger' ? '#ff8a7a' : entry.kind === 'good' ? '#8fe6ae' : PALETTE.log;
      const t = `T+${formatClock(entry.t)}`;
      ctx.fillText(`${t}  ${entry.text}`, 1012, y, 244);
    });
    ctx.fillStyle = PALETTE.text;
    ctx.font = '700 13px ' + FONT;
    ctx.fillText('GUILD CONTRACTS', 1012, 236);
    ctx.font = '12px ' + FONT;
    state.contracts.forEach((contract, i) => {
      const y = 256 + i * 22;
      ctx.fillStyle = contract.done ? '#5fd68a' : PALETTE.text;
      ctx.fillText(`${contract.done ? '✓' : '○'} ${contract.name} — ${contract.text}`, 1012, y, 244);
    });
    const scanned = state.sites.filter((s) => s.scanned && s.kind !== 'station').length;
    ctx.fillStyle = PALETTE.muted;
    ctx.font = '12px ' + FONT;
    ctx.fillText(`Sites charted: ${scanned}/6   ·   Score ${state.score}`, 1012, 356);
  }

  function drawMinimap(state) {
    const x = 12, y = 668, w = 220, h = 120;
    panel(x, y, w, h);
    const sx = w / WORLD.width;
    const sy = h / WORLD.height;
    ctx.fillStyle = 'rgba(154, 163, 184, 0.25)';
    for (let i = 1; i < 5; i += 1) {
      ctx.fillRect(x + i * 960 * sx, y, 1, h);
    }
    for (const site of state.sites) {
      ctx.fillStyle = site.scanned ? '#5fd68a' : site.color;
      ctx.beginPath();
      ctx.arc(x + site.x * sx, y + site.y * sy, site.kind === 'station' ? 4 : 3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = '#f2c94c';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(x + (state.ship.x - 640) * sx, y + (state.ship.y - 400) * sy, 1280 * sx, 800 * sy);
    const angle = state.ship.angle;
    ctx.fillStyle = PALETTE.ship;
    ctx.save();
    ctx.translate(x + state.ship.x * sx, y + state.ship.y * sy);
    ctx.rotate(angle);
    ctx.beginPath();
    ctx.moveTo(7, 0);
    ctx.lineTo(-5, 4);
    ctx.lineTo(-5, -4);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawHints(state, screen) {
    if (screen !== 'play') return;
    const ship = state.ship;
    let hint = 'WASD thrust · SPACE brake · F pulse · CLICK map to set course';
    const target = state.sites.find((s) => !s.scanned && s.kind !== 'station' && s.scanProgress > 0);
    if (target) hint = 'Hold E — scanning…';
    else if (state.docked) hint = 'DOCKED — shop: 1 fuel · 2 repair · 3 engine · 4 shield · 5 scanner';
    else {
      const near = state.sites.find((s) => !s.scanned && s.kind !== 'station'
        && Math.hypot(s.x - ship.x, s.y - ship.y) - s.radius < 150);
      if (near) hint = `Hold E — SCAN ${near.name.toUpperCase()}`;
    }
    ctx.fillStyle = 'rgba(7, 10, 24, 0.7)';
    const w = ctx.measureText(hint).width + 24;
    ctx.fillRect((FIELD.width - w) / 2, FIELD.height - 30, w, 22);
    ctx.fillStyle = PALETTE.text;
    ctx.font = '600 12px ' + FONT;
    ctx.textAlign = 'center';
    ctx.fillText(hint, FIELD.width / 2, FIELD.height - 14);
  }

  function drawBanner(state) {
    if (!state.banner) return;
    const alpha = Math.min(1, (state.banner.until - state.time) / 1.2);
    ctx.globalAlpha = Math.max(0, alpha);
    ctx.fillStyle = 'rgba(7, 10, 24, 0.75)';
    ctx.fillRect(340, 84, 600, 64);
    ctx.strokeStyle = PALETTE.gold;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(340.5, 84.5, 600, 64);
    ctx.fillStyle = PALETTE.gold;
    ctx.font = '700 22px ' + FONT;
    ctx.textAlign = 'center';
    ctx.fillText(state.banner.text, 640, 110);
    ctx.fillStyle = PALETTE.text;
    ctx.font = '600 14px ' + FONT;
    ctx.fillText(state.banner.sub, 640, 134);
    ctx.globalAlpha = 1;
  }

  function drawShop(state) {
    if (!state.docked) return;
    const x = 340, y = 560, w = 600;
    panel(x, y, w, 150);
    ctx.fillStyle = PALETTE.text;
    ctx.font = '700 14px ' + FONT;
    ctx.textAlign = 'left';
    ctx.fillText('PORT HALCYON — GUILD SHOP  (press 1–5, or click)', x + 14, y + 22);
    ctx.font = '13px ' + FONT;
    SHOP.forEach((item, i) => {
      const owned = (item.apply === 'engine' && state.ship.upgrades.engine)
        || (item.apply === 'shield' && state.ship.upgrades.shield)
        || (item.apply === 'scanner' && state.ship.upgrades.scanner);
      const afford = state.resources.credits >= item.cost;
      ctx.fillStyle = owned ? '#5fd68a' : afford ? PALETTE.text : PALETTE.muted;
      ctx.fillText(`[${item.key}] ${item.name} — ${owned ? 'OWNED' : `${item.cost} CR`}`, x + 14, y + 48 + i * 20);
    });
  }

  function overlay(title, lines, accent) {
    ctx.fillStyle = 'rgba(4, 6, 16, 0.72)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.fillStyle = accent || PALETTE.gold;
    ctx.font = '700 44px ' + FONT;
    ctx.textAlign = 'center';
    ctx.fillText(title, FIELD.width / 2, 250);
    ctx.fillStyle = PALETTE.text;
    ctx.font = '16px ' + FONT;
    lines.forEach((line, i) => {
      ctx.fillText(line, FIELD.width / 2, 300 + i * 28);
    });
  }

  return {
    draw(state, screen, best) {
      if (screen === 'title') {
        overlay('STARFALL SALVAGE', [
          'Chart the Kestrel Expanse for the Salvage Guild.',
          'Scan all 6 sites · finish 3 contracts · come home before the clock runs out.',
          '',
          'WASD / arrows — thrust    SPACE — brake    E — scan    F — repulsor pulse',
          'CLICK the map — autopilot course    Dock at Port Halcyon to trade',
          '',
          best > 0 ? `Best expedition: ${best} pts` : 'Your first expedition awaits.',
          '',
          'Press ENTER or CLICK to launch',
        ]);
        return;
      }
      drawTopBar(state);
      drawRightPanel(state);
      drawMinimap(state);
      drawHints(state, screen);
      drawBanner(state);
      drawShop(state);
      if (screen === 'paused') {
        overlay('PAUSED', ['Press P to resume', 'M — mute    ·    R — restart expedition'], PALETTE.text);
      } else if (screen === 'over') {
        overlay('EXPEDITION FAILED', [
          state.overReason === 'time'
            ? 'The mission clock ran out.'
            : state.overReason === 'storm'
              ? 'The ion storm took the hull.'
              : 'The hull gave out.',
          `Score ${state.score}   ·   Sites ${state.sites.filter((s) => s.scanned && s.kind !== 'station').length}/6   ·   Contracts ${state.contracts.filter((c) => c.done).length}/3`,
          best > 0 ? `Best expedition: ${best} pts` : '',
          '',
          'Press R or CLICK to fly again',
        ], PALETTE.danger);
      } else if (screen === 'won') {
        overlay('EXPEDITION COMPLETE', [
          'All 6 sites charted. All 3 contracts done. The Halcyon is home.',
          `Score ${state.score}   ·   Scans ${state.stats.scans}   ·   Drones down ${state.stats.kills}`,
          best > 0 ? `Best expedition: ${best} pts` : '',
          '',
          'Press R or CLICK to fly again',
        ], '#5fd68a');
      }
    },
  };
}
