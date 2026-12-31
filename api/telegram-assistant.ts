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
  | 'analyzing'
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

type AiProviderKind = 'gemini' | 'openai' | 'groq' | 'openrouter';

interface AiProviderConfig {
  provider: AiProviderKind;
  apiKey: string;
  model: string;
}

const DEFAULT_GEMINI_MODEL = 'gemini-3.5-flash-lite';

function getAiProviderConfig(): AiProviderConfig | null {
  const geminiKey = cleanEnvValue(
    process.env.GEMINI_API_KEY ||
      process.env.GOOGLE_GEMINI_API_KEY ||
      process.env.GOOGLE_AI_API_KEY
  );
  if (geminiKey) {
    return {
      provider: 'gemini',
      apiKey: geminiKey,
      model: cleanEnvValue(process.env.TELEGRAM_ASSISTANT_GEMINI_MODEL) || DEFAULT_GEMINI_MODEL,
    };
  }

  const openaiKey = cleanEnvValue(process.env.OPENAI_API_KEY);
  if (openaiKey) {
    return {
      provider: 'openai',
      apiKey: openaiKey,
      model: cleanEnvValue(process.env.TELEGRAM_ASSISTANT_OPENAI_MODEL) || 'gpt-4o-mini',
    };
  }

  const groqKey = cleanEnvValue(process.env.GROQ_API_KEY);
  if (groqKey) {
    return {
      provider: 'groq',
      apiKey: groqKey,
      model: cleanEnvValue(process.env.TELEGRAM_ASSISTANT_GROQ_MODEL) || 'llama-3.3-70b-versatile',
    };
  }

  const openRouterKey = cleanEnvValue(process.env.OPENROUTER_API_KEY);
  if (openRouterKey) {
    return {
      provider: 'openrouter',
      apiKey: openRouterKey,
      model: cleanEnvValue(process.env.TELEGRAM_ASSISTANT_OPENROUTER_MODEL) || 'google/gemini-2.0-flash-001',
    };
  }

  return null;
}

