import { describe, expect, it } from 'vitest';
import { TERRITORY_IDS } from '../data/territories';
import {
  getCombatModifiers,
  resolveBlitzAttack,
  resolveCombatRoll,
} from '../engine/combat';
import { rollDie } from '../engine/rng';
import {
  FactionId,
  GameState,
  PlayerState,
  TerritoryId,
  TerritoryState,
} from '../types/game';

function makePlayer(
  id: string,
  factionId: FactionId,
  capitalId: TerritoryId,
  overrides: Partial<PlayerState> = {}
): PlayerState {
  return {
    id,
    name: id,
    factionId,
    isAI: false,
    aiDifficulty: 'normal',
    aiPersonality: 'builder',
    eliminated: false,
    capitalId,
    resources: { gold: 50, science: 0, industry: 0 },
    reinforcementsRemaining: 0,
    fortifiesRemaining: 1,
    unlockedTechs: [],
    activeTechId: null,
    techProgress: 0,
    cards: [],
    conqueredThisTurn: false,
    scienceCountdown: null,
    statsHistory: [],
    ...overrides,
  };
}

function makeCombatState(): GameState {
  const territories = {} as Record<TerritoryId, TerritoryState>;
  for (const tid of TERRITORY_IDS) {
    territories[tid] = {
      id: tid,
      ownerId: null,
      troops: 2,
      buildings: [],
      shieldBonus: 0,
    };
  }

  return {
    version: 1,
    seed: 1001,
    turn: 1,
    currentPlayerIndex: 0,
    phase: 'campaign',
    config: {
      players: [
        { name: 'P1', factionId: 'patroons', isAI: false, aiDifficulty: 'normal' },
        { name: 'P2', factionId: 'collar_city', isAI: false, aiDifficulty: 'normal' },
      ],
      startMode: 'frontier',
      dominationPercent: 70,
      enableCivVictories: true,
      seed: 1001,
    },
    players: [
      makePlayer('p1', 'patroons', 'albany'),
      makePlayer('p2', 'collar_city', 'troy'),
    ],
    territories,
    lastCombat: null,
    pendingAdvance: null,
    pendingHotseatPlayerId: null,
    winner: null,
    lastEffect: null,
    log: [],
    nextLogId: 1,
  };
}

function findSeedForRolls(targetDice: number[]): number {
  for (let seed = 1; seed < 500000; seed++) {
    let curr = seed;
    let match = true;
    for (const want of targetDice) {
      const r = rollDie(curr);
      if (r.value !== want) {
        match = false;
        break;
      }
      curr = r.nextSeed;
    }
    if (match) return seed;
  }
  throw new Error(`Could not find seed for rolls ${targetDice.join(',')}`);
}

