import React, { useState, useEffect, useRef, useCallback } from 'react';
import { createPortal } from 'react-dom';
import {
  Search,
  Bell,
  BookOpen,
  Flame,
  X,
  Loader2,
  ChevronRight,
  ChevronsRight,
  WifiOff,
  RefreshCw,
  AlertCircle,
  Compass,
  TrendingUp,
  Menu,
  Sun,
  Moon,
  SlidersHorizontal,
  Settings,
  HelpCircle,
  LogOut,
  LogIn,
} from 'lucide-react';
import { useAuthStore } from '../../stores/authStore';
import { useNoticeStore } from '../../stores/noticeStore';
import { useTheme } from '../../context/ThemeContext';
import { getUserAvatar } from '../../utils/avatar';
import { VibeTriggerButton } from '../theme/VibeTriggerButton';
import { LireadLogo } from '../ui/LireadLogo';
import { bookSearchService, SuggestedBook } from '../../services/bookSearchService';
import { SmartBookCover } from '../landing/SmartBookCover';
import { FEATURE_FLAGS } from '../../utils/featureFlags';
import { CuratedCategory } from '../../data/curatedBooks';

const TOPBAR_CATEGORY_PILLS: Array<{
  id: CuratedCategory;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'All', label: 'All Books', icon: Compass },
  { id: 'Philosophy', label: 'Philosophy', icon: Compass },
  { id: 'Habits & Focus', label: 'Habits', icon: TrendingUp },
  { id: 'Masterpiece Fiction', label: 'Fiction', icon: BookOpen },
];

interface HeaderProps {
  onSearch?: (query: string) => void;
  onSeeAll?: (query: string) => void;
  onGoToLanding?: () => void;
  onGoHome?: () => void;
  onGoToLogin?: () => void;
  onViewProfile?: () => void;
  onViewSanctuary?: () => void;
  onViewAnalytics?: () => void;
  onAdjustGoal?: () => void;
  onSignOut?: () => void;
  onSelectBookForTimer?: (title: string, author: string, cover?: string) => void;
  onShareBook?: (book: { title: string; author: string; coverImageUrl?: string }) => void;
  onViewBookDetails?: (book: SuggestedBook) => void;
  isSidebarCollapsed?: boolean;
  onToggleSidebar?: () => void;
  selectedCategory?: CuratedCategory;
  onSelectCategory?: (category: CuratedCategory) => void;
}

