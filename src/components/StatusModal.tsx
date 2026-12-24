import React from 'react';
import type { EndSnapshot, LevelDef, LevelProgress } from '../game/types';

const StarIcon: React.FC<{ filled: boolean; size?: string }> = ({ filled, size = 'h-7 w-7' }) => (
  <svg viewBox="0 0 24 24" className={size} aria-hidden="true">
    <path
      d="M12 2.6l2.85 5.77 6.37.93-4.61 4.49 1.09 6.35L12 17.15l-5.7 2.99 1.09-6.35-4.61-4.49 6.37-.93L12 2.6Z"
      fill={filled ? '#D97706' : '#E8ECF1'}
      stroke={filled ? '#92400E' : '#C3CCD6'}
      strokeWidth={1.3}
      strokeLinejoin="round"
    />
  </svg>
);

function formatDuration(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${rem.toString().padStart(2, '0')}`;
}

interface PauseModalProps {
  levelName: string;
  onResume: () => void;
  onRestart: () => void;
  onOpenLevels: () => void;
  onTitle: () => void;
}

export const PauseModal: React.FC<PauseModalProps> = ({
  levelName,
  onResume,
  onRestart,
  onOpenLevels,
  onTitle,
}) => (
  <div
    className="fixed inset-0 z-40 flex items-center justify-center bg-[#132238]/30 px-4"
    role="dialog"
    aria-modal="true"
    aria-labelledby="pause-title"
  >
    <div className="modal-card animate-modal-enter w-full max-w-[380px] rounded-2xl border border-[#D4DBE3] bg-white p-7 text-center">
      <div className="mb-1 text-xs font-medium text-[#5B6B7E]">{levelName}</div>
      <h2 id="pause-title" className="mb-6 font-display text-3xl font-bold text-[#132238]">
        Paused
      </h2>

      <div className="flex flex-col gap-2.5">
        <button
          type="button"
          onClick={onResume}
          className="h-11 w-full cursor-pointer rounded-xl bg-[#1E56A0] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#174685] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E56A0] focus-visible:ring-offset-2"
        >
          Resume
        </button>
        <button
          type="button"
          onClick={onRestart}
          className="h-11 w-full cursor-pointer rounded-xl border border-[#CBD2D9] bg-white px-5 text-sm font-medium text-[#132238] transition-colors hover:bg-[#F5F7FA] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E56A0]"
        >
          Restart Plate
        </button>
        <div className="mt-1 grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={onOpenLevels}
            className="h-10 cursor-pointer rounded-xl border border-[#E2E7EE] bg-[#F5F7FA] px-4 text-sm font-medium text-[#132238] transition-colors hover:bg-[#EAEFF4]"
          >
            Plates
          </button>
          <button
            type="button"
            onClick={onTitle}
            className="h-10 cursor-pointer rounded-xl border border-[#E2E7EE] bg-[#F5F7FA] px-4 text-sm font-medium text-[#48586B] transition-colors hover:bg-[#EAEFF4] hover:text-[#132238]"
          >
            Title
          </button>
        </div>
      </div>
    </div>
  </div>
);

interface EndModalProps {
  snapshot: EndSnapshot;
  hasNextCampaignLevel: boolean;
  onPrimaryAction: () => void;
  onReplay: () => void;
  onSwitchToZen?: () => void;
  onTitle: () => void;
}

export const EndModal: React.FC<EndModalProps> = ({
  snapshot,
  hasNextCampaignLevel,
  onPrimaryAction,
  onReplay,
  onSwitchToZen,
  onTitle,
}) => {
  const isVictory = snapshot.outcome === 'victory';

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#132238]/32 px-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="end-modal-title"
    >
      <div className="modal-card animate-modal-enter w-full max-w-[420px] rounded-2xl border border-[#D4DBE3] bg-white p-7 text-center">
        {isVictory ? (
          <div className="mb-3 flex items-center justify-center gap-1.5" aria-label={`${snapshot.stars} of 3 stars`}>
            <StarIcon filled={snapshot.stars >= 1} size="h-8 w-8" />
            <StarIcon filled={snapshot.stars >= 2} size="h-9 w-9 -translate-y-1" />
            <StarIcon filled={snapshot.stars >= 3} size="h-8 w-8" />
          </div>
        ) : (
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-[#C23B2B]/10 text-[#C23B2B]">
            <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" aria-hidden="true">
              <line x1="6" y1="6" x2="18" y2="18" />
              <line x1="18" y1="6" x2="6" y2="18" />
            </svg>
          </div>
        )}

        <div className="mb-1 text-xs font-medium text-[#5B6B7E]">
          {snapshot.isProcedural ? snapshot.levelName : `Plate ${snapshot.levelId} · ${snapshot.levelName}`}
        </div>
        <h2
          id="end-modal-title"
          className="mb-6 font-display text-3xl font-bold text-[#132238]"
        >
          {isVictory ? 'Plate Cleared' : 'Out of Hearts'}
        </h2>

        {/* 3 crisp tabular-nums mastery/progress metrics */}
        <div className="mb-6 grid grid-cols-3 gap-2.5">
          {isVictory ? (
            <>
              <div className="rounded-xl bg-[#F5F7FA] px-3 py-3">
                <div className="font-mono text-xl font-semibold text-[#132238] tabular-nums">
                  {formatDuration(snapshot.elapsedSeconds)}
                </div>
                <div className="mt-0.5 text-[11px] font-medium text-[#5B6B7E]">Time</div>
              </div>
              <div className="rounded-xl bg-[#F5F7FA] px-3 py-3">
                <div className="font-mono text-xl font-semibold text-[#132238] tabular-nums">
                  {snapshot.score}
                </div>
                <div className="mt-0.5 text-[11px] font-medium text-[#5B6B7E]">Score</div>
              </div>
              <div className="rounded-xl bg-[#F5F7FA] px-3 py-3">
                <div className="font-mono text-xl font-semibold text-[#132238] tabular-nums">
                  {snapshot.mistakes}
                </div>
                <div className="mt-0.5 text-[11px] font-medium text-[#5B6B7E]">Mistakes</div>
              </div>
            </>
          ) : (
            <>
              <div className="rounded-xl bg-[#F5F7FA] px-3 py-3">
                <div className="font-mono text-xl font-semibold text-[#132238] tabular-nums">
                  {snapshot.clearedArrows}/{snapshot.totalArrows}
                </div>
                <div className="mt-0.5 text-[11px] font-medium text-[#5B6B7E]">Cleared</div>
              </div>
              <div className="rounded-xl bg-[#F5F7FA] px-3 py-3">
                <div className="font-mono text-xl font-semibold text-[#132238] tabular-nums">
                  {snapshot.bestCombo}×
                </div>
                <div className="mt-0.5 text-[11px] font-medium text-[#5B6B7E]">Best streak</div>
              </div>
              <div className="rounded-xl bg-[#F5F7FA] px-3 py-3">
                <div className="font-mono text-xl font-semibold text-[#132238] tabular-nums">
                  {formatDuration(snapshot.elapsedSeconds)}
                </div>
                <div className="mt-0.5 text-[11px] font-medium text-[#5B6B7E]">Time</div>
              </div>
            </>
          )}
        </div>

        <div className="flex flex-col gap-2.5">
          <button
            type="button"
            data-start="true"
            onClick={onPrimaryAction}
            className="h-11 w-full cursor-pointer rounded-xl bg-[#1E56A0] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#174685] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E56A0] focus-visible:ring-offset-2"
          >
            {isVictory
              ? snapshot.isProcedural
                ? 'Next Studio Plate'
                : hasNextCampaignLevel
                  ? 'Next Plate'
                  : 'Play Endless'
              : 'Try Again'}
          </button>

          <div className="grid grid-cols-2 gap-2.5">
            {isVictory ? (
              <button
                type="button"
                onClick={onReplay}
                className="h-10 cursor-pointer rounded-xl border border-[#CBD2D9] bg-white px-4 text-sm font-medium text-[#132238] transition-colors hover:bg-[#F5F7FA]"
              >
                Replay
              </button>
            ) : (
              <button
                type="button"
                onClick={onSwitchToZen}
                className="h-10 cursor-pointer rounded-xl border border-[#0F766E]/35 bg-[#0F766E]/8 px-4 text-sm font-medium text-[#0F766E] transition-colors hover:bg-[#0F766E]/15"
              >
                Play in Zen
              </button>
            )}
            <button
              type="button"
              onClick={onTitle}
              className="h-10 cursor-pointer rounded-xl border border-[#E2E7EE] bg-[#F5F7FA] px-4 text-sm font-medium text-[#48586B] transition-colors hover:bg-[#EAEFF4] hover:text-[#132238]"
            >
              Title
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

interface LevelSelectModalProps {
  levels: readonly LevelDef[];
  highestUnlockedLevel: number;
  progressByLevel: Record<number, LevelProgress>;
  endlessCleared: number;
  onSelectLevel: (levelId: number) => void;
  onSelectEndless: () => void;
  onClose: () => void;
}

export const LevelSelectModal: React.FC<LevelSelectModalProps> = ({
  levels,
  highestUnlockedLevel,
  progressByLevel,
  endlessCleared,
  onSelectLevel,
  onSelectEndless,
  onClose,
}) => (
  <div
    className="fixed inset-0 z-50 flex items-center justify-center bg-[#132238]/34 px-4 py-6"
    role="dialog"
    aria-modal="true"
    aria-labelledby="levels-title"
    onClick={onClose}
  >
    <div
      className="modal-card animate-modal-enter max-h-[90vh] w-full max-w-[660px] overflow-y-auto rounded-2xl border border-[#D4DBE3] bg-white p-6 sm:p-7"
      onClick={(e) => e.stopPropagation()}
    >
      <div className="mb-5 flex items-center justify-between">
        <div>
          <h2 id="levels-title" className="font-display text-2xl font-bold text-[#132238]">
            Select Plate
          </h2>
          <p className="text-sm text-[#5B6B7E]">
            12 handcrafted drafting plates · progressive sizes from 4×4 to 9×9
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close plate selector"
          className="inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-lg border border-[#E2E7EE] text-[#48586B] transition-colors hover:bg-[#F5F7FA] hover:text-[#132238]"
        >
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" aria-hidden="true">
            <line x1="6" y1="6" x2="18" y2="18" />
            <line x1="18" y1="6" x2="6" y2="18" />
          </svg>
        </button>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
        {levels.map((level) => {
          const unlocked = level.id <= highestUnlockedLevel;
          const progress = progressByLevel[level.id];
          const stars = progress?.stars ?? 0;

          return (
            <button
              key={level.id}
              type="button"
              disabled={!unlocked}
              onClick={() => onSelectLevel(level.id)}
              aria-label={`Plate ${level.id}: ${level.name}, ${level.rows} by ${level.cols}${
                unlocked ? (stars > 0 ? `, ${stars} stars` : ', unlocked') : ', locked'
              }`}
              className={`flex flex-col items-start justify-between rounded-xl border p-3.5 text-left transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E56A0] ${
                unlocked
                  ? 'cursor-pointer border-[#D4DBE3] bg-white hover:border-[#1E56A0] hover:bg-[#F8FAFC]'
                  : 'cursor-not-allowed border-[#E8ECF1] bg-[#F5F7FA] opacity-65'
              }`}
            >
              <div className="mb-2 flex w-full items-center justify-between">
                <span className="font-mono text-lg font-semibold text-[#132238] tabular-nums">
                  {level.id.toString().padStart(2, '0')}
                </span>
                {unlocked ? (
                  <div className="flex items-center gap-0.5">
                    <StarIcon filled={stars >= 1} size="h-3.5 w-3.5" />
                    <StarIcon filled={stars >= 2} size="h-3.5 w-3.5" />
                    <StarIcon filled={stars >= 3} size="h-3.5 w-3.5" />
                  </div>
                ) : (
                  <svg viewBox="0 0 24 24" className="h-4 w-4 text-[#8D9AA8]" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <rect x="5" y="11" width="14" height="10" rx="2" />
                    <path d="M8 11V7a4 4 0 0 1 8 0v4" />
                  </svg>
                )}
              </div>
              <div className="w-full truncate text-xs font-semibold text-[#132238]">
                {level.name}
              </div>
              <div className="mt-0.5 font-mono text-[11px] text-[#617082] tabular-nums">
                {level.rows}×{level.cols} · {level.arrows.length} arrows
              </div>
            </button>
          );
        })}
      </div>

      {/* Endless Procedural Mode Bar */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#CBD2D9] bg-[#F5F7FA] px-4 py-3.5">
        <div>
          <div className="font-display text-base font-semibold text-[#132238]">
            Endless Drafting Plates
          </div>
          <div className="text-xs text-[#5B6B7E] tabular-nums">
            Infinite solver-verified puzzles · {endlessCleared} cleared
          </div>
        </div>
        <button
          type="button"
          onClick={onSelectEndless}
          className="cursor-pointer rounded-lg bg-[#0F766E] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#0D5E58]"
        >
          Launch Endless
        </button>
      </div>
    </div>
  </div>
);
