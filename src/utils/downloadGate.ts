import { useAuthStore } from '../stores/authStore';
import { useNoticeStore } from '../stores/noticeStore';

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
