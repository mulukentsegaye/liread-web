import React, { useState } from 'react';
import { BookOpen } from 'lucide-react';

interface SmartBookCoverProps {
  title: string;
  author: string;
  src?: string;
  fallbackSrc?: string;
  alt?: string;
  className?: string;
  imgClassName?: string;
  showSpineLight?: boolean;
}

/**
 * Renders an editorial book cover with realistic subtle left spine crease lighting
 * and a clean typographic book-jacket fallback if external artwork cannot load.
 */
export const SmartBookCover: React.FC<SmartBookCoverProps> = ({
  title,
  author,
  src,
  fallbackSrc,
  alt,
  className = '',
  imgClassName = '',
  showSpineLight = true,
}) => {
  const [primaryFailed, setPrimaryFailed] = useState(false);
  const [secondaryFailed, setSecondaryFailed] = useState(false);

  const activeSrc = !primaryFailed && src ? src : !secondaryFailed && fallbackSrc ? fallbackSrc : undefined;

  const handleError = () => {
    if (!primaryFailed && src) {
      setPrimaryFailed(true);
    } else {
      setSecondaryFailed(true);
    }
  };

  if (!activeSrc) {
    return (
      <div
        className={`relative flex flex-col justify-between bg-[#F4F2EB] border border-[#E5E2D9] p-4 select-none overflow-hidden ${className}`}
      >
        {showSpineLight && (
          <div
            className="pointer-events-none absolute inset-y-0 left-0 w-2.5 bg-gradient-to-r from-black/10 via-white/25 to-transparent"
            aria-hidden="true"
          />
        )}
        <div className="flex items-center justify-between text-[9px] font-mono uppercase tracking-[0.16em] text-[#7D8087] pl-1">
          <span>Liread Edition</span>
          <BookOpen className="w-3 h-3 text-vibe-accent" />
        </div>
        <div className="my-auto pl-1 space-y-1.5">
          <h4 className="font-display text-sm sm:text-base font-semibold text-[#1E2022] leading-snug line-clamp-3">
            {title}
          </h4>
          <p className="text-[10px] uppercase tracking-[0.12em] text-[#6E7175] line-clamp-1">
            {author}
          </p>
        </div>
        <div className="border-t border-[#E4E1D8] pt-2 pl-1 text-[9px] font-mono text-vibe-accent">
          EPUB · Offline
        </div>
      </div>
    );
  }

  return (
    <div className={`relative overflow-hidden bg-[#EBEAE4] ${className}`}>
      <img
        src={activeSrc}
        alt={alt || `${title} by ${author}`}
        onError={handleError}
        loading="lazy"
        decoding="async"
        className={`w-full h-full object-cover block select-none ${imgClassName}`}
      />
      {showSpineLight && (
        <div
          className="pointer-events-none absolute inset-y-0 left-0 w-[10px] bg-gradient-to-r from-black/[0.14] via-white/[0.18] to-transparent"
          aria-hidden="true"
        />
      )}
    </div>
  );
};
