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
  ChevronsUpDown,
  Quote,
  LucideIcon,
} from 'lucide-react';
import { useAuthStore } from '../../stores/authStore';
import { useNoticeStore } from '../../stores/noticeStore';
import { getUserAvatar } from '../../utils/avatar';
import { VibeTriggerButton } from '../theme/VibeTriggerButton';
import { FEATURE_FLAGS } from '../../utils/featureFlags';

export type NavigationTab = 'feed' | 'explore' | 'timer' | 'analytics' | 'sanctuary' | 'leaderboard' | 'bookshelf' | 'saved' | 'book_details' | 'profile';

interface SidebarLeftProps {
  activeTab: NavigationTab;
  onTabChange: (tab: NavigationTab) => void;
  onGoToLanding?: () => void;
  onGoToLogin?: () => void;
  collapsed?: boolean;
}

export const SidebarLeft: React.FC<SidebarLeftProps> = ({
  activeTab,
  onTabChange,
  collapsed = false,
}) => {
  const { user, isGuest, isAuthenticated } = useAuthStore();
  const { openInfoModal } = useNoticeStore();

  const navSections: Array<{
    title: string;
    items: Array<{
      id: NavigationTab;
      label: string;
      icon: LucideIcon;
      badge?: number;
    }>;
  }> = [
    {
      title: 'Discover',
      items: [
        ...(FEATURE_FLAGS.ENABLE_FEED_UI
          ? [{ id: 'feed' as NavigationTab, label: 'Feed', icon: MessageSquare }]
          : []),
        { id: 'explore', label: 'Explore', icon: Compass },
      ],
    },
    {
      title: 'Library',
      items: [
        { id: 'bookshelf', label: 'Bookshelf', icon: Library, badge: user?.bookshelfCount ?? 0 },
        ...(FEATURE_FLAGS.ENABLE_FEED_UI
          ? [{ id: 'saved' as NavigationTab, label: 'Saved', icon: Bookmark, badge: user?.savedPassagesCount ?? 0 }]
          : []),
      ],
    },
    {
      title: 'Habits',
      items: [
        { id: 'timer', label: 'Timer', icon: Clock },
        { id: 'analytics', label: 'Analytics', icon: BarChart3 },
        ...(FEATURE_FLAGS.ENABLE_COMMUNITY_UI
          ? [{ id: 'sanctuary' as NavigationTab, label: 'Community', icon: Users }]
          : []),
      ],
    },
  ];

  return (
    <aside
      className={`hidden md:flex flex-col justify-between h-full py-3.5 pb-4 flex-shrink-0 overflow-y-auto overflow-x-hidden overscroll-contain select-none border-r border-vibe-border/60 transition-all duration-300 ease-in-out ${
        collapsed
          ? 'w-16 px-1.5'
          : 'w-52 lg:w-52 xl:w-56 pr-3 pl-1'
      }`}
    >
      <div className="flex-shrink-0">
        {navSections.map((section, idx) => (
          <nav
            key={section.title}
            className={`${
              idx > 0 ? (collapsed ? 'mt-2.5 pt-2.5 border-t border-vibe-border/50' : 'mt-4 pt-1') : ''
            } space-y-0.5`}
          >
            {!collapsed && (
              <p className="px-3 text-[10.5px] font-mono font-medium tracking-widest uppercase text-vibe-ink-muted/60 mb-2 truncate">
                {section.title}
              </p>
            )}
            {section.items.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id || (item.id === 'sanctuary' && activeTab === 'leaderboard');
              const hasBadge = item.badge !== undefined && item.badge > 0;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onTabChange(item.id)}
                  title={collapsed && hasBadge ? `${item.label} (${item.badge})` : item.label}
                  aria-label={item.label}
                  className={`group relative flex items-center text-[13px] transition-all duration-150 cursor-pointer ${
                    collapsed
                      ? 'w-10 h-10 mx-auto justify-center px-0 rounded-full'
                      : 'w-full h-9 justify-between px-2.5 rounded-full'
                  } ${
                    isActive
                      ? collapsed
                        ? 'bg-vibe-accent text-white shadow-[0_6px_16px_-6px_rgba(45,106,79,0.5)]'
                        : 'text-vibe-ink font-semibold bg-vibe-card-subtle/80'
                      : 'text-vibe-ink-secondary font-normal hover:text-vibe-ink hover:bg-vibe-card-subtle/60'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className={`relative w-7 h-7 rounded-full flex items-center justify-center shrink-0 transition-colors ${
                        isActive && !collapsed
                          ? 'bg-vibe-accent text-white shadow-xs'
                          : isActive && collapsed
                          ? 'text-white'
                          : 'text-current group-hover:text-vibe-ink'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" strokeWidth={isActive ? 2 : 1.75} />
                      {collapsed && hasBadge && (
                        <span
                          className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-amber-500 ring-2 ring-vibe-bg"
                          aria-hidden="true"
                        />
                      )}
                    </div>
                    {!collapsed && <span className="truncate">{item.label}</span>}
                  </div>
                  {!collapsed && hasBadge && (
                    <span className={`inline-flex items-center justify-center min-w-[18px] h-4.5 px-1.5 rounded-full font-mono text-[10px] font-medium transition-colors ${
                      isActive ? 'bg-vibe-accent-subtle text-vibe-accent' : 'bg-vibe-card-subtle text-vibe-ink-muted border border-vibe-border'
                    }`}>
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        ))}

        {/* Subtle Daily Thought (Integrated, minimal) */}
        {!collapsed && (
          <div className="mx-2 mt-4 pt-3 border-t border-vibe-border/50">
            <div className="flex items-center gap-1.5 text-vibe-accent mb-1">
              <Quote className="w-3.5 h-3.5 text-vibe-accent" strokeWidth={1.5} />
              <span className="text-[10px] font-mono uppercase tracking-wider text-vibe-ink-muted/70">Daily Thought</span>
            </div>
            <p className="font-display italic text-xs text-vibe-ink/80 leading-relaxed font-normal">
              "A few pages a day. A whole world within."
            </p>
          </div>
        )}
      </div>

      {/* Sidebar Footer */}
      <div className="space-y-1 flex-shrink-0 border-t border-vibe-border pt-3 mt-4">
        {/* Help */}
        <button
          type="button"
          onClick={() => openInfoModal('help')}
          title={FEATURE_FLAGS.ENABLE_COMMUNITY_UI ? 'Help & community' : 'Help & guide'}
          aria-label={FEATURE_FLAGS.ENABLE_COMMUNITY_UI ? 'Help & community' : 'Help & guide'}
          className={`h-9 flex items-center text-[13px] font-normal text-vibe-ink-muted hover:text-vibe-ink hover:bg-vibe-card-subtle/70 rounded-[3px] transition-colors cursor-pointer ${
            collapsed ? 'w-10 mx-auto justify-center px-0' : 'w-full justify-start gap-2.5 px-3'
          }`}
        >
          <div className="w-5 h-5 flex items-center justify-center shrink-0">
            <HelpCircle className="w-4 h-4" strokeWidth={1.6} />
          </div>
          {!collapsed && (
            <span className="truncate">
              {FEATURE_FLAGS.ENABLE_COMMUNITY_UI ? 'Help & community' : 'Help & guide'}
            </span>
          )}
        </button>

        {/* Theme Toggle */}
        <VibeTriggerButton variant="sidebar" collapsed={collapsed} />

        {/* Profile Card */}
        <div
          onClick={() => onTabChange('profile')}
          role="button"
          tabIndex={0}
          title={`${user?.fullName ?? 'Guest Explorer'} — Reader profile & settings`}
          className={`flex items-center rounded-[3px] transition-colors cursor-pointer group select-none mt-1 ${
            collapsed
              ? 'w-10 h-10 mx-auto justify-center p-0'
              : 'justify-between px-3 py-2'
          } ${
            activeTab === 'profile'
              ? 'bg-vibe-card text-vibe-accent font-medium border border-vibe-border shadow-soft'
              : 'hover:bg-vibe-card-subtle/70'
          }`}
          onKeyDown={(e) => e.key === 'Enter' && onTabChange('profile')}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <img
              src={getUserAvatar(user)}
              alt={user?.fullName ?? 'Guest'}
              className="w-7 h-7 rounded-[3px] object-cover flex-shrink-0 ring-1 ring-vibe-border"
            />
            {!collapsed && (
              <div className="text-left min-w-0">
                <p className="text-xs font-medium text-vibe-ink leading-tight truncate">
                  {user?.fullName ?? 'Guest Explorer'}
                </p>
                <p className="text-[11px] text-vibe-ink-muted mt-0.5 truncate">
                  {(isGuest || !isAuthenticated || !user || user.id === 'guest-user') ? 'Browsing as guest' : (user.subtitle || (user.username ? `@${user.username}` : user.rankTier || 'Reader'))}
                </p>
              </div>
            )}
          </div>
          {!collapsed && (
            <ChevronsUpDown className="w-3.5 h-3.5 text-vibe-ink-muted group-hover:text-vibe-ink transition-colors flex-shrink-0" strokeWidth={1.75} />
          )}
        </div>
      </div>
    </aside>
  );
};
