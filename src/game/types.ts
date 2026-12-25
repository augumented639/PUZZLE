export type Direction = 'UP' | 'DOWN' | 'LEFT' | 'RIGHT';

export interface GridPos {
  row: number;
  col: number;
}

export interface ArrowEntity {
  id: string;
  /** Ordered contiguous orthogonal path from tail (index 0) to head (last index). */
  cells: GridPos[];
  /** Drafting ink palette index (0..5) or direct hex. */
  color: string;
}

export interface LevelDef {
  id: number;
  name: string;
  rows: number;
  cols: number;
  /** Optional inactive cutout cells for non-square board silhouettes. */
  voidCells?: GridPos[];
  /** Maximum hearts allowed in Standard mode. */
  maxHearts: number;
  /** Par moves (equals arrows.length for perfect play, plus optional time target). */
  parSeconds: number;
  arrows: ArrowEntity[];
  isProcedural?: boolean;
  seed?: number;
}

export type GameMode = 'standard' | 'zen';

export type GameState = 'TITLE_MENU' | 'PLAYING' | 'PAUSED' | 'VICTORY' | 'GAME_OVER';

export interface RayResult {
  clear: boolean;
  direction: Direction;
  /** Empty cells traversed along the ray (excluding blocker cell). */
  pathCells: GridPos[];
  /** The first blocking arrow id, if blocked. */
  blockerArrowId: string | null;
  /** The exact cell where collision occurred, if blocked. */
  blockerCell: GridPos | null;
}

export interface MoveRecord {
  arrow: ArrowEntity;
  previousCombo: number;
}

export interface LevelProgress {
  levelId: number;
  stars: number; // 1..3
  bestTimeSeconds: number;
  bestMistakes: number;
  completed: boolean;
}

export type ThemeMode = 'light' | 'dark';

export interface SavedData {
  highestUnlockedLevel: number;
  progressByLevel: Record<number, LevelProgress>;
  endlessCleared: number;
  muted: boolean;
  mode: GameMode;
  showGuides: boolean;
  theme: ThemeMode;
}

export interface EndSnapshot {
  outcome: 'victory' | 'defeat';
  levelId: number;
  levelName: string;
  isProcedural: boolean;
  totalArrows: number;
  clearedArrows: number;
  moves: number;
  mistakes: number;
  maxHearts: number;
  elapsedSeconds: number;
  parSeconds: number;
  stars: number;
  score: number;
  bestCombo: number;
  isNewBest: boolean;
}
