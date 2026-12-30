import React, { useEffect } from 'react';
import { 
  AlertCircle, 
  AlertTriangle, 
  Info, 
  CheckCircle2, 
  BookOpen,
  X, 
  ArrowRight 
} from 'lucide-react';
import { useNoticeStore } from '../../stores/noticeStore';

export const AlertModal: React.FC = () => {
  const { alertModal, closeAlertModal } = useNoticeStore();

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && alertModal) {
        if (alertModal.onCancel) {
          alertModal.onCancel();
        }
        closeAlertModal();
      }
    };
    if (alertModal) {
      window.addEventListener('keydown', handleKeyDown);
    }
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [alertModal, closeAlertModal]);

  if (!alertModal) return null;

  const isGuest = alertModal.type === 'guest';
  const isWarning = alertModal.type === 'warning';
  const isError = alertModal.type === 'error';
  const isSuccess = alertModal.type === 'success';

  const confirmText = alertModal.confirmLabel || (isGuest ? 'Create Account' : 'Got it');
  const cancelText = alertModal.cancelLabel || (isGuest ? 'Keep Browsing' : (alertModal.onCancel ? 'Cancel' : undefined));

  const handleConfirm = () => {
    if (alertModal.onConfirm) {
      alertModal.onConfirm();
    }
    closeAlertModal();
  };

  const handleCancel = () => {
    if (alertModal.onCancel) {
      alertModal.onCancel();
    }
    closeAlertModal();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="alert-modal-title"
      className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-fade-in"
      onClick={handleCancel}
    >
      <div
        className="relative w-full max-w-md rounded-[22px] bg-vibe-card border border-black/[0.06] dark:border-white/[0.08] shadow-vibe-elevated p-6 sm:p-7 overflow-hidden transition-all duration-300 celebration-toast-enter"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Close Button */}
        <button
          type="button"
          onClick={handleCancel}
          aria-label="Close dialog"
          className="absolute top-4 right-4 w-8 h-8 rounded-full bg-[#F5F2EA] dark:bg-vibe-card-subtle text-vibe-ink-muted hover:text-vibe-ink hover:bg-[#ECE8DD] dark:hover:bg-vibe-card-hover flex items-center justify-center transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="flex flex-col items-center text-center mt-1">
          {/* Icon Badge */}
          <div
            className={`w-12 h-12 rounded-[14px] flex items-center justify-center mb-4 shadow-sm ${
              isError
                ? 'bg-rose-500 text-white'
                : isWarning
                ? 'bg-amber-500 text-white'
                : 'bg-vibe-accent text-amber-300 dark:bg-vibe-accent dark:text-[#064E3B]'
            }`}
          >
            {isGuest ? (
              <BookOpen className="w-6 h-6 animate-bounce-subtle" />
            ) : isError ? (
              <AlertCircle className="w-6 h-6" />
            ) : isWarning ? (
              <AlertTriangle className="w-6 h-6" />
            ) : isSuccess ? (
              <CheckCircle2 className="w-6 h-6" />
            ) : (
              <Info className="w-6 h-6" />
            )}
          </div>

          {/* Title */}
          <h3
            id="alert-modal-title"
            className="font-display text-2xl font-normal text-vibe-ink tracking-tight mb-2"
          >
            {alertModal.title}
          </h3>

          {/* Message */}
          <p className="text-sm text-vibe-ink-secondary leading-relaxed max-w-sm mb-6">
            {alertModal.message}
          </p>

          {/* Action Buttons */}
          <div className="w-full flex flex-col sm:flex-row items-center justify-center gap-2.5">
            {cancelText && (
              <button
                type="button"
                onClick={handleCancel}
                className="w-full sm:w-auto flex-1 px-4 py-2.5 rounded-full bg-[#F5F2EA] hover:bg-[#ECE8DD] dark:bg-vibe-card-subtle dark:hover:bg-vibe-card-hover text-vibe-ink-secondary hover:text-vibe-ink text-sm font-semibold transition-colors cursor-pointer"
              >
                {cancelText}
              </button>
            )}

            <button
              type="button"
              onClick={handleConfirm}
              className={`w-full sm:w-auto flex-1 inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full text-sm font-semibold transition-colors cursor-pointer ${
                isError
                  ? 'bg-rose-600 hover:bg-rose-700 text-white'
                  : 'bg-vibe-accent hover:bg-vibe-accent-hover dark:bg-vibe-accent dark:hover:bg-vibe-accent-hover dark:text-[#064E3B] text-white'
              }`}
            >
              <span>{confirmText}</span>
              {isGuest && <ArrowRight className="w-4 h-4 text-amber-300 dark:text-[#064E3B]" />}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
