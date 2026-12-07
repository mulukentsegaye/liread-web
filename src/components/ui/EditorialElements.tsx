import React from 'react';
import { ArrowUpRight } from 'lucide-react';
import { SmartBookCover } from '../landing/SmartBookCover';

interface ElongatedArrowSvgProps {
  className?: string;
  direction?: 'right' | 'left';
}

/**
 * Editorial thin elongated arrow matching the landing page carousels and CTAs.
 */
export const ElongatedArrowSvg: React.FC<ElongatedArrowSvgProps> = ({
  className = 'w-12 h-3.5',
  direction = 'right',
}) => {
  if (direction === 'left') {
    return (
      <svg className={className} viewBox="0 0 36 14" fill="none" aria-hidden="true">
        <path
          d="M35 7H2M2 7L7.5 1.5M2 7L7.5 12.5"
          stroke="currentColor"
          strokeWidth="1.25"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }
  return (
    <svg className={className} viewBox="0 0 60 14" fill="none" aria-hidden="true">
      <path
        d="M1 7H58M58 7L52.5 1.5M58 7L52.5 12.5"
        stroke="currentColor"
        strokeWidth="1.35"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
};

interface EditorialStudioTileProps {
  title: string;
  author: string;
  coverSrc?: string;
  fallbackCoverSrc?: string;
  cornerBadge?: React.ReactNode;
  bottomOverlay?: React.ReactNode;
  aspectClassName?: string;
  coverWidthClassName?: string;
}

/**
 * Reusable gallery studio frame matching the landing page's #F2F2F2 light-gray
 * book framing tile with crisp standing book shadow and optional corner tag.
 */
export const EditorialStudioTile: React.FC<EditorialStudioTileProps> = ({
  title,
  author,
  coverSrc,
  fallbackCoverSrc,
  cornerBadge,
  bottomOverlay,
  aspectClassName = 'aspect-[1/1.02]',
  coverWidthClassName = 'w-[56%]',
}) => {
  return (
    <div
      className={`relative editorial-studio-tile ${aspectClassName} flex items-center justify-center p-5 sm:p-7 overflow-hidden transition-colors duration-300`}
    >
      {cornerBadge && (
        <div className="absolute top-3 right-0 z-10 bg-vibe-card px-2.5 py-0.5 text-[10.5px] font-medium text-vibe-ink shadow-[0_2px_6px_rgba(0,0,0,0.05)] border-y border-l border-vibe-border/60">
          {cornerBadge}
        </div>
      )}

      <div
        className={`${coverWidthClassName} aspect-[2/3] relative transition-all duration-300 ease-out group-hover:-translate-y-1.5 group-hover:scale-[1.03] editorial-book-shadow`}
      >
        <SmartBookCover
          title={title}
          author={author}
          src={coverSrc}
          fallbackSrc={fallbackCoverSrc}
          className="w-full h-full rounded-[1px]"
        />
      </div>

      {bottomOverlay}
    </div>
  );
};

interface StartReadingButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  label?: string;
  variant?: 'charcoal' | 'accent';
  size?: 'sm' | 'md';
}

/**
 * Pill CTA button matching the reference open-book reading UI (`Start reading ↗`).
 */
export const StartReadingButton: React.FC<StartReadingButtonProps> = ({
  label = 'Start reading',
  variant = 'charcoal',
  size = 'md',
  className = '',
  type = 'button',
  ...rest
}) => {
  const variantClasses =
    variant === 'accent'
      ? 'bg-vibe-accent hover:bg-vibe-accent-hover text-white shadow-[0_12px_24px_-8px_rgba(45,106,79,0.45)]'
      : 'bg-[#1E2022] hover:bg-vibe-accent dark:bg-vibe-accent dark:hover:bg-vibe-accent-hover text-white shadow-[0_12px_24px_-8px_rgba(30,32,34,0.34)]';

  const sizeClasses =
    size === 'sm' ? 'px-5 py-2 text-xs' : 'px-6 py-2.5 text-xs sm:text-[13px]';

  return (
    <button
      type={type}
      className={`group inline-flex items-center justify-center gap-2 rounded-full font-medium tracking-tight transition-all duration-200 active:scale-[0.98] cursor-pointer ${sizeClasses} ${variantClasses} ${className}`}
      {...rest}
    >
      <span>{label}</span>
      <ArrowUpRight
        className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
        strokeWidth={2}
      />
    </button>
  );
};

interface OpenBookSpreadShowcaseProps {
  title: string;
  author: string;
  coverSrc?: string;
  fallbackCoverSrc?: string;
  excerpt?: string;
  onClick?: () => void;
  className?: string;
}

/**
 * Tactile open-book spread centerpiece: left page displays chapter prose and
 * right page frames the book cover artwork with a realistic center crease and cast shadow.
 */
export const OpenBookSpreadShowcase: React.FC<OpenBookSpreadShowcaseProps> = ({
  title,
  author,
  coverSrc,
  fallbackCoverSrc,
  excerpt,
  onClick,
  className = '',
}) => {
  const snippet =
    excerpt?.trim() ||
    'A quiet afternoon spent turning thoughtful pages becomes an anchor for deep focus, memory, and lifelong clarity.';

  const content = (
    <div
      className={`relative w-full max-w-[330px] sm:max-w-[360px] aspect-[1.46/1] rounded-[4px] p-[5px] bg-[#7EA593] dark:bg-[#2B4338] border border-[#5D8371] dark:border-[#395749] shadow-[18px_22px_38px_-10px_rgba(15,23,42,0.38)] transition-all duration-300 group-hover:-translate-y-1.5 group-hover:shadow-[22px_28px_46px_-10px_rgba(15,23,42,0.44)] select-none ${className}`}
    >
      {/* Inner Book Spread Leaves */}
      <div className="relative w-full h-full grid grid-cols-2 rounded-[2px] overflow-hidden bg-[#FAF8F3] dark:bg-[#191F29] border border-black/15">
        {/* Left Leaf: Editorial Chapter Typography */}
        <div className="relative p-3 sm:p-4 flex flex-col justify-between bg-gradient-to-l from-[#ECE8DE] via-[#FAF8F3] to-[#F7F4EC] dark:from-[#121720] dark:via-[#191F29] dark:to-[#1C232E] text-left">
          <div className="text-center space-y-0.5 pt-0.5">
            <span className="block text-[7px] font-mono uppercase tracking-[0.22em] text-[#8E8B82] dark:text-slate-400">
              Chapter I
            </span>
            <p className="font-display text-[9.5px] sm:text-[10.5px] text-[#2A2D30] dark:text-slate-200 line-clamp-1">
              {title}
            </p>
          </div>

          <div className="my-auto py-1.5 space-y-1">
            <p className="font-serif text-[7.5px] sm:text-[8.5px] leading-[1.55] text-[#45484E] dark:text-slate-300 line-clamp-6">
              {snippet}
            </p>
          </div>

          <div className="flex items-center justify-between text-[7px] font-mono text-[#969288] dark:text-slate-500 border-t border-black/5 dark:border-white/10 pt-1">
            <span>i</span>
            <span className="truncate max-w-[90px]">{author}</span>
          </div>

          {/* Left gutter crease */}
          <div
            className="pointer-events-none absolute inset-y-0 right-0 w-4 bg-gradient-to-l from-black/[0.14] to-transparent"
            aria-hidden="true"
          />
        </div>

        {/* Right Leaf: Illustrated Frontispiece Cover Plate */}
        <div className="relative p-2.5 sm:p-3 flex items-center justify-center bg-gradient-to-r from-[#ECE8DE] via-[#FAF8F3] to-[#F5F2EA] dark:from-[#121720] dark:via-[#191F29] dark:to-[#1C232E]">
          {/* Center fold shadow */}
          <div
            className="pointer-events-none absolute inset-y-0 left-0 w-4 bg-gradient-to-r from-black/[0.16] to-transparent z-10"
            aria-hidden="true"
          />
          <div className="w-full h-full rounded-[1px] overflow-hidden border border-[#DCD7CB] dark:border-slate-700/70 shadow-sm">
            <SmartBookCover
              title={title}
              author={author}
              src={coverSrc}
              fallbackSrc={fallbackCoverSrc}
              showSpineLight={false}
              eager={true}
              className="w-full h-full"
            />
          </div>
        </div>

        {/* Tactile stacked page edges on left & right boundaries */}
        <div
          className="pointer-events-none absolute inset-y-0 left-0 w-[3px] bg-gradient-to-r from-black/15 to-transparent"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute inset-y-0 right-0 w-[3px] bg-gradient-to-l from-black/15 to-transparent"
          aria-hidden="true"
        />
      </div>
    </div>
  );

  if (!onClick) {
    return content;
  }

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={`Open ${title} preview and monograph`}
      className="group focus:outline-none focus-visible:ring-2 focus-visible:ring-vibe-accent rounded-[4px] cursor-pointer text-left block"
    >
      {content}
    </button>
  );
};
