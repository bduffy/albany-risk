import { TERRITORY_IDS } from '../data/territories';
import { GameState } from '../types/game';

export const SAVE_STORAGE_KEY = 'albany_risk_save_v1';

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isFiniteNonNegNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0;
}

function isValidGameState(data: unknown): data is GameState {
  if (!isPlainObject(data)) return false;
  if (data.version !== 1) return false;
  if (typeof data.seed !== 'number' || !Number.isFinite(data.seed)) return false;
  if (typeof data.turn !== 'number' || !Number.isInteger(data.turn) || data.turn < 1) {
    return false;
  }
  if (
    data.phase !== 'deploy' &&
    data.phase !== 'campaign' &&
    data.phase !== 'fortify'
  ) {
    return false;
  }

  if (!isPlainObject(data.config) || !Array.isArray(data.config.players)) {
    return false;
  }
  if (!Array.isArray(data.players) || data.players.length < 2 || data.players.length > 6) {
    return false;
  }
  if (
    typeof data.currentPlayerIndex !== 'number' ||
    !Number.isInteger(data.currentPlayerIndex) ||
    data.currentPlayerIndex < 0 ||
    data.currentPlayerIndex >= data.players.length
  ) {
    return false;
  }

  for (const player of data.players) {
    if (!isPlainObject(player)) return false;
    if (typeof player.id !== 'string' || typeof player.name !== 'string') return false;
    if (typeof player.factionId !== 'string' || typeof player.capitalId !== 'string') {
      return false;
    }
    if (typeof player.isAI !== 'boolean' || typeof player.eliminated !== 'boolean') {
      return false;
    }
    if (!isPlainObject(player.resources)) return false;
    if (
      !isFiniteNonNegNumber(player.resources.gold) ||
      !isFiniteNonNegNumber(player.resources.science) ||
      !isFiniteNonNegNumber(player.resources.industry)
    ) {
      return false;
    }
    if (
      !isFiniteNonNegNumber(player.reinforcementsRemaining) ||
      !isFiniteNonNegNumber(player.fortifiesRemaining) ||
      !isFiniteNonNegNumber(player.techProgress)
    ) {
      return false;
    }
    if (!Array.isArray(player.unlockedTechs) || !Array.isArray(player.cards)) {
      return false;
    }
  }

  if (!isPlainObject(data.territories)) return false;
  for (const tid of TERRITORY_IDS) {
    const t = data.territories[tid];
    if (!isPlainObject(t)) return false;
    if (t.id !== tid) return false;
    if (t.ownerId !== null && typeof t.ownerId !== 'string') return false;
    if (!isFiniteNonNegNumber(t.troops)) return false;
    if (!Array.isArray(t.buildings)) return false;
    if (!isFiniteNonNegNumber(t.shieldBonus)) return false;
  }

  if (!Array.isArray(data.log)) return false;
  if (typeof data.nextLogId !== 'number' || !Number.isFinite(data.nextLogId)) {
    return false;
  }

  return true;
}

function getStorage(): Storage | null {
  try {
    if (typeof localStorage === 'undefined') return null;
    return localStorage;
  } catch {
    return null;
  }
}

/**
 * Serializes a GameState to formatted JSON for export/download.
 */
export function exportSaveJson(state: GameState): string {
  return JSON.stringify(state, null, 2);
}

/**
 * Parses and validates an exported GameState JSON string, returning null on invalid input.
 */
export function importSaveJson(raw: string): GameState | null {
  if (typeof raw !== 'string' || raw.trim().length === 0) {
    return null;
  }
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!isValidGameState(parsed)) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

/**
 * Saves the current GameState to localStorage.
 */
export function saveGame(state: GameState): void {
  const storage = getStorage();
  if (!storage) return;
  try {
    storage.setItem(SAVE_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore quota / private-browsing storage errors
  }
}

/**
 * Loads and validates a saved GameState from localStorage, returning null if absent or invalid.
 */
export function loadGame(): GameState | null {
  const storage = getStorage();
  if (!storage) return null;
  try {
    const raw = storage.getItem(SAVE_STORAGE_KEY);
    if (!raw) return null;
    return importSaveJson(raw);
  } catch {
    return null;
  }
}

/**
 * Removes any saved GameState from localStorage.
 */
export function clearSavedGame(): void {
  const storage = getStorage();
  if (!storage) return;
  try {
    storage.removeItem(SAVE_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}
