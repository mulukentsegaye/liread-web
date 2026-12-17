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
        className={`h-9 flex items-center text-[13px] rounded-lg transition-all text-vibe-ink-muted hover:bg-vibe-ink/[0.04] hover:text-vibe-ink group cursor-pointer ${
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
          <div className={`${useResponsiveFallback ? 'hidden lg:flex' : 'flex'} items-center gap-1.5 px-2 py-0.5 rounded-full bg-vibe-card border border-vibe-border text-[10px] font-mono font-medium text-vibe-ink-muted shadow-xs`}>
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

  // Header Variant (unified circular icon on mobile, clean pill on sm+)
  return (
    <button
      type="button"
      onClick={toggleTheme}
      title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
      aria-label={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
      className={`w-9 h-9 sm:w-auto sm:h-9 sm:px-3 rounded-full flex items-center justify-center gap-1.5 border border-transparent sm:border-vibe-border bg-transparent sm:bg-vibe-card hover:bg-vibe-card-subtle text-xs font-medium text-vibe-ink-secondary sm:text-vibe-ink transition-all active:scale-95 cursor-pointer ${className}`}
    >
      <div className="relative flex items-center justify-center">
        {isDark ? (
          <Sun className="w-[18px] h-[18px] sm:w-4 sm:h-4 text-amber-400 transition-transform duration-300" strokeWidth={1.75} />
        ) : (
          <Moon className="w-[18px] h-[18px] sm:w-4 sm:h-4 text-vibe-ink-secondary sm:text-vibe-accent transition-transform duration-300" strokeWidth={1.75} />
        )}
      </div>

      <span className="hidden sm:inline font-medium">
        {isDark ? 'Light' : 'Dark'}
      </span>
    </button>
  );
};
