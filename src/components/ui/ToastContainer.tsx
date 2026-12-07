import React from 'react';
import { X, ArrowRight } from 'lucide-react';
import { useNoticeStore, ToastItem, ToastType } from '../../stores/noticeStore';

export const ToastContainer: React.FC = () => {
  const { toasts, removeToast, isDndActive } = useNoticeStore();

  if (isDndActive || toasts.length === 0) return null;

  return (
    <div
      role="region"
      aria-label="Notifications"
      className="fixed top-[4.25rem] sm:top-[4.5rem] right-4 sm:right-6 z-[115] flex flex-col items-end gap-2.5 max-w-[calc(100vw-2rem)] sm:max-w-[420px] pointer-events-none"
    >
      {toasts.map((toast) => (
        <ToastCard key={toast.id} toast={toast} onDismiss={() => removeToast(toast.id)} />
      ))}
    </div>
  );
};

interface StatusGlyphProps {
  type: ToastType;
}

/** Crisp solid geometric SVG glyphs tailored for capsule alert pills. */
const StatusGlyph: React.FC<StatusGlyphProps> = ({ type }) => {
  if (type === 'success') {
    return (
      <svg
        viewBox="0 0 32 32"
        className="w-8 h-8 sm:w-[34px] sm:h-[34px] text-[#1A9E52] dark:text-[#22B560] flex-shrink-0"
        aria-hidden="true"
      >
        <circle cx="16" cy="16" r="15" fill="currentColor" />
        <path
          d="M10.4 16.4L14.1 20.1L21.8 12.1"
          stroke="white"
          strokeWidth="2.55"
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
        />
      </svg>
    );
  }

  if (type === 'warning') {
    return (
      <svg
        viewBox="0 0 32 32"
        className="w-8 h-8 sm:w-[34px] sm:h-[34px] text-[#F2A007] dark:text-[#F59E0B] flex-shrink-0"
        aria-hidden="true"
      >
        <path
          d="M14.25 4.4C15.03 3.05 16.97 3.05 17.75 4.4L29.15 24.15C29.93 25.5 28.96 27.18 27.4 27.18H4.6C3.04 27.18 2.07 25.5 2.85 24.15L14.25 4.4Z"
          fill="currentColor"
        />
        <line
          x1="16"
          y1="11.5"
          x2="16"
          y2="18.2"
          stroke="white"
          strokeWidth="2.45"
          strokeLinecap="round"
        />
        <circle cx="16" cy="22.4" r="1.4" fill="white" />
      </svg>
    );
  }

  if (type === 'error') {
    return (
      <svg
        viewBox="0 0 32 32"
        className="w-8 h-8 sm:w-[34px] sm:h-[34px] text-[#CE1414] dark:text-[#E53935] flex-shrink-0"
        aria-hidden="true"
      >
        <path
          d="M10.2 2.2H21.8L29.8 10.2V21.8L21.8 29.8H10.2L2.2 21.8V10.2L10.2 2.2Z"
          fill="currentColor"
          stroke="currentColor"
          strokeWidth="1"
          strokeLinejoin="round"
        />
        <line
          x1="16"
          y1="9.6"
          x2="16"
          y2="17.2"
          stroke="white"
          strokeWidth="2.6"
          strokeLinecap="round"
        />
        <circle cx="16" cy="21.8" r="1.5" fill="white" />
      </svg>
    );
  }

  // info
  return (
    <svg
      viewBox="0 0 32 32"
      className="w-8 h-8 sm:w-[34px] sm:h-[34px] text-[#2F6EE5] dark:text-[#3B82F6] flex-shrink-0"
      aria-hidden="true"
    >
      <circle cx="16" cy="16" r="15" fill="currentColor" />
      <line
        x1="16"
        y1="9.6"
        x2="16"
        y2="17.2"
        stroke="white"
        strokeWidth="2.6"
        strokeLinecap="round"
      />
      <circle cx="16" cy="21.8" r="1.5" fill="white" />
    </svg>
  );
};

interface ToastCardProps {
  toast: ToastItem;
  onDismiss: () => void;
}

const ToastCard: React.FC<ToastCardProps> = ({ toast, onDismiss }) => {
  const isAssertive = toast.type === 'error' || toast.type === 'warning';
  const isCompactPill =
    (!toast.title || toast.title.length <= 36) &&
    toast.message.length <= 68 &&
    !toast.action;

  return (
    <div
      role={isAssertive ? 'alert' : 'status'}
      aria-live={isAssertive ? 'assertive' : 'polite'}
      className={`pointer-events-auto w-fit min-w-[270px] sm:min-w-[300px] max-w-full bg-white/95 dark:bg-vibe-card/95 backdrop-blur-md border border-black/[0.07] dark:border-white/[0.08] ring-1 ring-inset ring-white/75 dark:ring-white/[0.04] shadow-[0_10px_28px_-6px_rgba(15,23,42,0.11),0_2px_6px_-1px_rgba(15,23,42,0.05)] dark:shadow-[0_14px_34px_-8px_rgba(0,0,0,0.65)] transition-all duration-200 toast-pill-enter ${
        isCompactPill
          ? 'rounded-full py-2.5 pl-3 pr-3 sm:py-3 sm:pl-3.5 sm:pr-4'
          : 'rounded-[24px] py-3 pl-3.5 pr-3.5 sm:py-3.5 sm:pl-4 sm:pr-4'
      }`}
    >
      <div className={`flex ${isCompactPill ? 'items-center' : 'items-start'} gap-3 sm:gap-3.5`}>
        {/* Geometric Status Badge */}
        <div className={isCompactPill ? '' : 'mt-0.5'}>
          <StatusGlyph type={toast.type} />
        </div>

        {/* Clean Sans Typography Stack */}
        <div className="flex-1 min-w-0 pr-1">
          {toast.title && (
            <h4 className="font-sans text-[13.5px] sm:text-[14px] font-semibold text-vibe-ink tracking-[-0.015em] leading-tight">
              {toast.title}
            </h4>
          )}
          <p
            className={`font-sans leading-snug ${
              toast.title
                ? 'text-[12px] sm:text-[12.5px] font-normal text-vibe-ink-muted mt-0.5'
                : 'text-[13px] sm:text-[13.5px] font-medium text-vibe-ink'
            }`}
          >
            {toast.message}
          </p>

          {toast.action && (
            <div className="mt-2">
              <button
                type="button"
                onClick={() => {
                  toast.action?.onClick();
                  onDismiss();
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1 text-[11px] font-semibold rounded-full bg-vibe-accent text-white hover:bg-vibe-accent-hover transition-colors shadow-2xs cursor-pointer"
              >
                <span>{toast.action.label}</span>
                <ArrowRight className="w-3 h-3" />
              </button>
            </div>
          )}
        </div>

        {/* Subtle Minimal Close Button */}
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss notification"
          className={`flex-shrink-0 w-7 h-7 rounded-full text-vibe-ink-muted/75 hover:text-vibe-ink hover:bg-vibe-ink/[0.06] flex items-center justify-center transition-colors cursor-pointer ${
            isCompactPill ? '' : '-mt-0.5'
          }`}
        >
          <X className="w-4 h-4" strokeWidth={2} />
        </button>
      </div>
    </div>
  );
};
