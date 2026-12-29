import React, { useState, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  BookOpen,
  Share2,
  Send,
} from 'lucide-react';
import { BookDetailsData, BookSummaryData } from '../../types';
import { useTheme } from '../../context/ThemeContext';
import { requireSignedInForBookAction } from '../../utils/downloadGate';
import { FEATURE_FLAGS } from '../../utils/featureFlags';

type PaperTone = 'white' | 'sepia' | 'night';

interface BookPreviewModalProps {
  isOpen: boolean;
  onClose: () => void;
  book: BookDetailsData;
  summary: BookSummaryData | null;
  availability: {
    available: boolean;
    hasPdf?: boolean;
    hasEpub?: boolean;
  } | null;
  selectedFormat: 'PDF' | 'EPUB';
  onDownload: (format: 'PDF' | 'EPUB') => void;
  onStartTimer: (title: string, author: string, cover?: string) => void;
  onShareBook: (book: {
    title: string;
    author: string;
    coverImageUrl?: string;
    quoteText?: string;
  }) => void;
  telegramUrl?: string;
}

/** Splits raw markdown/text into clean paragraphs stripped of boilerplate & markdown syntax. */
function parseCleanParagraphs(raw?: string): string[] {
  if (!raw) return [];
  const cleaned = raw
    .replace(/\r\n/g, '\n')
    .replace(/###\s*How to Apply These Insights Today[\s\S]*/gi, '')
    .replace(/1\.\s*\*\*Establish a Daily Sanctuary\*\*[\s\S]*/gi, '')
    .replace(/\*\*Establish a Daily Sanctuary\*\*[\s\S]*/gi, '')
    .replace(/###\s+([^\n]+)/g, '$1')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1')
    .replace(/\[.*?\]/g, '')
    .replace(/https?:\/\/\S+/g, '')
    .trim();

  return cleaned
    .split(/\n\n+/)
    .map((p) => p.replace(/\n/g, ' ').trim())
    .filter((p) => p.length > 0 && !p.startsWith('An acclaimed work by'));
}

export const BookPreviewModal: React.FC<BookPreviewModalProps> = ({
  isOpen,
  onClose,
  book,
  summary,
  availability,
  selectedFormat,
  onDownload,
  onStartTimer,
  onShareBook,
  telegramUrl,
}) => {
  const { isDark } = useTheme();
  const [tone, setTone] = useState<PaperTone>(isDark ? 'night' : 'white');
  const [spreadIndex, setSpreadIndex] = useState(0);
  const [coverError, setCoverError] = useState(false);

  // Sync initial tone with app theme & reset spread when modal opens or book changes
  useEffect(() => {
    if (isOpen) {
      setTone(isDark ? 'night' : 'white');
      setSpreadIndex(0);
      setCoverError(false);
    }
  }, [isOpen, book.title, isDark]);

  // Escape & ArrowLeft/ArrowRight keyboard shortcuts + body scroll lock
  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', handleKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [isOpen, onClose]);

  const synopsisParagraphs = useMemo(() => {
    const descParas = parseCleanParagraphs(book.description);
    if (descParas.length > 0) return descParas;
    return parseCleanParagraphs(summary?.fullSummaryMarkdown);
  }, [book.description, summary?.fullSummaryMarkdown]);

  const keyIdeas = useMemo(() => summary?.keyIdeas || [], [summary?.keyIdeas]);
  const notableQuotes = useMemo(() => summary?.notableQuotes || [], [summary?.notableQuotes]);
  const hasSecondSpread = keyIdeas.length > 0 || notableQuotes.length > 0;
  const totalSpreads = hasSecondSpread ? 2 : 1;

  // Arrow keys flip spreads cleanly
  useEffect(() => {
    if (!isOpen || totalSpreads <= 1) return;
    const handleArrows = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') {
        setSpreadIndex((prev) => Math.min(totalSpreads - 1, prev + 1));
      } else if (e.key === 'ArrowLeft') {
        setSpreadIndex((prev) => Math.max(0, prev - 1));
      }
    };
    document.addEventListener('keydown', handleArrows);
    return () => document.removeEventListener('keydown', handleArrows);
  }, [isOpen, totalSpreads]);

  if (!isOpen || typeof document === 'undefined') return null;

  const toneStyles: Record<
    PaperTone,
    {
      shell: string;
      chrome: string;
      muted: string;
      ink: string;
      prose: string;
      border: string;
      spine: string;
      pill: string;
    }
  > = {
    white: {
      shell: 'bg-[#FFFFFF] text-[#0F172A] border-[#E6E4DD]',
      chrome: 'bg-[#FAF9F6]',
      muted: 'text-[#64748B]',
      ink: 'text-[#0F172A]',
      prose: 'text-[#334155]',
      border: 'border-[#E6E4DD]',
      spine: 'from-transparent via-black/[0.045] to-transparent',
      pill: 'bg-[#F5F4EE] text-[#334155] border-[#E6E4DD]',
    },
    sepia: {
      shell: 'bg-[#FBF7EE] text-[#2C241B] border-[#E7DEC8]',
      chrome: 'bg-[#F5EFE0]',
      muted: 'text-[#7A6B55]',
      ink: 'text-[#2C241B]',
      prose: 'text-[#433728]',
      border: 'border-[#E7DEC8]',
      spine: 'from-transparent via-amber-950/[0.06] to-transparent',
      pill: 'bg-[#EFE7D4] text-[#433728] border-[#DFD3B8]',
    },
    night: {
      shell: 'bg-[#111827] text-[#F1F5F9] border-[#1F2937]',
      chrome: 'bg-[#0B0F19]',
      muted: 'text-[#94A3B8]',
      ink: 'text-[#F8FAFC]',
      prose: 'text-[#CBD5E1]',
      border: 'border-[#1F2937]',
      spine: 'from-transparent via-black/45 to-transparent',
      pill: 'bg-[#1F2937] text-[#E2E8F0] border-[#334155]',
    },
  };

  const t = toneStyles[tone];
  const ENABLE_INSTANT_DOWNLOADS = false;
  const isSelectedFormatInstant =
    ENABLE_INSTANT_DOWNLOADS &&
    (selectedFormat === 'PDF' ? Boolean(availability?.hasPdf) : Boolean(availability?.hasEpub));

  const thesisText =
    summary?.oneSentenceTakeaway && !summary.oneSentenceTakeaway.startsWith('An acclaimed work')
      ? summary.oneSentenceTakeaway
      : `An essential work by ${book.author || 'the author'}, presented for unhurried reading and study.`;

  const firstParagraph = synopsisParagraphs[0] || thesisText;
  const remainingParagraphs = synopsisParagraphs.slice(1);
  const firstLetter = firstParagraph.charAt(0);
  const firstRest = firstParagraph.slice(1);

  return createPortal(
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-6 bg-black/60 backdrop-blur-md animate-in fade-in duration-200"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={`Preview of ${book.title}`}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`w-full max-w-4xl h-[min(86dvh,660px)] rounded-[22px] border shadow-[0_32px_90px_-20px_rgba(0,0,0,0.55)] overflow-hidden flex flex-col transition-colors duration-300 animate-in zoom-in-95 duration-200 ${t.shell}`}
      >
        {/* Minimal Gallery Top Chrome */}
        <header
          className={`h-14 px-4 sm:px-7 border-b ${t.border} ${t.chrome} flex items-center justify-between gap-3 sm:gap-4 flex-shrink-0`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <BookOpen className="w-4 h-4 text-vibe-accent flex-shrink-0" strokeWidth={1.75} />
            <div className="flex items-baseline gap-2 min-w-0 truncate">
              <span className={`font-display text-sm sm:text-base font-medium truncate ${t.ink}`}>
                {book.title}
              </span>
              <span className={`hidden sm:inline text-xs truncate ${t.muted}`}>
                by {book.author || 'Unknown Author'}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2.5 sm:gap-3 flex-shrink-0">
            {/* Paper Tone Selector Dots */}
            <div
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full border ${t.border}`}
              title="Reading paper tone"
            >
              <button
                type="button"
                onClick={() => setTone('white')}
                aria-label="Gallery white paper"
                className={`w-3.5 h-3.5 rounded-full bg-white border border-stone-300 transition-transform cursor-pointer ${
                  tone === 'white' ? 'ring-2 ring-vibe-accent scale-110' : 'opacity-70 hover:opacity-100'
                }`}
              />
              <button
                type="button"
                onClick={() => setTone('sepia')}
                aria-label="Warm paper tone"
                className={`w-3.5 h-3.5 rounded-full bg-[#F5EFE0] border border-amber-300 transition-transform cursor-pointer ${
                  tone === 'sepia' ? 'ring-2 ring-vibe-accent scale-110' : 'opacity-70 hover:opacity-100'
                }`}
              />
              <button
                type="button"
                onClick={() => setTone('night')}
                aria-label="Evening dark tone"
                className={`w-3.5 h-3.5 rounded-full bg-[#0B0F19] border border-slate-600 transition-transform cursor-pointer ${
                  tone === 'night' ? 'ring-2 ring-vibe-accent scale-110' : 'opacity-70 hover:opacity-100'
                }`}
              />
            </div>

            {/* Subtle Folio Indicator */}
            <span className={`hidden sm:inline text-[10.5px] font-sans tabular-nums uppercase tracking-[0.14em] ${t.muted}`}>
              {spreadIndex === 0 ? 'Pages I – II' : 'Pages III – IV'}
            </span>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close preview"
              className={`w-8 h-8 rounded-full flex items-center justify-center transition-colors cursor-pointer ${t.muted} ${
                tone === 'night'
                  ? 'bg-white/5 hover:text-white hover:bg-white/10'
                  : 'bg-[#F5F2EA] hover:text-slate-900 hover:bg-[#ECE8DD]'
              }`}
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* Open-Book Two-Page Spread Canvas */}
        <div className="flex-1 min-h-0 relative grid grid-cols-1 md:grid-cols-2 overflow-y-auto md:overflow-hidden">
          {/* Center Spine Fold Shadow on Desktop */}
          <div
            className={`hidden md:block pointer-events-none absolute inset-y-0 left-1/2 -translate-x-1/2 w-10 bg-gradient-to-r ${t.spine} z-10`}
            aria-hidden="true"
          />

          {spreadIndex === 0 ? (
            <>
              {/* ===============================================================
                  SPREAD 1 · LEFT LEAF: TITLE PLATE, EDITION COLOPHON & THESIS
                  =============================================================== */}
              <div
                className={`p-6 sm:p-9 md:p-10 md:pr-12 flex flex-col justify-between border-b md:border-b-0 md:border-r ${t.border} md:overflow-y-auto`}
              >
                <div className="space-y-6">
                  <div className="flex items-center justify-between">
                    <span className={`text-[10.5px] font-sans font-semibold uppercase tracking-[0.18em] ${t.muted}`}>
                      Edition Preview
                    </span>
                    <span className={`text-[10.5px] font-sans tabular-nums font-medium ${t.muted}`}>01</span>
                  </div>

                  {/* Tactile Cover Miniature + Title Block */}
                  <div className="flex items-start gap-5 pt-2">
                    <div className="w-20 sm:w-24 aspect-[2/3] rounded-[10px] overflow-hidden shadow-lg bg-stone-900 flex-shrink-0 relative border border-black/15">
                      {book.coverImageUrl && !coverError ? (
                        <img
                          src={book.coverImageUrl}
                          alt={book.title}
                          onError={() => setCoverError(true)}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full flex flex-col items-center justify-center p-2 text-center text-white">
                          <BookOpen className="w-5 h-5 text-vibe-accent mb-1" />
                          <span className="font-display text-[10px] leading-tight line-clamp-2">
                            {book.title}
                          </span>
                        </div>
                      )}
                      <div className="absolute left-0 top-0 bottom-0 w-2 bg-gradient-to-r from-black/35 to-transparent pointer-events-none" />
                    </div>

                    <div className="space-y-1.5 min-w-0 pt-0.5">
                      <h2 className={`font-display text-xl sm:text-2xl font-semibold leading-tight ${t.ink}`}>
                        {book.title}
                      </h2>
                      <p className={`text-[11px] font-sans font-bold uppercase tracking-[0.14em] ${t.muted}`}>
                        {book.author || 'Unknown Author'}
                      </p>
                      {book.firstPublishYear && (
                        <p className={`text-xs font-sans tabular-nums pt-1 ${t.muted}`}>
                          First published {book.firstPublishYear}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Core Thesis Callout */}
                  <div className={`pt-6 border-t ${t.border} space-y-2`}>
                    <span className={`text-[10.5px] font-sans uppercase tracking-[0.16em] text-vibe-accent font-semibold`}>
                      Core Thesis
                    </span>
                    <blockquote className={`font-display italic text-base sm:text-lg leading-relaxed ${t.ink}`}>
                      “{thesisText}”
                    </blockquote>
                  </div>
                </div>

                {/* Colophon Footer */}
                <div className={`pt-6 mt-6 border-t ${t.border} space-y-3`}>
                  {book.subjects && book.subjects.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {book.subjects.slice(0, 4).map((subj, idx) => (
                        <span
                          key={idx}
                          className={`px-3 py-1 rounded-full text-[10.5px] font-medium border ${t.pill}`}
                        >
                          {subj}
                        </span>
                      ))}
                    </div>
                  )}
                  <div className={`flex items-center justify-between text-[11px] font-sans tabular-nums ${t.muted}`}>
                    <span>Study Guide: ~{summary?.readTimeMinutes || 6} min</span>
                    <span>English Edition</span>
                  </div>
                </div>
              </div>

              {/* ===============================================================
                  SPREAD 1 · RIGHT LEAF: CLEAN EDITORIAL PROSE WITH DROP CAP
                  =============================================================== */}
              <div className="p-6 sm:p-9 md:p-10 md:pl-12 flex flex-col justify-between md:overflow-y-auto">
                <div className="space-y-5">
                  <div className="flex items-center justify-between">
                    <span className={`text-[10.5px] font-sans font-semibold uppercase tracking-[0.18em] ${t.muted}`}>
                      Opening Excerpt &amp; Synopsis
                    </span>
                    <span className={`text-[10.5px] font-sans tabular-nums font-medium ${t.muted}`}>02</span>
                  </div>

                  <div className={`space-y-4 font-serif text-[15px] sm:text-base leading-[1.85] ${t.prose} pt-1`}>
                    <p>
                      {firstLetter && (
                        <span className={`float-left font-display text-5xl leading-[0.82] font-semibold mr-3 mt-1.5 text-vibe-accent`}>
                          {firstLetter}
                        </span>
                      )}
                      {firstRest}
                    </p>

                    {remainingParagraphs.map((para, idx) => (
                      <p key={idx}>{para}</p>
                    ))}
                  </div>
                </div>

                {hasSecondSpread && (
                  <div className={`pt-6 mt-6 border-t ${t.border} flex items-center justify-end`}>
                    <button
                      type="button"
                      onClick={() => setSpreadIndex(1)}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-vibe-accent hover:underline cursor-pointer"
                    >
                      <span>Turn to Key Ideas & Passages</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>
            </>
          ) : (
            <>
              {/* ===============================================================
                  SPREAD 2 · LEFT LEAF: KEY FRAMEWORKS & IDEAS
                  =============================================================== */}
              <div
                className={`p-6 sm:p-9 md:p-10 md:pr-12 flex flex-col justify-between border-b md:border-b-0 md:border-r ${t.border} md:overflow-y-auto`}
              >
                <div className="space-y-6">
                  <div className="flex items-center justify-between">
                    <span className={`text-[10.5px] font-sans font-semibold uppercase tracking-[0.18em] ${t.muted}`}>
                      Key Frameworks
                    </span>
                    <span className={`text-[10.5px] font-sans tabular-nums font-medium ${t.muted}`}>03</span>
                  </div>

                  {keyIdeas.length > 0 ? (
                    <div className="space-y-5">
                      {keyIdeas.map((idea, idx) => (
                        <div key={idx} className={`space-y-1.5 pb-4 border-b last:border-b-0 ${t.border}`}>
                          <h4 className={`font-sans text-xs sm:text-sm font-semibold ${t.ink}`}>
                            {idea.title}
                          </h4>
                          <p className={`font-serif text-sm leading-relaxed ${t.prose}`}>
                            {idea.description}
                          </p>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="space-y-4 font-serif text-sm leading-relaxed">
                      <p className={t.prose}>
                        Read {book.title} at an intentional pace using Liread’s focus timer and bookmark key passages as you discover them.
                      </p>
                    </div>
                  )}
                </div>
              </div>

              {/* ===============================================================
                  SPREAD 2 · RIGHT LEAF: SELECTED LITERARY PASSAGES
                  =============================================================== */}
              <div className="p-6 sm:p-9 md:p-10 md:pl-12 flex flex-col justify-between md:overflow-y-auto">
                <div className="space-y-6">
                  <div className="flex items-center justify-between">
                    <span className={`text-[10.5px] font-sans font-semibold uppercase tracking-[0.18em] ${t.muted}`}>
                      Selected Passages
                    </span>
                    <span className={`text-[10.5px] font-sans tabular-nums font-medium ${t.muted}`}>04</span>
                  </div>

                  {notableQuotes.length > 0 ? (
                    <div className="space-y-5">
                      {notableQuotes.map((quote, idx) => (
                        <div key={idx} className={`pl-4 border-l-2 border-vibe-accent space-y-2`}>
                          <blockquote className={`font-display italic text-base leading-relaxed ${t.ink}`}>
                            {quote}
                          </blockquote>
                          {FEATURE_FLAGS.ENABLE_FEED_UI && (
                            <button
                              type="button"
                              onClick={() => {
                                onClose();
                                onShareBook({
                                  title: book.title,
                                  author: book.author,
                                  coverImageUrl: book.coverImageUrl,
                                  quoteText: quote,
                                });
                              }}
                              className={`inline-flex items-center gap-1 text-[11px] font-medium ${t.muted} hover:text-vibe-accent transition-colors cursor-pointer`}
                            >
                              <Share2 className="w-3 h-3" />
                              <span>Share passage</span>
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="py-10 text-center space-y-3">
                      <p className={`font-display italic text-base ${t.prose}`}>
                        No excerpts recorded yet.
                      </p>
                      {FEATURE_FLAGS.ENABLE_FEED_UI && (
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            onShareBook({
                              title: book.title,
                              author: book.author,
                              coverImageUrl: book.coverImageUrl,
                            });
                          }}
                          className="text-xs font-semibold text-vibe-accent hover:underline cursor-pointer"
                        >
                          Share the first quote from this book →
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </>
          )}
        </div>

        {/* Minimal Folio Navigation & Studio Footer */}
        <footer
          className={`h-16 px-4 sm:px-7 border-t ${t.border} ${t.chrome} flex items-center justify-between gap-3 flex-shrink-0`}
        >
          {/* Left: Tactile Spread Switcher */}
          <div className="flex items-center gap-2">
            {totalSpreads > 1 ? (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={spreadIndex === 0}
                  onClick={() => setSpreadIndex((p) => Math.max(0, p - 1))}
                  className={`h-9 px-3.5 rounded-full border text-xs font-semibold flex items-center gap-1 transition-all cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed ${t.pill}`}
                  aria-label="Previous spread"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Prev</span>
                </button>
                <span className={`px-2 text-[11px] font-sans tabular-nums font-medium ${t.muted}`}>
                  {spreadIndex + 1} / {totalSpreads}
                </span>
                <button
                  type="button"
                  disabled={spreadIndex === totalSpreads - 1}
                  onClick={() => setSpreadIndex((p) => Math.min(totalSpreads - 1, p + 1))}
                  className={`h-9 px-3.5 rounded-full border text-xs font-semibold flex items-center gap-1 transition-all cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed ${t.pill}`}
                  aria-label="Next spread"
                >
                  <span className="hidden sm:inline">Next</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            ) : (
              <span className={`text-[11px] font-sans font-medium ${t.muted}`}>
                Single Spread Preview
              </span>
            )}
          </div>

          {/* Right: Clean Utility Actions */}
          <div className="flex items-center gap-2">
            {availability?.available && isSelectedFormatInstant ? (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onDownload(selectedFormat);
                }}
                className={`h-9 px-4 rounded-full text-xs font-semibold border transition-colors flex items-center gap-1.5 cursor-pointer hover:border-vibe-accent ${t.pill}`}
              >
                <Download className="w-3.5 h-3.5 text-vibe-accent" />
                <span className="hidden sm:inline">Download {selectedFormat}</span>
                <span className="sm:hidden">{selectedFormat}</span>
              </button>
            ) : telegramUrl ? (
              <a
                href={telegramUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={(e) => {
                  if (!requireSignedInForBookAction(book.title, 'request')) {
                    e.preventDefault();
                    onClose();
                  }
                }}
                className={`h-9 px-4 rounded-full text-xs font-semibold border transition-colors flex items-center gap-1.5 cursor-pointer hover:border-[#229ED9] ${t.pill}`}
              >
                <Send className="w-3 h-3 text-[#229ED9]" />
                <span className="hidden sm:inline">Get on Telegram</span>
                <span className="sm:hidden">Telegram</span>
              </a>
            ) : null}

            <button
              type="button"
              onClick={() => {
                onClose();
                onStartTimer(book.title, book.author, book.coverImageUrl);
              }}
              className={`h-9 px-4 sm:px-5 rounded-full text-xs font-semibold transition-colors flex items-center gap-1.5 cursor-pointer ${
                tone === 'night'
                  ? 'bg-vibe-accent hover:bg-vibe-accent-hover text-[#064E3B]'
                  : 'bg-[#181A1C] hover:bg-[#2c2f33] text-white'
              }`}
            >
              <Clock className={`w-3.5 h-3.5 ${tone === 'night' ? 'text-[#064E3B]' : 'text-amber-300'}`} />
              <span>Start Reading</span>
            </button>
          </div>
        </footer>
      </div>
    </div>,
    document.body
  );
};
