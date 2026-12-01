import { BUILDINGS } from '../data/buildings';
import { REGION_LIST } from '../data/regions';
import { TECHS } from '../data/techs';
import { TERRITORIES, TERRITORY_LIST } from '../data/territories';
import {
  BuildingId,
  EraId,
  GameState,
  PlayerState,
  RegionId,
  Resources,
  TechId,
  TerritoryId,
} from '../types/game';

export interface IncomeBreakdown {
  gold: number;
  science: number;
  industry: number;
  troops: number;
  civicStars: number;
  controlledRegions: RegionId[];
  notes: string[];
}

export function getPlayerTerritories(state: GameState, playerId: string): TerritoryId[] {
  return TERRITORY_LIST.filter((t) => state.territories[t.id].ownerId === playerId).map((t) => t.id);
}

export function getControlledRegions(state: GameState, playerId: string): RegionId[] {
  return REGION_LIST.filter((r) =>
    r.territoryIds.every((tid) => state.territories[tid].ownerId === playerId)
  ).map((r) => r.id);
}

export function getPlayerEra(player: PlayerState): EraId {
  const era1Count = player.unlockedTechs.filter((id) => TECHS[id].era === 1).length;
  const era2Count = player.unlockedTechs.filter((id) => TECHS[id].era === 2).length;
  if (era2Count >= 2) return 3;
  if (era1Count >= 2) return 2;
  return 1;
}

export function isTechUnlockedForResearch(player: PlayerState, techId: TechId): boolean {
  if (player.unlockedTechs.includes(techId)) return false;
  const tech = TECHS[techId];
  const era = getPlayerEra(player);
  if (tech.era > era) return false;
  if (techId === 'regional_hegemony') {
    const otherEra3 = player.unlockedTechs.filter((id) => TECHS[id].era === 3 && id !== 'regional_hegemony').length;
    return otherEra3 >= 2;
  }
  return true;
}

export function getMaxBuildingSlots(territoryId: TerritoryId): number {
  return TERRITORIES[territoryId].isMajorHub ? 3 : 2;
}

export function isWonderAlreadyBuilt(state: GameState, buildingId: BuildingId): boolean {
  if (!BUILDINGS[buildingId].isWonder) return false;
  return TERRITORY_LIST.some((t) => state.territories[t.id].buildings.includes(buildingId));
}

export function playerHasWonder(state: GameState, playerId: string, buildingId: BuildingId): boolean {
  return TERRITORY_LIST.some(
    (t) => state.territories[t.id].ownerId === playerId && state.territories[t.id].buildings.includes(buildingId)
  );
}

export function calculatePlayerIncome(state: GameState, playerId: string): IncomeBreakdown {
  const player = state.players.find((p) => p.id === playerId);
  if (!player || player.eliminated) {
    return { gold: 0, science: 0, industry: 0, troops: 0, civicStars: 0, controlledRegions: [], notes: [] };
  }

  let gold = 0;
  let science = 0;
  let industry = 0;
  let buildingTroops = 0;
  let landmarkStars = 0;
  let majorHubs = 0;
  let riverPorts = 0;
  const notes: string[] = [];

  const owned = getPlayerTerritories(state, playerId);
  for (const tid of owned) {
    const def = TERRITORIES[tid];
    const tState = state.territories[tid];
    gold += def.baseYields.gold;
    science += def.baseYields.science;
    industry += def.baseYields.industry;
    if (def.isMajorHub) majorHubs++;
    if (def.terrain === 'river_port') riverPorts++;

    for (const bId of tState.buildings) {
      const b = BUILDINGS[bId];
      gold += b.yields.gold;
      science += b.yields.science;
      industry += b.yields.industry;
      buildingTroops += b.troopBonus;
      landmarkStars += b.civicStars;
    }
  }

  // Controlled regions
  const controlledRegions = getControlledRegions(state, playerId);
  let regionTroops = 0;
  for (const rId of controlledRegions) {
    const r = REGION_LIST.find((reg) => reg.id === rId)!;
    regionTroops += r.troopBonus;
    gold += r.goldBonus;
    science += r.scienceBonus;
    industry += r.industryBonus;
  }

  // Tech bonuses
  if (player.unlockedTechs.includes('fur_trade')) gold += 2;
  if (player.unlockedTechs.includes('survey_charters')) science += 2;
  if (player.unlockedTechs.includes('ge_electrification')) industry += 3;
  if (player.unlockedTechs.includes('saratoga_rail')) gold += majorHubs * 2;
  if (player.unlockedTechs.includes('suny_research')) science += 5;
  if (player.unlockedTechs.includes('semiconductor_fab')) industry += 4;
  if (player.unlockedTechs.includes('empire_state_compact')) gold += 6;

  // Faction bonuses
  if (player.factionId === 'collar_city') {
    industry += 2;
    notes.push('Collar City Foundry: +2 Industry');
  }
  if (player.factionId === 'hudson_artisans' && riverPorts > 0) {
    gold += riverPorts * 2;
    notes.push(`Hudson Artisans: +${riverPorts * 2} Gold (${riverPorts} River Ports)`);
  }
  if (player.factionId === 'patroons') {
    const bonus = Math.floor(gold * 0.2);
    gold += bonus;
    notes.push(`Patroons of Albany: +${bonus} Gold (+20%)`);
  }
  if (player.factionId === 'electric_valley') {
    const bonus = Math.ceil(science * 0.25);
    science += bonus;
    notes.push(`Electric Valley Guild: +${bonus} Science (+25%)`);
  }

  // Troops calculation (Risk baseline + Civ bonuses)
  const baseTerritoryTroops = owned.length === 0 ? 0 : Math.max(3, Math.floor(owned.length / 3));
  let techTroops = 0;
  if (player.unlockedTechs.includes('northway_logistics')) techTroops += 2;
  let factionTroops = 0;
  if (player.factionId === 'saratoga_turf') factionTroops += majorHubs;

  const totalTroops = baseTerritoryTroops + regionTroops + buildingTroops + techTroops + factionTroops;

  // Civic Stars calculation
  let civicStars = controlledRegions.length + landmarkStars + Math.floor(majorHubs / 2);
  if (player.unlockedTechs.includes('empire_state_compact')) civicStars += 2;

  return {
    gold,
    science,
    industry,
    troops: totalTroops,
    civicStars,
    controlledRegions,
    notes,
  };
}

