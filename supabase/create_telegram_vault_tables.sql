-- ==============================================================================
-- Liread - Telegram Vault Catalog & Admin Publisher Assistant Sessions
-- ==============================================================================
-- Run this script once in the Supabase Dashboard -> SQL Editor.
-- Both tables enable Row Level Security (RLS) with NO public anon/client access.
-- They are accessed exclusively server-side by Vercel API routes (/api/telegram
-- and /api/telegram-assistant) using SUPABASE_SERVICE_ROLE_KEY.
-- ==============================================================================

-- 1. PRIVATE VAULT CATALOG TABLE
-- Stores metadata and Vault channel message IDs for books uploaded via the
-- Assistant Bot or fulfilled manually via @lireadbooksbot.
CREATE TABLE IF NOT EXISTS public.telegram_vault_books (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    title TEXT NOT NULL,
    title_normalized TEXT NOT NULL,
    author TEXT,
    description TEXT,
    genre TEXT,
    rating TEXT,
    format TEXT,
    file_name TEXT,
    file_size BIGINT,
    vault_channel_id TEXT NOT NULL,
    vault_message_id BIGINT NOT NULL,
    channel_handle TEXT NOT NULL DEFAULT '@lireadofficial',
    channel_post_message_id BIGINT,
    created_by_admin_id TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_telegram_vault_books_title_norm
    ON public.telegram_vault_books (title_normalized);

CREATE INDEX IF NOT EXISTS idx_telegram_vault_books_vault_msg
    ON public.telegram_vault_books (vault_message_id);

CREATE INDEX IF NOT EXISTS idx_telegram_vault_books_created_at
    ON public.telegram_vault_books (created_at DESC);

-- 2. ASSISTANT BOT WIZARD SESSIONS TABLE
-- Stores stateless serverless multi-step form drafts cleanly across requests.
CREATE TABLE IF NOT EXISTS public.telegram_bot_sessions (
    id TEXT PRIMARY KEY,
    bot_kind TEXT NOT NULL DEFAULT 'assistant',
    admin_user_id TEXT NOT NULL,
    step TEXT NOT NULL DEFAULT 'idle',
    draft JSONB NOT NULL DEFAULT '{}'::jsonb,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_telegram_bot_sessions_updated
    ON public.telegram_bot_sessions (updated_at DESC);

-- 3. STRICT RLS LOCKDOWN (Serverless service_role only)
ALTER TABLE public.telegram_vault_books ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.telegram_bot_sessions ENABLE ROW LEVEL SECURITY;

-- Explicitly drop any unintended permissive policies if re-run
DROP POLICY IF EXISTS "Public read telegram_vault_books" ON public.telegram_vault_books;
DROP POLICY IF EXISTS "Public read telegram_bot_sessions" ON public.telegram_bot_sessions;
