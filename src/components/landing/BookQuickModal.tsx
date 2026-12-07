import React, { useEffect } from 'react';
import { ArrowRight, BookOpen, Clock, Download, ExternalLink, X } from 'lucide-react';
import { findPublicDomainBook } from '../../data/publicDomainRegistry';
import { LandingBookItem } from './landingTypes';
import { SmartBookCover } from './SmartBookCover';
import { useAuthStore } from '../../stores/authStore';
import { requireSignedInForBookAction } from '../../utils/downloadGate';

interface BookQuickModalProps {
  book: LandingBookItem | null;
  onClose: () => void;
  onOpenInLiread: (book: LandingBookItem) => void;
  onStartTimerForBook: (book: LandingBookItem) => void;
}

function getSafeDownloadHref(fileUrl: string, title: string, ext: 'epub' | 'pdf'): string {
  const safeName = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return `/api/book-file?url=${encodeURIComponent(fileUrl)}&filename=${encodeURIComponent(
    `${safeName || 'book'}.${ext}`
  )}`;
}

export const BookQuickModal: React.FC<BookQuickModalProps> = ({
  book,
  onClose,
  onOpenInLiread,
  onStartTimerForBook,
}) => {
  const { isAuthenticated, isGuest, user } = useAuthStore();

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    if (book) {
      window.addEventListener('keydown', handleKey);
      return () => window.removeEventListener('keydown', handleKey);
    }
  }, [book, onClose]);

  if (!book) return null;

  const isSignedInReader = Boolean(isAuthenticated && !isGuest && user);
  const pdEntry = findPublicDomainBook(book.title, book.author);

  const handleDownloadGateClick = (e: React.MouseEvent) => {
    if (!requireSignedInForBookAction(book.title, 'download')) {
      e.preventDefault();
    }
  };

  return (
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center p-4 sm:p-6 bg-black/35 backdrop-blur-[2px] animate-in fade-in duration-200"
      role="dialog"
      aria-modal="true"
      aria-labelledby="quick-book-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl bg-white rounded-[4px] border border-[#E7E4DC] shadow-[0_32px_70px_-16px_rgba(15,23,42,0.28)] overflow-hidden grid grid-cols-1 sm:grid-cols-12"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Left Studio Cover Presentation */}
        <div className="sm:col-span-5 bg-[#F2F2F2] p-8 flex items-center justify-center relative">
          <span className="absolute top-3.5 left-0 bg-white px-2.5 py-1 text-[10.5px] font-medium text-[#1E2022] shadow-2xs">
            {book.category}
          </span>
          <div className="w-[155px] sm:w-[175px] aspect-[2/3] shadow-[14px_18px_32px_-8px_rgba(15,23,42,0.3)]">
            <SmartBookCover
              title={book.title}
              author={book.author}
              src={book.coverSrc}
              fallbackSrc={book.fallbackCoverSrc}
              className="w-full h-full rounded-[1px]"
            />
          </div>
        </div>

        {/* Right Book Discovery & Download Actions */}
        <div className="sm:col-span-7 p-6 sm:p-8 flex flex-col justify-between space-y-6">
          <div className="space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[11px] font-semibold text-vibe-accent uppercase tracking-[0.12em]">
                  {pdEntry?.available ? 'Instant Free Classic' : book.accentLabel}
                </p>
                <h3
                  id="quick-book-title"
                  className="font-display text-2xl font-normal text-[#1E2022] leading-snug mt-1"
                >
                  {book.title}
                </h3>
                <p className="text-xs text-[#767980] mt-0.5">
                  By {book.author}
                  {book.firstPublishYear ? ` · ${book.firstPublishYear > 0 ? book.firstPublishYear : `${Math.abs(book.firstPublishYear)} BCE`}` : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close preview"
                className="p-1.5 text-[#8A8D93] hover:text-[#1E2022] transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-[13px] text-[#5E6268] leading-[1.7]">{book.description}</p>

            {/* Free Download Formats if Available in Public Domain Registry */}
            {pdEntry?.available && (
              <div className="p-3.5 bg-[#FAF9F6] border border-[#EAE7DF] rounded-[3px] space-y-2.5">
                <div className="flex items-center justify-between text-[11px] text-[#6E7175]">
                  <span className="font-semibold text-[#1E2022]">Direct Offline Downloads</span>
                  <span>{isSignedInReader ? (pdEntry.source || 'Public Archive') : 'Sign in required'}</span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {pdEntry.hasEpub && pdEntry.epubUrl && (
                    <a
                      href={getSafeDownloadHref(pdEntry.epubUrl, book.title, 'epub')}
                      download
                      onClick={handleDownloadGateClick}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-vibe-accent hover:bg-vibe-accent-hover text-white text-xs font-semibold rounded-[2px] transition-colors"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Download EPUB</span>
                    </a>
                  )}
                  {pdEntry.hasPdf && pdEntry.pdfUrl && (
                    <a
                      href={getSafeDownloadHref(pdEntry.pdfUrl, book.title, 'pdf')}
                      download
                      onClick={handleDownloadGateClick}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white hover:bg-[#F3F2EC] text-[#1E2022] border border-[#DDDAD0] text-xs font-semibold rounded-[2px] transition-colors"
                    >
                      <Download className="w-3.5 h-3.5 text-vibe-accent" />
                      <span>Download PDF</span>
                    </a>
                  )}
                  {!pdEntry.hasEpub && pdEntry.pdfUrl && (
                    <a
                      href={pdEntry.pdfUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={handleDownloadGateClick}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white hover:bg-[#F3F2EC] text-[#1E2022] border border-[#DDDAD0] text-xs font-semibold rounded-[2px] transition-colors"
                    >
                      <ExternalLink className="w-3.5 h-3.5 text-vibe-accent" />
                      <span>Open Source</span>
                    </a>
                  )}
                </div>
              </div>
            )}
          </div>

          <div className="flex flex-col sm:flex-row gap-2.5 pt-2 border-t border-[#F0EDE5]">
            <button
              type="button"
              onClick={() => onOpenInLiread(book)}
              className="flex-1 py-3 px-5 bg-vibe-accent hover:bg-vibe-accent-hover text-white text-xs font-semibold rounded-[2px] inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>Open in Liread Library</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={() => onStartTimerForBook(book)}
              className="py-3 px-4 bg-[#FAF9F6] hover:bg-[#EFECE4] text-[#1E2022] border border-[#E2DFD5] text-xs font-medium rounded-[2px] inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <Clock className="w-3.5 h-3.5 text-vibe-accent" />
              <span>Focus Timer</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
