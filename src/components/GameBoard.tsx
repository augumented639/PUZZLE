import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  buildRoundedPolylinePath,
  buildVoidSet,
  cellCenter,
  DIR_DELTAS,
  getArrowDirection,
  getArrowHead,
  posKey,
  traceArrowRay,
} from '../game/engine';
import type { ArrowEntity, Direction, GridPos, LevelDef } from '../game/types';

export interface ExitingArrowAnim {
  arrow: ArrowEntity;
  direction: Direction;
  startedAt: number;
  durationMs: number;
}

export interface BlockedFeedback {
  arrowId: string;
  direction: Direction;
  blockerArrowId: string | null;
  blockerCell: GridPos | null;
  startedAt: number;
}

interface GameBoardProps {
  level: LevelDef;
  activeArrows: readonly ArrowEntity[];
  exitingArrows: readonly ExitingArrowAnim[];
  blockedFeedback: BlockedFeedback | null;
  hintArrowId: string | null;
  hintTier: 0 | 1 | 2;
  selectedArrowId: string | null;
  showGuides: boolean;
  interactive: boolean;
  boardKey: string;
  onArrowClick: (arrowId: string) => void;
  onArrowHover?: (arrowId: string | null) => void;
  onExitComplete: (arrowId: string) => void;
  className?: string;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
}

const DIRECTION_LABEL: Record<Direction, string> = {
  UP: 'up',
  DOWN: 'down',
  LEFT: 'left',
  RIGHT: 'right',
};

const ARROW_HEAD_PATH = 'M 10 0 L -8 -7.8 L -4.6 0 L -8 7.8 Z';

function getDirectionAngleDeg(dir: Direction): number {
  switch (dir) {
    case 'RIGHT':
      return 0;
    case 'DOWN':
      return 90;
    case 'LEFT':
      return 180;
    case 'UP':
      return -90;
  }
}

