import React, { useState } from 'react';
import { LandingBookItem } from './landingTypes';
import { GalleryBookCard } from '../ui/EditorialElements';

interface BookCarouselSectionProps {
  id?: string;
  title: string;
  books: LandingBookItem[];
  onSelectBook: (book: LandingBookItem) => void;
}

/**
 * Clean 4-column floating book showcase carousel — pure full-bleed covers with grounded studio
 * drop shadows and crisp Title + italic Author captions directly below each cover.
 */
export const BookCarouselSection: React.FC<BookCarouselSectionProps> = ({
  id,
  title,
  books,
  onSelectBook,
}) => {
  const PAGE_SIZE = 4;
  const totalPages = Math.max(1, Math.ceil(books.length / PAGE_SIZE));
  const [pageIndex, setPageIndex] = useState(0);

  const visibleBooks = books.slice(pageIndex * PAGE_SIZE, pageIndex * PAGE_SIZE + PAGE_SIZE);

  const handleNext = () => {
    setPageIndex((prev) => (prev + 1) % totalPages);
  };

  const handlePrev = () => {
    setPageIndex((prev) => (prev - 1 + totalPages) % totalPages);
  };

  return (
    <section id={id} className="w-full scroll-mt-20 py-20 sm:py-24 bg-[#FAF9F6]">
      <div className="max-w-[1160px] mx-auto px-6 sm:px-10 lg:px-14">
        {/* Centered Editorial Serif Heading */}
        <h2 className="font-display text-3xl sm:text-[38px] font-normal text-[#1E2022] tracking-[-0.01em] text-center mb-12 sm:mb-14">
          {title}
        </h2>

        {/* 4-Column Gallery Grid — Pure Floating Hardcovers */}
        <div
          key={pageIndex}
          className="grid grid-cols-2 lg:grid-cols-4 gap-6 sm:gap-9 lg:gap-11 landing-carousel-slide"
        >
          {visibleBooks.map((book) => (
            <GalleryBookCard
              key={book.id}
              title={book.title}
              author={book.author}
              coverSrc={book.coverSrc}
              fallbackCoverSrc={book.fallbackCoverSrc}
              subtitle={book.author}
              eager={true}
              onClick={() => onSelectBook(book)}
            />
          ))}
        </div>

        {/* Signature Minimalist Carousel Footer Controls */}
        {totalPages > 1 && (
          <div className="mt-11 sm:mt-12 flex items-center justify-between gap-4">
            {/* Progress Line Indicator */}
            <div className="flex items-center gap-1.5" role="tablist" aria-label={`${title} pages`}>
              {Array.from({ length: totalPages }).map((_, idx) => {
                const isActive = idx === pageIndex;
                return (
                  <button
                    key={idx}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    aria-label={`Show page ${idx + 1} of ${title}`}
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

            {/* Elongated Green Arrow Controls */}
            <div className="flex items-center gap-4">
              {pageIndex > 0 && (
                <button
                  type="button"
                  onClick={handlePrev}
                  aria-label={`Previous ${title}`}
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
                aria-label={`Next ${title}`}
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
  );
};
