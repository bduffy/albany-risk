export type CountyId =
  | 'albany'
  | 'rensselaer'
  | 'schenectady'
  | 'saratoga'
  | 'warren'
  | 'washington'
  | 'fulton'
  | 'montgomery'
  | 'schoharie'
  | 'greene'
  | 'columbia';

export type RegionId =
  | 'confluence'
  | 'rensselaer'
  | 'mohawk'
  | 'saratoga'
  | 'upper_hudson'
  | 'valleys'
  | 'lower_hudson';

export type TerritoryId =
  // Confluence Core (Albany)
  | 'albany'
  | 'cohoes_watervliet'
  | 'colonie'
  | 'bethlehem'
  | 'helderbergs'
  // Collar & Rensselaer Uplands
  | 'troy'
  | 'east_greenbush'
  | 'schodack'
  | 'hoosick'
  | 'rensselaer_plateau'
  // Electric Valley & Mohawk (Schenectady & Montgomery)
  | 'schenectady'
  | 'glenville_scotia'
  | 'duanesburg'
  | 'amsterdam'
  | 'canajoharie'
  // Saratoga & The Northway
  | 'saratoga_springs'
  | 'clifton_park'
  | 'ballston_malta'
  | 'schuylerville'
  | 'corinth_galway'
  // Upper Hudson & Lake George (Warren & Washington)
  | 'glens_falls'
  | 'lake_george'
  | 'warrensburg'
  | 'fort_edward'
  | 'cambridge_greenwich'
  // Fulton & Schoharie Valleys
  | 'gloversville'
  | 'sacandaga'
  | 'cobleskill'
  | 'middleburgh'
  | 'sharon_springs'
  // Lower Hudson & Catskills (Columbia & Greene)
  | 'hudson'
  | 'kinderhook'
  | 'copake_hillsdale'
  | 'catskill'
  | 'windham_hunter';

export type TerrainType =
  | 'urban_hub'
  | 'river_port'
  | 'canal_corridor'
  | 'farmland'
  | 'highland';

export type FactionId =
  | 'patroons'
  | 'collar_city'
  | 'electric_valley'
  | 'saratoga_turf'
  | 'adirondack_rangers'
  | 'hudson_artisans';

export type TechId =
  // Era I
  | 'fur_trade'
  | 'militia_drills'
  | 'survey_charters'
  // Era II
  | 'erie_canal'
  | 'watervliet_ordnance'
  | 'ge_electrification'
  | 'saratoga_rail'
  // Era III
  | 'northway_logistics'
  | 'suny_research'
  | 'semiconductor_fab'
  | 'empire_state_compact'
  | 'regional_hegemony';

export type BuildingId =
  | 'palisade'
  | 'bastion'
  | 'trading_post'
  | 'canal_warehouse'
  | 'tech_campus'
  | 'barracks'
  | 'armory_foundry'
  | 'civic_landmark'
  | 'wonder_fort_orange'
  | 'wonder_erie_locks'
  | 'wonder_empire_plaza'
  | 'wonder_fab8';

export type CardId =
  | 'stewarts_coffee'
  | 'noreaster_squall'
  | 'state_budget_windfall'
  | 'erie_canal_rebate'
  | 'collar_steel_surge'
  | 'northway_express'
  | 'rpi_suny_symposium'
  | 'saratoga_jackpot'
  | 'militia_muster'
  | 'hudson_harvest';

export type EraId = 1 | 2 | 3;
export type PhaseId = 'deploy' | 'campaign' | 'fortify';
export type StartMode = 'frontier' | 'classic';
export type VictoryType = 'domination' | 'elimination' | 'science' | 'civic';
export type AIDifficulty = 'easy' | 'normal' | 'hard';
export type AIPersonality = 'expansionist' | 'builder' | 'scientist' | 'fortress';
export type MapOverlayMode = 'political' | 'regions' | 'terrain' | 'corridors';
export type AISpeed = 'normal' | 'fast' | 'instant';

export interface Resources {
  gold: number;
  science: number;
  industry: number;
}

export interface RegionDefinition {
  id: RegionId;
  name: string;
  subtitle: string;
  color: string;
  troopBonus: number;
  goldBonus: number;
  scienceBonus: number;
  industryBonus: number;
  territoryIds: TerritoryId[];
}

export interface TerritoryDefinition {
  id: TerritoryId;
  name: string;
  shortName: string;
  county: CountyId;
  regionId: RegionId;
  hudsonSide: 'west' | 'east';
  lat: number;
  lon: number;
  terrain: TerrainType;
  isMajorHub: boolean;
  baseYields: Resources;
  neighbors: TerritoryId[];
  riverCrossings: TerritoryId[];
  description: string;
}

export interface FactionDefinition {
  id: FactionId;
  name: string;
  motto: string;
  capitalId: TerritoryId;
  color: string;
  lightFill: string;
  darkBadge: string;
  textOnBadge: string;
  perks: string[];
  defaultPersonality: AIPersonality;
}

