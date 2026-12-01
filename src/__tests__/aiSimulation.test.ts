import { describe, expect, it } from 'vitest';
import { TERRITORY_IDS } from '../data/territories';
import { computeNextAIAction } from '../engine/ai';
import { gameReducer } from '../engine/reducer';
import { createInitialGameState } from '../engine/setup';
import { FactionId, GameConfig, GameState, StartMode } from '../types/game';

const FACTION_ORDER: FactionId[] = [
  'patroons',
  'collar_city',
  'electric_valley',
  'saratoga_turf',
  'adirondack_rangers',
  'hudson_artisans',
];

function makeAIConfig(playerCount: 4 | 6, startMode: StartMode, seed: number): GameConfig {
  return {
    players: FACTION_ORDER.slice(0, playerCount).map((factionId, idx) => ({
      name: `AI-${idx + 1}`,
      factionId,
      isAI: true,
      aiDifficulty: idx % 2 === 0 ? 'hard' : 'normal',
    })),
    startMode,
    dominationPercent: 70,
    enableCivVictories: true,
    seed,
  };
}

function assertStateInvariants(state: GameState): void {
  for (const tid of TERRITORY_IDS) {
    const t = state.territories[tid];
    expect(t.troops).toBeGreaterThanOrEqual(1);
    if (t.ownerId !== null) {
      expect(t.troops).toBeGreaterThanOrEqual(1);
    }
  }

  for (const p of state.players) {
    expect(p.resources.gold).toBeGreaterThanOrEqual(0);
    expect(p.resources.science).toBeGreaterThanOrEqual(0);
    expect(p.resources.industry).toBeGreaterThanOrEqual(0);
    expect(p.reinforcementsRemaining).toBeGreaterThanOrEqual(0);
    expect(p.fortifiesRemaining).toBeGreaterThanOrEqual(0);
  }
}

function runFullAIGame(config: GameConfig, maxTurns = 150): GameState {
  let state = createInitialGameState(config);
  assertStateInvariants(state);

  const maxActionsPerTurn = 120;
  let totalSteps = 0;
  const maxTotalSteps = maxTurns * maxActionsPerTurn;
  let turnActions = 0;
  let lastTurn = state.turn;
  let lastPlayerIndex = state.currentPlayerIndex;

  while (!state.winner && state.turn <= maxTurns && totalSteps < maxTotalSteps) {
    const action = computeNextAIAction(state);
    state = gameReducer(state, action);
    totalSteps++;

    if (state.turn !== lastTurn || state.currentPlayerIndex !== lastPlayerIndex) {
      turnActions = 0;
      lastTurn = state.turn;
      lastPlayerIndex = state.currentPlayerIndex;
    } else {
      turnActions++;
      expect(turnActions).toBeLessThan(maxActionsPerTurn);
    }

    assertStateInvariants(state);
  }

  return state;
}

describe('AI Simulation & Invariants', () => {
  it('completes a 4-AI frontier game within 150 turns with valid invariants and deterministic replay', () => {
    const config = makeAIConfig(4, 'frontier', 4242);
    const finalA = runFullAIGame(config, 150);
    expect(finalA.winner).not.toBeNull();
    expect(finalA.winner!.turn).toBeLessThanOrEqual(150);

    // Deterministic replay check with identical seed
    const finalB = runFullAIGame(config, 150);
    expect(finalB.winner).toEqual(finalA.winner);
    expect(finalB.turn).toBe(finalA.turn);
  });

  it('completes a 4-AI classic game within 150 turns with valid invariants', () => {
    const config = makeAIConfig(4, 'classic', 7777);
    const finalState = runFullAIGame(config, 150);
    expect(finalState.winner).not.toBeNull();
    expect(finalState.winner!.turn).toBeLessThanOrEqual(150);
  });

  it('completes a 6-AI frontier game within 150 turns with valid invariants', () => {
    const config = makeAIConfig(6, 'frontier', 9001);
    const finalState = runFullAIGame(config, 150);
    expect(finalState.winner).not.toBeNull();
    expect(finalState.winner!.turn).toBeLessThanOrEqual(150);
  });

  it('completes a 6-AI classic game within 150 turns with valid invariants', () => {
    const config = makeAIConfig(6, 'classic', 2026);
    const finalState = runFullAIGame(config, 150);
    expect(finalState.winner).not.toBeNull();
    expect(finalState.winner!.turn).toBeLessThanOrEqual(150);
  });
});
