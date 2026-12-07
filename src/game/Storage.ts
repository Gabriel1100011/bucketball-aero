import { SaveData } from '../types';

const STORAGE_KEY = 'bucketball-aero-save-v1';

const DEFAULT_SAVE: SaveData = {
  levels: {},
  muted: false,
};

function getStorage(): Storage | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
    if (typeof globalThis !== 'undefined' && 'localStorage' in globalThis) {
      return (globalThis as unknown as { localStorage: Storage }).localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

export function loadSaveData(): SaveData {
  const storage = getStorage();
  if (!storage) {
    return { levels: {}, muted: false };
  }

  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) {
      return { levels: {}, muted: false };
    }
    const parsed = JSON.parse(raw) as Partial<SaveData>;
    return {
      levels: parsed.levels && typeof parsed.levels === 'object' ? parsed.levels : {},
      muted: Boolean(parsed.muted),
    };
  } catch {
    return { ...DEFAULT_SAVE, levels: {} };
  }
}

function writeSaveData(data: SaveData): void {
  const storage = getStorage();
  if (!storage) return;
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore quota or sandboxed storage errors
  }
}

export function saveProgress(levelId: number, stars: number, shots: number): SaveData {
  const current = loadSaveData();
  const prev = current.levels[levelId];

  const bestStars = prev ? Math.max(prev.bestStars, stars) : stars;
  const bestShots = prev ? Math.min(prev.bestShots, shots) : shots;

  const updated: SaveData = {
    ...current,
    levels: {
      ...current.levels,
      [levelId]: { bestStars, bestShots },
    },
  };
  writeSaveData(updated);
  return updated;
}

export function saveMuted(muted: boolean): SaveData {
  const current = loadSaveData();
  const updated: SaveData = {
    ...current,
    muted,
  };
  writeSaveData(updated);
  return updated;
}
