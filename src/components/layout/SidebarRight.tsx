import React, { useState, useEffect } from 'react';
import { SlidersHorizontal, Flame, Check, Bookmark, Quote } from 'lucide-react';
import { ElongatedArrowSvg } from '../ui/EditorialElements';
import { useAuthStore } from '../../stores/authStore';
import { useTimerStore } from '../../stores/timerStore';
import { sanctuaryService } from '../../services/sanctuaryService';
import { sessionsService } from '../../services/sessionsService';
import { WeeklyCuratorInsight } from '../../types';
import { LiveCoReadingCard } from '../coReading/LiveCoReadingCard';
import { FEATURE_FLAGS } from '../../utils/featureFlags';

interface SidebarRightProps {
  onViewLeaderboard?: () => void;
  onAdjustGoal?: () => void;
  onViewUserProfile?: (userId: string) => void;
}

export const SidebarRight: React.FC<SidebarRightProps> = ({ 
  onViewLeaderboard,
  onAdjustGoal,
  onViewUserProfile 
}) => {
  const { user, todayMinutesRead, isGuest } = useAuthStore();

  const [weeklyCurators, setWeeklyCurators] = useState<WeeklyCuratorInsight[]>([]);
  const [streakDays, setStreakDays] = useState<{ day: string; completed: boolean; isToday?: boolean }[]>([]);

  useEffect(() => {
    if (!FEATURE_FLAGS.ENABLE_COMMUNITY_UI) return;
    let mounted = true;

    // Fetch initial weekly curators when community UI is active
    sanctuaryService.getWeeklyCurators().then((curators) => {
      if (mounted) setWeeklyCurators(curators || []);
    }).catch(() => {});

    return () => {
      mounted = false;
    };
  }, []);

  // Build the 7-day streak strip from the user's actual logged sessions
  useEffect(() => {
    let mounted = true;
    if (!user || isGuest) {
      setStreakDays(['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((day, i) => ({ day, completed: false, isToday: i === 6 })));
      return () => { mounted = false; };
    }
    sessionsService.getUserSessions(user.id, 60).then((rows) => {
      if (!mounted) return;
      const dates = new Set(rows.map((r) => r.sessionDate));
      const days = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
      const list = days.map((day, i) => {
        const d = new Date();
        d.setDate(d.getDate() - (6 - i));
        const iso = d.toISOString().split('T')[0];
        return { day, completed: dates.has(iso), isToday: i === 6 };
      });
      setStreakDays(list);
    }).catch(() => {});
    return () => { mounted = false; };
  }, [user?.id, isGuest, todayMinutesRead]);

  const goal = user?.dailyGoalMinutes || 30;
  const progressPercent = Math.min(100, Math.round((todayMinutesRead / goal) * 100));
  const minutesLeft = Math.max(0, goal - todayMinutesRead);

  const size = 136;
  const strokeWidth = 8;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (circumference * (progressPercent / 100));

  return (
    <aside className="hidden xl:block w-80 xl:w-[340px] flex-shrink-0 space-y-5 pt-1 pb-24 h-full overflow-y-auto overscroll-contain select-none transition-colors duration-300">
      
      {/* 1. Daily Reading Goal Card (Personal rhythm & self-tracking) */}
      <div className="editorial-card p-5 transition-colors duration-150">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <span className="w-1.5 h-1.5 rounded-full bg-vibe-accent" />
            <h2 className="font-sans text-[11px] font-medium uppercase tracking-wider text-vibe-ink">
              Today's Commitment
            </h2>
          </div>
          <button 
            onClick={onAdjustGoal}
            className="w-8 h-8 flex items-center justify-center text-vibe-ink-muted hover:text-vibe-ink transition-colors rounded-full bg-[#F5F2EA] hover:bg-[#ECE8DD] dark:bg-vibe-card-subtle dark:hover:bg-vibe-card-hover cursor-pointer"
            title="Adjust daily reading plan"
            aria-label="Adjust reading commitment"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="flex flex-col items-center justify-center my-3">
          <div className="relative flex items-center justify-center" style={{ width: size, height: size }}>
            <svg width={size} height={size} className="transform -rotate-90 drop-shadow-xs">
              <circle cx={size / 2} cy={size / 2} r={radius} className="stroke-vibe-border" strokeWidth={strokeWidth} fill="transparent" />
              <circle cx={size / 2} cy={size / 2} r={radius} className="stroke-vibe-accent transition-all duration-1000 ease-out" strokeWidth={strokeWidth} strokeDasharray={circumference} strokeDashoffset={strokeDashoffset} strokeLinecap="round" fill="transparent" />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
              <span className="font-sans text-3xl font-semibold text-vibe-ink leading-none tracking-tight tabular-nums">{todayMinutesRead}</span>
              <span className="font-sans text-[11px] font-medium text-vibe-ink-muted mt-1 tabular-nums">of {goal} min</span>
            </div>
          </div>

          <div className="text-center mt-2.5">
            <p className="text-xs font-medium text-vibe-ink">
              {progressPercent >= 100 ? 'Daily plan completed! 🎉' : `${minutesLeft} min remaining today`}
            </p>
            <p className="text-[11px] text-vibe-ink-muted mt-0.5 font-sans tabular-nums">
              {progressPercent >= 100
                ? FEATURE_FLAGS.ENABLE_COMMUNITY_UI
                  ? 'In the Consistent Circle'
                  : 'Daily reading goal reached'
                : `${progressPercent}% of personal target`}
            </p>
          </div>
        </div>

        {/* Streak Strip */}
        <div className="mt-4 rounded-[18px] bg-[#F5F2EA] dark:bg-vibe-card-subtle p-3.5">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <div className="w-6 h-6 rounded-full bg-amber-500/15 text-amber-500 flex items-center justify-center">
                <Flame className="w-3.5 h-3.5 fill-current" />
              </div>
              <span className="text-xs font-semibold text-vibe-ink font-sans tabular-nums">
                {user?.currentStreak ?? 0}-day streak
              </span>
            </div>
            <span className="text-[10.5px] font-sans font-semibold text-vibe-accent bg-vibe-card px-2.5 py-0.5 rounded-full">
              {(user?.currentStreak ?? 0) > 0 ? 'Active' : 'Start today'}
            </span>
          </div>

          <div className="flex items-center justify-between gap-1 pt-0.5">
            {streakDays.map((item, idx) => (
              <div key={idx} className="flex flex-col items-center gap-1.5 flex-1">
                <span className="text-[10px] font-medium text-vibe-ink-muted font-sans">{item.day}</span>
                <div 
                  className={`w-6 h-6 rounded-full flex items-center justify-center transition-all ${
                    item.isToday 
                      ? 'bg-vibe-accent text-amber-300 dark:bg-vibe-accent dark:text-[#064E3B] shadow-xs' 
                      : item.completed 
                      ? 'bg-vibe-accent text-white dark:text-[#064E3B]' 
                      : 'bg-vibe-card text-vibe-ink-muted/50 border border-black/[0.05] dark:border-white/[0.06]'
                  }`}
                  title={`${item.day}: ${item.completed ? 'Completed' : 'Not read'}`}
                >
                  <Check className="w-3 h-3 stroke-[2.5]" />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* 2. Live Co-Reading Presence Widget */}
      <LiveCoReadingCard variant="card" onViewUserProfile={onViewUserProfile} />

      {/* 3. Top Wisdom Shared (Weekly Curators) — Hidden when community UI is off */}
      {FEATURE_FLAGS.ENABLE_COMMUNITY_UI && (
        <div className="editorial-card p-5 transition-colors duration-150 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Bookmark className="w-3.5 h-3.5 text-amber-500" />
              <h2 className="font-sans text-[11px] font-medium uppercase tracking-wider text-vibe-ink">
                Top Community Notes
              </h2>
            </div>
            <span className="text-[10px] font-sans text-vibe-ink-muted">Most Saved</span>
          </div>
          <p className="text-[11px] text-vibe-ink-muted">Insights & takeaways bookmarked by the community</p>

          <div className="space-y-2.5 pt-1">
            {weeklyCurators.length === 0 ? (
              <p className="text-xs text-vibe-ink-muted py-2 italic">No curated insights yet this week.</p>
            ) : (
              weeklyCurators.slice(0, 2).map((curator) => (
                <div
                  key={curator.id}
                  onClick={() => curator.userId && onViewUserProfile?.(curator.userId)}
                  className={`p-3.5 rounded-[16px] bg-[#F5F2EA] dark:bg-vibe-card-subtle space-y-1.5 transition-colors ${onViewUserProfile && curator.userId ? 'cursor-pointer hover:bg-[#ECE8DD] dark:hover:bg-vibe-card-hover' : ''}`}
                  title={onViewUserProfile && curator.userId ? `View ${curator.authorName}'s profile` : undefined}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-vibe-ink truncate">{curator.authorName}</span>
                    <span className="font-sans tabular-nums text-[10px] font-semibold text-amber-600 dark:text-amber-400 flex items-center gap-1">
                      <Bookmark className="w-3 h-3 fill-current" />
                      {curator.savedCount}
                    </span>
                  </div>
                  <p className="font-serif italic text-xs text-vibe-ink-secondary line-clamp-2 leading-relaxed">
                    "{curator.quoteOrInsight}"
                  </p>
                  <p className="text-[10px] text-vibe-ink-muted truncate">
                    — {curator.bookTitle}
                  </p>
                </div>
              ))
            )}
          </div>

          <div className="pt-2 border-t border-vibe-border-subtle">
            <button
              type="button"
              onClick={onViewLeaderboard}
              className="w-full py-2 px-3 inline-flex items-center justify-between text-xs font-semibold text-vibe-accent hover:text-vibe-accent-hover transition-all group cursor-pointer"
            >
              <span>Join Community</span>
              <ElongatedArrowSvg className="w-10 h-3 transition-transform duration-300 group-hover:translate-x-1" />
            </button>
          </div>
        </div>
      )}

    </aside>
  );
};
