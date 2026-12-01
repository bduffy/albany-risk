import { BUILDINGS } from '../data/buildings';
import { CARD_IDS, CARDS } from '../data/cards';
import { TECHS } from '../data/techs';
import { TERRITORIES, TERRITORY_IDS } from '../data/territories';
import {
  GameAction,
  GameState,
  PlayerState,
  TerritoryId,
  TurnLogEntry,
} from '../types/game';
import { resolveBlitzAttack, resolveCombatRoll } from './combat';
import {
  calculatePlayerIncome,
  canBuildInTerritory,
  getLevyTroopCost,
  getPlayerEra,
  getPlayerTerritories,
  isTechUnlockedForResearch,
} from './economy';
import { getReachableFortifyTargets } from './fortify';
import { nextInt } from './rng';
import { checkVictory } from './victory';

const MAX_LOG_ENTRIES = 250;
const HAND_LIMIT = 5;

function cloneState(state: GameState): GameState {
  const territories = {} as GameState['territories'];
  for (const tid of TERRITORY_IDS) {
    const t = state.territories[tid];
    territories[tid] = {
      ...t,
      buildings: [...t.buildings],
    };
  }

  return {
    ...state,
    players: state.players.map((p) => ({
      ...p,
      resources: { ...p.resources },
      unlockedTechs: [...p.unlockedTechs],
      cards: [...p.cards],
      statsHistory: p.statsHistory.map((s) => ({ ...s })),
    })),
    territories,
    lastCombat: state.lastCombat ? { ...state.lastCombat } : null,
    pendingAdvance: state.pendingAdvance ? { ...state.pendingAdvance } : null,
    winner: state.winner ? { ...state.winner } : null,
    lastEffect: state.lastEffect ? { ...state.lastEffect } : null,
    log: [...state.log],
  };
}

function appendLog(
  state: GameState,
  playerId: string | null,
  category: TurnLogEntry['category'],
  message: string
): void {
  state.log.push({
    id: state.nextLogId,
    turn: state.turn,
    playerId,
    category,
    message,
  });
  state.nextLogId += 1;
  if (state.log.length > MAX_LOG_ENTRIES) {
    state.log = state.log.slice(state.log.length - MAX_LOG_ENTRIES);
  }
}

function applyTechCompletion(state: GameState, player: PlayerState): void {
  if (!player.activeTechId) return;
  const techId = player.activeTechId;
  const tech = TECHS[techId];
  if (player.techProgress < tech.cost) return;

  const prevEra = getPlayerEra(player);
  player.techProgress -= tech.cost;
  if (!player.unlockedTechs.includes(techId)) {
    player.unlockedTechs.push(techId);
  }
  player.activeTechId = null;

  appendLog(state, player.id, 'tech', `${player.name} researched ${tech.name}.`);

  const nextEra = getPlayerEra(player);
  if (nextEra > prevEra) {
    appendLog(state, player.id, 'tech', `${player.name} entered Era ${nextEra}!`);
  }

  if (techId === 'regional_hegemony' && player.scienceCountdown === null) {
    player.scienceCountdown = 1;
    appendLog(
      state,
      player.id,
      'victory',
      `${player.name} completed Capital Region Renaissance — must hold ${TERRITORIES[player.capitalId].shortName} for 1 round!`
    );
  }
}

function applyVictoryCheck(state: GameState): GameState {
  const winner = checkVictory(state);
  if (winner) {
    state.winner = winner;
    const winPlayer = state.players.find((p) => p.id === winner.playerId);
    appendLog(
      state,
      winner.playerId,
      'victory',
      `${winPlayer?.name ?? winner.playerId} achieved ${winner.type.toUpperCase()} victory on Turn ${winner.turn}!`
    );
  }
  return state;
}

function findNextActivePlayerIndex(players: PlayerState[], currentIndex: number): number {
  for (let offset = 1; offset <= players.length; offset++) {
    const idx = (currentIndex + offset) % players.length;
    if (!players[idx].eliminated) {
      return idx;
    }
  }
  return currentIndex;
}

