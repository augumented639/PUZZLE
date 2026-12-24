import { buildVoidSet, DIR_DELTAS, getArrowDirection, INK_PALETTE, isInBounds, posKey, solveLevel } from './engine';
import type { ArrowEntity, Direction, GridPos, LevelDef } from './types';

function makeArrow(id: string, coords: ReadonlyArray<[number, number]>, colorIdx: number): ArrowEntity {
  return {
    id,
    cells: coords.map(([row, col]) => ({ row, col })),
    color: INK_PALETTE[colorIdx % INK_PALETTE.length],
  };
}

/**
 * Deterministic Mulberry32 PRNG for reproducible procedural levels.
 */
function createRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state += 0x6d2b79f5;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffled<T>(items: readonly T[], rng: () => number): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

const ALL_DIRS: readonly Direction[] = ['UP', 'DOWN', 'LEFT', 'RIGHT'];

/**
 * Checks whether an arrow's ray from its head to the board edge avoids `occupied`
 * AND does not hit its own body cells.
 */
function hasClearRayAgainstSet(
  cells: readonly GridPos[],
  occupied: ReadonlySet<string>,
  rows: number,
  cols: number
): boolean {
  if (cells.length < 2) return false;
  const head = cells[cells.length - 1];
  const neck = cells[cells.length - 2];
  const dr = head.row - neck.row;
  const dc = head.col - neck.col;
  const selfSet = new Set(cells.map(posKey));

  let r = head.row + dr;
  let c = head.col + dc;
  while (isInBounds(r, c, rows, cols)) {
    const k = `${r},${c}`;
    if (occupied.has(k) || selfSet.has(k)) {
      return false;
    }
    r += dr;
    c += dc;
  }
  return true;
}

/**
 * Reverse-construction solvable puzzle generator.
 * Places arrows one by one so that each newly added arrow's launch ray does NOT hit any
 * previously placed arrow. Because earlier arrows only get unblocked as later arrows leave,
 * reverse placement order is ALWAYS a guaranteed valid clearing order!
 */
