import React from 'react';
import { Sun, Moon } from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';

interface VibeTriggerButtonProps {
  variant?: 'header' | 'sidebar' | 'compact';
  collapsed?: boolean;
  className?: string;
}

export const VibeTriggerButton: React.FC<VibeTriggerButtonProps> = ({ 
  variant = 'header',
  collapsed,
  className = ''
}) => {
  const { isDark, toggleTheme } = useTheme();

  if (variant === 'sidebar') {
    const isCollapsed = collapsed === true;
    const useResponsiveFallback = collapsed === undefined;

    return (
      <button
        type="button"
        onClick={toggleTheme}
        title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
        aria-label={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
        className={`h-10 flex items-center text-[13px] rounded-[14px] transition-all text-vibe-ink-muted hover:bg-vibe-ink/[0.04] hover:text-vibe-ink group cursor-pointer ${
          isCollapsed
            ? 'w-10 mx-auto justify-center px-0'
            : useResponsiveFallback
            ? 'w-full justify-center lg:justify-between px-3'
            : 'w-full justify-between px-3'
        } ${className}`}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="relative flex items-center justify-center w-5 h-5 shrink-0">
            {isDark ? (
              <Sun className="w-4 h-4 text-amber-400 group-hover:rotate-45 transition-transform flex-shrink-0" strokeWidth={1.6} />
            ) : (
              <Moon className="w-4 h-4 text-vibe-ink-muted group-hover:text-vibe-accent transition-colors flex-shrink-0" strokeWidth={1.6} />
            )}
          </div>
          {!isCollapsed && (
            <span className={`${useResponsiveFallback ? 'hidden lg:inline' : 'inline'} truncate font-normal`}>
              {isDark ? 'Light Mode' : 'Dark Mode'}
            </span>
          )}
        </div>

        {!isCollapsed && (
          <div className={`${useResponsiveFallback ? 'hidden lg:flex' : 'flex'} items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#F5F2EA] dark:bg-vibe-card-subtle text-[10.5px] font-sans font-semibold text-vibe-ink-muted`}>
            <span>{isDark ? 'Dark' : 'Light'}</span>
          </div>
        )}
      </button>
    );
  }

  if (variant === 'compact') {
    return (
      <button
        type="button"
        onClick={toggleTheme}
        title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
        aria-label={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
        className={`min-w-[40px] min-h-[40px] flex items-center justify-center rounded-full text-vibe-ink-secondary hover:text-vibe-ink hover:bg-vibe-card-subtle border border-vibe-border transition-colors ${className}`}
      >
        {isDark ? (
          <Sun className="w-4 h-4 text-amber-400" />
        ) : (
          <Moon className="w-4 h-4 text-vibe-ink" />
        )}
      </button>
    );
  }

  // Header Variant (Quest-inspired segmented Sun/Moon capsule pill on sm+, clean circle on mobile)
  return (
    <button
      type="button"
      onClick={toggleTheme}
      title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
      aria-label={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
      className={`h-10 sm:h-11 p-1 rounded-full bento-pill-pod flex items-center gap-0.5 transition-all active:scale-95 cursor-pointer flex-shrink-0 ${className}`}
    >
      <span
        className={`sm:hidden w-8 h-8 rounded-full flex items-center justify-center transition-all duration-200 ${
          isDark ? 'bg-vibe-accent text-[#064E3B]' : 'text-vibe-ink'
        }`}
      >
        {isDark ? <Sun className="w-4 h-4" strokeWidth={1.9} /> : <Moon className="w-4 h-4" strokeWidth={1.9} />}
      </span>
      <span
        className={`hidden sm:flex w-9 h-9 rounded-full items-center justify-center transition-all duration-200 ${
          !isDark
            ? 'bg-vibe-accent text-white shadow-xs'
            : 'text-vibe-ink-muted hover:text-vibe-ink'
        }`}
      >
        <Sun className="w-4 h-4" strokeWidth={1.9} />
      </span>
      <span
        className={`hidden sm:flex w-9 h-9 rounded-full items-center justify-center transition-all duration-200 ${
          isDark
            ? 'bg-vibe-accent text-[#064E3B] shadow-xs'
            : 'text-vibe-ink-muted hover:text-vibe-ink'
        }`}
      >
        <Moon className="w-4 h-4" strokeWidth={1.9} />
      </span>
    </button>
  );
};
