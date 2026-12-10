/**
 * js/db-cloud.js — Cloud Data Layer (Phase 2)
 * Async replacement for db.js using Supabase.
 * Same public API as db.js — all modules work without changes
 * except that every call must be awaited.
 *
 * Pattern: db.getTrades() → await db.getTrades()
 */

const db = (() => {
  // ── Helpers ──────────────────────────────────────────────────────────────
  function _sb() { return auth.getClient(); }
  function _uid() { return auth.getUser()?.id; }

  function _generateId(prefix = 'id') {
    return `${prefix}_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`;
  }

  /** Surface a save error to the user and stop the caller (no silent fallbacks). */
  function _fail(what, error) {
    console.error(what + ':', error);
    if (globalThis.app?.toast) globalThis.app.toast(`${what}: ${error.message}`, 'error', 6000);
    throw new Error(error.message);
  }

  // ── Change notification system (compatibility with Phase 1) ───────────────
  const _listeners = {};
  function _notifyChange(type) {
    (_listeners[type] || []).forEach(fn => { try { fn(); } catch(e) {} });
    (_listeners['any'] || []).forEach(fn => { try { fn(type); } catch(e) {} });
  }
  function on(type, fn) {
    if (!_listeners[type]) _listeners[type] = [];
    _listeners[type].push(fn);
  }
  function off(type, fn) {
    if (_listeners[type]) _listeners[type] = _listeners[type].filter(f => f !== fn);
  }

  // ════════════════════════════════════════════════════════════════════════
  // TRADES
  // ════════════════════════════════════════════════════════════════════════

  async function getTrades() {
    const { data, error } = await _sb().from('trades').select('*').eq('user_id', _uid()).order('created_at', { ascending: false });
    if (error) { console.error('getTrades:', error); return []; }
    return (data || []).map(_rowToTrade);
  }

  async function getOpenTrades() {
    const all = await getTrades();
    return all.filter(t => getTradeRemainingQty(t) > 0);
  }

  async function getClosedTrades() {
    const all = await getTrades();
    return all.filter(t => getTradeRemainingQty(t) <= 0 && t.entries && t.entries.length > 0);
  }

  async function getTradeById(id) {
    const { data, error } = await _sb().from('trades').select('*').eq('id', id).eq('user_id', _uid()).single();
    if (error || !data) return null;
    return _rowToTrade(data);
  }

  async function saveTrade(trade) {
    // Keep the lifecycle state in line with the recorded rows (linked exits, adds, stop revisions) on every save.
    const S = (typeof globalThis !== 'undefined' ? globalThis : window).TLMStrategies;
    if (trade && trade.tlmState && S && S.reconcileManual) trade = { ...trade, tlmState: S.reconcileManual(trade.tlmState, trade) };
    const row = _tradeToRow(trade, _uid());
    const { error } = await _sb().from('trades').upsert(row, { onConflict: 'id' });
    if (error) _fail('Trade save failed', error);
    _notifyChange('trades');
  }

  async function deleteTrade(id) {
    const { error } = await _sb().from('trades').delete().eq('id', id).eq('user_id', _uid());
    if (error) { console.error('deleteTrade:', error); return; }
    _notifyChange('trades');
  }

  // ── Trade shape converters ────────────────────────────────────────────────
  function _rowToTrade(row) {
    return {
      id:              row.id,
      symbol:          row.symbol,
      sector:          row.sector          || '',
      direction:       row.direction,
      tradeType:       row.trade_type,
      exchange:        row.exchange        || 'NSE',
      playbookId:      row.playbook_id,
      playbookVersion: row.playbook_version || '',
      initialStop:     row.initial_stop,
      currentStop:     row.current_stop    || row.initial_stop,
      rpt:             row.rpt             || null,
      cmp:             row.cmp,
      chartLink:       row.chart_link      || null,
      swingLow:        row.swing_low       || 0,
      entryATR:        row.entry_atr       || 0,
      tlmState:        row.tlm_state       || null,
      positionSizeMax: row.position_size_max || null,
      entries:         row.entries         || [],
      pyramids:        row.pyramids        || [],
      partialExits:    row.partial_exits   || [],
      finalExit:       row.final_exit      || null,
      stopRevisions:   row.stop_revisions  || [],
      alerts:          row.alerts          || [],
      notes:           row.notes           || [],
      ruleFollowed:    row.rule_followed,
      ruleBreakNote:   row.rule_break_note,
      reviewStatus:    row.review_status,
      rating:          row.rating,
      tags:            row.tags            || [],
      createdAt:       row.created_at,
      closedAt:        row.closed_at       || null,
      updatedAt:       row.updated_at,
    };
  }

  function _tradeToRow(trade, uid) {
    return {
      id:              trade.id || _generateId('tr'),
      user_id:         uid,
      symbol:          trade.symbol,
      sector:          trade.sector          || null,
      direction:       trade.direction,
      trade_type:      trade.tradeType  || trade.trade_type  || 'Equity',
      exchange:        trade.exchange        || 'NSE',
      playbook_id:     trade.playbookId || trade.playbook_id || null,
      playbook_version: trade.playbookVersion || trade.playbook_version || null,
      initial_stop:    trade.initialStop || trade.initial_stop || null,
      current_stop:    trade.currentStop || trade.current_stop || trade.initialStop || null,
      rpt:             trade.rpt             || null,
      cmp:             trade.cmp             || null,
      chart_link:      trade.chartLink  || trade.chart_link  || null,
      swing_low:       trade.swingLow   || trade.swing_low   || 0,
      entry_atr:       trade.entryATR   || trade.entry_atr   || 0,
      tlm_state:       trade.tlmState   || trade.tlm_state   || null,
      position_size_max: trade.positionSizeMax || null,
      entries:         trade.entries         || [],
      pyramids:        trade.pyramids        || [],
      partial_exits:   trade.partialExits    || trade.partial_exits  || [],
      final_exit:      trade.finalExit       || trade.final_exit     || null,
      stop_revisions:  trade.stopRevisions   || trade.stop_revisions || [],
      alerts:          trade.alerts          || [],
      notes:           trade.notes           || [],
      rule_followed:   trade.ruleFollowed    ?? trade.rule_followed  ?? true,
      rule_break_note: trade.ruleBreakNote   || trade.rule_break_note || null,
      review_status:   trade.reviewStatus    || trade.review_status  || 'Pending',
      rating:          trade.rating          || 0,
      tags:            trade.tags            || [],
      closed_at:       trade.closedAt        || trade.closed_at      || null,
      updated_at:      new Date().toISOString(),
    };
  }

  // ── Remaining Qty (synchronous — pure calculation, no DB needed) ──────────
  function getTradeRemainingQty(trade) {
    if (!trade || !trade.entries) return 0;
    const totalEntry    = trade.entries.reduce((s, e) => s + (Number(e.qty) || 0), 0);
    const totalPyramid  = (trade.pyramids || []).reduce((s, p) => s + (Number(p.qty) || 0), 0);
    const totalPartial  = (trade.partialExits || []).reduce((s, p) => s + (Number(p.qty) || 0), 0);
    const finalQty      = trade.finalExit ? (Number(trade.finalExit.qty) || 0) : 0;
    return (totalEntry + totalPyramid) - (totalPartial + finalQty);
  }

  // ════════════════════════════════════════════════════════════════════════
  // CAPITAL
  // ════════════════════════════════════════════════════════════════════════

  async function getCapital() {
    const { data, error } = await _sb().from('capital').select('*').eq('user_id', _uid()).order('date', { ascending: true });
    if (error) { console.error('getCapital:', error); return []; }
    return (data || []).map(r => ({
      id:             r.id,
      date:           r.date,
      type:           r.type,
      amount:         r.amount,
      note:           r.note,
      remarks:        r.note, // map to remarks for UI
      runningBalance: r.running_balance,
    }));
  }

  async function saveCapitalTransaction(txn) {
    const uid = _uid();
    // Calculate running balance
    const existing = await getCapital();
    const isExisting = txn.id && existing.some(c => c.id === txn.id);
    const newTxn = { id: _generateId('cap'), ...txn };
    const allTxns = isExisting
      ? existing.map(c => c.id === txn.id ? { ...c, ...txn } : c)
      : [...existing, newTxn];
      
    allTxns.sort((a, b) => new Date(a.date) - new Date(b.date));
    
    let balance = 0;
    allTxns.forEach(c => {
      if (c.type === 'Deposit' || c.type === 'Adjustment') balance += Number(c.amount);
      else if (c.type === 'Withdrawal') balance -= Number(c.amount);
      c.runningBalance = balance;
    });
    
    // Upsert the target txn (with updated running balance)
    const target = allTxns.find(c => c.id === (txn.id || newTxn.id));
    if (!target) return;
    
    const { error } = await _sb().from('capital').upsert({
      id:              target.id,
      user_id:         uid,
      date:            target.date,
      type:            target.type,
      amount:          target.amount,
      note:            target.remarks || target.note || null,
      running_balance: target.runningBalance,
    }, { onConflict: 'id' });
    
    if (error) { console.error('saveCapitalTransaction:', error); return; }
    // Recalculate all running balances and update in bulk
    await _recalcCapitalBalances();
    _notifyChange('capital');
  }

  async function deleteCapitalTransaction(id) {
    const { error } = await _sb().from('capital').delete().eq('id', id).eq('user_id', _uid());
    if (error) { console.error('deleteCapitalTransaction:', error); return; }
    await _recalcCapitalBalances();
    _notifyChange('capital');
  }

  async function _recalcCapitalBalances() {
    const all = await getCapital();
    all.sort((a, b) => new Date(a.date) - new Date(b.date));
    let balance = 0;
    const updates = all.map(c => {
      if (c.type === 'Deposit' || c.type === 'Adjustment') balance += Number(c.amount);
      else if (c.type === 'Withdrawal') balance -= Number(c.amount);
      return { id: c.id, user_id: _uid(), date: c.date, type: c.type, amount: c.amount, note: c.remarks || c.note, running_balance: balance };
    });
    if (updates.length > 0) {
      await _sb().from('capital').upsert(updates, { onConflict: 'id' });
    }
  }

  // ════════════════════════════════════════════════════════════════════════
  // PLAYBOOKS
  // ════════════════════════════════════════════════════════════════════════

  async function getPlaybooks() {
    const { data, error } = await _sb().from('playbooks').select('*').eq('user_id', _uid()).order('created_at', { ascending: true });
    if (error) { console.error('getPlaybooks:', error); return []; }
    return (data || []).map(r => ({
      id:             r.id,
      name:           r.name,
      version:        r.version,
      currentVersion: r.version,          // ← alias so UI can use either field
      status:         r.status,
      category:       r.category,
      description:    r.description,
      objective:      r.objective,
      marketType:     r.market_type,
      suitableTrend:  r.suitable_trend,
      riskCategory:   r.risk_category,
      idealHoldingPeriod: r.ideal_holding_period,
      entryRules:     r.entry_rules     || [],
      exitRules:      r.exit_rules      || {},
      riskRules:      r.risk_rules      || {},
      checklist:      r.checklist       || [],
      versionHistory: r.version_history || [],
      createdAt:      r.created_at,
      updatedAt:      r.updated_at,
    }));
  }

  async function getPlaybookById(id) {
    if (!id) return null;
    const { data, error } = await _sb().from('playbooks').select('*').eq('id', id).eq('user_id', _uid()).single();
    if (error || !data) return null;
    return {
      id:             data.id,
      name:           data.name,
      version:        data.version,
      currentVersion: data.version,         // ← alias
      status:         data.status,
      category:       data.category,
      description:    data.description,
      objective:      data.objective,
      marketType:     data.market_type,
      suitableTrend:  data.suitable_trend,
      riskCategory:   data.risk_category,
      idealHoldingPeriod: data.ideal_holding_period,
      entryRules:     data.entry_rules     || [],
      exitRules:      data.exit_rules      || [],
      riskRules:      data.risk_rules      || [],
      checklist:      data.checklist       || [],
      versionHistory: data.version_history || [],
      createdAt:      data.created_at,
      updatedAt:      data.updated_at,
    };
  }

  async function savePlaybook(pb) {
    const uid = _uid();
    const id = pb.id || _generateId('pb');

    // Core payload — always works (matches 001_initial_schema.sql)
    const corePayload = {
      id,
      user_id:         uid,
      name:            pb.name,
      version:         pb.version || pb.currentVersion || '1.0',
      status:          pb.status  || 'Draft',
      category:        pb.category        || null,
      description:     pb.description     || null,
      entry_rules:     pb.entryRules  || pb.entry_rules  || [],
      exit_rules:      pb.exitRules   || pb.exit_rules   || [],
      risk_rules:      pb.riskRules   || pb.risk_rules   || [],
      checklist:       pb.checklist   || [],
      version_history: pb.versionHistory || pb.version_history || [],
      updated_at:      new Date().toISOString(),
    };

    // Extended payload — works after migration 002
    const extendedPayload = {
      ...corePayload,
      objective:            pb.objective           || null,
      market_type:          pb.marketType          || null,
      suitable_trend:       pb.suitableTrend       || null,
      risk_category:        pb.riskCategory        || null,
      ideal_holding_period: pb.idealHoldingPeriod  || null,
    };

    // Try extended first, fall back to core if columns don't exist yet
    let { error } = await _sb().from('playbooks').upsert(extendedPayload, { onConflict: 'id' });
    if (error) {
      console.warn('savePlaybook extended failed, trying core payload:', error.message);
      const res = await _sb().from('playbooks').upsert(corePayload, { onConflict: 'id' });
      if (res.error) { console.error('savePlaybook core also failed:', res.error); return; }
    }
    _notifyChange('playbooks');
  }

  // ════════════════════════════════════════════════════════════════════════
  // SETTINGS
  // ════════════════════════════════════════════════════════════════════════

  async function getSettings() {
    const uid = _uid();
    const { data, error } = await _sb().from('settings').select('data').eq('user_id', uid).single();
    if (error || !data) return getDefaultSettings();
    return { ...getDefaultSettings(), ...data.data };
  }

  async function saveSettings(settings) {
    const uid = _uid();
    const { error } = await _sb().from('settings').upsert(
      { user_id: uid, data: settings, updated_at: new Date().toISOString() },
      { onConflict: 'user_id' }
    );
    if (error) { console.error('saveSettings:', error); return; }
    _notifyChange('settings');
  }

  // ── Market Health (stored inside settings) ────────────────────────────────
  async function getMarketHealth() {
    const s = await getSettings();
    return s.marketHealth || {};
  }

  async function saveMarketHealth(data) {
    const s = await getSettings();
    s.marketHealth = { ...data, lastUpdated: new Date().toISOString().split('T')[0] };
    await saveSettings(s);
  }

  // ════════════════════════════════════════════════════════════════════════
  // EQUITY SNAPSHOTS
  // ════════════════════════════════════════════════════════════════════════

  async function getEquitySnapshots() {
    const { data, error } = await _sb().from('equity_snapshots').select('*').eq('user_id', _uid()).order('date', { ascending: true });
    if (error) { console.error('getEquitySnapshots:', error); return []; }
    return (data || []).map(r => ({ date: r.date, equity: r.equity }));
  }

  async function saveEquitySnapshot(snapshot) {
    const { error } = await _sb().from('equity_snapshots').upsert({
      user_id: _uid(),
      date:    snapshot.date,
      equity:  snapshot.equity,
    }, { onConflict: 'user_id,date' });
    if (error) console.error('saveEquitySnapshot:', error);
  }

  // ════════════════════════════════════════════════════════════════════════
  // SEEDING — Not needed in Phase 2 (cloud data persists)
  // ════════════════════════════════════════════════════════════════════════
  function isSeeded()  { return true; } // Always true in cloud mode
  function markSeeded() {}
  function clearAll()  {} // legacy no-op

  // ── Full account data reset (used by Settings → Reset All Data) ───────────
  // Deletes every row owned by the current user from all Supabase tables.
  async function resetAllData() {
    const uid = _uid();
    if (!uid) throw new Error('Not authenticated');
    const sb = _sb();
    const tables = ['trades', 'paper_trades', 'watchlist', 'alert_log', 'trade_snapshots',
                    'capital', 'playbooks', 'settings', 'equity_snapshots'];
    const errors = [];
    for (const table of tables) {
      const { error } = await sb.from(table).delete().eq('user_id', uid);
      if (error) {
        console.warn(`resetAllData: could not clear ${table}:`, error.message);
        errors.push(table);
      }
    }
    return errors; // empty array = full success
  }

  // ── Default Settings ──────────────────────────────────────────────────────
  function getDefaultSettings() {
    return {
      general: {
        traderName: 'Trader', baseCurrency: 'INR',
        timezone: 'Asia/Kolkata', dateFormat: 'DD-MM-YYYY',
        financialYearStart: 'April', defaultStartupModule: 'dashboard',
        defaultDateRange: 'YTD'
      },
      tradingDefaults: {
        defaultTradeType: 'Equity', defaultDirection: 'Long',
        defaultRPT: 10000, maxOpenPositions: 10,
        defaultReviewStatus: 'Pending', autoOpenAfterSave: true
      },
      riskManagement: {
        maxPortfolioHeat: 4, warningPortfolioHeat: 3.5,
        maxRPT: 15000, riskMode: 'Dynamic', riskPercent: 1,
        fixedRiskAmount: 10000,
        riskColorThresholds: { safe: 2, warning: 3, danger: 4 }
      },
      charges: {
        broker: 'Zerodha',
        equity: { brokerage: 0, stt: 0.001, exchangeCharge: 0.0000335, sebiCharge: 0.000001, gst: 0.18, stampDuty: 0.00015 },
        intraday: { brokerage: 20, brokeragePercent: 0.0003, stt: 0.00025, exchangeCharge: 0.0000335, sebiCharge: 0.000001, gst: 0.18, stampDuty: 0.00003 },
        futures: { brokerage: 20, brokeragePercent: 0.0003, stt: 0.0002, exchangeCharge: 0.00002, sebiCharge: 0.000001, gst: 0.18, stampDuty: 0.00002 }
      },
      tlmParams: {},   // overrides for TLMRules.DEFAULT_PARAMS (Settings → Trade Lifecycle)
      marketHealth: {
        trend: 'Uptrend', breadthValue: 0, breadthClassification: 'Neutral',
        guidance: 'Observe', lastUpdated: new Date().toISOString().split('T')[0]
      }
    };
  }

  // ════════════════════════════════════════════════════════════════════════
  // WATCHLIST
  // ════════════════════════════════════════════════════════════════════════

  async function getWatchlist() {
    const uid = _uid();
    if (!uid) return [];
    const { data, error } = await _sb().from('watchlist').select('*').eq('user_id', uid).order('created_at', { ascending: false });
    if (error) { console.error('getWatchlist:', error); return []; }
    return data || [];
  }

  async function saveWatchlistItem(item) {
    const uid = _uid();
    if (!uid) { console.error('saveWatchlistItem: not logged in'); return null; }
    if (!item.id) item.id = (typeof crypto !== 'undefined' && crypto.randomUUID) ? crypto.randomUUID() : _generateId('wl');
    const payload = {
      id:            item.id,
      user_id:       uid,
      symbol:        item.symbol,
      sector:        item.sector        || null,
      trigger_price: item.trigger_price,
      stop_loss:     item.stop_loss,
      notes:         item.notes         || null,
      status:        item.status        || 'monitoring',
      mode:          item.mode          || 'both',
      rpt:           item.rpt           || null,
      triggered_at:  item.triggered_at  || null,
      created_at:    item.created_at    || new Date().toISOString(),
      // sent only when set, so the page keeps working until migration 014 (watchlist.strategy) has been run
      ...(item.strategy ? { strategy: item.strategy } : {})
    };
    const { error } = await _sb().from('watchlist').upsert(payload, { onConflict: 'id' });
    if (error) {
      console.error('saveWatchlistItem:', error);
      if (globalThis.app?.toast) globalThis.app.toast('Save failed: ' + error.message, 'error');
      throw new Error(error.message);
    }
    _notifyChange('watchlist_updated');
    return payload;
  }

  async function deleteWatchlistItem(id) {
    const uid = _uid();
    const { error } = await _sb().from('watchlist').delete().eq('id', id).eq('user_id', uid);
    if (error) { console.error('deleteWatchlistItem:', error); throw new Error(error.message); }
    _notifyChange('watchlist_updated');
  }

  // ════════════════════════════════════════════════════════════════════════
  // PAPER TRADES  (same JSON shape as real trades — all calc.* functions work)
  // ════════════════════════════════════════════════════════════════════════

  async function getPaperTrades() {
    const uid = _uid();
    if (!uid) return [];
    const { data, error } = await _sb().from('paper_trades').select('*').eq('user_id', uid).order('created_at', { ascending: false });
    if (error) { console.error('getPaperTrades:', error); return []; }
    return (data || []).map(_rowToTrade); // reuse same deserialiser as real trades
  }

  async function getOpenPaperTrades() {
    const all = await getPaperTrades();
    return all.filter(t => getTradeRemainingQty(t) > 0);
  }

  async function getPaperTradeById(id) {
    const uid = _uid();
    if (!uid) return null;
    const { data, error } = await _sb().from('paper_trades').select('*').eq('id', id).eq('user_id', uid).single();
    if (error || !data) return null;
    return _rowToTrade(data);
  }

  async function savePaperTrade(trade) {
    const uid = _uid();
    if (!uid) throw new Error('Not authenticated');
    const row = _tradeToRow(trade, uid); // same serialiser as real trades
    const { error } = await _sb().from('paper_trades').upsert(row, { onConflict: 'id' });
    if (error) _fail('Paper trade save failed', error);
    _notifyChange('paper_trades_updated');
  }

  async function deletePaperTrade(id) {
    const { error } = await _sb().from('paper_trades').delete().eq('id', id).eq('user_id', _uid());
    if (error) { console.error('deletePaperTrade:', error); throw new Error(error.message); }
    _notifyChange('paper_trades_updated');
  }

  // ════════════════════════════════════════════════════════════════════════
  // ALERT LOG  (Trade Lifecycle alerts — real and paper)
  // ════════════════════════════════════════════════════════════════════════

  /** Alerts newest first. opts: { since (ISO), until (ISO), limit } */
  async function getAlerts(opts = {}) {
    const uid = _uid();
    if (!uid) return [];
    let q = _sb().from('alert_log').select('*').eq('user_id', uid).order('created_at', { ascending: false });
    if (opts.since) q = q.gte('created_at', opts.since);
    if (opts.until) q = q.lte('created_at', opts.until);
    q = q.limit(opts.limit || 1000);
    const { data, error } = await q;
    if (error) { console.error('getAlerts:', error); return []; }
    return data || [];
  }

  async function insertAlert(row) {
    const record = { id: row.id || _generateId('al'), user_id: _uid(), created_at: new Date().toISOString(), ...row };
    const { error } = await _sb().from('alert_log').insert(record);
    if (error) _fail('Alert log save failed', error);
    _notifyChange('alerts');
    return record;
  }

  async function updateAlert(id, patch) {
    const { error } = await _sb().from('alert_log').update(patch).eq('id', id).eq('user_id', _uid());
    if (error) _fail('Alert update failed', error);
    _notifyChange('alerts');
  }

  // ════════════════════════════════════════════════════════════════════════
  // TRADE SNAPSHOTS  (entry-day chart data)
  // ════════════════════════════════════════════════════════════════════════

  async function saveSnapshot(snap) {
    const record = { id: snap.id || _generateId('sn'), user_id: _uid(), ...snap };
    const { error } = await _sb().from('trade_snapshots').insert(record);
    if (error) _fail('Chart snapshot save failed', error);
    return record;
  }

  async function getSnapshots(tradeId) {
    const { data, error } = await _sb().from('trade_snapshots').select('*').eq('user_id', _uid()).eq('trade_id', tradeId).order('taken_at');
    if (error) { console.error('getSnapshots:', error); return []; }
    return data || [];
  }

  // ════════════════════════════════════════════════════════════════════════
  // DAILY CANDLES  (stored, date-checked daily candles for the rule engine — migration 017)
  // ════════════════════════════════════════════════════════════════════════

  /** Daily candles for one symbol, oldest first. null when migration 017 is not applied. */
  async function getDailyCandles(symbol, exchange, fromIso, toIso) {
    let q = _sb().from('daily_candles').select('*').eq('symbol', symbol).eq('exchange', exchange || 'NSE').gte('date', fromIso);
    if (toIso) q = q.lte('date', toIso);
    const { data, error } = await q.order('date', { ascending: true }).limit(1000);
    if (error) { console.warn('getDailyCandles:', error.message); return null; }
    return (data || []).map(r => ({ ...r, date: String(r.date).slice(0, 10), open: +r.open, high: +r.high, low: +r.low, close: +r.close, volume: +r.volume,
      xcheck_diff_pct: r.xcheck_diff_pct == null ? null : +r.xcheck_diff_pct }));
  }

  /** Insert or replace daily candles (key: symbol + exchange + date). */
  async function upsertDailyCandles(rows) {
    if (!rows || !rows.length) return;
    const { error } = await _sb().from('daily_candles').upsert(rows.map(r => ({ ...r, exchange: r.exchange || 'NSE', fetched_at: new Date().toISOString() })), { onConflict: 'symbol,exchange,date' });
    if (error) throw new Error('Daily candle save failed: ' + error.message);
  }

  /** Light list of saved charts (no candle data) — null when migration 007 is not applied. */
  async function getSnapshotIndex() {
    const { data, error } = await _sb().from('trade_snapshots').select('id,trade_id,kind,rule_id,entry_ref,final,taken_at').eq('user_id', _uid()).limit(20000);
    if (error) { console.warn('getSnapshotIndex:', error.message); return null; }
    return data || [];
  }

  /** Save (or replace) one Chartbook chart; removes older copies of the same chart. */
  async function saveChartSnapshot(snap) {
    const uid = _uid();
    const record = { ...snap, user_id: uid };
    // 1-min candles can't be re-fetched after a few days: when none came back, keep the ones already saved.
    if (!(record.intraday || []).length) delete record.intraday;
    const { error } = await _sb().from('trade_snapshots').upsert(record, { onConflict: 'id' });
    if (error) throw new Error(error.message);
    await _sb().from('trade_snapshots').delete().eq('user_id', uid).eq('trade_id', snap.trade_id)
      .eq('entry_ref', snap.entry_ref).eq('rule_id', snap.rule_id).neq('id', snap.id);
    _notifyChange('charts');
    return record;
  }

  /** Chartbook notes & lessons: { tradeId: text }. */
  async function getChartbookNotes() {
    const { data, error } = await _sb().from('chartbook_notes').select('trade_id,notes').eq('user_id', _uid());
    if (error) { console.warn('getChartbookNotes:', error.message); return {}; }
    return Object.fromEntries((data || []).map(r => [r.trade_id, r.notes || '']));
  }

  async function saveChartbookNote(tradeId, mode, notes) {
    const { error } = await _sb().from('chartbook_notes').upsert(
      { user_id: _uid(), trade_id: tradeId, mode, notes, updated_at: new Date().toISOString() }, { onConflict: 'user_id,trade_id' });
    if (error) _fail('Note save failed', error);
  }

  // ════════════════════════════════════════════════════════════════════════
  // RULE RUNNER STATUS + LOCK  (migration 006)
  // ════════════════════════════════════════════════════════════════════════

  /** Backend runner heartbeat row, or null when migration 006 is not applied. */
  async function getRunnerStatus() {
    const { data, error } = await _sb().from('runner_status').select('*').eq('id', 'tlm-runner').maybeSingle();
    if (error) return null;
    return data;
  }

  /** One rule cycle at a time across browser and server. Missing RPC (old database) → allowed. */
  async function tryRunnerLock(holder, seconds = 90) {
    const { data, error } = await _sb().rpc('tlm_runner_try_lock', { p_holder: holder, p_seconds: seconds });
    if (error) return error.code === 'PGRST202' || /Could not find the function/i.test(error.message || '');
    return data === true;
  }

  async function releaseRunnerLock(holder) {
    await _sb().rpc('tlm_runner_unlock', { p_holder: holder });
  }

  // ════════════════════════════════════════════════════════════════════════
  // AUTO TRADE ENGINE — Phase 1, read only  (migration 009)
  // ════════════════════════════════════════════════════════════════════════

  /** Order Gateway health row, or null when migration 009 is not applied / the gateway never ran. */
  /** Ask the Order Gateway to read the broker now (migration 016). Returns the request time. */
  async function requestBrokerSync() {
    const uid = _uid(); if (!uid) throw new Error('Not signed in');
    const at = new Date().toISOString();
    const { data, error } = await _sb().from('exec_state').update({ sync_requested_at: at }).eq('user_id', uid).select('user_id');
    if (error) throw new Error(error.message);
    if (!data || !data.length) throw new Error('The gateway has not reported yet — start it and link the journal account first.');
    return at;
  }

  async function getExecState() {
    const uid = _uid();
    if (!uid) return null;
    const { data, error } = await _sb().from('exec_state').select('*').eq('user_id', uid).maybeSingle();
    if (error) return null;
    return data;
  }

  /** Open journal-vs-broker differences reported by the gateway (never auto-corrected). */
  async function getOpenDrift() {
    const uid = _uid();
    if (!uid) return [];
    const { data, error } = await _sb().from('drift_log').select('*').eq('user_id', uid).eq('status', 'open').order('severity', { ascending: true }).order('symbol');
    if (error) return [];
    return data || [];
  }

  /** Latest broker snapshot row { data, taken_at } for 'holdings' | 'positions' | 'funds', or null. */
  async function getBrokerSnapshot(kind) {
    const uid = _uid();
    if (!uid) return null;
    const { data, error } = await _sb().from('broker_snapshots').select('*').eq('user_id', uid).eq('kind', kind).maybeSingle();
    if (error) return null;
    return data;
  }

  /** GTTs currently in the broker's list (as of the last gateway sync). */
  async function getBrokerGtts() {
    const uid = _uid();
    if (!uid) return [];
    const { data, error } = await _sb().from('broker_gtts').select('*').eq('user_id', uid).eq('present', true);
    if (error) return [];
    return data || [];
  }

  /** Order intents (Phase 2: shadow only — what WOULD be sent; nothing is). Newest first. */
  async function getOrderIntents(opts = {}) {
    const uid = _uid();
    if (!uid) return [];
    let q = _sb().from('order_intents').select('*').eq('user_id', uid);
    if (opts.since) q = q.gte('created_at', opts.since);
    const { data, error } = await q.order('created_at', { ascending: false }).limit(opts.limit || 50);
    if (error) return [];
    return data || [];
  }

  /** Store one intent. Returns the row, or null when the same intent_key already exists (idempotent). */
  async function insertOrderIntent(intent) {
    const uid = _uid();
    if (!uid) throw new Error('Not authenticated');
    const existing = await _sb().from('order_intents').select('id').eq('user_id', uid).eq('intent_key', intent.intent_key).maybeSingle();
    if (existing.data) return null;
    const row = { id: _generateId('oi'), user_id: uid, created_at: new Date().toISOString(), ...intent };
    const { error } = await _sb().from('order_intents').insert(row);
    if (error) {
      if (error.code === '23505') return null;            // unique (user_id, intent_key): another runner got there first
      throw new Error(error.message);
    }
    return row;
  }

  /** Approve or reject a proposed intent (migration 011). Returns the new status, e.g. 'approved' | 'rejected' | 'expired'. */
  async function decideIntent(id, approve) {
    const { data, error } = await _sb().rpc('exec_decide_intent', { p_id: id, p_approve: !!approve });
    if (error) throw new Error(/Could not find the function|PGRST202/.test(error.message + error.code) ? 'Run migration 011 first.' : error.message);
    return data;
  }

  /** The gateway's step-by-step log (order_audit, migration 011). Newest first. */
  async function getOrderAudit(opts = {}) {
    const uid = _uid(); if (!uid) return [];
    let q = _sb().from('order_audit').select('*').eq('user_id', uid);
    if (opts.since) q = q.gte('at', opts.since);
    const { data, error } = await q.order('at', { ascending: false }).limit(opts.limit || 100);
    return error ? [] : (data || []);
  }

  /** Telegram approval messages (migration 015). */
  async function getTgNotices(opts = {}) {
    const uid = _uid(); if (!uid) return [];
    let q = _sb().from('tg_notices').select('*').eq('user_id', uid);
    if (opts.since) q = q.gte('sent_at', opts.since);
    const { data, error } = await q.limit(500);
    return error ? [] : (data || []);
  }
  async function insertTgNotice(n) {
    const uid = _uid(); if (!uid) return null;
    const row = { id: _generateId('tg'), user_id: uid, sent_at: new Date().toISOString(), ...n };
    const { error } = await _sb().from('tg_notices').insert(row);
    if (error) throw new Error(error.message);
    return row;
  }
  async function updateTgNotice(id, patch) {
    const { error } = await _sb().from('tg_notices').update(patch).eq('id', id).eq('user_id', _uid());
    if (error) throw new Error(error.message);
  }

  /** Mark a buy / stop intent as written into the journal (migration 013). */
  async function markIntentBooked(id, booking) {
    const { data, error } = await _sb().rpc('exec_mark_booked', { p_intent_id: id, p_booking: booking });
    if (error) throw new Error(/Could not find the function|PGRST202/.test(error.message + error.code) ? 'Run migration 013 first.' : error.message);
    return data;
  }

  // ── Utility ───────────────────────────────────────────────────────────────
  function generateId(prefix = 'id') { return _generateId(prefix); }

  return {
    // Trades
    getTrades, getOpenTrades, getClosedTrades, getTradeById, saveTrade, deleteTrade, getTradeRemainingQty,
    // Capital
    getCapital, saveCapitalTransaction, deleteCapitalTransaction,
    // Playbooks
    getPlaybooks, getPlaybookById, savePlaybook,
    // Settings
    getSettings, saveSettings, getDefaultSettings,
    // Market Health
    getMarketHealth, saveMarketHealth,
    // Equity Snapshots
    getEquitySnapshots, saveEquitySnapshot,
    // Watchlist
    getWatchlist, saveWatchlistItem, deleteWatchlistItem,
    // Alert log + snapshots
    getAlerts, insertAlert, updateAlert, saveSnapshot, getSnapshots, getDailyCandles, upsertDailyCandles,
    // Chartbook
    getSnapshotIndex, saveChartSnapshot, getChartbookNotes, saveChartbookNote,
    // Rule runner
    getRunnerStatus, tryRunnerLock, releaseRunnerLock,
    // Auto Trade Engine (read only)
    getExecState, requestBrokerSync, getOpenDrift, getBrokerSnapshot, getBrokerGtts, getOrderIntents, insertOrderIntent, decideIntent, markIntentBooked, getOrderAudit, getTgNotices, insertTgNotice, updateTgNotice,
    // Paper Trades
    getPaperTrades, getOpenPaperTrades, getPaperTradeById, savePaperTrade, deletePaperTrade,
    // Compatibility
    isSeeded, markSeeded, clearAll, resetAllData, on, off, generateId,
  };
})();

// Shared with the backend rule runner (Supabase Edge Function), which supplies its own `auth`.
if (typeof globalThis !== 'undefined') globalThis.db = db;
