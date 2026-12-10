/**
 * settings.js — Module 07: Settings
 * 8-page application configuration center.
 */
const settingsModule = (() => {
  let _activePage = 'general';
  let _hasUnsaved = false;

  const PAGES = [
    { id: 'start', label: '🚀 Getting Started', icon: '🚀' },
    { id: 'general', label: '⚙ General', icon: '⚙️' },
    { id: 'trading', label: '📊 Trading Defaults', icon: '📊' },
    { id: 'risk', label: '🛡 Risk Management', icon: '🛡️' },
    { id: 'charges', label: '💳 Charges & Brokerage', icon: '💳' },
    { id: 'alerts', label: '🔁 Trade Management & Alerts', icon: '🔁' },
    { id: 'execution', label: '🔌 Auto Trade – Broker Link', icon: '🔌' },
    { id: 'feed', label: '📈 Price Data', icon: '📈' },
    { id: 'data', label: '🗄 Data Management', icon: '🗄️' },
    { id: 'app', label: '📱 Application', icon: '📱' },
    { id: 'formulas', label: '𝑓 Formula Manager', icon: '🔢' },
  ];

  async function init() {
    _renderNav();
    _setupSearch();
    await _showPage(_activePage);
  }

  function _renderNav(filter = '') {
    const nav = document.getElementById('settings-nav-list');
    if (!nav) return;
    const pages = filter ? PAGES.filter(p => p.label.toLowerCase().includes(filter.toLowerCase())) : PAGES;
    nav.innerHTML = pages.map(p => `
      <div class="settings-nav-item ${_activePage === p.id ? 'active' : ''}" data-page="${p.id}" onclick="settingsModule._goPage('${p.id}')">
        ${p.label}
      </div>`).join('');
  }

  function _setupSearch() {
    const el = document.getElementById('settings-search');
    if (!el) return;
    const fresh = el.cloneNode(true);
    el.parentNode.replaceChild(fresh, el);
    fresh.addEventListener('input', () => _renderNav(fresh.value));
  }

  async function _goPage(pageId) {
    if (_hasUnsaved && !confirm('You have unsaved changes. Discard?')) return;
    _hasUnsaved = false;
    _activePage = pageId;
    _renderNav();
    await _showPage(pageId);
  }

  async function _showPage(id) {
    if (id === 'strategies') { id = 'alerts'; _activePage = 'alerts'; }
    const el = document.getElementById('settings-content');
    if (!el) return;
    const asyncPages = { start: _pageStart, general: _pageGeneral, trading: _pageTrading, risk: _pageRisk, charges: _pageCharges, alerts: _pageAlerts, strategies: _pageAlerts, execution: _pageExecution, feed: _pageFeed, data: _pageData, app: _pageApp, formulas: _pageFormulas };
    if (asyncPages[id]) {
      el.innerHTML = await asyncPages[id]();
      if (id === 'alerts') _showTelegramStatus();
    } else {
      el.innerHTML = `<div class="no-data">Page not found.</div>`;
    }
    _setupUnsavedDetect();
  }

  function _setupUnsavedDetect() {
    document.querySelectorAll('#settings-content input, #settings-content select, #settings-content textarea').forEach(el => {
      el.addEventListener('change', () => { _hasUnsaved = true; }, { once: true });
    });
  }

  function _saveBtn(onSave) {
    return `<div class="settings-save-bar">
      <button class="btn btn-secondary btn-sm" onclick="settingsModule._resetPage()">Reset Defaults</button>
      <button class="btn btn-primary btn-sm" onclick="settingsModule._${onSave}()">Save Changes</button>
    </div>`;
  }

  // ── PAGE: General ──────────────────────────────────────────────────────────
  async function _pageGeneral() {
    const settings = await db.getSettings();
    const s = settings?.general || {};
    return `<div class="settings-page">
      <div class="settings-section-header">General Settings</div>
      <div class="form-grid">
        <div class="form-group"><label class="form-label">Trader Name</label><input class="form-input" id="s-name" value="${s.traderName || ''}"></div>
        <div class="form-group"><label class="form-label">Base Currency</label>
          <select class="form-select" id="s-currency"><option ${s.currency==='INR'?'selected':''}>INR</option><option ${s.currency==='USD'?'selected':''}>USD</option><option ${s.currency==='EUR'?'selected':''}>EUR</option></select>
        </div>
        <div class="form-group"><label class="form-label">Timezone</label>
          <select class="form-select" id="s-tz"><option ${s.timezone==='Asia/Kolkata'?'selected':''}>Asia/Kolkata</option><option>UTC</option><option>America/New_York</option></select>
        </div>
        <div class="form-group"><label class="form-label">Date Format</label>
          <select class="form-select" id="s-datefmt"><option value="DD-MM-YYYY" ${s.dateFormat==='DD-MM-YYYY'?'selected':''}>DD-MM-YYYY</option><option value="MM-DD-YYYY">MM-DD-YYYY</option><option value="YYYY-MM-DD">YYYY-MM-DD</option></select>
        </div>
        <div class="form-group"><label class="form-label">Financial Year Start</label>
          <select class="form-select" id="s-fyr"><option ${s.fyStart==='April'?'selected':''}>April</option><option ${s.fyStart==='January'?'selected':''}>January</option></select>
        </div>
        <div class="form-group"><label class="form-label">Default Startup Module</label>
          <select class="form-select" id="s-startup">${['dashboard','positions','trades','playbook','analytics','capital','settings'].map(m => `<option value="${m}" ${s.defaultStartupModule===m?'selected':''}>${m.charAt(0).toUpperCase()+m.slice(1)}</option>`).join('')}</select>
        </div>
        <div class="form-group"><label class="form-label">Default Date Range</label>
          <select class="form-select" id="s-defrange">${['YTD','Monthly','Quarterly','All'].map(r => `<option ${s.defaultDateRange===r?'selected':''}>${r}</option>`).join('')}</select>
        </div>
      </div>

      <div class="settings-section-header" style="margin-top:24px;">Market Health Thresholds</div>
      <div style="font-size:12px;color:#71717a;margin-bottom:12px;">These control the Overbought/Oversold zones displayed in the Market Health dashboard charts.</div>
      <div class="form-grid">
        <div class="form-group">
          <label class="form-label">RSI — Overbought Level</label>
          <input class="form-input" type="number" id="s-mh-rsi-ob" value="${settings?.marketHealthThresholds?.rsiOB ?? 70}" min="50" max="95">
          <span class="form-hint">Default: 70. RSI above this = Overbought signal.</span>
        </div>
        <div class="form-group">
          <label class="form-label">RSI — Oversold Level</label>
          <input class="form-input" type="number" id="s-mh-rsi-os" value="${settings?.marketHealthThresholds?.rsiOS ?? 30}" min="5" max="50">
          <span class="form-hint">Default: 30. RSI below this = Oversold signal.</span>
        </div>
        <div class="form-group">
          <label class="form-label">Breadth % — Overbought Level</label>
          <input class="form-input" type="number" id="s-mh-breadth-ob" value="${settings?.marketHealthThresholds?.breadthOB ?? 80}" min="50" max="100">
          <span class="form-hint">Default: 80. When &gt;80% of Nifty 500 stocks are above their 20 EMA.</span>
        </div>
        <div class="form-group">
          <label class="form-label">Breadth % — Oversold Level</label>
          <input class="form-input" type="number" id="s-mh-breadth-os" value="${settings?.marketHealthThresholds?.breadthOS ?? 25}" min="0" max="50">
          <span class="form-hint">Default: 25. When &lt;25% of Nifty 500 stocks are above their 20 EMA.</span>
        </div>
      </div>

      ${_saveBtn('saveGeneral')}
      <div class="settings-section-header" style="margin-top:28px;">Display</div>
      <div class="toggle-wrap">
        <div class="toggle-wrap-label">
          <span class="toggle-wrap-title">🔒 Privacy Mode</span>
          <span class="toggle-wrap-hint">Blur all ₹ amounts — R-multiples and % stay visible. Shortcut: <kbd style="background:var(--bg);border:1px solid var(--border);border-radius:3px;padding:1px 5px;font-size:10px">Ctrl+Shift+P</kbd></span>
        </div>
        <label class="toggle-switch">
          <input type="checkbox" id="s-privacy" ${s.privacyMode ? 'checked' : ''} onchange="app.applyPrivacyMode(this.checked)">
          <span class="toggle-slider"></span>
        </label>
      </div>
      ${_renderUserManual()}
    </div>`;
  }

  async function _saveGeneral() {
    const settings = await db.getSettings();
    settings.general = { ...settings.general,
      traderName:           document.getElementById('s-name')?.value,
      currency:             document.getElementById('s-currency')?.value,
      timezone:             document.getElementById('s-tz')?.value,
      dateFormat:           document.getElementById('s-datefmt')?.value,
      fyStart:              document.getElementById('s-fyr')?.value,
      defaultStartupModule: document.getElementById('s-startup')?.value,
      defaultDateRange:     document.getElementById('s-defrange')?.value,
      privacyMode:          document.getElementById('s-privacy')?.checked || false,
    };
    // Save Market Health thresholds
    settings.marketHealthThresholds = {
      rsiOB:     parseInt(document.getElementById('s-mh-rsi-ob')?.value)     || 70,
      rsiOS:     parseInt(document.getElementById('s-mh-rsi-os')?.value)     || 30,
      breadthOB: parseInt(document.getElementById('s-mh-breadth-ob')?.value) || 80,
      breadthOS: parseInt(document.getElementById('s-mh-breadth-os')?.value) || 25,
    };
    await db.saveSettings(settings);
    _hasUnsaved = false;
    app.toast('General settings saved', 'success');
    const name = settings.general.traderName;
    if (name) { document.getElementById('trader-name').textContent = name; document.getElementById('trader-avatar').textContent = name.charAt(0).toUpperCase(); }
  }

  // ── User Manual Accordion ───────────────────────────────────────────────────
  function _renderUserManual() {
    const S = (id, icon, title, body) => `
      <div class="um-section">
        <button class="um-toggle" onclick="settingsModule._umToggle('${id}')" id="${id}-btn">
          <span>${icon}&nbsp; ${title}</span>
          <span class="um-chev" id="${id}-chev">&#9658;</span>
        </button>
        <div class="um-body" id="${id}-body" style="display:none"><div class="um-content">${body}</div></div>
      </div>`;

    return `
      <div style="margin-top:28px;">
        <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:12px;">
          <div style="font-size:15px;font-weight:700;color:var(--navy);">&#128218; User Manual &amp; Help</div>
          <div style="display:flex;gap:8px;">
            <button class="btn btn-secondary btn-sm" onclick="settingsModule._umExpandAll()">Expand All</button>
            <button class="btn btn-secondary btn-sm" onclick="settingsModule._umCollapseAll()">Collapse All</button>
          </div>
        </div>
        <p style="font-size:12px;color:var(--text-muted);margin:0 0 14px;">Complete guide to all features. Click any section to expand.</p>
        <div style="border:1px solid var(--border);border-radius:10px;overflow:hidden;">

          ${S('um1','&#128202;','Module 01 &mdash; Dashboard',`
            <p>Your real-time command centre. Shows account health, open positions, and pending alerts at a glance.</p>
            <h4>Current State Row</h4><ul>
              <li><strong>Account Value:</strong> Net Deposits + Realized P&L. Shows % gain vs deposits.</li>
              <li><strong>Portfolio Heat:</strong> Total &apos;at-risk&apos; money &divide; Equity &times; 100. Excludes locked profit (stop above entry). Green = Safe, Yellow = Warning, Red = Max.</li>
              <li><strong>Remaining Capacity:</strong> How much more risk you can add before hitting the heat limit.</li>
              <li><strong>Market Health:</strong> Click &#9998; update to revise trend &amp; breadth. Click &#9432; for Market Breadth explanation.</li>
            </ul>
            <h4>Summary Cards</h4><p>Realized P&L, Total R, Win Rate, Avg Win/Loss R, Expectancy, Max Drawdown for the selected date period (Week/Month/Quarter/YTD/All).</p>
            <h4>Charts</h4><ul>
              <li><strong>Daily Net Cumulative P&L (Line):</strong> Accumulated realized P&L day by day.</li>
              <li><strong>Risk:Reward Bubble Chart:</strong> Each bubble = one trade. Size = |R|.</li>
            </ul>
            <h4>Action Centre</h4><p>All active alerts shown with phase colour, GTT instruction preview, and &checkmark; Done / Dismiss buttons.</p>`)}

          ${S('um-mh','&#128736;','Market Health &mdash; How to Read the Metrics',`
            <p>The <strong>Market Health Dashboard</strong> gives you a live macro view of the Nifty 500. Open it by clicking the <strong>Market Health</strong> button in the top bar. Hit <strong>Auto Fetch</strong> to refresh all values from Yahoo Finance.</p>

            <h4>&#128316; Market Trend (EMA-based)</h4>
            <table style="width:100%;border-collapse:collapse;font-size:12px;"><thead><tr style="background:var(--bg);"><th style="padding:5px 8px;border-bottom:1px solid var(--border);text-align:left;">Signal</th><th style="padding:5px 8px;border-bottom:1px solid var(--border);text-align:left;">Condition</th><th style="padding:5px 8px;border-bottom:1px solid var(--border);text-align:left;">Guidance</th></tr></thead><tbody>
              <tr><td style="padding:5px 8px;border-bottom:1px solid var(--border-light);color:#22c55e;font-weight:600;">&#x1F7E2; Uptrend</td><td style="padding:5px 8px;border-bottom:1px solid var(--border-light);">Price &gt; EMA20 &gt; EMA50</td><td style="padding:5px 8px;border-bottom:1px solid var(--border-light);">Add exposure, buy breakouts</td></tr>
              <tr><td style="padding:5px 8px;border-bottom:1px solid var(--border-light);color:#ef4444;font-weight:600;">&#x1F534; Downtrend</td><td style="padding:5px 8px;border-bottom:1px solid var(--border-light);">Price &lt; EMA20 &lt; EMA50</td><td style="padding:5px 8px;border-bottom:1px solid var(--border-light);">Reduce longs, tighten stops</td></tr>
              <tr><td style="padding:5px 8px;color:#f59e0b;font-weight:600;">&#x1F7E1; Sideways</td><td style="padding:5px 8px;">Neither condition met</td><td style="padding:5px 8px;">Selective entries only, wait for clarity</td></tr>
            </tbody></table>

            <h4>&#128308; Breadth Matrix (Above/Below EMA20 Ratio)</h4>
            <p>Counts all Nifty 500 stocks. Ratio = Stocks above EMA20 &divide; Stocks below EMA20.</p>
            <table style="width:100%;border-collapse:collapse;font-size:12px;"><thead><tr style="background:var(--bg);"><th style="padding:5px 8px;border-bottom:1px solid var(--border);text-align:left;">Classification</th><th style="padding:5px 8px;border-bottom:1px solid var(--border);text-align:left;">Ratio</th><th style="padding:5px 8px;border-bottom:1px solid var(--border);text-align:left;">What it means</th></tr></thead><tbody>
              <tr><td style="padding:5px 8px;border-bottom:1px solid var(--border-light);color:#22c55e;font-weight:600;">Strong</td><td style="padding:5px 8px;border-bottom:1px solid var(--border-light);">&ge; 1.5x</td><td style="padding:5px 8px;border-bottom:1px solid var(--border-light);">Broad participation. Breakouts likely to follow through.</td></tr>
              <tr><td style="padding:5px 8px;border-bottom:1px solid var(--border-light);color:#f59e0b;font-weight:600;">Selective</td><td style="padding:5px 8px;border-bottom:1px solid var(--border-light);">1.0 &ndash; 1.49x</td><td style="padding:5px 8px;border-bottom:1px solid var(--border-light);">Mixed market. Only take A-grade setups.</td></tr>
              <tr><td style="padding:5px 8px;border-bottom:1px solid var(--border-light);color:#ef4444;font-weight:600;">Weak</td><td style="padding:5px 8px;border-bottom:1px solid var(--border-light);">0.5 &ndash; 0.99x</td><td style="padding:5px 8px;border-bottom:1px solid var(--border-light);">Sellers in control. Capital preservation mode.</td></tr>
              <tr><td style="padding:5px 8px;color:#ef4444;font-weight:600;">Extreme Weakness</td><td style="padding:5px 8px;">&lt; 0.5x</td><td style="padding:5px 8px;">Capitulation zone. Watch for reversal setups only.</td></tr>
            </tbody></table>

            <h4>&#128200; RSI (14) &mdash; Nifty 500 Index</h4>
            <p>Measures momentum overbought/oversold on the Nifty 500 index price. Default thresholds: OB = 70, OS = 30 (set in Settings &rarr; General).</p>
            <table style="width:100%;border-collapse:collapse;font-size:12px;"><thead><tr style="background:var(--bg);"><th style="padding:5px 8px;border-bottom:1px solid var(--border);text-align:left;">Zone</th><th style="padding:5px 8px;border-bottom:1px solid var(--border);text-align:left;">RSI</th><th style="padding:5px 8px;border-bottom:1px solid var(--border);text-align:left;">Interpretation</th></tr></thead><tbody>
              <tr><td style="padding:5px 8px;border-bottom:1px solid var(--border-light);color:#ef4444;font-weight:600;">&#x1F534; Overbought</td><td style="padding:5px 8px;border-bottom:1px solid var(--border-light);">&gt; 70</td><td style="padding:5px 8px;border-bottom:1px solid var(--border-light);">Correction risk. Avoid adding longs, trail stops.</td></tr>
              <tr><td style="padding:5px 8px;border-bottom:1px solid var(--border-light);font-weight:600;">&#x26AA; Neutral</td><td style="padding:5px 8px;border-bottom:1px solid var(--border-light);">30 &ndash; 70</td><td style="padding:5px 8px;border-bottom:1px solid var(--border-light);">Balanced momentum. Follow trend and breadth signals.</td></tr>
              <tr><td style="padding:5px 8px;color:#22c55e;font-weight:600;">&#x1F7E2; Oversold</td><td style="padding:5px 8px;">&lt; 30</td><td style="padding:5px 8px;">Market washed out. Watch for reversal setups.</td></tr>
            </tbody></table>

            <h4>&#128200; Breadth % &mdash; % of Nifty 500 Stocks Above 20 EMA</h4>
            <p>A breadth extreme indicator. Default thresholds: OB = 80%, OS = 25% (set in Settings &rarr; General).</p>
            <table style="width:100%;border-collapse:collapse;font-size:12px;"><thead><tr style="background:var(--bg);"><th style="padding:5px 8px;border-bottom:1px solid var(--border);text-align:left;">Zone</th><th style="padding:5px 8px;border-bottom:1px solid var(--border);text-align:left;">%</th><th style="padding:5px 8px;border-bottom:1px solid var(--border);text-align:left;">Interpretation</th></tr></thead><tbody>
              <tr><td style="padding:5px 8px;border-bottom:1px solid var(--border-light);color:#ef4444;font-weight:600;">&#x1F534; Overbought</td><td style="padding:5px 8px;border-bottom:1px solid var(--border-light);">&gt; 80%</td><td style="padding:5px 8px;border-bottom:1px solid var(--border-light);">Market overextended. Tighten trailing stops.</td></tr>
              <tr><td style="padding:5px 8px;border-bottom:1px solid var(--border-light);font-weight:600;">&#x26AA; Neutral</td><td style="padding:5px 8px;border-bottom:1px solid var(--border-light);">25% &ndash; 80%</td><td style="padding:5px 8px;border-bottom:1px solid var(--border-light);">Healthy broad participation. Normal conditions.</td></tr>
              <tr><td style="padding:5px 8px;color:#22c55e;font-weight:600;">&#x1F7E2; Oversold</td><td style="padding:5px 8px;">&lt; 25%</td><td style="padding:5px 8px;">Mass selling. Watch for bounce / reversal setups.</td></tr>
            </tbody></table>

            <h4>Combined Signal Cheatsheet</h4>
            <table style="width:100%;border-collapse:collapse;font-size:12px;"><thead><tr style="background:var(--bg);"><th style="padding:5px 8px;border-bottom:1px solid var(--border);text-align:left;">Trend</th><th style="padding:5px 8px;border-bottom:1px solid var(--border);text-align:left;">RSI</th><th style="padding:5px 8px;border-bottom:1px solid var(--border);text-align:left;">Breadth %</th><th style="padding:5px 8px;border-bottom:1px solid var(--border);text-align:left;">Action</th></tr></thead><tbody>
              <tr style="background:rgba(34,197,94,0.08);"><td style="padding:5px 8px;border-bottom:1px solid var(--border-light);">Uptrend</td><td style="padding:5px 8px;border-bottom:1px solid var(--border-light);">Neutral</td><td style="padding:5px 8px;border-bottom:1px solid var(--border-light);">Neutral</td><td style="padding:5px 8px;border-bottom:1px solid var(--border-light);font-weight:600;color:#22c55e;">BEST &mdash; Full deployment, pursue breakouts</td></tr>
              <tr><td style="padding:5px 8px;border-bottom:1px solid var(--border-light);">Uptrend</td><td style="padding:5px 8px;border-bottom:1px solid var(--border-light);">Overbought</td><td style="padding:5px 8px;border-bottom:1px solid var(--border-light);">Overbought</td><td style="padding:5px 8px;border-bottom:1px solid var(--border-light);">Trail stops, avoid new longs, take partial profits</td></tr>
              <tr><td style="padding:5px 8px;border-bottom:1px solid var(--border-light);">Sideways</td><td style="padding:5px 8px;border-bottom:1px solid var(--border-light);">Any</td><td style="padding:5px 8px;border-bottom:1px solid var(--border-light);">Any</td><td style="padding:5px 8px;border-bottom:1px solid var(--border-light);">Only A+ setups, reduce position sizing</td></tr>
              <tr style="background:rgba(239,68,68,0.08);"><td style="padding:5px 8px;">Downtrend</td><td style="padding:5px 8px;">Oversold</td><td style="padding:5px 8px;">Oversold</td><td style="padding:5px 8px;font-weight:600;color:#f59e0b;">Watch for reversal &mdash; do not add longs yet</td></tr>
            </tbody></table>
          `)}

          ${S('um2','&#128200;','Module 02 &mdash; Positions (Open Trades)',`
            <p>The heart of the journal. Tracks every open trade in real time with live CMP, metrics, and alert cards.</p>
            <h4>Position Table Columns</h4>
            <table style="width:100%;border-collapse:collapse;font-size:12px;"><thead><tr style="background:var(--bg);"><th style="padding:5px 8px;border-bottom:1px solid var(--border);text-align:left;">Column</th><th style="padding:5px 8px;border-bottom:1px solid var(--border);text-align:left;">Description</th></tr></thead><tbody>
              <tr><td style="padding:5px 8px;border-bottom:1px solid var(--border-light);font-weight:600;">Symbol</td><td style="padding:5px 8px;border-bottom:1px solid var(--border-light);">Stock symbol with Long/Short badge. Green if CMP &gt; Entry, Red if below.</td></tr>
              <tr><td style="padding:5px 8px;border-bottom:1px solid var(--border-light);font-weight:600;">Type</td><td style="padding:5px 8px;border-bottom:1px solid var(--border-light);">Equity, Intraday, or Futures.</td></tr>
              <tr><td style="padding:5px 8px;border-bottom:1px solid var(--border-light);font-weight:600;">Entry Date</td><td style="padding:5px 8px;border-bottom:1px solid var(--border-light);">Date of first entry. Sortable.</td></tr>
              <tr><td style="padding:5px 8px;border-bottom:1px solid var(--border-light);font-weight:600;">Days</td><td style="padding:5px 8px;border-bottom:1px solid var(--border-light);">Trading days held (excludes weekends and NSE holidays).</td></tr>
              <tr><td style="padding:5px 8px;border-bottom:1px solid var(--border-light);font-weight:600;">Open Qty</td><td style="padding:5px 8px;border-bottom:1px solid var(--border-light);">Current remaining shares after partial exits.</td></tr>
              <tr><td style="padding:5px 8px;border-bottom:1px solid var(--border-light);font-weight:600;">Avg Entry</td><td style="padding:5px 8px;border-bottom:1px solid var(--border-light);">Weighted average entry price across all entries and pyramids.</td></tr>
              <tr><td style="padding:5px 8px;border-bottom:1px solid var(--border-light);font-weight:600;">Init Stop</td><td style="padding:5px 8px;border-bottom:1px solid var(--border-light);">Initial stop loss price. Shows <em>% from Avg Entry</em> below (red = risk, green = above entry).</td></tr>
              <tr><td style="padding:5px 8px;border-bottom:1px solid var(--border-light);font-weight:600;">Curr Stop</td><td style="padding:5px 8px;border-bottom:1px solid var(--border-light);">Current trailing stop. Shows <em>% from Avg Entry</em> below. Green = locked profit (stop above entry).</td></tr>
              <tr><td style="padding:5px 8px;border-bottom:1px solid var(--border-light);font-weight:600;">CMP</td><td style="padding:5px 8px;border-bottom:1px solid var(--border-light);">Current Market Price (auto-fetched every 3 min). Click &#9998; to update manually. Shows <em>% from Avg Entry</em>.</td></tr>
              <tr><td style="padding:5px 8px;border-bottom:1px solid var(--border-light);font-weight:600;">Chg%</td><td style="padding:5px 8px;border-bottom:1px solid var(--border-light);">Percentage change from Avg Entry to CMP. Sortable.</td></tr>
              <tr><td style="padding:5px 8px;border-bottom:1px solid var(--border-light);font-weight:600;">Open Risk &#8377;</td><td style="padding:5px 8px;border-bottom:1px solid var(--border-light);">Rupees at risk if stop is hit. Negative = real risk, positive = locked profit (trailing stop above entry).</td></tr>
              <tr><td style="padding:5px 8px;border-bottom:1px solid var(--border-light);font-weight:600;">Exposure</td><td style="padding:5px 8px;border-bottom:1px solid var(--border-light);">Current market value of position (Avg Entry &times; Qty). Shows % of Account Value.</td></tr>
              <tr><td style="padding:5px 8px;border-bottom:1px solid var(--border-light);font-weight:600;">Unreal. P&amp;L (R)</td><td style="padding:5px 8px;border-bottom:1px solid var(--border-light);">Unrealized P&amp;L in &#8377; and R-multiple. R = Unrealized P&amp;L &divide; True RPT.</td></tr>
              <tr><td style="padding:5px 8px;border-bottom:1px solid var(--border-light);font-weight:600;">Net P&amp;L</td><td style="padding:5px 8px;border-bottom:1px solid var(--border-light);">Realized P&amp;L from partial exits (if any).</td></tr>
              <tr><td style="padding:5px 8px;font-weight:600;">Alert</td><td style="padding:5px 8px;">Alert badge. Shows count of triggered alerts. Click row to see full instructions.</td></tr>
            </tbody></table>
            <h4>Adding a New Trade</h4><ol>
              <li>Click <strong>+ New Trade</strong>.</li>
              <li>Fill: Symbol, Sector, Type, Direction, <strong>Exchange (NSE/BSE)</strong>, Playbook, Date, Price, Stop Loss, Qty, RPT, Charges, CMP.</li>
              <li>CMP auto-fetched from Yahoo Finance on symbol entry. Qty auto-suggested from RPT &divide; risk.</li>
            </ol>
            <h4>Quick Actions in Detail Panel</h4><ul>
              <li><strong>Partial Exit</strong> &mdash; reduce position size, record date/price/qty/charges.</li>
              <li><strong>Final Exit</strong> &mdash; close full remaining position. Trade moves to Closed History.</li>
              <li><strong>Pyramid</strong> &mdash; add to position. Avg Entry updates. Stop can be revised atomically in the same action.</li>
              <li><strong>Revise Stop</strong> &mdash; update trailing stop. Full history tracked with old/new/source/notes.</li>
              <li><strong>Add Note</strong> &mdash; attach observations or reminders.</li>
              <li><strong>Update CMP</strong> &mdash; manual or auto-fetch from Yahoo Finance.</li>
            </ul>
            <h4>Detail Panel Tabs</h4><ul>
              <li><strong>Lifecycle:</strong> All entries, pyramids, partial exits, final exit in chronological order.</li>
              <li><strong>Stop History:</strong> Every revision with old/new stop, date, source, and reason. Editable/deletable.</li>
              <li><strong>Notes:</strong> All notes in date order.</li>
              <li><strong>Chart:</strong> 2-year daily candlestick with entry/exit markers, stop loss line, 20 EMA overlay (black). TradingView link uses correct exchange prefix (NSE/BSE).</li>
            </ul>
            <h4>% From Entry Labels</h4><p>Init Stop, Curr Stop, and CMP columns all show a small <em>% from Avg Entry</em> label beneath the price. <strong style="color:#22c55e">Green</strong> = favourable (above entry for Long), <strong style="color:#ef4444">Red</strong> = adverse. Helps instantly gauge how far your stop or price has moved from your entry.</p>
            <h4>&#128260; Sync Live Data</h4><p>Top-right button. Runs live CMP fetch + alert engine immediately, bypassing all market-hours and holiday restrictions.</p>`)}

          ${S('um3','&#128203;','Module 03 &mdash; Trades (Closed History)',`
            <p>Full history of all closed trades with rich filtering and performance metrics.</p>
            <h4>Summary Cards</h4><p>Total Trades, Win Rate, Net P&L, Net R, Expectancy, Max Drawdown for selected filters and date range.</p>
            <h4>Closed Trades Table</h4><ul>
              <li>Columns: Symbol, Entry, Exit, Days, Setup, P&L, R, Result, Rule Followed, Review Status.</li>
              <li>Init Stop, Avg Exit, and CMP all show <em>% from Avg Entry</em> labels.</li>
              <li>Click column headers to sort. Filter by Result, Setup, or Symbol search box.</li>
              <li>Click any row to open full Trade Detail Panel (lifecycle, stops, notes, chart).</li>
            </ul>
            <h4>Views</h4><p><strong>Metrics View:</strong> table. <strong>Chart View:</strong> All closed-trade charts stacked vertically with lazy-loading for fast scrolling.</p>`)}

          ${S('um4','&#128219;','Module 04 &mdash; Playbook',`
            <p>Your personal trading strategy library. Each playbook defines a specific setup with entry/exit rules and risk parameters.</p>
            <h4>Creating a Playbook</h4><ol><li>Click <strong>+ New Playbook</strong>.</li><li>Fill: Name, Version, Status, Category, Description, Entry Rules, Exit Rules, Risk Parameters.</li></ol>
            <h4>Linking to a Trade</h4><p>Select the Playbook in the New Trade modal. The version at time of entry is stored permanently.</p>
            <h4>Playbook Table Columns</h4><p>Name, Version, Status, Category, Trades, Win Rate, Avg R, Expectancy &mdash; all auto-computed from your trade history.</p>`)}

          ${S('um5','&#128201;','Module 05 &mdash; Analytics (6 Tabs)',`
            <h4>Tab 1: Performance</h4><ul>
              <li>Summary cards: Total Trades, Win Rate, Net P&L, Net R, Expectancy, Max Drawdown, Trading Score.</li>
              <li><strong>Cumulative P&L Chart:</strong> toggle to <strong>Cumulative Equity</strong> for account value with deposits.</li>
              <li>Trade P&L Sequence, Drawdown Curve, Monthly P&L Heatmap, Rolling 10-Trade Win Rate.</li>
            </ul>
            <h4>Tab 2: Trade Analytics</h4><p>R-multiple distribution, Holding Period vs R scatter, statistical breakdown.</p>
            <h4>Tab 3: Playbook Analytics</h4><p>Per-playbook: Win Rate, Avg Win/Loss R, Expectancy, Net R, Avg Days. Expectancy chart, Win Rate chart, <strong>Playbook vs Avg Holding Days chart</strong>.</p>
            <h4>Tab 4: Risk Analytics</h4><p>Current Portfolio Heat, Rule Violations count, table of trades where Rule Followed = No.</p>
            <h4>Tab 5: Discipline</h4><p>Rule-following rate, review completion %, review status breakdown.</p>
            <h4>Tab 6: Growth Simulator</h4><p>Monte Carlo compound growth simulator using your historical expectancy and trade frequency.</p>`)}

          ${S('um6','&#128176;','Module 06 &mdash; Capital Management',`
            <h4>Summary Cards</h4><p>Starting Capital, Current Equity, Net Deposits, Current RPT, Available Cash, Drawdown (Peak), CAGR, Absolute Return.</p>
            <h4>Equity Curve Chart</h4><p>Account value from first deposit through all transactions and realized P&L.</p>
            <h4>Risk Config Panel</h4><p>Read-only display of Risk Mode, Current RPT, Heat %. Edit in Settings &rarr; Risk Management.</p>
            <h4>Capital Ledger</h4><p>All Deposits, Withdrawals, Adjustments with running balance. Click <strong>+ Add Transaction</strong> to record new entries.</p>`)}

          ${S('um7','&#9881;','Module 07 &mdash; Settings (8 Sub-Pages)',`
            <table style="width:100%;border-collapse:collapse;font-size:12px;"><thead><tr style="background:var(--bg);"><th style="padding:6px 10px;border-bottom:1px solid var(--border);text-align:left;">Page</th><th style="padding:6px 10px;border-bottom:1px solid var(--border);text-align:left;">What you configure</th></tr></thead><tbody>
              <tr><td style="padding:6px 10px;border-bottom:1px solid var(--border-light);font-weight:600;">&#9881; General</td><td style="padding:6px 10px;border-bottom:1px solid var(--border-light);">Trader name, currency, timezone, date format, FY start, default startup page and date range, Privacy Mode toggle. This User Manual.</td></tr>
              <tr><td style="padding:6px 10px;border-bottom:1px solid var(--border-light);font-weight:600;">&#128202; Trading Defaults</td><td style="padding:6px 10px;border-bottom:1px solid var(--border-light);">Default trade type, direction, max open positions, review status. RPT shown read-only (auto-computed from Risk Mgmt).</td></tr>
              <tr><td style="padding:6px 10px;border-bottom:1px solid var(--border-light);font-weight:600;">&#128737; Risk Management</td><td style="padding:6px 10px;border-bottom:1px solid var(--border-light);">Max Portfolio Heat %, Warning Heat %, Max RPT cap, Risk Mode (Dynamic % or Fixed &#8377;). Market Breadth &rarr; RPT guidance table.</td></tr>
              <tr><td style="padding:6px 10px;border-bottom:1px solid var(--border-light);font-weight:600;">&#128179; Charges &amp; Brokerage</td><td style="padding:6px 10px;border-bottom:1px solid var(--border-light);">Broker, STT, brokerage, stamp duty, GST, SEBI charges. Auto-used in trade entry/exit calculations.</td></tr>
              <tr><td style="padding:6px 10px;border-bottom:1px solid var(--border-light);font-weight:600;">&#128276; Alerts &amp; Notifications</td><td style="padding:6px 10px;border-bottom:1px solid var(--border-light);">Telegram Bot Token, Chat ID, alert type toggles. Paste credentials here to receive live GTT alerts on your phone.</td></tr>
              <tr><td style="padding:6px 10px;border-bottom:1px solid var(--border-light);font-weight:600;">&#128452; Data Management</td><td style="padding:6px 10px;border-bottom:1px solid var(--border-light);">Export JSON backup, import from backup, clear all data. Manage NSE market holidays for alert engine exclusions.</td></tr>
              <tr><td style="padding:6px 10px;border-bottom:1px solid var(--border-light);font-weight:600;">&#128241; Application</td><td style="padding:6px 10px;border-bottom:1px solid var(--border-light);">Theme (Light/Dark), font size, local storage usage.</td></tr>
              <tr><td style="padding:6px 10px;font-weight:600;">&#119891; Formula Manager</td><td style="padding:6px 10px;">View all calculation formulas: Avg Entry, Risk R, Expectancy, Portfolio Heat, RPT, True RPT, ATR, EMA, CAGR, etc.</td></tr>
            </tbody></table>
            <h4>&#128274; Privacy Mode</h4>
            <p>Toggle in Settings &rarr; General or press <code>Ctrl+Shift+P</code>. Blurs all &#8377; amounts across the entire app. R-multiples and percentages remain visible. Safe for screen-sharing or screenshots.</p>`)}

          ${S('um8','&#128257;','Trade Lifecycle Rule Engine v3.0 &mdash; Guide',`
            <h4>Trade management strategies</h4>
            <p>Each position follows one strategy, chosen on the Watchlist item before entry or changed later on the position (<em>Change strategy</em>). Build and edit them in <strong>Settings &rarr; Trade Management &amp; Alerts</strong>.</p>
            <ul>
              <li><strong>Strategy A</strong> &mdash; the lifecycle described below (adds, stop locks, tranche trails).</li>
              <li><strong>Strategy B</strong> &mdash; buy the full planned size, sell 50% at 3R and move the stop to cost, trail the rest: exit on a daily close below the 21 EMA less 1%. Time exit: if +1R is not reached within 10 trading days, exit all. All numbers are editable.</li>
              <li><strong>Custom</strong> &mdash; combine entry size, add, partial profit, an EMA or percent trail and a time exit. The hard stop always applies.</li>
            </ul>
            <p>Every alert ends with a one-line <em>Reason</em> saying why it was raised. A strategy is copied into the trade when it opens, so editing it later never changes a trade already open.</p>
            <p>One rule engine manages every trade, real and paper, from trigger to exit. It runs on the server every minute from 09:00 to 15:31 IST on trading days, whether or not the app is open (<strong>&#10227; Sync now</strong> runs it any time). If the server runner is offline, an open app tab takes over until it is back. Real trades get an alert; paper trades are executed automatically with virtual money.</p>
            <h4>Lifecycle (default settings — your own levels are shown in Settings &rarr; Trade Lifecycle &amp; Alerts)</h4>
            <table style="width:100%;border-collapse:collapse;font-size:12px;"><thead><tr style="background:var(--bg);"><th style="padding:6px 10px;text-align:left;">Stage</th><th style="padding:6px 10px;text-align:left;">When</th><th style="padding:6px 10px;text-align:left;">What happens</th></tr></thead><tbody>
              <tr><td style="padding:6px 10px;">Entry (LC-01)</td><td style="padding:6px 10px;">Price holds 5 min above the watchlist trigger</td><td style="padding:6px 10px;">Buy 50% of full size (RPT &divide; (trigger &minus; stop)); stop = initial stop</td></tr>
              <tr><td style="padding:6px 10px;">1R (LC-02)</td><td style="padding:6px 10px;">Holds 5 min above entry + 1R</td><td style="padding:6px 10px;">Buy the same qty again; stop raised by 0.5R so total risk = 1 RPT</td></tr>
              <tr><td style="padding:6px 10px;">2R (LC-03)</td><td style="padding:6px 10px;">Holds 5 min above entry + 2R</td><td style="padding:6px 10px;">Stop = max(avg entry, EMA20 &minus; 2%); from now the hard stop trails EMA20 &minus; 2% daily</td></tr>
              <tr><td style="padding:6px 10px;">5R (LC-04)</td><td style="padding:6px 10px;">Holds 5 min above entry + 5R</td><td style="padding:6px 10px;">40% of open qty trails max(prev day low, hard stop)</td></tr>
              <tr><td style="padding:6px 10px;">10R (LC-05)</td><td style="padding:6px 10px;">Holds 5 min above entry + 10R</td><td style="padding:6px 10px;">Unsold 5R trail is dropped; 50% of open qty trails max(prev day low, hard stop)</td></tr>
            </tbody></table>
            <h4>Exits</h4><ul>
              <li><strong>Trail exit (LC-07):</strong> 15 minutes below the trail, or 2% below it at once &rarr; sell that tranche.</li>
              <li><strong>Hard stop (LC-09):</strong> price crosses below &rarr; sell everything immediately, at any stage.</li></ul>
            <h4>Alerts</h4><ul>
              <li>Three lines: Alert type, CMP, Suggestion (with calculated qty and &#8377; prices).</li>
              <li>Same alert at most once a day; re-sent only if the suggested value moves 1% or more. Executed alerts never repeat.</li>
              <li>Stop-loss breach on a real trade repeats every 15 minutes until you record the exit.</li>
              <li>09:00 IST: a &ldquo;Set stop loss&rdquo; alert for every open position with recalculated levels.</li>
              <li>Real alerts go to Telegram and the Alert Dashboard; paper alerts only to the Alert Dashboard.</li></ul>
          `)}
          ${S('um10','&#128172;','Telegram Bot Setup',`
            <h4>Step 1 &mdash; Create Your Bot</h4><ol>
              <li>Open Telegram &rarr; search <strong>@BotFather</strong> (blue tick) &rarr; send <code>/newbot</code>.</li>
              <li>Enter display name (e.g., &quot;My Trading Alerts&quot;).</li>
              <li>Enter username ending in <code>bot</code> (e.g., <code>RajTradingJournalBot</code>).</li>
              <li>Copy the <strong>HTTP API Token</strong> provided and store it as a <strong>server secret</strong> (never in the app):
                in PowerShell, in the project folder, run <code>npx supabase secrets set TELEGRAM_BOT_TOKEN=&lt;token&gt;</code>.</li>
            </ol>
            <h4>Step 2 &mdash; Get Your Chat ID</h4><ol>
              <li>Open your new bot &rarr; press <strong>Start</strong>.</li>
              <li>Search <strong>@getmyid_bot</strong> &rarr; press Start.</li>
              <li>Copy your numeric <strong>User ID</strong> (e.g., <code>521989682</code>).</li>
            </ol>
            <h4>Step 3 &mdash; Connect &amp; Test</h4><ol>
              <li>Go to <strong>Settings &rarr; Alerts &amp; Notifications</strong>.</li>
              <li>Paste your Chat ID &rarr; click <strong>&#128232; Send test message</strong> (it saves the Chat ID first).</li>
              <li>Alerts are sent by the server rule runner every minute in market hours &mdash; the app does not need to be open.</li>
            </ol>`)}

          ${S('um11','&#119891;','Key Calculations Reference',`
            <table style="width:100%;border-collapse:collapse;font-size:12px;"><thead><tr style="background:var(--bg);"><th style="padding:6px 10px;border-bottom:1px solid var(--border);text-align:left;">Metric</th><th style="padding:6px 10px;border-bottom:1px solid var(--border);text-align:left;">Formula</th></tr></thead><tbody>
              <tr><td style="padding:6px 10px;border-bottom:1px solid var(--border-light);font-weight:600;">Avg Entry</td><td style="padding:6px 10px;border-bottom:1px solid var(--border-light);">&Sigma;(Price &times; Qty) &divide; &Sigma;(Qty) &mdash; across all entries and pyramids</td></tr>
              <tr><td style="padding:6px 10px;border-bottom:1px solid var(--border-light);font-weight:600;">Open Risk &#8377;</td><td style="padding:6px 10px;border-bottom:1px solid var(--border-light);">(Avg Entry &minus; Current Stop) &times; Open Qty. Negative = real risk, Positive = locked profit.</td></tr>
              <tr><td style="padding:6px 10px;border-bottom:1px solid var(--border-light);font-weight:600;">Initial RPT (&#8377;)</td><td style="padding:6px 10px;border-bottom:1px solid var(--border-light);">|Avg Entry &minus; Initial Stop| &times; Total Qty at first entry</td></tr>
              <tr><td style="padding:6px 10px;border-bottom:1px solid var(--border-light);font-weight:600;">True RPT (&#8377;)</td><td style="padding:6px 10px;border-bottom:1px solid var(--border-light);">High-water mark of position risk committed at each lifecycle event (entries, pyramids, stop revisions). Exits do <strong>not</strong> change True RPT. Used as the R-multiple denominator so that actual losses honestly show R worse than &minus;1.0.</td></tr>
              <tr><td style="padding:6px 10px;border-bottom:1px solid var(--border-light);font-weight:600;">R-Multiple</td><td style="padding:6px 10px;border-bottom:1px solid var(--border-light);">P&amp;L &divide; True RPT. Losing &gt;1R means you lost more than planned.</td></tr>
              <tr><td style="padding:6px 10px;border-bottom:1px solid var(--border-light);font-weight:600;">Unrealized P&amp;L</td><td style="padding:6px 10px;border-bottom:1px solid var(--border-light);">(CMP &minus; Avg Entry) &times; Open Qty &minus; Charges</td></tr>
              <tr><td style="padding:6px 10px;border-bottom:1px solid var(--border-light);font-weight:600;">Realized P&amp;L</td><td style="padding:6px 10px;border-bottom:1px solid var(--border-light);">(Avg Exit &minus; Avg Entry) &times; Exited Qty &minus; Charges</td></tr>
              <tr><td style="padding:6px 10px;border-bottom:1px solid var(--border-light);font-weight:600;">Portfolio Heat (%)</td><td style="padding:6px 10px;border-bottom:1px solid var(--border-light);">&Sigma;(|Entry &minus; Stop| &times; Qty) &divide; Equity &times; 100. Excludes locked profit (stop above entry).</td></tr>
              <tr><td style="padding:6px 10px;border-bottom:1px solid var(--border-light);font-weight:600;">Expectancy (R)</td><td style="padding:6px 10px;border-bottom:1px solid var(--border-light);">(WinRate &times; AvgWinR) + ((1 &minus; WinRate) &times; AvgLossR)</td></tr>
              <tr><td style="padding:6px 10px;border-bottom:1px solid var(--border-light);font-weight:600;">Trading Days</td><td style="padding:6px 10px;border-bottom:1px solid var(--border-light);">Calendar days from entry to today, excluding weekends (Sat/Sun) and NSE holidays.</td></tr>
              <tr><td style="padding:6px 10px;border-bottom:1px solid var(--border-light);font-weight:600;">EMA (n-period)</td><td style="padding:6px 10px;border-bottom:1px solid var(--border-light);">k = 2/(n+1); EMA = Close &times; k + EMA_prev &times; (1&minus;k)</td></tr>
              <tr><td style="padding:6px 10px;border-bottom:1px solid var(--border-light);font-weight:600;">ATR-14</td><td style="padding:6px 10px;border-bottom:1px solid var(--border-light);">14-day Wilder&rsquo;s smoothing of: MAX(H&minus;L, |H&minus;PrevC|, |L&minus;PrevC|)</td></tr>
              <tr><td style="padding:6px 10px;font-weight:600;">CAGR</td><td style="padding:6px 10px;">(Equity &divide; Starting Capital)^(1/Years) &minus; 1</td></tr>
            </tbody></table>`)}

        </div>
      </div>
      <style>
        .um-section{border-bottom:1px solid var(--border-light)}.um-section:last-child{border-bottom:none}
        .um-toggle{width:100%;display:flex;justify-content:space-between;align-items:center;padding:13px 16px;background:var(--surface);border:none;cursor:pointer;font-size:13px;font-weight:600;color:var(--text);text-align:left;transition:background 0.15s}
        .um-toggle:hover{background:var(--bg)}.um-toggle.open{background:var(--primary-light);color:var(--primary)}
        .um-chev{font-size:11px;color:var(--text-muted);transition:transform 0.2s}.um-chev.open{transform:rotate(90deg);color:var(--primary)}
        .um-body{background:var(--bg);border-top:1px solid var(--border-light)}
        .um-content{padding:16px 20px;font-size:12.5px;line-height:1.7;color:var(--text)}
        .um-content h4{font-size:11px;font-weight:700;color:var(--navy);margin:14px 0 5px;text-transform:uppercase;letter-spacing:0.5px}
        .um-content h4:first-child{margin-top:0}.um-content p{margin:0 0 10px}
        .um-content ul,.um-content ol{margin:0 0 10px;padding-left:20px}.um-content li{margin-bottom:4px}
        .um-content code{background:rgba(10,10,10,0.12);color:var(--primary);padding:1px 5px;border-radius:3px;font-size:11px}
        .um-content table td,.um-content table th{vertical-align:top}
      </style>`;
  }

  function _umToggle(id) {
    const body = document.getElementById(`${id}-body`);
    const btn  = document.getElementById(`${id}-btn`);
    const chev = document.getElementById(`${id}-chev`);
    if (!body) return;
    const open = body.style.display !== 'none';
    body.style.display = open ? 'none' : 'block';
    btn.classList.toggle('open', !open);
    chev.classList.toggle('open', !open);
  }

  function _umExpandAll() {
    document.querySelectorAll('.um-body').forEach(b => b.style.display='block');
    document.querySelectorAll('.um-toggle').forEach(b => b.classList.add('open'));
    document.querySelectorAll('.um-chev').forEach(c => c.classList.add('open'));
  }

  function _umCollapseAll() {
    document.querySelectorAll('.um-body').forEach(b => b.style.display='none');
    document.querySelectorAll('.um-toggle').forEach(b => b.classList.remove('open'));
    document.querySelectorAll('.um-chev').forEach(c => c.classList.remove('open'));
  }

  // ── PAGE: Trading Defaults ─────────────────────────────────────────────────
  async function _pageTrading() {
    const settings = await db.getSettings();
    const s = settings?.tradingDefaults || {};
    const rm = settings?.riskManagement || {};
    const capital = await db.getCapital();
    const closedTrades = await db.getClosedTrades();
    const realizedPnl = calc.getTotalPnl(closedTrades);
    const equity = calc.getCurrentEquity(capital, realizedPnl);
    const computedRPT = rm.riskMode === 'Fixed'
      ? (rm.fixedRiskAmount || 10000)
      : Math.round(equity * ((rm.riskPercent || 1) / 100));
    const rptMode = rm.riskMode === 'Fixed'
      ? `Fixed amount from Risk Management`
      : `${rm.riskPercent || 1}% × equity ${calc.formatCurrency(equity)}`;

    return `<div class="settings-page">
      <div class="settings-section-header">Trading Defaults</div>
      <div class="form-grid">
        <div class="form-group"><label class="form-label">Default Trade Type</label>
          <select class="form-select" id="td-type"><option ${s.tradeType==='Equity'?'selected':''}>Equity</option><option ${s.tradeType==='Intraday'?'selected':''}>Intraday</option><option ${s.tradeType==='Futures'?'selected':''}>Futures</option></select>
        </div>
        <div class="form-group"><label class="form-label">Default Direction</label>
          <select class="form-select" id="td-dir"><option ${s.direction==='Long'?'selected':''}>Long</option><option ${s.direction==='Short'?'selected':''}>Short</option></select>
        </div>
        <div class="form-group"><label class="form-label">Max Open Positions</label><input class="form-input" type="number" id="td-maxopen" value="${s.maxOpenPositions || 10}" min="1"></div>
        <div class="form-group"><label class="form-label">Default Review Status</label>
          <select class="form-select" id="td-review"><option ${s.defaultReviewStatus==='Pending'?'selected':''}>Pending</option><option>Reviewed</option></select>
        </div>
        <div class="form-group"><label class="form-label">Default trade management strategy</label>
          <select class="form-select" id="td-strategy">${TLMStrategies.list(settings).map(x => `<option value="${x.id}"${x.id === TLMStrategies.defaultId(settings) ? ' selected' : ''}>${x.name}</option>`).join('')}</select>
          <div style="font-size:11px;color:var(--text-muted);margin-top:4px;">Used for new trades when none is chosen. Same setting as in <a href="#" onclick="settingsModule._goPage('alerts');return false;" style="color:#0a0a0a">Trade Management &amp; Alerts →</a></div>
        </div>
        <div class="form-group form-full">
          <label class="form-label">Current Computed RPT <span class="badge badge-primary" style="font-size:10px">${rm.riskMode || 'Dynamic'}</span></label>
          <div class="form-input" style="background:#fafafa;cursor:default;font-weight:600;color:#0a0a0a;">₹${calc.formatNumber(computedRPT)}</div>
          <div style="font-size:11px;color:var(--text-muted);margin-top:4px;">
            ${rptMode} — <a href="#" onclick="settingsModule._goPage('risk');return false;" style="color:#0a0a0a">Edit in Risk Management →</a>
          </div>
        </div>
      </div>
      ${_saveBtn('saveTrading')}
    </div>`;
  }

  async function _saveTrading() {
    const settings = await db.getSettings();
    settings.tradingDefaults = {
      tradeType: document.getElementById('td-type')?.value,
      direction: document.getElementById('td-dir')?.value,
      maxOpenPositions: parseInt(document.getElementById('td-maxopen')?.value) || 10,
      defaultReviewStatus: document.getElementById('td-review')?.value
      // defaultRPT is computed dynamically from Risk Management — not stored here
    };
    const strat = document.getElementById('td-strategy')?.value;
    if (strat) settings.defaultStrategy = strat;        // one key, shown on both pages
    await db.saveSettings(settings);
    _hasUnsaved = false;
    app.toast('Trading defaults saved', 'success');
  }

  // ── PAGE: Risk Management ──────────────────────────────────────────────────
  async function _pageRisk() {
    const settings = await db.getSettings();
    const s = settings?.riskManagement || {};
    return `<div class="settings-page">
      <div class="settings-section-header">Risk Management</div>
      <div class="form-grid cols-3">
        <div class="form-group"><label class="form-label">Max Portfolio Heat (%)</label><input class="form-input" type="number" id="rm-maxheat" step="0.1" min="0.1" max="20" value="${s.maxPortfolioHeat || 5}"></div>
        <div class="form-group"><label class="form-label">Warning Heat (%)</label><input class="form-input" type="number" id="rm-warnheat" step="0.1" min="0.1" max="20" value="${s.warningPortfolioHeat || 3}"></div>
        <div class="form-group"><label class="form-label">Max RPT (₹)</label><input class="form-input" type="number" id="rm-maxrpt" value="${s.maxRPT || 15000}"></div>
      </div>
      <div style="font-size:11px;color:#71717a;margin-top:-8px;margin-bottom:12px;">
        💡 <strong>Portfolio Heat %</strong> = Total ₹ at risk if all stops hit ÷ Account Equity &times; 100.
        Example: 5% means if every stop hits today, you lose 5% of your account.
      </div>
      <div class="form-section-title">Risk Mode</div>
      <div class="risk-radio-group">
        <label class="risk-radio-item"><input type="radio" name="rm-mode" value="Dynamic" ${s.riskMode !== 'Fixed' ? 'checked' : ''}> Dynamic (% of equity)</label>
        <label class="risk-radio-item"><input type="radio" name="rm-mode" value="Fixed" ${s.riskMode === 'Fixed' ? 'checked' : ''}> Fixed (₹ amount)</label>
      </div>
      <div class="form-grid">
        <div class="form-group"><label class="form-label">Risk % per Trade</label><input class="form-input" type="number" id="rm-riskpct" step="0.1" value="${s.riskPercent || 1}"></div>
        <div class="form-group"><label class="form-label">Fixed RPT Amount (₹)</label><input class="form-input" type="number" id="rm-fixedamt" value="${s.fixedRiskAmount || 5000}"></div>
      </div>
      <div class="form-section-title">Market Breadth → RPT Guidance (Read-only)</div>
      <table class="risk-guide-table"><thead><tr><th>Breadth Classification</th><th>Breadth Value</th><th>Suggested RPT</th></tr></thead>
        <tbody>
          <tr><td>🟢 Very Strong</td><td>≥ 1.50</td><td>1.5% of equity</td></tr>
          <tr><td>🟡 Strong</td><td>1.00 – 1.50</td><td>1.0% of equity</td></tr>
          <tr><td>🔴 Weak</td><td>0.50 – 1.00</td><td>0.5% of equity</td></tr>
          <tr><td>🔵 Extreme Weakness</td><td>&lt; 0.50</td><td>0.75% (discretionary)</td></tr>
        </tbody>
      </table>
      ${_saveBtn('saveRisk')}
    </div>`;
  }

  async function _saveRisk() {
    const settings = await db.getSettings();
    const mode = document.querySelector('input[name="rm-mode"]:checked')?.value || 'Dynamic';
    settings.riskManagement = { ...settings.riskManagement,
      maxPortfolioHeat:     parseFloat(document.getElementById('rm-maxheat')?.value)  || 5,
      warningPortfolioHeat: parseFloat(document.getElementById('rm-warnheat')?.value) || 3,
      maxRPT:               parseFloat(document.getElementById('rm-maxrpt')?.value)   || 15000,
      riskMode: mode,
      riskPercent:     parseFloat(document.getElementById('rm-riskpct')?.value)  || 1,
      fixedRiskAmount: parseFloat(document.getElementById('rm-fixedamt')?.value) || 5000
    };
    await db.saveSettings(settings);
    _hasUnsaved = false;
    app.toast('Risk settings saved', 'success');
  }

  // ── PAGE: Charges & Brokerage ──────────────────────────────────────────────
  async function _pageCharges() {
    const settings = await db.getSettings();
    const s = settings?.charges || {};
    const broker = s.broker || 'Zerodha';
    const exchange = s.exchangePreference || 'NSE';
    const excDisplay = ((s.equity?.exchangeCharge || 0) * 100).toFixed(5);

    return `<div class="settings-page">
      <div class="settings-section-header">Charges &amp; Brokerage</div>
      <div class="form-group"><label class="form-label">Broker</label>
        <select class="form-select" id="ch-broker" style="width:200px" onchange="settingsModule._saveCharges()">
          <option ${broker==='Zerodha'?'selected':''}>Zerodha</option>
          <option ${broker==='Angel One'?'selected':''}>Angel One</option>
          <option ${broker==='Custom'?'selected':''}>Custom</option>
        </select>
      </div>
      <div class="alert-banner info" style="margin:12px 0">ℹ Government charges (STT, Exchange, SEBI, GST, Stamp) are pre-loaded from SEBI/NSE circulars. Only brokerage is manually editable below.</div>
      <table class="charges-table">
        <thead><tr><th>Segment</th><th>Charge</th><th>Rate / Amount</th><th>Type</th></tr></thead>
        <tbody>
          <tr><td rowspan="6" style="font-weight:600;vertical-align:top;padding-top:10px">Equity Delivery</td>
            <td>Brokerage</td>
            <td class="editable-cell"><input class="form-input" type="number" id="br-eq-delivery" value="${s.equity?.brokerage ?? 0}" step="1" style="width:80px"> ₹/trade</td>
            <td><span class="badge badge-primary">Editable</span></td>
          </tr>
          <tr><td>STT</td><td class="readonly-cell">${(s.equity?.stt || 0) * 100}% on both sides</td><td><span class="badge badge-muted">Auto</span></td></tr>
          <tr>
            <td>Exchange Txn</td>
            <td class="readonly-cell" style="display:flex;align-items:center;gap:8px">
              ${excDisplay}% 
              <select class="form-select" style="width:60px;padding:2px;font-size:11px" onchange="settingsModule._toggleExchange(this.value)">
                <option value="NSE" ${exchange==='NSE'?'selected':''}>NSE</option>
                <option value="BSE" ${exchange==='BSE'?'selected':''}>BSE</option>
              </select>
            </td>
            <td><span class="badge badge-muted">Auto</span></td>
          </tr>
          <tr><td>SEBI Fee</td><td class="readonly-cell">₹${((s.equity?.sebiCharge || 0) * 10000000).toFixed(0)} per crore</td><td><span class="badge badge-muted">Auto</span></td></tr>
          <tr><td>GST</td><td class="readonly-cell">${(s.equity?.gst || 0) * 100}% on (brokerage + exchange + SEBI)</td><td><span class="badge badge-muted">Auto</span></td></tr>
          <tr><td>Stamp Duty</td><td class="readonly-cell">${(s.equity?.stampDuty || 0) * 100}% on buy side</td><td><span class="badge badge-muted">Auto</span></td></tr>

          <tr><td rowspan="2" style="font-weight:600;vertical-align:top;padding-top:10px">Intraday / Futures</td>
            <td>Brokerage</td>
            <td class="editable-cell"><input class="form-input" type="number" id="br-intraday" value="${s.intraday?.brokerage ?? 20}" step="1" style="width:80px"> ₹/order</td>
            <td><span class="badge badge-primary">Editable</span></td>
          </tr>
          <tr><td>Gov. Charges</td><td class="readonly-cell">Same as above (STT ${(s.intraday?.stt || 0) * 100}% on sell side for intraday)</td><td><span class="badge badge-muted">Auto</span></td></tr>
        </tbody>
      </table>

      <div style="margin-top:12px; display:flex; gap:10px">
        <button class="btn btn-secondary btn-sm" onclick="settingsModule._showChargesModal()">⚙ Edit Govt Charges</button>
        <button class="btn btn-danger btn-sm" onclick="settingsModule._resetGovtCharges()">↺ Reset Defaults</button>
      </div>

      <div class="form-section-title" style="margin-top:24px">Charge Calculator</div>
      <div class="form-grid">
        <div class="form-group"><label class="form-label">Trade Type</label>
          <select class="form-select" id="cc-type"><option>Equity</option><option>Intraday</option><option>Futures</option></select>
        </div>
        <div class="form-group"><label class="form-label">Buy Turnover (₹)</label><input class="form-input" type="number" id="cc-buy" placeholder="e.g. 100000"></div>
        <div class="form-group"><label class="form-label">Sell Turnover (₹)</label><input class="form-input" type="number" id="cc-sell" placeholder="e.g. 105000"></div>
        <div class="form-group" style="align-self:flex-end"><button class="btn btn-primary btn-sm" onclick="settingsModule._calcCharges()">Calculate</button></div>
      </div>
      <div id="cc-result"></div>
      ${_saveBtn('saveCharges')}
    </div>`;
  }

  async function _toggleExchange(val) {
    const settings = await db.getSettings();
    if (!settings.charges) settings.charges = {};
    settings.charges.exchangePreference = val;
    
    const exRate = val === 'BSE' ? 0.0000375 : 0.0000335;
    if (settings.charges.equity) settings.charges.equity.exchangeCharge = exRate;
    if (settings.charges.intraday) settings.charges.intraday.exchangeCharge = exRate;
    if (settings.charges.futures) settings.charges.futures.exchangeCharge = val === 'BSE' ? 0 : 0.00002;
    
    await db.saveSettings(settings);
    await _showPage('charges');
  }

  async function _resetGovtCharges() {
    if (!confirm('Reset all government charges to standard NSE/SEBI defaults?')) return;
    const defaults = db.getDefaultSettings();
    const settings = await db.getSettings();
    
    const eqBr = settings.charges?.equity?.brokerage ?? 0;
    const inBr = settings.charges?.intraday?.brokerage ?? 20;
    const fuBr = settings.charges?.futures?.brokerage ?? 20;
    
    settings.charges = JSON.parse(JSON.stringify(defaults.charges));
    settings.charges.equity.brokerage = eqBr;
    settings.charges.intraday.brokerage = inBr;
    settings.charges.futures.brokerage = fuBr;
    
    await db.saveSettings(settings);
    app.toast('Government charges reset to defaults.', 'success');
    await _showPage('charges');
  }

  async function _showChargesModal() {
    const settings = await db.getSettings();
    const s = settings?.charges || {};
    const content = `<div style="font-size:13px">
      <div class="alert-banner info" style="margin-bottom:12px">ℹ Enter percentages directly (e.g. 0.1 for 0.1%). Brokerage flat rates can be edited on the main page.</div>
      <table class="charges-table" style="text-align:center">
        <thead><tr><th style="text-align:left">Charge Type</th><th>Equity</th><th>Intraday</th><th>Futures</th></tr></thead>
        <tbody>
          <tr><td style="text-align:left;font-weight:500">Brokerage (%)</td>
            <td><span class="badge badge-muted">N/A</span></td>
            <td><input class="form-input" style="width:70px;text-align:center;margin:auto" type="number" id="m-br-in-pct" value="${(s.intraday?.brokeragePercent ?? 0.0003) * 100}" step="0.001"></td>
            <td><input class="form-input" style="width:70px;text-align:center;margin:auto" type="number" id="m-br-fu-pct" value="${(s.futures?.brokeragePercent ?? 0.0003) * 100}" step="0.001"></td>
          </tr>
          <tr><td style="text-align:left;font-weight:500">STT (%)</td>
            <td><input class="form-input" style="width:70px;text-align:center;margin:auto" type="number" id="m-stt-eq" value="${(s.equity?.stt ?? 0.001) * 100}" step="0.001"></td>
            <td><input class="form-input" style="width:70px;text-align:center;margin:auto" type="number" id="m-stt-in" value="${(s.intraday?.stt ?? 0.00025) * 100}" step="0.001"></td>
            <td><input class="form-input" style="width:70px;text-align:center;margin:auto" type="number" id="m-stt-fu" value="${(s.futures?.stt ?? 0.0002) * 100}" step="0.001"></td>
          </tr>
          <tr><td style="text-align:left;font-weight:500">Exchange Txn (%)</td>
            <td><input class="form-input" style="width:70px;text-align:center;margin:auto" type="number" id="m-exc-eq" value="${(s.equity?.exchangeCharge ?? 0.0000335) * 100}" step="0.0001"></td>
            <td><input class="form-input" style="width:70px;text-align:center;margin:auto" type="number" id="m-exc-in" value="${(s.intraday?.exchangeCharge ?? 0.0000335) * 100}" step="0.0001"></td>
            <td><input class="form-input" style="width:70px;text-align:center;margin:auto" type="number" id="m-exc-fu" value="${(s.futures?.exchangeCharge ?? 0.00002) * 100}" step="0.0001"></td>
          </tr>
          <tr><td style="text-align:left;font-weight:500">Stamp Duty (%)</td>
            <td><input class="form-input" style="width:70px;text-align:center;margin:auto" type="number" id="m-stm-eq" value="${(s.equity?.stampDuty ?? 0.00015) * 100}" step="0.001"></td>
            <td><input class="form-input" style="width:70px;text-align:center;margin:auto" type="number" id="m-stm-in" value="${(s.intraday?.stampDuty ?? 0.00003) * 100}" step="0.001"></td>
            <td><input class="form-input" style="width:70px;text-align:center;margin:auto" type="number" id="m-stm-fu" value="${(s.futures?.stampDuty ?? 0.00002) * 100}" step="0.001"></td>
          </tr>
          <tr><td style="text-align:left;font-weight:500">SEBI Fee (%)</td>
            <td colspan="3"><input class="form-input" style="width:70px;text-align:center;margin:auto" type="number" id="m-sebi-all" value="${(s.equity?.sebiCharge ?? 0.000001) * 100}" step="0.00001"></td>
          </tr>
          <tr><td style="text-align:left;font-weight:500">GST (%)</td>
            <td colspan="3"><input class="form-input" style="width:70px;text-align:center;margin:auto" type="number" id="m-gst-all" value="${(s.equity?.gst ?? 0.18) * 100}" step="1"></td>
          </tr>
        </tbody>
      </table>
    </div>`;
    app.openModal('Edit Government Charges', content, [
      { id: 'cancel', label: 'Cancel', class: 'btn-secondary', onClick: app.closeModal },
      { id: 'save', label: 'Save Changes', class: 'btn-primary', onClick: async () => {
        const set = await db.getSettings();
        if(!set.charges) set.charges = db.getDefaultSettings().charges;
        
        const sebi = (parseFloat(document.getElementById('m-sebi-all')?.value) || 0) / 100;
        const gst  = (parseFloat(document.getElementById('m-gst-all')?.value) || 0) / 100;
        
        set.charges.equity.stt = (parseFloat(document.getElementById('m-stt-eq')?.value) || 0) / 100;
        set.charges.equity.exchangeCharge = (parseFloat(document.getElementById('m-exc-eq')?.value) || 0) / 100;
        set.charges.equity.stampDuty = (parseFloat(document.getElementById('m-stm-eq')?.value) || 0) / 100;
        set.charges.equity.sebiCharge = sebi;
        set.charges.equity.gst = gst;

        set.charges.intraday.brokeragePercent = (parseFloat(document.getElementById('m-br-in-pct')?.value) || 0) / 100;
        set.charges.intraday.stt = (parseFloat(document.getElementById('m-stt-in')?.value) || 0) / 100;
        set.charges.intraday.exchangeCharge = (parseFloat(document.getElementById('m-exc-in')?.value) || 0) / 100;
        set.charges.intraday.stampDuty = (parseFloat(document.getElementById('m-stm-in')?.value) || 0) / 100;
        set.charges.intraday.sebiCharge = sebi;
        set.charges.intraday.gst = gst;

        set.charges.futures.brokeragePercent = (parseFloat(document.getElementById('m-br-fu-pct')?.value) || 0) / 100;
        set.charges.futures.stt = (parseFloat(document.getElementById('m-stt-fu')?.value) || 0) / 100;
        set.charges.futures.exchangeCharge = (parseFloat(document.getElementById('m-exc-fu')?.value) || 0) / 100;
        set.charges.futures.stampDuty = (parseFloat(document.getElementById('m-stm-fu')?.value) || 0) / 100;
        set.charges.futures.sebiCharge = sebi;
        set.charges.futures.gst = gst;
        
        await db.saveSettings(set);
        app.closeModal();
        app.toast('Government charges updated.', 'success');
        await _showPage('charges');
      }}
    ]);
  }

  async function _calcCharges() {
    const type = document.getElementById('cc-type')?.value;
    const buy = parseFloat(document.getElementById('cc-buy')?.value) || 0;
    const sell = parseFloat(document.getElementById('cc-sell')?.value) || 0;
    const s = await db.getSettings();
    const breakdown = calc.getZerodhaCharges(type, buy, sell, s, s.charges?.exchangePreference || 'NSE');
    const el = document.getElementById('cc-result');
    if (!el) return;
    el.innerHTML = `<table class="charges-table"><thead><tr><th>Charge</th><th>Amount (₹)</th></tr></thead>
      <tbody>
        ${Object.entries(breakdown).filter(([k]) => k !== 'total').map(([k,v]) => `<tr><td>${k}</td><td class="font-mono">${calc.formatCurrency(v)}</td></tr>`).join('')}
        <tr style="font-weight:700;border-top:2px solid var(--border)"><td>Total Charges</td><td class="font-mono text-danger">${calc.formatCurrency(breakdown.total)}</td></tr>
      </tbody></table>`;
  }

  async function _saveCharges() {
    const settings = await db.getSettings();
    if (!settings.charges) settings.charges = db.getDefaultSettings().charges;
    
    settings.charges.broker = document.getElementById('ch-broker')?.value || 'Zerodha';
    settings.charges.equity.brokerage = parseFloat(document.getElementById('br-eq-delivery')?.value) || 0;
    settings.charges.intraday.brokerage = parseFloat(document.getElementById('br-intraday')?.value) || 20;
    
    await db.saveSettings(settings);
    _hasUnsaved = false;
    app.toast('Brokerage settings saved', 'success');
  }

  // ── PAGE: Getting Started (new-user setup guide) ─────────────────────────────
  function _pageStart() {
    const go = (id, label) => `<a href="#" onclick="settingsModule._goPage('${id}');return false;">${label}</a>`;
    const nav = (mod, label) => `<a href="#" onclick="app.navigate('${mod}');return false;">${label}</a>`;
    const step = (n, title, body) => `
      <div class="gs-step">
        <div class="gs-num">${n}</div>
        <div class="gs-body"><div class="gs-title">${title}</div>${body}</div>
      </div>`;
    const part = (title, sub) => `<div class="settings-section-header" style="margin-top:26px">${title}</div>${sub ? `<p class="gs-sub">${sub}</p>` : ''}`;
    return `<div class="settings-page gs">
      <div class="settings-section-header">🚀 Getting Started — account setup guide</div>
      <div class="alert-banner info" style="margin-bottom:6px">ℹ Follow parts A → C once, in order (about 20 minutes). Part D is the daily routine; Part E the weekly one; Part F (optional) links your Zerodha account; Part G sets up trade management strategies. Every number in the journal — equity, RPT, position size, heat — flows from the capital and risk settings in Part B, so do those first.</div>

      ${part('A · Get access', 'Accounts are created by the administrator; there is no self sign-up page in this version.')}
      ${step(1, 'Create the account (administrator)', `<p>Supabase dashboard → <strong>Authentication → Users → Add user</strong>. Enter the trader's email and a temporary password and tick <em>Auto Confirm User</em>. Send the site link and the password to the trader.</p>`)}
      ${step(2, 'First login', `<p>Open the journal link and sign in with that email and password. You land on the Dashboard. Forgotten passwords are reset by the administrator in the same Supabase screen.</p>`)}
      ${step(3, 'Install it (optional, recommended)', `<p>Phone: browser menu → <strong>Add to Home screen</strong> — the journal opens full-screen with a Positions / Watchlist / Paper / Dashboard tab bar. Computer: Chrome or Edge → <strong>Install app</strong> icon in the address bar.</p>`)}

      ${part('B · Money and risk (do this before any trade)')}
      ${step(4, 'Your profile', `<p>${go('general', 'Settings → General')}: set <strong>Trader name</strong>, date format, financial-year start and the module to open at startup. Save.</p>`)}
      ${step(5, 'Opening capital', `<p>${nav('capital', 'Capital')} → <strong>+ Add Transaction</strong> → type <em>Deposit</em>, the date you start and your trading capital. Add later deposits and withdrawals here too — equity and RPT update from this ledger.</p>`)}
      ${step(6, 'Risk per trade (RPT) and portfolio heat', `<p>${go('risk', 'Settings → Risk Management')}:</p>
        <ul><li><strong>Risk mode</strong> — <em>Dynamic</em> (e.g. 1% of equity, grows and shrinks with the account) or <em>Fixed</em> (a set ₹ amount).</li>
        <li><strong>Max portfolio heat</strong> (e.g. 4%) and <strong>warning heat</strong> (e.g. 3.5%) — the total open risk you allow across all positions.</li>
        <li>Check <strong>Current Computed RPT</strong>. This is the default RPT the Watchlist uses to size every trade: full size = RPT ÷ (trigger − stop); first entry = half.</li></ul>`)}
      ${step(7, 'Trading defaults', `<p>${go('trading', 'Settings → Trading Defaults')}: default trade type (Equity), direction (Long), max open positions.</p>`)}
      ${step(8, 'Charges', `<p>${go('charges', 'Settings → Charges & Brokerage')}: pick your broker and enter its brokerage. Government charges (STT, exchange, SEBI, GST, stamp duty) are pre-filled. Charges are deducted from every P&amp;L, paper trades included.</p>`)}

      ${part('C · Rules, alerts and research tools')}
      ${step(9, 'Trade lifecycle rules', `<p>${go('alerts', 'Settings → Trade Management & Alerts')}: read the flow and rule table (entry → add → lock → two trails → hard stop; defaults 1R / 2R / 5R / 10R). Change targets or switch any off with <strong>⚙ Lifecycle settings</strong> — changes apply to new trades only. Keep the defaults unless you have tested a change. Enter this year's <strong>NSE holidays</strong> (DD-MM-YYYY, comma-separated) so the engine skips them.</p>`)}
      ${step(10, 'Telegram alerts', `<p>On the same page, open <strong>📖 Account setup — step-by-step guide</strong> under Telegram, create your bot, store the bot token as the server secret <code>TELEGRAM_BOT_TOKEN</code>, paste your chat ID and click <strong>📨 Send test message</strong>. Real-trade alerts then reach your phone from the server runner, even with the app closed; paper alerts stay on the Alert Dashboard.</p>`)}
      ${step(11, 'Playbooks', `<p>${nav('playbook', 'Playbook')} → <strong>+ New Playbook</strong> for each setup you trade (e.g. VCP breakout): entry rules, exit rules, checklist. Keep one <em>Active</em> version per setup and tag each trade with it — Analytics then shows which setups make money.</p>`)}
      ${step(12, 'Market Health', `<p>Click <strong>🌡 Market Health</strong> (top bar) → run <strong>Auto Fetch</strong> once. After that it refreshes automatically at 08:45 IST on trading days. Use trend and breadth to decide how aggressive to be.</p>`)}

      ${part('D · Daily routine (market days)')}
      ${step(13, 'Before 09:00 — open the journal and keep it open', `<p>The rule engine runs every minute from 09:00 to 15:30 IST <strong>only while the journal is open in a browser</strong> — keep a tab (or the installed app) open on a computer all session. At 09:00 each open position gets a <em>Set stop loss</em> alert with the day's recalculated stop; place or update those stops with your broker.</p>`)}
      ${step(14, 'Add setups to the Watchlist', `<p>${nav('watchlist', 'Watchlist')} → <strong>+ Add to Watchlist</strong>: symbol (CMP fills in), trigger price, stop loss, RPT (pre-filled, editable) and mode. Leave mode on <strong>Real + Paper</strong> so every setup is also tested by the paper engine.</p>`)}
      ${step(15, 'Entry triggered → record the real trade', `<p>When price holds 5 minutes above the trigger you get an <em>Entry triggered</em> alert (Telegram + Alert Dashboard) with the quantity and stop. Buy with your broker, then Watchlist → <strong>▶ Execute</strong> and enter your <strong>actual</strong> fill price and quantity. The paper twin is created automatically.</p>`)}
      ${step(16, 'Act on each alert, then record it', `<table class="data-table" style="font-size:12px;margin:6px 0">
          <thead><tr><th>Alert</th><th>Do at broker</th><th>Record in Positions</th></tr></thead>
          <tbody>
            <tr><td>Target reached — 1R</td><td>Buy the same qty again; move stop</td><td><strong>Pyramid</strong> (enter the new stop)</td></tr>
            <tr><td>Target reached — 2R / Set stop loss</td><td>Move the stop to the value shown</td><td><strong>Revise Stop</strong></td></tr>
            <tr><td>Target reached — 5R / 10R</td><td>Set a sell stop for the tranche qty at the trail shown</td><td>Nothing until it fills</td></tr>
            <tr><td>Partial exit</td><td>Sell the tranche qty</td><td><strong>Partial Exit</strong> (source LC-07)</td></tr>
            <tr><td>Stop loss breached</td><td>Sell everything</td><td><strong>Final Exit</strong> (source LC-09)</td></tr>
          </tbody></table>
        <p>Recording the transaction marks the alert <em>Executed</em>, so it will not repeat. If you acted without recording, use <strong>Mark executed</strong> on the Dashboard's Alert Dashboard. A stop-breach alert repeats every 15 minutes until the exit is recorded.</p>`)}
      ${step(17, 'Keep an eye on the Dashboard', `<p>${nav('dashboard', 'Dashboard')}: the Alert Dashboard card lists today's alerts (⛶ <strong>Full log</strong> for history, filters and CSV); below it, account value, portfolio heat and remaining risk capacity.</p>`)}

      ${part('E · Weekly and monthly')}
      ${step(18, 'Review closed trades', `<p>${nav('trades', 'Trades')}: open each closed trade, add notes, rating and <em>rule followed</em>, and set review status to <em>Reviewed</em>.</p>`)}
      ${step(19, 'Compare real with paper', `<p>${nav('paper', 'Paper Trades')} shows what the rules alone would have done. In ${nav('analytics', 'Analytics')} switch between <strong>Real</strong> and <strong>Paper</strong>: if paper consistently beats real, the gap is execution or discipline; if real beats paper, your discretion adds value.</p>`)}
      ${step(20, 'Capital and backup', `<p>Record deposits and withdrawals in Capital as they happen. Once a month: ${go('data', 'Settings → Data Management')} → <strong>Export</strong> a backup file.</p>`)}

      ${part('F · Auto Trade — link your Zerodha account (optional)', 'Only if you want the journal to read your Zerodha account and, later, send orders you approve. A small program called the Order Gateway runs on one always-on computer at home; it is the only thing that talks to Zerodha. Your API secret and Kite login stay on that computer and are never stored in the journal.')}
      ${step(21, 'Start the Order Gateway', `<p>On the home computer, in the project folder: first time only <code>cd og</code> → <code>npm ci --ignore-scripts</code>; then <code>npm run og</code>. Open the page it prints <strong>on that same computer</strong> and set an admin password (asked once).</p>`)}
      ${step(22, 'Link the journal account', `<p>On the gateway page → <strong>Journal account</strong>: the Supabase project URL, the anon key (both are in <code>js/config.js</code>), and your journal email and password. Within a minute ${go('execution', 'Settings → Auto Trade – Broker Link')} shows <strong>Gateway: Online</strong>.</p>`)}
      ${step(23, 'Create your Kite Connect app', `<p>Sign up at <strong>developers.kite.trade</strong> and create an app: type <em>Personal</em> (free: holdings, positions, orders, GTTs; no live prices) or <em>Connect</em> (paid: adds live prices and history). Enter your own Zerodha client ID, and as <strong>Redirect URL</strong> the one shown on the gateway page. Leave Postback URL empty. Copy the API key and API secret into the gateway page → <strong>Kite API details</strong> — nowhere else.</p>`)}
      ${step(24, 'Daily Kite login', `<p>Gateway page → <strong>Log in to Kite</strong> → Zerodha password and 2FA code, without delay (the login page expires in a few minutes). The login lasts until 06:00 next morning, so repeat it each trading day before 09:00. From 08:45 the journal sends a <em>Kite login required</em> alert if it is missing.</p>`)}
      ${step(25, 'Check what it read', `<p>${go('execution', 'Auto Trade – Broker Link')}: <strong>Journal vs broker</strong> lists every open position that differs between the journal and Zerodha (symbol or quantity) — correct the journal until it says they agree. <strong>Position protection</strong> shows, per position, whether a stop GTT at Zerodha covers the full quantity: PROTECTED, PARTIAL, UNPROTECTED or UNVERIFIED.</p>`)}
      ${step(26, 'Static IP — needed before any order is sent', `<p>Reading the account works from any connection. Sending orders needs a static IP from your internet provider: register it in the Kite developer console (Zerodha allows one change a week) and enter the same address on the gateway page. If the gateway's address ever differs, it switches all sending off by itself.</p>`)}
      ${step(27, 'Choose the mode', `<p>${go('execution', 'Auto Trade – Broker Link')} → <strong>Automation mode</strong>. Move up one step at a time, and only after the step before has behaved correctly for some days.</p>
        <table class="data-table" style="font-size:12px;margin:6px 0">
          <thead><tr><th>Mode</th><th>What the journal does</th><th>What you do</th><th>Use it when</th></tr></thead>
          <tbody>
            <tr><td><strong>Alert only</strong> (default)</td><td>Sends alerts. Reads Zerodha for the two reports. Sends nothing.</td><td>Place every order yourself and record it in Positions.</td><td>Always safe; the starting point.</td></tr>
            <tr><td><strong>Shadow</strong></td><td>For each real alert, also writes down the exact order it <em>would</em> send and the result of every safety check (table <em>Intended orders</em>). Sends nothing.</td><td>Same as Alert only. Compare the intended orders with what you actually did.</td><td>To check the engine's orders against your own for a week or two.</td></tr>
            <tr><td><strong>Confirm</strong></td><td>Proposes stop-loss GTTs — and partial / full exits if you tick that box. Each waits under <em>Waiting for your approval</em>; an approval is valid for 5 minutes and is sent once. Completed sells are booked into the trade automatically.</td><td>Approve or reject each proposal in the journal, or from Telegram with the Approve / Reject buttons (Settings → Trade Management &amp; Alerts → Telegram). Buys: place yourself, or tick <em>Ask me to approve entries and adds</em>.</td><td>After Shadow looks right, the static IP is set, and the matching switch is on at the gateway.</td></tr>
            <tr><td><strong>Auto-Sell</strong></td><td>Approves automatically the stop GTT, every stop revision and every exit (partial and full). Buys are still alerts (or proposals, if ticked).</td><td>Place or approve buys. Watch the <em>Intended orders</em> log.</td><td>Only after you have approved and completed at least the required number of stop GTTs / exits yourself in Confirm mode (the database refuses earlier).</td></tr>
            <tr><td><strong>Full Auto</strong></td><td>Buys (entries and adds, limit IOC), places the stop GTT for the filled quantity, revises it, and exits — all approved automatically. Fills are booked into the journal (new trade, pyramid, stop revision).</td><td>Monitor. Use the Kill switch to stop new buys at once.</td><td>Only after the required number of buy orders <em>and</em> sell-side orders were approved by you and completed in Confirm mode.</td></tr>
          </tbody></table>
        <p>Switches on the <strong>gateway page</strong> (all off at the start) decide what may actually leave for Zerodha: <em>Stop-GTT placement</em>, <em>Exits (market sell)</em>, <em>Buy orders</em>, and <em>Emergency Exit</em> — off / ask me / automatic — which sells once with a limit order 1% below the current price when a triggered stop GTT is left unfilled or rejected (no ladder; if it does not fill you are alerted). The <strong>Kill switch</strong> on the journal page blocks all new entries and adds at once. Auto modes never bypass a safety check: every order passes the same guards, is re-checked at the moment of sending, and needs its gateway switch on.</p>`)}
      ${step(28, 'Rules that always apply', `<ul><li>The journal's rule engine decides; Zerodha only holds one hard-stop GTT per position and receives the orders.</li><li>A stop is never lowered automatically, and a sell is never larger than the quantity Zerodha shows.</li><li>If any position is not PROTECTED, new entries and adds are blocked for every symbol.</li><li>Gateway offline or Kite login missing → nothing is sent, and you get an alert.</li></ul>`)}

      ${part('G · Trade management strategies', 'Each position follows one strategy. Set the default once, then pick per setup.')}
      ${step(29, 'Pick the default strategy', `<p>${go('alerts', 'Settings → Trade Management & Alerts')} → <strong>Default strategy</strong>. Strategy A (the lifecycle) is the default out of the box. Open any strategy row to see its rules, alerts and flow chart.</p>`)}
      ${step(30, 'Strategy B in short', `<ul>
          <li><strong>Entry:</strong> the full planned size (RPT ÷ risk per share), no add.</li>
          <li><strong>2R:</strong> stop moves to your average cost (stop GTT revised), and a protective trail starts at max(cost, 21 EMA − 2%), raised each morning. If price stays below it for 10 minutes, everything is sold.</li>
          <li><strong>3R:</strong> no sale. Half becomes a profit-booking tranche with stop = max(today's low, protective trail). Each morning it rises to max(yesterday's low, stop); after a candle wider than 3 × ATR14, to max(low + 0.25 × range, stop). It never moves down. If price stays below it for 10 minutes, the tranche is sold.</li>
          <li><strong>Other half, from 3R</strong> (decided at 15:25, using the 15:25 price as the day's close, and sold at once): below the 21 EMA − 2% sells it; between EMA − 2% and the EMA sets a warning low (that day's low), and a later 15:25 price below the warning low sells it. Back above the EMA clears the warning.</li>
          <li><strong>Time exit:</strong> if +1R is not reached within 10 trading days (checked at 15:25), everything is sold. The hard stop always applies.</li></ul>
        <details style="margin-top:6px"><summary style="cursor:pointer;font-weight:600">Strategy B flow chart</summary><div style="padding-top:8px">${_strategyFlowSvg(TLMStrategies.find('B', {}), TLMRules.DEFAULT_PARAMS)}</div></details>
        <p>The broker holds only the hard-stop GTT. The protective trail, the tranche stop and the EMA checks are watched by the engine and sent as orders (Auto modes) or alerts. In Confirm mode a 15:25 sale must be approved before 15:28.</p>`)}
      ${step(31, 'Choose per setup', `<p>${nav('watchlist', 'Watchlist')} → <strong>+ Add</strong> → <em>Trade management strategy</em>. The entry size follows the strategy. You can change it again in <strong>▶ Execute</strong>.</p>`)}
      ${step(32, 'Change or build', `<p>On an open position: <strong>Change strategy</strong> in its lifecycle panel (adds, partial exits and the stop are kept). To make your own: <strong>+ New strategy</strong>, or <strong>Duplicate</strong> on B. A strategy is copied into a trade when it opens, so later edits never change open trades. Every alert ends with a one-line <em>Reason</em>.</p>`)}

      ${part('Tips for getting the most out of the journal')}
      <ul class="gs-tips">
        <li>Always record <strong>actual</strong> fill prices, quantities and charges — every metric and R-multiple is computed from them.</li>
        <li>Put every setup on the Watchlist, even ones you skip: the paper engine still trades them, which tells you what skipping cost.</li>
        <li>Don't edit an open trade's initial stop unless it was entered wrong — it defines 1R and all targets.</li>
        <li>Screen-sharing? <strong>Ctrl+Shift+P</strong> blurs all ₹ amounts (R and % stay visible).</li>
        <li>Starting over? ${go('data', 'Data Management')} → <strong>Reset All Data</strong> wipes trades, paper trades, watchlist, alerts, capital and settings.</li>
      </ul>
    </div>`;
  }

  // ── PAGE: Trade Lifecycle & Alerts (rule engine v3.0) ──────────────────────
  /** Timings and thresholds edited in the Lifecycle settings dialog (targets are edited separately). */
  const TLM_PARAM_FIELDS = [
    { key: 'entryHoldMin',       label: 'Entry hold above trigger',          unit: 'min' },
    { key: 'targetHoldMin',      label: 'Target hold above each target',     unit: 'min' },
    { key: 'trailHoldMin',       label: 'Trail exit — time below trail',     unit: 'min' },
    { key: 'trailDeepBreakPct',  label: 'Trail exit at once — % below',      unit: '%' },
    { key: 'firstEntryPct',      label: 'First entry — % of full size',      unit: '%' },
    { key: 'stopRaiseAt1R',      label: 'Stop raise at target 1',            unit: 'R' },
    { key: 'emaBufferPct',       label: 'Hard stop — % below EMA20',         unit: '%' },
    { key: 'largeCandleAtrMult', label: 'Large candle = move above',         unit: '× ATR14' },
    { key: 'alertResendPct',     label: 'Re-send same alert if value moves', unit: '%' },
    { key: 'breachRepeatMin',    label: 'Repeat stop-breach alert every',    unit: 'min' },
  ];

  /** Rule table rows, worded with the current target settings. */
  function _tlmRuleRows(p) {
    const t = TLMRules.targetPlan(p);
    const off = on => on ? '' : ' <span class="badge badge-muted" style="font-size:10px">off</span>';
    return [
      ['LC-01', 'Entry', `Price holds ${p.entryHoldMin} min above trigger`, `Buy ${p.firstEntryPct}% of RPT size; stop = initial stop`],
      ['LC-02', `${t.T1.r}R${off(t.T1.on)}`, `Holds above entry + ${t.T1.r}R`, `Buy same qty; stop + ${p.stopRaiseAt1R}R`],
      ['LC-03', `${t.T2.r}R${off(t.T2.on)}`, `Holds above entry + ${t.T2.r}R`, `Stop = max(avg entry, EMA20 − ${p.emaBufferPct}%)`],
      ['LC-04', `${t.T5.r}R${off(t.T5.on)}`, `Holds above entry + ${t.T5.r}R`, `Trail ${t.T5.pct}% of open qty on max(prev day low, hard stop)`],
      ['LC-05', `${t.T10.r}R${off(t.T10.on)}`, `Holds above entry + ${t.T10.r}R`, `Drop unsold earlier trail; trail ${t.T10.pct}% of open qty`],
      ['LC-06', 'Trail update', 'Every day start', 'Trail = max(trail, prev day low*, hard stop)'],
      ['LC-07', 'Trail exit', `${p.trailHoldMin} min below trail, or ${p.trailDeepBreakPct}% below`, 'Sell the tranche at market'],
      ['LC-08', 'Hard-stop trail', `Every day start, from ${t.T2.r}R`, `Hard stop = max(stop, EMA20 − ${p.emaBufferPct}%)`],
      ['LC-09', 'Hard stop', 'Price below hard stop', 'Sell all open qty at once'],
      ['LC-10', 'Day start', '09:00 IST', 'Set-stop-loss alert for each open position'],
    ];
  }

  /** Flow diagram of a trade's lifecycle, drawn with the current target settings. */
  function _tlmFlowSvg(p) {
    const t = TLMRules.targetPlan(p);
    const box = (x, y, w, title, sub, kind, on = true) => {
      const fill = { gray: 'var(--bg)', stage: 'rgba(10,10,10,0.08)', red: 'rgba(239,68,68,0.08)', teal: 'rgba(16,185,129,0.10)' }[kind];
      const stroke = { gray: 'var(--border)', stage: 'var(--primary)', red: '#ef4444', teal: '#10b981' }[kind];
      const cx = x + w / 2;
      return `<g opacity="${on ? 1 : 0.55}">
        <rect x="${x}" y="${y}" width="${w}" height="52" rx="8" fill="${on ? fill : 'none'}" stroke="${on ? stroke : 'var(--text-muted)'}" stroke-width="1" ${on ? '' : 'stroke-dasharray="4 3"'}/>
        <text x="${cx}" y="${y + 20}" text-anchor="middle" font-size="13" font-weight="600" fill="var(--text)">${title}</text>
        <text x="${cx}" y="${y + 38}" text-anchor="middle" font-size="11.5" fill="var(--text-muted)">${sub}</text></g>`;
    };
    const arrow = (d) => `<path d="${d}" fill="none" stroke="var(--text-muted)" stroke-width="1" marker-end="url(#tlm-arr)"/>`;
    const X = 100, W = 320, rows = [16, 96, 176, 256, 336, 416, 496, 576];
    const off = on => on ? '' : ' (off)';
    return `<svg viewBox="0 0 680 640" width="100%" style="max-width:720px;display:block" role="img" aria-label="Trade lifecycle flow">
      <defs><marker id="tlm-arr" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M2 1L8 5L2 9" fill="none" stroke="var(--text-muted)" stroke-width="1.5"/></marker></defs>
      ${box(X, rows[0], W, 'Watchlist setup', 'Trigger, stop, RPT, mode', 'gray')}
      ${box(460, rows[0], 200, 'Manual new trade', 'Positions → + New Trade', 'gray')}
      ${arrow(`M260 ${rows[0] + 52} V${rows[1] - 2}`)}
      ${box(X, rows[1], W, `Entry confirmed (${p.entryHoldMin} min hold)`, 'Real: alert, you buy · Paper: auto-buy', 'stage')}
      ${arrow(`M260 ${rows[1] + 52} V${rows[2] - 2}`)}
      ${arrow(`M560 ${rows[0] + 52} V${rows[2] + 26} H${X + W + 4}`)}
      ${box(X, rows[2], W, `S1 Entered — ${p.firstEntryPct}% size`, 'Stop = initial stop, targets fixed', 'stage')}
      ${arrow(`M260 ${rows[2] + 52} V${rows[3] - 2}`)}
      ${box(X, rows[3], W, `S2 ${t.T1.r}R — add same qty${off(t.T1.on)}`, `Stop up ${p.stopRaiseAt1R}R`, 'stage', t.T1.on)}
      ${arrow(`M260 ${rows[3] + 52} V${rows[4] - 2}`)}
      ${box(X, rows[4], W, `S3 ${t.T2.r}R — lock${off(t.T2.on)}`, `Stop = max(avg, EMA20 − ${p.emaBufferPct}%)`, 'stage', t.T2.on)}
      ${arrow(`M260 ${rows[4] + 52} V${rows[5] - 2}`)}
      ${box(X, rows[5], W, `S4 ${t.T5.r}R — trail ${t.T5.pct}%${off(t.T5.on)}`, 'Trail = max(prev day low, hard stop)', 'stage', t.T5.on)}
      ${arrow(`M260 ${rows[5] + 52} V${rows[6] - 2}`)}
      ${box(X, rows[6], W, `S5 ${t.T10.r}R — trail ${t.T10.pct}%${off(t.T10.on)}`, 'Drops the unsold earlier trail', 'stage', t.T10.on)}
      ${arrow(`M260 ${rows[6] + 52} V${rows[7] - 2}`)}
      ${box(460, rows[4], 200, 'Hard stop hit', 'Any stage: sell all now', 'red')}
      ${arrow(`M560 ${rows[4] + 52} V${rows[7] + 26} H${X + W + 4}`)}
      ${box(X, rows[7], W, 'Closed — open qty = 0', 'Moves to Trades / Paper history', 'teal')}
    </svg>`;
  }

  /** Rule table rows [rule, stage, trigger, action] for a Strategy B / custom strategy (same columns as Strategy A's table). */
  function _strategyRuleRows(sp, p) {
    sp = TLMStrategies.normalise(sp);
    const hold = `Price holds above ${'${'}R}R for ${p.targetHoldMin} min`;
    const at = r => hold.replace('${R}', r);
    const rows = [['LC-01', 'Entry', `Price holds above the trigger for ${p.entryHoldMin} min`, `Buy ${sp.entryPct}% of the planned size; stop = initial stop`]];
    if (sp.add.on) rows.push(['LC-02', 'Add', at(sp.add.atR), `Buy ${sp.add.pct}% of the first qty; stop to initial + ${sp.add.stopToR}R`]);
    const c = sp.stopToCost, hmS = m => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
    const closeWord = sp.closeMinute ? `${hmS(sp.closeMinute)} price (taken as the close)` : 'Daily close';
    const exitWhen = sp.closeMinute ? 'Sell the trailed shares at once' : 'Sell the trailed shares next morning';
    if (c.on) rows.push(['ST-04', 'Stop to cost', at(c.atR), 'Raise the hard stop to the average cost (stop GTT revised)' + (c.trail ? `; start the protective trail = max(cost, ${c.emaPeriod} EMA − ${c.emaPct}%), raised each morning, never down` : '')]);
    if (c.on && c.trail) rows.push(['ST-06', 'Protective trail hit', `Price stays below the protective trail for ${c.holdMin} min`, 'Sell everything at market']);
    const pa = sp.partial;
    if (pa.on && pa.mode === 'trail') {
      rows.push(['ST-01', 'Tranche set', at(pa.atR), `No sale: ${pa.pct}% of the open qty gets a profit-booking stop = max(today's low, ${sp.stopToCost.on && sp.stopToCost.trail ? 'protective trail' : 'hard stop'})`]);
      rows.push(['LC-10', 'Tranche stop up', 'Each morning, on yesterday\'s candle', `max(yesterday's low, stop); if range > ${pa.largeAtr} × ATR14: max(low + ${pa.largeFrac} × range, stop). Never down.`]);
      rows.push(['ST-05', 'Tranche sold', `Price stays below the profit-booking stop for ${pa.holdMin} min`, 'Sell the tranche at market']);
    } else if (pa.on) {
      rows.push(['ST-01', 'Partial profit', at(pa.atR), `Sell ${pa.pct}% of the open qty (once)`]);
      if (pa.stopAfter === 'cost') rows.push(['ST-04', 'Stop to cost', 'Right after the partial profit', 'Raise the stop to the average cost']);
    }
    const t = sp.trail, from = t.afterPartial && pa.on ? ` (from ${pa.atR}R)` : '';
    if (t.type === 'ema' && t.confirm) {
      rows.push(['ST-02', 'Trend exit', `${closeWord} below the ${t.period} EMA − ${t.deepPct}%${from}`, exitWhen]);
      rows.push(['ST-02', 'Trend warning', `${closeWord} between the ${t.period} EMA − ${t.deepPct}% and the EMA`, 'No sale; that day\'s low becomes the warning low (a close above the EMA clears it)']);
      rows.push(['ST-02', 'Trend exit', `A later ${sp.closeMinute ? hmS(sp.closeMinute) + ' price' : 'daily close'} below the warning low`, exitWhen]);
    } else if (t.type !== 'none') rows.push(['ST-02', 'Trend exit', (t.type === 'ema' ? `Daily close below the ${t.period} EMA less ${t.bufferPct}%` : `Daily close ${t.pct}% below the highest close since entry`) + from, 'Sell the trailed shares']);
    if (sp.timeExit.on) rows.push(['ST-03', 'Time exit', `+${sp.timeExit.minR}R not reached within ${sp.timeExit.days} trading days (checked at ${sp.closeMinute ? hmS(sp.closeMinute) : 'the next day start'})`, 'Exit the whole position']);
    rows.push(['LC-10', 'Day start', `${String(Math.floor(p.briefMinute / 60)).padStart(2, '0')}:${String(p.briefMinute % 60).padStart(2, '0')} IST each trading day`, 'Brief: hard stop, protective trail, profit-booking stop, trend-exit level']);
    rows.push(['LC-09', 'Hard stop', 'Any price below the hard stop', 'Exit the whole position']);
    return rows;
  }

  /** Flow chart of a rules strategy (Strategy B and custom ones). */
  function _strategyFlowSvg(sp, p) {
    sp = TLMStrategies.normalise(sp);
    const box = (x, y, w, title, sub, kind) => {
      const fill = { gray: 'var(--bg)', stage: 'rgba(10,10,10,0.08)', red: 'rgba(239,68,68,0.08)', teal: 'rgba(16,185,129,0.10)' }[kind];
      const stroke = { gray: 'var(--border)', stage: 'var(--primary)', red: '#ef4444', teal: '#10b981' }[kind];
      return `<g><rect x="${x}" y="${y}" width="${w}" height="52" rx="8" fill="${fill}" stroke="${stroke}" stroke-width="1"/>
        <text x="${x + w / 2}" y="${y + 20}" text-anchor="middle" font-size="13" font-weight="600" fill="var(--text)">${title}</text>
        <text x="${x + w / 2}" y="${y + 38}" text-anchor="middle" font-size="11.5" fill="var(--text-muted)">${sub}</text></g>`;
    };
    const arrow = d => `<path d="${d}" fill="none" stroke="var(--text-muted)" stroke-width="1" marker-end="url(#stf-arr)"/>`;
    const out = [], X = 40, W = 300, C = X + W / 2, step = 80;
    let y = 16;
    const next = () => { out.push(arrow(`M${C} ${y + 52} V${y + step - 2}`)); y += step; };
    out.push(box(X, y, W, `Entry confirmed (${p.entryHoldMin} min hold)`, `Buy ${sp.entryPct}% of planned size · stop = initial`, 'stage'));
    out.push(box(380, 16, 280, 'Hard stop hit', 'Any time: sell all at market', 'red'));
    if (sp.timeExit.on) out.push(box(380, 96, 280, `Time exit — ${sp.timeExit.days} trading days`, `+${sp.timeExit.minR}R never reached: sell all`, 'red'));
    if (sp.add.on) { next(); out.push(box(X, y, W, `${sp.add.atR}R — add ${sp.add.pct}%`, `Stop to initial + ${sp.add.stopToR}R`, 'stage')); }
    if (sp.stopToCost.on) { next(); out.push(box(X, y, W, `${sp.stopToCost.atR}R — stop to cost${sp.stopToCost.trail ? ' + trail' : ''}`, sp.stopToCost.trail ? `max(cost, EMA−${sp.stopToCost.emaPct}%) · ${sp.stopToCost.holdMin} min below: sell all` : 'Hard stop = average cost; GTT revised', 'stage')); }
    const t = sp.trail, pa = sp.partial;
    const trailTitle = t.type === 'ema' ? `${t.period} EMA trail (close rule)` : t.type === 'pct' ? `${t.pct}% trail (daily close)` : 'No trail';
    const LX = 20, RX = 350, CW = 310, LC = LX + CW / 2, RC = RX + CW / 2;
    let endY;
    if (pa.on && pa.mode === 'trail') {
      next(); out.push(box(X, y, W, `${pa.atR}R — split, no sale`, `${pa.pct}% tranche · the rest on the trail`, 'stage'));
      const top = y + 52, mid = y + 66; y += step;
      out.push(arrow(`M${C} ${top} V${mid} H${LC} V${y - 2}`), arrow(`M${C} ${mid} H${RC} V${y - 2}`));
      out.push(box(LX, y, CW, 'Profit-booking stop', `Start: max(day low, ${sp.stopToCost.on && sp.stopToCost.trail ? 'protective trail' : 'hard stop'})`, 'stage'));
      out.push(box(RX, y, CW, trailTitle, sp.closeMinute ? `Checked at ${String(Math.floor(sp.closeMinute / 60)).padStart(2, '0')}:${String(sp.closeMinute % 60).padStart(2, '0')}; that price = the close` : 'Checked at 09:00 on yesterday\'s close', 'stage'));
      out.push(arrow(`M${LC} ${y + 52} V${y + step - 2}`), arrow(`M${RC} ${y + 52} V${y + step - 2}`)); y += step;
      out.push(box(LX, y, CW, 'Each morning: raise it', `prev low · >${pa.largeAtr}×ATR day: low + ${pa.largeFrac}×range`, 'stage'));
      if (t.type === 'ema' && t.confirm) out.push(box(RX, y, CW, `Close in EMA − ${t.deepPct}% … EMA`, 'Warning low = that day\'s low', 'gray'));
      else out.push(box(RX, y, CW, 'Close below the trail level', 'Sell the trailed shares', 'teal'));
      out.push(arrow(`M${LC} ${y + 52} V${y + step - 2}`), arrow(`M${RC} ${y + 52} V${y + step - 2}`)); y += step;
      out.push(box(LX, y, CW, 'Sell the tranche', `${pa.holdMin} min below the profit-booking stop`, 'teal'));
      out.push(box(RX, y, CW, t.type === 'ema' && t.confirm ? `Close &lt; EMA − ${t.deepPct}% or &lt; warning low` : 'Trailed shares sold', sp.closeMinute ? 'Sell the trailed shares at once' : 'Sell the trailed shares next morning', 'teal'));
      endY = y + step;
      out.push(arrow(`M${LC} ${y + 52} V${endY + 26} H${190 - 2}`), arrow(`M${RC} ${y + 52} V${endY + 26} H${490 + 2}`));
      out.push(box(190, endY, 300, 'Closed — open qty = 0', 'Moves to Trades / Paper history', 'teal'));
    } else {
      if (pa.on) { next(); out.push(box(X, y, W, `${pa.atR}R — sell ${pa.pct}%`, pa.stopAfter === 'cost' ? 'Then stop to cost' : 'Stop unchanged', 'stage')); }
      if (t.type !== 'none') { next(); out.push(box(X, y, W, trailTitle, t.type === 'ema' && t.confirm ? `Close &lt; EMA − ${t.deepPct}% or &lt; warning low: sell` : 'Close below the level: sell the rest', 'stage')); }
      next(); endY = y; out.push(box(X, y, W, 'Closed — open qty = 0', 'Moves to Trades / Paper history', 'teal'));
    }
    const H = endY + 68;
    return `<svg viewBox="0 0 680 ${H}" width="100%" style="max-width:720px;display:block" role="img" aria-label="${String(sp.name).replace(/"/g, '')} flow">
      <defs><marker id="stf-arr" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M2 1L8 5L2 9" fill="none" stroke="var(--text-muted)" stroke-width="1.5"/></marker></defs>
      ${out.join('')}</svg>`;
  }

  /** One strategy's rules as a table — used on both the Lifecycle & Alerts page and the Strategies page. */
  function _strategyRulesTable(sp, p) {
    const rows = sp.kind === 'lifecycle' ? _tlmRuleRows(p) : _strategyRuleRows(sp, p);
    return `<table class="data-table" style="font-size:12px;margin:6px 0">
        <thead><tr><th>Rule</th><th>Stage</th><th>Trigger</th><th>Action</th></tr></thead>
        <tbody>${rows.map(r => `<tr><td class="font-mono">${r[0]}</td><td>${r[1]}</td><td>${r[2]}</td><td>${r[3]}</td></tr>`).join('')}</tbody></table>`;
  }

  // ── Strategy list (shared by the Lifecycle & Alerts page and the Strategies page) ──
  const _ACC_CSS = `<style>
    .st-acc{border:1px solid var(--border);border-radius:10px;overflow:hidden;margin-bottom:16px}
    .st-acc details{border-top:1px solid var(--border)} .st-acc details:first-child{border-top:0}
    .st-acc summary{list-style:none;cursor:pointer;padding:10px 14px;display:flex;align-items:center;gap:10px}
    .st-acc summary::-webkit-details-marker{display:none}
    .st-acc summary::before{content:'›';color:var(--text-muted);transition:transform .15s;display:inline-block;width:10px}
    .st-acc details[open]>summary::before{transform:rotate(90deg)}
    .st-acc summary:hover{background:var(--bg)}
    .st-acc .st-name{font-weight:600;font-size:13.5px} .st-acc .st-line{color:var(--text-muted);font-size:12px;margin-left:auto;text-align:right}
    .st-acc .st-body{padding:4px 14px 14px 34px}
    .st-acc .st-tag{font-size:10px;padding:1px 7px;border-radius:10px;background:var(--bg);border:1px solid var(--border);color:var(--text-muted)}
    .st-sec{border:1px solid var(--border);border-radius:10px;margin-bottom:12px}
    .st-sec>summary{list-style:none;cursor:pointer;padding:10px 14px;font-weight:600;font-size:13.5px;display:flex;justify-content:space-between}
    .st-sec>summary::-webkit-details-marker{display:none}
    .st-sec>summary::after{content:'+';color:var(--text-muted)} .st-sec[open]>summary::after{content:'−'}
    .st-sec>.st-in{padding:0 14px 14px}
    .st-top{display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:6px}
    .st-note{color:var(--text-muted);font-size:12.5px;margin:0 0 14px}
  </style>`;

  /** Short one-line summary of a strategy, shown on its collapsed row. */
  function _stratLine(sp, p) {
    if (sp.kind === 'lifecycle') {
      const t = TLMRules.targetPlan(p), on = (k, txt) => (t[k].on ? txt : null);
      return [on('T1', `add ${t.T1.r}R`), on('T2', `lock ${t.T2.r}R`), on('T5', `trail ${t.T5.r}R`), on('T10', `trail ${t.T10.r}R`)].filter(Boolean).join(' · ');
    }
    sp = TLMStrategies.normalise(sp);
    return [sp.entryPct < 100 ? `entry ${sp.entryPct}%` : null, sp.add.on ? `add ${sp.add.atR}R` : null, sp.stopToCost.on ? `cost stop ${sp.stopToCost.atR}R` : null,
      sp.partial.on ? (sp.partial.mode === 'trail' ? `${sp.partial.pct}% tranche @ ${sp.partial.atR}R` : `sell ${sp.partial.pct}% @ ${sp.partial.atR}R`) : null,
      sp.trail.type === 'ema' ? `${sp.trail.period} EMA trail` : sp.trail.type === 'pct' ? `${sp.trail.pct}% trail` : null,
      sp.timeExit.on ? `time exit ${sp.timeExit.days}d` : null].filter(Boolean).join(' · ');
  }

  /** Every strategy as a collapsed row; open one to see its rules, alerts and actions. */
  function _strategyAccordion(settings, p) {
    const def = TLMStrategies.defaultId(settings);
    const savedB = (settings.strategies || []).some(x => x && x.id === 'B');
    const btn = (label, fn) => `<button class="btn btn-secondary btn-sm" onclick="${fn}">${label}</button>`;
    return _ACC_CSS + '<div class="st-acc">' + TLMStrategies.list(settings).map(sp => {
      const tags = (sp.id === def ? '<span class="st-tag">default</span>' : '') + (sp.builtin || sp.kind === 'lifecycle' ? '' : '<span class="st-tag">custom</span>');
      const actions = sp.kind === 'lifecycle' ? btn('⚙ Settings', 'settingsModule._openLifecycleSettings()')
        : btn('Edit', `settingsModule._openStrategyEditor('${sp.id}')`) + btn('Duplicate', `settingsModule._openStrategyEditor('', '${sp.id}')`)
          + (sp.id === 'B' && savedB ? btn('Reset', "settingsModule._deleteStrategy('B')") : '')
          + (!sp.builtin ? btn('Delete', `settingsModule._deleteStrategy('${sp.id}')`) : '');
      return `<details><summary><span class="st-name">${sp.name.split(' — ')[0]}</span>${tags}<span class="st-line">${_stratLine(sp, p)}</span></summary>
        <div class="st-body">
          <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:6px">${actions}</div>
          ${_strategyRulesTable(sp, p)}
          <ul style="margin:6px 0 4px 18px;padding:0;font-size:12px;color:var(--text-muted)">${TLMStrategies.describe(sp, p).map(x => `<li>${x}</li>`).join('')}</ul>
          <details style="margin-top:6px"${sp.kind === 'rules' && sp.id === TLMStrategies.defaultId(settings) ? ' open' : ''}><summary style="cursor:pointer;font-size:12px;color:var(--text-muted)">Show flow diagram</summary><div style="padding-top:8px">${sp.kind === 'lifecycle' ? _tlmFlowSvg(p) : _strategyFlowSvg(sp, p)}</div></details>
        </div></details>`;
    }).join('') + '</div>';
  }

  async function _pageAlerts() {
    const settings = await db.getSettings();
    const p = TLMRunner.paramsFrom(settings);
    return `<div class="settings-page">
      <div class="st-top"><div class="settings-section-header" style="margin:0">Trade Management & Alerts</div>
        <button class="btn btn-primary btn-sm" onclick="settingsModule._openStrategyEditor('')">+ New strategy</button></div>
      <p class="st-note">Each position follows one strategy — pick it on the Watchlist item or change it on the position. Open a strategy to see its rules and the alerts it raises. Real trades alert you (Telegram + dashboard); paper trades execute automatically. The hard stop always applies.</p>
      <div style="display:flex;align-items:center;gap:10px;margin-bottom:14px;font-size:13px"><span style="color:var(--text-muted)" title="Same setting as Settings → Trading Defaults">Default strategy (also in Trading Defaults)</span>
        <select class="form-select" id="st-default" style="width:auto" onchange="settingsModule._saveDefaultStrategy()">${TLMStrategies.list(settings).map(x => `<option value="${x.id}"${x.id === TLMStrategies.defaultId(settings) ? ' selected' : ''}>${x.name.split(' — ')[0]}</option>`).join('')}</select></div>
      ${_strategyAccordion(settings, p)}

      <details class="st-sec"><summary>Market holidays</summary><div class="st-in">
        <p class="st-note" style="margin-bottom:8px">Comma-separated dates (DD-MM-YYYY). The engine does not run on these days.</p>
        <input class="form-input" type="text" id="al-holidays" value="${settings.marketHolidays || ''}" placeholder="e.g. 26-01-2026, 15-08-2026, 02-10-2026">
      </div></details>

      <details class="st-sec"><summary>Telegram</summary><div class="st-in">
      <details class="tg-guide" style="margin:0 0 14px;border:1px solid var(--border);border-radius:10px;background:var(--bg);padding:10px 14px;font-size:12.5px;line-height:1.6">
        <summary style="cursor:pointer;font-weight:600;color:var(--primary)">📖 Account setup — step-by-step guide (about 3 minutes)</summary>
        <ol style="margin:10px 0 4px 18px;padding:0">
          <li><strong>Install Telegram</strong> on your phone (or open web.telegram.org) and sign in.</li>
          <li><strong>Create your bot:</strong> search for <strong>@BotFather</strong> (blue tick), open it and send <code>/newbot</code>.</li>
          <li>Send a <strong>display name</strong> (e.g. <em>My Trade Alerts</em>), then a <strong>username</strong> ending in <code>bot</code> (e.g. <em>rajsekhar_trade_alerts_bot</em>).</li>
          <li>BotFather replies with a <strong>token</strong> like <code>123456789:AAH…</code>. Keep it private — anyone with it can send messages as your bot. Store it on the server, not in the app: in PowerShell, in the project folder, run <code>npx supabase secrets set TELEGRAM_BOT_TOKEN=&lt;token&gt;</code>. The status line below turns green once the server has it.</li>
          <li><strong>Start the bot:</strong> tap the link BotFather gives (t.me/&lt;your_bot&gt;) and press <strong>Start</strong>. Telegram will not deliver alerts until you do this.</li>
          <li><strong>Get your Chat ID:</strong> search for <strong>@userinfobot</strong>, press Start, and copy the number it shows as <em>Id</em>. Paste it into <strong>Telegram Chat ID</strong> below.</li>
          <li>Click <strong>📨 Send test message</strong> (it saves the Chat ID first). You should receive a test message from the server within a few seconds.</li>
          <li>From now on, real-trade alerts (entries, targets, partial exits, stop-loss breaches and the 09:00 stop-loss brief) arrive on Telegram. Paper-trade alerts stay on the Alert Dashboard only.</li>
        </ol>
        <div style="margin-top:8px;color:var(--text-muted)">
          <strong>Troubleshooting:</strong> “Unauthorized” = wrong or revoked token (create a new one with <code>/token</code> in BotFather) ·
          “chat not found” = you have not pressed Start in the bot chat, or the Chat ID is wrong ·
          “TELEGRAM_BOT_TOKEN secret is not set” = run the <code>supabase secrets set</code> command above ·
          the server runner sends alerts every minute 09:00–15:31 IST on trading days, whether or not the app is open.
        </div>
      </details>
      <div class="settings-grid">
        <div class="form-group">
          <label class="form-label">Telegram Bot Token</label>
          <div class="form-input" id="al-telegram-token-status" style="opacity:0.8">Checking the server…</div>
          <div style="font-size:11px;color:var(--text-muted);margin-top:4px;">Held only as the server secret <code>TELEGRAM_BOT_TOKEN</code> — never stored in the app or database.</div>
        </div>
        <div class="form-group">
          <label class="form-label">Telegram Chat ID</label>
          <input type="text" class="form-input" id="al-telegram-chat" value="${settings?.telegramChatId || ''}" placeholder="e.g. 123456789">
          <div style="font-size:11px;color:var(--text-muted);margin-top:4px;">Get this from @userinfobot or similar.</div>
        </div>
      </div>
      <div style="display:flex;align-items:center;gap:12px;margin-top:4px;">
        <button class="btn btn-secondary btn-sm" id="al-telegram-test" onclick="settingsModule._testTelegram()">📨 Send test message</button>
        <span id="al-telegram-result" style="font-size:12px;color:var(--text-muted)">Saves the Chat ID, then the server sends a test message.</span>
      </div>
      <div style="margin-top:14px;padding-top:10px;border-top:1px solid var(--border)">
        <label style="display:flex;gap:8px;align-items:flex-start;font-size:13px"><input type="checkbox" id="al-tg-approve" ${settings?.execution?.telegramApprovals ? 'checked' : ''} style="margin-top:3px">
          <span><strong>Approve from Telegram</strong> — in Confirm mode (and for buys in Auto-Sell), each proposal arrives with <em>Approve</em> / <em>Reject</em> buttons; the outcome follows as a second message. A tap counts exactly like the journal button; the gateway still re-checks everything. Keep a passcode on Telegram.</span></label>
        <div style="display:flex;align-items:center;gap:12px;margin-top:8px">
          <button class="btn btn-secondary btn-sm" id="al-tg-connect" onclick="settingsModule._connectTelegramButtons()">🔗 Connect the buttons (once)</button>
          <button class="btn btn-secondary btn-sm" onclick="settingsModule._testTelegramApproval()">🧪 Send test approval</button>
          <span id="al-tg-connect-result" style="font-size:12px;color:var(--text-muted)">Needs migration 015 and the tg-webhook function deployed.</span>
        </div>
      </div>
      </div></details>

      ${_saveBtn('saveAlerts')}
    </div>`;
  }

  async function _saveAlerts() {
    const settings = await db.getSettings();
    delete settings.alerts;   // v2 alert toggles are replaced by the rule set
    settings.marketHolidays = document.getElementById('al-holidays')?.value || '';
    delete settings.telegramBotToken;   // the bot token lives only in the server secret TELEGRAM_BOT_TOKEN
    settings.telegramChatId = (document.getElementById('al-telegram-chat')?.value || '').trim();
    const tgApprove = document.getElementById('al-tg-approve');
    if (tgApprove) settings.execution = { ...(settings.execution || {}), telegramApprovals: !!tgApprove.checked };
    await db.saveSettings(settings);
    _hasUnsaved = false;
    app.toast('Holidays and Telegram settings saved', 'success');
  }

  /** Dialog: target levels (on/off, R, trail %) and engine timings. Saves settings.tlmParams. */
  // ── PAGE: Trade Management Strategies ──────────────────────────────────────



  async function _saveDefaultStrategy() {
    const settings = await db.getSettings();
    settings.defaultStrategy = document.getElementById('st-default').value;
    await db.saveSettings(settings);
    app.toast('Default strategy saved', 'success');
    await _showPage('alerts');
  }

  /** Editor for a rules strategy. id = edit this one; baseId = start a new one from a copy of that strategy. */
  async function _openStrategyEditor(id, baseId) {
    const settings = await db.getSettings();
    const src = TLMStrategies.find(id || baseId || 'B', settings);
    const sp = TLMStrategies.normalise(src);
    const isNew = !id;
    const name = isNew ? (baseId ? sp.name + ' (copy)' : 'My strategy') : sp.name;
    const num = (key, v, step, w) => `<input class="form-input" type="number" step="${step}" id="st-${key}" value="${v}" style="width:${w || 80}px;display:inline-block">`;
    const chk = (key, on) => `<label class="toggle-switch"><input type="checkbox" id="st-${key}" ${on ? 'checked' : ''}><span class="toggle-slider"></span></label>`;
    const content = `<div class="form-group"><label class="form-label">Name</label><input class="form-input" id="st-name" value="${name.replace(/"/g, '&quot;')}"></div>
      <table class="data-table" style="font-size:13px"><tbody>
        <tr><td style="width:60px"></td><td><strong>Entry size</strong><div style="font-size:11px;color:var(--text-muted)">Share of the planned full size bought at entry</div></td><td>${num('entryPct', sp.entryPct, 5)} %</td></tr>
        <tr><td>${chk('add-on', sp.add.on)}</td><td><strong>Add</strong><div style="font-size:11px;color:var(--text-muted)">Buy more when price holds above R</div></td>
          <td>at ${num('add-r', sp.add.atR, 0.25, 64)} R · ${num('add-pct', sp.add.pct, 10, 64)} % of first qty · stop to initial + ${num('add-stop', sp.add.stopToR, 0.25, 64)} R</td></tr>
        <tr><td>${chk('cost-on', sp.stopToCost.on)}</td><td><strong>Stop to cost</strong><div style="font-size:11px;color:var(--text-muted)">Move the hard stop to your average cost</div></td>
          <td>at ${num('cost-r', sp.stopToCost.atR, 0.25, 64)} R
            <label style="display:block;margin-top:4px;font-size:12px"><input type="checkbox" id="st-prot-on" ${sp.stopToCost.trail ? 'checked' : ''}> then a protective trail = max(cost, EMA ${num('prot-ema', sp.stopToCost.emaPeriod, 1, 56)} − ${num('prot-pct', sp.stopToCost.emaPct, 0.5, 56)} %), sell everything after ${num('prot-hold', sp.stopToCost.holdMin, 1, 56)} min below it</label></td></tr>
        <tr><td>${chk('par-on', sp.partial.on)}</td><td><strong>Partial profit</strong><div style="font-size:11px;color:var(--text-muted)">Book part of the open quantity</div></td>
          <td>at ${num('par-r', sp.partial.atR, 0.25, 64)} R · ${num('par-pct', sp.partial.pct, 5, 64)} % ·
            <select class="form-select" id="st-par-mode" style="width:auto;display:inline-block"><option value="trail"${sp.partial.mode === 'trail' ? ' selected' : ''}>trail it with its own stop</option><option value="sell"${sp.partial.mode === 'sell' ? ' selected' : ''}>sell at once</option></select>
            <div style="font-size:12px;margin-top:4px">Trailed: sell after ${num('par-hold', sp.partial.holdMin, 1, 56)} min below its stop · large candle &gt; ${num('par-atr', sp.partial.largeAtr, 0.5, 56)} × ATR → low + ${num('par-frac', sp.partial.largeFrac, 0.05, 60)} × range</div>
            <div style="font-size:12px;margin-top:4px">Sold at once: then stop
            <select class="form-select" id="st-par-stop" style="width:auto;display:inline-block"><option value="cost"${sp.partial.stopAfter === 'cost' ? ' selected' : ''}>to cost</option><option value="none"${sp.partial.stopAfter === 'none' ? ' selected' : ''}>unchanged</option></select></div></td></tr>
        <tr><td></td><td><strong>Trail (close rule)</strong><div style="font-size:11px;color:var(--text-muted)">Decided once a day at <input class="form-input" type="time" id="st-close" value="${sp.closeMinute ? String(Math.floor(sp.closeMinute / 60)).padStart(2, '0') + ':' + String(sp.closeMinute % 60).padStart(2, '0') : ''}" min="15:00" max="15:28" style="width:100px;display:inline-block"> with that price as the close (empty = next morning on the real close)</div></td>
          <td><select class="form-select" id="st-trail-type" style="width:auto;display:inline-block"><option value="ema"${sp.trail.type === 'ema' ? ' selected' : ''}>Below EMA</option><option value="pct"${sp.trail.type === 'pct' ? ' selected' : ''}>% below highest close</option><option value="none"${sp.trail.type === 'none' ? ' selected' : ''}>No trail</option></select>
            EMA ${num('trail-period', sp.trail.period, 1, 60)} · or ${num('trail-pct', sp.trail.pct, 1, 60)} %
            <label style="display:block;margin-top:4px;font-size:12px"><input type="checkbox" id="st-trail-confirm" ${sp.trail.confirm ? 'checked' : ''}> Two levels: close &lt; EMA − ${num('trail-deep', sp.trail.deepPct, 0.5, 56)} % sells; a close between that and the EMA sets a warning low, a later close below it sells</label>
            <div style="font-size:12px;margin-top:4px">Single level instead: close &lt; EMA − ${num('trail-buf', sp.trail.bufferPct, 0.5, 56)} %</div>
            <label style="display:block;margin-top:4px;font-size:12px"><input type="checkbox" id="st-trail-after" ${sp.trail.afterPartial ? 'checked' : ''}> only from the partial-profit level</label></td></tr>
        <tr><td>${chk('time-on', sp.timeExit.on)}</td><td><strong>Time exit</strong><div style="font-size:11px;color:var(--text-muted)">Exit all if the trade is going nowhere</div></td>
          <td>if +${num('time-r', sp.timeExit.minR, 0.25, 64)} R is not reached within ${num('time-days', sp.timeExit.days, 1, 64)} trading days</td></tr>
      </tbody></table>
      <div style="font-size:11.5px;color:var(--text-muted);margin-top:8px">The hard stop always applies. Add and partial levels use R = entry − initial stop. Changes apply to trades opened or switched after saving.</div>
      <div id="st-error" style="color:#dc2626;font-size:12px;min-height:16px;margin:6px 0"></div>`;
    app.openModal(isNew ? '+ New strategy' : `Edit — ${sp.name}`, content, [
      { id: 'st-cancel', label: 'Cancel', class: 'btn-secondary', onClick: app.closeModal },
      { id: 'st-save', label: 'Save', class: 'btn-primary', onClick: async () => {
        const g = k => document.getElementById('st-' + k), n = k => parseFloat(g(k).value);
        const spec = TLMStrategies.normalise({
          id: id || ('c_' + Date.now().toString(36)), name: g('name').value, entryPct: n('entryPct'),
          add: { on: g('add-on').checked, atR: n('add-r'), pct: n('add-pct'), stopToR: n('add-stop') },
          stopToCost: { on: g('cost-on').checked, atR: n('cost-r'), trail: g('prot-on').checked, emaPeriod: n('prot-ema'), emaPct: n('prot-pct'), holdMin: n('prot-hold') },
          closeMinute: (v => v ? Number(v.slice(0, 2)) * 60 + Number(v.slice(3, 5)) : 0)(g('close').value),
          partial: { on: g('par-on').checked, atR: n('par-r'), pct: n('par-pct'), mode: g('par-mode').value, stopAfter: g('par-stop').value,
            holdMin: n('par-hold'), largeAtr: n('par-atr'), largeFrac: n('par-frac') },
          trail: { type: g('trail-type').value, period: n('trail-period'), confirm: g('trail-confirm').checked, deepPct: n('trail-deep'), bufferPct: n('trail-buf'), pct: n('trail-pct'), afterPartial: g('trail-after').checked },
          timeExit: { on: g('time-on').checked, days: n('time-days'), minR: n('time-r') },
        });
        const err = TLMStrategies.validate(spec);
        if (err) { g('error').textContent = err; return; }
        const st = await db.getSettings();
        const keep = (st.strategies || []).filter(x => x && x.id !== spec.id);
        st.strategies = [...keep, { ...spec, builtin: undefined }];
        await db.saveSettings(st);
        app.closeModal();
        app.toast('Strategy saved', 'success');
        await _showPage('alerts');
      } }
    ]);
  }

  async function _deleteStrategy(id) {
    const st = await db.getSettings();
    const sp = TLMStrategies.find(id, st);
    if (!sp || !confirm(id === 'B' ? 'Reset Strategy B to its default rules?' : `Delete "${sp.name}"? Open trades keep following the rules they were opened with.`)) return;
    st.strategies = (st.strategies || []).filter(x => x && x.id !== id);
    if (st.defaultStrategy === id && id !== 'B') delete st.defaultStrategy;
    await db.saveSettings(st);
    await _showPage('alerts');
  }

  async function _openLifecycleSettings(useDefaults = false) {
    const settings = await db.getSettings();
    const p = useDefaults ? { ...TLMRules.DEFAULT_PARAMS } : TLMRunner.paramsFrom(settings);
    const t = TLMRules.targetPlan(p);
    const row = (key, n, name, action, pctKey) => `<tr>
        <td><label class="toggle-switch"><input type="checkbox" id="lc-on-${key}" ${t[key].on ? 'checked' : ''}><span class="toggle-slider"></span></label></td>
        <td><strong>Target ${n}</strong><div style="font-size:11px;color:var(--text-muted)">${name}</div></td>
        <td><input class="form-input" type="number" step="0.25" min="0.25" id="lc-r-${key}" value="${t[key].r}" style="width:80px"></td>
        <td style="font-size:12px">${action}${pctKey ? ` <input class="form-input" type="number" step="5" min="1" max="100" id="lc-pct-${key}" value="${t[key].pct}" style="width:64px;display:inline-block"> % of open qty` : ''}</td>
      </tr>`;
    const content = `
      <div style="font-size:12px;color:var(--text-muted);margin-bottom:10px">Targets are R multiples of the first entry's risk and must increase from target 1 to 4. Changes apply to <strong>new</strong> trades; open trades keep the levels they started with.</div>
      <table class="data-table" style="font-size:13px">
        <thead><tr><th>On</th><th>Target</th><th>At (R)</th><th>Action</th></tr></thead>
        <tbody>
          ${row('T1', 1, 'Add', 'Buy the same qty again; raise stop')}
          ${row('T2', 2, 'Lock', 'Stop = max(avg entry, EMA20 − buffer)')}
          ${row('T5', 3, 'First trail', 'Trail', 'T5')}
          ${row('T10', 4, 'Second trail', 'Drop earlier trail; trail', 'T10')}
        </tbody>
      </table>
      <div style="font-size:11.5px;color:var(--text-muted);margin-top:6px">A target switched off still moves the stage forward when price reaches it, but takes no action. If you turn <strong>Target 1</strong> off, there is no second buy — consider setting <em>First entry</em> to 100% under Timings and thresholds. The hard stop starts trailing EMA20 once price reaches Target 2's level, even if Target 2 is off.</div>
      <div id="lc-error" style="color:#dc2626;font-size:12px;min-height:16px;margin:6px 0"></div>
      <details style="margin-top:4px"><summary style="cursor:pointer;font-weight:600;font-size:13px">Timings and thresholds</summary>
        <div class="settings-grid" style="margin-top:10px">
          ${TLM_PARAM_FIELDS.map(f => `<div class="form-group"><label class="form-label">${f.label} (${f.unit})</label>
            <input class="form-input" type="number" step="any" id="tlm-${f.key}" value="${p[f.key]}"></div>`).join('')}
        </div>
      </details>`;
    app.openModal('⚙ Lifecycle settings', content, [
      { id: 'lc-defaults', label: 'Reset to defaults', class: 'btn-secondary', onClick: () => _openLifecycleSettings(true) },
      { id: 'lc-cancel', label: 'Cancel', class: 'btn-secondary', onClick: app.closeModal },
      { id: 'lc-save', label: 'Save', class: 'btn-primary', onClick: async () => {
        const next = {};
        ['T1', 'T2', 'T5', 'T10'].forEach(k => {
          const suffix = k.slice(1) + 'R';
          next['target' + suffix] = parseFloat(document.getElementById(`lc-r-${k}`).value);
          next['enable' + suffix] = document.getElementById(`lc-on-${k}`).checked;
        });
        next.tranche5Pct = parseFloat(document.getElementById('lc-pct-T5').value);
        next.tranche10Pct = parseFloat(document.getElementById('lc-pct-T10').value);
        for (const f of TLM_PARAM_FIELDS) {
          const v = parseFloat(document.getElementById(`tlm-${f.key}`).value);
          if (!(v >= 0)) { document.getElementById('lc-error').textContent = `${f.label}: enter a number.`; return; }
          next[f.key] = v;
        }
        const err = TLMRules.validateTargets(next);
        if (err) { document.getElementById('lc-error').textContent = err; return; }
        const overrides = {};
        Object.entries(next).forEach(([k, v]) => { if (v !== TLMRules.DEFAULT_PARAMS[k]) overrides[k] = v; });
        const s = await db.getSettings();
        s.tlmParams = overrides;
        await db.saveSettings(s);
        app.closeModal();
        app.toast('Lifecycle settings saved — they apply to new trades', 'success');
        if (_activePage === 'alerts') await _showPage('alerts');
      }},
    ]);
  }

  /** POST an action to the backend rule runner (auth.js attaches the signed-in user's token). */
  async function _runnerApi(action) {
    const r = await fetch(`${APP_CONFIG.SUPABASE_URL}/functions/v1/tlm-runner`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action }),
    });
    const data = await r.json().catch(() => ({}));
    return { ok: r.ok, status: r.status, data };
  }

  /** Show whether the server holds the Telegram bot token. */
  async function _showTelegramStatus() {
    const el = document.getElementById('al-telegram-token-status');
    if (!el) return;
    try {
      const { ok, status, data } = await _runnerApi('status');
      if (!ok) { el.textContent = status === 404 ? '⚠ Server runner not deployed yet' : `⚠ Server runner error (${status})`; el.style.color = '#d97706'; return; }
      el.textContent = data.telegramConfigured ? '✅ Set on the server' : '⚠ Not set — run: npx supabase secrets set TELEGRAM_BOT_TOKEN=<token>';
      el.style.color = data.telegramConfigured ? '#059669' : '#d97706';
      if (data.telegramConfigured) _showTelegramButtonsStatus();
    } catch (e) {
      el.textContent = '⚠ Could not reach the server runner'; el.style.color = '#d97706';
    }
  }

  /** Send a harmless Approve / Reject message (no order behind it) to prove the round trip. */
  async function _testTelegramApproval() {
    const out = document.getElementById('al-tg-connect-result');
    const show = (m, ok) => { if (out) { out.textContent = m; out.style.color = ok ? '#059669' : '#dc2626'; } };
    show('Sending a test approval…', true);
    try {
      const { ok, status, data } = await _runnerApi('telegram-test-approval');
      if (ok && data.ok) show('✅ Sent. Tap Approve or Reject in Telegram — the message should change within a few seconds.', true);
      else show('❌ ' + (data.error || `Server runner error ${status} — deploy the functions first.`), false);
    } catch (e) { show('❌ ' + e.message, false); }
  }

  /** Ask Telegram (through the server) whether the Approve / Reject buttons are connected. */
  async function _showTelegramButtonsStatus() {
    const out = document.getElementById('al-tg-connect-result');
    if (!out) return;
    try {
      const { ok, data } = await _runnerApi('telegram-webhook-info');
      if (!ok) { out.textContent = '⚠ Could not check — deploy the functions (npm run deploy:functions).'; out.style.color = '#d97706'; return; }
      if (data.connected) {
        out.textContent = '✅ Buttons connected' + (data.lastError ? ` — last Telegram error: ${data.lastError} (${new Date(data.lastErrorAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', hour12: false })})` : '');
        out.style.color = data.lastError ? '#d97706' : '#059669';
      } else {
        out.textContent = data.error || (data.otherUrl ? '⚠ The bot points somewhere else — click Connect.' : '⚠ Not connected yet — click Connect.');
        out.style.color = '#d97706';
      }
    } catch (_) { out.textContent = '⚠ Could not reach the server runner.'; out.style.color = '#d97706'; }
  }

  /** Save the chat ID, then ask the server runner to send a test message. */
  async function _connectTelegramButtons() {
    const out = document.getElementById('al-tg-connect-result');
    const show = (m, ok) => { if (out) { out.textContent = m; out.style.color = ok ? '#059669' : '#dc2626'; } };
    show('Connecting…', true);
    try {
      const { ok, status, data } = await _runnerApi('telegram-webhook');
      if (ok && data.ok) { show('✅ Connected. Tick "Approve from Telegram" and Save.', true); setTimeout(_showTelegramButtonsStatus, 1500); }
      else show('❌ ' + (data.error || `Server runner error ${status} — deploy the functions first (npm run deploy:functions).`), false);
    } catch (e) { show('❌ ' + e.message, false); }
  }

  async function _testTelegram() {
    const chatId = document.getElementById('al-telegram-chat')?.value.trim();
    const out    = document.getElementById('al-telegram-result');
    const btn    = document.getElementById('al-telegram-test');
    const show = (msg, ok) => { if (out) { out.textContent = msg; out.style.color = ok ? '#059669' : '#dc2626'; } };
    if (!chatId) { show('Enter your Telegram Chat ID first.', false); return; }
    if (btn) btn.disabled = true;
    show('Saving the Chat ID and sending…', true);
    try {
      const settings = await db.getSettings();
      if (settings.telegramChatId !== chatId || settings.telegramBotToken) {
        settings.telegramChatId = chatId;
        delete settings.telegramBotToken;
        await db.saveSettings(settings);
      }
      const { ok, status, data } = await _runnerApi('test-telegram');
      if (ok && data.ok) show('✅ Sent by the server — check Telegram.', true);
      else show('❌ ' + (data.error || (status === 404 ? 'Server runner not deployed yet.' : `Server runner error ${status}`)), false);
    } catch (e) {
      show('❌ Could not reach the server runner: ' + e.message, false);
    } finally {
      if (btn) btn.disabled = false;
    }
  }

  // ── PAGE: Data Management ──────────────────────────────────────────────────
  // ── Price Data: stored, date-checked daily candles (Phase B) ──────────────────────────────────
  async function _feedSymbols() {
    const [real, paper, wl] = await Promise.all([db.getOpenTrades(), db.getOpenPaperTrades ? db.getOpenPaperTrades() : [], db.getWatchlist ? db.getWatchlist() : []]);
    const seen = new Set(), out = [];
    for (const x of [...real, ...paper, ...(wl || []).filter(w => w.status === 'monitoring')]) if (!seen.has(x.symbol)) { seen.add(x.symbol); out.push({ symbol: x.symbol, exchange: x.exchange || 'NSE' }); }
    return out;
  }
  async function _pageFeed() {
    const s = await db.getSettings();
    const on = !!s.candleStore?.on;
    return `<div class="settings-section">
      <div class="settings-section-header">Price Data — stored daily candles</div>
      <p style="font-size:13px;color:var(--text-muted);margin:0 0 12px">The 09:00 day start uses the stored candle of the <strong>previous trading day</strong>, checked by date and price.
        A missing day is rebuilt from its 1-minute candles; if that fails the symbol is marked <strong>STALE</strong>: stops and trails stay at the last good levels,
        daily-close exits and adds are held, and Telegram says which candle is missing. Candles are saved at 15:35 (from 1-minute data) and made final from 16:10 (Yahoo, cross-checked at ${TLMCandles.XCHECK_PCT}%).</p>
      <div class="toggle-wrap">
        <div class="toggle-wrap-label">
          <span class="toggle-wrap-title">Use stored daily candles</span>
          <span class="toggle-wrap-hint">Off = the engine reads Yahoo's daily series directly (with the zero-volume fix). Turn on after "Fill history now" and a day of checks.</span>
        </div>
        <label class="toggle-switch">
          <input type="checkbox" id="s-candlestore" ${on ? 'checked' : ''} onchange="settingsModule._saveFeed(this.checked)">
          <span class="toggle-slider"></span>
        </label>
      </div>
      <div style="display:flex;gap:8px;margin:14px 0">
        <button class="btn btn-secondary btn-sm" onclick="settingsModule._feedBackfill()">⬇ Fill history now</button>
        <button class="btn btn-primary btn-sm" onclick="settingsModule._feedCheck()">✓ Check now</button>
        <span id="feed-msg" style="font-size:12px;color:var(--text-muted);align-self:center"></span>
      </div>
      <div id="feed-table"><div class="no-data" style="padding:12px 0">Press <strong>Check now</strong> to see the candle each open symbol will use tomorrow morning.</div></div>
    </div>`;
  }
  async function _saveFeed(on) {
    const s = await db.getSettings();
    s.candleStore = { ...(s.candleStore || {}), on: !!on };
    await db.saveSettings(s);
    TLMMarketData.configure({ settings: s });
    app.toast(on ? 'Stored daily candles on — the next day start uses them' : 'Stored daily candles off — the engine reads Yahoo directly', 'success');
  }
  async function _feedBackfill() {
    const msg = document.getElementById('feed-msg');
    const s = await db.getSettings(); TLMMarketData.configure({ settings: s });
    const today = TLMIndicators.istDate(Date.now()), syms = await _feedSymbols();
    let n = 0;
    for (const x of syms) {
      if (msg) msg.textContent = `Filling ${x.symbol}…`;
      const r = await TLMCandles.backfill(x.symbol, x.exchange, s, today).catch(e => ({ failed: e.message }));
      if (r.skipped) { if (msg) msg.textContent = 'Run migration 017 in Supabase first.'; return; }
      n += r.saved || 0;
    }
    if (msg) msg.textContent = `Saved ${n} candles for ${syms.length} symbols.`;
    await _feedCheck();
  }
  async function _feedCheck() {
    const box = document.getElementById('feed-table'), msg = document.getElementById('feed-msg');
    if (!box) return;
    const s = await db.getSettings(); TLMMarketData.configure({ settings: s });
    const syms = await _feedSymbols();
    if (!syms.length) { box.innerHTML = '<div class="no-data">No open positions, paper trades or monitored watchlist items.</div>'; return; }
    if (msg) msg.textContent = 'Checking…';
    const rows = [];
    for (const x of syms) {
      const r = await TLMCandles.daily(x.symbol, x.exchange, s).catch(e => ({ error: e.message }));
      rows.push({ ...x, r });
    }
    if (rows.some(x => x.r === null)) { box.innerHTML = '<div class="alert-banner danger">The daily_candles table is missing — run migration 017 in Supabase.</div>'; if (msg) msg.textContent = ''; return; }
    box.innerHTML = `<table class="data-table" style="font-size:12.5px"><thead><tr><th>Symbol</th><th>Needs</th><th>Stored candle</th><th>Close / Low</th><th>Status</th><th>Source</th><th>Cross-check</th><th>Gate</th></tr></thead><tbody>${rows.map(({ symbol, r }) => {
      if (r.error) return `<tr><td><strong>${symbol}</strong></td><td colspan="7" class="text-danger">${r.error}</td></tr>`;
      const st = r.status, row = st.row;
      return `<tr><td><strong>${symbol}</strong></td><td>${st.prevDate}</td><td>${row ? row.date : '—'}</td><td class="font-mono">${row ? `₹${calc.formatNumber(row.close)} / ₹${calc.formatNumber(row.low)}` : '—'}</td>
        <td>${row ? row.status : '—'}</td><td>${row ? row.source : '—'}</td><td>${row && row.xcheck != null ? row.xcheck + '%' : '—'}</td>
        <td>${st.ok ? '<span class="badge badge-success">OK</span>' : `<span class="badge badge-danger">STALE</span><div style="font-size:11px;color:var(--text-muted)">${st.reason}</div>`}</td></tr>`;
    }).join('')}</tbody></table>`;
    if (msg) msg.textContent = `Checked ${rows.length} symbols at ${new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}. Compare the close and low with TradingView's daily candle.`;
  }

  function _pageData() {
    return `<div class="settings-page">
      <div class="settings-section-header">Data Management</div>
      <div class="data-action-card">
        <div class="data-action-info"><div class="data-action-title">Create Backup</div><div class="data-action-desc">Export all data as JSON file</div></div>
        <button class="btn btn-primary btn-sm" onclick="settingsModule._exportData()">⬇ Export</button>
      </div>
      <div class="data-action-card">
        <div class="data-action-info"><div class="data-action-title">Restore Backup</div><div class="data-action-desc">Import previously exported JSON backup</div></div>
        <label class="btn btn-secondary btn-sm" style="cursor:pointer">📂 Import <input type="file" accept=".json" style="display:none" onchange="settingsModule._importData(this)"></label>
      </div>
      <div class="form-section-title">Export Formats</div>
      <div style="display:flex;gap:10px;flex-wrap:wrap">
        <button class="btn btn-primary btn-sm" onclick="settingsModule._exportData()">Export All (JSON)</button>
        <button class="btn btn-secondary btn-sm" disabled title="Coming in Phase 2">Export CSV <span class="badge badge-muted" style="font-size:9px">Phase 2</span></button>
        <button class="btn btn-secondary btn-sm" disabled title="Coming in Phase 3">Export Excel <span class="badge badge-muted" style="font-size:9px">Phase 3</span></button>
      </div>
    </div>`;
  }

  function _exportData() {
    const data = {};
    ['tj_trades','tj_playbooks','tj_capital','tj_settings','tj_markethealth'].forEach(k => { try { data[k] = JSON.parse(localStorage.getItem(k) || '[]'); } catch(e) {} });
    data._exportedAt = new Date().toISOString();
    data._appVersion = '1.0.0';
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = `TradeJournal_Backup_${new Date().toISOString().split('T')[0]}.json`; a.click();
    URL.revokeObjectURL(url);
    localStorage.setItem('tj_last_backup', new Date().toISOString());
    app.toast('Backup downloaded', 'success');
  }

  function _importData(input) {
    const file = input.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = e => {
      try {
        const data = JSON.parse(e.target.result);
        if (!confirm('This will REPLACE all current data. Proceed?')) return;
        Object.entries(data).forEach(([k, v]) => { if (k.startsWith('tj_')) localStorage.setItem(k, JSON.stringify(v)); });
        app.toast('Backup restored! Reloading...', 'success');
        setTimeout(() => location.reload(), 1500);
      } catch(err) { app.toast('Invalid backup file', 'error'); }
    };
    reader.readAsText(file);
  }

  // ── PAGE: Application ──────────────────────────────────────────────────────
  function _pageApp() {
    let lsSize = 0;
    try { for (let k in localStorage) { if (localStorage.hasOwnProperty(k)) lsSize += (localStorage.getItem(k) || '').length * 2; } } catch(e) {}
    const lastBackup = localStorage.getItem('tj_last_backup');
    const lsSizeKB = (lsSize / 1024).toFixed(1);
    return `<div class="settings-page">
      <div class="settings-section-header">Application Info</div>
      <div class="app-info-grid">
        <div class="app-info-item"><div class="app-info-label">App Version</div><div class="app-info-value">1.0.0</div></div>
        <div class="app-info-item"><div class="app-info-label">DB Version</div><div class="app-info-value">1</div></div>
        <div class="app-info-item"><div class="app-info-label">Build Date</div><div class="app-info-value">2026-06-30</div></div>
        <div class="app-info-item"><div class="app-info-label">Storage Used</div><div class="app-info-value">${lsSizeKB} KB</div></div>
        <div class="app-info-item"><div class="app-info-label">Last Backup</div><div class="app-info-value">${lastBackup ? new Date(lastBackup).toLocaleDateString('en-IN') : 'Never'}</div></div>
        <div class="app-info-item"><div class="app-info-label">Storage Type</div><div class="app-info-value">localStorage</div></div>
      </div>
      <div class="form-section-title">System Actions</div>
      <div style="display:flex;gap:10px;flex-wrap:wrap;margin-bottom:16px">
        <button class="btn btn-secondary btn-sm" onclick="settingsModule._checkUpdates()">Check for Updates</button>
        <button class="btn btn-secondary btn-sm" onclick="settingsModule._verifySystem()">Verify System</button>
      </div>
      <div id="app-system-result" style="margin-bottom:16px"></div>
      <div class="form-section-title" style="color:var(--danger)">Danger Zone</div>
      <div class="data-action-card" style="border-color:rgba(239,68,68,0.3)">
        <div class="data-action-info"><div class="data-action-title" style="color:var(--danger)">Reset Application</div><div class="data-action-desc">Permanently delete ALL data. This cannot be undone.</div></div>
        <button class="btn btn-danger btn-sm" onclick="settingsModule._resetApp()">Reset All Data</button>
      </div>
    </div>`;
  }

  function _checkUpdates() { app.toast('You are on the latest version (v1.0.0)', 'info'); }

  async function _verifySystem() {
    const el = document.getElementById('app-system-result');
    if (!el) return;
    const trades = await db.getTrades();
    const settings = await db.getSettings();
    const capital = await db.getCapital();
    const checks = [
      { name: 'localStorage available', pass: !!window.localStorage },
      { name: 'Chart.js loaded', pass: typeof Chart !== 'undefined' },
      { name: 'Trades data', pass: trades.length >= 0 },
      { name: 'Settings data', pass: !!settings },
      { name: 'Capital data', pass: capital.length >= 0 },
    ];
    el.innerHTML = `<table class="data-table"><thead><tr><th>Check</th><th>Status</th></tr></thead><tbody>
      ${checks.map(c => `<tr><td>${c.name}</td><td class="${c.pass ? 'text-success' : 'text-danger'}">${c.pass ? '✓ OK' : '✗ Failed'}</td></tr>`).join('')}
    </tbody></table>`;
  }

  function _resetApp() {
    const content = `
      <div>
        <div class="alert-banner" style="background:#fee2e2;border:1px solid #fca5a5;color:#dc2626;margin-bottom:14px;">
          ⚠️ This will permanently delete ALL your trades, positions, paper trades, watchlist, alert log, entry charts, capital entries and playbooks.
          Your settings and risk configuration will also be reset.
        </div>
        <div class="form-group">
          <label class="form-label">Type <strong>RESET</strong> to confirm</label>
          <input class="form-input" id="reset-confirm-input" placeholder="Type RESET here..." autocomplete="off">
        </div>
      </div>`;
    app.openModal('⚠️ Reset All Data', content, [
      { id: 'cancel', label: 'Cancel', class: 'btn-secondary', onClick: app.closeModal },
      { id: 'confirm-reset', label: '🗑 Delete Everything', class: 'btn-danger', onClick: async () => {
        const val = document.getElementById('reset-confirm-input')?.value?.trim();
        if (val !== 'RESET') {
          app.toast('Please type RESET exactly to confirm', 'error');
          return;
        }
        // Disable button to prevent double-click
        const btn = document.getElementById('confirm-reset');
        if (btn) { btn.disabled = true; btn.textContent = 'Deleting…'; }

        try {
          // Delete all Supabase data for this user (every table — see db.resetAllData)
          const failedTables = await db.resetAllData();
          if (failedTables.length > 0) {
            app.toast(`Reset partially failed for: ${failedTables.join(', ')}. Please try again.`, 'error');
            if (btn) { btn.disabled = false; btn.textContent = '🗑 Delete Everything'; }
            return;
          }
        } catch (e) {
          app.toast('Reset failed: ' + e.message, 'error');
          if (btn) { btn.disabled = false; btn.textContent = '🗑 Delete Everything'; }
          return;
        }

        app.closeModal();
        app.toast('All data deleted. Reloading fresh journal...', 'warning');
        setTimeout(() => location.reload(), 1500);
      }}
    ]);
  }

  // ── PAGE: Formula Manager ──────────────────────────────────────────────────
  function _pageFormulas() {
    const FORMULAS = [
      { name: 'Portfolio Heat', cat: 'Dashboard', expr: 'Σ (Open Risk ₹) / Account Equity × 100', desc: 'Total open risk across all positions as a percentage of total account equity.', example: '₹12,000 Risk / ₹400,000 Equity = 3%' },
      { name: 'Current Equity', cat: 'Capital', expr: 'Net Deposits + Realized P&L', desc: 'Total account value based on all deposits/withdrawals plus closed trade profits/losses.', example: 'Deposits ₹10L + P&L ₹1.2L = ₹11.2L' },
      { name: 'Current R (RPT)', cat: 'Capital', expr: 'IF Dynamic: Equity × RiskPct\nIF Fixed: fixedRiskAmount', desc: 'Risk Per Trade. The absolute rupee amount you are willing to lose on a single trade.', example: '₹10L × 1% = ₹10,000 RPT' },
      { name: 'Available Cash', cat: 'Capital', expr: 'Equity − Total Open Exposure', desc: 'Cash not currently deployed in any open position.', example: 'Equity ₹11L − Exposure ₹3L = ₹8L available' },
      { name: 'Win Rate', cat: 'Trades', expr: 'WinTrades / TotalTrades × 100', desc: 'Percentage of closed trades that were profitable (ProfitR > 0).', example: '18 wins / 30 trades = 60%' },
      { name: 'Expectancy', cat: 'Trades', expr: '(WinRate × AvgWinR) − (LossRate × AvgLossR)', desc: 'Expected R per trade on average. Must be positive for a profitable system.', example: '(60% × 2R) − (40% × 1R) = 0.8R/trade' },
      { name: 'Max Drawdown', cat: 'Analytics', expr: 'MIN(Cumulative R from peak)', desc: 'The largest peak-to-trough decline in cumulative realized P&L expressed in R.', example: 'Peak 20R → Trough 14R = MDD of -6R' },
      { name: 'Profit R', cat: 'Trades', expr: 'Realized P&L / True RPT', desc: 'Trade result expressed as a multiple of True RPT — the maximum capital committed through entries and pyramids. True RPT grows when a partial exit at a loss is followed by a pyramid (adding booked loss + new open risk), but is frozen on all exits.', example: 'P&L −₹8,006 / True RPT ₹6,275 = −1.28R' },
      { name: 'Avg Entry Price', cat: 'Positions', expr: 'Σ (price × qty) / Σ qty', desc: 'Weighted average price across all entries and pyramids for an open position.', example: '100 shares @₹100 + 50 shares @₹120 = ₹106.67 avg' },
      { name: 'Open Risk ₹', cat: 'Positions', expr: '(avgEntry − currentStop) × openQty', desc: 'Rupees at risk on the open position if the current stop is hit today. Positive = stop above entry (risk-free). Negative = loss if stopped out.', example: 'Stop ₹95, Avg Entry ₹100, 200 shares → −₹1,000 at risk' },
      { name: 'CAGR', cat: 'Analytics', expr: '(End/Start)^(1/years) − 1', desc: 'Compound Annual Growth Rate of your trading account.', example: '₹10L → ₹12.5L in 2 years = 11.8% CAGR' },
      { name: 'RPT (Position Sizing)', cat: 'Positions', expr: 'ABS(entryPrice − stopLoss) × qty', desc: 'Rupee risk at the point of entry. This is your 1R for this trade.', example: '(₹100 entry − ₹95 stop) × 200 qty = ₹1,000 RPT' },
      { name: 'True RPT', cat: 'Positions', expr: '1st Entry: openPositionRisk\nPyramid: max(earlier, bookedLoss + openRisk)\nSell: unchanged (frozen)', desc: 'Lifecycle R denominator. Set at first entry as plain position risk. Grows on each pyramid if (bookedLoss + new openRisk) exceeds the earlier value. Frozen on partial and final exits — exits are outcomes, not new capital commitments. Always ≥ RPT.', example: 'Entry RPT ₹3,739 → Partial exit loss ₹2,539 booked → Pyramid adds ₹3,737 new risk → True RPT = max(3739, 2539+3737) = ₹6,276' },
    ];
    return `<div class="settings-page">
      <div class="settings-section-header">Formula Manager</div>
      <div style="display:flex;gap:10px;margin-bottom:14px">
        <input class="form-input search-input" id="fm-search" placeholder="Search formulas..." style="width:220px" oninput="settingsModule._filterFormulas()">
        <select class="form-select" id="fm-cat" style="width:160px" onchange="settingsModule._filterFormulas()">
          <option value="">All Categories</option>
          <option>Dashboard</option><option>Positions</option><option>Trades</option><option>Analytics</option><option>Capital</option>
        </select>
      </div>
      <div id="fm-list">${_renderFormulas(FORMULAS)}</div>
    </div>`;
  }

  function _renderFormulas(fmls) {
    return fmls.map(f => `<div class="formula-item" data-name="${f.name.toLowerCase()}" data-cat="${f.cat}">
      <div style="display:flex;justify-content:space-between;align-items:flex-start">
        <div class="formula-name">${f.name}</div>
        <span class="formula-tag">${f.cat}</span>
      </div>
      <div class="formula-expr">${f.expr}</div>
      <div class="formula-desc">${f.desc}</div>
      <div style="font-size:11px;color:var(--text-muted);margin-top:6px">Example: ${f.example}</div>
    </div>`).join('');
  }

  function _filterFormulas() {
    const search = document.getElementById('fm-search')?.value.toLowerCase() || '';
    const cat = document.getElementById('fm-cat')?.value || '';
    document.querySelectorAll('#fm-list .formula-item').forEach(el => {
      const match = (!search || el.dataset.name.includes(search)) && (!cat || el.dataset.cat === cat);
      el.style.display = match ? '' : 'none';
    });
  }

  // ── PAGE: Auto Trade – Broker Link ───────────────────
  // Shows what the Order Gateway reports. No broker secret is ever entered or shown here:
  // API key, API secret, static IP and the daily Kite login live on the gateway's own page.
  const _DRIFT_TEXT = {
    QTY_MISMATCH: 'Journal and broker quantities differ',
    JOURNAL_ONLY: 'Open in journal, not held at broker',
    BROKER_ONLY: 'Held at broker, not in journal',
    NO_STOP_GTT: 'No stop GTT at broker',
    GTT_QTY_MISMATCH: 'Stop GTT quantity differs from position',
    GTT_TRIGGER_MISMATCH: 'Stop GTT trigger differs from journal stop',
    ORPHAN_GTT: 'Sell GTT without an open position',
  };
  const _escX = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  async function _pageExecution() {
    const settings = await db.getSettings();
    const ex = settings.execution || {};
    const [st, drift, allIntents, prot, audit] = await Promise.all([db.getExecState(), db.getOpenDrift(), db.getOrderIntents({ limit: 500 }), db.getBrokerSnapshot('protection'),
      db.getOrderAudit({ since: new Date(Date.now() - 7 * 86400000).toISOString(), limit: 150 }).catch(() => [])]);
    const intents = allIntents.filter(i => i.action !== 'TEST_APPROVAL');   // Telegram button tests are not orders
    const xp = { ...(globalThis.TLMOrders ? TLMOrders.EXEC_DEFAULTS : {}), ...ex };
    const fmt = t => t ? new Date(t).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', hour12: false, day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : '—';
    const ageSec = st?.heartbeat_at ? (Date.now() - new Date(st.heartbeat_at).getTime()) / 1000 : Infinity;
    const online = ageSec < 180;
    const tokenOk = online && st?.broker_connected && st?.token_valid_until && new Date(st.token_valid_until) > new Date();
    const ipText = { match: 'Matches', mismatch: 'Does not match', not_configured: 'Not set yet', lookup_failed: 'Could not check', not_checked: 'Not checked yet', expected_ip_invalid: 'Invalid' }[st?.ip_status] || '—';
    const col = ok => ok === true ? 'var(--success, #22c55e)' : ok === false ? 'var(--danger, #ef4444)' : 'var(--warning, #f59e0b)';
    const tile = (label, value, ok) => `<div class="app-info-item"><div class="app-info-label">${label}</div><div class="app-info-value" style="color:${col(ok)}">${_escX(value)}</div></div>`;
    const others = drift.filter(d => d.kind !== 'NO_STOP_GTT');   // "no stop GTT" is already shown, per position, in the table above it
    const high = others.filter(d => d.severity === 'high').length;
    const modeText = { confirm: 'Confirm — only orders you approve', shadow: 'Shadow — logged, not sent', auto_sell: 'Auto-Sell — sells and stops automatic, buys by you', auto_full: 'Full Auto — buys, sells and stops automatic' }[xp.mode] || 'Alert only';
    // Track record: orders of each kind that YOU approved and that completed. The database enforces the same rule before any automatic approval.
    const minDone = Math.max(1, Number(xp.autoMinDone) || 3);
    const proven = cls => intents.filter(i => i.mode === 'confirm' && i.status === 'done' && i.decided_at && i.decided_by !== 'auto'
      && (cls === 'sell' ? ['STOP_ENSURE', 'EXIT_PARTIAL', 'EXIT_ALL'].includes(i.action) && (i.action === 'STOP_ENSURE' ? !!(i.result && i.result.verb) : Number(i.filled ?? (i.result && i.result.filled)) > 0)
        : ['ENTRY', 'ADD'].includes(i.action) && Number(i.filled ?? (i.result && i.result.filled)) > 0)).length;
    const provenSell = proven('sell'), provenBuy = proven('buy');
    window._exTrack = { sell: provenSell, buy: provenBuy, min: minDone };
    const unprotected = Array.isArray(prot?.data) ? prot.data.filter(x => x.state !== 'PROTECTED').length : 0;
    const section = (title, inner) => '<div class="form-section-title" style="margin-top:22px">' + title + '</div>' + inner;
    const fold = (title, inner, open) => '<details style="margin-top:22px"' + (open ? ' open' : '') + '><summary style="cursor:pointer;font-weight:600;padding:6px 0">' + title + '</summary><div style="margin-top:10px">' + inner + '</div></details>';

    const tiles = !st
      ? '<div class="no-data" style="margin-bottom:16px">The Order Gateway has not reported yet. Start it on your home machine and link the journal account on its page (Getting Started → Part F).</div>'
      : '<div class="app-info-grid">'
        + tile('Gateway', online ? 'Online' : 'Offline since ' + fmt(st.heartbeat_at), online)
        + tile('Kite login', tokenOk ? 'Valid until ' + fmt(st.token_valid_until) : 'Login required', tokenOk ? true : null)
        + tile('Last broker sync', fmt(st.last_sync_at), online && st.last_sync_at ? true : null)
        + tile('Orders', modeText, ['confirm', 'auto_sell', 'auto_full'].includes(xp.mode) ? true : null)
        + '</div>'
        + '<div style="display:flex;gap:12px;align-items:center;flex-wrap:wrap;margin-top:12px">'
        + '<button class="btn btn-secondary btn-sm" id="exSyncBtn" onclick="settingsModule._requestBrokerSync()"' + (online ? '' : ' disabled title="The gateway is offline"') + '>⟳ Sync with broker now</button>'
        + '<span id="exSyncMsg" style="font-size:12.5px;color:var(--text-muted)">Reads holdings, orders and GTTs from Zerodha through the gateway. Nothing is sent to Zerodha.</span></div>'
        + (st.ip_status !== 'match' && online
          ? '<p style="margin:10px 0 0;font-size:13px;color:var(--text-muted)">Static IP: <strong style="color:' + col(st.ip_status === 'mismatch' ? false : null) + '">' + _escX(ipText) + '</strong> — the gateway sends no order until it matches the IP registered with Zerodha.</p>'
          : '');

    const alertLine = !st ? '' : (unprotected
      ? '<div style="margin-top:14px;padding:10px 14px;border-radius:8px;border:1px solid var(--danger, #ef4444);color:var(--danger, #ef4444);font-size:13px"><strong>' + unprotected + ' open position' + (unprotected > 1 ? 's are' : ' is') + ' not fully covered by a stop GTT at Zerodha.</strong> See the table below.</div>'
      : '');

    const rows = others.map(d => '<tr>'
        + '<td><strong>' + _escX(d.symbol) + '</strong></td><td>' + _escX(_DRIFT_TEXT[d.kind] || d.kind) + '</td>'
        + '<td style="text-align:right">' + _escX(d.journal_qty ?? '—') + '</td><td style="text-align:right">' + _escX(d.broker_qty ?? '—') + '</td>'
        + '<td><span style="color:' + (d.severity === 'high' ? col(false) : 'var(--text-muted)') + '">' + (d.severity === 'high' ? 'Needs attention' : 'For information') + '</span></td></tr>').join('');
    const diffBlock = others.length
      ? '<div style="overflow-x:auto"><table class="data-table"><thead><tr><th>Symbol</th><th>Difference</th><th style="text-align:right">Journal qty</th><th style="text-align:right">Broker qty</th><th>Level</th></tr></thead><tbody>' + rows + '</tbody></table></div>'
        + '<p style="color:var(--text-muted);font-size:12px">Reported only. Nothing in the journal or at the broker is changed automatically.</p>'
      : '<p style="color:var(--text-muted);font-size:13px;margin:0">' + (st?.last_sync_at ? 'Journal and broker agree on every position.' : 'No report yet.') + '</p>';

    const modeHelp = '<div style="color:var(--text-muted);margin:0 0 12px;font-size:13px;line-height:1.6">'
      + '<strong>1 Alert only</strong> — alerts as before; you place every order.<br>'
      + '<strong>2 Shadow</strong> — also logs the order the engine would send, with every safety check; nothing is sent.<br>'
      + '<strong>3 Confirm</strong> — stop GTTs wait here for your approval (exits and buys too, if ticked below); the gateway sends only what you approve.<br>'
      + '<strong>4 Auto-Sell</strong> — stop GTTs, stop revisions and exits are approved by the system; buys stay yours (alert, or approve if ticked).<br>'
      + '<strong>5 Full Auto</strong> — buys, adds, stop GTTs, revisions and exits are all approved by the system.<br>'
      + 'Auto modes unlock only after ' + minDone + ' orders of that kind that <em>you</em> approved have completed: sell side ' + provenSell + '/' + minDone + ', buy side ' + provenBuy + '/' + minDone + '. The database enforces this. Every order still passes every safety check, the kill switch and the gateway switches.</div>';
    const settingsForm = modeHelp + '<div class="form-grid">'
      + '<div class="form-group"><label class="form-label">Mode</label><select class="form-select" id="ex-mode">'
      + '<option value="alert" ' + (!['shadow', 'confirm', 'auto_sell', 'auto_full'].includes(xp.mode) ? 'selected' : '') + '>Alert only — you place every order yourself</option>'
      + '<option value="shadow" ' + (xp.mode === 'shadow' ? 'selected' : '') + '>Shadow — log intended orders, send nothing</option>'
      + '<option value="confirm" ' + (xp.mode === 'confirm' ? 'selected' : '') + '>Confirm — you approve each stop GTT (and exits, if ticked below)</option>'
      + '<option value="auto_sell" ' + (xp.mode === 'auto_sell' ? 'selected' : '') + '>Auto-Sell — stops, revisions and exits are automatic; buys by you</option>'
      + '<option value="auto_full" ' + (xp.mode === 'auto_full' ? 'selected' : '') + '>Full Auto — buy, sell and revise automatically</option></select></div>'
      + '<div class="form-group"><label class="form-label">Kill switch</label><label style="display:flex;gap:8px;align-items:center;height:36px"><input type="checkbox" id="ex-kill" ' + (xp.killSwitch ? 'checked' : '') + '> Block all new entries and adds</label></div>'
      + '<div class="form-group"><label class="form-label">Exits in Confirm mode</label><label style="display:flex;gap:8px;align-items:center;height:36px"><input type="checkbox" id="ex-confirm-exits" ' + (xp.confirmExits ? 'checked' : '') + '> Also ask me to approve partial and full exits</label></div>'
      + '<div class="form-group"><label class="form-label">Buys in Confirm / Auto-Sell mode</label><label style="display:flex;gap:8px;align-items:center;height:36px"><input type="checkbox" id="ex-confirm-entries" ' + (xp.confirmEntries ? 'checked' : '') + '> Ask me to approve entries and adds</label></div>'
      + '<div class="form-group"><label class="form-label">Auto modes: approved orders needed first</label><input class="form-input" type="number" id="ex-automin" min="1" max="50" value="' + _escX(minDone) + '"></div>'
      + '<div class="form-group"><label class="form-label">Max value per order (₹, 0 = not set)</label><input class="form-input" type="number" id="ex-maxval" min="0" step="1000" value="' + _escX(xp.maxOrderValue ?? 0) + '"></div>'
      + '<div class="form-group"><label class="form-label">Max orders per day</label><input class="form-input" type="number" id="ex-maxord" min="1" max="200" value="' + _escX(xp.maxOrdersPerDay ?? 30) + '"></div>'
      + '</div><div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:6px"><button class="btn btn-primary btn-sm" onclick="settingsModule._saveExecution()">Save</button></div>';

    const waiting = intents.filter(i => i.mode === 'confirm' && i.status === 'proposed').length;
    const logTitle = 'Intended orders — latest ' + intents.length + (waiting ? ' (' + waiting + ' waiting for approval)' : '');

    return '<div class="settings-page">'
      + '<div class="settings-section-header">Auto Trade – Broker Link</div>'
      + '<p style="color:var(--text-muted);margin:0 0 14px;font-size:13px">What the Order Gateway on your home machine reads from Zerodha, and how far the journal may act on its alerts. Keys, secret, static IP and the daily Kite login are entered on the gateway\'s own page, never here. Setup: <a href="#" onclick="settingsModule._goPage(\'start\');return false;">Getting Started → Part F</a>.</p>'
      + tiles + alertLine
      + _approvalTable(intents, fmt)
      + section('Positions and stop protection', _protectionTable(prot, online && tokenOk, fmt, col, xp.mode === 'confirm'))
      + (others.length ? section('Journal vs broker — differences' + (high ? ' (' + high + ' need attention)' : ''), diffBlock) : '<p style="margin:14px 0 0">' + diffBlock.replace('margin:0', 'margin:0') + '</p>')
      + fold('Automation settings — mode: ' + _escX(modeText.split(' — ')[0]), settingsForm, false)
      + fold(logTitle, _intentTable(intents, fmt, col), !!waiting)
      + fold('Recent gateway actions — last 7 days (' + audit.length + ')', _auditTable(audit, allIntents, col), false)
      + '</div>';
  }

  /** Stop-GTT cover of every open position. A stale report (gateway offline, no login, > 5 min old) shows UNVERIFIED. */
  let _protCache = null;
  /** Stop GTTs waiting for you. Approving lets the gateway send exactly this GTT, once, within 5 minutes. */
  function _approvalTable(intents, fmt) {
    const wait = intents.filter(i => i.mode === 'confirm' && i.status === 'proposed' && /^[A-Za-z0-9_]+$/.test(i.id) && (!i.expires_at || new Date(i.expires_at) > new Date()));
    if (!wait.length) return '';
    const rows = wait.map(i => `<tr><td><strong>${_escX(i.symbol)}</strong></td><td>${i.action === 'STOP_ENSURE' ? `Stop GTT · sell ${_escX(i.qty)}` : `<strong style="color:var(--danger, #ef4444)">${{ EXIT_ALL: 'EXIT ALL', EMERGENCY_EXIT: 'EMERGENCY EXIT' }[i.action] || 'Partial exit'} · market sell ${_escX(i.qty)}</strong>${i.action === 'EMERGENCY_EXIT' && i.detail?.reason ? `<br><span style="font-size:12px">${_escX(i.detail.reason)} Cancels the open sell order first, then sells what is held.</span>` : ''} <span style="color:var(--text-muted)">${_escX(i.rule_id)}</span>`}</td><td style="text-align:right">${_escX(i.trigger_price ?? '—')}</td><td style="text-align:right">${_escX(i.gtt_limit_price ?? (i.ref_price ? 'at market, ~' + i.ref_price : 'at market'))}</td>
      <td>${fmt(i.expires_at)}</td><td style="white-space:nowrap"><button class="btn btn-primary btn-sm" onclick="settingsModule._decideIntent('${_escX(i.id)}', true)">Approve</button>
      <button class="btn btn-secondary btn-sm" onclick="settingsModule._decideIntent('${_escX(i.id)}', false)">Reject</button></td></tr>`).join('');
    return `<div class="form-section-title">Waiting for your approval</div>
      <div style="overflow-x:auto"><table class="data-table"><thead><tr><th>Symbol</th><th>Order</th><th style="text-align:right">Trigger</th><th style="text-align:right">Limit</th><th>Approve before</th><th></th></tr></thead><tbody>${rows}</tbody></table></div>
      <p style="color:var(--text-muted);font-size:12px">Approve = the gateway carries out this one instruction at Zerodha, once, after re-checking the position, quantity and price: a stop GTT is placed or modified; an exit is sent as a market sell. Each needs its switch on at the gateway and the static IP to match. An exit is not booked in the journal automatically yet — record the fill as you do today.</p>`;
  }

  async function _decideIntent(id, approve) {
    try {
      const status = await db.decideIntent(id, approve);
      app.toast({ approved: 'Approved — the gateway will send it within a few seconds', rejected: 'Rejected', expired: 'This proposal had expired' }[status] || `Status: ${status}`, status === 'approved' ? 'success' : 'info');
    } catch (e) { app.toast(e.message, 'error'); }
    await _showPage('execution');
  }

  /** "Sync with broker now": the journal cannot reach the gateway, so it stamps a request the gateway picks up within ~10 s. */
  async function _requestBrokerSync() {
    const btn = document.getElementById('exSyncBtn'), msg = document.getElementById('exSyncMsg');
    const say = (t, c) => { if (msg) { msg.textContent = t; msg.style.color = c || 'var(--text-muted)'; } };
    if (btn) btn.disabled = true;
    let at;
    try { at = await db.requestBrokerSync(); }
    catch (e) {
      say(/sync_requested_at|column/i.test(e.message) ? 'Run migration 016 in Supabase first (adds the sync request).' : e.message, 'var(--danger, #ef4444)');
      if (btn) btn.disabled = false; return;
    }
    say('Requested — waiting for the gateway…');
    const t0 = Date.now();
    while (Date.now() - t0 < 60000) {
      await new Promise(r => setTimeout(r, 3000));
      const st = await db.getExecState();
      if (st?.last_sync_at && new Date(st.last_sync_at) >= new Date(at)) { app.toast('Broker sync complete', 'success'); await _showPage('execution'); return; }
      if (st?.updated_at && new Date(st.updated_at) >= new Date(at) && !st.broker_connected) { say('The gateway answered but Kite login is required — log in on the gateway page.', 'var(--danger, #ef4444)'); if (btn) btn.disabled = false; return; }
      say(`Requested — waiting for the gateway… ${Math.round((Date.now() - t0) / 1000)} s`);
    }
    say('No answer in 60 s. Is the gateway running and updated to og-0.5.1? Check its page (Last sync error).', 'var(--warning, #f59e0b)');
    if (btn) btn.disabled = false;
  }

  async function _proposeStop(symbol) {
    const p = _protCache?.data?.find(x => x.symbol === symbol);
    if (!p) return;
    try {
      const row = await TLMOrders.proposeStop({ p, takenAt: _protCache.taken_at, settings: await db.getSettings(), now: Date.now() });
      if (!row) app.toast('Could not record the proposal', 'error');
      else if (row.status === 'proposed') app.toast(`Stop GTT proposed for ${symbol} — approve it above`, 'success');
      else app.toast(`Blocked: ${(row.block_reasons || []).join(' · ')}`, 'error', 9000);
    } catch (e) { app.toast(e.message, 'error'); }
    await _showPage('execution');
  }

  function _protectionTable(prot, live, fmt, col, canPropose) {
    _protCache = prot;
    if (!prot || !Array.isArray(prot.data)) return '<div class="no-data">No protection report yet. It appears after the gateway\'s next sync.</div>';
    if (!prot.data.length) return '<div class="no-data">No open positions in the journal.</div>';
    const fresh = live && (Date.now() - new Date(prot.taken_at).getTime()) < 300000;
    const rows = prot.data.map(p => {
      const state = fresh ? p.state : 'UNVERIFIED';
      const ok = state === 'PROTECTED' ? true : state === 'UNVERIFIED' ? null : false;
      const qtyText = p.journalQty === p.brokerQty ? String(p.journalQty) : p.journalQty + ' / ' + p.brokerQty + ' broker';
      const stopText = p.gttTrigger != null ? String(p.gttTrigger) + (p.journalStop != null && Math.abs(p.gttTrigger - p.journalStop) > 0.05 ? ' (journal ' + p.journalStop + ')' : '') : (p.journalStop != null ? 'none (journal ' + p.journalStop + ')' : '—');
      const note = !fresh ? 'Last known: ' + p.state + ', not confirmed since ' + fmt(prot.taken_at) + '.' : (state === 'PROTECTED' ? '' : p.reason);
      return '<tr><td><strong>' + _escX(p.symbol) + '</strong></td><td style="color:' + col(ok) + ';font-weight:600">' + _escX(state) + '</td>'
        + '<td style="text-align:right">' + _escX(qtyText) + '</td><td style="text-align:right">' + _escX(p.gttQty || '—') + '</td><td style="text-align:right">' + _escX(stopText) + '</td>'
        + '<td style="font-size:12px;color:var(--text-muted)">' + _escX(note) + '</td>'
        + '<td>' + (canPropose && fresh && state !== 'PROTECTED' && /^[A-Za-z0-9&_-]+$/.test(p.symbol) ? '<button class="btn btn-secondary btn-sm" onclick="settingsModule._proposeStop(\'' + _escX(p.symbol) + '\')">Propose stop GTT</button>' : '') + '</td></tr>';
    }).join('');
    return '<div style="overflow-x:auto"><table class="data-table"><thead><tr><th>Symbol</th><th>Stop protection</th><th style="text-align:right">Qty</th><th style="text-align:right">GTT qty</th><th style="text-align:right">GTT trigger</th><th>Note</th><th></th></tr></thead><tbody>' + rows + '</tbody></table></div>'
      + '<p style="color:var(--text-muted);font-size:12px">' + (canPropose ? 'In Confirm mode you can propose a stop GTT for a position that is not PROTECTED. Nothing is sent until you approve it.' : 'Shows what the GTTs at Zerodha cover. In Confirm mode you can propose a stop GTT from here.') + '</p>';
  }

  const _INTENT_ACTION = { ENTRY: 'Entry buy', ADD: 'Add buy', STOP_ENSURE: 'Stop GTT', TRAIL_TRACK: 'Trail (tracked)', EXIT_PARTIAL: 'Partial exit', EXIT_ALL: 'Exit all', EMERGENCY_EXIT: 'Emergency exit', GTT_STOP_FILL: 'Stop GTT filled' };
  const _INTENT_ROUTE = { LIMIT_IOC: 'Limit IOC', GTT: 'GTT', MARKET: 'Market', NONE: '—' };
  /** What the gateway did, step by step (order_audit), in plain words. */
  function _auditTable(audit, intents, col) {
    if (!audit.length) return '<div class="no-data">No gateway actions in the last 7 days.</div>';
    const byId = new Map((intents || []).map(i => [i.id, i]));
    const inr = v => (v == null || isNaN(v)) ? '' : '₹' + Number(v).toLocaleString('en-IN', { maximumFractionDigits: 2 });
    const t = iso => new Date(iso).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', hour12: false, day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', second: '2-digit' });
    const g = x => (x && typeof x === 'object' ? x : {});
    const WHAT = {
      claimed: ['Picked up the approved order', null], refused: ['Refused at the last check', false], failed: ['Failed', false], done: ['Completed', true],
      unknown: ['Outcome unclear — will look again, never resends', null], broker_refused: ['Zerodha refused it', false], already_in_place: ['Already in place at Zerodha', true],
      sending_place: ['Placing stop GTT', null], sending_modify: ['Changing stop GTT', null], unverified: ['Sent, not yet seen at Zerodha', false],
      reducing_gtt: ['Reducing the stop GTT before the sell', null], gtt_reduce_failed: ['Could not reduce the GTT — nothing sold', false],
      sending_sell: ['Sending sell', null], sell_placed: ['Sell placed', null], sending_buy: ['Sending buy', null], buy_placed: ['Buy placed', null],
      cancel_not_confirmed: ['Cancel not confirmed — waiting', false], cancelling: ['Cancelling open sell', null], cancel_confirmed: ['Cancel confirmed', null],
      gtt_deleted: ['Stop GTT deleted after full exit', true], gtt_delete_failed: ['Could not delete the stop GTT', false], adopted_existing_order: ['Found its own order at Zerodha', null],
      protect_place: ['Auto-check: placing missing stop GTT', null], protect_modify: ['Auto-check: correcting stop GTT', null],
      protect_verified: ['Auto-check: stop GTT verified', true], protect_unverified: ['Auto-check: change not seen at Zerodha', false],
      protect_failed: ['Auto-check: could not fix the GTT', false], protect_refused: ['Auto-check: refused', false], protect_unavailable: ['Auto-check: stop-GTT placement is off', false],
      gtt_after_buy: ['Stop GTT after the buy', null], gtt_checked_after_exit: ['Stop GTT checked after the sell', null],
      auto_approved: ['Approved automatically (Auto mode)', true], auto_approval_refused: ['Automatic approval refused', null],
      booked: ['Written into the journal', true], no_price: ['No price from Zerodha — nothing sold', false], sell_rejected: ['Sell rejected by Zerodha', false],
      // Gateway-level events (intent_id 'gateway')
      gateway_started: ['Gateway started', true], gateway_stopped: ['Gateway stopped', null], kite_login: ['Kite login', true], kite_login_refused: ['Kite login refused (other account)', false],
      kite_token_dropped: ['Kite login cleared', false], kite_details_changed: ['Kite API details changed', null], journal_linked: ['Journal account linked', true],
      switches_changed: ['Switches changed', null], sending_switched_off: ['All sending switched off', false], network_changed: ['Network settings changed', null],
      ip_match: ['Static IP matches', true], ip_mismatch: ['Static IP does NOT match', false], ip_not_configured: ['Static IP not set', false], ip_lookup_failed: ['Could not check the IP', null],
      ip_expected_ip_invalid: ['Saved static IP invalid', false], clock_drift: ['Gateway clock is off', false], clock_ok: ['Gateway clock correct again', true],
      admin_password_changed: ['Gateway password changed', null],
    };
    const detailText = a => {
      const d = g(a.detail), s = g(d.spec), f = g(d.from);
      if (a.event === 'protect_modify') return `${f.qty ?? '?'} sh @ ${inr(f.trigger)} → ${s.qty} sh @ ${inr(s.trigger)}${d.why ? ' · ' + d.why : ''}`;
      if (a.event === 'protect_place') return `${s.qty} sh @ ${inr(s.trigger)}${d.why ? ' · ' + d.why : ''}`;
      if (a.event === 'protect_verified') return `${d.qty} sh @ ${inr(d.trigger)} (held ${d.held ?? '?'}, journal ${d.journalQty ?? '?'})`;
      if (a.event === 'sending_place' || a.event === 'sending_modify') return `${s.qty} sh @ ${inr(s.trigger)}, limit ${inr(s.limit)}`;
      if (a.event === 'gtt_after_buy' || a.event === 'gtt_checked_after_exit') return `${d.action || ''}${d.qty ? ` · ${d.qty} sh @ ${inr(d.trigger)}` : ''}${d.reason ? ' · ' + d.reason : ''}`;
      if (a.event === 'sending_sell' || a.event === 'sending_buy') return `${d.qty} sh${d.limit ? ' · limit ' + inr(d.limit) : ''}${d.cmp ? ' · CMP ' + inr(d.cmp) : ''}`;
      if (a.event === 'done' && d.filled != null) return `filled ${d.filled}${d.averagePrice ? ' @ ' + inr(d.averagePrice) : ''}`;
      if (a.intent_id === 'gateway') return d.msg || '';
      return d.reason || d.note || d.result || (d.orderId ? 'order ' + d.orderId : '');
    };
    const rows = audit.map(a => {
      const w = WHAT[a.event] || [a.event, null], i = byId.get(a.intent_id);
      const host = g(a.detail).host;
      const what = (i ? `${i.action}${i.rule_id ? ' · ' + i.rule_id : ''}` : (String(a.intent_id).startsWith('protect:') ? 'Auto-check' : (a.intent_id === 'gateway' ? 'Gateway' : ''))) + (host ? ` · ${host}` : '');
      return `<tr><td style="white-space:nowrap">${_escX(t(a.at))}</td><td><strong>${_escX(a.symbol || '')}</strong></td><td style="color:var(--text-muted);font-size:11.5px">${_escX(what)}</td>`
        + `<td style="color:${w[1] === null ? 'inherit' : col(w[1])}">${_escX(w[0])}</td><td style="font-size:11.5px;color:var(--text-muted)">${_escX(String(detailText(a) || '').slice(0, 160))}</td></tr>`;
    }).join('');
    return '<div style="overflow-x:auto;max-height:420px;overflow-y:auto"><table class="data-table" style="font-size:12px"><thead><tr><th>Time (IST)</th><th>Symbol</th><th>Order</th><th>What happened</th><th>Detail</th></tr></thead><tbody>'
      + rows + '</tbody></table></div><p style="color:var(--text-muted);font-size:12px">Every step the Order Gateway took, newest first. Green = completed or verified, red = refused or failed.</p>';
  }

  function _intentTable(intents, fmt, col) {
    if (!intents.length) return `<div class="no-data">No intended orders yet. In Shadow or Confirm mode one is recorded each time a real alert is raised.</div>`;
    const price = i => i.route === 'GTT' ? `trigger ${i.trigger_price} / limit ${i.gtt_limit_price}` : i.route === 'LIMIT_IOC' ? `limit ${i.limit_price}` : i.route === 'MARKET' ? 'market, auto protection' : i.route === 'LIMIT' ? 'limit 1% below the price when sent' : (i.stop_price ? `trail ${i.stop_price}` : '—');
    const verdict = i => ({
      shadow_ok: ['Would be sent', true], shadow_blocked: ['Blocked', false], blocked: ['Blocked', false],
      proposed: ['Waiting for approval', null], approved: ['Approved — sending', null], sending: ['Sending', null], unknown: ['Checking at broker', null],
      done: ['Done at broker', true], failed: ['Failed', false], rejected: ['Rejected by you', null], expired: ['Expired', null],
      shadow_noop: ['Already in place', null], shadow_tracked: ['No broker order', null] }[i.status] || [i.status, null]);
    const rows = intents.map(i => {
      const [text, ok] = verdict(i);
      const booked = { booked_final: 'Booked in journal (final exit)', booked_partial: 'Booked in journal (partial exit)', trade_closed: 'Not booked: trade already closed in the journal',
        qty_exceeds_open: 'Not booked: more than the journal shows open — record it manually', no_trade: 'Not booked: no journal trade linked — record it manually' }[i.booking] || '';
      const sold = i.result && Number(i.result.filled) > 0 ? `Sold ${i.result.filled} @ ${i.result.averagePrice}. ` : '';
      const why0 = (i.block_reasons || []).map(r => _escX(r)).join('<br>') || _escX((i.result && (i.result.reason || i.result.note)) || (i.broker_ref && `GTT ${i.broker_ref}`) || (i.detail && (i.detail.note || i.detail.before || i.detail.after || i.detail.afterFill)) || '');
      const why = [_escX(sold), why0, booked ? `<strong>${_escX(booked)}</strong>` : ''].filter(Boolean).join(' ');
      return `<tr><td>${fmt(i.created_at)}</td><td><strong>${_escX(i.symbol)}</strong></td><td>${_escX(_INTENT_ACTION[i.action] || i.action)} <span style="color:var(--text-muted)">${_escX(i.rule_id)}</span></td>
        <td style="text-align:right">${_escX(i.qty ?? '—')}</td><td>${_escX(_INTENT_ROUTE[i.route] || i.route)}</td><td>${_escX(price(i))}</td>
        <td style="color:${col(ok)};white-space:nowrap">${text}</td><td style="font-size:12px;color:var(--text-muted)">${why}</td></tr>`;
    }).join('');
    return `<div style="overflow-x:auto"><table class="data-table"><thead><tr><th>Time</th><th>Symbol</th><th>Order</th><th style="text-align:right">Qty</th><th>Route</th><th>Price</th><th>Result</th><th>Reason / note</th></tr></thead><tbody>${rows}</tbody></table></div>`;
  }

  async function _saveExecution() {
    const settings = await db.getSettings();
    const picked = document.getElementById('ex-mode')?.value;
    const mode = ['shadow', 'confirm', 'auto_sell', 'auto_full'].includes(picked) ? picked : 'alert';
    const autoMin = Math.min(50, Math.max(1, Math.round(Number(document.getElementById('ex-automin')?.value) || 3)));
    const tr = window._exTrack || { sell: 0, buy: 0, min: autoMin };
    if (mode === 'auto_sell' && tr.sell < autoMin) { app.toast('Auto-Sell needs ' + autoMin + ' sell-side orders (stop GTTs or exits) that you approved and that completed. You have ' + tr.sell + '. Use Confirm mode first.', 'error'); return; }
    if (mode === 'auto_full' && (tr.sell < autoMin || tr.buy < autoMin)) { app.toast('Full Auto needs ' + autoMin + ' approved sell-side and ' + autoMin + ' approved buy orders completed. You have ' + tr.sell + ' and ' + tr.buy + '. Use Confirm mode (with buys ticked) first.', 'error'); return; }
    const maxVal = Math.max(0, Number(document.getElementById('ex-maxval')?.value) || 0);
    const maxOrd = Math.min(200, Math.max(1, Math.round(Number(document.getElementById('ex-maxord')?.value) || 30)));
    settings.execution = { ...(settings.execution || {}), mode, killSwitch: !!document.getElementById('ex-kill')?.checked, confirmExits: !!document.getElementById('ex-confirm-exits')?.checked, confirmEntries: !!document.getElementById('ex-confirm-entries')?.checked, autoMinDone: autoMin, maxOrderValue: maxVal, maxOrdersPerDay: maxOrd };
    delete settings.execution.gatewayUrl;   // the gateway's address is not kept in the journal
    await db.saveSettings(settings);
    _hasUnsaved = false;
    app.toast({ shadow: 'Saved — shadow mode is on (nothing is sent to the broker)', confirm: 'Saved — confirm mode: orders wait for your approval', auto_sell: 'Saved — Auto-Sell: stops and exits are approved automatically', auto_full: 'Saved — Full Auto: every order is approved automatically' }[mode] || 'Saved — alert only', 'success');
    await _showPage('execution');
  }

  async function _resetPage() {
    const defaults = db.getDefaultSettings();
    const settings = await db.getSettings();
    const pageMap = { general: 'general', trading: 'tradingDefaults', risk: 'riskManagement', charges: 'charges', alerts: 'tlmParams' };
    const key = pageMap[_activePage];
    if (key && defaults[key]) { settings[key] = JSON.parse(JSON.stringify(defaults[key])); await db.saveSettings(settings); }
    app.toast('Page reset to defaults', 'info');
    await _showPage(_activePage);
  }

  return { init, _goPage, _saveFeed, _feedBackfill, _feedCheck, _saveExecution, _decideIntent, _requestBrokerSync, _proposeStop, _saveGeneral, _saveTrading, _saveRisk, _saveCharges, _calcCharges, _saveAlerts, _testTelegram, _connectTelegramButtons, _testTelegramApproval, _openLifecycleSettings, _openStrategyEditor, _deleteStrategy, _saveDefaultStrategy, _exportData, _importData, _checkUpdates, _verifySystem, _resetApp, _resetPage, _filterFormulas, _showChargesModal, _resetGovtCharges, _toggleExchange, _umToggle, _umExpandAll, _umCollapseAll };
})();
