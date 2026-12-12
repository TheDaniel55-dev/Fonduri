const test = require('node:test');
const assert = require('node:assert/strict');
const FC = require('../core.js');

/* ---------- Calculator: cât trebuie să câștig ---------- */
function fundsState(cheltuieli) {
  const s = FC.emptyState();
  if (cheltuieli) FC.fundSetBalance(s, 'Cheltuieli', cheltuieli, '2026-01-01T10:00');
  return s;
}

test('Calculator: Salariu (70%) și Extra (50%) pentru 700 lei lipsă', () => {
  const s = fundsState(800);
  const sal = FC.incomeNeeded(s, { target: 1500, fund: 'Cheltuieli', type: 'Salariu' });
  assert.equal(sal.have, 800); assert.equal(sal.missing, 700); assert.equal(sal.need, 1000);
  assert.equal(sal.alloc.Cheltuieli, 700);
  const ex = FC.incomeNeeded(s, { target: 1500, fund: 'Cheltuieli', type: 'Extra' });
  assert.equal(ex.need, 1400);
  assert.equal(s.tx.length, 1, 'calculatorul nu salvează nimic');
});

test('Calculator: rezultatul este exact cu împărțirea reală, la ban', () => {
  const s = fundsState(123.45);
  const r = FC.incomeNeeded(s, { target: 999.99, type: 'Salariu' });
  const real = FC.incomeAlloc(s, r.need, 'Salariu');
  assert.ok(r.have + real.Cheltuieli >= 999.99 - 1e-9);
  const less = FC.incomeAlloc(s, Math.round(r.need * 100 - 1) / 100, 'Salariu');
  assert.ok(r.have + less.Cheltuieli < 999.99, 'cu un ban mai puțin nu ajunge');
});

test('Calculator: un fond pe minus cere mai mult venit', () => {
  const s = fundsState(800);
  FC.fundSetBalance(s, 'Datorii', -300, '2026-01-02T10:00');
  const r = FC.incomeNeeded(s, { target: 1500, type: 'Salariu' });
  assert.ok(r.need > 1000);
  const real = FC.incomeAlloc(s, r.need, 'Salariu');
  assert.ok(800 + real.Cheltuieli >= 1500 - 1e-9);
});

test('Calculator: Cheltuieli pe minus primește și partea de prioritate', () => {
  const s = fundsState(-200);
  const r = FC.incomeNeeded(s, { target: 500, type: 'Extra' });
  const real = FC.incomeAlloc(s, r.need, 'Extra');
  assert.ok(-200 + real.Cheltuieli >= 500 - 1e-9);
  assert.ok(-200 + FC.incomeAlloc(s, Math.round(r.need * 100 - 1) / 100, 'Extra').Cheltuieli < 500);
});

test('Calculator complex: salariul sigur întâi, restul din Extra', () => {
  const s = fundsState(800);
  const r = FC.incomeNeeded(s, { target: 1500, type: 'Extra', base: [{ type: 'Salariu', amount: 500 }] });
  assert.equal(r.base[0].toFund, 350);
  assert.equal(r.have, 1150); assert.equal(r.missing, 350); assert.equal(r.need, 700);
  const r2 = FC.incomeNeeded(s, { target: 1000, type: 'Extra', base: [{ type: 'Salariu', amount: 500 }] });
  assert.equal(r2.need, 0, 'dacă salariul ajunge, nu mai trebuie nimic');
});

test('Calculator: fond fără procent la un tip de venit nu se poate atinge', () => {
  const s = fundsState(0);
  const r = FC.incomeNeeded(s, { target: 100, fund: 'Rezervă', type: 'Salariu' });
  assert.equal(r.possible, false);
});

/* ---------- Convert ---------- */
function cryptoState() {
  const s = FC.emptyState(); s.fx.usdRon = 5; s.prices.SOL = { p: 100 }; s.prices.PEPE = { p: 0.000004 };
  s.crypto.push({ id: 'st', kind: 'openStable', date: '2026-01-01T00:00', usd: 100, lei: 500 });
  s.crypto.push({ id: 'sol', kind: 'open', date: '2026-01-01T00:00', coin: 'SOL', qty: 2, usd: 160, lei: 800 });
  return s;
}

