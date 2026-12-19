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

type StatsPeriod = 'day' | 'week' | 'month' | 'year' | 'all';

interface StatsPeriodSummary {
  requests: number;
  delivered: number;
  failed: number;
  unique_users: number;
}

interface BotStatsSnapshot {
  period: StatsPeriod;
  generated_at: string;
  eventsTableReady: boolean;
  periods: Record<StatsPeriod, StatsPeriodSummary>;
  selected: {
    requests_total: number;
    requests_website: number;
    requests_chat: number;
    requests_vault_matched: number;
    requests_librarian: number;
    delivered_total: number;
    delivered_vault_request: number;
    delivered_channel_cta: number;
    delivered_admin_manual: number;
    failed_total: number;
    unique_users: number;
    gate_shown: number;
    gate_verified: number;
  };
  top_books: Array<{ title: string; count: number }>;
  vault: {
    total_books: number;
    added_in_period: number;
    added_day: number;
    added_week: number;
    added_month: number;
    added_year: number;
    channel_posts: number;
    total_size_bytes: number;
    formats: Array<{ format: string; count: number }>;
  };
}

function normalizeStatsPeriod(raw?: string | null): StatsPeriod {
  const val = (raw || '').toLowerCase().trim();
  if (val === 'week' || val === '7d') return 'week';
  if (val === 'month' || val === '30d') return 'month';
  if (val === 'year' || val === '365d') return 'year';
  if (val === 'all' || val === 'alltime' || val === 'lifetime') return 'all';
  return 'day';
}

function getStatsSinceIso(period: StatsPeriod, nowMs = Date.now()): string {
  switch (period) {
    case 'day':
      return new Date(nowMs - 24 * 60 * 60 * 1000).toISOString();
    case 'week':
      return new Date(nowMs - 7 * 24 * 60 * 60 * 1000).toISOString();
    case 'month':
      return new Date(nowMs - 30 * 24 * 60 * 60 * 1000).toISOString();
    case 'year':
      return new Date(nowMs - 365 * 24 * 60 * 60 * 1000).toISOString();
    case 'all':
      return '1970-01-01T00:00:00.000Z';
  }
}