export function generateSolvableLevel(options: {
  id: number;
  name: string;
  rows: number;
  cols: number;
  seed: number;
  targetArrows?: number;
  minLength?: number;
  maxLength?: number;
  maxHearts?: number;
  voidCells?: GridPos[];
  isProcedural?: boolean;
  /** Prefer placing bent/serpentine paths over straight arrows. */
  bendBias?: number;
}): LevelDef {
  const {
    id,
    name,
    rows,
    cols,
    seed,
    minLength = 2,
    maxLength = 6,
    maxHearts = 3,
    voidCells = [],
    isProcedural = true,
    bendBias = 0.72,
  } = options;

  const targetArrows = options.targetArrows ?? Math.floor((rows * cols - voidCells.length) * 0.3);
  const rng = createRng(seed);
  const voidSet = buildVoidSet({ voidCells });
  const occupied = new Set<string>();
  const arrows: ArrowEntity[] = [];

  const playableCells: GridPos[] = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (!voidSet.has(`${r},${c}`)) {
        playableCells.push({ row: r, col: c });
      }
    }
  }

  // Build candidate self-avoiding walks starting from a chosen HEAD cell walking backward to tail.
  // Fixing the head + head direction first guarantees a clear exit ray immediately!
  const tryPlaceArrow = (preferredMaxLen: number): boolean => {
    const startCandidates = shuffled(playableCells, rng).filter((p) => !occupied.has(posKey(p)));

    for (const head of startCandidates) {
      const dirs = shuffled(ALL_DIRS, rng);
      for (const launchDir of dirs) {
        const launchDelta = DIR_DELTAS[launchDir];
        const neck: GridPos = {
          row: head.row - launchDelta.row,
          col: head.col - launchDelta.col,
        };
        if (!isInBounds(neck.row, neck.col, rows, cols)) continue;
        const neckKey = posKey(neck);
        if (occupied.has(neckKey) || voidSet.has(neckKey)) continue;

        // First verify that shooting straight from `head` in `launchDir` hits NO already-placed arrow.
        let rr = head.row + launchDelta.row;
        let cc = head.col + launchDelta.col;
        let rayClear = true;
        while (isInBounds(rr, cc, rows, cols)) {
          if (occupied.has(`${rr},${cc}`)) {
            rayClear = false;
            break;
          }
          rr += launchDelta.row;
          cc += launchDelta.col;
        }
        if (!rayClear) continue;

        // Now grow backward from neck -> tail with a self-avoiding walk that never enters the launch ray.
        const raySet = new Set<string>();
        rr = head.row + launchDelta.row;
        cc = head.col + launchDelta.col;
        while (isInBounds(rr, cc, rows, cols)) {
          raySet.add(`${rr},${cc}`);
          rr += launchDelta.row;
          cc += launchDelta.col;
        }

        const reversedPath: GridPos[] = [head, neck];
        const localUsed = new Set<string>([posKey(head), neckKey]);
        const desiredLen =
          minLength + Math.floor(rng() * Math.max(1, preferredMaxLen - minLength + 1));

        let prevDir: Direction = launchDir; // direction from neck -> head (backward step is opposite)

        while (reversedPath.length < desiredLen) {
          const tip = reversedPath[reversedPath.length - 1];
          const backOptions = ALL_DIRS.map((d) => ({
            dir: d,
            pos: { row: tip.row + DIR_DELTAS[d].row, col: tip.col + DIR_DELTAS[d].col },
          })).filter(({ pos }) => {
            if (!isInBounds(pos.row, pos.col, rows, cols)) return false;
            const k = posKey(pos);
            return !occupied.has(k) && !voidSet.has(k) && !localUsed.has(k) && !raySet.has(k);
          });

          if (backOptions.length === 0) break;

          // Bias toward turning for attractive serpentine paths
          const turningOptions = backOptions.filter((o) => {
            const straightBack = DIR_DELTAS[prevDir];
            const isStraight =
              o.pos.row === tip.row - straightBack.row &&
              o.pos.col === tip.col - straightBack.col;
            return !isStraight;
          });

          const chosenPool =
            turningOptions.length > 0 && rng() < bendBias ? turningOptions : backOptions;
          const pick = chosenPool[Math.floor(rng() * chosenPool.length)];
          const nextStepRow = tip.row - pick.pos.row;
          const nextStepCol = tip.col - pick.pos.col;
          if (nextStepRow === -1) prevDir = 'UP';
          else if (nextStepRow === 1) prevDir = 'DOWN';
          else if (nextStepCol === -1) prevDir = 'LEFT';
          else prevDir = 'RIGHT';

          reversedPath.push(pick.pos);
          localUsed.add(posKey(pick.pos));
        }

        const cells = [...reversedPath].reverse();
        if (cells.length < minLength) continue;
        if (!hasClearRayAgainstSet(cells, occupied, rows, cols)) continue;

        const arrowIndex = arrows.length;
        // Pick a color that avoids matching immediate neighbors when possible
        let colorIdx = (arrowIndex * 2 + Math.floor(rng() * INK_PALETTE.length)) % INK_PALETTE.length;
        const neighborColors = new Set<string>();
        for (const c of cells) {
          for (const d of ALL_DIRS) {
            const nk = `${c.row + DIR_DELTAS[d].row},${c.col + DIR_DELTAS[d].col}`;
            if (occupied.has(nk)) {
              for (const existing of arrows) {
                if (existing.cells.some((ec) => posKey(ec) === nk)) {
                  neighborColors.add(existing.color);
                  break;
                }
              }
            }
          }
        }
        for (let offset = 0; offset < INK_PALETTE.length; offset++) {
          const tryIdx = (colorIdx + offset) % INK_PALETTE.length;
          if (!neighborColors.has(INK_PALETTE[tryIdx])) {
            colorIdx = tryIdx;
            break;
          }
        }

        const arrow: ArrowEntity = {
          id: `a${arrowIndex + 1}`,
          cells,
          color: INK_PALETTE[colorIdx],
        };

        // Sanity check direction matches launchDir
        if (getArrowDirection(arrow) !== launchDir) continue;

        arrows.push(arrow);
        for (const c of cells) {
          occupied.add(posKey(c));
        }
        return true;
      }
    }
    return false;
  };

  // Phase 1: Fill with target length range until targetArrows or board density saturates
  let attempts = 0;
  while (arrows.length < targetArrows && attempts < 24) {
    const placed = tryPlaceArrow(maxLength);
    if (!placed) {
      attempts++;
      // Fall back to shorter arrows to pack remaining pockets nicely
      if (attempts > 4 && minLength > 2) break;
      if (attempts > 2 && !tryPlaceArrow(Math.max(2, Math.min(3, maxLength)))) {
        break;
      }
    }
  }

  // Phase 2: Polish with 2-cell filler arrows if too sparse
  const minPlayableRatio = 0.52;
  let fillTries = 0;
  while (
    occupied.size < playableCells.length * minPlayableRatio &&
    arrows.length < targetArrows + 6 &&
    fillTries < 10
  ) {
    const before = arrows.length;
    const saved = tryPlaceArrow(3);
    if (!saved || arrows.length === before) {
      fillTries++;
    }
  }

  const parSeconds = Math.max(18, Math.round(arrows.length * 4.5 + (rows + cols) * 1.2));

  const level: LevelDef = {
    id,
    name,
    rows,
    cols,
    voidCells: voidCells.length > 0 ? voidCells : undefined,
    maxHearts,
    parSeconds,
    arrows,
    isProcedural,
    seed,
  };

  // Final safety check
  if (solveLevel(level) === null) {
    throw new Error(`Generated unsolvable level ${id} (seed ${seed})`);
  }

  return level;
}