test('Convert din USDC: ca o cumpărare fără fee, costul = suma dată', () => {
  const s = cryptoState();
  FC.cryptoConvert(s, { from: 'USDC', fromQty: 7.25, to: 'PEPE', toQty: 2000000, date: '2026-03-05T09:00' });
  const rp = FC.cryptoReplay(s);
  assert.ok(Math.abs(rp.stableUsd - (100 - 7.25)) < 1e-9);
  assert.equal(rp.coins.PEPE.qty, 2000000);
  assert.ok(Math.abs(rp.coins.PEPE.costUsd - 7.25) < 1e-9);
  assert.ok(Math.abs(rp.coins.PEPE.costLei - 7.25 * 5) < 1e-6);
  assert.equal(rp.fees.length, 0, 'Convert nu are comision');
  assert.equal(FC.cryptoValue(s).netInvestedLei, 1300, 'banii băgați nu se schimbă');
});

test('Convert monedă în monedă: costul în lei trece pe moneda nouă, profitul în $ e realizat', () => {
  const s = cryptoState();
  FC.cryptoConvert(s, { from: 'SOL', fromQty: 1, to: 'PEPE', toQty: 27000000, usd: 97.74, date: '2026-03-05T09:00' });
  const rp = FC.cryptoReplay(s);
  assert.equal(rp.coins.SOL.qty, 1); assert.equal(rp.coins.SOL.costUsd, 80); assert.equal(rp.coins.SOL.costLei, 400);
  assert.equal(rp.coins.PEPE.costUsd, 97.74); assert.equal(rp.coins.PEPE.costLei, 400);
  assert.ok(Math.abs(rp.realizedUsd - 17.74) < 1e-9);
  assert.equal(rp.stableUsd, 100);
});

test('Convert în USDT: ca o vânzare fără fee', () => {
  const s = cryptoState();
  FC.cryptoConvert(s, { from: 'SOL', fromQty: 2, to: 'USDT', toQty: 210, date: '2026-03-05T09:00' });
  const rp = FC.cryptoReplay(s);
  assert.equal(rp.coins.SOL.qty, 0); assert.equal(rp.stableUsd, 310);
  assert.ok(Math.abs(rp.realizedUsd - 50) < 1e-9);
});

test('Convert: refuză fără monede destule, aceeași monedă sau USDT ↔ USDC', () => {
  const s = cryptoState(), n = s.crypto.length;
  assert.throws(() => FC.cryptoConvert(s, { from: 'SOL', fromQty: 3, to: 'PEPE', toQty: 1, usd: 1 }), /Nu ai destul SOL/);
  assert.throws(() => FC.cryptoConvert(s, { from: 'USDC', fromQty: 500, to: 'PEPE', toQty: 1 }), /Nu ai destul USDC/);
  assert.throws(() => FC.cryptoConvert(s, { from: 'USDT', fromQty: 5, to: 'USDC', toQty: 5 }));
  assert.throws(() => FC.cryptoConvert(s, { from: 'SOL', fromQty: 1, to: 'PEPE', toQty: 1 }), /valoarea în \$/);
  assert.equal(s.crypto.length, n);
  assert.equal(FC.convertAvailable(s, 'USDC'), 100); assert.equal(FC.convertAvailable(s, 'SOL'), 2);
});

