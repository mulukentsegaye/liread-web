import React, { useState, useEffect } from 'react';
import { 
  ArrowLeft,
  Camera, 
  Trash2, 
  Edit3, 
  MapPin, 
  Users, 
  Flame, 
  BookOpen, 
  Clock, 
  Settings, 
  Sun, 
  Moon, 
  LogOut, 
  CheckCircle2, 
  AlertCircle, 
  User, 
  UserPlus,
  UserCheck,
  LogIn,
  Bookmark,
  Lock,
  Star,
  Quote,
  Loader2
} from 'lucide-react';
import { Post, UserProfile } from '../../types';
import { useAuthStore } from '../../stores/authStore';
import { useNoticeStore, toast } from '../../stores/noticeStore';
import { useTheme } from '../../context/ThemeContext';
import { getUserAvatar, isCustomAvatar } from '../../utils/avatar';
import { authService } from '../../services/authService';
import { followService } from '../../services/followService';
import { bookshelfService, BookshelfItem } from '../../services/bookshelfService';
import { postsService } from '../../services/postsService';
import { PostCard } from '../feed/PostCard';
import { GalleryBookCard } from '../ui/EditorialElements';
import { FEATURE_FLAGS } from '../../utils/featureFlags';

interface ProfileViewProps {
  viewingUserId?: string | null;
  onViewUserProfile?: (userId: string) => void;
  onBack?: () => void;
  onSignedOut?: () => void;
  onStartTimer?: (book: { title: string; author: string; coverImageUrl?: string }) => void;
  onAdjustGoal?: () => void;
  onOpenAuthModal?: (tab: 'signin' | 'signup') => void;
  onViewBookDetails?: (title: string, author: string, cover?: string) => void;
}

const AVAILABLE_GENRES = [
  'Technology & Coding',
  'Science & Nature',
  'Business & Finance',
  'Psychology',
  'Self-Improvement',
  'Habits & Focus',
  'Philosophy',
  'History & Society',
  'Biography & Memoir',
  'Classic Lit',
  'Fiction & Novels',
  'Science Fiction',
  'Fantasy',
  'Design & Art',
  'Health & Wellness',
  'Mystery & Thriller',
  'Essays & Ideas',
  'Poetry',
  'Mindfulness',
];

