import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createInitialGameState } from '../engine/setup';
import {
  clearSavedGame,
  exportSaveJson,
  importSaveJson,
  loadGame,
  SAVE_STORAGE_KEY,
  saveGame,
} from '../storage/persistence';
import { GameConfig } from '../types/game';

function createMemoryStorage(): Storage {
  const store = new Map<string, string>();
  return {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.has(key) ? store.get(key)! : null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, value);
    },
  };
}

const SAMPLE_CONFIG: GameConfig = {
  players: [
    { name: 'Albany', factionId: 'patroons', isAI: false, aiDifficulty: 'normal' },
    { name: 'Troy', factionId: 'collar_city', isAI: true, aiDifficulty: 'normal' },
    { name: 'Schenectady', factionId: 'electric_valley', isAI: true, aiDifficulty: 'hard' },
  ],
  startMode: 'frontier',
  dominationPercent: 70,
  enableCivVictories: true,
  seed: 555,
};

describe('GameState Persistence & Validation', () => {
  const originalStorage = globalThis.localStorage;

  beforeEach(() => {
    Object.defineProperty(globalThis, 'localStorage', {
      value: createMemoryStorage(),
      configurable: true,
      writable: true,
    });
  });

  afterEach(() => {
    if (originalStorage === undefined) {
      delete (globalThis as { localStorage?: Storage }).localStorage;
    } else {
      Object.defineProperty(globalThis, 'localStorage', {
        value: originalStorage,
        configurable: true,
        writable: true,
      });
    }
  });

  it('round-trips a full GameState cleanly through exportSaveJson and importSaveJson', () => {
    const state = createInitialGameState(SAMPLE_CONFIG);
    const json = exportSaveJson(state);
    const parsed = importSaveJson(json);

    expect(parsed).not.toBeNull();
    expect(parsed).toEqual(state);
  });

  it('saves, loads, and clears GameState in localStorage under SAVE_STORAGE_KEY', () => {
    const state = createInitialGameState(SAMPLE_CONFIG);
    expect(loadGame()).toBeNull();

    saveGame(state);
    expect(globalThis.localStorage.getItem(SAVE_STORAGE_KEY)).toBeTruthy();

    const loaded = loadGame();
    expect(loaded).toEqual(state);

    clearSavedGame();
    expect(loadGame()).toBeNull();
  });

  it('rejects malformed JSON and invalid GameState payloads', () => {
    expect(importSaveJson('')).toBeNull();
    expect(importSaveJson('{not-valid-json')).toBeNull();
    expect(importSaveJson('null')).toBeNull();
    expect(importSaveJson('"hello"')).toBeNull();
    expect(importSaveJson('[]')).toBeNull();
    expect(importSaveJson(JSON.stringify({ version: 2, players: [], territories: {} }))).toBeNull();
    expect(importSaveJson(JSON.stringify({ version: 1, players: 'bad' }))).toBeNull();

    const valid = createInitialGameState(SAMPLE_CONFIG);
    const missingTerritories = { ...valid, territories: { albany: valid.territories.albany } };
    expect(importSaveJson(JSON.stringify(missingTerritories))).toBeNull();

    const emptyPlayers = { ...valid, players: [] };
    expect(importSaveJson(JSON.stringify(emptyPlayers))).toBeNull();

    // Corrupt data in localStorage should safely return null
    globalThis.localStorage.setItem(SAVE_STORAGE_KEY, '{corrupt');
    expect(loadGame()).toBeNull();
  });
});