function diamondVoids(size: number): GridPos[] {
  const center = Math.floor(size / 2);
  const voids: GridPos[] = [];
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (Math.abs(r - center) + Math.abs(c - center) > center + 1) {
        voids.push({ row: r, col: c });
      }
    }
  }
  return voids;
}

function crossVoids(size: number, armHalf: number): GridPos[] {
  const center = Math.floor(size / 2);
  const voids: GridPos[] = [];
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const inHoriz = Math.abs(r - center) <= armHalf;
      const inVert = Math.abs(c - center) <= armHalf;
      if (!inHoriz && !inVert) {
        voids.push({ row: r, col: c });
      }
    }
  }
  return voids;
}

function hollowFrameVoids(size: number): GridPos[] {
  const mid = Math.floor(size / 2);
  return [{ row: mid, col: mid }];
}

function cornerCutVoids(size: number): GridPos[] {
  return [
    { row: 0, col: 0 },
    { row: 0, col: size - 1 },
    { row: size - 1, col: 0 },
    { row: size - 1, col: size - 1 },
  ];
}

/**
 * 12 curated, progressively challenging puzzle levels.
 * Levels 1–4 are cleanly handcrafted geometric introductions.
 * Levels 5–12 combine iconic board silhouettes with deeply interlocked serpentine paths
 * built by deterministic reverse-construction seeds (guaranteed 100% solvable & high interlock).
 */