export interface TechDefinition {
  id: TechId;
  name: string;
  era: EraId;
  lane: 'military' | 'infrastructure' | 'civic';
  cost: number;
  summary: string;
  unlocksBuildings?: BuildingId[];
}

export interface BuildingDefinition {
  id: BuildingId;
  name: string;
  era: EraId;
  isWonder: boolean;
  requiredTech?: TechId;
  goldCost: number;
  summary: string;
  yields: Resources;
  troopBonus: number;
  defenseBonus: number;
  civicStars: number;
  replaces?: BuildingId;
}

export interface CardDefinition {
  id: CardId;
  name: string;
  category: 'civic' | 'military' | 'economy';
  description: string;
  needsTargetTerritory: boolean;
}

export interface TerritoryState {
  id: TerritoryId;
  ownerId: string | null;
  troops: number;
  buildings: BuildingId[];
  shieldBonus: number;
}

export interface PlayerStatsPoint {
  turn: number;
  territories: number;
  troops: number;
  civicStars: number;
}

export interface PlayerState {
  id: string;
  name: string;
  factionId: FactionId;
  isAI: boolean;
  aiDifficulty: AIDifficulty;
  aiPersonality: AIPersonality;
  eliminated: boolean;
  capitalId: TerritoryId;
  resources: Resources;
  reinforcementsRemaining: number;
  fortifiesRemaining: number;
  unlockedTechs: TechId[];
  activeTechId: TechId | null;
  techProgress: number;
  cards: CardId[];
  conqueredThisTurn: boolean;
  scienceCountdown: number | null;
  statsHistory: PlayerStatsPoint[];
}

export interface CombatModifier {
  label: string;
  value: number;
}

export interface CombatPreview {
  fromId: TerritoryId;
  toId: TerritoryId;
  attackerTroops: number;
  defenderTroops: number;
  isRiverCrossing: boolean;
  attackerModifiers: CombatModifier[];
  defenderModifiers: CombatModifier[];
  attackerTopDieBonus: number;
  defenderTopDieBonus: number;
  estimatedWinChance: number;
}

export interface CombatRollResult {
  fromId: TerritoryId;
  toId: TerritoryId;
  attackerDice: number[];
  defenderDice: number[];
  attackerEffectiveDice: number[];
  defenderEffectiveDice: number[];
  attackerLosses: number;
  defenderLosses: number;
  captured: boolean;
  roundsFought: number;
}

export interface PendingAdvance {
  fromId: TerritoryId;
  toId: TerritoryId;
  minTroops: number;
  maxTroops: number;
}

export interface LastMapEffect {
  type: 'deploy' | 'attack' | 'capture' | 'fortify' | 'build' | 'card';
  fromId?: TerritoryId;
  toId: TerritoryId;
  playerId: string;
  summary: string;
  timestamp: number;
}

export interface TurnLogEntry {
  id: number;
  turn: number;
  playerId: string | null;
  category: 'system' | 'combat' | 'economy' | 'tech' | 'card' | 'victory';
  message: string;
}

export interface GameConfigPlayer {
  name: string;
  factionId: FactionId;
  isAI: boolean;
  aiDifficulty: AIDifficulty;
}

export interface GameConfig {
  players: GameConfigPlayer[];
  startMode: StartMode;
  dominationPercent: number;
  enableCivVictories: boolean;
  seed?: number;
}

export interface GameState {
  version: 1;
  seed: number;
  turn: number;
  currentPlayerIndex: number;
  phase: PhaseId;
  config: GameConfig;
  players: PlayerState[];
  territories: Record<TerritoryId, TerritoryState>;
  lastCombat: CombatRollResult | null;
  pendingAdvance: PendingAdvance | null;
  pendingHotseatPlayerId: string | null;
  winner: {
    playerId: string;
    type: VictoryType;
    turn: number;
  } | null;
  lastEffect: LastMapEffect | null;
  log: TurnLogEntry[];
  nextLogId: number;
}

export type GameAction =
  | { type: 'DEPLOY_TROOPS'; territoryId: TerritoryId; count: number }
  | { type: 'LEVY_TROOP'; territoryId: TerritoryId }
  | { type: 'BUILD_IMPROVEMENT'; territoryId: TerritoryId; buildingId: BuildingId }
  | { type: 'SELECT_TECH'; techId: TechId }
  | { type: 'PLAY_CARD'; cardIndex: number; targetTerritoryId?: TerritoryId }
  | { type: 'ATTACK_ONCE'; fromId: TerritoryId; toId: TerritoryId }
  | { type: 'BLITZ_ATTACK'; fromId: TerritoryId; toId: TerritoryId; minRemaining?: number }
  | { type: 'ADVANCE_TROOPS'; count: number }
  | { type: 'FORTIFY_TROOPS'; fromId: TerritoryId; toId: TerritoryId; count: number }
  | { type: 'NEXT_PHASE' }
  | { type: 'END_TURN' }
  | { type: 'DISMISS_HOTSEAT' }
  | { type: 'CLEAR_COMBAT' };
