import React from 'react';
import { buildVoidSet } from '../game/engine';
import type { EndSnapshot, LevelDef, LevelProgress, ThemeMode } from '../game/types';

const StarIcon: React.FC<{
  filled: boolean;
  size?: string;
  animate?: boolean;
  delayMs?: number;
}> = ({ filled, size = 'h-7 w-7', animate = false, delayMs = 0 }) => (
  <svg
    viewBox="0 0 24 24"
    className={`${size} ${animate ? 'animate-star-pop' : ''}`}
    style={animate ? { animationDelay: `${delayMs}ms` } : undefined}
    aria-hidden="true"
  >
    <path
      d="M12 2.6l2.85 5.77 6.37.93-4.61 4.49 1.09 6.35L12 17.15l-5.7 2.99 1.09-6.35-4.61-4.49 6.37-.93L12 2.6Z"
      fill={filled ? '#D97706' : 'var(--surface-subtle)'}
      stroke={filled ? '#92400E' : 'var(--surface-plate-border)'}
      strokeWidth={1.3}
      strokeLinejoin="round"
    />
    {filled && (
      <path
        d="M12 4.8l1.65 3.35 3.55.52"
        fill="none"
        stroke="rgba(255,255,255,0.45)"
        strokeWidth={1.1}
        strokeLinecap="round"
      />
    )}
  </svg>
);

