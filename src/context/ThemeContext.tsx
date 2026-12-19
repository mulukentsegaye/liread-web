import React, { createContext, useContext, useEffect, useState } from 'react';
import { ThemeMode, VibeConfig } from '../types/theme';

export const LIGHT_THEME: VibeConfig = {
  id: 'light',
  name: 'Light Mode',
  tagline: 'Warm Alabaster & Forest Botanical',
  concept: 'Warm alabaster gallery aesthetic with Forest Botanical highlights and crisp editorial serif typography.',
  description: 'Warm Alabaster (#FAF9F6) background, pure white elevated sheets, cream (#F5F4EE) panels, and Forest Botanical (#2D6A4F) accents.',
  mode: 'light',
  isDefault: true,
  colors: {
    bg: '#FAF9F6',
    card: '#FFFFFF',
    cardSubtle: '#F5F4EE',
    cardHover: '#ECEAE3',
    border: '#E6E4DD',
    borderSubtle: '#ECEAE4',
    ink: '#1E2022',
    inkSecondary: '#5A5E66',
    inkMuted: '#767980',
    accent: '#2D6A4F',
    accentHover: '#22533D',
    accentSubtle: '#EBF2ED',
    secondary: '#D97706',
    secondaryHover: '#B45309',
    secondarySubtle: '#FEF3C7',
    badgeBg: '#EBF2ED',
    badgeText: '#2D6A4F',
    ambientGlow: 'none',
  },
  typography: {
    uiFont: 'Inter',
    quoteFont: 'Newsreader',
    description: 'Editorial Gallery Pairing (Newsreader, Cormorant Garamond, Inter, DM Mono)',
  },
  surfaceFeel: 'Architectural 1px hairline borders, light studio book stages, and warm cream panels.',
  swatches: ['#FAF9F6', '#FFFFFF', '#2D6A4F', '#D97706'],
};

export const DARK_THEME: VibeConfig = {
  id: 'dark',
  name: 'Dark Mode',
  tagline: 'Deep Obsidian & Moonlit Botanical',
  concept: 'Deep Obsidian (#0B0F19) workspace with Moonlit Botanical (#52A882) highlights and Bright Gold (#FBBF24) streak accents.',
  description: 'Deep Obsidian background paired with Elevated Slate (#111827) cards, Moonlit Botanical accents, and Bright Gold secondary details.',
  mode: 'dark',
  colors: {
    bg: '#0B0F19',
    card: '#111827',
    cardSubtle: '#1F2937',
    cardHover: '#283548',
    border: '#1F2937',
    borderSubtle: '#172033',
    ink: '#F9FAFB',
    inkSecondary: '#CBD5E1',
    inkMuted: '#94A3B8',
    accent: '#52A882',
    accentHover: '#68BE98',
    accentSubtle: 'rgba(82, 168, 130, 0.15)',
    secondary: '#FBBF24',
    secondaryHover: '#F59E0B',
    secondarySubtle: 'rgba(251, 191, 36, 0.15)',
    badgeBg: 'rgba(82, 168, 130, 0.15)',
    badgeText: '#52A882',
    ambientGlow: 'none',
  },
  typography: {
    uiFont: 'Inter',
    quoteFont: 'Cormorant Garamond',
    description: 'Avant-Garde Archivist Midnight (Cormorant Garamond, Syne, Inter, DM Mono)',
  },
  surfaceFeel: 'OLED-friendly dark cards, elevated slate hierarchy, glowing emerald accents.',
  swatches: ['#0B0F19', '#111827', '#52A882', '#FBBF24'],
};

export const VIBES: Record<ThemeMode, VibeConfig> = {
  light: LIGHT_THEME,
  dark: DARK_THEME,
};

export const VIBE_DEFINITIONS = VIBES;
export const DEFAULT_VIBE: ThemeMode = 'light';
const STORAGE_KEY = 'liread_theme';

export interface ThemeContextValue {
  theme: ThemeMode;
  isDark: boolean;
  setTheme: (theme: ThemeMode) => void;
  toggleTheme: () => void;
  // Backward compatibility aliases
  vibe: ThemeMode;
  vibeConfig: VibeConfig;
  allVibes: VibeConfig[];
  setVibe: (id: ThemeMode) => void;
  isPopoverOpen: boolean;
  setPopoverOpen: (open: boolean) => void;
  togglePopover: () => void;
  openPopover: () => void;
  closePopover: () => void;
}

export type ThemeContextType = ThemeContextValue;

const ThemeContext = createContext<ThemeContextValue | undefined>(undefined);

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [theme, setThemeState] = useState<ThemeMode>(() => {
    if (typeof window !== 'undefined') {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored === 'dark' || stored === 'light') {
        return stored;
      }
    }
    return 'light';
  });

  const applyThemeToDocument = (mode: ThemeMode) => {
    if (typeof document === 'undefined') return;
    const root = document.documentElement;
    const isApp = typeof window !== 'undefined' && window.location.hash.startsWith('#app');

    // The landing page and login page always stay strictly in Light Mode.
    // Dark mode only applies within the home page/app workspace (#app) when selected.
    if (isApp && mode === 'dark') {
      root.setAttribute('data-theme', 'dark');
      root.classList.add('dark');
    } else {
      root.setAttribute('data-theme', 'light');
      root.classList.remove('dark');
    }
  };

  const setTheme = (mode: ThemeMode) => {
    setThemeState(mode);
    try {
      localStorage.setItem(STORAGE_KEY, mode);
      localStorage.setItem('liread_vibe', mode);
    } catch (e) {
      console.warn('Failed to save theme to localStorage:', e);
    }
    applyThemeToDocument(mode);
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('liread-theme-changed', { detail: { theme: mode } }));
    }
  };

  const toggleTheme = () => {
    setTheme(theme === 'dark' ? 'light' : 'dark');
  };

  useEffect(() => {
    applyThemeToDocument(theme);
    const handleHashChange = () => {
      applyThemeToDocument(theme);
    };
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, [theme]);

  const value: ThemeContextValue = {
    theme,
    isDark: theme === 'dark',
    setTheme,
    toggleTheme,
    // Aliases
    vibe: theme,
    vibeConfig: VIBES[theme] || LIGHT_THEME,
    allVibes: [LIGHT_THEME, DARK_THEME],
    setVibe: setTheme,
    isPopoverOpen: false,
    setPopoverOpen: () => {},
    togglePopover: toggleTheme,
    openPopover: () => {},
    closePopover: () => {},
  };

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
};

export const useTheme = (): ThemeContextValue => {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return context;
};
