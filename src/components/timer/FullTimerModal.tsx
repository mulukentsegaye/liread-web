import React, { useEffect, useState, useRef } from 'react';
import { ChevronDown, Play, Pause, Square, RotateCcw } from 'lucide-react';
import { useTimerStore } from '../../stores/timerStore';
import { useAuthStore } from '../../stores/authStore';
import { useCelebrationStore } from '../../stores/celebrationStore';
import { useReflectionStore } from '../../stores/reflectionStore';
import { AmbientAudioController } from './AmbientAudioController';
import { NavigationTab } from '../layout/SidebarLeft';
import { SmartBookCover } from '../landing/SmartBookCover';
import { FEATURE_FLAGS } from '../../utils/featureFlags';

interface FullTimerModalProps {
  previousTab?: NavigationTab;
}

const TAB_NAME_MAP: Record<NavigationTab, string> = {
  feed: 'Community Feed',
  explore: 'Explore Books',
  timer: 'Explore Books',
  analytics: 'My Progress',
  leaderboard: 'Explore Books',
  sanctuary: 'Explore Books',
  bookshelf: 'My Bookshelf',
  saved: 'My Bookshelf',
  book_details: 'Book Info',
  profile: 'Reader Profile',
};

export const FullTimerModal: React.FC<FullTimerModalProps> = ({ previousTab = 'explore' }) => {
  const {
    isFullScreenOpen,
    setFullScreenOpen,
    isRunning,
    bookTitle,
    bookAuthor,
    coverImageUrl,
    pauseTimer,
    resumeTimer,
    resetTimer,
    stopTimer,
    getElapsedSeconds
  } = useTimerStore();

  const { logSessionMinutes } = useAuthStore();
  const { showCelebration } = useCelebrationStore();
  const [seconds, setSeconds] = useState(getElapsedSeconds());

  // Transition & lifecycle states
  const [isRendered, setIsRendered] = useState(isFullScreenOpen);
  const [transitionStage, setTransitionStage] = useState<'idle' | 'entering' | 'exiting'>('idle');
  const enterTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const exitTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Synchronize elapsed clock
  useEffect(() => {
    setSeconds(getElapsedSeconds());
    const interval = setInterval(() => {
      setSeconds(getElapsedSeconds());
    }, 1000);
    return () => clearInterval(interval);
  }, [isRunning, getElapsedSeconds]);

  // Synchronize store opening/closing with peaceful page transitions
  useEffect(() => {
    if (isFullScreenOpen) {
      if (exitTimeoutRef.current) clearTimeout(exitTimeoutRef.current);
      setIsRendered(true);
      setTransitionStage('entering');

      enterTimeoutRef.current = setTimeout(() => {
        setTransitionStage('idle');
      }, 380);
    } else if (isRendered && transitionStage !== 'exiting') {
      // Gracefully handle external close (e.g. from background actions)
      setTransitionStage('exiting');
      exitTimeoutRef.current = setTimeout(() => {
        setIsRendered(false);
        setTransitionStage('idle');
      }, 220);
    }
  }, [isFullScreenOpen]);

  // Clean up any timeouts on unmount
  useEffect(() => {
    return () => {
      if (enterTimeoutRef.current) clearTimeout(enterTimeoutRef.current);
      if (exitTimeoutRef.current) clearTimeout(exitTimeoutRef.current);
    };
  }, []);

  // Peaceful close handler with exit animation
  const handleClose = (onComplete?: () => void) => {
    if (transitionStage === 'exiting') return;

    if (enterTimeoutRef.current) clearTimeout(enterTimeoutRef.current);
    if (exitTimeoutRef.current) clearTimeout(exitTimeoutRef.current);

    setTransitionStage('exiting');

    exitTimeoutRef.current = setTimeout(() => {
      onComplete?.();
      setFullScreenOpen(false);
      setIsRendered(false);
      setTransitionStage('idle');
    }, 220);
  };

  // Keyboard accessibility: Escape key closes with peaceful transition
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isRendered && transitionStage !== 'exiting') {
        handleClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isRendered, transitionStage]);

  if (!isRendered) return null;

  const formatHours = Math.floor(seconds / 3600).toString().padStart(2, '0');
  const formatMins = Math.floor((seconds % 3600) / 60).toString().padStart(2, '0');
  const formatSecs = (seconds % 60).toString().padStart(2, '0');

  const handleStopAndSave = () => {
    handleClose(() => {
      const mins = stopTimer();
      if (mins > 0) {
        logSessionMinutes(mins, bookTitle);
        if (FEATURE_FLAGS.ENABLE_FEED_UI) {
          useReflectionStore.getState().openReflection(mins, bookTitle, bookAuthor);
        } else {
          showCelebration(mins, bookTitle || 'Reading Session');
        }
      }
    });
  };

  const backDestinationName = TAB_NAME_MAP[previousTab] || 'Explore Books';
  const transitionClass =
    transitionStage === 'exiting'
      ? 'timer-page-exit'
      : transitionStage === 'entering'
      ? 'timer-page-enter'
      : '';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Distraction-free reading timer"
      className={`fixed inset-0 z-50 flex flex-col justify-between p-3.5 sm:p-8 md:p-12 pt-[max(0.75rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))] overflow-y-auto overflow-x-hidden w-full max-w-full bg-vibe-bg text-vibe-ink backdrop-blur-md transition-colors duration-500 ${transitionClass}`}
    >
      {/* Signature Liread Ambient Top Beam during Transition */}
      {transitionStage !== 'idle' && (
        <div className="peaceful-top-beam" aria-hidden="true" />
      )}

      {/* Minimal Top Bar */}
      <div className="flex items-center justify-between max-w-4xl w-full mx-auto relative z-10 timer-element-reveal-1 gap-3">
        <button
          type="button"
          onClick={() => handleClose()}
          aria-label={`Return to ${backDestinationName}`}
          className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-full border border-vibe-border/80 bg-vibe-card/80 text-xs font-medium text-vibe-ink-secondary hover:text-vibe-ink hover:bg-vibe-card-subtle transition-colors group cursor-pointer"
        >
          <ChevronDown className="w-4 h-4 text-vibe-ink-muted group-hover:translate-y-0.5 transition-transform" />
          <span>Minimize</span>
        </button>

        <div className="flex items-center gap-2 text-[11px] font-medium uppercase tracking-[0.14em] text-vibe-ink-muted">
          <span
            className={`w-1.5 h-1.5 rounded-full ${
              isRunning ? 'bg-vibe-accent animate-pulse' : 'bg-vibe-ink-muted/40'
            }`}
          />
          <span>{isRunning ? 'In Session' : 'Focus Mode'}</span>
        </div>
      </div>

      {/* Center Focus Display */}
      <div className="w-full max-w-md mx-auto flex flex-col items-center justify-center text-center space-y-5 sm:space-y-6 my-auto py-4 sm:py-6 relative z-10 timer-element-reveal-2 px-2">
        
        {/* Book Jacket Art */}
        <div className="relative w-24 sm:w-32 aspect-[2/3] rounded-[12px] editorial-book-shadow overflow-hidden flex-shrink-0 border border-black/[0.06] dark:border-white/10">
          <SmartBookCover
            title={bookTitle}
            author={bookAuthor}
            src={coverImageUrl}
            eager={true}
            className="w-full h-full"
          />
        </div>

        {/* Current Book Info */}
        <div className="space-y-1 max-w-full px-2">
          <h1 className="font-display text-2xl sm:text-3xl font-normal leading-tight text-vibe-ink break-words line-clamp-2">
            {bookTitle}
          </h1>
          <p className="text-xs sm:text-sm text-vibe-ink-muted truncate">
            by {bookAuthor}
          </p>
        </div>

        {/* Tranquil Editorial Clock (zero slashed zeroes) */}
        <div className="font-sans text-5xl sm:text-6xl md:text-7xl font-light tracking-tight py-1 select-none text-vibe-ink tabular-nums">
          <span>{formatHours}</span>
          <span className="opacity-45 mx-0.5">:</span>
          <span>{formatMins}</span>
          <span className="opacity-45 mx-0.5">:</span>
          <span>{formatSecs}</span>
        </div>

        {/* Harmonious Pill Controls */}
        <div className="flex items-center justify-center gap-3 sm:gap-4 w-full">
          <button
            type="button"
            onClick={resetTimer}
            aria-label="Reset timer"
            className="w-11 h-11 sm:w-12 sm:h-12 rounded-full border border-black/[0.06] dark:border-white/10 bg-[#F5F2EA] dark:bg-vibe-card text-vibe-ink-secondary hover:text-vibe-ink hover:bg-[#ECE8DD] dark:hover:bg-vibe-card-subtle transition-colors flex items-center justify-center flex-shrink-0 cursor-pointer"
            title="Reset timer"
          >
            <RotateCcw className="w-4 h-4 sm:w-[18px] sm:h-[18px]" />
          </button>

          <button
            type="button"
            onClick={isRunning ? pauseTimer : resumeTimer}
            aria-label={isRunning ? 'Pause reading' : (seconds > 0 ? 'Resume reading' : 'Start reading')}
            className="h-12 sm:h-[52px] flex items-center justify-center gap-2.5 px-7 sm:px-9 rounded-full bg-vibe-accent hover:bg-vibe-accent-hover dark:bg-vibe-accent dark:hover:bg-vibe-accent-hover dark:text-[#064E3B] text-white text-sm sm:text-base font-semibold shadow-sm transition-all active:scale-[0.98] flex-shrink-0 cursor-pointer"
          >
            {isRunning ? (
              <>
                <Pause className="w-4 h-4 sm:w-5 sm:h-5 fill-current" />
                <span>Pause</span>
              </>
            ) : (
              <>
                <Play className="w-4 h-4 sm:w-5 sm:h-5 fill-current" />
                <span>{seconds > 0 ? 'Resume Reading' : 'Start Reading'}</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleStopAndSave}
            aria-label="Finish and save reading session"
            className="w-11 h-11 sm:w-12 sm:h-12 rounded-full border border-vibe-border/80 bg-vibe-card/80 text-vibe-ink-secondary hover:text-vibe-ink hover:bg-vibe-card-subtle transition-colors flex items-center justify-center flex-shrink-0 cursor-pointer"
            title="Finish & log session"
          >
            <Square className="w-4 h-4 fill-current" />
          </button>
        </div>

        {/* Ambient Background Audio paired with Active Vibe */}
        <div className="w-full pt-1">
          <AmbientAudioController />
        </div>

      </div>

      {/* Bottom Quote */}
      <div className="w-full text-center max-w-lg mx-auto pt-2 relative z-10 timer-element-reveal-3 px-4">
        <p className="font-display italic text-xs sm:text-sm text-vibe-ink-muted leading-relaxed font-normal">
          “The more that you read, the more things you will know. The more that you learn, the more places you'll go.”
        </p>
      </div>

    </div>
  );
};
