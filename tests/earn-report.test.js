const test = require('node:test');
const assert = require('node:assert/strict');
const FC = require('../core.js');

/* Date inventate. Formatul imită rapoartele exchange-ului: antet cu datele contului, apoi Time, Product, Type, Quantity, Coin. */
const pad = (r) => ['', ''].concat(r);
function lockedSheet() {
  return [pad([]), pad(['', '', '', '', '', '', '', '', '', '', 'site.example']), pad(['Locked']), pad([]),
    pad(['Name', 'Persoană Inventată', '', 'Email', '', '', 'Address', 'Strada Exemplu 1']),
    pad(['User ID', '123', '', 'Period(UTC+2)', '2026-03-01 to 2026-04-02']), pad([]),
    pad(['Time', '', 'Product', '', 'Type', '', 'Quantity', '', '', '', 'Coin']),
    pad(['2026-03-02 02:10:00', '', 'Simple Earn Fixed', '', 'Income', '', '0.0001', '', '', '', 'DOT']),
    pad(['2026-03-03 02:10:00', '', 'Simple Earn Fixed', '', 'Income', '', '0.0001', '', '', '', 'DOT']),
    pad(['2026-03-03 02:11:00', '', 'Simple Earn Fixed', '', 'Income', '', '0.00000013', '', '', '', 'BNB'])];
}
function flexSheet() {
  return [pad(['Flexible']), pad(['User ID', '123', '', 'Period(UTC+2)', '2026-03-02 to 2026-04-02']),
    pad(['Time', '', 'Product', '', 'Type', '', 'Quantity', '', '', '', 'Coin']),
    pad(['2026-03-02 02:50:00', '', 'Simple Earn Flexible', '', 'Subscribe', '', '0.0001', '', '', '', 'DOT']),
    pad(['2026-03-03 05:25:00', '', 'Simple Earn Flexible', '', 'Income', '', '0.00000036', '', '', '', 'BNB']),
    pad(['2026-03-10 18:31:49', '', 'Simple Earn Flexible', '', 'Subscribe', '', '1,000,000.50', '', '', '', 'PEPE']),
    pad(['2026-03-20 19:36:28', '', 'Simple Earn Flexible', '', 'Redeem', '', '10.5', '', '', '', 'GLMR'])];
}
function snapshotSheet() {
  return [['Monedă', 'Total cont', 'Earn Flexible', 'Earn Locked', 'Zile Locked', 'APR Flexible %', 'APR Locked %', 'Dobândă cumulată', 'Preț mediu $', 'Data'],
    ['DOT', 5, 3.5, 1.5, '10/120', 0.15, 1.8, 0.08, 3, '2026-04-02 20:00'],
    ['SOL', 1.2, 1.2, 0, '', '', '', '', 90, '2026-04-02 20:00'],
    ['NEW', 7, 7, 0, '', '', '', '', 0.5, '2026-04-02 20:00'],
    ['USDC', 4, 0, 0, '', '', '', '', 1, '2026-04-02 20:00']];
}
function oldState() {
  const s = FC.emptyState(); s.fx.usdRon = 5;
  s.crypto.push({ id: 'st', kind: 'openStable', date: '2026-01-01T00:00', usd: 10, lei: 50 });
  s.crypto.push({ id: 'dot', kind: 'open', date: '2026-01-01T00:00', coin: 'DOT', qty: 4, usd: 12, lei: 60 });
  s.crypto.push({ id: 'sol', kind: 'open', date: '2026-01-01T00:00', coin: 'SOL', qty: 1, usd: 100, lei: 500 });
  s.earn.push({ id: 'e1', coin: 'DOT', qty: 4, apr: 0.02, type: 'flexible', start: '2026-01-02T00:00', end: null, active: true, auto: true });
  s.crypto.push({ id: 'r-old', kind: 'reward', date: '2026-02-01T00:00', coin: 'DOT', qty: 0.01, earnId: 'e1', confirmed: true, note: 'Recompensă Earn confirmată' });
  s.crypto.push({ id: 'r-in', kind: 'reward', date: '2026-03-05T00:00', coin: 'DOT', qty: 0.02, earnId: 'e1', confirmed: true, note: 'Recompensă Earn confirmată' });
  s.crypto.push({ id: 'r-est', kind: 'reward', date: '2026-01-20T00:00', coin: 'DOT', qty: 0.005, earnId: 'e1', confirmed: true, est: true, note: 'Recompensă Earn estimată (auto-subscribe)' });
  s.crypto.push({ id: 'r-rev', kind: 'reward', date: '2026-01-25T00:00', coin: 'DOT', qty: 0.3, earnId: 'e1' });
  s.hist = { DOT: { '2026-03-02': 4, '2026-03-03': 5 }, BNB: { '2026-03-03': 600 } };
  return s;
}