describe('Combat Modifiers, Dice Resolution & Blitz', () => {
  it('sorts dice descending and awards ties to the defender', () => {
    const state = makeCombatState();
    // albany (p1) -> colonie (p2), non-river, non-highland, no mods
    state.territories.albany.ownerId = 'p1';
    state.territories.albany.troops = 5; // rolls 3 dice
    state.territories.colonie.ownerId = 'p2';
    state.territories.colonie.troops = 3; // rolls 2 dice

    // Unsorted raw rolls: attacker [2, 5, 4] -> sorted [5, 4, 2]; defender [3, 5] -> sorted [5, 3]
    // Pair 1: 5 vs 5 -> tie goes to defender (attacker loses 1)
    // Pair 2: 4 vs 3 -> attacker wins (defender loses 1)
    const seed = findSeedForRolls([2, 5, 4, 3, 5]);
    state.seed = seed;

    const { result, nextSeed } = resolveCombatRoll(state, 'albany', 'colonie');
    expect(nextSeed).not.toBe(seed);
    expect(result.attackerDice).toEqual([5, 4, 2]);
    expect(result.defenderDice).toEqual([5, 3]);
    expect(result.attackerEffectiveDice).toEqual([5, 4, 2]);
    expect(result.defenderEffectiveDice).toEqual([5, 3]);
    expect(result.attackerLosses).toBe(1);
    expect(result.defenderLosses).toBe(1);
    expect(result.captured).toBe(false);
    expect(result.roundsFought).toBe(1);
  });

  it('applies Highland, Palisade, Bastion, Fort Orange, Rangers Highland, and shieldBonus modifiers capped at +2', () => {
    const state = makeCombatState();
    // duanesburg (farmland, p1) -> helderbergs (highland, p2)
    state.territories.duanesburg.ownerId = 'p1';
    state.territories.duanesburg.troops = 8;
    state.territories.helderbergs.ownerId = 'p2';
    state.territories.helderbergs.troops = 4;

    // Highland alone: +1 Def
    let preview = getCombatModifiers(state, 'duanesburg', 'helderbergs');
    expect(preview.isRiverCrossing).toBe(false);
    expect(preview.defenderTopDieBonus).toBe(1);
    expect(preview.attackerTopDieBonus).toBe(0);
    expect(preview.estimatedWinChance).toBeGreaterThanOrEqual(0);
    expect(preview.estimatedWinChance).toBeLessThanOrEqual(100);

    // Highland (+1) + Palisade (+1) = +2 Def
    state.territories.helderbergs.buildings = ['palisade'];
    preview = getCombatModifiers(state, 'duanesburg', 'helderbergs');
    expect(preview.defenderTopDieBonus).toBe(2);

    // Bastion (+2) + Highland (+1) + wonder_fort_orange (+1) + shieldBonus (+2) + Rangers (+1) => capped at 2
    state.players[1].factionId = 'adirondack_rangers';
    state.territories.helderbergs.buildings = ['bastion', 'wonder_fort_orange'];
    state.territories.helderbergs.shieldBonus = 2;
    preview = getCombatModifiers(state, 'duanesburg', 'helderbergs');
    expect(preview.defenderModifiers.length).toBeGreaterThanOrEqual(4);
    expect(preview.defenderTopDieBonus).toBe(2);
  });

  it('applies River Crossing +1 Def unless attacker has erie_canal or wonder_erie_locks', () => {
    const state = makeCombatState();
    // albany -> east_greenbush is a river crossing
    state.territories.albany.ownerId = 'p1';
    state.territories.albany.troops = 6;
    state.territories.east_greenbush.ownerId = 'p2';
    state.territories.east_greenbush.troops = 3;

    let preview = getCombatModifiers(state, 'albany', 'east_greenbush');
    expect(preview.isRiverCrossing).toBe(true);
    expect(preview.defenderTopDieBonus).toBe(1);

    // erie_canal negates river crossing penalty
    state.players[0].unlockedTechs = ['erie_canal'];
    preview = getCombatModifiers(state, 'albany', 'east_greenbush');
    expect(preview.isRiverCrossing).toBe(true);
    expect(preview.defenderTopDieBonus).toBe(0);

    // wonder_erie_locks also negates river crossing penalty
    state.players[0].unlockedTechs = [];
    state.territories.albany.buildings = ['wonder_erie_locks'];
    preview = getCombatModifiers(state, 'albany', 'east_greenbush');
    expect(preview.defenderTopDieBonus).toBe(0);
  });

  it('applies watervliet_ordnance, semiconductor_fab, wonder_fab8, and saratoga_turf attack bonuses capped at +2', () => {
    const state = makeCombatState();
    state.territories.colonie.ownerId = 'p1'; // canal_corridor (non-highland)
    state.territories.colonie.troops = 8;
    state.territories.albany.ownerId = 'p2';
    state.territories.albany.troops = 4;

    // watervliet_ordnance -> +1 Atk
    state.players[0].unlockedTechs = ['watervliet_ordnance'];
    let preview = getCombatModifiers(state, 'colonie', 'albany');
    expect(preview.attackerTopDieBonus).toBe(1);

    // + semiconductor_fab (+1 Atk to attacker, +1 Def when defending)
    state.players[0].unlockedTechs = ['watervliet_ordnance', 'semiconductor_fab'];
    state.players[1].unlockedTechs = ['semiconductor_fab'];
    preview = getCombatModifiers(state, 'colonie', 'albany');
    expect(preview.attackerTopDieBonus).toBe(2);
    expect(preview.defenderTopDieBonus).toBe(1);

    // + saratoga_turf non-highland + wonder_fab8 -> still capped at +2
    state.players[0].factionId = 'saratoga_turf';
    state.territories.colonie.buildings = ['wonder_fab8'];
    preview = getCombatModifiers(state, 'colonie', 'albany');
    expect(preview.attackerTopDieBonus).toBe(2);

    // Verify Saratoga perk does NOT apply when attacking from highland (helderbergs -> colonie)
    state.players[0].unlockedTechs = [];
    state.territories.helderbergs.ownerId = 'p1';
    state.territories.helderbergs.troops = 6;
    state.territories.colonie.ownerId = 'p2';
    state.territories.colonie.buildings = [];
    preview = getCombatModifiers(state, 'helderbergs', 'colonie');
    expect(preview.attackerTopDieBonus).toBe(0);

    // Verify top-die bonus actually affects effective dice in combat roll
    state.players[0].factionId = 'patroons';
    state.players[0].unlockedTechs = ['watervliet_ordnance'];
    const seed = findSeedForRolls([4, 2, 1, 5]);
    state.seed = seed;
    state.territories.colonie.ownerId = 'p1';
    state.territories.colonie.troops = 5;
    state.territories.albany.ownerId = 'p2';
    state.territories.albany.troops = 1;
    // Attacker top die 4 + 1 = 5 vs defender 5 -> tie goes to defender
    const { result } = resolveCombatRoll(state, 'colonie', 'albany');
    expect(result.attackerEffectiveDice[0]).toBe(result.attackerDice[0] + 1);
    expect(result.attackerLosses).toBe(1);
    expect(result.defenderLosses).toBe(0);
  });

  it('terminates Blitz cleanly on capture or when minRemaining threshold is reached', () => {
    const state = makeCombatState();
    state.territories.albany.ownerId = 'p1';
    state.territories.albany.troops = 20;
    state.territories.colonie.ownerId = 'p2';
    state.territories.colonie.troops = 3;

    // Overwhelming force should capture in blitz
    const winBlitz = resolveBlitzAttack(state, 'albany', 'colonie', 1);
    expect(winBlitz.result.captured).toBe(true);
    expect(winBlitz.result.defenderLosses).toBe(3);
    expect(winBlitz.result.roundsFought).toBeGreaterThanOrEqual(2);
    expect(20 - winBlitz.result.attackerLosses).toBeGreaterThanOrEqual(1);

    // Respect minRemaining threshold when attacker cannot capture without dropping below minRemaining
    const stopState = makeCombatState();
    stopState.territories.albany.ownerId = 'p1';
    stopState.territories.albany.troops = 5;
    stopState.territories.colonie.ownerId = 'p2';
    stopState.territories.colonie.troops = 30;

    const minRemaining = 3;
    const stopBlitz = resolveBlitzAttack(stopState, 'albany', 'colonie', minRemaining);
    expect(stopBlitz.result.captured).toBe(false);
    expect(5 - stopBlitz.result.attackerLosses).toBeLessThanOrEqual(minRemaining);
    expect(5 - stopBlitz.result.attackerLosses).toBeGreaterThanOrEqual(1);
  });
});