function handleEndTurn(state: GameState): GameState {
  const next = cloneState(state);
  const endingPlayer = next.players[next.currentPlayerIndex];

  // Draw 1 card on conquest (hand limit 5)
  if (endingPlayer.conqueredThisTurn && endingPlayer.cards.length < HAND_LIMIT) {
    const draw = nextInt(next.seed, 0, CARD_IDS.length - 1);
    next.seed = draw.nextSeed;
    const cardId = CARD_IDS[draw.value];
    endingPlayer.cards.push(cardId);
    appendLog(
      next,
      endingPlayer.id,
      'card',
      `${endingPlayer.name} drew event card: ${CARDS[cardId].name}.`
    );
  }

  endingPlayer.conqueredThisTurn = false;
  endingPlayer.reinforcementsRemaining = 0;
  endingPlayer.fortifiesRemaining = 0;
  next.lastCombat = null;

  const nextIndex = findNextActivePlayerIndex(next.players, next.currentPlayerIndex);
  const wrapped = nextIndex <= next.currentPlayerIndex;
  if (wrapped) {
    next.turn += 1;
  }
  next.currentPlayerIndex = nextIndex;
  next.phase = 'deploy';

  const activePlayer = next.players[nextIndex];

  // Reset shieldBonus for new active player's territories
  for (const tid of TERRITORY_IDS) {
    if (next.territories[tid].ownerId === activePlayer.id) {
      next.territories[tid].shieldBonus = 0;
    }
  }

  // Decrement active Science Victory countdown before checking new tech completions
  if (activePlayer.scienceCountdown !== null) {
    activePlayer.scienceCountdown = Math.max(0, activePlayer.scienceCountdown - 1);
  }

  // Check victory immediately in case scienceCountdown reached 0 while holding Capital
  applyVictoryCheck(next);
  if (next.winner) {
    return next;
  }

  // Start-of-turn income, tech progress & era transition
  const income = calculatePlayerIncome(next, activePlayer.id);
  activePlayer.resources.gold += income.gold;
  activePlayer.resources.industry += income.industry;
  activePlayer.resources.science += income.science;
  activePlayer.techProgress += income.science;

  applyTechCompletion(next, activePlayer);

  // Recalculate post-tech income for reinforcements & fortifies
  const postTechIncome = calculatePlayerIncome(next, activePlayer.id);
  activePlayer.reinforcementsRemaining = postTechIncome.troops;
  activePlayer.fortifiesRemaining =
    1 + (activePlayer.unlockedTechs.includes('saratoga_rail') ? 1 : 0);

  // Stats history snapshot for active player
  const owned = getPlayerTerritories(next, activePlayer.id);
  const totalTroops = owned.reduce((sum, tid) => sum + next.territories[tid].troops, 0);
  const snapshot = {
    turn: next.turn,
    territories: owned.length,
    troops: totalTroops,
    civicStars: postTechIncome.civicStars,
  };
  const lastStat = activePlayer.statsHistory[activePlayer.statsHistory.length - 1];
  if (lastStat && lastStat.turn === next.turn) {
    activePlayer.statsHistory[activePlayer.statsHistory.length - 1] = snapshot;
  } else {
    activePlayer.statsHistory.push(snapshot);
  }

  // Hotseat prompt when > 1 non-eliminated human player
  const activeHumans = next.players.filter((p) => !p.eliminated && !p.isAI).length;
  next.pendingHotseatPlayerId =
    !activePlayer.isAI && activeHumans > 1 ? activePlayer.id : null;

  return applyVictoryCheck(next);
}

