// A small seeded random generator (mulberry32). Every run of the game that
// starts from the same seed plays the same way, so a screenshot staged
// from a seed is the same frame every time — and a test can replay it.

export function createRandom(seed) {
  let value = seed >>> 0;
  return function next() {
    value = (value + 0x6d2b79f5) >>> 0;
    let t = value;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** An integer in [min, max] from the generator. */
export function randomInt(rng, min, max) {
  return min + Math.floor(rng() * (max - min + 1));
}

/** A float in [min, max) from the generator. */
export function randomRange(rng, min, max) {
  return min + rng() * (max - min);
}

/** Pick one element of an array from the generator. */
export function randomPick(rng, items) {
  return items[Math.floor(rng() * items.length)];
}
