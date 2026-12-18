/**
 * Telegram Webhook Serverless Endpoint for LiRead
 * Route: /api/telegram
 * 
 * Handles Telegram webhook updates when users interact with the LiRead bot (@lireadbooksbot).
 * 
 * CASE A: Admin replies to a "NEW BOOK REQUEST" notification with a PDF/EPUB document:
 *         Extracts the target user's UID (UID:xxx) and delivers the document directly
 *         to the user, backs it up to the private Vault Channel, and confirms to Admin.
 * 
 * CASE B: User requests a book (either via website deep-link "/start req_..." or by typing a book title):
 *         Replies immediately to the user and notifies Admin with the UID for one-tap fulfillment.
 * 
 * CASE C: User clicks "/start book_<id>" (from @lireadofficial CTA) or "/start <numericMessageId>":
 *         Verifies channel join, looks up metadata in Vault/Supabase, and copies the document
 *         directly to the user cleanly without exposing Vault archive headers.
 * 
 * UTILITY: GET /api/telegram?setup=1 automatically calls Telegram's setWebhook API
 *          using the configured TELEGRAM_BOT_TOKEN environment variable.
 */

interface TelegramChat {
  id: number | string;
  type?: string;
  first_name?: string;
  username?: string;
}

interface TelegramDocument {
  file_id: string;
  file_unique_id?: string;
  file_name?: string;
  mime_type?: string;
  file_size?: number;
}

interface TelegramMessage {
  message_id: number;
  from?: {
    id: number;
    first_name?: string;
    last_name?: string;
    username?: string;
    is_bot?: boolean;
  };
  chat: TelegramChat;
  date: number;
  text?: string;
  caption?: string;
  reply_to_message?: TelegramMessage;
  document?: TelegramDocument;
}

interface TelegramCallbackQuery {
  id: string;
  from: {
    id: number;
    first_name?: string;
    last_name?: string;
    username?: string;
    is_bot?: boolean;
  };
  message?: TelegramMessage;
  data?: string;
}

interface TelegramUpdate {
  update_id: number;
  message?: TelegramMessage;
  edited_message?: TelegramMessage;
  channel_post?: TelegramMessage;
  callback_query?: TelegramCallbackQuery;
}

interface VaultBookRow {
  id: string;
  title: string;
  title_normalized?: string | null;
  author?: string | null;
  format?: string | null;
  vault_channel_id?: string | null;
  vault_message_id: number;
}

const REQUIRED_CHANNEL_HANDLE = (
  process.env.TELEGRAM_REQUIRED_CHANNEL ||
  process.env.TELEGRAM_PUBLISH_CHANNEL ||
  '@lireadofficial'
).trim();
const REQUIRED_CHANNEL_URL = `https://t.me/${REQUIRED_CHANNEL_HANDLE.replace(/^@/, '')}`;

// ============================================================================
// ✍️ EDITABLE BOT MESSAGES & TEMPLATES
// You can edit any text, emoji, or links in this section below!
// ============================================================================
export const BOT_TEXTS = {
  // 1. Sent to a user who starts the bot without a specific book
  welcome:
    "📚 Welcome to LiRead Bot!\n\nSend me the title and author of any book you want to request, or browse books at https://liread.vercel.app/",

  // 2. Sent to a user immediately after they request a book
  userRequestReceived: (bookTitle: string) =>
    `📚 Request received for: *${bookTitle}*\n\nOur librarian has been notified! As soon as it's uploaded, I will send the file directly to you right here in this chat. 🔔`,

  // 3. Sent to the Admin when a reader requests a book
  adminNewRequestAlert: ({ bookTitle, firstName, username, chatId }: { bookTitle: string; firstName: string; username: string; chatId: number | string }) =>
    `🔔 NEW BOOK REQUEST\n\n📖 Book: ${bookTitle}\n👤 User: ${firstName} (${username})\n🆔 UID:${chatId}\n\n👉 Reply directly to this message with the PDF/EPUB file to deliver it to the user automatically!`,

  // 4. Caption attached to the PDF/EPUB when delivered to the user
  userDeliveryCaption: (bookTitle: string) =>
    `🎉 Good news! Your requested book "${bookTitle}" from LiRead is ready. Enjoy reading!\n\n🌐 https://liread.vercel.app/`,

  // 5. Caption attached to the book backup in your private Vault Channel
  vaultBackupCaption: (bookTitle: string) =>
    `📁 LiRead Archive Backup: ${bookTitle}`,

  // 6. Confirmation message sent back to Admin after successful delivery
  adminDeliverySuccess: ({ bookTitle, targetUserId }: { bookTitle: string; targetUserId: string }) =>
    `✅ "${bookTitle}" successfully delivered to user (UID:${targetUserId}) and archived in your Vault!`,

  // 7. Alert sent to Admin if Telegram couldn't deliver to the user
  adminDeliveryUserFailed: ({ bookTitle, targetUserId }: { bookTitle: string; targetUserId: string }) =>
    `⚠️ "${bookTitle}" was saved to Vault, but could not be delivered to user UID:${targetUserId} (they may have stopped the bot).`,

  // 8. Reminder sent to Admin if they upload a file without tapping "Reply" to a request
  adminUnlinkedFileReceived:
    "📁 File saved to your Vault! To deliver this book to a waiting user, please tap 'Reply' on that user's '🔔 NEW BOOK REQUEST' notification and attach the file.",

  // 9. Notice sent to Admin if replying to a message that has no UID:
  adminMissingUidInReply:
    "ℹ️ Document received, but no UID was found in the replied message. Make sure you reply directly to a '🔔 NEW BOOK REQUEST' notification.",

  // 10. Status greeting sent to Admin when typing /start or /help
  adminStatusGreeting: ({ username, adminChatId, vaultChannelId }: { username: string; adminChatId: string; vaultChannelId: string }) =>
    `👋 Hello Admin (@${username})!\n\nLiRead Bot is active and listening.\n\n⚙️ Configuration:\n• Admin ID: ${adminChatId}\n• Vault Channel: ${vaultChannelId}\n• Required Join Channel: ${REQUIRED_CHANNEL_HANDLE}\n\nWhen readers request books on the website, you will receive a notification here with their UID. Simply reply to that message with the PDF/EPUB to auto-deliver it!`,

  // 11. Sent to non-members who have not joined the required community channel yet
  joinChannelPrompt: ({
    kind,
    bookTitle,
  }: {
    kind: 'req' | 'vault' | 'welcome';
    bookTitle?: string;
  }) => {
    if (kind === 'req' && bookTitle) {
      return (
        `📢 <b>Join Our Official Channel First</b>\n\n` +
        `📖 Pending request:\n` +
        `➡️ ${escapeHtml(bookTitle)}\n\n` +
        `To send book requests to our librarian, please join ${escapeHtml(REQUIRED_CHANNEL_HANDLE)} first, then tap <b>Verify &amp; Send Request</b> below.`
      );
    }
    if (kind === 'vault') {
      const bookLine = bookTitle
        ? `📖 Requested book:\n➡️ <b>${escapeHtml(bookTitle)}</b>\n\n`
        : '';
      return (
        `📢 <b>Join Our Official Channel First</b>\n\n` +
        `${bookLine}` +
        `To download books via LiRead Bot, please join ${escapeHtml(REQUIRED_CHANNEL_HANDLE)} first, then tap <b>Verify &amp; Download</b> below.`
      );
    }
    return (
      `📚 <b>Welcome to LiRead Bot!</b>\n\n` +
      `To request or download books here, please join our official community channel ${escapeHtml(REQUIRED_CHANNEL_HANDLE)} first, then tap <b>Verify Membership</b> below.`
    );
  },
};