export const Header: React.FC<HeaderProps> = ({ 
  onSearch, 
  onSeeAll,
  onGoHome,
  onGoToLogin,
  onViewProfile,
  onViewSanctuary,
  onViewAnalytics,
  onAdjustGoal,
  onSignOut,
  onSelectBookForTimer,
  onViewBookDetails,
  isSidebarCollapsed = true,
  onToggleSidebar,
  selectedCategory = 'All',
  onSelectCategory,
}) => {
  const { user, todayMinutesRead, isAuthenticated, isGuest, signOut, openAuthModal } = useAuthStore();
  const { openInfoModal } = useNoticeStore();
  const { isDark, setTheme } = useTheme();

  const handleBrandClick = () => {
    // Desktop: logo toggles sidebar collapse/expand without ever leaving the app.
    // Mobile (no left sidebar): logo returns to in-app Explore home.
    if (typeof window !== 'undefined' && window.innerWidth >= 768 && onToggleSidebar) {
      onToggleSidebar();
      return;
    }
    if (onGoHome) {
      onGoHome();
    } else if (onToggleSidebar) {
      onToggleSidebar();
    }
  };
  const [searchVal, setSearchVal] = useState('');
  const [isMobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [isMobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isNotificationsOpen, setNotificationsOpen] = useState(false);
  const [isMobileNoticesOpen, setMobileNoticesOpen] = useState(false);

  // Close mobile drawer on Escape key
  useEffect(() => {
    if (!isMobileMenuOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileMenuOpen(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isMobileMenuOpen]);

  // Auto-close mobile drawer if viewport grows to desktop width
  useEffect(() => {
    if (!isMobileMenuOpen) return;
    const handleResize = () => {
      if (window.innerWidth >= 768) setMobileMenuOpen(false);
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [isMobileMenuOpen]);

  // Open Library interactive search state
  const [suggestions, setSuggestions] = useState<SuggestedBook[]>([]);
  const [totalFound, setTotalFound] = useState<number>(0);
  const [isSearching, setIsSearching] = useState(false);
  const [showDropdown, setShowDropdown] = useState(false);
  const [isOffline, setIsOffline] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);

  const desktopSearchRef = useRef<HTMLDivElement>(null);
  const mobileSearchRef = useRef<HTMLDivElement>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  // Core search execution logic
  const executeSearch = useCallback(async (query: string, signal: AbortSignal) => {
    setSearchError(null);

    // If browser already knows it is offline, show notice
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      setIsOffline(true);
      setSearchError('You are currently offline. Check your internet connection.');
      setSuggestions([]);
      setTotalFound(0);
      setIsSearching(false);
      return;
    }

    try {
      const { books, totalFound: count } = await bookSearchService.searchBooks(query, signal);
      setSuggestions(books);
      setTotalFound(count);
      setIsOffline(false);
      setSearchError(null);
    } catch (err: any) {
      if (err.name === 'AbortError' || signal.aborted) {
        return;
      }
      const isActuallyOffline = typeof navigator !== 'undefined' && !navigator.onLine;
      if (isActuallyOffline) {
        setIsOffline(true);
        setSearchError('You are currently offline. Check your internet connection.');
      } else {
        setIsOffline(false);
        setSearchError(err.message || 'Book catalog is taking longer than usual to respond.');
      }
      setSuggestions([]);
      setTotalFound(0);
    } finally {
      setIsSearching(false);
    }
  }, []);

  // Debounced search on searchVal change
  useEffect(() => {
    const query = searchVal.trim();

    if (query.length < 1) {
      setSuggestions([]);
      setTotalFound(0);
      setIsSearching(false);
      setShowDropdown(false);
      setIsOffline(false);
      setSearchError(null);
      return;
    }

    // Immediately open dropdown
    setShowDropdown(true);

    if (query.length < 2) {
      setIsSearching(false);
      return;
    }

    setIsSearching(true);

    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
    const controller = new AbortController();
    abortControllerRef.current = controller;

    const timer = setTimeout(() => {
      executeSearch(query, controller.signal);
    }, 200);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [searchVal, executeSearch]);

  // Network connectivity listener: auto-retry when coming back online
  useEffect(() => {
    const handleOnline = () => {
      setIsOffline(false);
      const query = searchVal.trim();
      if (query.length >= 2 && showDropdown) {
        setIsSearching(true);
        if (abortControllerRef.current) abortControllerRef.current.abort();
        const controller = new AbortController();
        abortControllerRef.current = controller;
        executeSearch(query, controller.signal);
      }
    };

    const handleOffline = () => {
      setIsOffline(true);
      setSearchError('You are currently offline. Check your internet connection.');
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [searchVal, showDropdown, executeSearch]);

  // Click outside to dismiss search dropdown
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent | TouchEvent) => {
      const target = e.target as Node;
      const clickedDesktop = desktopSearchRef.current && desktopSearchRef.current.contains(target);
      const clickedMobile = mobileSearchRef.current && mobileSearchRef.current.contains(target);

      if (!clickedDesktop && !clickedMobile) {
        setShowDropdown(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('touchstart', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('touchstart', handleClickOutside);
    };
  }, []);

  const handleSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setSearchVal(val);
    onSearch?.(val);

    const trimmed = val.trim();
    if (trimmed.length >= 1) {
      setShowDropdown(true);
    } else {
      setShowDropdown(false);
      setSuggestions([]);
      setTotalFound(0);
    }
  };

  const handleClearSearch = () => {
    setSearchVal('');
    setSuggestions([]);
    setTotalFound(0);
    setShowDropdown(false);
    setIsOffline(false);
    setSearchError(null);
    onSearch?.('');
  };

  const handleRetrySearch = () => {
    const query = searchVal.trim();
    if (query.length < 2) return;
    setIsSearching(true);
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
    const controller = new AbortController();
    abortControllerRef.current = controller;
    executeSearch(query, controller.signal);
  };

  const handleSeeAll = () => {
    const trimmed = searchVal.trim();
    if (!trimmed) return;
    setShowDropdown(false);
    setMobileSearchOpen(false);
    if (onSeeAll) {
      onSeeAll(trimmed);
    } else if (onSearch) {
      onSearch(trimmed);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleSeeAll();
    }
  };

  const handleViewDetails = (book: SuggestedBook) => {
    setShowDropdown(false);
    onViewBookDetails?.(book);
  };

  const renderSuggestionsDropdown = () => {
    if (!showDropdown || searchVal.trim().length < 1) return null;

    return (
      <div className="absolute left-0 right-0 top-full mt-2 z-50 rounded-[20px] border border-black/[0.06] dark:border-white/[0.08] bg-vibe-card shadow-vibe-elevated overflow-hidden max-h-[65vh] sm:max-h-96 overflow-y-auto overscroll-contain backdrop-blur-md animate-in fade-in zoom-in-95 duration-150">
        {/* 1. Live Searching Status Banner */}
        {isSearching && (
          <div className="px-4 py-2.5 bg-vibe-accent/10 border-b border-vibe-accent/20 flex items-center justify-between text-xs text-vibe-accent font-medium">
            <div className="flex items-center gap-2 min-w-0">
              <Loader2 className="w-3.5 h-3.5 animate-spin text-vibe-accent flex-shrink-0" />
              <span className="truncate">Searching book catalog for <strong className="text-vibe-ink">"{searchVal}"</strong>...</span>
            </div>
            <span className="text-[10px] uppercase font-sans tracking-wider font-semibold text-vibe-accent/80 flex-shrink-0 ml-2">Searching</span>
          </div>
        )}

        {/* 2. Connection Problem / Catalog Busy Banner (only when search has completed) */}
        {!isSearching && (isOffline || searchError) && (
          <div className="px-4 py-2.5 bg-amber-500/10 border-b border-amber-500/20 text-xs text-amber-900 dark:text-amber-200 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              {isOffline ? (
                <WifiOff className="w-4 h-4 text-amber-600 dark:text-amber-400 flex-shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 text-amber-600 dark:text-amber-400 flex-shrink-0" />
              )}
              <span className="truncate">
                {searchError || (isOffline ? 'You are offline. Check your connection.' : 'Book catalog is taking longer than usual to respond.')}
              </span>
            </div>
            <button
              type="button"
              onClick={handleRetrySearch}
              className="px-3 py-1 rounded-full bg-amber-600 hover:bg-amber-700 text-white font-semibold text-[11px] transition-colors flex items-center gap-1 flex-shrink-0 cursor-pointer shadow-2xs"
            >
              <RefreshCw className="w-3 h-3" />
              <span>Retry</span>
            </button>
          </div>
        )}

        {/* 3. Dropdown Header bar (when not actively searching) */}
        {!isSearching && !searchError && (
          <div className="px-4 py-2.5 bg-[#F5F2EA] dark:bg-vibe-card-subtle/90 border-b border-vibe-border/60 flex items-center justify-between text-xs text-vibe-ink-muted font-medium">
            <span className="flex items-center gap-1.5 text-vibe-ink font-semibold">
              <BookOpen className="w-4 h-4 text-vibe-accent" />
              Book Suggestions
            </span>

            {totalFound > 0 && (
              <div className="flex items-center gap-2">
                <span className="text-[11px] text-vibe-ink-muted font-medium tabular-nums">
                  {totalFound.toLocaleString()} {totalFound === 1 ? 'book' : 'books'} found
                </span>
                <button
                  type="button"
                  onClick={handleSeeAll}
                  className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-[11px] font-semibold bg-vibe-accent text-white dark:bg-vibe-accent dark:text-[#064E3B] hover:opacity-90 shadow-xs transition-all active:scale-95 cursor-pointer"
                  title={`See all ${totalFound.toLocaleString()} books for "${searchVal}"`}
                >
                  <span>See all</span>
                  <ChevronRight className="w-3 h-3" />
                </button>
              </div>
            )}
          </div>
        )}

        {/* 4. Body Content */}
        {isSearching && suggestions.length === 0 ? (
          /* Skeletons while fetching */
          <div className="p-3 space-y-2">
            {[1, 2, 3].map((i) => (
              <div key={i} className="p-2.5 flex items-center gap-3 animate-pulse rounded-[14px] bg-[#F5F2EA] dark:bg-vibe-card-subtle/50">
                <div className="w-10 h-14 rounded-[8px] bg-vibe-border/60 flex-shrink-0" />
                <div className="flex-1 min-w-0 space-y-2">
                  <div className="h-3.5 bg-vibe-border/60 rounded-full w-3/5" />
                  <div className="h-2.5 bg-vibe-border/40 rounded-full w-2/5" />
                </div>
              </div>
            ))}
          </div>
        ) : suggestions.length > 0 ? (
          /* Book Suggestions List */
          <div className="divide-y divide-vibe-border/40">
            {suggestions.map((book) => (
              <div
                key={book.id}
                role="button"
                tabIndex={0}
                onClick={() => handleViewDetails(book)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    handleViewDetails(book);
                  }
                }}
                className="p-3 px-4 hover:bg-[#F5F2EA]/70 dark:hover:bg-vibe-card-subtle/80 flex items-center justify-between gap-3 transition-colors group cursor-pointer outline-none focus-visible:bg-vibe-card-subtle"
                title={`View dedicated book page for "${book.title}"`}
              >
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <div className="w-9 aspect-[2/3] rounded-[6px] overflow-hidden flex-shrink-0 shadow-sm border border-black/[0.08] dark:border-white/10">
                    <SmartBookCover
                      title={book.title}
                      author={book.author}
                      src={book.coverThumbnailUrl || book.coverImageUrl}
                      showSpineLight={false}
                      className="w-full h-full"
                    />
                  </div>

                  <div className="min-w-0 flex-1">
                    <p className="font-sans text-xs sm:text-sm font-semibold text-vibe-ink truncate group-hover:text-vibe-accent transition-colors">
                      {book.title}
                    </p>
                    <p className="text-[11px] text-vibe-ink-muted truncate">
                      {book.author}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 flex-shrink-0">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setShowDropdown(false);
                      onSelectBookForTimer?.(book.title, book.author, book.coverImageUrl);
                    }}
                    className="hidden sm:inline-flex items-center gap-1 px-3 py-1 rounded-full border border-vibe-border/80 bg-vibe-card hover:bg-[#F5F2EA] dark:hover:bg-vibe-card-hover text-vibe-ink text-[11px] font-medium transition-colors cursor-pointer"
                    title={`Start reading timer for "${book.title}"`}
                  >
                    <span>Read</span>
                  </button>
                  <div className="pr-1 text-vibe-ink-muted group-hover:text-vibe-accent transition-colors">
                    <ChevronRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
                  </div>
                </div>
              </div>
            ))}

            {/* Bottom "See all" action button */}
            <div className="p-2.5 border-t border-vibe-border/60 bg-[#F5F2EA]/85 dark:bg-vibe-card-subtle/80 sticky bottom-0 backdrop-blur-md">
              <button
                type="button"
                onClick={handleSeeAll}
                className="w-full py-2.5 px-4 rounded-full bg-vibe-accent text-white hover:bg-vibe-accent-hover dark:bg-vibe-accent dark:text-[#064E3B] dark:hover:bg-vibe-accent-hover text-xs font-semibold flex items-center justify-between transition-all group cursor-pointer shadow-xs"
              >
                <span className="truncate">
                  {totalFound > suggestions.length
                    ? `See all ${totalFound.toLocaleString()} books for "${searchVal}"`
                    : `View full results for "${searchVal}"`}
                </span>
                <span className="flex items-center gap-1 font-bold text-[11px] flex-shrink-0 ml-2">
                  <span>Explore</span>
                  <ChevronRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                </span>
              </button>
            </div>
          </div>
        ) : !isSearching && (
          /* Normal online: no books found */
          <div className="p-6 text-center text-xs text-vibe-ink-muted space-y-2">
            <div className="w-10 h-10 rounded-full bg-[#F5F2EA] dark:bg-vibe-card-subtle flex items-center justify-center mx-auto text-vibe-ink-muted">
              <BookOpen className="w-5 h-5" />
            </div>
            <p className="font-semibold text-vibe-ink">No books found for "{searchVal}"</p>
            <p className="text-[11px] text-vibe-ink-muted/80 max-w-xs mx-auto">
              Check the spelling or try searching another title, author, or genre.
            </p>
            <div className="pt-1">
              <button
                type="button"
                onClick={handleSeeAll}
                className="px-4 py-1.5 rounded-full border border-vibe-border bg-vibe-card text-xs font-medium text-vibe-ink hover:bg-[#F5F2EA] dark:hover:bg-vibe-card-subtle transition-colors cursor-pointer"
              >
                Search all catalogs
              </button>
            </div>
          </div>
        )}
      </div>
    );
  };

  const handleMobileStreakClick = () => {
    setMobileMenuOpen(false);
    if (FEATURE_FLAGS.ENABLE_COMMUNITY_UI) {
      (onViewSanctuary || onViewProfile)?.();
    } else {
      (onViewAnalytics || onViewProfile)?.();
    }
  };

  const handleMobileAuthAction = async () => {
    setMobileMenuOpen(false);
    if (isAuthenticated && !isGuest) {
      await signOut();
      onSignOut?.();
      return;
    }
    if (onGoToLogin) {
      onGoToLogin();
    } else {
      openAuthModal('signin');
    }
  };

  const dailyGoalMinutes = user?.dailyGoalMinutes || 60;
  const currentStreak = user?.currentStreak ?? 0;

  return (
    <header className="relative flex-shrink-0 z-40 w-full bg-vibe-bg pt-[env(safe-area-inset-top)] transition-colors duration-300">
      <div className="w-full max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8 h-14 md:h-[78px] flex items-center gap-3 sm:gap-4 lg:gap-5">

        {/* Left Brand Column — Strictly Aligned to Left Sidebar Width; Click Toggles Sidebar (Desktop) or Returns to Explore (Mobile) */}
        <button
          type="button"
          onClick={handleBrandClick}
          className={`flex items-center flex-shrink-0 group outline-none cursor-pointer transition-all duration-200 ${
            isSidebarCollapsed
              ? 'md:w-[60px] lg:w-[64px] md:flex-col md:justify-center gap-2 md:gap-0.5'
              : 'md:w-[196px] lg:w-[208px] md:flex-row md:justify-start gap-2.5 md:px-2.5'
          }`}
          title={
            typeof window !== 'undefined' && window.innerWidth >= 768
              ? isSidebarCollapsed
                ? 'Expand sidebar'
                : 'Collapse sidebar'
              : 'Return to Explore'
          }
          aria-label="Liread — Toggle navigation sidebar or go to Explore"
        >
          <LireadLogo size="sm" className="w-7 h-7 md:w-8 md:h-8 !rounded-[10px] md:!rounded-xl shadow-none transition-transform group-hover:scale-105 group-active:scale-95 flex-shrink-0" />
          <span
            className={`font-display font-semibold tracking-tight text-vibe-ink leading-none transition-all duration-200 ${
              isSidebarCollapsed ? 'text-[16px] md:text-[11px]' : 'text-[16px] md:text-[17px]'
            }`}
          >
            Liread
          </span>
        </button>

        {/* Center-Left Search Capsule Pill (Matches Quest Search Pill) */}
        <div className="hidden md:flex w-full max-w-[260px] lg:max-w-[300px] xl:max-w-[320px] relative flex-shrink-0" ref={desktopSearchRef}>
          <div className="relative w-full h-11 flex items-center rounded-full bento-pill-pod transition-all focus-within:ring-2 focus-within:ring-vibe-accent/25">
            <input
              type="text"
              value={searchVal}
              onChange={handleSearchChange}
              onKeyDown={handleKeyDown}
              onFocus={() => {
                if (suggestions.length > 0 || searchVal.trim().length >= 1) {
                  setShowDropdown(true);
                }
              }}
              placeholder={isOffline ? "Search offline books..." : "Search anything..."}
              className="w-full bg-transparent text-[13px] text-vibe-ink placeholder:text-vibe-ink-muted/80 pl-4 pr-16 py-2 focus:outline-none"
            />
            <div className="absolute right-2.5 flex items-center gap-1">
              {searchVal && (
                <button
                  type="button"
                  onClick={handleClearSearch}
                  className="p-1 rounded-full text-vibe-ink-muted hover:text-vibe-ink hover:bg-vibe-card-subtle transition-colors cursor-pointer"
                  title="Clear search"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
              <button
                type="button"
                onClick={() => searchVal.trim().length >= 2 && handleSeeAll()}
                aria-label="Search catalog"
                className="w-7 h-7 rounded-full flex items-center justify-center text-vibe-ink-muted hover:text-vibe-ink transition-colors cursor-pointer"
              >
                {isOffline && typeof navigator !== 'undefined' && !navigator.onLine ? (
                  <WifiOff className="w-4 h-4 text-amber-500" strokeWidth={1.85} />
                ) : isSearching ? (
                  <Loader2 className="w-4 h-4 text-vibe-accent animate-spin" strokeWidth={1.85} />
                ) : (
                  <Search className="w-4 h-4" strokeWidth={1.85} />
                )}
              </button>
            </div>
          </div>

          {renderSuggestionsDropdown()}
        </div>

        {/* Center Category Filter Pills (Desktop — Quest-style quick genre pills) */}
        {onSelectCategory && (
          <div className="hidden xl:flex items-center gap-2 flex-1 min-w-0">
            {TOPBAR_CATEGORY_PILLS.map((pill) => {
              const Icon = pill.icon;
              const isSelected = selectedCategory === pill.id;
              return (
                <button
                  key={pill.id}
                  type="button"
                  onClick={() => onSelectCategory(pill.id)}
                  className={`h-10 px-4 rounded-full text-xs font-medium inline-flex items-center gap-2 transition-all duration-150 cursor-pointer whitespace-nowrap ${
                    isSelected
                      ? 'bg-vibe-accent text-white dark:bg-vibe-accent dark:text-[#064E3B] shadow-sm'
                      : 'bento-pill-pod text-vibe-ink-secondary hover:text-vibe-ink hover:bg-vibe-card-subtle'
                  }`}
                >
                  <Icon
                    className={`w-3.5 h-3.5 ${
                      isSelected ? 'text-amber-300 dark:text-[#064E3B]' : 'text-vibe-ink-muted'
                    }`}
                  />
                  <span>{pill.label}</span>
                </button>
              );
            })}

            <button
              type="button"
              onClick={() => {
                onSelectCategory('All');
                if (typeof window !== 'undefined') {
                  const el = document.getElementById('explore-categories-bar');
                  el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                }
              }}
              title="Browse all 13 genres"
              aria-label="Browse all genres"
              className="w-10 h-10 rounded-full bento-pill-pod flex items-center justify-center text-vibe-ink-secondary hover:text-vibe-ink hover:bg-vibe-card-subtle transition-colors cursor-pointer flex-shrink-0"
            >
              <ChevronsRight className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Right Section: Minimal Search + Avatar + Menu on Mobile; Full Controls on Desktop */}
        <div className="flex items-center gap-2 sm:gap-2.5 flex-shrink-0 ml-auto">

          {/* Mobile search toggle */}
          <button
            type="button"
            onClick={() => {
              const next = !isMobileSearchOpen;
              setMobileSearchOpen(next);
              if (next) {
                setMobileMenuOpen(false);
                if (searchVal.trim().length >= 2) {
                  setShowDropdown(true);
                }
              }
            }}
            aria-label={isMobileSearchOpen ? 'Close search' : 'Search books'}
            aria-expanded={isMobileSearchOpen}
            className={`md:hidden w-9 h-9 flex items-center justify-center rounded-full transition-colors cursor-pointer active:scale-95 ${
              isMobileSearchOpen
                ? 'bg-vibe-accent text-white dark:bg-vibe-accent dark:text-[#064E3B] shadow-xs'
                : 'bento-pill-pod text-vibe-ink-secondary hover:text-vibe-ink'
            }`}
          >
            {isMobileSearchOpen ? (
              <X className="w-4 h-4" strokeWidth={2} />
            ) : (
              <Search className="w-[17px] h-[17px]" strokeWidth={1.8} />
            )}
          </button>

          {/* Desktop-only Segmented Theme Toggle (lives inside mobile menu on phones) */}
          <div className="hidden md:flex">
            <VibeTriggerButton variant="header" />
          </div>

          {/* Desktop-only Notifications Circle (lives inside mobile menu on phones) */}
          <div className="hidden md:block relative">
            <button
              type="button"
              onClick={() => setNotificationsOpen(!isNotificationsOpen)}
              aria-label="Notifications"
              className="relative w-10 h-10 sm:w-11 sm:h-11 flex items-center justify-center rounded-full bento-pill-pod text-vibe-ink-secondary hover:text-vibe-ink transition-colors cursor-pointer"
            >
              <Bell className="w-[18px] h-[18px]" strokeWidth={1.75} />
              <span className="absolute top-2.5 right-2.5 w-1.5 h-1.5 rounded-full bg-vibe-secondary ring-2 ring-vibe-card" />
            </button>

            {isNotificationsOpen && (
              <>
                <div
                  className="fixed inset-0 z-40"
                  onClick={() => setNotificationsOpen(false)}
                />
                <div className="absolute right-0 mt-2 w-72 sm:w-80 rounded-[20px] bg-vibe-card border border-vibe-border shadow-vibe-elevated p-4 z-50 animate-in fade-in zoom-in-95 duration-150">
                  <div className="flex items-center justify-between pb-2.5 mb-2.5 border-b border-vibe-border">
                    <span className="font-sans text-[11px] font-semibold uppercase tracking-wider text-vibe-ink">Notifications</span>
                    <span className="text-[10px] text-vibe-ink-muted">All caught up</span>
                  </div>
                  <div className="space-y-2 text-xs">
                    <div className="p-3 rounded-[14px] bg-vibe-card-subtle border border-vibe-border/60">
                      <p className="font-medium text-vibe-ink">Welcome to Liread</p>
                      <p className="text-vibe-ink-muted text-[11px] mt-0.5 leading-relaxed">
                        {FEATURE_FLAGS.ENABLE_COMMUNITY_UI
                          ? 'Start your reading timer today to log your first streak session and join the Consistent Circle.'
                          : 'Start your focus timer or explore any book to add it to your reading shelf.'}
                      </p>
                    </div>
                  </div>
                </div>
              </>
            )}
          </div>

          {/* Desktop-only Primary Right Pill (Streak / Sign Up — lives inside mobile menu on phones) */}
          <button
            type="button"
            onClick={
              isGuest && onGoToLogin
                ? onGoToLogin
                : FEATURE_FLAGS.ENABLE_COMMUNITY_UI
                ? onViewSanctuary || onViewProfile
                : onViewAnalytics || onViewProfile
            }
            aria-label={isGuest ? 'Sign in or create free account' : `Current streak: ${currentStreak} days`}
            className="hidden md:inline-flex h-11 px-5 rounded-full bg-vibe-accent hover:bg-vibe-accent-hover dark:bg-vibe-accent dark:hover:bg-vibe-accent-hover text-white dark:text-[#064E3B] text-xs font-medium items-center gap-1.5 shadow-sm active:scale-95 transition-all cursor-pointer whitespace-nowrap"
            title={isGuest ? 'Create free account to sync shelves' : 'View reading streak & analytics'}
          >
            <Flame className="w-3.5 h-3.5 fill-current text-amber-400 dark:text-[#064E3B]" />
            <span className="tabular-nums">
              {isGuest ? 'Sign Up Free' : `${currentStreak}d Streak`}
            </span>
          </button>

          {/* Mobile Profile Avatar (Direct 1-tap access to profile) */}
          <button
            type="button"
            onClick={() => {
              setMobileMenuOpen(false);
              setMobileSearchOpen(false);
              (onViewProfile || onGoToLogin)?.();
            }}
            aria-label={`${user?.fullName ?? 'Guest'} — View profile`}
            className="md:hidden flex items-center justify-center rounded-full transition-transform active:scale-95 flex-shrink-0 cursor-pointer"
            title={`${user?.fullName ?? 'Guest'} — View profile`}
          >
            <img
              src={getUserAvatar(user)}
              alt={user?.fullName ?? 'User avatar'}
              className="w-8 h-8 rounded-full object-cover ring-1 ring-vibe-border flex-shrink-0"
            />
          </button>

          {/* Mobile Hamburger Menu Button */}
          <button
            type="button"
            onClick={() => {
              setMobileMenuOpen((prev) => !prev);
              setMobileSearchOpen(false);
            }}
            aria-label={isMobileMenuOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={isMobileMenuOpen}
            aria-controls="mobile-header-menu"
            className="md:hidden w-9 h-9 flex items-center justify-center rounded-full bento-pill-pod text-vibe-ink-secondary hover:text-vibe-ink active:scale-95 transition-all cursor-pointer flex-shrink-0"
          >
            {isMobileMenuOpen ? (
              <X className="w-[17px] h-[17px]" strokeWidth={2} />
            ) : (
              <Menu className="w-[17px] h-[17px]" strokeWidth={1.85} />
            )}
          </button>

        </div>
      </div>

      {/* Mobile search drawer */}
      {isMobileSearchOpen && (
        <div className="md:hidden px-4 pb-3 pt-2 border-t border-vibe-border/60 relative bg-vibe-bg" ref={mobileSearchRef}>
          <div className="relative flex items-center bg-vibe-card border border-vibe-border rounded-full focus-within:border-vibe-ink-muted/50">
            {isOffline && typeof navigator !== 'undefined' && !navigator.onLine ? (
              <WifiOff className="absolute left-3.5 w-4 h-4 text-amber-500 pointer-events-none" strokeWidth={1.75} />
            ) : isSearching ? (
              <Loader2 className="absolute left-3.5 w-4 h-4 text-vibe-accent animate-spin pointer-events-none" strokeWidth={1.75} />
            ) : (
              <Search className="absolute left-3.5 w-4 h-4 text-vibe-ink-muted pointer-events-none" strokeWidth={1.75} />
            )}
            <input
              type="text"
              autoFocus
              value={searchVal}
              onChange={handleSearchChange}
              onKeyDown={handleKeyDown}
              onFocus={() => {
                if (suggestions.length > 0 || searchVal.trim().length >= 1) {
                  setShowDropdown(true);
                }
              }}
              placeholder={isOffline ? "Search offline books & authors..." : "Search books by title, author..."}
              className="w-full bg-transparent text-sm text-vibe-ink placeholder:text-vibe-ink-muted pl-10 pr-24 py-2.5 focus:outline-none"
            />
            <div className="absolute right-1.5 flex items-center gap-1.5">
              {isSearching && (
                <span title="Searching catalog...">
                  <Loader2 className="w-4 h-4 text-vibe-accent animate-spin" />
                </span>
              )}
              {searchVal && (
                <button
                  type="button"
                  onClick={handleClearSearch}
                  className="p-1.5 rounded-full text-vibe-ink-muted hover:text-vibe-ink hover:bg-vibe-card-subtle transition-colors cursor-pointer"
                  title="Clear search"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
              {searchVal.trim().length >= 2 && (
                <button
                  type="button"
                  onClick={handleSeeAll}
                  className="px-3 py-1 rounded-full bg-vibe-accent text-white dark:bg-vibe-accent dark:text-[#064E3B] hover:opacity-90 text-[11px] font-semibold transition-all cursor-pointer"
                  title="Search catalog (Enter)"
                >
                  Search
                </button>
              )}
            </div>
          </div>

          {renderSuggestionsDropdown()}
        </div>
      )}

      {/* Mobile Slide-Over Menu Drawer (rendered via portal to escape header backdrop-filter containing block) */}
      {isMobileMenuOpen && typeof document !== 'undefined' && createPortal(
        <div
          id="mobile-header-menu"
          role="dialog"
          aria-modal="true"
          aria-label="Mobile menu"
          className="md:hidden fixed inset-0 z-[70] flex justify-end"
        >
          {/* Backdrop */}
          <div
            className="fixed inset-0 bg-[#181A1C]/35 dark:bg-black/60 backdrop-blur-[2px] animate-in fade-in duration-150"
            onClick={() => setMobileMenuOpen(false)}
          />

          {/* Panel */}
          <div className="relative z-10 w-[86%] max-w-[320px] h-full bg-vibe-bg border-l border-vibe-border shadow-2xl flex flex-col justify-between overflow-y-auto overscroll-contain animate-in slide-in-from-right duration-200 pb-[max(1rem,env(safe-area-inset-bottom))]">
            <div className="p-4 space-y-4">
              {/* Drawer Header */}
              <div className="flex items-center justify-between pt-1">
                <div className="flex items-center gap-2">
                  <LireadLogo size="sm" className="w-7 h-7 !rounded-[10px] shadow-none" />
                  <span className="font-display font-semibold text-[16px] tracking-tight text-vibe-ink">
                    Liread
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  aria-label="Close menu"
                  className="w-9 h-9 rounded-full bento-pill-pod flex items-center justify-center text-vibe-ink-secondary hover:text-vibe-ink active:scale-95 transition-all cursor-pointer"
                >
                  <X className="w-4 h-4" strokeWidth={2} />
                </button>
              </div>

              {/* Profile & Reading Momentum Card */}
              <div className="rounded-[20px] bento-pill-pod p-3.5 space-y-3">
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    (onViewProfile || onGoToLogin)?.();
                  }}
                  className="w-full flex items-center gap-3 text-left rounded-xl p-1 -m-1 hover:bg-vibe-card-subtle transition-colors cursor-pointer"
                >
                  <img
                    src={getUserAvatar(user)}
                    alt={user?.fullName ?? 'Guest'}
                    className="w-10 h-10 rounded-full object-cover ring-1 ring-vibe-border flex-shrink-0"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-[13.5px] font-semibold text-vibe-ink truncate">
                      {user?.fullName ?? 'Guest Explorer'}
                    </p>
                    <p className="text-[11px] text-vibe-ink-muted truncate">
                      {isGuest ? 'Guest mode · Tap to sign in' : `@${user?.username ?? 'reader'}`}
                    </p>
                  </div>
                  <ChevronRight className="w-4 h-4 text-vibe-ink-muted flex-shrink-0" />
                </button>

                {isGuest ? (
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      if (onGoToLogin) {
                        onGoToLogin();
                      } else {
                        openAuthModal('signup');
                      }
                    }}
                    className="w-full h-10 rounded-full bg-vibe-accent hover:bg-vibe-accent-hover dark:bg-vibe-accent dark:hover:bg-vibe-accent-hover text-white dark:text-[#064E3B] text-xs font-medium inline-flex items-center justify-center gap-1.5 shadow-xs active:scale-[0.98] transition-all cursor-pointer"
                  >
                    <Flame className="w-3.5 h-3.5 fill-current text-amber-400 dark:text-[#064E3B]" />
                    <span>Sign Up Free</span>
                  </button>
                ) : (
                  <div className="grid grid-cols-2 gap-2 pt-0.5">
                    <button
                      type="button"
                      onClick={handleMobileStreakClick}
                      className="flex items-center gap-2 px-3 py-2 rounded-2xl bg-vibe-accent text-white dark:bg-vibe-accent dark:text-[#064E3B] text-left active:scale-[0.98] transition-all cursor-pointer"
                    >
                      <Flame className="w-3.5 h-3.5 fill-current text-amber-400 dark:text-[#064E3B] flex-shrink-0" />
                      <div className="min-w-0">
                        <p className="text-[12px] font-semibold tabular-nums leading-tight truncate">
                          {currentStreak}d Streak
                        </p>
                        <p className="text-[10px] opacity-75 leading-tight truncate">
                          View stats
                        </p>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setMobileMenuOpen(false);
                        if (onAdjustGoal) {
                          onAdjustGoal();
                        } else {
                          (onViewAnalytics || onViewProfile)?.();
                        }
                      }}
                      className="flex items-center gap-2 px-3 py-2 rounded-2xl bg-vibe-card-subtle hover:bg-vibe-card-hover text-vibe-ink text-left border border-vibe-border/60 active:scale-[0.98] transition-all cursor-pointer"
                    >
                      <SlidersHorizontal className="w-3.5 h-3.5 text-vibe-accent flex-shrink-0" />
                      <div className="min-w-0">
                        <p className="text-[12px] font-semibold tabular-nums leading-tight truncate">
                          {todayMinutesRead}/{dailyGoalMinutes}m
                        </p>
                        <p className="text-[10px] text-vibe-ink-muted leading-tight truncate">
                          Daily goal
                        </p>
                      </div>
                    </button>
                  </div>
                )}
              </div>

              {/* Appearance Switcher */}
              <div className="rounded-[20px] bento-pill-pod p-3 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 pl-1">
                  {isDark ? (
                    <Moon className="w-4 h-4 text-vibe-accent" strokeWidth={1.8} />
                  ) : (
                    <Sun className="w-4 h-4 text-amber-500" strokeWidth={1.8} />
                  )}
                  <span className="text-[13px] font-medium text-vibe-ink">Appearance</span>
                </div>
                <div className="inline-flex items-center p-1 rounded-full bg-vibe-card-subtle border border-vibe-border/60 gap-0.5">
                  <button
                    type="button"
                    onClick={() => setTheme('light')}
                    aria-pressed={!isDark}
                    className={`h-7 px-2.5 rounded-full text-[11px] font-medium inline-flex items-center gap-1 transition-all cursor-pointer ${
                      !isDark
                        ? 'bg-vibe-accent text-white shadow-xs'
                        : 'text-vibe-ink-muted hover:text-vibe-ink'
                    }`}
                  >
                    <Sun className="w-3 h-3" strokeWidth={2} />
                    <span>Light</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setTheme('dark')}
                    aria-pressed={isDark}
                    className={`h-7 px-2.5 rounded-full text-[11px] font-medium inline-flex items-center gap-1 transition-all cursor-pointer ${
                      isDark
                        ? 'bg-vibe-accent text-[#064E3B] shadow-xs'
                        : 'text-vibe-ink-muted hover:text-vibe-ink'
                    }`}
                  >
                    <Moon className="w-3 h-3" strokeWidth={2} />
                    <span>Dark</span>
                  </button>
                </div>
              </div>

              {/* Utilities & Notifications */}
              <div className="rounded-[20px] bento-pill-pod p-1.5 space-y-0.5">
                <button
                  type="button"
                  onClick={() => setMobileNoticesOpen((prev) => !prev)}
                  aria-expanded={isMobileNoticesOpen}
                  className="w-full h-11 px-3 rounded-[14px] flex items-center justify-between text-[13px] font-medium text-vibe-ink hover:bg-vibe-card-subtle transition-colors cursor-pointer"
                >
                  <span className="flex items-center gap-2.5">
                    <Bell className="w-4 h-4 text-vibe-ink-secondary" strokeWidth={1.8} />
                    <span>Notifications</span>
                  </span>
                  <span className="text-[10px] font-medium text-vibe-ink-muted">
                    {isMobileNoticesOpen ? 'Hide' : 'All caught up'}
                  </span>
                </button>

                {isMobileNoticesOpen && (
                  <div className="mx-2 mb-1.5 p-3 rounded-[14px] bg-vibe-card-subtle border border-vibe-border/60 text-xs">
                    <p className="font-medium text-vibe-ink">Welcome to Liread</p>
                    <p className="text-vibe-ink-muted text-[11px] mt-0.5 leading-relaxed">
                      {FEATURE_FLAGS.ENABLE_COMMUNITY_UI
                        ? 'Start your reading timer today to log your first streak session and join the Consistent Circle.'
                        : 'Start your focus timer or explore any book to add it to your reading shelf.'}
                    </p>
                  </div>
                )}

                {isGuest && onAdjustGoal && (
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      onAdjustGoal();
                    }}
                    className="w-full h-11 px-3 rounded-[14px] flex items-center justify-between text-[13px] font-medium text-vibe-ink hover:bg-vibe-card-subtle transition-colors cursor-pointer"
                  >
                    <span className="flex items-center gap-2.5">
                      <SlidersHorizontal className="w-4 h-4 text-vibe-ink-secondary" strokeWidth={1.8} />
                      <span>Daily Reading Goal</span>
                    </span>
                    <span className="font-sans tabular-nums font-medium text-[11px] text-vibe-ink-muted">{dailyGoalMinutes}m</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    (onViewProfile || onGoToLogin)?.();
                  }}
                  className="w-full h-11 px-3 rounded-[14px] flex items-center justify-between text-[13px] font-medium text-vibe-ink hover:bg-vibe-card-subtle transition-colors cursor-pointer"
                >
                  <span className="flex items-center gap-2.5">
                    <Settings className="w-4 h-4 text-vibe-ink-secondary" strokeWidth={1.8} />
                    <span>Profile &amp; Settings</span>
                  </span>
                  <ChevronRight className="w-4 h-4 text-vibe-ink-muted" />
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    openInfoModal('help');
                  }}
                  className="w-full h-11 px-3 rounded-[14px] flex items-center justify-between text-[13px] font-medium text-vibe-ink hover:bg-vibe-card-subtle transition-colors cursor-pointer"
                >
                  <span className="flex items-center gap-2.5">
                    <HelpCircle className="w-4 h-4 text-vibe-ink-secondary" strokeWidth={1.8} />
                    <span>{FEATURE_FLAGS.ENABLE_COMMUNITY_UI ? 'Help & Community' : 'Help & Guide'}</span>
                  </span>
                  <ChevronRight className="w-4 h-4 text-vibe-ink-muted" />
                </button>
              </div>
            </div>

            {/* Footer Auth Action */}
            <div className="p-4 pt-2 border-t border-vibe-border/60">
              <button
                type="button"
                onClick={handleMobileAuthAction}
                className="w-full h-11 px-4 rounded-[16px] bento-pill-pod flex items-center justify-center gap-2 text-[13px] font-medium text-vibe-ink-secondary hover:text-vibe-ink hover:bg-vibe-card-subtle active:scale-[0.98] transition-all cursor-pointer"
              >
                {isAuthenticated && !isGuest ? (
                  <>
                    <LogOut className="w-4 h-4" strokeWidth={1.8} />
                    <span>Sign Out</span>
                  </>
                ) : (
                  <>
                    <LogIn className="w-4 h-4" strokeWidth={1.8} />
                    <span>Sign In</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}
    </header>
  );
};
