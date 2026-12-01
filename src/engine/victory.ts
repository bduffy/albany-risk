import { TERRITORY_IDS } from '../data/territories';
import { GameState, VictoryType } from '../types/game';
import { calculatePlayerIncome, getPlayerTerritories } from './economy';

export const CIVIC_STAR_GOAL = 12;

export function getDominationTargetCount(state: GameState): number {
  return Math.ceil((TERRITORY_IDS.length * state.config.dominationPercent) / 100);
}

export function checkVictory(
  state: GameState
): { playerId: string; type: VictoryType; turn: number } | null {
  if (state.winner) return state.winner;

  const activePlayers = state.players.filter((p) => !p.eliminated);
  if (activePlayers.length === 1) {
    return {
      playerId: activePlayers[0].id,
      type: 'elimination',
      turn: state.turn,
    };
  }

  const domTarget = getDominationTargetCount(state);
  for (const player of activePlayers) {
    const ownedCount = getPlayerTerritories(state, player.id).length;
    if (ownedCount >= domTarget) {
      return {
        playerId: player.id,
        type: state.config.dominationPercent >= 100 ? 'elimination' : 'domination',
        turn: state.turn,
      };
    }

    if (state.config.enableCivVictories) {
      if (
        player.scienceCountdown !== null &&
        player.scienceCountdown <= 0 &&
        state.territories[player.capitalId].ownerId === player.id
      ) {
        return {
          playerId: player.id,
          type: 'science',
          turn: state.turn,
        };
      }

      const income = calculatePlayerIncome(state, player.id);
      if (income.civicStars >= CIVIC_STAR_GOAL) {
        return {
          playerId: player.id,
          type: 'civic',
          turn: state.turn,
        };
      }
    }
  }

  return null;
}
