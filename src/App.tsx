import React, { useState, useEffect, useRef } from 'react';
import { Header } from './components/layout/Header';
import { SidebarLeft, NavigationTab } from './components/layout/SidebarLeft';
import { MobileNav } from './components/layout/MobileNav';
import { FeedContainer } from './components/feed/FeedContainer';
import { CreatePostModal } from './components/feed/CreatePostModal';
import { SanctuaryView } from './components/sanctuary/SanctuaryView';
import { BookshelfView } from './components/bookshelf/BookshelfView';
import { BookDetailsView } from './components/book/BookDetailsView';
import { ExploreView } from './components/explore/ExploreView';
import { ProfileView } from './components/profile/ProfileView';
import { VibeSelector } from './components/theme/VibeSelector';
import { LandingPage } from './components/landing/LandingPage';
import { LoginPage } from './components/auth/LoginPage';
import { AuthModal } from './components/auth/AuthModal';
import { ResetPasswordModal } from './components/auth/ResetPasswordModal';
import { ToastContainer } from './components/ui/ToastContainer';
import { AlertModal } from './components/ui/AlertModal';
import { InfoModal } from './components/ui/InfoModal';
import { WifiOff, X } from 'lucide-react';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import { useAuthStore } from './stores/authStore';
import { useFeedStore } from './stores/feedStore';
import { useNoticeStore } from './stores/noticeStore';
import { useTheme } from './context/ThemeContext';
import { authService } from './services/authService';
import { BookDetailsData } from './types';
import { FEATURE_FLAGS } from './utils/featureFlags';
import { CuratedCategory } from './data/curatedBooks';

interface AppRouteSnapshot {
  __lireadNav: true;
  view: 'landing' | 'login' | 'app';
  tab: NavigationTab;
  previousTab: NavigationTab;
  category: CuratedCategory;
  searchQuery: string;
  bookDetails: BookDetailsData | null;
  viewingProfileUserId: string | null;
}

const scrollViewportToTop = (behavior: ScrollBehavior = 'smooth') => {
  const mainEl = document.getElementById('main-viewport');
  if (mainEl) {
    mainEl.scrollTo({ top: 0, behavior });
  }
  window.scrollTo({ top: 0, behavior });
};

