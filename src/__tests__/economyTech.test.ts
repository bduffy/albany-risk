import { describe, expect, it } from 'vitest';
import { REGIONS } from '../data/regions';
import { TERRITORY_IDS } from '../data/territories';
import {
  calculatePlayerIncome,
  canBuildInTerritory,
  getBuildingCost,
  getControlledRegions,
  getLevyTroopCost,
  getMaxBuildingSlots,
  getPlayerEra,
  isTechUnlockedForResearch,
  isWonderAlreadyBuilt,
  playerHasWonder,
} from '../engine/economy';
import { getReachableFortifyTargets } from '../engine/fortify';
import { checkVictory, CIVIC_STAR_GOAL, getDominationTargetCount } from '../engine/victory';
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
    resources: { gold: 100, science: 0, industry: 0 },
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

function makeBaseState(overrides: Partial<GameState> = {}): GameState {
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

  const p1 = makePlayer('p1', 'patroons', 'albany');
  const p2 = makePlayer('p2', 'collar_city', 'troy');

  return {
    version: 1,
    seed: 12345,
    turn: 1,
    currentPlayerIndex: 0,
    phase: 'deploy',
    config: {
      players: [
        { name: 'P1', factionId: 'patroons', isAI: false, aiDifficulty: 'normal' },
        { name: 'P2', factionId: 'collar_city', isAI: false, aiDifficulty: 'normal' },
      ],
      startMode: 'frontier',
      dominationPercent: 70,
      enableCivVictories: true,
      seed: 12345,
    },
    players: [p1, p2],
    territories,
    lastCombat: null,
    pendingAdvance: null,
    pendingHotseatPlayerId: null,
    winner: null,
    lastEffect: null,
    log: [],
    nextLogId: 1,
    ...overrides,
  };
}

