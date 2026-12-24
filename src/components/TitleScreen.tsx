import React, { useState } from 'react';
import { TITLE_PREVIEW_LEVEL } from '../game/levels';
import type { GameMode } from '../game/types';
import { GameBoard } from './GameBoard';

interface TitleScreenProps {
  mode: GameMode;
  completedCount: number;
  totalLevels: number;
  onModeChange: (mode: GameMode) => void;
  onStart: () => void;
  onOpenLevels: () => void;
  onStartEndless: () => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  mode,
  completedCount,
  totalLevels,
  onModeChange,
  onStart,
  onOpenLevels,
  onStartEndless,
}) => {
  const [tilt, setTilt] = useState({ x: 0, y: 0 });

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width - 0.5;
    const ny = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({ x: nx * 5, y: ny * -5 });
  };

  const handlePointerLeave = () => {
    setTilt({ x: 0, y: 0 });
  };

  return (
    <main
      className="drafting-canvas relative flex h-full w-full flex-col justify-between overflow-hidden px-6 py-8 sm:px-12 lg:px-16"
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
    >
      {/* Top spacer for vertical breathing room */}
      <div className="h-4 shrink-0" aria-hidden="true" />

      {/* Center Asymmetric Split: Title/CTA over calm negative space + Live Drafting Board showcase */}
      <div className="mx-auto grid w-full max-w-[1180px] flex-1 grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-12">
        {/* Left Third: Bespoke SVG Title Lockup & Controls */}
        <section className="flex flex-col items-start justify-center lg:col-span-5">
          {/* Bespoke inline SVG Title Lockup */}
          <div className="mb-5">
            <svg
              viewBox="0 0 320 92"
              className="h-auto w-[260px] sm:w-[310px]"
              role="img"
              aria-label="Fletch"
            >
              {/* Integrated architectural arrow mark */}
              <g>
                <path
                  d="M 8 56 L 8 28 Q 8 18 18 18 L 46 18"
                  fill="none"
                  stroke="#1E56A0"
                  strokeWidth="8.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <circle cx="8" cy="56" r="5" fill="#1E56A0" />
                <circle cx="8" cy="56" r="1.9" fill="#FFFFFF" />
                <path
                  d="M 59 18 L 42 9.5 L 45.8 18 L 42 26.5 Z"
                  fill="#1E56A0"
                />
                {/* Secondary interlock stroke */}
                <path
                  d="M 28 60 L 28 40 Q 28 33 35 33 L 52 33"
                  fill="none"
                  stroke="#0E6B64"
                  strokeWidth="5.5"
                  strokeLinecap="round"
                />
                <circle cx="28" cy="60" r="3.2" fill="#0E6B64" />
                <path
                  d="M 59 33 L 49 27.8 L 51.2 33 L 49 38.2 Z"
                  fill="#0E6B64"
                />
              </g>
              {/* Geometric drafting wordmark */}
              <text
                x="78"
                y="57"
                fill="#132238"
                fontFamily="'Bricolage Grotesque', ui-sans-serif, system-ui, sans-serif"
                fontSize="56"
                fontWeight="700"
                letterSpacing="-1.8"
              >
                Fletch
              </text>
              {/* Drafting baseline rule */}
              <line x1="78" y1="69" x2="236" y2="69" stroke="#CBD2D9" strokeWidth="1.5" />
              <circle cx="236" cy="69" r="2.5" fill="#1E56A0" />
            </svg>
          </div>

          <p className="mb-7 max-w-[36ch] text-[16px] leading-relaxed text-[#48586B] text-balance">
            Slide every tangled arrow clear of the plate. Follow each bend, read the sightlines, and keep the path open.
          </p>

          {/* Interactive Mode Segmented Switch */}
          <div
            className="mb-6 inline-flex items-center gap-1 rounded-xl border border-[#D4DBE3] bg-white/85 p-1"
            role="radiogroup"
            aria-label="Game mode"
          >
            <button
              type="button"
              role="radio"
              aria-checked={mode === 'standard'}
              onClick={() => onModeChange('standard')}
              className={`cursor-pointer rounded-lg px-3.5 py-2 text-sm font-medium whitespace-nowrap transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E56A0] sm:px-4 ${
                mode === 'standard'
                  ? 'bg-[#132238] text-white shadow-sm'
                  : 'text-[#48586B] hover:text-[#132238]'
              }`}
            >
              Standard · 3 Hearts
            </button>
            <button
              type="button"
              role="radio"
              aria-checked={mode === 'zen'}
              onClick={() => onModeChange('zen')}
              className={`cursor-pointer rounded-lg px-3.5 py-2 text-sm font-medium whitespace-nowrap transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E56A0] sm:px-4 ${
                mode === 'zen'
                  ? 'bg-[#0F766E] text-white shadow-sm'
                  : 'text-[#48586B] hover:text-[#132238]'
              }`}
            >
              Zen · Unlimited
            </button>
          </div>

          {/* Primary & Secondary Actions (<= 3 menu actions total) */}
          <div className="flex flex-wrap items-center gap-2 sm:gap-3">
            <button
              type="button"
              data-start="true"
              onClick={onStart}
              className="inline-flex h-12 cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#1E56A0] px-6 text-[15px] font-semibold text-white whitespace-nowrap shadow-[0_10px_22px_-8px_rgba(30,86,160,0.55)] transition-all duration-150 hover:bg-[#174685] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E56A0] focus-visible:ring-offset-2 sm:px-8"
            >
              <span>{completedCount > 0 ? 'Continue' : 'Play'}</span>
              <svg viewBox="0 0 20 20" className="h-4 w-4" fill="currentColor" aria-hidden="true">
                <path d="M5 4l11 6-11 6V4z" />
              </svg>
            </button>

            <button
              type="button"
              onClick={onOpenLevels}
              className="inline-flex h-12 cursor-pointer items-center justify-center gap-2 rounded-xl border border-[#CBD2D9] bg-white px-4 text-[15px] font-medium text-[#132238] whitespace-nowrap transition-all duration-150 hover:border-[#9FAAB8] hover:bg-[#F8FAFC] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E56A0] sm:px-5"
            >
              <span>Plates</span>
              <span className="font-mono text-xs text-[#5B6B7E] tabular-nums">
                {completedCount}/{totalLevels}
              </span>
            </button>

            <button
              type="button"
              onClick={onStartEndless}
              className="inline-flex h-12 cursor-pointer items-center justify-center rounded-xl px-3 text-[15px] font-medium text-[#48586B] whitespace-nowrap transition-colors duration-150 hover:text-[#132238] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E56A0] sm:px-4"
            >
              Endless
            </button>
          </div>
        </section>

        {/* Right Showcase: Live Drafting Board centerpiece with subtle cursor parallax */}
        <section
          className="hidden items-center justify-center lg:col-span-7 lg:flex"
          aria-hidden="true"
        >
          <div
            className="w-full max-w-[490px] transition-transform duration-300 ease-out"
            style={{
              transform: `perspective(1200px) rotateY(${tilt.x}deg) rotateX(${tilt.y}deg)`,
            }}
          >
            <GameBoard
              level={TITLE_PREVIEW_LEVEL}
              activeArrows={TITLE_PREVIEW_LEVEL.arrows}
              exitingArrows={[]}
              blockedFeedback={null}
              hintArrowId={null}
              hintTier={0}
              selectedArrowId={null}
              showGuides={false}
              interactive={false}
              boardKey="title-preview"
              onArrowClick={() => {}}
              onExitComplete={() => {}}
            />
          </div>
        </section>
      </div>

      {/* Single flat, borderless control-hint line in bottom safe margin */}
      <footer className="flex shrink-0 items-center justify-center pt-4 text-center text-[12px] tracking-[0.02em] text-[#617082] whitespace-nowrap">
        <span className="sm:hidden">Tap arrow to launch &nbsp;·&nbsp; H Hint &nbsp;·&nbsp; Z Undo</span>
        <span className="hidden sm:inline">
          Click Arrow to Launch &nbsp;·&nbsp; Z Undo &nbsp;·&nbsp; H Hint &nbsp;·&nbsp; G Guides &nbsp;·&nbsp; Esc Pause
        </span>
      </footer>
    </main>
  );
};
