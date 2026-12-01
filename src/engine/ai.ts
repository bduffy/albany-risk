import { BUILDING_LIST } from '../data/buildings';
import { CARDS } from '../data/cards';
import { REGIONS } from '../data/regions';
import { TECH_LIST } from '../data/techs';
import { TERRITORIES } from '../data/territories';
import {
  BuildingId,
  GameAction,
  GameState,
  PlayerState,
  TechId,
  TerritoryId,
} from '../types/game';
import { getCombatModifiers } from './combat';
import {
  canBuildInTerritory,
  getLevyTroopCost,
  getPlayerTerritories,
  isTechUnlockedForResearch,
} from './economy';
import { getReachableFortifyTargets } from './fortify';

function isBorderTerritory(state: GameState, playerId: string, tid: TerritoryId): boolean {
  return TERRITORIES[tid].neighbors.some((n) => state.territories[n].ownerId !== playerId);
}

function getBestTechForAI(state: GameState, player: PlayerState): TechId | null {
  const candidates = TECH_LIST.filter((t) => isTechUnlockedForResearch(player, t.id));
  if (candidates.length === 0) return null;

  const holdsCapital = state.territories[player.capitalId].ownerId === player.id;
  let best = candidates[0];
  let bestScore = -Infinity;

  for (const tech of candidates) {
    let score = 0;
    if (tech.id === 'regional_hegemony') {
      score += holdsCapital && player.aiPersonality === 'scientist' ? 120 : 65;
    }

    if (player.aiPersonality === 'scientist') {
      if (tech.lane === 'civic') score += 35;
      if (tech.id === 'survey_charters' || tech.id === 'suny_research') score += 25;
      if (tech.id === 'ge_electrification') score += 20;
    } else if (player.aiPersonality === 'expansionist') {
      if (tech.lane === 'military') score += 35;
      if (tech.id === 'watervliet_ordnance' || tech.id === 'northway_logistics') score += 25;
      if (tech.id === 'erie_canal') score += 18;
    } else if (player.aiPersonality === 'builder') {
      if (tech.lane === 'infrastructure') score += 32;
      if (tech.id === 'fur_trade' || tech.id === 'ge_electrification' || tech.id === 'empire_state_compact') {
        score += 22;
      }
    } else {
      // fortress
      if (tech.id === 'militia_drills' || tech.id === 'watervliet_ordnance' || tech.id === 'semiconductor_fab') {
        score += 32;
      }
    }

    // Prefer cheaper/faster techs slightly when tied
    score -= tech.cost * 0.2;

    if (score > bestScore) {
      bestScore = score;
      best = tech;
    }
  }

  return best.id;
}

function pickCardTarget(
  state: GameState,
  player: PlayerState,
  cardId: PlayerState['cards'][number],
  owned: TerritoryId[]
): TerritoryId | undefined {
  const cardDef = CARDS[cardId];
  if (!cardDef.needsTargetTerritory) return undefined;

  const borders = owned.filter((tid) => isBorderTerritory(state, player.id, tid));
  const pool = borders.length > 0 ? borders : owned;

  if (cardId === 'noreaster_squall') {
    const unshielded = pool.filter((tid) => state.territories[tid].shieldBonus === 0);
    const list = unshielded.length > 0 ? unshielded : pool;
    // Protect capital or highest-threat border
    list.sort((a, b) => {
      const aCap = a === player.capitalId ? 1 : 0;
      const bCap = b === player.capitalId ? 1 : 0;
      if (aCap !== bCap) return bCap - aCap;
      return state.territories[b].troops - state.territories[a].troops;
    });
    return list[0];
  }

  // stewarts_coffee or collar_steel_surge: reinforce strongest offensive border
  pool.sort((a, b) => state.territories[b].troops - state.territories[a].troops);
  return pool[0];
}

