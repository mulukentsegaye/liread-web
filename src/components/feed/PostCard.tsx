import React, { useState, useRef, useEffect, useMemo } from 'react';
import {
  Heart,
  MessageCircle,
  Bookmark,
  MoreHorizontal,
  Star,
  BookOpen,
  Copy,
  Check,
  Timer,
  Share,
  Trash2,
  User,
  ChevronDown,
  Send,
  Loader2,
} from 'lucide-react';
import { Post } from '../../types';
import { useFeedStore } from '../../stores/feedStore';
import { useAuthStore } from '../../stores/authStore';
import { useNoticeStore, toast } from '../../stores/noticeStore';
import { bookshelfService } from '../../services/bookshelfService';
import { WEEKLY_BOOK_ROSTER } from '../../data/bookOfTheWeek';
import { AnimatedCounter } from '../ui/AnimatedCounter';
import { SmartBookCover } from '../landing/SmartBookCover';

interface PostCardProps {
  className?: string;
  style?: React.CSSProperties;
  post: Post;
  onSelectBookForTimer?: (title: string, author: string, cover?: string) => void;
  onViewBookDetails?: (title: string, author: string, cover?: string) => void;
  onViewUserProfile?: (userId: string) => void;
}

type ShelfStatus = 'want_to_read' | 'currently_reading' | 'finished';

const SHELF_LABELS: Record<ShelfStatus, string> = {
  want_to_read: 'Want to Read',
  currently_reading: 'Reading',
  finished: 'Finished',
};

