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
  ChevronDown,
  Copy 
} from 'lucide-react';
import { useAuthStore } from '../../stores/authStore';
import { useFeedStore } from '../../stores/feedStore';
import { useTimerStore } from '../../stores/timerStore';
import { bookshelfService, BookshelfItem } from '../../services/bookshelfService';
import { sanitizeOpenLibraryCover } from '../../services/bookSearchService';
import { toast } from '../../stores/noticeStore';
import { EditorialStudioTile } from '../ui/EditorialElements';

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
    <div className="w-full space-y-6 sm:space-y-8 animate-fade-in pb-16">
      <div className="space-y-4">
        {onBack && (
          <button 
            type="button" 
            onClick={onBack} 
            className="inline-flex items-center gap-2 px-3 py-1.5 rounded-[3px] bg-vibe-card border border-vibe-border text-xs font-medium text-vibe-ink-secondary hover:text-vibe-ink hover:bg-vibe-card-subtle transition-colors group cursor-pointer" 
            aria-label="Back to feed"
          >
            <ArrowLeft className="w-3.5 h-3.5 group-hover:-translate-x-0.5 transition-transform" />
            <span>Back to Feed</span>
          </button>
        )}

        <div className="flex items-center justify-between flex-wrap gap-4 border-b border-vibe-border pb-4">
          <div>
            <div className="flex items-center gap-2 mb-1.5">
              <span className="w-1.5 h-1.5 rounded-[1px] bg-vibe-accent" />
              <span className="font-sans text-[10.5px] font-medium tracking-[0.14em] uppercase text-vibe-ink-muted">
                Personal Library
              </span>
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-normal tracking-tight text-vibe-ink leading-tight">
              {activeSubTab === 'bookshelf' ? 'My Bookshelf' : 'Saved Passages'}
            </h1>
          </div>

          <div className="w-full sm:w-auto grid grid-cols-2 sm:flex items-center gap-1 p-1 rounded-[3px] border border-vibe-border bg-vibe-card-subtle">
            <button 
              onClick={() => setActiveSubTab('bookshelf')} 
              className={`flex items-center justify-center gap-2 px-4 py-2 sm:py-1.5 text-xs font-medium rounded-[2px] transition-all cursor-pointer ${
                activeSubTab === 'bookshelf' 
                  ? 'bg-vibe-card text-vibe-accent font-medium shadow-xs border border-vibe-border' 
                  : 'text-vibe-ink-muted hover:text-vibe-ink'
              }`}
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>Bookshelf ({mappedBooks.length})</span>
            </button>
            <button 
              onClick={() => setActiveSubTab('saved')} 
              className={`flex items-center justify-center gap-2 px-4 py-2 sm:py-1.5 text-xs font-medium rounded-[2px] transition-all cursor-pointer ${
                activeSubTab === 'saved' 
                  ? 'bg-vibe-card text-vibe-accent font-medium shadow-xs border border-vibe-border' 
                  : 'text-vibe-ink-muted hover:text-vibe-ink'
              }`}
            >
              <Bookmark className="w-3.5 h-3.5" />
              <span>Saved ({savedPosts.length})</span>
            </button>
          </div>
        </div>
      </div>

      {isGuest && activeSubTab === 'bookshelf' && (
        <div className="p-3.5 rounded-[4px] bg-amber-500/10 border border-amber-500/20 text-xs text-amber-800 dark:text-amber-300 flex items-center justify-between gap-3">
          <span>Guest mode active. Books added will be saved permanently once you sign in.</span>
        </div>
      )}

      {activeSubTab === 'bookshelf' ? (
        <div className="space-y-6">
          {/* Bookshelf Category Filter Tabs */}
          <div className="flex items-center gap-2 overflow-x-auto pb-1.5 -mx-3.5 px-3.5 sm:mx-0 sm:px-0 scrollbar-none">
            {[
              { id: 'all' as const, label: 'All Books', count: countAll },
              { id: 'want_to_read' as const, label: 'Want to Read', count: countWant },
              { id: 'currently_reading' as const, label: 'Currently Reading', count: countReading },
              { id: 'finished' as const, label: 'Finished', count: countFinished },
            ].map((tab) => {
              const isActive = shelfFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setShelfFilter(tab.id)}
                  className={`px-3.5 py-1.5 rounded-[3px] text-xs font-medium transition-colors whitespace-nowrap flex items-center gap-1.5 cursor-pointer ${
                    isActive
                      ? 'bg-vibe-accent text-white'
                      : 'bg-vibe-card border border-vibe-border text-vibe-ink-secondary hover:text-vibe-ink hover:bg-vibe-card-subtle'
                  }`}
                >
                  <span>{tab.label}</span>
                  <span
                    className={`text-[10px] font-mono px-1.5 py-0.5 rounded-[2px] ${
                      isActive ? 'bg-white/20 text-white' : 'bg-vibe-card-subtle text-vibe-ink-muted'
                    }`}
                  >
                    {tab.count}
                  </span>
                </button>
              );
            })}
          </div>

          {loading ? (
            <div className="py-16 text-center text-sm text-vibe-ink-muted animate-pulse">
              Syncing your personal library…
            </div>
          ) : displayedBooks.length === 0 ? (
            <div className="editorial-card rounded-[4px] p-10 sm:p-14 text-center space-y-4 max-w-lg mx-auto">
              <div className="w-12 h-12 rounded-[3px] bg-vibe-accent-subtle text-vibe-accent flex items-center justify-center mx-auto">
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
                  className="inline-flex items-center gap-2 px-5 py-2 rounded-[3px] bg-vibe-accent text-white text-xs font-medium hover:bg-vibe-accent-hover transition-colors cursor-pointer"
                >
                  <Compass className="w-3.5 h-3.5" />
                  <span>Explore Books</span>
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-5">
              {displayedBooks.map((b) => {
                const isFinished = b.statusCode === 'finished';
                const isReading = b.statusCode === 'currently_reading';
                const isWantToRead = b.statusCode === 'want_to_read';
                const isMenuOpen = activeMenuId === b.id;

                return (
                  <div 
                    key={b.id} 
                    className="editorial-card rounded-[4px] overflow-hidden flex flex-col justify-between transition-all duration-200 group relative"
                  >
                    {/* Studio Book Cover Presentation */}
                    <div className="relative group/cover">
                      <div
                        onClick={() => onViewBookDetails?.(b.title, b.author, b.coverUrl)}
                        className="cursor-pointer"
                        title={`View "${b.title}" details`}
                      >
                        <EditorialStudioTile
                          title={b.title}
                          author={b.author}
                          coverSrc={b.coverUrl}
                          aspectClassName="aspect-[4/4.35]"
                          coverWidthClassName="w-[58%] max-w-[126px]"
                          cornerBadge={
                            <span
                              className={`text-[9.5px] font-medium uppercase tracking-wider px-2 py-0.5 rounded-[2px] flex items-center gap-1 ${
                                isReading
                                  ? 'bg-amber-600 text-white'
                                  : isFinished
                                  ? 'bg-vibe-accent text-white'
                                  : 'bg-vibe-card border border-vibe-border text-vibe-ink-secondary'
                              }`}
                            >
                              {isFinished && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                              {b.status}
                            </span>
                          }
                        />
                      </div>

                      {/* Quick Actions Dropdown Button */}
                      {!isGuest && (
                        <div className="absolute top-2.5 right-2.5 z-20">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setActiveMenuId(isMenuOpen ? null : b.id);
                            }}
                            className="p-1.5 rounded-[3px] bg-vibe-card/90 hover:bg-vibe-card border border-vibe-border text-vibe-ink transition-colors cursor-pointer"
                            title="Manage Book"
                          >
                            <MoreVertical className="w-3.5 h-3.5" />
                          </button>

                          {isMenuOpen && (
                            <div 
                              onClick={(e) => e.stopPropagation()} 
                              className="absolute right-0 mt-1.5 w-44 rounded-[4px] bg-vibe-card border border-vibe-border shadow-vibe-elevated p-1.5 z-30 animate-in fade-in zoom-in-95 duration-150"
                            >
                              <div className="px-2.5 py-1 text-[9px] font-mono uppercase tracking-wider text-vibe-ink-muted">
                                Move Status
                              </div>

                              <button
                                type="button"
                                onClick={(e) => handleUpdateStatus(e, b, 'want_to_read')}
                                className="w-full text-left px-3 py-1.5 text-xs rounded-[3px] hover:bg-vibe-card-subtle transition-colors flex items-center justify-between cursor-pointer"
                              >
                                <span>Want to Read</span>
                                {isWantToRead && <Check className="w-3.5 h-3.5 text-vibe-accent" />}
                              </button>

                              <button
                                type="button"
                                onClick={(e) => handleUpdateStatus(e, b, 'currently_reading')}
                                className="w-full text-left px-3 py-1.5 text-xs rounded-[3px] hover:bg-vibe-card-subtle transition-colors flex items-center justify-between cursor-pointer"
                              >
                                <span>Currently Reading</span>
                                {isReading && <Check className="w-3.5 h-3.5 text-vibe-accent" />}
                              </button>

                              <button
                                type="button"
                                onClick={(e) => handleUpdateStatus(e, b, 'finished')}
                                className="w-full text-left px-3 py-1.5 text-xs rounded-[3px] hover:bg-vibe-card-subtle transition-colors flex items-center justify-between cursor-pointer"
                              >
                                <span>Finished</span>
                                {isFinished && <Check className="w-3.5 h-3.5 text-vibe-accent" />}
                              </button>

                              <div className="pt-1 mt-1 border-t border-vibe-border">
                                <button
                                  type="button"
                                  onClick={(e) => handleRemoveBook(e, b.id, b.title)}
                                  className="w-full text-left px-3 py-1.5 text-xs rounded-[3px] text-red-600 hover:bg-red-500/10 transition-colors flex items-center justify-between cursor-pointer"
                                >
                                  <span>Remove</span>
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Meta & Actions */}
                    <div className="p-3.5 sm:p-4 border-t border-vibe-border/60 bg-vibe-card space-y-3 flex-1 flex flex-col justify-between">
                      <div>
                        <h3
                          onClick={() => onViewBookDetails?.(b.title, b.author, b.coverUrl)}
                          className="font-display text-[15px] sm:text-base font-normal text-vibe-ink line-clamp-1 group-hover:text-vibe-accent transition-colors cursor-pointer hover:underline leading-snug"
                          title={`View book info and overview for "${b.title}"`}
                        >
                          {b.title}
                        </h3>
                        <p className="text-[11px] sm:text-xs text-vibe-ink-muted mt-0.5 line-clamp-1">{b.author}</p>
                      </div>

                      {/* Reading Progress Bar */}
                      <div className="space-y-1">
                        <div className="flex justify-between text-[10px] sm:text-xs text-vibe-ink-muted">
                          <span className="font-medium text-vibe-ink-secondary">Progress</span>
                          <span className="font-mono font-semibold text-vibe-ink">{b.progress}%</span>
                        </div>
                        <div className="w-full rounded-[1px] h-1 bg-vibe-card-subtle overflow-hidden">
                          <div 
                            className={`h-full rounded-[1px] transition-all duration-700 ${
                              isFinished ? 'bg-vibe-accent' : isReading ? 'bg-amber-500' : 'bg-vibe-accent/70'
                            }`} 
                            style={{ width: `${b.progress}%` }} 
                          />
                        </div>
                      </div>

                      {/* Card Button */}
                      <div className="grid grid-cols-2 gap-1.5 pt-0.5">
                        <button 
                          onClick={() => handleStartTimerForBook(b.title, b.author, b.coverUrl)} 
                          className="py-1.5 sm:py-2 px-1.5 sm:px-2 rounded-[3px] text-[10.5px] sm:text-xs font-medium bg-vibe-accent hover:bg-vibe-accent-hover text-white transition-colors flex items-center justify-center gap-1 truncate cursor-pointer"
                        >
                          <Play className="w-3 h-3 sm:w-3.5 sm:h-3.5 fill-current flex-shrink-0" />
                          <span className="truncate">{isFinished ? 'Re-read' : 'Read'}</span>
                        </button>

                        <button
                          onClick={() => onViewBookDetails?.(b.title, b.author, b.coverUrl)}
                          className="py-1.5 sm:py-2 px-1.5 sm:px-2 rounded-[3px] text-[10.5px] sm:text-xs font-medium bg-vibe-card-subtle hover:bg-vibe-card text-vibe-ink border border-vibe-border hover:border-vibe-accent transition-colors flex items-center justify-center gap-1 truncate cursor-pointer"
                        >
                          <BookOpen className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-vibe-accent flex-shrink-0" />
                          <span className="truncate">Overview</span>
                        </button>
                      </div>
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
            <div className="editorial-card rounded-[4px] p-12 text-center space-y-3 max-w-lg mx-auto">
              <div className="w-11 h-11 rounded-[3px] bg-vibe-accent-subtle text-vibe-accent flex items-center justify-center mx-auto">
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
                className="editorial-card rounded-[4px] p-5 sm:p-6 space-y-3.5 hover:border-vibe-accent/35 transition-all duration-300 group"
              >
                {/* Header: Book reference & Actions */}
                <div className="flex items-center justify-between text-xs text-vibe-ink-muted">
                  <div 
                    onClick={() => onViewBookDetails?.(post.bookTitle, post.bookAuthor, post.coverImageUrl)}
                    className="flex items-center gap-2 cursor-pointer group/title min-w-0 pr-2"
                    title={`View "${post.bookTitle}" details`}
                  >
                    <span className="w-1.5 h-1.5 rounded-[1px] bg-vibe-accent flex-shrink-0" />
                    <span className="font-medium text-vibe-ink group-hover/title:text-vibe-accent transition-colors truncate">
                      {post.bookTitle}
                    </span>
                    <span className="text-vibe-ink-muted truncate hidden sm:inline">by {post.bookAuthor}</span>
                  </div>

                  <div className="flex items-center gap-1.5 flex-shrink-0">
                    {post.pageNumber && (
                      <span className="text-[10px] font-mono px-2 py-0.5 rounded-[2px] bg-vibe-card-subtle border border-vibe-border text-vibe-ink-muted">
                        p. {post.pageNumber}
                      </span>
                    )}

                    {/* Bookmark Toggle (Unsave) */}
                    <button
                      type="button"
                      onClick={() => handleRemoveSaved(post.id, post.bookTitle)}
                      className="p-1.5 rounded-[3px] text-vibe-accent hover:bg-rose-500/10 hover:text-rose-500 transition-colors cursor-pointer"
                      title="Remove from saved library"
                    >
                      <Bookmark className="w-3.5 h-3.5 fill-current" />
                    </button>
                  </div>
                </div>

                {/* Quotation text */}
                <blockquote className="font-display italic font-normal text-base sm:text-lg text-vibe-ink leading-relaxed border-l-2 border-vibe-accent pl-4 py-0.5">
                  “{post.quoteText}”
                </blockquote>

                {/* Footer contextual actions */}
                <div className="pt-2.5 border-t border-vibe-border-subtle flex flex-wrap items-center justify-between gap-2 text-xs text-vibe-ink-secondary">
                  <span>Saved from <strong className="text-vibe-ink font-medium">{post.authorName}</strong></span>

                  <div className="flex items-center gap-2">
                    {/* Copy Citation */}
                    <button
                      type="button"
                      onClick={() => handleCopyCitation(post.quoteText || '', post.bookTitle, post.bookAuthor, post.pageNumber)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[3px] border border-vibe-border bg-vibe-card-subtle text-vibe-ink text-[11px] font-medium hover:bg-vibe-card hover:border-vibe-accent transition-colors cursor-pointer"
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
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[3px] border border-vibe-border bg-vibe-card-subtle text-vibe-ink text-[11px] font-medium hover:bg-vibe-card hover:border-vibe-accent transition-colors cursor-pointer"
                        title="View book overview and summary"
                      >
                        <BookOpen className="w-3 h-3 text-vibe-accent" />
                        <span>Book Info</span>
                      </button>
                    )}

                    {/* Start Timer */}
                    <button 
                      onClick={() => handleStartTimerForBook(post.bookTitle, post.bookAuthor, post.coverImageUrl)} 
                      className="inline-flex items-center gap-1 px-3 py-1 rounded-[3px] font-medium bg-vibe-accent hover:bg-vibe-accent-hover text-white text-[11px] transition-colors cursor-pointer"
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
