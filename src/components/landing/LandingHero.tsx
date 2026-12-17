import React, { useEffect, useState } from 'react';
import { ArrowRight, BookOpen, ChevronDown, Loader2, Search, X } from 'lucide-react';
import { bookSearchService, SuggestedBook } from '../../services/bookSearchService';
import { findPublicDomainBook } from '../../data/publicDomainRegistry';
import { HERO_FEATURED_BOOKS } from './landingData';
import { LandingBookItem } from './landingTypes';
import { SmartBookCover } from './SmartBookCover';
import { StartReadingButton } from '../ui/EditorialElements';

interface LandingHeroProps {
  onSelectBook: (book: LandingBookItem) => void;
  onExploreSearch: (query: string) => void;
}

export const LandingHero: React.FC<LandingHeroProps> = ({
  onSelectBook,
  onExploreSearch,
}) => {
  const [activeIdx, setActiveIdx] = useState(0);
  const [isPaused, setIsPaused] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<SuggestedBook[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);

  // Automatic smooth showcase cycling mirroring the video 0:02–0:04 rhythm
  useEffect(() => {
    if (isPaused) return;
    const timer = window.setInterval(() => {
      setActiveIdx((prev) => (prev + 1) % HERO_FEATURED_BOOKS.length);
    }, 3600);
    return () => window.clearInterval(timer);
  }, [isPaused]);

  const activeBook = HERO_FEATURED_BOOKS[activeIdx];
  const total = HERO_FEATURED_BOOKS.length;

  const handleSearchSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = searchQuery.trim();
    if (!trimmed) {
      onExploreSearch('');
      return;
    }

    if (trimmed.length < 2) {
      onExploreSearch(trimmed);
      return;
    }

    setIsSearching(true);
    setHasSearched(true);
    try {
      const res = await bookSearchService.searchBooks(trimmed, { limit: 4 });
      setSearchResults(res.books);
    } catch {
      setSearchResults([]);
    } finally {
      setIsSearching(false);
    }
  };

  const handleClearSearch = () => {
    setSearchQuery('');
    setSearchResults([]);
    setHasSearched(false);
  };

  const scrollToNextSection = () => {
    const el = document.getElementById('popular-books');
    el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  // Compute deterministic 3D stack slot transform per cover item so React animates positions smoothly
  const getCardSlotStyle = (idx: number): React.CSSProperties => {
    const offset = (idx - activeIdx + total) % total;

    if (offset === 0) {
      return {
        transform: 'translateX(0%) scale(1)',
        zIndex: 30,
        opacity: 1,
        filter: 'brightness(1)',
        pointerEvents: 'auto',
      };
    }
    if (offset === 1) {
      return {
        transform: 'translateX(26%) scale(0.87)',
        zIndex: 20,
        opacity: 1,
        filter: 'brightness(0.95)',
        pointerEvents: 'auto',
      };
    }
    if (offset === 2) {
      return {
        transform: 'translateX(49%) scale(0.75)',
        zIndex: 10,
        opacity: 0.96,
        filter: 'brightness(0.9)',
        pointerEvents: 'auto',
      };
    }
    // Hidden/exiting slot smoothly recedes without visual overlap
    return {
      transform: 'translateX(-12%) scale(0.92)',
      zIndex: 5,
      opacity: 0,
      pointerEvents: 'none',
    };
  };

  return (
    <section
      id="hero"
      className="relative w-full landing-hero-surface pt-28 pb-24 sm:pt-36 sm:pb-28 lg:pt-40 lg:pb-32 overflow-x-clip"
    >
      <div className="max-w-[1200px] mx-auto px-6 sm:px-10 lg:px-14">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-10 items-center">
          {/* LEFT COLUMN: Serif Editorial Headline, Subcopy, White Search Bar */}
          <div className="lg:col-span-6 space-y-6 relative z-30">
            <h1 className="landing-hero-rise-1 font-display font-normal text-[#1E2022] text-[36px] sm:text-[48px] lg:text-[54px] leading-[1.13] tracking-[-0.015em] max-w-[520px]">
              Discover and download any book via Telegram
            </h1>

            <p className="landing-hero-rise-2 text-sm sm:text-[15px] text-[#767980] leading-[1.7] max-w-[445px]">
              From timeless philosophy and classic literature to modern science, explore millions of titles, save passages, and request EPUB or PDF editions on Telegram.
            </p>

            {/* Elevated White Search Bar + Botanical Green Button */}
            <div className="landing-hero-rise-3 relative max-w-[455px] pt-2">
              <form
                onSubmit={handleSearchSubmit}
                className="flex items-center bg-white p-1.5 rounded-[3px] shadow-[0_20px_48px_-14px_rgba(15,23,42,0.11)] border border-[#ECEAE2]"
              >
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    if (!e.target.value.trim()) {
                      setHasSearched(false);
                      setSearchResults([]);
                    }
                  }}
                  placeholder="Search for book title, author, or ISBN"
                  aria-label="Search for book title, author, or ISBN"
                  className="flex-1 min-w-0 px-3.5 sm:px-4 py-2.5 text-[13px] text-[#1E2022] placeholder:text-[#9CA3AF] bg-transparent focus:outline-none"
                />

                {searchQuery && (
                  <button
                    type="button"
                    onClick={handleClearSearch}
                    aria-label="Clear search"
                    className="p-1.5 text-[#9CA3AF] hover:text-[#1E2022] transition-colors cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}

                <button
                  type="submit"
                  className="px-6 sm:px-7 py-3 bg-vibe-accent hover:bg-vibe-accent-hover text-white text-xs font-semibold rounded-[3px] transition-colors cursor-pointer shrink-0 flex items-center gap-1.5"
                >
                  {isSearching ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <span>Search</span>
                  )}
                </button>
              </form>

              {/* Inline Search Results Popover */}
              {hasSearched && (
                <div className="absolute left-0 right-0 top-full mt-2.5 bg-white border border-[#E5E3DC] rounded-[4px] shadow-[0_24px_48px_-14px_rgba(15,23,42,0.16)] z-50 overflow-hidden">
                  {isSearching ? (
                    <div className="p-5 flex items-center justify-center gap-2 text-xs text-[#6E7175]">
                      <Loader2 className="w-4 h-4 animate-spin text-vibe-accent" />
                      <span>Searching Open Library & public archives...</span>
                    </div>
                  ) : searchResults.length > 0 ? (
                    <div className="divide-y divide-[#F1EFE9]">
                      {searchResults.map((book) => {
                        const pd = findPublicDomainBook(book.title, book.author);
                        const showInstantBadge = false && Boolean(pd?.available);
                        return (
                          <button
                            key={book.id}
                            type="button"
                            onClick={() => {
                              setHasSearched(false);
                              onSelectBook({
                                id: book.id,
                                title: book.title,
                                author: book.author,
                                coverSrc: book.coverImageUrl || book.coverThumbnailUrl || '',
                                badgeText: showInstantBadge ? 'EPUB • Instant' : 'PDF • EPUB',
                                accentLabel: showInstantBadge ? 'Free EPUB' : 'Telegram Bot',
                                category: 'Discovery',
                                firstPublishYear: book.firstPublishYear,
                                workKey: book.workKey,
                                tagline: `First published ${book.firstPublishYear || 'Classic Edition'}`,
                                description:
                                  book.description ||
                                  `Explore ${book.title} by ${book.author} inside Liread's distraction-free library.`,
                              });
                            }}
                            className="w-full px-4 py-3 flex items-center gap-3 text-left hover:bg-[#FAF9F6] transition-colors cursor-pointer"
                          >
                            <SmartBookCover
                              title={book.title}
                              author={book.author}
                              src={book.coverThumbnailUrl || book.coverImageUrl}
                              className="w-9 h-12 rounded-[1px] shrink-0 shadow-xs"
                              showSpineLight={false}
                            />
                            <div className="flex-1 min-w-0">
                              <p className="font-display text-sm font-semibold text-[#1E2022] truncate">
                                {book.title}
                              </p>
                              <p className="text-[11px] text-[#767980] truncate">{book.author}</p>
                            </div>
                            <span className="text-[10.5px] font-semibold text-vibe-accent shrink-0 px-2 py-0.5 bg-vibe-accent-subtle rounded-[2px]">
                              {showInstantBadge ? 'Free EPUB' : 'Explore'}
                            </span>
                          </button>
                        );
                      })}
                      <button
                        type="button"
                        onClick={() => onExploreSearch(searchQuery)}
                        className="w-full px-4 py-2.5 bg-[#FAF9F6] hover:bg-[#F2F0E9] text-xs font-semibold text-vibe-accent flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                      >
                        <Search className="w-3.5 h-3.5" />
                        <span>View full results in Liread Library</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ) : (
                    <div className="p-5 text-center space-y-2.5">
                      <p className="text-xs text-[#6E7175]">
                        No preview match yet — search the full catalog inside Liread or request it on Telegram.
                      </p>
                      <button
                        type="button"
                        onClick={() => onExploreSearch(searchQuery)}
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-vibe-accent hover:text-vibe-accent-hover cursor-pointer"
                      >
                        <BookOpen className="w-3.5 h-3.5" />
                        <span>Search &ldquo;{searchQuery}&rdquo; in Library</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* Cover Page Direct "Start reading ↗" Action */}
              <div className="flex flex-wrap items-center gap-4 pt-5">
                <StartReadingButton
                  label="Start reading"
                  variant="charcoal"
                  onClick={() => onSelectBook(activeBook)}
                  title={`Open ${activeBook.title} by ${activeBook.author}`}
                />
                <button
                  type="button"
                  onClick={() => onExploreSearch('')}
                  className="text-xs font-medium text-[#5A5E66] hover:text-vibe-accent underline-offset-4 hover:underline transition-colors cursor-pointer"
                >
                  Browse full catalog →
                </button>
              </div>
            </div>
          </div>

          {/* RIGHT COLUMN: Layered 3D Stacked Book Cover Showcase */}
          <div
            className="lg:col-span-6 flex flex-col items-center lg:items-start lg:pl-8"
            onMouseEnter={() => setIsPaused(true)}
            onMouseLeave={() => setIsPaused(false)}
          >
            <div className="w-full max-w-[390px] sm:max-w-[430px]">
              {/* Stacked Cards Stage */}
              <div className="relative h-[300px] sm:h-[360px] w-full flex items-center">
                {HERO_FEATURED_BOOKS.map((book, idx) => {
                  const slotStyle = getCardSlotStyle(idx);
                  const offset = (idx - activeIdx + total) % total;
                  const isFront = offset === 0;

                  return (
                    <button
                      key={book.id}
                      type="button"
                      onClick={() => {
                        if (isFront) {
                          onSelectBook(book);
                        } else {
                          setActiveIdx(idx);
                        }
                      }}
                      aria-label={isFront ? `Inspect ${book.title}` : `Show ${book.title}`}
                      style={{
                        ...slotStyle,
                        transition:
                          'transform 650ms cubic-bezier(0.22, 1, 0.36, 1), opacity 500ms ease, filter 500ms ease, box-shadow 400ms ease',
                        transformOrigin: 'left center',
                      }}
                      className="absolute left-0 top-0 w-[210px] sm:w-[252px] h-[285px] sm:h-[345px] text-left cursor-pointer focus-visible:outline-none group"
                    >
                      <div className="w-full h-full rounded-[2px] overflow-hidden shadow-[16px_22px_44px_-12px_rgba(15,23,42,0.3)] group-hover:shadow-[20px_28px_52px_-10px_rgba(15,23,42,0.36)] transition-shadow">
                        <SmartBookCover
                          title={book.title}
                          author={book.author}
                          src={book.coverSrc}
                          fallbackSrc={book.fallbackCoverSrc}
                          eager={true}
                          className="w-full h-full"
                        />
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Active Front Book Metadata & Subtle Pagination Dots */}
              <div className="mt-5 flex items-end justify-between gap-4 max-w-[252px]">
                <div
                  key={activeBook.id}
                  onClick={() => onSelectBook(activeBook)}
                  className="cursor-pointer group animate-in fade-in duration-300 min-w-0"
                >
                  <h2 className="text-[16.5px] font-bold text-[#1E2022] group-hover:text-vibe-accent transition-colors truncate">
                    {activeBook.title}
                  </h2>
                  <p className="text-xs text-[#8A8D93] mt-0.5 truncate">
                    {activeBook.author}
                  </p>
                </div>

                <div className="flex items-center gap-1.5 pb-1 shrink-0" role="tablist" aria-label="Featured Hero Books">
                  {HERO_FEATURED_BOOKS.map((book, idx) => (
                    <button
                      key={book.id}
                      type="button"
                      role="tab"
                      aria-selected={idx === activeIdx}
                      aria-label={`Select ${book.title}`}
                      onClick={() => setActiveIdx(idx)}
                      className={`h-[3px] rounded-full transition-all duration-300 cursor-pointer ${
                        idx === activeIdx
                          ? 'w-5 bg-vibe-accent'
                          : 'w-2 bg-[#D8D6CE] hover:bg-[#A6A9B0]'
                      }`}
                    />
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Floating Circular White Down-Chevron Straddling Bottom Edge */}
      <button
        type="button"
        onClick={scrollToNextSection}
        aria-label="Scroll to popular books"
        className="absolute -bottom-6 left-1/2 -translate-x-1/2 z-30 w-12 h-12 rounded-full bg-white border border-[#F1EFEA] shadow-[0_8px_24px_rgba(15,23,42,0.08)] flex items-center justify-center text-[#1E2022] hover:text-vibe-accent hover:translate-y-0.5 transition-all duration-200 cursor-pointer"
      >
        <ChevronDown className="w-4 h-4" strokeWidth={1.75} />
      </button>
    </section>
  );
};
