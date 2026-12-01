import { TERRITORIES } from '../data/territories';
import {
  CombatModifier,
  CombatPreview,
  CombatRollResult,
  GameState,
  PlayerState,
  TerritoryId,
} from '../types/game';
import { playerHasWonder } from './economy';
import { rollDie } from './rng';

interface RoundOutcome {
  lossA: number;
  lossD: number;
  prob: number;
}

const outcomeCache = new Map<string, RoundOutcome[]>();

function getRoundOutcomes(
  numAtk: number,
  numDef: number,
  atkBonus: number,
  defBonus: number
): RoundOutcome[] {
  const key = `${numAtk}-${numDef}-${atkBonus}-${defBonus}`;
  const cached = outcomeCache.get(key);
  if (cached) return cached;

  const counts = new Map<string, { lossA: number; lossD: number; count: number }>();
  const atkTotal = Math.pow(6, numAtk);
  const defTotal = Math.pow(6, numDef);
  const total = atkTotal * defTotal;
  const pairs = Math.min(numAtk, numDef);

  const atkDice = new Array<number>(numAtk);
  const defDice = new Array<number>(numDef);

  for (let aMask = 0; aMask < atkTotal; aMask++) {
    let tmpA = aMask;
    for (let i = 0; i < numAtk; i++) {
      atkDice[i] = (tmpA % 6) + 1;
      tmpA = Math.floor(tmpA / 6);
    }
    const sortedAtk = [...atkDice].sort((x, y) => y - x);
    sortedAtk[0] += atkBonus;

    for (let dMask = 0; dMask < defTotal; dMask++) {
      let tmpD = dMask;
      for (let i = 0; i < numDef; i++) {
        defDice[i] = (tmpD % 6) + 1;
        tmpD = Math.floor(tmpD / 6);
      }
      const sortedDef = [...defDice].sort((x, y) => y - x);
      sortedDef[0] += defBonus;

      let lossA = 0;
      let lossD = 0;
      for (let p = 0; p < pairs; p++) {
        if (sortedAtk[p] > sortedDef[p]) {
          lossD++;
        } else {
          lossA++;
        }
      }

      const oKey = `${lossA}-${lossD}`;
      const existing = counts.get(oKey);
      if (existing) {
        existing.count++;
      } else {
        counts.set(oKey, { lossA, lossD, count: 1 });
      }
    }
  }

  const outcomes: RoundOutcome[] = [];
  for (const entry of counts.values()) {
    outcomes.push({
      lossA: entry.lossA,
      lossD: entry.lossD,
      prob: entry.count / total,
    });
  }
  outcomeCache.set(key, outcomes);
  return outcomes;
}

function estimateBlitzWinChance(
  attackerTroops: number,
  defenderTroops: number,
  atkBonus: number,
  defBonus: number
): number {
  if (attackerTroops <= 1) return 0;
  if (defenderTroops <= 0) return 100;

  let A = attackerTroops;
  let D = defenderTroops;
  const maxDim = 45;
  if (A > maxDim || D > maxDim) {
    const scale = maxDim / Math.max(A, D);
    A = Math.max(2, Math.round(A * scale));
    D = Math.max(1, Math.round(D * scale));
  }

  const dp: number[][] = Array.from({ length: A + 1 }, () => new Array<number>(D + 1).fill(0));
  for (let a = 2; a <= A; a++) {
    dp[a][0] = 1;
  }

  for (let a = 2; a <= A; a++) {
    const numAtk = Math.min(3, a - 1);
    for (let d = 1; d <= D; d++) {
      const numDef = Math.min(2, d);
      const outcomes = getRoundOutcomes(numAtk, numDef, atkBonus, defBonus);
      let winProb = 0;
      for (const o of outcomes) {
        const nextA = Math.max(1, a - o.lossA);
        const nextD = Math.max(0, d - o.lossD);
        winProb += o.prob * dp[nextA][nextD];
      }
      dp[a][d] = winProb;
    }
  }

  return Math.max(0, Math.min(100, Math.round(dp[A][D] * 100)));
}

function findPlayer(state: GameState, playerId: string | null): PlayerState | undefined {
  if (!playerId) return undefined;
  return state.players.find((p) => p.id === playerId);
}

/**
 * Computes attacker/defender top-die combat modifiers (each capped at +2) and win probability.
 */