export const ProfileView: React.FC<ProfileViewProps> = ({ 
  viewingUserId,
  onViewUserProfile,
  onBack, 
  onSignedOut,
  onStartTimer,
  onAdjustGoal,
  onOpenAuthModal,
  onViewBookDetails
}) => {
  const { 
    user, 
    isAuthenticated, 
    isGuest,
    signOut, 
    updateUser 
  } = useAuthStore();
  const { isDark, toggleTheme } = useTheme();

  // Determine whether we are viewing someone else or our own profile
  const isViewingOther =
    FEATURE_FLAGS.ENABLE_SOCIAL_PROFILE_UI &&
    Boolean(viewingUserId && viewingUserId !== user?.id);

  // States for viewing another user's profile
  const [targetUser, setTargetUser] = useState<UserProfile | null>(null);
  const [isFollowing, setIsFollowing] = useState(false);
  const [followLoading, setFollowLoading] = useState(false);
  const [targetFollowersCount, setTargetFollowersCount] = useState(0);
  const [targetFollowingCount, setTargetFollowingCount] = useState(0);
  const [targetPosts, setTargetPosts] = useState<Post[]>([]);
  const [targetBooks, setTargetBooks] = useState<BookshelfItem[]>([]);
  const [isLoadingTarget, setIsLoadingTarget] = useState(false);
  const [otherActiveTab, setOtherActiveTab] = useState<'quotes' | 'shelf'>('quotes');

  // Own profile view switcher: 'profile' vs 'settings'
  const [accountView, setAccountView] = useState<'profile' | 'settings'>('profile');
  const [isInlineEditingBio, setIsInlineEditingBio] = useState(false);

  // Own profile editable form states
  const [editFullName, setEditFullName] = useState('');
  const [editUsername, setEditUsername] = useState('');
  const [editBio, setEditBio] = useState('');
  const [editLocation, setEditLocation] = useState('');
  const [editBookTitle, setEditBookTitle] = useState('');
  const [editBookAuthor, setEditBookAuthor] = useState('');
  const [editBookProgress, setEditBookProgress] = useState<number>(0);
  const [editDailyGoal, setEditDailyGoal] = useState<number>(30);
  const [selectedGenres, setSelectedGenres] = useState<string[]>([]);
  const [isPrivateProfile, setIsPrivateProfile] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const [statusMessage, setStatusMessage] = useState<{ type: 'success' | 'error' | 'info'; text: string } | null>(null);

  // Load target user profile when viewing someone else
  useEffect(() => {
    if (!isViewingOther || !viewingUserId) {
      setTargetUser(null);
      return;
    }

    let mounted = true;
    setIsLoadingTarget(true);

    Promise.all([
      authService.getUserProfile(viewingUserId),
      followService.isFollowing(user?.id, viewingUserId),
      followService.getFollowCounts(viewingUserId),
      bookshelfService.getBookshelf(viewingUserId),
      postsService.getUserPosts(viewingUserId, user?.id),
    ])
      .then(([profile, followingStatus, counts, books, posts]) => {
        if (!mounted) return;
        setTargetUser(profile);
        setIsFollowing(followingStatus);
        setTargetFollowersCount(counts.followersCount);
        setTargetFollowingCount(counts.followingCount);
        setTargetBooks(books);
        setTargetPosts(posts);
      })
      .catch((err) => {
        console.warn('Failed to load profile for user', viewingUserId, err);
      })
      .finally(() => {
        if (mounted) setIsLoadingTarget(false);
      });

    return () => {
      mounted = false;
    };
  }, [viewingUserId, isViewingOther, user?.id]);

  // Initialize own editable fields whenever user profile loads
  useEffect(() => {
    if (user && !isViewingOther) {
      setEditFullName(user.fullName || '');
      setEditUsername(user.username || '');
      setEditBio(user.bio || user.subtitle || '');
      setEditLocation(user.location || '');
      setEditBookTitle(user.currentlyReadingBook || '');
      setEditBookAuthor(user.currentlyReadingAuthor || '');
      setEditBookProgress(user.currentlyReadingProgress ?? 0);
      setEditDailyGoal(user.dailyGoalMinutes || 30);
      setSelectedGenres(user.favoriteGenres && user.favoriteGenres.length > 0 
        ? user.favoriteGenres 
        : []
      );
      setIsPrivateProfile(user.isPrivate === true);
    }
  }, [user, isViewingOther]);

  // Handle follow / unfollow another reader
  const handleToggleFollow = async () => {
    if (!user || isGuest) {
      if (onOpenAuthModal) {
        onOpenAuthModal('signup');
      }
      toast.info('Sign in to follow other readers and see their updates in your feed.', 'Sign In Required');
      return;
    }
    if (!viewingUserId || followLoading) return;

    setFollowLoading(true);
    const willFollow = !isFollowing;

    // Optimistic UI update
    setIsFollowing(willFollow);
    setTargetFollowersCount((prev) => Math.max(0, prev + (willFollow ? 1 : -1)));

    try {
      if (willFollow) {
        await followService.follow(user.id, viewingUserId);
        toast.success(`You are now following @${targetUser?.username || 'reader'}.`, 'Following');
      } else {
        await followService.unfollow(user.id, viewingUserId);
        toast.info(`Unfollowed @${targetUser?.username || 'reader'}.`, 'Unfollowed');
      }
    } catch (err: any) {
      // Revert optimistic state
      setIsFollowing(!willFollow);
      setTargetFollowersCount((prev) => Math.max(0, prev + (willFollow ? -1 : 1)));
      toast.error('Could not update follow status. Please try again.', 'Error');
    } finally {
      setFollowLoading(false);
    }
  };

  const handleAvatarFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setStatusMessage({ type: 'error', text: 'Please select an image file (PNG, JPG, WebP).' });
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setStatusMessage({ type: 'error', text: 'Please choose an image under 5MB.' });
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      const rawDataUrl = event.target?.result as string;
      if (!rawDataUrl) return;

      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const size = 256;
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        const minDim = Math.min(img.width, img.height);
        const startX = (img.width - minDim) / 2;
        const startY = (img.height - minDim) / 2;

        ctx.drawImage(img, startX, startY, minDim, minDim, 0, 0, size, size);
        const optimizedDataUrl = canvas.toDataURL('image/jpeg', 0.88);

        updateUser({ avatarUrl: optimizedDataUrl });
        setStatusMessage({ type: 'success', text: 'Profile photo updated successfully!' });
        toast.success('Your new profile avatar is live.', 'Photo Updated');
      };
      img.src = rawDataUrl;
    };
    reader.readAsDataURL(file);
  };

  const handleRemoveAvatar = () => {
    updateUser({ avatarUrl: '' });
    setStatusMessage({ type: 'info', text: 'Profile photo removed. Showing your personalized initial icon.' });
    toast.info('Reverted to dynamic personalized monogram avatar.', 'Avatar Reset');
  };

  const handleToggleGenre = (genre: string) => {
    const next = selectedGenres.includes(genre)
      ? selectedGenres.filter((g) => g !== genre)
      : [...selectedGenres, genre];
    setSelectedGenres(next);
    updateUser({ favoriteGenres: next });
  };

  const handleSaveProfileChanges = async () => {
    if (!user) return;

    const cleanFullName = editFullName.trim();
    const cleanUsername = editUsername.trim().toLowerCase().replace(/^@/, '');

    if (!cleanFullName) {
      toast.error('Display name cannot be empty.', 'Name Required');
      setStatusMessage({ type: 'error', text: 'Display name cannot be empty.' });
      return;
    }

    if (!cleanUsername) {
      toast.error('Username cannot be empty.', 'Username Required');
      setStatusMessage({ type: 'error', text: 'Username cannot be empty.' });
      return;
    }

    if (!/^[a-zA-Z0-9_.-]+$/.test(cleanUsername)) {
      toast.error('Username can only contain letters, numbers, underscores, and dashes.', 'Invalid Username');
      setStatusMessage({ type: 'error', text: 'Username can only contain letters, numbers, underscores, and dashes.' });
      return;
    }

    setIsSaving(true);
    try {
      await updateUser({
        fullName: cleanFullName,
        username: cleanUsername,
        bio: editBio.trim(),
        subtitle: editBio.trim(),
        location: editLocation.trim(),
        currentlyReadingBook: editBookTitle.trim(),
        currentlyReadingAuthor: editBookAuthor.trim(),
        currentlyReadingProgress: editBookProgress,
        dailyGoalMinutes: editDailyGoal,
        favoriteGenres: selectedGenres,
        isPrivate: isPrivateProfile,
      });
      setIsInlineEditingBio(false);
      setStatusMessage({ type: 'success', text: `Profile updated! Name: ${cleanFullName}, Username: @${cleanUsername}` });
      toast.success('Your name and username have been successfully updated and synced.', 'Profile Saved');
    } catch (err: any) {
      const errMsg = err?.message || 'Failed to update profile.';
      if (err?.code === '23505' || errMsg.includes('unique') || errMsg.includes('duplicate')) {
        toast.error(`The username "@${cleanUsername}" is already taken by another reader.`, 'Username Taken');
        setStatusMessage({ type: 'error', text: `Username "@${cleanUsername}" is already taken by another reader.` });
      } else {
        toast.error(errMsg, 'Update Failed');
        setStatusMessage({ type: 'error', text: errMsg });
      }
    } finally {
      setIsSaving(false);
    }
  };

  const handleSignOut = async () => {
    try {
      await signOut();
      if (onSignedOut) {
        onSignedOut();
      } else if (onBack) {
        onBack();
      }
    } catch {
      setStatusMessage({ type: 'error', text: 'Failed to sign out. Please try again.' });
    }
  };

  // ==============================================================================
  // VIEW 1: VISITING ANOTHER READER'S PUBLIC OR PRIVATE PROFILE
  // ==============================================================================
  if (isViewingOther) {
    if (isLoadingTarget) {
      return (
        <div className="w-full max-w-4xl mx-auto py-20 text-center space-y-3 animate-in fade-in">
          <Loader2 className="w-7 h-7 mx-auto animate-spin text-vibe-accent" />
          <p className="text-xs text-vibe-ink-muted font-medium">Loading reader profile...</p>
        </div>
      );
    }

    if (!targetUser) {
      return (
        <div className="w-full max-w-4xl mx-auto space-y-5 pb-12 animate-in fade-in">
          <div>
            {onBack && (
              <button
                onClick={onBack}
                type="button"
                className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bento-pill-pod text-xs font-medium text-vibe-ink-secondary hover:text-vibe-ink transition-colors cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back</span>
              </button>
            )}
          </div>
          <div className="editorial-card p-12 text-center space-y-3">
            <div className="w-12 h-12 rounded-[14px] bg-[#F5F2EA] dark:bg-vibe-card-subtle flex items-center justify-center mx-auto">
              <User className="w-6 h-6 text-vibe-ink-muted" />
            </div>
            <h3 className="font-display text-xl font-normal text-vibe-ink">Reader Profile Not Found</h3>
            <p className="text-xs text-vibe-ink-muted">This user profile may have been removed or is unavailable.</p>
          </div>
        </div>
      );
    }

    const isPrivate = targetUser.isPrivate === true;

    return (
      <div className="w-full max-w-4xl mx-auto space-y-5 pb-12 animate-in fade-in duration-200">
        
        {/* Top Back Pill & Action Header */}
        <div className="flex items-center justify-between gap-3">
          {onBack ? (
            <button
              onClick={onBack}
              type="button"
              className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bento-pill-pod text-xs font-medium text-vibe-ink-secondary hover:text-vibe-ink transition-colors group cursor-pointer"
              aria-label="Back"
            >
              <ArrowLeft className="w-3.5 h-3.5 group-hover:-translate-x-0.5 transition-transform" />
              <span>Back</span>
            </button>
          ) : <div />}

          {/* Follow / Unfollow Action Button */}
          <button
            type="button"
            onClick={handleToggleFollow}
            disabled={followLoading}
            className={`inline-flex items-center gap-2 px-5 py-2 rounded-full text-xs font-medium transition-colors cursor-pointer ${
              isFollowing
                ? 'bento-pill-pod text-vibe-ink hover:text-rose-500 hover:bg-rose-500/10'
                : 'bg-vibe-accent hover:bg-vibe-accent-hover dark:bg-vibe-accent dark:text-[#064E3B] text-white'
            }`}
          >
            {followLoading ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : isFollowing ? (
              <>
                <UserCheck className="w-3.5 h-3.5 text-vibe-accent" />
                <span>Following</span>
              </>
            ) : (
              <>
                <UserPlus className="w-3.5 h-3.5" />
                <span>Follow</span>
              </>
            )}
          </button>
        </div>

        {/* Reader Profile Bento Identity Card */}
        <div className="editorial-card p-5 sm:p-7 space-y-5">
          {/* Subtle Top Meta Row */}
          <div className="flex items-center justify-between gap-2 pb-3.5 border-b border-vibe-border/60 text-[11px] text-vibe-ink-muted">
            <span className="px-3 py-1 rounded-full text-[11px] font-semibold bg-vibe-accent-subtle text-vibe-accent">
              {targetUser.rankTier || 'Reader'}
            </span>
            <span>{targetUser.joinedDate || 'Member since 2026'}</span>
          </div>

          {/* Avatar, Name & Follow Counts */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-4 min-w-0">
              <img
                src={getUserAvatar(targetUser)}
                alt={targetUser.fullName}
                className="w-16 h-16 sm:w-20 sm:h-20 rounded-[18px] object-cover ring-1 ring-black/[0.06] dark:ring-white/10 flex-shrink-0 bg-[#F5F2EA]"
              />

              <div className="min-w-0 flex-1 space-y-0.5">
                <h1 className="font-display text-2xl sm:text-[28px] font-normal text-vibe-ink leading-snug truncate">
                  {targetUser.fullName}
                </h1>
                <p className="text-xs sm:text-sm text-vibe-ink-muted truncate">
                  @{targetUser.username} · {isPrivate ? 'Private Profile' : 'Public Reader'}
                </p>
                {targetUser.location && (
                  <p className="text-xs text-vibe-ink-secondary flex items-center gap-1 pt-0.5 truncate">
                    <MapPin className="w-3.5 h-3.5 text-vibe-ink-muted shrink-0" />
                    <span className="truncate">{targetUser.location}</span>
                  </p>
                )}
              </div>
            </div>

            {/* Follower & Following Counts */}
            <div className="flex items-center gap-5 bg-[#F5F2EA] dark:bg-vibe-card-subtle px-5 py-3 rounded-[16px] text-xs self-start sm:self-auto">
              <div className="flex items-baseline gap-1.5">
                <span className="font-sans font-semibold text-base text-vibe-ink tabular-nums">
                  {targetFollowersCount}
                </span>
                <span className="text-[11px] text-vibe-ink-muted">
                  {targetFollowersCount === 1 ? 'Follower' : 'Followers'}
                </span>
              </div>
              <div className="w-px h-4 bg-vibe-border" />
              <div className="flex items-baseline gap-1.5">
                <span className="font-sans font-semibold text-base text-vibe-ink tabular-nums">
                  {targetFollowingCount}
                </span>
                <span className="text-[11px] text-vibe-ink-muted">Following</span>
              </div>
            </div>
          </div>

          {/* Bio Section */}
          {(targetUser.bio || targetUser.subtitle) && (
            <div className="rounded-[16px] bg-[#F5F2EA] dark:bg-vibe-card-subtle p-4">
              <p className="text-sm text-vibe-ink-secondary leading-relaxed font-display italic">
                “{targetUser.bio || targetUser.subtitle}”
              </p>
            </div>
          )}
        </div>

        {/* CASE A: PROFILE IS PRIVATE */}
        {isPrivate ? (
          <div className="editorial-card p-8 sm:p-12 text-center space-y-4">
            <div className="w-12 h-12 mx-auto rounded-[14px] bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center">
              <Lock className="w-6 h-6" />
            </div>
            <div className="max-w-md mx-auto space-y-1.5">
              <h3 className="font-display text-xl font-normal text-vibe-ink">
                This Reader's Profile is Private
              </h3>
              <p className="text-xs sm:text-sm text-vibe-ink-muted leading-relaxed">
                @{targetUser.username} keeps their bookshelf, reading activity, and statistics private. Follow them to connect in the community.
              </p>
            </div>
          </div>
        ) : (
          /* CASE B: PROFILE IS PUBLIC (DEFAULT) */
          <div className="space-y-5">

            {/* Reader Habit Progress Strip */}
            <div className="grid grid-cols-3 gap-3 sm:gap-5">
              {(() => {
                const shelfCount = targetUser.bookshelfCount ?? targetBooks.length;
                const streakCount = targetUser.currentStreak ?? 0;
                const minsCount = targetUser.totalMinutesRead ?? 0;
                return (
                  <>
                    <div className="editorial-card p-4 sm:p-5 text-center">
                      <div className="flex items-center justify-center gap-1.5 text-vibe-accent mb-1.5">
                        <BookOpen className="w-3.5 h-3.5" />
                        <span className="text-[10.5px] font-sans font-medium uppercase tracking-wider">Shelf</span>
                      </div>
                      <span className="font-sans text-2xl sm:text-3xl font-semibold text-vibe-ink tabular-nums">
                        {shelfCount}
                      </span>
                      <span className="block text-[11px] text-vibe-ink-muted mt-0.5">
                        {shelfCount === 1 ? 'book' : 'books'}
                      </span>
                    </div>

                    <div className="editorial-card p-4 sm:p-5 text-center">
                      <div className="flex items-center justify-center gap-1.5 text-amber-500 mb-1.5">
                        <Flame className="w-3.5 h-3.5 fill-current" />
                        <span className="text-[10.5px] font-sans font-medium uppercase tracking-wider">Streak</span>
                      </div>
                      <span className="font-sans text-2xl sm:text-3xl font-semibold text-vibe-ink tabular-nums">
                        {streakCount}
                      </span>
                      <span className="block text-[11px] text-vibe-ink-muted mt-0.5">
                        {streakCount === 1 ? 'day' : 'days'}
                      </span>
                    </div>

                    <div className="editorial-card p-4 sm:p-5 text-center">
                      <div className="flex items-center justify-center gap-1.5 text-vibe-accent mb-1.5">
                        <Clock className="w-3.5 h-3.5" />
                        <span className="text-[10.5px] font-sans font-medium uppercase tracking-wider">Focus</span>
                      </div>
                      <span className="font-sans text-2xl sm:text-3xl font-semibold text-vibe-ink tabular-nums">
                        {minsCount}
                      </span>
                      <span className="block text-[11px] text-vibe-ink-muted mt-0.5">
                        {minsCount === 1 ? 'min' : 'mins'}
                      </span>
                    </div>
                  </>
                );
              })()}
            </div>

            {/* Currently Reading Book (If public & set) */}
            {targetUser.currentlyReadingBook && (
              <div className="editorial-card p-5 sm:p-6 space-y-3">
                <div className="flex items-center justify-between text-xs text-vibe-ink">
                  <div className="flex items-center gap-2 text-vibe-accent">
                    <BookOpen className="w-4 h-4" />
                    <span className="font-display text-lg font-normal text-vibe-ink">Currently Reading</span>
                  </div>
                  {typeof targetUser.currentlyReadingProgress === 'number' && targetUser.currentlyReadingProgress > 0 && (
                    <span className="font-sans tabular-nums text-xs font-semibold text-vibe-accent">
                      {targetUser.currentlyReadingProgress}% Complete
                    </span>
                  )}
                </div>

                <div className="rounded-[18px] bg-[#F5F2EA] dark:bg-vibe-card-subtle p-4 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs sm:text-sm">
                    <div className="min-w-0 pr-2">
                      <h4 className="font-display text-lg font-normal text-vibe-ink truncate">{targetUser.currentlyReadingBook}</h4>
                      {targetUser.currentlyReadingAuthor && (
                        <p className="text-xs text-vibe-ink-muted truncate mt-0.5">{targetUser.currentlyReadingAuthor}</p>
                      )}
                    </div>
                    {onViewBookDetails && (
                      <button
                        type="button"
                        onClick={() => onViewBookDetails(targetUser.currentlyReadingBook!, targetUser.currentlyReadingAuthor || '')}
                        className="px-4 py-1.5 rounded-full text-xs font-medium bg-vibe-accent hover:bg-vibe-accent-hover dark:bg-vibe-accent dark:text-[#064E3B] text-white transition-colors shrink-0 cursor-pointer"
                      >
                        View Book
                      </button>
                    )}
                  </div>

                  {typeof targetUser.currentlyReadingProgress === 'number' && targetUser.currentlyReadingProgress > 0 && (
                    <div className="w-full h-2 rounded-full bg-vibe-card overflow-hidden">
                      <div 
                        className="h-full bg-vibe-accent dark:bg-vibe-accent rounded-full transition-all duration-500"
                        style={{ width: `${Math.min(100, targetUser.currentlyReadingProgress)}%` }}
                      />
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Favorite Genres Chips (If set) */}
            {targetUser.favoriteGenres && targetUser.favoriteGenres.length > 0 && (
              <div className="editorial-card p-5 sm:p-6 space-y-3">
                <h4 className="font-display text-lg font-normal text-vibe-ink">Favorite Genres & Topics</h4>
                <div className="flex flex-wrap gap-2">
                  {targetUser.favoriteGenres.map((genre) => (
                    <span
                      key={genre}
                      className="px-3 py-1 rounded-full text-xs font-medium bg-[#F5F2EA] dark:bg-vibe-card-subtle text-vibe-ink-secondary"
                    >
                      {genre}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Sub-tabs: Shared Passages vs Bookshelf */}
            <div className="space-y-4">
              <div className="inline-flex items-center gap-1 p-1 rounded-full bento-pill-pod">
                <button
                  type="button"
                  onClick={() => setOtherActiveTab('quotes')}
                  className={`px-4 py-1.5 rounded-full text-xs sm:text-[13px] font-medium transition-all cursor-pointer ${
                    otherActiveTab === 'quotes'
                      ? 'bg-vibe-accent text-white dark:bg-vibe-accent dark:text-[#064E3B] shadow-2xs'
                      : 'text-vibe-ink-muted hover:text-vibe-ink'
                  }`}
                >
                  Shared Quotes ({targetPosts.length})
                </button>

                <button
                  type="button"
                  onClick={() => setOtherActiveTab('shelf')}
                  className={`px-4 py-1.5 rounded-full text-xs sm:text-[13px] font-medium transition-all cursor-pointer ${
                    otherActiveTab === 'shelf'
                      ? 'bg-vibe-accent text-white dark:bg-vibe-accent dark:text-[#064E3B] shadow-2xs'
                      : 'text-vibe-ink-muted hover:text-vibe-ink'
                  }`}
                >
                  Bookshelf ({targetBooks.length})
                </button>
              </div>

              {/* TAB 1: Shared Quotes */}
              {otherActiveTab === 'quotes' && (
                <div className="space-y-4">
                  {targetPosts.length === 0 ? (
                    <div className="editorial-card p-8 text-center text-xs text-vibe-ink-muted">
                      @{targetUser.username} has not shared any reading quotes or reflections yet.
                    </div>
                  ) : (
                    targetPosts.map((post) => (
                      <PostCard
                        key={post.id}
                        post={post}
                        onSelectBookForTimer={(title, author, cover) =>
                          onStartTimer?.({ title, author, coverImageUrl: cover })
                        }
                        onViewBookDetails={onViewBookDetails}
                        onViewUserProfile={onViewUserProfile}
                      />
                    ))
                  )}
                </div>
              )}

              {/* TAB 2: Bookshelf */}
              {otherActiveTab === 'shelf' && (
                <div className="space-y-4">
                  {targetBooks.length === 0 ? (
                    <div className="editorial-card p-8 text-center text-xs text-vibe-ink-muted">
                      No books currently on this bookshelf.
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4 sm:gap-5 pt-1">
                      {targetBooks.map((item) => (
                        <div key={item.id} className="editorial-card p-3 hover:border-vibe-accent/40 hover:-translate-y-0.5 transition-all">
                          <GalleryBookCard
                            title={item.title}
                            author={item.author}
                            coverSrc={item.coverImageUrl}
                            progressPercent={item.progressPercentage}
                            onClick={() =>
                              onViewBookDetails?.(item.title, item.author, item.coverImageUrl)
                            }
                            bottomMeta={
                              <div className="flex items-center justify-between pt-1.5 text-[10.5px] font-sans text-vibe-ink-muted">
                                <span className="px-2 py-0.5 rounded-full bg-[#F5F2EA] dark:bg-vibe-card-subtle">
                                  {item.status === 'finished'
                                    ? 'Finished'
                                    : item.status === 'currently_reading'
                                    ? 'Reading'
                                    : 'Want to Read'}
                                </span>
                                {item.rating && (
                                  <span className="inline-flex items-center gap-0.5 text-amber-500 font-bold tabular-nums">
                                    <Star className="w-2.5 h-2.5 fill-current" />
                                    {item.rating}
                                  </span>
                                )}
                              </div>
                            }
                          />
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

            </div>

          </div>
        )}

      </div>
    );
  }

  // ==============================================================================
  // VIEW 2: AUTHENTICATED USER'S OWN SOCIAL PROFILE & SETTINGS
  // ==============================================================================
  return (
    <div className="w-full space-y-5 pb-12 animate-in fade-in duration-200">
      
      {/* Back Pill */}
      {onBack && (
        <div>
          <button
            onClick={onBack}
            type="button"
            className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bento-pill-pod text-xs font-medium text-vibe-ink-secondary hover:text-vibe-ink transition-colors group cursor-pointer"
            aria-label={FEATURE_FLAGS.ENABLE_FEED_UI ? 'Back to feed' : 'Back to explore'}
          >
            <ArrowLeft className="w-3.5 h-3.5 group-hover:-translate-x-0.5 transition-transform" />
            <span>{FEATURE_FLAGS.ENABLE_FEED_UI ? 'Back to Feed' : 'Back to Explore'}</span>
          </button>
        </div>
      )}

      {/* Bento Header Card + Segmented View Switcher */}
      <div className="editorial-card p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2 mb-1">
            <span className="w-1.5 h-1.5 rounded-full bg-vibe-accent" />
            <span className="font-sans text-[10.5px] font-medium tracking-[0.14em] uppercase text-vibe-accent">
              {isGuest ? 'Guest Session' : accountView === 'settings' ? 'Preferences' : 'Account'}
            </span>
          </div>
          <h1 className="font-display text-2xl sm:text-[28px] font-normal text-vibe-ink leading-tight truncate">
            {isGuest ? 'Guest Explorer' : accountView === 'settings' ? 'Account Settings' : 'Reader Profile'}
          </h1>
          <p className="text-xs text-vibe-ink-muted mt-0.5">
            {isGuest
              ? 'Sign in to sync your shelves and reading progress across devices'
              : accountView === 'settings'
              ? 'Manage your reading target, profile details, and appearance'
              : 'Your reading identity, streak momentum, and favorite genres'}
          </p>
        </div>

        {/* View Switcher: Profile vs Settings */}
        {isAuthenticated && !isGuest && (
          <div className="inline-flex items-center gap-1 p-1 rounded-full bg-[#F5F2EA] dark:bg-vibe-card-subtle text-xs shrink-0 self-start sm:self-center">
            <button
              type="button"
              onClick={() => setAccountView('profile')}
              className={`px-4 py-1.5 rounded-full font-medium transition-all cursor-pointer ${
                accountView === 'profile'
                  ? 'bg-vibe-accent text-white dark:bg-vibe-accent dark:text-[#064E3B] shadow-2xs'
                  : 'text-vibe-ink-muted hover:text-vibe-ink'
              }`}
            >
              Profile
            </button>
            <button
              type="button"
              onClick={() => setAccountView('settings')}
              className={`px-4 py-1.5 rounded-full font-medium transition-all flex items-center gap-1.5 cursor-pointer ${
                accountView === 'settings'
                  ? 'bg-vibe-accent text-white dark:bg-vibe-accent dark:text-[#064E3B] shadow-2xs'
                  : 'text-vibe-ink-muted hover:text-vibe-ink'
              }`}
            >
              <Settings className="w-3.5 h-3.5" />
              <span>Settings</span>
            </button>
          </div>
        )}
      </div>

      {/* Status Message Banner */}
      {statusMessage && (
        <div 
          className={`p-3.5 px-4 rounded-[18px] text-xs flex flex-col gap-2 border ${
            statusMessage.type === 'success'
              ? 'bg-vibe-accent-subtle text-vibe-accent border-vibe-accent/30'
              : statusMessage.type === 'error'
              ? 'bg-rose-500/10 text-rose-700 dark:text-rose-400 border-rose-500/30'
              : 'bg-blue-500/10 text-blue-700 dark:text-blue-400 border-blue-500/30'
          }`}
        >
          <div className="flex items-start gap-2">
            {statusMessage.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 flex-shrink-0 mt-0.5" />
            ) : (
              <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
            )}
            <span className="leading-snug flex-1">{statusMessage.text}</span>
          </div>
        </div>
      )}

      {/* AUTHENTICATED USER'S OWN PROFILE */}
      {isAuthenticated && !isGuest && user && (
        <div className="space-y-5">
          
          {/* SUB-VIEW A: SOCIAL READER PROFILE */}
          {accountView === 'profile' && (
            <div className="space-y-5 animate-in fade-in duration-150">
              
              {/* Unclipped Bento Profile Identity Card */}
              <div className="editorial-card p-5 sm:p-7 space-y-5">
                {/* Top Meta Row */}
                <div className="flex items-center justify-between gap-2 pb-3.5 border-b border-vibe-border/60 text-[11px] text-vibe-ink-muted">
                  <div className="flex items-center gap-2">
                    <span className="px-3 py-1 rounded-full text-[11px] font-semibold bg-vibe-accent-subtle text-vibe-accent">
                      {FEATURE_FLAGS.ENABLE_SOCIAL_PROFILE_UI
                        ? user.rankTier || 'Novice'
                        : `Goal: ${user.dailyGoalMinutes || 30}m / day`}
                    </span>
                    {FEATURE_FLAGS.ENABLE_SOCIAL_PROFILE_UI && user.isPrivate && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-400 text-[10.5px] font-medium">
                        <Lock className="w-2.5 h-2.5" />
                        <span>Private</span>
                      </span>
                    )}
                  </div>
                  <span>{user.joinedDate || 'Member since 2026'}</span>
                </div>

                {/* Avatar + Identity */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-center gap-4 min-w-0">
                    <div className="relative group flex-shrink-0">
                      <img
                        src={getUserAvatar(user)}
                        alt={user.fullName}
                        className="w-16 h-16 sm:w-20 sm:h-20 rounded-[18px] object-cover ring-1 ring-black/[0.06] dark:ring-white/10 flex-shrink-0 bg-[#F5F2EA]"
                      />
                      <label
                        htmlFor="page-avatar-file-input"
                        className="absolute inset-0 rounded-[18px] bg-black/45 text-white opacity-0 group-hover:opacity-100 flex flex-col items-center justify-center cursor-pointer transition-opacity"
                        title="Upload profile photo"
                      >
                        <Camera className="w-4 h-4" />
                        <span className="text-[9px] font-semibold mt-0.5">Edit</span>
                      </label>
                      <input
                        id="page-avatar-file-input"
                        type="file"
                        accept="image/*"
                        onChange={handleAvatarFileChange}
                        className="hidden"
                      />
                    </div>

                    <div className="min-w-0 flex-1 space-y-0.5">
                      <h3 className="font-display text-2xl font-normal text-vibe-ink leading-snug truncate">
                        {user.fullName}
                      </h3>
                      <p className="text-xs sm:text-sm text-vibe-ink-muted truncate">
                        {FEATURE_FLAGS.ENABLE_SOCIAL_PROFILE_UI
                          ? `@${user.username}`
                          : user.subtitle || 'Personal Reading Account'}
                      </p>
                      {FEATURE_FLAGS.ENABLE_SOCIAL_PROFILE_UI && user.location && (
                        <p className="text-xs text-vibe-ink-secondary flex items-center gap-1 pt-0.5 truncate">
                          <MapPin className="w-3.5 h-3.5 text-vibe-ink-muted shrink-0" />
                          <span className="truncate">{user.location}</span>
                        </p>
                      )}

                      {/* Clean Tabular Followers & Following Counts (Social Mode Only) */}
                      {FEATURE_FLAGS.ENABLE_SOCIAL_PROFILE_UI && (
                        <div className="flex items-center gap-3 text-xs pt-1.5">
                          <span className="text-vibe-ink-muted">
                            <strong className="font-sans font-semibold text-vibe-ink tabular-nums">
                              {user.followersCount ?? 0}
                            </strong>{' '}
                            {(user.followersCount ?? 0) === 1 ? 'Follower' : 'Followers'}
                          </span>
                          <span className="text-vibe-border">·</span>
                          <span className="text-vibe-ink-muted">
                            <strong className="font-sans font-semibold text-vibe-ink tabular-nums">
                              {user.followingCount ?? 0}
                            </strong>{' '}
                            Following
                          </span>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Clean Action Pills */}
                  <div className="flex items-center gap-2 self-start sm:self-auto flex-wrap">
                    <button
                      type="button"
                      onClick={() => setAccountView('settings')}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-medium bg-vibe-accent hover:bg-vibe-accent-hover dark:bg-vibe-accent dark:text-[#064E3B] text-white transition-colors cursor-pointer"
                      title="Edit name, username, and reading preferences"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>Edit Profile</span>
                    </button>

                    <label
                      htmlFor="page-avatar-file-input"
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-medium bg-[#F5F2EA] hover:bg-[#ECE8DD] dark:bg-vibe-card-subtle dark:hover:bg-vibe-card-hover text-vibe-ink transition-colors cursor-pointer"
                    >
                      <Camera className="w-3.5 h-3.5 text-vibe-ink-muted" />
                      <span>{isCustomAvatar(user.avatarUrl) ? 'Change Photo' : 'Add Photo'}</span>
                    </label>

                    {isCustomAvatar(user.avatarUrl) && (
                      <button
                        type="button"
                        onClick={handleRemoveAvatar}
                        className="w-9 h-9 flex items-center justify-center rounded-full border border-rose-500/20 text-rose-500 hover:bg-rose-500/10 transition-colors cursor-pointer"
                        title="Remove custom photo"
                        aria-label="Remove custom photo"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Bio Section (Social Mode Only) */}
                {FEATURE_FLAGS.ENABLE_SOCIAL_PROFILE_UI && (
                  <div className="pt-3.5 border-t border-vibe-border/60 space-y-2">
                    <div className="flex items-center justify-between text-xs font-medium text-vibe-ink">
                      <span className="font-sans text-[11px] font-medium uppercase tracking-wider text-vibe-ink-muted">Bio</span>
                      <button
                        type="button"
                        onClick={() => setIsInlineEditingBio(!isInlineEditingBio)}
                        className="text-xs font-sans font-medium text-vibe-accent hover:underline flex items-center gap-1 cursor-pointer"
                      >
                        <Edit3 className="w-3 h-3" />
                        <span>{isInlineEditingBio ? 'Cancel' : 'Edit Bio'}</span>
                      </button>
                    </div>

                    {isInlineEditingBio ? (
                      <div className="space-y-2">
                        <textarea
                          value={editBio}
                          onChange={(e) => setEditBio(e.target.value.slice(0, 240))}
                          rows={3}
                          className="w-full text-xs sm:text-sm p-3.5 rounded-[14px] bg-[#F5F2EA] dark:bg-vibe-card-subtle border border-vibe-border/70 text-vibe-ink focus:outline-none focus:border-vibe-accent/60 resize-none leading-relaxed"
                          placeholder="Write a few lines about what you love to read, favorite authors, or your reading routine..."
                        />
                        <div className="flex items-center justify-between text-xs text-vibe-ink-muted">
                          <span>{editBio.length} / 240 characters</span>
                          <button
                            type="button"
                            disabled={isSaving}
                            onClick={handleSaveProfileChanges}
                            className="px-4 py-1.5 rounded-full bg-vibe-accent hover:bg-vibe-accent-hover dark:bg-vibe-accent dark:text-[#064E3B] text-white font-medium text-xs transition-colors cursor-pointer disabled:opacity-60 flex items-center gap-1.5"
                          >
                            {isSaving && <Loader2 className="w-3 h-3 animate-spin" />}
                            <span>{isSaving ? 'Saving...' : 'Save Bio'}</span>
                          </button>
                        </div>
                      </div>
                    ) : (
                      <p className="text-sm text-vibe-ink-secondary leading-relaxed font-display italic">
                        {user.bio || user.subtitle ? `“${user.bio || user.subtitle}”` : 'No bio added yet.'}
                      </p>
                    )}
                  </div>
                )}
              </div>

              {/* Reader Activity & Habit Progress Metrics Strip */}
              <div
                className={`grid gap-3.5 sm:gap-5 ${
                  FEATURE_FLAGS.ENABLE_FEED_UI ? 'grid-cols-2 sm:grid-cols-4' : 'grid-cols-1 sm:grid-cols-3'
                }`}
              >
                {(() => {
                  const savedCount = user.savedPassagesCount ?? 0;
                  const streakCount = user.currentStreak ?? 0;
                  const shelfCount = user.bookshelfCount ?? 0;
                  const minsCount = user.totalMinutesRead ?? 0;
                  return (
                    <>
                      {FEATURE_FLAGS.ENABLE_FEED_UI && (
                        <div className="editorial-card p-5 flex flex-col justify-between">
                          <div className="flex items-center justify-between mb-3">
                            <span className="text-[10.5px] font-sans uppercase font-medium tracking-[0.12em] text-vibe-ink-muted">Saved</span>
                            <div className="w-9 h-9 rounded-[12px] bg-[#F5F2EA] dark:bg-vibe-card-subtle text-vibe-accent flex items-center justify-center">
                              <Bookmark className="w-4 h-4" />
                            </div>
                          </div>
                          <div className="flex items-baseline gap-1.5">
                            <span className="font-sans text-2xl sm:text-3xl font-semibold text-vibe-ink tabular-nums tracking-tight">
                              {savedCount}
                            </span>
                            <span className="text-xs text-vibe-ink-muted">
                              {savedCount === 1 ? 'passage' : 'passages'}
                            </span>
                          </div>
                        </div>
                      )}

                      <div className="editorial-card p-5 flex flex-col justify-between">
                        <div className="flex items-center justify-between mb-3">
                          <span className="text-[10.5px] font-sans uppercase font-medium tracking-[0.12em] text-vibe-ink-muted">Streak</span>
                          <div className="w-9 h-9 rounded-[12px] bg-amber-500/15 text-amber-500 flex items-center justify-center">
                            <Flame className="w-4 h-4 fill-current" />
                          </div>
                        </div>
                        <div className="flex items-baseline gap-1.5">
                          <span className="font-sans text-2xl sm:text-3xl font-semibold text-vibe-ink tabular-nums tracking-tight">
                            {streakCount}
                          </span>
                          <span className="text-xs text-vibe-ink-muted">
                            {streakCount === 1 ? 'day' : 'days'}
                          </span>
                        </div>
                      </div>

                      <div className="editorial-card p-5 flex flex-col justify-between">
                        <div className="flex items-center justify-between mb-3">
                          <span className="text-[10.5px] font-sans uppercase font-medium tracking-[0.12em] text-vibe-ink-muted">Shelf</span>
                          <div className="w-9 h-9 rounded-[12px] bg-[#F5F2EA] dark:bg-vibe-card-subtle text-vibe-ink flex items-center justify-center">
                            <BookOpen className="w-4 h-4" />
                          </div>
                        </div>
                        <div className="flex items-baseline gap-1.5">
                          <span className="font-sans text-2xl sm:text-3xl font-semibold text-vibe-ink tabular-nums tracking-tight">
                            {shelfCount}
                          </span>
                          <span className="text-xs text-vibe-ink-muted">
                            {shelfCount === 1 ? 'book' : 'books'}
                          </span>
                        </div>
                      </div>

                      <div className="editorial-card p-5 flex flex-col justify-between">
                        <div className="flex items-center justify-between mb-3">
                          <span className="text-[10.5px] font-sans uppercase font-medium tracking-[0.12em] text-vibe-ink-muted">Time</span>
                          <div className="w-9 h-9 rounded-[12px] bg-vibe-accent text-amber-300 dark:bg-vibe-accent dark:text-[#064E3B] flex items-center justify-center">
                            <Clock className="w-4 h-4" />
                          </div>
                        </div>
                        <div className="flex items-baseline gap-1.5">
                          <span className="font-sans text-2xl sm:text-3xl font-semibold text-vibe-ink tabular-nums tracking-tight">
                            {minsCount}
                          </span>
                          <span className="text-xs text-vibe-ink-muted">
                            {minsCount === 1 ? 'min' : 'mins'}
                          </span>
                        </div>
                      </div>
                    </>
                  );
                })()}
              </div>

              {/* Currently Reading Book Card */}
              {editBookTitle ? (
                <div className="editorial-card p-5 sm:p-6 space-y-3">
                  <div className="flex items-center justify-between text-xs text-vibe-ink">
                    <div className="flex items-center gap-2 text-vibe-accent">
                      <BookOpen className="w-4 h-4" />
                      <span className="font-display text-lg font-normal text-vibe-ink">Currently Reading</span>
                    </div>
                    <span className="font-sans tabular-nums text-xs font-semibold text-vibe-accent px-2.5 py-0.5 rounded-full bg-vibe-accent-subtle">
                      {editBookProgress}% Complete
                    </span>
                  </div>

                  <div className="rounded-[18px] bg-[#F5F2EA] dark:bg-vibe-card-subtle p-4 space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs sm:text-sm">
                      <div className="min-w-0 pr-2">
                        <h4 className="font-display text-lg font-normal text-vibe-ink truncate">{editBookTitle}</h4>
                        {editBookAuthor && <p className="text-xs text-vibe-ink-muted truncate mt-0.5">{editBookAuthor}</p>}
                      </div>
                      <div className="flex items-center gap-2 self-start sm:self-auto">
                        {onStartTimer && (
                          <button
                            type="button"
                            onClick={() => onStartTimer({ title: editBookTitle, author: editBookAuthor })}
                            className="px-4 py-1.5 rounded-full text-xs font-medium bg-vibe-accent hover:bg-vibe-accent-hover dark:bg-vibe-accent dark:text-[#064E3B] text-white transition-colors cursor-pointer"
                          >
                            Read Now
                          </button>
                        )}
                        <span className="text-xs font-sans tabular-nums text-vibe-ink-muted">
                          Goal: {user.dailyGoalMinutes || 30}m / day
                        </span>
                      </div>
                    </div>

                    <div className="w-full h-2 rounded-full bg-vibe-card overflow-hidden">
                      <div 
                        className="h-full bg-vibe-accent dark:bg-vibe-accent rounded-full transition-all duration-500"
                        style={{ width: `${editBookProgress}%` }}
                      />
                    </div>
                  </div>
                </div>
              ) : (
                <div className="editorial-card p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h4 className="font-display text-lg font-normal text-vibe-ink">No book currently selected</h4>
                    <p className="text-xs text-vibe-ink-muted mt-0.5">Add a book from search or bookshelf to track reading progress.</p>
                  </div>
                  {onStartTimer && (
                    <button
                      type="button"
                      onClick={() => onStartTimer({ title: 'Focus Session', author: '' })}
                      className="px-5 py-2.5 rounded-full text-xs font-medium bg-vibe-accent hover:bg-vibe-accent-hover dark:bg-vibe-accent dark:text-[#064E3B] text-white transition-colors shrink-0 self-start sm:self-auto cursor-pointer"
                    >
                      Start Reading
                    </button>
                  )}
                </div>
              )}

              {/* Favorite Genres & Reading Taste Chips */}
              <div className="editorial-card p-5 sm:p-6 space-y-3">
                <div className="flex items-center justify-between text-xs text-vibe-ink">
                  <span className="font-display text-lg font-normal text-vibe-ink">Favorite Genres</span>
                  <span className="text-xs font-sans text-vibe-ink-muted">Tap to toggle</span>
                </div>

                <div className="flex flex-wrap gap-2 pt-1">
                  {AVAILABLE_GENRES.map((genre) => {
                    const isSelected = selectedGenres.includes(genre);
                    return (
                      <button
                        key={genre}
                        type="button"
                        onClick={() => handleToggleGenre(genre)}
                        className={`px-3.5 py-1.5 rounded-full text-xs font-medium transition-colors cursor-pointer ${
                          isSelected
                            ? 'bg-vibe-accent text-white dark:bg-vibe-accent dark:text-[#064E3B]'
                            : 'bg-[#F5F2EA] text-vibe-ink-secondary hover:bg-[#ECE8DD] dark:bg-vibe-card-subtle dark:hover:bg-vibe-card-hover hover:text-vibe-ink'
                        }`}
                      >
                        <span>{genre}</span>
                        {isSelected && <span className="ml-1 text-[10px]">✓</span>}
                      </button>
                    );
                  })}
                </div>
              </div>

            </div>
          )}

          {/* SUB-VIEW B: SETTINGS, HABIT GOALS & PREFERENCES */}
          {accountView === 'settings' && (
            <div className="space-y-5 animate-in fade-in duration-150">
              
              {/* Daily Reading Goal Preference */}
              <div className="editorial-card p-5 sm:p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-[12px] bg-vibe-accent text-amber-300 dark:bg-vibe-accent dark:text-[#064E3B] flex items-center justify-center flex-shrink-0">
                      <Clock className="w-4 h-4" />
                    </div>
                    <h4 className="font-display text-lg font-normal text-vibe-ink">
                      Daily Reading Target
                    </h4>
                  </div>
                  <span className="font-sans tabular-nums text-xs font-semibold text-vibe-accent px-3 py-1 rounded-full bg-vibe-accent-subtle">
                    {editDailyGoal} min / day
                  </span>
                </div>

                <div className="flex flex-wrap gap-2">
                  {[15, 25, 30, 45, 60, 90].map((mins) => (
                    <button
                      key={mins}
                      type="button"
                      onClick={() => {
                        setEditDailyGoal(mins);
                        updateUser({ dailyGoalMinutes: mins });
                      }}
                      className={`px-4 py-2 rounded-full text-xs font-sans tabular-nums font-medium transition-colors cursor-pointer ${
                        editDailyGoal === mins
                          ? 'bg-vibe-accent text-white dark:bg-vibe-accent dark:text-[#064E3B] font-semibold'
                          : 'bg-[#F5F2EA] dark:bg-vibe-card-subtle text-vibe-ink hover:bg-[#ECE8DD] dark:hover:bg-vibe-card-hover'
                      }`}
                    >
                      {mins}m
                    </button>
                  ))}
                </div>
              </div>

              {/* Profile Metadata Inputs */}
              <div className="editorial-card space-y-4 p-5 sm:p-6">
                <h4 className="font-display text-lg font-normal text-vibe-ink">
                  {FEATURE_FLAGS.ENABLE_SOCIAL_PROFILE_UI
                    ? 'Public Identity Information'
                    : 'Account Details'}
                </h4>

                <div
                  className={`grid grid-cols-1 gap-4 ${
                    FEATURE_FLAGS.ENABLE_SOCIAL_PROFILE_UI ? 'sm:grid-cols-2' : ''
                  }`}
                >
                  <div className="space-y-1.5">
                    <label className="text-[11px] font-sans font-medium text-vibe-ink-muted">Display Name</label>
                    <input
                      type="text"
                      value={editFullName}
                      onChange={(e) => setEditFullName(e.target.value)}
                      className="w-full text-xs px-4 py-2.5 rounded-[14px] bg-[#F5F2EA] dark:bg-vibe-card-subtle border border-transparent focus:border-vibe-accent/60 text-vibe-ink focus:outline-none transition-colors"
                      placeholder="Your Full Name"
                    />
                  </div>

                  {FEATURE_FLAGS.ENABLE_SOCIAL_PROFILE_UI && (
                    <div className="space-y-1.5">
                      <label className="text-[11px] font-sans font-medium text-vibe-ink-muted">Username Handle</label>
                      <input
                        type="text"
                        value={editUsername}
                        onChange={(e) => setEditUsername(e.target.value)}
                        className="w-full text-xs px-4 py-2.5 rounded-[14px] bg-[#F5F2EA] dark:bg-vibe-card-subtle border border-transparent focus:border-vibe-accent/60 text-vibe-ink focus:outline-none transition-colors"
                        placeholder="@username"
                      />
                    </div>
                  )}
                </div>

                {FEATURE_FLAGS.ENABLE_SOCIAL_PROFILE_UI && (
                  <div className="space-y-1.5">
                    <label className="text-[11px] font-sans font-medium text-vibe-ink-muted">Reading Nook / Location</label>
                    <input
                      type="text"
                      value={editLocation}
                      onChange={(e) => setEditLocation(e.target.value)}
                      className="w-full text-xs px-4 py-2.5 rounded-[14px] bg-[#F5F2EA] dark:bg-vibe-card-subtle border border-transparent focus:border-vibe-accent/60 text-vibe-ink focus:outline-none transition-colors"
                      placeholder="e.g. Quiet Home Library, Kyoto"
                    />
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-[11px] font-sans font-medium text-vibe-ink-muted">Currently Reading Title</label>
                    <input
                      type="text"
                      value={editBookTitle}
                      onChange={(e) => setEditBookTitle(e.target.value)}
                      className="w-full text-xs px-4 py-2.5 rounded-[14px] bg-[#F5F2EA] dark:bg-vibe-card-subtle border border-transparent focus:border-vibe-accent/60 text-vibe-ink focus:outline-none transition-colors"
                      placeholder="Book Title"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-[11px] font-sans font-medium text-vibe-ink-muted">Author</label>
                    <input
                      type="text"
                      value={editBookAuthor}
                      onChange={(e) => setEditBookAuthor(e.target.value)}
                      className="w-full text-xs px-4 py-2.5 rounded-[14px] bg-[#F5F2EA] dark:bg-vibe-card-subtle border border-transparent focus:border-vibe-accent/60 text-vibe-ink focus:outline-none transition-colors"
                      placeholder="Author Name"
                    />
                  </div>
                </div>

                <button
                  type="button"
                  disabled={isSaving}
                  onClick={handleSaveProfileChanges}
                  className="w-full py-3 rounded-full bg-vibe-accent hover:bg-vibe-accent-hover dark:bg-vibe-accent dark:text-[#064E3B] text-white font-medium text-xs transition-colors cursor-pointer disabled:opacity-60 flex items-center justify-center gap-2"
                >
                  {isSaving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>{isSaving ? 'Saving Profile Updates...' : 'Save Profile Updates'}</span>
                </button>
              </div>

              {/* Preferences & Privacy Settings */}
              <div className="editorial-card p-5 sm:p-6 space-y-4">
                <h4 className="font-display text-lg font-normal text-vibe-ink">
                  {FEATURE_FLAGS.ENABLE_SOCIAL_PROFILE_UI
                    ? 'Preferences & Privacy'
                    : 'Appearance Preferences'}
                </h4>

                {/* Quick Theme Switcher */}
                <div className="rounded-[18px] bg-[#F5F2EA] dark:bg-vibe-card-subtle p-4 flex items-center justify-between gap-3">
                  <div className="space-y-0.5">
                    <p className="text-xs font-semibold text-vibe-ink">Appearance Mode</p>
                    <p className="text-[11px] text-vibe-ink-muted">Switch between light and dark mode</p>
                  </div>

                  <button
                    type="button"
                    onClick={toggleTheme}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-vibe-card border border-vibe-border/70 text-xs font-medium text-vibe-ink hover:border-vibe-accent transition-colors cursor-pointer flex-shrink-0"
                  >
                    {isDark ? <Sun className="w-3.5 h-3.5 text-amber-400" /> : <Moon className="w-3.5 h-3.5 text-indigo-500" />}
                    <span>{isDark ? 'Dark Mode' : 'Light Mode'}</span>
                  </button>
                </div>

                {/* Profile Privacy Toggle (Social Mode Only) */}
                {FEATURE_FLAGS.ENABLE_SOCIAL_PROFILE_UI && (
                  <div className="rounded-[18px] bg-[#F5F2EA] dark:bg-vibe-card-subtle p-4 flex items-center justify-between gap-4">
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-1.5">
                        <Lock className="w-3.5 h-3.5 text-vibe-accent" />
                        <p className="text-xs font-semibold text-vibe-ink">Private Reading Profile</p>
                      </div>
                      <p className="text-[11px] text-vibe-ink-muted leading-relaxed">
                        When enabled, your bookshelf, currently reading book, and reading stats are hidden from other visitors. Your bio remains public and readers can still follow you.
                      </p>
                    </div>

                    <input
                      type="checkbox"
                      checked={isPrivateProfile}
                      onChange={(e) => {
                        const val = e.target.checked;
                        setIsPrivateProfile(val);
                        updateUser({ isPrivate: val });
                        toast.info(
                          val ? 'Your reading shelf and stats are now private.' : 'Your reading shelf and stats are now public.',
                          val ? 'Profile Made Private' : 'Profile Made Public'
                        );
                      }}
                      className="w-4 h-4 accent-vibe-accent cursor-pointer flex-shrink-0"
                    />
                  </div>
                )}
              </div>

              {/* Danger Zone: Sign Out Button */}
              <div className="pt-1">
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-full border border-rose-500/30 bg-vibe-card text-xs font-medium text-rose-500 hover:bg-rose-500/10 transition-colors cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                  <span>Sign Out of Account</span>
                </button>
              </div>

            </div>
          )}

        </div>
      )}

      {/* VIEW 3: GUEST ACCOUNT VIEW */}
      {isGuest && (
        <div className="space-y-5 animate-in fade-in duration-150">
          {/* Guest Explorer Card */}
          <div className="editorial-card p-6 sm:p-7 space-y-4">
            <div className="flex items-center gap-3.5">
              <img
                src={getUserAvatar(null)}
                alt="Guest"
                className="w-14 h-14 rounded-[16px] object-cover ring-1 ring-black/[0.06] dark:ring-white/10 flex-shrink-0"
              />
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h3 className="font-display text-xl font-normal text-vibe-ink truncate">Guest Explorer</h3>
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-medium bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20">
                    Guest Mode
                  </span>
                </div>
                <p className="text-xs text-vibe-ink-muted truncate mt-0.5">Read-only browsing session</p>
              </div>
            </div>

            <div className="rounded-[16px] bg-[#F5F2EA] dark:bg-vibe-card-subtle p-4">
              <p className="text-xs sm:text-sm text-vibe-ink-secondary leading-relaxed">
                Your reading timer history, custom ambience, and shelf items are stored locally in this browser. Create an account to permanently sync your reading progress, bookshelves, and analytics across devices.
              </p>
            </div>
          </div>

          {/* Actions */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <button
              type="button"
              onClick={() => onOpenAuthModal?.('signup')}
              className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-full bg-vibe-accent hover:bg-vibe-accent-hover dark:bg-vibe-accent dark:text-[#064E3B] text-white text-xs font-medium transition-colors cursor-pointer"
            >
              <UserPlus className="w-4 h-4" />
              <span>Create Free Account</span>
            </button>

            <button
              type="button"
              onClick={() => onOpenAuthModal?.('signin')}
              className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-full bento-pill-pod text-vibe-ink hover:bg-vibe-card-subtle text-xs font-medium transition-colors cursor-pointer"
            >
              <LogIn className="w-4 h-4" />
              <span>Sign In with Existing Account</span>
            </button>
          </div>
        </div>
      )}

    </div>
  );
};