function escapeHtml(str: string): string {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

// Helper to format channel ID for Telegram Bot API (-100 prefix for supergroups/channels)
function formatVaultChatId(rawId: string | number): (string | number)[] {
  const str = String(rawId).trim();
  if (!str) return [];
  if (str.startsWith('@') || str.startsWith('-100')) {
    return [str];
  }
  if (str.startsWith('-')) {
    return [str];
  }
  // Try with -100 prefix first, then raw number as fallback
  return [`-100${str}`, Number(str) || str];
}

function parseAdminIds(): string[] {
  const combined = [
    process.env.TELEGRAM_ADMIN_CHAT_ID || '',
    process.env.TELEGRAM_ADMIN_IDS || '',
  ].join(',');
  return Array.from(
    new Set(
      combined
        .split(/[\s,;]+/)
        .map((id) => id.trim())
        .filter((id) => /^-?\d+$/.test(id))
    )
  );
}

function resolveWebhookOrigin(req: any): string {
  const forwardedHost = String(req?.headers?.['x-forwarded-host'] || '').split(',')[0].trim();
  const host = String(req?.headers?.host || '').trim();
  const prodHost = String(process.env.VERCEL_PROJECT_PRODUCTION_URL || '').trim();
  const candidate = forwardedHost || host || prodHost || 'liread.vercel.app';
  const cleanHost = candidate.replace(/^https?:\/\//i, '').replace(/\/+$/, '');
  return `https://${cleanHost}`;
}

function cleanEnvValue(raw?: string): string {
  return (raw || '').trim().replace(/^["']|["']$/g, '').trim();
}

function getSupabaseConfig(): { url: string; serviceKey: string } {
  const url = cleanEnvValue(process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL).replace(
    /\/+$/,
    ''
  );
  const serviceKey = cleanEnvValue(process.env.SUPABASE_SERVICE_ROLE_KEY);
  return { url, serviceKey };
}

function stripFormatSuffix(title: string): string {
  let cleaned = title.replace(/\s*\((?:pdf|epub|mobi|azw3)\)\s*$/i, '').trim();
  // Also strip unparenthesized trailing format words like "Meditations pdf"
  const trailingWord = cleaned.replace(/\s+(?:pdf|epub|mobi|azw3)\s*$/i, '').trim();
  if (trailingWord.length >= 2) {
    cleaned = trailingWord;
  }
  return cleaned;
}

function extractFormatPreference(title: string): string | null {
  const parenMatch = title.match(/\((pdf|epub|mobi|azw3)\)\s*$/i);
  if (parenMatch) return parenMatch[1].toUpperCase();
  const wordMatch = title.match(/\s+(pdf|epub|mobi|azw3)\s*$/i);
  return wordMatch ? wordMatch[1].toUpperCase() : null;
}

function normalizeBookTitle(title: string): string {
  return stripFormatSuffix(title)
    .toLowerCase()
    .replace(/['’`]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizeSearchCompact(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/['’`\s]+/g, ' ')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function inferBookFormat(fileName?: string, mimeType?: string): string {
  const extMatch = (fileName || '').match(/\.([a-z0-9]{2,6})$/i);
  if (extMatch) return extMatch[1].toUpperCase();
  const mime = (mimeType || '').toLowerCase();
  if (mime.includes('pdf')) return 'PDF';
  if (mime.includes('epub')) return 'EPUB';
  if (mime.includes('mobipocket')) return 'MOBI';
  return 'FILE';
}

function buildSupabaseHeaders(serviceKey: string, prefer?: string): Record<string, string> {
  const headers: Record<string, string> = {
    apikey: serviceKey,
    'Content-Type': 'application/json',
    'Cache-Control': 'no-store, no-cache',
    ...(prefer ? { Prefer: prefer } : {}),
  };
  // New sb_secret_ keys must use the apikey header only (no Bearer JWT header)
  if (!serviceKey.startsWith('sb_secret_')) {
    headers.Authorization = `Bearer ${serviceKey}`;
  }
  return headers;
}

async function supabaseRest<T = any>(
  path: string,
  options: { method?: 'GET' | 'POST'; body?: any; prefer?: string } = {}
): Promise<{ ok: boolean; data: T | null; error?: string }> {
  const { url, serviceKey } = getSupabaseConfig();
  if (!url || !serviceKey) {
    return { ok: false, data: null, error: 'Supabase service credentials not configured' };
  }
  try {
    const res = await fetch(`${url}/rest/v1/${path}`, {
      method: options.method || 'GET',
      headers: buildSupabaseHeaders(serviceKey, options.prefer),
      ...(options.body !== undefined ? { body: JSON.stringify(options.body) } : {}),
    });
    const text = await res.text();
    const parsed = text ? JSON.parse(text) : null;
    if (!res.ok) {
      return { ok: false, data: null, error: parsed?.message || `HTTP ${res.status}` };
    }
    return { ok: true, data: parsed as T };
  } catch (err) {
    return { ok: false, data: null, error: String(err) };
  }
}

async function lookupVaultBookByMessageId(vaultMessageId: number): Promise<VaultBookRow | null> {
  const res = await supabaseRest<VaultBookRow[]>(
    `telegram_vault_books?vault_message_id=eq.${vaultMessageId}&select=id,title,author,format,vault_channel_id,vault_message_id&limit=1`
  );
  if (!res.ok || !Array.isArray(res.data) || res.data.length === 0) return null;
  return res.data[0];
}

const VAULT_STOPWORDS = new Set([
  'the',
  'a',
  'an',
  'of',
  'by',
  'for',
  'and',
  'or',
  'in',
  'to',
  'on',
  'with',
  'from',
  'at',
  'as',
  'edition',
  'book',
  'books',
]);

function pickBestVaultCandidate(
  rows: VaultBookRow[],
  preferredFormat: string | null
): VaultBookRow | null {
  if (!rows || rows.length === 0) return null;
  if (preferredFormat) {
    const formatMatch = rows.find(
      (b) => (b.format || '').toUpperCase() === preferredFormat
    );
    if (formatMatch) return formatMatch;
  }
  return rows[0];
}

async function lookupVaultBookByTitle(rawTitle: string): Promise<VaultBookRow | null> {
  const normalized = normalizeBookTitle(rawTitle);
  const legacyNormalized = stripFormatSuffix(rawTitle)
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  const queryBase = normalized || legacyNormalized;
  if (!queryBase || queryBase.length < 2) return null;
  const preferredFormat = extractFormatPreference(rawTitle);

  // 1. Exact normalized title match first (checks both compact apostrophe & legacy spacing)
  const exactTargets = Array.from(new Set([normalized, legacyNormalized].filter(Boolean)));
  for (const target of exactTargets) {
    const exactRes = await supabaseRest<VaultBookRow[]>(
      `telegram_vault_books?title_normalized=eq.${encodeURIComponent(
        target
      )}&select=id,title,author,format,vault_channel_id,vault_message_id&order=created_at.desc&limit=10`
    );
    if (exactRes.ok && Array.isArray(exactRes.data) && exactRes.data.length > 0) {
      return pickBestVaultCandidate(exactRes.data, preferredFormat);
    }
  }

  // 2. Clean ordered substring match (e.g. "Meditations" matching "Meditations: Modern English Edition")
  if (queryBase.length >= 3) {
    const pattern = `*${queryBase.replace(/\s+/g, '*')}*`;
    const fuzzyRes = await supabaseRest<VaultBookRow[]>(
      `telegram_vault_books?title_normalized=ilike.${encodeURIComponent(
        pattern
      )}&select=id,title,author,format,vault_channel_id,vault_message_id&order=created_at.desc&limit=10`
    );
    if (fuzzyRes.ok && Array.isArray(fuzzyRes.data) && fuzzyRes.data.length > 0) {
      return pickBestVaultCandidate(fuzzyRes.data, preferredFormat);
    }
  }

  // 3. Smart keyword + author + reordered-word fallback (handles "Title by Author", truncated slugs, etc.)
  const rawTokens = queryBase
    .split(' ')
    .map((t) => t.trim())
    .filter((t) => t.length >= 2);
  const meaningfulTokens = rawTokens.filter((t) => !VAULT_STOPWORDS.has(t));
  const searchTokens = meaningfulTokens.length > 0 ? meaningfulTokens : rawTokens;
  if (searchTokens.length === 0) return null;

  // Use longest keywords (most selective) to pull up to 25 candidates from title or author
  const probeKeywords = [...searchTokens]
    .sort((a, b) => b.length - a.length)
    .slice(0, 3);
  const orFilters = probeKeywords
    .flatMap((kw) => {
      const safeKw = encodeURIComponent(kw);
      return [
        `title_normalized.ilike.*${safeKw}*`,
        `author.ilike.*${safeKw}*`,
      ];
    })
    .join(',');

  const broadRes = await supabaseRest<VaultBookRow[]>(
    `telegram_vault_books?or=(${orFilters})&select=id,title,title_normalized,author,format,vault_channel_id,vault_message_id&order=created_at.desc&limit=25`
  );
  if (!broadRes.ok || !Array.isArray(broadRes.data) || broadRes.data.length === 0) {
    return null;
  }

  // Rank candidates strictly: require >= 1 title token overlap & >= 65% overall query coverage
  const scored: Array<{ row: VaultBookRow; score: number }> = [];
  for (const row of broadRes.data) {
    const rowTitleCompact = normalizeBookTitle(row.title || '') + ' ' + normalizeSearchCompact(row.title_normalized || '');
    const rowTitleWords = new Set(rowTitleCompact.split(' ').filter(Boolean));
    const rowAuthorCompact = normalizeBookTitle(row.author || '');
    const rowAuthorWords = new Set(rowAuthorCompact.split(' ').filter(Boolean));
    const combinedText = `${rowTitleCompact} ${rowAuthorCompact}`.replace(/\s+/g, '');

    let titleHits = 0;
    let combinedHits = 0;
    for (const tok of searchTokens) {
      const inTitle = rowTitleWords.has(tok) || rowTitleCompact.replace(/\s+/g, '').includes(tok);
      const inAuthor = rowAuthorWords.has(tok) || rowAuthorCompact.replace(/\s+/g, '').includes(tok);
      if (inTitle) titleHits++;
      if (inTitle || inAuthor || combinedText.includes(tok)) combinedHits++;
    }

    if (titleHits === 0) continue;
    const coverage = combinedHits / searchTokens.length;
    if (coverage < 0.65) continue;

    const formatBonus =
      preferredFormat && (row.format || '').toUpperCase() === preferredFormat ? 0.15 : 0;
    const titleCoverage = titleHits / Math.max(1, rowTitleWords.size);
    scored.push({ row, score: coverage + titleCoverage * 0.25 + formatBonus });
  }

  if (scored.length === 0) return null;
  scored.sort((a, b) => b.score - a.score);
  return scored[0].row;
}

async function saveVaultBookFromBot(params: {
  title: string;
  format: string;
  fileName?: string;
  fileSize?: number;
  vaultChannelId: string | number;
  vaultMessageId: number;
  adminId: string | number;
}): Promise<void> {
  const normalized = normalizeBookTitle(params.title);
  if (!normalized) return;
  await supabaseRest('telegram_vault_books', {
    method: 'POST',
    prefer: 'return=minimal',
    body: {
      title: stripFormatSuffix(params.title),
      title_normalized: normalized,
      format: params.format,
      file_name: params.fileName || null,
      file_size: params.fileSize || null,
      vault_channel_id: String(params.vaultChannelId),
      vault_message_id: params.vaultMessageId,
      channel_handle: REQUIRED_CHANNEL_HANDLE,
      created_by_admin_id: String(params.adminId),
    },
  });
}

async function sendTelegramMessage(
  token: string,
  chatId: number | string,
  text: string,
  parseMode?: string,
  replyMarkup?: Record<string, any>
): Promise<boolean> {
  try {
    const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: chatId,
        text,
        ...(parseMode ? { parse_mode: parseMode } : {}),
        ...(replyMarkup ? { reply_markup: replyMarkup } : {}),
      }),
    });
    const data = await res.json().catch(() => null);
    if (data && data.ok) return true;

    // If parseMode caused a formatting error, retry without parseMode
    if (parseMode) {
      const retryRes = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chat_id: chatId,
          text,
          ...(replyMarkup ? { reply_markup: replyMarkup } : {}),
        }),
      });
      const retryData = await retryRes.json().catch(() => null);
      return Boolean(retryData && retryData.ok);
    }
    return false;
  } catch (err) {
    console.error('[telegram-webhook] Error in sendMessage:', err);
    return false;
  }
}

async function editTelegramMessage(
  token: string,
  chatId: number | string,
  messageId: number,
  text: string,
  parseMode?: string,
  replyMarkup?: Record<string, any>
): Promise<boolean> {
  try {
    const res = await fetch(`https://api.telegram.org/bot${token}/editMessageText`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: chatId,
        message_id: messageId,
        text,
        ...(parseMode ? { parse_mode: parseMode } : {}),
        ...(replyMarkup ? { reply_markup: replyMarkup } : {}),
      }),
    });
    const data = await res.json().catch(() => null);
    if (data && data.ok) return true;

    if (parseMode) {
      const retryRes = await fetch(`https://api.telegram.org/bot${token}/editMessageText`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chat_id: chatId,
          message_id: messageId,
          text,
          ...(replyMarkup ? { reply_markup: replyMarkup } : {}),
        }),
      });
      const retryData = await retryRes.json().catch(() => null);
      return Boolean(retryData && retryData.ok);
    }
    return false;
  } catch (err) {
    console.error('[telegram-webhook] Error in editMessageText:', err);
    return false;
  }
}

