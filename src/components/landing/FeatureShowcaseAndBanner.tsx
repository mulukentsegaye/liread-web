import React from 'react';
import { getBookOfTheWeek } from '../../data/bookOfTheWeek';
import { FAVORITE_GRID_BOOKS } from './landingData';
import { LandingBookItem } from './landingTypes';
import { ScrollRevealCard } from './ScrollRevealCard';
import { SmartBookCover } from './SmartBookCover';
import heroCover1 from '../../assets/images/landing/hero-cover-1.jpg';
import spotlightOpenBook from '../../assets/images/landing/spotlight-open-book.jpg';

interface FeatureShowcaseAndBannerProps {
  onSelectBook: (book: LandingBookItem) => void;
  onExploreLibrary: () => void;
}

/**
 * Sections 3 & 4 matching the editorial book discovery reference:
 * - 2x2 Floating Real Book Covers Grid + 3 Large Serif Stats + Crossing-Arrow Outlined Button
 * - Full-width Warm Cream Feature Banner highlighting the weekly Liread selection with open-book photography
 */
export const FeatureShowcaseAndBanner: React.FC<FeatureShowcaseAndBannerProps> = ({
  onSelectBook,
  onExploreLibrary,
}) => {
  const weeklyBook = getBookOfTheWeek();

  const handleOpenWeeklyBook = () => {
    onSelectBook({
      id: weeklyBook.id,
      title: weeklyBook.title,
      author: weeklyBook.author,
      coverSrc: weeklyBook.coverImageUrl,
      fallbackCoverSrc: heroCover1,
      badgeText: `${weeklyBook.readTimeMinutes}m Summary`,
      accentLabel: 'Book of the Week',
      category: weeklyBook.categoryLabel,
      firstPublishYear: weeklyBook.firstPublishYear,
      workKey: weeklyBook.workKey,
      tagline: weeklyBook.tagline,
      description: weeklyBook.description,
    });
  };

  return (
    <>
      {/* ========================================================================
          SECTION 3: FIND YOUR FAVORITE BOOKS HERE (2x2 GRID + STATS + CROSSING ARROW)
          ======================================================================== */}
      <section className="w-full py-16 sm:py-24 bg-white">
        <div className="max-w-[1160px] mx-auto px-6 sm:px-10 lg:px-14">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-14 items-center">
            {/* Left Column: Clean 2x2 Floating Cover Grid */}
            <div className="lg:col-span-6">
              <ScrollRevealCard translateY={28} durationMs={650}>
                <div className="grid grid-cols-2 gap-7 sm:gap-10 max-w-[390px] mx-auto">
                  {FAVORITE_GRID_BOOKS.map((book) => (
                    <button
                      key={book.id}
                      type="button"
                      onClick={() => onSelectBook(book)}
                      aria-label={`Inspect ${book.title} by ${book.author}`}
                      className="group relative aspect-[2/3] w-full text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-vibe-accent transition-all duration-300 hover:-translate-y-1.5"
                    >
                      <div className="w-full h-full rounded-[1px] overflow-hidden shadow-[0_18px_36px_-10px_rgba(15,23,42,0.24)] group-hover:shadow-[0_24px_44px_-10px_rgba(15,23,42,0.32)] transition-shadow duration-300">
                        <SmartBookCover
                          title={book.title}
                          author={book.author}
                          src={book.coverSrc}
                          fallbackSrc={book.fallbackCoverSrc}
                          className="w-full h-full"
                        />
                      </div>
                    </button>
                  ))}
                </div>
              </ScrollRevealCard>
            </div>

            {/* Right Column: Serif Headline, Editorial Copy, 3 Metrics, Outlined Crossing-Arrow Button */}
            <div className="lg:col-span-6 lg:pl-6">
              <ScrollRevealCard translateY={28} delayMs={90} durationMs={650}>
                <h2 className="font-display text-[34px] sm:text-[42px] font-normal text-[#1E2022] leading-[1.18] tracking-[-0.01em] max-w-[390px]">
                  Find Your Favorite Books Here
                </h2>

                <p className="text-[13.5px] sm:text-sm text-[#767980] leading-[1.75] max-w-[440px] mt-5">
                  Liread connects directly to open archives like Open Library and Project Gutenberg—helping you discover memorable classics, download EPUB &amp; PDF editions, and read peacefully offline without interruptions.
                </p>

                {/* 3-Column Serif Statistics Row */}
                <div className="grid grid-cols-3 gap-6 mt-9 mb-10 max-w-[420px]">
                  <div>
                    <div className="font-display text-[32px] sm:text-[38px] font-normal text-[#1E2022] leading-none">
                      14+
                    </div>
                    <p className="text-[11.5px] text-[#7D8087] leading-[1.45] mt-2">
                      Curated Reading Genres
                    </p>
                  </div>

                  <div>
                    <div className="font-display text-[32px] sm:text-[38px] font-normal text-[#1E2022] leading-none">
                      40+
                    </div>
                    <p className="text-[11.5px] text-[#7D8087] leading-[1.45] mt-2">
                      Instant Free Downloads
                    </p>
                  </div>

                  <div>
                    <div className="font-display text-[32px] sm:text-[38px] font-normal text-[#1E2022] leading-none">
                      100%
                    </div>
                    <p className="text-[11.5px] text-[#7D8087] leading-[1.45] mt-2">
                      Offline &amp; Ad-Free
                    </p>
                  </div>
                </div>

                {/* Iconic Outlined Button with Arrow Crossing Right Border */}
                <div className="pt-1">
                  <button
                    type="button"
                    onClick={onExploreLibrary}
                    className="group relative inline-flex items-center border border-vibe-accent/70 hover:border-vibe-accent bg-white hover:bg-vibe-accent-subtle/60 px-7 py-3.5 pr-11 text-xs font-medium text-vibe-accent rounded-[2px] transition-colors duration-200 cursor-pointer"
                  >
                    <span>Explore Library</span>
                    <svg
                      className="w-10 h-3.5 absolute -right-5 top-1/2 -translate-y-1/2 text-vibe-accent transition-transform duration-300 group-hover:translate-x-1 pointer-events-none"
                      viewBox="0 0 42 12"
                      fill="none"
                      aria-hidden="true"
                    >
                      <path
                        d="M1 6H40M40 6L35 1.5M40 6L35 10.5"
                        stroke="currentColor"
                        strokeWidth="1.3"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  </button>
                </div>
              </ScrollRevealCard>
            </div>
          </div>
        </div>
      </section>

      {/* ========================================================================
          SECTION 4: FULL-WIDTH WARM CREAM FEATURE BANNER (OPEN BOOK SPOTLIGHT)
          ======================================================================== */}
      <section
        id="weekly-featured"
        className="w-full scroll-mt-24 landing-spotlight-surface py-10 sm:py-12 my-4"
      >
        <div className="max-w-[1060px] mx-auto px-6 sm:px-10 lg:px-14">
          <div className="flex flex-col md:flex-row items-center justify-between gap-10">
            {/* Left Copy & Rectangular Botanical Green CTA */}
            <div className="max-w-[460px] space-y-6 text-left">
              <div className="space-y-2">
                <p className="font-mono text-[10.5px] uppercase tracking-[0.16em] text-vibe-accent font-semibold">
                  Featured Book of the Week
                </p>
                <h2 className="font-display text-[26px] sm:text-[32px] font-normal text-[#1E2022] leading-[1.28]">
                  {weeklyBook.title} by {weeklyBook.author}
                </h2>
                <p className="text-xs sm:text-[13px] text-[#767980] leading-relaxed">
                  {weeklyBook.tagline}
                </p>
              </div>

              <div>
                <button
                  type="button"
                  onClick={handleOpenWeeklyBook}
                  className="px-9 py-3 bg-vibe-accent hover:bg-vibe-accent-hover text-white text-xs font-semibold rounded-[2px] shadow-[0_10px_22px_-8px_rgba(45,106,79,0.45)] transition-all duration-200 active:scale-95 cursor-pointer"
                >
                  Read Now
                </button>
              </div>
            </div>

            {/* Right Studio Open-Book Editorial Graphic */}
            <div className="w-full max-w-[380px] sm:max-w-[430px] flex justify-center md:justify-end">
              <button
                type="button"
                onClick={handleOpenWeeklyBook}
                aria-label={`Open ${weeklyBook.title}`}
                className="group relative w-full cursor-pointer focus-visible:outline-none"
              >
                <img
                  src={spotlightOpenBook}
                  alt="Open literary volume featured in Liread weekly spotlight"
                  loading="lazy"
                  decoding="async"
                  style={{
                    maskImage: 'radial-gradient(ellipse 78% 74% at 50% 50%, black 56%, transparent 94%)',
                    WebkitMaskImage:
                      'radial-gradient(ellipse 78% 74% at 50% 50%, black 56%, transparent 94%)',
                  }}
                  className="w-full h-auto mix-blend-multiply grayscale-[0.85] brightness-[1.14] contrast-[1.12] -rotate-2 rounded-[2px] transition-transform duration-500 ease-out group-hover:scale-[1.02] group-hover:rotate-0 select-none"
                />
              </button>
            </div>
          </div>
        </div>
      </section>
    </>
  );
};