export function getCombatModifiers(
  state: GameState,
  fromId: TerritoryId,
  toId: TerritoryId
): CombatPreview {
  const fromDef = TERRITORIES[fromId];
  const toDef = TERRITORIES[toId];
  const fromState = state.territories[fromId];
  const toState = state.territories[toId];

  const attacker = findPlayer(state, fromState.ownerId);
  const defender = findPlayer(state, toState.ownerId);

  const isRiverCrossing =
    fromDef.riverCrossings.includes(toId) || toDef.riverCrossings.includes(fromId);

  const attackerModifiers: CombatModifier[] = [];
  const defenderModifiers: CombatModifier[] = [];

  // Attacker bonuses
  if (attacker?.unlockedTechs.includes('watervliet_ordnance')) {
    attackerModifiers.push({ label: 'Watervliet Ordnance', value: 1 });
  }
  if (attacker?.unlockedTechs.includes('semiconductor_fab')) {
    attackerModifiers.push({ label: 'Tech Valley Nanofabs', value: 1 });
  }
  if (attacker && playerHasWonder(state, attacker.id, 'wonder_fab8')) {
    attackerModifiers.push({ label: 'Fab 8 Nanotech Center', value: 1 });
  }
  if (attacker?.factionId === 'saratoga_turf' && fromDef.terrain !== 'highland') {
    attackerModifiers.push({ label: 'Saratoga Corridor Assault', value: 1 });
  }

  // Defender bonuses
  if (toDef.terrain === 'highland') {
    defenderModifiers.push({ label: 'Highland Terrain', value: 1 });
  }
  if (toState.buildings.includes('palisade')) {
    defenderModifiers.push({ label: 'Palisade Fort', value: 1 });
  }
  if (toState.buildings.includes('bastion')) {
    defenderModifiers.push({ label: 'Bastion Arsenal', value: 2 });
  }
  if (toState.buildings.includes('wonder_fort_orange')) {
    defenderModifiers.push({ label: 'Fort Orange Exchange', value: 1 });
  }
  if (defender?.factionId === 'adirondack_rangers' && toDef.terrain === 'highland') {
    defenderModifiers.push({ label: 'Adirondack Rangers', value: 1 });
  }
  if (toState.shieldBonus > 0) {
    defenderModifiers.push({ label: "Nor'easter Squall Shield", value: toState.shieldBonus });
  }
  if (defender?.unlockedTechs.includes('semiconductor_fab')) {
    defenderModifiers.push({ label: 'Tech Valley Nanofabs', value: 1 });
  }

  const riverNegated =
    attacker !== undefined &&
    (attacker.unlockedTechs.includes('erie_canal') ||
      playerHasWonder(state, attacker.id, 'wonder_erie_locks'));

  if (isRiverCrossing && !riverNegated) {
    defenderModifiers.push({ label: 'River Crossing', value: 1 });
  }

  const rawAtkBonus = attackerModifiers.reduce((sum, m) => sum + m.value, 0);
  const rawDefBonus = defenderModifiers.reduce((sum, m) => sum + m.value, 0);

  const attackerTopDieBonus = Math.min(2, rawAtkBonus);
  const defenderTopDieBonus = Math.min(2, rawDefBonus);

  const estimatedWinChance = estimateBlitzWinChance(
    fromState.troops,
    toState.troops,
    attackerTopDieBonus,
    defenderTopDieBonus
  );

  return {
    fromId,
    toId,
    attackerTroops: fromState.troops,
    defenderTroops: toState.troops,
    isRiverCrossing,
    attackerModifiers,
    defenderModifiers,
    attackerTopDieBonus,
    defenderTopDieBonus,
    estimatedWinChance,
  };
}

function rollSingleRound(
  seed: number,
  atkCount: number,
  defCount: number,
  atkBonus: number,
  defBonus: number
): {
  attackerDice: number[];
  defenderDice: number[];
  attackerEffectiveDice: number[];
  defenderEffectiveDice: number[];
  attackerLosses: number;
  defenderLosses: number;
  nextSeed: number;
} {
  let currSeed = seed;
  const attackerDice: number[] = [];
  const defenderDice: number[] = [];

  for (let i = 0; i < atkCount; i++) {
    const r = rollDie(currSeed);
    attackerDice.push(r.value);
    currSeed = r.nextSeed;
  }
  for (let i = 0; i < defCount; i++) {
    const r = rollDie(currSeed);
    defenderDice.push(r.value);
    currSeed = r.nextSeed;
  }

  attackerDice.sort((a, b) => b - a);
  defenderDice.sort((a, b) => b - a);

  const attackerEffectiveDice = [...attackerDice];
  const defenderEffectiveDice = [...defenderDice];
  if (attackerEffectiveDice.length > 0) {
    attackerEffectiveDice[0] += atkBonus;
  }
  if (defenderEffectiveDice.length > 0) {
    defenderEffectiveDice[0] += defBonus;
  }

  let attackerLosses = 0;
  let defenderLosses = 0;
  const pairs = Math.min(attackerEffectiveDice.length, defenderEffectiveDice.length);
  for (let i = 0; i < pairs; i++) {
    if (attackerEffectiveDice[i] > defenderEffectiveDice[i]) {
      defenderLosses++;
    } else {
      attackerLosses++;
    }
  }

  return {
    attackerDice,
    defenderDice,
    attackerEffectiveDice,
    defenderEffectiveDice,
    attackerLosses,
    defenderLosses,
    nextSeed: currSeed,
  };
}

