import React, { useEffect } from 'react';
import { ArrowRight, BookOpen, Clock, Download, ExternalLink, Send, X } from 'lucide-react';
import { findPublicDomainBook } from '../../data/publicDomainRegistry';
import { LandingBookItem } from './landingTypes';
import { SmartBookCover } from './SmartBookCover';
import { useAuthStore } from '../../stores/authStore';
import {
  buildTelegramBookRequestUrl,
  getTelegramBotUsername,
  requireSignedInForBookAction,
} from '../../utils/downloadGate';

/** Toggle to re-enable instant public-domain downloads in Quick View when ready. */
const ENABLE_INSTANT_DOWNLOADS = false;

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
  const showInstantDownloads = ENABLE_INSTANT_DOWNLOADS && Boolean(pdEntry?.available);
  const telegramBotUsername = getTelegramBotUsername();
  const telegramEpubUrl = buildTelegramBookRequestUrl(book.title, 'EPUB');
  const telegramPdfUrl = buildTelegramBookRequestUrl(book.title, 'PDF');

  const handleTelegramGateClick = (e: React.MouseEvent) => {
    if (!requireSignedInForBookAction(book.title, 'request')) {
      e.preventDefault();
    }
  };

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
        {/* Left Studio Cover Presentation — Clean Floating Book Cover Without Padding Box */}
        <div className="sm:col-span-5 bg-[#FAF9F6] p-6 sm:p-7 flex items-center justify-center">
          <div className="w-[170px] sm:w-[195px] aspect-[2/3] shadow-[0_20px_38px_-10px_rgba(15,23,42,0.32)]">
            <SmartBookCover
              title={book.title}
              author={book.author}
              src={book.coverSrc}
              fallbackSrc={book.fallbackCoverSrc}
              className="w-full h-full rounded-[2px]"
            />
          </div>
        </div>

        {/* Right Book Discovery & Download Actions */}
        <div className="sm:col-span-7 p-6 sm:p-8 flex flex-col justify-between space-y-6">
          <div className="space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[11px] font-semibold text-vibe-accent uppercase tracking-[0.12em]">
                  {showInstantDownloads ? 'Instant Free Classic' : book.accentLabel}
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
            {showInstantDownloads && pdEntry?.available && (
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
            {/* Telegram Bot Book Request Card (Supports Any Book, Not Only Open Library) */}
            {!showInstantDownloads && (
              <div className="p-3.5 bg-[#FAF9F6] border border-[#EAE7DF] rounded-[3px] space-y-2.5">
                <div className="flex items-center justify-between text-[11px] text-[#6E7175]">
                  <span className="font-semibold text-[#1E2022]">Download via Telegram Bot</span>
                  <span>{isSignedInReader ? `@${telegramBotUsername}` : 'Sign in required'}</span>
                </div>
                <p className="text-[11.5px] text-[#6E7175] leading-relaxed">
                  Request any book—not limited to Open Library classics—for EPUB or PDF delivery via our Telegram bot.
                </p>
                <div className="flex flex-wrap gap-2">
                  <a
                    href={telegramEpubUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={handleTelegramGateClick}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#229ED9] hover:bg-[#1f8ec4] text-white text-xs font-semibold rounded-[2px] transition-colors"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>Get EPUB on Telegram</span>
                  </a>
                  <a
                    href={telegramPdfUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={handleTelegramGateClick}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white hover:bg-[#F3F2EC] text-[#1E2022] border border-[#DDDAD0] text-xs font-semibold rounded-[2px] transition-colors"
                  >
                    <Send className="w-3.5 h-3.5 text-[#229ED9]" />
                    <span>Get PDF on Telegram</span>
                  </a>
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
