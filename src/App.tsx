/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { GameBoard, type BlockedFeedback, type ExitingArrowAnim } from './components/GameBoard';
import { HudBar } from './components/HudBar';
import { EndModal, LevelSelectModal, PauseModal } from './components/StatusModal';
import { TitleScreen } from './components/TitleScreen';
import { soundEngine } from './game/audio';
import {
  computeLevelStars,
  computeScore,
  findHintArrow,
  getArrowDirection,
  isLevelSolved,
  traceArrowRay,
} from './game/engine';
import { CAMPAIGN_LEVELS, createEndlessLevel } from './game/levels';
import {
  loadSavedData,
  nextTheme,
  persistSavedData,
  recordLevelCompletion,
  setSavedPreference,
} from './game/storage';
import type {
  ArrowEntity,
  EndSnapshot,
  GameMode,
  GameState,
  LevelDef,
  MoveRecord,
  SavedData,
} from './game/types';

export default function App() {
  const [saved, setSaved] = useState<SavedData>(() => {
    const initial = loadSavedData();
    soundEngine.setMuted(initial.muted);
    return initial;
  });

  const [gameState, setGameState] = useState<GameState>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('autostart') === '1') {
        return 'PLAYING';
      }
    }
    return 'TITLE_MENU';
  });

  const [showLevelSelect, setShowLevelSelect] = useState(false);

  const [currentLevel, setCurrentLevel] = useState<LevelDef>(() => {
    const initial = loadSavedData();
    const startIdx = Math.min(
      CAMPAIGN_LEVELS.length - 1,
      Math.max(0, initial.highestUnlockedLevel - 1)
    );
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('autostart') === '1') {
        return CAMPAIGN_LEVELS[0];
      }
    }
    return CAMPAIGN_LEVELS[startIdx];
  });

  const [endlessIndex, setEndlessIndex] = useState(0);
  const [boardRunId, setBoardRunId] = useState(1);

  const [activeArrows, setActiveArrows] = useState<ArrowEntity[]>(() => [
    ...currentLevel.arrows,
  ]);
  const [exitingArrows, setExitingArrows] = useState<ExitingArrowAnim[]>([]);
  const [history, setHistory] = useState<MoveRecord[]>([]);
  const [blockedFeedback, setBlockedFeedback] = useState<BlockedFeedback | null>(null);
  const [heartsLeft, setHeartsLeft] = useState(currentLevel.maxHearts);
  const [lastHeartCrackAt, setLastHeartCrackAt] = useState(0);
  const [mistakes, setMistakes] = useState(0);
  const [moves, setMoves] = useState(0);
  const [combo, setCombo] = useState(0);
  const [bestCombo, setBestCombo] = useState(0);
  const [hintsUsed, setHintsUsed] = useState(0);
  const [hintArrowId, setHintArrowId] = useState<string | null>(null);
  const [hintTier, setHintTier] = useState<0 | 1 | 2>(0);
  const [selectedArrowId, setSelectedArrowId] = useState<string | null>(null);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [endSnapshot, setEndSnapshot] = useState<EndSnapshot | null>(null);
  const [isResolvingEnd, setIsResolvingEnd] = useState(false);

  const pendingEndTimerRef = useRef<number | null>(null);
  const blockedTimerRef = useRef<number | null>(null);
  const latestStateRef = useRef({
    elapsedSeconds,
    mistakes,
    moves,
    bestCombo,
    hintsUsed,
    currentLevel,
    saved,
  });
  latestStateRef.current = {
    elapsedSeconds,
    mistakes,
    moves,
    bestCombo,
    hintsUsed,
    currentLevel,
    saved,
  };

  const clearPendingTimers = useCallback(() => {
    if (pendingEndTimerRef.current !== null) {
      window.clearTimeout(pendingEndTimerRef.current);
      pendingEndTimerRef.current = null;
    }
    if (blockedTimerRef.current !== null) {
      window.clearTimeout(blockedTimerRef.current);
      blockedTimerRef.current = null;
    }
  }, []);

  // Persist save state and sync audio mute + root theme class
  useEffect(() => {
    persistSavedData(saved);
    soundEngine.setMuted(saved.muted);
    document.documentElement.classList.toggle('dark', saved.theme === 'dark');
  }, [saved]);

  // Mirror game state to document.body.dataset.state for shell / accessibility / tests
  useEffect(() => {
    let bodyState: string;
    switch (gameState) {
      case 'TITLE_MENU':
        bodyState = 'title';
        break;
      case 'PLAYING':
        bodyState = 'playing';
        break;
      case 'PAUSED':
        bodyState = 'paused';
        break;
      case 'VICTORY':
      case 'GAME_OVER':
        bodyState = 'gameover';
        break;
    }
    document.body.dataset.state = bodyState;
  }, [gameState]);

  // Cleanup timers on unmount
  useEffect(() => clearPendingTimers, [clearPendingTimers]);

  // Active play elapsed timer (integer seconds, paused outside PLAYING)
  useEffect(() => {
    if (gameState !== 'PLAYING' || isResolvingEnd || showLevelSelect) return;
    const id = window.setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [gameState, isResolvingEnd, showLevelSelect]);

  const startLevel = useCallback(
    (level: LevelDef) => {
      clearPendingTimers();
      setCurrentLevel(level);
      setActiveArrows([...level.arrows]);
      setExitingArrows([]);
      setHistory([]);
      setBlockedFeedback(null);
      setHeartsLeft(level.maxHearts);
      setLastHeartCrackAt(0);
      setMistakes(0);
      setMoves(0);
      setCombo(0);
      setBestCombo(0);
      setHintsUsed(0);
      setHintArrowId(null);
      setHintTier(0);
      setSelectedArrowId(null);
      setElapsedSeconds(0);
      setEndSnapshot(null);
      setIsResolvingEnd(false);
      setShowLevelSelect(false);
      setBoardRunId((n) => n + 1);
      setGameState('PLAYING');
    },
    [clearPendingTimers]
  );

  const handleStartFromTitle = useCallback(() => {
    soundEngine.playClick();
    // Resume highest unlocked uncompleted level, or Plate 1 if starting fresh
    const targetIdx = Math.min(
      CAMPAIGN_LEVELS.length - 1,
      Math.max(0, saved.highestUnlockedLevel - 1)
    );
    startLevel(CAMPAIGN_LEVELS[targetIdx]);
  }, [saved.highestUnlockedLevel, startLevel]);

  const handleStartEndless = useCallback(() => {
    soundEngine.playClick();
    const nextIdx = saved.endlessCleared;
    setEndlessIndex(nextIdx);
    startLevel(createEndlessLevel(nextIdx));
  }, [saved.endlessCleared, startLevel]);

  const handleSelectCampaignLevel = useCallback(
    (levelId: number) => {
      const found = CAMPAIGN_LEVELS.find((l) => l.id === levelId);
      if (!found) return;
      soundEngine.playClick();
      startLevel(found);
    },
    [startLevel]
  );

  const handleRestart = useCallback(() => {
    soundEngine.playClick();
    startLevel(currentLevel);
  }, [currentLevel, startLevel]);

  const handleToggleMute = useCallback(() => {
    setSaved((prev) => setSavedPreference(prev, 'muted', !prev.muted));
  }, []);

  const handleToggleGuides = useCallback(() => {
    soundEngine.playClick();
    setSaved((prev) => setSavedPreference(prev, 'showGuides', !prev.showGuides));
  }, []);

  const handleModeChange = useCallback((mode: GameMode) => {
    soundEngine.playClick();
    setSaved((prev) => setSavedPreference(prev, 'mode', mode));
  }, []);

  const handleToggleTheme = useCallback(() => {
    soundEngine.playClick();
    setSaved((prev) => setSavedPreference(prev, 'theme', nextTheme(prev.theme)));
  }, []);

  const handlePauseToggle = useCallback(() => {
    if (showLevelSelect) {
      setShowLevelSelect(false);
      return;
    }
    if (gameState === 'PLAYING') {
      soundEngine.playClick();
      setGameState('PAUSED');
    } else if (gameState === 'PAUSED') {
      soundEngine.playClick();
      setGameState('PLAYING');
    }
  }, [gameState, showLevelSelect]);

  const finalizeVictory = useCallback(() => {
    const snap = latestStateRef.current;
    const lvl = snap.currentLevel;
    const stars = computeLevelStars(
      snap.mistakes,
      snap.elapsedSeconds,
      lvl.parSeconds,
      snap.hintsUsed
    );
    const score = computeScore(
      lvl.arrows.length,
      snap.bestCombo,
      snap.mistakes,
      snap.elapsedSeconds,
      lvl.parSeconds
    );
    const { updated, isNewBest } = recordLevelCompletion(
      snap.saved,
      lvl.id,
      CAMPAIGN_LEVELS.length,
      stars,
      snap.elapsedSeconds,
      snap.mistakes,
      Boolean(lvl.isProcedural)
    );
    setSaved(updated);
    setEndSnapshot({
      outcome: 'victory',
      levelId: lvl.id,
      levelName: lvl.name,
      isProcedural: Boolean(lvl.isProcedural),
      totalArrows: lvl.arrows.length,
      clearedArrows: lvl.arrows.length,
      moves: snap.moves,
      mistakes: snap.mistakes,
      maxHearts: lvl.maxHearts,
      elapsedSeconds: snap.elapsedSeconds,
      parSeconds: lvl.parSeconds,
      stars,
      score,
      bestCombo: snap.bestCombo,
      isNewBest,
    });
    soundEngine.playVictory();
    setIsResolvingEnd(false);
    setGameState('VICTORY');
  }, []);

  const finalizeDefeat = useCallback(
    (clearedCount: number) => {
      const snap = latestStateRef.current;
      const lvl = snap.currentLevel;
      setEndSnapshot({
        outcome: 'defeat',
        levelId: lvl.id,
        levelName: lvl.name,
        isProcedural: Boolean(lvl.isProcedural),
        totalArrows: lvl.arrows.length,
        clearedArrows: clearedCount,
        moves: snap.moves,
        mistakes: snap.mistakes,
        maxHearts: lvl.maxHearts,
        elapsedSeconds: snap.elapsedSeconds,
        parSeconds: lvl.parSeconds,
        stars: 0,
        score: computeScore(
          clearedCount,
          snap.bestCombo,
          snap.mistakes,
          snap.elapsedSeconds,
          lvl.parSeconds
        ),
        bestCombo: snap.bestCombo,
        isNewBest: false,
      });
      soundEngine.playDefeat();
      setIsResolvingEnd(false);
      setGameState('GAME_OVER');
    },
    []
  );

  const handleArrowClick = useCallback(
    (arrowId: string) => {
      if (gameState !== 'PLAYING' || isResolvingEnd || showLevelSelect) return;
      const arrow = activeArrows.find((a) => a.id === arrowId);
      if (!arrow) return;

      const ray = traceArrowRay(arrow, activeArrows, currentLevel.rows, currentLevel.cols);
      setMoves((m) => m + 1);

      if (ray.clear) {
        const nextCombo = combo + 1;
        setCombo(nextCombo);
        setBestCombo((b) => Math.max(b, nextCombo));
        soundEngine.playLaunch(nextCombo);

        setHistory((prev) => [...prev, { arrow, previousCombo: combo }]);
        const nextActive = activeArrows.filter((a) => a.id !== arrowId);
        setActiveArrows(nextActive);

        // Clear hint if player launched the hinted arrow
        if (hintArrowId === arrowId) {
          setHintArrowId(null);
          setHintTier(0);
        }
        if (selectedArrowId === arrowId) {
          setSelectedArrowId(null);
        }
        if (blockedFeedback) {
          setBlockedFeedback(null);
        }

        const dir = getArrowDirection(arrow);
        const durationMs = Math.min(540, Math.max(360, 320 + arrow.cells.length * 24));
        setExitingArrows((prev) => [
          ...prev,
          {
            arrow,
            direction: dir,
            startedAt: performance.now(),
            durationMs,
          },
        ]);

        if (isLevelSolved(nextActive)) {
          setIsResolvingEnd(true);
          pendingEndTimerRef.current = window.setTimeout(() => {
            pendingEndTimerRef.current = null;
            finalizeVictory();
          }, durationMs + 120);
        }
      } else {
        // Blocked bump feedback
        soundEngine.playBump();
        setCombo(0);
        const nextMistakes = mistakes + 1;
        setMistakes(nextMistakes);
        const now = Date.now();
        setBlockedFeedback({
          arrowId: arrow.id,
          direction: ray.direction,
          blockerArrowId: ray.blockerArrowId,
          blockerCell: ray.blockerCell,
          startedAt: now,
        });

        if (blockedTimerRef.current !== null) {
          window.clearTimeout(blockedTimerRef.current);
        }
        blockedTimerRef.current = window.setTimeout(() => {
          setBlockedFeedback(null);
          blockedTimerRef.current = null;
        }, 1250);

        if (saved.mode === 'standard') {
          const nextHearts = Math.max(0, heartsLeft - 1);
          setHeartsLeft(nextHearts);
          setLastHeartCrackAt(now);

          if (nextHearts === 0) {
            const clearedCount = currentLevel.arrows.length - activeArrows.length;
            setIsResolvingEnd(true);
            pendingEndTimerRef.current = window.setTimeout(() => {
              pendingEndTimerRef.current = null;
              finalizeDefeat(clearedCount);
            }, 460);
          }
        }
      }
    },
    [
      gameState,
      isResolvingEnd,
      showLevelSelect,
      activeArrows,
      currentLevel,
      combo,
      hintArrowId,
      selectedArrowId,
      blockedFeedback,
      mistakes,
      saved.mode,
      heartsLeft,
      finalizeVictory,
      finalizeDefeat,
    ]
  );

  const handleExitComplete = useCallback((arrowId: string) => {
    setExitingArrows((prev) => prev.filter((item) => item.arrow.id !== arrowId));
  }, []);

  const handleUndo = useCallback(() => {
    if (gameState !== 'PLAYING' || isResolvingEnd || history.length === 0) return;
    soundEngine.playUndo();
    const last = history[history.length - 1];
    setHistory((prev) => prev.slice(0, -1));
    setExitingArrows((prev) => prev.filter((item) => item.arrow.id !== last.arrow.id));
    setActiveArrows((prev) => {
      if (prev.some((a) => a.id === last.arrow.id)) return prev;
      return [...prev, last.arrow];
    });
    setCombo(last.previousCombo);
    setBlockedFeedback(null);
  }, [gameState, isResolvingEnd, history]);

  const handleHint = useCallback(() => {
    if (gameState !== 'PLAYING' || isResolvingEnd || activeArrows.length === 0) return;
    const currentStillValid = hintArrowId && activeArrows.some((a) => a.id === hintArrowId);
    if (currentStillValid && hintTier === 1) {
      soundEngine.playHint();
      setHintTier(2);
      return;
    }
    const candidate = findHintArrow(activeArrows, currentLevel.rows, currentLevel.cols);
    if (!candidate) return;
    soundEngine.playHint();
    setHintArrowId(candidate.id);
    setHintTier(1);
    setHintsUsed((h) => h + 1);
  }, [gameState, isResolvingEnd, activeArrows, hintArrowId, hintTier, currentLevel.rows, currentLevel.cols]);

  const handleVictoryPrimary = useCallback(() => {
    soundEngine.playClick();
    if (currentLevel.isProcedural) {
      const nextIdx = endlessIndex + 1;
      setEndlessIndex(nextIdx);
      startLevel(createEndlessLevel(nextIdx));
      return;
    }
    const nextIdx = CAMPAIGN_LEVELS.findIndex((l) => l.id === currentLevel.id) + 1;
    if (nextIdx > 0 && nextIdx < CAMPAIGN_LEVELS.length) {
      startLevel(CAMPAIGN_LEVELS[nextIdx]);
    } else {
      handleStartEndless();
    }
  }, [currentLevel, endlessIndex, startLevel, handleStartEndless]);

  const handleSwitchToZen = useCallback(() => {
    soundEngine.playClick();
    setSaved((prev) => setSavedPreference(prev, 'mode', 'zen'));
    startLevel(currentLevel);
  }, [currentLevel, startLevel]);

  // Global keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();

      if (showLevelSelect) {
        if (key === 'escape') {
          e.preventDefault();
          setShowLevelSelect(false);
        }
        return;
      }

      if (gameState === 'TITLE_MENU') {
        if (key === 'enter' || key === ' ') {
          e.preventDefault();
          handleStartFromTitle();
        }
        return;
      }

      if (gameState === 'PAUSED') {
        if (key === 'escape' || key === 'p') {
          e.preventDefault();
          handlePauseToggle();
        }
        return;
      }

      if (gameState === 'VICTORY' || gameState === 'GAME_OVER') {
        if (key === 'enter' || key === ' ') {
          e.preventDefault();
          if (gameState === 'VICTORY') {
            handleVictoryPrimary();
          } else {
            handleRestart();
          }
        }
        return;
      }

      // Active PLAYING shortcuts
      if (key === 'escape' || key === 'p') {
        e.preventDefault();
        handlePauseToggle();
      } else if (key === 'h') {
        e.preventDefault();
        handleHint();
      } else if (key === 'z' || (key === 'z' && (e.metaKey || e.ctrlKey))) {
        e.preventDefault();
        handleUndo();
      } else if (key === 'g') {
        e.preventDefault();
        handleToggleGuides();
      } else if (key === 'r') {
        e.preventDefault();
        handleRestart();
      } else if (key === 'm') {
        e.preventDefault();
        handleToggleMute();
      } else if (
        key === 'arrowright' ||
        key === 'arrowdown' ||
        key === 'arrowleft' ||
        key === 'arrowup'
      ) {
        if (activeArrows.length === 0) return;
        e.preventDefault();
        const dir = key === 'arrowright' || key === 'arrowdown' ? 1 : -1;
        setSelectedArrowId((prev) => {
          const idx = prev ? activeArrows.findIndex((a) => a.id === prev) : -1;
          const nextIdx = (idx + dir + activeArrows.length) % activeArrows.length;
          return activeArrows[nextIdx].id;
        });
      } else if ((key === 'enter' || key === ' ') && selectedArrowId) {
        e.preventDefault();
        handleArrowClick(selectedArrowId);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    gameState,
    showLevelSelect,
    activeArrows,
    selectedArrowId,
    handleStartFromTitle,
    handlePauseToggle,
    handleHint,
    handleUndo,
    handleToggleGuides,
    handleRestart,
    handleToggleMute,
    handleArrowClick,
    handleVictoryPrimary,
  ]);

  const completedCount = useMemo(
    () => Object.values(saved.progressByLevel).filter((p) => p.completed).length,
    [saved.progressByLevel]
  );

  const totalStars = useMemo(
    () => Object.values(saved.progressByLevel).reduce((sum, p) => sum + (p.stars ?? 0), 0),
    [saved.progressByLevel]
  );

  const hasNextCampaignLevel = useMemo(() => {
    if (currentLevel.isProcedural) return false;
    return currentLevel.id < CAMPAIGN_LEVELS.length;
  }, [currentLevel]);

  return (
    <div className="relative h-full w-full overflow-hidden">
      {gameState === 'TITLE_MENU' ? (
        <TitleScreen
          mode={saved.mode}
          theme={saved.theme}
          muted={saved.muted}
          completedCount={completedCount}
          totalStars={totalStars}
          totalLevels={CAMPAIGN_LEVELS.length}
          onModeChange={handleModeChange}
          onToggleTheme={handleToggleTheme}
          onToggleMute={handleToggleMute}
          onStart={handleStartFromTitle}
          onOpenLevels={() => {
            soundEngine.playClick();
            setShowLevelSelect(true);
          }}
          onStartEndless={handleStartEndless}
        />
      ) : (
        <div className="drafting-canvas relative flex h-full w-full flex-col justify-between overflow-hidden px-4 py-4 sm:px-6 sm:py-5">
          {/* Top Perimeter HUD Dock */}
          <HudBar
            level={currentLevel}
            remainingCount={activeArrows.length}
            heartsLeft={heartsLeft}
            maxHearts={currentLevel.maxHearts}
            lastHeartCrackAt={lastHeartCrackAt}
            mistakes={mistakes}
            moves={moves}
            combo={combo}
            elapsedSeconds={elapsedSeconds}
            mode={saved.mode}
            canUndo={history.length > 0 && !isResolvingEnd}
            showGuides={saved.showGuides}
            muted={saved.muted}
            theme={saved.theme}
            hintTier={hintTier}
            onHint={handleHint}
            onUndo={handleUndo}
            onToggleGuides={handleToggleGuides}
            onRestart={handleRestart}
            onToggleMute={handleToggleMute}
            onToggleTheme={handleToggleTheme}
            onPause={handlePauseToggle}
          />

          {/* Central Unobstructed Drafting Board Arena (>85% clear viewport) */}
          <main className="relative flex min-h-0 flex-1 items-center justify-center py-4 sm:py-6">
            <div className="flex h-full max-h-[650px] w-full max-w-[650px] items-center justify-center">
              <GameBoard
                level={currentLevel}
                activeArrows={activeArrows}
                exitingArrows={exitingArrows}
                blockedFeedback={blockedFeedback}
                hintArrowId={hintArrowId}
                hintTier={hintTier}
                selectedArrowId={selectedArrowId}
                showGuides={saved.showGuides}
                interactive={gameState === 'PLAYING' && !isResolvingEnd && !showLevelSelect}
                theme={saved.theme}
                boardKey={`${currentLevel.id}-${boardRunId}`}
                onArrowClick={handleArrowClick}
                onExitComplete={handleExitComplete}
                className="h-full w-full"
              />
            </div>
          </main>

          {/* Subtle Bottom Safe-Margin Control Hint / Hint Callout */}
          <footer className="flex shrink-0 items-center justify-center pb-1 text-center text-[12px] tracking-[0.02em] text-[#617082] dark:text-[#7F91A8]">
            {hintTier === 1 ? (
              <span className="font-medium text-[#92400E] dark:text-[#FBBF24]">
                Follow the highlighted arrow &nbsp;·&nbsp; Press H again to reveal its exit ray
              </span>
            ) : hintTier === 2 ? (
              <span className="font-medium text-[#92400E] dark:text-[#FBBF24]">
                Path is clear along the dashed gold line — click the arrow to launch
              </span>
            ) : blockedFeedback ? (
              <span className="font-medium text-[#9E2A1E] dark:text-[#F87171]">
                Blocked — clear the marked arrow first
              </span>
            ) : (
              <>
                <span className="sm:hidden">Tap any clear arrow &nbsp;·&nbsp; H Hint &nbsp;·&nbsp; Z Undo</span>
                <span className="hidden sm:inline">
                  Click any clear arrow &nbsp;·&nbsp; H Hint &nbsp;·&nbsp; Z Undo &nbsp;·&nbsp; G Guides &nbsp;·&nbsp; Esc Pause
                </span>
              </>
            )}
          </footer>
        </div>
      )}

      {/* Status Modals */}
      {gameState === 'PAUSED' && !showLevelSelect && (
        <PauseModal
          levelName={currentLevel.isProcedural ? currentLevel.name : `Plate ${currentLevel.id} · ${currentLevel.name}`}
          onResume={() => {
            soundEngine.playClick();
            setGameState('PLAYING');
          }}
          onRestart={handleRestart}
          onOpenLevels={() => {
            soundEngine.playClick();
            setShowLevelSelect(true);
          }}
          onTitle={() => {
            clearPendingTimers();
            soundEngine.playClick();
            setGameState('TITLE_MENU');
          }}
        />
      )}

      {(gameState === 'VICTORY' || gameState === 'GAME_OVER') && endSnapshot && (
        <EndModal
          snapshot={endSnapshot}
          hasNextCampaignLevel={hasNextCampaignLevel}
          onPrimaryAction={gameState === 'VICTORY' ? handleVictoryPrimary : handleRestart}
          onReplay={handleRestart}
          onSwitchToZen={handleSwitchToZen}
          onTitle={() => {
            clearPendingTimers();
            soundEngine.playClick();
            setGameState('TITLE_MENU');
          }}
        />
      )}

      {showLevelSelect && (
        <LevelSelectModal
          levels={CAMPAIGN_LEVELS}
          highestUnlockedLevel={saved.highestUnlockedLevel}
          progressByLevel={saved.progressByLevel}
          endlessCleared={saved.endlessCleared}
          theme={saved.theme}
          onSelectLevel={handleSelectCampaignLevel}
          onSelectEndless={handleStartEndless}
          onClose={() => setShowLevelSelect(false)}
        />
      )}
    </div>
  );
}
