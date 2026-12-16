-- ─────────────────────────────────────────────────────────────────────────────
-- Canarywatch · Migration 005 · homepage stock check
-- Run this in your Supabase project → SQL Editor
--
-- 1. A stock checked on the homepage lands on the new account's watchlist
--    without shares or cost, so both may be empty (but only together).
-- 2. People fill those in later from the watchlist row, which needs UPDATE.
-- 3. stock_checks counts checks and the signups that follow them. Only the
--    server (service role) reads or writes it.
-- ─────────────────────────────────────────────────────────────────────────────

-- 1 · Holdings without a position yet
ALTER TABLE public.watchlist
  ALTER COLUMN shares DROP NOT NULL,
  ALTER COLUMN avg_buy_price DROP NOT NULL;

ALTER TABLE public.watchlist
  DROP CONSTRAINT IF EXISTS watchlist_position_both_or_neither;
ALTER TABLE public.watchlist
  ADD CONSTRAINT watchlist_position_both_or_neither
  CHECK ((shares IS NULL) = (avg_buy_price IS NULL));

-- 2 · Filling in what you paid (only those two columns, only your own rows)
DROP POLICY IF EXISTS "Users can update own watchlist" ON public.watchlist;
CREATE POLICY "Users can update own watchlist" ON public.watchlist
  FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

GRANT UPDATE (shares, avg_buy_price) ON public.watchlist TO authenticated;

-- 3 · Check and signup events
CREATE TABLE IF NOT EXISTS public.stock_checks (
  id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  created_at  TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
  -- check: a stock was checked · limited: refused by the hourly limit ·
  -- added: the checked stock reached a watchlist after signup or login
  kind        TEXT NOT NULL CHECK (kind IN ('check', 'limited', 'added')),
  ticker      TEXT NOT NULL,
  -- IP address hashed with a secret and the date; never the address itself
  visitor     TEXT,
  cached      BOOLEAN,
  fmp_calls   SMALLINT NOT NULL DEFAULT 0,
  user_id     UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  -- added only: signup, login or signed_in (already logged in)
  via         TEXT
);

CREATE INDEX IF NOT EXISTS stock_checks_visitor_idx
  ON public.stock_checks (visitor, created_at) WHERE kind = 'check';
CREATE INDEX IF NOT EXISTS stock_checks_kind_idx
  ON public.stock_checks (kind, created_at);

-- No policies: RLS blocks everyone except the service role.
ALTER TABLE public.stock_checks ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.stock_checks FROM anon, authenticated;
GRANT SELECT, INSERT ON public.stock_checks TO service_role;

-- ─────────────────────────────────────────────────────────────────────────────
-- Is it working? Checks, visitors and signups per day:
--
-- SELECT date_trunc('day', created_at)::date                      AS day,
--        COUNT(*) FILTER (WHERE kind = 'check')                    AS checks,
--        COUNT(DISTINCT visitor) FILTER (WHERE kind = 'check')     AS visitors,
--        COUNT(*) FILTER (WHERE kind = 'limited')                  AS limited,
--        COUNT(*) FILTER (WHERE kind = 'added' AND via = 'signup') AS signups,
--        COUNT(*) FILTER (WHERE kind = 'added' AND via <> 'signup') AS logins,
--        SUM(fmp_calls)                                            AS fmp_calls
-- FROM public.stock_checks
-- GROUP BY 1 ORDER BY 1 DESC;
-- ─────────────────────────────────────────────────────────────────────────────
