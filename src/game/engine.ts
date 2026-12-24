import type { ArrowEntity, Direction, GridPos, LevelDef, RayResult } from './types';

export const INK_PALETTE: readonly string[] = [
  '#16304D', // Prussian Navy
  '#1E56A0', // Drafting Cobalt
  '#0E6B64', // Verdigris Teal
  '#2D6040', // Forest Drafting Ink
  '#553D6E', // Slate Plum
  '#8A3B28', // Drafting Sienna (clearly distinct from gold hints)
];

export const DIR_DELTAS: Record<Direction, GridPos> = {
  UP: { row: -1, col: 0 },
  DOWN: { row: 1, col: 0 },
  LEFT: { row: 0, col: -1 },
  RIGHT: { row: 0, col: 1 },
};

export function posKey(pos: GridPos): string {
  return `${pos.row},${pos.col}`;
}

export function getArrowHead(arrow: ArrowEntity): GridPos {
  return arrow.cells[arrow.cells.length - 1];
}

export function getArrowTail(arrow: ArrowEntity): GridPos {
  return arrow.cells[0];
}

export function getArrowDirection(arrow: ArrowEntity): Direction {
  if (arrow.cells.length < 2) {
    return 'RIGHT';
  }
  const head = arrow.cells[arrow.cells.length - 1];
  const neck = arrow.cells[arrow.cells.length - 2];
  const dr = head.row - neck.row;
  const dc = head.col - neck.col;
  if (dr === -1 && dc === 0) return 'UP';
  if (dr === 1 && dc === 0) return 'DOWN';
  if (dr === 0 && dc === -1) return 'LEFT';
  if (dr === 0 && dc === 1) return 'RIGHT';
  throw new Error(
    `Invalid arrow neck->head delta for arrow ${arrow.id}: (${dr}, ${dc})`
  );
}

export function buildOccupancyMap(arrows: readonly ArrowEntity[]): Map<string, string> {
  const map = new Map<string, string>();
  for (const arrow of arrows) {
    for (const cell of arrow.cells) {
      map.set(posKey(cell), arrow.id);
    }
  }
  return map;
}

export function buildVoidSet(level: Pick<LevelDef, 'voidCells'>): Set<string> {
  const set = new Set<string>();
  if (level.voidCells) {
    for (const cell of level.voidCells) {
      set.add(posKey(cell));
    }
  }
  return set;
}

export function isInBounds(row: number, col: number, rows: number, cols: number): boolean {
  return row >= 0 && row < rows && col >= 0 && col < cols;
}

/**
 * Traces the straight launch ray from an arrow's head cell outward to the grid edge.
 * Void cutout cells do NOT block rays — arrows glide cleanly across cutouts off the board.
 */
export function traceArrowRay(
  arrow: ArrowEntity,
  activeArrows: readonly ArrowEntity[],
  rows: number,
  cols: number
): RayResult {
  const direction = getArrowDirection(arrow);
  const delta = DIR_DELTAS[direction];
  const head = getArrowHead(arrow);
  const occupancy = buildOccupancyMap(activeArrows);
  const pathCells: GridPos[] = [];

  let r = head.row + delta.row;
  let c = head.col + delta.col;

  while (isInBounds(r, c, rows, cols)) {
    const key = `${r},${c}`;
    const occupantId = occupancy.get(key);
    if (occupantId !== undefined && occupantId !== arrow.id) {
      return {
        clear: false,
        direction,
        pathCells,
        blockerArrowId: occupantId,
        blockerCell: { row: r, col: c },
      };
    }
    if (occupantId === arrow.id) {
      // Self-blocking loop (should not happen in valid solvable levels)
      return {
        clear: false,
        direction,
        pathCells,
        blockerArrowId: arrow.id,
        blockerCell: { row: r, col: c },
      };
    }
    pathCells.push({ row: r, col: c });
    r += delta.row;
    c += delta.col;
  }

  return {
    clear: true,
    direction,
    pathCells,
    blockerArrowId: null,
    blockerCell: null,
  };
}

export function isArrowClear(
  arrow: ArrowEntity,
  activeArrows: readonly ArrowEntity[],
  rows: number,
  cols: number
): boolean {
  return traceArrowRay(arrow, activeArrows, rows, cols).clear;
}

