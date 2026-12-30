import React, { useState, useEffect } from 'react';
import { 
  BookOpen, 
  Bookmark, 
  Play, 
  ArrowLeft, 
  Check, 
  Trash2, 
  MoreVertical, 
  Compass, 
  Clock,
  Copy 
} from 'lucide-react';
import { useAuthStore } from '../../stores/authStore';
import { useFeedStore } from '../../stores/feedStore';
import { useTimerStore } from '../../stores/timerStore';
import { bookshelfService, BookshelfItem } from '../../services/bookshelfService';
import { sanitizeOpenLibraryCover } from '../../services/bookSearchService';
import { toast } from '../../stores/noticeStore';
import { GalleryBookCard } from '../ui/EditorialElements';
import { FEATURE_FLAGS } from '../../utils/featureFlags';

interface BookshelfViewProps {
  initialTab?: 'bookshelf' | 'saved';
  onBack?: () => void;
  onViewBookDetails?: (title: string, author: string, cover?: string) => void;
  onExploreClick?: () => void;
}

export const BookshelfView: React.FC<BookshelfViewProps> = ({ 
  initialTab = 'bookshelf', 
  onBack, 
  onViewBookDetails,
  onExploreClick 
}) => {
  const [activeSubTab, setActiveSubTab] = useState<'bookshelf' | 'saved'>(initialTab);
  const effectiveSubTab: 'bookshelf' | 'saved' = FEATURE_FLAGS.ENABLE_FEED_UI ? activeSubTab : 'bookshelf';
  const [shelfFilter, setShelfFilter] = useState<'all' | 'want_to_read' | 'currently_reading' | 'finished'>('all');
  const [activeMenuId, setActiveMenuId] = useState<string | null>(null);

  const { user, isGuest, refreshProfile } = useAuthStore();
  const { posts, toggleSave } = useFeedStore();
  const { prepareTimerForBook } = useTimerStore();
  const [dbBooks, setDbBooks] = useState<BookshelfItem[]>([]);
  const [loading, setLoading] = useState(false);

  // Load books on mount / user change
  useEffect(() => {
    if (!user || isGuest) { 
      setDbBooks([]); 
      return; 
    }
    setLoading(true);
    bookshelfService.getBookshelf(user.id)
      .then((items) => setDbBooks(items || []))
      .catch((err) => console.warn('Could not load bookshelf:', err))
      .finally(() => setLoading(false));
  }, [user?.id, isGuest]);

  // Close menus on outside click
  useEffect(() => {
    const handleOutsideClick = () => setActiveMenuId(null);
    window.addEventListener('click', handleOutsideClick);
    return () => window.removeEventListener('click', handleOutsideClick);
  }, []);

  const savedPosts = posts.filter((p) => p.isSaved);

  const mappedBooks = dbBooks.map((b) => ({
    id: b.id,
    title: b.title,
    author: b.author,
    progress: b.progressPercentage,
    status: b.status === 'currently_reading' ? 'Currently Reading' : b.status === 'finished' ? 'Finished' : 'Want to Read',
    statusCode: b.status,
    coverUrl: sanitizeOpenLibraryCover(b.title, b.author, b.coverImageUrl) || '',
  }));

  // Shelf category counts
  const countAll = mappedBooks.length;
  const countWant = mappedBooks.filter((b) => b.statusCode === 'want_to_read').length;
  const countReading = mappedBooks.filter((b) => b.statusCode === 'currently_reading').length;
  const countFinished = mappedBooks.filter((b) => b.statusCode === 'finished').length;

  const displayedBooks = mappedBooks.filter((b) => {
    if (shelfFilter === 'all') return true;
    return b.statusCode === shelfFilter;
  });

  const handleStartTimerForBook = (title: string, author: string, cover?: string) => {
    prepareTimerForBook(title, author, cover);
  };

  const handleUpdateStatus = async (
    e: React.MouseEvent,
    item: { id: string; title: string; author: string; coverUrl?: string },
    newStatus: 'want_to_read' | 'currently_reading' | 'finished'
  ) => {
    e.stopPropagation();
    setActiveMenuId(null);
    if (!user || isGuest) return;

    try {
      await bookshelfService.setBookStatus(user.id, {
        title: item.title,
        author: item.author,
        coverImageUrl: item.coverUrl,
        status: newStatus,
        progressPercentage: newStatus === 'finished' ? 100 : newStatus === 'want_to_read' ? 0 : 25,
      });

      const updated = await bookshelfService.getBookshelf(user.id);
      setDbBooks(updated);
      refreshProfile();
      toast.success(
        `Moved to ${newStatus === 'want_to_read' ? 'Want to Read' : newStatus === 'currently_reading' ? 'Currently Reading' : 'Finished'}.`,
        'Shelf Updated'
      );
    } catch (err) {
      console.error(err);
      toast.error('Failed to update shelf status.');
    }
  };

  const handleRemoveBook = async (e: React.MouseEvent, bookId: string, title: string) => {
    e.stopPropagation();
    setActiveMenuId(null);
    if (!user || isGuest) return;

    try {
      await bookshelfService.removeBook(user.id, bookId);
      setDbBooks((prev) => prev.filter((b) => b.id !== bookId));
      refreshProfile();
      toast.info(`"${title}" was removed from your bookshelf.`, 'Book Removed');
    } catch (err) {
      console.error(err);
      toast.error('Failed to remove book from bookshelf.');
    }
  };

  const handleCopyCitation = (quote: string, title: string, author: string, page?: number | string) => {
    const citation = `"${quote}"\n— ${title} by ${author}${page ? ` (p. ${page})` : ''}`;
    if (navigator?.clipboard?.writeText) {
      navigator.clipboard.writeText(citation);
      toast.success(`Copied passage to clipboard.`, 'Copied to Clipboard');
    } else {
      toast.info(citation, 'Passage');
    }
  };

  const handleRemoveSaved = (postId: string, title: string) => {
    toggleSave(postId, user?.id);
    toast.info(`Removed passage from "${title}" from saved library.`, 'Saved Library');
  };

  return (
    <div className="w-full space-y-5 sm:space-y-6 animate-fade-in pb-16">
      {onBack && (
        <div>
          <button 
            type="button" 
            onClick={onBack} 
            className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bento-pill-pod text-xs font-medium text-vibe-ink-secondary hover:text-vibe-ink transition-colors group cursor-pointer" 
            aria-label={FEATURE_FLAGS.ENABLE_FEED_UI ? 'Back to feed' : 'Back to explore'}
          >
            <ArrowLeft className="w-3.5 h-3.5 group-hover:-translate-x-0.5 transition-transform" />
            <span>{FEATURE_FLAGS.ENABLE_FEED_UI ? 'Back to Feed' : 'Back to Explore'}</span>
          </button>
        </div>
      )}

      {/* Compact Editorial Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pt-0.5">
        <div className="min-w-0 flex items-baseline gap-2.5 flex-wrap">
          <h1 className="font-display text-2xl sm:text-[28px] font-normal tracking-tight text-vibe-ink leading-tight">
            {effectiveSubTab === 'bookshelf' ? 'My Bookshelf' : 'Saved Passages'}
          </h1>
          <span className="text-xs text-vibe-ink-muted tabular-nums">
            {effectiveSubTab === 'bookshelf'
              ? `${countAll} ${countAll === 1 ? 'book' : 'books'}`
              : `${savedPosts.length} saved`}
          </span>
        </div>

        {FEATURE_FLAGS.ENABLE_FEED_UI && (
          <div className="w-full sm:w-auto grid grid-cols-2 sm:flex items-center gap-1 p-1 rounded-full bg-[#F5F2EA] dark:bg-vibe-card-subtle">
            <button 
              onClick={() => setActiveSubTab('bookshelf')} 
              className={`flex items-center justify-center gap-2 px-4 py-2 sm:py-1.5 text-xs font-medium rounded-full transition-all cursor-pointer ${
                activeSubTab === 'bookshelf' 
                  ? 'bg-vibe-accent text-white dark:bg-vibe-accent dark:text-[#064E3B] font-semibold shadow-2xs' 
                  : 'text-vibe-ink-muted hover:text-vibe-ink'
              }`}
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>Bookshelf ({mappedBooks.length})</span>
            </button>
            <button 
              onClick={() => setActiveSubTab('saved')} 
              className={`flex items-center justify-center gap-2 px-4 py-2 sm:py-1.5 text-xs font-medium rounded-full transition-all cursor-pointer ${
                activeSubTab === 'saved' 
                  ? 'bg-vibe-accent text-white dark:bg-vibe-accent dark:text-[#064E3B] font-semibold shadow-2xs' 
                  : 'text-vibe-ink-muted hover:text-vibe-ink'
              }`}
            >
              <Bookmark className="w-3.5 h-3.5" />
              <span>Saved ({savedPosts.length})</span>
            </button>
          </div>
        )}
      </div>

      {isGuest && effectiveSubTab === 'bookshelf' && (
        <div className="p-4 rounded-[18px] bg-amber-500/10 border border-amber-500/20 text-xs text-amber-800 dark:text-amber-300 flex items-center justify-between gap-3">
          <span>Guest mode active. Books added will be saved permanently once you sign in.</span>
        </div>
      )}

      {effectiveSubTab === 'bookshelf' ? (
        <div className="space-y-5">
          {/* Bookshelf Category Filter: 4-col segmented stats bar on mobile, wrapping pills on desktop */}
          <div
            role="tablist"
            aria-label="Filter bookshelf by shelf"
            className="grid grid-cols-4 gap-1 p-1 rounded-[18px] bg-vibe-card border border-black/[0.05] dark:border-white/[0.07] shadow-[0_8px_28px_-12px_rgba(15,23,42,0.07)] sm:flex sm:flex-wrap sm:items-center sm:gap-2 sm:p-0 sm:rounded-none sm:bg-transparent sm:dark:bg-transparent sm:border-0 sm:dark:border-0 sm:shadow-none"
          >
            {[
              { id: 'all' as const, label: 'All Books', shortLabel: 'All', count: countAll },
              { id: 'want_to_read' as const, label: 'Want to Read', shortLabel: 'To Read', count: countWant },
              { id: 'currently_reading' as const, label: 'Currently Reading', shortLabel: 'Reading', count: countReading },
              { id: 'finished' as const, label: 'Finished', shortLabel: 'Finished', count: countFinished },
            ].map((tab) => {
              const isActive = shelfFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  aria-label={`${tab.label}, ${tab.count} ${tab.count === 1 ? 'book' : 'books'}`}
                  onClick={() => setShelfFilter(tab.id)}
                  className={`min-h-[50px] sm:min-h-0 px-1 sm:px-3.5 py-2 sm:py-1.5 rounded-[14px] sm:rounded-full transition-all duration-200 flex flex-col-reverse sm:flex-row items-center justify-center gap-1 sm:gap-1.5 cursor-pointer active:scale-[0.97] ${
                    isActive
                      ? 'bg-vibe-accent text-white dark:bg-vibe-accent dark:text-[#064E3B] shadow-sm'
                      : 'text-vibe-ink-secondary hover:text-vibe-ink hover:bg-vibe-card-subtle sm:bg-vibe-card sm:border sm:border-black/[0.05] sm:dark:border-white/[0.07] sm:shadow-[0_8px_28px_-12px_rgba(15,23,42,0.07)]'
                  }`}
                >
                  <span className="text-[11px] font-medium leading-tight whitespace-nowrap sm:hidden">
                    {tab.shortLabel}
                  </span>
                  <span className="hidden sm:inline text-xs font-medium whitespace-nowrap">
                    {tab.label}
                  </span>
                  <span
                    className={`tabular-nums leading-none transition-colors text-[15px] font-semibold sm:text-[10.5px] sm:font-medium sm:font-sans sm:px-1.5 sm:py-0.5 sm:rounded-full ${
                      isActive
                        ? 'text-white dark:text-[#064E3B] sm:bg-white/20 sm:dark:bg-[#064E3B]/20'
                        : `${tab.count === 0 ? 'text-vibe-ink-muted/75' : 'text-vibe-ink'} sm:text-vibe-ink-muted sm:bg-[#F5F2EA] sm:dark:bg-vibe-card-subtle`
                    }`}
                  >
                    {tab.count}
                  </span>
                </button>
              );
            })}
          </div>

          {loading ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-5">
              {Array.from({ length: 8 }).map((_, i) => (
                <div key={i} className="editorial-card p-3 sm:p-3.5 animate-pulse space-y-3">
                  <div className="aspect-[2/3] rounded-[14px] bg-vibe-border/50" />
                  <div className="space-y-1.5 px-0.5">
                    <div className="h-3.5 rounded-full bg-vibe-border/60 w-4/5" />
                    <div className="h-2.5 rounded-full bg-vibe-border/40 w-3/5" />
                  </div>
                </div>
              ))}
            </div>
          ) : displayedBooks.length === 0 ? (
            <div className="editorial-card p-10 sm:p-14 text-center space-y-4 max-w-lg mx-auto">
              <div className="w-12 h-12 rounded-[14px] bg-vibe-accent text-amber-300 dark:bg-vibe-accent dark:text-[#064E3B] flex items-center justify-center mx-auto">
                <BookOpen className="w-6 h-6" strokeWidth={1.75} />
              </div>
              <div className="space-y-1">
                <h3 className="font-display text-xl font-normal text-vibe-ink">
                  {shelfFilter === 'want_to_read'
                    ? 'No books in "Want to Read"'
                    : shelfFilter === 'currently_reading'
                    ? 'No books in "Currently Reading"'
                    : shelfFilter === 'finished'
                    ? 'No finished books yet'
                    : 'Your bookshelf is empty'}
                </h3>
                <p className="text-xs text-vibe-ink-muted leading-relaxed max-w-sm mx-auto">
                  {shelfFilter === 'want_to_read'
                    ? 'Click "Want to Read" on any book details page to queue up your next literary adventures.'
                    : shelfFilter === 'all'
                    ? 'Books you track or add to your wishlists will appear here automatically across all your devices.'
                    : 'Change book statuses or start a reading session with the timer to update this shelf.'}
                </p>
              </div>

              {onExploreClick && (
                <button
                  type="button"
                  onClick={onExploreClick}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-vibe-accent text-white dark:bg-vibe-accent dark:text-[#064E3B] text-xs font-medium hover:opacity-90 transition-colors cursor-pointer"
                >
                  <Compass className="w-3.5 h-3.5" />
                  <span>Explore Books</span>
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-5">
              {displayedBooks.map((b) => {
                const isFinished = b.statusCode === 'finished';
                const isReading = b.statusCode === 'currently_reading';
                const isWantToRead = b.statusCode === 'want_to_read';
                const isMenuOpen = activeMenuId === b.id;

                return (
                  <div
                    key={b.id}
                    className={`editorial-card p-3 sm:p-3.5 flex flex-col justify-between gap-2.5 hover:border-vibe-accent/40 hover:-translate-y-0.5 transition-all duration-200 ${
                      isMenuOpen ? 'relative z-30' : 'relative z-0'
                    }`}
                  >
                    <GalleryBookCard
                      title={b.title}
                      author={b.author}
                      coverSrc={b.coverUrl}
                      progressPercent={b.progress}
                      onClick={() => onViewBookDetails?.(b.title, b.author, b.coverUrl)}
                      topRightAction={
                        !isGuest ? (
                          <div className="relative">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setActiveMenuId(isMenuOpen ? null : b.id);
                              }}
                              className={`w-7 h-7 rounded-full bg-[#2D6A4F]/85 hover:bg-[#2D6A4F] dark:bg-[#52A882]/90 dark:hover:bg-[#52A882] dark:text-[#064E3B] text-white backdrop-blur-sm flex items-center justify-center transition-all cursor-pointer shadow-xs ${
                                isMenuOpen ? 'opacity-100' : 'opacity-90 sm:opacity-0 sm:group-hover:opacity-100 focus-visible:opacity-100'
                              }`}
                              title="Manage Book"
                              aria-label="Manage shelf options"
                            >
                              <MoreVertical className="w-3.5 h-3.5" />
                            </button>

                            {isMenuOpen && (
                              <div 
                                onClick={(e) => e.stopPropagation()} 
                                className="absolute right-0 mt-1.5 w-44 rounded-[18px] bg-vibe-card border border-black/[0.07] dark:border-white/[0.08] shadow-vibe-elevated p-1.5 z-30 animate-in fade-in zoom-in-95 duration-150 text-left"
                              >
                                <div className="px-3 py-1.5 text-[10px] font-sans font-semibold uppercase tracking-wider text-vibe-ink-muted">
                                  Move Status
                                </div>

                                <button
                                  type="button"
                                  onClick={(e) => handleUpdateStatus(e, b, 'want_to_read')}
                                  className="w-full text-left px-3 py-2 text-xs rounded-[12px] hover:bg-[#F5F2EA] dark:hover:bg-vibe-card-subtle transition-colors flex items-center justify-between cursor-pointer"
                                >
                                  <span>Want to Read</span>
                                  {isWantToRead && <Check className="w-3.5 h-3.5 text-vibe-accent" />}
                                </button>

                                <button
                                  type="button"
                                  onClick={(e) => handleUpdateStatus(e, b, 'currently_reading')}
                                  className="w-full text-left px-3 py-2 text-xs rounded-[12px] hover:bg-[#F5F2EA] dark:hover:bg-vibe-card-subtle transition-colors flex items-center justify-between cursor-pointer"
                                >
                                  <span>Currently Reading</span>
                                  {isReading && <Check className="w-3.5 h-3.5 text-vibe-accent" />}
                                </button>

                                <button
                                  type="button"
                                  onClick={(e) => handleUpdateStatus(e, b, 'finished')}
                                  className="w-full text-left px-3 py-2 text-xs rounded-[12px] hover:bg-[#F5F2EA] dark:hover:bg-vibe-card-subtle transition-colors flex items-center justify-between cursor-pointer"
                                >
                                  <span>Finished</span>
                                  {isFinished && <Check className="w-3.5 h-3.5 text-vibe-accent" />}
                                </button>

                                <div className="pt-1 mt-1 border-t border-vibe-border/60">
                                  <button
                                    type="button"
                                    onClick={(e) => handleRemoveBook(e, b.id, b.title)}
                                    className="w-full text-left px-3 py-2 text-xs rounded-[12px] text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 transition-colors flex items-center justify-between cursor-pointer"
                                  >
                                    <span>Remove</span>
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </div>
                            )}
                          </div>
                        ) : undefined
                      }
                    />

                    <div className="flex items-center justify-between gap-2 pt-2 border-t border-vibe-border/50">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-medium truncate ${
                          isFinished
                            ? 'bg-vibe-accent-subtle text-vibe-accent'
                            : isReading
                            ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                            : 'bg-[#F5F2EA] dark:bg-vibe-card-subtle text-vibe-ink-secondary'
                        }`}
                      >
                        {b.status}
                      </span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleStartTimerForBook(b.title, b.author, b.coverUrl);
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-vibe-accent hover:bg-vibe-accent-hover dark:bg-vibe-accent dark:text-[#064E3B] text-white text-[10.5px] font-medium transition-colors cursor-pointer shrink-0"
                        title={`Start reading timer for "${b.title}"`}
                      >
                        <Clock className="w-3 h-3" />
                        <span>{isFinished ? 'Re-read' : 'Read'}</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {savedPosts.length === 0 ? (
            <div className="editorial-card p-12 text-center space-y-3 max-w-lg mx-auto">
              <div className="w-12 h-12 rounded-[14px] bg-vibe-accent text-amber-300 dark:bg-vibe-accent dark:text-[#064E3B] flex items-center justify-center mx-auto">
                <Bookmark className="w-5 h-5" />
              </div>
              <h3 className="font-display text-xl font-normal text-vibe-ink">No saved passages yet</h3>
              <p className="text-xs text-vibe-ink-muted leading-relaxed">
                Click the bookmark icon on any quote in your Discover Feed to collect your favorite literary passages here.
              </p>
            </div>
          ) : (
            savedPosts.map((post) => (
              <div 
                key={post.id} 
                className="editorial-card p-5 sm:p-6 space-y-3.5 hover:border-vibe-accent/35 transition-all duration-300 group"
              >
                {/* Header: Book reference & Actions */}
                <div className="flex items-center justify-between text-xs text-vibe-ink-muted">
                  <div 
                    onClick={() => onViewBookDetails?.(post.bookTitle, post.bookAuthor, post.coverImageUrl)}
                    className="flex items-center gap-2 cursor-pointer group/title min-w-0 pr-2"
                    title={`View "${post.bookTitle}" details`}
                  >
                    <span className="w-1.5 h-1.5 rounded-full bg-vibe-accent flex-shrink-0" />
                    <span className="font-medium text-vibe-ink group-hover/title:text-vibe-accent transition-colors truncate">
                      {post.bookTitle}
                    </span>
                    <span className="text-vibe-ink-muted truncate hidden sm:inline">by {post.bookAuthor}</span>
                  </div>

                  <div className="flex items-center gap-1.5 flex-shrink-0">
                    {post.pageNumber && (
                      <span className="text-[10.5px] font-sans tabular-nums px-2.5 py-0.5 rounded-full bg-[#F5F2EA] dark:bg-vibe-card-subtle text-vibe-ink-muted">
                        p. {post.pageNumber}
                      </span>
                    )}

                    {/* Bookmark Toggle (Unsave) */}
                    <button
                      type="button"
                      onClick={() => handleRemoveSaved(post.id, post.bookTitle)}
                      className="p-1.5 rounded-full text-vibe-accent hover:bg-rose-500/10 hover:text-rose-500 transition-colors cursor-pointer"
                      title="Remove from saved library"
                    >
                      <Bookmark className="w-3.5 h-3.5 fill-current" />
                    </button>
                  </div>
                </div>

                {/* Quotation text inside recessed warm stage */}
                <div className="rounded-[18px] bg-[#F5F2EA] dark:bg-vibe-card-subtle p-4 sm:p-5">
                  <blockquote className="font-display italic font-normal text-base sm:text-lg text-vibe-ink leading-relaxed border-l-2 border-vibe-accent pl-4">
                    “{post.quoteText}”
                  </blockquote>
                </div>

                {/* Footer contextual actions */}
                <div className="pt-1 flex flex-wrap items-center justify-between gap-2 text-xs text-vibe-ink-secondary">
                  <span>Saved from <strong className="text-vibe-ink font-medium">{post.authorName}</strong></span>

                  <div className="flex items-center gap-2">
                    {/* Copy Citation */}
                    <button
                      type="button"
                      onClick={() => handleCopyCitation(post.quoteText || '', post.bookTitle, post.bookAuthor, post.pageNumber)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-vibe-border/80 bg-[#F5F2EA] dark:bg-vibe-card-subtle text-vibe-ink text-[11px] font-medium hover:bg-vibe-card-hover transition-colors cursor-pointer"
                      title="Copy quote with citation"
                    >
                      <Copy className="w-3 h-3 text-vibe-ink-muted" />
                      <span>Copy</span>
                    </button>

                    {/* View Book Details */}
                    {onViewBookDetails && (
                      <button
                        type="button"
                        onClick={() => onViewBookDetails(post.bookTitle, post.bookAuthor, post.coverImageUrl)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-vibe-border/80 bg-vibe-card text-vibe-ink text-[11px] font-medium hover:border-vibe-accent transition-colors cursor-pointer"
                        title="View book overview and summary"
                      >
                        <BookOpen className="w-3 h-3 text-vibe-accent" />
                        <span>Book Info</span>
                      </button>
                    )}

                    {/* Start Timer */}
                    <button 
                      onClick={() => handleStartTimerForBook(post.bookTitle, post.bookAuthor, post.coverImageUrl)} 
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full font-medium bg-vibe-accent hover:bg-vibe-accent-hover dark:bg-vibe-accent dark:text-[#064E3B] text-white text-[11px] transition-colors cursor-pointer"
                      title="Start reading timer for this book"
                    >
                      <Play className="w-3 h-3 fill-current" />
                      <span>Read</span>
                    </button>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
};
