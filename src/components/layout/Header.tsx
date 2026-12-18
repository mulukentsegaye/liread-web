import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Search, Bell, BookOpen, Flame, X, Loader2, ChevronRight, WifiOff, RefreshCw, AlertCircle, PanelLeftClose, PanelLeftOpen } from 'lucide-react';
import { useAuthStore } from '../../stores/authStore';
import { getUserAvatar } from '../../utils/avatar';
import { VibeTriggerButton } from '../theme/VibeTriggerButton';
import { LireadLogo } from '../ui/LireadLogo';
import { bookSearchService, SuggestedBook, isOfflineOrNetworkError } from '../../services/bookSearchService';
import { SmartBookCover } from '../landing/SmartBookCover';
import { FEATURE_FLAGS } from '../../utils/featureFlags';

interface HeaderProps {
  onSearch?: (query: string) => void;
  onSeeAll?: (query: string) => void;
  onGoToLanding?: () => void;
  onGoToLogin?: () => void;
  onViewProfile?: () => void;
  onViewSanctuary?: () => void;
  onViewAnalytics?: () => void;
  onSelectBookForTimer?: (title: string, author: string, cover?: string) => void;
  onShareBook?: (book: { title: string; author: string; coverImageUrl?: string }) => void;
  onViewBookDetails?: (book: SuggestedBook) => void;
  isSidebarCollapsed?: boolean;
  onToggleSidebar?: () => void;
}