function findBestBuildAction(
  state: GameState,
  player: PlayerState,
  owned: TerritoryId[]
): { territoryId: TerritoryId; buildingId: BuildingId } | null {
  let best: { territoryId: TerritoryId; buildingId: BuildingId } | null = null;
  let bestScore = 0;

  for (const bDef of BUILDING_LIST) {
    for (const tid of owned) {
      const check = canBuildInTerritory(state, player.id, tid, bDef.id);
      if (!check.ok) continue;

      let score = 0;
      const isBorder = isBorderTerritory(state, player.id, tid);
      const isCapital = tid === player.capitalId;

      if (bDef.isWonder) {
        score += 55 + bDef.civicStars * 10;
      } else {
        score += bDef.yields.gold * 3 + bDef.yields.science * 3 + bDef.yields.industry * 3;
        score += bDef.troopBonus * 14 + bDef.civicStars * 12 + bDef.defenseBonus * 7;
      }

      if (player.aiPersonality === 'builder') {
        score += bDef.yields.gold * 2 + bDef.civicStars * 6;
      } else if (player.aiPersonality === 'scientist') {
        score += bDef.yields.science * 3 + bDef.civicStars * 8;
      } else if (player.aiPersonality === 'expansionist') {
        score += bDef.troopBonus * 10;
        if (bDef.id === 'palisade' && !isBorder && !isCapital) score -= 20;
      } else if (player.aiPersonality === 'fortress') {
        score += bDef.defenseBonus * 10;
      }

      if (bDef.defenseBonus > 0 && (isBorder || isCapital)) {
        score += 12;
      }
      if (bDef.defenseBonus > 0 && !isBorder && !isCapital) {
        score -= 18;
      }
      if (!bDef.isWonder && !isBorder && bDef.yields.gold + bDef.yields.science > 0) {
        // Safe interior economic buildings are great
        score += 8;
      }

      // Cost efficiency adjustment
      score -= check.cost * 0.45;

      if (score > bestScore) {
        bestScore = score;
        best = { territoryId: tid, buildingId: bDef.id };
      }
    }
  }

  return bestScore >= 12 ? best : null;
}

function pickDeployTarget(
  state: GameState,
  player: PlayerState,
  owned: TerritoryId[]
): TerritoryId {
  const borders = owned.filter((tid) => isBorderTerritory(state, player.id, tid));
  const pool = borders.length > 0 ? borders : owned;

  let bestId = pool[0];
  let bestScore = -Infinity;

  for (const tid of pool) {
    const tState = state.territories[tid];
    const tDef = TERRITORIES[tid];
    const region = REGIONS[tDef.regionId];
    const ownedInRegion = region.territoryIds.filter(
      (id) => state.territories[id].ownerId === player.id
    ).length;

    let minEnemyTroops = Infinity;
    let maxEnemyTroops = 0;
    let hasWeakNeighbor = false;

    for (const n of tDef.neighbors) {
      const nState = state.territories[n];
      if (nState.ownerId !== player.id) {
        minEnemyTroops = Math.min(minEnemyTroops, nState.troops);
        maxEnemyTroops = Math.max(maxEnemyTroops, nState.troops);
        if (nState.troops <= tState.troops + player.reinforcementsRemaining) {
          hasWeakNeighbor = true;
        }
      }
    }

    let score = 0;
    if (hasWeakNeighbor) score += 25;
    if (minEnemyTroops < Infinity) {
      score += Math.max(0, 20 - minEnemyTroops * 3);
    }
    // Slight preference to match strong adjacent threats or build up one strong spearhead
    score += Math.min(18, tState.troops * 2);
    score += ownedInRegion * 5;
    if (tid === player.capitalId && maxEnemyTroops >= tState.troops) {
      score += 20;
    }
    if (tDef.isMajorHub) score += 4;

    if (score > bestScore) {
      bestScore = score;
      bestId = tid;
    }
  }

  return bestId;
}

