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
    <div className="w-full max-w-2xl mx-auto space-y-5 sm:space-y-6">

      {/* Page header */}
      <div className="pt-2 sm:pt-4 pb-1 sm:pb-2">
        <p className="font-sans text-[10.5px] font-medium tracking-wider uppercase text-vibe-ink-muted/80 mb-1">
          Today's Reading Feed
        </p>
        <h1 className="font-display text-2xl sm:text-3xl font-normal tracking-tight text-vibe-ink leading-tight">
          A good day for a good book.
        </h1>
      </div>

      {/* Share bar / write prompt harmonized with warm card geometry */}
      <div
        className="rounded-[16px] bg-[#F7F5EE] dark:bg-vibe-card border border-black/[0.06] dark:border-vibe-border p-4 sm:p-5 flex items-center gap-3.5 hover:border-vibe-accent/35 transition-all group cursor-pointer shadow-[0_2px_10px_-4px_rgba(30,32,34,0.05)]"
        onClick={onOpenCreateModal}
      >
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
          <p className="text-[11px] sm:text-xs text-vibe-ink-muted mt-0.5 truncate">Share a passage, a rating, or a reflection...</p>
        </div>
        <button
          onClick={(e) => { e.stopPropagation(); onOpenCreateModal(); }}
          className="flex-shrink-0 flex items-center gap-1.5 px-4 py-2 rounded-full bg-vibe-accent hover:bg-vibe-accent-hover text-white text-xs font-medium tracking-wide transition-colors cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" strokeWidth={2} />
          <span>Share</span>
        </button>
      </div>

      {/* Feed navigation — editorial underline tabs */}
      <div className="flex items-center justify-between border-b border-vibe-border">
        <div className="flex items-center gap-6">
          <button
            onClick={() => setFeedTab('for_you')}
            className={`pb-2.5 -mb-px text-[13px] font-medium border-b-2 transition-colors cursor-pointer ${
              feedTab === 'for_you'
                ? 'border-vibe-accent text-vibe-ink'
                : 'border-transparent text-vibe-ink-muted hover:text-vibe-ink'
            }`}
          >
            For you
          </button>
          <button
            onClick={() => setFeedTab('following')}
            className={`pb-2.5 -mb-px text-[13px] font-medium border-b-2 transition-colors cursor-pointer ${
              feedTab === 'following'
                ? 'border-vibe-accent text-vibe-ink'
                : 'border-transparent text-vibe-ink-muted hover:text-vibe-ink'
            }`}
          >
            Mine
          </button>
        </div>

        {/* Sort toggle */}
        <button
          onClick={() => setSortBy(sortBy === 'latest' ? 'top' : 'latest')}
          className="mb-1.5 flex items-center gap-1.5 px-3.5 py-1 rounded-full text-[11.5px] font-medium text-vibe-ink-secondary hover:text-vibe-ink bg-[#F7F5EE] dark:bg-vibe-card hover:bg-vibe-card-subtle border border-black/[0.08] dark:border-vibe-border transition-colors cursor-pointer"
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
          <div className="py-12 text-center text-sm text-vibe-ink-muted">Loading the feed…</div>
        )}

        {!isLoading && sortedPosts.length === 0 && (
          <div className="editorial-card rounded-[4px] p-12 text-center space-y-3 feed-card-stagger">
            <div className="w-11 h-11 rounded-[3px] bg-vibe-accent-subtle text-vibe-accent flex items-center justify-center mx-auto">
              <BookOpen className="w-5 h-5" strokeWidth={1.75} />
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