function handleAttackResult(
  state: GameState,
  fromId: TerritoryId,
  toId: TerritoryId,
  minRemaining?: number,
  isBlitz = false
): GameState {
  const player = state.players[state.currentPlayerIndex];
  const fromState = state.territories[fromId];
  const toState = state.territories[toId];

  if (state.phase !== 'campaign') return state;
  if (fromId === toId) return state;
  if (fromState.ownerId !== player.id) return state;
  if (toState.ownerId === player.id) return state;
  if (!TERRITORIES[fromId].neighbors.includes(toId)) return state;

  const minFloor = isBlitz ? Math.max(1, Math.floor(minRemaining ?? 1)) : 1;
  if (fromState.troops <= minFloor) return state;

  const { result, nextSeed } = isBlitz
    ? resolveBlitzAttack(state, fromId, toId, minFloor)
    : resolveCombatRoll(state, fromId, toId);

  const next = cloneState(state);
  next.seed = nextSeed;
  next.lastCombat = result;

  const nextPlayer = next.players[next.currentPlayerIndex];
  const nextFrom = next.territories[fromId];
  const nextTo = next.territories[toId];

  const newFromTroops = Math.max(1, nextFrom.troops - result.attackerLosses);
  const newToTroops = Math.max(0, nextTo.troops - result.defenderLosses);

  if (!result.captured) {
    nextFrom.troops = newFromTroops;
    nextTo.troops = newToTroops;
    next.lastEffect = {
      type: 'attack',
      fromId,
      toId,
      playerId: nextPlayer.id,
      summary: `${TERRITORIES[fromId].shortName} attacked ${TERRITORIES[toId].shortName} (-${result.attackerLosses} / -${result.defenderLosses})`,
      timestamp: Date.now(),
    };
    appendLog(
      next,
      nextPlayer.id,
      'combat',
      `${nextPlayer.name} attacked ${TERRITORIES[toId].shortName} from ${TERRITORIES[fromId].shortName}: lost ${result.attackerLosses}, enemy lost ${result.defenderLosses}.`
    );
    return next;
  }

  // Territory captured!
  const prevOwnerId = nextTo.ownerId;
  nextTo.ownerId = nextPlayer.id;
  nextTo.shieldBonus = 0;
  nextPlayer.conqueredThisTurn = true;

  appendLog(
    next,
    nextPlayer.id,
    'combat',
    `${nextPlayer.name} captured ${TERRITORIES[toId].shortName} from ${TERRITORIES[fromId].shortName}!`
  );

  // Check elimination & card capture
  if (prevOwnerId !== null) {
    const remainingOwned = getPlayerTerritories(next, prevOwnerId);
    if (remainingOwned.length === 0) {
      const defeated = next.players.find((p) => p.id === prevOwnerId);
      if (defeated && !defeated.eliminated) {
        defeated.eliminated = true;
        defeated.reinforcementsRemaining = 0;
        defeated.fortifiesRemaining = 0;
        defeated.scienceCountdown = null;

        const space = Math.max(0, HAND_LIMIT - nextPlayer.cards.length);
        const capturedCards = defeated.cards.slice(0, space);
        nextPlayer.cards.push(...capturedCards);
        defeated.cards = [];

        appendLog(
          next,
          nextPlayer.id,
          'combat',
          `${defeated.name} was eliminated by ${nextPlayer.name}${
            capturedCards.length > 0 ? ` (+${capturedCards.length} captured cards)` : ''
          }!`
        );
      }
    }
  }

  const maxAdvance = Math.max(1, newFromTroops - 1);
  const minAdvance = Math.min(maxAdvance, Math.max(1, result.attackerDice.length));

  // Check if conquest immediately won the game
  const victoryCheck = checkVictory(next);
  if (victoryCheck) {
    nextFrom.troops = newFromTroops - minAdvance;
    nextTo.troops = minAdvance;
    next.pendingAdvance = null;
    next.lastEffect = {
      type: 'capture',
      fromId,
      toId,
      playerId: nextPlayer.id,
      summary: `${TERRITORIES[toId].shortName} captured!`,
      timestamp: Date.now(),
    };
    return applyVictoryCheck(next);
  }

  if (maxAdvance === minAdvance) {
    nextFrom.troops = newFromTroops - minAdvance;
    nextTo.troops = minAdvance;
    next.pendingAdvance = null;
  } else {
    nextFrom.troops = newFromTroops - minAdvance;
    nextTo.troops = minAdvance;
    next.pendingAdvance = {
      fromId,
      toId,
      minTroops: minAdvance,
      maxTroops: maxAdvance,
    };
  }

  next.lastEffect = {
    type: 'capture',
    fromId,
    toId,
    playerId: nextPlayer.id,
    summary: `${TERRITORIES[toId].shortName} captured!`,
    timestamp: Date.now(),
  };

  return next;
}

