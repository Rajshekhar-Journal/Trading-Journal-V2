/**
 * engine/candle-store.js — stored, date-checked daily candles for the rule engine (Phase B).
 *
 * The day start must use the candle of the PREVIOUS TRADING DAY, never "whatever row the feed ended with".
 *   provisional(sym, date)   15:35 IST: the day's candle built from its 1-minute candles → status provisional
 *   finalize(sym, date)      after the close (or next morning): Yahoo daily, cross-checked with the 1-minute build
 *   daily(sym, now)          for the engine: stored history + a quality gate on yesterday's candle;
 *                            a missing day is repaired from its 1-minute candles (kept ~6 days); if it still
 *                            fails the symbol is STALE and the runner keeps yesterday's levels.
 * Rows live in the shared `daily_candles` table (migration 017). Same file in the browser and in tlm-runner.
 */
(function (root) {
  const I = root.TLMIndicators;
  const MD = () => root.TLMMarketData;
  const XCHECK_PCT = 0.3;          // Yahoo close vs 1-min close: above this the 1-min build is kept and flagged
  const GAP_PCT = 20;              // a move this large from the previous close needs a corporate-action check
  const MIN_ROWS = 22;             // 21 EMA needs at least this many closed days
  const HISTORY_DAYS = 400;

  const addDays = (iso, n) => new Date(Date.parse(iso + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10);
  const weekday = iso => new Date(iso + 'T00:00:00Z').getUTCDay();
  function isHoliday(iso, settings) {
    const [y, m, d] = iso.split('-');
    return String(settings?.marketHolidays || '').includes(`${d}-${m}-${y}`);
  }
  const isTradingDay = (iso, settings) => weekday(iso) > 0 && weekday(iso) < 6 && !isHoliday(iso, settings);
  function prevTradingDay(iso, settings) {
    let d = addDays(iso, -1);
    for (let i = 0; i < 15 && !isTradingDay(d, settings); i++) d = addDays(d, -1);
    return d;
  }

  /** One daily candle from a day's 1-minute candles. */
  function fromMinutes(mins, date) {
    const m = (mins || []).filter(c => c && c.close > 0);
    if (!m.length) return null;
    return { date, open: m[0].open, high: Math.max(...m.map(c => c.high)), low: Math.min(...m.map(c => c.low)), close: m[m.length - 1].close,
      volume: m.reduce((a, c) => a + (Number(c.volume) || 0), 0) };
  }

  /** Price checks on one candle. Returns the problem in words, or null. */
  function checkRow(row, prev) {
    if (!row) return 'missing';
    const { open: o, high: h, low: l, close: c } = row;
    if (!(o > 0 && h > 0 && l > 0 && c > 0)) return 'zero or missing price';
    if (l > Math.min(o, c) + 1e-6 || h < Math.max(o, c) - 1e-6) return 'high/low do not contain open/close';
    if (prev && prev.close > 0 && Math.abs(c / prev.close - 1) * 100 > GAP_PCT) return `moved ${(Math.abs(c / prev.close - 1) * 100).toFixed(0)}% from the previous close — check for a split or bonus`;
    return null;
  }

  const rowOut = (symbol, exchange, c, extra) => ({ symbol, exchange: exchange || 'NSE', date: c.date, open: +(+c.open).toFixed(2), high: +(+c.high).toFixed(2),
    low: +(+c.low).toFixed(2), close: +(+c.close).toFixed(2), volume: Math.round(Number(c.volume) || 0), ...extra });

  async function _get(symbol, exchange, from, to) { return db.getDailyCandles ? db.getDailyCandles(symbol, exchange || 'NSE', from, to) : null; }

  /** 15:35 IST: today's candle from the session's 1-minute candles (never overwrites a final row). */
  async function provisional(symbol, exchange, date, settings, source = '1m') {
    if (!isTradingDay(date, settings)) return { skipped: 'not a trading day' };
    const have = await _get(symbol, exchange, date, date);
    if (have === null) return { skipped: 'migration 017 not applied' };
    if (have[0]?.status === 'final') return { skipped: 'already final' };
    const c = fromMinutes(await MD().intradayOn(symbol, exchange, date).catch(() => []), date);
    if (!c) return { failed: 'no 1-minute candles' };
    await db.upsertDailyCandles([rowOut(symbol, exchange, c, { status: 'provisional', source, xcheck_diff_pct: null, note: null })]);
    return { saved: 'provisional' };
  }

  /** After the close: Yahoo's daily candle for `date`, cross-checked with the stored 1-minute build. */
  async function finalize(symbol, exchange, date, settings) {
    if (!isTradingDay(date, settings)) return { skipped: 'not a trading day' };
    const have = await _get(symbol, exchange, date, date);
    if (have === null) return { skipped: 'migration 017 not applied' };
    const prov = have[0];
    if (prov?.status === 'final') return { skipped: 'already final' };
    const ydays = await MD().history(symbol, exchange, addDays(date, -10)).catch(() => []);
    const y = (ydays || []).find(c => c.date === date);
    let row;
    if (y && prov) {
      const diff = Math.abs(y.close - prov.close) / prov.close * 100;
      row = diff > XCHECK_PCT
        ? rowOut(symbol, exchange, prov, { status: 'final', source: prov.source, xcheck_diff_pct: +diff.toFixed(2), note: `Yahoo close ${y.close} differs by ${diff.toFixed(2)}%; kept the 1-minute build` })
        : rowOut(symbol, exchange, y, { status: 'final', source: 'yahoo', xcheck_diff_pct: +diff.toFixed(2), note: null });
    } else if (y) row = rowOut(symbol, exchange, y, { status: 'final', source: 'yahoo', xcheck_diff_pct: null, note: 'no 1-minute build to compare' });
    else if (prov) row = rowOut(symbol, exchange, prov, { status: 'final', source: prov.source, xcheck_diff_pct: null, note: 'Yahoo has no candle for this day' });
    else return { failed: 'no candle from Yahoo or 1-minute data' };
    await db.upsertDailyCandles([row]);
    return { saved: 'final', source: row.source, diff: row.xcheck_diff_pct };
  }

  /** First fill: ~1 year of final Yahoo candles (trading days only; existing final rows are kept). */
  async function backfill(symbol, exchange, settings, today) {
    const from = addDays(today, -HISTORY_DAYS);
    const have = await _get(symbol, exchange, from, today);
    if (have === null) return { skipped: 'migration 017 not applied' };
    const done = new Set(have.filter(r => r.status === 'final').map(r => r.date));
    const ydays = await MD().history(symbol, exchange, from).catch(() => []);
    const rows = (ydays || []).filter(c => c.date < today && isTradingDay(c.date, settings) && !done.has(c.date) && c.close > 0)
      .map(c => rowOut(symbol, exchange, c, { status: 'final', source: 'yahoo', xcheck_diff_pct: null, note: 'backfill' }));
    for (let i = 0; i < rows.length; i += 200) await db.upsertDailyCandles(rows.slice(i, i + 200));
    return { saved: rows.length };
  }

  const _status = {};   // symbol → last gate result (shown in alerts and on the feed-health page)

  /**
   * Closed daily candles for the engine, with the quality gate on the previous trading day.
   * @returns { candles, status: { ok, stale, prevDate, row, reason } } — candles shaped like market-data's
   */
  async function daily(symbol, exchange, settings, now = Date.now()) {
    const today = I.istDate(now), prevDate = prevTradingDay(today, settings), from = addDays(today, -HISTORY_DAYS);
    let rows = await _get(symbol, exchange, from, addDays(today, -1));
    if (rows === null) return null;                                         // table missing: caller falls back to the feed
    if (rows.length < MIN_ROWS) { await backfill(symbol, exchange, settings, today); rows = await _get(symbol, exchange, from, addDays(today, -1)) || []; }
    let row = rows.find(r => r.date === prevDate);
    if (!row || row.status !== 'final') { await finalize(symbol, exchange, prevDate, settings).catch(() => null); rows = await _get(symbol, exchange, from, addDays(today, -1)) || rows; row = rows.find(r => r.date === prevDate); }
    if (!row) {                                                              // repair from that day's 1-minute candles
      await provisional(symbol, exchange, prevDate, settings, '1m-repair').catch(() => null);
      rows = await _get(symbol, exchange, from, addDays(today, -1)) || rows; row = rows.find(r => r.date === prevDate);
    }
    const prevRow = row ? rows.filter(r => r.date < row.date).pop() : null;
    const problem = !row ? `no ${prevDate} candle from Yahoo or 1-minute data` : checkRow(row, prevRow) || (rows.length < MIN_ROWS ? `only ${rows.length} days stored` : null);
    const status = { ok: !problem, stale: !!problem, prevDate, reason: problem, row: row ? { date: row.date, status: row.status, source: row.source, xcheck: row.xcheck_diff_pct, close: row.close, low: row.low } : null };
    _status[symbol] = { ...status, checkedAt: now };
    const candles = rows.map(r => ({ time: Math.floor(Date.parse(r.date + 'T09:15:00+05:30') / 1000), date: r.date, open: r.open, high: r.high, low: r.low, close: r.close, volume: r.volume }));
    return { candles, status };
  }

  /** One line for an alert: which candle the levels came from. */
  function dataLine(st) {
    if (!st) return '';
    if (st.stale) return `Data: ${st.prevDate} candle not usable (${st.reason}) — levels kept from the last good day.`;
    const r = st.row;
    return `Data: ${r.date} candle (${r.status}, ${r.source}${r.xcheck != null ? `, cross-check ${r.xcheck}%` : ''}).`;
  }

  /**
   * End-of-day job, called every minute by the runner hosts (cheap when nothing is due):
   * from 15:35 IST a provisional candle per symbol, from 16:10 IST the final one.
   */
  const _eodDone = {};
  async function eod({ symbols, settings, now = Date.now() }) {
    const today = I.istDate(now), min = I.istMinutes(now);
    if (!isTradingDay(today, settings) || min < 935) return { ran: false };
    const phase = min >= 970 ? 'final' : 'provisional';
    const out = { ran: true, phase, saved: 0, failed: [] };
    for (const { symbol, exchange } of symbols) {
      const k = `${today}|${phase}|${symbol}`;
      if (_eodDone[k]) continue;
      const r = await (phase === 'final' ? finalize(symbol, exchange, today, settings) : provisional(symbol, exchange, today, settings)).catch(e => ({ failed: e.message }));
      if (r.saved) out.saved++;
      if (r.failed) out.failed.push(`${symbol}: ${r.failed}`); else _eodDone[k] = true;
    }
    return out;
  }

  const api = { prevTradingDay, isTradingDay, fromMinutes, checkRow, provisional, finalize, backfill, daily, dataLine, eod,
    status: symbol => _status[symbol] || null, allStatus: () => ({ ..._status }), XCHECK_PCT, GAP_PCT };
  root.TLMCandles = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
