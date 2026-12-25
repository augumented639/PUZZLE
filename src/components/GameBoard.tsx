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
import type { ArrowEntity, Direction, GridPos, LevelDef, ThemeMode } from '../game/types';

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
  theme?: ThemeMode;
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

const ARROW_HEAD_PATH = 'M 10.6 0 L -8.2 -8 L -4.4 0 L -8.2 8 Z';
const ARROW_HEAD_HIGHLIGHT = 'M 9.6 -0.3 L -6.8 -6.6 L -4.1 -0.6 Z';

/** Luminous high-contrast ink equivalents for Midnight Blueprint Slate dark mode. */
const DARK_INK_MAP: Record<string, string> = {
  '#16304D': '#7AA6DE', // Steel Blueprint
  '#1E56A0': '#5EA0F5', // Drafting Sky Cobalt
  '#0E6B64': '#38C8B8', // Luminous Verdigris
  '#2D6040': '#5EC485', // Sage Ink
  '#553D6E': '#B494D9', // Soft Iris Slate
  '#8A3B28': '#E3846B', // Warm Terracotta Chalk
};

function resolveInk(color: string, theme: ThemeMode): string {
  if (theme === 'dark') {
    return DARK_INK_MAP[color] ?? color;
  }
  return color;
}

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
  theme = 'light',
  onArrowClick,
  onArrowHover,
  onExitComplete,
  className = '',
}) => {
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const completedRef = useRef<Set<string>>(new Set());
  const exitingPathRefs = useRef<Map<string, SVGPathElement>>(new Map());
  const exitingCasingRefs = useRef<Map<string, SVGPathElement>>(new Map());
  const exitingHighlightRefs = useRef<Map<string, SVGPathElement>>(new Map());
  const exitingHeadRefs = useRef<Map<string, SVGGElement>>(new Map());
  const exitingTailRefs = useRef<Map<string, SVGCircleElement>>(new Map());
  const particleRefs = useRef<Array<SVGCircleElement | null>>([]);
  const particlesRef = useRef<Particle[]>([]);
  const spawnedExitBurstsRef = useRef<Set<string>>(new Set());
  const onExitCompleteRef = useRef(onExitComplete);
  onExitCompleteRef.current = onExitComplete;

  const isDark = theme === 'dark';

  // Theme surface tokens for crisp SVG material fidelity
  const palette = useMemo(
    () =>
      isDark
        ? {
            trayOuter: '#0F1826',
            trayStroke: '#2A3A51',
            plateFill: '#182334',
            plateRim: '#2D3F59',
            cellFill: '#121B29',
            cellStroke: '#223146',
            cellInnerHighlight: 'rgba(255,255,255,0.03)',
            cellDot: '#334660',
            casing: '#182334',
            regMark: '#3E526E',
            coordLabel: '#5A6E88',
            rivetFill: '#24344A',
            rivetRing: '#445976',
            shadowColor: 'rgba(2, 6, 14, 0.55)',
            hintStroke: '#FBBF24',
            hintGlow: '#F59E0B',
            danger: '#EF5A4A',
            teal: '#2DD4BF',
          }
        : {
            trayOuter: '#DDE4EC',
            trayStroke: '#C1CBD8',
            plateFill: '#FFFFFF',
            plateRim: '#D0D8E2',
            cellFill: '#F2F5F8',
            cellStroke: '#DFE6EE',
            cellInnerHighlight: 'rgba(255,255,255,0.85)',
            cellDot: '#C2CDD9',
            casing: '#FFFFFF',
            regMark: '#B5C0CE',
            coordLabel: '#8C9AAB',
            rivetFill: '#EEF2F6',
            rivetRing: '#BFC9D5',
            shadowColor: 'rgba(19, 34, 56, 0.16)',
            hintStroke: '#D97706',
            hintGlow: '#F59E0B',
            danger: '#C23B2B',
            teal: '#0F766E',
          },
    [isDark]
  );

  // Responsive SVG geometry in crisp logical coordinates
  const maxDim = Math.max(level.rows, level.cols);
  const cellSize = maxDim <= 4 ? 76 : maxDim <= 5 ? 68 : maxDim <= 6 ? 60 : maxDim <= 7 ? 54 : 48;
  const padding = 34;
  const boardWidth = level.cols * cellSize + padding * 2;
  const boardHeight = level.rows * cellSize + padding * 2;
  const strokeWidth = Math.max(8.5, Math.min(13.2, cellSize * 0.195));
  const casingWidth = strokeWidth + 6;
  const cornerRadius = cellSize * 0.3;
  const headScale = strokeWidth / 7.8;
  const tailRadius = strokeWidth * 0.44;
  const isClearingFinal = activeArrows.length === 0 && exitingArrows.length > 0;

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
      return { arrow, dir, d, headPt, tailPt, angle, ink: resolveInk(arrow.color, theme) };
    });
  }, [activeArrows, cellSize, padding, strokeWidth, cornerRadius, theme]);

  // Precompute exiting arrow spline geometries extending well beyond the plate border
  const exitingGeoms = useMemo(() => {
    const extraDist = Math.max(boardWidth, boardHeight) + 190;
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
        ink: resolveInk(item.arrow.color, theme),
      };
    });
  }, [exitingArrows, cellSize, padding, boardWidth, boardHeight, cornerRadius, theme]);

  // Subtle sightline ray for hovered/selected/hinted arrow (also active on Title showcase hover!)
  const guideRay = useMemo(() => {
    const targetId =
      hintArrowId && hintTier >= 2
        ? hintArrowId
        : showGuides || !interactive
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
      color: isHintRay ? palette.hintStroke : result.clear ? palette.teal : palette.danger,
    };
  }, [
    hintArrowId,
    hintTier,
    showGuides,
    interactive,
    hoveredId,
    selectedArrowId,
    activeArrows,
    level.rows,
    level.cols,
    cellSize,
    padding,
    boardWidth,
    boardHeight,
    palette,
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
      for (let i = 0; i < 10; i++) {
        const spread = (Math.random() - 0.5) * 1.35;
        const speed = 80 + Math.random() * 160;
        particlesRef.current.push({
          x,
          y,
          vx: Math.cos(baseAngle + spread) * speed,
          vy: Math.sin(baseAngle + spread) * speed,
          life: 0,
          maxLife: 0.36 + Math.random() * 0.22,
          size: 2.2 + Math.random() * 2.6,
          color,
        });
      }
      if (particlesRef.current.length > 40) {
        particlesRef.current = particlesRef.current.slice(-40);
      }
    };

    const tick = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;
      let needsAnotherFrame = false;

      for (const geom of exitingGeoms) {
        const { item, edgePt, delta, ink } = geom;
        const id = item.arrow.id;
        if (completedRef.current.has(id)) continue;

        const pathEl = exitingPathRefs.current.get(id);
        const casingEl = exitingCasingRefs.current.get(id);
        const highlightEl = exitingHighlightRefs.current.get(id);
        const headEl = exitingHeadRefs.current.get(id);
        const tailEl = exitingTailRefs.current.get(id);
        if (!pathEl) continue;

        const elapsed = now - item.startedAt;
        const duration = prefersReduced ? 140 : item.durationMs;
        const rawT = Math.min(1, Math.max(0, elapsed / duration));

        const eased = rawT < 0.2 ? 2.4 * rawT * rawT : 1 - Math.pow(1 - rawT, 2.25);

        const totalLen = pathEl.getTotalLength();
        const extraDist = Math.max(boardWidth, boardHeight) + 190;
        const shaftLen = Math.max(cellSize * 0.8, totalLen - extraDist);
        const exitTravel = Math.max(boardWidth, boardHeight) + shaftLen * 0.95 + 80;
        const offset = prefersReduced ? 0 : eased * exitTravel;

        const dashArray = `${shaftLen.toFixed(1)} ${(totalLen + 420).toFixed(1)}`;
        const dashOffset = (-offset).toFixed(1);

        pathEl.style.strokeDasharray = dashArray;
        pathEl.style.strokeDashoffset = dashOffset;
        if (casingEl) {
          casingEl.style.strokeDasharray = dashArray;
          casingEl.style.strokeDashoffset = dashOffset;
        }
        if (highlightEl) {
          highlightEl.style.strokeDasharray = dashArray;
          highlightEl.style.strokeDashoffset = dashOffset;
        }

        const fadeOut = rawT > 0.68 ? Math.max(0, 1 - (rawT - 0.68) / 0.32) : 1;
        const opacityStr = fadeOut.toFixed(3);
        pathEl.style.opacity = opacityStr;
        if (casingEl) casingEl.style.opacity = opacityStr;
        if (highlightEl) highlightEl.style.opacity = (fadeOut * 0.28).toFixed(3);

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

        const tailDist = Math.min(totalLen - 1, Math.max(0, offset));
        const tp = pathEl.getPointAtLength(tailDist);
        if (tailEl) {
          tailEl.setAttribute('cx', tp.x.toFixed(2));
          tailEl.setAttribute('cy', tp.y.toFixed(2));
          tailEl.style.opacity = opacityStr;
        }

        if (!spawnedExitBurstsRef.current.has(id) && !prefersReduced) {
          const crossed =
            (delta.col > 0 && hp.x >= edgePt.x - 4) ||
            (delta.col < 0 && hp.x <= edgePt.x + 4) ||
            (delta.row > 0 && hp.y >= edgePt.y - 4) ||
            (delta.row < 0 && hp.y <= edgePt.y + 4);
          if (crossed) {
            spawnedExitBurstsRef.current.add(id);
            spawnBurst(edgePt.x, edgePt.y, item.direction, ink);
          }
        }

        if (rawT >= 1) {
          completedRef.current.add(id);
          onExitCompleteRef.current(id);
        } else {
          needsAnotherFrame = true;
        }
      }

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

      for (let i = 0; i < 40; i++) {
        const el = particleRefs.current[i];
        if (!el) continue;
        const p = alive[i];
        if (p) {
          const t = p.life / p.maxLife;
          el.setAttribute('cx', p.x.toFixed(2));
          el.setAttribute('cy', p.y.toFixed(2));
          el.setAttribute('r', (p.size * (1 - t * 0.65)).toFixed(2));
          el.setAttribute('fill', p.color);
          el.style.opacity = ((1 - t) * 0.8).toFixed(3);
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

  const cornerPositions = [
    { x: 15, y: 15 },
    { x: boardWidth - 15, y: 15 },
    { x: 15, y: boardHeight - 15 },
    { x: boardWidth - 15, y: boardHeight - 15 },
  ];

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
          <linearGradient id={`plate-sheen-${level.id}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={isDark ? '#1E2C42' : '#FFFFFF'} />
            <stop offset="100%" stopColor={isDark ? '#152030' : '#F8FAFC'} />
          </linearGradient>
        </defs>

        {/* Grounded victory shimmer border when clearing the final arrow */}
        {isClearingFinal && (
          <rect
            x={2}
            y={2}
            width={boardWidth - 4}
            height={boardHeight - 4}
            rx={26}
            fill="none"
            stroke={palette.teal}
            strokeWidth={3.5}
            className="animate-plate-victory"
          />
        )}

        {/* Outer sculpted drafting tray rim */}
        <rect
          x={2}
          y={4}
          width={boardWidth - 4}
          height={boardHeight - 4}
          rx={26}
          fill={palette.trayOuter}
          stroke={palette.trayStroke}
          strokeWidth={1.25}
          style={{
            filter: `drop-shadow(0 22px 36px ${palette.shadowColor}) drop-shadow(0 4px 10px ${palette.shadowColor})`,
          }}
        />

        {/* Inner recessed archival plate surface */}
        <rect
          x={7}
          y={7}
          width={boardWidth - 14}
          height={boardHeight - 14}
          rx={21}
          fill={`url(#plate-sheen-${level.id})`}
          stroke={palette.plateRim}
          strokeWidth={1.25}
        />

        {/* Quiet corner drafting rivets */}
        <g aria-hidden="true">
          {cornerPositions.map((pt, i) => (
            <g key={i}>
              <circle
                cx={pt.x}
                cy={pt.y}
                r={3.2}
                fill={palette.rivetFill}
                stroke={palette.rivetRing}
                strokeWidth={1}
              />
              <circle
                cx={pt.x - 0.6}
                cy={pt.y - 0.6}
                r={0.9}
                fill={isDark ? 'rgba(255,255,255,0.22)' : 'rgba(255,255,255,0.9)'}
              />
            </g>
          ))}
        </g>

        {/* Precision coordinate indices along recessed border */}
        <g
          aria-hidden="true"
          fontFamily="'IBM Plex Mono', ui-monospace, monospace"
          fontSize="8.5"
          fontWeight="500"
          fill={palette.coordLabel}
          textAnchor="middle"
        >
          {Array.from({ length: level.cols }).map((_, c) => (
            <text
              key={`col-${c}`}
              x={padding + (c + 0.5) * cellSize}
              y={23}
              opacity={0.78}
            >
              {String.fromCharCode(65 + c)}
            </text>
          ))}
          {Array.from({ length: level.rows }).map((_, r) => (
            <text
              key={`row-${r}`}
              x={20}
              y={padding + (r + 0.5) * cellSize + 3}
              opacity={0.78}
            >
              {r + 1}
            </text>
          ))}
        </g>

        {/* Playable recessed cell drafting sockets */}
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
                  x={x + 2.5}
                  y={y + 2.5}
                  width={cellSize - 5}
                  height={cellSize - 5}
                  rx={9}
                  fill={isBlockedTarget ? 'rgba(194, 59, 43, 0.12)' : palette.cellFill}
                  stroke={isBlockedTarget ? palette.danger : palette.cellStroke}
                  strokeWidth={isBlockedTarget ? 1.6 : 1}
                />
                {/* Subtle inner bottom edge light for recessed socket depth */}
                <line
                  x1={x + 11}
                  y1={y + cellSize - 3.5}
                  x2={x + cellSize - 11}
                  y2={y + cellSize - 3.5}
                  stroke={palette.cellInnerHighlight}
                  strokeWidth={1}
                  strokeLinecap="round"
                />
                {/* Fine precision crosshair dot */}
                <g opacity={isBlockedTarget ? 0.55 : 0.72}>
                  <line
                    x1={x + cellSize / 2 - 2.6}
                    y1={y + cellSize / 2}
                    x2={x + cellSize / 2 + 2.6}
                    y2={y + cellSize / 2}
                    stroke={isBlockedTarget ? palette.danger : palette.cellDot}
                    strokeWidth={1}
                    strokeLinecap="round"
                  />
                  <line
                    x1={x + cellSize / 2}
                    y1={y + cellSize / 2 - 2.6}
                    x2={x + cellSize / 2}
                    y2={y + cellSize / 2 + 2.6}
                    stroke={isBlockedTarget ? palette.danger : palette.cellDot}
                    strokeWidth={1}
                    strokeLinecap="round"
                  />
                </g>
              </g>
            );
          })}
        </g>

        {/* Sightline drafting guide ray (optional toggle, showcase hover, or Tier-2 Hint) */}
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
              opacity={guideRay.isHintRay ? 0.9 : 0.5}
              className={guideRay.isHintRay ? 'animate-ray-flow' : ''}
            />
            {guideRay.clear && (
              <g>
                <circle
                  cx={guideRay.end.x}
                  cy={guideRay.end.y}
                  r={guideRay.isHintRay ? 5.5 : 4.2}
                  fill={guideRay.color}
                  opacity={guideRay.isHintRay ? 0.92 : 0.62}
                />
                {guideRay.isHintRay && (
                  <circle
                    cx={guideRay.end.x}
                    cy={guideRay.end.y}
                    r={10}
                    fill="none"
                    stroke={guideRay.color}
                    strokeWidth={1.6}
                    opacity={0.4}
                    className="animate-blocker-pulse"
                  />
                )}
              </g>
            )}
          </g>
        )}

        {/* Active sculpted tactile arrows */}
        <g>
          {arrowGeoms.map(({ arrow, dir, d, headPt, tailPt, angle, ink }) => {
            const isHovered = hoveredId === arrow.id;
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
              ? palette.danger
              : isBlocker
                ? palette.danger
                : isHinted
                  ? palette.hintStroke
                  : ink;

            const liftY = (isHovered || isSelected) && !isBumping ? -1.4 : 0;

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
                className={`${interactive ? 'cursor-pointer focus:outline-none' : 'cursor-default'} ${
                  isBumping ? 'animate-arrow-bump' : ''
                }`}
                style={{
                  ...bumpStyle,
                  transition: 'transform 140ms cubic-bezier(0.16, 1, 0.3, 1)',
                  transform: !isBumping && liftY !== 0 ? `translate(0px, ${liftY}px)` : undefined,
                }}
                onPointerEnter={() => {
                  setHoveredId(arrow.id);
                  onArrowHover?.(arrow.id);
                }}
                onPointerLeave={() => {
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

                {/* Hint / keyboard focus / hover outer highlight aura */}
                {(isHinted || isSelected || (isHovered && interactive)) && (
                  <path
                    d={d}
                    fill="none"
                    stroke={isHinted ? palette.hintGlow : isDark ? '#60A5FA' : '#1D4ED8'}
                    strokeWidth={strokeWidth + (isHinted ? 15 : 10)}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    opacity={isHinted ? 0.48 : isSelected ? 0.28 : 0.16}
                    className={isHinted ? 'animate-hint-glow' : ''}
                  />
                )}

                {/* Grounded contact drop shadow cast slightly down-right */}
                <g
                  transform={`translate(0, ${isHovered || isSelected ? 3.8 : 2.3})`}
                  opacity={isDark ? 0.55 : isHovered || isSelected ? 0.24 : 0.15}
                  style={{ transition: 'transform 140ms ease, opacity 140ms ease' }}
                >
                  <path
                    d={d}
                    fill="none"
                    stroke="#0A1424"
                    strokeWidth={strokeWidth + 1}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <circle cx={tailPt.x} cy={tailPt.y} r={tailRadius + 0.5} fill="#0A1424" />
                  <g
                    transform={`translate(${headPt.x.toFixed(2)}, ${headPt.y.toFixed(2)}) rotate(${angle}) scale(${headScale.toFixed(2)})`}
                  >
                    <path d={ARROW_HEAD_PATH} fill="#0A1424" />
                  </g>
                </g>

                {/* Plate-matched casing halo for crisp bend separation */}
                <path
                  d={d}
                  fill="none"
                  stroke={palette.casing}
                  strokeWidth={casingWidth}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />

                {/* Main lacquered arrow shaft */}
                <path
                  d={d}
                  fill="none"
                  stroke={strokeColor}
                  strokeWidth={strokeWidth}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />

                {/* Satin specular top highlight ribbon */}
                <path
                  d={d}
                  fill="none"
                  stroke="#FFFFFF"
                  strokeWidth={Math.max(2, strokeWidth * 0.22)}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  opacity={isDark ? 0.34 : 0.28}
                />

                {/* Machined tail fletch pin */}
                <circle
                  cx={tailPt.x}
                  cy={tailPt.y}
                  r={tailRadius + 2.3}
                  fill={palette.casing}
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
                  r={Math.max(2, tailRadius * 0.4)}
                  fill="#FFFFFF"
                  opacity={isDark ? 0.92 : 0.88}
                />

                {/* Chamfered directional arrowhead with dual-tone gloss facet */}
                <g
                  transform={`translate(${headPt.x.toFixed(2)}, ${headPt.y.toFixed(2)}) rotate(${angle}) scale(${headScale.toFixed(2)})`}
                >
                  <path
                    d={ARROW_HEAD_PATH}
                    fill={strokeColor}
                    stroke={palette.casing}
                    strokeWidth={1.65}
                    strokeLinejoin="round"
                  />
                  <path
                    d={ARROW_HEAD_HIGHLIGHT}
                    fill="#FFFFFF"
                    opacity={isDark ? 0.26 : 0.2}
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
              stroke={palette.danger}
              strokeWidth={3}
              strokeLinecap="round"
              strokeDasharray="5 5"
              opacity={0.92}
            />
            <circle
              cx={blockedRay.target.x}
              cy={blockedRay.target.y}
              r={cellSize * 0.34}
              fill="none"
              stroke={palette.danger}
              strokeWidth={3}
              className="animate-blocker-pulse"
            />
            <g
              transform={`translate(${blockedRay.target.x}, ${blockedRay.target.y})`}
              stroke={palette.danger}
              strokeWidth={2.7}
              strokeLinecap="round"
            >
              <line x1={-6} y1={-6} x2={6} y2={6} />
              <line x1={6} y1={-6} x2={-6} y2={6} />
            </g>
          </g>
        )}

        {/* Serpentine exiting arrows sliding smoothly along their own path curves */}
        <g pointerEvents="none" aria-hidden="true">
          {exitingGeoms.map(({ item, fullPath, headPt, ink }) => (
            <g key={`exit-${item.arrow.id}`}>
              <path
                ref={(el) => {
                  if (el) exitingCasingRefs.current.set(item.arrow.id, el);
                  else exitingCasingRefs.current.delete(item.arrow.id);
                }}
                d={fullPath}
                fill="none"
                stroke={palette.casing}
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
                stroke={ink}
                strokeWidth={strokeWidth}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                ref={(el) => {
                  if (el) exitingHighlightRefs.current.set(item.arrow.id, el);
                  else exitingHighlightRefs.current.delete(item.arrow.id);
                }}
                d={fullPath}
                fill="none"
                stroke="#FFFFFF"
                strokeWidth={Math.max(2, strokeWidth * 0.22)}
                strokeLinecap="round"
                strokeLinejoin="round"
                opacity={0.28}
              />
              <circle
                ref={(el) => {
                  if (el) exitingTailRefs.current.set(item.arrow.id, el);
                  else exitingTailRefs.current.delete(item.arrow.id);
                }}
                cx={headPt.x}
                cy={headPt.y}
                r={tailRadius}
                fill={ink}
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
                  fill={ink}
                  stroke={palette.casing}
                  strokeWidth={1.6}
                  strokeLinejoin="round"
                />
              </g>
            </g>
          ))}
        </g>

        {/* Pooled exit spark particles */}
        <g pointerEvents="none" aria-hidden="true">
          {Array.from({ length: 40 }).map((_, i) => (
            <circle
              key={`pt-${i}`}
              ref={(el) => {
                particleRefs.current[i] = el;
              }}
              cx={0}
              cy={0}
              r={2}
              fill={palette.teal}
              style={{ opacity: 0 }}
            />
          ))}
        </g>
      </svg>
    </div>
  );
};
