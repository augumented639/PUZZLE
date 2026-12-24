import React from 'react';
import type { GameMode, LevelDef } from '../game/types';

interface HudBarProps {
  level: LevelDef;
  remainingCount: number;
  heartsLeft: number;
  maxHearts: number;
  lastHeartCrackAt: number;
  mistakes: number;
  moves: number;
  combo: number;
  elapsedSeconds: number;
  mode: GameMode;
  canUndo: boolean;
  showGuides: boolean;
  muted: boolean;
  hintTier: 0 | 1 | 2;
  onHint: () => void;
  onUndo: () => void;
  onToggleGuides: () => void;
  onRestart: () => void;
  onToggleMute: () => void;
  onPause: () => void;
}

function formatClock(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(s / 60);
  const secs = s % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

/** 3-state discrete Heart vitality socket (Full, Cracked-impact, Empty hollow socket). */
const HeartSocket: React.FC<{ filled: boolean; cracking: boolean }> = ({ filled, cracking }) => (
  <svg
    viewBox="0 0 24 24"
    className={`h-5 w-5 transition-transform duration-200 ${cracking ? 'animate-heart-crack' : ''}`}
    aria-hidden="true"
  >
    <path
      d="M12 20.2C12 20.2 4 15 4 9.2C4 6.5 6.1 4.5 8.6 4.5C10.2 4.5 11.4 5.3 12 6.5C12.6 5.3 13.8 4.5 15.4 4.5C17.9 4.5 20 6.5 20 9.2C20 15 12 20.2 12 20.2Z"
      fill={filled ? '#C23B2B' : '#F1F3F5'}
      stroke={filled ? '#7E241A' : '#B0BAC6'}
      strokeWidth={1.7}
      strokeLinejoin="round"
    />
    {filled ? (
      <path
        d="M7.6 8.2C8 7.3 8.8 6.8 9.7 6.8"
        stroke="rgba(255,255,255,0.65)"
        strokeWidth={1.5}
        strokeLinecap="round"
        fill="none"
      />
    ) : (
      <path
        d="M10.5 8.5L13 11.8L11.2 13.8"
        stroke="#B0BAC6"
        strokeWidth={1.2}
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
    )}
  </svg>
);

const IconBtn: React.FC<{
  label: string;
  title: string;
  disabled?: boolean;
  active?: boolean;
  onClick: () => void;
  children: React.ReactNode;
}> = ({ label, title, disabled = false, active = false, onClick, children }) => (
  <button
    type="button"
    tabIndex={-1}
    disabled={disabled}
    aria-label={label}
    aria-pressed={active ? true : undefined}
    title={title}
    onClick={(e) => {
      e.currentTarget.blur();
      onClick();
    }}
    className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E56A0] ${
      disabled
        ? 'cursor-not-allowed border-transparent bg-transparent text-[#B0BAC6]'
        : active
          ? 'cursor-pointer border-[#1E56A0]/30 bg-[#1E56A0]/10 text-[#1E56A0]'
          : 'cursor-pointer border-[#E2E7EE] bg-white text-[#132238] hover:border-[#CBD2D9] hover:bg-[#F5F7FA] active:scale-95'
    }`}
  >
    {children}
  </button>
);

export const HudBar: React.FC<HudBarProps> = ({
  level,
  remainingCount,
  heartsLeft,
  maxHearts,
  lastHeartCrackAt,
  mistakes,
  moves,
  combo,
  elapsedSeconds,
  mode,
  canUndo,
  showGuides,
  muted,
  hintTier,
  onHint,
  onUndo,
  onToggleGuides,
  onRestart,
  onToggleMute,
  onPause,
}) => {
  const totalCount = level.arrows.length;

  return (
    <header
      className="hud-surface pointer-events-auto relative z-20 mx-auto flex w-full max-w-[960px] flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#DCE2E9] px-4 py-2.5 sm:flex-nowrap sm:px-5"
      aria-label="Game status and controls"
    >
      {/* Left Zone: Level identity + core counters */}
      <div className="flex items-center gap-4 sm:gap-6">
        <div className="min-w-0">
          <div className="text-[11px] font-medium tracking-[0.04em] text-[#5B6B7E]">
            {level.isProcedural ? 'Endless' : `Plate ${level.id} / 12`}
          </div>
          <div className="truncate font-display text-lg leading-tight font-semibold text-[#132238]">
            {level.name}
          </div>
        </div>

        <div className="hidden h-7 w-px bg-[#E2E7EE] sm:block" aria-hidden="true" />

        {/* Remaining arrows counter */}
        <div className="flex items-baseline gap-2" data-testid="hud-remaining">
          <span className="font-mono text-2xl leading-none font-semibold text-[#132238] tabular-nums">
            {remainingCount}
          </span>
          <span className="text-[11px] font-medium text-[#5B6B7E] tabular-nums">
            / {totalCount} left
          </span>
        </div>

        {/* Hearts (Standard) or Bumps (Zen) */}
        {mode === 'standard' ? (
          <div
            className="flex items-center gap-1"
            role="img"
            aria-label={`${heartsLeft} of ${maxHearts} hearts remaining`}
            data-testid="hud-hearts"
            data-hearts={heartsLeft}
          >
            {Array.from({ length: maxHearts }).map((_, idx) => {
              const filled = idx < heartsLeft;
              const cracking = !filled && idx === heartsLeft && Date.now() - lastHeartCrackAt < 500;
              return <HeartSocket key={idx} filled={filled} cracking={cracking} />;
            })}
          </div>
        ) : (
          <div
            className="flex items-baseline gap-1.5 text-[#5B6B7E]"
            data-testid="hud-mistakes"
          >
            <span className="font-mono text-lg leading-none font-semibold text-[#132238] tabular-nums">
              {mistakes}
            </span>
            <span className="text-[11px] font-medium">bumps</span>
          </div>
        )}

        {/* Secondary stats: Timer & live Combo streak */}
        <div className="hidden items-center gap-4 text-[#5B6B7E] md:flex">
          <div className="flex items-baseline gap-1.5" aria-label={`Time ${formatClock(elapsedSeconds)}`}>
            <span className="font-mono text-sm font-medium text-[#132238] tabular-nums">
              {formatClock(elapsedSeconds)}
            </span>
          </div>
          <div className="flex items-baseline gap-1" aria-label={`${moves} moves`}>
            <span className="font-mono text-sm font-medium text-[#132238] tabular-nums">
              {moves}
            </span>
            <span className="text-[11px]">moves</span>
          </div>
          {combo >= 2 && (
            <span className="font-mono text-xs font-semibold text-[#0F766E] tabular-nums">
              {combo}× streak
            </span>
          )}
        </div>
      </div>

      {/* Right Zone: Square SVG utility icon buttons */}
      <div className="flex w-full items-center justify-between gap-1.5 sm:w-auto sm:justify-end">
        <IconBtn
          label={hintTier === 0 ? 'Show hint' : hintTier === 1 ? 'Show hint exit line' : 'Hint active'}
          title="Hint (H)"
          active={hintTier > 0}
          onClick={onHint}
        >
          <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M9 18h6" />
            <path d="M10 22h4" />
            <path d="M12 2a7 7 0 0 0-4 12.7c.7.5 1 1.3 1 2.1V17h6v-.2c0-.8.3-1.6 1-2.1A7 7 0 0 0 12 2Z" />
          </svg>
        </IconBtn>

        <IconBtn
          label="Undo last move"
          title="Undo (Z)"
          disabled={!canUndo}
          onClick={onUndo}
        >
          <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M9 14L4 9l5-5" />
            <path d="M4 9h10a6 6 0 1 1 0 12h-1" />
          </svg>
        </IconBtn>

        <IconBtn
          label={showGuides ? 'Hide guide rays' : 'Show guide rays'}
          title="Guide rays (G)"
          active={showGuides}
          onClick={onToggleGuides}
        >
          <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M3 12h4" />
            <path d="M10 12h4" />
            <path d="M17 12h4" />
            <path d="M18 9l3 3-3 3" />
          </svg>
        </IconBtn>

        <IconBtn label="Restart plate" title="Restart (R)" onClick={onRestart}>
          <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
            <path d="M3 3v5h5" />
          </svg>
        </IconBtn>

        <IconBtn
          label={muted ? 'Unmute sound' : 'Mute sound'}
          title="Mute (M)"
          active={muted}
          onClick={onToggleMute}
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
        </IconBtn>

        <IconBtn label="Pause game" title="Pause (Esc)" onClick={onPause}>
          <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <rect x="6" y="5" width="4" height="14" rx="1" />
            <rect x="14" y="5" width="4" height="14" rx="1" />
          </svg>
        </IconBtn>
      </div>
    </header>
  );
};
