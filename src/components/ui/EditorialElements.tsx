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
 * Simplified full-bleed book cover frame (zero extra enclosing space around book image).
 */
export const EditorialStudioTile: React.FC<EditorialStudioTileProps> = ({
  title,
  author,
  coverSrc,
  fallbackCoverSrc,
}) => {
  return (
    <div className="relative w-full aspect-[2/3] rounded-[12px] overflow-hidden border border-black/10 dark:border-white/10 shadow-[0_14px_26px_-8px_rgba(15,23,42,0.22),0_4px_10px_-3px_rgba(15,23,42,0.08)] dark:shadow-[0_18px_36px_-8px_rgba(0,0,0,0.72)] transition-all duration-300 ease-out group-hover:-translate-y-1 group-hover:shadow-[0_22px_36px_-8px_rgba(15,23,42,0.28)]">
      <SmartBookCover
        title={title}
        author={author}
        src={coverSrc}
        fallbackSrc={fallbackCoverSrc}
        className="w-full h-full"
      />
    </div>
  );
};

export interface GalleryBookCardProps {
  title: string;
  author: string;
  coverSrc?: string;
  fallbackCoverSrc?: string;
  subtitle?: string;
  onClick?: () => void;
  className?: string;
  eager?: boolean;
  topRightAction?: React.ReactNode;
  progressPercent?: number;
  bottomMeta?: React.ReactNode;
}

/**
 * Signature minimalist floating book item with soft rounded cover corners
 * matching the Explore Bento aesthetic.
 */
export const GalleryBookCard: React.FC<GalleryBookCardProps> = ({
  title,
  author,
  coverSrc,
  fallbackCoverSrc,
  subtitle,
  onClick,
  className = '',
  eager = false,
  topRightAction,
  progressPercent,
  bottomMeta,
}) => {
  return (
    <div
      onClick={onClick}
      role={onClick ? 'button' : undefined}
      tabIndex={onClick ? 0 : undefined}
      onKeyDown={
        onClick
          ? (e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onClick();
              }
            }
          : undefined
      }
      className={`group text-left flex flex-col select-none ${
        onClick ? 'cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-vibe-accent rounded-[14px]' : ''
      } ${className}`}
    >
      {/* Full-Bleed Softly Rounded Book Cover */}
      <div className="relative w-full aspect-[2/3] rounded-[12px] overflow-hidden border border-black/[0.08] dark:border-white/10 shadow-[0_12px_24px_-8px_rgba(15,23,42,0.2),0_4px_10px_-3px_rgba(15,23,42,0.08)] dark:shadow-[0_18px_34px_-8px_rgba(0,0,0,0.72)] group-hover:-translate-y-1 group-hover:shadow-[0_20px_34px_-8px_rgba(15,23,42,0.26),0_8px_16px_-4px_rgba(15,23,42,0.12)] dark:group-hover:shadow-[0_24px_42px_-8px_rgba(0,0,0,0.85)] transition-all duration-300 ease-out">
        <SmartBookCover
          title={title}
          author={author}
          src={coverSrc}
          fallbackSrc={fallbackCoverSrc}
          eager={eager}
          className="w-full h-full"
        />

        {topRightAction && (
          <div onClick={(e) => e.stopPropagation()} className="absolute top-2 right-2 z-20">
            {topRightAction}
          </div>
        )}

        {typeof progressPercent === 'number' && progressPercent > 0 && (
          <div className="pointer-events-none absolute bottom-0 left-0 right-0 h-[4px] bg-black/25 z-10">
            <div
              className="h-full bg-vibe-accent transition-all duration-500 rounded-r-full"
              style={{ width: `${Math.min(100, Math.max(4, progressPercent))}%` }}
            />
          </div>
        )}
      </div>

      {/* Minimal Typography Stack Directly Below Cover */}
      <div className="pt-3 space-y-0.5 min-w-0">
        <h3
          className="font-sans text-[13px] sm:text-[13.5px] font-semibold text-vibe-ink leading-snug line-clamp-2 group-hover:text-vibe-accent transition-colors"
          title={title}
        >
          {title}
        </h3>
        <p className="font-sans text-[11.5px] sm:text-xs text-vibe-ink-muted truncate">
          {subtitle ?? author}
        </p>
        {bottomMeta}
      </div>
    </div>
  );
};

export const GalleryBookSkeleton: React.FC<{ className?: string }> = ({ className = '' }) => (
  <div className={`space-y-2.5 animate-pulse ${className}`}>
    <div className="aspect-[2/3] w-full rounded-[12px] bg-vibe-ink/[0.08]" />
    <div className="h-3.5 bg-vibe-ink/[0.08] rounded-full w-4/5 mt-3" />
    <div className="h-2.5 bg-vibe-ink/[0.05] rounded-full w-3/5" />
  </div>
);

interface StartReadingButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  label?: string;
  variant?: 'charcoal' | 'accent';
  size?: 'sm' | 'md';
}

/**
 * Pill CTA button matching the Explore Bento UI (`Start reading ↗`).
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
      ? 'bg-vibe-accent hover:bg-vibe-accent-hover text-white dark:text-[#064E3B] shadow-[0_12px_24px_-8px_rgba(45,106,79,0.45)]'
      : 'bg-vibe-accent hover:bg-vibe-accent-hover dark:bg-vibe-accent dark:text-[#064E3B] dark:hover:bg-vibe-accent-hover text-white shadow-[0_12px_24px_-8px_rgba(45,106,79,0.28)]';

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
      className={`relative w-full max-w-[330px] sm:max-w-[360px] aspect-[1.46/1] rounded-[10px] p-[5px] bg-[#7EA593] dark:bg-[#2B4338] border border-[#5D8371] dark:border-[#395749] shadow-[18px_22px_38px_-10px_rgba(15,23,42,0.38)] transition-all duration-300 group-hover:-translate-y-1.5 group-hover:shadow-[22px_28px_46px_-10px_rgba(15,23,42,0.44)] select-none ${className}`}
    >
      {/* Inner Book Spread Leaves */}
      <div className="relative w-full h-full grid grid-cols-2 rounded-[6px] overflow-hidden bg-[#FAF8F3] dark:bg-[#191F29] border border-black/15">
        {/* Left Leaf: Editorial Chapter Typography */}
        <div className="relative p-3 sm:p-4 flex flex-col justify-between bg-gradient-to-l from-[#ECE8DE] via-[#FAF8F3] to-[#F7F4EC] dark:from-[#121720] dark:via-[#191F29] dark:to-[#1C232E] text-left">
          <div className="text-center space-y-0.5 pt-0.5">
            <span className="block text-[7px] font-sans uppercase tracking-[0.22em] text-[#8E8B82] dark:text-slate-400">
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

          <div className="flex items-center justify-between text-[7px] font-sans tabular-nums text-[#969288] dark:text-slate-500 border-t border-black/5 dark:border-white/10 pt-1">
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
          <div className="w-full h-full rounded-[4px] overflow-hidden border border-[#DCD7CB] dark:border-slate-700/70 shadow-sm">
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
      className="group focus:outline-none focus-visible:ring-2 focus-visible:ring-vibe-accent rounded-[10px] cursor-pointer text-left block"
    >
      {content}
    </button>
  );
};
