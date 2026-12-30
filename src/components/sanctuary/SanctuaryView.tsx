import React, { useState, useEffect } from 'react';
import {
  Flame,
  Check,
  Bookmark,
  BookOpen,
  ArrowLeft,
  SlidersHorizontal,
  Compass,
  Play,
  Heart,
  Users,
  Quote
} from 'lucide-react';
import { sanctuaryService } from '../../services/sanctuaryService';
import { coReadingService } from '../../services/coReadingService';
import { useAuthStore } from '../../stores/authStore';
import { useTimerStore } from '../../stores/timerStore';
import { ConsistentReader, LiveCoReader, WeeklyCuratorInsight } from '../../types';
import { toast } from '../../stores/noticeStore';

interface SanctuaryViewProps {
  onBack?: () => void;
  onStartTimer?: (title: string, author: string, cover?: string) => void;
  onAdjustGoal?: () => void;
  onViewUserProfile?: (userId: string) => void;
}

const COMMITMENT_PRESETS = [15, 30, 45, 60];

export const SanctuaryView: React.FC<SanctuaryViewProps> = ({
  onBack,
  onStartTimer,
  onAdjustGoal,
  onViewUserProfile,
}) => {
  const { user, todayMinutesRead, isGuest, updateUser } = useAuthStore();
  const { isRunning, bookTitle: activeTimerBook } = useTimerStore();

  const [activeTab, setActiveTab] = useState<'circle' | 'curators' | 'streaks'>('circle');
  const [readers, setReaders] = useState<ConsistentReader[]>([]);
  const [liveCoReaders, setLiveCoReaders] = useState<LiveCoReader[]>([]);
  const [topCurators, setTopCurators] = useState<WeeklyCuratorInsight[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  const goal = user?.dailyGoalMinutes || 30;
  const userProgressPercent = Math.min(100, Math.round((todayMinutesRead / goal) * 100));

  useEffect(() => {
    let isMounted = true;
    setIsLoading(true);

    Promise.all([
      sanctuaryService.getConsistentReaders(user?.id),
      sanctuaryService.getWeeklyCurators(),
    ])
      .then(([readersData, curatorsData]) => {
        if (!isMounted) return;
        setReaders(readersData || []);
        setTopCurators(curatorsData || []);
      })
      .catch((err) => {
        console.warn('Sanctuary fetch error:', err);
      })
      .finally(() => {
        if (isMounted) setIsLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [user?.id, todayMinutesRead, goal]);

  const handleSetQuickGoal = async (minutes: number) => {
    await updateUser({ dailyGoalMinutes: minutes });
    toast.success(`Daily reading commitment updated to ${minutes} mins/day.`, 'Plan Updated');
  };

  // Subscribe to live co-reading presence
  useEffect(() => {
    let isSubMounted = true;
    const unsubscribe = coReadingService.subscribe((readersList) => {
      if (isSubMounted) {
        setLiveCoReaders(readersList);
      }
    });
    return () => {
      isSubMounted = false;
      unsubscribe();
    };
  }, []);

  // Add the current user to live co-readers list if their timer is running locally and not yet synced
  const isLocalInSanctuaryList = liveCoReaders.some((r) => r.isCurrentUser || (user?.id && r.userId === user.id));

  const effectiveLiveCoReaders = isRunning && activeTimerBook && !isLocalInSanctuaryList
    ? [
        {
          userId: user?.id || 'you',
          username: user?.username || 'you',
          fullName: user?.fullName || 'You',
          initials: 'YOU',
          avatarUrl: user?.avatarUrl,
          bookTitle: activeTimerBook,
          bookAuthor: 'Reading Now',
          sessionStartedMinutesAgo: 1,
          isCurrentUser: true,
        },
        ...liveCoReaders,
      ]
    : liveCoReaders;

  // Filter or sort based on active tab and merge real-time co-reading status
  const displayReaders = (activeTab === 'streaks'
    ? [...readers].sort((a, b) => b.currentStreak - a.currentStreak)
    : readers
  ).map((r) => {
    const live = effectiveLiveCoReaders.find(
      (cr) => (r.userId && cr.userId === r.userId) || (r.username && cr.username === r.username)
    );
    if (live) {
      return {
        ...r,
        isCurrentlyReading: true,
        currentlyReadingBook: live.bookTitle,
      };
    }
    return r;
  });

  return (
    <div className="w-full max-w-5xl mx-auto space-y-5 sm:space-y-6 animate-in fade-in duration-300 pb-20">
      
      {/* Back Pill */}
      {onBack && (
        <div>
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bento-pill-pod text-xs font-medium text-vibe-ink-secondary hover:text-vibe-ink transition-colors group cursor-pointer"
            aria-label="Back to feed"
          >
            <ArrowLeft className="w-3.5 h-3.5 group-hover:-translate-x-0.5 transition-transform" />
            <span>Back to Feed</span>
          </button>
        </div>
      )}

      {/* Bento Header Card & Tab Switcher */}
      <div className="editorial-card p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-vibe-accent/70 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2 w-2 bg-vibe-accent"></span>
            </span>
            <span className="font-sans text-[10.5px] font-medium tracking-[0.14em] uppercase text-vibe-accent">
              Reading Community
            </span>
          </div>
          <h1 className="font-display text-2xl sm:text-[28px] font-normal tracking-tight text-vibe-ink leading-tight">
            Community & Habits
          </h1>
          <p className="text-xs text-vibe-ink-muted mt-0.5">
            Quiet companionship, daily streaks, and shared book notes
          </p>
        </div>

        {/* Tab Switcher */}
        <div className="w-full sm:w-auto grid grid-cols-3 sm:flex items-center gap-1 p-1 rounded-full bg-[#F5F2EA] dark:bg-vibe-card-subtle shrink-0">
          <button
            type="button"
            onClick={() => setActiveTab('circle')}
            className={`inline-flex items-center justify-center gap-1.5 px-3 sm:px-4 py-1.5 rounded-full text-xs font-medium transition-all cursor-pointer whitespace-nowrap ${
              activeTab === 'circle'
                ? 'bg-vibe-accent text-white dark:bg-vibe-accent dark:text-[#064E3B] shadow-2xs'
                : 'text-vibe-ink-muted hover:text-vibe-ink'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            <span>Readers</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('curators')}
            className={`inline-flex items-center justify-center gap-1.5 px-3 sm:px-4 py-1.5 rounded-full text-xs font-medium transition-all cursor-pointer whitespace-nowrap ${
              activeTab === 'curators'
                ? 'bg-vibe-accent text-white dark:bg-vibe-accent dark:text-[#064E3B] shadow-2xs'
                : 'text-vibe-ink-muted hover:text-vibe-ink'
            }`}
          >
            <Bookmark className="w-3.5 h-3.5" />
            <span>Top Notes</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('streaks')}
            className={`inline-flex items-center justify-center gap-1.5 px-3 sm:px-4 py-1.5 rounded-full text-xs font-medium transition-all cursor-pointer whitespace-nowrap ${
              activeTab === 'streaks'
                ? 'bg-vibe-accent text-white dark:bg-vibe-accent dark:text-[#064E3B] shadow-2xs'
                : 'text-vibe-ink-muted hover:text-vibe-ink'
            }`}
          >
            <Flame className="w-3.5 h-3.5" />
            <span>Streaks</span>
          </button>
        </div>
      </div>

      {/* Guest Notice */}
      {isGuest && (
        <div className="p-4 rounded-[18px] bg-amber-500/10 border border-amber-500/20 text-xs text-amber-700 dark:text-amber-300 flex items-center justify-between gap-4">
          <span>Guest browsing — create a free account to set your personal daily commitment and join the Reading Community.</span>
        </div>
      )}

      {/* 1. Live Reading Room Presence Widget */}
      <div className="editorial-card p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-[14px] bg-vibe-accent text-amber-300 dark:bg-vibe-accent dark:text-[#064E3B] flex items-center justify-center flex-shrink-0">
              <Users className="w-4 h-4" />
            </div>
            <div>
              <h2 className="font-display text-lg sm:text-xl font-normal text-vibe-ink flex items-center gap-2.5 flex-wrap">
                <span>Live Reading Room</span>
                <span className="font-sans tabular-nums text-[10.5px] font-semibold text-vibe-accent bg-vibe-accent-subtle px-2.5 py-0.5 rounded-full">
                  {effectiveLiveCoReaders.length} in session
                </span>
              </h2>
              <p className="text-xs text-vibe-ink-muted mt-0.5">
                Quiet companionship in books. No clocks, just focused minds reading side by side.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onStartTimer?.(user?.currentlyReadingBook || 'Focus Session', user?.currentlyReadingAuthor || '')}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-vibe-accent hover:bg-vibe-accent-hover dark:bg-vibe-accent dark:text-[#064E3B] text-white text-xs font-medium transition-colors cursor-pointer self-start sm:self-auto shrink-0"
          >
            <Play className="w-3.5 h-3.5 fill-current" />
            <span>Start Focus Session</span>
          </button>
        </div>

        {/* Live Reader Avatars & Current Books */}
        {effectiveLiveCoReaders.length === 0 ? (
          <div className="p-4 rounded-[18px] bg-[#F5F2EA] dark:bg-vibe-card-subtle text-center text-xs text-vibe-ink-muted">
            No co-readers currently in an active session. Click &ldquo;Start Focus Session&rdquo; to begin reading!
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3 pt-1">
            {effectiveLiveCoReaders.map((coReader) => (
              <div
                key={coReader.userId}
                className={`flex items-center gap-3 p-3 rounded-[16px] transition-colors ${
                  coReader.isCurrentUser
                    ? 'bg-vibe-accent-subtle ring-1 ring-vibe-accent/30'
                    : 'bg-[#F5F2EA] dark:bg-vibe-card-subtle'
                }`}
              >
                <div className="relative flex-shrink-0">
                  {coReader.avatarUrl ? (
                    <img
                      src={coReader.avatarUrl}
                      alt={coReader.fullName}
                      className="w-9 h-9 rounded-full object-cover ring-1 ring-black/10 dark:ring-white/10"
                    />
                  ) : (
                    <div className="w-9 h-9 rounded-full bg-vibe-accent text-amber-300 dark:bg-vibe-accent dark:text-[#064E3B] flex items-center justify-center font-semibold text-xs">
                      {coReader.initials}
                    </div>
                  )}
                  <span className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-vibe-accent border-2 border-vibe-card" />
                </div>

                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold text-vibe-ink truncate">
                    {coReader.fullName} {coReader.isCurrentUser && <span className="text-vibe-accent font-normal">(You)</span>}
                  </p>
                  <p className="text-[11px] text-vibe-ink-muted truncate">
                    reading <span className="font-medium text-vibe-ink">{coReader.bookTitle}</span>
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 2. Personal Daily Commitment & Consistency Circle Banner */}
      <div className="editorial-card p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="w-1.5 h-1.5 rounded-full bg-vibe-accent" />
              <span className="text-[10.5px] font-sans uppercase tracking-[0.14em] font-medium text-vibe-accent">
                Your Daily Rhythm
              </span>
            </div>
            <h2 className="font-display text-xl font-normal text-vibe-ink">
              Personal Daily Reading Commitment
            </h2>
            <p className="text-xs text-vibe-ink-muted mt-0.5">
              Set a manageable target. Consistency matters far more than volume.
            </p>
          </div>

          {/* Quick Presets */}
          <div className="flex items-center gap-1.5 self-start sm:self-auto flex-wrap">
            {COMMITMENT_PRESETS.map((mins) => (
              <button
                key={mins}
                type="button"
                onClick={() => handleSetQuickGoal(mins)}
                className={`px-3.5 py-1.5 rounded-full font-sans tabular-nums text-xs font-medium transition-colors cursor-pointer ${
                  goal === mins
                    ? 'bg-vibe-accent text-white dark:bg-vibe-accent dark:text-[#064E3B]'
                    : 'bg-[#F5F2EA] text-vibe-ink-secondary hover:bg-[#ECE8DD] dark:bg-vibe-card-subtle dark:hover:bg-vibe-card-hover hover:text-vibe-ink'
                }`}
                title={`Set daily plan to ${mins} minutes`}
              >
                {mins}m
              </button>
            ))}
            <button
              type="button"
              onClick={onAdjustGoal}
              className="w-8 h-8 rounded-full bg-[#F5F2EA] hover:bg-[#ECE8DD] dark:bg-vibe-card-subtle dark:hover:bg-vibe-card-hover text-vibe-ink-secondary hover:text-vibe-ink flex items-center justify-center transition-colors cursor-pointer"
              title="Custom Goal"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Progress Strip */}
        <div className="p-4 rounded-[18px] bg-[#F5F2EA] dark:bg-vibe-card-subtle flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-[14px] bg-vibe-accent text-amber-300 dark:bg-vibe-accent dark:text-[#064E3B] flex items-center justify-center font-sans tabular-nums font-semibold text-base flex-shrink-0">
              {todayMinutesRead}m
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-sans text-xs font-semibold tabular-nums text-vibe-ink">
                  {userProgressPercent}% of daily plan
                </span>
                {userProgressPercent >= 100 && (
                  <span className="inline-flex items-center gap-1 text-[10.5px] font-sans font-semibold text-vibe-accent bg-vibe-card px-2.5 py-0.5 rounded-full">
                    <Check className="w-3 h-3 stroke-[3]" />
                    Circle Complete
                  </span>
                )}
              </div>
              <p className="text-xs text-vibe-ink-muted mt-0.5">
                {userProgressPercent >= 100
                  ? 'You’ve reached your daily plan! You are celebrating in the Consistent Circle.'
                  : `${Math.max(0, goal - todayMinutesRead)} more minutes to complete your circle today.`}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 self-end sm:self-auto">
            <div className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-vibe-card">
              <Flame className="w-4 h-4 text-amber-500 fill-amber-500" />
              <span className="font-sans text-xs font-semibold tabular-nums text-vibe-ink">
                {user?.currentStreak ?? 0}d streak
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* 3. Section Content: Readers Circle OR Top Shared Notes */}
      {activeTab === 'curators' ? (
        /* Top Community Notes Showcase */
        <div className="space-y-4">
          <div className="px-1">
            <h2 className="font-display text-xl font-normal text-vibe-ink">
              Top Community Notes
            </h2>
            <p className="text-xs text-vibe-ink-muted mt-0.5">
              Readers whose shared quotes and reflections were saved most this week.
            </p>
          </div>

          {topCurators.length === 0 ? (
            <div className="editorial-card p-10 text-center text-xs text-vibe-ink-muted">
              No shared notes yet. Share your favourite book passages and insights to be featured!
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-5">
              {topCurators.map((curator) => (
                <div
                  key={curator.id}
                  className="editorial-card p-5 flex flex-col justify-between space-y-4 transition-all hover:border-vibe-accent/40 hover:-translate-y-0.5"
                >
                  <div className="space-y-3">
                    {/* Curator info */}
                    <div className="flex items-center justify-between gap-2">
                      <div 
                        className={`flex items-center gap-2.5 min-w-0 ${onViewUserProfile && curator.userId ? 'cursor-pointer group/curator' : ''}`}
                        onClick={() => curator.userId && onViewUserProfile?.(curator.userId)}
                        title={onViewUserProfile && curator.userId ? `View ${curator.authorName}'s profile` : undefined}
                      >
                        <img
                          src={curator.authorAvatar}
                          alt={curator.authorName}
                          className="w-8 h-8 rounded-full object-cover ring-1 ring-black/10 dark:ring-white/10 flex-shrink-0 group-hover/curator:ring-vibe-accent transition-all"
                        />
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-vibe-ink truncate group-hover/curator:text-vibe-accent transition-colors">{curator.authorName}</p>
                          <p className="text-[10px] text-vibe-ink-muted truncate">@{curator.authorUsername}</p>
                        </div>
                      </div>
                      <span className="font-sans text-[10.5px] font-semibold tabular-nums text-amber-600 dark:text-amber-400 bg-amber-500/15 px-2.5 py-0.5 rounded-full flex items-center gap-1 shrink-0">
                        <Bookmark className="w-3 h-3 fill-current" />
                        {curator.savedCount}
                      </span>
                    </div>

                    {/* Quote */}
                    <div className="p-4 rounded-[16px] bg-[#F5F2EA] dark:bg-vibe-card-subtle relative">
                      <Quote className="w-3.5 h-3.5 text-vibe-accent/30 absolute top-3 right-3" />
                      <p className="font-display italic text-sm text-vibe-ink leading-relaxed">
                        "{curator.quoteOrInsight}"
                      </p>
                      <p className="text-[11px] text-vibe-ink-muted mt-2 font-medium">
                        — {curator.bookTitle} ({curator.bookAuthor})
                      </p>
                    </div>

                    {/* How I'm Applying This */}
                    {curator.actionableApplication && (
                      <div className="space-y-1">
                        <span className="inline-flex items-center gap-1 text-[10px] font-sans uppercase tracking-wider font-semibold text-vibe-accent">
                          <Compass className="w-3 h-3" />
                          How I'm Applying This
                        </span>
                        <p className="text-xs text-vibe-ink-secondary leading-snug">
                          {curator.actionableApplication}
                        </p>
                      </div>
                    )}
                  </div>

                  <div className="pt-2.5 border-t border-vibe-border/50 text-[11px] text-vibe-ink-muted flex items-center justify-between">
                    <span>Shared {curator.createdAt}</span>
                    <span className="text-vibe-accent font-medium">Shared Note</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        /* The Consistent Readers (Committed Circle) Showcase */
        <div className="editorial-card p-5 sm:p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-vibe-border/60">
            <div>
              <h2 className="font-display text-xl font-normal text-vibe-ink flex items-center gap-2">
                <span>{activeTab === 'streaks' ? 'Streak Leaders' : 'Consistency Circle'}</span>
                <span className="font-sans tabular-nums text-xs font-normal text-vibe-ink-muted">
                  ({displayReaders.length} readers)
                </span>
              </h2>
              <p className="text-xs text-vibe-ink-muted mt-0.5">
                {activeTab === 'streaks'
                  ? 'Readers with the longest ongoing daily reading streaks.'
                  : 'Every reader who honors their personal daily plan is celebrated equally.'}
              </p>
            </div>

            <div className="text-[11px] text-vibe-ink-muted font-medium px-3 py-1 rounded-full bg-[#F5F2EA] dark:bg-vibe-card-subtle self-start sm:self-auto">
              {activeTab === 'streaks' ? 'Sorted by streak length' : 'Sorted by daily consistency'}
            </div>
          </div>

          {isLoading ? (
            <div className="py-16 text-center text-xs text-vibe-ink-muted">Loading community readers...</div>
          ) : displayReaders.length === 0 ? (
            <div className="py-12 text-center text-xs text-vibe-ink-muted">
              No readers in this circle yet. Complete your daily reading commitment to be featured!
            </div>
          ) : (
            <div className="space-y-2.5">
              {displayReaders.map((reader) => (
                <div
                  key={reader.userId}
                  className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 sm:px-4 rounded-[18px] transition-colors ${
                    reader.isCurrentUser
                      ? 'bg-vibe-accent-subtle/75 ring-1 ring-vibe-accent/25'
                      : 'bg-[#F5F2EA]/75 hover:bg-[#ECE8DD] dark:bg-vibe-card-subtle dark:hover:bg-vibe-card-hover'
                  }`}
                >
                  {/* Left: Avatar & Reader info */}
                  <div className={`flex items-center gap-3.5 min-w-0 ${onViewUserProfile && reader.userId ? 'cursor-pointer group/reader' : ''}`}
                    onClick={() => reader.userId && onViewUserProfile?.(reader.userId)}
                    title={onViewUserProfile ? `View ${reader.fullName}'s profile` : undefined}>
                    <div className="relative flex-shrink-0">
                      {reader.avatarUrl ? (
                        <img
                          src={reader.avatarUrl}
                          alt={reader.fullName}
                          className="w-10 h-10 rounded-full object-cover ring-1 ring-black/10 dark:ring-white/10"
                        />
                      ) : (
                        <div className="w-10 h-10 rounded-full bg-vibe-accent text-amber-300 dark:bg-vibe-accent dark:text-[#064E3B] flex items-center justify-center font-semibold text-xs">
                          {reader.initials}
                        </div>
                      )}
                      {reader.isCurrentlyReading && (
                        <span
                          className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-vibe-accent border-2 border-vibe-card"
                          title="Currently reading"
                        />
                      )}
                    </div>

                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="text-xs sm:text-sm font-semibold text-vibe-ink truncate">
                          {reader.fullName}
                        </p>
                        {reader.isCurrentUser && (
                          <span className="text-[10px] font-sans font-bold text-vibe-accent bg-vibe-card px-2 py-0.5 rounded-full">
                            YOU
                          </span>
                        )}
                        {reader.isCurrentlyReading && (
                          <span className="hidden sm:inline-flex items-center gap-1 text-[10px] font-sans text-vibe-accent">
                            reading {reader.currentlyReadingBook || 'in session'}
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-vibe-ink-muted truncate">
                        @{reader.username} · Daily Plan: <span className="font-sans tabular-nums">{reader.dailyGoalMinutes}m</span>
                      </p>
                    </div>
                  </div>

                  {/* Right: Personal Consistency Stats */}
                  <div className="flex items-center justify-between w-full sm:w-auto sm:justify-end gap-3 sm:gap-5 pt-2 sm:pt-0 border-t sm:border-t-0 border-black/[0.06] dark:border-white/[0.08]">
                    {/* Goal Completion */}
                    <div className="text-left sm:text-right">
                      <span className="font-sans text-xs sm:text-sm font-semibold tabular-nums text-vibe-accent block">
                        {reader.goalCompletionPercent}% of daily plan
                      </span>
                      <span className="text-[10.5px] font-sans tabular-nums text-vibe-ink-muted">
                        {reader.todayMinutesRead}m completed
                      </span>
                    </div>

                    {/* Streak Counter */}
                    <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-vibe-card text-amber-600 dark:text-amber-400 font-sans text-xs font-semibold tabular-nums shrink-0">
                      <Flame className="w-3.5 h-3.5 fill-current" />
                      <span>{reader.currentStreak}d</span>
                    </div>

                    {/* Milestone indicator */}
                    <span className="hidden md:inline-flex items-center gap-1 text-[11px] font-medium text-vibe-accent">
                      <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                      Fulfilled
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

    </div>
  );
};
