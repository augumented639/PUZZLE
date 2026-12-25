import React, { useState } from 'react';
import { TITLE_PREVIEW_LEVEL } from '../game/levels';
import type { GameMode, ThemeMode } from '../game/types';
import { GameBoard } from './GameBoard';

interface TitleScreenProps {
  mode: GameMode;
  theme: ThemeMode;
  muted: boolean;
  completedCount: number;
  totalStars: number;
  totalLevels: number;
  onModeChange: (mode: GameMode) => void;
  onToggleTheme: () => void;
  onToggleMute: () => void;
  onStart: () => void;
  onOpenLevels: () => void;
  onStartEndless: () => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  mode,
  theme,
  muted,
  completedCount,
  totalStars,
  totalLevels,
  onModeChange,
  onToggleTheme,
  onToggleMute,
  onStart,
  onOpenLevels,
  onStartEndless,
}) => {
  const [tilt, setTilt] = useState({ x: 0, y: 0 });
  const isDark = theme === 'dark';

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width - 0.5;
    const ny = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({ x: nx * 4.5, y: ny * -4.5 });
  };

  const handlePointerLeave = () => {
    setTilt({ x: 0, y: 0 });
  };

  return (
    <main
      className="drafting-canvas relative flex h-full w-full flex-col justify-between overflow-hidden px-6 py-6 sm:px-12 lg:px-16"
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
    >
      {/* Top-right compact utility pair (Theme + Sound) */}
      <div className="relative z-20 flex shrink-0 items-center justify-end gap-2">
        <button
          type="button"
          onClick={onToggleMute}
          aria-label={muted ? 'Unmute sound' : 'Mute sound'}
          title={muted ? 'Unmute sound' : 'Mute sound'}
          className="inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl border border-[#CBD4DF] bg-white/90 text-[#132238] transition-all duration-150 hover:bg-white active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E56A0] dark:border-[#2A3A51] dark:bg-[#182334]/90 dark:text-[#E2E8F0] dark:hover:bg-[#1F2E44]"
        >
          {muted ? (
            <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M11 5L6 9H2v6h4l5 4V5Z" />
              <line x1="22" y1="9" x2="16" y2="15" />
              <line x1="16" y1="9" x2="22" y2="15" />
            </svg>
          ) : (
            <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M11 5L6 9H2v6h4l5 4V5Z" />
              <path d="M15.5 8.5a5 5 0 0 1 0 7" />
              <path d="M19 5a9 9 0 0 1 0 14" />
            </svg>
          )}
        </button>

        <button
          type="button"
          onClick={onToggleTheme}
          aria-label={isDark ? 'Switch to light drafting paper' : 'Switch to dark blueprint mode'}
          title={isDark ? 'Light theme' : 'Dark theme'}
          className="inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl border border-[#CBD4DF] bg-white/90 text-[#132238] transition-all duration-150 hover:bg-white active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E56A0] dark:border-[#2A3A51] dark:bg-[#182334]/90 dark:text-[#E2E8F0] dark:hover:bg-[#1F2E44]"
        >
          {isDark ? (
            <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <circle cx="12" cy="12" r="4" />
              <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
            </svg>
          ) : (
            <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z" />
            </svg>
          )}
        </button>
      </div>

      {/* Center Asymmetric Split: Title/CTA over calm negative space + Interactive Live Drafting Board */}
      <div className="mx-auto grid w-full max-w-[1200px] flex-1 grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-12">
        {/* Left Third: Bespoke SVG Title Lockup & Actions */}
        <section className="flex flex-col items-start justify-center lg:col-span-5">
          {/* Bespoke inline SVG Title Lockup */}
          <div className="mb-5">
            <svg
              viewBox="0 0 264 90"
              className="h-auto w-[248px] sm:w-[292px]"
              role="img"
              aria-label="Fletch"
            >
              {/* Integrated architectural arrow mark */}
              <g>
                <path
                  d="M 8 56 L 8 28 Q 8 18 18 18 L 46 18"
                  fill="none"
                  stroke={isDark ? '#5EA0F5' : '#1E56A0'}
                  strokeWidth="8.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <circle cx="8" cy="56" r="5" fill={isDark ? '#5EA0F5' : '#1E56A0'} />
                <circle cx="8" cy="56" r="1.9" fill={isDark ? '#0F1723' : '#FFFFFF'} />
                <path
                  d="M 59 18 L 42 9.5 L 45.8 18 L 42 26.5 Z"
                  fill={isDark ? '#5EA0F5' : '#1E56A0'}
                />
                {/* Secondary interlock stroke */}
                <path
                  d="M 28 60 L 28 40 Q 28 33 35 33 L 52 33"
                  fill="none"
                  stroke={isDark ? '#38C8B8' : '#0E6B64'}
                  strokeWidth="5.5"
                  strokeLinecap="round"
                />
                <circle cx="28" cy="60" r="3.2" fill={isDark ? '#38C8B8' : '#0E6B64'} />
                <path
                  d="M 59 33 L 49 27.8 L 51.2 33 L 49 38.2 Z"
                  fill={isDark ? '#38C8B8' : '#0E6B64'}
                />
              </g>
              {/* Geometric drafting wordmark */}
              <text
                x="78"
                y="57"
                fill={isDark ? '#EEF2F7' : '#132238'}
                fontFamily="'Bricolage Grotesque', ui-sans-serif, system-ui, sans-serif"
                fontSize="56"
                fontWeight="700"
                letterSpacing="-1.8"
              >
                Fletch
              </text>
              {/* Precision baseline rule flush with wordmark */}
              <line
                x1="78"
                y1="69"
                x2="236"
                y2="69"
                stroke={isDark ? '#32455E' : '#C2CCD8'}
                strokeWidth="1.5"
              />
              <circle cx="236" cy="69" r="2.6" fill={isDark ? '#5EA0F5' : '#1E56A0'} />
            </svg>
          </div>

          <p className="mb-7 max-w-[36ch] text-[16px] leading-relaxed text-[#48586B] text-balance dark:text-[#A9B7C9]">
            Slide every tangled arrow clear of the plate. Follow each bend, read the sightlines, and keep the path open.
          </p>

          {/* Interactive Mode Segmented Switch with crisp affordance icons */}
          <div
            className="mb-6 inline-flex items-center gap-1 rounded-xl border border-[#CBD4DF] bg-white/90 p-1 shadow-xs dark:border-[#2A3A51] dark:bg-[#182334]/90"
            role="radiogroup"
            aria-label="Game mode"
          >
            <button
              type="button"
              role="radio"
              aria-checked={mode === 'standard'}
              onClick={() => onModeChange('standard')}
              className={`inline-flex cursor-pointer items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-medium whitespace-nowrap transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E56A0] sm:px-4 ${
                mode === 'standard'
                  ? 'bg-[#132238] text-white shadow-sm dark:bg-[#EEF2F7] dark:text-[#0F1723]'
                  : 'text-[#48586B] hover:text-[#132238] dark:text-[#98A8BD] dark:hover:text-[#EEF2F7]'
              }`}
            >
              <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="currentColor" aria-hidden="true">
                <path d="M12 20.5s-7.5-4.9-7.5-10.3A4.5 4.5 0 0 1 12 7a4.5 4.5 0 0 1 7.5 3.2c0 5.4-7.5 10.3-7.5 10.3Z" />
              </svg>
              <span>Standard · 3 Hearts</span>
            </button>
            <button
              type="button"
              role="radio"
              aria-checked={mode === 'zen'}
              onClick={() => onModeChange('zen')}
              className={`inline-flex cursor-pointer items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-medium whitespace-nowrap transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E56A0] sm:px-4 ${
                mode === 'zen'
                  ? 'bg-[#0F766E] text-white shadow-sm dark:bg-[#2DD4BF] dark:text-[#082F2C]'
                  : 'text-[#48586B] hover:text-[#132238] dark:text-[#98A8BD] dark:hover:text-[#EEF2F7]'
              }`}
            >
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" aria-hidden="true">
                <path d="M18.178 8c5.096 0 5.096 8 0 8-5.095 0-7.133-8-12.739-8-4.585 0-4.585 8 0 8 5.606 0 7.644-8 12.74-8Z" />
              </svg>
              <span>Zen</span>
            </button>
          </div>

          {/* Primary & Secondary Actions */}
          <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
            <button
              type="button"
              data-start="true"
              onClick={onStart}
              className="btn-primary-tactile group inline-flex h-12 cursor-pointer items-center justify-center gap-2.5 rounded-xl bg-[#1E56A0] px-6 text-[15px] font-semibold text-white whitespace-nowrap transition-all duration-150 hover:bg-[#174685] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E56A0] focus-visible:ring-offset-2 sm:px-8 dark:bg-[#3B7CD4] dark:hover:bg-[#4F8EE0] dark:focus-visible:ring-offset-[#0F1723]"
            >
              <span>{completedCount > 0 ? 'Continue' : 'Play'}</span>
              <svg
                viewBox="0 0 20 20"
                className="h-4 w-4 transition-transform duration-150 group-hover:translate-x-0.5"
                fill="currentColor"
                aria-hidden="true"
              >
                <path d="M5 4l11 6-11 6V4z" />
              </svg>
            </button>

            <button
              type="button"
              onClick={onOpenLevels}
              className="inline-flex h-12 cursor-pointer items-center justify-center gap-2 rounded-xl border border-[#CBD4DF] bg-white px-4 text-[15px] font-medium text-[#132238] whitespace-nowrap shadow-xs transition-all duration-150 hover:border-[#9FAAB8] hover:bg-[#F8FAFC] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E56A0] sm:px-5 dark:border-[#2A3A51] dark:bg-[#182334] dark:text-[#EEF2F7] dark:hover:border-[#3E526E] dark:hover:bg-[#1F2E44]"
            >
              <span>Plates</span>
              <span className="font-mono text-xs text-[#617082] tabular-nums dark:text-[#8DA0B8]">
                {completedCount}/{totalLevels}
              </span>
            </button>

            <button
              type="button"
              onClick={onStartEndless}
              className="inline-flex h-12 cursor-pointer items-center justify-center rounded-xl px-3 text-[15px] font-medium text-[#48586B] whitespace-nowrap transition-colors duration-150 hover:text-[#132238] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E56A0] sm:px-4 dark:text-[#98A8BD] dark:hover:text-[#EEF2F7]"
            >
              Endless
            </button>
          </div>

          {/* Quiet unboxed progress summary when player has earned stars */}
          {totalStars > 0 && (
            <div className="mt-5 flex items-center gap-2 text-xs text-[#617082] tabular-nums dark:text-[#8DA0B8]">
              <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 text-amber-500" fill="currentColor" aria-hidden="true">
                <path d="M12 2.6l2.85 5.77 6.37.93-4.61 4.49 1.09 6.35L12 17.15l-5.7 2.99 1.09-6.35-4.61-4.49 6.37-.93L12 2.6Z" />
              </svg>
              <span>
                {totalStars} / {totalLevels * 3} stars earned
              </span>
            </div>
          )}
        </section>

        {/* Right Showcase: Interactive Live Drafting Board framed by subtle compass hairlines */}
        <section
          className="relative hidden items-center justify-center lg:col-span-7 lg:flex"
          aria-hidden="true"
        >
          {/* Quiet architectural drafting compass arc behind the plate */}
          <svg
            viewBox="0 0 600 600"
            className="pointer-events-none absolute h-[590px] w-[590px] opacity-65"
            fill="none"
          >
            <circle
              cx="300"
              cy="300"
              r="282"
              stroke={isDark ? '#24344B' : '#CBD5E1'}
              strokeWidth="1"
              strokeDasharray="4 8"
            />
            <circle
              cx="300"
              cy="300"
              r="268"
              stroke={isDark ? '#1E2C40' : '#DCE3EC'}
              strokeWidth="0.9"
            />
            <line x1="300" y1="6" x2="300" y2="28" stroke={isDark ? '#32455E' : '#B7C2D0'} strokeWidth="1.2" />
            <line x1="300" y1="572" x2="300" y2="594" stroke={isDark ? '#32455E' : '#B7C2D0'} strokeWidth="1.2" />
            <line x1="6" y1="300" x2="28" y2="300" stroke={isDark ? '#32455E' : '#B7C2D0'} strokeWidth="1.2" />
            <line x1="572" y1="300" x2="594" y2="300" stroke={isDark ? '#32455E' : '#B7C2D0'} strokeWidth="1.2" />
          </svg>

          <div
            className="relative w-full max-w-[495px] transition-transform duration-300 ease-out"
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
              theme={theme}
              boardKey="title-preview"
              onArrowClick={() => {}}
              onExitComplete={() => {}}
            />
          </div>
        </section>
      </div>

      {/* Single flat, borderless control-hint line in bottom safe margin */}
      <footer className="flex shrink-0 items-center justify-center pt-3 text-center text-[12px] tracking-[0.02em] text-[#617082] whitespace-nowrap dark:text-[#7F91A8]">
        <span className="sm:hidden">Tap arrow to launch &nbsp;·&nbsp; H Hint &nbsp;·&nbsp; Z Undo</span>
        <span className="hidden sm:inline">
          Click Arrow to Launch &nbsp;·&nbsp; Z Undo &nbsp;·&nbsp; H Hint &nbsp;·&nbsp; G Guides &nbsp;·&nbsp; Esc Pause
        </span>
      </footer>
    </main>
  );
};
