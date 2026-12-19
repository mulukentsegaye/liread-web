import React, { useEffect, useState } from 'react';
import { X, ArrowRight, Clock, Volume2, Pause, Play, Sparkles } from 'lucide-react';
import { LireadLogo } from '../ui/LireadLogo';
import { useAmbientAudioStore } from '../../stores/ambientAudioStore';
import { useAuthStore } from '../../stores/authStore';

interface LandingNavbarProps {
  onGoToLogin?: () => void;
  onContinueAsGuest: () => void;
  onOpenTimer?: () => void;
}

const NAV_ITEMS = [
  { label: 'Discover', href: '#hero' },
  { label: 'Library', href: '#popular-books' },
  { label: 'Classics', href: '#classics-shelf' },
  { label: 'Focus', href: '#designed-for-focus' },
];

export const LandingNavbar: React.FC<LandingNavbarProps> = ({
  onGoToLogin,
  onContinueAsGuest,
  onOpenTimer,
}) => {
  const [scrolled, setScrolled] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const { isPlaying, activeSoundId, play, pause } = useAmbientAudioStore();
  const { isAuthenticated, isGuest } = useAuthStore();
  const isSignedInMember = isAuthenticated && !isGuest;

  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 18);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDrawerOpen(false);
    };
    if (drawerOpen) {
      window.addEventListener('keydown', onKeyDown);
      return () => window.removeEventListener('keydown', onKeyDown);
    }
  }, [drawerOpen]);

  const scrollToSection = (href: string) => {
    setDrawerOpen(false);
    const id = href.replace(/^#/, '');
    const target = document.getElementById(id);
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <>
      <header
        className={`fixed top-0 left-0 right-0 z-50 transition-all duration-300 ${
          scrolled
            ? 'bg-[#FAF9F6]/92 backdrop-blur-md border-b border-[#E9E7DF]/80 shadow-[0_6px_24px_-12px_rgba(15,23,42,0.08)]'
            : 'bg-transparent border-b border-transparent'
        }`}
      >
        <div className="max-w-[1200px] mx-auto px-6 sm:px-10 lg:px-14 h-20 flex items-center justify-between gap-4">
          {/* Left: Square Botanical Brand Mark + Wordmark */}
          <a
            href="#hero"
            onClick={(e) => {
              e.preventDefault();
              scrollToSection('#hero');
            }}
            className="inline-flex items-center gap-2.5 group focus-visible:outline-none"
          >
            <LireadLogo
              size="md"
              className="!rounded-[3px] shadow-none transition-transform duration-200 group-hover:scale-105"
            />
            <span className="font-display text-xl font-semibold tracking-tight text-[#1E2022]">
              Liread
            </span>
          </a>

          {/* Center: Minimalist Navigation Links */}
          <nav className="hidden md:flex items-center gap-9 lg:gap-11" aria-label="Primary Navigation">
            {NAV_ITEMS.map((item) => (
              <a
                key={item.href}
                href={item.href}
                onClick={(e) => {
                  e.preventDefault();
                  scrollToSection(item.href);
                }}
                className="text-[13.5px] font-medium text-[#5A5E66] hover:text-[#1E2022] transition-colors relative py-1 after:content-[''] after:absolute after:left-0 after:bottom-0 after:w-0 after:h-[1.5px] after:bg-vibe-accent hover:after:w-full after:transition-all after:duration-200"
              >
                {item.label}
              </a>
            ))}
          </nav>

          {/* Right: Editorial Access Actions + Staggered 3-Line Menu Trigger */}
          <div className="flex items-center gap-3 sm:gap-5">
            {isSignedInMember ? (
              <button
                type="button"
                onClick={onContinueAsGuest}
                className="px-4 py-2 rounded-[3px] text-[12.5px] font-semibold border border-vibe-accent bg-vibe-accent text-white hover:bg-vibe-accent-hover transition-all duration-200 cursor-pointer inline-flex items-center gap-1.5"
              >
                <span>Open Library</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={onContinueAsGuest}
                  className="hidden sm:inline-flex text-[13px] font-medium text-[#5A5E66] hover:text-vibe-accent transition-colors cursor-pointer"
                >
                  Guest Mode
                </button>

                {onGoToLogin && (
                  <button
                    type="button"
                    onClick={onGoToLogin}
                    className="px-4 py-2 rounded-[3px] text-[12.5px] font-semibold border border-vibe-accent text-vibe-accent hover:bg-vibe-accent hover:text-white transition-all duration-200 cursor-pointer"
                  >
                    Sign In
                  </button>
                )}
              </>
            )}

            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Open menu drawer"
              className="p-2 -mr-2 text-[#22252A] hover:text-vibe-accent transition-colors cursor-pointer"
            >
              <span className="flex flex-col items-end gap-[5px] w-6" aria-hidden="true">
                <span className="block h-[1.75px] w-6 bg-current rounded-full" />
                <span className="block h-[1.75px] w-4 bg-current rounded-full" />
                <span className="block h-[1.75px] w-5 bg-current rounded-full" />
              </span>
            </button>
          </div>
        </div>
      </header>

      {/* Slide-Over Editorial Navigation & Controls Drawer */}
      {drawerOpen && (
        <div
          className="fixed inset-0 z-[70] flex justify-end bg-black/25 backdrop-blur-[2px] animate-in fade-in duration-200"
          role="dialog"
          aria-modal="true"
          aria-label="Navigation Drawer"
          onClick={() => setDrawerOpen(false)}
        >
          <aside
            className="w-full max-w-sm h-full bg-[#FAF9F6] border-l border-[#E7E4DC] p-8 flex flex-col justify-between shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="space-y-8">
              <div className="flex items-center justify-between pb-5 border-b border-[#E7E4DC]">
                <div className="flex items-center gap-2.5">
                  <LireadLogo size="sm" className="!rounded-[3px]" />
                  <span className="font-display text-lg font-semibold text-[#1E2022]">
                    Liread Sanctuary
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  aria-label="Close drawer"
                  className="p-2 text-[#6E7175] hover:text-[#1E2022] transition-colors cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <nav className="flex flex-col space-y-4">
                {NAV_ITEMS.map((item) => (
                  <a
                    key={item.href}
                    href={item.href}
                    onClick={(e) => {
                      e.preventDefault();
                      scrollToSection(item.href);
                    }}
                    className="font-display text-2xl text-[#1E2022] hover:text-vibe-accent transition-colors py-1"
                  >
                    {item.label}
                  </a>
                ))}
                <a
                  href="#weekly-featured"
                  onClick={(e) => {
                    e.preventDefault();
                    scrollToSection('#weekly-featured');
                  }}
                  className="font-display text-2xl text-[#1E2022] hover:text-vibe-accent transition-colors py-1"
                >
                  Book of the Week
                </a>
              </nav>

              {/* Quick Tools inside Drawer */}
              <div className="pt-4 border-t border-[#E7E4DC] space-y-3">
                <p className="font-mono text-[10.5px] uppercase tracking-[0.16em] text-[#7D8087]">
                  Reading Sanctuary Tools
                </p>

                <button
                  type="button"
                  onClick={() => {
                    if (isPlaying) pause();
                    else play(activeSoundId || 'rain');
                  }}
                  className="w-full flex items-center justify-between px-4 py-3 bg-white border border-[#E7E4DC] rounded-[4px] text-xs font-medium text-[#1E2022] hover:border-vibe-accent transition-colors cursor-pointer"
                >
                  <span className="flex items-center gap-2.5">
                    <Volume2 className="w-4 h-4 text-vibe-accent" />
                    <span>{isPlaying ? 'Pause Ambient Rain' : 'Preview Window Rain Audio'}</span>
                  </span>
                  {isPlaying ? (
                    <Pause className="w-3.5 h-3.5 text-vibe-accent" />
                  ) : (
                    <Play className="w-3.5 h-3.5 text-[#6E7175]" />
                  )}
                </button>

                {onOpenTimer && (
                  <button
                    type="button"
                    onClick={() => {
                      setDrawerOpen(false);
                      onOpenTimer();
                    }}
                    className="w-full flex items-center justify-between px-4 py-3 bg-white border border-[#E7E4DC] rounded-[4px] text-xs font-medium text-[#1E2022] hover:border-vibe-accent transition-colors cursor-pointer"
                  >
                    <span className="flex items-center gap-2.5">
                      <Clock className="w-4 h-4 text-vibe-accent" />
                      <span>Open Focus Timer</span>
                    </span>
                    <ArrowRight className="w-3.5 h-3.5 text-[#6E7175]" />
                  </button>
                )}
              </div>
            </div>

            <div className="space-y-3 pt-6 border-t border-[#E7E4DC]">
              {isSignedInMember ? (
                <button
                  type="button"
                  onClick={() => {
                    setDrawerOpen(false);
                    onContinueAsGuest();
                  }}
                  className="w-full py-3.5 px-5 bg-vibe-accent hover:bg-vibe-accent-hover text-white text-xs font-semibold rounded-[3px] flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <span>Open Your Library</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              ) : (
                <>
                  {onGoToLogin && (
                    <button
                      type="button"
                      onClick={() => {
                        setDrawerOpen(false);
                        onGoToLogin();
                      }}
                      className="w-full py-3.5 px-5 bg-vibe-accent hover:bg-vibe-accent-hover text-white text-xs font-semibold rounded-[3px] flex items-center justify-center gap-2 transition-colors cursor-pointer"
                    >
                      <span>Sign In / Create Account</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      setDrawerOpen(false);
                      onContinueAsGuest();
                    }}
                    className="w-full py-3 px-5 bg-white hover:bg-[#F3F2EC] text-[#1E2022] border border-[#E2DFD5] text-xs font-medium rounded-[3px] flex items-center justify-center gap-2 transition-colors cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-vibe-accent" />
                    <span>Explore as Guest</span>
                  </button>
                </>
              )}
            </div>
          </aside>
        </div>
      )}
    </>
  );
};
