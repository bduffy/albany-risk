/**
 * Deterministic Mulberry32 PRNG returning both value and next seed so GameState stays pure.
 */
export function nextFloat(seed: number): { value: number; nextSeed: number } {
  let t = (seed + 0x6d2b79f5) | 0;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  const value = ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  const nextSeed = (seed + 0x6d2b79f5) | 0;
  return { value, nextSeed };
}

export function nextInt(seed: number, minInclusive: number, maxInclusive: number): { value: number; nextSeed: number } {
  const { value, nextSeed } = nextFloat(seed);
  const span = maxInclusive - minInclusive + 1;
  return {
    value: minInclusive + Math.floor(value * span),
    nextSeed,
  };
}

export function rollDie(seed: number): { value: number; nextSeed: number } {
  return nextInt(seed, 1, 6);
}

export function shuffleArray<T>(items: readonly T[], seed: number): { result: T[]; nextSeed: number } {
  const copy = [...items];
  let currSeed = seed;
  for (let i = copy.length - 1; i > 0; i--) {
    const { value: j, nextSeed } = nextInt(currSeed, 0, i);
    currSeed = nextSeed;
    const tmp = copy[i];
    copy[i] = copy[j];
    copy[j] = tmp;
  }
  return { result: copy, nextSeed: currSeed };
}
