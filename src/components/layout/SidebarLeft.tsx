import React from 'react';
import {
  Compass,
  MessageSquare,
  Clock,
  BarChart3,
  Users,
  Library,
  Bookmark,
  HelpCircle,
  SlidersHorizontal,
  Settings,
  LogOut,
  LogIn,
  LucideIcon,
} from 'lucide-react';
import { useAuthStore } from '../../stores/authStore';
import { useNoticeStore } from '../../stores/noticeStore';
import { getUserAvatar } from '../../utils/avatar';
import { FEATURE_FLAGS } from '../../utils/featureFlags';

export type NavigationTab =
  | 'feed'
  | 'explore'
  | 'timer'
  | 'analytics'
  | 'sanctuary'
  | 'leaderboard'
  | 'bookshelf'
  | 'saved'
  | 'book_details'
  | 'profile';

interface SidebarLeftProps {
  activeTab: NavigationTab;
  onTabChange: (tab: NavigationTab) => void;
  onAdjustGoal?: () => void;
  onGoToLanding?: () => void;
  onGoToLogin?: () => void;
  collapsed?: boolean;
}

export const SidebarLeft: React.FC<SidebarLeftProps> = ({
  activeTab,
  onTabChange,
  onAdjustGoal,
  onGoToLogin,
}) => {
  const { user, isGuest, isAuthenticated, signOut, openAuthModal } = useAuthStore();
  const { openInfoModal } = useNoticeStore();

  const primaryItems: Array<{
    id: NavigationTab;
    label: string;
    icon: LucideIcon;
    badge?: number;
  }> = [
    ...(FEATURE_FLAGS.ENABLE_FEED_UI
      ? [{ id: 'feed' as NavigationTab, label: 'Feed', icon: MessageSquare }]
      : []),
    { id: 'explore', label: 'Explore', icon: Compass },
    {
      id: 'bookshelf',
      label: 'Bookshelf',
      icon: Library,
      badge: user?.bookshelfCount ?? 0,
    },
    ...(FEATURE_FLAGS.ENABLE_FEED_UI
      ? [
          {
            id: 'saved' as NavigationTab,
            label: 'Saved',
            icon: Bookmark,
            badge: user?.savedPassagesCount ?? 0,
          },
        ]
      : []),
    { id: 'timer', label: 'Focus Timer', icon: Clock },
    { id: 'analytics', label: 'Analytics', icon: BarChart3 },
    ...(FEATURE_FLAGS.ENABLE_COMMUNITY_UI
      ? [{ id: 'sanctuary' as NavigationTab, label: 'Community', icon: Users }]
      : []),
  ];

  const handleAuthAction = async () => {
    if (isAuthenticated && !isGuest) {
      await signOut();
      return;
    }
    if (onGoToLogin) {
      onGoToLogin();
    } else {
      openAuthModal('signin');
    }
  };

  return (
    <aside
      aria-label="Primary Workspace Navigation"
      className="hidden md:flex relative z-30 flex-col items-center justify-between w-[72px] lg:w-[76px] flex-shrink-0 pt-1 pb-2 select-none overflow-visible"
    >
      {/* Top & Mid Pods */}
      <div className="flex flex-col items-center gap-3.5">
        {/* Pod 1: Core Workspace Navigation (No category headers, spacious 48px pill buttons) */}
        <nav
          aria-label="Main Tabs"
          className="bento-pill-pod rounded-full p-2 flex flex-col items-center gap-2"
        >
          {primaryItems.map((item) => {
            const Icon = item.icon;
            const isActive =
              activeTab === item.id ||
              (item.id === 'sanctuary' && activeTab === 'leaderboard');
            const hasBadge = item.badge !== undefined && item.badge > 0;
            const tooltipText = hasBadge ? `${item.label} (${item.badge})` : item.label;

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onTabChange(item.id)}
                title={tooltipText}
                aria-label={tooltipText}
                aria-current={isActive ? 'page' : undefined}
                className={`group relative w-12 h-12 rounded-full flex items-center justify-center transition-all duration-200 cursor-pointer ${
                  isActive
                    ? 'bg-[#181A1C] text-white dark:bg-vibe-accent dark:text-[#064E3B] shadow-[0_10px_22px_-8px_rgba(24,26,28,0.45)] scale-[1.02]'
                    : 'text-vibe-ink-secondary hover:text-vibe-ink hover:bg-vibe-card-subtle'
                }`}
              >
                <Icon
                  className={`w-[19px] h-[19px] transition-transform duration-150 ${
                    isActive ? 'text-amber-300 dark:text-[#064E3B]' : 'group-hover:scale-105'
                  }`}
                  strokeWidth={isActive ? 2.1 : 1.75}
                />

                {hasBadge && (
                  <span
                    className={`absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full font-mono text-[10px] font-semibold flex items-center justify-center ring-2 ring-vibe-card ${
                      isActive
                        ? 'bg-vibe-accent text-white dark:bg-[#181A1C] dark:text-white'
                        : 'bg-[#181A1C] text-white dark:bg-vibe-accent dark:text-[#064E3B]'
                    }`}
                  >
                    {item.badge}
                  </span>
                )}

                <span className="hidden lg:flex opacity-0 group-hover:opacity-100 pointer-events-none absolute left-full ml-3 px-3 py-1.5 rounded-full bg-[#181A1C] dark:bg-vibe-card text-white dark:text-vibe-ink text-[11px] font-medium whitespace-nowrap shadow-lg transition-opacity duration-150 z-50 border border-black/10 dark:border-vibe-border">
                  {tooltipText}
                </span>
              </button>
            );
          })}
        </nav>

        {/* Pod 2: Utility Controls (Goal, Help & Guide, Account Settings) */}
        <div className="bento-pill-pod rounded-full p-2 flex flex-col items-center gap-2">
          {onAdjustGoal && (
            <button
              type="button"
              onClick={onAdjustGoal}
              title="Daily reading goal"
              aria-label="Adjust daily reading goal"
              className="group relative w-11 h-11 rounded-full flex items-center justify-center text-vibe-ink-secondary hover:text-vibe-ink hover:bg-vibe-card-subtle transition-colors cursor-pointer"
            >
              <SlidersHorizontal className="w-[18px] h-[18px]" strokeWidth={1.75} />
              <span className="hidden lg:flex opacity-0 group-hover:opacity-100 pointer-events-none absolute left-full ml-3 px-3 py-1.5 rounded-full bg-[#181A1C] dark:bg-vibe-card text-white dark:text-vibe-ink text-[11px] font-medium whitespace-nowrap shadow-lg transition-opacity duration-150 z-50 border border-black/10 dark:border-vibe-border">
                Daily Goal
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={() => openInfoModal('help')}
            title={FEATURE_FLAGS.ENABLE_COMMUNITY_UI ? 'Help & community' : 'Help & guide'}
            aria-label={FEATURE_FLAGS.ENABLE_COMMUNITY_UI ? 'Help & community' : 'Help & guide'}
            className="group relative w-11 h-11 rounded-full flex items-center justify-center text-vibe-ink-secondary hover:text-vibe-ink hover:bg-vibe-card-subtle transition-colors cursor-pointer"
          >
            <HelpCircle className="w-[18px] h-[18px]" strokeWidth={1.75} />
            <span className="hidden lg:flex opacity-0 group-hover:opacity-100 pointer-events-none absolute left-full ml-3 px-3 py-1.5 rounded-full bg-[#181A1C] dark:bg-vibe-card text-white dark:text-vibe-ink text-[11px] font-medium whitespace-nowrap shadow-lg transition-opacity duration-150 z-50 border border-black/10 dark:border-vibe-border">
              {FEATURE_FLAGS.ENABLE_COMMUNITY_UI ? 'Help & community' : 'Help & guide'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => onTabChange('profile')}
            title="Profile & Settings"
            aria-label="Profile & Settings"
            className={`group relative w-11 h-11 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
              activeTab === 'profile'
                ? 'bg-vibe-accent-subtle text-vibe-accent'
                : 'text-vibe-ink-secondary hover:text-vibe-ink hover:bg-vibe-card-subtle'
            }`}
          >
            <Settings className="w-[18px] h-[18px]" strokeWidth={1.75} />
            <span className="hidden lg:flex opacity-0 group-hover:opacity-100 pointer-events-none absolute left-full ml-3 px-3 py-1.5 rounded-full bg-[#181A1C] dark:bg-vibe-card text-white dark:text-vibe-ink text-[11px] font-medium whitespace-nowrap shadow-lg transition-opacity duration-150 z-50 border border-black/10 dark:border-vibe-border">
              Profile & Settings
            </span>
          </button>
        </div>
      </div>

      {/* Bottom Pod: Sign Out / Sign In + Reader Avatar */}
      <div className="bento-pill-pod rounded-full p-2 flex flex-col items-center gap-2 mt-3">
        <button
          type="button"
          onClick={handleAuthAction}
          title={isAuthenticated && !isGuest ? 'Sign out' : 'Sign in or create account'}
          aria-label={isAuthenticated && !isGuest ? 'Sign out' : 'Sign in or create account'}
          className="group relative w-11 h-11 rounded-full flex items-center justify-center text-vibe-ink-secondary hover:text-vibe-ink hover:bg-vibe-card-subtle transition-colors cursor-pointer"
        >
          {isAuthenticated && !isGuest ? (
            <LogOut className="w-[18px] h-[18px]" strokeWidth={1.75} />
          ) : (
            <LogIn className="w-[18px] h-[18px]" strokeWidth={1.75} />
          )}
          <span className="hidden lg:flex opacity-0 group-hover:opacity-100 pointer-events-none absolute left-full ml-3 px-3 py-1.5 rounded-full bg-[#181A1C] dark:bg-vibe-card text-white dark:text-vibe-ink text-[11px] font-medium whitespace-nowrap shadow-lg transition-opacity duration-150 z-50 border border-black/10 dark:border-vibe-border">
            {isAuthenticated && !isGuest ? 'Sign Out' : 'Sign In'}
          </span>
        </button>

        <button
          type="button"
          onClick={() => onTabChange('profile')}
          title={`${user?.fullName ?? 'Guest Explorer'} — Profile`}
          aria-label="Open Reader Profile"
          className={`group relative w-11 h-11 rounded-full p-0.5 transition-all cursor-pointer ${
            activeTab === 'profile'
              ? 'ring-2 ring-vibe-accent ring-offset-2 ring-offset-vibe-card'
              : 'hover:ring-2 hover:ring-vibe-border'
          }`}
        >
          <img
            src={getUserAvatar(user)}
            alt={user?.fullName ?? 'Guest'}
            className="w-full h-full rounded-full object-cover"
          />
          <span className="hidden lg:flex opacity-0 group-hover:opacity-100 pointer-events-none absolute left-full bottom-1 ml-3 px-3 py-1.5 rounded-full bg-[#181A1C] dark:bg-vibe-card text-white dark:text-vibe-ink text-[11px] font-medium whitespace-nowrap shadow-lg transition-opacity duration-150 z-50 border border-black/10 dark:border-vibe-border">
            {user?.fullName ?? 'Guest Explorer'}
          </span>
        </button>
      </div>
    </aside>
  );
};
