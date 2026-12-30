import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  ArrowLeft,
  Clock,
  BookOpen,
  Bookmark,
  Share2,
  Star,
  Check,
  Quote,
  Loader2,
  Plus,
  ChevronDown,
  ChevronRight,
  Trash2,
  Download,
  Send,
  Bell,
  Eye,
  ArrowDown,
  Library,
} from 'lucide-react';
import { BookPreviewModal } from './BookPreviewModal';
import { BookDetailsData, BookSummaryData } from '../../types';
import { aiSummaryService } from '../../services/aiSummaryService';
import { bookSearchService, sanitizeOpenLibraryCover } from '../../services/bookSearchService';
import { bookshelfService, BookshelfItem } from '../../services/bookshelfService';
import { useAuthStore } from '../../stores/authStore';
import { useNoticeStore, toast } from '../../stores/noticeStore';
import { useFeedStore } from '../../stores/feedStore';
import { PostCard } from '../feed/PostCard';
import { findPublicDomainBook } from '../../data/publicDomainRegistry';
import { WEEKLY_BOOK_ROSTER } from '../../data/bookOfTheWeek';
import {
  buildTelegramBookRequestUrl,
  getTelegramBotUsername,
  requireSignedInForBookAction,
} from '../../utils/downloadGate';
import { StartReadingButton } from '../ui/EditorialElements';
import { FEATURE_FLAGS } from '../../utils/featureFlags';

/** Toggle to re-enable instant public-domain downloads when ready. */
const ENABLE_INSTANT_DOWNLOADS = FEATURE_FLAGS.ENABLE_INSTANT_DOWNLOADS;

interface BookAvailability {
  available: boolean;
  primaryFormat?: 'PDF' | 'EPUB';
  hasPdf?: boolean;
  hasEpub?: boolean;
  pdfUrl?: string;
  epubUrl?: string;
  source?: string;
}

interface ShelfRailBook {
  title: string;
  author: string;
  coverImageUrl?: string;
  badge?: string;
}

interface BookDetailsViewProps {
  book: BookDetailsData;
  onBack: () => void;
  onStartTimer: (title: string, author: string, cover?: string) => void;
  onShareBook: (book: {
    title: string;
    author: string;
    coverImageUrl?: string;
    quoteText?: string;
    pageNumber?: number | string;
  }) => void;
  onViewBookDetails?: (title: string, author: string, cover?: string) => void;
  onOpenBookshelf?: () => void;
  onViewUserProfile?: (userId: string) => void;
}

function renderFormattedInline(text: string): React.ReactNode {
  const parts: React.ReactNode[] = [];
  const regex = /(\*\*[^*]+\*\*|\*[^*]+\*)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push(text.slice(lastIndex, match.index));
    }
    const token = match[0];
    if (token.startsWith('**') && token.endsWith('**')) {
      parts.push(
        <strong key={match.index} className="font-semibold text-vibe-ink">
          {token.slice(2, -2)}
        </strong>
      );
    } else if (token.startsWith('*') && token.endsWith('*')) {
      parts.push(
        <em key={match.index} className="italic text-vibe-ink/90">
          {token.slice(1, -1)}
        </em>
      );
    }
    lastIndex = regex.lastIndex;
  }

  if (lastIndex < text.length) {
    parts.push(text.slice(lastIndex));
  }

  return parts.length > 0 ? parts : text;
}