export const App: React.FC = () => {
  const [currentView, setCurrentView] = useState<'landing' | 'login' | 'app'>(() => {
    if (typeof window !== 'undefined') {
      if (window.location.hash.startsWith('#app')) return 'app';
      if (window.location.hash.startsWith('#login')) return 'login';
    }
    return 'landing';
  });
  const [transitionStage, setTransitionStage] = useState<'idle' | 'exiting' | 'entering'>('entering');
  const isTransitioningRef = useRef(false);
  const targetViewRef = useRef<'landing' | 'login' | 'app' | null>(null);
  const currentViewRef = useRef<'landing' | 'login' | 'app'>(currentView);
  const exitTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const enterTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Keep currentViewRef synced with latest state
  useEffect(() => {
    currentViewRef.current = currentView;
  }, [currentView]);

  // Clean up any pending transition timers on unmount
  useEffect(() => {
    return () => {
      if (exitTimeoutRef.current) clearTimeout(exitTimeoutRef.current);
      if (enterTimeoutRef.current) clearTimeout(enterTimeoutRef.current);
    };
  }, []);

  const defaultHomeTab: NavigationTab = FEATURE_FLAGS.ENABLE_FEED_UI ? 'feed' : 'explore';
  const [activeTab, setActiveTab] = useState<NavigationTab>(defaultHomeTab);
  const [previousTab, setPreviousTab] = useState<NavigationTab>(defaultHomeTab);
  const [selectedBookDetails, setSelectedBookDetails] = useState<BookDetailsData | null>(null);
  const [viewingProfileUserId, setViewingProfileUserId] = useState<string | null>(null);
  const [exploreSearchQuery, setExploreSearchQuery] = useState('');
  const [exploreCategory, setExploreCategory] = useState<CuratedCategory>('All');
  const [isCreateModalOpen, setCreateModalOpen] = useState(false);
  const [isGuestBannerDismissed, setIsGuestBannerDismissed] = useState(false);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState<boolean>(() => {
    if (typeof window === 'undefined') return true;
    try {
      const saved = localStorage.getItem('liread_sidebar_collapsed');
      if (saved === 'true') return true;
      if (saved === 'false') return false;
    } catch {}
    return true;
  });

  // Authoritative browser history snapshot state for Back-button fidelity
  const inAppDepthRef = useRef(0);
  const isApplyingPopStateRef = useRef(false);
  const skipNextPopStateCountRef = useRef(0);
  const routeStateRef = useRef<AppRouteSnapshot>({
    __lireadNav: true,
    view: currentView,
    tab: defaultHomeTab,
    previousTab: defaultHomeTab,
    category: 'All',
    searchQuery: '',
    bookDetails: null,
    viewingProfileUserId: null,
  });

  const handleToggleSidebar = () => {
    setIsSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('liread_sidebar_collapsed', String(next));
      } catch {}
      return next;
    });
  };
  const [preSelectedBook, setPreSelectedBook] = useState<{
    title: string;
    author: string;
    coverImageUrl?: string;
    quoteText?: string;
    pageNumber?: number | string;
  } | null>(null);

  const { isPopoverOpen, closePopover, theme } = useTheme();
  const { 
    user, 
    isAuthenticated, 
    isGuest, 
    authReady, 
    initAuth,
    isAuthModalOpen,
    authModalTab,
    openAuthModal,
    closeAuthModal,
    isResetPasswordOpen,
    openResetPasswordModal,
    closeResetPasswordModal,
  } = useAuthStore();
  const { fetchPosts } = useFeedStore();
  const isOnline = useOnlineStatus();

  // Settle initial tranquil page entrance
  useEffect(() => {
    const timer = setTimeout(() => {
      setTransitionStage('idle');
    }, 400);
    return () => clearTimeout(timer);
  }, []);

  // Clean up any legacy browser-local e-reader IndexedDB & preferences once
  useEffect(() => {
    try {
      if (typeof window !== 'undefined') {
        window.indexedDB?.deleteDatabase?.('readers_hub_ereader_db');
        [
          'readers_hub_reader_theme',
          'readers_hub_reader_font',
          'readers_hub_reader_size',
          'liread_focus_shield_enabled',
          'liread_focus_shield_options',
        ].forEach((k) => window.localStorage?.removeItem(k));
      }
    } catch {
      // Ignore storage cleanup restrictions
    }
  }, []);

  // Ensure landing and login start in light mode; home page ('app') respects user's theme selection (light/dark)
  // Also lock document-level scrolling while inside the in-app shell so mobile browsers never shift the top header.
  useEffect(() => {
    const html = document.documentElement;
    const body = document.body;

    if (currentView === 'landing' || currentView === 'login') {
      html.setAttribute('data-theme', 'light');
      html.classList.remove('dark', 'app-shell-locked');
      body.classList.remove('app-shell-locked');
    } else {
      html.setAttribute('data-theme', theme);
      if (theme === 'dark') {
        html.classList.add('dark');
      } else {
        html.classList.remove('dark');
      }
      html.classList.add('app-shell-locked');
      body.classList.add('app-shell-locked');
      window.scrollTo(0, 0);
    }

    return () => {
      html.classList.remove('app-shell-locked');
      body.classList.remove('app-shell-locked');
    };
  }, [currentView, theme]);

  // Boot: handle Supabase email-confirmation and OAuth (Google) callbacks, then initialise auth.
  // PKCE confirmation links arrive as ?token_hash=...&type=signup, which the
  // SDK's detectSessionInUrl does NOT process on its own.
  useEffect(() => {
    let cancelled = false;

    const boot = async () => {
      const params = new URLSearchParams(window.location.search);
      const tokenHash = params.get('token_hash') || params.get('token');
      const type = params.get('type') || 'signup';
      const oauthCode = params.get('code');
      const hash = window.location.hash || '';
      const hashParams = new URLSearchParams(hash.startsWith('#') ? hash.slice(1) : hash);
      const oauthError = params.get('error_description') || params.get('error') || hashParams.get('error_description') || hashParams.get('error');
      const isOAuthReturn = Boolean(oauthCode || hash.includes('access_token=') || hash.includes('refresh_token='));

      if (oauthError) {
        const clean = new URL(window.location.href);
        clean.searchParams.delete('error');
        clean.searchParams.delete('error_code');
        clean.searchParams.delete('error_description');
        clean.hash = '';
        window.history.replaceState({}, '', clean.toString());
        useNoticeStore.getState().showToast({
          type: 'error',
          title: 'Sign In Notice',
          message: 'Google sign-in was cancelled or could not be completed. Please try again.',
        });
      }

      if (tokenHash) {
        try {
          await authService.verifyEmailToken(tokenHash, type);
          const clean = new URL(window.location.href);
          clean.searchParams.delete('token_hash');
          clean.searchParams.delete('token');
          clean.searchParams.delete('type');
          window.history.replaceState({}, '', clean.toString());
          if (type === 'recovery') {
            openResetPasswordModal();
          }
        } catch (err) {
          console.warn('Email confirmation/recovery failed:', err);
        }
      }

      // Check URL hash for recovery or reset-password
      if (hash.includes('type=recovery') || hash.includes('reset-password')) {
        openResetPasswordModal();
      }

      if (cancelled) return;
      await initAuth();

      if (!cancelled && isOAuthReturn) {
        const clean = new URL(window.location.href);
        clean.searchParams.delete('code');
        clean.searchParams.delete('state');
        const { isAuthenticated, isGuest } = useAuthStore.getState();
        if (isAuthenticated && !isGuest) {
          clean.hash = '#app';
          window.history.replaceState({}, '', clean.toString());
          navigateWithTransition('app');
        } else {
          clean.hash = '';
          window.history.replaceState({}, '', clean.toString());
        }
      } else if (!cancelled && tokenHash && type !== 'recovery') {
        const { isAuthenticated } = useAuthStore.getState();
        if (isAuthenticated) navigateWithTransition('app');
      }
    };

    boot();
    return () => { cancelled = true; };
  }, []);

  // Fetch posts only when Feed or Community UI is enabled
  useEffect(() => {
    if (!FEATURE_FLAGS.ENABLE_FEED_UI && !FEATURE_FLAGS.ENABLE_COMMUNITY_UI) return;
    if (currentView === 'app' && user?.id) {
      useFeedStore.getState().setFeedTab('for_you');
      fetchPosts(user.id);
    } else if (currentView === 'app' && !user) {
      useFeedStore.getState().setFeedTab('for_you');
      fetchPosts(undefined);
    }
  }, [currentView, user?.id]);

  const buildRootAppSnapshot = (overrides?: Partial<AppRouteSnapshot>): AppRouteSnapshot => ({
    __lireadNav: true,
    view: 'app',
    tab: defaultHomeTab,
    previousTab: defaultHomeTab,
    category: 'All',
    searchQuery: '',
    bookDetails: null,
    viewingProfileUserId: null,
    ...overrides,
  });

  const applySnapshotState = (snapshot: AppRouteSnapshot) => {
    routeStateRef.current = snapshot;
    setActiveTab(snapshot.tab);
    setPreviousTab(snapshot.previousTab);
    setExploreCategory(snapshot.category);
    setExploreSearchQuery(snapshot.searchQuery);
    setSelectedBookDetails(snapshot.bookDetails);
    setViewingProfileUserId(snapshot.viewingProfileUserId);
  };

  const pushInAppSnapshot = (snapshot: AppRouteSnapshot) => {
    applySnapshotState(snapshot);
    if (typeof window === 'undefined' || isApplyingPopStateRef.current) return;
    window.history.pushState(snapshot, '', '#app');
    inAppDepthRef.current += 1;
  };

  const replaceInAppSnapshot = (snapshot: AppRouteSnapshot) => {
    applySnapshotState(snapshot);
    if (typeof window === 'undefined' || isApplyingPopStateRef.current) return;
    window.history.replaceState(snapshot, '', '#app');
  };

  // Auth guard: protect #app from unauthenticated access and keep signed-in members off #login
  useEffect(() => {
    if (!authReady) return;
    const hasAccess = isAuthenticated || isGuest;
    if (currentView === 'app' && !hasAccess) {
      navigateWithTransition('login');
    } else if (currentView === 'login' && isAuthenticated && !isGuest) {
      navigateWithTransition('app');
    }
  }, [authReady, isAuthenticated, isGuest, currentView]);

  // Seed initial root history state when booting directly on #app
  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (currentView === 'app' && !window.history.state?.__lireadNav) {
      const root = buildRootAppSnapshot();
      routeStateRef.current = root;
      window.history.replaceState(root, '', '#app');
    }
  }, []);

  const navigateWithTransition = (
    nextView: 'landing' | 'login' | 'app',
    options?: {
      deepSnapshot?: Partial<AppRouteSnapshot>;
      replaceHistory?: boolean;
    }
  ) => {
    const authState = useAuthStore.getState();
    const hasAccess = authState.isAuthenticated || authState.isGuest;

    // Guard: cannot enter app without authentication or guest mode
    if (nextView === 'app' && !hasAccess) {
      nextView = 'login';
    }
    // Guard: already signed-in real users shouldn't land on #login screen
    if (nextView === 'login' && authState.isAuthenticated && !authState.isGuest) {
      nextView = 'app';
    }

    // If already at target view and idle, update any deep in-app snapshot & return
    if (nextView === currentViewRef.current && transitionStage === 'idle') {
      if (nextView === 'app' && options?.deepSnapshot) {
        pushInAppSnapshot({
          ...routeStateRef.current,
          ...options.deepSnapshot,
          view: 'app',
        });
      }
      return;
    }

    // If already transitioning to this exact target view, avoid duplicate work
    if (targetViewRef.current === nextView && isTransitioningRef.current) {
      return;
    }

    targetViewRef.current = nextView;
    isTransitioningRef.current = true;

    // Clear any pending transitions
    if (exitTimeoutRef.current) clearTimeout(exitTimeoutRef.current);
    if (enterTimeoutRef.current) clearTimeout(enterTimeoutRef.current);

    setTransitionStage('exiting');

    exitTimeoutRef.current = setTimeout(() => {
      setCurrentView(nextView);
      currentViewRef.current = nextView;

      const targetHash = nextView === 'app' ? '#app' : nextView === 'login' ? '#login' : '#landing';

      if (nextView === 'app') {
        const rootSnap = buildRootAppSnapshot();
        inAppDepthRef.current = 0;
        if (options?.deepSnapshot) {
          const targetSnap: AppRouteSnapshot = {
            ...rootSnap,
            ...options.deepSnapshot,
            view: 'app',
          };
          applySnapshotState(targetSnap);
          window.history.replaceState(rootSnap, '', '#app');
          window.history.pushState(targetSnap, '', '#app');
          inAppDepthRef.current = 1;
        } else {
          applySnapshotState(
            {
              ...rootSnap,
              tab: activeTab,
              previousTab,
              category: exploreCategory,
              searchQuery: exploreSearchQuery,
              bookDetails: selectedBookDetails,
              viewingProfileUserId,
            }
          );
          window.history.replaceState(routeStateRef.current, '', '#app');
        }

        if (theme === 'dark') {
          document.documentElement.setAttribute('data-theme', 'dark');
          document.documentElement.classList.add('dark');
        } else {
          document.documentElement.setAttribute('data-theme', 'light');
          document.documentElement.classList.remove('dark');
        }
      } else {
        inAppDepthRef.current = 0;
        const nonAppSnap = buildRootAppSnapshot({ view: nextView });
        routeStateRef.current = nonAppSnap;
        if (window.location.hash !== targetHash || options?.replaceHistory) {
          if (options?.replaceHistory) {
            window.history.replaceState(nonAppSnap, '', targetHash);
          } else {
            window.history.pushState(nonAppSnap, '', targetHash);
          }
        }
        document.documentElement.setAttribute('data-theme', 'light');
        document.documentElement.classList.remove('dark');
      }

      window.scrollTo(0, 0);
      setTransitionStage('entering');

      enterTimeoutRef.current = setTimeout(() => {
        setTransitionStage('idle');
        isTransitioningRef.current = false;
        targetViewRef.current = null;
      }, 380);
    }, 200);

    // Watchdog fallback: guarantee unlock after 850ms in case of unexpected interrupts
    setTimeout(() => {
      if (isTransitioningRef.current && targetViewRef.current === nextView) {
        setTransitionStage('idle');
        isTransitioningRef.current = false;
        targetViewRef.current = null;
      }
    }, 850);
  };

  useEffect(() => {
    const handlePopState = (event: PopStateEvent) => {
      if (skipNextPopStateCountRef.current > 0) {
        skipNextPopStateCountRef.current -= 1;
        return;
      }

      const state = event.state as AppRouteSnapshot | null;
      const authState = useAuthStore.getState();
      const hasAccess = authState.isAuthenticated || authState.isGuest;
      const hash = window.location.hash;

      // Handle back/forward inside the authenticated workspace
      if (currentViewRef.current === 'app') {
        if (state?.__lireadNav && state.view === 'app') {
          isApplyingPopStateRef.current = true;
          inAppDepthRef.current = Math.max(0, inAppDepthRef.current - 1);
          applySnapshotState(state);
          scrollViewportToTop('auto');
          queueMicrotask(() => {
            isApplyingPopStateRef.current = false;
          });
          return;
        }

        // Never drop an active workspace session onto #landing or #login via Phone/Browser Back
        if (hasAccess && (!hash || hash.startsWith('#landing') || hash.startsWith('#login') || !state || state.view !== 'app')) {
          const homeSnap = buildRootAppSnapshot();
          inAppDepthRef.current = 0;
          isApplyingPopStateRef.current = true;
          applySnapshotState(homeSnap);
          window.history.replaceState(homeSnap, '', '#app');
          scrollViewportToTop('auto');
          queueMicrotask(() => {
            isApplyingPopStateRef.current = false;
          });
          return;
        }
      }

      const target: 'landing' | 'login' | 'app' =
        hash.startsWith('#app') ? 'app' : hash.startsWith('#login') ? 'login' : 'landing';

      if (target === 'app' && !hasAccess) {
        navigateWithTransition('login', { replaceHistory: true });
        return;
      }
      if (target === 'login' && authState.isAuthenticated && !authState.isGuest) {
        navigateWithTransition('app', { replaceHistory: true });
        return;
      }

      if (target !== currentViewRef.current && target !== targetViewRef.current) {
        navigateWithTransition(target, { replaceHistory: true });
      }
    };

    window.addEventListener('popstate', handlePopState);
    return () => {
      window.removeEventListener('popstate', handlePopState);
    };
  }, [theme]);

  const handleEnterApp = () => {
    useFeedStore.getState().setFeedTab('for_you');
    navigateWithTransition('app');
  };

  const handleGuestEnterApp = () => {
    // signInAsGuest already called by the calling page; reset cleanly to Explore root
    useFeedStore.getState().setFeedTab('for_you');
    const rootSnap = buildRootAppSnapshot();
    applySnapshotState(rootSnap);
    navigateWithTransition('app');
  };

  const handleGoToLanding = () => {
    navigateWithTransition('landing');
  };

  const handleGoToLogin = () => {
    const authState = useAuthStore.getState();
    if (authState.isAuthenticated && !authState.isGuest) {
      navigateWithTransition('app');
      return;
    }
    navigateWithTransition('login');
  };

  const handleSignOut = () => {
    const resetRoot = buildRootAppSnapshot({ view: 'login' });
    inAppDepthRef.current = 0;
    setSelectedBookDetails(null);
    setViewingProfileUserId(null);
    setExploreSearchQuery('');
    setExploreCategory('All');
    setPreviousTab(defaultHomeTab);
    setActiveTab(defaultHomeTab);
    routeStateRef.current = resetRoot;
    navigateWithTransition('login', { replaceHistory: true });
  };

  const handleGoHomeInApp = () => {
    setViewingProfileUserId(null);
    const homeSnap = buildRootAppSnapshot();
    const cur = routeStateRef.current;
    const isAlreadyHome =
      cur.tab === defaultHomeTab &&
      cur.category === 'All' &&
      cur.searchQuery === '' &&
      cur.bookDetails === null;
    if (!isAlreadyHome) {
      pushInAppSnapshot(homeSnap);
    }
    scrollViewportToTop();
  };

  const handleAppBack = (fallbackTab: NavigationTab = defaultHomeTab) => {
    if (typeof window !== 'undefined' && inAppDepthRef.current > 0) {
      window.history.back();
      return;
    }
    const resolvedFallback = fallbackTab === activeTab ? defaultHomeTab : fallbackTab;
    const cur = routeStateRef.current;
    replaceInAppSnapshot({
      ...cur,
      view: 'app',
      tab: resolvedFallback,
      previousTab: defaultHomeTab,
      bookDetails: resolvedFallback === 'book_details' ? cur.bookDetails : null,
      viewingProfileUserId: null,
    });
    scrollViewportToTop();
  };

  const handleTabChange = (tab: NavigationTab) => {
    let resolvedTab = tab;
    if (resolvedTab === 'feed' && !FEATURE_FLAGS.ENABLE_FEED_UI) {
      resolvedTab = 'explore';
    }
    if ((resolvedTab === 'sanctuary' || resolvedTab === 'leaderboard') && !FEATURE_FLAGS.ENABLE_COMMUNITY_UI) {
      resolvedTab = 'explore';
    }
    if (resolvedTab === 'saved' && !FEATURE_FLAGS.ENABLE_FEED_UI) {
      resolvedTab = 'bookshelf';
    }

    const cur = routeStateRef.current;
    const shouldResetExplore = resolvedTab === 'explore' && cur.tab === 'explore';
    const nextSnap: AppRouteSnapshot = {
      ...cur,
      view: 'app',
      previousTab: cur.tab === 'book_details' ? cur.previousTab : cur.tab,
      tab: resolvedTab,
      viewingProfileUserId: resolvedTab === 'profile' ? null : cur.viewingProfileUserId,
      category: shouldResetExplore ? 'All' : cur.category,
      searchQuery: shouldResetExplore ? '' : cur.searchQuery,
      bookDetails: resolvedTab === 'book_details' ? cur.bookDetails : null,
    };

    const changed =
      cur.tab !== nextSnap.tab ||
      cur.category !== nextSnap.category ||
      cur.searchQuery !== nextSnap.searchQuery ||
      cur.viewingProfileUserId !== nextSnap.viewingProfileUserId;

    if (changed) {
      pushInAppSnapshot(nextSnap);
    }
    scrollViewportToTop();
  };

  const handleViewUserProfile = (userId: string) => {
    if (!userId || !FEATURE_FLAGS.ENABLE_SOCIAL_PROFILE_UI) return;
    const cur = routeStateRef.current;
    pushInAppSnapshot({
      ...cur,
      view: 'app',
      previousTab: cur.tab === 'book_details' ? cur.previousTab : cur.tab,
      tab: 'profile',
      viewingProfileUserId: userId,
    });
    scrollViewportToTop();
  };

  const handleOpenCreateModal = (initialBook?: {
    title: string;
    author: string;
    coverImageUrl?: string;
    quoteText?: string;
    pageNumber?: number | string;
  }) => {
    if (!FEATURE_FLAGS.ENABLE_FEED_UI) return;
    setPreSelectedBook(initialBook || null);
    setCreateModalOpen(true);
  };

  const handleViewBookDetails = (book: {
    title: string;
    author: string;
    coverImageUrl?: string;
    firstPublishYear?: number;
    workKey?: string;
    description?: string;
    ratingAverage?: number;
    ratingCount?: number;
    telegramMessageId?: number | string;
  }) => {
    const cur = routeStateRef.current;
    const bookData: BookDetailsData = {
      title: book.title,
      author: book.author,
      coverImageUrl: book.coverImageUrl,
      firstPublishYear: book.firstPublishYear,
      workKey: book.workKey,
      description: book.description,
      ratingAverage: book.ratingAverage,
      ratingCount: book.ratingCount,
      telegramMessageId: book.telegramMessageId,
    };
    pushInAppSnapshot({
      ...cur,
      view: 'app',
      previousTab: cur.tab === 'book_details' ? cur.previousTab : cur.tab,
      tab: 'book_details',
      bookDetails: bookData,
    });
    scrollViewportToTop();
  };

  const handleSeeAllBooks = (query: string) => {
    const cur = routeStateRef.current;
    const trimmed = query.trim();
    const nextSnap: AppRouteSnapshot = {
      ...cur,
      view: 'app',
      previousTab: cur.tab === 'book_details' ? cur.previousTab : cur.tab,
      tab: 'explore',
      category: 'All',
      searchQuery: query,
      bookDetails: null,
    };
    if (cur.tab === 'explore' && cur.searchQuery !== '' && trimmed !== '') {
      replaceInAppSnapshot(nextSnap);
    } else if (cur.tab !== 'explore' || cur.searchQuery !== query || cur.category !== 'All') {
      pushInAppSnapshot(nextSnap);
    }
    scrollViewportToTop();
  };

  const handleSelectTopCategory = (category: CuratedCategory) => {
    const cur = routeStateRef.current;
    const nextSnap: AppRouteSnapshot = {
      ...cur,
      view: 'app',
      previousTab: cur.tab === 'book_details' ? cur.previousTab : cur.tab,
      tab: 'explore',
      category,
      searchQuery: '',
      bookDetails: null,
    };
    if (cur.tab !== 'explore' || cur.category !== category || cur.searchQuery !== '') {
      pushInAppSnapshot(nextSnap);
    }
    scrollViewportToTop();
  };

  const handleSelectCategoryInExplore = (category: CuratedCategory) => {
    const cur = routeStateRef.current;
    if (cur.category === category) return;
    pushInAppSnapshot({
      ...cur,
      view: 'app',
      tab: 'explore',
      category,
    });
  };

  const handleSearchInExplore = (query: string) => {
    const cur = routeStateRef.current;
    if (cur.tab !== 'explore' || cur.searchQuery === query) return;
    replaceInAppSnapshot({
      ...cur,
      view: 'app',
      tab: 'explore',
      searchQuery: query,
    });
  };

  const handleClearExploreSearch = () => {
    const cur = routeStateRef.current;
    if (cur.searchQuery === '') return;
    replaceInAppSnapshot({
      ...cur,
      searchQuery: '',
    });
  };

  const transitionClass = transitionStage === 'exiting' ? 'page-exit' : (transitionStage === 'entering' ? 'page-enter' : '');

  if (currentView === 'login') {
    return (
      <div className={`w-full min-h-screen ${transitionClass}`}>
        {transitionStage !== 'idle' && <div className="peaceful-top-beam" aria-hidden="true" />}
        <LoginPage
          onSuccess={handleEnterApp}
          onGoBack={handleGoToLanding}
          onGuest={handleGuestEnterApp}
        />
        <ToastContainer />
        <AlertModal />
        <InfoModal />
      </div>
    );
  }

  if (currentView === 'landing') {
    return (
      <div className={`w-full min-h-screen ${transitionClass}`}>
        {transitionStage !== 'idle' && <div className="peaceful-top-beam" aria-hidden="true" />}
        <LandingPage
          onEnterApp={handleEnterApp}
          onGoToLogin={handleGoToLogin}
          onGuest={handleGuestEnterApp}
          onOpenExploreWithQuery={(query) => {
            const authState = useAuthStore.getState();
            if (!authState.isAuthenticated && !authState.isGuest) {
              authState.signInAsGuest();
            }
            navigateWithTransition('app', {
              deepSnapshot: query.trim()
                ? {
                    tab: 'explore',
                    category: 'All',
                    searchQuery: query,
                    bookDetails: null,
                  }
                : undefined,
            });
          }}
          onOpenBookFromLanding={(book) => {
            const authState = useAuthStore.getState();
            if (!authState.isAuthenticated && !authState.isGuest) {
              authState.signInAsGuest();
            }
            navigateWithTransition('app', {
              deepSnapshot: {
                tab: 'book_details',
                previousTab: 'explore',
                category: 'All',
                searchQuery: '',
                bookDetails: {
                  title: book.title,
                  author: book.author,
                  coverImageUrl: book.coverImageUrl,
                  firstPublishYear: book.firstPublishYear,
                  workKey: book.workKey,
                  description: book.description,
                },
              },
            });
          }}
        />
        <VibeSelector
          isOpen={isPopoverOpen}
          onClose={closePopover}
        />
        <AuthModal
          isOpen={isAuthModalOpen}
          defaultTab={authModalTab}
          onClose={closeAuthModal}
        />
        <ToastContainer />
        <AlertModal />
        <InfoModal />
      </div>
    );
  }

  // App shell — requires auth or guest
  if (!authReady) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-vibe-bg">
        <div className="w-6 h-6 border-2 border-vibe-border border-t-vibe-accent rounded-full animate-spin" />
      </div>
    );
  }

  if (!isAuthenticated && !isGuest) {
    return (
      <div className={`w-full min-h-screen ${transitionClass}`}>
        {transitionStage !== 'idle' && <div className="peaceful-top-beam" aria-hidden="true" />}
        <LoginPage onSuccess={handleEnterApp} onGoBack={handleGoToLanding} onGuest={handleGuestEnterApp} />
        <ToastContainer />
        <AlertModal />
        <InfoModal />
      </div>
    );
  }

  return (
    <div
      className="fixed inset-0 flex flex-col w-full transition-colors duration-500 overflow-hidden overscroll-none"
      style={{
        backgroundColor: 'var(--vibe-bg)',
        color: 'var(--vibe-ink)',
      }}
    >
      {transitionStage !== 'idle' && <div className="peaceful-top-beam" aria-hidden="true" />}

      {!isOnline && (
        <div className="flex-shrink-0 w-full bg-amber-600 dark:bg-amber-700 text-white text-xs font-medium text-center py-1.5 px-4 flex items-center justify-center gap-2 shadow-xs transition-all">
          <WifiOff className="w-3.5 h-3.5 flex-shrink-0" />
          <span>You are offline. Cached book summaries remain accessible.</span>
        </div>
      )}

      {isGuest && !isGuestBannerDismissed && (
        <div className="flex-shrink-0 w-full bg-amber-500/10 dark:bg-amber-500/15 border-b border-amber-500/20 text-amber-900 dark:text-amber-200 text-xs py-2 px-3 sm:px-6 flex items-center justify-between gap-3 shadow-2xs transition-all animate-in fade-in duration-200 select-none">
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-1.5 h-1.5 rounded-full bg-amber-500 flex-shrink-0 animate-pulse" />
            <span className="truncate">
              You’re browsing as a guest. <span className="hidden sm:inline text-amber-800/80 dark:text-amber-300/80">Create a free account to save books to your shelf and download editions on Telegram.</span>
            </span>
          </div>
          <div className="flex items-center gap-2 flex-shrink-0">
            <button
              onClick={() => openAuthModal('signup')}
              className="px-3 py-1 rounded-full bg-vibe-accent hover:bg-vibe-accent-hover dark:bg-vibe-accent dark:text-[#064E3B] text-white font-medium text-[11px] transition-colors shadow-2xs cursor-pointer"
            >
              Sign Up Free
            </button>
            <button
              onClick={() => setIsGuestBannerDismissed(true)}
              aria-label="Dismiss guest notice"
              className="p-1 rounded-full text-amber-800/70 dark:text-amber-300/70 hover:text-amber-900 dark:hover:text-amber-100 hover:bg-amber-500/15 transition-colors cursor-pointer"
              title="Dismiss notice"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      <Header
        onSearch={handleSearchInExplore}
        onSeeAll={handleSeeAllBooks}
        onGoHome={handleGoHomeInApp}
        onGoToLogin={() => openAuthModal('signup')}
        onViewProfile={() => handleTabChange('profile')}
        onViewSanctuary={() => handleTabChange('sanctuary')}
        onSignOut={handleSignOut}
        onShareBook={(book) => handleOpenCreateModal(book)}
        onViewBookDetails={handleViewBookDetails}
        isSidebarCollapsed={isSidebarCollapsed}
        onToggleSidebar={handleToggleSidebar}
        selectedCategory={exploreCategory}
        onSelectCategory={handleSelectTopCategory}
      />

      <div className="w-full max-w-[1600px] mx-auto px-3.5 sm:px-6 lg:px-8 flex-1 min-h-0 flex items-stretch gap-3 sm:gap-4 lg:gap-5 justify-between overflow-hidden">

        <SidebarLeft
          activeTab={activeTab}
          onTabChange={handleTabChange}
          onSignOut={handleSignOut}
          collapsed={isSidebarCollapsed}
        />

        <main
          id="main-viewport"
          className="flex-1 min-w-0 h-full overflow-y-auto overflow-x-hidden overscroll-contain scrollbar-none pt-1 px-0 w-full max-w-full pb-[calc(env(safe-area-inset-bottom)+5.5rem)] md:pb-24"
        >
          <div key={activeTab} className="tab-content-enter">
            {FEATURE_FLAGS.ENABLE_FEED_UI && activeTab === 'feed' && (
              <FeedContainer
                onOpenCreateModal={handleOpenCreateModal}
                onViewBookDetails={(title: string, author: string, cover?: string) =>
                  handleViewBookDetails({ title, author, coverImageUrl: cover })
                }
                onViewUserProfile={handleViewUserProfile}
              />
            )}

            {activeTab === 'explore' && (
              <ExploreView
                onViewBookDetails={handleViewBookDetails}
                onShareBook={handleOpenCreateModal}
                onViewUserProfile={handleViewUserProfile}
                onViewCommunity={() => handleTabChange('sanctuary')}
                selectedCategory={exploreCategory}
                onSelectCategory={handleSelectCategoryInExplore}
                initialSearchQuery={exploreSearchQuery}
                onClearInitialSearch={handleClearExploreSearch}
              />
            )}

            {activeTab === 'book_details' && selectedBookDetails && (
              <BookDetailsView
                key={`${selectedBookDetails.title}-${selectedBookDetails.author}`}
                book={selectedBookDetails}
                onBack={() => handleAppBack(previousTab || defaultHomeTab)}
                onShareBook={handleOpenCreateModal}
                onViewBookDetails={(title: string, author: string, cover?: string) =>
                  handleViewBookDetails({ title, author, coverImageUrl: cover })
                }
                onOpenBookshelf={() => handleTabChange('bookshelf')}
                onViewUserProfile={handleViewUserProfile}
              />
            )}

            {FEATURE_FLAGS.ENABLE_COMMUNITY_UI && (activeTab === 'sanctuary' || activeTab === 'leaderboard') && (
              <SanctuaryView
                onBack={() => handleAppBack(defaultHomeTab)}
                onViewUserProfile={handleViewUserProfile}
              />
            )}

            {(activeTab === 'bookshelf' || activeTab === 'saved') && (
              <BookshelfView 
                initialTab={FEATURE_FLAGS.ENABLE_FEED_UI ? activeTab : 'bookshelf'} 
                onBack={() => handleAppBack(defaultHomeTab)} 
                onViewBookDetails={(title: string, author: string, cover?: string) =>
                  handleViewBookDetails({ title, author, coverImageUrl: cover })
                }
                onExploreClick={() => handleTabChange('explore')}
              />
            )}

            {activeTab === 'profile' && (
              <ProfileView
                viewingUserId={FEATURE_FLAGS.ENABLE_SOCIAL_PROFILE_UI ? viewingProfileUserId : null}
                onViewUserProfile={handleViewUserProfile}
                onBack={() => handleAppBack(previousTab || defaultHomeTab)}
                onSignedOut={handleSignOut}
                onOpenAuthModal={(t) => openAuthModal(t)}
                onViewBookDetails={(title: string, author: string, cover?: string) =>
                  handleViewBookDetails({ title, author, coverImageUrl: cover })
                }
              />
            )}
          </div>
        </main>

      </div>

      {FEATURE_FLAGS.ENABLE_FEED_UI && (
        <CreatePostModal
          isOpen={isCreateModalOpen}
          initialBook={preSelectedBook}
          onClose={() => {
            setCreateModalOpen(false);
            setPreSelectedBook(null);
          }}
        />
      )}

      <VibeSelector
        isOpen={isPopoverOpen}
        onClose={closePopover}
      />

      <AuthModal
        isOpen={isAuthModalOpen}
        defaultTab={authModalTab}
        onClose={closeAuthModal}
      />

      <ResetPasswordModal
        isOpen={isResetPasswordOpen}
        onClose={closeResetPasswordModal}
        onSuccess={() => navigateWithTransition('app')}
      />

      <ToastContainer />
      <AlertModal />
      <InfoModal />

      <MobileNav
        activeTab={activeTab}
        onTabChange={handleTabChange}
      />

    </div>
  );
};

export default App;