async function answerCallbackQuery(
  token: string,
  callbackQueryId: string,
  text?: string,
  showAlert = false
): Promise<boolean> {
  try {
    const res = await fetch(`https://api.telegram.org/bot${token}/answerCallbackQuery`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        callback_query_id: callbackQueryId,
        ...(text ? { text } : {}),
        ...(showAlert ? { show_alert: true } : {}),
      }),
    });
    const data = await res.json().catch(() => null);
    return Boolean(data && data.ok);
  } catch (err) {
    console.error('[telegram-webhook] Error in answerCallbackQuery:', err);
    return false;
  }
}

type MembershipCheckResult =
  | { status: 'joined' }
  | { status: 'not_joined' }
  | { status: 'unavailable'; error?: string };

async function checkChannelMembership(
  token: string,
  channelHandle: string,
  userId: number | string
): Promise<MembershipCheckResult> {
  try {
    const res = await fetch(`https://api.telegram.org/bot${token}/getChatMember`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: channelHandle,
        user_id: Number(userId) || userId,
      }),
    });
    const data = await res.json().catch(() => null);
    if (data && data.ok && data.result) {
      const memberStatus = data.result.status;
      if (
        memberStatus === 'creator' ||
        memberStatus === 'administrator' ||
        memberStatus === 'member'
      ) {
        return { status: 'joined' };
      }
      if (memberStatus === 'restricted') {
        return data.result.is_member ? { status: 'joined' } : { status: 'not_joined' };
      }
      return { status: 'not_joined' };
    }

    const desc = String(data?.description || '');
    if (/member list is inaccessible|chat not found|bot is not a member|not enough rights/i.test(desc)) {
      console.warn(`[telegram-webhook] Channel membership check unavailable for ${channelHandle}: ${desc}`);
      return { status: 'unavailable', error: desc };
    }

    return { status: 'not_joined' };
  } catch (err) {
    console.error('[telegram-webhook] Error in checkChannelMembership:', err);
    return { status: 'unavailable', error: String(err) };
  }
}