test('Convert: modificare și ștergere din istoric, cu verificarea vânzărilor ulterioare', () => {
  const s = cryptoState();
  const e = FC.cryptoConvert(s, { from: 'USDC', fromQty: 10, to: 'PEPE', toQty: 2000000, date: '2026-03-10T10:00' });
  FC.cryptoTrade(s, { side: 'sell', coin: 'PEPE', qty: 1500000, usd: 6, date: '2026-03-11T10:00', feeUsd: 0 });
  assert.throws(() => FC.cryptoEditEvent(s, e.id, { from: 'USDC', fromQty: 5, to: 'PEPE', toQty: 1000000, date: '2026-03-10T10:00' }), /fără monede/);
  assert.equal(FC.cryptoReplay(s).coins.PEPE.qty, 500000, 'nimic schimbat după refuz');
  FC.cryptoEditEvent(s, e.id, { from: 'USDC', fromQty: 12, to: 'PEPE', toQty: 2400000, date: '2026-03-10T10:00' });
  assert.equal(FC.cryptoReplay(s).coins.PEPE.qty, 900000);
  assert.equal(s.crypto.find((x) => x.id === e.id).edited != null, true);
  assert.throws(() => FC.cryptoDeleteEvent(s, e.id));
  assert.equal(FC.cryptoEventLabel(s.crypto.find((x) => x.id === e.id)), 'Convert USDC → PEPE');
});

test('Convert: un convert din coin verificat dacă o modificare anterioară îl lasă fără monede', () => {
  const s = cryptoState();
  const b = FC.cryptoTrade(s, { side: 'buy', coin: 'LINK', qty: 5, usd: 50, date: '2026-03-01T10:00', feeUsd: 0 });
  FC.cryptoConvert(s, { from: 'LINK', fromQty: 5, to: 'SOL', toQty: 0.5, usd: 52, date: '2026-03-02T10:00' });
  assert.throws(() => FC.cryptoEditEvent(s, b.id, { side: 'buy', coin: 'LINK', qty: 2, usd: 20, date: '2026-03-01T10:00' }), /Convertul din LINK/);
});

test('Convert: backup vechi fără converturi și backup nou se încarcă la fel', () => {
  const old = cryptoState();
  const reOld = FC.validateBackup(JSON.parse(JSON.stringify(old)));
  assert.deepEqual(FC.cryptoReplay(reOld).coins, FC.cryptoReplay(old).coins);
  FC.cryptoConvert(old, { from: 'USDC', fromQty: 5, to: 'PEPE', toQty: 1000000 });
  const re = FC.validateBackup(JSON.parse(JSON.stringify(old)));
  assert.equal(FC.cryptoReplay(re).coins.PEPE.qty, 1000000);
  assert.ok(FC.coinsEver(re).includes('PEPE'));
  assert.ok(FC.exportRows(re).Crypto.some((r) => r['Monedă'] === 'USDC → PEPE'));
});

/* ---------- Modificarea tranzacțiilor ---------- */
test('Modificare: o cheltuială își poate schimba fondul, iar soldurile se mută corect', () => {
  const s = FC.emptyState();
  FC.fundSetBalance(s, 'Cheltuieli', 500, '2026-01-01T10:00'); FC.fundSetBalance(s, 'Achiziție', 300, '2026-01-01T10:00');
  const t = FC.addTx(s, { kind: 'expense', cat: s.settings.categories[0], fund: 'Achiziție', amount: 40, date: '2026-01-02T10:00', src: 'wallet', note: 'Magazin inventat' });
  FC.updateTx(s, t.id, { amount: 40, cat: t.cat, fund: 'Cheltuieli', note: t.note, date: t.date });
  const b = FC.balances(s);
  assert.equal(b['Cheltuieli'], 460); assert.equal(b['Achiziție'], 300);
  const u = s.tx.find((x) => x.id === t.id);
  assert.equal(u.fund, 'Cheltuieli'); assert.equal(u.src, 'wallet', 'rămâne plata importată');
});

test('Modificare: un venit își poate schimba tipul și se reîmparte', () => {
  const s = FC.emptyState();
  const t = FC.addTx(s, { kind: 'income', sub: 'Salariu', amount: 1000, date: '2026-01-02T10:00' });
  const extra = s.settings.incomeTypes.find((x) => x !== 'Salariu');
  FC.updateTx(s, t.id, { amount: 1000, sub: extra, note: '', date: t.date });
  const u = s.tx.find((x) => x.id === t.id) || s.tx[0];
  assert.equal(u.sub, extra); assert.deepEqual(u.alloc, FC.incomeAlloc(FC.emptyState(), 1000, extra));
  assert.equal(s.tx.length, 1);
});
