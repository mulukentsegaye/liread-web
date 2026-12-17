import { useAuthStore } from '../stores/authStore';
import { useNoticeStore } from '../stores/noticeStore';

/**
 * Returns the configured Telegram librarian bot handle without leading `@`.
 */
export function getTelegramBotUsername(): string {
  return (
    (import.meta.env.VITE_TELEGRAM_BOT_USERNAME as string) ||
    (typeof process !== 'undefined' && (process as any).env?.NEXT_PUBLIC_TELEGRAM_BOT_USERNAME) ||
    'lireadbooksbot'
  )
    .trim()
    .replace(/^@/, '');
}

/**
 * Builds a Telegram deep-link start parameter slug for a book title and optional format.
 */
export function getTelegramRequestSlug(title: string, formatChoice?: 'PDF' | 'EPUB'): string {
  if (!title) return formatChoice ? `req_${formatChoice.toLowerCase()}_book` : 'req_book';
  const sanitized = title
    .trim()
    .replace(/[^a-zA-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
  const prefix = formatChoice ? `req_${formatChoice.toLowerCase()}_` : 'req_';
  const maxSlugLength = 50 - prefix.length;
  const truncated = sanitized.slice(0, maxSlugLength).replace(/_+$/, '');
  return `${prefix}${truncated || 'book'}`;
}

/**
 * Builds the `t.me` URL to request a book (optionally pinned to PDF or EPUB) from the bot.
 */
export function buildTelegramBookRequestUrl(title: string, formatChoice?: 'PDF' | 'EPUB'): string {
  const botUsername = getTelegramBotUsername();
  return `https://t.me/${botUsername}?start=${getTelegramRequestSlug(title, formatChoice)}`;
}

/**
 * Allows guests to explore the library freely while requiring a signed-in
 * reader account before downloading or requesting book files from Liread.
 *
 * Returns true if the current user is authenticated; otherwise prompts sign-in
 * via the editorial AlertModal and returns false.
 */
export function requireSignedInForBookAction(
  bookTitle: string,
  actionType: 'download' | 'request' = 'download'
): boolean {
  const { isAuthenticated, isGuest, user, openAuthModal } = useAuthStore.getState();

  if (isAuthenticated && !isGuest && user) {
    return true;
  }

  const verb = actionType === 'request' ? 'request or download' : 'download';
  const cleanTitle = (bookTitle || 'this book').trim();

  useNoticeStore.getState().showAlertModal({
    type: 'guest',
    title: 'Sign In to Download Books',
    message: `You can explore books freely as a guest. Sign in or create a free reader account to ${verb} "${cleanTitle}".`,
    confirmLabel: 'Sign In',
    cancelLabel: 'Keep Exploring',
    onConfirm: () => openAuthModal('signin'),
  });

  return false;
}
