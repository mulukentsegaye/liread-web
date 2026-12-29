import React, { useEffect, useState } from 'react';
import { useAuthStore } from '../../stores/authStore';
import { useTimerStore } from '../../stores/timerStore';
import { coReadingService } from '../../services/coReadingService';
import { LiveCoReader } from '../../types';
import { FEATURE_FLAGS } from '../../utils/featureFlags';

interface LiveCoReadingCardProps {
  variant?: 'card' | 'embedded' | 'compact';
  onViewUserProfile?: (userId: string) => void;
  className?: string;
}

/**
 * Shared Live Co-Reading presence widget displaying readers currently in focus sessions.
 * Reused across SidebarRight, ExploreView, and TabletSummaryBar without duplicating subscriptions.
 */
export const LiveCoReadingCard: React.FC<LiveCoReadingCardProps> = ({
  variant = 'card',
  onViewUserProfile,
  className = '',
}) => {
  const { user } = useAuthStore();
  const { isRunning, bookTitle: activeTimerBook } = useTimerStore();
  const [liveCoReaders, setLiveCoReaders] = useState<LiveCoReader[]>([]);

  useEffect(() => {
    let mounted = true;
    const unsubscribe = coReadingService.subscribe((readers) => {
      if (mounted) {
        setLiveCoReaders(readers);
      }
    });
    return () => {
      mounted = false;
      unsubscribe();
    };
  }, []);

  const isLocalUserInList = liveCoReaders.some(
    (r) => r.isCurrentUser || (user?.id && r.userId === user.id)
  );

  const effectiveCoReaders: LiveCoReader[] =
    isRunning && activeTimerBook && !isLocalUserInList
      ? [
          {
            userId: user?.id || 'you',
            username: user?.username || 'you',
            fullName: user?.fullName || 'You',
            initials: 'YOU',
            avatarUrl: user?.avatarUrl,
            bookTitle: activeTimerBook,
            sessionStartedMinutesAgo: 1,
            isCurrentUser: true,
          },
          ...liveCoReaders,
        ]
      : liveCoReaders;

  const canOpenProfile = FEATURE_FLAGS.ENABLE_SOCIAL_PROFILE_UI && Boolean(onViewUserProfile);
  const maxItems = variant === 'compact' ? 3 : 4;

  const wrapperClass =
    variant === 'card'
      ? `editorial-card p-5 transition-colors duration-150 space-y-3 ${className}`
      : variant === 'embedded'
      ? `space-y-3.5 pt-2 border-t border-vibe-border/50 ${className}`
      : `space-y-2.5 ${className}`;

  return (
    <div className={wrapperClass}>
      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="relative flex h-2 w-2 flex-shrink-0">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
              <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
            </span>
            {variant === 'embedded' ? (
              <h3 className="font-display text-lg sm:text-[20px] font-normal text-[#1E2022] dark:text-slate-100">
                Live Co-Reading
              </h3>
            ) : (
              <h2 className="font-sans text-[11px] font-medium uppercase tracking-wider text-vibe-ink">
                Live Co-Reading
              </h2>
            )}
          </div>
          <span className="font-sans tabular-nums text-[10.5px] font-semibold text-vibe-accent bg-vibe-accent-subtle px-2.5 py-0.5 rounded-full flex-shrink-0">
            {effectiveCoReaders.length} active
          </span>
        </div>

        <p className="text-[11px] text-vibe-ink-muted">
          Readers currently in quiet focus sessions
        </p>
      </div>

      {effectiveCoReaders.length === 0 ? (
        <div className="rounded-[16px] bg-[#F5F2EA] dark:bg-vibe-card-subtle p-4 text-xs text-vibe-ink-muted leading-relaxed">
          No readers co-reading right now. Start your focus timer to appear here live.
        </div>
      ) : (
        <div className="relative pl-4 space-y-2.5 pt-1 before:content-[''] before:absolute before:left-[11px] before:top-2.5 before:bottom-2.5 before:border-l before:border-dashed before:border-vibe-border">
          {effectiveCoReaders.slice(0, maxItems).map((reader) => (
            <div
              key={reader.userId}
              onClick={() => canOpenProfile && reader.userId && onViewUserProfile?.(reader.userId)}
              className={`relative flex items-center gap-2.5 p-1.5 -ml-4 rounded-full hover:bg-vibe-card-subtle transition-colors group ${
                canOpenProfile && reader.userId ? 'cursor-pointer' : ''
              }`}
              title={
                canOpenProfile && reader.userId
                  ? `View ${reader.fullName}'s profile`
                  : undefined
              }
            >
              {reader.avatarUrl ? (
                <img
                  src={reader.avatarUrl}
                  alt={reader.fullName}
                  className="w-6 h-6 rounded-full object-cover ring-2 ring-vibe-card border border-vibe-border flex-shrink-0"
                />
              ) : (
                <div className="w-6 h-6 rounded-full ring-2 ring-vibe-card bg-vibe-accent text-white flex items-center justify-center text-[10px] font-bold flex-shrink-0">
                  {reader.initials}
                </div>
              )}
              <div className="min-w-0 flex-1">
                <p className="text-xs font-medium text-vibe-ink truncate">
                  {reader.fullName}
                </p>
                <p className="text-[10px] text-vibe-ink-muted truncate">
                  reading <span className="font-medium text-vibe-ink">{reader.bookTitle}</span>
                </p>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
