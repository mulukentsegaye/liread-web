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
  onSignOut?: () => void;
  collapsed?: boolean;
}

export const SidebarLeft: React.FC<SidebarLeftProps> = ({
  activeTab,
  onTabChange,
  onAdjustGoal,
  onSignOut,
  collapsed = true,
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
      onSignOut?.();
      return;
    }
    openAuthModal('signin');
  };

  const podContainerClass = `bento-pill-pod flex flex-col transition-all duration-200 ${
    collapsed
      ? 'rounded-full p-1.5 items-center gap-1.5'
      : 'rounded-[22px] p-2 items-stretch gap-1'
  }`;

  const utilityBtnBase = `group relative flex items-center text-vibe-ink-secondary hover:text-vibe-ink hover:bg-vibe-card-subtle transition-colors cursor-pointer ${
    collapsed
      ? 'w-9 h-9 rounded-full justify-center'
      : 'w-full h-9 px-3 rounded-[14px] justify-start gap-2.5 text-[12.5px] font-medium'
  }`;

  return (
    <aside
      aria-label="Primary Workspace Navigation"
      className={`hidden md:flex relative z-30 flex-col justify-between flex-shrink-0 pt-1 pb-2 select-none overflow-visible transition-all duration-200 ${
        collapsed ? 'w-[60px] lg:w-[64px] items-center' : 'w-[196px] lg:w-[208px] items-stretch'
      }`}
    >
      {/* Top & Mid Pods */}
      <div className={`flex flex-col gap-3 ${collapsed ? 'items-center' : 'items-stretch'}`}>
        {/* Pod 1: Core Workspace Navigation (No category headers) */}
        <nav aria-label="Main Tabs" className={podContainerClass}>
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
                title={collapsed ? tooltipText : undefined}
                aria-label={tooltipText}
                aria-current={isActive ? 'page' : undefined}
                className={`group relative flex items-center transition-all duration-200 cursor-pointer ${
                  collapsed
                    ? 'w-10 h-10 rounded-full justify-center'
                    : 'w-full h-9 px-3 rounded-[14px] justify-between gap-2 text-[13px] font-medium'
                } ${
                  isActive
                    ? 'bg-vibe-accent text-white dark:bg-vibe-accent dark:text-[#064E3B] shadow-[0_8px_18px_-8px_rgba(45,106,79,0.42)]'
                    : 'text-vibe-ink-secondary hover:text-vibe-ink hover:bg-vibe-card-subtle'
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <Icon
                    className={`w-[17px] h-[17px] flex-shrink-0 transition-transform duration-150 ${
                      isActive ? 'text-amber-300 dark:text-[#064E3B]' : 'group-hover:scale-105'
                    }`}
                    strokeWidth={isActive ? 2.1 : 1.75}
                  />
                  {!collapsed && <span className="truncate">{item.label}</span>}
                </span>

                {hasBadge && collapsed && (
                  <span
                    className={`absolute -top-0.5 -right-0.5 min-w-[16px] h-[16px] px-1 rounded-full font-sans tabular-nums text-[9.5px] font-semibold flex items-center justify-center ring-2 ring-vibe-card ${
                      isActive
                        ? 'bg-white text-vibe-accent dark:bg-[#064E3B] dark:text-white'
                        : 'bg-vibe-accent text-white dark:bg-vibe-accent dark:text-[#064E3B]'
                    }`}
                  >
                    {item.badge}
                  </span>
                )}

                {hasBadge && !collapsed && (
                  <span
                    className={`min-w-[20px] h-5 px-1.5 rounded-full font-sans tabular-nums text-[10px] font-semibold flex items-center justify-center ${
                      isActive
                        ? 'bg-white/20 text-white dark:bg-[#064E3B]/20 dark:text-[#064E3B]'
                        : 'bg-[#F5F2EA] dark:bg-vibe-card-subtle text-vibe-ink-secondary'
                    }`}
                  >
                    {item.badge}
                  </span>
                )}

                {collapsed && (
                  <span className="hidden lg:flex opacity-0 group-hover:opacity-100 pointer-events-none absolute left-full ml-3 px-3 py-1.5 rounded-full bg-vibe-accent dark:bg-vibe-card text-white dark:text-vibe-ink text-[11px] font-medium whitespace-nowrap shadow-lg transition-opacity duration-150 z-50 border border-[#22533D]/20 dark:border-vibe-border">
                    {tooltipText}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Pod 2: Utility Controls (Goal, Help & Guide, Account Settings) */}
        <div className={podContainerClass}>
          {onAdjustGoal && (
            <button
              type="button"
              onClick={onAdjustGoal}
              title={collapsed ? 'Daily reading goal' : undefined}
              aria-label="Adjust daily reading goal"
              className={utilityBtnBase}
            >
              <SlidersHorizontal className="w-[16px] h-[16px] flex-shrink-0" strokeWidth={1.75} />
              {!collapsed && <span className="truncate">Daily Goal</span>}
              {collapsed && (
                <span className="hidden lg:flex opacity-0 group-hover:opacity-100 pointer-events-none absolute left-full ml-3 px-3 py-1.5 rounded-full bg-vibe-accent dark:bg-vibe-card text-white dark:text-vibe-ink text-[11px] font-medium whitespace-nowrap shadow-lg transition-opacity duration-150 z-50 border border-[#22533D]/20 dark:border-vibe-border">
                  Daily Goal
                </span>
              )}
            </button>
          )}

          <button
            type="button"
            onClick={() => openInfoModal('help')}
            title={collapsed ? (FEATURE_FLAGS.ENABLE_COMMUNITY_UI ? 'Help & community' : 'Help & guide') : undefined}
            aria-label={FEATURE_FLAGS.ENABLE_COMMUNITY_UI ? 'Help & community' : 'Help & guide'}
            className={utilityBtnBase}
          >
            <HelpCircle className="w-[16px] h-[16px] flex-shrink-0" strokeWidth={1.75} />
            {!collapsed && (
              <span className="truncate">
                {FEATURE_FLAGS.ENABLE_COMMUNITY_UI ? 'Help & community' : 'Help & guide'}
              </span>
            )}
            {collapsed && (
              <span className="hidden lg:flex opacity-0 group-hover:opacity-100 pointer-events-none absolute left-full ml-3 px-3 py-1.5 rounded-full bg-vibe-accent dark:bg-vibe-card text-white dark:text-vibe-ink text-[11px] font-medium whitespace-nowrap shadow-lg transition-opacity duration-150 z-50 border border-[#22533D]/20 dark:border-vibe-border">
                {FEATURE_FLAGS.ENABLE_COMMUNITY_UI ? 'Help & community' : 'Help & guide'}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => onTabChange('profile')}
            title={collapsed ? 'Profile & Settings' : undefined}
            aria-label="Profile & Settings"
            className={`group relative flex items-center transition-colors cursor-pointer ${
              collapsed
                ? 'w-9 h-9 rounded-full justify-center'
                : 'w-full h-9 px-3 rounded-[14px] justify-start gap-2.5 text-[12.5px] font-medium'
            } ${
              activeTab === 'profile'
                ? 'bg-[#F5F2EA] dark:bg-vibe-accent-subtle text-vibe-ink dark:text-vibe-accent'
                : 'text-vibe-ink-secondary hover:text-vibe-ink hover:bg-vibe-card-subtle'
            }`}
          >
            <Settings className="w-[16px] h-[16px] flex-shrink-0" strokeWidth={1.75} />
            {!collapsed && <span className="truncate">Settings</span>}
            {collapsed && (
              <span className="hidden lg:flex opacity-0 group-hover:opacity-100 pointer-events-none absolute left-full ml-3 px-3 py-1.5 rounded-full bg-vibe-accent dark:bg-vibe-card text-white dark:text-vibe-ink text-[11px] font-medium whitespace-nowrap shadow-lg transition-opacity duration-150 z-50 border border-[#22533D]/20 dark:border-vibe-border">
                Profile & Settings
              </span>
            )}
          </button>
        </div>
      </div>

      {/* Bottom Pod: Sign Out / Sign In + Reader Avatar */}
      <div className={`${podContainerClass} mt-3`}>
        <button
          type="button"
          onClick={handleAuthAction}
          title={collapsed ? (isAuthenticated && !isGuest ? 'Sign out' : 'Sign in or create account') : undefined}
          aria-label={isAuthenticated && !isGuest ? 'Sign out' : 'Sign in or create account'}
          className={utilityBtnBase}
        >
          {isAuthenticated && !isGuest ? (
            <LogOut className="w-[16px] h-[16px] flex-shrink-0" strokeWidth={1.75} />
          ) : (
            <LogIn className="w-[16px] h-[16px] flex-shrink-0" strokeWidth={1.75} />
          )}
          {!collapsed && (
            <span className="truncate">{isAuthenticated && !isGuest ? 'Sign Out' : 'Sign In'}</span>
          )}
          {collapsed && (
            <span className="hidden lg:flex opacity-0 group-hover:opacity-100 pointer-events-none absolute left-full ml-3 px-3 py-1.5 rounded-full bg-vibe-accent dark:bg-vibe-card text-white dark:text-vibe-ink text-[11px] font-medium whitespace-nowrap shadow-lg transition-opacity duration-150 z-50 border border-[#22533D]/20 dark:border-vibe-border">
              {isAuthenticated && !isGuest ? 'Sign Out' : 'Sign In'}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => onTabChange('profile')}
          title={collapsed ? `${user?.fullName ?? 'Guest Explorer'} — Profile` : undefined}
          aria-label="Open Reader Profile"
          className={`group relative flex items-center transition-all cursor-pointer ${
            collapsed
              ? `w-9 h-9 rounded-full p-0.5 justify-center ${
                  activeTab === 'profile'
                    ? 'ring-2 ring-vibe-accent ring-offset-2 ring-offset-vibe-card'
                    : 'hover:ring-2 hover:ring-vibe-border'
                }`
              : `w-full px-2 py-1.5 rounded-xl justify-start gap-2.5 text-left ${
                  activeTab === 'profile'
                    ? 'bg-vibe-accent-subtle text-vibe-accent'
                    : 'hover:bg-vibe-card-subtle'
                }`
          }`}
        >
          <img
            src={getUserAvatar(user)}
            alt={user?.fullName ?? 'Guest'}
            className={`${collapsed ? 'w-full h-full' : 'w-7 h-7 flex-shrink-0'} rounded-full object-cover`}
          />
          {!collapsed && (
            <div className="min-w-0 flex-1">
              <div className="text-[12.5px] font-medium text-vibe-ink truncate">
                {user?.fullName ?? 'Guest Explorer'}
              </div>
              <div className="text-[10.5px] text-vibe-ink-secondary truncate">
                {isGuest ? 'Guest mode' : 'View profile'}
              </div>
            </div>
          )}
          {collapsed && (
            <span className="hidden lg:flex opacity-0 group-hover:opacity-100 pointer-events-none absolute left-full bottom-1 ml-3 px-3 py-1.5 rounded-full bg-vibe-accent dark:bg-vibe-card text-white dark:text-vibe-ink text-[11px] font-medium whitespace-nowrap shadow-lg transition-opacity duration-150 z-50 border border-[#22533D]/20 dark:border-vibe-border">
              {user?.fullName ?? 'Guest Explorer'}
            </span>
          )}
        </button>
      </div>
    </aside>
  );
};