export const GameBoard: React.FC<GameBoardProps> = ({
  level,
  activeArrows,
  exitingArrows,
  blockedFeedback,
  hintArrowId,
  hintTier,
  selectedArrowId,
  showGuides,
  interactive,
  boardKey,
  onArrowClick,
  onArrowHover,
  onExitComplete,
  className = '',
}) => {
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const completedRef = useRef<Set<string>>(new Set());
  const exitingPathRefs = useRef<Map<string, SVGPathElement>>(new Map());
  const exitingCasingRefs = useRef<Map<string, SVGPathElement>>(new Map());
  const exitingHeadRefs = useRef<Map<string, SVGGElement>>(new Map());
  const exitingTailRefs = useRef<Map<string, SVGCircleElement>>(new Map());
  const particleRefs = useRef<Array<SVGCircleElement | null>>([]);
  const particlesRef = useRef<Particle[]>([]);
  const spawnedExitBurstsRef = useRef<Set<string>>(new Set());
  const onExitCompleteRef = useRef(onExitComplete);
  onExitCompleteRef.current = onExitComplete;

  // Responsive SVG geometry in crisp logical coordinates
  const maxDim = Math.max(level.rows, level.cols);
  const cellSize = maxDim <= 4 ? 76 : maxDim <= 5 ? 68 : maxDim <= 6 ? 60 : maxDim <= 7 ? 54 : 48;
  const padding = 28;
  const boardWidth = level.cols * cellSize + padding * 2;
  const boardHeight = level.rows * cellSize + padding * 2;
  const strokeWidth = Math.max(8.5, Math.min(13, cellSize * 0.19));
  const casingWidth = strokeWidth + 5.5;
  const cornerRadius = cellSize * 0.3;
  const headScale = strokeWidth / 7.9;
  const tailRadius = strokeWidth * 0.42;

  const voidSet = useMemo(() => buildVoidSet(level), [level]);

  // Reset exit tracking when board changes
  useEffect(() => {
    completedRef.current.clear();
    spawnedExitBurstsRef.current.clear();
    particlesRef.current = [];
    setHoveredId(null);
  }, [boardKey]);

  const activeCells = useMemo(() => {
    const cells: GridPos[] = [];
    for (let r = 0; r < level.rows; r++) {
      for (let c = 0; c < level.cols; c++) {
        if (!voidSet.has(`${r},${c}`)) {
          cells.push({ row: r, col: c });
        }
      }
    }
    return cells;
  }, [level.rows, level.cols, voidSet]);

  // Precompute active arrow geometries
  const arrowGeoms = useMemo(() => {
    return activeArrows.map((arrow) => {
      const dir = getArrowDirection(arrow);
      const pts = arrow.cells.map((c) => cellCenter(c, cellSize, padding));
      // Trim the shaft endpoint slightly back from head tip so the crisp triangular head sits seamlessly
      const delta = DIR_DELTAS[dir];
      const headPt = pts[pts.length - 1];
      const shaftEnd = {
        x: headPt.x - delta.col * (strokeWidth * 0.35),
        y: headPt.y - delta.row * (strokeWidth * 0.35),
      };
      const shaftPts = [...pts.slice(0, -1), shaftEnd];
      const d = buildRoundedPolylinePath(shaftPts, cornerRadius);
      const angle = getDirectionAngleDeg(dir);
      const tailPt = pts[0];
      return { arrow, dir, d, headPt, tailPt, angle };
    });
  }, [activeArrows, cellSize, padding, strokeWidth, cornerRadius]);

  // Precompute exiting arrow spline geometries extending well beyond the plate border
  const exitingGeoms = useMemo(() => {
    const extraDist = Math.max(boardWidth, boardHeight) + 180;
    return exitingArrows.map((item) => {
      const pts = item.arrow.cells.map((c) => cellCenter(c, cellSize, padding));
      const delta = DIR_DELTAS[item.direction];
      const headPt = pts[pts.length - 1];
      const farPt = {
        x: headPt.x + delta.col * extraDist,
        y: headPt.y + delta.row * extraDist,
      };
      const fullPts = [...pts, farPt];
      const fullPath = buildRoundedPolylinePath(fullPts, cornerRadius);

      // Compute edge exit point for crisp ink particle burst
      let edgeX = headPt.x;
      let edgeY = headPt.y;
      if (item.direction === 'RIGHT') edgeX = boardWidth - padding;
      if (item.direction === 'LEFT') edgeX = padding;
      if (item.direction === 'DOWN') edgeY = boardHeight - padding;
      if (item.direction === 'UP') edgeY = padding;

      return {
        item,
        fullPath,
        headPt,
        edgePt: { x: edgeX, y: edgeY },
        delta,
      };
    });
  }, [exitingArrows, cellSize, padding, boardWidth, boardHeight, cornerRadius]);

  // Subtle sightline ray for hovered/selected/hinted arrow
  const guideRay = useMemo(() => {
    const targetId =
      hintArrowId && hintTier >= 2
        ? hintArrowId
        : showGuides
          ? (hoveredId ?? selectedArrowId)
          : null;
    if (!targetId) return null;
    const arrow = activeArrows.find((a) => a.id === targetId);
    if (!arrow) return null;

    const result = traceArrowRay(arrow, activeArrows, level.rows, level.cols);
    const head = cellCenter(getArrowHead(arrow), cellSize, padding);
    const delta = DIR_DELTAS[result.direction];

    let endX = head.x;
    let endY = head.y;
    if (result.clear) {
      if (result.direction === 'RIGHT') endX = boardWidth - 4;
      if (result.direction === 'LEFT') endX = 4;
      if (result.direction === 'DOWN') endY = boardHeight - 4;
      if (result.direction === 'UP') endY = 4;
    } else if (result.blockerCell) {
      const bc = cellCenter(result.blockerCell, cellSize, padding);
      endX = bc.x - delta.col * (cellSize * 0.24);
      endY = bc.y - delta.row * (cellSize * 0.24);
    }

    const isHintRay = hintArrowId === targetId && hintTier >= 2;
    return {
      start: head,
      end: { x: endX, y: endY },
      clear: result.clear,
      isHintRay,
      color: isHintRay ? '#B45309' : result.clear ? '#0F766E' : '#C23B2B',
    };
  }, [
    hintArrowId,
    hintTier,
    showGuides,
    hoveredId,
    selectedArrowId,
    activeArrows,
    level.rows,
    level.cols,
    cellSize,
    padding,
    boardWidth,
    boardHeight,
  ]);

  // Collision ray line when a blocked arrow was clicked
  const blockedRay = useMemo(() => {
    if (!blockedFeedback || !blockedFeedback.blockerCell) return null;
    const arrow = activeArrows.find((a) => a.id === blockedFeedback.arrowId);
    if (!arrow) return null;
    const head = cellCenter(getArrowHead(arrow), cellSize, padding);
    const target = cellCenter(blockedFeedback.blockerCell, cellSize, padding);
    return { head, target };
  }, [blockedFeedback, activeArrows, cellSize, padding]);

  // Drive serpentine slither-out exit animation & pooled particles via requestAnimationFrame
  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (exitingGeoms.length === 0 && particlesRef.current.length === 0) {
      return;
    }

    let rafId = 0;
    let lastTime = performance.now();

    const spawnBurst = (x: number, y: number, dir: Direction, color: string) => {
      const delta = DIR_DELTAS[dir];
      const baseAngle = Math.atan2(delta.row, delta.col);
      for (let i = 0; i < 8; i++) {
        const spread = (Math.random() - 0.5) * 1.4;
        const speed = 75 + Math.random() * 145;
        particlesRef.current.push({
          x,
          y,
          vx: Math.cos(baseAngle + spread) * speed,
          vy: Math.sin(baseAngle + spread) * speed,
          life: 0,
          maxLife: 0.34 + Math.random() * 0.2,
          size: 2.2 + Math.random() * 2.4,
          color,
        });
      }
      if (particlesRef.current.length > 36) {
        particlesRef.current = particlesRef.current.slice(-36);
      }
    };

    const tick = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;
      let needsAnotherFrame = false;

      // Update exiting arrows along their exact SVG path curves
      for (const geom of exitingGeoms) {
        const { item, edgePt, delta } = geom;
        const id = item.arrow.id;
        if (completedRef.current.has(id)) continue;

        const pathEl = exitingPathRefs.current.get(id);
        const casingEl = exitingCasingRefs.current.get(id);
        const headEl = exitingHeadRefs.current.get(id);
        const tailEl = exitingTailRefs.current.get(id);
        if (!pathEl) continue;

        const elapsed = now - item.startedAt;
        const duration = prefersReduced ? 140 : item.durationMs;
        const rawT = Math.min(1, Math.max(0, elapsed / duration));

        // Smooth anticipation-free glide-out curve (snappy acceleration like a pulled ribbon)
        const eased = rawT < 0.2 ? 2.4 * rawT * rawT : 1 - Math.pow(1 - rawT, 2.25);

        const totalLen = pathEl.getTotalLength();
        const extraDist = Math.max(boardWidth, boardHeight) + 180;
        const shaftLen = Math.max(cellSize * 0.8, totalLen - extraDist);

        // Distance the head advances off the board edge
        const exitTravel =
          Math.max(boardWidth, boardHeight) + shaftLen * 0.95 + 80;
        const offset = prefersReduced ? 0 : eased * exitTravel;

        const dashArray = `${shaftLen.toFixed(1)} ${(totalLen + 400).toFixed(1)}`;
        const dashOffset = (-offset).toFixed(1);

        pathEl.style.strokeDasharray = dashArray;
        pathEl.style.strokeDashoffset = dashOffset;
        if (casingEl) {
          casingEl.style.strokeDasharray = dashArray;
          casingEl.style.strokeDashoffset = dashOffset;
        }

        const fadeOut = rawT > 0.68 ? Math.max(0, 1 - (rawT - 0.68) / 0.32) : 1;
        const opacityStr = fadeOut.toFixed(3);
        pathEl.style.opacity = opacityStr;
        if (casingEl) casingEl.style.opacity = opacityStr;

        // Position arrowhead dynamically along the rounded path
        const headDist = Math.min(totalLen - 1, Math.max(1, shaftLen + offset));
        const headPrevDist = Math.max(0, headDist - 3);
        const hp = pathEl.getPointAtLength(headDist);
        const hpPrev = pathEl.getPointAtLength(headPrevDist);
        const angleRad = Math.atan2(hp.y - hpPrev.y, hp.x - hpPrev.x);
        const angleDeg = (angleRad * 180) / Math.PI;
        if (headEl) {
          headEl.setAttribute(
            'transform',
            `translate(${hp.x.toFixed(2)}, ${hp.y.toFixed(2)}) rotate(${angleDeg.toFixed(2)}) scale(${headScale.toFixed(2)})`
          );
          headEl.style.opacity = opacityStr;
        }

        // Position tail fletch dot smoothly behind along the bends
        const tailDist = Math.min(totalLen - 1, Math.max(0, offset));
        const tp = pathEl.getPointAtLength(tailDist);
        if (tailEl) {
          tailEl.setAttribute('cx', tp.x.toFixed(2));
          tailEl.setAttribute('cy', tp.y.toFixed(2));
          tailEl.style.opacity = opacityStr;
        }

        // Trigger ink dust burst when arrowhead crosses the board edge
        if (!spawnedExitBurstsRef.current.has(id) && !prefersReduced) {
          const crossed =
            (delta.col > 0 && hp.x >= edgePt.x - 4) ||
            (delta.col < 0 && hp.x <= edgePt.x + 4) ||
            (delta.row > 0 && hp.y >= edgePt.y - 4) ||
            (delta.row < 0 && hp.y <= edgePt.y + 4);
          if (crossed) {
            spawnedExitBurstsRef.current.add(id);
            spawnBurst(edgePt.x, edgePt.y, item.direction, item.arrow.color);
          }
        }

        if (rawT >= 1) {
          completedRef.current.add(id);
          onExitCompleteRef.current(id);
        } else {
          needsAnotherFrame = true;
        }
      }

      // Update pooled particles in-place
      const alive: Particle[] = [];
      for (const p of particlesRef.current) {
        p.life += dt;
        if (p.life < p.maxLife) {
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.vx *= Math.pow(0.08, dt);
          p.vy *= Math.pow(0.08, dt);
          alive.push(p);
        }
      }
      particlesRef.current = alive;

      for (let i = 0; i < 36; i++) {
        const el = particleRefs.current[i];
        if (!el) continue;
        const p = alive[i];
        if (p) {
          const t = p.life / p.maxLife;
          el.setAttribute('cx', p.x.toFixed(2));
          el.setAttribute('cy', p.y.toFixed(2));
          el.setAttribute('r', (p.size * (1 - t * 0.65)).toFixed(2));
          el.setAttribute('fill', p.color);
          el.style.opacity = ((1 - t) * 0.72).toFixed(3);
        } else {
          el.style.opacity = '0';
        }
      }

      if (alive.length > 0) {
        needsAnotherFrame = true;
      }

      if (needsAnotherFrame) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(rafId);
    };
  }, [exitingGeoms, boardWidth, boardHeight, cellSize, headScale]);

  return (
    <div
      key={boardKey}
      className={`animate-board-enter relative flex items-center justify-center ${className}`}
    >
      <svg
        viewBox={`0 0 ${boardWidth} ${boardHeight}`}
        preserveAspectRatio="xMidYMid meet"
        style={{ aspectRatio: `${boardWidth} / ${boardHeight}` }}
        className="block h-auto w-auto max-h-full max-w-full overflow-visible select-none"
        role="group"
        aria-label={`Arrow puzzle board, ${level.rows} by ${level.cols}, ${activeArrows.length} arrows remaining`}
        data-testid="puzzle-board"
        data-arrows-remaining={activeArrows.length}
      >
        <defs>
          <clipPath id={`board-clip-${level.id}`}>
            <rect x={4} y={4} width={boardWidth - 8} height={boardHeight - 8} rx={22} />
          </clipPath>
        </defs>

        {/* Crisp white architectural drafting plate */}
        <rect
          x={6}
          y={6}
          width={boardWidth - 12}
          height={boardHeight - 12}
          rx={22}
          fill="#FFFFFF"
          stroke="#CBD2D9"
          strokeWidth={1.5}
          style={{
            filter: 'drop-shadow(0 16px 28px rgba(19, 34, 56, 0.12)) drop-shadow(0 2px 6px rgba(19, 34, 56, 0.06))',
          }}
        />

        {/* Subtle corner registration marks (drafting plate craft detail) */}
        <g stroke="#CBD2D9" strokeWidth={1.25} fill="none" strokeLinecap="round" opacity={0.85}>
          <path d={`M 18 28 L 18 18 L 28 18`} />
          <path d={`M ${boardWidth - 28} 18 L ${boardWidth - 18} 18 L ${boardWidth - 18} 28`} />
          <path d={`M 18 ${boardHeight - 28} L 18 ${boardHeight - 18} L 28 ${boardHeight - 18}`} />
          <path d={`M ${boardWidth - 28} ${boardHeight - 18} L ${boardWidth - 18} ${boardHeight - 18} L ${boardWidth - 18} ${boardHeight - 28}`} />
        </g>

        {/* Playable cell drafting grid */}
        <g aria-hidden="true">
          {activeCells.map((cell) => {
            const x = padding + cell.col * cellSize;
            const y = padding + cell.row * cellSize;
            const isBlockedTarget =
              blockedFeedback?.blockerCell?.row === cell.row &&
              blockedFeedback?.blockerCell?.col === cell.col;
            return (
              <g key={posKey(cell)}>
                <rect
                  x={x + 2}
                  y={y + 2}
                  width={cellSize - 4}
                  height={cellSize - 4}
                  rx={8}
                  fill={isBlockedTarget ? 'rgba(194, 59, 43, 0.08)' : '#F5F7FA'}
                  stroke={isBlockedTarget ? '#C23B2B' : '#E5EAEF'}
                  strokeWidth={isBlockedTarget ? 1.5 : 1}
                />
                {/* Tiny centered drafting cross-dot */}
                <circle
                  cx={x + cellSize / 2}
                  cy={y + cellSize / 2}
                  r={1.6}
                  fill={isBlockedTarget ? 'rgba(194, 59, 43, 0.35)' : '#CFD7E0'}
                />
              </g>
            );
          })}
        </g>

        {/* Sightline drafting guide ray (optional toggle or Tier-2 Hint) */}
        {guideRay && (
          <g aria-hidden="true" pointerEvents="none">
            <line
              x1={guideRay.start.x}
              y1={guideRay.start.y}
              x2={guideRay.end.x}
              y2={guideRay.end.y}
              stroke={guideRay.color}
              strokeWidth={guideRay.isHintRay ? 3.5 : 2.25}
              strokeLinecap="round"
              strokeDasharray="6 6"
              opacity={guideRay.isHintRay ? 0.85 : 0.45}
              className={guideRay.isHintRay ? 'animate-ray-flow' : ''}
            />
            {guideRay.clear && (
              <circle
                cx={guideRay.end.x}
                cy={guideRay.end.y}
                r={4.5}
                fill={guideRay.color}
                opacity={guideRay.isHintRay ? 0.9 : 0.55}
              />
            )}
          </g>
        )}

        {/* Active interactive arrows */}
        <g>
          {arrowGeoms.map(({ arrow, dir, d, headPt, tailPt, angle }) => {
            const isHovered = interactive && hoveredId === arrow.id;
            const isSelected = interactive && selectedArrowId === arrow.id;
            const isHinted = hintArrowId === arrow.id;
            const isBumping = blockedFeedback?.arrowId === arrow.id;
            const isBlocker = blockedFeedback?.blockerArrowId === arrow.id;

            const bumpDelta = DIR_DELTAS[dir];
            const bumpDist = Math.min(10, cellSize * 0.16);
            const bumpStyle = isBumping
              ? ({
                  '--bump-x': `${bumpDelta.col * bumpDist}px`,
                  '--bump-y': `${bumpDelta.row * bumpDist}px`,
                } as React.CSSProperties)
              : undefined;

            const strokeColor = isBumping
              ? '#C23B2B'
              : isBlocker
                ? '#C23B2B'
                : isHinted
                  ? '#D97706'
                  : arrow.color;

            return (
              <g
                key={`${arrow.id}-${isBumping ? blockedFeedback?.startedAt : 'idle'}`}
                role={interactive ? 'button' : undefined}
                tabIndex={interactive ? 0 : undefined}
                aria-label={
                  interactive
                    ? `Arrow ${arrow.id}, pointing ${DIRECTION_LABEL[dir]}, length ${arrow.cells.length}`
                    : undefined
                }
                data-testid={`arrow-${arrow.id}`}
                data-direction={dir}
                className={`${interactive ? 'cursor-pointer focus:outline-none' : ''} ${
                  isBumping ? 'animate-arrow-bump' : ''
                }`}
                style={{
                  ...bumpStyle,
                  transition: 'filter 140ms ease, opacity 140ms ease',
                  filter:
                    isHovered || isSelected
                      ? 'drop-shadow(0 5px 8px rgba(19, 34, 56, 0.24))'
                      : 'none',
                }}
                onPointerEnter={() => {
                  if (!interactive) return;
                  setHoveredId(arrow.id);
                  onArrowHover?.(arrow.id);
                }}
                onPointerLeave={() => {
                  if (!interactive) return;
                  setHoveredId((prev) => (prev === arrow.id ? null : prev));
                  onArrowHover?.(null);
                }}
                onClick={(e) => {
                  if (!interactive) return;
                  e.stopPropagation();
                  setHoveredId(null);
                  (e.currentTarget as unknown as { blur?: () => void }).blur?.();
                  onArrowClick(arrow.id);
                }}
                onKeyDown={(e) => {
                  if (!interactive) return;
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    e.stopPropagation();
                    onArrowClick(arrow.id);
                  }
                }}
              >
                {/* Wide invisible touch target (>= 44px equivalent) */}
                {interactive && (
                  <path
                    d={d}
                    fill="none"
                    stroke="transparent"
                    pointerEvents="stroke"
                    strokeWidth={Math.max(40, cellSize * 0.78)}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                )}

                {/* Hint / keyboard focus outer highlight aura */}
                {(isHinted || isSelected || isHovered) && (
                  <path
                    d={d}
                    fill="none"
                    stroke={isHinted ? '#F59E0B' : '#1D4ED8'}
                    strokeWidth={strokeWidth + (isHinted ? 15 : 9)}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    opacity={isHinted ? 0.52 : isSelected ? 0.26 : 0.16}
                    className={isHinted ? 'animate-hint-glow' : ''}
                  />
                )}

                {/* White drafting casing halo for clean bend separation */}
                <path
                  d={d}
                  fill="none"
                  stroke="#FFFFFF"
                  strokeWidth={casingWidth}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />

                {/* Main arrow shaft */}
                <path
                  d={d}
                  fill="none"
                  stroke={strokeColor}
                  strokeWidth={strokeWidth}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />

                {/* Tail fletch ring dot */}
                <circle
                  cx={tailPt.x}
                  cy={tailPt.y}
                  r={tailRadius + 2.2}
                  fill="#FFFFFF"
                />
                <circle
                  cx={tailPt.x}
                  cy={tailPt.y}
                  r={tailRadius}
                  fill={strokeColor}
                />
                <circle
                  cx={tailPt.x}
                  cy={tailPt.y}
                  r={Math.max(1.8, tailRadius * 0.36)}
                  fill="#FFFFFF"
                  opacity={0.85}
                />

                {/* Sharp directional arrowhead */}
                <g
                  transform={`translate(${headPt.x.toFixed(2)}, ${headPt.y.toFixed(2)}) rotate(${angle}) scale(${headScale.toFixed(2)})`}
                >
                  <path
                    d={ARROW_HEAD_PATH}
                    fill={strokeColor}
                    stroke="#FFFFFF"
                    strokeWidth={1.6}
                    strokeLinejoin="round"
                  />
                </g>
              </g>
            );
          })}
        </g>

        {/* Blocked collision ray & pulsing impact ring */}
        {blockedRay && (
          <g
            key={blockedFeedback?.startedAt}
            aria-hidden="true"
            pointerEvents="none"
          >
            <line
              x1={blockedRay.head.x}
              y1={blockedRay.head.y}
              x2={blockedRay.target.x}
              y2={blockedRay.target.y}
              stroke="#C23B2B"
              strokeWidth={3}
              strokeLinecap="round"
              strokeDasharray="5 5"
              opacity={0.88}
            />
            <circle
              cx={blockedRay.target.x}
              cy={blockedRay.target.y}
              r={cellSize * 0.34}
              fill="none"
              stroke="#C23B2B"
              strokeWidth={3}
              className="animate-blocker-pulse"
            />
            <g
              transform={`translate(${blockedRay.target.x}, ${blockedRay.target.y})`}
              stroke="#C23B2B"
              strokeWidth={2.6}
              strokeLinecap="round"
            >
              <line x1={-6} y1={-6} x2={6} y2={6} />
              <line x1={6} y1={-6} x2={-6} y2={6} />
            </g>
          </g>
        )}

        {/* Serpentine exiting arrows sliding smoothly along their own path curves */}
        <g pointerEvents="none" aria-hidden="true">
          {exitingGeoms.map(({ item, fullPath, headPt }) => (
            <g key={`exit-${item.arrow.id}`}>
              <path
                ref={(el) => {
                  if (el) exitingCasingRefs.current.set(item.arrow.id, el);
                  else exitingCasingRefs.current.delete(item.arrow.id);
                }}
                d={fullPath}
                fill="none"
                stroke="#FFFFFF"
                strokeWidth={casingWidth}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                ref={(el) => {
                  if (el) exitingPathRefs.current.set(item.arrow.id, el);
                  else exitingPathRefs.current.delete(item.arrow.id);
                }}
                d={fullPath}
                fill="none"
                stroke={item.arrow.color}
                strokeWidth={strokeWidth}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <circle
                ref={(el) => {
                  if (el) exitingTailRefs.current.set(item.arrow.id, el);
                  else exitingTailRefs.current.delete(item.arrow.id);
                }}
                cx={headPt.x}
                cy={headPt.y}
                r={tailRadius}
                fill={item.arrow.color}
              />
              <g
                ref={(el) => {
                  if (el) exitingHeadRefs.current.set(item.arrow.id, el);
                  else exitingHeadRefs.current.delete(item.arrow.id);
                }}
                transform={`translate(${headPt.x}, ${headPt.y}) scale(${headScale.toFixed(2)})`}
              >
                <path
                  d={ARROW_HEAD_PATH}
                  fill={item.arrow.color}
                  stroke="#FFFFFF"
                  strokeWidth={1.6}
                  strokeLinejoin="round"
                />
              </g>
            </g>
          ))}
        </g>

        {/* Pooled exit spark particles */}
        <g pointerEvents="none" aria-hidden="true">
          {Array.from({ length: 36 }).map((_, i) => (
            <circle
              key={`pt-${i}`}
              ref={(el) => {
                particleRefs.current[i] = el;
              }}
              cx={0}
              cy={0}
              r={2}
              fill="#1E56A0"
              style={{ opacity: 0 }}
            />
          ))}
        </g>
      </svg>
    </div>
  );
};
