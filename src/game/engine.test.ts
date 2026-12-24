import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeLevelStars,
  computeScore,
  findHintArrow,
  getArrowDirection,
  getClearArrows,
  isLevelSolved,
  solveLevel,
  traceArrowRay,
  validateLevel,
} from './engine';
import { CAMPAIGN_LEVELS, createEndlessLevel, generateSolvableLevel, TITLE_PREVIEW_LEVEL } from './levels';
import type { ArrowEntity } from './types';

test('getArrowDirection computes all four cardinal orientations', () => {
  const up: ArrowEntity = { id: 'u', color: '#000', cells: [{ row: 2, col: 1 }, { row: 1, col: 1 }] };
  const down: ArrowEntity = { id: 'd', color: '#000', cells: [{ row: 1, col: 1 }, { row: 2, col: 1 }] };
  const left: ArrowEntity = { id: 'l', color: '#000', cells: [{ row: 1, col: 2 }, { row: 1, col: 1 }] };
  const right: ArrowEntity = { id: 'r', color: '#000', cells: [{ row: 1, col: 1 }, { row: 1, col: 2 }] };

  assert.equal(getArrowDirection(up), 'UP');
  assert.equal(getArrowDirection(down), 'DOWN');
  assert.equal(getArrowDirection(left), 'LEFT');
  assert.equal(getArrowDirection(right), 'RIGHT');
});

test('traceArrowRay detects clear exits and exact blocking arrow/cell', () => {
  const a1: ArrowEntity = {
    id: 'a1',
    color: '#111',
    cells: [{ row: 2, col: 0 }, { row: 2, col: 1 }], // RIGHT
  };
  const a2: ArrowEntity = {
    id: 'a2',
    color: '#222',
    cells: [{ row: 1, col: 3 }, { row: 2, col: 3 }], // DOWN
  };

  const blocked = traceArrowRay(a1, [a1, a2], 4, 4);
  assert.equal(blocked.clear, false);
  assert.equal(blocked.blockerArrowId, 'a2');
  assert.deepEqual(blocked.blockerCell, { row: 2, col: 3 });
  assert.deepEqual(blocked.pathCells, [{ row: 2, col: 2 }]);

  const clear = traceArrowRay(a2, [a1, a2], 4, 4);
  assert.equal(clear.clear, true);
  assert.equal(clear.blockerArrowId, null);
  assert.deepEqual(clear.pathCells, [{ row: 3, col: 3 }]);

  // After removing a2, a1 becomes clear
  const nowClear = traceArrowRay(a1, [a1], 4, 4);
  assert.equal(nowClear.clear, true);
  assert.equal(nowClear.pathCells.length, 2);
});

test('every single campaign level (1..12) is structurally valid and 100% solvable', () => {
  assert.equal(CAMPAIGN_LEVELS.length, 12);
  for (const level of CAMPAIGN_LEVELS) {
    const issues = validateLevel(level);
    assert.deepEqual(
      issues,
      [],
      `Level ${level.id} ("${level.name}") failed validation: ${JSON.stringify(issues)}`
    );
    const solution = solveLevel(level);
    assert.ok(solution !== null && solution.length === level.arrows.length);
  }
});

test('title preview board is structurally valid and has no overlaps', () => {
  const issues = validateLevel(TITLE_PREVIEW_LEVEL).filter((i) => i.code !== 'UNSOLVABLE');
  assert.deepEqual(issues, [], `Title preview invalid: ${JSON.stringify(issues)}`);
});

test('procedural generator produces valid solvable levels across 20 seeds', () => {
  for (let i = 0; i < 20; i++) {
    const level = createEndlessLevel(i);
    const issues = validateLevel(level);
    assert.deepEqual(
      issues,
      [],
      `Endless level #${i + 1} failed validation: ${JSON.stringify(issues)}`
    );
    assert.ok(level.arrows.length >= 6, `Endless level #${i + 1} too sparse: ${level.arrows.length}`);
  }
});

test('generateSolvableLevel is deterministic for the same seed', () => {
  const a = generateSolvableLevel({ id: 99, name: 'Test', rows: 6, cols: 6, seed: 4242, targetArrows: 10 });
  const b = generateSolvableLevel({ id: 99, name: 'Test', rows: 6, cols: 6, seed: 4242, targetArrows: 10 });
  assert.deepEqual(a, b);
});

test('hint selects a clear arrow that unlocks progress and detects victory', () => {
  const level = CAMPAIGN_LEVELS[0];
  const clear = getClearArrows(level.arrows, level.rows, level.cols);
  assert.ok(clear.length >= 1);

  const hint = findHintArrow(level.arrows, level.rows, level.cols);
  assert.ok(hint !== null);
  assert.ok(clear.some((c) => c.id === hint!.id));

  assert.equal(isLevelSolved(level.arrows), false);
  assert.equal(isLevelSolved([]), true);
});

test('scoring and star calculation reward clean fast solves', () => {
  assert.equal(computeLevelStars(0, 15, 20, 0), 3);
  assert.equal(computeLevelStars(0, 35, 20, 0), 2);
  assert.equal(computeLevelStars(1, 15, 20, 1), 2);
  assert.equal(computeLevelStars(2, 15, 20, 0), 1);

  const fastClean = computeScore(10, 10, 0, 10, 40);
  const slowMessy = computeScore(10, 2, 2, 60, 40);
  assert.ok(fastClean > slowMessy);
});
