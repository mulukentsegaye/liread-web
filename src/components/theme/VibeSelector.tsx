import React, { useEffect, useRef } from 'react';
import { Sun, Moon, Check, X } from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';
import { ThemeMode } from '../../types/theme';

interface VibeSelectorProps {
  isOpen: boolean;
  onClose: () => void;
}

export const VibeSelector: React.FC<VibeSelectorProps> = ({ isOpen, onClose }) => {
  const { theme, setTheme } = useTheme();
  const popoverRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (popoverRef.current && !popoverRef.current.contains(e.target as Node) && isOpen) {
        onClose();
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const themes: { id: ThemeMode; name: string; desc: string; icon: typeof Sun }[] = [
    {
      id: 'light',
      name: 'Light Mode',
      desc: 'Warm Cream (#F4F1EA) with Forest Botanical (#2D6A4F) accents',
      icon: Sun,
    },
    {
      id: 'dark',
      name: 'Dark Mode',
      desc: 'Deep Obsidian (#0B0F19) with Moonlit Botanical (#52A882) accents',
      icon: Moon,
    },
  ];

  return (
    <div 
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-in fade-in duration-200"
      role="dialog"
      aria-modal="true"
      aria-labelledby="theme-selector-title"
    >
      <div 
        ref={popoverRef}
        className="relative w-full max-w-sm rounded-[22px] bg-vibe-card border border-black/[0.06] dark:border-white/[0.08] shadow-vibe-elevated p-5 sm:p-6 text-vibe-ink animate-in zoom-in-95 duration-200"
      >
        <div className="flex items-center justify-between pb-3.5 border-b border-black/[0.06] dark:border-white/[0.08] mb-4">
          <div>
            <h2 id="theme-selector-title" className="font-display text-xl font-normal text-vibe-ink">
              Appearance
            </h2>
            <p className="text-xs text-vibe-ink-muted">
              Choose your reading environment
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="w-8 h-8 rounded-full bg-[#F5F2EA] dark:bg-vibe-card-subtle flex items-center justify-center text-vibe-ink-muted hover:text-vibe-ink hover:bg-[#ECE8DD] dark:hover:bg-vibe-card-hover transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-2.5">
          {themes.map((t) => {
            const Icon = t.icon;
            const isSelected = theme === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  setTheme(t.id);
                  onClose();
                }}
                className={`w-full min-h-[60px] p-3.5 rounded-[16px] flex items-center justify-between text-left transition-colors border cursor-pointer ${
                  isSelected
                    ? 'bg-[#F5F2EA] dark:bg-vibe-accent-subtle border-[#2D6A4F]/35 dark:border-[#52A882]/50'
                    : 'bg-[#F5F2EA]/60 dark:bg-vibe-card-subtle border-transparent hover:bg-[#ECE8DD]/80 dark:hover:bg-vibe-card-hover'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className={`w-10 h-10 rounded-[12px] flex items-center justify-center flex-shrink-0 ${
                    isSelected
                      ? 'bg-vibe-accent text-amber-300 dark:bg-vibe-accent dark:text-[#064E3B]'
                      : 'bg-vibe-card text-vibe-ink-muted'
                  }`}>
                    <Icon className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-vibe-ink">
                      {t.name}
                    </p>
                    <p className="text-[11px] text-vibe-ink-muted truncate">
                      {t.desc}
                    </p>
                  </div>
                </div>

                {isSelected && (
                  <Check className="w-4 h-4 text-vibe-ink dark:text-vibe-accent flex-shrink-0 ml-2" />
                )}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