describe('Economy, Buildings, Techs & Victory', () => {
  it('calculates territory yields, building bonuses, and faction bonuses accurately', () => {
    const state = makeBaseState();
    // p1 is patroons (+20% Gold), owns albany (4G, 2S, 1I, major hub) + trading_post (+3G)
    state.territories.albany.ownerId = 'p1';
    state.territories.albany.buildings = ['trading_post'];

    const p1Income = calculatePlayerIncome(state, 'p1');
    // Raw gold = 4 + 3 = 7, +20% floor(7 * 0.2) = 1 -> 8
    expect(p1Income.gold).toBe(8);
    expect(p1Income.science).toBe(2);
    expect(p1Income.industry).toBe(1);
    expect(p1Income.troops).toBe(3); // min 3 for <9 territories

    // p2 is collar_city (+2 Industry), owns troy (2G, 3S, 3I)
    state.territories.troy.ownerId = 'p2';
    const p2Income = calculatePlayerIncome(state, 'p2');
    expect(p2Income.gold).toBe(2);
    expect(p2Income.science).toBe(3);
    expect(p2Income.industry).toBe(5); // 3 + 2 faction bonus

    // Test electric_valley (+25% ceil science) & hudson_artisans (+2 Gold / river_port) & saratoga_turf (+1 troop / major hub)
    state.players.push(
      makePlayer('p3', 'electric_valley', 'schenectady'),
      makePlayer('p4', 'hudson_artisans', 'hudson'),
      makePlayer('p5', 'saratoga_turf', 'saratoga_springs')
    );
    state.territories.schenectady.ownerId = 'p3'; // 4S -> +ceil(4*0.25)=1 -> 5S
    state.territories.bethlehem.ownerId = 'p4'; // river_port, 2G
    state.territories.catskill.ownerId = 'p4'; // river_port, 2G
    state.territories.saratoga_springs.ownerId = 'p5'; // major hub
    state.territories.glens_falls.ownerId = 'p5'; // major hub

    expect(calculatePlayerIncome(state, 'p3').science).toBe(5);
    expect(calculatePlayerIncome(state, 'p4').gold).toBe(8); // 2 + 2 + 2*2
    expect(calculatePlayerIncome(state, 'p5').troops).toBe(5); // 3 base + 2 major hubs
  });

  it('grants full region bonuses and civic stars when all 5 territories of a region are controlled', () => {
    const state = makeBaseState();
    // Give p2 (collar_city) all of rensselaer region
    for (const tid of REGIONS.rensselaer.territoryIds) {
      state.territories[tid].ownerId = 'p2';
    }

    const controlled = getControlledRegions(state, 'p2');
    expect(controlled).toEqual(['rensselaer']);

    const income = calculatePlayerIncome(state, 'p2');
    // Base yields sum for rensselaer: troy(2,3,3)+eg(2,1,2)+schodack(2,0,2)+hoosick(2,0,1)+plateau(1,0,2) = (9G, 4S, 10I)
    // Region bonus: +3 troops, +0G, +0S, +2I
    // Faction (collar_city): +2I
    expect(income.gold).toBe(9);
    expect(income.science).toBe(4);
    expect(income.industry).toBe(14);
    // Troops: max(3, floor(5/3)=1) = 3 + 3 region = 6
    expect(income.troops).toBe(6);
    // Civic stars: 1 controlled region + floor(1 major hub / 2) = 1
    expect(income.civicStars).toBe(1);

    // Losing 1 territory loses the region bonus
    state.territories.hoosick.ownerId = null;
    expect(getControlledRegions(state, 'p2')).toEqual([]);
    expect(calculatePlayerIncome(state, 'p2').troops).toBe(3);
  });

  it('enforces building slot limits, upgrade replacements, tech prerequisites, and Wonder uniqueness', () => {
    const state = makeBaseState();
    state.territories.albany.ownerId = 'p1'; // major hub -> 3 slots
    state.territories.colonie.ownerId = 'p1'; // non-hub -> 2 slots
    state.territories.troy.ownerId = 'p2'; // major hub -> 3 slots

    expect(getMaxBuildingSlots('albany')).toBe(3);
    expect(getMaxBuildingSlots('colonie')).toBe(2);

    // Tech prerequisite check
    const noTech = canBuildInTerritory(state, 'p1', 'colonie', 'trading_post');
    expect(noTech.ok).toBe(false);

    state.players[0].unlockedTechs = ['fur_trade', 'militia_drills', 'watervliet_ordnance'];
    state.players[1].unlockedTechs = ['fur_trade'];

    // Fill colonie's 2 slots
    state.territories.colonie.buildings = ['palisade', 'trading_post'];
    expect(canBuildInTerritory(state, 'p1', 'colonie', 'barracks').ok).toBe(false);

    // Upgrade replacement (bastion replaces palisade) succeeds even with 2/2 slots full
    expect(canBuildInTerritory(state, 'p1', 'colonie', 'bastion').ok).toBe(true);

    // Duplicate building rejected
    expect(canBuildInTerritory(state, 'p1', 'colonie', 'trading_post').ok).toBe(false);

    // Wonder uniqueness across map
    expect(isWonderAlreadyBuilt(state, 'wonder_fort_orange')).toBe(false);
    expect(canBuildInTerritory(state, 'p1', 'albany', 'wonder_fort_orange').ok).toBe(true);
    state.territories.albany.buildings.push('wonder_fort_orange');

    expect(isWonderAlreadyBuilt(state, 'wonder_fort_orange')).toBe(true);
    expect(playerHasWonder(state, 'p1', 'wonder_fort_orange')).toBe(true);
    expect(playerHasWonder(state, 'p2', 'wonder_fort_orange')).toBe(false);
    expect(canBuildInTerritory(state, 'p1', 'colonie', 'wonder_fort_orange').ok).toBe(false);
    expect(canBuildInTerritory(state, 'p2', 'troy', 'wonder_fort_orange').ok).toBe(false);

    // Insufficient gold rejected
    state.players[0].resources.gold = 1;
    expect(canBuildInTerritory(state, 'p1', 'albany', 'barracks').ok).toBe(false);
  });

  it('computes building cost discounts and levy troop costs properly', () => {
    const state = makeBaseState();
    state.territories.troy.ownerId = 'p2';
    // collar_city gets -20% + industry discount
    const troyPalisadeCost = getBuildingCost(state, 'p2', 'palisade');
    expect(troyPalisadeCost).toBeLessThan(12);
    expect(troyPalisadeCost).toBeGreaterThanOrEqual(4);

    expect(getLevyTroopCost(state.players[0])).toBe(8);
    state.players[0].unlockedTechs = ['fur_trade', 'militia_drills', 'ge_electrification'];
    expect(getLevyTroopCost(state.players[0])).toBe(6);
  });

  it('enforces Era unlocks and regional_hegemony capstone prerequisites', () => {
    const player = makePlayer('p1', 'electric_valley', 'schenectady');
    expect(getPlayerEra(player)).toBe(1);
    expect(isTechUnlockedForResearch(player, 'fur_trade')).toBe(true);
    expect(isTechUnlockedForResearch(player, 'erie_canal')).toBe(false);
    expect(isTechUnlockedForResearch(player, 'suny_research')).toBe(false);

    // 1 Era I tech -> still Era 1
    player.unlockedTechs = ['fur_trade'];
    expect(getPlayerEra(player)).toBe(1);
    expect(isTechUnlockedForResearch(player, 'fur_trade')).toBe(false);
    expect(isTechUnlockedForResearch(player, 'erie_canal')).toBe(false);

    // 2 Era I techs -> Era 2
    player.unlockedTechs = ['fur_trade', 'militia_drills'];
    expect(getPlayerEra(player)).toBe(2);
    expect(isTechUnlockedForResearch(player, 'erie_canal')).toBe(true);
    expect(isTechUnlockedForResearch(player, 'suny_research')).toBe(false);

    // 2 Era II techs -> Era 3, but regional_hegemony requires 2 other Era 3 techs
    player.unlockedTechs = ['fur_trade', 'militia_drills', 'erie_canal', 'ge_electrification'];
    expect(getPlayerEra(player)).toBe(3);
    expect(isTechUnlockedForResearch(player, 'suny_research')).toBe(true);
    expect(isTechUnlockedForResearch(player, 'regional_hegemony')).toBe(false);

    player.unlockedTechs.push('suny_research', 'empire_state_compact');
    expect(isTechUnlockedForResearch(player, 'regional_hegemony')).toBe(true);
  });

  it('accumulates Civic Stars from regions, buildings, wonders, major hubs, and Empire State Compact', () => {
    const state = makeBaseState();
    for (const tid of REGIONS.confluence.territoryIds) {
      state.territories[tid].ownerId = 'p1';
    }
    for (const tid of REGIONS.saratoga.territoryIds) {
      state.territories[tid].ownerId = 'p1';
    }
    // 2 controlled regions (+2), 2 major hubs (albany, saratoga_springs => +1),
    // wonder_empire_plaza (+3), wonder_fab8 (+2), civic_landmark x2 (+2), empire_state_compact (+2) = 12
    state.territories.albany.buildings = ['wonder_empire_plaza', 'civic_landmark'];
    state.territories.saratoga_springs.buildings = ['wonder_fab8', 'civic_landmark'];
    state.players[0].unlockedTechs = ['empire_state_compact'];

    const income = calculatePlayerIncome(state, 'p1');
    expect(income.civicStars).toBe(12);
    expect(income.civicStars).toBeGreaterThanOrEqual(CIVIC_STAR_GOAL);
  });

  it('detects Elimination, Domination, Science, and Civic victories accurately', () => {
    // 1. Elimination (only 1 non-eliminated player)
    const elimState = makeBaseState();
    elimState.players[1].eliminated = true;
    expect(checkVictory(elimState)).toEqual({
      playerId: 'p1',
      type: 'elimination',
      turn: 1,
    });

    // 2. Domination (70% of 35 = ceil(24.5) = 25)
    const domState = makeBaseState();
    expect(getDominationTargetCount(domState)).toBe(25);
    for (let i = 0; i < 24; i++) {
      domState.territories[TERRITORY_IDS[i]].ownerId = 'p1';
    }
    domState.territories[TERRITORY_IDS[34]].ownerId = 'p2';
    expect(checkVictory(domState)).toBeNull();
    domState.territories[TERRITORY_IDS[24]].ownerId = 'p1';
    expect(checkVictory(domState)).toEqual({
      playerId: 'p1',
      type: 'domination',
      turn: 1,
    });

    // 100% domination reports 'elimination'
    domState.config.dominationPercent = 100;
    expect(getDominationTargetCount(domState)).toBe(35);
    expect(checkVictory(domState)).toBeNull();
    for (const tid of TERRITORY_IDS) {
      domState.territories[tid].ownerId = 'p1';
    }
    expect(checkVictory(domState)).toEqual({
      playerId: 'p1',
      type: 'elimination',
      turn: 1,
    });

    // 3. Science victory (requires countdown <= 0 AND holding capital AND enableCivVictories)
    const sciState = makeBaseState();
    sciState.territories.albany.ownerId = 'p2'; // capital lost
    sciState.territories.troy.ownerId = 'p2';
    sciState.players[0].scienceCountdown = 0;
    expect(checkVictory(sciState)).toBeNull();

    sciState.territories.albany.ownerId = 'p1'; // capital held
    expect(checkVictory(sciState)).toEqual({
      playerId: 'p1',
      type: 'science',
      turn: 1,
    });

    sciState.config.enableCivVictories = false;
    expect(checkVictory(sciState)).toBeNull();

    // 4. Civic victory (>= 12 Civic Stars when enableCivVictories is true)
    const civState = makeBaseState();
    for (const tid of REGIONS.confluence.territoryIds) {
      civState.territories[tid].ownerId = 'p1';
    }
    for (const tid of REGIONS.saratoga.territoryIds) {
      civState.territories[tid].ownerId = 'p1';
    }
    civState.territories.albany.buildings = ['wonder_empire_plaza', 'civic_landmark'];
    civState.territories.saratoga_springs.buildings = ['wonder_fab8', 'civic_landmark'];
    civState.players[0].unlockedTechs = ['empire_state_compact'];
    expect(checkVictory(civState)).toEqual({
      playerId: 'p1',
      type: 'civic',
      turn: 1,
    });

    civState.config.enableCivVictories = false;
    expect(checkVictory(civState)).toBeNull();
  });

  it('computes fortify reachability across adjacent, erie_canal chains, and northway_logistics hubs', () => {
    const state = makeBaseState();
    state.territories.albany.ownerId = 'p1';
    state.territories.albany.troops = 5;
    state.territories.colonie.ownerId = 'p1';
    state.territories.schenectady.ownerId = 'p1';
    state.territories.troy.ownerId = 'p1'; // major hub, not adjacent to albany

    // Era 1: adjacent only (colonie)
    expect(getReachableFortifyTargets(state, 'p1', 'albany')).toEqual(['colonie']);

    // With erie_canal: BFS reaches schenectady through colonie
    state.players[0].unlockedTechs = ['erie_canal'];
    const chained = getReachableFortifyTargets(state, 'p1', 'albany');
    expect(chained.sort()).toEqual(['colonie', 'schenectady']);

    // With northway_logistics: major hub albany also reaches major hub troy
    state.players[0].unlockedTechs = ['erie_canal', 'northway_logistics'];
    const withHubs = getReachableFortifyTargets(state, 'p1', 'albany');
    expect(withHubs.sort()).toEqual(['colonie', 'schenectady', 'troy']);
  });
});