async function sendChannelJoinPrompt(
  token: string,
  chatId: number | string,
  pendingContext:
    | { kind: 'req'; bookTitle: string }
    | { kind: 'vault'; messageId: number; bookTitle?: string }
    | { kind: 'welcome' }
): Promise<boolean> {
  const text = BOT_TEXTS.joinChannelPrompt({
    kind: pendingContext.kind,
    bookTitle:
      pendingContext.kind === 'req' || pendingContext.kind === 'vault'
        ? pendingContext.bookTitle
        : undefined,
  });

  const verifyLabel =
    pendingContext.kind === 'req'
      ? '✅ Verify & Send Request'
      : pendingContext.kind === 'vault'
      ? '✅ Verify & Download'
      : '✅ Verify Membership';

  const callbackData =
    pendingContext.kind === 'vault'
      ? `verify_join:vault:${pendingContext.messageId}`
      : pendingContext.kind === 'req'
      ? 'verify_join:req'
      : 'verify_join:welcome';

  return sendTelegramMessage(token, chatId, text, 'HTML', {
    inline_keyboard: [
      [{ text: `📢 Join ${REQUIRED_CHANNEL_HANDLE}`, url: REQUIRED_CHANNEL_URL }],
      [{ text: verifyLabel, callback_data: callbackData }],
    ],
  });
}

async function notifyAdmins(
  botToken: string,
  adminIds: string[],
  messageText: string
): Promise<void> {
  for (const id of adminIds) {
    await sendTelegramMessage(botToken, id, messageText);
  }
}

async function submitBookRequestToLibrarian({
  botToken,
  adminIds,
  chatId,
  bookTitle,
  firstName,
  username,
  editMessageId,
  channelCheckNote,
  vaultDiagnosticNote,
}: {
  botToken: string;
  adminIds: string[];
  chatId: number | string;
  bookTitle: string;
  firstName: string;
  username: string;
  editMessageId?: number;
  channelCheckNote?: string;
  vaultDiagnosticNote?: string;
}): Promise<void> {
  const userReply = BOT_TEXTS.userRequestReceived(bookTitle);
  if (editMessageId) {
    const edited = await editTelegramMessage(botToken, chatId, editMessageId, userReply, 'Markdown', {
      inline_keyboard: [],
    });
    if (!edited) {
      await sendTelegramMessage(botToken, chatId, userReply, 'Markdown');
    }
  } else {
    await sendTelegramMessage(botToken, chatId, userReply, 'Markdown');
  }

  let adminNotice = BOT_TEXTS.adminNewRequestAlert({
    bookTitle,
    firstName,
    username,
    chatId,
  });
  if (channelCheckNote) {
    adminNotice += `\n\n${channelCheckNote}`;
  }
  if (vaultDiagnosticNote) {
    adminNotice += `\n\n${vaultDiagnosticNote}`;
  }
  await notifyAdmins(botToken, adminIds, adminNotice);
}

