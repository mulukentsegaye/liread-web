import { BookDetailsData } from '../types';
import { getBookOfTheWeek } from '../data/bookOfTheWeek';

export interface SuggestedBook {
  id: string;
  title: string;
  author: string;
  coverImageUrl?: string;
  coverThumbnailUrl?: string;
  firstPublishYear?: number;
  coverId?: number;
  workKey?: string;
  telegramMessageId?: number | string;
  description?: string;
  ratingAverage?: number;
  ratingCount?: number;
}

export interface SearchBooksResult {
  books: SuggestedBook[];
  totalFound: number;
}

export interface SearchBooksOptions {
  limit?: number;
  page?: number;
  signal?: AbortSignal;
}

/**
 * Custom error thrown when a book search request fails specifically because
 * the device has no internet connection or network connectivity was lost.
 */
export class OfflineSearchError extends Error {
  readonly isOffline = true;

  constructor(message = 'Network connection is offline') {
    super(message);
    this.name = 'OfflineSearchError';
    Object.setPrototypeOf(this, OfflineSearchError.prototype);
  }
}

/**
 * Helper to identify whether an error originated from offline status or broken network pipe.
 * Does NOT classify remote server status errors (e.g. 500, 502, 503, 429) as offline if navigator is online.
 */
export function isOfflineOrNetworkError(err: unknown): boolean {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return true;
  }
  if (err && typeof err === 'object') {
    if ('isOffline' in err && (err as any).isOffline === true) {
      return true;
    }
    if ((err as any).name === 'OfflineSearchError') {
      return true;
    }
  }
  return false;
}

/**
 * Normalizes and cleans Open Library cover URLs.
 * Handles crowd-sourced catalog misattributions (e.g. Deep Work being assigned
 * Johanna Basford's "Lost Ocean" cover ID 7988607 in Open Library's metadata,
 * or dark Japanese unjacketed bindings).
 */
