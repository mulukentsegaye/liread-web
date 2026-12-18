import React, { useState } from 'react';
import {
  BookOpen,
  Clock,
  Download,
  Flame,
  Pause,
  Play,
  Quote,
  ShieldCheck,
  Star,
  Users,
  Volume2,
  Send,
} from 'lucide-react';
import { LireadLogo } from '../ui/LireadLogo';
import { useAmbientAudioStore } from '../../stores/ambientAudioStore';
import { READER_EXPERIENCE_CARDS } from './landingData';
import { ScrollRevealCard } from './ScrollRevealCard';
import experienceReaderImg from '../../assets/images/landing/experience-reader.jpg';

interface LandingPillarsAndExperienceProps {
  onGoToLogin?: () => void;
  onContinueAsGuest: () => void;
  onExploreLibrary: () => void;
  onOpenTimer?: () => void;
}

function getCardIcon(id: string) {
  switch (id) {
    case 'exp-focus-shield':
      return <ShieldCheck className="w-4 h-4 text-vibe-accent" />;
    case 'exp-ambient-audio':
      return <Volume2 className="w-4 h-4 text-vibe-accent" />;
    case 'exp-telegram-bot':
      return <Send className="w-4 h-4 text-[#229ED9]" />;
    case 'exp-instant-downloads':
    case 'exp-offline-reader':
      return <Download className="w-4 h-4 text-vibe-accent" />;
    case 'exp-zen-timer':
      return <Clock className="w-4 h-4 text-vibe-accent" />;
    case 'exp-bookshelves':
      return <BookOpen className="w-4 h-4 text-vibe-accent" />;
    case 'exp-commonplace':
      return <Quote className="w-4 h-4 text-vibe-accent" />;
    case 'exp-sanctuary':
      return <Users className="w-4 h-4 text-vibe-accent" />;
    default:
      return <Flame className="w-4 h-4 text-vibe-accent" />;
  }
}

/**
 * Sections 6, 7 & Editorial Footer:
 * - 3-Card Focus & Experience Carousel (with minimal line pagination + green right arrow)
 * - 50/50 Editorial Monochrome Reader Photo + Warm Cream Split CTA Banner
 * - Restrained Architectural Footer
 */
