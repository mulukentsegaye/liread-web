/**
 * Telegram Admin Assistant Bot Webhook Endpoint for Liread
 * Route: /api/telegram-assistant
 *
 * Interactive admin-only publishing studio that collects book metadata via a
 * guided form, stores the downloadable file in the private Vault channel,
 * indexes it in Supabase (`telegram_vault_books`), and publishes an editorial
 * book card + instant Download CTA button to @lireadofficial.
 *
 * Setup: Visit GET /api/telegram-assistant?setup=1 after deploying env vars.
 */

interface TelegramPhotoSize {
  file_id: string;
  file_unique_id?: string;
  width: number;
  height: number;
  file_size?: number;
}

interface TelegramDocument {
  file_id: string;
  file_unique_id?: string;
  file_name?: string;
  mime_type?: string;
  file_size?: number;
}

interface TelegramUser {
  id: number;
  first_name?: string;
  last_name?: string;
  username?: string;
  is_bot?: boolean;
}

interface TelegramChat {
  id: number | string;
  type?: string;
  title?: string;
  username?: string;
}

interface TelegramMessage {
  message_id: number;
  from?: TelegramUser;
  chat: TelegramChat;
  date: number;
  text?: string;
  caption?: string;
  photo?: TelegramPhotoSize[];
  document?: TelegramDocument;
}

interface TelegramCallbackQuery {
  id: string;
  from: TelegramUser;
  message?: TelegramMessage;
  data?: string;
}

interface TelegramUpdate {
  update_id: number;
  message?: TelegramMessage;
  callback_query?: TelegramCallbackQuery;
}

type WizardStep =
  | 'idle'
  | 'title'
  | 'author'
  | 'description'
  | 'genre'
  | 'rating'
  | 'cover'
  | 'file'
  | 'preview'
  | 'publishing';

interface BookDraft {
  title?: string;
  author?: string;
  description?: string;
  genre?: string;
  genres?: string[];
  rating?: string;
  coverPhotoFileId?: string;
  coverUrl?: string;
  coverSourceLabel?: string;
  bookFileId?: string;
  bookFileName?: string;
  bookMimeType?: string;
  bookFileSize?: number;
  pendingLongDescription?: string;
  editingSingleField?: boolean;
}

interface BotSessionRow {
  id: string;
  bot_kind: string;
  admin_user_id: string;
  step: WizardStep;
  draft: BookDraft;
  updated_at?: string;
}

interface VaultBookSummary {
  id: string;
  title: string;
  author?: string | null;
  format?: string | null;
  vault_message_id: number;
  channel_post_message_id?: number | null;
  created_at?: string;
}

const GENRE_PRESETS = [
  'Self-Growth',
  'Psychology',
  'Philosophy',
  'Business',
  'Productivity',
  'Finance',
  'Fiction',
  'Classic',
  'Mystery',
  'Thriller',
  'Fantasy',
  'Sci-Fi',
  'Romance',
  'History',
  'Biography',
  'Science',
  'Spirituality',
  'Mindfulness',
  'Health',
  'Memoir',
];

const RATING_PRESETS = ['5.0', '4.8', '4.5', '4.2', '4.0', '3.5'];

const MAX_DESCRIPTION_CHARS = 195;
const MAX_DESCRIPTION_LINES = 2;

// ============================================================================
// CONFIGURATION & ENVIRONMENT HELPERS
// ============================================================================

function parseAdminIds(): Set<string> {
  const combined = [
    process.env.TELEGRAM_ADMIN_IDS || '',
    process.env.TELEGRAM_ADMIN_CHAT_ID || '',
  ].join(',');

  const ids = combined
    .split(/[\s,;]+/)
    .map((id) => id.trim())
    .filter((id) => /^-?\d+$/.test(id));

  return new Set(ids);
}

function getPublishChannel(): string {
  const raw = (
    process.env.TELEGRAM_PUBLISH_CHANNEL ||
    process.env.TELEGRAM_REQUIRED_CHANNEL ||
    '@lireadofficial'
  ).trim();
  return raw || '@lireadofficial';
}