function renderMarkdownContent(rawContent: string, fontClass: string): React.ReactNode {
  let clean = rawContent
    .replace(/\r\n/g, '\n')
    .replace(/###\s*How to Apply These Insights Today[\s\S]*/gi, '')
    .replace(/1\.\s*\*\*Establish a Daily Sanctuary\*\*[\s\S]*/gi, '')
    .replace(/\*\*Establish a Daily Sanctuary\*\*[\s\S]*/gi, '')
    .trim();

  clean = clean.replace(/([^\n])\n(###\s+)/g, '$1\n\n$2');
  clean = clean.replace(/(###[^\n]+)\n([^\n#])/g, '$1\n\n$2');

  const blocks = clean.split(/\n\n+/).filter((b) => b.trim().length > 0);

  return (
    <div className="space-y-4">
      {blocks.map((block, idx) => {
        const trimmed = block.trim();

        if (trimmed.startsWith('### ')) {
          const headingText = trimmed.replace(/^###\s+/, '');
          return (
            <h4
              key={idx}
              className={`font-display text-lg sm:text-xl font-medium text-vibe-ink ${idx === 0 ? 'pt-0' : 'pt-4'} pb-1.5 border-b border-vibe-border/50 tracking-tight`}
            >
              {headingText}
            </h4>
          );
        }

        const lines = trimmed.split('\n').filter((l) => l.trim().length > 0);
        const isList = lines.length > 1 && lines.every((l) => /^(\d+\.|\-|\*)\s+/.test(l.trim()));

        if (isList) {
          return (
            <div key={idx} className="space-y-2.5 my-3 pl-1">
              {lines.map((line, lIdx) => {
                const m = line.trim().match(/^(\d+\.|\-|\*)\s+(.*)/);
                const prefix = m ? m[1] : '';
                const body = m ? m[2] : line;
                return (
                  <div key={lIdx} className="flex items-start gap-2.5">
                    <span className="flex-shrink-0 w-5 h-5 rounded-full bg-[#F5F2EA] dark:bg-vibe-accent-subtle text-vibe-accent font-sans tabular-nums text-[11px] font-bold flex items-center justify-center mt-0.5">
                      {prefix.replace(/\./, '')}
                    </span>
                    <div className={`${fontClass} leading-relaxed`}>
                      {renderFormattedInline(body)}
                    </div>
                  </div>
                );
              })}
            </div>
          );
        }

        return (
          <p key={idx} className={`${fontClass} leading-relaxed`}>
            {renderFormattedInline(trimmed)}
          </p>
        );
      })}
    </div>
  );
}

/** Extracts plain prose preview from markdown/description without markdown symbols. */
function extractCleanLeadExcerpt(raw?: string, maxLength = 340): string {
  if (!raw) return '';
  const cleaned = raw
    .replace(/###\s+[^\n]+/g, '')
    .replace(/\*\*/g, '')
    .replace(/\*/g, '')
    .replace(/\[.*?\]/g, '')
    .replace(/https?:\/\/\S+/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (cleaned.length <= maxLength) return cleaned;
  const cut = cleaned.slice(0, maxLength);
  const lastSpace = cut.lastIndexOf(' ');
  return `${cut.slice(0, lastSpace > 180 ? lastSpace : maxLength)}…`;
}

const OVERVIEW_STOPWORDS = new Set([
  'the', 'and', 'for', 'that', 'with', 'this', 'from', 'into', 'about', 'what',
  'when', 'where', 'which', 'their', 'there', 'they', 'them', 'then', 'than',
  'were', 'was', 'are', 'but', 'not', 'you', 'your', 'our', 'his', 'her', 'its',
  'has', 'have', 'had', 'been', 'will', 'would', 'could', 'should', 'can', 'may',
  'most', 'more', 'some', 'such', 'only', 'also', 'over', 'who', 'how', 'why',
  'all', 'one', 'two', 'between', 'through', 'written', 'book', 'author', 'readers',
  'reader', 'life', 'work', 'works', 'world',
]);

function cleanEditorialBlock(raw?: string): string {
  if (!raw) return '';
  return raw
    .replace(/\r\n/g, '\n')
    .replace(/###\s*How to Apply These Insights Today[\s\S]*/gi, '')
    .replace(/1\.\s*\*\*Establish a Daily Sanctuary\*\*[\s\S]*/gi, '')
    .replace(/\*\*Establish a Daily Sanctuary\*\*[\s\S]*/gi, '')
    .trim();
}

function normalizeForComparison(text: string): string {
  return text
    .replace(/###\s+[^\n]+/g, ' ')
    .replace(/[*_`~>[\]()]/g, ' ')
    .replace(/[^a-zA-Z0-9\s]/g, ' ')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

function getContentTokens(text: string): Set<string> {
  const words = normalizeForComparison(text).split(' ');
  const tokens = new Set<string>();
  for (const w of words) {
    if (w.length >= 4 && !OVERVIEW_STOPWORDS.has(w)) {
      tokens.add(w);
    }
  }
  return tokens;
}

function hasSignificantOverlap(a: string, b: string): boolean {
  const normA = normalizeForComparison(a);
  const normB = normalizeForComparison(b);
  if (!normA || !normB) return false;
  if (normA === normB || normA.includes(normB) || normB.includes(normA)) {
    return true;
  }
  const tokensA = getContentTokens(normA);
  const tokensB = getContentTokens(normB);
  const minSize = Math.min(tokensA.size, tokensB.size);
  if (minSize < 4) return false;
  let shared = 0;
  for (const token of tokensA) {
    if (tokensB.has(token)) shared += 1;
  }
  return shared / minSize >= 0.35;
}

/**
 * Blends a book's catalog description and summary markdown into a single,
 * non-repetitive overview for the "About" section.
 */
function buildUnifiedBookOverview(description?: string, fullSummaryMarkdown?: string): string {
  const cleanDesc = cleanEditorialBlock(description);
  const rawSummary = cleanEditorialBlock(fullSummaryMarkdown);
  const cleanSummary =
    rawSummary && !rawSummary.startsWith('An acclaimed work by') ? rawSummary : '';

  if (!cleanDesc) return cleanSummary;
  if (!cleanSummary) return cleanDesc;

  // Identical or contained text — show only the fuller version once
  if (normalizeForComparison(cleanDesc) === normalizeForComparison(cleanSummary)) {
    return cleanSummary.length >= cleanDesc.length ? cleanSummary : cleanDesc;
  }

  // Normalize heading spacing so section splits are reliable
  const normalizedSummary = cleanSummary
    .replace(/([^\n])\n(###\s+)/g, '$1\n\n$2')
    .replace(/(###[^\n]+)\n([^\n#])/g, '$1\n\n$2');

  const hasHeadings = /(?:^|\n)###\s+/.test(normalizedSummary);

  if (hasHeadings) {
    const sections = normalizedSummary.split(/\n{2,}(?=###\s+)/).filter((s) => s.trim().length > 0);
    const firstSection = sections[0] || '';
    const firstSectionBody = firstSection.replace(/^###\s+[^\n]+\n*/m, '').trim();
    const restSections = sections.slice(1);

    // When the opening section overlaps the description (like curated & AI summaries),
    // show the unified summary directly so the intro is never repeated.
    if (hasSignificantOverlap(cleanDesc, firstSectionBody)) {
      if (cleanDesc.length > firstSectionBody.length * 1.4 && restSections.length > 0) {
        return [cleanDesc, ...restSections].join('\n\n');
      }
      return normalizedSummary;
    }

    // Even when wording differs, avoid stacking two separate overview intros back-to-back
    // if the description is just a short blurb and the summary already opens cleanly.
    if (cleanDesc.length <= 360 && firstSectionBody.length >= 160) {
      return normalizedSummary;
    }

    // Otherwise blend the full unique description with any remaining distinct sections
    return [cleanDesc, ...sections].join('\n\n');
  }

  // Plain unstructured summary: avoid repeating if it overlaps the description
  if (hasSignificantOverlap(cleanDesc, normalizedSummary)) {
    return normalizedSummary.length >= cleanDesc.length ? normalizedSummary : cleanDesc;
  }

  return `${cleanDesc}\n\n${normalizedSummary}`;
}

/** Miniature tactile cover thumbnail used in the right vertical bookshelf rail. */
const RailCoverThumbnail: React.FC<{
  title: string;
  author: string;
  coverImageUrl?: string;
  className?: string;
}> = ({ title, author, coverImageUrl, className = 'w-14 h-20' }) => {
  const [imgErr, setImgErr] = useState(false);

  useEffect(() => {
    setImgErr(false);
  }, [coverImageUrl]);

  if (coverImageUrl && !imgErr) {
    return (
      <div className={`relative ${className} rounded-[8px] overflow-hidden shadow-md border border-black/10 dark:border-white/10 bg-stone-900 flex-shrink-0`}>
        <img
          src={coverImageUrl}
          alt={title}
          loading="lazy"
          onError={() => setImgErr(true)}
          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
        />
        <div className="absolute left-0 top-0 bottom-0 w-1.5 bg-gradient-to-r from-black/35 to-transparent pointer-events-none" />
      </div>
    );
  }

  return (
    <div className={`relative ${className} rounded-[8px] overflow-hidden shadow-md border border-stone-700/40 bg-stone-900 p-1.5 flex flex-col justify-between text-left flex-shrink-0`}>
      <div className="absolute left-0 top-0 bottom-0 w-1.5 bg-gradient-to-r from-black/50 to-transparent pointer-events-none" />
      <span className="text-[7px] font-sans uppercase tracking-widest text-white/50 pl-0.5 truncate">Liread</span>
      <p className="font-display text-[9px] font-semibold text-white leading-tight line-clamp-2 pl-0.5">
        {title}
      </p>
      <span className="text-[7px] text-white/60 truncate pl-0.5">{author}</span>
    </div>
  );
};

export const BookDetailsView: React.FC<BookDetailsViewProps> = ({
  book,
  onBack,
  onStartTimer,
  onShareBook,
  onViewBookDetails,
  onOpenBookshelf,
  onViewUserProfile,
}) => {
  const { user, isAuthenticated, isGuest, openAuthModal, refreshProfile } = useAuthStore();
  const [isUpdatingShelf, setIsUpdatingShelf] = useState(false);
  const { showAlertModal } = useNoticeStore();
  const { posts } = useFeedStore();

  const [detailedBook, setDetailedBook] = useState<BookDetailsData>(book);
  const [isLoadingDetails, setIsLoadingDetails] = useState(false);
  const [isLoadingRating, setIsLoadingRating] = useState(false);

  // Summary State
  const [summary, setSummary] = useState<BookSummaryData | null>(null);
  const [isLoadingSummary, setIsLoadingSummary] = useState(false);
  const [activeTab, setActiveTab] = useState<'about' | 'quotes'>('about');

  // Bookshelf status & right-rail state
  const [bookshelfStatus, setBookshelfStatus] = useState<'none' | 'want_to_read' | 'currently_reading' | 'finished'>('none');
  const [showStatusDropdown, setShowStatusDropdown] = useState(false);
  const [userShelfItems, setUserShelfItems] = useState<BookshelfItem[]>([]);
  const [coverError, setCoverError] = useState(false);
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);

  // Zero Broken Promises: Instant Book Availability & Download State
  const [availability, setAvailability] = useState<BookAvailability | null>(null);
  const [isCheckingAvailability, setIsCheckingAvailability] = useState<boolean>(true);
  const [selectedFormat, setSelectedFormat] = useState<'PDF' | 'EPUB'>('EPUB');
  const [isDownloading, setIsDownloading] = useState<boolean>(false);

  const summarySectionRef = useRef<HTMLDivElement>(null);
  const shelfDropdownRef = useRef<HTMLDivElement>(null);

  const telegramBotUsername = getTelegramBotUsername();

  const telegramRequestUrl = buildTelegramBookRequestUrl(detailedBook.title);
  const telegramPdfRequestUrl = buildTelegramBookRequestUrl(detailedBook.title, 'PDF');
  const telegramEpubRequestUrl = buildTelegramBookRequestUrl(detailedBook.title, 'EPUB');

  const telegramBotUrl = (() => {
    if (detailedBook.telegramMessageId) {
      return `https://t.me/${telegramBotUsername}?start=${detailedBook.telegramMessageId}`;
    }
    if (detailedBook.telegramFileUrl) {
      return detailedBook.telegramFileUrl;
    }
    return telegramRequestUrl;
  })();

  const isPdfInstant = ENABLE_INSTANT_DOWNLOADS && Boolean(availability?.hasPdf);
  const isEpubInstant = ENABLE_INSTANT_DOWNLOADS && Boolean(availability?.hasEpub);
  const isSelectedFormatInstant = selectedFormat === 'PDF' ? isPdfInstant : isEpubInstant;
  const isSignedInReader = Boolean(isAuthenticated && !isGuest && user);

  const handleTelegramBookClick = (e: React.MouseEvent) => {
    if (!requireSignedInForBookAction(detailedBook.title, 'request')) {
      e.preventDefault();
    }
  };

  // Close shelf dropdown on outside click or Escape key
  useEffect(() => {
    if (!showStatusDropdown) return;
    const handleOutside = (e: MouseEvent) => {
      if (shelfDropdownRef.current && !shelfDropdownRef.current.contains(e.target as Node)) {
        setShowStatusDropdown(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowStatusDropdown(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [showStatusDropdown]);

  // Check bookshelf status & fetch full user bookshelf for right vertical rail
  useEffect(() => {
    let isMounted = true;
    async function loadShelfContext() {
      if (!user || isGuest || !detailedBook.title) {
        setBookshelfStatus('none');
        setUserShelfItems([]);
        return;
      }
      try {
        const [item, fullShelf] = await Promise.all([
          bookshelfService.getBookStatus(user.id, detailedBook.title),
          bookshelfService.getBookshelf(user.id),
        ]);
        if (isMounted) {
          setBookshelfStatus(item ? item.status : 'none');
          setUserShelfItems(fullShelf || []);
        }
      } catch (err) {
        console.warn('Failed to load bookshelf context:', err);
      }
    }
    loadShelfContext();
    return () => {
      isMounted = false;
    };
  }, [user?.id, isGuest, detailedBook.title]);

  // Automatically check availability on mount / when title or author changes
  useEffect(() => {
    let isMounted = true;
    const title = detailedBook.title?.trim();
    const author = detailedBook.author?.trim();

    if (!ENABLE_INSTANT_DOWNLOADS) {
      setIsCheckingAvailability(false);
      setAvailability({ available: false });
      return;
    }

    if (!title) {
      setIsCheckingAvailability(false);
      setAvailability({ available: false });
      return;
    }

    setIsCheckingAvailability(true);
    setAvailability(null);

    const localMatch = findPublicDomainBook(title, author);
    if (localMatch && localMatch.available) {
      setAvailability(localMatch);
      if (localMatch.primaryFormat) {
        setSelectedFormat(localMatch.primaryFormat);
      } else if (localMatch.hasEpub) {
        setSelectedFormat('EPUB');
      } else if (localMatch.hasPdf) {
        setSelectedFormat('PDF');
      }
      setIsCheckingAvailability(false);
      return;
    }

    const abortController = new AbortController();

    async function checkAvailability() {
      try {
        const queryParams = new URLSearchParams({
          mode: 'check',
          title,
          author: author || '',
        });

        const res = await fetch(`/api/book-file?${queryParams.toString()}`, {
          signal: abortController.signal,
        });

        if (!res.ok) {
          throw new Error(`Availability check returned HTTP ${res.status}`);
        }

        const data: BookAvailability = await res.json();
        if (isMounted) {
          setAvailability(data);
          if (data.available) {
            if (data.primaryFormat) {
              setSelectedFormat(data.primaryFormat);
            } else if (data.hasEpub) {
              setSelectedFormat('EPUB');
            } else if (data.hasPdf) {
              setSelectedFormat('PDF');
            }
          }
        }
      } catch (err: any) {
        if (err.name !== 'AbortError' && isMounted) {
          setAvailability({ available: false });
        }
      } finally {
        if (isMounted) {
          setIsCheckingAvailability(false);
        }
      }
    }

    checkAvailability();

    return () => {
      isMounted = false;
      abortController.abort();
    };
  }, [detailedBook.title, detailedBook.author]);

  const handleDownload = async (formatChoice: 'PDF' | 'EPUB') => {
    if (!requireSignedInForBookAction(detailedBook.title, 'download')) return;
    if (isDownloading) return;
    setIsDownloading(true);

    const title = detailedBook.title.trim();
    const author = (detailedBook.author || '').trim();
    const formatParam = formatChoice.toLowerCase();
    const directFileUrl = formatChoice === 'EPUB' ? availability?.epubUrl : (availability?.pdfUrl || availability?.epubUrl);

    const queryParams = new URLSearchParams({
      mode: 'download',
      title,
      author,
      format: formatParam,
      ...(directFileUrl ? { url: directFileUrl } : {}),
    });
    const downloadUrl = `/api/book-file?${queryParams.toString()}`;
    const cleanFilename = `${title.replace(/[/\\?%*:|"<>]/g, '_')}.${formatParam}`;

    toast.info(`Preparing ${formatChoice} instant download for "${title}"...`, 'Downloading');

    try {
      const response = await fetch(downloadUrl);
      if (!response.ok) {
        throw new Error(`Server returned status ${response.status}`);
      }

      const blob = await response.blob();
      const blobUrl = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = blobUrl;
      link.setAttribute('download', cleanFilename);
      link.style.display = 'none';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setTimeout(() => URL.revokeObjectURL(blobUrl), 10000);

      toast.success(`"${title}" has been saved to your Downloads!`, 'Download Complete');
    } catch (err) {
      console.warn('[InstantDownload] Proxy streaming encountered an issue, trying backup mirror:', err);

      if (directFileUrl) {
        toast.info('Downloading directly from public domain mirror...', 'Direct Mirror');
        const link = document.createElement('a');
        link.href = directFileUrl;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        link.style.display = 'none';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
      } else {
        toast.error('Instant download is temporarily unavailable for this title. You can request it via Telegram!', 'Download Failed');
      }
    } finally {
      setIsDownloading(false);
    }
  };

  const bodyFontClass = 'font-serif text-base sm:text-[17px] leading-[1.85] text-vibe-ink/90';

  // Sync detailedBook state whenever book prop changes
  useEffect(() => {
    setCoverError(false);
    setDetailedBook({
      ...book,
      coverImageUrl: sanitizeOpenLibraryCover(book.title, book.author, book.coverImageUrl),
    });
  }, [
    book.title,
    book.author,
    book.coverImageUrl,
    book.description,
    book.ratingAverage,
    book.ratingCount,
  ]);

  // Fetch deeper book details and authentic Open Library rating when missing
  useEffect(() => {
    let isMounted = true;
    const abortController = new AbortController();

    async function loadBookMetadataAndRating() {
      const needsDetails = !book.description;
      const needsRating = book.ratingAverage == null;

      if (!needsDetails && !needsRating) {
        setIsLoadingDetails(false);
        setIsLoadingRating(false);
        return;
      }

      if (needsDetails) {
        setIsLoadingDetails(true);
      }
      if (needsRating) {
        setIsLoadingRating(true);
      }

      try {
        if (needsDetails) {
          const fullData = await bookSearchService.getBookDetails(
            book.title,
            book.author,
            book.workKey,
            book.coverImageUrl,
            abortController.signal
          );
          if (isMounted) {
            setDetailedBook({
              ...book,
              description: fullData.description || book.description,
              subjects:
                fullData.subjects ||
                (book.subjects && book.subjects.length > 0
                  ? book.subjects
                  : ['Literature', 'Philosophy', 'Focus']),
              firstPublishYear: fullData.firstPublishYear || book.firstPublishYear,
              coverImageUrl: sanitizeOpenLibraryCover(
                book.title,
                book.author,
                book.coverImageUrl || fullData.coverImageUrl
              ),
              ratingAverage: fullData.ratingAverage ?? book.ratingAverage,
              ratingCount: fullData.ratingCount ?? book.ratingCount,
            });
          }
        } else {
          const ratingData = await bookSearchService.getBookRating(
            book.title,
            book.author,
            book.workKey,
            abortController.signal
          );
          if (isMounted && ratingData.ratingAverage !== undefined) {
            setDetailedBook((prev) => ({
              ...prev,
              ratingAverage: ratingData.ratingAverage,
              ratingCount: ratingData.ratingCount,
            }));
          }
        }
      } catch (err: any) {
        if (err?.name !== 'AbortError') {
          console.warn('Failed to fetch full book details or rating:', err);
        }
      } finally {
        if (isMounted) {
          setIsLoadingDetails(false);
          setIsLoadingRating(false);
        }
      }
    }

    loadBookMetadataAndRating();
    return () => {
      isMounted = false;
      abortController.abort();
    };
  }, [
    book.title,
    book.author,
    book.coverImageUrl,
    book.description,
    book.workKey,
    book.ratingAverage,
    book.ratingCount,
  ]);

  // Load summary on mount or when requested
  useEffect(() => {
    let isMounted = true;
    async function loadSummary() {
      setIsLoadingSummary(true);
      try {
        const res = await aiSummaryService.getBookSummary(
          detailedBook.title,
          detailedBook.author,
          detailedBook.description
        );
        if (isMounted) {
          setSummary(res);
        }
      } catch (err) {
        console.warn('Failed to load summary:', err);
      } finally {
        if (isMounted) setIsLoadingSummary(false);
      }
    }
    loadSummary();
    return () => {
      isMounted = false;
    };
  }, [detailedBook.title, detailedBook.author, detailedBook.description]);

  const handleBookshelfToggle = async (status: 'want_to_read' | 'currently_reading' | 'finished') => {
    if (isGuest || !user) {
      showAlertModal({
        type: 'guest',
        title: 'Sign In Required',
        message: 'Create a free account or sign in to track books on your personal bookshelf across your devices.',
        confirmLabel: 'Sign In',
        cancelLabel: 'Keep Browsing',
        onConfirm: () => openAuthModal('signin'),
      });
      return;
    }

    setShowStatusDropdown(false);
    setIsUpdatingShelf(true);
    setBookshelfStatus(status);

    try {
      await bookshelfService.setBookStatus(user.id, {
        title: detailedBook.title,
        author: detailedBook.author,
        coverImageUrl: detailedBook.coverImageUrl,
        status,
        progressPercentage: status === 'finished' ? 100 : status === 'want_to_read' ? 0 : 25,
      });

      const label =
        status === 'want_to_read'
          ? 'Want to Read'
          : status === 'currently_reading'
          ? 'Currently Reading'
          : 'Finished';

      toast.success(`"${detailedBook.title}" added to your ${label} shelf.`, 'Bookshelf Updated');
      const updatedShelf = await bookshelfService.getBookshelf(user.id);
      setUserShelfItems(updatedShelf || []);
      await refreshProfile();
    } catch (err) {
      console.error('Failed to update bookshelf:', err);
      toast.error('Could not save to bookshelf. Please try again.', 'Error');
    } finally {
      setIsUpdatingShelf(false);
    }
  };

  const handleRemoveFromShelf = async () => {
    if (isGuest || !user) return;
    setShowStatusDropdown(false);
    setIsUpdatingShelf(true);
    setBookshelfStatus('none');

    try {
      await bookshelfService.removeBookByTitle(user.id, detailedBook.title);
      toast.info(`"${detailedBook.title}" removed from your bookshelf.`, 'Removed from Shelf');
      const updatedShelf = await bookshelfService.getBookshelf(user.id);
      setUserShelfItems(updatedShelf || []);
      await refreshProfile();
    } catch (err) {
      console.error('Failed to remove from bookshelf:', err);
      toast.error('Could not remove from bookshelf.', 'Error');
    } finally {
      setIsUpdatingShelf(false);
    }
  };

  // Filter community posts that talk about this specific book
  const bookRelatedPosts = useMemo(() => {
    const cleanTarget = detailedBook.title.toLowerCase();
    return posts.filter(
      (p) =>
        p.bookTitle.toLowerCase().includes(cleanTarget) ||
        cleanTarget.includes(p.bookTitle.toLowerCase())
    );
  }, [posts, detailedBook.title]);

  // Build right-rail bookshelf recommendations (prioritizes user's own shelf, padded with curated catalog)
  const rightRailBooks = useMemo<ShelfRailBook[]>(() => {
    const currentKey = detailedBook.title.trim().toLowerCase();
    const seen = new Set<string>([currentKey]);
    const list: ShelfRailBook[] = [];

    for (const item of userShelfItems) {
      const k = item.title.trim().toLowerCase();
      if (!seen.has(k)) {
        seen.add(k);
        list.push({
          title: item.title,
          author: item.author,
          coverImageUrl: sanitizeOpenLibraryCover(item.title, item.author, item.coverImageUrl),
          badge: item.status === 'currently_reading' ? 'Reading' : 'On Shelf',
        });
      }
      if (list.length >= 4) break;
    }

    if (list.length < 4) {
      for (const curated of WEEKLY_BOOK_ROSTER) {
        const k = curated.title.trim().toLowerCase();
        if (!seen.has(k)) {
          seen.add(k);
          list.push({
            title: curated.title,
            author: curated.author,
            coverImageUrl: sanitizeOpenLibraryCover(curated.title, curated.author, curated.coverImageUrl),
          });
        }
        if (list.length >= 4) break;
      }
    }

    return list;
  }, [detailedBook.title, userShelfItems]);

  const scrollToOverview = () => {
    setActiveTab('about');
    setTimeout(() => {
      summarySectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
  };

  // Hero excerpt & italic hook
  const heroItalicHook = useMemo(() => {
    if (
      summary?.oneSentenceTakeaway &&
      !summary.oneSentenceTakeaway.startsWith('An acclaimed work')
    ) {
      return summary.oneSentenceTakeaway;
    }
    return `A distinguished exploration by ${detailedBook.author || 'the author'} — preserved for quiet, intentional study.`;
  }, [summary?.oneSentenceTakeaway, detailedBook.author]);

  const heroBodyExcerpt = useMemo(() => {
    if (detailedBook.description) {
      return extractCleanLeadExcerpt(detailedBook.description, 320);
    }
    if (
      summary?.fullSummaryMarkdown &&
      summary.fullSummaryMarkdown.length > 50 &&
      !summary.fullSummaryMarkdown.startsWith('An acclaimed work by')
    ) {
      return extractCleanLeadExcerpt(summary.fullSummaryMarkdown, 320);
    }
    return '';
  }, [detailedBook.description, summary?.fullSummaryMarkdown]);

  const unifiedOverview = useMemo(
    () => buildUnifiedBookOverview(detailedBook.description, summary?.fullSummaryMarkdown),
    [detailedBook.description, summary?.fullSummaryMarkdown]
  );

  const availableFormatsLabel = useMemo(() => {
    if (!ENABLE_INSTANT_DOWNLOADS) return 'PDF & EPUB (Telegram)';
    if (isCheckingAvailability) return 'Checking formats…';
    if (isPdfInstant && isEpubInstant) return 'Full EPUB & PDF';
    if (isEpubInstant) return 'Instant EPUB';
    if (isPdfInstant) return 'Instant PDF';
    return 'Telegram Edition';
  }, [isCheckingAvailability, isPdfInstant, isEpubInstant]);

  const shelfStatusLabel =
    bookshelfStatus === 'currently_reading'
      ? 'Currently Reading'
      : bookshelfStatus === 'want_to_read'
      ? 'Want to Read'
      : bookshelfStatus === 'finished'
      ? 'Finished'
      : 'Not on Shelf';

  const featuredReviewPost = bookRelatedPosts[0] || null;
  const featuredNotableQuote = summary?.notableQuotes?.[0] || null;

  return (
    <div className="w-full max-w-7xl mx-auto space-y-10 animate-in fade-in duration-300 pb-24">
      {/* =========================================================================
          GALLERY MONOGRAPH SHEET (Hero Showcase + Right Vertical Bookshelf Rail)
          ========================================================================= */}
      <section className="editorial-card overflow-hidden transition-colors duration-300">
        {/* Top Editorial Sub-Header Bar */}
        <div className="flex items-center justify-between px-4 sm:px-8 py-4 border-b border-vibe-border/60 bg-vibe-card text-xs">
          {/* Left: Back Navigation Pill */}
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#F5F2EA] hover:bg-[#ECE8DD] dark:bg-vibe-card-subtle dark:hover:bg-vibe-card-hover font-medium text-vibe-ink transition-colors group cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5 group-hover:-translate-x-0.5 transition-transform" />
            <span>Back</span>
          </button>

          {/* Center: Editorial Listing Marker */}
          <span className="font-sans text-[10.5px] sm:text-xs font-medium uppercase tracking-[0.14em] text-vibe-ink-muted">
            Book Monograph
          </span>

          {/* Right: View Bookshelf Link Pill */}
          <button
            type="button"
            onClick={() => (onOpenBookshelf ? onOpenBookshelf() : setShowStatusDropdown((prev) => !prev))}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#F5F2EA] hover:bg-[#ECE8DD] dark:bg-vibe-card-subtle dark:hover:bg-vibe-card-hover font-sans text-[11px] font-semibold text-vibe-ink hover:text-vibe-accent transition-colors cursor-pointer"
            title="Open your personal bookshelf"
          >
            <span>View Bookshelf</span>
            {userShelfItems.length > 0 && (
              <span className="px-1.5 py-0.5 rounded-full bg-vibe-accent text-white dark:bg-vibe-accent dark:text-[#064E3B] text-[10px] font-bold leading-none tabular-nums">
                {userShelfItems.length}
              </span>
            )}
          </button>
        </div>

        {/* Main Split Body: Left/Center Monograph Canvas + Right Vertical Bookshelf Strip */}
        <div className="flex flex-col xl:flex-row">
          {/* LEFT / CENTER EDITORIAL SHOWCASE */}
          <div className="flex-1 min-w-0 flex flex-col justify-between p-5 sm:p-8 lg:p-10 xl:px-12 xl:py-10">
            {/* Hero Two-Column Stage inside warm recessed Bento stage */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start rounded-[20px] bg-[#F5F2EA] dark:bg-vibe-card-subtle p-5 sm:p-7 lg:p-8">
              {/* Column 1: Floating Hardcover Jacket */}
              <div className="lg:col-span-5 flex flex-col items-center justify-center pt-1 lg:pt-2">
                <button
                  type="button"
                  onClick={() => setIsPreviewOpen(true)}
                  className="group flex flex-col items-center focus:outline-none cursor-pointer"
                  title="Click to preview book synopsis & takeaways"
                >
                  <div className="relative w-44 sm:w-52 xl:w-56 aspect-[2/3] rounded-[12px] overflow-hidden border border-black/10 dark:border-white/10 shadow-[0_22px_44px_-12px_rgba(15,23,42,0.3),0_6px_14px_-4px_rgba(15,23,42,0.14)] dark:shadow-[0_24px_48px_-12px_rgba(0,0,0,0.8)] bg-stone-900 transition-all duration-500 group-hover:-translate-y-1.5 group-hover:scale-[1.02]">
                    {detailedBook.coverImageUrl && !coverError ? (
                      <img
                        src={detailedBook.coverImageUrl}
                        alt={detailedBook.title}
                        onError={() => setCoverError(true)}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex flex-col items-center justify-center p-5 text-center bg-stone-900 text-white">
                        <BookOpen className="w-10 h-10 text-vibe-accent mb-2.5" />
                        <p className="font-display font-normal text-sm line-clamp-3 leading-snug">
                          {detailedBook.title}
                        </p>
                        <p className="text-[10px] uppercase tracking-wider text-white/60 mt-1.5">
                          {detailedBook.author}
                        </p>
                      </div>
                    )}
                    {/* Physical Book Spine Shadow Overlay */}
                    <div className="absolute left-0 top-0 bottom-0 w-3 bg-gradient-to-r from-black/35 via-white/10 to-transparent pointer-events-none" />
                  </div>

                  {/* Micro-Caption Below Cover */}
                  <span className="mt-4 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-vibe-card text-[10.5px] font-sans font-medium uppercase tracking-[0.14em] text-vibe-ink-muted group-hover:text-vibe-accent transition-colors">
                    <Eye className="w-3.5 h-3.5 opacity-75" />
                    <span>Click For Preview</span>
                  </span>
                </button>
              </div>

              {/* Column 2: Typography Monograph, Spec Table & Review */}
              <div className="lg:col-span-7 space-y-5">
                {/* Headline & Uppercase Author Byline */}
                <div>
                  <h1 className="font-display text-3xl sm:text-4xl xl:text-[2.6rem] font-normal tracking-tight text-vibe-ink leading-[1.12]">
                    {detailedBook.title}
                  </h1>
                  <p className="text-[11px] sm:text-xs font-sans font-semibold uppercase tracking-[0.14em] text-vibe-ink-secondary mt-2.5">
                    by {detailedBook.author || 'Unknown Author'}
                  </p>
                  <div className="flex flex-wrap items-center gap-3 pt-4">
                    <StartReadingButton
                      label="Start reading"
                      variant="charcoal"
                      onClick={() =>
                        onStartTimer(detailedBook.title, detailedBook.author, detailedBook.coverImageUrl)
                      }
                    />
                    <button
                      type="button"
                      onClick={() => setIsPreviewOpen(true)}
                      className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full border border-vibe-border/80 bg-vibe-card hover:border-vibe-accent text-xs font-medium text-vibe-ink transition-colors cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5 text-vibe-accent" />
                      <span>Open Preview</span>
                    </button>
                  </div>
                </div>

                {/* Italic Editorial Lead */}
                <p className="font-display italic text-base sm:text-lg text-vibe-ink/85 leading-relaxed">
                  {heroItalicHook}
                </p>

                {/* Crisp Editorial Body Excerpt */}
                {isLoadingDetails ? (
                  <div className="py-3 flex items-center gap-2 text-xs text-vibe-ink-muted">
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-vibe-accent" />
                    <span>Fetching book synopsis from archive…</span>
                  </div>
                ) : heroBodyExcerpt ? (
                  <div className="space-y-2">
                    <p className="font-serif text-sm sm:text-[15.5px] leading-[1.75] text-vibe-ink-secondary">
                      {heroBodyExcerpt}
                    </p>
                    <button
                      type="button"
                      onClick={scrollToOverview}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-vibe-accent hover:underline cursor-pointer"
                    >
                      <span>Read full overview & key ideas</span>
                      <ArrowDown className="w-3 h-3" />
                    </button>
                  </div>
                ) : null}

                {/* Specification Table */}
                <div className="pt-5 border-t border-black/[0.06] dark:border-white/[0.08] grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-2 text-xs">
                  <div className="space-y-2">
                    <div className="flex items-baseline gap-3">
                      <span className="w-24 flex-shrink-0 font-semibold text-vibe-ink">Category</span>
                      <span className="text-vibe-ink-secondary truncate">
                        {detailedBook.subjects?.[0] || 'Literature'}
                      </span>
                    </div>
                    <div className="flex items-baseline gap-3">
                      <span className="w-24 flex-shrink-0 font-semibold text-vibe-ink">Release Date</span>
                      <span className="text-vibe-ink-secondary font-sans tabular-nums text-[12px]">
                        {detailedBook.firstPublishYear || 'Timeless Edition'}
                      </span>
                    </div>
                    <div className="flex items-baseline gap-3">
                      <span className="w-24 flex-shrink-0 font-semibold text-vibe-ink">Format</span>
                      <span className="text-vibe-ink-secondary">{availableFormatsLabel}</span>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <div className="flex items-baseline gap-3">
                      <span className="w-24 flex-shrink-0 font-semibold text-vibe-ink">Study Guide</span>
                      <span className="text-vibe-ink-secondary">
                        ~{summary?.readTimeMinutes || 6} min brief & insights
                      </span>
                    </div>
                    <div className="flex items-baseline gap-3">
                      <span className="w-24 flex-shrink-0 font-semibold text-vibe-ink">Language</span>
                      <span className="text-vibe-ink-secondary">English</span>
                    </div>
                    <div className="flex items-baseline gap-3">
                      <span className="w-24 flex-shrink-0 font-semibold text-vibe-ink">Shelf</span>
                      <span className="text-vibe-ink-secondary flex items-center gap-1.5">
                        <span>{shelfStatusLabel}</span>
                        {typeof detailedBook.ratingAverage === 'number' && detailedBook.ratingAverage > 0 ? (
                          <>
                            <span className="text-vibe-border">·</span>
                            <span
                              className="inline-flex items-center gap-1 text-amber-500 font-medium"
                              title={
                                detailedBook.ratingCount
                                  ? `Open Library rating: ${detailedBook.ratingAverage.toFixed(1)} / 5 (${detailedBook.ratingCount.toLocaleString()} ratings)`
                                  : `Open Library rating: ${detailedBook.ratingAverage.toFixed(1)} / 5`
                              }
                            >
                              <Star className="w-3 h-3 fill-current" />
                              <span>{detailedBook.ratingAverage.toFixed(1)}</span>
                              {typeof detailedBook.ratingCount === 'number' && detailedBook.ratingCount > 0 && (
                                <span className="text-[11px] text-vibe-ink-muted font-normal">
                                  ({detailedBook.ratingCount.toLocaleString()})
                                </span>
                              )}
                            </span>
                          </>
                        ) : isLoadingRating ? (
                          <>
                            <span className="text-vibe-border">·</span>
                            <span
                              className="inline-flex items-center text-vibe-ink-muted"
                              aria-label="Loading rating"
                            >
                              <Loader2 className="w-3 h-3 animate-spin" />
                            </span>
                          </>
                        ) : null}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Reviewed By / Featured Excerpt */}
                <div className="pt-5 border-t border-black/[0.06] dark:border-white/[0.08]">
                  {FEATURE_FLAGS.ENABLE_FEED_UI && featuredReviewPost ? (
                    <div className="space-y-2.5">
                      <div
                        onClick={() => featuredReviewPost.userId && onViewUserProfile?.(featuredReviewPost.userId)}
                        className={`inline-flex items-center gap-2.5 ${
                          onViewUserProfile && featuredReviewPost.userId ? 'cursor-pointer group' : ''
                        }`}
                      >
                        <img
                          src={featuredReviewPost.authorAvatar}
                          alt={featuredReviewPost.authorName}
                          className="w-8 h-8 rounded-full object-cover ring-1 ring-vibe-border flex-shrink-0"
                        />
                        <div className="text-xs leading-tight">
                          <p className="font-medium text-vibe-ink">Reviewed By</p>
                          <p className="text-vibe-ink-secondary group-hover:text-vibe-accent transition-colors">
                            {featuredReviewPost.authorName}
                          </p>
                        </div>
                      </div>
                      <p className="font-display italic text-sm sm:text-[15px] text-vibe-ink/90 leading-relaxed">
                        “{featuredReviewPost.quoteText || featuredReviewPost.recommendationText}”
                      </p>
                    </div>
                  ) : featuredNotableQuote ? (
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <div className="inline-flex items-center gap-2.5">
                          <div className="w-8 h-8 rounded-[10px] bg-vibe-accent text-amber-300 dark:bg-vibe-accent dark:text-[#064E3B] flex items-center justify-center font-display font-medium text-xs flex-shrink-0">
                            {(detailedBook.author || 'L').slice(0, 1).toUpperCase()}
                          </div>
                          <div className="text-xs leading-tight">
                            <p className="font-semibold text-vibe-ink">Selected Excerpt</p>
                            <p className="text-vibe-ink-secondary">{detailedBook.author}</p>
                          </div>
                        </div>
                        {FEATURE_FLAGS.ENABLE_FEED_UI && (
                          <button
                            type="button"
                            onClick={() =>
                              onShareBook({
                                title: detailedBook.title,
                                author: detailedBook.author,
                                coverImageUrl: detailedBook.coverImageUrl,
                              })
                            }
                            className="text-[11px] font-medium text-vibe-accent hover:underline cursor-pointer"
                          >
                            + Write Review
                          </button>
                        )}
                      </div>
                      <p className="font-display italic text-sm sm:text-[15px] text-vibe-ink/90 leading-relaxed">
                        {featuredNotableQuote}
                      </p>
                    </div>
                  ) : null}
                </div>
              </div>
            </div>

            {/* ===================================================================
                BOTTOM-RIGHT BENTO ACTION DOCK
                Holds Download, Format Switcher (PDF/EPUB), Telegram Request,
                Start Reading Timer, Shelf Selector & Share.
                =================================================================== */}
            <div className="mt-6 pt-2 flex flex-col items-end gap-2">
              <div className="w-full lg:w-auto lg:max-w-3xl rounded-[20px] bg-[#F5F2EA] dark:bg-vibe-card-subtle p-2.5 sm:p-3 transition-all">
                <div className="flex flex-col sm:flex-row sm:flex-wrap lg:flex-nowrap sm:items-center justify-end gap-2.5">
                  {/* Group 1: Smart Availability Download / Telegram Delivery */}
                  <div className="flex-1 sm:flex-initial">
                    {ENABLE_INSTANT_DOWNLOADS && isCheckingAvailability ? (
                      <div className="h-10 px-4 rounded-full bg-vibe-card border border-vibe-border/70 flex items-center justify-center gap-2 text-xs font-medium text-vibe-ink-muted select-none">
                        <Loader2 className="w-3.5 h-3.5 animate-spin text-vibe-accent" />
                        <span>Checking library…</span>
                      </div>
                    ) : ENABLE_INSTANT_DOWNLOADS && availability?.available ? (
                      <div className="flex flex-wrap sm:flex-nowrap items-center gap-1.5">
                        {/* Primary Instant Download OR Bot Fallback */}
                        {isSelectedFormatInstant ? (
                          <button
                            type="button"
                            onClick={() => handleDownload(selectedFormat)}
                            disabled={isDownloading}
                            className="flex-1 sm:flex-initial h-10 px-4 sm:px-5 rounded-full text-xs font-medium bg-vibe-accent hover:bg-vibe-accent-hover dark:bg-vibe-accent dark:text-[#064E3B] text-white transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-80 whitespace-nowrap"
                          >
                            {isDownloading ? (
                              <>
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                <span>Downloading {selectedFormat}…</span>
                              </>
                            ) : (
                              <>
                                <Download className="w-3.5 h-3.5" />
                                <span>Download ({selectedFormat})</span>
                              </>
                            )}
                          </button>
                        ) : (
                          <a
                            href={selectedFormat === 'PDF' ? telegramPdfRequestUrl : telegramEpubRequestUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={handleTelegramBookClick}
                            className="flex-1 sm:flex-initial h-10 px-4 sm:px-5 rounded-full text-xs font-medium bg-[#229ED9] hover:bg-[#1f8ec4] text-white transition-colors flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
                          >
                            <Send className="w-3.5 h-3.5" />
                            <span>Request {selectedFormat}</span>
                          </a>
                        )}

                        {/* Format Switcher Tabs */}
                        <div className="flex items-center gap-1 p-1 rounded-full bg-vibe-card border border-vibe-border/70 h-10">
                          <button
                            type="button"
                            onClick={() => setSelectedFormat('PDF')}
                            className={`px-3 h-full rounded-full text-[11px] font-sans font-medium transition-all cursor-pointer flex items-center gap-1 ${
                              selectedFormat === 'PDF'
                                ? isPdfInstant
                                  ? 'bg-vibe-accent text-white dark:bg-vibe-accent dark:text-[#064E3B] font-semibold'
                                  : 'bg-[#229ED9] text-white font-semibold'
                                : 'text-vibe-ink-muted hover:text-vibe-ink'
                            }`}
                          >
                            <span>PDF</span>
                            {!isPdfInstant && <span className="text-[9px] opacity-75 font-sans">(Bot)</span>}
                          </button>
                          <button
                            type="button"
                            onClick={() => setSelectedFormat('EPUB')}
                            className={`px-3 h-full rounded-full text-[11px] font-sans font-medium transition-all cursor-pointer flex items-center gap-1 ${
                              selectedFormat === 'EPUB'
                                ? isEpubInstant
                                  ? 'bg-vibe-accent text-white dark:bg-vibe-accent dark:text-[#064E3B] font-semibold'
                                  : 'bg-[#229ED9] text-white font-semibold'
                                : 'text-vibe-ink-muted hover:text-vibe-ink'
                            }`}
                          >
                            <span>EPUB</span>
                            {!isEpubInstant && <span className="text-[9px] opacity-75 font-sans">(Bot)</span>}
                          </button>
                        </div>
                      </div>
                    ) : detailedBook.telegramFileUrl || detailedBook.telegramMessageId ? (
                      <a
                        href={telegramBotUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={handleTelegramBookClick}
                        className="h-10 px-4 sm:px-5 rounded-full text-xs font-medium bg-[#229ED9] hover:bg-[#1f8ec4] text-white transition-colors flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
                      >
                        <Send className="w-3.5 h-3.5" />
                        <span>Get on Telegram (@{telegramBotUsername})</span>
                      </a>
                    ) : (
                      <div className="flex flex-wrap sm:flex-nowrap items-center gap-1.5">
                        <a
                          href={telegramRequestUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={handleTelegramBookClick}
                          className="flex-1 sm:flex-initial h-10 px-4 sm:px-5 rounded-full text-xs font-medium bg-[#229ED9] hover:bg-[#1f8ec4] text-white transition-colors flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
                        >
                          <Send className="w-3.5 h-3.5" />
                          <span>Download on Telegram</span>
                        </a>
                        <a
                          href={telegramPdfRequestUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={handleTelegramBookClick}
                          className="h-10 px-3 rounded-full text-[11px] font-sans font-semibold bg-vibe-card border border-vibe-border/70 hover:border-[#229ED9] text-[#229ED9] transition-colors flex items-center gap-1"
                          title="Request PDF edition on Telegram"
                        >
                          <Send className="w-2.5 h-2.5" />
                          <span>PDF</span>
                        </a>
                        <a
                          href={telegramEpubRequestUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={handleTelegramBookClick}
                          className="h-10 px-3 rounded-full text-[11px] font-sans font-semibold bg-vibe-card border border-vibe-border/70 hover:border-[#229ED9] text-[#229ED9] transition-colors flex items-center gap-1"
                          title="Request EPUB edition on Telegram"
                        >
                          <Send className="w-2.5 h-2.5" />
                          <span>EPUB</span>
                        </a>
                      </div>
                    )}
                  </div>

                  {/* Subtle Vertical Hairline Divider on Desktop */}
                  <div className="hidden sm:block w-px h-7 bg-vibe-border flex-shrink-0" />

                  {/* Group 2: Timer, Shelf Status & Share Actions */}
                  <div className="grid grid-cols-3 sm:flex items-center gap-1.5 sm:gap-2">
                    {/* Start Reading Timer */}
                    <button
                      type="button"
                      onClick={() => onStartTimer(detailedBook.title, detailedBook.author, detailedBook.coverImageUrl)}
                      className="h-10 px-3.5 rounded-full text-xs font-medium bg-vibe-card border border-vibe-border/70 text-vibe-ink hover:border-vibe-accent hover:bg-vibe-card-hover transition-colors flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                      title="Start focus reading session for this book"
                    >
                      <Clock className="w-3.5 h-3.5 text-vibe-accent flex-shrink-0" />
                      <span>Timer</span>
                    </button>

                    {/* Shelf Status Dropdown (opens upward cleanly) */}
                    <div className="relative" ref={shelfDropdownRef}>
                      <button
                        type="button"
                        disabled={isUpdatingShelf}
                        onClick={() => setShowStatusDropdown((prev) => !prev)}
                        className="w-full h-10 px-3.5 rounded-full text-xs font-medium border border-vibe-border/70 bg-vibe-card text-vibe-ink hover:border-vibe-accent hover:bg-vibe-card-hover transition-colors disabled:opacity-60 flex items-center justify-between gap-1.5 cursor-pointer whitespace-nowrap"
                      >
                        <div className="flex items-center gap-1.5 min-w-0">
                          <Bookmark
                            className={`w-3.5 h-3.5 flex-shrink-0 ${
                              bookshelfStatus !== 'none' ? 'fill-current text-vibe-accent' : 'text-vibe-ink-muted'
                            }`}
                          />
                          <span className="truncate">
                            {isUpdatingShelf
                              ? 'Saving…'
                              : bookshelfStatus === 'currently_reading'
                              ? 'Reading'
                              : bookshelfStatus === 'want_to_read'
                              ? 'Want'
                              : bookshelfStatus === 'finished'
                              ? 'Finished'
                              : 'Shelf'}
                          </span>
                        </div>
                        <ChevronDown className="w-3 h-3 text-vibe-ink-muted flex-shrink-0" />
                      </button>

                      {showStatusDropdown && (
                        <div className="absolute right-0 bottom-full mb-2 w-48 rounded-[18px] bg-vibe-card border border-black/[0.07] dark:border-white/[0.08] shadow-vibe-elevated p-1.5 z-40 animate-in fade-in zoom-in-95 duration-150">
                          <div className="px-3 py-1.5 text-[10px] font-sans font-semibold uppercase tracking-wider text-vibe-ink-muted">
                            Shelf Status
                          </div>
                          <button
                            type="button"
                            onClick={() => handleBookshelfToggle('want_to_read')}
                            className="w-full text-left px-3 py-2 text-xs rounded-[12px] hover:bg-[#F5F2EA] dark:hover:bg-vibe-card-subtle transition-colors flex items-center justify-between cursor-pointer"
                          >
                            <span>Want to Read</span>
                            {bookshelfStatus === 'want_to_read' && <Check className="w-3.5 h-3.5 text-vibe-accent" />}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleBookshelfToggle('currently_reading')}
                            className="w-full text-left px-3 py-2 text-xs rounded-[12px] hover:bg-[#F5F2EA] dark:hover:bg-vibe-card-subtle transition-colors flex items-center justify-between cursor-pointer"
                          >
                            <span>Currently Reading</span>
                            {bookshelfStatus === 'currently_reading' && <Check className="w-3.5 h-3.5 text-vibe-accent" />}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleBookshelfToggle('finished')}
                            className="w-full text-left px-3 py-2 text-xs rounded-[12px] hover:bg-[#F5F2EA] dark:hover:bg-vibe-card-subtle transition-colors flex items-center justify-between cursor-pointer"
                          >
                            <span>Finished</span>
                            {bookshelfStatus === 'finished' && <Check className="w-3.5 h-3.5 text-vibe-accent" />}
                          </button>

                          {bookshelfStatus !== 'none' && (
                            <div className="pt-1 mt-1 border-t border-vibe-border/60">
                              <button
                                type="button"
                                onClick={handleRemoveFromShelf}
                                className="w-full text-left px-3 py-2 text-xs rounded-[12px] text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 transition-colors flex items-center justify-between cursor-pointer"
                              >
                                <span>Remove from Shelf</span>
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Share Book / Passage (only when Feed UI is active) */}
                    {FEATURE_FLAGS.ENABLE_FEED_UI && (
                      <button
                        type="button"
                        onClick={() =>
                          onShareBook({
                            title: detailedBook.title,
                            author: detailedBook.author,
                            coverImageUrl: detailedBook.coverImageUrl,
                          })
                        }
                        className="h-10 px-3.5 rounded-full text-xs font-medium bg-vibe-card border border-vibe-border/70 text-vibe-ink hover:border-vibe-accent hover:bg-vibe-card-hover transition-colors flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                        title={`Share a passage or reflection from "${detailedBook.title}"`}
                      >
                        <Share2 className="w-3.5 h-3.5 text-vibe-accent flex-shrink-0" />
                        <span>Share</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {/* Subtle Telegram Edition / Request or Guest Sign-In Footnote */}
              <p className="text-[11px] text-vibe-ink-muted text-right pr-1">
                {!isSignedInReader ? (
                  <>
                    Browsing as guest ·{' '}
                    <button
                      type="button"
                      onClick={() => openAuthModal('signin')}
                      className="font-medium text-vibe-accent hover:underline cursor-pointer"
                    >
                      Sign in free
                    </button>{' '}
                    to download or request books
                  </>
                ) : ENABLE_INSTANT_DOWNLOADS && availability?.available ? (
                  <>
                    Need another edition or language?{' '}
                    <a
                      href={telegramRequestUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={handleTelegramBookClick}
                      className="font-medium text-[#229ED9] hover:underline"
                    >
                      Request via @{telegramBotUsername}
                    </a>
                  </>
                ) : (
                  <span>Request &amp; download any book in PDF or EPUB via @{telegramBotUsername}</span>
                )}
              </p>
            </div>
          </div>

          {/* RIGHT VERTICAL BOOKSHELF RAIL */}
          <aside className="w-full xl:w-44 2xl:w-48 border-t xl:border-t-0 xl:border-l border-vibe-border/60 flex-shrink-0 flex flex-col bg-vibe-card">
            {/* Slot 1: Highlighted Active Book Slot */}
            <div className="hidden xl:flex flex-col items-center text-center px-4 py-6 bg-[#F5F2EA]/70 dark:bg-vibe-card-subtle/80 border-t-2 border-vibe-accent dark:border-vibe-accent">
              <RailCoverThumbnail
                title={detailedBook.title}
                author={detailedBook.author}
                coverImageUrl={detailedBook.coverImageUrl}
                className="w-16 h-24"
              />
              <span className="mt-3 text-[9.5px] font-sans font-bold uppercase tracking-wider text-vibe-ink line-clamp-2 leading-snug">
                {detailedBook.title}
              </span>
            </div>

            {/* Lower Shelf Queue + Rotated Expand Bookshelf Strip */}
            <div className="flex-1 flex flex-col xl:flex-row relative p-4 xl:p-0">
              {/* Mobile & Tablet Header */}
              <div className="flex xl:hidden items-center justify-between mb-3">
                <span className="text-[10.5px] font-sans font-semibold uppercase tracking-wider text-vibe-ink-muted flex items-center gap-1.5">
                  <Library className="w-3.5 h-3.5 text-vibe-accent" />
                  Next on Shelf
                </span>
                {onOpenBookshelf && (
                  <button
                    type="button"
                    onClick={onOpenBookshelf}
                    className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#F5F2EA] dark:bg-vibe-card-subtle text-[10.5px] font-semibold text-vibe-accent hover:opacity-80 cursor-pointer"
                  >
                    <span>Expand</span>
                    <ChevronRight className="w-3 h-3" />
                  </button>
                )}
              </div>

              {/* Shelf Thumbnails Stack (Horizontal on <xl, Vertical column on xl+) */}
              <div className="flex-1 flex xl:flex-col items-center justify-start xl:justify-center gap-4 xl:gap-5 overflow-x-auto xl:overflow-x-visible py-1 xl:py-6 xl:pl-3 xl:pr-2 scrollbar-none">
                {rightRailBooks.map((item) => (
                  <button
                    key={`${item.title}-${item.author}`}
                    type="button"
                    onClick={() => onViewBookDetails?.(item.title, item.author, item.coverImageUrl)}
                    className="group flex flex-col items-center gap-1.5 focus:outline-none cursor-pointer flex-shrink-0"
                    title={`${item.title} — ${item.author}`}
                  >
                    <RailCoverThumbnail
                      title={item.title}
                      author={item.author}
                      coverImageUrl={item.coverImageUrl}
                      className="w-12 sm:w-14 aspect-[2/3] opacity-90 group-hover:opacity-100 group-hover:-translate-y-0.5 transition-all"
                    />
                    <span className="xl:hidden max-w-[72px] text-[10px] font-medium text-vibe-ink-secondary truncate">
                      {item.title}
                    </span>
                  </button>
                ))}
              </div>

              {/* Desktop Rotated Vertical Trigger: EXPAND BOOKSHELF */}
              <div className="hidden xl:flex items-center justify-center w-8 flex-shrink-0 border-l border-vibe-border/40">
                <button
                  type="button"
                  onClick={() => (onOpenBookshelf ? onOpenBookshelf() : onBack())}
                  className="text-[9px] font-sans font-semibold uppercase tracking-[0.2em] text-vibe-ink-muted hover:text-vibe-accent transition-colors whitespace-nowrap cursor-pointer py-4"
                  style={{ writingMode: 'vertical-rl', transform: 'rotate(180deg)' }}
                  title="Open your full Bookshelf view"
                >
                  Expand Bookshelf
                </button>
              </div>
            </div>
          </aside>
        </div>
      </section>

      {/* =========================================================================
          EDITORIAL SUB-TABS & BELOW-THE-FOLD DEEP READING SANCTUARY
          ========================================================================= */}
      <div className="space-y-6" ref={summarySectionRef}>
        {/* Bento Pill Tab Bar */}
        <div className="flex items-center justify-between gap-4 flex-wrap">
          <div className="flex items-center gap-1.5 p-1 rounded-full bento-pill-pod">
            <button
              type="button"
              onClick={() => setActiveTab('about')}
              className={`flex items-center gap-2 px-4 py-2 rounded-full text-xs sm:text-sm font-medium transition-all cursor-pointer ${
                activeTab === 'about'
                  ? 'bg-vibe-accent text-white dark:bg-vibe-accent dark:text-[#064E3B] shadow-2xs'
                  : 'text-vibe-ink-muted hover:text-vibe-ink'
              }`}
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>Overview & Insights</span>
            </button>

            {FEATURE_FLAGS.ENABLE_COMMUNITY_UI && FEATURE_FLAGS.ENABLE_FEED_UI && (
              <button
                type="button"
                onClick={() => setActiveTab('quotes')}
                className={`flex items-center gap-2 px-4 py-2 rounded-full text-xs sm:text-sm font-medium transition-all cursor-pointer ${
                  activeTab === 'quotes'
                    ? 'bg-vibe-accent text-white dark:bg-vibe-accent dark:text-[#064E3B] shadow-2xs'
                    : 'text-vibe-ink-muted hover:text-vibe-ink'
                }`}
              >
                <Quote className="w-3.5 h-3.5" />
                <span>Community ({bookRelatedPosts.length})</span>
              </button>
            )}
          </div>

          {isLoadingSummary && (
            <span className="hidden sm:inline-flex items-center gap-1.5 text-[11px] font-sans text-vibe-ink-muted px-3 py-1 rounded-full bg-vibe-card">
              <Loader2 className="w-3 h-3 animate-spin text-vibe-accent" />
              Loading study guide…
            </span>
          )}
        </div>

        {/* =====================================================================
            TAB 1: BENTO CARDS FOR OVERVIEW, KEY IDEAS & QUOTES
            ===================================================================== */}
        {activeTab === 'about' && (
          <div className="space-y-5">
            {/* 1. Full Synopsis & Summary */}
            <div className="editorial-card p-6 sm:p-8 space-y-5">
              <div className="flex items-center justify-between gap-3 flex-wrap pb-3 border-b border-vibe-border/60">
                <h2 className="font-display text-xl sm:text-2xl font-normal text-vibe-ink">
                  About {detailedBook.title}
                </h2>
                {detailedBook.firstPublishYear && (
                  <span className="font-sans tabular-nums text-xs text-vibe-ink-muted px-3 py-1 rounded-full bg-[#F5F2EA] dark:bg-vibe-card-subtle">
                    First published {detailedBook.firstPublishYear}
                  </span>
                )}
              </div>

              {isLoadingDetails ? (
                <div className="py-8 text-center text-xs text-vibe-ink-muted flex items-center justify-center gap-2">
                  <Loader2 className="w-4 h-4 animate-spin text-vibe-accent" />
                  <span>Loading book details…</span>
                </div>
              ) : unifiedOverview ? (
                <div>{renderMarkdownContent(unifiedOverview, bodyFontClass)}</div>
              ) : (
                <p className={bodyFontClass}>
                  {detailedBook.title} is an acclaimed work by {detailedBook.author || 'the author'}. Launch the distraction-free reading timer or add it to your personal bookshelf to track your progress.
                </p>
              )}

              {/* Indexed Subjects & Themes */}
              {detailedBook.subjects && detailedBook.subjects.length > 0 && (
                <div className="pt-4 flex flex-wrap items-center gap-2">
                  <span className="text-[11px] font-sans font-medium uppercase tracking-wider text-vibe-ink-muted mr-1">
                    Subjects:
                  </span>
                  {detailedBook.subjects.map((subject, idx) => (
                    <span
                      key={idx}
                      className="px-3 py-1 rounded-full text-xs bg-[#F5F2EA] dark:bg-vibe-card-subtle text-vibe-ink-secondary"
                    >
                      {subject}
                    </span>
                  ))}
                </div>
              )}
            </div>

            {/* 2. Key Themes & Insights */}
            {summary?.keyIdeas && summary.keyIdeas.length > 0 && (
              <div className="editorial-card p-6 sm:p-8 space-y-5">
                <h3 className="font-display text-xl sm:text-2xl font-normal text-vibe-ink">
                  Key Themes & Insights
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {summary.keyIdeas.map((idea, idx) => (
                    <div key={idx} className="rounded-[18px] bg-[#F5F2EA] dark:bg-vibe-card-subtle p-5 space-y-2">
                      <h4 className="font-sans text-sm font-semibold text-vibe-ink">
                        {idea.title}
                      </h4>
                      <p className="font-serif text-sm sm:text-[15px] text-vibe-ink-secondary leading-relaxed">
                        {idea.description}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* 4. Notable Quotes */}
            {summary?.notableQuotes && summary.notableQuotes.length > 0 && (
              <div className="editorial-card p-6 sm:p-8 space-y-5">
                <h3 className="font-display text-xl sm:text-2xl font-normal text-vibe-ink">
                  Notable Passages
                </h3>
                <div className="space-y-3.5">
                  {summary.notableQuotes.map((quote, idx) => (
                    <div
                      key={idx}
                      className="rounded-[18px] bg-[#F5F2EA] dark:bg-vibe-card-subtle p-5 flex items-start justify-between gap-4 group"
                    >
                      <blockquote className="pl-4 border-l-2 border-vibe-accent font-display italic text-base sm:text-lg text-vibe-ink leading-relaxed font-normal">
                        {quote}
                      </blockquote>
                      {FEATURE_FLAGS.ENABLE_FEED_UI && (
                        <button
                          type="button"
                          onClick={() =>
                            onShareBook({
                              title: detailedBook.title,
                              author: detailedBook.author,
                              coverImageUrl: detailedBook.coverImageUrl,
                              quoteText: quote,
                            })
                          }
                          className="px-3.5 py-1.5 rounded-full text-[11px] font-medium bg-vibe-card text-vibe-ink hover:border-vibe-accent hover:text-vibe-accent border border-vibe-border/70 transition-colors flex-shrink-0 cursor-pointer"
                          title="Share this quote to community"
                        >
                          Share Quote
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* 5. Bento Invitation to Start Reading */}
            <div className="editorial-card p-8 sm:p-10 text-center space-y-3">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#F5F2EA] dark:bg-vibe-card-subtle text-[10.5px] font-sans uppercase tracking-[0.14em] text-vibe-accent font-semibold">
                <span className="w-1.5 h-1.5 rounded-full bg-vibe-accent" />
                Begin Reading
              </span>
              <h4 className="font-display text-xl sm:text-2xl font-normal text-vibe-ink">
                Ready to immerse yourself in {detailedBook.title}?
              </h4>
              <p className="text-xs sm:text-sm text-vibe-ink-secondary leading-relaxed max-w-xl mx-auto">
                Step into quiet, distraction-free reading mode with customizable interval chimes and ambient soundscapes.
              </p>
              <div className="pt-2">
                <StartReadingButton
                  label="Launch Reading Timer"
                  variant="charcoal"
                  onClick={() => onStartTimer(detailedBook.title, detailedBook.author, detailedBook.coverImageUrl)}
                />
              </div>
            </div>
          </div>
        )}

        {/* =====================================================================
            TAB 2: COMMUNITY ACTIVITY & QUOTES
            ===================================================================== */}
        {FEATURE_FLAGS.ENABLE_COMMUNITY_UI && FEATURE_FLAGS.ENABLE_FEED_UI && activeTab === 'quotes' && (
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg sm:text-xl font-normal text-vibe-ink">
                Community Reflections ({bookRelatedPosts.length})
              </h3>
              <button
                type="button"
                onClick={() =>
                  onShareBook({
                    title: detailedBook.title,
                    author: detailedBook.author,
                    coverImageUrl: detailedBook.coverImageUrl,
                  })
                }
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-medium bg-vibe-accent hover:bg-vibe-accent-hover dark:bg-vibe-accent dark:text-[#064E3B] text-white transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Share a Passage</span>
              </button>
            </div>

            {bookRelatedPosts.length > 0 ? (
              <div className="space-y-4">
                {bookRelatedPosts.map((post) => (
                  <PostCard
                    key={post.id}
                    post={post}
                    onSelectBookForTimer={onStartTimer}
                    onViewBookDetails={onViewBookDetails}
                    onViewUserProfile={onViewUserProfile}
                  />
                ))}
              </div>
            ) : (
              <div className="editorial-card p-10 text-center space-y-4">
                <div className="w-12 h-12 rounded-[14px] bg-vibe-accent text-amber-300 dark:bg-vibe-accent dark:text-[#064E3B] flex items-center justify-center mx-auto">
                  <BookOpen className="w-6 h-6" strokeWidth={1.6} />
                </div>
                <div className="space-y-1">
                  <p className="font-display font-normal text-lg text-vibe-ink">
                    No reader reflections yet for this title
                  </p>
                  <p className="text-xs text-vibe-ink-muted max-w-sm mx-auto">
                    Be the first member of Liread to share a favorite quotation, rating, or personal reflection.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onShareBook({
                      title: detailedBook.title,
                      author: detailedBook.author,
                      coverImageUrl: detailedBook.coverImageUrl,
                    })
                  }
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full text-xs font-medium bg-vibe-accent hover:bg-vibe-accent-hover dark:bg-vibe-accent dark:text-[#064E3B] text-white transition-colors cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Publish the First Moment</span>
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      <BookPreviewModal
        isOpen={isPreviewOpen}
        onClose={() => setIsPreviewOpen(false)}
        book={detailedBook}
        summary={summary}
        availability={availability}
        selectedFormat={selectedFormat}
        onDownload={handleDownload}
        onStartTimer={onStartTimer}
        onShareBook={onShareBook}
        telegramUrl={telegramBotUrl}
      />
    </div>
  );
};