/**
 * Resolves a single Risk combat roll between `fromId` and `toId`.
 */
export function resolveCombatRoll(
  state: GameState,
  fromId: TerritoryId,
  toId: TerritoryId
): { result: CombatRollResult; nextSeed: number } {
  const preview = getCombatModifiers(state, fromId, toId);
  const atkCount = Math.max(0, Math.min(3, preview.attackerTroops - 1));
  const defCount = Math.max(0, Math.min(2, preview.defenderTroops));

  if (atkCount === 0 || defCount === 0) {
    return {
      result: {
        fromId,
        toId,
        attackerDice: [],
        defenderDice: [],
        attackerEffectiveDice: [],
        defenderEffectiveDice: [],
        attackerLosses: 0,
        defenderLosses: 0,
        captured: preview.defenderTroops <= 0,
        roundsFought: 0,
      },
      nextSeed: state.seed,
    };
  }

  const round = rollSingleRound(
    state.seed,
    atkCount,
    defCount,
    preview.attackerTopDieBonus,
    preview.defenderTopDieBonus
  );

  return {
    result: {
      fromId,
      toId,
      attackerDice: round.attackerDice,
      defenderDice: round.defenderDice,
      attackerEffectiveDice: round.attackerEffectiveDice,
      defenderEffectiveDice: round.defenderEffectiveDice,
      attackerLosses: round.attackerLosses,
      defenderLosses: round.defenderLosses,
      captured: round.defenderLosses >= preview.defenderTroops,
      roundsFought: 1,
    },
    nextSeed: round.nextSeed,
  };
}

/**
 * Resolves a continuous Blitz assault until capture or attacker troops reach `minRemaining`.
 */
export function resolveBlitzAttack(
  state: GameState,
  fromId: TerritoryId,
  toId: TerritoryId,
  minRemaining = 1
): { result: CombatRollResult; nextSeed: number } {
  const preview = getCombatModifiers(state, fromId, toId);
  const floor = Math.max(1, Math.floor(minRemaining));

  let atkTroops = preview.attackerTroops;
  let defTroops = preview.defenderTroops;
  let currSeed = state.seed;

  let totalAtkLosses = 0;
  let totalDefLosses = 0;
  let roundsFought = 0;

  let lastAttackerDice: number[] = [];
  let lastDefenderDice: number[] = [];
  let lastAttackerEffective: number[] = [];
  let lastDefenderEffective: number[] = [];

  while (atkTroops > floor && defTroops > 0) {
    const atkCount = Math.min(3, atkTroops - floor);
    const defCount = Math.min(2, defTroops);
    const round = rollSingleRound(
      currSeed,
      atkCount,
      defCount,
      preview.attackerTopDieBonus,
      preview.defenderTopDieBonus
    );

    currSeed = round.nextSeed;
    atkTroops -= round.attackerLosses;
    defTroops -= round.defenderLosses;
    totalAtkLosses += round.attackerLosses;
    totalDefLosses += round.defenderLosses;
    roundsFought++;

    lastAttackerDice = round.attackerDice;
    lastDefenderDice = round.defenderDice;
    lastAttackerEffective = round.attackerEffectiveDice;
    lastDefenderEffective = round.defenderEffectiveDice;
  }

  return {
    result: {
      fromId,
      toId,
      attackerDice: lastAttackerDice,
      defenderDice: lastDefenderDice,
      attackerEffectiveDice: lastAttackerEffective,
      defenderEffectiveDice: lastDefenderEffective,
      attackerLosses: totalAtkLosses,
      defenderLosses: totalDefLosses,
      captured: defTroops <= 0,
      roundsFought,
    },
    nextSeed: currSeed,
  };
}