async function deliverVaultMessageOrFallback({
  botToken,
  vaultChannelId,
  preferredVaultChannelId,
  adminIds,
  chatId,
  messageId,
  bookTitle,
  firstName,
  username,
  editMessageId,
}: {
  botToken: string;
  vaultChannelId: string;
  preferredVaultChannelId?: string | null;
  adminIds: string[];
  chatId: number | string;
  messageId: number;
  bookTitle?: string;
  firstName: string;
  username: string;
  editMessageId?: number;
}): Promise<void> {
  let copiedOk = false;
  let lastCopyError = '';

  const candidateChannels = Array.from(
    new Set(
      [
        ...(preferredVaultChannelId ? formatVaultChatId(preferredVaultChannelId) : []),
        ...formatVaultChatId(vaultChannelId),
      ].map(String)
    )
  );

  const deliveryCaption = bookTitle
    ? BOT_TEXTS.userDeliveryCaption(bookTitle)
    : `🎉 Your book from LiRead is ready. Enjoy reading!\n\n🌐 https://liread.vercel.app/\n📢 ${REQUIRED_CHANNEL_HANDLE}`;

  for (const chId of candidateChannels) {
    const res = await copyTelegramMessage(botToken, chatId, chId, messageId, deliveryCaption);
    if (res.ok) {
      copiedOk = true;
      break;
    }
    lastCopyError = res.error || lastCopyError;

    // Retry without custom caption if caption length/formatting caused rejection
    if (res.error && /caption|entity|parse|length/i.test(res.error)) {
      const bareCopy = await copyTelegramMessage(botToken, chatId, chId, messageId);
      if (bareCopy.ok) {
        copiedOk = true;
        break;
      }
      lastCopyError = bareCopy.error || lastCopyError;
    }
  }

  if (copiedOk) {
    if (editMessageId) {
      await editTelegramMessage(
        botToken,
        chatId,
        editMessageId,
        bookTitle
          ? `✅ Verified! Sending "${bookTitle}" now.`
          : '✅ Verified! Sending your book file now.',
        undefined,
        { inline_keyboard: [] }
      );
    }
    return;
  }

  const vaultDiagnosticNote = lastCopyError
    ? `⚠️ Vault Auto-Delivery Diagnostic:\nBook matched Vault #${messageId}, but Telegram copyMessage failed: "${lastCopyError}".\nCheck: 1) Disable "Restrict Saving Content" in your Vault channel if protected, 2) Ensure @lireadbooksbot is Admin in that channel.`
    : undefined;

  await submitBookRequestToLibrarian({
    botToken,
    adminIds,
    chatId,
    bookTitle: bookTitle || `Catalog ID #${messageId}`,
    firstName,
    username,
    editMessageId,
    vaultDiagnosticNote,
  });
}

async function sendTelegramDocument(
  token: string,
  chatId: number | string,
  documentFileId: string,
  caption?: string
): Promise<{ ok: boolean; messageId?: number }> {
  try {
    const res = await fetch(`https://api.telegram.org/bot${token}/sendDocument`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: chatId,
        document: documentFileId,
        ...(caption ? { caption: caption.slice(0, 1024) } : {}),
      }),
    });
    const data = await res.json().catch(() => null);
    if (data && data.ok) {
      return { ok: true, messageId: data.result?.message_id };
    }
    console.warn('[telegram-webhook] sendDocument response not ok:', data);
    return { ok: false };
  } catch (err) {
    console.error('[telegram-webhook] Error in sendDocument:', err);
    return { ok: false };
  }
}

