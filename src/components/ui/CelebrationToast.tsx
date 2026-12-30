import React from 'react';
import { Trophy, Check, X, Flame } from 'lucide-react';
import { useCelebrationStore } from '../../stores/celebrationStore';

export const CelebrationToast: React.FC = () => {
  const { isOpen, minutes, bookTitle, closeCelebration } = useCelebrationStore();

  if (!isOpen) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed top-5 left-1/2 -translate-x-1/2 z-[100] w-[92%] sm:w-auto sm:min-w-[390px] max-w-lg pointer-events-auto"
    >
      <div className="relative overflow-hidden rounded-[22px] bg-vibe-card/95 backdrop-blur-md border border-black/[0.06] dark:border-white/[0.08] shadow-vibe-elevated p-4 sm:p-4.5 transition-all duration-300 celebration-toast-enter">
        <div className="flex items-start gap-3.5">
          {/* Trophy / Celebration Icon */}
          <div className="relative flex-shrink-0 mt-0.5">
            <div className="w-11 h-11 rounded-[14px] bg-vibe-accent text-amber-300 dark:bg-vibe-accent dark:text-[#064E3B] flex items-center justify-center shadow-sm">
              <Trophy className="w-5 h-5 animate-bounce-subtle" />
            </div>
            <div className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-amber-400 text-amber-950 flex items-center justify-center shadow-xs">
              <Check className="w-2.5 h-2.5 stroke-[3]" />
            </div>
          </div>

          {/* Content details */}
          <div className="flex-1 min-w-0 pr-2">
            <div className="flex items-center gap-1.5 mb-1">
              <span className="inline-flex items-center gap-1 text-[10px] font-sans uppercase tracking-wider font-semibold text-vibe-ink bg-[#F5F2EA] dark:bg-vibe-card-subtle px-2.5 py-0.5 rounded-full">
                <Flame className="w-3 h-3 fill-current text-amber-500" />
                Session Complete
              </span>
            </div>

            <h3 className="font-display text-lg font-normal text-vibe-ink tracking-tight leading-snug">
              <span className="font-sans tabular-nums text-vibe-accent font-semibold mr-1.5">
                +{minutes} {minutes === 1 ? 'min' : 'mins'}
              </span>
              Daily Goal Progress!
            </h3>

            <p className="text-xs text-vibe-ink-secondary truncate mt-0.5">
              Logged for <span className="font-medium text-vibe-ink">&ldquo;{bookTitle}&rdquo;</span> · Streak updated
            </p>
          </div>

          {/* Close button */}
          <button
            type="button"
            onClick={closeCelebration}
            aria-label="Dismiss notification"
            className="flex-shrink-0 w-7 h-7 rounded-full bg-[#F5F2EA] dark:bg-vibe-card-subtle text-vibe-ink-muted hover:text-vibe-ink hover:bg-[#ECE8DD] dark:hover:bg-vibe-card-hover flex items-center justify-center transition-colors cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Subtle timer progress countdown bar */}
        <div className="absolute bottom-0 left-0 right-0 h-1 bg-[#F5F2EA] dark:bg-vibe-card-subtle overflow-hidden">
          <div className="h-full bg-vibe-accent dark:bg-vibe-accent celebration-progress-shrink" />
        </div>
      </div>
    </div>
  );
};