function formatBytesCompact(bytes?: number): string {
  if (!bytes || !Number.isFinite(bytes) || bytes <= 0) return '0 MB';
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

function formatInt(n: number): string {
  return Number.isFinite(n) ? Math.round(n).toLocaleString('en-US') : '0';
}

async function supabaseRpc<T = any>(
  fnName: string,
  params: Record<string, any>
): Promise<{ ok: boolean; data: T | null; status?: number; error?: string }> {
  const { url, serviceKey } = getSupabaseConfig();
  if (!url || !serviceKey) {
    return { ok: false, data: null, error: 'Supabase service credentials not configured' };
  }
  try {
    const res = await fetch(`${url}/rest/v1/rpc/${fnName}`, {
      method: 'POST',
      headers: buildSupabaseHeaders(serviceKey),
      body: JSON.stringify(params),
    });
    const text = await res.text();
    let parsed: any = null;
    try {
      parsed = text ? JSON.parse(text) : null;
    } catch {
      parsed = null;
    }
    if (!res.ok) {
      return {
        ok: false,
        data: null,
        status: res.status,
        error: parsed?.message || text || `HTTP ${res.status}`,
      };
    }
    return { ok: true, data: parsed as T, status: res.status };
  } catch (err) {
    return { ok: false, data: null, error: String(err) };
  }
}

async function supabaseCountExact(
  path: string
): Promise<{ ok: boolean; count: number; status?: number; missingTable?: boolean }> {
  const { url, serviceKey } = getSupabaseConfig();
  if (!url || !serviceKey) return { ok: false, count: 0 };
  try {
    const res = await fetch(`${url}/rest/v1/${path}`, {
      method: 'HEAD',
      headers: buildSupabaseHeaders(serviceKey, 'count=exact'),
    });
    if (!res.ok) {
      const missingTable = res.status === 404;
      return { ok: false, count: 0, status: res.status, missingTable };
    }
    const contentRange = res.headers.get('content-range') || '';
    const slashIdx = contentRange.lastIndexOf('/');
    if (slashIdx !== -1) {
      const total = Number(contentRange.slice(slashIdx + 1));
      if (Number.isFinite(total)) {
        return { ok: true, count: total, status: res.status };
      }
    }
    return { ok: true, count: 0, status: res.status };
  } catch {
    return { ok: false, count: 0 };
  }
}

async function logBotEvent(params: {
  botKind?: 'delivery' | 'assistant';
  eventType:
    | 'book_request'
    | 'book_delivered'
    | 'delivery_failed'
    | 'channel_gate_shown'
    | 'channel_verified'
    | 'book_published';
  source?: string;
  telegramUserId: string | number;
  telegramUsername?: string;
  telegramFirstName?: string;
  bookTitle?: string | null;
  bookFormat?: string | null;
  vaultMessageId?: number | null;
  deliveryMode?: 'vault_auto' | 'admin_manual' | 'librarian_queue' | null;
  metadata?: Record<string, any>;
}): Promise<void> {
  try {
    const cleanUsername =
      params.telegramUsername && params.telegramUsername !== 'no_username'
        ? params.telegramUsername.replace(/^@/, '')
        : null;
    const cleanTitle = params.bookTitle ? stripFormatSuffix(params.bookTitle).trim() : null;
    await supabaseRest('telegram_bot_events', {
      method: 'POST',
      prefer: 'return=minimal',
      body: {
        bot_kind: params.botKind || 'delivery',
        event_type: params.eventType,
        source: params.source || null,
        telegram_user_id: String(params.telegramUserId),
        telegram_username: cleanUsername,
        telegram_first_name: params.telegramFirstName || null,
        book_title: cleanTitle || null,
        book_title_normalized: cleanTitle ? normalizeBookTitle(cleanTitle) : null,
        book_format: params.bookFormat ? params.bookFormat.toUpperCase() : null,
        vault_message_id: params.vaultMessageId ?? null,
        delivery_mode: params.deliveryMode || null,
        metadata: params.metadata || {},
      },
    });
  } catch (err) {
    console.warn('[telegram-webhook] Non-fatal logBotEvent failure:', err);
  }
}

async function fetchAllVaultCatalogForStats(sinceIso: string, nowMs: number) {
  const { url, serviceKey } = getSupabaseConfig();
  const dayIso = getStatsSinceIso('day', nowMs);
  const weekIso = getStatsSinceIso('week', nowMs);
  const monthIso = getStatsSinceIso('month', nowMs);
  const yearIso = getStatsSinceIso('year', nowMs);

  const emptyVault = {
    total_books: 0,
    added_in_period: 0,
    added_day: 0,
    added_week: 0,
    added_month: 0,
    added_year: 0,
    channel_posts: 0,
    total_size_bytes: 0,
    formats: [] as Array<{ format: string; count: number }>,
  };

  if (!url || !serviceKey) return emptyVault;

  const rows: Array<{
    format?: string | null;
    file_size?: number | null;
    channel_post_message_id?: number | null;
    created_at?: string | null;
  }> = [];

  for (let offset = 0; offset < 5000; offset += 1000) {
    const res = await fetch(
      `${url}/rest/v1/telegram_vault_books?select=format,file_size,channel_post_message_id,created_at&order=created_at.desc&limit=1000&offset=${offset}`,
      { headers: buildSupabaseHeaders(serviceKey) }
    );
    if (!res.ok) break;
    const chunk = (await res.json().catch(() => null)) as typeof rows | null;
    if (!Array.isArray(chunk) || chunk.length === 0) break;
    rows.push(...chunk);
    if (chunk.length < 1000) break;
  }

  const formatMap = new Map<string, number>();
  let totalSize = 0;
  let channelPosts = 0;
  let addedInPeriod = 0;
  let addedDay = 0;
  let addedWeek = 0;
  let addedMonth = 0;
  let addedYear = 0;

  for (const r of rows) {
    const fmt = (r.format || 'FILE').toUpperCase().trim() || 'FILE';
    formatMap.set(fmt, (formatMap.get(fmt) || 0) + 1);
    if (typeof r.file_size === 'number' && Number.isFinite(r.file_size)) {
      totalSize += r.file_size;
    }
    if (r.channel_post_message_id != null) channelPosts++;
    const ts = r.created_at || '';
    if (ts >= sinceIso) addedInPeriod++;
    if (ts >= dayIso) addedDay++;
    if (ts >= weekIso) addedWeek++;
    if (ts >= monthIso) addedMonth++;
    if (ts >= yearIso) addedYear++;
  }

  const formats = Array.from(formatMap.entries())
    .map(([format, count]) => ({ format, count }))
    .sort((a, b) => b.count - a.count || a.format.localeCompare(b.format))
    .slice(0, 6);

  return {
    total_books: rows.length,
    added_in_period: addedInPeriod,
    added_day: addedDay,
    added_week: addedWeek,
    added_month: addedMonth,
    added_year: addedYear,
    channel_posts: channelPosts,
    total_size_bytes: totalSize,
    formats,
  };
}

async function fetchBotStats(period: StatsPeriod): Promise<BotStatsSnapshot> {
  const rpcRes = await supabaseRpc<any>('get_telegram_bot_stats', { p_period: period });
  if (rpcRes.ok && rpcRes.data && rpcRes.data.periods && rpcRes.data.selected && rpcRes.data.vault) {
    return {
      period,
      generated_at: rpcRes.data.generated_at || new Date().toISOString(),
      eventsTableReady: true,
      periods: rpcRes.data.periods,
      selected: rpcRes.data.selected,
      top_books: Array.isArray(rpcRes.data.top_books) ? rpcRes.data.top_books : [],
      vault: rpcRes.data.vault,
    };
  }

  // Fallback to direct REST queries (works even if RPC wasn't run yet, or if only vault table exists)
  const nowMs = Date.now();
  const sinceIso = getStatsSinceIso(period, nowMs);
  const probe = await supabaseCountExact('telegram_bot_events?select=id');
  const vault = await fetchAllVaultCatalogForStats(sinceIso, nowMs);

  const emptyPeriodSummary = (): StatsPeriodSummary => ({
    requests: 0,
    delivered: 0,
    failed: 0,
    unique_users: 0,
  });

  if (!probe.ok) {
    return {
      period,
      generated_at: new Date(nowMs).toISOString(),
      eventsTableReady: false,
      periods: {
        day: emptyPeriodSummary(),
        week: emptyPeriodSummary(),
        month: emptyPeriodSummary(),
        year: emptyPeriodSummary(),
        all: emptyPeriodSummary(),
      },
      selected: {
        requests_total: 0,
        requests_website: 0,
        requests_chat: 0,
        requests_vault_matched: 0,
        requests_librarian: 0,
        delivered_total: 0,
        delivered_vault_request: 0,
        delivered_channel_cta: 0,
        delivered_admin_manual: 0,
        failed_total: 0,
        unique_users: 0,
        gate_shown: 0,
        gate_verified: 0,
      },
      top_books: [],
      vault,
    };
  }

  const allPeriods: StatsPeriod[] = ['day', 'week', 'month', 'year', 'all'];
  const periodsResult: Record<StatsPeriod, StatsPeriodSummary> = {
    day: emptyPeriodSummary(),
    week: emptyPeriodSummary(),
    month: emptyPeriodSummary(),
    year: emptyPeriodSummary(),
    all: emptyPeriodSummary(),
  };

  await Promise.all(
    allPeriods.map(async (p) => {
      const pFilter = p === 'all' ? '' : `&created_at=gte.${encodeURIComponent(getStatsSinceIso(p, nowMs))}`;
      const [reqC, delC, failC] = await Promise.all([
        supabaseCountExact(`telegram_bot_events?select=id&event_type=eq.book_request${pFilter}`),
        supabaseCountExact(`telegram_bot_events?select=id&event_type=eq.book_delivered${pFilter}`),
        supabaseCountExact(`telegram_bot_events?select=id&event_type=eq.delivery_failed${pFilter}`),
      ]);
      periodsResult[p] = {
        requests: reqC.count,
        delivered: delC.count,
        failed: failC.count,
        unique_users: 0,
      };
    })
  );

  // Pull up to 3,000 events for selected window breakdown, unique readers & top books
  const { url, serviceKey } = getSupabaseConfig();
  const events: Array<{
    event_type: string;
    source?: string | null;
    telegram_user_id: string;
    book_title?: string | null;
    book_title_normalized?: string | null;
    delivery_mode?: string | null;
  }> = [];

  if (url && serviceKey) {
    const pFilter = period === 'all' ? '' : `&created_at=gte.${encodeURIComponent(sinceIso)}`;
    for (let offset = 0; offset < 3000; offset += 1000) {
      const r = await fetch(
        `${url}/rest/v1/telegram_bot_events?select=event_type,source,telegram_user_id,book_title,book_title_normalized,delivery_mode${pFilter}&order=created_at.desc&limit=1000&offset=${offset}`,
        { headers: buildSupabaseHeaders(serviceKey) }
      );
      if (!r.ok) break;
      const chunk = (await r.json().catch(() => null)) as typeof events | null;
      if (!Array.isArray(chunk) || chunk.length === 0) break;
      events.push(...chunk);
      if (chunk.length < 1000) break;
    }
  }

  let requestsWebsite = 0;
  let requestsChat = 0;
  let requestsVaultMatched = 0;
  let requestsLibrarian = 0;
  let deliveredVaultRequest = 0;
  let deliveredChannelCta = 0;
  let deliveredAdminManual = 0;
  let gateShown = 0;
  let gateVerified = 0;
  const uniqueReaders = new Set<string>();
  const bookCounts = new Map<string, { title: string; count: number }>();

  for (const ev of events) {
    if (
      ev.event_type === 'book_request' ||
      ev.event_type === 'book_delivered' ||
      ev.event_type === 'channel_gate_shown' ||
      ev.event_type === 'channel_verified'
    ) {
      uniqueReaders.add(ev.telegram_user_id);
    }

    if (ev.event_type === 'book_request') {
      if (ev.source === 'website_deeplink') requestsWebsite++;
      else requestsChat++;

      if (ev.delivery_mode === 'vault_auto') requestsVaultMatched++;
      else if (ev.delivery_mode === 'librarian_queue') requestsLibrarian++;
    } else if (ev.event_type === 'book_delivered') {
      if (ev.delivery_mode === 'admin_manual') {
        deliveredAdminManual++;
      } else if (ev.source === 'request_vault_match') {
        deliveredVaultRequest++;
      } else {
        deliveredChannelCta++;
      }
    } else if (ev.event_type === 'channel_gate_shown') {
      gateShown++;
    } else if (ev.event_type === 'channel_verified') {
      gateVerified++;
    }

    if (
      ev.book_title &&
      ev.book_title.trim() &&
      (ev.event_type === 'book_request' ||
        (ev.event_type === 'book_delivered' &&
          (ev.source === 'channel_cta' || ev.source === 'verify_join_vault')))
    ) {
      const key = (ev.book_title_normalized || ev.book_title).toLowerCase().trim();
      const prev = bookCounts.get(key);
      bookCounts.set(key, {
        title: prev?.title || ev.book_title.trim(),
        count: (prev?.count || 0) + 1,
      });
    }
  }

  // Also get all-time unique reader estimate from recent sample if needed
  const topBooks = Array.from(bookCounts.values())
    .sort((a, b) => b.count - a.count)
    .slice(0, 5);

  const selectedPeriodCounts = periodsResult[period];
  selectedPeriodCounts.unique_users = uniqueReaders.size;

  return {
    period,
    generated_at: new Date(nowMs).toISOString(),
    eventsTableReady: true,
    periods: periodsResult,
    selected: {
      requests_total: selectedPeriodCounts.requests,
      requests_website: requestsWebsite,
      requests_chat: requestsChat,
      requests_vault_matched: requestsVaultMatched,
      requests_librarian: requestsLibrarian,
      delivered_total: selectedPeriodCounts.delivered,
      delivered_vault_request: deliveredVaultRequest,
      delivered_channel_cta: deliveredChannelCta,
      delivered_admin_manual: deliveredAdminManual,
      failed_total: selectedPeriodCounts.failed,
      unique_users: uniqueReaders.size,
      gate_shown: gateShown,
      gate_verified: gateVerified,
    },
    top_books: topBooks,
    vault,
  };
}

function getStatsPeriodLabel(period: StatsPeriod): string {
  switch (period) {
    case 'day':
      return 'Day (Last 24 Hours)';
    case 'week':
      return 'Week (Last 7 Days)';
    case 'month':
      return 'Month (Last 30 Days)';
    case 'year':
      return 'Year (Last 365 Days)';
    case 'all':
      return 'All Time';
  }
}

function formatBotStatsHtml(stats: BotStatsSnapshot): string {
  const { selected, periods, top_books, vault } = stats;
  const periodShortMap: Record<StatsPeriod, string> = {
    day: 'Day',
    week: 'Week',
    month: 'Month',
    year: 'Year',
    all: 'All Time',
  };
  const activeTag = periodShortMap[stats.period];

  const requestFulfilled = selected.delivered_vault_request + selected.delivered_admin_manual;
  const fulfillmentRate =
    selected.requests_total > 0
      ? `${Math.min(100, Math.round((requestFulfilled / selected.requests_total) * 100))}%`
      : '—';

  const gateRate =
    selected.gate_shown > 0
      ? `${Math.min(100, Math.round((selected.gate_verified / selected.gate_shown) * 100))}%`
      : '—';

  const topBooksSection =
    top_books.length > 0
      ? top_books
          .map((b, i) => `  ${i + 1}. ${escapeHtml(b.title)} <i>(${formatInt(b.count)})</i>`)
          .join('\n')
      : `  <i>No book activity recorded in this window yet.</i>`;

  const formatBreakdown =
    vault.formats.length > 0
      ? vault.formats.map((f) => `${escapeHtml(f.format)} <code>${formatInt(f.count)}</code>`).join(' · ')
      : '<i>No files archived yet</i>';

  const utcTime = stats.generated_at.slice(11, 19);

  const showAllTimeReaders =
    stats.period !== 'all' &&
    periods.all.unique_users > 0 &&
    periods.all.unique_users >= selected.unique_users;
  const readersLine = showAllTimeReaders
    ? `• <b>Unique Active Readers:</b> <code>${formatInt(selected.unique_users)}</code> (<code>${formatInt(periods.all.unique_users)}</code> all-time)`
    : `• <b>Unique Active Readers:</b> <code>${formatInt(selected.unique_users)}</code>`;

  const telemetryNotice = stats.eventsTableReady
    ? ''
    : `\n\n⚠️ <i>Run <code>supabase/add_telegram_bot_events_table.sql</code> in Supabase SQL Editor to enable live request &amp; delivery tracking.</i>`;

  return (
    `📊 <b>LiRead Bot Statistics</b>\n` +
    `🗓️ Active Window: <b>${escapeHtml(getStatsPeriodLabel(stats.period))}</b>\n\n` +
    `<b>━━━ 📩 Requests &amp; Deliveries (${escapeHtml(activeTag)}) ━━━</b>\n` +
    `• <b>Requests Made:</b> <code>${formatInt(selected.requests_total)}</code>\n` +
    `  ↳ Website links: <code>${formatInt(selected.requests_website)}</code> · Bot chat: <code>${formatInt(selected.requests_chat)}</code>\n` +
    `  ↳ Vault instant hits: <code>${formatInt(selected.requests_vault_matched)}</code> · Sent to Librarian: <code>${formatInt(selected.requests_librarian)}</code>\n` +
    `• <b>Books Delivered:</b> <code>${formatInt(selected.delivered_total)}</code>\n` +
    `  ↳ ⚡ Vault Request Auto: <code>${formatInt(selected.delivered_vault_request)}</code>\n` +
    `  ↳ 📢 Channel CTA Downloads: <code>${formatInt(selected.delivered_channel_cta)}</code>\n` +
    `  ↳ 👩‍💼 Admin Manual Replies: <code>${formatInt(selected.delivered_admin_manual)}</code>\n` +
    `• <b>Request Fulfillment Rate:</b> <code>${fulfillmentRate}</code> · <b>Failed:</b> <code>${formatInt(selected.failed_total)}</code>\n\n` +
    `<blockquote><b>📅 Timeframe Comparison (Requests · Delivered)</b>\n` +
    `• <b>Day (24h):</b> <code>${formatInt(periods.day.requests)}</code> reqs · <code>${formatInt(periods.day.delivered)}</code> delivered\n` +
    `• <b>Week (7d):</b> <code>${formatInt(periods.week.requests)}</code> reqs · <code>${formatInt(periods.week.delivered)}</code> delivered\n` +
    `• <b>Month (30d):</b> <code>${formatInt(periods.month.requests)}</code> reqs · <code>${formatInt(periods.month.delivered)}</code> delivered\n` +
    `• <b>Year (365d):</b> <code>${formatInt(periods.year.requests)}</code> reqs · <code>${formatInt(periods.year.delivered)}</code> delivered</blockquote>\n\n` +
    `<b>━━━ 👥 Readers &amp; Top Books (${escapeHtml(activeTag)}) ━━━</b>\n` +
    `${readersLine}\n` +
    `• <b>Channel Gate (${escapeHtml(REQUIRED_CHANNEL_HANDLE)}):</b> <code>${formatInt(selected.gate_shown)}</code> shown · <code>${formatInt(selected.gate_verified)}</code> verified (<code>${gateRate}</code>)\n` +
    `• <b>Top Books (${escapeHtml(activeTag)}):</b>\n${topBooksSection}\n\n` +
    `<b>━━━ 📦 Vault Library &amp; Channel ━━━</b>\n` +
    `• <b>Archived Books:</b> <code>${formatInt(vault.total_books)}</code> total (<code>+${formatInt(vault.added_in_period)}</code> in ${escapeHtml(activeTag)})\n` +
    `• <b>Channel Posts:</b> <code>${formatInt(vault.channel_posts)}</code> published to ${escapeHtml(REQUIRED_CHANNEL_HANDLE)}\n` +
    `• <b>Formats:</b> ${formatBreakdown}\n` +
    `• <b>Archive Storage:</b> <code>${escapeHtml(formatBytesCompact(vault.total_size_bytes))}</code>` +
    telemetryNotice +
    `\n\n🕒 <i>Updated ${utcTime} UTC</i>`
  );
}

function buildDeliveryBotStatsKeyboard(activePeriod: StatsPeriod): Record<string, any> {
  const btn = (p: StatsPeriod, label: string) => ({
    text: activePeriod === p ? `• ${label} •` : label,
    callback_data: `admin:stats:${p}`,
  });
  return {
    inline_keyboard: [
      [btn('day', 'Day'), btn('week', 'Week'), btn('month', 'Month'), btn('year', 'Year')],
      [
        btn('all', 'All Time'),
        { text: '🔄 Refresh', callback_data: `admin:stats:${activePeriod}` },
      ],
      [{ text: '🏠 Bot Status', callback_data: 'admin:home' }],
    ],
  };
}

async function sendOrEditAdminStats(
  botToken: string,
  chatId: number | string,
  period: StatsPeriod,
  editMessageId?: number
): Promise<'ok' | 'not_modified' | 'failed'> {
  const stats = await fetchBotStats(period);
  const text = formatBotStatsHtml(stats);
  const keyboard = buildDeliveryBotStatsKeyboard(period);

  if (editMessageId) {
    const edited = await editTelegramMessageDetailed(
      botToken,
      chatId,
      editMessageId,
      text,
      'HTML',
      keyboard
    );
    if (edited.ok) return 'ok';
    if (edited.notModified) return 'not_modified';
  }

  const sent = await sendTelegramMessage(botToken, chatId, text, 'HTML', keyboard);
  return sent ? 'ok' : 'failed';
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

async function editTelegramMessageDetailed(
  token: string,
  chatId: number | string,
  messageId: number,
  text: string,
  parseMode?: string,
  replyMarkup?: Record<string, any>
): Promise<{ ok: boolean; notModified?: boolean }> {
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
    if (data && data.ok) return { ok: true };
    if (data && /message is not modified/i.test(String(data.description || ''))) {
      return { ok: false, notModified: true };
    }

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
      if (retryData && retryData.ok) return { ok: true };
      if (retryData && /message is not modified/i.test(String(retryData.description || ''))) {
        return { ok: false, notModified: true };
      }
      return { ok: false };
    }
    return { ok: false };
  } catch (err) {
    console.error('[telegram-webhook] Error in editMessageText:', err);
    return { ok: false };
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
  const res = await editTelegramMessageDetailed(
    token,
    chatId,
    messageId,
    text,
    parseMode,
    replyMarkup
  );
  return res.ok;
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
  requestSource,
  bookFormat,
  skipEventLog,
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
  requestSource?: string;
  bookFormat?: string | null;
  skipEventLog?: boolean;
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

  if (!skipEventLog) {
    await logBotEvent({
      botKind: 'delivery',
      eventType: 'book_request',
      source: requestSource || 'direct_chat',
      telegramUserId: String(chatId),
      telegramUsername: username,
      telegramFirstName: firstName,
      bookTitle,
      bookFormat: bookFormat ?? extractFormatPreference(bookTitle),
      deliveryMode: 'librarian_queue',
    });
  }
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
  deliverySource,
  bookFormat,
  skipFallbackRequestLog,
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
  deliverySource?: 'channel_cta' | 'verify_join_vault' | 'request_vault_match';
  bookFormat?: string | null;
  skipFallbackRequestLog?: boolean;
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

  const resolvedTitle = bookTitle || `Catalog ID #${messageId}`;
  const resolvedFormat = bookFormat ?? (bookTitle ? extractFormatPreference(bookTitle) : null);
  const effectiveSource = deliverySource || 'channel_cta';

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
    await logBotEvent({
      botKind: 'delivery',
      eventType: 'book_delivered',
      source: effectiveSource,
      telegramUserId: String(chatId),
      telegramUsername: username,
      telegramFirstName: firstName,
      bookTitle: resolvedTitle,
      bookFormat: resolvedFormat,
      vaultMessageId: messageId,
      deliveryMode: 'vault_auto',
    });
    return;
  }

  await logBotEvent({
    botKind: 'delivery',
    eventType: 'delivery_failed',
    source: effectiveSource,
    telegramUserId: String(chatId),
    telegramUsername: username,
    telegramFirstName: firstName,
    bookTitle: resolvedTitle,
    bookFormat: resolvedFormat,
    vaultMessageId: messageId,
    deliveryMode: 'vault_auto',
    metadata: { error: lastCopyError },
  });

  const vaultDiagnosticNote = lastCopyError
    ? `⚠️ Vault Auto-Delivery Diagnostic:\nBook matched Vault #${messageId}, but Telegram copyMessage failed: "${lastCopyError}".\nCheck: 1) Disable "Restrict Saving Content" in your Vault channel if protected, 2) Ensure @lireadbooksbot is Admin in that channel.`
    : undefined;

  await submitBookRequestToLibrarian({
    botToken,
    adminIds,
    chatId,
    bookTitle: resolvedTitle,
    firstName,
    username,
    editMessageId,
    vaultDiagnosticNote,
    requestSource: effectiveSource,
    bookFormat: resolvedFormat,
    skipEventLog: skipFallbackRequestLog,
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
      const eventsProbe = await supabaseCountExact('telegram_bot_events?select=id');
      const statsRpcProbe = await supabaseRpc('get_telegram_bot_stats', { p_period: 'day' });

      // Register scoped /stats command for admin chats and clean default commands for users
      await fetch(`https://api.telegram.org/bot${botToken}/setMyCommands`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          commands: [
            { command: 'start', description: 'Welcome & quick start guide' },
            { command: 'request', description: 'Request any book by title' },
            { command: 'help', description: 'How to request or download books' },
          ],
        }),
      }).catch(() => {});

      for (const adminId of adminIds) {
        const numericId = Number(adminId);
        if (!Number.isFinite(numericId)) continue;
        await fetch(`https://api.telegram.org/bot${botToken}/setMyCommands`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            scope: { type: 'chat', chat_id: numericId },
            commands: [
              { command: 'start', description: 'Open Admin Bot Status & Stats button' },
              { command: 'stats', description: 'View Day/Week/Month/Year bot stats' },
              { command: 'request', description: 'Test requesting a book' },
              { command: 'help', description: 'Admin bot help & configuration' },
            ],
          }),
        }).catch(() => {});
      }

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
        eventsTrackingReady: eventsProbe.ok,
        statsRpcReady: statsRpcProbe.ok,
        statsNote:
          eventsProbe.ok && statsRpcProbe.ok
            ? 'Live request & delivery analytics enabled (telegram_bot_events + get_telegram_bot_stats).'
            : 'Run supabase/add_telegram_bot_events_table.sql in Supabase SQL Editor to enable full request & delivery tracking.',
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
    // CALLBACK QUERY HANDLER: Admin Stats + Channel Verification
    // =========================================================================
    if (update.callback_query) {
      const cb = update.callback_query;
      const cbData = cb.data || '';
      const userId = cb.from.id;
      const cbChatId = cb.message?.chat?.id ?? userId;
      const cbMsgId = cb.message?.message_id;
      const cbMsgText = cb.message?.text || '';
      const isAdminCb =
        adminIds.includes(String(cbChatId)) || adminIds.includes(String(userId));

      if (cbData.startsWith('admin:stats:')) {
        if (!isAdminCb) {
          await answerCallbackQuery(botToken, cb.id, '🔒 Admin only.', true);
          return respondOk(res);
        }
        const period = normalizeStatsPeriod(cbData.slice('admin:stats:'.length));
        const status = await sendOrEditAdminStats(botToken, cbChatId, period, cbMsgId);
        await answerCallbackQuery(
          botToken,
          cb.id,
          status === 'not_modified'
            ? 'Already up to date ✓'
            : `Showing ${getStatsPeriodLabel(period)}`
        );
        return respondOk(res);
      }

      if (cbData === 'admin:home') {
        if (!isAdminCb) {
          await answerCallbackQuery(botToken, cb.id, '🔒 Admin only.', true);
          return respondOk(res);
        }
        await answerCallbackQuery(botToken, cb.id);
        const adminGreeting = BOT_TEXTS.adminStatusGreeting({
          username: cb.from.username || 'admin',
          adminChatId: adminIds[0] || String(userId),
          vaultChannelId,
        });
        const homeMarkup = {
          inline_keyboard: [[{ text: '📊 Stats', callback_data: 'admin:stats:day' }]],
        };
        if (cbMsgId) {
          const edited = await editTelegramMessage(
            botToken,
            cbChatId,
            cbMsgId,
            adminGreeting,
            undefined,
            homeMarkup
          );
          if (!edited) {
            await sendTelegramMessage(botToken, cbChatId, adminGreeting, undefined, homeMarkup);
          }
        } else {
          await sendTelegramMessage(botToken, cbChatId, adminGreeting, undefined, homeMarkup);
        }
        return respondOk(res);
      }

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

        await logBotEvent({
          botKind: 'delivery',
          eventType: 'channel_verified',
          source: cbData,
          telegramUserId: userId,
          telegramUsername: username,
          telegramFirstName: firstName,
        });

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
              deliverySource: 'verify_join_vault',
              bookFormat: vaultBook?.format,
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
              await logBotEvent({
                botKind: 'delivery',
                eventType: 'book_request',
                source: 'verified_request',
                telegramUserId: cbChatId,
                telegramUsername: username,
                telegramFirstName: firstName,
                bookTitle: vaultBook.title,
                bookFormat: vaultBook.format || extractFormatPreference(pendingTitle),
                vaultMessageId: vaultBook.vault_message_id,
                deliveryMode: 'vault_auto',
              });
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
                deliverySource: 'request_vault_match',
                bookFormat: vaultBook.format,
                skipFallbackRequestLog: true,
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
              requestSource: 'verified_request',
              bookFormat: extractFormatPreference(pendingTitle),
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
        const docFormat = inferBookFormat(message.document.file_name, message.document.mime_type);

        const delivered = await sendTelegramDocument(
          botToken,
          targetUserId,
          fileId,
          deliveryCaption
        );

        // 2. Back up to Vault Channel and index in Supabase for automatic future delivery
        let backupMessageId: number | null = null;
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
            backupMessageId = backup.messageId;
            await saveVaultBookFromBot({
              title: bookTitle,
              format: docFormat,
              fileName: message.document.file_name,
              fileSize: message.document.file_size,
              vaultChannelId: backup.usedChatId,
              vaultMessageId: backup.messageId,
              adminId: message.from?.id || message.chat.id,
            });
            await logBotEvent({
              botKind: 'delivery',
              eventType: 'book_published',
              source: 'admin_reply_backup',
              telegramUserId: senderUserId,
              telegramUsername: message.from?.username,
              telegramFirstName: message.from?.first_name,
              bookTitle,
              bookFormat: docFormat,
              vaultMessageId: backup.messageId,
              metadata: { file_size: message.document.file_size },
            });
          }
        }

        await logBotEvent({
          botKind: 'delivery',
          eventType: delivered.ok ? 'book_delivered' : 'delivery_failed',
          source: 'admin_reply',
          telegramUserId: targetUserId,
          bookTitle,
          bookFormat: docFormat,
          vaultMessageId: backupMessageId,
          deliveryMode: 'admin_manual',
          metadata: { fulfilled_by_admin: String(senderUserId) },
        });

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
          const docFormat = inferBookFormat(message.document.file_name, message.document.mime_type);
          await saveVaultBookFromBot({
            title: derivedTitle,
            format: docFormat,
            fileName: message.document.file_name,
            fileSize: message.document.file_size,
            vaultChannelId: backup.usedChatId,
            vaultMessageId: backup.messageId,
            adminId: message.from?.id || message.chat.id,
          });
          await logBotEvent({
            botKind: 'delivery',
            eventType: 'book_published',
            source: 'admin_direct_upload',
            telegramUserId: senderUserId,
            telegramUsername: message.from?.username,
            telegramFirstName: message.from?.first_name,
            bookTitle: derivedTitle,
            bookFormat: docFormat,
            vaultMessageId: backup.messageId,
            metadata: { file_size: message.document.file_size },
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
    // ADMIN COMMAND: /stats [day|week|month|year|all]
    // =========================================================================
    const statsCmdMatch = rawText.match(/^\/stats(?:@\w+)?(?:\s+(day|week|month|year|all|24h|7d|30d|365d|alltime|lifetime))?$/i);
    if (statsCmdMatch) {
      if (!isAdmin) {
        await sendTelegramMessage(
          botToken,
          chatId,
          '🔒 Statistics are only available to LiRead admins.'
        );
        return respondOk(res);
      }
      const period = normalizeStatsPeriod(statsCmdMatch[1]);
      await sendOrEditAdminStats(botToken, chatId, period);
      return respondOk(res);
    }

    // =========================================================================
    // CASE C: VAULT PAYLOAD (e.g., /start book_101 from @lireadofficial or /start 101)
    // =========================================================================
    const vaultMatch = rawText.match(/^\/start(?:@\w+)?\s+(?:book_|v_)?(\d+)$/i);
    if (vaultMatch) {
      const messageId = Number(vaultMatch[1]);
      const vaultBook = await lookupVaultBookByMessageId(messageId);
      const firstName = message.from?.first_name || '';
      const username = message.from?.username ? `@${message.from.username}` : 'no_username';

      if (!isAdmin) {
        const membership = await checkChannelMembership(botToken, REQUIRED_CHANNEL_HANDLE, senderUserId);
        if (membership.status === 'not_joined') {
          await logBotEvent({
            botKind: 'delivery',
            eventType: 'channel_gate_shown',
            source: 'channel_cta',
            telegramUserId: senderUserId,
            telegramUsername: username,
            telegramFirstName: firstName,
            bookTitle: vaultBook?.title || `Catalog ID #${messageId}`,
            bookFormat: vaultBook?.format,
            vaultMessageId: messageId,
          });
          await sendChannelJoinPrompt(botToken, chatId, {
            kind: 'vault',
            messageId,
            bookTitle: vaultBook?.title,
          });
          return respondOk(res);
        }
      }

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
        deliverySource: 'channel_cta',
        bookFormat: vaultBook?.format,
      });

      return respondOk(res);
    }

    // =========================================================================
    // CASE B: USER REQUESTS A BOOK (via website deep-link or by typing text)
    // =========================================================================
    let requestedBookTitle: string | null = null;
    let requestSource: 'website_deeplink' | 'slash_command' | 'direct_chat' = 'direct_chat';
    let isStartWelcomeOnly = false;

    if (/^\/start(?:@\w+)?\s+req_/i.test(rawText)) {
      // 1. Deep link: /start req_Atomic_Habits or /start req_pdf_Meditations
      requestSource = 'website_deeplink';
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
    } else if (/^\/(?:start|menu|help)(?:@\w+)?$/i.test(rawText)) {
      // 2. /start, /menu, or /help with no payload
      if (!isAdmin) {
        isStartWelcomeOnly = true;
      } else {
        const adminGreeting = BOT_TEXTS.adminStatusGreeting({
          username: message.from?.username || 'admin',
          adminChatId,
          vaultChannelId,
        });
        await sendTelegramMessage(botToken, message.chat.id, adminGreeting, undefined, {
          inline_keyboard: [[{ text: '📊 Stats', callback_data: 'admin:stats:day' }]],
        });
        return respondOk(res);
      }
    } else if (/^\/(?:request|book)(?:@\w+)?\s+(.+)/i.test(rawText)) {
      // 3. Explicit slash request command: /request Atomic Habits (works for readers & admins)
      requestSource = 'slash_command';
      requestedBookTitle = rawText.replace(/^\/(?:request|book)(?:@\w+)?\s+/i, '').trim();
    } else if (!isAdmin && rawText && !rawText.startsWith('/')) {
      // 4. Normal text typed directly in chat from non-admin user
      requestSource = 'direct_chat';
      requestedBookTitle = rawText.trim();
    } else if (isAdmin && /^\/(?:help|start|menu)/i.test(rawText)) {
      // Admin greeting / status fallback
      const adminGreeting = BOT_TEXTS.adminStatusGreeting({
        username: message.from?.username || 'admin',
        adminChatId,
        vaultChannelId,
      });
      await sendTelegramMessage(botToken, message.chat.id, adminGreeting, undefined, {
        inline_keyboard: [[{ text: '📊 Stats', callback_data: 'admin:stats:day' }]],
      });
      return respondOk(res);
    }

    if (isStartWelcomeOnly) {
      const firstName = message.from?.first_name || '';
      const username = message.from?.username ? `@${message.from.username}` : 'no_username';
      const membership = await checkChannelMembership(botToken, REQUIRED_CHANNEL_HANDLE, senderUserId);
      if (membership.status === 'not_joined') {
        await logBotEvent({
          botKind: 'delivery',
          eventType: 'channel_gate_shown',
          source: 'welcome',
          telegramUserId: senderUserId,
          telegramUsername: username,
          telegramFirstName: firstName,
        });
        await sendChannelJoinPrompt(botToken, chatId, { kind: 'welcome' });
        return respondOk(res);
      }
      await sendTelegramMessage(botToken, chatId, BOT_TEXTS.welcome);
      return respondOk(res);
    }

    if (requestedBookTitle) {
      const vaultBook = await lookupVaultBookByTitle(requestedBookTitle);
      const firstName = message.from?.first_name || '';
      const username = message.from?.username ? `@${message.from.username}` : 'no_username';
      let channelCheckNote: string | undefined;

      if (!isAdmin) {
        const membership = await checkChannelMembership(botToken, REQUIRED_CHANNEL_HANDLE, senderUserId);
        if (membership.status === 'not_joined') {
          await logBotEvent({
            botKind: 'delivery',
            eventType: 'channel_gate_shown',
            source: vaultBook ? 'request_gate_vault' : requestSource,
            telegramUserId: senderUserId,
            telegramUsername: username,
            telegramFirstName: firstName,
            bookTitle: vaultBook?.title || requestedBookTitle,
            bookFormat: vaultBook?.format || extractFormatPreference(requestedBookTitle),
            vaultMessageId: vaultBook?.vault_message_id,
          });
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

      if (vaultBook) {
        await logBotEvent({
          botKind: 'delivery',
          eventType: 'book_request',
          source: requestSource,
          telegramUserId: chatId,
          telegramUsername: username,
          telegramFirstName: firstName,
          bookTitle: vaultBook.title,
          bookFormat: vaultBook.format || extractFormatPreference(requestedBookTitle),
          vaultMessageId: vaultBook.vault_message_id,
          deliveryMode: 'vault_auto',
        });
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
          deliverySource: 'request_vault_match',
          bookFormat: vaultBook.format,
          skipFallbackRequestLog: true,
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
        requestSource,
        bookFormat: extractFormatPreference(requestedBookTitle),
      });
      return respondOk(res);
    }
  } catch (err) {
    console.error('[telegram-webhook] Unhandled error during update processing:', err);
  }

  // Always return HTTP 200 OK so Telegram considers the update delivered
  return respondOk(res);
}