export function getClearArrows(
  activeArrows: readonly ArrowEntity[],
  rows: number,
  cols: number
): ArrowEntity[] {
  return activeArrows.filter((arrow) => isArrowClear(arrow, activeArrows, rows, cols));
}

/**
 * Picks the best arrow to hint: prioritizes arrows that unblock the most other arrows
 * (highest downstream unlock value), then shortest clear exit path.
 */
export function findHintArrow(
  activeArrows: readonly ArrowEntity[],
  rows: number,
  cols: number
): ArrowEntity | null {
  const clear = getClearArrows(activeArrows, rows, cols);
  if (clear.length === 0) return null;

  let best = clear[0];
  let bestScore = -Infinity;

  for (const candidate of clear) {
    const remaining = activeArrows.filter((a) => a.id !== candidate.id);
    const unlockedCount = getClearArrows(remaining, rows, cols).length;
    const rayLen = traceArrowRay(candidate, activeArrows, rows, cols).pathCells.length;
    const score = unlockedCount * 10 - rayLen;
    if (score > bestScore) {
      bestScore = score;
      best = candidate;
    }
  }

  return best;
}

export function isLevelSolved(activeArrows: readonly ArrowEntity[]): boolean {
  return activeArrows.length === 0;
}

export function computeLevelStars(
  mistakes: number,
  elapsedSeconds: number,
  parSeconds: number,
  hintsUsed: number
): number {
  if (mistakes === 0 && hintsUsed === 0 && elapsedSeconds <= parSeconds * 1.4) {
    return 3;
  }
  if (mistakes === 0 || (mistakes <= 1 && hintsUsed <= 1)) {
    return 2;
  }
  return 1;
}

export function computeScore(
  clearedCount: number,
  bestCombo: number,
  mistakes: number,
  elapsedSeconds: number,
  parSeconds: number
): number {
  const base = clearedCount * 100;
  const comboBonus = bestCombo * 40;
  const timeBonus = Math.max(0, Math.round((parSeconds - elapsedSeconds) * 5));
  const penalty = mistakes * 60;
  return Math.max(50, base + comboBonus + timeBonus - penalty);
}

export interface ValidationIssue {
  code:
    | 'TOO_SHORT'
    | 'OUT_OF_BOUNDS'
    | 'VOID_CELL'
    | 'NOT_CONTIGUOUS'
    | 'SELF_OVERLAP'
    | 'ARROW_OVERLAP'
    | 'DUPLICATE_ID'
    | 'UNSOLVABLE';
  message: string;
  arrowId?: string;
}

export function validateLevel(level: LevelDef): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const voidSet = buildVoidSet(level);
  const occupied = new Map<string, string>();
  const ids = new Set<string>();

  for (const arrow of level.arrows) {
    if (ids.has(arrow.id)) {
      issues.push({
        code: 'DUPLICATE_ID',
        message: `Duplicate arrow id "${arrow.id}"`,
        arrowId: arrow.id,
      });
    }
    ids.add(arrow.id);

    if (arrow.cells.length < 2) {
      issues.push({
        code: 'TOO_SHORT',
        message: `Arrow "${arrow.id}" must have at least 2 cells`,
        arrowId: arrow.id,
      });
      continue;
    }

    const selfSet = new Set<string>();
    for (let i = 0; i < arrow.cells.length; i++) {
      const cell = arrow.cells[i];
      const key = posKey(cell);

      if (!isInBounds(cell.row, cell.col, level.rows, level.cols)) {
        issues.push({
          code: 'OUT_OF_BOUNDS',
          message: `Arrow "${arrow.id}" cell (${cell.row},${cell.col}) out of bounds`,
          arrowId: arrow.id,
        });
      }

      if (voidSet.has(key)) {
        issues.push({
          code: 'VOID_CELL',
          message: `Arrow "${arrow.id}" occupies void cell (${cell.row},${cell.col})`,
          arrowId: arrow.id,
        });
      }

      if (selfSet.has(key)) {
        issues.push({
          code: 'SELF_OVERLAP',
          message: `Arrow "${arrow.id}" overlaps itself at (${cell.row},${cell.col})`,
          arrowId: arrow.id,
        });
      }
      selfSet.add(key);

      const existing = occupied.get(key);
      if (existing && existing !== arrow.id) {
        issues.push({
          code: 'ARROW_OVERLAP',
          message: `Arrow "${arrow.id}" overlaps "${existing}" at (${cell.row},${cell.col})`,
          arrowId: arrow.id,
        });
      }
      occupied.set(key, arrow.id);

      if (i > 0) {
        const prev = arrow.cells[i - 1];
        const dist = Math.abs(cell.row - prev.row) + Math.abs(cell.col - prev.col);
        if (dist !== 1) {
          issues.push({
            code: 'NOT_CONTIGUOUS',
            message: `Arrow "${arrow.id}" jumps from (${prev.row},${prev.col}) to (${cell.row},${cell.col})`,
            arrowId: arrow.id,
          });
        }
      }
    }
  }

  const solution = solveLevel(level);
  if (solution === null) {
    issues.push({
      code: 'UNSOLVABLE',
      message: `Level ${level.id} ("${level.name}") has no valid clearing order`,
    });
  }

  return issues;
}