function findBestAttack(
  state: GameState,
  player: PlayerState,
  owned: TerritoryId[]
): { fromId: TerritoryId; toId: TerritoryId } | null {
  const territoryCountByOwner = new Map<string, number>();
  for (const p of state.players) {
    if (!p.eliminated) {
      territoryCountByOwner.set(p.id, getPlayerTerritories(state, p.id).length);
    }
  }

  let baseMinWinChance = 55;
  if (player.aiDifficulty === 'hard') baseMinWinChance = 50;
  else if (player.aiDifficulty === 'easy') baseMinWinChance = 62;

  if (player.aiPersonality === 'expansionist') baseMinWinChance -= 4;
  else if (player.aiPersonality === 'fortress') baseMinWinChance += 4;

  // Slightly increase aggression in long games to ensure decisive resolution
  if (state.turn > 50) {
    baseMinWinChance = Math.max(45, baseMinWinChance - 5);
  }

  let bestAttack: { fromId: TerritoryId; toId: TerritoryId } | null = null;
  let bestScore = -Infinity;

  for (const fromId of owned) {
    const fromState = state.territories[fromId];
    if (fromState.troops < 2) continue;

    for (const toId of TERRITORIES[fromId].neighbors) {
      const toState = state.territories[toId];
      if (toState.ownerId === player.id) continue;

      const preview = getCombatModifiers(state, fromId, toId);
      const minRequired =
        toState.ownerId === null ? Math.max(48, baseMinWinChance - 4) : baseMinWinChance;

      if (preview.estimatedWinChance < minRequired) continue;

      let score = preview.estimatedWinChance;

      // Prefer attacking neutral or weak territories
      if (toState.ownerId === null) {
        score += 10;
      } else {
        const enemyCount = territoryCountByOwner.get(toState.ownerId) ?? 99;
        if (enemyCount <= 2) score += 35;
        const defender = state.players.find((p) => p.id === toState.ownerId);
        if (defender && defender.capitalId === toId) {
          score += 18;
        }
      }

      // Region completion bonus
      const region = REGIONS[TERRITORIES[toId].regionId];
      const ownedInRegion = region.territoryIds.filter(
        (id) => state.territories[id].ownerId === player.id
      ).length;
      score += (ownedInRegion / region.territoryIds.length) * 24;

      if (TERRITORIES[toId].isMajorHub) score += 8;
      score += Math.min(16, (fromState.troops - toState.troops) * 2);

      if (score > bestScore) {
        bestScore = score;
        bestAttack = { fromId, toId };
      }
    }
  }

  return bestAttack;
}

function findBestFortify(
  state: GameState,
  player: PlayerState,
  owned: TerritoryId[]
): { fromId: TerritoryId; toId: TerritoryId; count: number } | null {
  if (player.fortifiesRemaining <= 0) return null;

  let best: { fromId: TerritoryId; toId: TerritoryId; count: number } | null = null;
  let bestScore = 0;

  for (const fromId of owned) {
    const fromState = state.territories[fromId];
    if (fromState.troops <= 1) continue;
    // Only fortify out of safe interior territories
    if (isBorderTerritory(state, player.id, fromId)) continue;

    const movable = fromState.troops - 1;
    const targets = getReachableFortifyTargets(state, player.id, fromId);
    for (const toId of targets) {
      if (!isBorderTerritory(state, player.id, toId)) continue;

      let maxEnemy = 0;
      for (const n of TERRITORIES[toId].neighbors) {
        const nState = state.territories[n];
        if (nState.ownerId !== player.id) {
          maxEnemy = Math.max(maxEnemy, nState.troops);
        }
      }

      const score = movable * 4 + maxEnemy * 2 + (toId === player.capitalId ? 6 : 0);
      if (score > bestScore) {
        bestScore = score;
        best = { fromId, toId, count: movable };
      }
    }
  }

  return best;
}

/**
 * Computes ONE valid discrete GameAction for the active AI player without side effects or loops.
 */