async function copyTelegramMessage(
  token: string,
  chatId: number | string,
  fromChatId: number | string,
  messageId: number,
  caption?: string
): Promise<{ ok: boolean; messageId?: number; error?: string }> {
  try {
    const res = await fetch(`https://api.telegram.org/bot${token}/copyMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: chatId,
        from_chat_id: fromChatId,
        message_id: messageId,
        ...(caption ? { caption: caption.slice(0, 1024) } : {}),
      }),
    });
    const data = await res.json().catch(() => null);
    if (data && data.ok) {
      return { ok: true, messageId: data.result?.message_id };
    }
    const errMsg = data?.description || `HTTP ${res.status}`;
    console.warn('[telegram-webhook] copyMessage failed:', { fromChatId, messageId, errMsg });
    return { ok: false, error: errMsg };
  } catch (err) {
    console.error('[telegram-webhook] Error in copyMessage:', err);
    return { ok: false, error: String(err) };
  }
}

async function backupToVault(
  token: string,
  vaultId: string,
  documentFileId: string,
  caption: string,
  fromChatId?: number | string,
  messageId?: number
): Promise<{ ok: boolean; messageId?: number; usedChatId?: string | number }> {
  if (!vaultId) return { ok: false };
  const candidates = formatVaultChatId(vaultId);
  for (const targetId of candidates) {
    const sent = await sendTelegramDocument(token, targetId, documentFileId, caption);
    if (sent.ok) {
      return { ok: true, messageId: sent.messageId, usedChatId: targetId };
    }
    if (fromChatId && messageId) {
      const copied = await copyTelegramMessage(token, targetId, fromChatId, messageId, caption);
      if (copied.ok) {
        return { ok: true, messageId: copied.messageId, usedChatId: targetId };
      }
    }
  }
  return { ok: false };
}

// Universal response helper supporting both Node (res.status().json()) and Web Response (Edge/Fetch API)
function respondJson(res: any, data: any, status = 200) {
  if (res && typeof res.status === 'function') {
    return res.status(status).json(data);
  }
  return new Response(JSON.stringify(data, null, 2), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function respondOk(res?: any) {
  return respondJson(res, { ok: true });
}

export default async function handler(req: any, res?: any) {
  // Support GET for diagnostic health-check and 1-click webhook registration (?setup=1)
  if (req.method === 'GET') {
    const rawUrl = req.url || '';
    const origin = resolveWebhookOrigin(req);
    const parsedUrl = new URL(rawUrl, origin);
    const isSetupRequested =
      parsedUrl.searchParams.get('setup') === '1' ||
      parsedUrl.searchParams.get('set_webhook') === '1';

    const botToken = process.env.TELEGRAM_BOT_TOKEN;
    const vaultChannelId = String(process.env.TELEGRAM_VAULT_CHANNEL_ID || '').trim();
    const adminIds = parseAdminIds();
    const { url: supabaseUrl, serviceKey } = getSupabaseConfig();

    // One-Click Webhook Registration
    if (isSetupRequested) {
      if (!botToken) {
        return respondJson(res, {
          ok: false,
          error: 'TELEGRAM_BOT_TOKEN is not set on Vercel.',
          hint: 'Go to Vercel Settings -> Environment Variables, add TELEGRAM_BOT_TOKEN, and redeploy.',
        }, 400);
      }

      const webhookUrl = `${origin}/api/telegram`;
      const webhookSecret = process.env.TELEGRAM_WEBHOOK_SECRET;
      const setWebhookUrl = new URL(`https://api.telegram.org/bot${botToken}/setWebhook`);
      setWebhookUrl.searchParams.set('url', webhookUrl);
      setWebhookUrl.searchParams.set('allowed_updates', JSON.stringify(['message', 'callback_query']));
      if (webhookSecret) {
        setWebhookUrl.searchParams.set('secret_token', webhookSecret);
      }

      const tgRes = await fetch(setWebhookUrl.toString());
      const tgData = await tgRes.json().catch(() => null);

      // If Telegram returns 429 rate limit, check if the webhook is already set to our URL!
      let currentInfo = null;
      if (!tgData?.ok) {
        const infoRes = await fetch(`https://api.telegram.org/bot${botToken}/getWebhookInfo`);
        currentInfo = await infoRes.json().catch(() => null);
      }

      // Check if bot has admin visibility on the required channel & Vault channel
      let channelVerificationReady: boolean | null = null;
      let channelStatusNote = '';
      let vaultReady: boolean | null = null;
      let vaultNote = '';
      try {
        const meRes = await fetch(`https://api.telegram.org/bot${botToken}/getMe`);
        const meData = await meRes.json().catch(() => null);
        const botId = meData?.result?.id;
        if (meData?.ok && botId) {
          const checkRes = await checkChannelMembership(botToken, REQUIRED_CHANNEL_HANDLE, botId);
          channelVerificationReady = checkRes.status === 'joined';
          channelStatusNote =
            checkRes.status === 'joined'
              ? `Bot is verified in ${REQUIRED_CHANNEL_HANDLE} and can enforce channel join.`
              : `Add the bot as an Administrator in ${REQUIRED_CHANNEL_HANDLE} so Telegram allows getChatMember verification.`;

          if (vaultChannelId) {
            for (const chId of formatVaultChatId(vaultChannelId)) {
              const vRes = await fetch(`https://api.telegram.org/bot${botToken}/getChatMember`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ chat_id: chId, user_id: botId }),
              });
              const vData = await vRes.json().catch(() => null);
              if (vData?.ok && vData?.result) {
                const st = vData.result.status;
                vaultReady = st === 'administrator' || st === 'creator';
                vaultNote = vaultReady
                  ? `Bot is ${st} in Vault channel and can auto-deliver books.`
                  : `Bot status in Vault is '${st}'. Promote it to Administrator so copyMessage works.`;

                // Check whether Vault channel has "Restrict Saving Content" turned ON
                const cRes = await fetch(`https://api.telegram.org/bot${botToken}/getChat`, {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({ chat_id: chId }),
                }).catch(() => null);
                const cData = cRes ? await cRes.json().catch(() => null) : null;
                if (cData?.ok && cData?.result?.has_protected_content) {
                  vaultReady = false;
                  vaultNote =
                    'Vault channel has "Restrict Saving Content" (has_protected_content) enabled! Turn it OFF in Channel Settings so Telegram allows copyMessage delivery.';
                }
                break;
              }
              vaultNote = vData?.description || 'Unable to inspect Vault channel.';
            }
          }
        }
      } catch {}

      const vaultTableProbe = await supabaseRest<VaultBookRow[]>(
        'telegram_vault_books?select=id,title,format,vault_channel_id,vault_message_id&order=created_at.desc&limit=3'
      );
      const alreadyActive = currentInfo?.result?.url === webhookUrl;

      return respondJson(res, {
        ok: Boolean(tgData && tgData.ok) || alreadyActive,
        service: 'LiRead Telegram Bot Webhook Auto-Setup',
        webhookUrl,
        requiredChannel: REQUIRED_CHANNEL_HANDLE,
        channelVerificationReady,
        channelStatusNote,
        vaultReady,
        vaultNote,
        supabaseCatalogReady: vaultTableProbe.ok,
        latestVaultSamples: vaultTableProbe.ok && Array.isArray(vaultTableProbe.data)
          ? vaultTableProbe.data.map((b) => ({
              title: b.title,
              format: b.format,
              vault_message_id: b.vault_message_id,
            }))
          : [],
        supabaseNote: vaultTableProbe.ok
          ? 'Connected to telegram_vault_books catalog.'
          : vaultTableProbe.error,
        adminCount: adminIds.length,
        telegramResult: tgData,
        currentWebhookStatus: currentInfo?.result,
        statusMessage: (tgData && tgData.ok) || alreadyActive
          ? '🎉 Webhook is active and working! You can now test the bot in Telegram.'
          : 'Telegram rate limit active. Please wait 30 seconds and refresh this page.',
      });
    }

    const info = {
      ok: true,
      service: 'LiRead Telegram Bot Webhook (@lireadbooksbot)',
      requiredChannel: REQUIRED_CHANNEL_HANDLE,
      configured: Boolean(botToken),
      adminConfigured: adminIds.length > 0,
      adminCount: adminIds.length,
      vaultConfigured: Boolean(vaultChannelId),
      supabaseCatalogConfigured: Boolean(supabaseUrl && serviceKey),
      webhookSecretConfigured: Boolean(process.env.TELEGRAM_WEBHOOK_SECRET),
      setupHelper: Boolean(botToken)
        ? `Visit ${origin}/api/telegram?setup=1 to activate webhook and verify Vault + channel access`
        : 'TELEGRAM_BOT_TOKEN missing from Vercel deployment. Add it and redeploy.',
    };
    return respondJson(res, info);
  }

  // Telegram sends webhook updates via POST
  if (req.method !== 'POST') {
    return respondOk(res);
  }

  try {
    const botToken = process.env.TELEGRAM_BOT_TOKEN;
    const adminIds = parseAdminIds();
    const adminChatId = adminIds[0] || '';
    const vaultChannelId = String(process.env.TELEGRAM_VAULT_CHANNEL_ID || '').trim();
    const webhookSecret = process.env.TELEGRAM_WEBHOOK_SECRET;

    // Verify webhook secret token if configured
    if (webhookSecret) {
      const incomingSecret =
        req.headers?.['x-telegram-bot-api-secret-token'] ||
        req.headers?.['X-Telegram-Bot-Api-Secret-Token'];
      if (incomingSecret !== webhookSecret) {
        console.warn('[telegram-webhook] Unauthorized: Secret token mismatch.');
        return respondJson(res, { ok: false, error: 'Unauthorized webhook update' }, 401);
      }
    }

    if (!botToken) {
      console.warn('[telegram-webhook] Warning: TELEGRAM_BOT_TOKEN environment variable is not set.');
      return respondOk(res);
    }

    // Parse request body safely
    let update: TelegramUpdate | null = null;
    if (typeof req.body === 'object' && req.body !== null) {
      update = req.body as TelegramUpdate;
    } else if (typeof req.body === 'string') {
      try {
        update = JSON.parse(req.body) as TelegramUpdate;
      } catch {
        update = null;
      }
    } else if (typeof req.json === 'function') {
      update = (await req.json().catch(() => null)) as TelegramUpdate;
    }

    if (!update) {
      return respondOk(res);
    }

    // =========================================================================
    // CALLBACK QUERY HANDLER: "Verify & Send Request / Download / Membership"
    // =========================================================================
    if (update.callback_query) {
      const cb = update.callback_query;
      const cbData = cb.data || '';
      const userId = cb.from.id;
      const cbChatId = cb.message?.chat?.id ?? userId;
      const cbMsgId = cb.message?.message_id;
      const cbMsgText = cb.message?.text || '';

      if (cbData.startsWith('verify_join')) {
        const membership = await checkChannelMembership(botToken, REQUIRED_CHANNEL_HANDLE, userId);

        if (membership.status === 'not_joined') {
          await answerCallbackQuery(
            botToken,
            cb.id,
            `You have not joined ${REQUIRED_CHANNEL_HANDLE} yet. Please join the channel first, then tap Verify again.`,
            true
          );
          return respondOk(res);
        }

        const firstName = cb.from.first_name || '';
        const username = cb.from.username ? `@${cb.from.username}` : 'no_username';
        const channelCheckNote =
          membership.status === 'unavailable'
            ? `⚠️ Channel verification unavailable (${membership.error || 'bot needs Admin rights in ' + REQUIRED_CHANNEL_HANDLE}).`
            : undefined;

        await answerCallbackQuery(botToken, cb.id, 'Verified! Processing...');

        if (cbData.startsWith('verify_join:vault:')) {
          const vaultMsgId = Number(cbData.replace('verify_join:vault:', '').trim());
          if (vaultMsgId) {
            const vaultBook = await lookupVaultBookByMessageId(vaultMsgId);
            await deliverVaultMessageOrFallback({
              botToken,
              vaultChannelId,
              preferredVaultChannelId: vaultBook?.vault_channel_id,
              adminIds,
              chatId: cbChatId,
              messageId: vaultMsgId,
              bookTitle: vaultBook?.title,
              firstName,
              username,
              editMessageId: cbMsgId,
            });
            return respondOk(res);
          }
        }

        if (cbData === 'verify_join:req') {
          const pendingMatch = cbMsgText.match(/^➡️\s*(.+)$/m);
          const pendingTitle = pendingMatch ? pendingMatch[1].trim() : '';
          if (pendingTitle) {
            const vaultBook = await lookupVaultBookByTitle(pendingTitle);
            if (vaultBook) {
              await deliverVaultMessageOrFallback({
                botToken,
                vaultChannelId,
                preferredVaultChannelId: vaultBook.vault_channel_id,
                adminIds,
                chatId: cbChatId,
                messageId: vaultBook.vault_message_id,
                bookTitle: vaultBook.title,
                firstName,
                username,
                editMessageId: cbMsgId,
              });
              return respondOk(res);
            }

            await submitBookRequestToLibrarian({
              botToken,
              adminIds,
              chatId: cbChatId,
              bookTitle: pendingTitle,
              firstName,
              username,
              editMessageId: cbMsgId,
              channelCheckNote,
            });
            return respondOk(res);
          }
        }

        // Welcome / fallback verification
        if (cbMsgId) {
          await editTelegramMessage(botToken, cbChatId, cbMsgId, BOT_TEXTS.welcome, undefined, {
            inline_keyboard: [],
          });
        } else {
          await sendTelegramMessage(botToken, cbChatId, BOT_TEXTS.welcome);
        }
        return respondOk(res);
      }

      await answerCallbackQuery(botToken, cb.id);
      return respondOk(res);
    }

    if (!update.message || !update.message.chat) {
      return respondOk(res);
    }

    const message = update.message;
    const chatId = message.chat.id;
    const senderUserId = message.from?.id ?? chatId;
    const rawText = (message.text || message.caption || '').trim();
    const isAdmin =
      adminIds.includes(String(message.chat.id)) ||
      (message.from ? adminIds.includes(String(message.from.id)) : false);

    // =========================================================================
    // CASE A: ADMIN REPLIES TO A REQUEST NOTIFICATION WITH A DOCUMENT/PDF
    // =========================================================================
    if (isAdmin && message.reply_to_message && message.document) {
      const replyText =
        message.reply_to_message.text || message.reply_to_message.caption || '';
      const uidMatch = replyText.match(/UID:(\d+)/);
      const bookMatch = replyText.match(/📖 Book:\s*(.+)/i);
      const bookTitle = bookMatch ? bookMatch[1].trim() : 'book';

      if (uidMatch) {
        const targetUserId = uidMatch[1];
        const fileId = message.document.file_id;

        // 1. Send the file directly to the specific user who requested it
        const deliveryCaption = BOT_TEXTS.userDeliveryCaption(bookTitle);

        const delivered = await sendTelegramDocument(
          botToken,
          targetUserId,
          fileId,
          deliveryCaption
        );

        // 2. Back up to Vault Channel and index in Supabase for automatic future delivery
        if (vaultChannelId) {
          const backup = await backupToVault(
            botToken,
            vaultChannelId,
            fileId,
            BOT_TEXTS.vaultBackupCaption(bookTitle),
            message.chat.id,
            message.message_id
          );
          if (backup.ok && backup.messageId && backup.usedChatId) {
            await saveVaultBookFromBot({
              title: bookTitle,
              format: inferBookFormat(message.document.file_name, message.document.mime_type),
              fileName: message.document.file_name,
              fileSize: message.document.file_size,
              vaultChannelId: backup.usedChatId,
              vaultMessageId: backup.messageId,
              adminId: message.from?.id || message.chat.id,
            });
          }
        }

        // 3. Reply directly to Admin confirming which user and book were fulfilled
        const confirmationMessage = delivered.ok
          ? BOT_TEXTS.adminDeliverySuccess({ bookTitle, targetUserId })
          : BOT_TEXTS.adminDeliveryUserFailed({ bookTitle, targetUserId });

        await sendTelegramMessage(botToken, message.chat.id, confirmationMessage);
        return respondOk(res);
      } else {
        await sendTelegramMessage(
          botToken,
          message.chat.id,
          BOT_TEXTS.adminMissingUidInReply
        );
        return respondOk(res);
      }
    }

    // Safety: If Admin sends a document directly without replying to a request
    if (isAdmin && !message.reply_to_message && message.document) {
      const derivedTitle =
        rawText ||
        (message.document.file_name || 'Untitled Book')
          .replace(/\.[a-z0-9]{2,6}$/i, '')
          .replace(/[_-]+/g, ' ')
          .trim();

      let vaultNote = '';
      if (vaultChannelId) {
        const backup = await backupToVault(
          botToken,
          vaultChannelId,
          message.document.file_id,
          BOT_TEXTS.vaultBackupCaption(derivedTitle),
          message.chat.id,
          message.message_id
        );
        if (backup.ok && backup.messageId && backup.usedChatId) {
          await saveVaultBookFromBot({
            title: derivedTitle,
            format: inferBookFormat(message.document.file_name, message.document.mime_type),
            fileName: message.document.file_name,
            fileSize: message.document.file_size,
            vaultChannelId: backup.usedChatId,
            vaultMessageId: backup.messageId,
            adminId: message.from?.id || message.chat.id,
          });
          vaultNote = `\n\n✅ Indexed as "${derivedTitle}" (Vault #${backup.messageId}) for instant auto-delivery.`;
        }
      }
      await sendTelegramMessage(
        botToken,
        message.chat.id,
        `${BOT_TEXTS.adminUnlinkedFileReceived}${vaultNote}`
      );
      return respondOk(res);
    }

    // =========================================================================
    // CASE C: VAULT PAYLOAD (e.g., /start book_101 from @lireadofficial or /start 101)
    // =========================================================================
    const vaultMatch = rawText.match(/^\/start(?:@\w+)?\s+(?:book_|v_)?(\d+)$/i);
    if (vaultMatch) {
      const messageId = Number(vaultMatch[1]);
      const vaultBook = await lookupVaultBookByMessageId(messageId);

      if (!isAdmin) {
        const membership = await checkChannelMembership(botToken, REQUIRED_CHANNEL_HANDLE, senderUserId);
        if (membership.status === 'not_joined') {
          await sendChannelJoinPrompt(botToken, chatId, {
            kind: 'vault',
            messageId,
            bookTitle: vaultBook?.title,
          });
          return respondOk(res);
        }
      }

      const firstName = message.from?.first_name || '';
      const username = message.from?.username ? `@${message.from.username}` : 'no_username';
      await deliverVaultMessageOrFallback({
        botToken,
        vaultChannelId,
        preferredVaultChannelId: vaultBook?.vault_channel_id,
        adminIds,
        chatId,
        messageId,
        bookTitle: vaultBook?.title,
        firstName,
        username,
      });

      return respondOk(res);
    }

    // =========================================================================
    // CASE B: USER REQUESTS A BOOK (via website deep-link or by typing text)
    // =========================================================================
    let requestedBookTitle: string | null = null;
    let isStartWelcomeOnly = false;

    if (/^\/start(?:@\w+)?\s+req_/i.test(rawText)) {
      // 1. Deep link: /start req_Atomic_Habits or /start req_pdf_Meditations
      let slug = rawText.replace(/^\/start(?:@\w+)?\s+req_/i, '').trim();
      let formatTag = '';
      if (/^pdf_/i.test(slug)) {
        formatTag = ' (PDF)';
        slug = slug.replace(/^pdf_/i, '');
      } else if (/^epub_/i.test(slug)) {
        formatTag = ' (EPUB)';
        slug = slug.replace(/^epub_/i, '');
      }
      requestedBookTitle = slug.replace(/_+/g, ' ').trim() + formatTag;
    } else if (/^\/start(?:@\w+)?$/i.test(rawText) || (!isAdmin && /^\/help(?:@\w+)?$/i.test(rawText))) {
      // 2. /start or /help with no book payload
      if (!isAdmin) {
        isStartWelcomeOnly = true;
      } else {
        const adminGreeting = BOT_TEXTS.adminStatusGreeting({
          username: message.from?.username || 'admin',
          adminChatId,
          vaultChannelId,
        });
        await sendTelegramMessage(botToken, message.chat.id, adminGreeting);
        return respondOk(res);
      }
    } else if (/^\/(?:request|book)(?:@\w+)?\s+(.+)/i.test(rawText)) {
      // 3. Explicit slash request command: /request Atomic Habits (works for readers & admins)
      requestedBookTitle = rawText.replace(/^\/(?:request|book)(?:@\w+)?\s+/i, '').trim();
    } else if (!isAdmin && rawText && !rawText.startsWith('/')) {
      // 4. Normal text typed directly in chat from non-admin user
      requestedBookTitle = rawText.trim();
    } else if (isAdmin && /^\/help|^\/start/i.test(rawText)) {
      // Admin greeting / status
      const adminGreeting = BOT_TEXTS.adminStatusGreeting({
        username: message.from?.username || 'admin',
        adminChatId,
        vaultChannelId,
      });
      await sendTelegramMessage(botToken, message.chat.id, adminGreeting);
      return respondOk(res);
    }

    if (isStartWelcomeOnly) {
      const membership = await checkChannelMembership(botToken, REQUIRED_CHANNEL_HANDLE, senderUserId);
      if (membership.status === 'not_joined') {
        await sendChannelJoinPrompt(botToken, chatId, { kind: 'welcome' });
        return respondOk(res);
      }
      await sendTelegramMessage(botToken, chatId, BOT_TEXTS.welcome);
      return respondOk(res);
    }

    if (requestedBookTitle) {
      const vaultBook = await lookupVaultBookByTitle(requestedBookTitle);
      let channelCheckNote: string | undefined;

      if (!isAdmin) {
        const membership = await checkChannelMembership(botToken, REQUIRED_CHANNEL_HANDLE, senderUserId);
        if (membership.status === 'not_joined') {
          if (vaultBook) {
            await sendChannelJoinPrompt(botToken, chatId, {
              kind: 'vault',
              messageId: vaultBook.vault_message_id,
              bookTitle: vaultBook.title,
            });
          } else {
            await sendChannelJoinPrompt(botToken, chatId, {
              kind: 'req',
              bookTitle: requestedBookTitle,
            });
          }
          return respondOk(res);
        }
        if (membership.status === 'unavailable') {
          channelCheckNote = `⚠️ Channel verification unavailable (${membership.error || 'add bot as Admin in ' + REQUIRED_CHANNEL_HANDLE}).`;
        }
      }

      const firstName = message.from?.first_name || '';
      const username = message.from?.username ? `@${message.from.username}` : 'no_username';

      if (vaultBook) {
        await deliverVaultMessageOrFallback({
          botToken,
          vaultChannelId,
          preferredVaultChannelId: vaultBook.vault_channel_id,
          adminIds,
          chatId,
          messageId: vaultBook.vault_message_id,
          bookTitle: vaultBook.title,
          firstName,
          username,
        });
        return respondOk(res);
      }

      await submitBookRequestToLibrarian({
        botToken,
        adminIds,
        chatId,
        bookTitle: requestedBookTitle,
        firstName,
        username,
        channelCheckNote,
      });
      return respondOk(res);
    }
  } catch (err) {
    console.error('[telegram-webhook] Unhandled error during update processing:', err);
  }

  // Always return HTTP 200 OK so Telegram considers the update delivered
  return respondOk(res);
}
