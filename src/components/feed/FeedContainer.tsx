import React from 'react';
import { Plus, TrendingUp, Clock, BookOpen } from 'lucide-react';
import { useAuthStore } from '../../stores/authStore';
import { useFeedStore } from '../../stores/feedStore';
import { getUserAvatar } from '../../utils/avatar';
import { PostCard } from './PostCard';

interface FeedContainerProps {
  searchQuery?: string;
  onOpenCreateModal: () => void;
  onSelectBookForTimer?: (title: string, author: string, cover?: string) => void;
  onViewBookDetails?: (title: string, author: string, cover?: string) => void;
  onViewUserProfile?: (userId: string) => void;
}

export const FeedContainer: React.FC<FeedContainerProps> = ({
  searchQuery = '',
  onOpenCreateModal,
  onSelectBookForTimer,
  onViewBookDetails,
  onViewUserProfile,
}) => {
  const { user, isGuest, isAuthenticated } = useAuthStore();
  const { posts, feedTab, setFeedTab, sortBy, setSortBy, isLoading } = useFeedStore();

  // Always start feed from 'For you' whenever entering the feed
  React.useEffect(() => {
    setFeedTab('for_you');
  }, [setFeedTab]);

  const filteredPosts = posts.filter((p) => {
    if (feedTab === 'following') {
      // "Following" = your own posts plus posts from authors you interact with.
      return user ? p.userId === user.id : false;
    }

    if (searchQuery && searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      const matchTitle = p.bookTitle?.toLowerCase().includes(q);
      const matchAuthor = p.bookAuthor?.toLowerCase().includes(q);
      const matchQuote = p.quoteText?.toLowerCase().includes(q);
      const matchTag = p.tag?.toLowerCase().includes(q);
      const matchCreator = p.authorName?.toLowerCase().includes(q);
      const matchRec = p.recommendationText?.toLowerCase().includes(q);
      return matchTitle || matchAuthor || matchQuote || matchTag || matchCreator || matchRec;
    }

    return true;
  });

  const sortedPosts = [...filteredPosts].sort((a, b) => {
    if (sortBy === 'top') {
      return b.upvotesCount - a.upvotesCount;
    }
    return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
  });

  const isRealUser = isAuthenticated && !isGuest && !!user?.fullName && user.fullName !== 'Guest Explorer';
  const userFirstName = isRealUser ? user.fullName.trim().split(' ')[0] : null;

  return (
    <div className="w-full max-w-2xl mx-auto space-y-4 sm:space-y-6">

      {/* Page header */}
      <div className="editorial-card p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2 mb-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-vibe-accent flex-shrink-0" />
            <p className="font-sans text-[10.5px] font-semibold tracking-[0.14em] uppercase text-vibe-ink-muted">
              Today&apos;s Reading Feed
            </p>
          </div>
          <h1 className="font-display text-[26px] sm:text-3xl font-normal tracking-tight text-vibe-ink leading-tight">
            A good day for a good book.
          </h1>
        </div>

        <button
          type="button"
          onClick={onOpenCreateModal}
          className="self-start sm:self-center flex-shrink-0 inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-vibe-accent hover:bg-vibe-accent-hover dark:bg-vibe-accent dark:hover:bg-vibe-accent-hover dark:text-[#064E3B] text-white text-xs font-semibold shadow-sm transition-colors cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5 text-amber-300 dark:text-[#064E3B]" strokeWidth={2.25} />
          <span>Share</span>
        </button>
      </div>

      {/* Share bar / write prompt harmonized with Explore Bento geometry */}
      <div
        className="editorial-card p-3.5 sm:p-4 flex items-center gap-3 hover:border-vibe-accent/35 transition-all group cursor-pointer"
        onClick={onOpenCreateModal}
      >
        <div className="flex-1 min-w-0 flex items-center gap-3 rounded-[16px] bg-[#F5F2EA] dark:bg-vibe-card-subtle px-3.5 py-2.5">
          <img
            src={getUserAvatar(user)}
            alt={isRealUser ? (user?.fullName ?? 'User avatar') : 'Liread avatar'}
            className="w-9 h-9 rounded-full object-cover flex-shrink-0 ring-1 ring-black/10 dark:ring-white/15"
          />
          <div className="flex-1 min-w-0">
            <p className="font-display text-[15px] sm:text-[16px] font-normal text-vibe-ink transition-colors truncate">
              {userFirstName ? (
                <>
                  What are you reading, <span className="italic text-vibe-accent">{userFirstName}</span>?
                </>
              ) : (
                'What are you reading today?'
              )}
            </p>
            <p className="text-[11px] sm:text-xs text-vibe-ink-muted mt-0.5 truncate">Share a passage, rating, or reflection</p>
          </div>
        </div>
        <button
          onClick={(e) => { e.stopPropagation(); onOpenCreateModal(); }}
          className="hidden sm:inline-flex flex-shrink-0 items-center gap-1.5 px-4 py-2.5 rounded-full bg-vibe-accent hover:bg-vibe-accent-hover dark:bg-vibe-accent dark:hover:bg-vibe-accent-hover dark:text-[#064E3B] text-white text-xs font-semibold transition-colors cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5 text-amber-300 dark:text-[#064E3B]" strokeWidth={2.25} />
          <span>New Note</span>
        </button>
      </div>

      {/* Feed navigation — Bento pill switcher & sort pill */}
      <div className="flex items-center justify-between gap-3">
        <div className="inline-flex items-center gap-1 p-1 rounded-full bg-vibe-card border border-black/[0.055] dark:border-white/[0.07] shadow-[0_2px_10px_-4px_rgba(24,26,28,0.06)]">
          <button
            onClick={() => setFeedTab('for_you')}
            className={`px-4 py-1.5 rounded-full text-[12.5px] font-semibold transition-all cursor-pointer ${
              feedTab === 'for_you'
                ? 'bg-vibe-accent text-white dark:bg-vibe-accent dark:text-[#064E3B] shadow-sm'
                : 'text-vibe-ink-muted hover:text-vibe-ink'
            }`}
          >
            For you
          </button>
          <button
            onClick={() => setFeedTab('following')}
            className={`px-4 py-1.5 rounded-full text-[12.5px] font-semibold transition-all cursor-pointer ${
              feedTab === 'following'
                ? 'bg-vibe-accent text-white dark:bg-vibe-accent dark:text-[#064E3B] shadow-sm'
                : 'text-vibe-ink-muted hover:text-vibe-ink'
            }`}
          >
            Mine
          </button>
        </div>

        {/* Sort toggle */}
        <button
          onClick={() => setSortBy(sortBy === 'latest' ? 'top' : 'latest')}
          className="bento-pill-pod flex items-center gap-1.5 px-4 py-2 rounded-full text-[12px] font-semibold text-vibe-ink-secondary hover:text-vibe-ink transition-colors cursor-pointer"
        >
          {sortBy === 'latest' ? (
            <><Clock className="w-3.5 h-3.5" strokeWidth={1.75} />Latest</>
          ) : (
            <><TrendingUp className="w-3.5 h-3.5" strokeWidth={1.75} />Top</>
          )}
        </button>
      </div>

      {/* Post stream with Staggered Cascading Entrance */}
      <div key={`${feedTab}-${sortBy}`} className="space-y-5 sm:space-y-6">
        {isLoading && posts.length === 0 && (
          <div className="editorial-card p-10 text-center text-sm text-vibe-ink-muted">Loading the feed…</div>
        )}

        {!isLoading && sortedPosts.length === 0 && (
          <div className="editorial-card p-12 text-center space-y-3 feed-card-stagger">
            <div className="w-12 h-12 rounded-[14px] bg-vibe-accent text-amber-300 dark:bg-vibe-accent dark:text-[#064E3B] flex items-center justify-center mx-auto shadow-sm">
              <BookOpen className="w-5 h-5" strokeWidth={1.9} />
            </div>
            <h3 className="font-display text-xl sm:text-2xl font-normal text-vibe-ink">
              {searchQuery.trim()
                ? `No results for "${searchQuery}"`
                : feedTab === 'following'
                ? 'Nothing posted yet'
                : 'The feed is quiet'}
            </h3>
            <p className="text-xs text-vibe-ink-muted leading-relaxed max-w-sm mx-auto">
              {searchQuery.trim()
                ? 'Try searching for another book title, author, or passage keyword.'
                : feedTab === 'following'
                ? 'Your own reading moments will appear here once you share one.'
                : isGuest
                ? 'No readers have shared yet. Be the first by creating an account.'
                : 'No one has shared a reading moment yet. Share the first passage from the book you are reading.'}
            </p>
            {isGuest && !searchQuery.trim() && (
              <p className="text-[11px] text-vibe-ink-muted">Signing in lets you publish to the community.</p>
            )}
          </div>
        )}

        {sortedPosts.map((post, index) => (
          <PostCard
            key={post.id}
            post={post}
            className="feed-card-stagger"
            style={{ animationDelay: `${Math.min(index * 65, 390)}ms` }}
            onSelectBookForTimer={onSelectBookForTimer}
            onViewBookDetails={onViewBookDetails}
            onViewUserProfile={onViewUserProfile}
          />
        ))}
      </div>

      {/* End of feed */}
      {sortedPosts.length > 0 && (
        <div className="py-10 text-center">
          <div className="inline-flex flex-col items-center gap-2">
            <div className="w-8 h-px bg-vibe-border" />
            <p className="text-xs text-vibe-ink-muted font-medium">
              You're all caught up — time for another chapter.
            </p>
            <div className="w-8 h-px bg-vibe-border" />
          </div>
        </div>
      )}

    </div>
  );
};
