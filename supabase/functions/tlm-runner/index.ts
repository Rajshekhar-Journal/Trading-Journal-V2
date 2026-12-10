// tlm-runner — the Trade Lifecycle rule cycle, run on the server.
//
//   POST {action:"cron"}           pg_cron, every minute; header x-cron-secret = CRON_SECRET. Runs every user.
//   POST {action:"run"}            signed-in user ("Sync live data"): run this user's cycle now.
//   POST {action:"test-telegram"}  signed-in user: send a test message to the chat id in Settings.
//   POST {action:"status"}         signed-in user: heartbeat + whether Telegram is configured.
//   POST {action:"chartbook-backfill"} signed-in user: take missing Chartbook charts (a batch per call).
//
// The rule engine, data mapping and calculations are the SAME files the browser uses
// (copied into ../_shared/engine by `npm run sync-engine`; a test fails if the copies drift).
// Ports supplied here: db (service role, scoped to one user at a time), market data (direct
// Yahoo fetch), notifier (Telegram with the bot token held as a secret).
import { createClient } from 'npm:@supabase/supabase-js@2';
import { corsHeaders, json, getUser, safeEqual } from '../_shared/http.ts';
import { webhookSecret, signButton } from '../_shared/tg.ts';
// The shared files attach themselves to globalThis and use each other at load time. Deno runs
// them as ES modules, which are evaluated in the order of these import lines.
import '../_shared/engine/calculations.js';
import '../_shared/engine/db-cloud.js';
import '../_shared/engine/indicators.js';
import '../_shared/engine/tlm-rules.js';
import '../_shared/engine/tlm-engine.js';
import '../_shared/engine/strategies.js';
import '../_shared/engine/chartbook.js';
import '../_shared/engine/market-data.js';
import '../_shared/engine/candle-store.js';
import '../_shared/engine/alert-service.js';
import '../_shared/engine/executors.js';
import '../_shared/engine/guards.js';
import '../_shared/engine/order-planner.js';
import '../_shared/engine/exec-watch.js';
import '../_shared/engine/fill-booking.js';
import '../_shared/engine/runner.js';

// deno-lint-ignore no-explicit-any
const G = globalThis as any;
const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const SERVICE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const BOT_TOKEN = Deno.env.get('TELEGRAM_BOT_TOKEN') || '';
const CRON_SECRET = Deno.env.get('CRON_SECRET') || '';
const HOLDER = 'server';

const admin = createClient(SUPABASE_URL, SERVICE_KEY, { auth: { persistSession: false, autoRefreshToken: false } });

// ── Ports ────────────────────────────────────────────────────────────────────
G.TLM_HOST = 'server';
let currentUid: string | null = null;
// db-cloud.js scopes every query with auth.getUser().id — here that is the user being processed.
G.auth = { getClient: () => admin, getUser: () => (currentUid ? { id: currentUid } : null) };

G.TLMMarketData.setSource(async (tk: string, interval: string, range: string) => {
  const r = await fetch(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(tk)}?range=${range}&interval=${interval}`, {
    headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)', Accept: 'application/json' },
  });
  if (!r.ok) throw new Error(`Yahoo ${r.status} for ${tk}`);
  const data = await r.json();
  return data?.chart?.result?.[0] || null;
});

let lastTelegramError = '';   // Telegram's own reason for the latest failure (shown by the test button)
async function telegram(chatId: string | undefined, text: string): Promise<'sent' | 'failed' | 'skipped'> {
  if (!BOT_TOKEN || !chatId) return 'skipped';
  try {
    const r = await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/sendMessage`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: chatId, text }),
    });
    if (r.ok) return 'sent';
    const body = await r.json().catch(() => ({}));
    lastTelegramError = `${r.status} ${body?.description || ''}`.trim();
    console.error('Telegram send failed:', lastTelegramError);
    return 'failed';
  } catch (e) { lastTelegramError = String((e as Error).message); return 'failed'; }
}

/** Plain-language fix for Telegram's error. */
function telegramHint(err: string): string {
  if (/401|Unauthorized/i.test(err)) return 'Telegram says the bot token is invalid (401 Unauthorized). Copy the current token from @BotFather and run: npx supabase secrets set "TELEGRAM_BOT_TOKEN=<token>"';
  if (/chat not found/i.test(err)) return 'Telegram says "chat not found": press Start in your bot, and check the Chat ID (from @userinfobot, same Telegram account).';
  if (/blocked/i.test(err)) return 'Telegram says the bot is blocked: open the bot and tap Restart / Unblock.';
  return `Telegram rejected the message (${err || 'no reason given'}).`;
}
// deno-lint-ignore no-explicit-any
G.TLMAlerts.setNotifier((text: string, settings: any) => telegram(settings?.telegramChatId, text));

