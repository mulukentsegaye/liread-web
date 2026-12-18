import React, { useState, useEffect, useRef, useMemo } from 'react';
import { 
  Compass, 
  Brain,
  BookOpen, 
  ChevronRight, 
  ChevronLeft,
  TrendingUp, 
  Flame, 
  Filter,
  Search,
  Loader2,
  X,
  WifiOff,
  Landmark,
  User,
  Briefcase,
  Atom,
  Palette,
  Feather,
  ShieldAlert,
  ArrowLeft,
  RefreshCw,
  AlertCircle,
  MoreHorizontal,
  Check,
  Play,
  Plus,
  Clock,
  Star,
  ArrowUpRight,
  SlidersHorizontal
} from 'lucide-react';
import { 
  CURATED_CATEGORIES, 
  CuratedCategory, 
  CATEGORY_CONFIGS, 
  CategoryConfig 
} from '../../data/curatedBooks';
import { 
  getBookOfTheWeek, 
  fetchLiveBookOfTheWeek, 
  getDaysRemainingInWeek 
} from '../../data/bookOfTheWeek';
import { 
  bookSearchService, 
  SuggestedBook, 
  isOfflineOrNetworkError,
  sanitizeOpenLibraryCover
} from '../../services/bookSearchService';
import { 
  GalleryBookCard,
  GalleryBookSkeleton,
  ElongatedArrowSvg, 
  OpenBookSpreadShowcase, 
  StartReadingButton 
} from '../ui/EditorialElements';
import { SmartBookCover } from '../landing/SmartBookCover';
import { useAuthStore } from '../../stores/authStore';
import { useFeedStore } from '../../stores/feedStore';
import { sessionsService } from '../../services/sessionsService';
import { LiveCoReadingCard } from '../coReading/LiveCoReadingCard';
import { FEATURE_FLAGS } from '../../utils/featureFlags';

interface ExploreViewProps {
  onViewBookDetails: (book: {
    title: string;
    author: string;
    coverImageUrl?: string;
    firstPublishYear?: number;
    workKey?: string;
    description?: string;
    ratingAverage?: number;
    ratingCount?: number;
  }) => void;
  onStartTimer: (title: string, author: string, cover?: string) => void;
  onShareBook: (book: { title: string; author: string; coverImageUrl?: string }) => void;
  onViewUserProfile?: (userId: string) => void;
  onViewCommunity?: () => void;
  onAdjustGoal?: () => void;
  selectedCategory?: CuratedCategory;
  onSelectCategory?: (category: CuratedCategory) => void;
  initialSearchQuery?: string;
  onClearInitialSearch?: () => void;
}

const PAGE_SIZE = 20;

function getPaginationRange(current: number, total: number): (number | 'ellipsis')[] {
  if (total <= 7) {
    return Array.from({ length: total }, (_, i) => i + 1);
  }
  if (current <= 3) {
    return [1, 2, 3, 4, 'ellipsis', total];
  }
  if (current >= total - 2) {
    return [1, 'ellipsis', total - 3, total - 2, total - 1, total];
  }
  return [1, 'ellipsis', current - 1, current, current + 1, 'ellipsis', total];
}

function getCategoryIcon(iconName: string): React.ReactNode {
  switch (iconName) {
    case 'Compass':
      return <Compass className="w-4 h-4 text-sky-500" />;
    case 'Brain':
      return <Brain className="w-4 h-4 text-amber-500" />;
    case 'TrendingUp':
      return <TrendingUp className="w-4 h-4 text-emerald-500" />;
    case 'BookOpen':
      return <BookOpen className="w-4 h-4 text-purple-500" />;
    case 'Flame':
      return <Flame className="w-4 h-4 text-rose-500" />;
    case 'Landmark':
      return <Landmark className="w-4 h-4 text-stone-500" />;
    case 'User':
      return <User className="w-4 h-4 text-indigo-500" />;
    case 'Briefcase':
      return <Briefcase className="w-4 h-4 text-blue-500" />;
    case 'Atom':
      return <Atom className="w-4 h-4 text-teal-500" />;
    case 'Palette':
      return <Palette className="w-4 h-4 text-pink-500" />;
    case 'Feather':
      return <Feather className="w-4 h-4 text-amber-600" />;
    case 'ShieldAlert':
      return <ShieldAlert className="w-4 h-4 text-red-500" />;
    default:
      return <BookOpen className="w-4 h-4 text-vibe-accent" />;
  }
}

const ExploreBookCard: React.FC<{
  book: {
    id: string;
    title: string;
    author: string;
    coverImageUrl?: string;
    coverThumbnailUrl?: string;
    firstPublishYear?: number;
    workKey?: string;
  };
  onOpenDetails: () => void;
  compact?: boolean;
}> = ({ book, onOpenDetails, compact = false }) => {
  const sanitizedCover = sanitizeOpenLibraryCover(
    book.title,
    book.author,
    book.coverImageUrl || book.coverThumbnailUrl
  );

  return (
    <GalleryBookCard
      title={book.title}
      author={book.author}
      coverSrc={sanitizedCover}
      onClick={onOpenDetails}
      className={compact ? 'w-36 sm:w-44 flex-shrink-0 snap-start' : 'w-full'}
    />
  );
};

/**
 * Reusable Horizontal Shelf Component with smooth touch & arrow scrolling
 */
const HorizontalBookShelf: React.FC<{
  title: string;
  category: CuratedCategory;
  subjectSlug: string;
  icon: React.ReactNode;
  onSeeAll: (category: CuratedCategory) => void;
  onViewBookDetails: ExploreViewProps['onViewBookDetails'];
}> = ({
  title,
  category,
  subjectSlug,
  icon,
  onSeeAll,
  onViewBookDetails,
}) => {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [books, setBooks] = useState<SuggestedBook[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let isMounted = true;
    async function loadShelf() {
      setIsLoading(true);
      try {
        const remote = await bookSearchService.getShelfBooks(subjectSlug, 16);
        if (isMounted) {
          setBooks(remote || []);
        }
      } catch (err) {
        console.warn(`Could not load shelf for ${subjectSlug}:`, err);
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    }

    loadShelf();
    return () => {
      isMounted = false;
    };
  }, [subjectSlug]);

  const handleScroll = (direction: 'left' | 'right') => {
    if (scrollRef.current) {
      const offset = direction === 'left' ? -420 : 420;
      scrollRef.current.scrollBy({ left: offset, behavior: 'smooth' });
    }
  };

  return (
    <div className="space-y-5">
      {/* Shelf Header */}
      <div className="flex items-center justify-between pb-2.5 border-b border-vibe-border/60">
        <div className="flex items-center gap-2.5">
          {icon}
          <h2 className="font-display text-xl sm:text-2xl font-normal tracking-tight text-vibe-ink">
            {title}
          </h2>
        </div>

        <div className="flex items-center gap-2.5">
          {/* Scroll arrow buttons */}
          <div className="hidden sm:flex items-center gap-1">
            <button
              type="button"
              onClick={() => handleScroll('left')}
              className="w-7 h-7 rounded-full bg-vibe-card border border-vibe-border hover:bg-vibe-card-subtle flex items-center justify-center text-vibe-ink transition-colors cursor-pointer"
              title="Scroll left"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => handleScroll('right')}
              className="w-7 h-7 rounded-full bg-vibe-card border border-vibe-border hover:bg-vibe-card-subtle flex items-center justify-center text-vibe-ink transition-colors cursor-pointer"
              title="Scroll right"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* See All Button */}
          <button
            type="button"
            onClick={() => onSeeAll(category)}
            className="text-xs text-vibe-accent hover:text-vibe-ink flex items-center gap-2 font-medium cursor-pointer ml-1 transition-colors"
          >
            <span>See all</span>
            <ElongatedArrowSvg className="w-6 h-2.5" />
          </button>
        </div>
      </div>

      {/* Horizontal Scroll Track */}
      <div
        ref={scrollRef}
        className="flex gap-5 sm:gap-6 overflow-x-auto scroll-smooth py-3 -mx-3.5 px-3.5 sm:mx-0 sm:px-0 scrollbar-none snap-x snap-mandatory"
      >
        {isLoading && books.length === 0 ? (
          Array.from({ length: 6 }).map((_, i) => (
            <GalleryBookSkeleton
              key={i}
              className="w-36 sm:w-44 flex-shrink-0 snap-start"
            />
          ))
        ) : (
          books.map((b) => (
            <ExploreBookCard
              key={b.id}
              compact
              book={b}
              onOpenDetails={() => onViewBookDetails({
                title: b.title,
                author: b.author,
                coverImageUrl: b.coverImageUrl,
                firstPublishYear: b.firstPublishYear,
                workKey: b.workKey,
                ratingAverage: b.ratingAverage,
                ratingCount: b.ratingCount,
              })}
            />
          ))
        )}

        {/* Trailing "See All" Book-Proportioned Volume */}
        <div className="w-36 sm:w-44 flex-shrink-0 snap-start flex flex-col">
          <button
            type="button"
            onClick={() => onSeeAll(category)}
            className="w-full aspect-[2/3] rounded-[2px] border border-dashed border-vibe-border hover:border-vibe-accent bg-vibe-card-subtle/40 hover:bg-vibe-card-subtle p-4 flex flex-col items-center justify-center text-center space-y-2.5 cursor-pointer group transition-all"
          >
            <div className="w-9 h-9 rounded-full bg-vibe-accent-subtle text-vibe-accent flex items-center justify-center group-hover:scale-105 transition-transform">
              <ElongatedArrowSvg className="w-5 h-2.5" />
            </div>
            <div>
              <p className="font-display text-sm font-medium text-vibe-ink group-hover:text-vibe-accent transition-colors">
                See All
              </p>
              <p className="text-[11px] italic text-vibe-ink-muted mt-0.5">
                {category}
              </p>
            </div>
          </button>
        </div>
      </div>
    </div>
  );
};

