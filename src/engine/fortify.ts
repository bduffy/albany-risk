import { TERRITORIES } from '../data/territories';
import { GameState, TerritoryId } from '../types/game';

/**
 * Returns all owned territories reachable for fortification from `fromId`:
 * - Era I (without erie_canal): adjacent owned territories only.
 * - With `erie_canal`: full BFS across connected owned territories.
 * - With `northway_logistics`: also connects any two owned Major Hubs.
 */
export function getReachableFortifyTargets(
  state: GameState,
  playerId: string,
  fromId: TerritoryId
): TerritoryId[] {
  const player = state.players.find((p) => p.id === playerId);
  const startState = state.territories[fromId];
  if (!player || startState.ownerId !== playerId || startState.troops <= 1) {
    return [];
  }

  const hasChainedFortify = player.unlockedTechs.includes('erie_canal');
  const hasHubExpress = player.unlockedTechs.includes('northway_logistics');

  if (!hasChainedFortify) {
    const results = new Set<TerritoryId>();
    for (const n of TERRITORIES[fromId].neighbors) {
      if (state.territories[n].ownerId === playerId) {
        results.add(n);
      }
    }
    if (hasHubExpress && TERRITORIES[fromId].isMajorHub) {
      for (const tid of Object.keys(TERRITORIES) as TerritoryId[]) {
        if (tid !== fromId && TERRITORIES[tid].isMajorHub && state.territories[tid].ownerId === playerId) {
          results.add(tid);
        }
      }
    }
    return Array.from(results);
  }

  // BFS across owned territories (and across owned Major Hubs if northway_logistics is unlocked)
  const visited = new Set<TerritoryId>([fromId]);
  const queue: TerritoryId[] = [fromId];
  const ownedMajorHubs = hasHubExpress
    ? (Object.keys(TERRITORIES) as TerritoryId[]).filter(
        (tid) => TERRITORIES[tid].isMajorHub && state.territories[tid].ownerId === playerId
      )
    : [];

  while (queue.length > 0) {
    const curr = queue.shift()!;
    for (const neighbor of TERRITORIES[curr].neighbors) {
      if (!visited.has(neighbor) && state.territories[neighbor].ownerId === playerId) {
        visited.add(neighbor);
        queue.push(neighbor);
      }
    }
    if (hasHubExpress && TERRITORIES[curr].isMajorHub) {
      for (const hubId of ownedMajorHubs) {
        if (!visited.has(hubId)) {
          visited.add(hubId);
          queue.push(hubId);
        }
      }
    }
  }

  visited.delete(fromId);
  return Array.from(visited);
}
