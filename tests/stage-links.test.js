/**
 * Manual journal actions linked to lifecycle stages: tranche sold early, core reduced, edits and deletes,
 * stop revisions becoming the hard stop, unlinked sales holding tranche/trend alerts. Run with:  npm test
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
const G = globalThis;
G.TLM_HOST = 'server';
for (const f of ['indicators.js', 'tlm-rules.js', 'tlm-engine.js', 'strategies.js']) require(path.join(__dirname, '../js/engine', f));
const S = G.TLMStrategies, R = G.TLMRules;
const p = { ...R.DEFAULT_PARAMS };
const NOW = Date.parse('2026-11-25T10:00:00+05:30');

// RPEL-like Strategy B trade: 139 sh at 1911.93, stop to cost done, 69-share tranche active since 2 Dec.
function rpel(extra = {}) {
  const s = S.createState({ strategyId: 'B', entryPrice: 1911.93, firstQty: 139, initialStop: 1840, params: p, settings: {}, now: NOW });
  Object.assign(s, { costDone: true, costPrice: 1912, protStop: 1912, hardStop: 1912,
    tranches: [{ id: 'P1', qty: 69, trail: 2050, status: 'active', openedAt: '2026-12-02' }] });
  return { id: 't1', symbol: 'RPEL', initialStop: 1840, currentStop: 1840, entries: [{ id: 'e1', date: '2026-11-25', price: 1911.93, qty: 139 }],
    pyramids: [], partialExits: [], finalExit: null, stopRevisions: [], tlmState: s, ...extra };
}
const sell = (qty, link, date = '2026-12-09', id = 'x' + qty) => ({ id, date, price: 2100, qty, link });

test('exit options list the active tranche first, with rule and early variants and its qty', () => {
  const t = rpel();
  const o = S.stageOptions(t.tlmState, t, 'exit');
  assert.equal(o[0].value, 'tranche:P1:rule'); assert.equal(o[0].qty, 69);
  assert.equal(o[1].value, 'tranche:P1:early');
  const trend = o.find(x => x.value === 'trend'); assert.equal(trend.qty, 70);
  assert.ok(o.some(x => x.value === 'core') && o.some(x => x.value === 'hard'));
});

test('tranche booked early: tranche marked sold by the trader, trend exit now covers the rest', () => {
  const t = rpel(); t.partialExits = [sell(69, { stage: 'tranche', trancheId: 'P1', how: 'early' })];
  const s = S.reconcileManual(t.tlmState, t);
  assert.equal(s.tranches[0].status, 'sold-manual'); assert.equal(S.activeTranche(s), null);
  assert.equal(s.needsLink, undefined);
  const trend = S.stageOptions(s, t, 'exit').find(x => x.value === 'trend'); assert.equal(trend.qty, 70);
});

test('deleting that exit brings the tranche back (state follows the rows)', () => {
  const t = rpel(); t.partialExits = [sell(69, { stage: 'tranche', trancheId: 'P1', how: 'early' })];
  const s1 = S.reconcileManual(t.tlmState, t);
  const s2 = S.reconcileManual(s1, { ...t, partialExits: [] });
  assert.equal(s2.tranches[0].status, 'active'); assert.equal(s2.tranches[0].qty, 69);
});

test('part of the tranche sold: the rest of the tranche stays active', () => {
  const t = rpel(); t.partialExits = [sell(30, { stage: 'tranche', trancheId: 'P1', how: 'early' })];
  const s = S.reconcileManual(t.tlmState, t);
  assert.equal(s.tranches[0].status, 'active'); assert.equal(s.tranches[0].qty, 39);
});

test('core reduced: tranche untouched, but never larger than the shares still open', () => {
  const t = rpel(); t.partialExits = [sell(40, { stage: 'core', how: 'discretionary' })];
  let s = S.reconcileManual(t.tlmState, t);
  assert.equal(s.tranches[0].qty, 69);
  t.partialExits.push(sell(50, { stage: 'core', how: 'discretionary' }, '2026-12-09', 'x50'));   // 49 left open
  s = S.reconcileManual(s, t);
  assert.equal(s.tranches[0].qty, 49);
});

test('a sale with no link after the tranche opened is flagged; linking it clears the flag', () => {
  const t = rpel(); t.partialExits = [sell(69, undefined)];
  const s = S.reconcileManual(t.tlmState, t);
  assert.deepEqual(s.needsLink, { ids: ['x69'], qty: 69, date: '2026-12-09' });
  t.partialExits[0].link = { stage: 'tranche', trancheId: 'P1', how: 'early' };
  assert.equal(S.reconcileManual(s, t).needsLink, undefined);
});

test('broker-booked sales and sales before the tranche existed are not flagged', () => {
  const t = rpel(); t.partialExits = [{ ...sell(10), auto: true }, sell(5, undefined, '2026-11-28', 'old')];
  assert.equal(S.reconcileManual(t.tlmState, t).needsLink, undefined);
});

test('stop revisions: an old trade is only remembered; the next revision becomes the hard stop (up or down)', () => {
  const t = rpel({ stopRevisions: [{ id: 'r0', newStop: 1840 }] });
  let s = S.reconcileManual(t.tlmState, t);
  assert.equal(s.hardStop, 1912); assert.equal(s.lastStopRevId, 'r0|1840');
  t.stopRevisions.push({ id: 'r1', newStop: 1950, link: { stage: 'stop', how: 'manual' } });
  s = S.reconcileManual(s, t); assert.equal(s.hardStop, 1950);
  assert.equal(S.reconcileManual(s, t).hardStop, 1950, 'idempotent');
  t.stopRevisions.push({ id: 'r2', newStop: 1930, link: { stage: 'stop', how: 'manual' } });
  assert.equal(S.reconcileManual(s, t).hardStop, 1930);
});

test('stop to cost recorded by hand marks the stage done and starts the protective trail', () => {
  const t = rpel(); const st = { ...t.tlmState, costDone: false, protStop: undefined, hardStop: 1840, tranches: [] };
  t.stopRevisions = [{ id: 'r1', newStop: 1912, link: { stage: 'cost', how: 'rule' } }];
  const s = S.reconcileManual(st, t);
  assert.equal(s.costDone, true); assert.equal(s.hardStop, 1912); assert.ok(s.protStop >= 1911.9);
  assert.ok(!S.stageOptions(s, t, 'stop').some(x => x.value === 'cost'));
});

test('a 1R add recorded as the rule moves the stage on; a discretionary add does not', () => {
  const t = rpel(); const st = { ...t.tlmState, stage: R.STAGES.ENTERED };
  assert.equal(S.reconcileManual(st, { ...t, pyramids: [{ id: 'p', qty: 10, price: 1990, link: { stage: 'add', how: 'discretionary' } }] }).stage, R.STAGES.ENTERED);
  assert.equal(S.reconcileManual(st, { ...t, pyramids: [{ id: 'p', qty: 10, price: 1990, link: { stage: 'add', how: 'rule' } }] }).stage, R.STAGES.R1);
});

test('an open alert pre-selects its stage', () => {
  const t = rpel();
  assert.equal(S.optionForAlert({ rule_id: R.RULES.TRANCHE_EXIT }, t.tlmState), 'tranche:P1:rule');
  assert.equal(S.optionForAlert({ rule_id: R.RULES.TREND_EXIT }, t.tlmState), 'trend');
});

test('Strategy A: trailed tranche options and reconcile use the same rules', () => {
  const E = G.TLMEngine;
  const s = E.createState({ entryPrice: 100, firstQty: 100, initialStop: 95, params: p, now: NOW });
  s.tranches = [{ id: 'T5', qty: 40, trail: 120, status: 'active', openedAt: '2026-12-01' }];
  const t = { id: 'a', entries: [{ date: '2026-11-25', price: 100, qty: 100 }], pyramids: [], partialExits: [sell(40, { stage: 'tranche', trancheId: 'T5', how: 'early' })], stopRevisions: [] };
  assert.ok(S.stageOptions(s, { ...t, partialExits: [] }, 'exit')[0].label.includes('trailed tranche'));
  assert.equal(S.reconcileManual(s, t).tranches[0].status, 'sold-manual');
});
