import React, { useEffect, useState } from 'react';
import { Pause, Play, Square, Maximize2 } from 'lucide-react';
import { useTimerStore } from '../../stores/timerStore';
import { useAuthStore } from '../../stores/authStore';
import { useCelebrationStore } from '../../stores/celebrationStore';
import { useReflectionStore } from '../../stores/reflectionStore';
import { AmbientAudioController } from './AmbientAudioController';
import { FEATURE_FLAGS } from '../../utils/featureFlags';

export const FloatingTimerBar: React.FC = () => {
  const {
    isRunning,
    isFullScreenOpen,
    bookTitle,
    bookAuthor,
    subtitleNote,
    coverImageUrl,
    pauseTimer,
    resumeTimer,
    stopTimer,
    getElapsedSeconds,
    setFullScreenOpen
  } = useTimerStore();

  const { logSessionMinutes } = useAuthStore();
  const { showCelebration } = useCelebrationStore();
  const [seconds, setSeconds] = useState(getElapsedSeconds());

  useEffect(() => {
    setSeconds(getElapsedSeconds());
    const interval = setInterval(() => {
      setSeconds(getElapsedSeconds());
    }, 1000);
    return () => clearInterval(interval);
  }, [isRunning, getElapsedSeconds]);

  const formatTime = (totalSeconds: number) => {
    const hrs = Math.floor(totalSeconds / 3600);
    const mins = Math.floor((totalSeconds % 3600) / 60);
    const secs = totalSeconds % 60;
    return `${hrs.toString().padStart(2, '0')}:${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const handleStop = (e: React.MouseEvent) => {
    e.stopPropagation();
    const minutesRead = stopTimer();
    if (minutesRead > 0) {
      logSessionMinutes(minutesRead, bookTitle);
      if (FEATURE_FLAGS.ENABLE_FEED_UI) {
        useReflectionStore.getState().openReflection(minutesRead, bookTitle, bookAuthor);
      } else {
        showCelebration(minutesRead, bookTitle || 'Reading Session');
      }
    }
  };

  const handleTogglePlay = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (isRunning) {
      pauseTimer();
    } else {
      resumeTimer();
    }
  };

  const bookInitial = bookTitle ? bookTitle.slice(0, 3).toUpperCase() : 'LIR';
  const isIdle = !isRunning && seconds === 0;

  if (isIdle) {
    return null;
  }

  return (
    <div 
      onClick={() => setFullScreenOpen(true)}
      className={`fixed ${
        isIdle
          ? 'hidden md:flex md:bottom-5 md:right-6 md:left-auto md:translate-x-0 md:max-w-[390px] md:rounded-full md:px-4'
          : 'flex bottom-[calc(env(safe-area-inset-bottom)+4.5rem)] md:bottom-6 left-1/2 -translate-x-1/2 w-[94%] sm:w-[88%] md:max-w-xl rounded-[22px] p-2.5 sm:p-3 px-3.5 sm:px-4'
      } z-40 py-2 bg-vibe-card/95 backdrop-blur-md border border-black/[0.06] dark:border-white/[0.08] shadow-vibe-elevated items-center justify-between gap-2 sm:gap-3 cursor-pointer transition-all duration-300 group hover:border-vibe-accent/40 ${
        isFullScreenOpen ? 'opacity-0 pointer-events-none translate-y-4' : 'opacity-100 translate-y-0'
      }`}
      title="Click to open full distraction-free reading timer"
    >
      {/* Left: Thumbnail & Book Details */}
      <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 relative z-10">
        <div className="relative w-9 h-11 rounded-[8px] overflow-hidden border border-black/10 dark:border-white/10 bg-[#F5F2EA] dark:bg-vibe-card-subtle shadow-xs flex-shrink-0 flex items-center justify-center">
          {coverImageUrl ? (
            <img src={coverImageUrl} alt={bookTitle} className="w-full h-full object-cover" />
          ) : (
            <span className="font-sans text-[8px] font-bold text-vibe-ink text-center leading-none">
              {bookInitial}
            </span>
          )}
        </div>

        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <span className={`w-1.5 h-1.5 rounded-full flex-shrink-0 bg-vibe-accent ${isRunning ? 'animate-pulse' : 'opacity-40'}`} />
            <span className="font-sans text-[10px] font-medium tracking-wider uppercase truncate text-vibe-accent">
              {isRunning ? 'Reading Now' : (seconds > 0 ? 'Timer Paused' : 'Ready to Start')}
            </span>
          </div>

          <h3 className="font-display text-sm sm:text-[15px] font-normal truncate max-w-[120px] sm:max-w-[200px] text-vibe-ink leading-tight">
            {bookTitle}
          </h3>

          <p className="hidden sm:block text-[11px] truncate max-w-[180px] text-vibe-ink-muted">
            {subtitleNote}
          </p>
        </div>
      </div>

      {/* Right: Ambient Audio + Digital Stopwatch & Controls */}
      <div className="flex items-center gap-2 sm:gap-2.5 flex-shrink-0 relative z-10">
        <AmbientAudioController compact />

        <div className="text-right">
          <div className="font-sans text-sm sm:text-base font-semibold tracking-tight leading-none text-vibe-ink tabular-nums">
            {formatTime(seconds)}
          </div>
          <span className="hidden sm:inline-block text-[10px] font-medium text-vibe-ink-muted">
            Active session
          </span>
        </div>

        {/* Pause/Play Button */}
        <button
          type="button"
          onClick={handleTogglePlay}
          aria-label={isRunning ? 'Pause timer' : (seconds > 0 ? 'Resume timer' : 'Start timer')}
          className="h-9 px-3.5 rounded-full bg-vibe-accent hover:bg-vibe-accent-hover dark:bg-vibe-accent dark:text-[#064E3B] dark:hover:bg-vibe-accent-hover text-white text-xs font-medium transition-colors flex items-center gap-1.5 cursor-pointer"
        >
          {isRunning ? (
            <>
              <Pause className="w-3.5 h-3.5 fill-current" />
              <span className="hidden sm:inline">Pause</span>
            </>
          ) : (
            <>
              <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
              <span className="hidden sm:inline">{seconds > 0 ? 'Resume' : 'Start'}</span>
            </>
          )}
        </button>

        {/* Stop Button */}
        <button
          type="button"
          onClick={handleStop}
          aria-label="Stop and log reading session"
          className="w-9 h-9 flex items-center justify-center rounded-full bg-[#F5F2EA] hover:bg-[#ECE8DD] dark:bg-vibe-card-subtle dark:hover:bg-vibe-card-hover text-vibe-ink-secondary hover:text-vibe-ink transition-colors cursor-pointer"
          title="Stop & save session"
        >
          <Square className="w-3.5 h-3.5 fill-current" />
        </button>

        {/* Fullscreen Expand Icon */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setFullScreenOpen(true);
          }}
          aria-label="Expand distraction-free mode"
          className="hidden sm:flex w-8 h-8 items-center justify-center rounded-full text-vibe-ink-muted hover:text-vibe-ink hover:bg-[#F5F2EA] dark:hover:bg-vibe-card-subtle transition-colors cursor-pointer"
          title="Full screen reading mode"
        >
          <Maximize2 className="w-3.5 h-3.5" />
        </button>
      </div>

    </div>
  );
};
