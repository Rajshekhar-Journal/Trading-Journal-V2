-- 017_daily_candles.sql — stored, date-checked daily candles for the rule engine (Phase B).
--
-- The 09:00 day start reads yesterday's candle from here instead of "the last row Yahoo returned".
-- Rows are written by the engine (browser or tlm-runner): 15:35 IST provisional from the day's 1-minute
-- candles, final after the close (Yahoo daily, cross-checked), repaired from 1-minute data when missing.
-- Market data is the same for every user, so the table is shared; any signed-in user may read and write.
-- Safe to run twice.

CREATE TABLE IF NOT EXISTS daily_candles (
  symbol           TEXT        NOT NULL,
  exchange         TEXT        NOT NULL DEFAULT 'NSE',
  date             DATE        NOT NULL,
  open             NUMERIC     NOT NULL,
  high             NUMERIC     NOT NULL,
  low              NUMERIC     NOT NULL,
  close            NUMERIC     NOT NULL,
  volume           BIGINT      NOT NULL DEFAULT 0,
  status           TEXT        NOT NULL DEFAULT 'provisional' CHECK (status IN ('provisional', 'final')),
  source           TEXT        NOT NULL DEFAULT 'yahoo',          -- 1m | 1m-repair | yahoo | kite (Phase C)
  xcheck_diff_pct  NUMERIC,                                       -- |Yahoo close − 1-min close| / close × 100
  note             TEXT,
  fetched_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (symbol, exchange, date)
);
CREATE INDEX IF NOT EXISTS daily_candles_sym_date ON daily_candles (symbol, exchange, date DESC);

ALTER TABLE daily_candles ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS daily_candles_read  ON daily_candles;
DROP POLICY IF EXISTS daily_candles_write ON daily_candles;
DROP POLICY IF EXISTS daily_candles_edit  ON daily_candles;
CREATE POLICY daily_candles_read  ON daily_candles FOR SELECT TO authenticated USING (true);
CREATE POLICY daily_candles_write ON daily_candles FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY daily_candles_edit  ON daily_candles FOR UPDATE TO authenticated USING (true) WITH CHECK (true);

-- Check:  SELECT symbol, date, close, status, source, xcheck_diff_pct FROM daily_candles WHERE symbol = 'RPEL' ORDER BY date DESC LIMIT 10;