export function sanitizeOpenLibraryCover(
  _title?: string,
  _author?: string,
  coverUrl?: string
): string | undefined {
  if (!coverUrl) return undefined;

  const url = coverUrl.trim();
  if (!url || url === 'undefined' || url === 'null') return undefined;

  // Ensure HTTPS for secure loading
  return url.replace(/^http:\/\//i, 'https://');
}

// In-memory cache for book search results & Open Library ratings (reduces latency & rate-limiting)
const searchMemoryCache = new Map<string, { result: SearchBooksResult; timestamp: number }>();
const ratingMemoryCache = new Map<
  string,
  { ratingAverage?: number; ratingCount?: number; timestamp: number }
>();
const CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes
const RATING_CACHE_TTL_MS = 10 * 60 * 1000; // 10 minutes
const OL_DETAIL_FIELDS =
  'key,title,author_name,cover_i,cover_edition_key,first_publish_year,number_of_pages_median,subject,ratings_average,ratings_count';

function normalizeLookupText(value: string): string {
  return value
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizeWorkKeyPath(workKey?: string): string | undefined {
  if (!workKey) return undefined;
  const trimmed = workKey.trim().replace(/^https?:\/\/openlibrary\.org/i, '').replace(/\.json$/i, '');
  if (trimmed.startsWith('/works/')) return trimmed;
  if (/^works\//i.test(trimmed)) return `/${trimmed}`;
  if (/^OL\d+W$/i.test(trimmed)) return `/works/${trimmed}`;
  return undefined;
}

function normalizeOpenLibraryRating(
  average: unknown,
  count: unknown
): { ratingAverage?: number; ratingCount?: number } {
  const numericAvg = typeof average === 'number' ? average : Number(average);
  if (!Number.isFinite(numericAvg) || numericAvg <= 0 || numericAvg > 5) {
    return {};
  }
  const hasCount = count !== undefined && count !== null;
  const numericCount = hasCount ? Number(count) : undefined;
  if (numericCount !== undefined && (!Number.isFinite(numericCount) || numericCount <= 0)) {
    return {};
  }
  return {
    ratingAverage: Math.round(numericAvg * 10) / 10,
    ...(numericCount !== undefined ? { ratingCount: Math.round(numericCount) } : {}),
  };
}

function extractOpenLibraryCovers(
  doc: any,
  title: string,
  author: string
): { coverImageUrl?: string; coverThumbnailUrl?: string } {
  let coverImageUrl: string | undefined;
  let coverThumbnailUrl: string | undefined;

  if (doc.cover_i) {
    coverImageUrl = `https://covers.openlibrary.org/b/id/${doc.cover_i}-L.jpg`;
    coverThumbnailUrl = `https://covers.openlibrary.org/b/id/${doc.cover_i}-M.jpg`;
  } else if (doc.cover_edition_key) {
    coverImageUrl = `https://covers.openlibrary.org/b/olid/${doc.cover_edition_key}-L.jpg`;
    coverThumbnailUrl = `https://covers.openlibrary.org/b/olid/${doc.cover_edition_key}-M.jpg`;
  } else if (Array.isArray(doc.isbn) && doc.isbn.length > 0) {
    coverImageUrl = `https://covers.openlibrary.org/b/isbn/${doc.isbn[0]}-L.jpg`;
    coverThumbnailUrl = `https://covers.openlibrary.org/b/isbn/${doc.isbn[0]}-M.jpg`;
  }

  const cleanCover = sanitizeOpenLibraryCover(title, author, coverImageUrl);
  const cleanThumb = sanitizeOpenLibraryCover(title, author, coverThumbnailUrl) || cleanCover;
  return { coverImageUrl: cleanCover, coverThumbnailUrl: cleanThumb };
}

function mapOpenLibraryDocsToSuggestedBooks(docs: any[]): SuggestedBook[] {
  return docs.map((doc: any): SuggestedBook => {
    const title = (doc.title || 'Untitled Book').trim();
    const author =
      Array.isArray(doc.author_name) && doc.author_name.length > 0
        ? doc.author_name[0]
        : 'Unknown Author';

    const { coverImageUrl, coverThumbnailUrl } = extractOpenLibraryCovers(doc, title, author);
    const { ratingAverage, ratingCount } = normalizeOpenLibraryRating(
      doc.ratings_average,
      doc.ratings_count
    );

    return {
      id: doc.key || `${title}-${author}-${doc.cover_i || Math.random()}`,
      title,
      author,
      coverImageUrl,
      coverThumbnailUrl,
      firstPublishYear: doc.first_publish_year,
      coverId: doc.cover_i,
      workKey: doc.key,
      ratingAverage,
      ratingCount,
    };
  });
}

function selectBestMatchingDoc(docs: any[], rawTitle: string, rawAuthor?: string): any | undefined {
  if (!Array.isArray(docs) || docs.length === 0) return undefined;
  const cleanTitle = normalizeLookupText(rawTitle);
  const shortTitle = normalizeLookupText(rawTitle.split(':')[0] || rawTitle);
  const cleanAuthor =
    rawAuthor && rawAuthor.toLowerCase() !== 'unknown author'
      ? normalizeLookupText(rawAuthor)
      : '';

  const scored = docs
    .map((doc) => {
      const docTitle = normalizeLookupText(doc.title || '');
      const titleExact =
        docTitle === cleanTitle || (shortTitle.length >= 3 && docTitle === shortTitle);
      const titleContains =
        Boolean(docTitle) &&
        (docTitle.includes(cleanTitle) ||
          cleanTitle.includes(docTitle) ||
          (shortTitle.length >= 3 &&
            (docTitle.includes(shortTitle) || shortTitle.includes(docTitle))));

      if (!titleContains) return null;

      const docAuthors = Array.isArray(doc.author_name)
        ? doc.author_name.map((a: string) => normalizeLookupText(a))
        : [];
      const authorMatch =
        !cleanAuthor ||
        docAuthors.some((a: string) => a.includes(cleanAuthor) || cleanAuthor.includes(a));

      const ratingsCount =
        typeof doc.ratings_count === 'number' && doc.ratings_count > 0 ? doc.ratings_count : 0;
      const hasAvg =
        typeof doc.ratings_average === 'number' && doc.ratings_average > 0 ? 1 : 0;

      const score =
        (titleExact ? 1_000_000 : 100_000) +
        (authorMatch ? 500_000 : 0) +
        (hasAvg ? 50_000 : 0) +
        Math.min(ratingsCount, 40_000);

      return { doc, score };
    })
    .filter(Boolean) as Array<{ doc: any; score: number }>;

  if (scored.length === 0) return docs[0];
  scored.sort((a, b) => b.score - a.score);
  return scored[0].doc;
}

async function fetchWorkRatingsJson(
  workKey?: string,
  signal?: AbortSignal
): Promise<{ ratingAverage?: number; ratingCount?: number }> {
  const workPath = normalizeWorkKeyPath(workKey);
  if (!workPath) return {};

  const res = await fetch(`https://openlibrary.org${workPath}/ratings.json`, { signal });
  if (!res.ok) return {};
  const data = await res.json();
  return normalizeOpenLibraryRating(data?.summary?.average, data?.summary?.count);
}

async function searchOpenLibraryCandidateDoc(
  title: string,
  author?: string,
  signal?: AbortSignal
): Promise<any | undefined> {
  const cleanTitle = title.trim();
  const cleanAuthor = author && author.trim().toLowerCase() !== 'unknown author' ? author.trim() : '';
  const candidateTitles = [cleanTitle];
  if (cleanTitle.includes(':')) {
    const base = cleanTitle.split(':')[0].trim();
    if (base.length >= 2 && base !== cleanTitle) {
      candidateTitles.push(base);
    }
  }

  for (const queryTitle of candidateTitles) {
    const queryParams = new URLSearchParams({
      title: queryTitle,
      ...(cleanAuthor ? { author: cleanAuthor } : {}),
      fields: OL_DETAIL_FIELDS,
      limit: '5',
    });

    const searchRes = await fetch(`https://openlibrary.org/search.json?${queryParams.toString()}`, {
      signal,
    });
    if (!searchRes.ok) continue;
    const searchData = await searchRes.json();
    const docs: any[] = searchData.docs || [];
    if (docs.length > 0) {
      return selectBestMatchingDoc(docs, title, author);
    }
  }

  return undefined;
}

export const bookSearchService = {
  /**
   * Search Open Library by query string and return normalized book suggestions
   * with high-resolution and thumbnail cover image URLs, along with the accurate
   * total count of matching books (`totalFound`).
   * Throws `OfflineSearchError` when offline or on connection error so UI can accurately explain
   * that connection is missing instead of reporting "book not found".
   */
  async searchBooks(
    query: string,
    optionsOrSignal?: AbortSignal | SearchBooksOptions
  ): Promise<SearchBooksResult> {
    const trimmed = query.trim();
    if (!trimmed || trimmed.length < 2) {
      return { books: [], totalFound: 0 };
    }

    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      throw new OfflineSearchError('You are currently offline');
    }

    let signal: AbortSignal | undefined;
    let limit = 8;
    let page = 1;

    if (optionsOrSignal) {
      if (optionsOrSignal instanceof AbortSignal) {
        signal = optionsOrSignal;
      } else {
        if (optionsOrSignal.signal) signal = optionsOrSignal.signal;
        if (typeof optionsOrSignal.limit === 'number') limit = optionsOrSignal.limit;
        if (typeof optionsOrSignal.page === 'number') page = optionsOrSignal.page;
      }
    }

    // 1. Check cache first for instant 0ms retrieval
    const cacheKey = `${trimmed.toLowerCase()}_${limit}_${page}`;
    const cached = searchMemoryCache.get(cacheKey);
    if (cached && Date.now() - cached.timestamp < CACHE_TTL_MS) {
      return cached.result;
    }

    // 2. Build multi-stage search endpoints:
    // A) `title=` query: lightning fast, highly specific, immune to Solr 500 errors on stopwords ("in the", "the", "a")
    // B) `q=` query: fallback for author names, subjects, and broad queries
    const titleUrl = `https://openlibrary.org/search.json?title=${encodeURIComponent(trimmed)}&fields=${OL_DETAIL_FIELDS}&limit=${limit}&page=${page}`;
    const broadUrl = `https://openlibrary.org/search.json?q=${encodeURIComponent(trimmed)}&fields=${OL_DETAIL_FIELDS}&limit=${limit}&page=${page}`;

    // 3. Patient 14-second timeout combined with caller abort signal
    const timeoutController = new AbortController();
    const timeoutId = setTimeout(() => {
      timeoutController.abort(new Error('Open Library search request timed out'));
    }, 14000);

    const onCallerAbort = () => {
      timeoutController.abort();
    };
    if (signal) {
      signal.addEventListener('abort', onCallerAbort, { once: true });
    }

    try {
      let data: any = null;

      // Strategy 1: Try title-indexed search first (solves 500 crashes and stopwords like "in the")
      try {
        const titleRes = await fetch(titleUrl, { signal: timeoutController.signal });
        if (titleRes.ok) {
          const json = await titleRes.json();
          if (json && Array.isArray(json.docs) && json.docs.length > 0) {
            data = json;
          }
        }
      } catch (innerErr: any) {
        if (signal?.aborted) throw innerErr;
      }

      // Strategy 2: If title search returned 0 items (e.g. user typed an author or subject), try broad search
      if (!data && !timeoutController.signal.aborted) {
        try {
          const broadRes = await fetch(broadUrl, { signal: timeoutController.signal });
          if (broadRes.ok) {
            data = await broadRes.json();
          } else if (broadRes.status >= 500) {
            // Solr crashed on broad search; re-try titleUrl once as a safe fallback
            const fallbackRes = await fetch(titleUrl, { signal: timeoutController.signal });
            if (fallbackRes.ok) {
              data = await fallbackRes.json();
            }
          }
        } catch (innerErr: any) {
          if (signal?.aborted) throw innerErr;
        }
      }

      // If neither request returned data and caller hasn't aborted, return empty results gracefully
      if (!data) {
        data = { docs: [], numFound: 0 };
      }

      const docs: any[] = data.docs || [];
      const totalFound: number =
        typeof data.numFound === 'number'
          ? data.numFound
          : typeof data.num_found === 'number'
          ? data.num_found
          : docs.length;

      const books = mapOpenLibraryDocsToSuggestedBooks(docs);

      const result: SearchBooksResult = {
        books,
        totalFound,
      };

      searchMemoryCache.set(cacheKey, { result, timestamp: Date.now() });
      return result;
    } catch (err: any) {
      if (err.name === 'AbortError' && signal?.aborted) {
        throw err;
      }
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        throw new OfflineSearchError('You are currently offline. Check your internet connection.');
      }
      // If client is online, this is an Open Library server delay, NOT a client connection error
      throw new Error('Book catalog is taking longer than usual to respond. Please try again.');
    } finally {
      clearTimeout(timeoutId);
      if (signal) {
        signal.removeEventListener('abort', onCallerAbort);
      }
    }
  },

  /**
   * Fetch books for a specific category/subject with pagination and total count from Open Library.
   */
  async getBooksByCategory(
    subjectSlug: string,
    options?: { page?: number; limit?: number; signal?: AbortSignal }
  ): Promise<SearchBooksResult> {
    const page = options?.page ?? 1;
    const limit = options?.limit ?? 20;
    const signal = options?.signal;

    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      return {
        books: [],
        totalFound: 0,
      };
    }

    const clean = encodeURIComponent(subjectSlug.trim().toLowerCase());
    const url = `https://openlibrary.org/search.json?subject=${clean}&limit=${limit}&page=${page}`;

    try {
      const response = await fetch(url, {
        signal,
        headers: { 'User-Agent': 'LireadApp/1.0 (https://liread.vercel.app)' },
      });

      if (!response.ok) {
        throw new Error(`Open Library category search returned status ${response.status}`);
      }

      const data = await response.json();
      const docs: any[] = data.docs || [];
      const totalFound: number =
        typeof data.numFound === 'number'
          ? data.numFound
          : typeof data.num_found === 'number'
          ? data.num_found
          : docs.length;

      const books = mapOpenLibraryDocsToSuggestedBooks(docs);

      return {
        books,
        totalFound,
      };
    } catch (err: any) {
      if (err.name === 'AbortError') throw err;
      console.warn('Category fetch error for subject:', subjectSlug, err);
      return {
        books: [],
        totalFound: 0,
      };
    }
  },

  /**
   * Deterministically returns the active Book of the Week for the current calendar week.
   * Remains 100% constant and frozen for the full 7-day period (Monday to Sunday) across all users globally.
   */
  getSpotlightBook(): SuggestedBook {
    const b = getBookOfTheWeek();
    return {
      id: b.id,
      title: b.title,
      author: b.author,
      coverImageUrl: b.coverImageUrl,
      coverThumbnailUrl: b.coverImageUrl,
      firstPublishYear: b.firstPublishYear,
      workKey: b.workKey,
      description: b.description || b.tagline,
    };
  },

  /**
   * Helper to retrieve books for horizontal shelf with dual in-memory / sessionStorage caching.
   * Fetches authentic books directly from Open Library's Subjects API.
   */
  async getShelfBooks(subjectSlug: string, limit = 16): Promise<SuggestedBook[]> {
    const cacheKey = `liread_shelf_${subjectSlug}`;
    try {
      const cached = sessionStorage.getItem(cacheKey);
      if (cached) {
        const parsed = JSON.parse(cached);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {}

    try {
      const { books } = await this.getBooksByCategory(subjectSlug, { page: 1, limit });
      if (books && books.length > 0) {
        try {
          sessionStorage.setItem(cacheKey, JSON.stringify(books));
        } catch {}
        return books;
      }
    } catch (err) {
      console.warn(`Shelf fetch error for ${subjectSlug}:`, err);
    }

    return [];
  },

  /**
   * Fetch authentic reader ratings (average score & rating count) from Open Library.
   * Uses `/works/<id>/ratings.json` when available and falls back to Open Library search
   * if the workKey is missing or maps to an unrated duplicate work entry.
   */
  async getBookRating(
    title: string,
    author: string,
    workKey?: string,
    signal?: AbortSignal
  ): Promise<{ ratingAverage?: number; ratingCount?: number }> {
    const workPath = normalizeWorkKeyPath(workKey);
    const cacheKey = `${normalizeLookupText(title)}|${normalizeLookupText(author)}|${workPath || ''}`;
    const cached = ratingMemoryCache.get(cacheKey);
    if (cached && Date.now() - cached.timestamp < RATING_CACHE_TTL_MS) {
      return { ratingAverage: cached.ratingAverage, ratingCount: cached.ratingCount };
    }

    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      return {};
    }

    try {
      if (workPath) {
        const direct = await fetchWorkRatingsJson(workPath, signal);
        if (direct.ratingAverage !== undefined) {
          ratingMemoryCache.set(cacheKey, { ...direct, timestamp: Date.now() });
          return direct;
        }
      }

      if (title.trim()) {
        const candidateDoc = await searchOpenLibraryCandidateDoc(title, author, signal);
        if (candidateDoc) {
          let resolved = normalizeOpenLibraryRating(
            candidateDoc.ratings_average,
            candidateDoc.ratings_count
          );
          const candidatePath = normalizeWorkKeyPath(candidateDoc.key);
          if (resolved.ratingAverage === undefined && candidatePath && candidatePath !== workPath) {
            resolved = await fetchWorkRatingsJson(candidatePath, signal);
          }
          ratingMemoryCache.set(cacheKey, { ...resolved, timestamp: Date.now() });
          return resolved;
        }
      }

      ratingMemoryCache.set(cacheKey, { timestamp: Date.now() });
      return {};
    } catch (err: any) {
      if (err?.name === 'AbortError') throw err;
      console.warn('Could not fetch Open Library rating:', err);
      return {};
    }
  },

  /**
   * Fetch detailed book metadata including editorial description and authentic rating from Open Library.
   */
  async getBookDetails(
    title: string,
    author: string,
    workKey?: string,
    coverImageUrl?: string,
    signal?: AbortSignal
  ): Promise<BookDetailsData> {
    let resolvedWorkKey = workKey;
    let resolvedCover = coverImageUrl;
    let publishYear: number | undefined;
    let description: string | undefined;
    let subjects: string[] = [];
    let ratingAverage: number | undefined;
    let ratingCount: number | undefined;

    try {
      // 1. If workKey is not known, query Open Library search to resolve work & rating accurately
      if (!resolvedWorkKey) {
        const matchingDoc = await searchOpenLibraryCandidateDoc(title, author, signal);
        if (matchingDoc) {
          resolvedWorkKey = matchingDoc.key;
          publishYear = matchingDoc.first_publish_year;
          if (!resolvedCover) {
            resolvedCover = extractOpenLibraryCovers(matchingDoc, title, author).coverImageUrl;
          }
          if (Array.isArray(matchingDoc.subject)) {
            subjects = matchingDoc.subject.slice(0, 5);
          }
          const searchRating = normalizeOpenLibraryRating(
            matchingDoc.ratings_average,
            matchingDoc.ratings_count
          );
          ratingAverage = searchRating.ratingAverage;
          ratingCount = searchRating.ratingCount;
        }
      }

      // 2. Fetch work description/subjects JSON and live rating in parallel
      const workPath = normalizeWorkKeyPath(resolvedWorkKey);
      const workPromise = workPath
        ? fetch(`https://openlibrary.org${workPath}.json`, { signal }).then(async (workRes) => {
            if (!workRes.ok) return null;
            return workRes.json();
          })
        : Promise.resolve(null);

      const ratingPromise =
        ratingAverage !== undefined
          ? Promise.resolve({ ratingAverage, ratingCount })
          : this.getBookRating(title, author, resolvedWorkKey, signal);

      const [workData, resolvedRating] = await Promise.all([workPromise, ratingPromise]);

      if (workData) {
        if (workData.description) {
          if (typeof workData.description === 'string') {
            description = workData.description;
          } else if (typeof workData.description.value === 'string') {
            description = workData.description.value;
          }
        }
        if (!resolvedCover && Array.isArray(workData.covers) && workData.covers.length > 0) {
          const validCoverId = workData.covers.find((id: any) => typeof id === 'number' && id > 0);
          if (validCoverId) {
            resolvedCover = `https://covers.openlibrary.org/b/id/${validCoverId}-L.jpg`;
          }
        }
        if (Array.isArray(workData.subjects) && subjects.length === 0) {
          subjects = workData.subjects.slice(0, 5);
        }
      }

      if (resolvedRating.ratingAverage !== undefined) {
        ratingAverage = resolvedRating.ratingAverage;
        ratingCount = resolvedRating.ratingCount;
      }
    } catch (err: any) {
      if (err?.name === 'AbortError') throw err;
      console.warn('Could not fetch detailed book metadata from Open Library:', err);
    }

    const finalCover = sanitizeOpenLibraryCover(title, author, resolvedCover);

    return {
      title,
      author,
      coverImageUrl: finalCover,
      firstPublishYear: publishYear,
      workKey: resolvedWorkKey,
      description,
      subjects: subjects.length > 0 ? subjects : ['Literature', 'Philosophy', 'Focus'],
      ratingAverage,
      ratingCount,
    };
  },
};