/**
 * Arrow-escape clearing is confluent (removing a clear arrow only ever unblocks more arrows),
 * so greedy peeling finds a valid complete solution whenever one exists.
 */
export function solveLevel(level: LevelDef): string[] | null {
  let remaining = [...level.arrows];
  const order: string[] = [];

  while (remaining.length > 0) {
    const clear = getClearArrows(remaining, level.rows, level.cols);
    if (clear.length === 0) {
      return null;
    }
    const next = clear[0];
    order.push(next.id);
    remaining = remaining.filter((a) => a.id !== next.id);
  }

  return order;
}

/**
 * Computes the geometric pixel points of an arrow shaft and optional rounded SVG path string.
 */
export function cellCenter(pos: GridPos, cellSize: number, padding: number): { x: number; y: number } {
  return {
    x: padding + (pos.col + 0.5) * cellSize,
    y: padding + (pos.row + 0.5) * cellSize,
  };
}

export function buildRoundedPolylinePath(
  points: readonly { x: number; y: number }[],
  cornerRadius: number
): string {
  if (points.length === 0) return '';
  if (points.length === 1) return `M ${points[0].x} ${points[0].y}`;

  const commands: string[] = [`M ${points[0].x.toFixed(2)} ${points[0].y.toFixed(2)}`];

  for (let i = 1; i < points.length - 1; i++) {
    const prev = points[i - 1];
    const curr = points[i];
    const next = points[i + 1];

    const v1x = curr.x - prev.x;
    const v1y = curr.y - prev.y;
    const v2x = next.x - curr.x;
    const v2y = next.y - curr.y;

    const len1 = Math.hypot(v1x, v1y);
    const len2 = Math.hypot(v2x, v2y);

    if (len1 < 0.001 || len2 < 0.001) {
      commands.push(`L ${curr.x.toFixed(2)} ${curr.y.toFixed(2)}`);
      continue;
    }

    const u1x = v1x / len1;
    const u1y = v1y / len1;
    const u2x = v2x / len2;
    const u2y = v2y / len2;

    // Straight segment (no turn)
    if (Math.abs(u1x * u2y - u1y * u2x) < 0.001) {
      commands.push(`L ${curr.x.toFixed(2)} ${curr.y.toFixed(2)}`);
      continue;
    }

    const r = Math.min(cornerRadius, len1 * 0.45, len2 * 0.45);
    const p1x = curr.x - u1x * r;
    const p1y = curr.y - u1y * r;
    const p2x = curr.x + u2x * r;
    const p2y = curr.y + u2y * r;

    commands.push(`L ${p1x.toFixed(2)} ${p1y.toFixed(2)}`);
    commands.push(`Q ${curr.x.toFixed(2)} ${curr.y.toFixed(2)} ${p2x.toFixed(2)} ${p2y.toFixed(2)}`);
  }

  const last = points[points.length - 1];
  commands.push(`L ${last.x.toFixed(2)} ${last.y.toFixed(2)}`);
  return commands.join(' ');
}

/**
 * Total geometric length of an open polyline (treating rounded corners closely to straight path).
 */
export function computePolylineLength(points: readonly { x: number; y: number }[]): number {
  let total = 0;
  for (let i = 1; i < points.length; i++) {
    total += Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y);
  }
  return total;
}