export const CAMPAIGN_LEVELS: readonly LevelDef[] = [
  // Level 1: Warm 4x4 introduction — instantly readable, zero confusion
  {
    id: 1,
    name: 'First Bearings',
    rows: 4,
    cols: 4,
    maxHearts: 3,
    parSeconds: 20,
    arrows: [
      makeArrow('l1-a', [[0, 0], [0, 1], [0, 2]], 1), // points RIGHT at top row (clear!)
      makeArrow('l1-b', [[3, 3], [2, 3], [1, 3]], 2), // points UP into (0,3) (clear!)
      makeArrow('l1-c', [[2, 1], [1, 1]], 0),         // points UP into l1-a at (0,1) — blocked!
      makeArrow('l1-d', [[2, 0], [3, 0], [3, 1], [3, 2]], 5), // points RIGHT along bottom (clear!)
    ],
  },

  // Level 2: 5x5 L-Bends — introduces peeling sequence
  {
    id: 2,
    name: 'Corner Turn',
    rows: 5,
    cols: 5,
    maxHearts: 3,
    parSeconds: 28,
    arrows: [
      makeArrow('l2-a', [[0, 1], [0, 2], [0, 3], [0, 4]], 1), // RIGHT (clear!)
      makeArrow('l2-b', [[1, 0], [1, 1], [1, 2], [2, 2]], 0), // DOWN into l2-f (clear after l2-f)
      makeArrow('l2-c', [[2, 4], [1, 4]], 2),                 // UP into l2-a (clear after l2-a)
      makeArrow('l2-d', [[4, 0], [3, 0], [2, 0]], 3),         // UP into l2-b (clear after l2-b)
      makeArrow('l2-e', [[4, 4], [4, 3], [3, 3]], 4),         // UP into l2-a (clear after l2-a)
      makeArrow('l2-f', [[4, 1], [4, 2]], 5),                 // RIGHT into l2-e (clear after l2-e)
      makeArrow('l2-g', [[2, 3], [1, 3]], 1),                 // UP into l2-a (clear after l2-a)
    ],
  },

  // Level 3: 5x5 Pinwheel — symmetrical interlock
  {
    id: 3,
    name: 'Compass Rose',
    rows: 5,
    cols: 5,
    maxHearts: 3,
    parSeconds: 32,
    arrows: [
      makeArrow('l3-n', [[1, 0], [0, 0], [0, 1], [0, 2]], 1), // RIGHT (clear!)
      makeArrow('l3-e', [[1, 3], [1, 4], [2, 4]], 2),         // DOWN (clear!)
      makeArrow('l3-s', [[3, 4], [4, 4], [4, 3], [4, 2]], 0), // LEFT (clear!)
      makeArrow('l3-w', [[3, 1], [3, 0], [2, 0]], 5),         // UP into l3-n (clear after l3-n)
      makeArrow('l3-c1', [[2, 2], [2, 1], [1, 1]], 3),        // UP into l3-n (clear after l3-n)
      makeArrow('l3-c2', [[2, 3], [3, 3], [3, 2]], 4),        // LEFT into l3-w (clear after l3-w)
    ],
  },

  // Level 4: 6x6 Drafting Switchyard — cascading serpentine hooks
  {
    id: 4,
    name: 'Switchyard',
    rows: 6,
    cols: 6,
    maxHearts: 3,
    parSeconds: 40,
    arrows: [
      makeArrow('l4-1', [[0, 0], [1, 0], [2, 0], [2, 1], [2, 2]], 0), // RIGHT into l4-3
      makeArrow('l4-2', [[0, 2], [0, 1]], 1),                         // LEFT into l4-1
      makeArrow('l4-3', [[0, 3], [0, 4], [1, 4], [2, 4]], 2),         // DOWN into l4-5
      makeArrow('l4-4', [[1, 5], [0, 5]], 5),                         // UP (clear!)
      makeArrow('l4-5', [[3, 3], [4, 3], [4, 4], [4, 5]], 4),         // RIGHT (clear!)
      makeArrow('l4-6', [[3, 0], [4, 0], [5, 0], [5, 1]], 3),         // RIGHT into l4-7
      makeArrow('l4-7', [[5, 3], [5, 2], [4, 2], [3, 2]], 1),         // UP into l4-1
      makeArrow('l4-8', [[5, 4], [5, 5]], 0),                         // RIGHT (clear!)
      makeArrow('l4-9', [[2, 5], [3, 5]], 2),                         // DOWN into l4-5
    ],
  },

  // Level 5: Cross silhouette 6x6
  generateSolvableLevel({
    id: 5,
    name: 'Drafting Cross',
    rows: 6,
    cols: 6,
    seed: 1051,
    targetArrows: 10,
    minLength: 2,
    maxLength: 5,
    voidCells: cornerCutVoids(6),
    isProcedural: false,
    bendBias: 0.78,
  }),

  // Level 6: Tight 6x6 weave
  generateSolvableLevel({
    id: 6,
    name: 'Draftsman Knot',
    rows: 6,
    cols: 6,
    seed: 2089,
    targetArrows: 12,
    minLength: 2,
    maxLength: 6,
    isProcedural: false,
    bendBias: 0.82,
  }),

  // Level 7: 7x7 Diamond silhouette
  generateSolvableLevel({
    id: 7,
    name: 'Prism Cut',
    rows: 7,
    cols: 7,
    seed: 3177,
    targetArrows: 13,
    minLength: 2,
    maxLength: 6,
    voidCells: diamondVoids(7),
    isProcedural: false,
    bendBias: 0.8,
  }),

  // Level 8: 7x7 Hollow Square
  generateSolvableLevel({
    id: 8,
    name: 'Courtyard',
    rows: 7,
    cols: 7,
    seed: 4409,
    targetArrows: 16,
    minLength: 2,
    maxLength: 7,
    voidCells: hollowFrameVoids(7),
    isProcedural: false,
    bendBias: 0.85,
  }),

  // Level 9: 7x7 Maltese Cross
  generateSolvableLevel({
    id: 9,
    name: 'Cardinal Cross',
    rows: 7,
    cols: 7,
    seed: 5521,
    targetArrows: 13,
    minLength: 2,
    maxLength: 6,
    voidCells: crossVoids(7, 1),
    isProcedural: false,
    bendBias: 0.8,
  }),

  // Level 10: 8x8 Dense Weave
  generateSolvableLevel({
    id: 10,
    name: 'Meridian Grid',
    rows: 8,
    cols: 8,
    seed: 6703,
    targetArrows: 20,
    minLength: 2,
    maxLength: 7,
    isProcedural: false,
    bendBias: 0.86,
  }),

  // Level 11: 8x8 Chamfered Fortress
  generateSolvableLevel({
    id: 11,
    name: 'Octagon Vault',
    rows: 8,
    cols: 8,
    seed: 7817,
    targetArrows: 22,
    minLength: 3,
    maxLength: 8,
    voidCells: cornerCutVoids(8),
    isProcedural: false,
    bendBias: 0.88,
  }),

  // Level 12: 9x9 Master Drafting Plate
  generateSolvableLevel({
    id: 12,
    name: 'Grand Compass',
    rows: 9,
    cols: 9,
    seed: 9109,
    targetArrows: 26,
    minLength: 3,
    maxLength: 8,
    voidCells: hollowFrameVoids(9),
    isProcedural: false,
    bendBias: 0.9,
  }),
];

