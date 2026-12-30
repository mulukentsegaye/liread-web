import React, { useState, useEffect } from 'react';
import { Target, Clock, X, Plus, Minus, Check } from 'lucide-react';
import { useNoticeStore, toast } from '../../stores/noticeStore';

const PRESET_MINUTES = [15, 30, 45, 60, 90, 120];

export const GoalAdjustModal: React.FC = () => {
  const { goalModal, closeGoalModal } = useNoticeStore();
  const [minutes, setMinutes] = useState(60);

  useEffect(() => {
    if (goalModal?.isOpen) {
      setMinutes(goalModal.initialMinutes || 60);
    }
  }, [goalModal]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && goalModal?.isOpen) {
        closeGoalModal();
      }
    };
    if (goalModal?.isOpen) {
      window.addEventListener('keydown', handleKeyDown);
    }
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [goalModal, closeGoalModal]);

  if (!goalModal?.isOpen) return null;

  const handleAdjust = (delta: number) => {
    setMinutes((prev) => Math.max(5, Math.min(480, prev + delta)));
  };

  const handleSave = () => {
    const finalMinutes = Math.max(5, Math.min(480, minutes));
    if (goalModal.onSave) {
      goalModal.onSave(finalMinutes);
    }
    toast.success(`Daily reading goal set to ${finalMinutes} minutes per day.`, 'Goal Updated');
    closeGoalModal();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="goal-modal-title"
      className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-fade-in"
      onClick={closeGoalModal}
    >
      <div
        className="relative w-full max-w-md rounded-[22px] bg-vibe-card border border-black/[0.06] dark:border-white/[0.08] shadow-vibe-elevated p-6 sm:p-7 max-h-[92dvh] overflow-y-auto overscroll-contain transition-all duration-300 celebration-toast-enter"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Close Button */}
        <button
          type="button"
          onClick={closeGoalModal}
          aria-label="Close dialog"
          className="absolute top-4 right-4 w-8 h-8 rounded-full bg-[#F5F2EA] dark:bg-vibe-card-subtle text-vibe-ink-muted hover:text-vibe-ink hover:bg-[#ECE8DD] dark:hover:bg-vibe-card-hover flex items-center justify-center transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="flex flex-col items-center text-center mt-1">
          {/* Target Icon */}
          <div className="w-12 h-12 rounded-[14px] bg-vibe-accent text-amber-300 dark:bg-vibe-accent dark:text-[#064E3B] flex items-center justify-center mb-3.5 shadow-sm">
            <Target className="w-6 h-6" />
          </div>

          <h3
            id="goal-modal-title"
            className="font-display text-2xl font-normal text-vibe-ink tracking-tight mb-1"
          >
            Adjust Daily Reading Goal
          </h3>
          <p className="text-xs text-vibe-ink-secondary mb-5">
            How many mindful minutes would you like to read each day?
          </p>

          {/* Stepper Display */}
          <div className="w-full bg-[#F5F2EA] dark:bg-vibe-card-subtle rounded-[18px] p-4 mb-4">
            <div className="flex items-center justify-center gap-4">
              <button
                type="button"
                onClick={() => handleAdjust(-5)}
                disabled={minutes <= 5}
                aria-label="Decrease by 5 minutes"
                className="w-10 h-10 rounded-full bg-vibe-card border border-black/[0.06] dark:border-white/[0.08] text-vibe-ink hover:bg-vibe-card-hover disabled:opacity-40 flex items-center justify-center transition-colors shadow-xs cursor-pointer"
              >
                <Minus className="w-4 h-4" />
              </button>

              <div className="text-center min-w-[120px]">
                <div className="font-sans tabular-nums text-4xl font-semibold text-vibe-ink tracking-tight">
                  {minutes}
                </div>
                <div className="text-[11px] font-medium text-vibe-ink-muted uppercase tracking-wider mt-0.5">
                  Minutes / Day
                </div>
              </div>

              <button
                type="button"
                onClick={() => handleAdjust(5)}
                disabled={minutes >= 480}
                aria-label="Increase by 5 minutes"
                className="w-10 h-10 rounded-full bg-vibe-card border border-black/[0.06] dark:border-white/[0.08] text-vibe-ink hover:bg-vibe-card-hover disabled:opacity-40 flex items-center justify-center transition-colors shadow-xs cursor-pointer"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>

            {/* Quick Adjustment Steppers (-15, +15) */}
            <div className="flex items-center justify-center gap-2 mt-3 pt-3 border-t border-black/[0.06] dark:border-white/[0.08]">
              <button
                type="button"
                onClick={() => handleAdjust(-15)}
                disabled={minutes <= 15}
                className="px-3.5 py-1 text-[11px] font-sans tabular-nums font-semibold rounded-full bg-vibe-card text-vibe-ink-secondary hover:text-vibe-ink transition-colors disabled:opacity-40 cursor-pointer"
              >
                -15m
              </button>
              <button
                type="button"
                onClick={() => handleAdjust(15)}
                disabled={minutes >= 465}
                className="px-3.5 py-1 text-[11px] font-sans tabular-nums font-semibold rounded-full bg-vibe-card text-vibe-ink-secondary hover:text-vibe-ink transition-colors disabled:opacity-40 cursor-pointer"
              >
                +15m
              </button>
            </div>
          </div>

          {/* Quick Preset Chips */}
          <div className="w-full mb-6">
            <div className="text-[10.5px] font-semibold text-vibe-ink-muted uppercase tracking-[0.12em] mb-2 text-left">
              Quick presets
            </div>
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
              {PRESET_MINUTES.map((preset) => {
                const isActive = minutes === preset;
                return (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setMinutes(preset)}
                    className={`py-2 px-1 text-xs font-sans tabular-nums font-semibold rounded-full transition-colors cursor-pointer ${
                      isActive
                        ? 'bg-vibe-accent text-white dark:bg-vibe-accent dark:text-[#064E3B] shadow-xs'
                        : 'bg-[#F5F2EA] text-vibe-ink hover:bg-[#ECE8DD] dark:bg-vibe-card-subtle dark:hover:bg-vibe-card-hover'
                    }`}
                  >
                    {preset}m
                  </button>
                );
              })}
            </div>
          </div>

          {/* Action Buttons */}
          <div className="w-full flex items-center justify-center gap-3">
            <button
              type="button"
              onClick={closeGoalModal}
              className="flex-1 px-4 py-2.5 rounded-full bg-[#F5F2EA] hover:bg-[#ECE8DD] dark:bg-vibe-card-subtle dark:hover:bg-vibe-card-hover text-vibe-ink-secondary hover:text-vibe-ink text-sm font-semibold transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSave}
              className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full bg-vibe-accent hover:bg-vibe-accent-hover dark:bg-vibe-accent dark:hover:bg-vibe-accent-hover dark:text-[#064E3B] text-white text-sm font-semibold transition-colors cursor-pointer"
            >
              <Check className="w-4 h-4 text-amber-300 dark:text-[#064E3B]" />
              <span>Save Goal</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