export const PostCard: React.FC<PostCardProps> = ({
  post,
  className = '',
  style,
  onSelectBookForTimer,
  onViewBookDetails,
  onViewUserProfile,
}) => {
  const {
    toggleUpvote,
    toggleSave,
    deletePost,
    commentsByPostId,
    loadComments,
    addComment,
    deleteComment,
  } = useFeedStore();
  const { user, isGuest, refreshProfile, openAuthModal } = useAuthStore();

  const [isBouncing, setIsBouncing] = useState(false);
  const [showPlusOne, setShowPlusOne] = useState(false);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [hasCopied, setHasCopied] = useState(false);

  // Text expansion for long quotes/reviews ("...More")
  const [isTextExpanded, setIsTextExpanded] = useState(false);

  // Interactive Bookshelf Pill state ("Want to Read v")
  const [shelfStatus, setShelfStatus] = useState<ShelfStatus | null>(null);
  const [isShelfMenuOpen, setIsShelfMenuOpen] = useState(false);
  const [isUpdatingShelf, setIsUpdatingShelf] = useState(false);

  // Inline comment pill & thread state
  const [commentInput, setCommentInput] = useState('');
  const [isCommentsOpen, setIsCommentsOpen] = useState(false);
  const [isLoadingComments, setIsLoadingComments] = useState(false);
  const [isSubmittingComment, setIsSubmittingComment] = useState(false);

  const menuRef = useRef<HTMLDivElement>(null);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const shelfRef = useRef<HTMLDivElement>(null);
  const commentInputRef = useRef<HTMLInputElement>(null);

  const comments = commentsByPostId[post.id] || [];

  // Close menus on outside click or Escape key
  useEffect(() => {
    if (!isMenuOpen && !isShelfMenuOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (
        isMenuOpen &&
        menuRef.current &&
        !menuRef.current.contains(e.target as Node) &&
        menuButtonRef.current &&
        !menuButtonRef.current.contains(e.target as Node)
      ) {
        setIsMenuOpen(false);
      }
      if (isShelfMenuOpen && shelfRef.current && !shelfRef.current.contains(e.target as Node)) {
        setIsShelfMenuOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsMenuOpen(false);
        setIsShelfMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isMenuOpen, isShelfMenuOpen]);

  // Synchronize existing shelf status for this book from local cache
  useEffect(() => {
    if (!user?.id || isGuest || !post.bookTitle) {
      setShelfStatus(null);
      return;
    }
    const localItems = bookshelfService.getLocalBookshelf(user.id);
    const match = localItems.find(
      (b) => b.title.trim().toLowerCase() === post.bookTitle.trim().toLowerCase()
    );
    setShelfStatus(match ? match.status : null);
  }, [user?.id, isGuest, post.bookTitle]);

  const nestedBookBlurb = useMemo(() => {
    const cleanTitle = (post.bookTitle || '').trim().toLowerCase();
    const matchedRoster = WEEKLY_BOOK_ROSTER.find(
      (b) =>
        b.title.toLowerCase() === cleanTitle ||
        b.title.split(':')[0].trim().toLowerCase() === cleanTitle
    );
    if (matchedRoster?.description) {
      return matchedRoster.description;
    }
    if (post.quoteText && post.recommendationText) {
      return post.recommendationText;
    }
    return `Explore "${post.bookTitle}" details, open editions, and reader highlights on Liread.`;
  }, [post.bookTitle, post.quoteText, post.recommendationText]);

  const actionVerb = useMemo(() => {
    if (post.postType === 'finished_book') return 'finished reading';
    if (post.rating && !post.quoteText) return 'reviewed';
    if (post.quoteText) return 'shared a quote from';
    return 'reviewed';
  }, [post.postType, post.rating, post.quoteText]);

  const handleUpvote = (e: React.MouseEvent) => {
    e.stopPropagation();
    setIsBouncing(true);
    setTimeout(() => setIsBouncing(false), 480);

    if (!post.isUpvoted) {
      setShowPlusOne(true);
      setTimeout(() => setShowPlusOne(false), 700);
    }
    toggleUpvote(post.id, user?.id);
  };

  const handleCopy = (e: React.MouseEvent) => {
    e.stopPropagation();
    const citation = `"${post.quoteText || post.bookTitle}"\n— ${post.bookTitle} by ${post.bookAuthor}${
      post.pageNumber ? ` (p. ${post.pageNumber})` : ''
    }`;
    if (navigator?.clipboard?.writeText) {
      navigator.clipboard.writeText(citation);
      setHasCopied(true);
      setTimeout(() => setHasCopied(false), 2000);
      toast.success(`Copied passage from "${post.bookTitle}" to clipboard.`, 'Copied to Clipboard');
    } else {
      toast.info(citation, 'Passage');
    }
    setIsMenuOpen(false);
  };

  const handleStartTimer = (e: React.MouseEvent) => {
    e.stopPropagation();
    setIsMenuOpen(false);
    setIsShelfMenuOpen(false);
    if (onSelectBookForTimer) {
      onSelectBookForTimer(post.bookTitle, post.bookAuthor, post.coverImageUrl);
      toast.success(`Loaded "${post.bookTitle}" into your reading timer session.`, 'Timer Ready');
    }
  };

  const handleViewBookDetails = (e?: React.MouseEvent) => {
    e?.stopPropagation();
    setIsMenuOpen(false);
    if (onViewBookDetails) {
      onViewBookDetails(post.bookTitle, post.bookAuthor, post.coverImageUrl);
    }
  };

  const handleToggleBookmark = (e: React.MouseEvent) => {
    e.stopPropagation();
    setIsMenuOpen(false);
    toggleSave(post.id, user?.id);
  };

  const handleShare = async (e: React.MouseEvent) => {
    e.stopPropagation();
    setIsMenuOpen(false);
    const textToShare = `"${post.quoteText || post.bookTitle}" — ${post.bookTitle} by ${post.bookAuthor}`;
    if (navigator.share) {
      try {
        await navigator.share({
          title: `Passage from ${post.bookTitle}`,
          text: textToShare,
          url: window.location.href,
        });
        return;
      } catch {
        // User dismissed native share dialog
      }
    }
    if (navigator?.clipboard?.writeText) {
      navigator.clipboard.writeText(`${textToShare}\n${window.location.href}`);
      toast.success('Passage and app link copied to clipboard.', 'Share Ready');
    }
  };

  const isOwnPost = Boolean(
    user?.id && (user.id === post.userId || post.authorName === user.fullName)
  );

  const handleDeletePost = (e: React.MouseEvent) => {
    e.stopPropagation();
    setIsMenuOpen(false);
    useNoticeStore.getState().showAlertModal({
      type: 'warning',
      title: 'Delete this passage?',
      message: `Are you sure you want to remove your shared note for "${post.bookTitle}"? This cannot be undone.`,
      confirmLabel: 'Delete',
      cancelLabel: 'Keep',
      onConfirm: () => {
        deletePost(post.id, user?.id);
      },
    });
  };

  const handleSelectShelfStatus = async (status: ShelfStatus) => {
    setIsShelfMenuOpen(false);
    if (!user?.id || isGuest) {
      useNoticeStore.getState().showAlertModal({
        type: 'guest',
        title: 'Save to Your Bookshelf',
        message: `Sign in to add "${post.bookTitle}" to your bookshelf and sync reading progress across devices.`,
        confirmLabel: 'Sign in',
        cancelLabel: 'Keep Browsing',
        onConfirm: () => openAuthModal('signin'),
      });
      return;
    }

    setIsUpdatingShelf(true);
    const previous = shelfStatus;
    setShelfStatus(status);
    try {
      await bookshelfService.setBookStatus(user.id, {
        title: post.bookTitle,
        author: post.bookAuthor,
        coverImageUrl: post.coverImageUrl,
        status,
      });
      await refreshProfile();
      toast.success(`Saved "${post.bookTitle}" as ${SHELF_LABELS[status]}.`, 'Bookshelf Updated');
    } catch {
      setShelfStatus(previous);
      toast.error('Could not update your bookshelf right now.', 'Update Failed');
    } finally {
      setIsUpdatingShelf(false);
    }
  };

  const handleToggleComments = async (focusInput = false) => {
    const nextOpen = focusInput ? true : !isCommentsOpen;
    setIsCommentsOpen(nextOpen);
    if (nextOpen && comments.length === 0 && (post.commentsCount || 0) > 0) {
      setIsLoadingComments(true);
      await loadComments(post.id);
      setIsLoadingComments(false);
    }
    if (focusInput) {
      setTimeout(() => commentInputRef.current?.focus(), 60);
    }
  };

  const handleCommentFocus = async () => {
    if (!isCommentsOpen && (post.commentsCount || 0) > 0 && comments.length === 0) {
      setIsCommentsOpen(true);
      setIsLoadingComments(true);
      await loadComments(post.id);
      setIsLoadingComments(false);
    }
  };

  const handleSubmitComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentInput.trim() || isSubmittingComment) return;
    setIsSubmittingComment(true);
    const ok = await addComment(
      post.id,
      commentInput,
      user && !isGuest
        ? { id: user.id, fullName: user.fullName, avatarUrl: user.avatarUrl }
        : null
    );
    setIsSubmittingComment(false);
    if (ok) {
      setCommentInput('');
      setIsCommentsOpen(true);
    }
  };

  const quoteLen = post.quoteText?.trim().length || 0;
  const recLen = post.recommendationText?.trim().length || 0;
  const shouldTruncateQuote = quoteLen > 190;
  const shouldTruncateRec = !post.quoteText && recLen > 200;

  return (
    <article
      style={style}
      className={`editorial-card p-4 sm:p-6 relative transition-shadow duration-200 hover:shadow-[0_12px_28px_-12px_rgba(24,26,28,0.12)] ${
        isMenuOpen || isShelfMenuOpen ? 'z-40' : 'z-0'
      } ${className}`}
    >
      {/* Row 1: Uncrushed Author Header + Overflow Menu */}
      <div className="flex items-start justify-between gap-2.5">
        <div className="flex items-start gap-3 min-w-0 flex-1">
          <button
            type="button"
            onClick={(e) => {
              if (onViewUserProfile && post.userId) {
                e.stopPropagation();
                onViewUserProfile(post.userId);
              }
            }}
            className={`shrink-0 mt-0.5 rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-vibe-accent ${
              onViewUserProfile && post.userId ? 'cursor-pointer' : 'cursor-default'
            }`}
            title={onViewUserProfile && post.userId ? `View ${post.authorName}'s profile` : undefined}
          >
            <img
              src={post.authorAvatar}
              alt={post.authorName}
              className="w-9 h-9 rounded-full object-cover ring-1 ring-black/10 dark:ring-white/15"
            />
          </button>

          <div className="min-w-0 flex-1">
            {/* Top line: Name + Time */}
            <div className="flex items-center gap-1.5 flex-wrap">
              <button
                type="button"
                onClick={(e) => {
                  if (onViewUserProfile && post.userId) {
                    e.stopPropagation();
                    onViewUserProfile(post.userId);
                  }
                }}
                className={`text-[13.5px] sm:text-[14px] font-semibold text-vibe-ink hover:text-vibe-accent transition-colors truncate ${
                  onViewUserProfile && post.userId ? 'cursor-pointer' : 'cursor-default'
                }`}
              >
                {post.authorName}
              </button>
              <span className="text-vibe-ink-muted/60 text-xs">·</span>
              <span className="text-[11.5px] text-vibe-ink-muted whitespace-nowrap">
                {post.timeAgo}
              </span>
            </div>

            {/* Sub-line: Context & Metadata (uses full available width cleanly) */}
            <p className="text-[12px] sm:text-[12.5px] text-vibe-ink-muted leading-snug mt-0.5">
              <span>{actionVerb}</span>{' '}
              <button
                type="button"
                onClick={handleViewBookDetails}
                className="font-medium text-vibe-ink hover:text-vibe-accent transition-colors cursor-pointer text-left"
              >
                {post.bookTitle}
              </button>
            </p>

            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 mt-1 text-[11px] text-vibe-ink-muted">
              <span className="font-medium text-vibe-accent">{post.tag}</span>
              {post.pageNumber ? (
                <>
                  <span className="opacity-50">·</span>
                  <span className="font-sans tabular-nums">p. {post.pageNumber}</span>
                </>
              ) : null}
              {post.rating ? (
                <>
                  <span className="opacity-50">·</span>
                  <span
                    className="inline-flex items-center gap-0.5"
                    aria-label={`Rated ${post.rating} out of 5 stars`}
                    title={`${Number.isInteger(post.rating) ? `${post.rating}.0` : post.rating} / 5 stars`}
                  >
                    {Array.from({ length: 5 }).map((_, i) => (
                      <Star
                        key={i}
                        className={`w-3 h-3 ${
                          i < (post.rating || 0)
                            ? 'fill-amber-500 text-amber-500 dark:fill-amber-400 dark:text-amber-400'
                            : 'fill-black/[0.08] text-black/[0.08] dark:fill-white/10 dark:text-white/10'
                        }`}
                        strokeWidth={1.25}
                      />
                    ))}
                  </span>
                </>
              ) : null}
            </div>
          </div>
        </div>

        {/* Right: Clean Overflow Menu */}
        <div className="flex items-center shrink-0">

          <div className={`relative ${isMenuOpen ? 'z-50' : ''}`}>
            <button
              ref={menuButtonRef}
              type="button"
              aria-label="Passage options"
              aria-expanded={isMenuOpen}
              aria-haspopup="menu"
              onClick={(e) => {
                e.stopPropagation();
                setIsMenuOpen((prev) => !prev);
              }}
              className="w-7 h-7 flex items-center justify-center rounded-full text-vibe-ink-muted hover:text-vibe-ink hover:bg-black/5 dark:hover:bg-white/10 transition-colors cursor-pointer"
            >
              <MoreHorizontal className="w-4 h-4" strokeWidth={1.75} />
            </button>

            {isMenuOpen && (
              <div
                ref={menuRef}
                role="menu"
                aria-label="Passage options menu"
                onClick={(e) => e.stopPropagation()}
                className="absolute right-0 top-full mt-1.5 w-52 rounded-[18px] bg-vibe-card border border-black/[0.06] dark:border-white/[0.08] shadow-vibe-elevated p-1.5 z-50 animate-in fade-in zoom-in-95 duration-150 select-none text-left"
              >
                {onViewUserProfile && post.userId && (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setIsMenuOpen(false);
                      onViewUserProfile(post.userId);
                    }}
                    className="w-full px-3 py-2 text-xs font-medium rounded-[12px] hover:bg-[#F5F2EA] dark:hover:bg-vibe-card-subtle transition-colors flex items-center gap-2.5 text-vibe-ink cursor-pointer"
                  >
                    <User className="w-3.5 h-3.5 text-vibe-ink-muted" />
                    <span className="truncate">View Reader Profile</span>
                  </button>
                )}

                <button
                  type="button"
                  role="menuitem"
                  onClick={handleCopy}
                  className="w-full px-3 py-2 text-xs font-medium rounded-[12px] hover:bg-[#F5F2EA] dark:hover:bg-vibe-card-subtle transition-colors flex items-center gap-2.5 text-vibe-ink cursor-pointer"
                >
                  {hasCopied ? (
                    <Check className="w-3.5 h-3.5 text-vibe-accent" />
                  ) : (
                    <Copy className="w-3.5 h-3.5 text-vibe-ink-muted" />
                  )}
                  <span className="truncate">{hasCopied ? 'Copied!' : 'Copy Passage'}</span>
                </button>

                {onSelectBookForTimer && (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={handleStartTimer}
                    className="w-full px-3 py-2 text-xs font-medium rounded-[12px] hover:bg-[#F5F2EA] dark:hover:bg-vibe-card-subtle transition-colors flex items-center gap-2.5 text-vibe-ink cursor-pointer"
                  >
                    <Timer className="w-3.5 h-3.5 text-vibe-ink-muted" />
                    <span className="truncate">Read with Timer</span>
                  </button>
                )}

                {onViewBookDetails && (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={handleViewBookDetails}
                    className="w-full px-3 py-2 text-xs font-medium rounded-[12px] hover:bg-[#F5F2EA] dark:hover:bg-vibe-card-subtle transition-colors flex items-center gap-2.5 text-vibe-ink cursor-pointer"
                  >
                    <BookOpen className="w-3.5 h-3.5 text-vibe-ink-muted" />
                    <span className="truncate">View Book Details</span>
                  </button>
                )}

                <button
                  type="button"
                  role="menuitem"
                  onClick={handleToggleBookmark}
                  className="w-full px-3 py-2 text-xs font-medium rounded-[12px] hover:bg-[#F5F2EA] dark:hover:bg-vibe-card-subtle transition-colors flex items-center gap-2.5 text-vibe-ink cursor-pointer"
                >
                  <Bookmark
                    className={`w-3.5 h-3.5 ${
                      post.isSaved ? 'fill-vibe-accent text-vibe-accent' : 'text-vibe-ink-muted'
                    }`}
                  />
                  <span className="truncate">{post.isSaved ? 'Remove from Saved' : 'Save Passage'}</span>
                </button>

                {isOwnPost && (
                  <>
                    <div className="my-1 border-t border-black/[0.06] dark:border-white/[0.08]" />
                    <button
                      type="button"
                      role="menuitem"
                      onClick={handleDeletePost}
                      className="w-full px-3 py-2 text-xs font-medium rounded-[12px] hover:bg-rose-50 dark:hover:bg-rose-500/10 text-rose-600 dark:text-rose-400 transition-colors flex items-center gap-2.5 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span className="truncate">Delete Passage</span>
                    </button>
                  </>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Row 2: Full-width Passage Quote + Reflection with ...More toggle */}
      <div className="mt-3.5 space-y-2.5">
        {post.quoteText && post.quoteText.trim().length > 0 && (
          <div className="pl-3.5 border-l-2 border-vibe-accent/45">
            <blockquote className="font-display italic text-[15.5px] sm:text-[17.5px] text-vibe-ink leading-[1.6] break-words">
              “
              {shouldTruncateQuote && !isTextExpanded
                ? `${post.quoteText.trim().slice(0, 190).trim()}…`
                : post.quoteText.trim()}
              ”
              {shouldTruncateQuote && (
                <button
                  type="button"
                  onClick={() => setIsTextExpanded((v) => !v)}
                  className="ml-1.5 font-sans not-italic text-xs font-medium text-vibe-accent hover:underline cursor-pointer"
                >
                  {isTextExpanded ? 'Less' : '...More'}
                </button>
              )}
            </blockquote>
          </div>
        )}

        {post.recommendationText && post.recommendationText.trim().length > 0 && (
          <p className="text-[13.5px] sm:text-[14px] text-vibe-ink-secondary leading-[1.65] break-words">
            {shouldTruncateRec && !isTextExpanded
              ? `${post.recommendationText.trim().slice(0, 200).trim()}…`
              : post.recommendationText.trim()}
            {shouldTruncateRec && (
              <button
                type="button"
                onClick={() => setIsTextExpanded((v) => !v)}
                className="ml-1.5 text-xs font-medium text-vibe-accent hover:underline cursor-pointer"
              >
                {isTextExpanded ? 'Less' : '...More'}
              </button>
            )}
          </p>
        )}
      </div>

      {/* Row 3: Refined Book Reference Card */}
      <div className="mt-4 rounded-[18px] p-3 sm:p-3.5 bg-[#F5F2EA] dark:bg-vibe-card-subtle flex items-center sm:items-start gap-3.5">
        {/* Book Cover Thumbnail */}
        <button
          type="button"
          onClick={() => handleViewBookDetails()}
          title={`View "${post.bookTitle}" details`}
          className="w-14 sm:w-[76px] aspect-[2/3] shrink-0 rounded-[10px] overflow-hidden shadow-md hover:-translate-y-0.5 transition-transform duration-300 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-vibe-accent border border-black/[0.06] dark:border-white/10"
        >
          <SmartBookCover
            title={post.bookTitle}
            author={post.bookAuthor}
            src={post.coverImageUrl}
            alt={post.bookTitle}
            className="w-full h-full"
          />
        </button>

        {/* Book Meta + Shelf Action */}
        <div className="flex-1 min-w-0 space-y-1.5">
          <div>
            <button
              type="button"
              onClick={() => handleViewBookDetails()}
              className="text-left font-display text-[15.5px] sm:text-[17px] font-medium text-vibe-ink hover:text-vibe-accent transition-colors leading-snug line-clamp-2 cursor-pointer"
            >
              {post.bookTitle}
            </button>
            <p className="text-[11.5px] sm:text-xs text-vibe-ink-secondary mt-0.5 truncate">
              by {post.bookAuthor}
            </p>
          </div>

          {/* Interactive Shelf Status Pill */}
          <div className="relative pt-0.5 inline-block" ref={shelfRef}>
            <button
              type="button"
              disabled={isUpdatingShelf}
              onClick={(e) => {
                e.stopPropagation();
                setIsShelfMenuOpen((prev) => !prev);
              }}
              aria-expanded={isShelfMenuOpen}
              aria-haspopup="menu"
              className="inline-flex items-center gap-1.5 rounded-full bg-vibe-accent hover:bg-vibe-accent-hover dark:bg-vibe-accent dark:hover:bg-vibe-accent-hover dark:text-[#064E3B] text-white px-3.5 py-1.5 text-[11.5px] font-semibold shadow-2xs transition-colors cursor-pointer disabled:opacity-60"
            >
              {isUpdatingShelf ? (
                <Loader2 className="w-3 h-3 animate-spin" />
              ) : shelfStatus && shelfStatus !== 'want_to_read' ? (
                <Check className="w-3 h-3 text-amber-300 dark:text-[#064E3B]" />
              ) : null}
              <span>{shelfStatus ? SHELF_LABELS[shelfStatus] : 'Want to Read'}</span>
              <ChevronDown className="w-3.5 h-3.5 opacity-90" />
            </button>

            {isShelfMenuOpen && (
              <div
                role="menu"
                onClick={(e) => e.stopPropagation()}
                className="absolute left-0 top-full mt-1.5 w-48 rounded-[18px] bg-vibe-card border border-black/[0.06] dark:border-white/[0.08] shadow-vibe-elevated p-1.5 z-50 animate-in fade-in zoom-in-95 duration-150"
              >
                {(['want_to_read', 'currently_reading', 'finished'] as ShelfStatus[]).map(
                  (statusKey) => {
                    const active = shelfStatus === statusKey;
                    return (
                      <button
                        key={statusKey}
                        type="button"
                        role="menuitem"
                        onClick={() => handleSelectShelfStatus(statusKey)}
                        className="w-full px-3 py-2 text-left text-xs rounded-[12px] hover:bg-[#F5F2EA] dark:hover:bg-vibe-card-subtle transition-colors flex items-center justify-between text-vibe-ink cursor-pointer"
                      >
                        <span className={active ? 'font-semibold text-vibe-accent' : ''}>
                          {SHELF_LABELS[statusKey]}
                        </span>
                        {active && <Check className="w-3.5 h-3.5 text-vibe-accent" />}
                      </button>
                    );
                  }
                )}
                {onSelectBookForTimer && (
                  <>
                    <div className="my-1 border-t border-black/[0.06] dark:border-white/[0.08]" />
                    <button
                      type="button"
                      role="menuitem"
                      onClick={handleStartTimer}
                      className="w-full px-3 py-2 text-left text-xs rounded-[12px] hover:bg-[#F5F2EA] dark:hover:bg-vibe-card-subtle transition-colors flex items-center gap-2 text-vibe-accent font-semibold cursor-pointer"
                    >
                      <Timer className="w-3.5 h-3.5" />
                      <span>Start Reading Timer</span>
                    </button>
                  </>
                )}
              </div>
            )}
          </div>

          <p
            className={`text-[11.5px] sm:text-xs text-vibe-ink-muted leading-relaxed pt-0.5 ${
              post.quoteText || post.recommendationText ? 'hidden sm:line-clamp-2' : 'line-clamp-2'
            }`}
          >
            {nestedBookBlurb}
          </p>
        </div>
      </div>

      {/* Row 4: Clean 4-Icon Action Bar (Heart · Comment · Share · Bookmark) */}
      <div className="mt-3 pt-1 flex items-center justify-between px-1 sm:px-4 text-vibe-ink-muted">
        {/* Heart / Like */}
        <button
          type="button"
          onClick={handleUpvote}
          aria-label={`${post.upvotesCount || 0} likes`}
          className={`relative flex items-center gap-1.5 py-1.5 px-2.5 rounded-full text-xs transition-colors active:scale-95 cursor-pointer hover:bg-vibe-card-subtle/70 ${
            post.isUpvoted
              ? 'text-rose-500 dark:text-rose-400 font-semibold'
              : 'hover:text-vibe-ink'
          }`}
        >
          <span className={`inline-flex items-center ${isBouncing ? 'animate-spring-bounce' : ''}`}>
            <Heart
              className={`w-4 h-4 ${post.isUpvoted ? 'fill-current' : ''}`}
              strokeWidth={1.65}
            />
          </span>
          <span className="font-sans text-xs font-medium tabular-nums">
            <AnimatedCounter value={post.upvotesCount || 0} />
          </span>
          {showPlusOne && (
            <span className="absolute -top-3 left-2 text-[10px] font-bold text-rose-500 pointer-events-none animate-float-badge select-none">
              +1
            </span>
          )}
        </button>

        {/* Comment Toggle */}
        <button
          type="button"
          onClick={() => handleToggleComments(!isCommentsOpen)}
          aria-label={`${post.commentsCount || 0} comments`}
          aria-expanded={isCommentsOpen}
          className={`flex items-center gap-1.5 py-1.5 px-2.5 rounded-full text-xs transition-colors cursor-pointer hover:bg-vibe-card-subtle/70 ${
            isCommentsOpen ? 'text-vibe-accent font-semibold bg-vibe-accent-subtle/60' : 'hover:text-vibe-ink'
          }`}
        >
          <MessageCircle className="w-4 h-4" strokeWidth={1.65} />
          <span className="font-sans text-xs font-medium tabular-nums">{post.commentsCount || 0}</span>
        </button>

        {/* Share */}
        <button
          type="button"
          onClick={handleShare}
          aria-label="Share passage"
          title="Share passage"
          className="flex items-center gap-1.5 py-1.5 px-2.5 rounded-full text-xs hover:text-vibe-ink hover:bg-vibe-card-subtle/70 transition-colors cursor-pointer"
        >
          <Share className="w-4 h-4" strokeWidth={1.65} />
        </button>

        {/* Bookmark */}
        <button
          type="button"
          onClick={handleToggleBookmark}
          aria-label={post.isSaved ? 'Remove from saved' : 'Save passage'}
          title={
            (post.bookmarksCount ?? 0) > 0
              ? `Saved by ${post.bookmarksCount} reader${post.bookmarksCount === 1 ? '' : 's'}`
              : 'Save passage'
          }
          className={`flex items-center gap-1.5 py-1.5 px-2.5 rounded-full text-xs transition-colors cursor-pointer hover:bg-vibe-card-subtle/70 ${
            post.isSaved ? 'text-vibe-accent font-semibold' : 'hover:text-vibe-ink'
          }`}
        >
          <Bookmark
            className={`w-4 h-4 ${post.isSaved ? 'fill-current' : ''}`}
            strokeWidth={1.65}
          />
          {(post.bookmarksCount ?? 0) > 0 && (
            <span className="font-sans text-xs font-medium tabular-nums">{post.bookmarksCount}</span>
          )}
        </button>
      </div>

      {/* Expandable Inline Comments Thread & Composer (shown on tap, keeps feed serene) */}
      {isCommentsOpen && (
        <div className="mt-3 pt-3 border-t border-vibe-border/60 space-y-3 animate-in fade-in duration-150">
          {isLoadingComments ? (
            <div className="flex items-center gap-2 text-xs text-vibe-ink-muted py-1">
              <Loader2 className="w-3.5 h-3.5 animate-spin text-vibe-accent" />
              <span>Loading discussion…</span>
            </div>
          ) : comments.length === 0 ? (
            <p className="text-xs text-vibe-ink-muted italic">
              No comments yet. Share the first reflection below.
            </p>
          ) : (
            <div className="space-y-2.5 max-h-56 overflow-y-auto pr-1">
              {comments.map((comment) => {
                const isOwnComment = user?.id && user.id === comment.userId;
                return (
                  <div key={comment.id} className="flex items-start gap-2.5 text-xs group/comment">
                    <img
                      src={comment.authorAvatar}
                      alt={comment.authorName}
                      className="w-6 h-6 rounded-full object-cover shrink-0 mt-0.5 ring-1 ring-black/10 dark:ring-white/10"
                    />
                    <div className="flex-1 min-w-0 rounded-[14px] bg-[#F5F2EA] dark:bg-vibe-card-subtle px-3.5 py-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-vibe-ink truncate">
                          {comment.authorName}
                        </span>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="text-[10.5px] text-vibe-ink-muted">
                            {comment.timeAgo}
                          </span>
                          {isOwnComment && (
                            <button
                              type="button"
                              onClick={() => deleteComment(post.id, comment.id, user?.id)}
                              aria-label="Delete comment"
                              className="opacity-70 hover:opacity-100 text-rose-500 transition-opacity cursor-pointer"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                      </div>
                      <p className="text-vibe-ink-secondary mt-0.5 leading-relaxed break-words">
                        {comment.commentText}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Pill Comment Input */}
          <form onSubmit={handleSubmitComment}>
            <div className="flex items-center rounded-full border border-black/[0.06] dark:border-white/[0.08] bg-[#F5F2EA] dark:bg-vibe-card-subtle px-4 py-1.5 focus-within:border-vibe-ink-muted/40 focus-within:bg-vibe-card transition-colors">
              <input
                ref={commentInputRef}
                type="text"
                value={commentInput}
                onFocus={handleCommentFocus}
                onChange={(e) => setCommentInput(e.target.value)}
                placeholder="Write a reply…"
                className="w-full bg-transparent text-xs text-vibe-ink placeholder:text-vibe-ink-muted focus:outline-none py-1"
              />
              {commentInput.trim().length > 0 && (
                <button
                  type="submit"
                  disabled={isSubmittingComment}
                  aria-label="Post comment"
                  className="ml-2 shrink-0 inline-flex items-center gap-1 rounded-full bg-vibe-accent hover:bg-vibe-accent-hover dark:bg-vibe-accent dark:hover:bg-vibe-accent-hover dark:text-[#064E3B] text-white px-3.5 py-1.5 text-[11px] font-semibold transition-colors cursor-pointer disabled:opacity-60"
                >
                  {isSubmittingComment ? (
                    <Loader2 className="w-3 h-3 animate-spin" />
                  ) : (
                    <Send className="w-3 h-3" />
                  )}
                  <span>Post</span>
                </button>
              )}
            </div>
          </form>
        </div>
      )}
    </article>
  );
};
