/**
 * Stored daily candles (Phase B): previous trading day, holiday-aware placeholder filter, final / cross-check,
 * repair from 1-minute candles, STALE gate, end-of-day job. The RPEL 8–9 Dec 2026 case is the main scenario.
 * Run with:  npm test
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
const G = globalThis;
G.TLM_HOST = 'server';
G.APP_CONFIG = { SUPABASE_URL: 'https://x.invalid' };
for (const f of ['indicators.js', 'market-data.js', 'candle-store.js']) require(path.join(__dirname, '../js/engine', f));
const realMD = G.TLMMarketData, C = G.TLMCandles;
const settings = { marketHolidays: '25-12-2026' };
const ist = (date, hh = 9, mm = 15) => Date.parse(`${date}T${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}:00+05:30`);

// ── in-memory stores ──
let table, yahoo, minutes;
const key = r => `${r.symbol}|${r.exchange}|${r.date}`;
G.db = {
  getDailyCandles: async (s, e, from, to) => [...table.values()].filter(r => r.symbol === s && r.exchange === e && r.date >= from && (!to || r.date <= to)).sort((a, b) => a.date.localeCompare(b.date)).map(r => ({ ...r })),
  upsertDailyCandles: async rows => rows.forEach(r => table.set(key(r), { ...r })),
};
G.TLMMarketData = {
  history: async (s, e, from) => (yahoo[s] || []).filter(c => c.date >= from),
  intradayOn: async (s, e, d) => (minutes[`${s}|${d}`] || []),
};
const tradingDays = (from, to) => { const out = []; for (let d = from; d <= to; d = new Date(Date.parse(d + 'T00:00:00Z') + 864e5).toISOString().slice(0, 10)) if (C.isTradingDay(d, settings)) out.push(d); return out; };
// RPEL-like history: 30 sessions rising to 7 Dec; real 8 Dec candle O2127 H2127 L2079.8 C2095.7
function seed({ with8Dec = true, yahoo8DecVolume = 0 } = {}) {
  table = new Map(); minutes = {};
  const days = tradingDays('2026-10-20', '2026-12-07');
  const hist = days.map((d, i) => { const c = 1800 + i * 9; return { date: d, open: c - 5, high: c + 10, low: c - 12, close: c, volume: 50000 }; });
  hist[hist.length - 1] = { date: '2026-12-07', open: 2074.9, high: 2138, low: 2050, close: 2127.6, volume: 60000 };
  hist.forEach(h => table.set(key({ symbol: 'RPEL', exchange: 'NSE', date: h.date }), { symbol: 'RPEL', exchange: 'NSE', ...h, status: 'final', source: 'yahoo' }));
  yahoo = { RPEL: [...hist] };
  if (with8Dec) yahoo.RPEL.push({ date: '2026-12-08', open: 2127, high: 2127, low: 2079.8, close: 2095.7, volume: yahoo8DecVolume });
}

test('previous trading day skips weekends and Settings holidays', () => {
  assert.equal(C.prevTradingDay('2026-12-09', settings), '2026-12-08');
  assert.equal(C.prevTradingDay('2026-12-07', settings), '2026-12-04');      // Monday → Friday
  assert.equal(C.prevTradingDay('2026-12-28', settings), '2026-12-24');      // 25 Dec holiday, then weekend
});

test('zero-volume filter keeps a real trading day, drops holiday and flat placeholders', () => {
  realMD.configure({ settings });
  const t = d => Math.floor(ist(d) / 1000);
  const out = realMD.dropHolidays([
    { time: t('2026-12-07'), open: 2074.9, high: 2138, low: 2050, close: 2127.6, volume: 60000 },
    { time: t('2026-12-08'), open: 2127, high: 2127, low: 2079.8, close: 2095.7, volume: 0 },   // RPEL: real day, Yahoo volume 0
    { time: t('2026-12-25'), open: 2100, high: 2101, low: 2099, close: 2100, volume: 0 },       // holiday in Settings
    { time: t('2026-12-24'), open: 2100, high: 2100, low: 2100, close: 2100, volume: 0 },       // flat placeholder
  ]);
  assert.deepEqual(out.map(c => c.volume === 0 ? 'zero' : 'v'), ['v', 'zero']);
});

test('RPEL 9 Dec: 8 Dec missing from the store → finalised from Yahoo, gate passes with the real 8 Dec low', async () => {
  seed();
  const r = await C.daily('RPEL', 'NSE', settings, ist('2026-12-09', 9, 0));
  assert.equal(r.status.ok, true);
  assert.equal(r.status.prevDate, '2026-12-08');
  assert.equal(r.status.row.low, 2079.8);
  assert.equal(r.status.row.status, 'final');
  assert.equal(r.candles.at(-1).date, '2026-12-08');
  assert.match(C.dataLine(r.status), /2026-12-08 candle \(final, yahoo/);
});

test('Yahoo lacks 8 Dec but 1-minute candles exist → repaired from them', async () => {
  seed({ with8Dec: false });
  minutes['RPEL|2026-12-08'] = [
    { time: 1, open: 2127, high: 2127, low: 2100, close: 2110, volume: 100 },
    { time: 2, open: 2110, high: 2115, low: 2079.8, close: 2095.7, volume: 200 }];
  const r = await C.daily('RPEL', 'NSE', settings, ist('2026-12-09', 9, 0));
  assert.equal(r.status.ok, true);
  assert.equal(r.status.row.source, '1m-repair');
  assert.equal(r.status.row.low, 2079.8);
});

test('no 8 Dec data anywhere → STALE, candles end at 7 Dec and the reason names the date', async () => {
  seed({ with8Dec: false });
  const r = await C.daily('RPEL', 'NSE', settings, ist('2026-12-09', 9, 0));
  assert.equal(r.status.stale, true);
  assert.match(r.status.reason, /2026-12-08/);
  assert.match(C.dataLine(r.status), /levels kept/);
  assert.equal(C.status('RPEL').stale, true);
});

test('cross-check: Yahoo close > 0.3% away from the 1-minute build keeps the 1-minute build and flags it', async () => {
  seed({ with8Dec: false });
  yahoo.RPEL.push({ date: '2026-12-08', open: 2127, high: 2127, low: 2079.8, close: 2130, volume: 0 });
  table.set('RPEL|NSE|2026-12-08', { symbol: 'RPEL', exchange: 'NSE', date: '2026-12-08', open: 2127, high: 2127, low: 2079.8, close: 2095.7, volume: 300, status: 'provisional', source: '1m' });
  const r = await C.finalize('RPEL', 'NSE', '2026-12-08', settings);
  assert.equal(r.source, '1m'); assert.ok(r.diff > 1);
  const row = table.get('RPEL|NSE|2026-12-08');
  assert.equal(row.status, 'final'); assert.equal(row.close, 2095.7); assert.match(row.note, /differs/);
});

test('a jump over 20% (split or bonus) fails the gate', async () => {
  seed({ with8Dec: false });
  yahoo.RPEL.push({ date: '2026-12-08', open: 1050, high: 1060, low: 1040, close: 1048, volume: 9000 });
  const r = await C.daily('RPEL', 'NSE', settings, ist('2026-12-09', 9, 0));
  assert.equal(r.status.stale, true); assert.match(r.status.reason, /split or bonus/);
});

test('short history is back-filled first', async () => {
  seed(); for (const k of [...table.keys()]) table.delete(k);
  const r = await C.daily('RPEL', 'NSE', settings, ist('2026-12-09', 9, 0));
  assert.equal(r.status.ok, true); assert.ok(r.candles.length > 30);
});

test('end-of-day job: nothing before 15:35, provisional at 15:40, final from 16:10, never on a holiday', async () => {
  seed();
  minutes['RPEL|2026-12-08'] = [{ time: 1, open: 2127, high: 2127, low: 2079.8, close: 2095.7, volume: 300 }];
  const sym = [{ symbol: 'RPEL', exchange: 'NSE' }];
  assert.equal((await C.eod({ symbols: sym, settings, now: ist('2026-12-08', 15, 20) })).ran, false);
  await C.eod({ symbols: sym, settings, now: ist('2026-12-08', 15, 40) });
  assert.equal(table.get('RPEL|NSE|2026-12-08').status, 'provisional');
  await C.eod({ symbols: sym, settings, now: ist('2026-12-08', 16, 15) });
  const row = table.get('RPEL|NSE|2026-12-08');
  assert.equal(row.status, 'final'); assert.equal(row.source, 'yahoo'); assert.equal(row.xcheck_diff_pct, 0);
  assert.equal((await C.eod({ symbols: sym, settings, now: ist('2026-12-25', 16, 15) })).ran, false);
});

test('a final candle is never overwritten by a later 1-minute build', async () => {
  seed();
  minutes['RPEL|2026-12-07'] = [{ time: 1, open: 1, high: 1, low: 1, close: 1, volume: 1 }];
  assert.equal((await C.provisional('RPEL', 'NSE', '2026-12-07', settings)).skipped, 'already final');
  assert.equal(table.get('RPEL|NSE|2026-12-07').close, 2127.6);
});