/** Crisp miniature SVG silhouette preview showing each plate's true shape & arrow layout. */
const PlateMiniPreview: React.FC<{
  level: LevelDef;
  unlocked: boolean;
  isDark: boolean;
}> = ({ level, unlocked, isDark }) => {
  const voidSet = buildVoidSet(level);
  const size = 56;
  const pad = 4;
  const maxDim = Math.max(level.rows, level.cols);
  const cell = (size - pad * 2) / maxDim;
  const offsetX = pad + ((maxDim - level.cols) * cell) / 2;
  const offsetY = pad + ((maxDim - level.rows) * cell) / 2;

  return (
    <svg
      viewBox={`0 0 ${size} ${size}`}
      className="h-12 w-12 shrink-0 rounded-lg border border-[#E2E7EE] bg-[#F5F7FA] dark:border-[#243449] dark:bg-[#111A28]"
      aria-hidden="true"
    >
      {Array.from({ length: level.rows }).map((_, r) =>
        Array.from({ length: level.cols }).map((__, c) => {
          if (voidSet.has(`${r},${c}`)) return null;
          return (
            <rect
              key={`${r}-${c}`}
              x={offsetX + c * cell + 0.6}
              y={offsetY + r * cell + 0.6}
              width={Math.max(1, cell - 1.2)}
              height={Math.max(1, cell - 1.2)}
              rx={1}
              fill={isDark ? '#1E2C40' : '#E2E8F0'}
            />
          );
        })
      )}
      {unlocked &&
        level.arrows.map((arrow) => {
          const pts = arrow.cells
            .map((p) => `${(offsetX + (p.col + 0.5) * cell).toFixed(1)},${(offsetY + (p.row + 0.5) * cell).toFixed(1)}`)
            .join(' ');
          return (
            <polyline
              key={arrow.id}
              points={pts}
              fill="none"
              stroke={isDark ? '#5EA0F5' : '#1E56A0'}
              strokeWidth={Math.max(1.25, cell * 0.28)}
              strokeLinecap="round"
              strokeLinejoin="round"
              opacity={0.78}
            />
          );
        })}
    </svg>
  );
};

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
    className="fixed inset-0 z-40 flex items-center justify-center bg-[#0F1723]/38 px-4 dark:bg-[#050910]/62"
    role="dialog"
    aria-modal="true"
    aria-labelledby="pause-title"
  >
    <div className="modal-card animate-modal-enter w-full max-w-[384px] rounded-2xl border border-[#CBD4DF] bg-white p-7 text-center dark:border-[#2A3A51] dark:bg-[#182334]">
      <div className="mb-1 text-xs font-medium text-[#617082] dark:text-[#8A9BB2]">{levelName}</div>
      <h2 id="pause-title" className="mb-6 font-display text-3xl font-bold text-[#132238] dark:text-[#EEF2F7]">
        Paused
      </h2>

      <div className="flex flex-col gap-2.5">
        <button
          type="button"
          onClick={onResume}
          className="btn-primary-tactile h-11 w-full cursor-pointer rounded-xl bg-[#1E56A0] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#174685] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E56A0] focus-visible:ring-offset-2 dark:bg-[#3B7CD4] dark:hover:bg-[#4F8EE0] dark:focus-visible:ring-offset-[#182334]"
        >
          Resume
        </button>
        <button
          type="button"
          onClick={onRestart}
          className="h-11 w-full cursor-pointer rounded-xl border border-[#CBD2D9] bg-white px-5 text-sm font-medium text-[#132238] transition-colors hover:bg-[#F5F7FA] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E56A0] dark:border-[#2E4059] dark:bg-[#1E2B3E] dark:text-[#E7EDF5] dark:hover:bg-[#25354C]"
        >
          Restart Plate
        </button>
        <div className="mt-1 grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={onOpenLevels}
            className="h-10 cursor-pointer rounded-xl border border-[#E2E7EE] bg-[#F5F7FA] px-4 text-sm font-medium text-[#132238] transition-colors hover:bg-[#EAEFF4] dark:border-[#243449] dark:bg-[#121B29] dark:text-[#DCE5F0] dark:hover:bg-[#1A2638]"
          >
            Plates
          </button>
          <button
            type="button"
            onClick={onTitle}
            className="h-10 cursor-pointer rounded-xl border border-[#E2E7EE] bg-[#F5F7FA] px-4 text-sm font-medium text-[#48586B] transition-colors hover:bg-[#EAEFF4] hover:text-[#132238] dark:border-[#243449] dark:bg-[#121B29] dark:text-[#98A8BD] dark:hover:bg-[#1A2638] dark:hover:text-[#EEF2F7]"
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
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#0F1723]/38 px-4 dark:bg-[#050910]/65"
      role="dialog"
      aria-modal="true"
      aria-labelledby="end-modal-title"
    >
      <div className="modal-card animate-modal-enter w-full max-w-[424px] rounded-2xl border border-[#CBD4DF] bg-white p-7 text-center dark:border-[#2A3A51] dark:bg-[#182334]">
        {isVictory ? (
          <div className="mb-3 flex items-center justify-center gap-2" aria-label={`${snapshot.stars} of 3 stars`}>
            <StarIcon filled={snapshot.stars >= 1} size="h-8 w-8" animate delayMs={60} />
            <StarIcon filled={snapshot.stars >= 2} size="h-10 w-10 -translate-y-1" animate delayMs={150} />
            <StarIcon filled={snapshot.stars >= 3} size="h-8 w-8" animate delayMs={240} />
          </div>
        ) : (
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-[#C23B2B]/12 text-[#C23B2B] dark:bg-[#EF5A4A]/15 dark:text-[#EF5A4A]">
            <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" aria-hidden="true">
              <line x1="6" y1="6" x2="18" y2="18" />
              <line x1="18" y1="6" x2="6" y2="18" />
            </svg>
          </div>
        )}

        <div className="mb-1 text-xs font-medium text-[#617082] dark:text-[#8A9BB2]">
          {snapshot.isProcedural ? snapshot.levelName : `Plate ${snapshot.levelId} · ${snapshot.levelName}`}
          {isVictory && snapshot.isNewBest && (
            <span className="text-[#0F766E] dark:text-[#2DD4BF]"> · New best</span>
          )}
        </div>
        <h2
          id="end-modal-title"
          className="mb-6 font-display text-3xl font-bold text-[#132238] dark:text-[#EEF2F7]"
        >
          {isVictory ? 'Plate Cleared' : 'Out of Hearts'}
        </h2>

        {/* 3 crisp tabular-nums mastery/progress metrics */}
        <div className="mb-6 grid grid-cols-3 gap-2.5">
          {isVictory ? (
            <>
              <div className="rounded-xl border border-[#E5EAEF] bg-[#F5F7FA] px-3 py-3 dark:border-[#243449] dark:bg-[#121B29]">
                <div className="font-mono text-xl font-semibold text-[#132238] tabular-nums dark:text-[#EEF2F7]">
                  {formatDuration(snapshot.elapsedSeconds)}
                </div>
                <div className="mt-0.5 text-[11px] font-medium text-[#617082] dark:text-[#8A9BB2]">Time</div>
              </div>
              <div className="rounded-xl border border-[#E5EAEF] bg-[#F5F7FA] px-3 py-3 dark:border-[#243449] dark:bg-[#121B29]">
                <div className="font-mono text-xl font-semibold text-[#132238] tabular-nums dark:text-[#EEF2F7]">
                  {snapshot.score}
                </div>
                <div className="mt-0.5 text-[11px] font-medium text-[#617082] dark:text-[#8A9BB2]">Score</div>
              </div>
              <div className="rounded-xl border border-[#E5EAEF] bg-[#F5F7FA] px-3 py-3 dark:border-[#243449] dark:bg-[#121B29]">
                <div className="font-mono text-xl font-semibold text-[#132238] tabular-nums dark:text-[#EEF2F7]">
                  {snapshot.mistakes}
                </div>
                <div className="mt-0.5 text-[11px] font-medium text-[#617082] dark:text-[#8A9BB2]">Mistakes</div>
              </div>
            </>
          ) : (
            <>
              <div className="rounded-xl border border-[#E5EAEF] bg-[#F5F7FA] px-3 py-3 dark:border-[#243449] dark:bg-[#121B29]">
                <div className="font-mono text-xl font-semibold text-[#132238] tabular-nums dark:text-[#EEF2F7]">
                  {snapshot.clearedArrows}/{snapshot.totalArrows}
                </div>
                <div className="mt-0.5 text-[11px] font-medium text-[#617082] dark:text-[#8A9BB2]">Cleared</div>
              </div>
              <div className="rounded-xl border border-[#E5EAEF] bg-[#F5F7FA] px-3 py-3 dark:border-[#243449] dark:bg-[#121B29]">
                <div className="font-mono text-xl font-semibold text-[#132238] tabular-nums dark:text-[#EEF2F7]">
                  {snapshot.bestCombo}×
                </div>
                <div className="mt-0.5 text-[11px] font-medium text-[#617082] dark:text-[#8A9BB2]">Best streak</div>
              </div>
              <div className="rounded-xl border border-[#E5EAEF] bg-[#F5F7FA] px-3 py-3 dark:border-[#243449] dark:bg-[#121B29]">
                <div className="font-mono text-xl font-semibold text-[#132238] tabular-nums dark:text-[#EEF2F7]">
                  {formatDuration(snapshot.elapsedSeconds)}
                </div>
                <div className="mt-0.5 text-[11px] font-medium text-[#617082] dark:text-[#8A9BB2]">Time</div>
              </div>
            </>
          )}
        </div>

        <div className="flex flex-col gap-2.5">
          <button
            type="button"
            data-start="true"
            onClick={onPrimaryAction}
            className="btn-primary-tactile h-11 w-full cursor-pointer rounded-xl bg-[#1E56A0] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#174685] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E56A0] focus-visible:ring-offset-2 dark:bg-[#3B7CD4] dark:hover:bg-[#4F8EE0] dark:focus-visible:ring-offset-[#182334]"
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
                className="h-10 cursor-pointer rounded-xl border border-[#CBD2D9] bg-white px-4 text-sm font-medium text-[#132238] transition-colors hover:bg-[#F5F7FA] dark:border-[#2E4059] dark:bg-[#1E2B3E] dark:text-[#E7EDF5] dark:hover:bg-[#25354C]"
              >
                Replay
              </button>
            ) : (
              <button
                type="button"
                onClick={onSwitchToZen}
                className="h-10 cursor-pointer rounded-xl border border-[#0F766E]/35 bg-[#0F766E]/10 px-4 text-sm font-medium text-[#0F766E] transition-colors hover:bg-[#0F766E]/16 dark:border-[#2DD4BF]/35 dark:bg-[#2DD4BF]/12 dark:text-[#2DD4BF] dark:hover:bg-[#2DD4BF]/20"
              >
                Play in Zen
              </button>
            )}
            <button
              type="button"
              onClick={onTitle}
              className="h-10 cursor-pointer rounded-xl border border-[#E2E7EE] bg-[#F5F7FA] px-4 text-sm font-medium text-[#48586B] transition-colors hover:bg-[#EAEFF4] hover:text-[#132238] dark:border-[#243449] dark:bg-[#121B29] dark:text-[#98A8BD] dark:hover:bg-[#1A2638] dark:hover:text-[#EEF2F7]"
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
  theme: ThemeMode;
  onSelectLevel: (levelId: number) => void;
  onSelectEndless: () => void;
  onClose: () => void;
}

