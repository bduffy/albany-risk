import { FACTIONS } from '../data/factions';
import { TERRITORIES, TERRITORY_IDS } from '../data/territories';
import {
  AIPersonality,
  GameConfig,
  GameState,
  PlayerState,
  TechId,
  TerritoryId,
  TerritoryState,
} from '../types/game';
import { calculatePlayerIncome, getPlayerTerritories } from './economy';
import { nextInt, shuffleArray } from './rng';

function defaultEra1TechForPersonality(personality: AIPersonality): TechId {
  switch (personality) {
    case 'scientist':
      return 'survey_charters';
    case 'builder':
      return 'fur_trade';
    case 'expansionist':
    case 'fortress':
      return 'militia_drills';
  }
}

function geoDistSq(a: TerritoryId, b: TerritoryId): number {
  const ta = TERRITORIES[a];
  const tb = TERRITORIES[b];
  const dLat = ta.lat - tb.lat;
  const dLon = ta.lon - tb.lon;
  return dLat * dLat + dLon * dLon;
}

function findClosestUnownedTerritories(
  capitalId: TerritoryId,
  territories: Record<TerritoryId, TerritoryState>,
  count: number
): TerritoryId[] {
  const directNeighbors = TERRITORIES[capitalId].neighbors
    .filter((id) => territories[id].ownerId === null)
    .sort((a, b) => geoDistSq(capitalId, a) - geoDistSq(capitalId, b));

  if (directNeighbors.length >= count) {
    return directNeighbors.slice(0, count);
  }

  // BFS fallback in case a crowded map claimed direct neighbors
  const picked = [...directNeighbors];
  const visited = new Set<TerritoryId>([capitalId, ...directNeighbors]);
  const queue: TerritoryId[] = [capitalId];

  while (queue.length > 0 && picked.length < count) {
    const curr = queue.shift()!;
    const sortedNeighbors = [...TERRITORIES[curr].neighbors].sort(
      (a, b) => geoDistSq(capitalId, a) - geoDistSq(capitalId, b)
    );
    for (const n of sortedNeighbors) {
      if (!visited.has(n)) {
        visited.add(n);
        queue.push(n);
        if (territories[n].ownerId === null && !picked.includes(n)) {
          picked.push(n);
          if (picked.length >= count) break;
        }
      }
    }
  }

  return picked;
}

/**
 * Creates a fresh GameState from a GameConfig, supporting 'frontier' and 'classic' start modes.
 */