test('Raport Earn: citește doar rândurile, nu și datele contului', () => {
  const p = FC.parseEarnSheet(lockedSheet());
  assert.equal(p.product, 'Locked'); assert.deepEqual(p.period, { from: '2026-03-01', to: '2026-04-02' });
  assert.equal(p.rows.length, 3); assert.deepEqual(p.rows[0], { date: '2026-03-02T02:10', product: 'Locked', type: 'Income', qty: 0.0001, coin: 'DOT' });
  assert.ok(!JSON.stringify(p).includes('Inventată') && !JSON.stringify(p).includes('Exemplu'));
  const f = FC.parseEarnSheet(flexSheet());
  assert.equal(f.rows.find((r) => r.coin === 'PEPE').qty, 1000000.5, 'separatorul de mii al exchange-ului');
  assert.deepEqual(f.rows.map((r) => r.type), ['Subscribe', 'Income', 'Subscribe', 'Redeem']);
  const sn = FC.parseEarnSheet(snapshotSheet(), 'Solduri').snapshot;
  assert.equal(sn.coins.length, 4); assert.equal(sn.at, '2026-04-02T20:00'); assert.equal(sn.coins[0].locked, 1.5);
});

test('Prima încărcare: oprește Earn-ul vechi, păstrează recompensele confirmate dinaintea raportului', () => {
  const s = oldState();
  const parts = [FC.parseEarnSheet(lockedSheet()), FC.parseEarnSheet(flexSheet())];
  const plan = FC.earnImportPlan(s, parts);
  assert.equal(plan.first, true); assert.equal(plan.fresh.length, 4); assert.equal(plan.rows, 7);
  assert.deepEqual(plan.archive.sort(), ['r-est', 'r-in', 'r-rev']);
  FC.earnImportApply(s, plan, '2026-04-03T10:00');
  assert.equal(s.earn[0].active, false); assert.equal(s.earn[0].archived, true); assert.equal(s.earn[0].auto, false);
  assert.ok(s.crypto.find((e) => e.id === 'r-old' && !e.archived), 'recompensa confirmată veche rămâne');
  const rp = FC.cryptoReplay(s, '2026-04-03T10:00');
  assert.ok(Math.abs(rp.coins.DOT.qty - (4 + 0.01 + 0.0002)) < 1e-12, 'fără estimări din APR, doar recompensele reale');
  assert.equal(FC.earnAutoSync(s), 0, 'auto-subscribe nu mai mută nimic');
  const dotRewards = s.crypto.filter((e) => e.src === 'earnReport' && e.coin === 'DOT');
  assert.equal(dotRewards[0].usd, 0.0001 * 4); assert.equal(dotRewards[1].usd, 0.0001 * 5);
  const pi = FC.passiveIncome(s, '2026-03-01T00:00', '2026-04-01T00:00');
  assert.equal(pi.earnEstimatedLei, 0);
});

test('Rândurile care apar în două rapoarte intră o singură dată', () => {
  const s = oldState();
  FC.earnImportApply(s, FC.earnImportPlan(s, [FC.parseEarnSheet(lockedSheet()), FC.parseEarnSheet(flexSheet())]));
  const n = s.crypto.length;
  const again = FC.earnImportPlan(s, [FC.parseEarnSheet(lockedSheet()), FC.parseEarnSheet(flexSheet())]);
  assert.equal(again.first, false); assert.equal(again.fresh.length, 0); assert.equal(again.dupes, 4);
  FC.earnImportApply(s, again);
  assert.equal(s.crypto.length, n);
  assert.equal(s.earnReport.imports.length, 2);
});

test('Soldurile aliniază cantitățile (corectură, nu venit) și devin pozițiile Earn', () => {
  const s = oldState();
  const parts = [FC.parseEarnSheet(lockedSheet()), FC.parseEarnSheet(flexSheet()), FC.parseEarnSheet(snapshotSheet(), 'Solduri')];
  const plan = FC.earnImportPlan(s, parts);
  const byC = Object.fromEntries(plan.fixes.map((f) => [f.coin, f]));
  assert.equal(byC.DOT.to, 5); assert.equal(byC.DOT.avgTo, null, 'prețul mediu rămâne dacă nu bifezi');
  assert.equal(byC.NEW.isNew, true); assert.equal(byC.NEW.avgTo, 0.5, 'moneda nouă primește prețul mediu');
  assert.equal(byC.USDC.stable, true);
  const before = FC.passiveIncome(s, '2026-01-01T00:00', '2027-01-01T00:00');
  FC.earnImportApply(s, plan, '2026-04-03T10:00');
  const rp = FC.cryptoReplay(s);
  assert.equal(rp.coins.DOT.qty, 5); assert.equal(rp.coins.SOL.qty, 1.2); assert.equal(rp.coins.NEW.qty, 7); assert.equal(rp.stableUsd, 4);
  assert.ok(Math.abs(rp.coins.NEW.costUsd - 3.5) < 1e-9);
  const sum = FC.earnReportSummary(s);
  assert.equal(sum.positions.length, 4);
  const lock = sum.positions.find((p) => p.type === 'locked');
  assert.equal(lock.end, '2026-07-21'); assert.ok(Math.abs(lock.apr - 0.018) < 1e-12);
  assert.equal(sum.positions.find((p) => p.coin === 'DOT' && p.type === 'flexible').cum, 0.08);
  const after = FC.passiveIncome(s, '2026-01-01T00:00', '2027-01-01T00:00');
  assert.ok(after.earnLei < before.earnLei + 10, 'corecturile nu intră la venit');
});