export function getBuildingCost(state: GameState, playerId: string, buildingId: BuildingId): number {
  const player = state.players.find((p) => p.id === playerId);
  const b = BUILDINGS[buildingId];
  if (!player) return b.goldCost;

  const income = calculatePlayerIncome(state, playerId);
  const industryDiscount = Math.min(0.3, income.industry * 0.02);
  let multiplier = 1 - industryDiscount;

  if (player.factionId === 'collar_city') multiplier -= 0.2;
  if (player.unlockedTechs.includes('ge_electrification')) multiplier -= 0.2;

  multiplier = Math.max(0.4, multiplier);
  return Math.max(4, Math.round(b.goldCost * multiplier));
}

export function getLevyTroopCost(player: PlayerState): number {
  const era = getPlayerEra(player);
  if (era === 3 || player.unlockedTechs.includes('ge_electrification')) return 6;
  return 8;
}

export function canBuildInTerritory(
  state: GameState,
  playerId: string,
  territoryId: TerritoryId,
  buildingId: BuildingId
): { ok: boolean; reason?: string; cost: number } {
  const player = state.players.find((p) => p.id === playerId);
  const tState = state.territories[territoryId];
  const bDef = BUILDINGS[buildingId];
  const cost = getBuildingCost(state, playerId, buildingId);

  if (!player || player.eliminated) return { ok: false, reason: 'Invalid player', cost };
  if (tState.ownerId !== playerId) return { ok: false, reason: 'You do not own this territory', cost };
  if (bDef.requiredTech && !player.unlockedTechs.includes(bDef.requiredTech)) {
    return { ok: false, reason: `Requires ${TECHS[bDef.requiredTech].name}`, cost };
  }
  if (tState.buildings.includes(buildingId)) {
    return { ok: false, reason: 'Already built here', cost };
  }
  if (bDef.isWonder && isWonderAlreadyBuilt(state, buildingId)) {
    return { ok: false, reason: 'Wonder already constructed elsewhere', cost };
  }

  const replacesIdx = bDef.replaces ? tState.buildings.indexOf(bDef.replaces) : -1;
  const maxSlots = getMaxBuildingSlots(territoryId);
  if (replacesIdx === -1 && tState.buildings.length >= maxSlots) {
    return { ok: false, reason: `No free building slots (${maxSlots} max)`, cost };
  }
  if (player.resources.gold < cost) {
    return { ok: false, reason: `Need ${cost} Gold`, cost };
  }

  return { ok: true, cost };
}

export function addResources(a: Resources, b: Resources): Resources {
  return {
    gold: a.gold + b.gold,
    science: a.science + b.science,
    industry: a.industry + b.industry,
  };
}