export const LandingPillarsAndExperience: React.FC<LandingPillarsAndExperienceProps> = ({
  onGoToLogin,
  onContinueAsGuest,
  onExploreLibrary,
  onOpenTimer,
}) => {
  const PAGE_SIZE = 3;
  const totalPages = Math.max(1, Math.ceil(READER_EXPERIENCE_CARDS.length / PAGE_SIZE));
  const [pageIndex, setPageIndex] = useState(0);

  const { isPlaying, activeSoundId, play, pause } = useAmbientAudioStore();

  const visibleCards = READER_EXPERIENCE_CARDS.slice(
    pageIndex * PAGE_SIZE,
    pageIndex * PAGE_SIZE + PAGE_SIZE
  );

  const handleNext = () => setPageIndex((prev) => (prev + 1) % totalPages);
  const handlePrev = () => setPageIndex((prev) => (prev - 1 + totalPages) % totalPages);

  return (
    <>
      {/* ========================================================================
          SECTION 6: 3-CARD DESIGNED FOR DEEP FOCUS CAROUSEL
          ======================================================================== */}
      <section id="designed-for-focus" className="w-full scroll-mt-20 py-20 sm:py-24 bg-white">
        <div className="max-w-[1160px] mx-auto px-6 sm:px-10 lg:px-14">
          <h2 className="font-display text-3xl sm:text-[38px] font-normal text-[#1E2022] tracking-[-0.01em] text-center mb-12 sm:mb-14">
            Designed for Focus
          </h2>

          <div
            key={pageIndex}
            className="grid grid-cols-1 md:grid-cols-3 gap-7 landing-carousel-slide"
          >
            {visibleCards.map((card) => {
              const isRainPlaying = isPlaying && (activeSoundId === 'rain' || !!activeSoundId);
              return (
                <article
                  key={card.id}
                  className="bg-white rounded-[3px] p-7 sm:p-8 shadow-[0_14px_40px_-18px_rgba(15,23,42,0.09)] border border-[#F1EFEA] flex flex-col justify-between min-h-[250px] transition-shadow duration-300 hover:shadow-[0_20px_48px_-18px_rgba(15,23,42,0.14)]"
                >
                  <div>
                    {/* Amber Rating Accents + Optional Interactive Pill */}
                    <div className="flex items-center justify-between gap-2 mb-5">
                      <div className="flex items-center gap-1" aria-label={`${card.ratingStars} out of 5`}>
                        {Array.from({ length: card.ratingStars }).map((_, starIdx) => (
                          <Star
                            key={starIdx}
                            className="w-3 h-3 text-[#F5A623] fill-[#F5A623]"
                          />
                        ))}
                      </div>

                      {card.supportsAudioToggle ? (
                        <button
                          type="button"
                          onClick={() => {
                            if (isRainPlaying) pause();
                            else play('rain');
                          }}
                          className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-[2px] text-[10.5px] font-semibold transition-colors cursor-pointer ${
                            isRainPlaying
                              ? 'bg-vibe-accent text-white'
                              : 'bg-vibe-accent-subtle text-vibe-accent hover:bg-vibe-accent hover:text-white'
                          }`}
                        >
                          {isRainPlaying ? (
                            <>
                              <Pause className="w-2.5 h-2.5" />
                              <span>Pause Rain</span>
                            </>
                          ) : (
                            <>
                              <Play className="w-2.5 h-2.5" />
                              <span>Play Rain</span>
                            </>
                          )}
                        </button>
                      ) : (
                        <span className="text-[10.5px] font-medium text-vibe-accent bg-vibe-accent-subtle px-2 py-0.5 rounded-[2px]">
                          {card.tag}
                        </span>
                      )}
                    </div>

                    {/* Concise Body Prose */}
                    <p className="text-[13px] text-[#767980] leading-[1.7] mb-7">
                      {card.quote}
                    </p>
                  </div>

                  {/* Card Footer Emblem + Name + Role */}
                  <div className="flex items-center gap-3 pt-2">
                    <div className="w-9 h-9 rounded-full bg-[#F5F4EE] border border-[#E7E4DC] flex items-center justify-center shrink-0">
                      {getCardIcon(card.id)}
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-[13.5px] font-bold text-[#1E2022] truncate">
                        {card.title}
                      </h3>
                      <p className="text-[11px] text-[#8A8D93] truncate">{card.subtitle}</p>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>

          {/* Minimal Line Pagination + Elongated Botanical Green Arrow */}
          {totalPages > 1 && (
            <div className="mt-11 sm:mt-12 flex items-center justify-between gap-4">
              <div className="flex items-center gap-1.5" role="tablist" aria-label="Focus features pages">
                {Array.from({ length: totalPages }).map((_, idx) => {
                  const isActive = idx === pageIndex;
                  return (
                    <button
                      key={idx}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      aria-label={`Show focus page ${idx + 1}`}
                      onClick={() => setPageIndex(idx)}
                      className="py-2 cursor-pointer focus-visible:outline-none"
                    >
                      <span
                        className={`block transition-all duration-300 ${
                          isActive
                            ? 'w-7 h-[2px] bg-vibe-accent'
                            : 'w-7 h-[1.5px] bg-[#E3E4E6] hover:bg-[#C6C9CE]'
                        }`}
                      />
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-4">
                {pageIndex > 0 && (
                  <button
                    type="button"
                    onClick={handlePrev}
                    aria-label="Previous focus highlights"
                    className="p-1 text-[#A0A3AA] hover:text-vibe-accent transition-colors cursor-pointer"
                  >
                    <svg className="w-8 h-4" viewBox="0 0 36 14" fill="none" aria-hidden="true">
                      <path
                        d="M35 7H2M2 7L7.5 1.5M2 7L7.5 12.5"
                        stroke="currentColor"
                        strokeWidth="1.25"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  </button>
                )}

                <button
                  type="button"
                  onClick={handleNext}
                  aria-label="Next focus highlights"
                  className="group p-1 text-vibe-accent hover:text-vibe-accent-hover transition-colors cursor-pointer"
                >
                  <svg
                    className="w-14 h-4 transition-transform duration-300 group-hover:translate-x-1.5"
                    viewBox="0 0 60 14"
                    fill="none"
                    aria-hidden="true"
                  >
                    <path
                      d="M1 7H58M58 7L52.5 1.5M58 7L52.5 12.5"
                      stroke="currentColor"
                      strokeWidth="1.35"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </button>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* ========================================================================
          SECTION 7: 50/50 EDITORIAL MONOCHROME PHOTO + WARM CREAM SPLIT CTA
          ======================================================================== */}
      <section id="experience" className="w-full scroll-mt-20 pt-4 pb-20 sm:pb-24 bg-white">
        <div className="max-w-[1160px] mx-auto px-6 sm:px-10 lg:px-14">
          <ScrollRevealCard translateY={28} durationMs={680}>
            <div className="grid grid-cols-1 lg:grid-cols-2 rounded-[2px] overflow-hidden shadow-[0_24px_60px_-22px_rgba(15,23,42,0.12)]">
              {/* Left 50%: Monochrome Reader Editorial Photo */}
              <div className="relative min-h-[280px] sm:min-h-[380px] lg:min-h-[450px] overflow-hidden bg-[#26282B] group">
                <img
                  src={experienceReaderImg}
                  alt="Thoughtful reader immersed in a hardcover book with floating letters"
                  loading="lazy"
                  decoding="async"
                  className="w-full h-full object-cover object-center transition-transform duration-700 ease-out group-hover:scale-[1.03] select-none"
                />
              </div>

              {/* Right 50%: Warm Cream Panel + Serif Heading + Thin Rule + Solid Green CTA */}
              <div className="bg-[#F5F4EE] flex flex-col items-center justify-center text-center px-8 py-14 sm:px-14 sm:py-20">
                <h2 className="font-display text-[28px] sm:text-[36px] font-normal text-[#1E2022] leading-[1.2] max-w-[330px]">
                  We Give Your Focus Back
                </h2>

                <div className="w-28 h-[1px] bg-[#D9D6CD] my-5" aria-hidden="true" />

                <p className="text-[13px] text-[#767980] leading-[1.68] max-w-[300px] mb-8">
                  Explore any book you want to read next, get PDF &amp; EPUB editions on Telegram, and build a calm daily reading habit.
                </p>

                <button
                  type="button"
                  onClick={onGoToLogin || onExploreLibrary}
                  className="group inline-flex items-center gap-4 px-7 py-3.5 bg-vibe-accent hover:bg-vibe-accent-hover text-white text-xs font-semibold rounded-[2px] shadow-[0_10px_24px_-8px_rgba(45,106,79,0.45)] transition-all duration-200 active:scale-95 cursor-pointer"
                >
                  <span>Explore free books</span>
                  <svg
                    className="w-6 h-3 transition-transform duration-300 group-hover:translate-x-1"
                    viewBox="0 0 26 12"
                    fill="none"
                    aria-hidden="true"
                  >
                    <path
                      d="M1 6H24.5M24.5 6L20 1.5M24.5 6L20 10.5"
                      stroke="currentColor"
                      strokeWidth="1.35"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </button>

                <button
                  type="button"
                  onClick={onContinueAsGuest}
                  className="mt-4 text-[11.5px] font-medium text-[#767980] hover:text-vibe-accent transition-colors cursor-pointer"
                >
                  Or continue without an account in Guest Mode
                </button>
              </div>
            </div>
          </ScrollRevealCard>
        </div>
      </section>

      {/* ========================================================================
          8. MINIMALIST EDITORIAL FOOTER
          ======================================================================== */}
      <footer className="w-full border-t border-[#ECEAE3] bg-[#FAF9F6] py-10">
        <div className="max-w-[1160px] mx-auto px-6 sm:px-10 lg:px-14 flex flex-col md:flex-row items-center justify-between gap-6 text-xs text-[#767980]">
          <div className="flex items-center gap-2.5">
            <LireadLogo size="xs" className="!rounded-[3px]" />
            <span className="font-display text-base font-semibold text-[#1E2022]">Liread</span>
            <span className="text-[11px] text-[#9A9DA4]">© 2026 Liread. All rights reserved.</span>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-6 text-[11.5px]">
            <a href="#popular-books" className="hover:text-[#1E2022] transition-colors">
              Popular Books
            </a>
            <a href="#weekly-featured" className="hover:text-[#1E2022] transition-colors">
              Weekly Pick
            </a>
            <a href="#classics-shelf" className="hover:text-[#1E2022] transition-colors">
              Classics
            </a>
            <a href="#designed-for-focus" className="hover:text-[#1E2022] transition-colors">
              Focus Tools
            </a>
            {onOpenTimer && (
              <button
                type="button"
                onClick={onOpenTimer}
                className="hover:text-vibe-accent transition-colors font-medium cursor-pointer"
              >
                Focus Timer
              </button>
            )}
            <button
              type="button"
              onClick={onContinueAsGuest}
              className="hover:text-vibe-accent transition-colors font-medium cursor-pointer"
            >
              Guest Mode
            </button>
            {onGoToLogin && (
              <button
                type="button"
                onClick={onGoToLogin}
                className="text-vibe-accent hover:text-vibe-accent-hover font-semibold transition-colors cursor-pointer"
              >
                Sign In
              </button>
            )}
          </div>
        </div>
      </footer>
    </>
  );
};
