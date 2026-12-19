-- ==============================================================================
-- Liread - Telegram Bot Request & Delivery Statistics Events + RPC
-- ==============================================================================
-- Run this script once in the Supabase Dashboard -> SQL Editor.
-- Access is restricted exclusively to server-side Vercel API routes
-- (/api/telegram and /api/telegram-assistant) using SUPABASE_SERVICE_ROLE_KEY.
-- ==============================================================================

-- 1. BOT EVENTS TELEMETRY TABLE
CREATE TABLE IF NOT EXISTS public.telegram_bot_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    bot_kind TEXT NOT NULL DEFAULT 'delivery',
    event_type TEXT NOT NULL CHECK (
        event_type IN (
            'book_request',
            'book_delivered',
            'delivery_failed',
            'channel_gate_shown',
            'channel_verified',
            'book_published'
        )
    ),
    source TEXT,
    telegram_user_id TEXT NOT NULL,
    telegram_username TEXT,
    telegram_first_name TEXT,
    book_title TEXT,
    book_title_normalized TEXT,
    book_format TEXT,
    vault_message_id BIGINT,
    delivery_mode TEXT,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_telegram_bot_events_created_at
    ON public.telegram_bot_events (created_at DESC);

CREATE INDEX IF NOT EXISTS idx_telegram_bot_events_type_created
    ON public.telegram_bot_events (event_type, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_telegram_bot_events_user_created
    ON public.telegram_bot_events (telegram_user_id, created_at DESC);

-- 2. STRICT RLS LOCKDOWN (Serverless service_role only)
ALTER TABLE public.telegram_bot_events ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public read telegram_bot_events" ON public.telegram_bot_events;

-- 3. FAST AGGREGATED STATS RPC (Day / Week / Month / Year / All Time)
CREATE OR REPLACE FUNCTION public.get_telegram_bot_stats(p_period TEXT DEFAULT 'day')
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_period TEXT;
    v_now TIMESTAMPTZ := timezone('utc'::text, now());
    v_since TIMESTAMPTZ;
    v_day_since TIMESTAMPTZ := v_now - INTERVAL '24 hours';
    v_week_since TIMESTAMPTZ := v_now - INTERVAL '7 days';
    v_month_since TIMESTAMPTZ := v_now - INTERVAL '30 days';
    v_year_since TIMESTAMPTZ := v_now - INTERVAL '365 days';

    v_periods JSONB;
    v_selected JSONB;
    v_top_books JSONB;
    v_formats JSONB;
    v_vault JSONB;
BEGIN
    v_period := CASE lower(COALESCE(p_period, 'day'))
        WHEN 'day' THEN 'day'
        WHEN 'week' THEN 'week'
        WHEN 'month' THEN 'month'
        WHEN 'year' THEN 'year'
        WHEN 'all' THEN 'all'
        ELSE 'day'
    END;

    v_since := CASE v_period
        WHEN 'day' THEN v_day_since
        WHEN 'week' THEN v_week_since
        WHEN 'month' THEN v_month_since
        WHEN 'year' THEN v_year_since
        ELSE '1970-01-01T00:00:00Z'::timestamptz
    END;

    -- All timeframe comparisons in a single scan
    SELECT jsonb_build_object(
        'day', jsonb_build_object(
            'requests', COUNT(*) FILTER (WHERE event_type = 'book_request' AND created_at >= v_day_since),
            'delivered', COUNT(*) FILTER (WHERE event_type = 'book_delivered' AND created_at >= v_day_since),
            'failed', COUNT(*) FILTER (WHERE event_type = 'delivery_failed' AND created_at >= v_day_since),
            'unique_users', COUNT(DISTINCT telegram_user_id) FILTER (
                WHERE event_type IN ('book_request', 'book_delivered', 'channel_gate_shown', 'channel_verified')
                AND created_at >= v_day_since
            )
        ),
        'week', jsonb_build_object(
            'requests', COUNT(*) FILTER (WHERE event_type = 'book_request' AND created_at >= v_week_since),
            'delivered', COUNT(*) FILTER (WHERE event_type = 'book_delivered' AND created_at >= v_week_since),
            'failed', COUNT(*) FILTER (WHERE event_type = 'delivery_failed' AND created_at >= v_week_since),
            'unique_users', COUNT(DISTINCT telegram_user_id) FILTER (
                WHERE event_type IN ('book_request', 'book_delivered', 'channel_gate_shown', 'channel_verified')
                AND created_at >= v_week_since
            )
        ),
        'month', jsonb_build_object(
            'requests', COUNT(*) FILTER (WHERE event_type = 'book_request' AND created_at >= v_month_since),
            'delivered', COUNT(*) FILTER (WHERE event_type = 'book_delivered' AND created_at >= v_month_since),
            'failed', COUNT(*) FILTER (WHERE event_type = 'delivery_failed' AND created_at >= v_month_since),
            'unique_users', COUNT(DISTINCT telegram_user_id) FILTER (
                WHERE event_type IN ('book_request', 'book_delivered', 'channel_gate_shown', 'channel_verified')
                AND created_at >= v_month_since
            )
        ),
        'year', jsonb_build_object(
            'requests', COUNT(*) FILTER (WHERE event_type = 'book_request' AND created_at >= v_year_since),
            'delivered', COUNT(*) FILTER (WHERE event_type = 'book_delivered' AND created_at >= v_year_since),
            'failed', COUNT(*) FILTER (WHERE event_type = 'delivery_failed' AND created_at >= v_year_since),
            'unique_users', COUNT(DISTINCT telegram_user_id) FILTER (
                WHERE event_type IN ('book_request', 'book_delivered', 'channel_gate_shown', 'channel_verified')
                AND created_at >= v_year_since
            )
        ),
        'all', jsonb_build_object(
            'requests', COUNT(*) FILTER (WHERE event_type = 'book_request'),
            'delivered', COUNT(*) FILTER (WHERE event_type = 'book_delivered'),
            'failed', COUNT(*) FILTER (WHERE event_type = 'delivery_failed'),
            'unique_users', COUNT(DISTINCT telegram_user_id) FILTER (
                WHERE event_type IN ('book_request', 'book_delivered', 'channel_gate_shown', 'channel_verified')
            )
        )
    ) INTO v_periods
    FROM public.telegram_bot_events;

    -- Detailed breakdown for active selected period
    SELECT jsonb_build_object(
        'requests_total', COUNT(*) FILTER (WHERE event_type = 'book_request'),
        'requests_website', COUNT(*) FILTER (WHERE event_type = 'book_request' AND source = 'website_deeplink'),
        'requests_chat', COUNT(*) FILTER (WHERE event_type = 'book_request' AND COALESCE(source, '') <> 'website_deeplink'),
        'requests_vault_matched', COUNT(*) FILTER (WHERE event_type = 'book_request' AND delivery_mode = 'vault_auto'),
        'requests_librarian', COUNT(*) FILTER (WHERE event_type = 'book_request' AND delivery_mode = 'librarian_queue'),
        'delivered_total', COUNT(*) FILTER (WHERE event_type = 'book_delivered'),
        'delivered_vault_request', COUNT(*) FILTER (WHERE event_type = 'book_delivered' AND delivery_mode = 'vault_auto' AND source = 'request_vault_match'),
        'delivered_channel_cta', COUNT(*) FILTER (WHERE event_type = 'book_delivered' AND delivery_mode = 'vault_auto' AND source IN ('channel_cta', 'verify_join_vault')),
        'delivered_admin_manual', COUNT(*) FILTER (WHERE event_type = 'book_delivered' AND delivery_mode = 'admin_manual'),
        'failed_total', COUNT(*) FILTER (WHERE event_type = 'delivery_failed'),
        'unique_users', COUNT(DISTINCT telegram_user_id) FILTER (
            WHERE event_type IN ('book_request', 'book_delivered', 'channel_gate_shown', 'channel_verified')
        ),
        'gate_shown', COUNT(*) FILTER (WHERE event_type = 'channel_gate_shown'),
        'gate_verified', COUNT(*) FILTER (WHERE event_type = 'channel_verified')
    ) INTO v_selected
    FROM public.telegram_bot_events
    WHERE created_at >= v_since;

    -- Top 5 requested / downloaded books in selected period (deduplicated per interaction)
    SELECT COALESCE(
        jsonb_agg(
            jsonb_build_object('title', sub.display_title, 'count', sub.demand_count)
        ),
        '[]'::jsonb
    ) INTO v_top_books
    FROM (
        SELECT
            MAX(book_title) AS display_title,
            COUNT(*) AS demand_count
        FROM public.telegram_bot_events
        WHERE created_at >= v_since
          AND book_title IS NOT NULL
          AND btrim(book_title) <> ''
          AND (
              event_type = 'book_request'
              OR (event_type = 'book_delivered' AND source IN ('channel_cta', 'verify_join_vault'))
          )
        GROUP BY COALESCE(NULLIF(btrim(book_title_normalized), ''), lower(btrim(book_title)))
        ORDER BY demand_count DESC, MAX(created_at) DESC
        LIMIT 5
    ) sub;

    -- Vault format distribution
    SELECT COALESCE(
        jsonb_agg(
            jsonb_build_object('format', f.fmt, 'count', f.cnt)
        ),
        '[]'::jsonb
    ) INTO v_formats
    FROM (
        SELECT
            COALESCE(NULLIF(upper(btrim(format)), ''), 'FILE') AS fmt,
            COUNT(*) AS cnt
        FROM public.telegram_vault_books
        GROUP BY COALESCE(NULLIF(upper(btrim(format)), ''), 'FILE')
        ORDER BY cnt DESC, fmt ASC
        LIMIT 6
    ) f;

    -- Vault catalog overview
    SELECT jsonb_build_object(
        'total_books', COUNT(*),
        'added_in_period', COUNT(*) FILTER (WHERE created_at >= v_since),
        'added_day', COUNT(*) FILTER (WHERE created_at >= v_day_since),
        'added_week', COUNT(*) FILTER (WHERE created_at >= v_week_since),
        'added_month', COUNT(*) FILTER (WHERE created_at >= v_month_since),
        'added_year', COUNT(*) FILTER (WHERE created_at >= v_year_since),
        'channel_posts', COUNT(*) FILTER (WHERE channel_post_message_id IS NOT NULL),
        'total_size_bytes', COALESCE(SUM(COALESCE(file_size, 0)), 0),
        'formats', v_formats
    ) INTO v_vault
    FROM public.telegram_vault_books;

    RETURN jsonb_build_object(
        'period', v_period,
        'generated_at', v_now,
        'periods', v_periods,
        'selected', v_selected,
        'top_books', v_top_books,
        'vault', v_vault
    );
END;
$$;

REVOKE ALL ON FUNCTION public.get_telegram_bot_stats(TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_telegram_bot_stats(TEXT) TO service_role;