export function createInitialGameState(config: GameConfig): GameState {
  if (config.players.length < 2) {
    throw new Error('At least 2 players are required to start a game.');
  }

  let seed = (config.seed ?? Date.now()) | 0;

  const territories = {} as Record<TerritoryId, TerritoryState>;
  for (const tid of TERRITORY_IDS) {
    territories[tid] = {
      id: tid,
      ownerId: null,
      troops: 1,
      buildings: [],
      shieldBonus: 0,
    };
  }

  const players: PlayerState[] = config.players.map((pCfg, idx) => {
    const faction = FACTIONS[pCfg.factionId];
    return {
      id: `player-${idx + 1}`,
      name: pCfg.name.trim() || faction.name,
      factionId: pCfg.factionId,
      isAI: pCfg.isAI,
      aiDifficulty: pCfg.aiDifficulty,
      aiPersonality: faction.defaultPersonality,
      eliminated: false,
      capitalId: faction.capitalId,
      resources: {
        gold: 10 + (pCfg.factionId === 'patroons' ? 10 : 0),
        science: 0,
        industry: 0,
      },
      reinforcementsRemaining: 0,
      fortifiesRemaining: 1,
      unlockedTechs: [],
      activeTechId: defaultEra1TechForPersonality(faction.defaultPersonality),
      techProgress: pCfg.factionId === 'electric_valley' ? 6 : 0,
      cards: [],
      conqueredThisTurn: false,
      scienceCountdown: null,
      statsHistory: [],
    };
  });

  if (config.startMode === 'frontier') {
    // Claim capitals first so each faction gets its preferred capital when available
    for (const player of players) {
      const preferred = FACTIONS[player.factionId].capitalId;
      let capitalId: TerritoryId;
      if (territories[preferred].ownerId === null) {
        capitalId = preferred;
      } else {
        const unownedHub = TERRITORY_IDS.find(
          (id) => TERRITORIES[id].isMajorHub && territories[id].ownerId === null
        );
        const unownedAny = TERRITORY_IDS.find((id) => territories[id].ownerId === null)!;
        capitalId = unownedHub ?? unownedAny;
      }
      player.capitalId = capitalId;
      territories[capitalId].ownerId = player.id;
      territories[capitalId].troops = 5;
    }

    // Claim 2 closest unowned neighbors per player
    for (const player of players) {
      const neighbors = findClosestUnownedTerritories(player.capitalId, territories, 2);
      for (const nid of neighbors) {
        territories[nid].ownerId = player.id;
        territories[nid].troops = 3;
      }
    }

    // Neutral territories get 1-3 garrison troops
    for (const tid of TERRITORY_IDS) {
      if (territories[tid].ownerId === null) {
        const roll = nextInt(seed, 1, 3);
        seed = roll.nextSeed;
        territories[tid].troops = roll.value;
      }
    }
  } else {
    // Classic mode: shuffled round-robin draft of all 35 territories + equal starting troop pool
    const shuffled = shuffleArray(TERRITORY_IDS, seed);
    seed = shuffled.nextSeed;

    shuffled.result.forEach((tid, index) => {
      const owner = players[index % players.length];
      territories[tid].ownerId = owner.id;
      territories[tid].troops = 1;
    });

    const startingTroopPool = Math.max(18, 50 - players.length * 5);

    for (const player of players) {
      const owned = TERRITORY_IDS.filter((tid) => territories[tid].ownerId === player.id);
      const preferred = FACTIONS[player.factionId].capitalId;
      if (territories[preferred].ownerId === player.id) {
        player.capitalId = preferred;
      } else {
        const ownedHub = owned.find((tid) => TERRITORIES[tid].isMajorHub);
        player.capitalId = ownedHub ?? owned[0];
      }

      let remaining = Math.max(0, startingTroopPool - owned.length);
      while (remaining > 0 && owned.length > 0) {
        const pick = nextInt(seed, 0, owned.length - 1);
        seed = pick.nextSeed;
        territories[owned[pick.value]].troops += 1;
        remaining--;
      }
    }
  }

  // Faction building perks (Adirondack Rangers starts with a free Palisade in capital)
  for (const player of players) {
    if (player.factionId === 'adirondack_rangers') {
      const capState = territories[player.capitalId];
      if (!capState.buildings.includes('palisade')) {
        capState.buildings.push('palisade');
      }
    }
  }

  const state: GameState = {
    version: 1,
    seed,
    turn: 1,
    currentPlayerIndex: 0,
    phase: 'deploy',
    config,
    players,
    territories,
    lastCombat: null,
    pendingAdvance: null,
    pendingHotseatPlayerId: null,
    winner: null,
    lastEffect: null,
    log: [
      {
        id: 1,
        turn: 1,
        playerId: null,
        category: 'system',
        message: `Campaign begins in ${config.startMode === 'frontier' ? 'Frontier' : 'Classic'} mode.`,
      },
    ],
    nextLogId: 2,
  };

  // Compute Turn 1 reinforcements for the starting player & initial stats snapshots
  const firstPlayerIncome = calculatePlayerIncome(state, players[0].id);
  players[0].reinforcementsRemaining = firstPlayerIncome.troops;

  for (const player of players) {
    const owned = getPlayerTerritories(state, player.id);
    const totalTroops = owned.reduce((sum, tid) => sum + state.territories[tid].troops, 0);
    const inc = calculatePlayerIncome(state, player.id);
    player.statsHistory.push({
      turn: 1,
      territories: owned.length,
      troops: totalTroops,
      civicStars: inc.civicStars,
    });
  }

  const humanCount = players.filter((p) => !p.isAI).length;
  if (humanCount > 1 && !players[0].isAI) {
    state.pendingHotseatPlayerId = players[0].id;
  }

  return state;
}
