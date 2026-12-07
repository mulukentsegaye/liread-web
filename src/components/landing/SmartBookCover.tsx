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
  eager?: boolean;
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
  eager = false,
}) => {
  const [primaryFailed, setPrimaryFailed] = useState(false);
  const [secondaryFailed, setSecondaryFailed] = useState(false);
  const [isLoaded, setIsLoaded] = useState(false);

  React.useEffect(() => {
    setPrimaryFailed(false);
    setSecondaryFailed(false);
    setIsLoaded(false);
  }, [src, fallbackSrc]);

  const activeSrc = !primaryFailed && src ? src : !secondaryFailed && fallbackSrc ? fallbackSrc : undefined;

  const handleError = () => {
    setIsLoaded(false);
    if (!primaryFailed && src) {
      setPrimaryFailed(true);
    } else {
      setSecondaryFailed(true);
    }
  };

  const typographicPlate = (
    <div
      className={`flex flex-col justify-between bg-[#F4F2EB] dark:bg-[#1E2430] border border-[#E5E2D9] dark:border-slate-700/60 p-3.5 select-none w-full h-full`}
    >
      <div className="flex items-center justify-between text-[8.5px] font-mono uppercase tracking-[0.14em] text-[#7D8087] dark:text-slate-400 pl-1">
        <span>Liread</span>
        <BookOpen className="w-3 h-3 text-vibe-accent" />
      </div>
      <div className="my-auto pl-1 space-y-1">
        <h4 className="font-display text-xs sm:text-sm font-medium text-[#1E2022] dark:text-slate-100 leading-snug line-clamp-3">
          {title}
        </h4>
        <p className="text-[9.5px] uppercase tracking-[0.1em] text-[#6E7175] dark:text-slate-400 line-clamp-1">
          {author}
        </p>
      </div>
      <div className="border-t border-[#E4E1D8] dark:border-slate-700/50 pt-1.5 pl-1 text-[8.5px] font-mono text-vibe-accent">
        EPUB · Ready
      </div>
    </div>
  );

  if (!activeSrc) {
    return (
      <div className={`relative overflow-hidden ${className}`}>
        {typographicPlate}
        {showSpineLight && (
          <div
            className="pointer-events-none absolute inset-y-0 left-0 w-2.5 bg-gradient-to-r from-black/10 via-white/25 to-transparent"
            aria-hidden="true"
          />
        )}
      </div>
    );
  }

  return (
    <div className={`relative overflow-hidden bg-[#F4F2EB] dark:bg-[#1E2430] ${className}`}>
      {/* Show crisp typographic jacket underneath until remote image loads or if image is offline/slow */}
      {!isLoaded && (
        <div className="absolute inset-0">
          {typographicPlate}
        </div>
      )}
      <img
        src={activeSrc}
        alt={alt || `${title} by ${author}`}
        onLoad={(e) => {
          const img = e.currentTarget;
          if (img.naturalWidth <= 2 || img.naturalHeight <= 2) {
            handleError();
          } else {
            setIsLoaded(true);
          }
        }}
        onError={handleError}
        loading={eager ? 'eager' : 'lazy'}
        decoding="async"
        className={`relative z-[1] w-full h-full object-cover block select-none transition-opacity duration-300 ${
          isLoaded ? 'opacity-100' : 'opacity-0'
        } ${imgClassName}`}
      />
      {showSpineLight && (
        <div
          className="pointer-events-none z-[2] absolute inset-y-0 left-0 w-[10px] bg-gradient-to-r from-black/[0.14] via-white/[0.18] to-transparent"
          aria-hidden="true"
        />
      )}
    </div>
  );
};
