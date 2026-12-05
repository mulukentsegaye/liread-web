import React from 'react';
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