/**
 * Dedicated Paginated Category View ("See All" / category pill destination)
 */
const CategoryBrowseView: React.FC<{
  category: CuratedCategory;
  onBack: () => void;
  onViewBookDetails: ExploreViewProps['onViewBookDetails'];
}> = ({ category, onBack, onViewBookDetails }) => {
  const config = CATEGORY_CONFIGS.find((c) => c.name === category) || CATEGORY_CONFIGS[0];
  const [currentPage, setCurrentPage] = useState(1);
  const [jumpPageInput, setJumpPageInput] = useState('');
  const [books, setBooks] = useState<SuggestedBook[]>([]);
  const [totalFound, setTotalFound] = useState<number>(0);
  const [isLoading, setIsLoading] = useState(true);

  // In-memory cache for fast back & forth pagination
  const pageCacheRef = useRef<Map<number, SuggestedBook[]>>(new Map());
  const abortControllerRef = useRef<AbortController | null>(null);

  useEffect(() => {
    setCurrentPage(1);
    pageCacheRef.current.clear();
  }, [category]);

  useEffect(() => {
    const cached = pageCacheRef.current.get(currentPage);
    if (cached && cached.length > 0) {
      setBooks(cached);
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    if (abortControllerRef.current) abortControllerRef.current.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;

    async function fetchPage() {
      try {
        const res = await bookSearchService.getBooksByCategory(config.subjectSlug, {
          page: currentPage,
          limit: PAGE_SIZE,
          signal: controller.signal,
        });
        setBooks(res.books);
        setTotalFound(res.totalFound);
        pageCacheRef.current.set(currentPage, res.books);
      } catch (err: any) {
        if (err.name !== 'AbortError') {
          console.warn('Failed to load category page:', err);
        }
      } finally {
        setIsLoading(false);
      }
    }

    fetchPage();

    return () => {
      controller.abort();
    };
  }, [category, config.subjectSlug, currentPage]);

  const totalPages = Math.max(1, Math.ceil(totalFound / PAGE_SIZE));
  const paginationRange = getPaginationRange(currentPage, totalPages);

  const handlePageChange = (newPage: number) => {
    if (newPage < 1 || newPage > totalPages || newPage === currentPage) return;
    setCurrentPage(newPage);
    window.scrollTo({ top: 0, behavior: 'smooth' });
    const mainEl = document.getElementById('main-viewport');
    if (mainEl) mainEl.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleJumpPage = (e: React.FormEvent) => {
    e.preventDefault();
    const pageNum = parseInt(jumpPageInput.trim(), 10);
    if (!isNaN(pageNum) && pageNum >= 1 && pageNum <= totalPages) {
      handlePageChange(pageNum);
      setJumpPageInput('');
    }
  };

  return (
    <div className="space-y-8 animate-fade-in pb-16">
      {/* Header & Breadcrumb */}
      <div className="space-y-4">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-[3px] bg-vibe-card border border-vibe-border text-xs font-medium text-vibe-ink-secondary hover:text-vibe-ink hover:bg-vibe-card-subtle transition-colors group cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5 group-hover:-translate-x-0.5 transition-transform" />
          <span>Back to All Shelves</span>
        </button>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-vibe-border/80 pb-6">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-[1px] bg-vibe-accent" />
              <span className="text-[11px] font-mono uppercase tracking-wider text-vibe-ink-muted">
                {config.badgeLabel}
              </span>
              <span className="text-vibe-border">·</span>
              <span className="text-xs font-mono font-medium text-vibe-accent">
                {totalFound > 0 ? `${totalFound.toLocaleString()} Books Available` : 'Browsing Collection'}
              </span>
            </div>
            <h1 className="font-display text-3xl sm:text-4xl font-normal tracking-tight text-vibe-ink flex items-center gap-3">
              {getCategoryIcon(config.iconName)}
              <span>{config.shelfTitle}</span>
            </h1>
            <p className="text-xs sm:text-sm text-vibe-ink-muted max-w-2xl leading-relaxed">
              {config.tagline}
            </p>
          </div>

          <div className="flex items-center gap-2 text-xs text-vibe-ink-muted font-mono">
            <span>Page {currentPage} of {totalPages.toLocaleString()}</span>
          </div>
        </div>
      </div>

      {/* Books Grid */}
      {isLoading ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 gap-x-5 gap-y-8 sm:gap-x-7 sm:gap-y-10">
          {Array.from({ length: 10 }).map((_, i) => (
            <GalleryBookSkeleton key={i} />
          ))}
        </div>
      ) : books.length === 0 ? (
        <div className="py-16 text-center space-y-3 bg-vibe-card rounded-[4px] border border-vibe-border p-8">
          <BookOpen className="w-8 h-8 text-vibe-ink-muted mx-auto" />
          <h3 className="font-display text-xl font-normal text-vibe-ink">No books loaded</h3>
          <p className="text-xs text-vibe-ink-muted max-w-md mx-auto">
            Could not retrieve books for this category right now. You can check your internet connection or explore other categories.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 gap-x-5 gap-y-8 sm:gap-x-7 sm:gap-y-10">
          {books.map((b) => (
            <ExploreBookCard
              key={b.id}
              book={b}
              onOpenDetails={() => onViewBookDetails({
                title: b.title,
                author: b.author,
                coverImageUrl: b.coverImageUrl,
                firstPublishYear: b.firstPublishYear,
                workKey: b.workKey,
                ratingAverage: b.ratingAverage,
                ratingCount: b.ratingCount,
              })}
            />
          ))}
        </div>
      )}

      {/* Editorial Pagination Strip */}
      {totalPages > 1 && (
        <div className="pt-6 border-t border-vibe-border flex flex-col items-center gap-4">
          <div className="flex flex-wrap items-center justify-center gap-1.5">
            {/* Previous Button */}
            <button
              type="button"
              disabled={currentPage <= 1 || isLoading}
              onClick={() => handlePageChange(currentPage - 1)}
              className="px-3.5 py-1.5 rounded-[3px] text-xs font-medium flex items-center gap-1.5 transition-all border cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed bg-vibe-card border-vibe-border hover:bg-vibe-card-subtle text-vibe-ink"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              <span>Previous</span>
            </button>

            {/* Numbered Page Buttons */}
            {paginationRange.map((item, idx) => {
              if (item === 'ellipsis') {
                return (
                  <span key={`ellipsis-${idx}`} className="px-2 py-1 text-xs text-vibe-ink-muted select-none">
                    …
                  </span>
                );
              }
              const isActive = item === currentPage;
              return (
                <button
                  key={item}
                  type="button"
                  disabled={isLoading}
                  onClick={() => handlePageChange(item)}
                  className={`min-w-8 h-8 px-2 rounded-[3px] text-xs font-medium transition-all cursor-pointer flex items-center justify-center ${
                    isActive
                      ? 'bg-vibe-accent text-white font-semibold'
                      : 'bg-vibe-card border border-vibe-border text-vibe-ink hover:bg-vibe-card-subtle'
                  }`}
                >
                  {item}
                </button>
              );
            })}

            {/* Next Button */}
            <button
              type="button"
              disabled={currentPage >= totalPages || isLoading}
              onClick={() => handlePageChange(currentPage + 1)}
              className="px-3.5 py-1.5 rounded-[3px] text-xs font-medium flex items-center gap-1.5 transition-all border cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed bg-vibe-card border-vibe-border hover:bg-vibe-card-subtle text-vibe-ink"
            >
              <span>Next</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Jump to Page */}
          {totalPages > 5 && (
            <form onSubmit={handleJumpPage} className="flex items-center gap-1.5 text-xs text-vibe-ink-muted">
              <span>Go to:</span>
              <input
                type="number"
                min={1}
                max={totalPages}
                value={jumpPageInput}
                onChange={(e) => setJumpPageInput(e.target.value)}
                placeholder={`${currentPage}`}
                className="w-14 px-2 py-1 rounded-[3px] bg-vibe-card border border-vibe-border text-center text-xs text-vibe-ink focus:outline-none focus:border-vibe-accent/60"
              />
              <button
                type="submit"
                className="px-2.5 py-1 rounded-[3px] bg-vibe-card hover:bg-vibe-card-subtle border border-vibe-border text-xs font-medium text-vibe-ink hover:text-vibe-accent transition-colors cursor-pointer"
              >
                Go
              </button>
            </form>
          )}
        </div>
      )}
    </div>
  );
};

