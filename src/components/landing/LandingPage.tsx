import React, { useState } from 'react';
import { useAuthStore } from '../../stores/authStore';
import { useTimerStore } from '../../stores/timerStore';
import { OFFLINE_CLASSICS_BOOKS, POPULAR_FREE_BOOKS } from './landingData';
import { LandingBookItem } from './landingTypes';
import { LandingNavbar } from './LandingNavbar';
import { LandingHero } from './LandingHero';
import { BookCarouselSection } from './BookCarouselSection';
import { FeatureShowcaseAndBanner } from './FeatureShowcaseAndBanner';
import { LandingPillarsAndExperience } from './LandingPillarsAndExperience';
import { BookQuickModal } from './BookQuickModal';

interface LandingPageProps {
  onEnterApp: () => void;
  onOpenTimer?: () => void;
  onGoToLogin?: () => void;
  onGuest?: () => void;
  onOpenExploreWithQuery?: (query: string) => void;
  onOpenBookFromLanding?: (book: {
    title: string;
    author: string;
    coverImageUrl?: string;
    firstPublishYear?: number;
    workKey?: string;
    description?: string;
  }) => void;
}

export const LandingPage: React.FC<LandingPageProps> = ({
  onEnterApp,
  onOpenTimer,
  onGoToLogin,
  onGuest,
  onOpenExploreWithQuery,
  onOpenBookFromLanding,
}) => {
  const { signInAsGuest, isAuthenticated } = useAuthStore();
  const { prepareTimerForBook } = useTimerStore();
  const [selectedBook, setSelectedBook] = useState<LandingBookItem | null>(null);

  const handleContinueAsGuest = () => {
    if (isAuthenticated) {
      onEnterApp();
      return;
    }
    signInAsGuest();
    if (onGuest) {
      onGuest();
    } else {
      onEnterApp();
    }
  };

  const handleExploreSearch = (query: string) => {
    if (onOpenExploreWithQuery) {
      onOpenExploreWithQuery(query);
      return;
    }
    handleContinueAsGuest();
  };

  const handleOpenInLiread = (book: LandingBookItem) => {
    setSelectedBook(null);
    if (onOpenBookFromLanding) {
      onOpenBookFromLanding({
        title: book.title,
        author: book.author,
        coverImageUrl: book.coverSrc,
        firstPublishYear: book.firstPublishYear,
        workKey: book.workKey,
        description: book.description,
      });
      return;
    }
    handleContinueAsGuest();
  };

  const handleStartTimerForBook = (book: LandingBookItem) => {
    setSelectedBook(null);
    prepareTimerForBook(book.title, book.author, book.coverSrc);
    if (onOpenTimer) {
      onOpenTimer();
    } else {
      handleContinueAsGuest();
    }
  };

  return (
    <div
      data-theme="light"
      className="min-h-screen w-full overflow-x-clip flex flex-col justify-between bg-white text-[#1E2022]"
    >
      {/* 1. Minimalist Editorial Header + Drawer */}
      <LandingNavbar
        onGoToLogin={onGoToLogin}
        onContinueAsGuest={handleContinueAsGuest}
        onOpenTimer={onOpenTimer}
      />

      {/* Main Content Flow Matching Editorial Architecture */}
      <main className="w-full flex-1">
        {/* 2. Hero: Fluted Warm Cream Gradient, Live Discovery Search, 3D Stacked Showcase */}
        <LandingHero
          onSelectBook={setSelectedBook}
          onExploreSearch={handleExploreSearch}
        />

        {/* 3. First 4-Column Carousel: Popular Free Books */}
        <BookCarouselSection
          id="popular-books"
          title="Popular Free Books"
          books={POPULAR_FREE_BOOKS}
          onSelectBook={setSelectedBook}
        />

        {/* 4 & 5. 2x2 Floating Cover Showcase + Metrics + Weekly Open-Book Cream Banner */}
        <FeatureShowcaseAndBanner
          onSelectBook={setSelectedBook}
          onExploreLibrary={() => handleExploreSearch('')}
        />

        {/* 6. Second 4-Column Carousel: Downloadable Classics */}
        <BookCarouselSection
          id="classics-shelf"
          title="Downloadable Classics"
          books={OFFLINE_CLASSICS_BOOKS}
          onSelectBook={setSelectedBook}
        />

        {/* 7 & 8. 3-Card Focus Carousel, 50/50 Monochrome Reader + Cream CTA, Editorial Footer */}
        <LandingPillarsAndExperience
          onGoToLogin={onGoToLogin}
          onContinueAsGuest={handleContinueAsGuest}
          onExploreLibrary={() => handleExploreSearch('')}
          onOpenTimer={onOpenTimer}
        />
      </main>

      {/* Interactive Quick Book Inspection & EPUB/PDF Download Modal */}
      <BookQuickModal
        book={selectedBook}
        onClose={() => setSelectedBook(null)}
        onOpenInLiread={handleOpenInLiread}
        onStartTimerForBook={handleStartTimerForBook}
      />
    </div>
  );
};
