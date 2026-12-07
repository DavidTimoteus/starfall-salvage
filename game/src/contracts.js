// The Salvage Guild's contract board: three jobs that gate the map.
// A contract is done when its condition is met; finishing one pays credits
// and unlocks the next sector. The win needs all three contracts, all seven
// sites scanned, and a docking at Port Halcyon. Pure logic over the world
// state — no drawing, no input — so tests can drive it directly.

import { CONTRACTS, SECTORS } from './config.js';

export function createContracts() {
  return CONTRACTS.map((c) => ({ ...c, done: false }));
}

/** The sector a map position sits in (1–5). */
export function sectorAt(x) {
  for (const sector of SECTORS) {
    if (x >= sector.x0 && x < sector.x1) return sector.id;
  }
  return 5;
}

/** True when the sector is still locked (its contract is not done). */
export function sectorLocked(contracts, sectorId) {
  const sector = SECTORS.find((s) => s.id === sectorId);
  if (!sector || !sector.needs) return false;
  const contract = contracts.find((c) => c.id === sector.needs);
  return !contract || !contract.done;
}

/**
 * Check the scan-triggered contracts (c2 scans Keth, c3 scans Ostro).
 * Returns the completed contract, or null.
 */
export function checkScanContracts(contracts, siteId) {
  if (siteId === 'keth') {
    const c2 = contracts.find((c) => c.id === 'c2');
    if (c2 && !c2.done) return c2;
  }
  if (siteId === 'ostro') {
    const c3 = contracts.find((c) => c.id === 'c3');
    if (c3 && !c3.done) return c3;
  }
  return null;
}

/**
 * Check the delivery contract (c1: dock at Port with 25+ ore).
 * Returns the completed contract, or null.
 */
export function checkDockContracts(contracts, state) {
  const c1 = contracts.find((c) => c.id === 'c1');
  if (!c1 || c1.done) return null;
  if (state.docked && state.resources.ore >= 25) return c1;
  return null;
}

/** Mark a contract done and return its reward + unlocked sector. */
export function completeContract(contract) {
  contract.done = true;
  return { credits: contract.reward, unlocks: contract.unlocks };
}

/** True when every contract is done. */
export function allContractsDone(contracts) {
  return contracts.every((c) => c.done);
}