test('Prețul mediu se aliniază doar când îl bifezi', () => {
  const s = oldState();
  const parts = [FC.parseEarnSheet(snapshotSheet(), 'Solduri')];
  const plan = FC.earnImportPlan(s, parts, { alignCost: true });
  assert.equal(plan.fixes.find((f) => f.coin === 'SOL').avgTo, 90);
  FC.earnImportApply(s, plan);
  assert.ok(Math.abs(FC.cryptoReplay(s).coins.SOL.costUsd - 1.2 * 90) < 1e-9);
});

test('Memento lunar: cere raportul dacă ultimul nu acoperă luna trecută', () => {
  const s = oldState();
  FC.earnImportApply(s, FC.earnImportPlan(s, [FC.parseEarnSheet(lockedSheet())]));
  const r = FC.earnReportSummary(s);
  assert.equal(r.due, true, 'raportul din aprilie 2026 nu acoperă luna trecută');
  s.earnReport.to = FC.localISO().slice(0, 10);
  assert.equal(FC.earnReportSummary(s).due, false);
});

test('Backup vechi fără earnReport se încarcă; după trecere, backup-ul păstrează totul', () => {
  const old = JSON.parse(JSON.stringify(oldState()));
  delete old.earnReport;
  const st = FC.validateBackup(old);
  assert.equal(st.earnReport, null); assert.equal(FC.earnReportSummary(st), null);
  FC.earnImportApply(st, FC.earnImportPlan(st, [FC.parseEarnSheet(lockedSheet()), FC.parseEarnSheet(snapshotSheet(), 'Solduri')]));
  const re = FC.validateBackup(JSON.parse(JSON.stringify(st)));
  assert.deepEqual(FC.cryptoReplay(re).coins.DOT, FC.cryptoReplay(st).coins.DOT);
  assert.equal(re.earnReport.mode, 'report');
  assert.equal(FC.cryptoEventLabel(re.crypto.find((e) => e.id === 'r-est')), 'Recompensă veche (înlocuită de raport)');
});

test('Import fără rânduri și fără solduri e refuzat, fără schimbări', () => {
  const s = oldState(), keep = JSON.stringify(s);
  assert.throws(() => FC.earnImportApply(s, FC.earnImportPlan(s, [FC.parseEarnSheet([['nimic']])])));
  assert.equal(JSON.stringify(s), keep);
});


test('Trecerea merge și când o vânzare veche folosea Earn-ul estimat; vânzările noi se verifică în continuare', () => {
  const s = FC.emptyState(); s.fx.usdRon = 5;
  s.crypto.push({ id: 'o', kind: 'open', date: '2026-01-01T00:00', coin: 'DOT', qty: 10, usd: 30, lei: 150 });
  s.earn.push({ id: 'e1', coin: 'DOT', qty: 10, apr: 0.5, type: 'flexible', start: '2026-01-01T00:00', end: null, active: true, auto: true });
  s.crypto.push({ id: 'est', kind: 'reward', date: '2026-02-01T00:00', coin: 'DOT', qty: 2, earnId: 'e1', confirmed: true, est: true });
  s.crypto.push({ id: 'sell', kind: 'trade', side: 'sell', date: '2026-03-01T00:00', coin: 'DOT', qty: 11.5, usd: 40, feeUsd: 0 });
  const plan = FC.earnImportPlan(s, [FC.parseEarnSheet(lockedSheet()), FC.parseEarnSheet(snapshotSheet(), 'Solduri')]);
  FC.earnImportApply(s, plan, '2026-04-03T10:00');
  assert.equal(FC.cryptoReplay(s).coins.DOT.qty, 5);
  assert.throws(() => FC.cryptoTrade(s, { side: 'sell', coin: 'DOT', qty: 6, usd: 10, date: '2026-04-04T10:00', feeUsd: 0 }), /fără monede|Nu ai/);
  FC.cryptoTrade(s, { side: 'sell', coin: 'DOT', qty: 1, usd: 3, date: '2026-04-04T10:00', feeUsd: 0 });
  assert.equal(FC.cryptoReplay(s).coins.DOT.qty, 4);
});
