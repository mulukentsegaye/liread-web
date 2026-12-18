import React from 'react';
import { MessageSquare, Compass, Library, Users, Clock, BarChart3 } from 'lucide-react';
import { NavigationTab } from './SidebarLeft';
import { FEATURE_FLAGS } from '../../utils/featureFlags';

interface MobileNavProps {
  activeTab: NavigationTab;
  onTabChange: (tab: NavigationTab) => void;
}

export const MobileNav: React.FC<MobileNavProps> = ({ activeTab, onTabChange }) => {
  const items: { id: NavigationTab; label: string; icon: React.ComponentType<{ className?: string }> }[] =
    FEATURE_FLAGS.ENABLE_FEED_UI || FEATURE_FLAGS.ENABLE_COMMUNITY_UI
      ? [
          ...(FEATURE_FLAGS.ENABLE_FEED_UI
            ? [{ id: 'feed' as NavigationTab, label: 'Feed', icon: MessageSquare }]
            : []),
          { id: 'explore', label: 'Explore', icon: Compass },
          { id: 'bookshelf', label: 'Shelf', icon: Library },
          ...(FEATURE_FLAGS.ENABLE_COMMUNITY_UI
            ? [{ id: 'sanctuary' as NavigationTab, label: 'Community', icon: Users }]
            : [{ id: 'analytics' as NavigationTab, label: 'Analytics', icon: BarChart3 }]),
        ]
      : [
          { id: 'explore', label: 'Explore', icon: Compass },
          { id: 'bookshelf', label: 'Shelf', icon: Library },
          { id: 'timer', label: 'Timer', icon: Clock },
          { id: 'analytics', label: 'Analytics', icon: BarChart3 },
        ];

  const isTabActive = (id: NavigationTab) => {
    if (id === activeTab) return true;
    if (id === 'bookshelf' && activeTab === 'saved') return true;
    if (id === 'sanctuary' && activeTab === 'leaderboard') return true;
    return false;
  };

  return (
    <nav 
      aria-label="Mobile Navigation"
      className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-vibe-card/95 backdrop-blur-xl border-t border-vibe-border/70 px-2 pt-1.5 pb-[max(0.45rem,env(safe-area-inset-bottom))] flex items-center justify-around transition-colors duration-300 select-none"
    >
      {items.map((item) => {
        const Icon = item.icon;
        const active = isTabActive(item.id);

        return (
          <button
            key={item.id}
            type="button"
            onClick={() => onTabChange(item.id)}
            aria-label={item.label}
            aria-current={active ? 'page' : undefined}
            className="flex-1 min-w-0 h-12 flex flex-col items-center justify-center relative transition-transform duration-150 active:scale-92 cursor-pointer outline-none"
          >
            <div
              className={`flex items-center justify-center px-3.5 py-1 rounded-full transition-colors duration-200 ${
                active ? 'bg-vibe-accent-subtle text-vibe-accent' : 'text-vibe-ink-muted/80'
              }`}
            >
              <Icon
                className={`w-[18px] h-[18px] transition-all duration-200 ${
                  active ? 'stroke-[2.15]' : 'stroke-[1.6]'
                }`}
              />
            </div>
            <span
              className={`text-[10.5px] leading-tight tracking-tight mt-0.5 truncate max-w-[68px] transition-colors duration-200 ${
                active
                  ? 'text-vibe-ink font-semibold'
                  : 'text-vibe-ink-muted/80 font-normal'
              }`}
            >
              {item.label}
            </span>
          </button>
        );
      })}
    </nav>
  );
};