function getGoogleBooksApiKey(): string {
  return cleanEnvValue(
    process.env.GOOGLE_BOOKS_API_KEY ||
      process.env.GOOGLE_API_KEY ||
      process.env.GOOGLE_CLOUD_API_KEY
  );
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
    .replace(/['’`]/g, '')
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
  // Preserve the admin's intended paragraph breaks and line formatting cleanly.
  return raw.replace(/\r\n/g, '\n').trim();
}

function smartTruncateDescription(text: string, maxLen: number): string {
  if (text.length <= maxLen) return text;
  if (maxLen <= 1) return text.slice(0, Math.max(0, maxLen));

  const slice = text.slice(0, maxLen - 1);
  // Prefer ending cleanly at a newline or sentence boundary if it preserves most of the text
  const lastBreak = Math.max(
    slice.lastIndexOf('\n'),
    slice.lastIndexOf('. '),
    slice.lastIndexOf('! '),
    slice.lastIndexOf('? ')
  );
  if (lastBreak >= Math.floor(maxLen * 0.55)) {
    const keepEnd = slice[lastBreak] === '\n' ? lastBreak : lastBreak + 1;
    return `${slice.slice(0, keepEnd).trimEnd()}…`;
  }

  const lastSpace = slice.lastIndexOf(' ');
  const trimmed = lastSpace > 40 ? slice.slice(0, lastSpace) : slice;
  return `${trimmed.replace(/[,;:\-]+$/, '').trimEnd()}…`;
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
    const clean = item.trim();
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

  const specLines: string[] = [];
  if (draft.genre) {
    specLines.push(`🏷️ <b>Genre:</b> ${escapeHtml(draft.genre)}`);
  }
  if (draft.rating) {
    specLines.push(`⭐ <b>Rating:</b> ${escapeHtml(draft.rating)}`);
  }
  const format = inferBookFormat(draft.bookFileName, draft.bookMimeType);
  const sizeLabel = formatFileSize(draft.bookFileSize);
  specLines.push(
    sizeLabel
      ? `📄 <b>Format:</b> ${escapeHtml(format)} · ${escapeHtml(sizeLabel)}`
      : `📄 <b>Format:</b> ${escapeHtml(format)}`
  );

  const descBlock = draft.description ? `\n\n${escapeHtml(draft.description)}` : '';
  const metaBlock = `\n\n<blockquote>${specLines.join('\n')}</blockquote>`;

  const full = `${titleLine}${authorLine}${descBlock}${metaBlock}`;
  if (full.length <= maxLength) return full;

  // Safeguard strictly for Telegram Bot API hard limits (1024 sendPhoto caption / 4096 sendMessage text)
  // without breaking HTML entities/tags.
  if (draft.description) {
    let budget = Math.max(0, maxLength - titleLine.length - authorLine.length - metaBlock.length - 4);
    while (budget > 20) {
      const candidateDesc = smartTruncateDescription(draft.description, budget);
      const candidate = `${titleLine}${authorLine}\n\n${escapeHtml(candidateDesc)}${metaBlock}`;
      if (candidate.length <= maxLength) {
        return candidate;
      }
      budget = Math.floor(budget * 0.85) - 10;
    }
  }

  const withoutDesc = `${titleLine}${authorLine}${metaBlock}`;
  if (withoutDesc.length <= maxLength) return withoutDesc;

  const plainMeta = `\n\n${specLines.map((line) => line.replace(/<\/?b>/g, '')).join('\n')}`;
  const fallback = `${titleLine}${authorLine}${plainMeta}`;
  if (fallback.length <= maxLength) return fallback;
  return `📖 <b>${escapeHtml((draft.title || 'Untitled Book').slice(0, Math.max(20, maxLength - 20)))}</b>`;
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
    (updatedDraft.coverPhotoFileId !== draft.coverPhotoFileId ||
      updatedDraft.coverUrl !== draft.coverUrl)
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
    return { ok: false, data: null, error: 'Missing Supabase service credentials' };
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
): Promise<{ ok: boolean; count: number; status?: number }> {
  const { url, serviceKey } = getSupabaseConfig();
  if (!url || !serviceKey) return { ok: false, count: 0 };
  try {
    const res = await fetch(`${url}/rest/v1/${path}`, {
      method: 'HEAD',
      headers: buildSupabaseHeaders(serviceKey, 'count=exact'),
    });
    if (!res.ok) {
      return { ok: false, count: 0, status: res.status };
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

async function logAssistantBookPublished(params: {
  userId: string;
  title: string;
  format: string;
  vaultMessageId: number;
  channelPostMessageId?: number;
  fileSize?: number;
}): Promise<void> {
  try {
    await supabaseRequest('telegram_bot_events', {
      method: 'POST',
      prefer: 'return=minimal',
      body: {
        bot_kind: 'assistant',
        event_type: 'book_published',
        source: 'assistant_publish',
        telegram_user_id: String(params.userId),
        book_title: params.title,
        book_title_normalized: normalizeTitle(params.title),
        book_format: params.format.toUpperCase(),
        vault_message_id: params.vaultMessageId,
        metadata: {
          channel_post_message_id: params.channelPostMessageId ?? null,
          file_size: params.fileSize ?? null,
        },
      },
    });
  } catch (err) {
    console.warn('[telegram-assistant] Non-fatal logAssistantBookPublished error:', err);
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
  const publishChannel = getPublishChannel();
  const deliveryBot = getDeliveryBotUsername();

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
    `📊 <b>LiRead Bot &amp; Library Statistics</b>\n` +
    `🤖 Delivery: <b>@${escapeHtml(deliveryBot)}</b> · 📢 Channel: <b>${escapeHtml(publishChannel)}</b>\n` +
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
    `• <b>Channel Gate (${escapeHtml(publishChannel)}):</b> <code>${formatInt(selected.gate_shown)}</code> shown · <code>${formatInt(selected.gate_verified)}</code> verified (<code>${gateRate}</code>)\n` +
    `• <b>Top Books (${escapeHtml(activeTag)}):</b>\n${topBooksSection}\n\n` +
    `<b>━━━ 📦 Vault Library &amp; Channel ━━━</b>\n` +
    `• <b>Archived Books:</b> <code>${formatInt(vault.total_books)}</code> total (<code>+${formatInt(vault.added_in_period)}</code> in ${escapeHtml(activeTag)})\n` +
    `• <b>Channel Posts:</b> <code>${formatInt(vault.channel_posts)}</code> published to ${escapeHtml(publishChannel)}\n` +
    `• <b>Formats:</b> ${formatBreakdown}\n` +
    `• <b>Archive Storage:</b> <code>${escapeHtml(formatBytesCompact(vault.total_size_bytes))}</code>` +
    telemetryNotice +
    `\n\n🕒 <i>Updated ${utcTime} UTC</i>`
  );
}

function buildStudioStatsKeyboard(activePeriod: StatsPeriod): Record<string, any> {
  const btn = (p: StatsPeriod, label: string) => ({
    text: activePeriod === p ? `• ${label} •` : label,
    callback_data: `wiz:stats:${p}`,
  });
  return {
    inline_keyboard: [
      [btn('day', 'Day'), btn('week', 'Week'), btn('month', 'Month'), btn('year', 'Year')],
      [
        btn('all', 'All Time'),
        { text: '🔄 Refresh', callback_data: `wiz:stats:${activePeriod}` },
      ],
      [
        { text: '📦 Vault Catalog', callback_data: 'wiz:vault' },
        { text: '🏠 Main Menu', callback_data: 'wiz:home' },
      ],
    ],
  };
}

async function sendOrEditStudioStats(
  token: string,
  chatId: number | string,
  period: StatsPeriod,
  editMessageId?: number
): Promise<'ok' | 'not_modified' | 'failed'> {
  const stats = await fetchBotStats(period);
  const text = formatBotStatsHtml(stats);
  const keyboard = buildStudioStatsKeyboard(period);

  if (editMessageId) {
    const edited = await editTextDetailed(token, chatId, editMessageId, text, keyboard);
    if (edited.ok) return 'ok';
    if (edited.notModified) return 'not_modified';
  }

  const sent = await sendText(token, chatId, text, keyboard, true);
  return sent.ok ? 'ok' : 'failed';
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

async function editTextDetailed(
  token: string,
  chatId: number | string,
  messageId: number,
  text: string,
  replyMarkup?: Record<string, any>
): Promise<{ ok: boolean; notModified?: boolean }> {
  const resp = await tgCall(token, 'editMessageText', {
    chat_id: chatId,
    message_id: messageId,
    text,
    parse_mode: 'HTML',
    disable_web_page_preview: true,
    ...(replyMarkup ? { reply_markup: replyMarkup } : {}),
  });
  if (resp.ok) return { ok: true };
  if (/message is not modified/i.test(resp.description || '')) {
    return { ok: false, notModified: true };
  }
  return { ok: false };
}

async function editText(
  token: string,
  chatId: number | string,
  messageId: number,
  text: string,
  replyMarkup?: Record<string, any>
): Promise<boolean> {
  const res = await editTextDetailed(token, chatId, messageId, text, replyMarkup);
  return res.ok;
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
// BOOK METADATA, VERIFIED COVER LOOKUP & AI AUTO-FILL ENGINE (OPTION 1)
// ============================================================================

interface BookCatalogCandidate {
  source: 'Google Books' | 'Apple Books' | 'Open Library';
  title: string;
  authors: string[];
  description?: string;
  categories: string[];
  averageRating?: number;
  coverUrl?: string;
  isHighResCover: boolean;
  googleVolumeId?: string;
  matchScore: number;
}

export interface AutoFillOutcome {
  draft: BookDraft;
  aiUsed: boolean;
  aiProvider?: AiProviderKind;
  aiError?: string;
  catalogSource?: string;
  coverSource?: string;
  opaqueFilename: boolean;
}

const MATCH_STOPWORDS = new Set([
  'the',
  'a',
  'an',
  'and',
  'or',
  'of',
  'in',
  'on',
  'at',
  'to',
  'for',
  'by',
  'with',
  'from',
  'as',
  'is',
  'into',
  'about',
]);

const DERIVATIVE_BOOK_REGEX =
  /\b(summary of|summary & analysis|study guide|reading guide|readers guide|reader's guide|workbook|analysis of|key takeaways|companion to|companion guide|companion|instaread|fastreads|quickread|sparknotes|cliffsnotes|bookrags|box set|boxed set|collection set|books set|omnibus|unofficial guide|graphic novel|trivia|quiz)\b/i;

const DERIVATIVE_PREFIX_REGEX =
  /^(?:the\s+|a\s+|an\s+|complete\s+)?(summary|guide|workbook|notes|review|analysis|history|making|letters|poems|companion|story behind)\s+(of|to|on|for|from|behind)\b/i;

const EXTRA_SECONDARY_TITLE_WORDS = new Set([
  'history',
  'making',
  'letters',
  'poems',
  'graphic',
  'comic',
  'manga',
  'companion',
  'workbook',
  'summary',
  'summaries',
  'guide',
  'study',
  'analysis',
  'takeaways',
  'quiz',
  'trivia',
  'flashcards',
  'box',
  'boxed',
  'collection',
  'omnibus',
  'unofficial',
  'encyclopedia',
  'handbook',
  'explained',
  'decoded',
]);

function normalizeMatchText(raw: string): string {
  return String(raw || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/['’`]/g, '')
    .replace(/[\s!"#$%&'()*+,\-./:;<=>?@[\\\]^_`{|}~–—•·«»“”‘’]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractTitleCore(raw: string): string {
  const beforeSub = String(raw || '').split(/[:(\[]/)[0] || raw;
  return normalizeMatchText(beforeSub);
}

function tokenizeSignificantWords(raw: string): string[] {
  const words = normalizeMatchText(raw).split(' ').filter(Boolean);
  const significant = words.filter((w) => w.length > 1 && !MATCH_STOPWORDS.has(w));
  return significant.length > 0 ? significant : words;
}

const NON_TERMINAL_ABBREV_REGEX =
  /(?:^|[\s(“"'(\[])(?:Mr|Mrs|Ms|Dr|Prof|Sr|Jr|St|Vol|No|Ed|Rev|Gen|Col|Lt|vs|[A-Z])$/;

function findLastRealSentenceEnd(text: string): number {
  let best = -1;
  const punctRegex = /[.!?]+(?=\s|$)/g;
  let match: RegExpExecArray | null;
  while ((match = punctRegex.exec(text)) !== null) {
    const idx = match.index;
    const prefix = text.slice(0, idx);
    if (NON_TERMINAL_ABBREV_REGEX.test(prefix)) {
      continue;
    }
    best = idx + match[0].length;
  }
  return best;
}

function trimTrailingIncompleteSentence(raw: string): string {
  const cleaned = raw.trim();
  if (!cleaned) return '';

  // Remove publisher truncation artifacts like "....", "...", "…." when falling back without AI
  if (/(?:\.{2,}|…\.?)\s*$/.test(cleaned)) {
    const withoutDots = cleaned.replace(/(?:\.{2,}|…\.?)\s*$/, '').trim();
    const lastSentenceEnd = findLastRealSentenceEnd(withoutDots);
    if (lastSentenceEnd >= Math.max(40, Math.floor(withoutDots.length * 0.3))) {
      return withoutDots.slice(0, lastSentenceEnd).trim();
    }
    return withoutDots ? `${withoutDots.replace(/[,;:\-]+$/, '').trim()}.` : '';
  }

  return cleaned;
}

function stripEditorialNoiseAndBullets(raw: string): string {
  const promotionalLinePattern =
    /^(?:\s*(?:[*•▪‣◦●○■□▸►★☆\-–—]+|\d+\.)\s*)?(?:#?\d*\s*(?:major\s+|instant\s+|international\s+|national\s+|global\s+)?(?:new york times|ny times|wall street journal|usa today|sunday times|amazon|washington post|los angeles times)\s+bestseller|more than\s+[\d.,]+\s*(?:million|thousand)\s+copies|over\s+[\d.,]+\s*(?:million|thousand)\s+copies|one of\s+(?:the\s+)?(?:new york times|time|economist|wall street journal|financial times|npr|amazon|guardian|washington post).*best\s+books|named\s+one\s+of\s+the\s+best|selected\s+by\s+.*(?:best|top)\s+(?:nonfiction|fiction|books)|presidential medal|pulitzer prize|nobel prize\s+recipient|national book award|booker prize|praise\s+for\b|winner\s+of\s+the\s+|shortlisted\s+for\s+|finalist\s+for\s+|a\s+must[- ]read\b|instant\s+bestseller\b|bestseller\s*$|coming\s+soon\b|now\s+a\s+major\s+motion\s+picture\b|the\s+subject\s+of\s+.*best[- ]?selling)/i;

  const normalizedLines = raw.replace(/\r\n/g, '\n').split('\n');
  const keptLines: string[] = [];

  for (const rawLine of normalizedLines) {
    const trimmed = rawLine.trim();
    if (!trimmed) {
      if (keptLines.length > 0 && keptLines[keptLines.length - 1] !== '') {
        keptLines.push('');
      }
      continue;
    }

    // Drop bulleted hype/accolade lines (e.g. "*Major New York Times Bestseller", "*More than 2.6 million copies sold")
    const startsWithBullet = /^(?:[*•▪‣◦●○■□▸►★☆]+|[-–—]\s+)/.test(trimmed);
    if (startsWithBullet || promotionalLinePattern.test(trimmed)) {
      continue;
    }

    // Remove stray markdown asterisks and clean spacing left behind by HTML tag stripping
    const cleanedLine = trimmed
      .replace(/\*+/g, '')
      .replace(/[ \t]{2,}/g, ' ')
      .replace(/\s+([,.;:!?])/g, '$1')
      .replace(/([(\[])\s+/g, '$1')
      .replace(/\s+([)\]])/g, '$1')
      .trim();

    if (cleanedLine) {
      keptLines.push(cleanedLine);
    }
  }

  return keptLines
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .replace(/^\n+|\n+$/g, '')
    .trim();
}

function cleanCatalogDescription(raw?: string): string | undefined {
  if (!raw) return undefined;
  const decoded = raw
    .replace(/<\s*br\s*\/?>/gi, '\n')
    .replace(/<\/\s*(p|div|li|h[1-6])\s*>/gi, '\n\n')
    .replace(/<\s*li\s*>/gi, '\n* ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  const stripped = stripEditorialNoiseAndBullets(decoded);
  const finalized = trimTrailingIncompleteSentence(stripped);
  return finalized || undefined;
}

function extractSeedFromUpload(
  fileName?: string,
  caption?: string
): { title: string; author?: string; opaque: boolean } {
  const rawCaption = (caption || '').replace(/\s+/g, ' ').trim();
  const baseFile = (fileName || '')
    .replace(/\.[a-z0-9]{2,5}$/i, '')
    .replace(
      /\b(z-?lib(\.org)?|zlib|annas?-?archive|libgen(\.[a-z]+)?|pdfdrive|oceanofpdf|epdf(\.pub)?|dokumen\.pub|1lib|retail|converted|scanned)\b/gi,
      ' '
    )
    .replace(/\[[^\]]*\]|\((?:[^)]*(?:pdf|epub|libgen|z-?lib|archive|\d{4})[^)]*)\)/gi, ' ')
    .replace(/[._]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  const sourceText = rawCaption || baseFile;
  if (!sourceText) {
    return { title: 'Untitled Book', opaque: true };
  }

  let parsedTitle = sourceText;
  let parsedAuthor: string | undefined;

  // Match "Title by Author"
  const byMatch = sourceText.match(/^(.{2,}?)\s+by\s+([^(\[]+)$/i);
  if (byMatch) {
    parsedTitle = byMatch[1].trim();
    parsedAuthor = byMatch[2].trim();
  } else {
    // Match "Title - Author" or "Title — Author"
    const dashParts = sourceText.split(/\s+[—–-]\s+/);
    if (dashParts.length === 2 && dashParts[0].trim().length >= 2 && dashParts[1].trim().length >= 2) {
      parsedTitle = dashParts[0].trim();
      parsedAuthor = dashParts[1].trim();
    } else {
      // Match "Title (Author)"
      const parenMatch = sourceText.match(/^(.{2,}?)\s*\(([^()]{3,50})\)\s*$/);
      if (parenMatch && !/^\d{4}$/.test(parenMatch[2].trim())) {
        parsedTitle = parenMatch[1].trim();
        parsedAuthor = parenMatch[2].trim();
      }
    }
  }

  const normalized = normalizeMatchText(parsedTitle);
  const opaque =
    normalized.length < 2 ||
    /^(book|ebook|document|doc|file|scan|scanned|img|image|untitled|download|final|new|pdf|epub)[\s0-9]*$/i.test(
      normalized
    ) ||
    /^\d+$/.test(normalized);

  return {
    title: parsedTitle || 'Untitled Book',
    author: parsedAuthor,
    opaque,
  };
}

function extractAuthorTokensAndInitials(authorStr: string): {
  words: string[];
  initials: string[];
} {
  const words = normalizeMatchText(authorStr).split(' ').filter(Boolean);
  const sigWords = words.filter((w) => w.length > 1 && !MATCH_STOPWORDS.has(w));
  const initials = words.map((w) => w[0]).filter(Boolean);
  return { words: sigWords, initials };
}

function scoreSingleAuthorMatch(queryAuthor: string, candAuthor: string): number {
  const q = extractAuthorTokensAndInitials(queryAuthor);
  const c = extractAuthorTokensAndInitials(candAuthor);
  if (q.words.length === 0 || c.words.length === 0) {
    // Compare initials even when an author uses initials like "J. R. R."
    if (q.initials.length >= 2 && c.initials.length >= q.initials.length) {
      const prefixMatches = q.initials.every((ch, idx) => c.initials[idx] === ch);
      if (prefixMatches) return 30;
    }
    return 0;
  }

  const candWordSet = new Set(c.words);
  const matchedWords = q.words.filter((w) => candWordSet.has(w));
  const qLast = q.words[q.words.length - 1];

  if (matchedWords.length >= q.words.length && qLast && candWordSet.has(qLast)) {
    return 40;
  }
  if (qLast && candWordSet.has(qLast)) {
    return 28;
  }

  // Handle "John Ronald Reuel" <-> "J. R. R. Tolkien" or "C. S. Lewis" <-> "Clive Staples Lewis"
  const qInitStr = q.initials.join('');
  const cInitStr = c.initials.join('');
  if (
    qInitStr.length >= 2 &&
    cInitStr.length >= 2 &&
    (cInitStr.startsWith(qInitStr) || qInitStr.startsWith(cInitStr))
  ) {
    return 32;
  }

  if (matchedWords.length > 0 && matchedWords.length === q.words.length) {
    return 18;
  }
  return matchedWords.length > 0 ? 6 : -60;
}

function scoreBookMatch(
  queryTitle: string,
  queryAuthor: string | undefined,
  candTitle: string,
  candAuthors: string[]
): number {
  if (!queryTitle || !candTitle) return -100;

  const reqFull = normalizeMatchText(queryTitle);
  const reqCore = extractTitleCore(queryTitle);
  const candFull = normalizeMatchText(candTitle);
  const candCore = extractTitleCore(candTitle);

  if (!reqCore || !candCore) return -100;

  const reqWords = tokenizeSignificantWords(reqCore);
  const candWords = tokenizeSignificantWords(candCore);
  const reqSet = new Set(reqWords);
  const candSet = new Set(candWords);

  // Disqualify derivative guides / summaries / companion / box-set books unless requested
  const queryIsDerivative =
    DERIVATIVE_BOOK_REGEX.test(queryTitle) || DERIVATIVE_PREFIX_REGEX.test(reqCore);
  const candIsDerivative =
    DERIVATIVE_BOOK_REGEX.test(candTitle) ||
    DERIVATIVE_PREFIX_REGEX.test(candCore) ||
    candAuthors.some((a) => /\b(instaread|summary|quickread|sparknotes|cliffsnotes)\b/i.test(a));

  const addedSecondaryWord = candWords.some(
    (w) => EXTRA_SECONDARY_TITLE_WORDS.has(w) && !reqSet.has(w)
  );

  if ((!queryIsDerivative && candIsDerivative) || addedSecondaryWord) {
    return -180;
  }

  let titleScore = 0;
  if (reqFull === candFull || reqCore === candCore) {
    titleScore = 85;
  } else if (
    reqCore.length >= 4 &&
    candCore.length >= 4 &&
    (candCore.startsWith(`${reqCore} `) || reqCore.startsWith(`${candCore} `))
  ) {
    titleScore = 52;
  } else {
    const overlap = reqWords.filter((w) => candSet.has(w)).length;
    const reqCoverage = reqWords.length > 0 ? overlap / reqWords.length : 0;
    const candCoverage = candWords.length > 0 ? overlap / candWords.length : 0;

    if (overlap === 0 || reqCoverage < 0.6) {
      return -80;
    }
    const extraWords = Math.max(0, candSet.size - overlap);
    titleScore = Math.round(reqCoverage * 30 + candCoverage * 22) - extraWords * 8;
    if (titleScore < 20) return -80;
  }

  let authorScore = 0;
  if (queryAuthor) {
    if (candAuthors.length === 0) {
      authorScore = -5;
    } else {
      // Primary author gets full weight; prevent wrong co-author first names from masquerading
      const primaryScore = scoreSingleAuthorMatch(queryAuthor, candAuthors[0] || '');
      const anyAuthorScores = candAuthors.map((a) => scoreSingleAuthorMatch(queryAuthor, a));
      const bestAuthorScore = Math.max(primaryScore, ...anyAuthorScores);
      authorScore = bestAuthorScore;

      // Slight canon bonus for single-author primary editions when multiple co-authored volumes exist
      if (candAuthors.length === 1 && bestAuthorScore > 0) {
        authorScore += 10;
      } else if (candAuthors.length > 1 && primaryScore < 0) {
        authorScore -= 18;
      }
    }
  } else if (candAuthors.length > 0) {
    authorScore = candAuthors.length === 1 ? 8 : 3;
  }

  return titleScore + authorScore;
}

const MIN_VERIFIED_BOOK_SCORE = 45;

async function verifyCoverImageUrl(url?: string): Promise<boolean> {
  if (!url || !/^https:\/\//i.test(url)) return false;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4500);

  try {
    let res = await fetch(url, {
      method: 'HEAD',
      redirect: 'follow',
      signal: controller.signal,
    }).catch(() => null);

    if (res && (res.status === 405 || res.status === 403 || res.status === 400)) {
      res = await fetch(url, {
        method: 'GET',
        headers: { Range: 'bytes=0-64' },
        redirect: 'follow',
        signal: controller.signal,
      }).catch(() => null);
    }

    if (!res || !res.ok) return false;
    const contentType = (res.headers.get('content-type') || '').toLowerCase();
    if (contentType && !contentType.startsWith('image/')) return false;
    const contentRange = res.headers.get('content-range') || '';
    const rangeTotalMatch = contentRange.match(/\/(\d+)$/);
    const len = rangeTotalMatch
      ? Number(rangeTotalMatch[1])
      : Number(res.headers.get('content-length') || '0');
    if (len > 0 && len < 2500) return false;
    return true;
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

function normalizeGoogleImageUrl(rawUrl?: string): string | undefined {
  if (!rawUrl) return undefined;
  return rawUrl
    .replace(/^http:\/\//i, 'https://')
    .replace(/&edge=curl/gi, '')
    .trim();
}

async function searchGoogleBooks(
  queryTitle: string,
  queryAuthor?: string
): Promise<BookCatalogCandidate[]> {
  const apiKey = getGoogleBooksApiKey();
  if (!apiKey || !queryTitle) return [];

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5500);

  try {
    const qParts = [`intitle:${queryTitle}`];
    if (queryAuthor) qParts.push(`inauthor:${queryAuthor}`);
    const url = new URL('https://www.googleapis.com/books/v1/volumes');
    url.searchParams.set('q', qParts.join(' '));
    url.searchParams.set('printType', 'books');
    url.searchParams.set('maxResults', '6');
    url.searchParams.set('key', apiKey);

    const res = await fetch(url.toString(), { signal: controller.signal });
    if (!res.ok) return [];

    const data = (await res.json().catch(() => null)) as {
      items?: Array<{
        id?: string;
        volumeInfo?: {
          title?: string;
          authors?: string[];
          description?: string;
          categories?: string[];
          averageRating?: number;
          imageLinks?: Record<string, string | undefined>;
        };
      }>;
    } | null;

    const items = Array.isArray(data?.items) ? data.items : [];
    const results: BookCatalogCandidate[] = [];

    for (const item of items) {
      const info = item.volumeInfo;
      if (!info?.title) continue;
      const authors = Array.isArray(info.authors) ? info.authors : [];
      const score = scoreBookMatch(queryTitle, queryAuthor, info.title, authors);
      if (score < MIN_VERIFIED_BOOK_SCORE) continue;

      const links = info.imageLinks || {};
      const highRes = normalizeGoogleImageUrl(links.extraLarge || links.large || links.medium);
      const thumb = normalizeGoogleImageUrl(links.small || links.thumbnail || links.smallThumbnail);

      results.push({
        source: 'Google Books',
        title: info.title,
        authors,
        description: cleanCatalogDescription(info.description),
        categories: Array.isArray(info.categories) ? info.categories : [],
        averageRating: typeof info.averageRating === 'number' ? info.averageRating : undefined,
        coverUrl: highRes || thumb,
        isHighResCover: Boolean(highRes),
        googleVolumeId: item.id,
        matchScore: score,
      });
    }

    results.sort((a, b) => b.matchScore - a.matchScore);

    // If strict inauthor query returned 0 high-confidence hits (e.g., partial author name like "John Ronald Reuel"),
    // retry once with title-only query and let strict scoreBookMatch (with initials matching) verify the match!
    if (queryAuthor && results.length === 0) {
      const titleUrl = new URL('https://www.googleapis.com/books/v1/volumes');
      titleUrl.searchParams.set('q', `intitle:${queryTitle}`);
      titleUrl.searchParams.set('printType', 'books');
      titleUrl.searchParams.set('maxResults', '8');
      titleUrl.searchParams.set('key', apiKey);
      const tRes = await fetch(titleUrl.toString(), { signal: controller.signal }).catch(() => null);
      if (tRes && tRes.ok) {
        const tData = (await tRes.json().catch(() => null)) as { items?: any[] } | null;
        for (const item of Array.isArray(tData?.items) ? tData.items : []) {
          const info = item.volumeInfo;
          if (!info?.title) continue;
          const authors = Array.isArray(info.authors) ? info.authors : [];
          const score = scoreBookMatch(queryTitle, queryAuthor, info.title, authors);
          if (score < MIN_VERIFIED_BOOK_SCORE) continue;
          const links = info.imageLinks || {};
          const highRes = normalizeGoogleImageUrl(links.extraLarge || links.large || links.medium);
          const thumb = normalizeGoogleImageUrl(links.small || links.thumbnail || links.smallThumbnail);
          results.push({
            source: 'Google Books',
            title: info.title,
            authors,
            description: cleanCatalogDescription(info.description),
            categories: Array.isArray(info.categories) ? info.categories : [],
            averageRating: typeof info.averageRating === 'number' ? info.averageRating : undefined,
            coverUrl: highRes || thumb,
            isHighResCover: Boolean(highRes),
            googleVolumeId: item.id,
            matchScore: score,
          });
        }
        results.sort((a, b) => b.matchScore - a.matchScore);
      }
    }

    // Fetch single volume detail for the top Google Books hit to unlock large/medium high-res cover when available
    const top = results[0];
    if (top && !top.isHighResCover && top.googleVolumeId) {
      const detailUrl = `https://www.googleapis.com/books/v1/volumes/${encodeURIComponent(
        top.googleVolumeId
      )}?key=${encodeURIComponent(apiKey)}`;
      const detailRes = await fetch(detailUrl, { signal: controller.signal }).catch(() => null);
      if (detailRes && detailRes.ok) {
        const detail = (await detailRes.json().catch(() => null)) as {
          volumeInfo?: { imageLinks?: Record<string, string | undefined> };
        } | null;
        const dLinks = detail?.volumeInfo?.imageLinks;
        const bestImg = normalizeGoogleImageUrl(
          dLinks?.extraLarge || dLinks?.large || dLinks?.medium
        );
        if (bestImg) {
          top.coverUrl = bestImg;
          top.isHighResCover = true;
        }
      }
    }

    return results;
  } catch {
    return [];
  } finally {
    clearTimeout(timer);
  }
}

async function searchAppleBooks(
  queryTitle: string,
  queryAuthor?: string
): Promise<BookCatalogCandidate[]> {
  if (!queryTitle) return [];
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5500);

  try {
    const term = queryAuthor ? `${queryTitle} ${queryAuthor}` : queryTitle;
    const url = new URL('https://itunes.apple.com/search');
    url.searchParams.set('term', term);
    url.searchParams.set('entity', 'ebook');
    url.searchParams.set('limit', '8');

    const res = await fetch(url.toString(), { signal: controller.signal });
    if (!res.ok) return [];

    const data = (await res.json().catch(() => null)) as {
      results?: Array<{
        trackName?: string;
        artistName?: string;
        description?: string;
        genres?: string[];
        averageUserRating?: number;
        artworkUrl100?: string;
      }>;
    } | null;

    const rows = Array.isArray(data?.results) ? data.results : [];
    const candidates: BookCatalogCandidate[] = [];

    for (const row of rows) {
      if (!row.trackName) continue;
      const authors = row.artistName ? [row.artistName] : [];
      const score = scoreBookMatch(queryTitle, queryAuthor, row.trackName, authors);
      if (score < MIN_VERIFIED_BOOK_SCORE) continue;

      const coverUrl = row.artworkUrl100
        ? row.artworkUrl100
            .replace(/^http:\/\//i, 'https://')
            .replace(/\/\d+x\d+bb\.(jpg|jpeg|png|webp)$/i, '/600x600bb.$1')
        : undefined;

      candidates.push({
        source: 'Apple Books',
        title: row.trackName,
        authors,
        description: cleanCatalogDescription(row.description),
        categories: Array.isArray(row.genres)
          ? row.genres.filter((g) => g && g.toLowerCase() !== 'books')
          : [],
        averageRating: typeof row.averageUserRating === 'number' ? row.averageUserRating : undefined,
        coverUrl,
        isHighResCover: Boolean(coverUrl),
        matchScore: score,
      });
    }

    candidates.sort((a, b) => b.matchScore - a.matchScore);
    return candidates;
  } catch {
    return [];
  } finally {
    clearTimeout(timer);
  }
}

async function searchOpenLibrary(
  queryTitle: string,
  queryAuthor?: string
): Promise<BookCatalogCandidate[]> {
  if (!queryTitle) return [];
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5500);

  try {
    const params = new URLSearchParams({
      title: queryTitle,
      limit: '6',
      fields: 'title,author_name,cover_i,ratings_average,subject',
    });
    if (queryAuthor) {
      params.set('author', queryAuthor);
    }

    const res = await fetch(`https://openlibrary.org/search.json?${params.toString()}`, {
      signal: controller.signal,
    });
    if (!res.ok) return [];

    const data = (await res.json().catch(() => null)) as {
      docs?: Array<{
        title?: string;
        author_name?: string[];
        cover_i?: number;
        ratings_average?: number;
        subject?: string[];
      }>;
    } | null;

    const docs = Array.isArray(data?.docs) ? data.docs : [];
    const candidates: BookCatalogCandidate[] = [];

    for (const doc of docs) {
      if (!doc.title) continue;
      const authors = Array.isArray(doc.author_name) ? doc.author_name : [];
      const score = scoreBookMatch(queryTitle, queryAuthor, doc.title, authors);
      if (score < MIN_VERIFIED_BOOK_SCORE) continue;

      const coverUrl = doc.cover_i
        ? `https://covers.openlibrary.org/b/id/${doc.cover_i}-L.jpg?default=false`
        : undefined;

      candidates.push({
        source: 'Open Library',
        title: doc.title,
        authors,
        categories: Array.isArray(doc.subject) ? doc.subject.slice(0, 8) : [],
        averageRating: typeof doc.ratings_average === 'number' ? doc.ratings_average : undefined,
        coverUrl,
        isHighResCover: Boolean(coverUrl),
        matchScore: score,
      });
    }

    candidates.sort((a, b) => b.matchScore - a.matchScore);
    return candidates;
  } catch {
    return [];
  } finally {
    clearTimeout(timer);
  }
}

interface VerifiedCatalogLookup {
  bestMatch: BookCatalogCandidate | null;
  verifiedCoverUrl?: string;
  coverSource?: BookCatalogCandidate['source'];
}

async function findVerifiedBookMetadata(
  queryTitle: string,
  queryAuthor?: string
): Promise<VerifiedCatalogLookup> {
  if (!queryTitle) {
    return { bestMatch: null };
  }

  const olPromise = searchOpenLibrary(queryTitle, queryAuthor);
  const [googleHits, appleHits] = await Promise.all([
    searchGoogleBooks(queryTitle, queryAuthor),
    searchAppleBooks(queryTitle, queryAuthor),
  ]);

  const primaryHits = [...googleHits, ...appleHits];
  const hasStrongPrimaryWithCover = primaryHits.some(
    (c) => Boolean(c.coverUrl) && c.matchScore >= 70
  );

  // Only wait for Open Library (which can take 3-4s) if primary catalogs lacked a strong cover match
  const olHits = hasStrongPrimaryWithCover ? [] : await olPromise;
  const allHits = [...primaryHits, ...olHits];
  if (allHits.length === 0) {
    return { bestMatch: null };
  }

  // Pick most accurate match strictly first; only use metadata richness to break close ties
  const metadataSorted = [...allHits].sort((a, b) => {
    const scoreDiff = b.matchScore - a.matchScore;
    if (Math.abs(scoreDiff) > 3) return scoreDiff;
    const scoreMeta = (c: BookCatalogCandidate) =>
      (c.description ? 3 : 0) + (c.averageRating ? 2 : 0) + (c.categories.length > 0 ? 1 : 0);
    return scoreMeta(b) - scoreMeta(a);
  });
  const bestMatch = metadataSorted[0] || null;

  // Pick clean, original cover strictly dominated by accuracy first, then source quality
  const coverPriority = (c: BookCatalogCandidate): number => {
    const sourceRank =
      c.source === 'Google Books'
        ? c.isHighResCover
          ? 30
          : 12
        : c.source === 'Apple Books'
        ? 25
        : 10;
    return c.matchScore * 10 + sourceRank;
  };

  const coverCandidates = allHits
    .filter((c) => Boolean(c.coverUrl))
    .sort((a, b) => coverPriority(b) - coverPriority(a));

  for (const candidate of coverCandidates.slice(0, 4)) {
    if (!candidate.coverUrl) continue;
    // Apple Books URLs come directly from official Apple MZStatic catalog metadata;
    // probe Google Books & Open Library URLs explicitly so stubs/404s are rejected.
    const valid =
      candidate.source === 'Apple Books'
        ? true
        : await verifyCoverImageUrl(candidate.coverUrl);
    if (valid) {
      return {
        bestMatch,
        verifiedCoverUrl: candidate.coverUrl,
        coverSource: candidate.source,
      };
    }
  }

  return { bestMatch };
}

function extractJsonObject<T>(raw: string): T | null {
  const trimmed = (raw || '').trim();
  if (!trimmed) return null;

  try {
    return JSON.parse(trimmed) as T;
  } catch {
    const stripped = trimmed
      .replace(/^```(?:json)?\s*/i, '')
      .replace(/\s*```$/i, '')
      .trim();
    const firstBrace = stripped.indexOf('{');
    const lastBrace = stripped.lastIndexOf('}');
    if (firstBrace >= 0 && lastBrace > firstBrace) {
      try {
        return JSON.parse(stripped.slice(firstBrace, lastBrace + 1)) as T;
      } catch {
        return null;
      }
    }
    return null;
  }
}

async function callAiJson<T>(
  systemPrompt: string,
  userPrompt: string,
  timeoutMs = 5000
): Promise<{ ok: boolean; data: T | null; provider?: AiProviderKind; error?: string }> {
  const config = getAiProviderConfig();
  if (!config) {
    return { ok: false, data: null, error: 'AI API key not configured' };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    if (config.provider === 'gemini') {
      const sendGeminiRequest = async (modelName: string) => {
        const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
          modelName
        )}:generateContent?key=${encodeURIComponent(config.apiKey)}`;

        const generationConfig: Record<string, any> = {
          responseMimeType: 'application/json',
        };
        if (modelName.startsWith('gemini-2.5')) {
          generationConfig.temperature = 0.2;
          generationConfig.thinkingConfig = { thinkingBudget: 0 };
        } else if (!modelName.startsWith('gemini-3')) {
          generationConfig.temperature = 0.2;
        }

        const res = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: systemPrompt }] },
            contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
            generationConfig,
          }),
          signal: controller.signal,
        });

        const payload = (await res.json().catch(() => null)) as {
          candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
          error?: { message?: string };
        } | null;

        return { res, payload };
      };

      let { res, payload } = await sendGeminiRequest(config.model);

      if (!res.ok) {
        const firstErrMsg = payload?.error?.message || `Gemini HTTP ${res.status}`;
        const isModelRetired =
          config.model !== DEFAULT_GEMINI_MODEL &&
          /(no longer available|not found|deprecated|retired|not supported for generatecontent)/i.test(
            firstErrMsg
          );

        if (isModelRetired) {
          console.warn(
            `[telegram-assistant] Gemini model "${config.model}" unavailable (${firstErrMsg}); retrying with "${DEFAULT_GEMINI_MODEL}"`
          );
          ({ res, payload } = await sendGeminiRequest(DEFAULT_GEMINI_MODEL));
        }
      }

      if (!res.ok) {
        const errMsg = payload?.error?.message || `Gemini HTTP ${res.status}`;
        console.warn('[telegram-assistant] Gemini API error:', errMsg);
        return {
          ok: false,
          data: null,
          provider: config.provider,
          error: errMsg,
        };
      }

      const parts = (payload?.candidates?.[0]?.content?.parts || []) as Array<{
        text?: string;
        thought?: boolean;
      }>;
      const rawText =
        parts
          .filter((p) => !p.thought && typeof p.text === 'string')
          .map((p) => p.text)
          .join('') ||
        parts[0]?.text ||
        '';
      const parsed = extractJsonObject<T>(rawText);
      return {
        ok: Boolean(parsed),
        data: parsed,
        provider: config.provider,
        ...(parsed ? {} : { error: 'Invalid JSON from Gemini' }),
      };
    }

    const endpoint =
      config.provider === 'openai'
        ? 'https://api.openai.com/v1/chat/completions'
        : config.provider === 'groq'
        ? 'https://api.groq.com/openai/v1/chat/completions'
        : 'https://openrouter.ai/api/v1/chat/completions';

    const res = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${config.apiKey}`,
      },
      body: JSON.stringify({
        model: config.model,
        temperature: 0.2,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
      }),
      signal: controller.signal,
    });

    const payload = (await res.json().catch(() => null)) as {
      choices?: Array<{ message?: { content?: string } }>;
      error?: { message?: string };
    } | null;

    if (!res.ok) {
      return {
        ok: false,
        data: null,
        provider: config.provider,
        error: payload?.error?.message || `${config.provider} HTTP ${res.status}`,
      };
    }

    const rawText = payload?.choices?.[0]?.message?.content || '';
    const parsed = extractJsonObject<T>(rawText);
    return {
      ok: Boolean(parsed),
      data: parsed,
      provider: config.provider,
      ...(parsed ? {} : { error: `Invalid JSON from ${config.provider}` }),
    };
  } catch (err) {
    return { ok: false, data: null, provider: config.provider, error: String(err) };
  } finally {
    clearTimeout(timer);
  }
}

interface ParsedSeedJson {
  title?: string;
  author?: string | null;
  recognizable?: boolean;
}

interface SynthesizedMetaJson {
  title?: string;
  author?: string | null;
  description?: string | null;
  genres?: string[];
  rating?: string | number | null;
}

function mapCatalogCategoriesToGenres(categories: string[]): string[] {
  const joined = categories.join(' ').toLowerCase();
  const matched: string[] = [];
  for (const preset of GENRE_PRESETS) {
    const pLower = preset.toLowerCase();
    if (joined.includes(pLower)) {
      matched.push(preset);
      continue;
    }
    if (preset === 'Self-Growth' && /\b(self[- ]help|self[- ]improvement|personal growth)\b/i.test(joined)) {
      matched.push(preset);
    } else if (preset === 'Sci-Fi' && /\bscience fiction\b/i.test(joined)) {
      matched.push(preset);
    } else if (preset === 'Business' && /\b(management|leadership|entrepreneurship|economics)\b/i.test(joined)) {
      matched.push(preset);
    } else if (preset === 'Mindfulness' && /\b(mind|meditation|mental health)\b/i.test(joined)) {
      matched.push(preset);
    } else if (preset === 'Biography' && /\bautobiography\b/i.test(joined)) {
      matched.push(preset);
    }
  }
  return matched.slice(0, 3);
}

async function autoFillBookDraft(baseDraft: BookDraft, captionHint?: string): Promise<AutoFillOutcome> {
  const heuristic = extractSeedFromUpload(baseDraft.bookFileName, captionHint || baseDraft.title);
  let queryTitle = baseDraft.title?.trim() || heuristic.title;
  let queryAuthor = baseDraft.author?.trim() || heuristic.author;
  let opaqueFilename = !baseDraft.title && !captionHint && heuristic.opaque;

  let aiUsed = false;
  let aiProvider: AiProviderKind | undefined;
  let aiError: string | undefined;

  // Step A: Let AI parse messy release filenames into canonical primary { title, author }
  if (!baseDraft.title && (baseDraft.bookFileName || captionHint)) {
    const seedResp = await callAiJson<ParsedSeedJson>(
      'You identify the exact canonical primary book title and canonical published author pen name from uploaded ebook filenames or captions. Return ONLY valid JSON with keys: {"title": string, "author": string|null, "recognizable": boolean}. Strip site tags (z-lib, libgen, pdfdrive, retail, years, extensions). Expand partial/middle/abbreviated author names to their unmistakable standard published author name when clear from the book (e.g., "The_Hobbit_-_John_Ronald_Reuel.pdf" -> {"title": "The Hobbit", "author": "J. R. R. Tolkien", "recognizable": true}; "1984 - Eric Blair.pdf" -> {"title": "1984", "author": "George Orwell", "recognizable": true}). Never replace a primary book with a companion guide or history book. If generic/random (e.g. "doc_123.pdf", "scan1.pdf"), set recognizable=false and do NOT guess.',
      JSON.stringify({
        filename: baseDraft.bookFileName || '',
        caption: captionHint || '',
        fallbackTitle: heuristic.title,
        fallbackAuthor: heuristic.author || null,
      }),
      6000
    );

    if (seedResp.provider) aiProvider = seedResp.provider;
    if (seedResp.ok && seedResp.data) {
      aiUsed = true;
      if (seedResp.data.recognizable === false) {
        opaqueFilename = true;
      } else if (typeof seedResp.data.title === 'string' && seedResp.data.title.trim()) {
        queryTitle = seedResp.data.title.trim();
        queryAuthor =
          typeof seedResp.data.author === 'string' && seedResp.data.author.trim()
            ? seedResp.data.author.trim()
            : undefined;
        opaqueFilename = false;
      }
    } else if (seedResp.error && seedResp.provider) {
      aiError = seedResp.error;
    }
  }

  if (opaqueFilename) {
    return {
      draft: {
        ...baseDraft,
        title: queryTitle,
        author: queryAuthor,
      },
      aiUsed,
      aiProvider,
      aiError,
      opaqueFilename: true,
    };
  }

  // Step B: Query real book catalogs in parallel for verified original cover + metadata
  const catalog = await findVerifiedBookMetadata(queryTitle, queryAuthor);
  const matched = catalog.bestMatch;

  // Never let a secondary/loose catalog title overwrite the uploaded book's core title
  const matchedHasExactCore =
    Boolean(matched?.title) && extractTitleCore(matched!.title) === extractTitleCore(queryTitle);
  const finalSeedTitle = matchedHasExactCore && matched?.title ? matched.title : queryTitle;
  const finalSeedAuthor =
    matched && matched.authors.length > 0 && (matchedHasExactCore || matched.matchScore >= 90)
      ? matched.authors[0]
      : queryAuthor;

  let nextDraft: BookDraft = {
    ...baseDraft,
    title: finalSeedTitle,
    author: finalSeedAuthor,
    coverUrl: catalog.verifiedCoverUrl || baseDraft.coverUrl,
    coverPhotoFileId: catalog.verifiedCoverUrl ? undefined : baseDraft.coverPhotoFileId,
    coverSourceLabel: catalog.coverSource || baseDraft.coverSourceLabel,
  };

  if (matched?.description) {
    nextDraft.description = normalizeDescriptionInput(matched.description);
  }
  if (matched?.categories && matched.categories.length > 0) {
    const mapped = mapCatalogCategoriesToGenres(matched.categories);
    if (mapped.length > 0) {
      nextDraft = applySelectedGenres(nextDraft, mapped);
    }
  }
  if (typeof matched?.averageRating === 'number') {
    const parsedRating = parseRatingInput(String(matched.averageRating));
    if (parsedRating) {
      nextDraft.rating = parsedRating;
    }
  }

  // Step C: AI Synthesis (crafts clean two-paragraph editorial description, genres, rating, and canonical title/author)
  const synthResp = await callAiJson<SynthesizedMetaJson>(
    `You are the literary editor for @LireadOfficial, a curated book channel. Given book details and catalog metadata, return ONLY valid JSON with keys:
{"title": string, "author": string|null, "description": string, "genres": string[], "rating": string}.
Rules:
- "title": exact canonical title of the primary book itself (never switch to a companion guide, history, or analysis book).
- "author": clean canonical author name(s) (never include companion book editors).
- "description": Write EXACTLY TWO concise, well-crafted paragraphs (separated by a single blank line "\\n\\n") that clearly explain what the book is about — its core premise, story or thesis, and what the reader discovers inside.
  Follow the direct, vivid, no-hype style of these reference descriptions (expanding each idea naturally into two short paragraphs, ~2 sentences per paragraph, keeping BOTH paragraphs combined under 680 characters so they fit cleanly in a Telegram photo caption without truncation):
  • Atomic Habits style: "True behavioral change is not the result of massive, once-in-a-lifetime transformations, but the compounding effect of hundreds of tiny, 1% daily decisions governed by identity and systems."
  • Deep Work style: "Deep work is the ability to focus without distraction on a cognitively demanding task. It's a skill that allows you to quickly master complicated information and produce better results in less time."
  • The Hobbit style: "The Hobbit is a tale of high adventure, undertaken by a company of dwarves in search of dragon-guarded gold. A reluctant partner in this perilous quest is Bilbo Baggins, a comfort-loving unambitious hobbit, who surprises even himself by his resourcefulness and skill as a burglar."
  STRICTLY FORBIDDEN in "description":
  - NO asterisks (*), bullet points (•, -), numbered lists, or markdown formatting.
  - NO bestseller claims, sales figures, awards, medals, Nobel Prizes, reviews, or blurb accolades (e.g., never include "Major New York Times Bestseller", "More than X million copies sold", "Winner of...", "Selected by...", etc.).
  - Do NOT copy promotional lines from catalogDescription; always write clean original prose describing what the book itself is about.
  - NO spoilers, NO URLs, NO HTML tags, and NEVER end with "..." or "....".
- "genres": 1 to 3 accurate genres, preferring exact items from: ${JSON.stringify(GENRE_PRESETS)}.
- "rating": score out of 5 formatted like "4.5/5". Use catalogAverageRating when accurate for this exact primary book; otherwise provide a realistic reader rating between "3.8" and "4.9".`,
    JSON.stringify({
      queryTitle: finalSeedTitle,
      queryAuthor: finalSeedAuthor || null,
      filename: baseDraft.bookFileName || '',
      caption: captionHint || '',
      catalogSource: matched?.source || null,
      catalogTitle: matched?.title || null,
      catalogAuthors: matched?.authors || [],
      catalogCategories: matched?.categories || [],
      catalogAverageRating: matched?.averageRating ?? null,
      catalogDescription: matched?.description ? matched.description.slice(0, 1500) : null,
    }),
    9500
  );

  if (synthResp.provider) aiProvider = synthResp.provider;
  if (synthResp.ok && synthResp.data) {
    aiUsed = true;
    const aiData = synthResp.data;
    if (typeof aiData.title === 'string' && aiData.title.trim()) {
      nextDraft.title = aiData.title.trim();
    }
    if (typeof aiData.author === 'string' && aiData.author.trim()) {
      nextDraft.author = aiData.author.trim();
    } else if (aiData.author === null && !finalSeedAuthor) {
      nextDraft.author = undefined;
    }
    if (typeof aiData.description === 'string' && aiData.description.trim()) {
      const strippedAiDesc = stripEditorialNoiseAndBullets(aiData.description);
      const cleanedAiDesc = trimTrailingIncompleteSentence(strippedAiDesc);
      if (cleanedAiDesc) {
        nextDraft.description = normalizeDescriptionInput(cleanedAiDesc);
      }
    }
    if (Array.isArray(aiData.genres) && aiData.genres.length > 0) {
      nextDraft = applySelectedGenres(
        nextDraft,
        aiData.genres.filter((g): g is string => typeof g === 'string')
      );
    }
    if (aiData.rating !== undefined && aiData.rating !== null) {
      const parsedAiRating = parseRatingInput(String(aiData.rating));
      if (parsedAiRating) {
        nextDraft.rating = parsedAiRating;
      }
    }
  } else if (synthResp.error && synthResp.provider) {
    aiError = synthResp.error;
  }

  return {
    draft: nextDraft,
    aiUsed,
    aiProvider,
    aiError,
    catalogSource: matched?.source,
    coverSource: catalog.coverSource,
    opaqueFilename: false,
  };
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
  session: BotSessionRow | null,
  editMessageId?: number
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
    { text: '📊 Stats', callback_data: 'wiz:stats' },
    { text: '📦 Vault Catalog', callback_data: 'wiz:vault' },
  ]);
  keyboard.push([
    { text: '❓ Quick Guide', callback_data: 'wiz:guide' },
  ]);

  const text =
    `📚 <b>Liread Channel Studio</b>\n\n` +
    `Publish clean book cards to <b>${escapeHtml(publishChannel)}</b>, archive files in your private Vault, and automate delivery via <b>@${escapeHtml(deliveryBot)}</b>.\n\n` +
    `⚡ <b>Fastest way:</b> Just drop or forward any <b>PDF / EPUB</b> file directly here — AI &amp; verified book catalogs will auto-fill the Title, Author, Description, Genres, Rating &amp; Original Cover for you!\n\n` +
    (hasDraft && session?.draft?.title
      ? `📝 <i>Saved draft:</i> <b>${escapeHtml(session.draft.title)}</b> (at step: <code>${escapeHtml(session.step)}</code>)\n\n`
      : '') +
    `Or tap <b>➕ Publish New Book</b> / send <code>/new</code> to enter details manually.`;

  if (editMessageId) {
    const edited = await editTextDetailed(token, chatId, editMessageId, text, { inline_keyboard: keyboard });
    if (edited.ok || edited.notModified) return;
  }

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
      `📖 <b>Step 1 of 7 — Book Title</b>\n\n` +
        `Send the exact name of the book (e.g. <code>Atomic Habits</code>),\n` +
        `<i>or upload a PDF / EPUB file right now to auto-fill all 6 fields!</i>`,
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
      `📝 <b>Step 3 of 7 — Book Description</b>\n\n` +
        `Send the description you want shown in <b>${escapeHtml(publishChannel)}</b>.\n` +
        `<i>Write or paste any length — formatting and paragraph breaks are preserved.</i>`,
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
    `\n\n👀 <b>Preview</b> · <code>${escapeHtml(draft.bookFileName || 'Book document')}</code> → <b>${escapeHtml(
      publishChannel
    )}</b>`;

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
        { text: '✏️ File', callback_data: 'wiz:edit:file' },
        { text: '✨ Re-Fill AI', callback_data: 'wiz:autofill' },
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
  const ctaLabel = format && format !== 'Book' ? `📥 Download ${format}` : '📥 Download Book';
  const channelReplyMarkup = {
    inline_keyboard: [[{ text: ctaLabel, url: ctaUrl }]],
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
  await logAssistantBookPublished({
    userId,
    title: draft.title || 'Untitled Book',
    format,
    vaultMessageId,
    channelPostMessageId,
    fileSize: draft.bookFileSize,
  });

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
    { text: '📊 Stats', callback_data: 'wiz:stats' },
  ]);
  resultButtons.push([{ text: '➕ Publish Another Book', callback_data: 'wiz:new' }]);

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

async function runAutoFillPipeline(
  token: string,
  chatId: number | string,
  userId: string,
  baseDraft: BookDraft,
  captionHint?: string,
  isReRun = false
): Promise<void> {
  const savedLock = await saveSession(userId, 'analyzing', baseDraft);
  if (!savedLock.ok) {
    await persistWizardState(token, chatId, userId, 'analyzing', baseDraft);
    return;
  }

  const fileLabel = baseDraft.bookFileName || baseDraft.title || 'Book File';
  const progressMsg = await sendText(
    token,
    chatId,
    `🪄 <b>${isReRun ? 'Re-analyzing' : 'Analyzing'} Book &amp; Fetching Original Cover...</b>\n📄 <code>${escapeHtml(
      fileLabel
    )}</code>`
  );
  const progressMsgId = progressMsg.result?.message_id as number | undefined;

  try {
    const outcome = await autoFillBookDraft(baseDraft, captionHint);

    let duplicateWarning = '';
    if (outcome.draft.title && !outcome.opaqueFilename) {
      const existing = await findExistingVaultBookByTitle(outcome.draft.title);
      if (existing) {
        duplicateWarning = `\nℹ️ <b>Note:</b> "<i>${escapeHtml(
          existing.title
        )}</i>" is already in the Vault (<code>#${existing.vault_message_id}</code>).`;
      }
    }

    const aiLabelMap: Record<AiProviderKind, string> = {
      gemini: 'Gemini AI',
      openai: 'OpenAI',
      groq: 'Groq AI',
      openrouter: 'OpenRouter AI',
    };

    const isMissingAiKey = !outcome.aiError || outcome.aiError === 'AI API key not configured';
    const metaSourceText = outcome.aiUsed
      ? `${aiLabelMap[outcome.aiProvider || 'gemini']}${
          outcome.catalogSource ? ` + ${outcome.catalogSource}` : ''
        }`
      : outcome.catalogSource
      ? `${outcome.catalogSource} Catalog${
          isMissingAiKey
            ? ' — add GEMINI_API_KEY on Vercel for AI summaries'
            : ` (${escapeHtml(outcome.aiError || '')})`
        }`
      : `Filename parser${
          isMissingAiKey
            ? ' — add GEMINI_API_KEY on Vercel for AI auto-fill'
            : ` (${escapeHtml(outcome.aiError || '')})`
        }`;

    const coverStatusText = outcome.coverSource
      ? `✅ ${escapeHtml(outcome.coverSource)} (Verified Original)`
      : `⚠️ No verified original cover matched — tap <b>✏️ Cover</b> to upload one`;

    const statusSummary = outcome.opaqueFilename
      ? `⚠️ <b>Filename couldn't identify the book automatically</b> (<code>${escapeHtml(
          fileLabel
        )}</code>).\n\n` +
        `Your file is attached! Tap <b>✏️ Title</b> below, send the book's name, then tap <b>✨ Re-Fill AI</b>.`
      : `✨ <b>Auto-Fill Complete</b>\n` +
        `• <b>Metadata:</b> ${metaSourceText}\n` +
        `• <b>Cover:</b> ${coverStatusText}${duplicateWarning}`;

    if (progressMsgId) {
      const edited = await editText(token, chatId, progressMsgId, statusSummary);
      if (!edited) {
        await sendText(token, chatId, statusSummary);
      }
    } else {
      await sendText(token, chatId, statusSummary);
    }

    await advanceToStep(token, chatId, userId, 'preview', outcome.draft);
  } catch (err) {
    // Recover safely to preview with uploaded file intact if any unexpected error occurs
    await saveSession(userId, 'preview', baseDraft);
    await sendText(
      token,
      chatId,
      `⚠️ Auto-fill encountered a temporary issue (<code>${escapeHtml(
        String(err)
      )}</code>). Showing your draft below so you can edit or tap <b>✨ Re-Fill AI</b>.`
    );
    await sendPreviewCard(token, chatId, baseDraft);
  }
}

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
  const captionText = (message.caption || '').trim();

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

  const statsCmdMatch = text.match(/^\/stats(?:@\w+)?(?:\s+(day|week|month|year|all|24h|7d|30d|365d|alltime|lifetime))?$/i);
  if (statsCmdMatch) {
    const period = normalizeStatsPeriod(statsCmdMatch[1]);
    await sendOrEditStudioStats(token, chatId, period);
    return;
  }

  if (/^\/help(?:@\w+)?$/i.test(text)) {
    await sendGuide(token, chatId);
    return;
  }

  let currentStep: WizardStep = session?.step || 'idle';
  let draft: BookDraft = { ...(session?.draft || {}) };

  if (currentStep === 'analyzing') {
    const updatedMs = session?.updated_at ? Date.parse(session.updated_at) : 0;
    const ageMs = Number.isFinite(updatedMs) && updatedMs > 0 ? Date.now() - updatedMs : 999999;
    if (ageMs < 25_000) {
      await sendText(token, chatId, '🪄 Still analyzing your book file... please wait a few seconds.');
      return;
    }
    // Recover stale analyzing state gracefully
    currentStep = 'idle';
  }

  if (currentStep === 'publishing') {
    await sendText(token, chatId, '⏳ Still finishing your previous publish... please wait a moment.');
    return;
  }

  // Drop-to-AutoFill: uploading or forwarding a PDF/EPUB while idle or on Step 1 triggers AI Option 1 automatically
  if ((currentStep === 'idle' || currentStep === 'title') && message.document?.file_id) {
    if (/^image\//i.test(message.document.mime_type || '')) {
      await sendText(
        token,
        chatId,
        '🖼️ That looks like an image file. Please drop a <b>PDF / EPUB</b> book file for AI Auto-Fill, or tap <b>➕ Publish New Book</b>.',
        {
          inline_keyboard: [[{ text: '➕ Publish New Book', callback_data: 'wiz:new' }]],
        }
      );
      return;
    }

    const baseDraft: BookDraft = {
      bookFileId: message.document.file_id,
      bookFileName: message.document.file_name || 'book.pdf',
      bookMimeType: message.document.mime_type || '',
      bookFileSize: message.document.file_size,
      editingSingleField: false,
    };
    await runAutoFillPipeline(token, chatId, userId, baseDraft, captionText || undefined, false);
    return;
  }

  if (currentStep === 'idle') {
    await sendHomeMenu(token, chatId, session);
    return;
  }

  // Step 1: Book Title
  if (currentStep === 'title') {
    if (!text) {
      await sendText(token, chatId, 'Please send the book title as text (e.g. <code>Atomic Habits</code>).');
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
    draft.author = text;
    const nextStep: WizardStep = draft.editingSingleField ? 'preview' : 'description';
    draft.editingSingleField = false;
    await advanceToStep(token, chatId, userId, nextStep, draft);
    return;
  }

  // Step 3: Book Description (unrestricted admin input)
  if (currentStep === 'description') {
    if (!text) {
      await sendText(token, chatId, 'Please send the book description as text.');
      return;
    }

    draft.description = normalizeDescriptionInput(text);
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

  if (data === 'wiz:stats' || data.startsWith('wiz:stats:')) {
    const isInitialFromMenu = data === 'wiz:stats';
    const period = isInitialFromMenu
      ? 'day'
      : normalizeStatsPeriod(data.slice('wiz:stats:'.length));
    const status = await sendOrEditStudioStats(
      token,
      chatId,
      period,
      isInitialFromMenu ? undefined : cb.message?.message_id
    );
    await answerCallback(
      token,
      cb.id,
      status === 'not_modified'
        ? 'Already up to date ✓'
        : `Showing ${getStatsPeriodLabel(period)}`
    );
    return;
  }

  if (data === 'wiz:home') {
    await answerCallback(token, cb.id);
    await sendHomeMenu(token, chatId, session, cb.message?.message_id);
    return;
  }

  if (data === 'wiz:guide') {
    await answerCallback(token, cb.id);
    await sendGuide(token, chatId);
    return;
  }

  let draft: BookDraft = { ...(session?.draft || {}) };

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
    await answerCallback(token, cb.id, 'Searching verified original covers...');
    const lookup = await findVerifiedBookMetadata(draft.title || '', draft.author);
    if (!lookup.verifiedCoverUrl) {
      await sendText(
        token,
        chatId,
        '🔍 No verified original cover matched that title &amp; author. Please upload a photo directly or tap <b>⏭️ Skip Cover</b>.',
        {
          inline_keyboard: [[{ text: '⏭️ Skip Cover', callback_data: 'wiz:skip:cover' }], CANCEL_ROW],
        }
      );
      return;
    }

    await clearInlineButtons(token, chatId, cb.message?.message_id);
    draft.coverUrl = lookup.verifiedCoverUrl;
    draft.coverPhotoFileId = undefined;
    draft.coverSourceLabel = lookup.coverSource || 'Verified Book Cover';

    await sendText(
      token,
      chatId,
      `✅ Found verified original cover via <b>${escapeHtml(draft.coverSourceLabel)}</b>!`
    );
    const nextStep: WizardStep = draft.editingSingleField ? 'preview' : 'file';
    draft.editingSingleField = false;
    await advanceToStep(token, chatId, userId, nextStep, draft);
    return;
  }

  if (data === 'wiz:autofill') {
    if (!draft.title && !draft.bookFileName) {
      await answerCallback(token, cb.id, 'Nothing to analyze yet — please set a title or upload a file.', true);
      return;
    }
    if (session?.step === 'analyzing' || session?.step === 'publishing') {
      await answerCallback(token, cb.id, 'Already processing — please wait!', true);
      return;
    }
    await answerCallback(token, cb.id, 'Re-running AI & cover lookup...');
    await clearInlineButtons(token, chatId, cb.message?.message_id);
    const cleanForRerun: BookDraft = {
      title: draft.title,
      author: draft.author,
      bookFileId: draft.bookFileId,
      bookFileName: draft.bookFileName,
      bookMimeType: draft.bookMimeType,
      bookFileSize: draft.bookFileSize,
      editingSingleField: false,
    };
    await runAutoFillPipeline(token, chatId, userId, cleanForRerun, undefined, true);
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
      `<b>1. Instant 1-File AI Auto-Fill (Recommended):</b>\n` +
      `Drop or forward any <b>PDF / EPUB</b> directly in chat (optionally with a caption like <code>Atomic Habits - James Clear</code>). The bot automatically fetches a verified original cover + fills Title, Author, Description, Genres &amp; Rating.\n\n` +
      `<b>2. Step-by-Step Manual Mode:</b>\n` +
      `Send <code>/new</code> anytime to enter every field yourself.\n\n` +
      `<b>3. Live Preview &amp; Vault Sync:</b>\n` +
      `Review everything cleanly first, tweak any field or tap <b>✨ Re-Fill AI</b>, then tap <b>🚀 Publish</b> to archive to Vault, sync Supabase, and post to <b>${escapeHtml(
        publishChannel
      )}</b> (delivered via <b>@${escapeHtml(deliveryBot)}</b>).`,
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
          { command: 'stats', description: 'View requests, deliveries & library stats' },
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
      const eventsProbe = await supabaseCountExact('telegram_bot_events?select=id');
      const statsRpcProbe = await supabaseRpc('get_telegram_bot_stats', { p_period: 'day' });
      const supabaseReady = Boolean(
        writeProbe.ok && readProbe.session?.id === sessionKey('setup_probe') && vaultTableProbe.ok
      );

      const aiConfig = getAiProviderConfig();
      const googleBooksConfigured = Boolean(getGoogleBooksApiKey());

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
          events_tracking_ready: eventsProbe.ok,
          stats_rpc_ready: statsRpcProbe.ok,
          stats_note:
            eventsProbe.ok && statsRpcProbe.ok
              ? 'Live request & delivery analytics enabled (telegram_bot_events + get_telegram_bot_stats).'
              : 'Run supabase/add_telegram_bot_events_table.sql in Supabase SQL Editor to enable full request & delivery tracking.',
          supabase_key_type: keyDiagnostic,
          supabase_note: supabaseReady
            ? 'telegram_bot_sessions write/read round-trip and telegram_vault_books succeeded.'
            : writeProbe.error ||
              vaultTableProbe.error ||
              describeKeyDiagnostic(keyDiagnostic),
          ai_configured: Boolean(aiConfig),
          ai_provider: aiConfig ? `${aiConfig.provider} (${aiConfig.model})` : 'none (set GEMINI_API_KEY or OPENAI_API_KEY)',
          google_books_api_configured: googleBooksConfigured,
          cover_sources: googleBooksConfigured
            ? ['Google Books API', 'Apple Books', 'Open Library']
            : ['Apple Books', 'Open Library (add GOOGLE_BOOKS_API_KEY for Google Books)'],
        },
        telegram_response: tgData,
      });
    }

    const aiConfig = getAiProviderConfig();
    const googleBooksConfigured = Boolean(getGoogleBooksApiKey());

    return respondJson({
      status: 'active',
      service: 'Liread Assistant Publisher Bot',
      assistant_bot_token_configured: Boolean(botToken),
      admin_count: adminIds.size,
      publish_channel: publishChannel,
      delivery_bot: `@${deliveryBot}`,
      vault_configured: Boolean(vaultChannelId),
      supabase_configured: Boolean(supabaseUrl && serviceKey),
      ai_configured: Boolean(aiConfig),
      ai_provider: aiConfig ? `${aiConfig.provider} (${aiConfig.model})` : null,
      google_books_api_configured: googleBooksConfigured,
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