function getDeliveryBotUsername(): string {
  const raw = (
    process.env.TELEGRAM_DELIVERY_BOT_USERNAME ||
    process.env.VITE_TELEGRAM_BOT_USERNAME ||
    'lireadbooksbot'
  ).trim();
  return raw.replace(/^@/, '') || 'lireadbooksbot';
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

function formatVaultChatId(rawId: string | number): (string | number)[] {
  const str = String(rawId).trim();
  if (!str) return [];
  if (str.startsWith('@') || str.startsWith('-100') || str.startsWith('-')) {
    return [str];
  }
  return [`-100${str}`, Number(str) || str];
}

function resolveWebhookOrigin(req: any): string {
  const forwardedHost = String(req?.headers?.['x-forwarded-host'] || '').split(',')[0].trim();
  const host = String(req?.headers?.host || '').trim();
  const prodHost = String(process.env.VERCEL_PROJECT_PRODUCTION_URL || '').trim();
  const candidate = forwardedHost || host || prodHost || 'liread.vercel.app';
  const cleanHost = candidate.replace(/^https?:\/\//i, '').replace(/\/+$/, '');
  return `https://${cleanHost}`;
}

// ============================================================================
// TEXT, FORMATTING & VALIDATION HELPERS
// ============================================================================

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function normalizeTitle(title: string): string {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function formatFileSize(bytes?: number): string {
  if (!bytes || !Number.isFinite(bytes) || bytes <= 0) return '';
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function inferBookFormat(fileName?: string, mimeType?: string): string {
  const extMatch = (fileName || '').match(/\.([a-z0-9]{2,6})$/i);
  if (extMatch) {
    return extMatch[1].toUpperCase();
  }
  const mime = (mimeType || '').toLowerCase();
  if (mime.includes('pdf')) return 'PDF';
  if (mime.includes('epub')) return 'EPUB';
  if (mime.includes('mobipocket')) return 'MOBI';
  if (mime.includes('wordprocessingml')) return 'DOCX';
  if (mime.includes('plain')) return 'TXT';
  return 'FILE';
}

function normalizeDescriptionInput(raw: string): string {
  return raw
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((line) => line.replace(/\s+/g, ' ').trim())
    .filter((line, index, arr) => line.length > 0 || (index > 0 && arr[index - 1].length > 0))
    .join('\n')
    .replace(/\n{2,}/g, '\n')
    .trim();
}

function isDescriptionShortEnough(text: string): boolean {
  const lines = text.split('\n').filter((l) => l.length > 0);
  return text.length <= MAX_DESCRIPTION_CHARS && lines.length <= MAX_DESCRIPTION_LINES;
}

function smartTruncateDescription(text: string, maxLen = 180): string {
  const flat = text.replace(/\n+/g, ' ').replace(/\s+/g, ' ').trim();
  if (flat.length <= maxLen) return flat;

  const slice = flat.slice(0, maxLen);
  // Prefer ending at a full sentence if one ends cleanly in the second half
  const lastPeriod = Math.max(slice.lastIndexOf('. '), slice.lastIndexOf('! '), slice.lastIndexOf('? '));
  if (lastPeriod >= Math.floor(maxLen * 0.55)) {
    return slice.slice(0, lastPeriod + 1).trim();
  }

  const lastSpace = slice.lastIndexOf(' ');
  const trimmed = lastSpace > 40 ? slice.slice(0, lastSpace) : slice;
  return `${trimmed.replace(/[,;:\-]+$/, '').trim()}…`;
}

function parseRatingInput(raw: string): string | null {
  const cleaned = raw.replace(',', '.').trim();
  const match =
    cleaned.match(/^(\d+(?:\.\d{1,2})?)(?:\s*\/\s*5)?$/i) ||
    cleaned.match(/(\d+(?:\.\d{1,2})?)/);
  if (!match) return null;
  const num = Number(match[1]);
  if (!Number.isFinite(num) || num < 0 || num > 5) return null;
  const formatted = Number.isInteger(num)
    ? `${num}.0`
    : String(Number(num.toFixed(2)));
  return `${formatted}/5`;
}

function getSelectedGenres(draft: BookDraft): string[] {
  if (Array.isArray(draft.genres) && draft.genres.length > 0) {
    return draft.genres;
  }
  if (!draft.genre) return [];
  return draft.genre
    .split(/[,·]+/)
    .map((g) => g.trim())
    .filter(Boolean);
}

function applySelectedGenres(draft: BookDraft, list: string[]): BookDraft {
  const seen = new Set<string>();
  const unique: string[] = [];
  for (const item of list) {
    const clean = item.trim().slice(0, 35);
    if (!clean) continue;
    const key = clean.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      unique.push(clean);
    }
  }
  return {
    ...draft,
    genres: unique,
    genre: unique.length > 0 ? unique.join(', ') : undefined,
  };
}

function mergeCustomGenres(existing: string[], rawInput: string): string[] {
  const incoming = rawInput
    .split(/[,;\n·]+/)
    .map((g) => g.trim())
    .filter(Boolean);
  return [...existing, ...incoming];
}

function buildDownloadCtaUrl(deliveryBotUsername: string, vaultMessageId: number | string): string {
  return `https://t.me/${deliveryBotUsername}?start=book_${vaultMessageId}`;
}

function formatChannelPostUrl(channelHandle: string, messageId: number): string | null {
  if (channelHandle.startsWith('@')) {
    return `https://t.me/${channelHandle.slice(1)}/${messageId}`;
  }
  return null;
}

function buildChannelCaption(draft: BookDraft, maxLength = 1024): string {
  const titleLine = `📖 <b>${escapeHtml(draft.title || 'Untitled Book')}</b>`;
  const authorLine = draft.author ? `\n<i>by ${escapeHtml(draft.author)}</i>` : '';

  const specParts: string[] = [];
  if (draft.genre) {
    specParts.push(`🏷️ ${escapeHtml(draft.genre)}`);
  }
  if (draft.rating) {
    specParts.push(`⭐ ${escapeHtml(draft.rating)}`);
  }
  const format = inferBookFormat(draft.bookFileName, draft.bookMimeType);
  const sizeLabel = formatFileSize(draft.bookFileSize);
  specParts.push(sizeLabel ? `📄 ${format} · ${sizeLabel}` : `📄 ${format}`);

  const specsLine = specParts.join('  ·  ');
  const descBlock = draft.description ? `\n\n${escapeHtml(draft.description)}` : '';
  const metaBlock = `\n\n${specsLine}`;

  const full = `${titleLine}${authorLine}${descBlock}${metaBlock}`;
  if (full.length <= maxLength) return full;

  // Safeguard if title/author are unusually long with a photo caption limit
  const allowedDesc = Math.max(60, maxLength - titleLine.length - authorLine.length - metaBlock.length - 10);
  const shorterDesc = draft.description
    ? `\n\n${escapeHtml(smartTruncateDescription(draft.description, allowedDesc))}`
    : '';
  return `${titleLine}${authorLine}${shorterDesc}${metaBlock}`.slice(0, maxLength);
}

// ============================================================================
// SUPABASE REST STORAGE (SERVICE ROLE ONLY)
// ============================================================================

type SupabaseKeyDiagnostic =
  | 'missing'
  | 'legacy_service_role'
  | 'secret_key'
  | 'anon_wrong_key'
  | 'publishable_wrong_key'
  | 'unknown_jwt'
  | 'unknown';

function inspectSupabaseKey(key: string): SupabaseKeyDiagnostic {
  if (!key) return 'missing';
  if (key.startsWith('sb_secret_')) return 'secret_key';
  if (key.startsWith('sb_publishable_')) return 'publishable_wrong_key';
  if (key.startsWith('eyJ')) {
    try {
      const parts = key.split('.');
      if (parts.length >= 2) {
        const b64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
        const padded = b64 + '==='.slice((b64.length + 3) % 4);
        const decoded =
          typeof atob === 'function'
            ? atob(padded)
            : Buffer.from(padded, 'base64').toString('utf8');
        const payload = JSON.parse(decoded) as { role?: string };
        if (payload.role === 'service_role') return 'legacy_service_role';
        if (payload.role === 'anon') return 'anon_wrong_key';
        return 'unknown_jwt';
      }
    } catch {
      return 'unknown_jwt';
    }
  }
  return 'unknown';
}

function describeKeyDiagnostic(diag: SupabaseKeyDiagnostic): string {
  switch (diag) {
    case 'missing':
      return 'SUPABASE_SERVICE_ROLE_KEY is missing.';
    case 'anon_wrong_key':
      return 'SUPABASE_SERVICE_ROLE_KEY is an "anon" public key — must be your "service_role" or "sb_secret_" key.';
    case 'publishable_wrong_key':
      return 'SUPABASE_SERVICE_ROLE_KEY is an "sb_publishable_" key — must be your "service_role" or "sb_secret_" key.';
    case 'legacy_service_role':
      return 'Legacy service_role JWT key detected.';
    case 'secret_key':
      return 'Supabase Secret key (sb_secret_) detected.';
    case 'unknown_jwt':
      return 'JWT key does not have role "service_role".';
    default:
      return 'Unrecognized key format in SUPABASE_SERVICE_ROLE_KEY.';
  }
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

async function supabaseRequest<T = any>(
  path: string,
  options: {
    method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
    body?: any;
    prefer?: string;
  } = {}
): Promise<{ ok: boolean; data: T | null; error?: string; status?: number }> {
  const { url, serviceKey } = getSupabaseConfig();
  if (!url || !serviceKey) {
    return {
      ok: false,
      data: null,
      error: 'Missing SUPABASE_URL/VITE_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY',
    };
  }

  try {
    const res = await fetch(`${url}/rest/v1/${path}`, {
      method: options.method || 'GET',
      headers: buildSupabaseHeaders(serviceKey, options.prefer),
      ...(options.body !== undefined ? { body: JSON.stringify(options.body) } : {}),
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
        error: parsed?.message || parsed?.hint || text || `HTTP ${res.status}`,
      };
    }

    return { ok: true, data: parsed as T, status: res.status };
  } catch (err) {
    return { ok: false, data: null, error: String(err) };
  }
}

function sessionKey(userId: number | string): string {
  return `assistant:${userId}`;
}

async function getSession(userId: number | string): Promise<{
  session: BotSessionRow | null;
  dbError?: string;
}> {
  const { serviceKey } = getSupabaseConfig();
  const keyDiag = inspectSupabaseKey(serviceKey);
  if (keyDiag === 'anon_wrong_key' || keyDiag === 'publishable_wrong_key') {
    return { session: null, dbError: describeKeyDiagnostic(keyDiag) };
  }

  const key = encodeURIComponent(sessionKey(userId));
  const res = await supabaseRequest<BotSessionRow[]>(
    `telegram_bot_sessions?id=eq.${key}&select=*&limit=1`
  );
  if (!res.ok) {
    return { session: null, dbError: res.error };
  }
  const row = Array.isArray(res.data) && res.data.length > 0 ? res.data[0] : null;
  return { session: row };
}

async function saveSession(
  userId: number | string,
  step: WizardStep,
  draft: BookDraft
): Promise<{ ok: boolean; error?: string }> {
  const payload = {
    id: sessionKey(userId),
    bot_kind: 'assistant',
    admin_user_id: String(userId),
    step,
    draft,
    updated_at: new Date().toISOString(),
  };

  const res = await supabaseRequest<BotSessionRow[]>(
    'telegram_bot_sessions?on_conflict=id',
    {
      method: 'POST',
      prefer: 'resolution=merge-duplicates,return=representation',
      body: payload,
    }
  );
  if (res.ok && Array.isArray(res.data) && res.data.length > 0) {
    return { ok: true };
  }

  if (res.ok) {
    // Verify row read-back in case PostgREST omitted representation
    const key = encodeURIComponent(sessionKey(userId));
    const check = await supabaseRequest<BotSessionRow[]>(
      `telegram_bot_sessions?id=eq.${key}&select=id,step&limit=1`
    );
    if (check.ok && Array.isArray(check.data) && check.data.length > 0 && check.data[0].step === step) {
      return { ok: true };
    }
    return {
      ok: false,
      error: 'Row did not persist in telegram_bot_sessions (check RLS / SUPABASE_SERVICE_ROLE_KEY).',
    };
  }

  return { ok: false, error: res.error };
}

async function persistWizardState(
  token: string,
  chatId: number | string,
  userId: string,
  step: WizardStep,
  draft: BookDraft
): Promise<boolean> {
  const { serviceKey } = getSupabaseConfig();
  const keyDiag = inspectSupabaseKey(serviceKey);
  if (keyDiag === 'anon_wrong_key' || keyDiag === 'publishable_wrong_key' || keyDiag === 'missing') {
    await sendText(
      token,
      chatId,
      `❌ <b>Could Not Save Session</b>\n\n` +
        `<code>${escapeHtml(describeKeyDiagnostic(keyDiag))}</code>\n\n` +
        `Update <code>SUPABASE_SERVICE_ROLE_KEY</code> in Vercel Environment Variables and <b>Redeploy</b>.`
    );
    return false;
  }

  const saved = await saveSession(userId, step, draft);
  if (!saved.ok) {
    await sendText(
      token,
      chatId,
      `❌ <b>Could Not Save Progress to Supabase</b>\n\n` +
        `Reason: <code>${escapeHtml(saved.error || 'Unknown database error')}</code>\n` +
        `Key check: <code>${escapeHtml(describeKeyDiagnostic(keyDiag))}</code>\n\n` +
        `Fix <code>SUPABASE_SERVICE_ROLE_KEY</code> on Vercel, ensure <code>supabase/create_telegram_vault_tables.sql</code> ran, and <b>Redeploy</b>.`
    );
    return false;
  }

  return true;
}

async function advanceToStep(
  token: string,
  chatId: number | string,
  userId: string,
  nextStep: WizardStep,
  draft: BookDraft
): Promise<boolean> {
  const ok = await persistWizardState(token, chatId, userId, nextStep, draft);
  if (!ok) return false;

  const updatedDraft = await promptForStep(token, chatId, nextStep, draft);
  if (
    nextStep === 'preview' &&
    updatedDraft.coverPhotoFileId &&
    updatedDraft.coverPhotoFileId !== draft.coverPhotoFileId
  ) {
    await saveSession(userId, nextStep, updatedDraft);
  }
  return true;
}

async function clearSession(userId: number | string): Promise<void> {
  await saveSession(userId, 'idle', {});
}

async function findExistingVaultBookByTitle(title: string): Promise<VaultBookSummary | null> {
  const normalized = normalizeTitle(title);
  if (!normalized) return null;
  const res = await supabaseRequest<VaultBookSummary[]>(
    `telegram_vault_books?title_normalized=eq.${encodeURIComponent(
      normalized
    )}&select=id,title,author,format,vault_message_id,channel_post_message_id,created_at&order=created_at.desc&limit=1`
  );
  if (!res.ok || !Array.isArray(res.data) || res.data.length === 0) return null;
  return res.data[0];
}

async function insertVaultBookRecord(payload: {
  draft: BookDraft;
  vaultChannelId: string;
  vaultMessageId: number;
  channelHandle: string;
  adminUserId: string;
}): Promise<{ ok: boolean; id?: string; error?: string }> {
  const format = inferBookFormat(payload.draft.bookFileName, payload.draft.bookMimeType);
  const res = await supabaseRequest<Array<{ id: string }>>('telegram_vault_books', {
    method: 'POST',
    prefer: 'return=representation',
    body: {
      title: payload.draft.title || 'Untitled Book',
      title_normalized: normalizeTitle(payload.draft.title || ''),
      author: payload.draft.author || null,
      description: payload.draft.description || null,
      genre: payload.draft.genre || null,
      rating: payload.draft.rating || null,
      format,
      file_name: payload.draft.bookFileName || null,
      file_size: payload.draft.bookFileSize || null,
      vault_channel_id: String(payload.vaultChannelId),
      vault_message_id: payload.vaultMessageId,
      channel_handle: payload.channelHandle,
      created_by_admin_id: payload.adminUserId,
    },
  });

  if (!res.ok || !Array.isArray(res.data) || res.data.length === 0) {
    return { ok: false, error: res.error || 'Failed to save vault record' };
  }
  return { ok: true, id: res.data[0].id };
}

async function patchVaultChannelPostId(recordId: string, channelPostMessageId: number): Promise<void> {
  await supabaseRequest(`telegram_vault_books?id=eq.${encodeURIComponent(recordId)}`, {
    method: 'PATCH',
    body: { channel_post_message_id: channelPostMessageId },
  });
}

async function listRecentVaultBooks(limit = 10): Promise<{
  ok: boolean;
  books: VaultBookSummary[];
  error?: string;
}> {
  const res = await supabaseRequest<VaultBookSummary[]>(
    `telegram_vault_books?select=id,title,author,format,vault_message_id,channel_post_message_id,created_at&order=created_at.desc&limit=${limit}`
  );
  if (!res.ok || !Array.isArray(res.data)) {
    return { ok: false, books: [], error: res.error };
  }
  return { ok: true, books: res.data };
}

// ============================================================================
// TELEGRAM BOT API HELPERS
// ============================================================================

interface TgResponse<T = any> {
  ok: boolean;
  result?: T;
  description?: string;
  error_code?: number;
}

async function tgCall<T = any>(
  token: string,
  method: string,
  payload: Record<string, any>
): Promise<TgResponse<T>> {
  try {
    const res = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = (await res.json().catch(() => null)) as TgResponse<T> | null;
    if (!data) {
      return { ok: false, description: `Invalid response from Telegram (${res.status})` };
    }
    return data;
  } catch (err) {
    return { ok: false, description: String(err) };
  }
}

async function sendText(
  token: string,
  chatId: number | string,
  text: string,
  replyMarkup?: Record<string, any>,
  disablePreview = true
): Promise<TgResponse> {
  const resp = await tgCall(token, 'sendMessage', {
    chat_id: chatId,
    text,
    parse_mode: 'HTML',
    disable_web_page_preview: disablePreview,
    ...(replyMarkup ? { reply_markup: replyMarkup } : {}),
  });

  if (!resp.ok && /parse entities/i.test(resp.description || '')) {
    return tgCall(token, 'sendMessage', {
      chat_id: chatId,
      text: text.replace(/<\/?[a-z]+>/gi, ''),
      disable_web_page_preview: disablePreview,
      ...(replyMarkup ? { reply_markup: replyMarkup } : {}),
    });
  }
  return resp;
}

async function editText(
  token: string,
  chatId: number | string,
  messageId: number,
  text: string,
  replyMarkup?: Record<string, any>
): Promise<boolean> {
  const resp = await tgCall(token, 'editMessageText', {
    chat_id: chatId,
    message_id: messageId,
    text,
    parse_mode: 'HTML',
    disable_web_page_preview: true,
    ...(replyMarkup ? { reply_markup: replyMarkup } : {}),
  });
  return Boolean(resp.ok);
}

async function answerCallback(
  token: string,
  callbackQueryId: string,
  text?: string,
  showAlert = false
): Promise<void> {
  await tgCall(token, 'answerCallbackQuery', {
    callback_query_id: callbackQueryId,
    ...(text ? { text } : {}),
    ...(showAlert ? { show_alert: true } : {}),
  });
}

async function clearInlineButtons(
  token: string,
  chatId: number | string,
  messageId?: number
): Promise<void> {
  if (!messageId) return;
  await tgCall(token, 'editMessageReplyMarkup', {
    chat_id: chatId,
    message_id: messageId,
    reply_markup: { inline_keyboard: [] },
  });
}

// ============================================================================
// OPEN LIBRARY AUTO-COVER LOOKUP
// ============================================================================

async function findOpenLibraryCover(title: string, author?: string): Promise<string | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 6000);

  try {
    const params = new URLSearchParams({
      title,
      limit: '5',
      fields: 'title,author_name,cover_i',
    });
    if (author) {
      params.set('author', author);
    }

    const res = await fetch(`https://openlibrary.org/search.json?${params.toString()}`, {
      signal: controller.signal,
    });
    if (!res.ok) return null;

    const data = (await res.json().catch(() => null)) as {
      docs?: Array<{ cover_i?: number }>;
    } | null;
    const docs = Array.isArray(data?.docs) ? data.docs : [];

    for (const doc of docs) {
      if (!doc.cover_i) continue;
      const candidateUrl = `https://covers.openlibrary.org/b/id/${doc.cover_i}-L.jpg`;
      // Probe cover URL to ensure it returns a real image instead of a tiny 1x1 stub
      const checkRes = await fetch(`${candidateUrl}?default=false`, {
        method: 'HEAD',
        signal: controller.signal,
      }).catch(() => null);
      if (checkRes && checkRes.ok) {
        const len = Number(checkRes.headers.get('content-length') || '0');
        if (len === 0 || len > 1500) {
          return candidateUrl;
        }
      }
    }
    return null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

// ============================================================================
// WIZARD PROMPTS & UI SCREENS
// ============================================================================

const CANCEL_ROW = [{ text: '❌ Cancel', callback_data: 'wiz:cancel' }];

function buildGenrePickerScreen(draft: BookDraft): {
  text: string;
  replyMarkup: Record<string, any>;
} {
  const selected = getSelectedGenres(draft);
  const selectedLower = new Set(selected.map((g) => g.toLowerCase()));
  const presetLower = new Set(GENRE_PRESETS.map((g) => g.toLowerCase()));

  const rows: Array<Array<{ text: string; callback_data: string }>> = [];
  for (let i = 0; i < GENRE_PRESETS.length; i += 2) {
    const pair = GENRE_PRESETS.slice(i, i + 2).map((genre, offset) => {
      const idx = i + offset;
      const isSelected = selectedLower.has(genre.toLowerCase());
      return {
        text: isSelected ? `✅ ${genre}` : genre,
        callback_data: `wiz:gt:${idx}`,
      };
    });
    rows.push(pair);
  }

  // Render any custom user-added genres so they can also be toggled off with 1 tap
  const customButtons: Array<{ text: string; callback_data: string }> = [];
  selected.forEach((genre, idx) => {
    if (!presetLower.has(genre.toLowerCase())) {
      customButtons.push({
        text: `✅ ${genre}`,
        callback_data: `wiz:gr:${idx}`,
      });
    }
  });
  for (let i = 0; i < customButtons.length; i += 2) {
    rows.push(customButtons.slice(i, i + 2));
  }

  if (selected.length > 0) {
    rows.push([
      {
        text: `✅ Done Choosing (${selected.length})`,
        callback_data: 'wiz:genre_done',
      },
      { text: '🧹 Clear All', callback_data: 'wiz:genre_clear' },
    ]);
  }

  rows.push([{ text: '➕ Add Your Own Genre', callback_data: 'wiz:genre_custom' }]);
  rows.push([
    { text: '⏭️ Skip Genres', callback_data: 'wiz:skip:genre' },
    { text: '❌ Cancel', callback_data: 'wiz:cancel' },
  ]);

  const selectedLine =
    selected.length > 0
      ? `Selected (${selected.length}): <b>${escapeHtml(selected.join(', '))}</b>`
      : `Selected: <i>None yet</i>`;

  const text =
    `🏷️ <b>Step 4 of 7 — Genres / Categories</b>\n\n` +
    `${selectedLine}\n\n` +
    `• Tap categories below to select or remove multiple genres\n` +
    `• Or tap <b>➕ Add Your Own Genre</b> (or type comma-separated genres like <code>Stoicism, Leadership</code>)\n` +
    `• Tap <b>✅ Done Choosing</b> when finished`;

  return { text, replyMarkup: { inline_keyboard: rows } };
}

async function sendHomeMenu(
  token: string,
  chatId: number | string,
  session: BotSessionRow | null
): Promise<void> {
  const publishChannel = getPublishChannel();
  const deliveryBot = getDeliveryBotUsername();
  const hasDraft = Boolean(session && session.step !== 'idle' && session.draft?.title);

  const keyboard: Array<Array<{ text: string; callback_data: string }>> = [
    [{ text: '➕ Publish New Book', callback_data: 'wiz:new' }],
  ];
  if (hasDraft && session) {
    keyboard.push([
      {
        text: `▶️ Resume "${session.draft.title?.slice(0, 22)}"`,
        callback_data: 'wiz:resume',
      },
      { text: '🗑️ Discard Draft', callback_data: 'wiz:cancel' },
    ]);
  }
  keyboard.push([
    { text: '📦 Vault Catalog', callback_data: 'wiz:vault' },
    { text: '❓ Quick Guide', callback_data: 'wiz:guide' },
  ]);

  const text =
    `📚 <b>Liread Channel Studio</b>\n\n` +
    `Publish clean book cards to <b>${escapeHtml(publishChannel)}</b>, archive files in your private Vault, and automate delivery via <b>@${escapeHtml(deliveryBot)}</b>.\n\n` +
    (hasDraft && session?.draft?.title
      ? `📝 <i>Saved draft:</i> <b>${escapeHtml(session.draft.title)}</b> (at step: <code>${escapeHtml(session.step)}</code>)\n\n`
      : '') +
    `Choose an action below or send <code>/new</code> to start a book post.`;

  await sendText(token, chatId, text, { inline_keyboard: keyboard });
}

async function promptForStep(
  token: string,
  chatId: number | string,
  step: WizardStep,
  draft: BookDraft
): Promise<BookDraft> {
  const publishChannel = getPublishChannel();

  if (step === 'title') {
    await sendText(
      token,
      chatId,
      `📖 <b>Step 1 of 7 — Book Title</b>\n\nSend the exact name of the book (e.g. <code>Atomic Habits</code>).`,
      { inline_keyboard: [CANCEL_ROW] }
    );
    return draft;
  }

  if (step === 'author') {
    await sendText(
      token,
      chatId,
      `✍️ <b>Step 2 of 7 — Author</b>\n\nBook: <b>${escapeHtml(draft.title || '')}</b>\nWho wrote this book? (e.g. <code>James Clear</code>)`,
      {
        inline_keyboard: [
          [{ text: '⏭️ Skip Author', callback_data: 'wiz:skip:author' }],
          CANCEL_ROW,
        ],
      }
    );
    return draft;
  }

  if (step === 'description') {
    await sendText(
      token,
      chatId,
      `📝 <b>Step 3 of 7 — Short Description (&lt; 3 lines)</b>\n\n` +
        `Send a crisp 1–2 line hook for readers in <b>${escapeHtml(publishChannel)}</b>.\n` +
        `<i>Keep it under ${MAX_DESCRIPTION_CHARS} characters so the post stays clean and scannable on phones.</i>`,
      { inline_keyboard: [CANCEL_ROW] }
    );
    return draft;
  }

  if (step === 'genre') {
    const screen = buildGenrePickerScreen(draft);
    await sendText(token, chatId, screen.text, screen.replyMarkup);
    return draft;
  }

  if (step === 'rating') {
    await sendText(
      token,
      chatId,
      `⭐ <b>Step 5 of 7 — Book Rating</b>\n\n` +
        `Type <b>any number between <code>0</code> and <code>5</code></b> directly in chat (e.g. <code>4.65</code>, <code>3.9</code>, <code>0.5</code>, or <code>5</code>),\n` +
        `or tap a quick preset below:`,
      {
        inline_keyboard: [
          RATING_PRESETS.slice(0, 3).map((r) => ({ text: `⭐ ${r}`, callback_data: `wiz:rating:${r}` })),
          RATING_PRESETS.slice(3, 6).map((r) => ({ text: `⭐ ${r}`, callback_data: `wiz:rating:${r}` })),
          [{ text: '✍️ Type Custom Rating (0–5)', callback_data: 'wiz:rating_custom' }],
          [
            { text: '⏭️ Skip Rating', callback_data: 'wiz:skip:rating' },
            { text: '❌ Cancel', callback_data: 'wiz:cancel' },
          ],
        ],
      }
    );
    return draft;
  }

  if (step === 'cover') {
    await sendText(
      token,
      chatId,
      `🖼️ <b>Step 6 of 7 — Book Cover Image</b>\n\n` +
        `Send a <b>Photo</b> directly, paste an <code>https://...</code> image link, or let me look up a cover automatically.`,
      {
        inline_keyboard: [
          [{ text: '🔍 Auto-Find Cover', callback_data: 'wiz:find_cover' }],
          [
            { text: '⏭️ Skip Cover', callback_data: 'wiz:skip:cover' },
            { text: '❌ Cancel', callback_data: 'wiz:cancel' },
          ],
        ],
      }
    );
    return draft;
  }

  if (step === 'file') {
    await sendText(
      token,
      chatId,
      `📎 <b>Step 7 of 7 — Upload Book File</b>\n\n` +
        `Send the downloadable book file (<code>PDF</code>, <code>EPUB</code>, <code>MOBI</code>, etc.) as a document.\n` +
        `<i>It will be backed up to your private Vault and delivered automatically by @${escapeHtml(getDeliveryBotUsername())}.</i>`,
      { inline_keyboard: [CANCEL_ROW] }
    );
    return draft;
  }

  if (step === 'preview') {
    return sendPreviewCard(token, chatId, draft);
  }

  return draft;
}

async function sendPreviewCard(
  token: string,
  chatId: number | string,
  draft: BookDraft
): Promise<BookDraft> {
  const publishChannel = getPublishChannel();
  const previewFooter =
    `\n\n━━━━━━━━━━\n` +
    `👀 <b>PREVIEW ONLY</b> — File: <code>${escapeHtml(draft.bookFileName || 'Book document')}</code>\n` +
    `Target: <b>${escapeHtml(publishChannel)}</b>`;

  const hasCover = Boolean(draft.coverPhotoFileId || draft.coverUrl);
  const maxCaptionLen = hasCover ? 1024 : 4096;
  const baseCaption = buildChannelCaption(draft, maxCaptionLen - previewFooter.length);
  const fullPreviewText = `${baseCaption}${previewFooter}`;

  const previewKeyboard = {
    inline_keyboard: [
      [{ text: `🚀 Publish to ${publishChannel}`, callback_data: 'wiz:publish' }],
      [
        { text: '✏️ Title', callback_data: 'wiz:edit:title' },
        { text: '✏️ Author', callback_data: 'wiz:edit:author' },
        { text: '✏️ Desc', callback_data: 'wiz:edit:description' },
      ],
      [
        { text: '✏️ Genre', callback_data: 'wiz:edit:genre' },
        { text: '✏️ Rating', callback_data: 'wiz:edit:rating' },
        { text: '✏️ Cover', callback_data: 'wiz:edit:cover' },
      ],
      [
        { text: '✏️ Replace File', callback_data: 'wiz:edit:file' },
        { text: '🗑️ Discard', callback_data: 'wiz:cancel' },
      ],
    ],
  };

  let updatedDraft = { ...draft };

  if (draft.coverPhotoFileId || draft.coverUrl) {
    const photoRef = draft.coverPhotoFileId || draft.coverUrl;
    const photoResp = await tgCall(token, 'sendPhoto', {
      chat_id: chatId,
      photo: photoRef,
      caption: fullPreviewText,
      parse_mode: 'HTML',
      reply_markup: previewKeyboard,
    });

    if (photoResp.ok) {
      const photos: TelegramPhotoSize[] | undefined = photoResp.result?.photo;
      if (Array.isArray(photos) && photos.length > 0 && !draft.coverPhotoFileId) {
        // Cache Telegram file_id from successful URL upload so publishing to channel is instant
        updatedDraft.coverPhotoFileId = photos[photos.length - 1].file_id;
      }
      return updatedDraft;
    }

    // Cover URL failed Telegram fetch: notify clearly and fall back to text preview
    await sendText(
      token,
      chatId,
      `⚠️ Could not load that cover image URL (<code>${escapeHtml(
        photoResp.description || 'Fetch failed'
      )}</code>). Showing text-only preview below — tap <b>✏️ Cover</b> to upload a photo directly.`
    );
    updatedDraft.coverUrl = undefined;
    updatedDraft.coverPhotoFileId = undefined;
  }

  await sendText(token, chatId, fullPreviewText, previewKeyboard, true);
  return updatedDraft;
}

// ============================================================================
// PUBLISH PIPELINE (VAULT -> SUPABASE -> @lireadofficial)
// ============================================================================

async function executePublish(
  token: string,
  chatId: number | string,
  userId: string,
  adminTag: string,
  draft: BookDraft
): Promise<void> {
  const vaultChannelId = String(process.env.TELEGRAM_VAULT_CHANNEL_ID || '').trim();
  const publishChannel = getPublishChannel();
  const deliveryBot = getDeliveryBotUsername();

  if (!draft.title || !draft.bookFileId) {
    await saveSession(userId, 'file', { ...draft, editingSingleField: false });
    await sendText(token, chatId, '⚠️ Missing book title or file. Please upload the book file.');
    return;
  }

  if (!vaultChannelId) {
    await saveSession(userId, 'preview', draft);
    await sendText(
      token,
      chatId,
      '❌ <b>TELEGRAM_VAULT_CHANNEL_ID is not configured on Vercel.</b>\nAdd it in Environment Variables, redeploy, and tap Publish again.'
    );
    return;
  }

  // Lock draft to prevent accidental duplicate taps
  await saveSession(userId, 'publishing', draft);

  // 1. Archive book document into private Vault Channel
  const format = inferBookFormat(draft.bookFileName, draft.bookMimeType);
  const sizeLabel = formatFileSize(draft.bookFileSize);
  const vaultCaption =
    `📦 LIREAD VAULT ARCHIVE\n` +
    `📖 ${draft.title}` +
    (draft.author ? `\n✍️ ${draft.author}` : '') +
    `\n📄 ${format}${sizeLabel ? ` (${sizeLabel})` : ''}` +
    `\n👤 Published by ${adminTag}`;

  const vaultCandidates = formatVaultChatId(vaultChannelId);
  let vaultMessageId: number | null = null;
  let usedVaultChatId = vaultChannelId;
  let lastVaultError = '';

  for (const candidateId of vaultCandidates) {
    const uploadResp = await tgCall(token, 'sendDocument', {
      chat_id: candidateId,
      document: draft.bookFileId,
      caption: vaultCaption.slice(0, 1024),
    });
    if (uploadResp.ok && uploadResp.result?.message_id) {
      vaultMessageId = Number(uploadResp.result.message_id);
      usedVaultChatId = String(candidateId);
      break;
    }
    lastVaultError = uploadResp.description || 'Unknown Vault upload error';
  }

  if (!vaultMessageId) {
    await saveSession(userId, 'preview', draft);
    await sendText(
      token,
      chatId,
      `❌ <b>Could not upload file to Private Vault</b>\n` +
        `Reason: <code>${escapeHtml(lastVaultError)}</code>\n\n` +
        `Make sure this Assistant Bot is added as an <b>Administrator</b> in your Private Vault channel with permission to post messages.`
    );
    return;
  }

  // 2. Record book in Supabase catalog so @lireadbooksbot can search it by title too
  const dbInsert = await insertVaultBookRecord({
    draft,
    vaultChannelId: usedVaultChatId,
    vaultMessageId,
    channelHandle: publishChannel,
    adminUserId: userId,
  });

  // 3. Publish editorial card + Download CTA button to @lireadofficial
  const ctaUrl = buildDownloadCtaUrl(deliveryBot, vaultMessageId);
  const channelReplyMarkup = {
    inline_keyboard: [[{ text: '📥 Download Book Free', url: ctaUrl }]],
  };

  let channelResp: TgResponse | null = null;
  if (draft.coverPhotoFileId || draft.coverUrl) {
    channelResp = await tgCall(token, 'sendPhoto', {
      chat_id: publishChannel,
      photo: draft.coverPhotoFileId || draft.coverUrl,
      caption: buildChannelCaption(draft, 1024),
      parse_mode: 'HTML',
      reply_markup: channelReplyMarkup,
    });
  }

  // If no cover or photo upload to channel failed cleanly, check if no cover vs error
  if (!channelResp) {
    channelResp = await tgCall(token, 'sendMessage', {
      chat_id: publishChannel,
      text: buildChannelCaption(draft, 4096),
      parse_mode: 'HTML',
      disable_web_page_preview: true,
      reply_markup: channelReplyMarkup,
    });
  }

  if (!channelResp.ok || !channelResp.result?.message_id) {
    await saveSession(userId, 'preview', draft);
    await sendText(
      token,
      chatId,
      `⚠️ Book was saved to Vault (<b>#${vaultMessageId}</b>), but posting to <b>${escapeHtml(
        publishChannel
      )}</b> failed:\n<code>${escapeHtml(channelResp.description || 'Channel post error')}</code>\n\n` +
        `Make sure this Assistant Bot is an <b>Administrator</b> in <b>${escapeHtml(
          publishChannel
        )}</b> with <i>Post Messages</i> permission.`
    );
    return;
  }

  const channelPostMessageId = Number(channelResp.result.message_id);
  if (dbInsert.ok && dbInsert.id) {
    await patchVaultChannelPostId(dbInsert.id, channelPostMessageId);
  }

  await clearSession(userId);

  const postUrl = formatChannelPostUrl(publishChannel, channelPostMessageId);
  const dbWarning = dbInsert.ok
    ? ''
    : `\n⚠️ <i>Catalog sync note: ${escapeHtml(
        dbInsert.error || 'Supabase table unavailable'
      )}. The Download CTA button still works via Vault #${vaultMessageId}.</i>`;

  const resultButtons: Array<Array<{ text: string; url?: string; callback_data?: string }>> = [];
  if (postUrl) {
    resultButtons.push([{ text: '📢 View Post in Channel', url: postUrl }]);
  }
  resultButtons.push([
    { text: '📥 Test Download Bot', url: ctaUrl },
    { text: '➕ Publish Another Book', callback_data: 'wiz:new' },
  ]);

  await sendText(
    token,
    chatId,
    `✅ <b>Published Successfully!</b>\n\n` +
      `📖 <b>${escapeHtml(draft.title)}</b>\n` +
      `📦 Vault ID: <code>#${vaultMessageId}</code>\n` +
      `📢 Channel Post: <b>${escapeHtml(publishChannel)}</b>\n` +
      `🤖 Delivery Link: <code>${escapeHtml(ctaUrl)}</code>${dbWarning}`,
    { inline_keyboard: resultButtons }
  );
}

// ============================================================================
// MAIN WEBHOOK HANDLERS
// ============================================================================

async function handleAuthorizedMessage(
  token: string,
  message: TelegramMessage
): Promise<void> {
  const userId = String(message.from?.id || message.chat.id);
  const chatId = message.chat.id;
  const adminTag = message.from?.username
    ? `@${message.from.username}`
    : `${message.from?.first_name || 'Admin'} (${userId})`;
  const text = (message.text || '').trim();

  const { session, dbError } = await getSession(userId);
  if (dbError) {
    await sendText(
      token,
      chatId,
      `⚠️ <b>Database Setup Incomplete</b>\n\n` +
        `Could not read <code>telegram_bot_sessions</code> in Supabase:\n` +
        `<code>${escapeHtml(dbError)}</code>\n\n` +
        `Run <code>supabase/create_telegram_vault_tables.sql</code> in Supabase SQL Editor and verify <code>SUPABASE_SERVICE_ROLE_KEY</code> on Vercel.`
    );
    return;
  }

  // Global commands available at any step
  if (/^\/(start|menu)(?:@\w+)?$/i.test(text)) {
    await sendHomeMenu(token, chatId, session);
    return;
  }

  if (/^\/cancel(?:@\w+)?$/i.test(text)) {
    await clearSession(userId);
    await sendText(
      token,
      chatId,
      '🗑️ Current book draft discarded.',
      {
        inline_keyboard: [[{ text: '➕ Publish New Book', callback_data: 'wiz:new' }]],
      }
    );
    return;
  }

  if (/^\/(new|publish)(?:@\w+)?$/i.test(text)) {
    await advanceToStep(token, chatId, userId, 'title', {});
    return;
  }

  if (/^\/vault(?:@\w+)?$/i.test(text)) {
    await sendVaultCatalog(token, chatId);
    return;
  }

  if (/^\/help(?:@\w+)?$/i.test(text)) {
    await sendGuide(token, chatId);
    return;
  }

  const currentStep: WizardStep = session?.step || 'idle';
  let draft: BookDraft = { ...(session?.draft || {}) };

  if (currentStep === 'idle') {
    await sendHomeMenu(token, chatId, session);
    return;
  }

  if (currentStep === 'publishing') {
    await sendText(token, chatId, '⏳ Still finishing your previous publish... please wait a moment.');
    return;
  }

  // Step 1: Book Title
  if (currentStep === 'title') {
    if (!text) {
      await sendText(token, chatId, 'Please send the book title as text (e.g. <code>Atomic Habits</code>).');
      return;
    }
    if (text.length > 140) {
      await sendText(token, chatId, '⚠️ Please keep the title under 140 characters.');
      return;
    }

    draft.title = text;
    const existing = await findExistingVaultBookByTitle(text);
    if (existing) {
      await sendText(
        token,
        chatId,
        `ℹ️ <b>Note:</b> "<i>${escapeHtml(existing.title)}</i>" is already in the Vault (<code>#${existing.vault_message_id}</code>). Continuing will create a new post & archive.`
      );
    }

    const nextStep: WizardStep = draft.editingSingleField ? 'preview' : 'author';
    draft.editingSingleField = false;
    await advanceToStep(token, chatId, userId, nextStep, draft);
    return;
  }

  // Step 2: Author
  if (currentStep === 'author') {
    if (!text) {
      await sendText(token, chatId, 'Please type the author name, or tap <b>⏭️ Skip Author</b>.', {
        inline_keyboard: [[{ text: '⏭️ Skip Author', callback_data: 'wiz:skip:author' }], CANCEL_ROW],
      });
      return;
    }
    draft.author = text.slice(0, 100);
    const nextStep: WizardStep = draft.editingSingleField ? 'preview' : 'description';
    draft.editingSingleField = false;
    await advanceToStep(token, chatId, userId, nextStep, draft);
    return;
  }

  // Step 3: Short Description (< 3 lines)
  if (currentStep === 'description') {
    if (!text) {
      await sendText(token, chatId, 'Please send a short 1–2 line description as text.');
      return;
    }

    const normalized = normalizeDescriptionInput(text);
    if (!isDescriptionShortEnough(normalized)) {
      const trimmedPreview = smartTruncateDescription(normalized, 180);
      draft.pendingLongDescription = trimmedPreview;
      const saved = await persistWizardState(token, chatId, userId, 'description', draft);
      if (!saved) return;

      await sendText(
        token,
        chatId,
        `📏 <b>Description is longer than 2 lines (${normalized.length} chars)</b>\n\n` +
          `To keep posts in <b>${escapeHtml(getPublishChannel())}</b> crisp (&lt; 3 lines), here is a clean auto-trimmed version:\n\n` +
          `<i>"${escapeHtml(trimmedPreview)}"</i>\n\n` +
          `Tap <b>✂️ Use Trimmed Version</b> or send a shorter rewrite directly.`,
        {
          inline_keyboard: [
            [{ text: '✂️ Use Trimmed Version', callback_data: 'wiz:trim_desc' }],
            CANCEL_ROW,
          ],
        }
      );
      return;
    }

    draft.description = normalized;
    draft.pendingLongDescription = undefined;
    const nextStep: WizardStep = draft.editingSingleField ? 'preview' : 'genre';
    draft.editingSingleField = false;
    await advanceToStep(token, chatId, userId, nextStep, draft);
    return;
  }

  // Step 4: Genres (multi-select toggle + custom genres)
  if (currentStep === 'genre') {
    if (!text) {
      await sendText(
        token,
        chatId,
        'Please type custom genre name(s) (e.g. <code>Stoicism, Leadership</code>) or use the buttons above.'
      );
      return;
    }

    const updatedDraft = applySelectedGenres(
      draft,
      mergeCustomGenres(getSelectedGenres(draft), text)
    );
    const saved = await persistWizardState(token, chatId, userId, 'genre', updatedDraft);
    if (!saved) return;

    const screen = buildGenrePickerScreen(updatedDraft);
    await sendText(token, chatId, screen.text, screen.replyMarkup);
    return;
  }

  // Step 5: Rating (any number 0 to 5 accepted)
  if (currentStep === 'rating') {
    const parsed = text ? parseRatingInput(text) : null;
    if (!parsed) {
      await sendText(
        token,
        chatId,
        '⚠️ Please send any number between <code>0</code> and <code>5</code> (e.g. <code>4.65</code>, <code>3.8</code>, <code>0.5</code>, or <code>5</code>), or tap a preset button.'
      );
      return;
    }
    draft.rating = parsed;
    const nextStep: WizardStep = draft.editingSingleField ? 'preview' : 'cover';
    draft.editingSingleField = false;
    await advanceToStep(token, chatId, userId, nextStep, draft);
    return;
  }

  // Step 6: Cover Photo
  if (currentStep === 'cover') {
    if (message.photo && message.photo.length > 0) {
      draft.coverPhotoFileId = message.photo[message.photo.length - 1].file_id;
      draft.coverUrl = undefined;
      draft.coverSourceLabel = 'Uploaded Photo';
    } else if (/^https:\/\/\S+$/i.test(text)) {
      draft.coverUrl = text;
      draft.coverPhotoFileId = undefined;
      draft.coverSourceLabel = 'Image URL';
    } else if (message.document && /^image\//i.test(message.document.mime_type || '')) {
      await sendText(
        token,
        chatId,
        `🖼️ Please send the cover as a regular <b>Photo</b> (uncheck "Send without compression"), or tap <b>🔍 Auto-Find Cover</b>.`,
        {
          inline_keyboard: [
            [{ text: '🔍 Auto-Find Cover', callback_data: 'wiz:find_cover' }],
            [{ text: '⏭️ Skip Cover', callback_data: 'wiz:skip:cover' }],
          ],
        }
      );
      return;
    } else {
      await sendText(
        token,
        chatId,
        'Please send a <b>Photo</b>, paste an <code>https://</code> image link, or use the buttons below.',
        {
          inline_keyboard: [
            [{ text: '🔍 Auto-Find Cover', callback_data: 'wiz:find_cover' }],
            [{ text: '⏭️ Skip Cover', callback_data: 'wiz:skip:cover' }, ...CANCEL_ROW],
          ],
        }
      );
      return;
    }

    const nextStep: WizardStep = draft.editingSingleField ? 'preview' : 'file';
    draft.editingSingleField = false;
    await advanceToStep(token, chatId, userId, nextStep, draft);
    return;
  }

  // Step 7: Book Document Upload
  if (currentStep === 'file') {
    if (!message.document || !message.document.file_id) {
      await sendText(
        token,
        chatId,
        '📎 Please attach the downloadable book file as a <b>Document</b> (PDF, EPUB, MOBI, etc.).'
      );
      return;
    }

    draft.bookFileId = message.document.file_id;
    draft.bookFileName = message.document.file_name || `${draft.title || 'book'}.pdf`;
    draft.bookMimeType = message.document.mime_type || '';
    draft.bookFileSize = message.document.file_size;
    draft.editingSingleField = false;

    await advanceToStep(token, chatId, userId, 'preview', draft);
    return;
  }

  // On Preview step, remind admin to use preview buttons or type /cancel
  if (currentStep === 'preview') {
    await sendText(
      token,
      chatId,
      `Your post preview is ready above — tap <b>🚀 Publish to ${escapeHtml(
        getPublishChannel()
      )}</b> or choose any <b>✏️ Edit</b> button.\n<i>Need a clean slate? Send /cancel.</i>`
    );
    void adminTag;
  }
}

async function handleAuthorizedCallback(
  token: string,
  cb: TelegramCallbackQuery
): Promise<void> {
  const userId = String(cb.from.id);
  const chatId = cb.message?.chat.id || cb.from.id;
  const adminTag = cb.from.username
    ? `@${cb.from.username}`
    : `${cb.from.first_name || 'Admin'} (${userId})`;
  const data = cb.data || '';

  const { session, dbError } = await getSession(userId);
  if (dbError) {
    await answerCallback(token, cb.id, 'Database setup error. Run SQL schema first.', true);
    return;
  }

  if (data === 'wiz:new') {
    await answerCallback(token, cb.id);
    await clearInlineButtons(token, chatId, cb.message?.message_id);
    await advanceToStep(token, chatId, userId, 'title', {});
    return;
  }

  if (data === 'wiz:resume') {
    await answerCallback(token, cb.id);
    const step = session?.step && session.step !== 'idle' ? session.step : 'title';
    const draft = session?.draft || {};
    await advanceToStep(token, chatId, userId, step, draft);
    return;
  }

  if (data === 'wiz:cancel') {
    await answerCallback(token, cb.id, 'Draft discarded.');
    await clearInlineButtons(token, chatId, cb.message?.message_id);
    await clearSession(userId);
    await sendText(token, chatId, '🗑️ Draft discarded. Ready whenever you want to publish a new book.', {
      inline_keyboard: [[{ text: '➕ Publish New Book', callback_data: 'wiz:new' }]],
    });
    return;
  }

  if (data === 'wiz:vault') {
    await answerCallback(token, cb.id);
    await sendVaultCatalog(token, chatId);
    return;
  }

  if (data === 'wiz:guide') {
    await answerCallback(token, cb.id);
    await sendGuide(token, chatId);
    return;
  }

  let draft: BookDraft = { ...(session?.draft || {}) };

  if (data === 'wiz:trim_desc') {
    if (!draft.pendingLongDescription) {
      await answerCallback(token, cb.id, 'No pending description found — please send text again.', true);
      return;
    }
    await answerCallback(token, cb.id, 'Trimmed cleanly!');
    await clearInlineButtons(token, chatId, cb.message?.message_id);
    draft.description = draft.pendingLongDescription;
    draft.pendingLongDescription = undefined;
    const nextStep: WizardStep = draft.editingSingleField ? 'preview' : 'genre';
    draft.editingSingleField = false;
    await advanceToStep(token, chatId, userId, nextStep, draft);
    return;
  }

  if (data.startsWith('wiz:gt:')) {
    const idx = Number(data.slice('wiz:gt:'.length));
    const genreName = Number.isInteger(idx) ? GENRE_PRESETS[idx] : undefined;
    if (!genreName) {
      await answerCallback(token, cb.id);
      return;
    }

    const current = getSelectedGenres(draft);
    const exists = current.some((g) => g.toLowerCase() === genreName.toLowerCase());
    const nextList = exists
      ? current.filter((g) => g.toLowerCase() !== genreName.toLowerCase())
      : [...current, genreName];

    const updatedDraft = applySelectedGenres(draft, nextList);
    const saved = await persistWizardState(token, chatId, userId, 'genre', updatedDraft);
    if (!saved) {
      await answerCallback(token, cb.id);
      return;
    }

    await answerCallback(token, cb.id, exists ? `Removed ${genreName}` : `Added ${genreName}`);
    const screen = buildGenrePickerScreen(updatedDraft);
    if (cb.message?.message_id) {
      const edited = await editText(
        token,
        chatId,
        cb.message.message_id,
        screen.text,
        screen.replyMarkup
      );
      if (!edited) {
        await sendText(token, chatId, screen.text, screen.replyMarkup);
      }
    } else {
      await sendText(token, chatId, screen.text, screen.replyMarkup);
    }
    return;
  }

  if (data.startsWith('wiz:gr:')) {
    const idx = Number(data.slice('wiz:gr:'.length));
    const current = getSelectedGenres(draft);
    const removedName = Number.isInteger(idx) ? current[idx] : undefined;
    if (!removedName) {
      await answerCallback(token, cb.id);
      return;
    }

    const nextList = current.filter((_, i) => i !== idx);
    const updatedDraft = applySelectedGenres(draft, nextList);
    const saved = await persistWizardState(token, chatId, userId, 'genre', updatedDraft);
    if (!saved) {
      await answerCallback(token, cb.id);
      return;
    }

    await answerCallback(token, cb.id, `Removed ${removedName}`);
    const screen = buildGenrePickerScreen(updatedDraft);
    if (cb.message?.message_id) {
      await editText(token, chatId, cb.message.message_id, screen.text, screen.replyMarkup);
    }
    return;
  }

  if (data === 'wiz:genre_clear') {
    const updatedDraft = applySelectedGenres(draft, []);
    const saved = await persistWizardState(token, chatId, userId, 'genre', updatedDraft);
    await answerCallback(token, cb.id, 'Cleared all genres');
    if (!saved) return;

    const screen = buildGenrePickerScreen(updatedDraft);
    if (cb.message?.message_id) {
      await editText(token, chatId, cb.message.message_id, screen.text, screen.replyMarkup);
    }
    return;
  }

  if (data === 'wiz:genre_custom') {
    await answerCallback(token, cb.id);
    await sendText(
      token,
      chatId,
      `✍️ <b>Add Custom Genre(s)</b>\n\n` +
        `Type one genre or several separated by commas (e.g. <code>Stoicism</code> or <code>Neuroscience, Habits</code>).\n` +
        `They will be added right to your selected list.`,
      {
        force_reply: true,
        input_field_placeholder: 'e.g. Stoicism, Leadership',
      }
    );
    return;
  }

  if (data === 'wiz:genre_done') {
    const selected = getSelectedGenres(draft);
    if (selected.length === 0) {
      await answerCallback(
        token,
        cb.id,
        'Pick or type at least one genre first, or tap Skip Genres.',
        true
      );
      return;
    }

    await answerCallback(token, cb.id, `Saved ${selected.length} genre${selected.length > 1 ? 's' : ''}!`);
    await clearInlineButtons(token, chatId, cb.message?.message_id);
    const updatedDraft = applySelectedGenres(draft, selected);
    const nextStep: WizardStep = updatedDraft.editingSingleField ? 'preview' : 'rating';
    updatedDraft.editingSingleField = false;
    await advanceToStep(token, chatId, userId, nextStep, updatedDraft);
    return;
  }

  if (data.startsWith('wiz:genre:')) {
    const genre = data.slice('wiz:genre:'.length);
    const updatedDraft = applySelectedGenres(draft, [...getSelectedGenres(draft), genre]);
    const saved = await persistWizardState(token, chatId, userId, 'genre', updatedDraft);
    await answerCallback(token, cb.id, `Added ${genre}`);
    if (saved && cb.message?.message_id) {
      const screen = buildGenrePickerScreen(updatedDraft);
      await editText(token, chatId, cb.message.message_id, screen.text, screen.replyMarkup);
    }
    return;
  }

  if (data === 'wiz:rating_custom') {
    await answerCallback(token, cb.id);
    await sendText(
      token,
      chatId,
      `✍️ <b>Enter Custom Rating</b>\n\n` +
        `Type any score between <code>0</code> and <code>5</code> (for example: <code>4.65</code>, <code>3.8</code>, <code>0.5</code>, or <code>5</code>).`,
      {
        force_reply: true,
        input_field_placeholder: 'Enter number 0 to 5 (e.g. 4.65)',
      }
    );
    return;
  }

  if (data.startsWith('wiz:rating:')) {
    const score = data.slice('wiz:rating:'.length);
    await answerCallback(token, cb.id, `Rating: ${score}/5`);
    await clearInlineButtons(token, chatId, cb.message?.message_id);
    draft.rating = `${score}/5`;
    const nextStep: WizardStep = draft.editingSingleField ? 'preview' : 'cover';
    draft.editingSingleField = false;
    await advanceToStep(token, chatId, userId, nextStep, draft);
    return;
  }

  if (data === 'wiz:find_cover') {
    await answerCallback(token, cb.id, 'Searching Open Library covers...');
    const foundUrl = await findOpenLibraryCover(draft.title || '', draft.author);
    if (!foundUrl) {
      await sendText(
        token,
        chatId,
        '🔍 No high-resolution cover found on Open Library for that title. Please upload a photo directly or tap <b>⏭️ Skip Cover</b>.',
        {
          inline_keyboard: [[{ text: '⏭️ Skip Cover', callback_data: 'wiz:skip:cover' }], CANCEL_ROW],
        }
      );
      return;
    }

    await clearInlineButtons(token, chatId, cb.message?.message_id);
    draft.coverUrl = foundUrl;
    draft.coverPhotoFileId = undefined;
    draft.coverSourceLabel = 'Open Library Cover';

    await sendText(token, chatId, '✅ Found a matching book cover on Open Library!');
    const nextStep: WizardStep = draft.editingSingleField ? 'preview' : 'file';
    draft.editingSingleField = false;
    await advanceToStep(token, chatId, userId, nextStep, draft);
    return;
  }

  if (data.startsWith('wiz:skip:')) {
    const field = data.slice('wiz:skip:'.length);
    await answerCallback(token, cb.id, `Skipped ${field}`);
    await clearInlineButtons(token, chatId, cb.message?.message_id);

    let nextStep: WizardStep = 'preview';
    if (field === 'author') {
      draft.author = undefined;
      nextStep = draft.editingSingleField ? 'preview' : 'description';
    } else if (field === 'genre') {
      draft.genre = undefined;
      draft.genres = [];
      nextStep = draft.editingSingleField ? 'preview' : 'rating';
    } else if (field === 'rating') {
      draft.rating = undefined;
      nextStep = draft.editingSingleField ? 'preview' : 'cover';
    } else if (field === 'cover') {
      draft.coverPhotoFileId = undefined;
      draft.coverUrl = undefined;
      nextStep = draft.editingSingleField ? 'preview' : 'file';
    }

    draft.editingSingleField = false;
    await advanceToStep(token, chatId, userId, nextStep, draft);
    return;
  }

  if (data.startsWith('wiz:edit:')) {
    const targetStep = data.slice('wiz:edit:'.length) as WizardStep;
    const editableSteps: WizardStep[] = [
      'title',
      'author',
      'description',
      'genre',
      'rating',
      'cover',
      'file',
    ];
    if (!editableSteps.includes(targetStep)) {
      await answerCallback(token, cb.id);
      return;
    }

    await answerCallback(token, cb.id);
    draft.editingSingleField = true;
    await advanceToStep(token, chatId, userId, targetStep, draft);
    return;
  }

  if (data === 'wiz:publish') {
    if (session?.step === 'publishing') {
      await answerCallback(token, cb.id, 'Already publishing — please wait!', true);
      return;
    }
    await answerCallback(token, cb.id, 'Uploading to Vault & publishing to channel...');
    await clearInlineButtons(token, chatId, cb.message?.message_id);
    await executePublish(token, chatId, userId, adminTag, draft);
    return;
  }

  await answerCallback(token, cb.id);
}

async function sendVaultCatalog(token: string, chatId: number | string): Promise<void> {
  const deliveryBot = getDeliveryBotUsername();
  const { ok, books, error } = await listRecentVaultBooks(10);

  if (!ok) {
    await sendText(
      token,
      chatId,
      `⚠️ Could not load Vault catalog: <code>${escapeHtml(error || 'Supabase unavailable')}</code>`
    );
    return;
  }

  if (books.length === 0) {
    await sendText(
      token,
      chatId,
      `📦 <b>Vault Catalog is empty</b>\n\nUse <code>/new</code> to upload your first book to Vault &amp; ${escapeHtml(getPublishChannel())}.`,
      { inline_keyboard: [[{ text: '➕ Publish New Book', callback_data: 'wiz:new' }]] }
    );
    return;
  }

  const lines = books.map((b, i) => {
    const cta = buildDownloadCtaUrl(deliveryBot, b.vault_message_id);
    const authorPart = b.author ? ` — <i>${escapeHtml(b.author)}</i>` : '';
    const formatPart = b.format ? ` [${escapeHtml(b.format)}]` : '';
    return `${i + 1}. <b>${escapeHtml(b.title)}</b>${authorPart}${formatPart}\n   📦 Vault <code>#${b.vault_message_id}</code> · <a href="${cta}">Download Link</a>`;
  });

  await sendText(
    token,
    chatId,
    `📦 <b>Latest Vault Books (${books.length})</b>\n\n${lines.join('\n\n')}`,
    { inline_keyboard: [[{ text: '➕ Publish New Book', callback_data: 'wiz:new' }]] },
    true
  );
}

async function sendGuide(token: string, chatId: number | string): Promise<void> {
  const publishChannel = getPublishChannel();
  const deliveryBot = getDeliveryBotUsername();

  await sendText(
    token,
    chatId,
    `ℹ️ <b>Liread Studio Quick Guide</b>\n\n` +
      `<b>1. How publishing works:</b>\n` +
      `Send <code>/new</code> and answer each short prompt (Title, Author, &lt;3 line Hook, Genre, Rating, Cover, Book File).\n\n` +
      `<b>2. Live Preview &amp; Editing:</b>\n` +
      `Before anything goes public, you get an exact preview where you can tweak any single field without restarting.\n\n` +
      `<b>3. Automatic Vault Sync:</b>\n` +
      `When you tap <b>🚀 Publish</b>, your book file is archived to your private Vault channel, indexed in Supabase, and posted to <b>${escapeHtml(
        publishChannel
      )}</b> with a direct button to <b>@${escapeHtml(deliveryBot)}</b>.`,
    { inline_keyboard: [[{ text: '➕ Publish New Book', callback_data: 'wiz:new' }]] }
  );
}

// ============================================================================
// SERVERLESS HTTP HANDLER (GET DIAGNOSTICS & POST WEBHOOK)
// ============================================================================

export default async function handler(req: any, res?: any) {
  const respondJson = (data: any, status = 200) => {
    if (res && typeof res.status === 'function') {
      return res.status(status).json(data);
    }
    return new Response(JSON.stringify(data, null, 2), {
      status,
      headers: { 'Content-Type': 'application/json' },
    });
  };

  if (req.method === 'GET') {
    const rawUrl = req.url || '';
    const origin = resolveWebhookOrigin(req);
    const parsedUrl = new URL(rawUrl, origin);
    const isSetupRequested =
      parsedUrl.searchParams.get('setup') === '1' ||
      parsedUrl.searchParams.get('set_webhook') === '1';

    const botToken = (process.env.TELEGRAM_ASSISTANT_BOT_TOKEN || '').trim();
    const vaultChannelId = (process.env.TELEGRAM_VAULT_CHANNEL_ID || '').trim();
    const publishChannel = getPublishChannel();
    const deliveryBot = getDeliveryBotUsername();
    const adminIds = parseAdminIds();
    const { url: supabaseUrl, serviceKey } = getSupabaseConfig();

    if (isSetupRequested) {
      if (!botToken) {
        return respondJson(
          {
            ok: false,
            error: 'TELEGRAM_ASSISTANT_BOT_TOKEN is not set on Vercel.',
            hint: 'Create a second bot via @BotFather, add TELEGRAM_ASSISTANT_BOT_TOKEN in Vercel Environment Variables, and redeploy.',
          },
          400
        );
      }

      const webhookUrl = `${origin}/api/telegram-assistant`;
      const webhookSecret =
        process.env.TELEGRAM_ASSISTANT_WEBHOOK_SECRET || process.env.TELEGRAM_WEBHOOK_SECRET;

      const setWebhookUrl = new URL(`https://api.telegram.org/bot${botToken}/setWebhook`);
      setWebhookUrl.searchParams.set('url', webhookUrl);
      setWebhookUrl.searchParams.set('allowed_updates', JSON.stringify(['message', 'callback_query']));
      if (webhookSecret) {
        setWebhookUrl.searchParams.set('secret_token', webhookSecret);
      }

      const tgRes = await fetch(setWebhookUrl.toString());
      const tgData = await tgRes.json().catch(() => null);

      await tgCall(botToken, 'setMyCommands', {
        commands: [
          { command: 'start', description: 'Open Liread Channel Studio menu' },
          { command: 'new', description: 'Publish a new book to channel & Vault' },
          { command: 'vault', description: 'View recent books stored in Vault' },
          { command: 'cancel', description: 'Discard the current book draft' },
          { command: 'help', description: 'Show quick formatting & workflow guide' },
        ],
      });

      const meResp = await tgCall(botToken, 'getMe', {});
      const botId = meResp.result?.id;

      // Probe Vault channel permissions
      let vaultReady = false;
      let vaultNote = vaultChannelId ? 'Unable to verify Vault channel.' : 'TELEGRAM_VAULT_CHANNEL_ID is missing.';
      if (vaultChannelId && botId) {
        for (const chId of formatVaultChatId(vaultChannelId)) {
          const member = await tgCall(botToken, 'getChatMember', {
            chat_id: chId,
            user_id: botId,
          });
          if (member.ok && member.result) {
            const st = member.result.status;
            vaultReady = st === 'administrator' || st === 'creator';
            vaultNote = vaultReady
              ? `Ready (${st} in Vault)`
              : `Bot status in Vault is '${st}'. Promote it to Administrator with Post Messages right.`;
            break;
          }
          vaultNote = member.description || vaultNote;
        }
      }

      // Probe Publish channel permissions
      let channelReady = false;
      let channelNote = `Unable to verify ${publishChannel}.`;
      if (botId) {
        const member = await tgCall(botToken, 'getChatMember', {
          chat_id: publishChannel,
          user_id: botId,
        });
        if (member.ok && member.result) {
          const st = member.result.status;
          const canPost = st === 'creator' || Boolean(member.result.can_post_messages);
          channelReady = (st === 'administrator' || st === 'creator') && canPost;
          channelNote = channelReady
            ? `Ready (${st} with Post Messages in ${publishChannel})`
            : `Bot status in ${publishChannel} is '${st}'. Ensure it is Administrator with Post Messages enabled.`;
        } else {
          channelNote = member.description || channelNote;
        }
      }

      // Probe Supabase with a genuine write + read-back + cleanup round-trip
      const keyDiagnostic = inspectSupabaseKey(serviceKey);
      const writeProbe = await saveSession('setup_probe', 'idle', {});
      const readProbe = writeProbe.ok ? await getSession('setup_probe') : { session: null };
      if (writeProbe.ok) {
        await supabaseRequest(
          `telegram_bot_sessions?id=eq.${encodeURIComponent(sessionKey('setup_probe'))}`,
          { method: 'DELETE' }
        );
      }
      const vaultTableProbe = await supabaseRequest('telegram_vault_books?select=id&limit=1');
      const supabaseReady = Boolean(
        writeProbe.ok && readProbe.session?.id === sessionKey('setup_probe') && vaultTableProbe.ok
      );

      return respondJson({
        ok: Boolean(tgData?.ok || tgData?.error_code === 429),
        webhook_url: webhookUrl,
        assistant_bot: meResp.result?.username ? `@${meResp.result.username}` : null,
        delivery_bot: `@${deliveryBot}`,
        publish_channel: publishChannel,
        checks: {
          webhook_registered: Boolean(tgData?.ok || tgData?.error_code === 429),
          admin_ids_configured: adminIds.size > 0,
          admin_count: adminIds.size,
          vault_channel_ready: vaultReady,
          vault_note: vaultNote,
          publish_channel_ready: channelReady,
          publish_channel_note: channelNote,
          supabase_ready: supabaseReady,
          supabase_key_type: keyDiagnostic,
          supabase_note: supabaseReady
            ? 'telegram_bot_sessions write/read round-trip and telegram_vault_books succeeded.'
            : writeProbe.error ||
              vaultTableProbe.error ||
              describeKeyDiagnostic(keyDiagnostic),
        },
        telegram_response: tgData,
      });
    }

    return respondJson({
      status: 'active',
      service: 'Liread Assistant Publisher Bot',
      assistant_bot_token_configured: Boolean(botToken),
      admin_count: adminIds.size,
      publish_channel: publishChannel,
      delivery_bot: `@${deliveryBot}`,
      vault_configured: Boolean(vaultChannelId),
      supabase_configured: Boolean(supabaseUrl && serviceKey),
      setup_instruction: `Visit ${origin}/api/telegram-assistant?setup=1 to register webhook and verify permissions.`,
    });
  }

  if (req.method !== 'POST') {
    return respondJson({ error: 'Method Not Allowed' }, 405);
  }

  const botToken = (process.env.TELEGRAM_ASSISTANT_BOT_TOKEN || '').trim();
  if (!botToken) {
    console.error('[telegram-assistant] Missing TELEGRAM_ASSISTANT_BOT_TOKEN');
    return respondJson({ ok: true });
  }

  const webhookSecret =
    process.env.TELEGRAM_ASSISTANT_WEBHOOK_SECRET || process.env.TELEGRAM_WEBHOOK_SECRET;
  if (webhookSecret) {
    const incomingSecret = req.headers?.['x-telegram-bot-api-secret-token'];
    if (incomingSecret !== webhookSecret) {
      return respondJson({ error: 'Unauthorized' }, 401);
    }
  }

  const update: TelegramUpdate =
    typeof req.body === 'string' ? JSON.parse(req.body) : req.body || {};

  const adminIds = parseAdminIds();

  // Route callback queries
  if (update.callback_query) {
    const cb = update.callback_query;
    const chatType = cb.message?.chat?.type || 'private';
    if (chatType !== 'private') {
      return respondJson({ ok: true });
    }
    const senderId = String(cb.from.id);
    if (!adminIds.has(senderId)) {
      await answerCallback(
        botToken,
        cb.id,
        '🔒 Private Assistant Bot: Only authorized Liread admins can use this studio.',
        true
      );
      return respondJson({ ok: true });
    }
    await handleAuthorizedCallback(botToken, cb);
    return respondJson({ ok: true });
  }

  const message = update.message;
  if (!message) {
    return respondJson({ ok: true });
  }

  // Only operate inside private 1-on-1 DM chats with admins
  if (message.chat.type && message.chat.type !== 'private') {
    return respondJson({ ok: true });
  }

  const senderId = String(message.from?.id || message.chat.id);
  if (!adminIds.has(senderId)) {
    const deliveryBot = getDeliveryBotUsername();
    const publishChannel = getPublishChannel();
    const setupHint =
      adminIds.size === 0
        ? `\n\n<i>Admin setup note: Add ID <code>${escapeHtml(
            senderId
          )}</code> to <code>TELEGRAM_ADMIN_IDS</code> on Vercel to unlock studio access.</i>`
        : '';

    await sendText(
      botToken,
      message.chat.id,
      `🔒 <b>Private Publishing Studio</b>\n\n` +
        `This assistant bot is strictly for Liread channel admins.\n\n` +
        `📚 Looking to download books? Open <b>@${escapeHtml(deliveryBot)}</b> or browse <b>${escapeHtml(
          publishChannel
        )}</b>.\n\n` +
        `Your Telegram ID: <code>${escapeHtml(senderId)}</code>${setupHint}`
    );
    return respondJson({ ok: true });
  }

  await handleAuthorizedMessage(botToken, message);
  return respondJson({ ok: true });
}
