import { TechDefinition, TechId } from '../types/game';

export const TECHS: Record<TechId, TechDefinition> = {
  // Era I — Fort Orange & Colonial Crossroads
  fur_trade: {
    id: 'fur_trade',
    name: 'Fort Orange Fur Trade',
    era: 1,
    lane: 'infrastructure',
    cost: 10,
    summary: '+2 Gold/turn and unlocks Trading Post & Fort Orange Exchange Wonder.',
    unlocksBuildings: ['trading_post', 'wonder_fort_orange'],
  },
  militia_drills: {
    id: 'militia_drills',
    name: 'Saratoga Militia Drills',
    era: 1,
    lane: 'military',
    cost: 10,
    summary: 'Unlocks Palisade Fort & Militia Barracks for fortified borders.',
    unlocksBuildings: ['palisade', 'barracks'],
  },
  survey_charters: {
    id: 'survey_charters',
    name: 'Patroon Land Charters',
    era: 1,
    lane: 'civic',
    cost: 10,
    summary: '+2 Science/turn and unlocks Civic Landmarks for Civic Stars.',
    unlocksBuildings: ['civic_landmark'],
  },

  // Era II — Erie Canal & Collar City Industry (unlocks after 2 Era I techs)
  erie_canal: {
    id: 'erie_canal',
    name: 'Erie Canal Locks',
    era: 2,
    lane: 'infrastructure',
    cost: 20,
    summary: 'Negates river-crossing defense penalty & enables chained fortify across connected territories.',
    unlocksBuildings: ['canal_warehouse', 'wonder_erie_locks'],
  },
  watervliet_ordnance: {
    id: 'watervliet_ordnance',
    name: 'Watervliet Arsenal Ordnance',
    era: 2,
    lane: 'military',
    cost: 22,
    summary: '+1 Attacker top-die bonus in all battles & unlocks Bastion Arsenal.',
    unlocksBuildings: ['bastion'],
  },
  ge_electrification: {
    id: 'ge_electrification',
    name: 'Schenectady Electrification',
    era: 2,
    lane: 'infrastructure',
    cost: 20,
    summary: '+3 Industry/turn, -20% Gold cost on buildings & unlocks Armory Foundry.',
    unlocksBuildings: ['armory_foundry'],
  },
  saratoga_rail: {
    id: 'saratoga_rail',
    name: 'Saratoga & Hudson Rail',
    era: 2,
    lane: 'civic',
    cost: 20,
    summary: '+1 extra Fortify maneuver per turn & +2 Gold per Major Hub.',
  },

  // Era III — Empire State Plaza & Tech Valley (unlocks after 2 Era II techs)
  northway_logistics: {
    id: 'northway_logistics',
    name: 'I-87 Northway Logistics',
    era: 3,
    lane: 'military',
    cost: 34,
    summary: '+2 reinforcements/turn & lets Fortify jump directly between any owned Major Hubs.',
  },
  suny_research: {
    id: 'suny_research',
    name: 'SUNY & RPI Research Network',
    era: 3,
    lane: 'civic',
    cost: 34,
    summary: '+5 Science/turn & unlocks Tech Valley Campus.',
    unlocksBuildings: ['tech_campus'],
  },
  semiconductor_fab: {
    id: 'semiconductor_fab',
    name: 'Tech Valley Nanofabs',
    era: 3,
    lane: 'military',
    cost: 38,
    summary: '+4 Industry/turn, +1 Attack & +1 Defense top-die bonuses, unlocks Fab 8 Wonder.',
    unlocksBuildings: ['wonder_fab8'],
  },
  empire_state_compact: {
    id: 'empire_state_compact',
    name: 'Empire State Compact',
    era: 3,
    lane: 'civic',
    cost: 36,
    summary: '+6 Gold/turn, +2 Civic Stars immediately, unlocks Empire State Plaza Wonder.',
    unlocksBuildings: ['wonder_empire_plaza'],
  },
  regional_hegemony: {
    id: 'regional_hegemony',
    name: 'Capital Region Renaissance',
    era: 3,
    lane: 'civic',
    cost: 50,
    summary: 'Capstone: Hold your Capital for 1 full round to claim an Innovation Victory!',
  },
};

export const TECH_LIST: TechDefinition[] = Object.values(TECHS);