// Confirm-mode proposals go out with Approve / Reject buttons; a tap is handled by the tg-webhook function.
async function sendProposal(chatId: string, text: string, intentId: string): Promise<number | null> {
  if (!BOT_TOKEN || !chatId) return null;
  const secret = await webhookSecret(SERVICE_KEY);
  const btn = async (label: string, verb: string) => ({ text: label, callback_data: `${verb}:${intentId}:${await signButton(secret, verb, intentId)}` });
  const r = await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/sendMessage`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ chat_id: chatId, text, reply_markup: { inline_keyboard: [[await btn('✅ Approve', 'a'), await btn('✖ Reject', 'r')]] } }),
  });
  if (!r.ok) { lastTelegramError = `${r.status} ${(await r.json().catch(() => ({})))?.description || ''}`; return null; }
  return (await r.json())?.result?.message_id ?? null;
}
G.TLMExecWatch.setProposalSender(sendProposal);

// ── Helpers ──────────────────────────────────────────────────────────────────
async function asUser<T>(uid: string, fn: () => Promise<T>): Promise<T> {
  currentUid = uid;
  try { return await fn(); } finally { currentUid = null; }
}

async function lock(seconds = 90): Promise<boolean> {
  const { data, error } = await admin.rpc('tlm_runner_try_lock', { p_holder: HOLDER, p_seconds: seconds });
  if (error) throw new Error('lock: ' + error.message);
  return data === true;
}
const unlock = () => admin.rpc('tlm_runner_unlock', { p_holder: HOLDER });

async function writeStatus(patch: Record<string, unknown>) {
  await admin.from('runner_status').update({ ...patch, updated_at: new Date().toISOString() }).eq('id', 'tlm-runner');
}

async function runUser(uid: string, force: boolean) {
  return asUser(uid, async () => {
    const ran = await G.TLMRunner.runCycle({ force });
    const errors = G.TLMRunner.lastErrors().length;
    // Chartbook: entry/add charts during the day, final + exit charts after the close (cheap when nothing is due).
    const charts = await G.TLMRunner.captureCharts({ limit: 10 }).catch((e: Error) => ({ saved: 0, failed: 1, remaining: 0, error: e.message }));
    // Stored daily candles (Settings → Price Data): 15:35 provisional, 16:10 final. Cheap when nothing is due.
    const candles = await G.TLMRunner.eodCandles().catch((e: Error) => ({ ran: false, error: e.message }));
    // Auto Trade Engine: gateway-offline / login / protection alerts, and Telegram for alerts the gateway queued. Read-only checks.
    const watch = await G.db.getSettings().then((settings: unknown) => G.TLMExecWatch.run({ settings }))
      .catch((e: Error) => { console.error('exec-watch failed', e.message); return { outbox: 0, raised: [] }; });
    // Auto Trade Engine: write completed buys / revised stops into the journal, then propose the stop GTT for the new quantity.
    const fills = await G.db.getSettings().then((settings: unknown) => G.TLMFills.run({ settings }))
      .catch((e: Error) => { console.error('fill booking failed', e.message); return { booked: 0, stops: [], notBooked: 0 }; });
    return { ran, errors, charts, candles, watch, fills };
  });
}

// ── Handler ──────────────────────────────────────────────────────────────────
Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'POST only' }, 405);
  const body = await req.json().catch(() => ({}));
  const action = body?.action || 'cron';

  // Scheduled run for every user.
  if (action === 'cron') {
    if (!CRON_SECRET || !safeEqual(req.headers.get('x-cron-secret') || '', CRON_SECRET)) return json({ error: 'Forbidden' }, 403);
    if (!(await lock())) return json({ ran: false, reason: 'locked' });
    const started = new Date().toISOString();
    const result = { users: 0, ran: 0, errors: 0, charts: 0, failedUsers: 0 };
    try {
      const { data: users, error } = await admin.from('settings').select('user_id');
      if (error) throw new Error(error.message);
      for (const { user_id } of users || []) {
        result.users++;
        try {
          const r = await runUser(user_id, false);
          if (r.ran) result.ran++;
          result.errors += r.errors;
          result.charts += r.charts?.saved || 0;
        } catch (e) {
          result.failedUsers++;
          console.error('tlm-runner user failed', user_id, e);
        }
      }
      await writeStatus({ last_started_at: started, last_finished_at: new Date().toISOString(), last_result: result });
      return json(result);
    } catch (e) {
      await writeStatus({ last_started_at: started, last_result: { ...result, fatal: String((e as Error).message) } });
      return json({ error: (e as Error).message }, 500);
    } finally {
      await unlock();
    }
  }

  // Everything else is for the signed-in user only.
  const user = await getUser(req);
  if (!user) return json({ error: 'Sign in required' }, 401);

  if (action === 'run') {
    // The cron run may hold the lock for a few seconds — wait briefly instead of failing.
    let got = false;
    for (let i = 0; i < 5 && !(got = await lock()); i++) await new Promise((r) => setTimeout(r, 2000));
    if (!got) return json({ error: 'The scheduled cycle is running — try again in a few seconds.' }, 409);
    try {
      const r = await runUser(user.id, true);
      return json({ ran: r.ran, errors: r.errors, at: new Date().toISOString() });
    } finally {
      await unlock();
    }
  }

  if (action === 'test-telegram') {
    if (!BOT_TOKEN) return json({ ok: false, error: 'TELEGRAM_BOT_TOKEN secret is not set on the server.' }, 400);
    const settings = await asUser(user.id, () => G.db.getSettings());
    if (!settings?.telegramChatId) return json({ ok: false, error: 'Add your Telegram Chat ID in Settings first.' }, 400);
    const res = await telegram(settings.telegramChatId,
      `✅ Trading Journal test message\nSent by the server rule runner at ${new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })} IST.`);
    return res === 'sent' ? json({ ok: true }) : json({ ok: false, error: telegramHint(lastTelegramError) }, 502);
  }

  if (action === 'telegram-webhook') {
    // Connects the bot's buttons to the tg-webhook function (one-time; safe to repeat).
    if (!BOT_TOKEN) return json({ ok: false, error: 'TELEGRAM_BOT_TOKEN secret is not set on the server.' }, 400);
    const r = await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/setWebhook`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url: `${SUPABASE_URL}/functions/v1/tg-webhook`, secret_token: await webhookSecret(SERVICE_KEY), allowed_updates: ['callback_query'] }),
    });
    const b = await r.json().catch(() => ({}));
    return b?.ok ? json({ ok: true }) : json({ ok: false, error: `Telegram: ${b?.description || r.status}` }, 502);
  }

  if (action === 'telegram-test-approval') {
    // A harmless proposal: action TEST_APPROVAL, route NONE, quantity 0. No executor picks it up; it only proves the round trip.
    if (!BOT_TOKEN) return json({ ok: false, error: 'TELEGRAM_BOT_TOKEN secret is not set on the server.' }, 400);
    const settings = await asUser(user.id, () => G.db.getSettings());
    if (!settings?.telegramChatId) return json({ ok: false, error: 'Add your Telegram Chat ID and save first.' }, 400);
    if (!settings?.execution?.telegramApprovals) return json({ ok: false, error: 'Tick "Approve from Telegram" and Save first.' }, 400);
    const now = Date.now(), id = `oi_${now}_test${Math.random().toString(36).slice(2, 6)}`;
    const { error: e1 } = await admin.from('order_intents').insert({ id, user_id: user.id, intent_key: `TEST:${now}`, mode: 'confirm', status: 'proposed', action: 'TEST_APPROVAL',
      rule_id: 'TEST', symbol: 'TEST', route: 'NONE', qty: 0, would_send: false, detail: { note: 'Telegram button test — no order' },
      expires_at: new Date(now + 5 * 60000).toISOString(), created_at: new Date(now).toISOString() });
    if (e1) return json({ ok: false, error: 'Could not create the test proposal: ' + e1.message }, 500);
    const msgId = await sendProposal(settings.telegramChatId,
      '🧪 TEST APPROVAL — no order exists.\nTap Approve or Reject: the message should change within a few seconds to show your choice.\nExpires in 5 minutes.', id);
    if (!msgId) return json({ ok: false, error: telegramHint(lastTelegramError) }, 502);
    const { error: e2 } = await admin.from('tg_notices').insert({ id: `tg_${now}_test`, user_id: user.id, intent_id: id, chat_id: String(settings.telegramChatId), message_id: msgId,
      result_sent_at: new Date(now).toISOString() });
    if (e2) return json({ ok: false, error: 'Run migration 015 first (' + e2.message + ').' }, 500);
    return json({ ok: true });
  }

  if (action === 'telegram-webhook-info') {
    // Is the bot's button webhook pointing at tg-webhook? (Telegram getWebhookInfo; nothing secret is returned.)
    if (!BOT_TOKEN) return json({ connected: false, error: 'TELEGRAM_BOT_TOKEN secret is not set on the server.' });
    const b = await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/getWebhookInfo`).then((r) => r.json()).catch(() => ({}));
    const info = b?.result || {};
    const want = `${SUPABASE_URL}/functions/v1/tg-webhook`;
    return json({ connected: info.url === want, otherUrl: info.url && info.url !== want ? true : false,
      lastError: info.last_error_message || null, lastErrorAt: info.last_error_date ? new Date(info.last_error_date * 1000).toISOString() : null, pending: info.pending_update_count || 0 });
  }

  if (action === 'chartbook-backfill') {
    const r = await asUser(user.id, () => G.TLMRunner.captureCharts({ backfill: true, limit: 12, rebuildBefore: typeof body?.rebuildBefore === 'string' ? body.rebuildBefore : null }));
    return json(r);
  }

  if (action === 'status') {
    const { data } = await admin.from('runner_status').select('last_finished_at,last_result').eq('id', 'tlm-runner').maybeSingle();
    return json({ ...data, telegramConfigured: !!BOT_TOKEN, cronConfigured: !!CRON_SECRET });
  }

  return json({ error: 'Unknown action' }, 400);
});
