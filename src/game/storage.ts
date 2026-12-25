import type { GameMode, LevelProgress, SavedData, ThemeMode } from './types';

const STORAGE_KEY = 'fletch_puzzle_save_v1';

export const DEFAULT_SAVE: SavedData = {
  highestUnlockedLevel: 1,
  progressByLevel: {},
  endlessCleared: 0,
  muted: false,
  mode: 'standard',
  showGuides: false,
  theme: 'light',
};

export function loadSavedData(): SavedData {
  if (typeof window === 'undefined') return { ...DEFAULT_SAVE };
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_SAVE };
    const parsed = JSON.parse(raw) as Partial<SavedData>;
    return {
      highestUnlockedLevel:
        typeof parsed.highestUnlockedLevel === 'number' && parsed.highestUnlockedLevel >= 1
          ? Math.floor(parsed.highestUnlockedLevel)
          : 1,
      progressByLevel:
        parsed.progressByLevel && typeof parsed.progressByLevel === 'object'
          ? parsed.progressByLevel
          : {},
      endlessCleared:
        typeof parsed.endlessCleared === 'number' && parsed.endlessCleared >= 0
          ? Math.floor(parsed.endlessCleared)
          : 0,
      muted: Boolean(parsed.muted),
      mode: parsed.mode === 'zen' ? 'zen' : 'standard',
      showGuides: Boolean(parsed.showGuides),
      theme: parsed.theme === 'dark' ? 'dark' : 'light',
    };
  } catch {
    return { ...DEFAULT_SAVE };
  }
}

export function persistSavedData(data: SavedData): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota or privacy-mode errors gracefully
  }
}

export function recordLevelCompletion(
  current: SavedData,
  levelId: number,
  totalCampaignLevels: number,
  stars: number,
  elapsedSeconds: number,
  mistakes: number,
  isProcedural: boolean
): { updated: SavedData; isNewBest: boolean } {
  if (isProcedural) {
    const updated: SavedData = {
      ...current,
      endlessCleared: current.endlessCleared + 1,
    };
    return { updated, isNewBest: false };
  }

  const existing: LevelProgress | undefined = current.progressByLevel[levelId];
  const isNewBest =
    !existing ||
    stars > existing.stars ||
    (stars === existing.stars && elapsedSeconds < existing.bestTimeSeconds);

  const nextProgress: LevelProgress = {
    levelId,
    stars: existing ? Math.max(existing.stars, stars) : stars,
    bestTimeSeconds: existing ? Math.min(existing.bestTimeSeconds, elapsedSeconds) : elapsedSeconds,
    bestMistakes: existing ? Math.min(existing.bestMistakes, mistakes) : mistakes,
    completed: true,
  };

  const nextUnlocked = Math.min(
    totalCampaignLevels,
    Math.max(current.highestUnlockedLevel, levelId + 1)
  );

  const updated: SavedData = {
    ...current,
    highestUnlockedLevel: nextUnlocked,
    progressByLevel: {
      ...current.progressByLevel,
      [levelId]: nextProgress,
    },
  };

  return { updated, isNewBest };
}

export function setSavedPreference<K extends 'muted' | 'mode' | 'showGuides' | 'theme'>(
  current: SavedData,
  key: K,
  value: SavedData[K]
): SavedData {
  return {
    ...current,
    [key]: value,
  } as SavedData;
}

export function formatModeLabel(mode: GameMode): string {
  return mode === 'standard' ? 'Standard' : 'Zen';
}

export function nextTheme(theme: ThemeMode): ThemeMode {
  return theme === 'dark' ? 'light' : 'dark';
}