export const Header: React.FC<HeaderProps> = ({ 
  onSearch, 
  onSeeAll,
  onGoToLanding, 
  onGoToLogin,
  onViewProfile,
  onViewSanctuary,
  onViewAnalytics,
  onSelectBookForTimer,
  onShareBook,
  onViewBookDetails,
  isSidebarCollapsed = false,
  onToggleSidebar,
}) => {
  const { user, isAuthenticated, isGuest } = useAuthStore();
  const [searchVal, setSearchVal] = useState('');
  const [isMobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [isNotificationsOpen, setNotificationsOpen] = useState(false);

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
      <div className="absolute left-0 right-0 top-full mt-2 z-50 rounded-[4px] border border-vibe-border bg-vibe-card shadow-vibe-elevated overflow-hidden max-h-[65vh] sm:max-h-96 overflow-y-auto overscroll-contain backdrop-blur-md animate-in fade-in zoom-in-95 duration-150">
        {/* 1. Live Searching Status Banner */}
        {isSearching && (
          <div className="px-3.5 py-2.5 bg-vibe-accent/10 border-b border-vibe-accent/20 flex items-center justify-between text-xs text-vibe-accent font-medium">
            <div className="flex items-center gap-2 min-w-0">
              <Loader2 className="w-3.5 h-3.5 animate-spin text-vibe-accent flex-shrink-0" />
              <span className="truncate">Searching book catalog for <strong className="text-vibe-ink">"{searchVal}"</strong>...</span>
            </div>
            <span className="text-[10px] uppercase font-mono tracking-wider font-semibold text-vibe-accent/80 flex-shrink-0 ml-2">Searching</span>
          </div>
        )}

        {/* 2. Connection Problem / Catalog Busy Banner (only when search has completed) */}
        {!isSearching && (isOffline || searchError) && (
          <div className="px-3.5 py-2.5 bg-amber-500/10 border-b border-amber-500/20 text-xs text-amber-900 dark:text-amber-200 flex items-center justify-between gap-2">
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
              className="px-2 py-0.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-semibold text-[11px] transition-colors flex items-center gap-1 flex-shrink-0 cursor-pointer shadow-2xs"
            >
              <RefreshCw className="w-3 h-3" />
              <span>Retry</span>
            </button>
          </div>
        )}

        {/* 3. Dropdown Header bar (when not actively searching) */}
        {!isSearching && !searchError && (
          <div className="px-3.5 py-2.5 bg-vibe-card-subtle/90 border-b border-vibe-border flex items-center justify-between text-xs text-vibe-ink-muted font-medium">
            <span className="flex items-center gap-1.5 text-vibe-ink font-semibold">
              <BookOpen className="w-4 h-4 text-vibe-accent" />
              Book Suggestions
            </span>

            {totalFound > 0 && (
              <div className="flex items-center gap-2">
                <span className="text-[11px] text-vibe-ink-muted font-medium">
                  {totalFound.toLocaleString()} {totalFound === 1 ? 'book' : 'books'} found
                </span>
                <button
                  type="button"
                  onClick={handleSeeAll}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-vibe-accent text-white hover:bg-vibe-accent-hover shadow-xs transition-all active:scale-95 cursor-pointer"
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
              <div key={i} className="p-2.5 flex items-center gap-3 animate-pulse rounded-xl bg-vibe-card-subtle/50">
                <div className="w-10 h-14 rounded-md bg-vibe-border/60 flex-shrink-0" />
                <div className="flex-1 min-w-0 space-y-2">
                  <div className="h-3.5 bg-vibe-border/60 rounded-md w-3/5" />
                  <div className="h-2.5 bg-vibe-border/40 rounded-md w-2/5" />
                </div>
              </div>
            ))}
          </div>
        ) : suggestions.length > 0 ? (
          /* Book Suggestions List */
          <div className="divide-y divide-vibe-border/50">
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
                className="p-3 hover:bg-vibe-card-subtle/80 flex items-center justify-between gap-3 transition-colors group cursor-pointer outline-none focus-visible:bg-vibe-card-subtle"
                title={`View dedicated book page for "${book.title}"`}
              >
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <div className="w-9 aspect-[2/3] rounded-[2px] overflow-hidden flex-shrink-0 shadow-sm">
                    <SmartBookCover
                      title={book.title}
                      author={book.author}
                      src={book.coverThumbnailUrl || book.coverImageUrl}
                      showSpineLight={false}
                      className="w-full h-full"
                    />
                  </div>

                  <div className="min-w-0 flex-1">
                    <p className="font-sans text-xs sm:text-sm font-medium text-vibe-ink truncate group-hover:text-vibe-accent transition-colors">
                      {book.title}
                    </p>
                    <p className="text-[11px] italic text-vibe-ink-muted truncate">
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
                    className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1 rounded-[3px] border border-vibe-border bg-vibe-card hover:bg-vibe-card-subtle text-vibe-ink text-[11px] font-medium transition-colors cursor-pointer"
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
            <div className="p-2 border-t border-vibe-border bg-vibe-card-subtle/80 sticky bottom-0 backdrop-blur-md">
              <button
                type="button"
                onClick={handleSeeAll}
                className="w-full py-2.5 px-3.5 rounded-[3px] bg-vibe-accent text-white hover:bg-vibe-accent-hover text-xs font-semibold flex items-center justify-between transition-all group cursor-pointer shadow-xs"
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
            <div className="w-10 h-10 rounded-full bg-vibe-card-subtle flex items-center justify-center mx-auto text-vibe-ink-muted">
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
                className="px-3 py-1.5 rounded-lg border border-vibe-border bg-vibe-card text-xs font-medium text-vibe-ink hover:bg-vibe-card-subtle transition-colors cursor-pointer"
              >
                Search all catalogs
              </button>
            </div>
          </div>
        )}
      </div>
    );
  };

  return (
    <header className="sticky top-0 z-40 w-full border-b border-vibe-border/80 bg-vibe-bg/92 backdrop-blur-md">
      <div className="w-full px-3.5 sm:px-6 lg:px-8 xl:px-10 2xl:px-12 py-0 flex items-center h-14 sm:h-16 gap-2 sm:gap-4">

        {/* Top-Left Corner Sidebar Collapse / Maximize Toggle */}
        {onToggleSidebar && (
          <button
            type="button"
            onClick={onToggleSidebar}
            aria-label={isSidebarCollapsed ? 'Expand sidebar menu' : 'Minimize sidebar to icons'}
            aria-expanded={!isSidebarCollapsed}
            title={isSidebarCollapsed ? 'Maximize sidebar' : 'Minimize sidebar to icons'}
            className="hidden md:flex w-8 h-8 items-center justify-center rounded-full text-vibe-ink-secondary hover:text-vibe-ink hover:bg-vibe-card-subtle transition-colors flex-shrink-0 cursor-pointer"
          >
            {isSidebarCollapsed ? (
              <PanelLeftOpen className="w-4 h-4 text-vibe-accent" strokeWidth={1.8} />
            ) : (
              <PanelLeftClose className="w-4 h-4" strokeWidth={1.8} />
            )}
          </button>
        )}

        {/* Brand / Logo */}
        <button
          type="button"
          onClick={onGoToLanding}
          className="flex items-center gap-2 sm:gap-2.5 flex-shrink-0 group outline-none cursor-pointer"
          title="Liread — Home"
        >
          <LireadLogo size="sm" className="sm:w-8 sm:h-8 !rounded-lg shadow-none transition-transform group-hover:scale-105 group-active:scale-95" />
          <span className="font-display text-[17px] sm:text-xl font-medium tracking-tight text-vibe-ink">
            Liread
          </span>
        </button>

        {/* Center Search Bar (Clean borderless editorial bar matching reference) */}
        <div className="hidden md:flex flex-1 max-w-md ml-4 mr-auto relative" ref={desktopSearchRef}>
          <div className="relative w-full flex items-center bg-transparent hover:bg-vibe-card/70 focus-within:bg-vibe-card border border-transparent focus-within:border-vibe-border rounded-full focus-within:shadow-soft transition-all">
            {isOffline && typeof navigator !== 'undefined' && !navigator.onLine ? (
              <WifiOff className="absolute left-3.5 w-4 h-4 text-amber-500 pointer-events-none" strokeWidth={1.75} />
            ) : isSearching ? (
              <Loader2 className="absolute left-3.5 w-4 h-4 text-vibe-accent animate-spin pointer-events-none" strokeWidth={1.75} />
            ) : (
              <Search className="absolute left-3.5 w-4 h-4 text-vibe-ink-muted pointer-events-none" strokeWidth={1.75} />
            )}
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
              placeholder={isOffline ? "Search offline books & authors..." : "Search book name, author, or edition..."}
              className="w-full bg-transparent text-[13px] text-vibe-ink placeholder:text-vibe-ink-muted/80 pl-10 pr-24 py-2 focus:outline-none"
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
                  className="p-1 rounded-full text-vibe-ink-muted hover:text-vibe-ink hover:bg-vibe-card-subtle transition-colors cursor-pointer"
                  title="Clear search"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
              {searchVal.trim().length >= 2 && (
                <button
                  type="button"
                  onClick={handleSeeAll}
                  className="px-3 py-1 rounded-full bg-vibe-accent hover:bg-vibe-accent-hover text-white text-[11px] font-medium transition-colors cursor-pointer"
                  title="Search catalog (Enter)"
                >
                  Search
                </button>
              )}
            </div>
          </div>

          {renderSuggestionsDropdown()}
        </div>

        {/* Right Section */}
        <div className="flex items-center gap-1 sm:gap-2 flex-shrink-0 ml-auto">

          {/* Theme Toggle */}
          <VibeTriggerButton variant="header" />

          {!isAuthenticated && !isGuest && onGoToLogin && (
            <button
              type="button"
              onClick={onGoToLogin}
              className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-medium bg-vibe-accent text-white hover:bg-vibe-accent-hover transition-all active:scale-95 cursor-pointer"
            >
              Sign In
            </button>
          )}

          {/* Mobile search toggle */}
          <button
            type="button"
            onClick={() => {
              setMobileSearchOpen(!isMobileSearchOpen);
              if (!isMobileSearchOpen && searchVal.trim().length >= 2) {
                setShowDropdown(true);
              }
            }}
            aria-label="Search"
            className="md:hidden w-9 h-9 flex items-center justify-center rounded-full text-vibe-ink-secondary hover:text-vibe-ink hover:bg-vibe-card-subtle transition-colors cursor-pointer"
          >
            {isMobileSearchOpen ? (
              <X className="w-[18px] h-[18px]" strokeWidth={2} />
            ) : (
              <Search className="w-[18px] h-[18px]" strokeWidth={1.75} />
            )}
          </button>

          {/* Streak badge (mobile - unified pill) */}
          <button
            type="button"
            onClick={
              FEATURE_FLAGS.ENABLE_COMMUNITY_UI
                ? onViewSanctuary || onViewProfile
                : onViewAnalytics || onViewProfile
            }
            aria-label={`Current streak: ${user?.currentStreak ?? 0} days`}
            className="flex sm:hidden items-center gap-1 h-7 px-2 rounded-full bg-vibe-accent-subtle text-vibe-accent active:scale-95 transition-transform cursor-pointer"
            title={
              FEATURE_FLAGS.ENABLE_COMMUNITY_UI
                ? 'View reading streak in Community'
                : 'View reading streak & analytics'
            }
          >
            <Flame className="w-3.5 h-3.5 fill-current" />
            <span className="font-sans text-xs font-semibold tabular-nums leading-none">{user?.currentStreak ?? 0}</span>
          </button>

          {/* Streak badge (desktop) */}
          <button
            type="button"
            onClick={
              FEATURE_FLAGS.ENABLE_COMMUNITY_UI
                ? onViewSanctuary || onViewProfile
                : onViewAnalytics || onViewProfile
            }
            aria-label={`Current streak: ${user?.currentStreak ?? 0} days`}
            className="hidden sm:flex items-center gap-1.5 h-9 px-3 rounded-full bg-vibe-accent-subtle border border-vibe-accent/20 text-vibe-accent hover:border-vibe-accent/40 active:scale-95 transition-all cursor-pointer"
            title={
              FEATURE_FLAGS.ENABLE_COMMUNITY_UI
                ? 'View reading streak in Community'
                : 'View reading streak & analytics'
            }
          >
            <Flame className="w-3.5 h-3.5 fill-current" />
            <span className="font-sans text-xs font-semibold tabular-nums">{user?.currentStreak ?? 0}d</span>
          </button>

          {/* Notifications */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setNotificationsOpen(!isNotificationsOpen)}
              aria-label="Notifications"
              className="relative w-9 h-9 flex items-center justify-center rounded-full text-vibe-ink-secondary hover:text-vibe-ink hover:bg-vibe-card-subtle transition-colors cursor-pointer"
            >
              <Bell className="w-[18px] h-[18px]" strokeWidth={1.75} />
              <span className="absolute top-2 right-2 w-1.5 h-1.5 rounded-full bg-vibe-secondary ring-2 ring-vibe-bg" />
            </button>

            {isNotificationsOpen && (
              <>
                <div
                  className="fixed inset-0 z-40"
                  onClick={() => setNotificationsOpen(false)}
                />
                <div className="absolute right-0 mt-2 w-72 sm:w-80 rounded-[4px] bg-vibe-card border border-vibe-border shadow-vibe-elevated p-4 z-50 animate-in fade-in zoom-in-95 duration-150">
                  <div className="flex items-center justify-between pb-2.5 mb-2.5 border-b border-vibe-border">
                    <span className="font-sans text-[11px] font-semibold uppercase tracking-wider text-vibe-ink">Notifications</span>
                    <span className="text-[10px] text-vibe-ink-muted">All caught up</span>
                  </div>
                  <div className="space-y-2 text-xs">
                    <div className="p-3 rounded-[3px] bg-vibe-card-subtle border border-vibe-border/60">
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

          {/* Profile trigger with clean avatar + name */}
          <button
            type="button"
            onClick={onViewProfile || onGoToLogin}
            className="flex items-center gap-2 p-0.5 sm:pl-1 sm:pr-2 sm:py-1 rounded-full hover:bg-vibe-card-subtle transition-colors active:scale-95 flex-shrink-0 cursor-pointer"
            title={`${user?.fullName ?? 'Guest'} — View profile`}
          >
            <img
              src={getUserAvatar(user)}
              alt={user?.fullName ?? 'User avatar'}
              className="w-8 h-8 rounded-full object-cover ring-1 ring-vibe-border flex-shrink-0"
            />
            <span className="hidden lg:inline text-xs font-medium text-vibe-ink truncate max-w-[125px]">
              {user?.fullName || 'Guest Reader'}
            </span>
          </button>

        </div>
      </div>

      {/* Mobile search drawer */}
      {isMobileSearchOpen && (
        <div className="md:hidden px-3.5 pb-3 pt-2 border-t border-vibe-border/60 relative bg-vibe-bg/98 backdrop-blur-md" ref={mobileSearchRef}>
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
                  className="p-1 rounded-[2px] text-vibe-ink-muted hover:text-vibe-ink hover:bg-vibe-card-subtle transition-colors cursor-pointer"
                  title="Clear search"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
              {searchVal.trim().length >= 2 && (
                <button
                  type="button"
                  onClick={handleSeeAll}
                  className="px-2.5 py-1 rounded-[2px] bg-vibe-accent hover:bg-vibe-accent-hover text-white text-[11px] font-semibold transition-all cursor-pointer"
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
    </header>
  );
};