/**
 * Title screen decorative preview board — clean symmetrical interlocking composition.
 */
export const TITLE_PREVIEW_LEVEL: LevelDef = {
  id: 0,
  name: 'Preview',
  rows: 6,
  cols: 6,
  maxHearts: 3,
  parSeconds: 30,
  arrows: [
    makeArrow('p1', [[0, 0], [0, 1], [0, 2], [0, 3]], 1),
    makeArrow('p2', [[1, 5], [0, 5], [0, 4]], 2),
    makeArrow('p3', [[2, 1], [1, 1], [1, 2], [1, 3], [1, 4]], 0),
    makeArrow('p4', [[3, 0], [2, 0], [1, 0]], 3),
    makeArrow('p5', [[2, 2], [3, 2], [3, 1]], 5),
    makeArrow('p6', [[3, 5], [2, 5], [2, 4], [2, 3]], 4),
    makeArrow('p7', [[4, 0], [5, 0], [5, 1], [5, 2]], 1),
    makeArrow('p8', [[4, 3], [4, 2], [4, 1]], 0),
    makeArrow('p9', [[4, 5], [4, 4], [3, 4], [3, 3]], 2),
    makeArrow('p10', [[5, 5], [5, 4], [5, 3]], 5),
  ],
};

export function createEndlessLevel(endlessIndex: number): LevelDef {
  const size = Math.min(9, 6 + Math.floor(endlessIndex / 3));
  const seed = 10000 + endlessIndex * 7919 + 313;
  const shapes = [
    undefined,
    cornerCutVoids(size),
    hollowFrameVoids(size),
    size >= 7 ? diamondVoids(size) : undefined,
  ];
  const voidCells = shapes[endlessIndex % shapes.length];
  return generateSolvableLevel({
    id: 1000 + endlessIndex,
    name: `Studio Plate #${endlessIndex + 1}`,
    rows: size,
    cols: size,
    seed,
    targetArrows: Math.min(28, 12 + endlessIndex * 2),
    minLength: 2,
    maxLength: Math.min(8, 5 + Math.floor(endlessIndex / 2)),
    voidCells,
    isProcedural: true,
    bendBias: 0.85,
  });
}
