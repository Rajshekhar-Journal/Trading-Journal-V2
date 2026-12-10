/**
 * engine/market-data.js — candles for the rule engine via the `yahoo-finance` Edge Function.
 * One intraday (1-min) fetch per symbol per cycle; daily candles cached once per IST day.
 */
(function (root) {
  const I = root.TLMIndicators;
  const _dailyCache = {};   // { ticker: { day, candles } }

  function ticker(symbol, exchange) {
    if (symbol.includes('.')) return symbol;
    return symbol + (exchange === 'BSE' ? '.BO' : '.NS');
  }

  /**
   * Market-data port: (ticker, interval, range) → Yahoo-style chart result.
   * Browser default: the authenticated `yahoo-finance` Edge Function (auth.js attaches the user token).
   * The backend runner replaces it with a direct server-side fetch via setSource().
   */
  let _source = async (tk, interval, range) => {
    const url = `${APP_CONFIG.SUPABASE_URL}/functions/v1/yahoo-finance?ticker=${encodeURIComponent(tk)}&interval=${interval}&range=${range}`;
    const resp = await fetch(url);
    if (!resp.ok) throw new Error(`price feed ${resp.status} for ${tk}`);
    const data = await resp.json();
    return data?.chart?.result?.[0] || null;
  };
  const setSource = fn => { _source = fn; };
  const _chart = (tk, interval, range) => _source(tk, interval, range);

  function _candles(result) {
    if (!result?.timestamp) return [];
    const q = result.indicators.quote[0];
    return result.timestamp.map((t, i) => ({ time: t, open: q.open[i], high: q.high[i], low: q.low[i], close: q.close[i], volume: q.volume?.[i] || 0 }))
      .filter(c => c.open != null && c.high != null && c.low != null && c.close != null)
      .map(c => ({ time: c.time, open: +c.open.toFixed(2), high: +c.high.toFixed(2), low: +c.low.toFixed(2), close: +c.close.toFixed(2), volume: Math.round(c.volume) }));
  }

  let _settings = null;   // for the holiday list and the stored-candle switch (set by the runner hosts)
  const configure = ({ settings } = {}) => { _settings = settings || null; };

  /**
   * Yahoo adds a zero-volume placeholder candle on exchange holidays (e.g. 02-10). Drop it from daily
   * series so it never counts as the "previous day" for trails, EMA or ATR, and never shows on charts.
   * Only a real placeholder is dropped — a flat zero-volume candle, a weekend, or a holiday in Settings.
   * A trading day that Yahoo reports with zero volume (common for the latest day of thin stocks) is KEPT:
   * dropping it made the engine use the day before as "yesterday".
   */
  function dropHolidays(candles) {
    if (!candles.some(c => c.volume > 0)) return candles;
    const hol = String(_settings?.marketHolidays || '');
    const placeholder = c => {
      if (c.volume > 0) return false;
      if (c.open === c.high && c.high === c.low && c.low === c.close) return true;
      const d = I.istDate(c.time * 1000), wd = new Date(d + 'T00:00:00Z').getUTCDay();
      const [y, m, dd] = d.split('-');
      return wd === 0 || wd === 6 || hol.includes(`${dd}-${m}-${y}`);
    };
    return candles.filter(c => !placeholder(c));
  }

  /** Intraday 1-min candles and last traded price. */
  async function intraday(symbol, exchange) {
    const r = await _chart(ticker(symbol, exchange), '1m', '1d');
    const candles = _candles(r);
    const ltp = r?.meta?.regularMarketPrice || candles[candles.length - 1]?.close || null;
    return { ltp, intraday: candles };
  }

  /** Daily candles (6 months), each tagged with its IST date. Cached per day. */
  async function daily(symbol, exchange) {
    const tk = ticker(symbol, exchange);
    const today = I.istDate(Date.now());
    if (_dailyCache[tk]?.day === today && !(_dailyCache[tk].stale && Date.now() - _dailyCache[tk].at > 5 * 60000)) return _dailyCache[tk].candles;
    // Stored, date-checked candles (Settings → Price Data). A stale result is re-checked every 5 minutes.
    if (_settings?.candleStore?.on && root.TLMCandles) {
      const r = await root.TLMCandles.daily(symbol, exchange, _settings).catch(e => { console.warn('candle store:', symbol, e.message); return null; });
      if (r) { _dailyCache[tk] = { day: today, candles: r.candles, stale: r.status.stale, at: Date.now() }; return r.candles; }
    }
    const candles = dropHolidays(_candles(await _chart(tk, '1d', '6mo'))).map(c => ({ ...c, date: I.istDate(c.time * 1000) }));
    _dailyCache[tk] = { day: today, candles };
    return candles;
  }

  /**
   * Load market data for many symbols in parallel.
   * @param {Array<{symbol, exchange}>} list
   * @returns {Promise<Object>} { SYMBOL: { ltp, intraday, daily } } — failed symbols are omitted.
   */
  async function load(list) {
    const out = {};
    const seen = new Set();
    await Promise.all(list.filter(x => !seen.has(x.symbol) && seen.add(x.symbol)).map(async ({ symbol, exchange }) => {
      try {
        const [i, d] = await Promise.all([intraday(symbol, exchange), daily(symbol, exchange)]);
        out[symbol] = { ...i, daily: d, dataStatus: _settings?.candleStore?.on && root.TLMCandles ? root.TLMCandles.status(symbol) : null };
      } catch (e) {
        console.warn('market data unavailable:', symbol, e.message);
      }
    }));
    return out;
  }

  /**
   * Daily candles from `fromIso` up to today, fetched fresh (no per-day cache, so a chart taken after the
   * close has the complete day). Range chosen to reach `fromIso`.
   */
  async function history(symbol, exchange, fromIso) {
    const today = I.istDate(Date.now());
    const range = root.TLMChartbook ? root.TLMChartbook.rangeFor(fromIso, today) : '2y';
    return dropHolidays(_candles(await _chart(ticker(symbol, exchange), '1d', range)))
      .map(c => ({ ...c, date: I.istDate(c.time * 1000) }))
      .filter(c => c.date >= fromIso);
  }

  /** 1-min candles of one IST day. Yahoo keeps 1-min data for only a few days, so older days give []. */
  async function intradayOn(symbol, exchange, dateIso) {
    const today = I.istDate(Date.now());
    const age = Math.round((Date.parse(today) - Date.parse(dateIso)) / 864e5);
    if (age < 0 || age > 6) return [];
    const r = await _chart(ticker(symbol, exchange), '1m', age === 0 ? '1d' : '5d');
    return _candles(r).filter(c => I.istDate(c.time * 1000) === dateIso);
  }

  const api = { load, intraday, daily, ticker, setSource, history, intradayOn, dropHolidays, configure };
  root.TLMMarketData = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
