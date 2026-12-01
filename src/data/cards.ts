import { CardDefinition, CardId } from '../types/game';

export const CARDS: Record<CardId, CardDefinition> = {
  stewarts_coffee: {
    id: 'stewarts_coffee',
    name: "Stewart's Coffee Run",
    category: 'military',
    description: 'Deploy +3 fresh troops immediately onto any territory you control.',
    needsTargetTerritory: true,
  },
  noreaster_squall: {
    id: 'noreaster_squall',
    name: "Nor'easter Squall",
    category: 'military',
    description: 'Target owned territory gains +2 Defender combat bonus until your next turn.',
    needsTargetTerritory: true,
  },
  state_budget_windfall: {
    id: 'state_budget_windfall',
    name: 'State Budget Windfall',
    category: 'economy',
    description: 'Add +14 Gold directly to your treasury.',
    needsTargetTerritory: false,
  },
  erie_canal_rebate: {
    id: 'erie_canal_rebate',
    name: 'Erie Canal Toll Rebate',
    category: 'economy',
    description: 'Gain +8 Gold and +6 Science toward your active research.',
    needsTargetTerritory: false,
  },
  collar_steel_surge: {
    id: 'collar_steel_surge',
    name: 'Collar City Steel Surge',
    category: 'military',
    description: 'Gain +8 Industry and fortify target owned territory with +2 troops.',
    needsTargetTerritory: true,
  },
  northway_express: {
    id: 'northway_express',
    name: 'Northway Express',
    category: 'military',
    description: 'Gain +1 extra Fortify maneuver this turn.',
    needsTargetTerritory: false,
  },
  rpi_suny_symposium: {
    id: 'rpi_suny_symposium',
    name: 'RPI & SUNY Symposium',
    category: 'civic',
    description: 'Apply +12 Science immediately to your active technology.',
    needsTargetTerritory: false,
  },
  saratoga_jackpot: {
    id: 'saratoga_jackpot',
    name: 'Saratoga Track Jackpot',
    category: 'economy',
    description: 'Receive +18 Gold from high-stakes summer racing purses.',
    needsTargetTerritory: false,
  },
  militia_muster: {
    id: 'militia_muster',
    name: 'Local Militia Muster',
    category: 'military',
    description: 'Reinforce up to 4 of your border territories with +1 troop each.',
    needsTargetTerritory: false,
  },
  hudson_harvest: {
    id: 'hudson_harvest',
    name: 'Hudson Valley Harvest',
    category: 'civic',
    description: 'Gain +6 Gold and add +2 troops to your Capital.',
    needsTargetTerritory: false,
  },
};

export const CARD_LIST: CardDefinition[] = Object.values(CARDS);
export const CARD_IDS: CardId[] = Object.keys(CARDS) as CardId[];