export const LevelSelectModal: React.FC<LevelSelectModalProps> = ({
  levels,
  highestUnlockedLevel,
  progressByLevel,
  endlessCleared,
  theme,
  onSelectLevel,
  onSelectEndless,
  onClose,
}) => {
  const isDark = theme === 'dark';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F1723]/40 px-4 py-6 dark:bg-[#050910]/68"
      role="dialog"
      aria-modal="true"
      aria-labelledby="levels-title"
      onClick={onClose}
    >
      <div
        className="modal-card animate-modal-enter max-h-[90vh] w-full max-w-[700px] overflow-y-auto rounded-2xl border border-[#CBD4DF] bg-white p-6 sm:p-7 dark:border-[#2A3A51] dark:bg-[#182334]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-5 flex items-center justify-between gap-4">
          <div>
            <h2 id="levels-title" className="font-display text-2xl font-bold text-[#132238] dark:text-[#EEF2F7]">
              Select Plate
            </h2>
            <p className="text-sm text-[#617082] dark:text-[#8A9BB2]">
              12 handcrafted drafting plates · progressive sizes from 4×4 to 9×9
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close plate selector"
            className="inline-flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-[#E2E7EE] text-[#48586B] transition-colors hover:bg-[#F5F7FA] hover:text-[#132238] dark:border-[#2A3A51] dark:text-[#98A8BD] dark:hover:bg-[#1E2B3E] dark:hover:text-[#EEF2F7]"
          >
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" aria-hidden="true">
              <line x1="6" y1="6" x2="18" y2="18" />
              <line x1="18" y1="6" x2="6" y2="18" />
            </svg>
          </button>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-3">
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
                className={`flex items-center gap-3 rounded-xl border p-3 text-left transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E56A0] ${
                  unlocked
                    ? 'cursor-pointer border-[#D4DCE6] bg-white hover:border-[#1E56A0] hover:bg-[#F8FAFC] dark:border-[#2A3A51] dark:bg-[#1B283B] dark:hover:border-[#5EA0F5] dark:hover:bg-[#213046]'
                    : 'cursor-not-allowed border-[#E5EAEF] bg-[#F5F7FA] opacity-65 dark:border-[#202E41] dark:bg-[#121B29]'
                }`}
              >
                <PlateMiniPreview level={level} unlocked={unlocked} isDark={isDark} />
                <div className="min-w-0 flex-1">
                  <div className="mb-1 flex items-center justify-between gap-2">
                    <span className="font-mono text-sm font-semibold text-[#132238] tabular-nums dark:text-[#EEF2F7]">
                      {level.id.toString().padStart(2, '0')}
                    </span>
                    {unlocked ? (
                      <div className="flex items-center gap-0.5">
                        <StarIcon filled={stars >= 1} size="h-3.5 w-3.5" />
                        <StarIcon filled={stars >= 2} size="h-3.5 w-3.5" />
                        <StarIcon filled={stars >= 3} size="h-3.5 w-3.5" />
                      </div>
                    ) : (
                      <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 text-[#8D9AA8]" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <rect x="5" y="11" width="14" height="10" rx="2" />
                        <path d="M8 11V7a4 4 0 0 1 8 0v4" />
                      </svg>
                    )}
                  </div>
                  <div className="truncate text-xs font-semibold text-[#132238] dark:text-[#E7EDF5]">
                    {level.name}
                  </div>
                  <div className="mt-0.5 font-mono text-[11px] text-[#617082] tabular-nums dark:text-[#8A9BB2]">
                    {level.rows}×{level.cols} · {level.arrows.length} arrows
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        {/* Endless Procedural Mode Bar */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#CBD4DF] bg-[#F5F7FA] px-4 py-3.5 dark:border-[#2A3A51] dark:bg-[#121B29]">
          <div>
            <div className="font-display text-base font-semibold text-[#132238] dark:text-[#EEF2F7]">
              Endless Drafting Plates
            </div>
            <div className="text-xs text-[#617082] tabular-nums dark:text-[#8A9BB2]">
              Infinite solver-verified puzzles · {endlessCleared} cleared
            </div>
          </div>
          <button
            type="button"
            onClick={onSelectEndless}
            className="cursor-pointer rounded-xl bg-[#0F766E] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#0D5E58] dark:bg-[#2DD4BF] dark:text-[#082F2C] dark:hover:bg-[#5EEAD4]"
          >
            Launch Endless
          </button>
        </div>
      </div>
    </div>
  );
};