export function computeNextAIAction(state: GameState): GameAction {
  if (state.pendingHotseatPlayerId !== null) {
    return { type: 'DISMISS_HOTSEAT' };
  }

  if (state.winner !== null) {
    return { type: 'END_TURN' };
  }

  const player = state.players[state.currentPlayerIndex];
  if (!player || player.eliminated) {
    return { type: 'END_TURN' };
  }

  // 1. Resolve pending troop advance after conquest
  if (state.pendingAdvance !== null) {
    const { fromId, toId, minTroops, maxTroops } = state.pendingAdvance;
    const fromHasOtherEnemy = TERRITORIES[fromId].neighbors.some(
      (n) => n !== toId && state.territories[n].ownerId !== player.id
    );
    const toHasEnemy = TERRITORIES[toId].neighbors.some(
      (n) => state.territories[n].ownerId !== player.id
    );

    let count: number;
    if (!fromHasOtherEnemy && toHasEnemy) {
      count = maxTroops;
    } else if (fromHasOtherEnemy && !toHasEnemy) {
      count = minTroops;
    } else {
      count = Math.max(minTroops, Math.min(maxTroops, Math.ceil(maxTroops * 0.75)));
    }
    return { type: 'ADVANCE_TROOPS', count };
  }

  // 2. Ensure active tech is selected
  if (player.activeTechId === null) {
    const techId = getBestTechForAI(state, player);
    if (techId) {
      return { type: 'SELECT_TECH', techId };
    }
  }

  const owned = getPlayerTerritories(state, player.id);
  if (owned.length === 0) {
    return { type: 'END_TURN' };
  }

  // 3. Deploy phase: cards -> buildings -> levies -> reinforcements -> NEXT_PHASE
  if (state.phase === 'deploy') {
    if (player.cards.length > 0) {
      const cardId = player.cards[0];
      const targetTerritoryId = pickCardTarget(state, player, cardId, owned);
      if (!CARDS[cardId].needsTargetTerritory || targetTerritoryId) {
        return { type: 'PLAY_CARD', cardIndex: 0, targetTerritoryId };
      }
    }

    const buildChoice = findBestBuildAction(state, player, owned);
    if (buildChoice) {
      return {
        type: 'BUILD_IMPROVEMENT',
        territoryId: buildChoice.territoryId,
        buildingId: buildChoice.buildingId,
      };
    }

    const levyCost = getLevyTroopCost(player);
    const shouldSaveForBuildings =
      (player.aiPersonality === 'builder' || player.aiPersonality === 'scientist') &&
      state.turn < 30 &&
      player.resources.gold < 26;

    if (
      player.resources.gold >= levyCost &&
      (!shouldSaveForBuildings || player.resources.gold >= levyCost * 3)
    ) {
      const levyTarget = pickDeployTarget(state, player, owned);
      return { type: 'LEVY_TROOP', territoryId: levyTarget };
    }

    if (player.reinforcementsRemaining > 0) {
      const deployTarget = pickDeployTarget(state, player, owned);
      const count =
        player.reinforcementsRemaining >= 6
          ? Math.ceil(player.reinforcementsRemaining / 2)
          : player.reinforcementsRemaining;
      return { type: 'DEPLOY_TROOPS', territoryId: deployTarget, count };
    }

    return { type: 'NEXT_PHASE' };
  }

  // 4. Campaign phase: score & blitz high-value attacks -> NEXT_PHASE
  if (state.phase === 'campaign') {
    const attack = findBestAttack(state, player, owned);
    if (attack) {
      return {
        type: 'BLITZ_ATTACK',
        fromId: attack.fromId,
        toId: attack.toId,
        minRemaining: 1,
      };
    }
    return { type: 'NEXT_PHASE' };
  }

  // 5. Fortify phase: interior -> border -> END_TURN
  const fortify = findBestFortify(state, player, owned);
  if (fortify) {
    return {
      type: 'FORTIFY_TROOPS',
      fromId: fortify.fromId,
      toId: fortify.toId,
      count: fortify.count,
    };
  }

  return { type: 'END_TURN' };
}
