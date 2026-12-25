import React from 'react';
import type { GameMode, LevelDef, ThemeMode } from '../game/types';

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
  theme: ThemeMode;
  hintTier: 0 | 1 | 2;
  onHint: () => void;
  onUndo: () => void;
  onToggleGuides: () => void;
  onRestart: () => void;
  onToggleMute: () => void;
  onToggleTheme: () => void;
  onPause: () => void;
}

function formatClock(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(s / 60);
  const secs = s % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

/** 3-state discrete Heart vitality socket (Full, Cracked-impact, Empty hollow socket). */
const HeartSocket: React.FC<{ filled: boolean; cracking: boolean; isDark: boolean }> = ({
  filled,
  cracking,
  isDark,
}) => (
  <svg
    viewBox="0 0 24 24"
    className={`h-5 w-5 transition-transform duration-200 ${cracking ? 'animate-heart-crack' : ''}`}
    aria-hidden="true"
  >
    <path
      d="M12 20.2C12 20.2 4 15 4 9.2C4 6.5 6.1 4.5 8.6 4.5C10.2 4.5 11.4 5.3 12 6.5C12.6 5.3 13.8 4.5 15.4 4.5C17.9 4.5 20 6.5 20 9.2C20 15 12 20.2 12 20.2Z"
      fill={filled ? (isDark ? '#EF5A4A' : '#C23B2B') : isDark ? '#1A2637' : '#EFF2F6'}
      stroke={filled ? (isDark ? '#A53429' : '#7E241A') : isDark ? '#3A4B63' : '#B4BFC9'}
      strokeWidth={1.65}
      strokeLinejoin="round"
    />
    {filled ? (
      <path
        d="M7.6 8.2C8 7.3 8.8 6.8 9.7 6.8"
        stroke="rgba(255,255,255,0.68)"
        strokeWidth={1.5}
        strokeLinecap="round"
        fill="none"
      />
    ) : (
      <path
        d="M10.5 8.5L13 11.8L11.2 13.8"
        stroke={isDark ? '#4B5E78' : '#B0BAC6'}
        strokeWidth={1.25}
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
  shortcut?: string;
  disabled?: boolean;
  active?: boolean;
  activeTone?: 'cobalt' | 'amber';
  onClick: () => void;
  children: React.ReactNode;
}> = ({
  label,
  title,
  shortcut,
  disabled = false,
  active = false,
  activeTone = 'cobalt',
  onClick,
  children,
}) => {
  const activeClasses =
    activeTone === 'amber'
      ? 'border-amber-500/45 bg-amber-500/12 text-amber-700 dark:border-amber-400/45 dark:bg-amber-400/15 dark:text-amber-300'
      : 'border-[#1E56A0]/35 bg-[#1E56A0]/10 text-[#1E56A0] dark:border-[#60A5FA]/40 dark:bg-[#60A5FA]/15 dark:text-[#7FB2F5]';

  return (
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
      className={`relative inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E56A0] dark:focus-visible:ring-[#60A5FA] ${
        disabled
          ? 'cursor-not-allowed border-transparent bg-transparent text-[#B4BFC9] dark:text-[#41536B]'
          : active
            ? `cursor-pointer ${activeClasses}`
            : 'cursor-pointer border-[#DCE3EB] bg-white text-[#132238] hover:border-[#BCC7D4] hover:bg-[#F5F7FA] active:scale-95 dark:border-[#2A3A51] dark:bg-[#1E2B3E] dark:text-[#E7EDF5] dark:hover:border-[#3D526F] dark:hover:bg-[#24344B]'
      }`}
    >
      {children}
      {shortcut && !disabled && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-0.5 right-0.5 hidden rounded bg-white/90 px-0.5 font-mono text-[8px] leading-none font-medium text-[#758496] sm:block dark:bg-[#182334]/95 dark:text-[#7F91A8]"
        >
          {shortcut}
        </span>
      )}
    </button>
  );
};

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
  theme,
  hintTier,
  onHint,
  onUndo,
  onToggleGuides,
  onRestart,
  onToggleMute,
  onToggleTheme,
  onPause,
}) => {
  const totalCount = level.arrows.length;
  const clearedCount = Math.max(0, totalCount - remainingCount);
  const progressPct = totalCount > 0 ? Math.min(100, (clearedCount / totalCount) * 100) : 0;
  const isDark = theme === 'dark';

  return (
    <header
      className="hud-surface pointer-events-auto relative z-20 mx-auto flex w-full max-w-[980px] flex-wrap items-center justify-between gap-3 overflow-hidden rounded-2xl border px-4 py-2.5 sm:flex-nowrap sm:px-5"
      aria-label="Game status and controls"
    >
      {/* Left Zone: Plate identity + core readouts */}
      <div className="flex items-center gap-4 sm:gap-5">
        <div className="min-w-0">
          <div className="text-[11px] font-medium tracking-[0.04em] text-[#617082] dark:text-[#8A9BB2]">
            {level.isProcedural ? 'Endless Plate' : `Plate ${level.id} / 12`}
          </div>
          <div className="truncate font-display text-[19px] leading-tight font-semibold text-[#132238] dark:text-[#EEF2F7]">
            {level.name}
          </div>
        </div>

        <div className="hidden h-8 w-px bg-[#DCE3EB] sm:block dark:bg-[#2A3A51]" aria-hidden="true" />

        {/* Remaining arrows counter */}
        <div className="flex items-baseline gap-1.5" data-testid="hud-remaining">
          <span className="font-mono text-2xl leading-none font-semibold text-[#132238] tabular-nums dark:text-[#EEF2F7]">
            {remainingCount}
          </span>
          <span className="text-[11px] font-medium text-[#617082] tabular-nums dark:text-[#8A9BB2]">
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
              return <HeartSocket key={idx} filled={filled} cracking={cracking} isDark={isDark} />;
            })}
          </div>
        ) : (
          <div
            className="flex items-baseline gap-1.5 text-[#617082] dark:text-[#8A9BB2]"
            data-testid="hud-mistakes"
          >
            <span className="font-mono text-lg leading-none font-semibold text-[#132238] tabular-nums dark:text-[#EEF2F7]">
              {mistakes}
            </span>
            <span className="text-[11px] font-medium">bumps</span>
          </div>
        )}

        {/* Secondary stats: Timer, Moves, Streak */}
        <div className="hidden items-center gap-3.5 text-[#617082] md:flex dark:text-[#8A9BB2]">
          <div className="h-5 w-px bg-[#E3E8EF] dark:bg-[#25354A]" aria-hidden="true" />
          <div className="flex items-baseline gap-1.5" aria-label={`Time ${formatClock(elapsedSeconds)}`}>
            <span className="font-mono text-sm font-medium text-[#132238] tabular-nums dark:text-[#E2E8F0]">
              {formatClock(elapsedSeconds)}
            </span>
          </div>
          <div className="flex items-baseline gap-1" aria-label={`${moves} moves`}>
            <span className="font-mono text-sm font-medium text-[#132238] tabular-nums dark:text-[#E2E8F0]">
              {moves}
            </span>
            <span className="text-[11px]">moves</span>
          </div>
          {combo >= 2 && (
            <span className="font-mono text-xs font-semibold text-[#0F766E] tabular-nums dark:text-[#2DD4BF]">
              {combo}× streak
            </span>
          )}
        </div>
      </div>

      {/* Right Zone: Sculpted square utility buttons with subtle keycap hints */}
      <div className="flex w-full items-center justify-between gap-1.5 sm:w-auto sm:justify-end">
        <IconBtn
          label={hintTier === 0 ? 'Show hint' : hintTier === 1 ? 'Show hint exit line' : 'Hint active'}
          title="Hint (H)"
          shortcut="H"
          active={hintTier > 0}
          activeTone="amber"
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
          shortcut="Z"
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
          shortcut="G"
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

        <IconBtn label="Restart plate" title="Restart (R)" shortcut="R" onClick={onRestart}>
          <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
            <path d="M3 3v5h5" />
          </svg>
        </IconBtn>

        <div className="mx-0.5 hidden h-6 w-px bg-[#DCE3EB] sm:block dark:bg-[#2A3A51]" aria-hidden="true" />

        <IconBtn
          label={isDark ? 'Switch to light drafting paper' : 'Switch to dark blueprint mode'}
          title={isDark ? 'Light theme' : 'Dark theme'}
          onClick={onToggleTheme}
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

      {/* Live razor-thin completion progress fill along bottom rim */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute right-0 bottom-0 left-0 h-[3px] bg-transparent"
      >
        <div
          className="h-full bg-[#0F766E] transition-transform duration-300 ease-out dark:bg-[#2DD4BF]"
          style={{
            transformOrigin: 'left center',
            transform: `scaleX(${(progressPct / 100).toFixed(4)})`,
          }}
        />
      </div>
    </header>
  );
};