/**
 * Pure game state reducer validating phase, ownership, resources, and victory conditions.
 */
export function gameReducer(state: GameState, action: GameAction): GameState {
  if (action.type === 'DISMISS_HOTSEAT') {
    if (state.pendingHotseatPlayerId === null) return state;
    return { ...state, pendingHotseatPlayerId: null };
  }

  if (action.type === 'CLEAR_COMBAT') {
    if (state.lastCombat === null) return state;
    return { ...state, lastCombat: null };
  }

  if (state.winner !== null) {
    return state;
  }

  const activePlayer = state.players[state.currentPlayerIndex];
  if (!activePlayer || activePlayer.eliminated) {
    return state;
  }

  // Block all other gameplay actions while pendingAdvance !== null
  if (state.pendingAdvance !== null) {
    if (action.type !== 'ADVANCE_TROOPS') {
      return state;
    }

    const { fromId, toId, minTroops, maxTroops } = state.pendingAdvance;
    if (!Number.isInteger(action.count) || action.count < minTroops || action.count > maxTroops) {
      return state;
    }

    const next = cloneState(state);
    const total = next.territories[fromId].troops + next.territories[toId].troops;
    next.territories[fromId].troops = total - action.count;
    next.territories[toId].troops = action.count;
    next.pendingAdvance = null;
    next.lastEffect = {
      type: 'capture',
      fromId,
      toId,
      playerId: activePlayer.id,
      summary: `Advanced ${action.count} troops into ${TERRITORIES[toId].shortName}`,
      timestamp: Date.now(),
    };
    return applyVictoryCheck(next);
  }

  switch (action.type) {
    case 'DEPLOY_TROOPS': {
      if (state.phase !== 'deploy') return state;
      const tState = state.territories[action.territoryId];
      if (!tState || tState.ownerId !== activePlayer.id) return state;
      if (
        !Number.isInteger(action.count) ||
        action.count < 1 ||
        action.count > activePlayer.reinforcementsRemaining
      ) {
        return state;
      }

      const next = cloneState(state);
      next.territories[action.territoryId].troops += action.count;
      next.players[next.currentPlayerIndex].reinforcementsRemaining -= action.count;
      next.lastEffect = {
        type: 'deploy',
        toId: action.territoryId,
        playerId: activePlayer.id,
        summary: `Deployed +${action.count} in ${TERRITORIES[action.territoryId].shortName}`,
        timestamp: Date.now(),
      };
      return next;
    }

    case 'LEVY_TROOP': {
      if (state.phase !== 'deploy') return state;
      const tState = state.territories[action.territoryId];
      if (!tState || tState.ownerId !== activePlayer.id) return state;
      const cost = getLevyTroopCost(activePlayer);
      if (activePlayer.resources.gold < cost) return state;

      const next = cloneState(state);
      next.players[next.currentPlayerIndex].resources.gold -= cost;
      next.territories[action.territoryId].troops += 1;
      next.lastEffect = {
        type: 'deploy',
        toId: action.territoryId,
        playerId: activePlayer.id,
        summary: `Levied +1 troop in ${TERRITORIES[action.territoryId].shortName} (-${cost}g)`,
        timestamp: Date.now(),
      };
      appendLog(
        next,
        activePlayer.id,
        'economy',
        `${activePlayer.name} levied +1 troop in ${TERRITORIES[action.territoryId].shortName} for ${cost} Gold.`
      );
      return next;
    }

    case 'BUILD_IMPROVEMENT': {
      if (state.phase !== 'deploy') return state;
      const check = canBuildInTerritory(
        state,
        activePlayer.id,
        action.territoryId,
        action.buildingId
      );
      if (!check.ok) return state;

      const bDef = BUILDINGS[action.buildingId];
      const next = cloneState(state);
      const nextPlayer = next.players[next.currentPlayerIndex];
      const nextTerritory = next.territories[action.territoryId];

      nextPlayer.resources.gold -= check.cost;
      if (bDef.replaces) {
        const idx = nextTerritory.buildings.indexOf(bDef.replaces);
        if (idx !== -1) {
          nextTerritory.buildings[idx] = action.buildingId;
        } else {
          nextTerritory.buildings.push(action.buildingId);
        }
      } else {
        nextTerritory.buildings.push(action.buildingId);
      }

      next.lastEffect = {
        type: 'build',
        toId: action.territoryId,
        playerId: activePlayer.id,
        summary: `Built ${bDef.name} in ${TERRITORIES[action.territoryId].shortName}`,
        timestamp: Date.now(),
      };
      appendLog(
        next,
        activePlayer.id,
        'economy',
        `${activePlayer.name} built ${bDef.name} in ${TERRITORIES[action.territoryId].shortName} (${check.cost} Gold).`
      );
      return applyVictoryCheck(next);
    }

    case 'SELECT_TECH': {
      if (!isTechUnlockedForResearch(activePlayer, action.techId)) return state;
      const next = cloneState(state);
      next.players[next.currentPlayerIndex].activeTechId = action.techId;
      appendLog(
        next,
        activePlayer.id,
        'tech',
        `${activePlayer.name} selected research: ${TECHS[action.techId].name}.`
      );
      return next;
    }

    case 'PLAY_CARD': {
      if (action.cardIndex < 0 || action.cardIndex >= activePlayer.cards.length) {
        return state;
      }
      const cardId = activePlayer.cards[action.cardIndex];
      const cardDef = CARDS[cardId];

      if (cardDef.needsTargetTerritory) {
        if (
          !action.targetTerritoryId ||
          state.territories[action.targetTerritoryId]?.ownerId !== activePlayer.id
        ) {
          return state;
        }
      }

      const next = cloneState(state);
      const nextPlayer = next.players[next.currentPlayerIndex];
      nextPlayer.cards.splice(action.cardIndex, 1);

      const yieldMult = nextPlayer.factionId === 'hudson_artisans' ? 1.5 : 1;
      let effectTarget: TerritoryId = action.targetTerritoryId ?? nextPlayer.capitalId;

      switch (cardId) {
        case 'stewarts_coffee': {
          const tid = action.targetTerritoryId!;
          next.territories[tid].troops += 3;
          break;
        }
        case 'noreaster_squall': {
          const tid = action.targetTerritoryId!;
          next.territories[tid].shieldBonus = 2;
          break;
        }
        case 'state_budget_windfall': {
          nextPlayer.resources.gold += Math.round(14 * yieldMult);
          break;
        }
        case 'erie_canal_rebate': {
          const sci = Math.round(6 * yieldMult);
          nextPlayer.resources.gold += Math.round(8 * yieldMult);
          nextPlayer.resources.science += sci;
          nextPlayer.techProgress += sci;
          applyTechCompletion(next, nextPlayer);
          break;
        }
        case 'collar_steel_surge': {
          const tid = action.targetTerritoryId!;
          nextPlayer.resources.industry += 8;
          next.territories[tid].troops += 2;
          break;
        }
        case 'northway_express': {
          nextPlayer.fortifiesRemaining += 1;
          break;
        }
        case 'rpi_suny_symposium': {
          const sci = Math.round(12 * yieldMult);
          nextPlayer.resources.science += sci;
          nextPlayer.techProgress += sci;
          applyTechCompletion(next, nextPlayer);
          break;
        }
        case 'saratoga_jackpot': {
          nextPlayer.resources.gold += Math.round(18 * yieldMult);
          break;
        }
        case 'militia_muster': {
          const owned = getPlayerTerritories(next, nextPlayer.id);
          const borders = owned.filter((tid) =>
            TERRITORIES[tid].neighbors.some((n) => next.territories[n].ownerId !== nextPlayer.id)
          );
          const targets = (borders.length > 0 ? borders : owned)
            .sort((a, b) => next.territories[a].troops - next.territories[b].troops)
            .slice(0, 4);
          for (const tid of targets) {
            next.territories[tid].troops += 1;
          }
          if (targets.length > 0) effectTarget = targets[0];
          break;
        }
        case 'hudson_harvest': {
          nextPlayer.resources.gold += Math.round(6 * yieldMult);
          const owned = getPlayerTerritories(next, nextPlayer.id);
          const capOwned = next.territories[nextPlayer.capitalId].ownerId === nextPlayer.id;
          const target = capOwned ? nextPlayer.capitalId : owned[0];
          if (target) {
            next.territories[target].troops += 2;
            effectTarget = target;
          }
          break;
        }
      }

      next.lastEffect = {
        type: 'card',
        toId: effectTarget,
        playerId: nextPlayer.id,
        summary: `Played ${cardDef.name}`,
        timestamp: Date.now(),
      };
      appendLog(next, nextPlayer.id, 'card', `${nextPlayer.name} played ${cardDef.name}.`);
      return applyVictoryCheck(next);
    }

    case 'ATTACK_ONCE':
      return handleAttackResult(state, action.fromId, action.toId, undefined, false);

    case 'BLITZ_ATTACK':
      return handleAttackResult(state, action.fromId, action.toId, action.minRemaining, true);

    case 'ADVANCE_TROOPS':
      return state;

    case 'FORTIFY_TROOPS': {
      if (state.phase !== 'fortify') return state;
      if (activePlayer.fortifiesRemaining <= 0) return state;
      if (action.fromId === action.toId) return state;

      const fromState = state.territories[action.fromId];
      const toState = state.territories[action.toId];
      if (!fromState || !toState) return state;
      if (fromState.ownerId !== activePlayer.id || toState.ownerId !== activePlayer.id) {
        return state;
      }
      if (
        !Number.isInteger(action.count) ||
        action.count < 1 ||
        action.count > fromState.troops - 1
      ) {
        return state;
      }
      const reachable = getReachableFortifyTargets(state, activePlayer.id, action.fromId);
      if (!reachable.includes(action.toId)) return state;

      const next = cloneState(state);
      next.territories[action.fromId].troops -= action.count;
      next.territories[action.toId].troops += action.count;
      next.players[next.currentPlayerIndex].fortifiesRemaining -= 1;
      next.lastEffect = {
        type: 'fortify',
        fromId: action.fromId,
        toId: action.toId,
        playerId: activePlayer.id,
        summary: `Fortified +${action.count} from ${TERRITORIES[action.fromId].shortName} to ${TERRITORIES[action.toId].shortName}`,
        timestamp: Date.now(),
      };
      appendLog(
        next,
        activePlayer.id,
        'combat',
        `${activePlayer.name} fortified ${action.count} troops from ${TERRITORIES[action.fromId].shortName} to ${TERRITORIES[action.toId].shortName}.`
      );
      return next;
    }

    case 'NEXT_PHASE': {
      if (state.phase === 'deploy') {
        if (activePlayer.reinforcementsRemaining > 0) return state;
        return { ...state, phase: 'campaign', lastCombat: null };
      }
      if (state.phase === 'campaign') {
        return { ...state, phase: 'fortify', lastCombat: null };
      }
      return handleEndTurn(state);
    }

    case 'END_TURN': {
      if (state.phase === 'deploy' && activePlayer.reinforcementsRemaining > 0) {
        return state;
      }
      return handleEndTurn(state);
    }
  }
}