const POPULAR_SHELF_OPTIONS = [
  { label: 'Popular', slug: 'fiction', category: 'Masterpiece Fiction' as CuratedCategory },
  { label: 'Philosophy', slug: 'philosophy', category: 'Philosophy' as CuratedCategory },
  { label: 'Habits', slug: 'self-help', category: 'Habits & Focus' as CuratedCategory },
  { label: 'Sci-Fi', slug: 'science_fiction', category: 'Sci-Fi & Fantasy' as CuratedCategory },
];

export const ExploreView: React.FC<ExploreViewProps> = ({
  onViewBookDetails,
  onStartTimer,
  onViewUserProfile,
  onViewCommunity,
  onAdjustGoal,
  selectedCategory: controlledCategory,
  onSelectCategory: onControlledSelectCategory,
  initialSearchQuery,
  onClearInitialSearch,
}) => {
  const { user, isGuest } = useAuthStore();
  const { posts, fetchPosts } = useFeedStore();

  const [internalCategory, setInternalCategory] = useState<CuratedCategory>('All');
  const selectedCategory = controlledCategory ?? internalCategory;
  const setSelectedCategory = onControlledSelectCategory ?? setInternalCategory;
  const [bookOfTheWeek, setBookOfTheWeek] = useState(() => getBookOfTheWeek());
  const daysRemainingInWeek = useMemo(() => getDaysRemainingInWeek(), []);

  // Popular Now shelf state (4 borderless floating volumes in split showcase)
  const [popularShelfIdx, setPopularShelfIdx] = useState(0);
  const [popularBooks, setPopularBooks] = useState<SuggestedBook[]>([]);
  const [loadingPopular, setLoadingPopular] = useState(true);

  // Curated Collections paired series index
  const [collectionIdx, setCollectionIdx] = useState(0);

  // Weekly Schedule Reading state
  const [weekOffset, setWeekOffset] = useState(0);
  const [selectedDateIso, setSelectedDateIso] = useState(() => new Date().toISOString().split('T')[0]);
  const [minutesByDate, setMinutesByDate] = useState<Record<string, number>>({});

  // Fetch live Book of the Week from Open Library API
  useEffect(() => {
    let active = true;
    fetchLiveBookOfTheWeek().then((resolved) => {
      if (active) setBookOfTheWeek(resolved);
    });
    return () => {
      active = false;
    };
  }, []);

  // Ensure Popular Now books load dynamically from Open Library shelf API
  useEffect(() => {
    let active = true;
    setLoadingPopular(true);
    const activeOption = POPULAR_SHELF_OPTIONS[popularShelfIdx] || POPULAR_SHELF_OPTIONS[0];
    bookSearchService
      .getShelfBooks(activeOption.slug, 8)
      .then((res) => {
        if (active) {
          setPopularBooks(res || []);
        }
      })
      .catch(() => {
        if (active) setPopularBooks([]);
      })
      .finally(() => {
        if (active) setLoadingPopular(false);
      });
    return () => {
      active = false;
    };
  }, [popularShelfIdx]);

  // Ensure Reader Friends feed has recent community insights when Community UI is enabled
  useEffect(() => {
    if (!FEATURE_FLAGS.ENABLE_FEED_UI && !FEATURE_FLAGS.ENABLE_COMMUNITY_UI) return;
    if (posts.length === 0) {
      fetchPosts(user?.id).catch(() => {});
    }
  }, [posts.length, user?.id, fetchPosts]);

  // Load recent session logs for Schedule Reading dots
  useEffect(() => {
    if (!user || isGuest) {
      setMinutesByDate({});
      return;
    }
    let active = true;
    sessionsService
      .getUserSessions(user.id, 35)
      .then((sessions) => {
        if (!active) return;
        const grouped: Record<string, number> = {};
        for (const s of sessions) {
          if (s.sessionDate) {
            grouped[s.sessionDate] = (grouped[s.sessionDate] || 0) + (s.durationMinutes || 0);
          }
        }
        setMinutesByDate(grouped);
      })
      .catch(() => {
        if (active) setMinutesByDate({});
      });
    return () => {
      active = false;
    };
  }, [user?.id, isGuest]);

  const firstName = useMemo(() => {
    const raw = user?.fullName?.trim();
    if (!raw || isGuest || raw.toLowerCase() === 'guest reader') return 'Reader';
    return raw.split(/\s+/)[0];
  }, [user?.fullName, isGuest]);

  // Build 7-day calendar strip (Sunday through Saturday) offset by `weekOffset`
  const scheduleWeekDays = useMemo(() => {
    const today = new Date();
    const todayIso = today.toISOString().split('T')[0];
    const startOfWeek = new Date(today);
    startOfWeek.setHours(12, 0, 0, 0);
    startOfWeek.setDate(today.getDate() - today.getDay() + weekOffset * 7);

    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(startOfWeek);
      d.setDate(startOfWeek.getDate() + i);
      const iso = d.toISOString().split('T')[0];
      return {
        label: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][d.getDay()],
        dayNum: d.getDate(),
        iso,
        isToday: iso === todayIso,
        minutes: minutesByDate[iso] || 0,
      };
    });
  }, [weekOffset, minutesByDate]);

  const selectedDayMinutes = minutesByDate[selectedDateIso] || 0;
  const activeCollection = CATEGORY_CONFIGS[collectionIdx % CATEGORY_CONFIGS.length];

  // Search state
  const [searchQuery, setSearchQuery] = useState(initialSearchQuery || '');
  const [suggestions, setSuggestions] = useState<SuggestedBook[]>([]);
  const [totalFound, setTotalFound] = useState<number>(0);
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [jumpPageInput, setJumpPageInput] = useState<string>('');
  const [isSearching, setIsSearching] = useState(false);
  const [showResults, setShowResults] = useState(false);
  const [isOffline, setIsOffline] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);

  const searchContainerRef = useRef<HTMLDivElement>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const pageCacheRef = useRef<Map<number, SuggestedBook[]>>(new Map());

  // Synchronize when initialSearchQuery prop changes
  useEffect(() => {
    if (typeof initialSearchQuery === 'string' && initialSearchQuery !== searchQuery) {
      setSearchQuery(initialSearchQuery);
      setSearchError(null);
      pageCacheRef.current.clear();
      setCurrentPage(1);
      if (initialSearchQuery.trim().length >= 2) {
        setShowResults(false);
      }
    }
  }, [initialSearchQuery]);

  useEffect(() => {
    const query = searchQuery.trim();
    if (query.length < 2) {
      setSuggestions([]);
      setTotalFound(0);
      setCurrentPage(1);
      pageCacheRef.current.clear();
      setIsSearching(false);
      setIsOffline(false);
      setSearchError(null);
      return;
    }

    const cachedPage = pageCacheRef.current.get(currentPage);
    if (cachedPage && cachedPage.length > 0) {
      setSuggestions(cachedPage);
      setIsSearching(false);
      setSearchError(null);
      return;
    }

    setIsSearching(true);
    setSearchError(null);

    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
    const controller = new AbortController();
    abortControllerRef.current = controller;

    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      setIsOffline(true);
      setSearchError('You are currently offline. Check your internet connection.');
      setSuggestions([]);
      setTotalFound(0);
      setIsSearching(false);
      return;
    }

    const timer = setTimeout(async () => {
      try {
        const { books, totalFound: count } = await bookSearchService.searchBooks(query, {
          limit: PAGE_SIZE,
          page: currentPage,
          signal: controller.signal,
        });

        setSuggestions(books);
        pageCacheRef.current.set(currentPage, books);
        setTotalFound(count);
        setIsOffline(false);
        setSearchError(null);
      } catch (err: any) {
        if (err.name !== 'AbortError' && !controller.signal.aborted) {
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
        }
      } finally {
        setIsSearching(false);
      }
    }, 280);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [searchQuery, currentPage]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent | TouchEvent) => {
      if (searchContainerRef.current && !searchContainerRef.current.contains(e.target as Node)) {
        setShowResults(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('touchstart', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('touchstart', handleClickOutside);
    };
  }, []);

  const totalPages = Math.max(1, Math.ceil(totalFound / PAGE_SIZE));
  const paginationRange = getPaginationRange(currentPage, totalPages);

  const handlePageChange = (newPage: number) => {
    if (newPage < 1 || newPage > totalPages || newPage === currentPage) return;
    setCurrentPage(newPage);
    const topEl = document.getElementById('search-results-top');
    if (topEl) {
      topEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else {
      const mainEl = document.getElementById('main-viewport');
      if (mainEl) mainEl.scrollTo({ top: 0, behavior: 'smooth' });
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleJumpPage = (e: React.FormEvent) => {
    e.preventDefault();
    const pageNum = parseInt(jumpPageInput.trim(), 10);
    if (!isNaN(pageNum) && pageNum >= 1 && pageNum <= totalPages) {
      handlePageChange(pageNum);
      setJumpPageInput('');
    }
  };

  const handleSelectBook = (book: SuggestedBook) => {
    setShowResults(false);
    onViewBookDetails({
      title: book.title,
      author: book.author,
      coverImageUrl: book.coverImageUrl,
      firstPublishYear: book.firstPublishYear,
      workKey: book.workKey,
      ratingAverage: book.ratingAverage,
      ratingCount: book.ratingCount,
    });
  };

  const handleClearSearch = () => {
    setSearchQuery('');
    setSuggestions([]);
    setTotalFound(0);
    setCurrentPage(1);
    pageCacheRef.current.clear();
    setShowResults(false);
    setIsSearching(false);
    onClearInitialSearch?.();
  };

  return (
    <div className="w-full space-y-8 sm:space-y-10 animate-fade-in pb-16">
      {/* Search active view */}
      {searchQuery.trim().length >= 2 ? (
        <div id="search-results-top" className="space-y-6">
          {/* Search Header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-vibe-border/80 pb-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-[1px] bg-vibe-accent" />
                <span className="text-[11px] font-mono uppercase tracking-wider text-vibe-ink-muted">
                  Search Results
                </span>
                {isSearching ? (
                  <span className="inline-flex items-center gap-1.5 text-xs text-vibe-accent font-medium font-mono animate-pulse">
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    Searching book catalog...
                  </span>
                ) : totalFound > 0 ? (
                  <span className="text-xs text-vibe-accent font-medium font-mono">
                    · {totalFound.toLocaleString()} {totalFound === 1 ? 'book' : 'books'} found
                  </span>
                ) : null}
              </div>
              <h1 className="font-display text-2xl sm:text-3xl font-normal text-vibe-ink">
                Results for "{searchQuery}"
              </h1>
            </div>

            <button
              type="button"
              onClick={handleClearSearch}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[3px] border border-vibe-border bg-vibe-card text-xs font-medium text-vibe-ink-secondary hover:text-vibe-ink hover:bg-vibe-card-subtle transition-colors cursor-pointer self-start sm:self-auto"
            >
              <X className="w-3.5 h-3.5" />
              <span>Clear Search</span>
            </button>
          </div>

          {/* Connection / Catalog Busy Banner (only after search has resolved) */}
          {!isSearching && (isOffline || searchError) && (
            <div className="p-3.5 sm:p-4 rounded-[4px] bg-amber-500/10 border border-amber-500/30 flex items-center justify-between gap-3 text-xs text-amber-900 dark:text-amber-200">
              <div className="flex items-center gap-2 min-w-0">
                {isOffline ? (
                  <WifiOff className="w-4 h-4 text-amber-600 dark:text-amber-400 flex-shrink-0" />
                ) : (
                  <AlertCircle className="w-4 h-4 text-amber-600 dark:text-amber-400 flex-shrink-0" />
                )}
                <span className="truncate">{searchError || (isOffline ? 'You are offline. Showing offline matches.' : 'Book catalog is taking longer than usual to respond.')}</span>
              </div>
              <button
                type="button"
                onClick={() => {
                  pageCacheRef.current.clear();
                  setCurrentPage(1);
                  setIsSearching(true);
                  setSearchError(null);
                }}
                className="px-3 py-1 rounded-[3px] bg-amber-600 text-white font-medium text-xs hover:bg-amber-700 transition-colors flex items-center gap-1 cursor-pointer flex-shrink-0"
              >
                <RefreshCw className="w-3 h-3" />
                <span>Retry</span>
              </button>
            </div>
          )}

          {/* Search Results Grid */}
          {isSearching && suggestions.length === 0 ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 gap-x-5 gap-y-8 sm:gap-x-7 sm:gap-y-10">
              {Array.from({ length: 10 }).map((_, i) => (
                <GalleryBookSkeleton key={i} />
              ))}
            </div>
          ) : suggestions.length > 0 ? (
            <div className="space-y-8">
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 gap-x-5 gap-y-8 sm:gap-x-7 sm:gap-y-10">
                {suggestions.map((b) => (
                  <ExploreBookCard
                    key={b.id}
                    book={b}
                    onOpenDetails={() => handleSelectBook(b)}
                  />
                ))}
              </div>

              {/* Search Pagination */}
              {totalPages > 1 && (
                <div className="pt-6 border-t border-vibe-border flex flex-col items-center gap-4">
                  <div className="flex flex-wrap items-center justify-center gap-1.5">
                    <button
                      type="button"
                      disabled={currentPage <= 1 || isSearching}
                      onClick={() => handlePageChange(currentPage - 1)}
                      className="px-3.5 py-1.5 rounded-[3px] text-xs font-medium flex items-center gap-1.5 transition-all border cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed bg-vibe-card border-vibe-border hover:bg-vibe-card-subtle text-vibe-ink"
                    >
                      <ChevronLeft className="w-3.5 h-3.5" />
                      <span>Previous</span>
                    </button>

                    {paginationRange.map((item, idx) => {
                      if (item === 'ellipsis') {
                        return <span key={`ellipsis-${idx}`} className="px-2 py-1 text-xs text-vibe-ink-muted select-none">…</span>;
                      }
                      const isActive = item === currentPage;
                      return (
                        <button
                          key={item}
                          type="button"
                          disabled={isSearching}
                          onClick={() => handlePageChange(item)}
                          className={`min-w-8 h-8 px-2 rounded-[3px] text-xs font-medium transition-all cursor-pointer flex items-center justify-center ${
                            isActive ? 'bg-vibe-accent text-white font-semibold' : 'bg-vibe-card border border-vibe-border text-vibe-ink hover:bg-vibe-card-subtle'
                          }`}
                        >
                          {item}
                        </button>
                      );
                    })}

                    <button
                      type="button"
                      disabled={currentPage >= totalPages || isSearching}
                      onClick={() => handlePageChange(currentPage + 1)}
                      className="px-3.5 py-1.5 rounded-[3px] text-xs font-medium flex items-center gap-1.5 transition-all border cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed bg-vibe-card border-vibe-border hover:bg-vibe-card-subtle text-vibe-ink"
                    >
                      <span>Next</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {totalPages > 5 && (
                    <form onSubmit={handleJumpPage} className="flex items-center gap-1.5 text-xs text-vibe-ink-muted">
                      <span>Go to:</span>
                      <input
                        type="number"
                        min={1}
                        max={totalPages}
                        value={jumpPageInput}
                        onChange={(e) => setJumpPageInput(e.target.value)}
                        placeholder={`${currentPage}`}
                        className="w-14 px-2 py-1 rounded-[3px] bg-vibe-card border border-vibe-border text-center text-xs text-vibe-ink focus:outline-none focus:border-vibe-accent/60"
                      />
                      <button
                        type="submit"
                        className="px-2.5 py-1 rounded-[3px] bg-vibe-card hover:bg-vibe-card-subtle border border-vibe-border text-xs font-medium text-vibe-ink hover:text-vibe-accent transition-colors cursor-pointer"
                      >
                        Go
                      </button>
                    </form>
                  )}
                </div>
              )}
            </div>
          ) : (
            <div className="py-16 text-center space-y-3 bg-vibe-card rounded-[4px] border border-vibe-border p-8">
              {isOffline || searchError ? (
                <>
                  {isOffline ? (
                    <WifiOff className="w-8 h-8 text-amber-600 dark:text-amber-400 mx-auto" />
                  ) : (
                    <AlertCircle className="w-8 h-8 text-amber-600 dark:text-amber-400 mx-auto" />
                  )}
                  <p className="font-display text-xl font-normal text-vibe-ink">
                    {isOffline ? 'Offline Mode' : 'Catalog Busy'}
                  </p>
                  <p className="text-xs text-vibe-ink-muted max-w-sm mx-auto leading-relaxed">
                    {searchError || (isOffline ? 'You are currently offline. Check your internet connection.' : 'The book catalog is taking longer than usual to respond. Please try again.')}
                  </p>
                  <div className="pt-2">
                    <button
                      type="button"
                      onClick={() => {
                        pageCacheRef.current.clear();
                        setCurrentPage(1);
                        setIsSearching(true);
                        setSearchError(null);
                      }}
                      className="px-4 py-2 rounded-[3px] bg-amber-600 text-white text-xs font-medium hover:bg-amber-700 transition-all cursor-pointer inline-flex items-center gap-1.5"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>{isOffline ? 'Retry Connection' : 'Retry Search'}</span>
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <BookOpen className="w-8 h-8 text-vibe-ink-muted mx-auto" />
                  <p className="font-display text-xl font-normal text-vibe-ink">
                    No books found for "{searchQuery}"
                  </p>
                  <p className="text-xs text-vibe-ink-muted max-w-sm mx-auto">
                    We couldn't find matching titles in Open Library. Try searching with another keyword or author name.
                  </p>
                  <div className="pt-2">
                    <button
                      type="button"
                      onClick={handleClearSearch}
                      className="px-4 py-2 rounded-[3px] bg-vibe-accent text-white text-xs font-medium hover:bg-vibe-accent-hover transition-all cursor-pointer"
                    >
                      Explore Library Shelves
                    </button>
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      ) : selectedCategory !== 'All' ? (
        /* Dedicated Paginated Category View */
        <CategoryBrowseView
          category={selectedCategory}
          onBack={() => setSelectedCategory('All')}
          onViewBookDetails={onViewBookDetails}
        />
      ) : (
        /* Unified Quest-Inspired Bento Discovery Dashboard */
        <div className="space-y-6">
          {/* Top 12-Column Aligned Bento Workspace Grid */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-stretch">
            {/* LEFT 8 COLUMNS: Greeting + Active Focus Bar + Book Spotlight + Quick Shelves */}
            <div className="xl:col-span-8 flex flex-col gap-5 min-w-0">
              {/* Row 1: Greeting Header + Active Book Focus Player Strip */}
              <div className="editorial-card p-5 sm:p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h1 className="font-display text-2xl sm:text-[28px] font-normal tracking-tight text-vibe-ink leading-tight">
                      Hello, {firstName}
                    </h1>
                    <p className="text-xs text-vibe-ink-muted mt-0.5">
                      What book would you like to explore today?
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        const el = document.getElementById('explore-categories-bar');
                        el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                      }}
                      className="h-9 px-3.5 rounded-full bg-vibe-card-subtle hover:bg-vibe-card-hover text-xs font-medium text-vibe-ink-secondary hover:text-vibe-ink transition-colors cursor-pointer"
                    >
                      All Genres
                    </button>
                    {onAdjustGoal && (
                      <button
                        type="button"
                        onClick={onAdjustGoal}
                        className="h-9 px-3.5 rounded-full bg-vibe-card-subtle hover:bg-vibe-card-hover border border-vibe-border/60 text-xs font-medium text-vibe-ink inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5 text-vibe-accent" />
                        <span>Add Your Goal</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Recessed Inner Strip: Book of the Week Quick Focus Bar + Mini Action Tiles */}
                <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
                  <div className="md:col-span-8 bg-[#F5F2EA] dark:bg-vibe-card-subtle rounded-[18px] p-2.5 px-3 flex items-center justify-between gap-3 min-w-0">
                    <div
                      onClick={() =>
                        onViewBookDetails({
                          title: bookOfTheWeek.title,
                          author: bookOfTheWeek.author,
                          coverImageUrl: bookOfTheWeek.coverImageUrl,
                          firstPublishYear: bookOfTheWeek.firstPublishYear,
                          workKey: bookOfTheWeek.workKey,
                          description: bookOfTheWeek.description || bookOfTheWeek.tagline,
                        })
                      }
                      className="flex items-center gap-3 min-w-0 flex-1 cursor-pointer group"
                    >
                      <div className="w-11 h-12 rounded-[10px] overflow-hidden shadow-xs flex-shrink-0 border border-black/10">
                        <SmartBookCover
                          title={bookOfTheWeek.title}
                          author={bookOfTheWeek.author}
                          src={bookOfTheWeek.coverImageUrl}
                          showSpineLight={false}
                          className="w-full h-full"
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-semibold text-vibe-ink truncate group-hover:text-vibe-accent transition-colors">
                          {bookOfTheWeek.title}
                        </p>
                        <p className="text-[11px] text-vibe-ink-muted truncate">
                          {bookOfTheWeek.author}
                        </p>
                        {/* Calm decorative rhythm indicator */}
                        <div className="hidden sm:flex items-center gap-[3px] mt-1.5" aria-hidden="true">
                          {[35, 65, 90, 50, 80, 45, 95, 60, 40, 75, 55, 85, 45, 70, 35, 60].map((h, i) => (
                            <span
                              key={i}
                              className={`w-[2px] rounded-full ${
                                i < 9 ? 'bg-[#181A1C] dark:bg-vibe-accent' : 'bg-vibe-border'
                              }`}
                              style={{ height: `${Math.round(h / 9)}px` }}
                            />
                          ))}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2.5 flex-shrink-0">
                      <span className="hidden sm:inline font-mono text-[11px] text-vibe-ink-muted">
                        {bookOfTheWeek.readTimeMinutes}m brief
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          onStartTimer(
                            bookOfTheWeek.title,
                            bookOfTheWeek.author,
                            bookOfTheWeek.coverImageUrl
                          )
                        }
                        title={`Start reading timer for ${bookOfTheWeek.title}`}
                        aria-label={`Start reading ${bookOfTheWeek.title}`}
                        className="w-9 h-9 rounded-full bg-[#181A1C] hover:bg-[#2c2f33] dark:bg-vibe-accent dark:text-[#064E3B] text-white flex items-center justify-center transition-transform hover:scale-105 active:scale-95 cursor-pointer"
                      >
                        <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
                      </button>
                    </div>
                  </div>

                  <div className="md:col-span-4 grid grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => setCollectionIdx((prev) => (prev + 1) % CATEGORY_CONFIGS.length)}
                      className="rounded-[18px] bg-[#F5F2EA] hover:bg-[#ECE8DD] dark:bg-vibe-card-subtle dark:hover:bg-vibe-card-hover p-2.5 flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer"
                      title="Cycle curated shelf"
                    >
                      <SlidersHorizontal className="w-4 h-4 text-vibe-ink" />
                      <span className="text-[11px] font-medium text-vibe-ink">Next Shelf</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setSelectedCategory(activeCollection.name)}
                      className="rounded-[18px] bg-[#F5F2EA] hover:bg-[#ECE8DD] dark:bg-vibe-card-subtle dark:hover:bg-vibe-card-hover p-2.5 flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer"
                      title={`Open ${activeCollection.shelfTitle}`}
                    >
                      <div className="flex items-center -space-x-1.5">
                        <span className="w-4 h-4 rounded-full bg-vibe-accent text-white text-[9px] font-bold flex items-center justify-center ring-2 ring-[#F5F2EA] dark:ring-vibe-card-subtle">
                          B
                        </span>
                        <span className="w-4 h-4 rounded-full bg-amber-400 text-[#181A1C] text-[9px] font-bold flex items-center justify-center ring-2 ring-[#F5F2EA] dark:ring-vibe-card-subtle">
                          S
                        </span>
                      </div>
                      <span className="text-[11px] font-medium text-vibe-ink truncate max-w-full px-1">
                        Collections
                      </span>
                    </button>
                  </div>
                </div>
              </div>

              {/* Row 2: Featured Spotlight Card + 3 Stacked Genre Bento Cards */}
              <div className="grid grid-cols-1 md:grid-cols-12 gap-5 flex-1">
                {/* Featured Volume Bento Card (7/12) */}
                <div className="md:col-span-7 editorial-card p-5 flex flex-col justify-between gap-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <span className="inline-flex items-center gap-1.5 text-[10.5px] font-mono uppercase tracking-wider text-vibe-accent font-medium">
                        <span className="w-1.5 h-1.5 rounded-full bg-vibe-accent" />
                        Book of the Week · {daysRemainingInWeek}d left
                      </span>
                      <h2
                        onClick={() =>
                          onViewBookDetails({
                            title: bookOfTheWeek.title,
                            author: bookOfTheWeek.author,
                            coverImageUrl: bookOfTheWeek.coverImageUrl,
                            firstPublishYear: bookOfTheWeek.firstPublishYear,
                            workKey: bookOfTheWeek.workKey,
                            description: bookOfTheWeek.description || bookOfTheWeek.tagline,
                          })
                        }
                        className="font-display text-xl sm:text-[22px] font-normal text-vibe-ink hover:text-vibe-accent transition-colors leading-snug mt-0.5 cursor-pointer line-clamp-2"
                      >
                        {bookOfTheWeek.title}
                      </h2>
                      <p className="text-xs text-vibe-ink-muted truncate">
                        by {bookOfTheWeek.author} · {bookOfTheWeek.categoryLabel}
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5 flex-shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          onStartTimer(
                            bookOfTheWeek.title,
                            bookOfTheWeek.author,
                            bookOfTheWeek.coverImageUrl
                          )
                        }
                        title="Open focus timer"
                        aria-label="Open focus timer"
                        className="w-9 h-9 rounded-full bg-vibe-card-subtle hover:bg-vibe-card-hover flex items-center justify-center text-vibe-ink-secondary hover:text-vibe-ink transition-colors cursor-pointer"
                      >
                        <Clock className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onViewBookDetails({
                            title: bookOfTheWeek.title,
                            author: bookOfTheWeek.author,
                            coverImageUrl: bookOfTheWeek.coverImageUrl,
                            firstPublishYear: bookOfTheWeek.firstPublishYear,
                            workKey: bookOfTheWeek.workKey,
                            description: bookOfTheWeek.description || bookOfTheWeek.tagline,
                          })
                        }
                        title="View book details & Telegram download"
                        aria-label="View book details"
                        className="w-9 h-9 rounded-full bg-vibe-card-subtle hover:bg-vibe-card-hover flex items-center justify-center text-vibe-ink-secondary hover:text-vibe-ink transition-colors cursor-pointer"
                      >
                        <ArrowUpRight className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {/* Inner Showcase Stage */}
                  <div className="rounded-[18px] bg-[#F5F2EA] dark:bg-vibe-card-subtle p-4 flex flex-col sm:flex-row items-center gap-4 flex-1">
                    <div
                      onClick={() =>
                        onViewBookDetails({
                          title: bookOfTheWeek.title,
                          author: bookOfTheWeek.author,
                          coverImageUrl: bookOfTheWeek.coverImageUrl,
                          firstPublishYear: bookOfTheWeek.firstPublishYear,
                          workKey: bookOfTheWeek.workKey,
                          description: bookOfTheWeek.description || bookOfTheWeek.tagline,
                        })
                      }
                      className="w-28 sm:w-32 aspect-[2/3] rounded-[6px] overflow-hidden editorial-book-shadow flex-shrink-0 cursor-pointer hover:scale-[1.03] transition-transform duration-300"
                    >
                      <SmartBookCover
                        title={bookOfTheWeek.title}
                        author={bookOfTheWeek.author}
                        src={bookOfTheWeek.coverImageUrl}
                        showSpineLight={true}
                        className="w-full h-full"
                      />
                    </div>

                    <div className="flex-1 min-w-0 space-y-3 text-center sm:text-left">
                      <p className="text-xs text-vibe-ink-secondary leading-relaxed line-clamp-4">
                        {bookOfTheWeek.description || bookOfTheWeek.tagline}
                      </p>

                      <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 pt-0.5">
                        <StartReadingButton
                          label="Start reading"
                          variant="charcoal"
                          onClick={() =>
                            onStartTimer(
                              bookOfTheWeek.title,
                              bookOfTheWeek.author,
                              bookOfTheWeek.coverImageUrl
                            )
                          }
                        />
                        <button
                          type="button"
                          onClick={() =>
                            onViewBookDetails({
                              title: bookOfTheWeek.title,
                              author: bookOfTheWeek.author,
                              coverImageUrl: bookOfTheWeek.coverImageUrl,
                              firstPublishYear: bookOfTheWeek.firstPublishYear,
                              workKey: bookOfTheWeek.workKey,
                              description: bookOfTheWeek.description || bookOfTheWeek.tagline,
                            })
                          }
                          className="h-9 px-4 rounded-full bg-vibe-card border border-vibe-border hover:border-vibe-accent text-xs font-medium text-vibe-ink transition-colors cursor-pointer"
                        >
                          View details
                        </button>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Stacked Genre Shortcut Cards (5/12 — matching Quest middle stack) */}
                <div className="md:col-span-5 flex flex-col gap-3.5 justify-between">
                  {[
                    CATEGORY_CONFIGS[0], // Philosophy
                    CATEGORY_CONFIGS[2], // Habits & Focus
                    CATEGORY_CONFIGS[3], // Masterpiece Fiction
                  ].map((catConfig, idx) => (
                    <button
                      key={catConfig.id}
                      type="button"
                      onClick={() => setSelectedCategory(catConfig.name)}
                      className="flex-1 editorial-card px-4 py-3.5 flex items-center justify-between gap-3 hover:border-vibe-accent/40 hover:-translate-y-0.5 transition-all cursor-pointer group text-left"
                    >
                      <div className="flex items-center gap-3.5 min-w-0">
                        <div
                          className={`w-11 h-11 rounded-[14px] flex items-center justify-center flex-shrink-0 transition-colors ${
                            idx === 0
                              ? 'bg-[#181A1C] text-amber-300 dark:bg-vibe-accent dark:text-[#064E3B]'
                              : 'bg-[#F5F2EA] dark:bg-vibe-card-subtle text-vibe-ink'
                          }`}
                        >
                          {getCategoryIcon(catConfig.iconName)}
                        </div>
                        <div className="min-w-0">
                          <span className="text-[11px] text-vibe-ink-muted block truncate">
                            {catConfig.badgeLabel}
                          </span>
                          <p className="text-sm font-semibold text-vibe-ink group-hover:text-vibe-accent transition-colors truncate">
                            {catConfig.name}
                          </p>
                        </div>
                      </div>
                      <ArrowUpRight className="w-4 h-4 text-vibe-ink-muted group-hover:text-vibe-accent flex-shrink-0 transition-colors" />
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* RIGHT 4 COLUMNS: Weekly Calendar Card + Live Co-Reading Widget */}
            <div className="xl:col-span-4 flex flex-col gap-5 min-w-0">
              {/* Top Right Card: Weekly Reading Schedule (Matches Quest Calendar Card) */}
              <div className="editorial-card p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="font-display text-lg font-normal text-vibe-ink leading-tight">
                      {new Date(`${scheduleWeekDays[3]?.iso || selectedDateIso}T12:00:00`).toLocaleDateString('en-US', {
                        month: 'long',
                        year: 'numeric',
                      })}
                    </h3>
                    <p className="text-[11px] text-vibe-ink-muted mt-0.5">Reading Schedule</p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setWeekOffset((w) => w - 1)}
                      aria-label="Previous week"
                      className="w-8 h-8 rounded-full border border-vibe-border/80 text-vibe-ink-muted hover:text-vibe-ink hover:bg-vibe-card-subtle flex items-center justify-center transition-colors cursor-pointer"
                    >
                      <ChevronLeft className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setWeekOffset((w) => w + 1)}
                      aria-label="Next week"
                      className="w-8 h-8 rounded-full border border-vibe-border/80 text-vibe-ink-muted hover:text-vibe-ink hover:bg-vibe-card-subtle flex items-center justify-center transition-colors cursor-pointer"
                    >
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-7 gap-1 text-center">
                  {scheduleWeekDays.map((day) => {
                    const isSelected = day.iso === selectedDateIso;
                    const isHighlighted = isSelected || day.isToday;
                    return (
                      <button
                        key={day.iso}
                        type="button"
                        onClick={() => setSelectedDateIso(day.iso)}
                        className={`py-2 px-0.5 rounded-2xl flex flex-col items-center gap-1 transition-colors cursor-pointer ${
                          isHighlighted
                            ? 'bg-[#F5F2EA] dark:bg-vibe-card-subtle'
                            : 'hover:bg-vibe-card-subtle/60'
                        }`}
                      >
                        <span
                          className={`text-[10.5px] font-medium ${
                            isHighlighted ? 'text-vibe-ink font-semibold' : 'text-vibe-ink-muted'
                          }`}
                        >
                          {day.label}
                        </span>
                        <span
                          className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-sans font-semibold tabular-nums transition-colors ${
                            isSelected
                              ? 'bg-amber-400 text-[#181A1C] shadow-xs'
                              : day.isToday
                              ? 'bg-[#181A1C] text-white dark:bg-vibe-accent dark:text-[#064E3B]'
                              : 'text-vibe-ink'
                          }`}
                        >
                          {day.dayNum}
                        </span>
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            day.minutes > 0 ? 'bg-vibe-accent' : 'bg-transparent'
                          }`}
                        />
                      </button>
                    );
                  })}
                </div>

                <div className="pt-2.5 border-t border-vibe-border/60 flex items-center justify-between gap-2 text-[11.5px]">
                  <span className="text-vibe-ink-muted truncate">
                    {selectedDayMinutes > 0
                      ? `${selectedDayMinutes}m quiet reading logged`
                      : 'No session logged yet'}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      onStartTimer(
                        bookOfTheWeek.title,
                        bookOfTheWeek.author,
                        bookOfTheWeek.coverImageUrl
                      )
                    }
                    className="text-vibe-accent font-semibold hover:underline cursor-pointer flex-shrink-0"
                  >
                    + Log session
                  </button>
                </div>
              </div>

              {/* Bottom Right Card: Live Co-Reading Presence (Or Reader Friends if Community re-enabled) */}
              {FEATURE_FLAGS.ENABLE_COMMUNITY_UI ? (
                <div className="editorial-card p-5 space-y-4 flex-1">
                  <div className="flex items-center justify-between">
                    <h3 className="font-display text-lg font-normal text-vibe-ink">
                      Reader Friends
                    </h3>
                    <button
                      type="button"
                      onClick={() => onViewCommunity?.()}
                      className="p-1.5 rounded-full text-vibe-ink-muted hover:text-vibe-ink hover:bg-vibe-card-subtle transition-colors cursor-pointer"
                    >
                      <MoreHorizontal className="w-4 h-4" />
                    </button>
                  </div>
                  <p className="text-xs text-vibe-ink-muted">
                    Community passages and recent notes appear here.
                  </p>
                </div>
              ) : (
                <LiveCoReadingCard variant="card" className="flex-1 flex flex-col justify-between" />
              )}
            </div>
          </div>

          {/* Popular Now: 4 Aligned Quest-Inspired Horizontal Book Bento Cards */}
          <section className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3 flex-wrap">
                <h2 className="font-display text-xl sm:text-2xl font-normal text-vibe-ink">
                  Popular Now
                </h2>
                <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none">
                  {POPULAR_SHELF_OPTIONS.map((opt, idx) => (
                    <button
                      key={opt.slug}
                      type="button"
                      onClick={() => setPopularShelfIdx(idx)}
                      className={`px-3.5 py-1.5 rounded-full text-xs font-medium transition-all cursor-pointer whitespace-nowrap ${
                        popularShelfIdx === idx
                          ? 'bg-[#181A1C] text-white dark:bg-vibe-accent dark:text-[#064E3B] shadow-2xs'
                          : 'bento-pill-pod text-vibe-ink-secondary hover:text-vibe-ink'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <button
                type="button"
                onClick={() =>
                  setSelectedCategory(
                    (POPULAR_SHELF_OPTIONS[popularShelfIdx] || POPULAR_SHELF_OPTIONS[0]).category
                  )
                }
                className="text-xs font-medium text-vibe-accent hover:underline cursor-pointer"
              >
                See full shelf →
              </button>
            </div>

            {loadingPopular ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
                {Array.from({ length: 4 }).map((_, i) => (
                  <div key={i} className="editorial-card p-4 h-32 animate-pulse flex items-center gap-3">
                    <div className="flex-1 space-y-2">
                      <div className="h-3.5 bg-vibe-border/60 rounded w-3/4" />
                      <div className="h-2.5 bg-vibe-border/50 rounded w-1/2" />
                    </div>
                    <div className="w-16 h-24 rounded-[8px] bg-vibe-border/60 flex-shrink-0" />
                  </div>
                ))}
              </div>
            ) : popularBooks.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
                {popularBooks.slice(0, 4).map((b) => (
                  <div
                    key={b.id}
                    role="button"
                    tabIndex={0}
                    onClick={() =>
                      onViewBookDetails({
                        title: b.title,
                        author: b.author,
                        coverImageUrl: b.coverImageUrl,
                        firstPublishYear: b.firstPublishYear,
                        workKey: b.workKey,
                        ratingAverage: b.ratingAverage,
                        ratingCount: b.ratingCount,
                      })
                    }
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        onViewBookDetails({
                          title: b.title,
                          author: b.author,
                          coverImageUrl: b.coverImageUrl,
                          firstPublishYear: b.firstPublishYear,
                          workKey: b.workKey,
                          ratingAverage: b.ratingAverage,
                          ratingCount: b.ratingCount,
                        });
                      }
                    }}
                    className="editorial-card p-4 flex items-center justify-between gap-3.5 hover:border-vibe-accent/40 hover:-translate-y-0.5 transition-all cursor-pointer group"
                  >
                    <div className="min-w-0 flex-1 flex flex-col justify-between h-full space-y-2">
                      <div>
                        <h3 className="font-display text-[15px] font-medium text-vibe-ink group-hover:text-vibe-accent transition-colors leading-snug line-clamp-2">
                          {b.title}
                        </h3>
                        <p className="text-[11px] text-vibe-ink-muted truncate mt-0.5">
                          By {b.author}
                        </p>
                      </div>

                      <div className="flex items-center gap-2 flex-wrap">
                        {typeof b.ratingAverage === 'number' && b.ratingAverage > 0 ? (
                          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-amber-500">
                            <Star className="w-3 h-3 fill-current" />
                            <span>{b.ratingAverage.toFixed(1)}</span>
                          </span>
                        ) : null}
                        <span className="px-2.5 py-0.5 rounded-full bg-[#181A1C] text-white dark:bg-vibe-accent dark:text-[#064E3B] text-[10px] font-medium">
                          Explore
                        </span>
                        {b.firstPublishYear && (
                          <span className="px-2 py-0.5 rounded-full bg-vibe-card-subtle text-vibe-ink-muted text-[10px] font-mono">
                            {b.firstPublishYear}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="w-16 h-24 rounded-[10px] overflow-hidden shadow-md flex-shrink-0 border border-black/10">
                      <SmartBookCover
                        title={b.title}
                        author={b.author}
                        src={sanitizeOpenLibraryCover(b.title, b.author, b.coverImageUrl || b.coverThumbnailUrl)}
                        showSpineLight={false}
                        className="w-full h-full group-hover:scale-105 transition-transform duration-300"
                      />
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="editorial-card p-8 text-center text-xs text-vibe-ink-muted">
                Could not load shelf previews right now.
              </div>
            )}
          </section>

          {/* Discovery Bar: Search Input + Category Filter Pills */}
          <div id="explore-categories-bar" className="space-y-4 pt-2">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-xs font-medium text-vibe-ink">
                <Filter className="w-3.5 h-3.5 text-vibe-accent" />
                <span>Explore by Category</span>
                <span className="text-[11px] text-vibe-ink-muted font-mono">
                  · {CURATED_CATEGORIES.length - 1} Genres
                </span>
              </div>

              {/* Clean Borderless Inline Catalog Search */}
              <div ref={searchContainerRef} className="w-full sm:w-72 md:w-80 relative text-left">
                <div className="relative flex items-center">
                  <Search className="w-3.5 h-3.5 text-vibe-ink-muted absolute left-3.5 pointer-events-none" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => {
                      const val = e.target.value;
                      setSearchQuery(val);
                      pageCacheRef.current.clear();
                      setCurrentPage(1);
                      setShowResults(true);
                    }}
                    onFocus={() => {
                      if (searchQuery.trim().length >= 2) setShowResults(true);
                    }}
                    placeholder="Search catalog by title or author..."
                    className="w-full h-9 pl-9 pr-9 rounded-full bg-vibe-card border border-vibe-border text-xs text-vibe-ink placeholder:text-vibe-ink-muted focus:outline-none focus:border-vibe-accent transition-colors"
                  />
                  {isSearching ? (
                    <Loader2 className="w-3.5 h-3.5 text-vibe-accent animate-spin absolute right-3 pointer-events-none" />
                  ) : searchQuery ? (
                    <button
                      type="button"
                      onClick={handleClearSearch}
                      aria-label="Clear search"
                      className="absolute right-2.5 p-1 rounded-full text-vibe-ink-muted hover:text-vibe-ink hover:bg-vibe-card-subtle transition-colors cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  ) : null}
                </div>

                {/* Quick Dropdown preview */}
                {showResults && searchQuery.trim().length >= 2 && (
                  <div className="absolute left-0 right-0 top-full mt-2 z-30 rounded-[4px] border border-vibe-border bg-vibe-card shadow-vibe-elevated overflow-hidden max-h-80 overflow-y-auto animate-in fade-in zoom-in-95 duration-150">
                    <div className="px-3.5 py-2.5 bg-vibe-card-subtle border-b border-vibe-border flex items-center justify-between text-xs text-vibe-ink-muted font-medium">
                      {isOffline ? (
                        <span className="flex items-center gap-1.5 text-amber-600 dark:text-amber-400 font-semibold">
                          <WifiOff className="w-3.5 h-3.5" />
                          Offline Search
                        </span>
                      ) : (
                        <span className="flex items-center gap-1.5 text-vibe-ink font-semibold">
                          <BookOpen className="w-4 h-4 text-vibe-accent" />
                          Quick Results
                        </span>
                      )}
                      {totalFound > 0 && (
                        <span className="text-[11px] text-vibe-ink-muted">
                          {totalFound.toLocaleString()} {totalFound === 1 ? 'book' : 'books'} found
                        </span>
                      )}
                    </div>

                    {isSearching && suggestions.length === 0 ? (
                      <div className="p-2 space-y-1">
                        {[1, 2, 3].map((i) => (
                          <div key={i} className="p-2.5 flex items-center gap-3 animate-pulse">
                            <div className="w-9 aspect-[2/3] rounded-[2px] bg-vibe-border/60 flex-shrink-0" />
                            <div className="flex-1 min-w-0 space-y-2">
                              <div className="h-3.5 bg-vibe-border/60 rounded w-3/5" />
                              <div className="h-2.5 bg-vibe-border/40 rounded w-2/5" />
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : suggestions.length > 0 ? (
                      <div className="divide-y divide-vibe-border/50">
                        {suggestions.map((book) => (
                          <div
                            key={book.id}
                            role="button"
                            tabIndex={0}
                            onClick={() => handleSelectBook(book)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault();
                                handleSelectBook(book);
                              }
                            }}
                            className="p-3 hover:bg-vibe-card-subtle/80 flex items-center justify-between gap-3 transition-colors group cursor-pointer outline-none focus-visible:bg-vibe-card-subtle text-left"
                            title={`View book details for "${book.title}"`}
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
                                <p className="text-xs sm:text-sm font-medium text-vibe-ink truncate group-hover:text-vibe-accent transition-colors">
                                  {book.title}
                                </p>
                                <p className="text-[11px] italic text-vibe-ink-muted truncate">
                                  {book.author}
                                </p>
                              </div>
                            </div>
                            <div className="flex-shrink-0 pr-1 text-vibe-ink-muted group-hover:text-vibe-accent transition-colors">
                              <ChevronRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="p-6 text-center text-xs text-vibe-ink-muted space-y-1">
                        <p className="font-semibold text-vibe-ink">No books found for "{searchQuery}"</p>
                        <p className="text-[11px] text-vibe-ink-muted/80">Try checking the spelling or searching another title or author.</p>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2 overflow-x-auto pb-2 -mx-3.5 px-3.5 sm:mx-0 sm:px-0 scrollbar-none">
              {CURATED_CATEGORIES.map((cat) => {
                const isSelected = selectedCategory === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setSelectedCategory(cat)}
                    className={`flex-shrink-0 px-3.5 py-1.5 rounded-full text-xs font-medium transition-colors duration-200 cursor-pointer ${
                      isSelected
                        ? 'bg-[#1E2022] dark:bg-vibe-accent text-white'
                        : 'bg-vibe-card border border-vibe-border text-vibe-ink-secondary hover:text-vibe-ink hover:bg-vibe-card-subtle'
                    }`}
                  >
                    {cat}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Curated Global Shelves */}
          <div className="space-y-12 sm:space-y-14">
            {CATEGORY_CONFIGS.slice(0, 4).map((config) => {
              return (
                <HorizontalBookShelf
                  key={config.id}
                  title={config.shelfTitle}
                  category={config.name}
                  subjectSlug={config.subjectSlug}
                  icon={getCategoryIcon(config.iconName)}
                  onSeeAll={(cat) => setSelectedCategory(cat)}
                  onViewBookDetails={onViewBookDetails}
                />
              );
            })}
          </div>

        </div>
      )}
    </div>
  );
};
