const test = require('node:test');
const assert = require('node:assert/strict');
const FC = require('../core.js');

/* Date inventate. */
function st() {
  const s = FC.emptyState();
  FC.fundSetBalance(s, 'Investiții', 5000, '2026-01-01T10:00');
  return s;
}

test('Dobânzile implicite sunt cele BT (la scadență și lunar)', () => {
  const s = FC.emptyState();
  assert.equal(FC.depositRate(s, 12, 'maturity'), 0.054);
  assert.equal(FC.depositRate(s, 3, 'monthly'), 0.045);
  assert.equal(FC.depositRate(s, 1, 'monthly'), null, 'pe o lună dobânda e doar la scadență');
  assert.equal(FC.addMonths('2026-01-31', 1), '2026-02-28');
});

test('Depozit nou: banii pleacă din fond, scadența se calculează, dobânda netă pe zile', () => {
  const s = st();
  const d = FC.depositAdd(s, { amount: 1000, months: 12, apr: 0.054, start: '2026-01-10', fund: 'Investiții', name: 'Depozit test' });
  assert.equal(d.end, '2027-01-10');
  assert.equal(FC.balances(s)['Investiții'], 4000);
  assert.equal(FC.depositsBalance(s), 1000);
  const full = FC.depositInterest(d);
  assert.equal(full.days, 365); assert.equal(full.gross, 54); assert.equal(full.net, 48.6);
  assert.equal(FC.depositInterest(d, '2026-07-10').days, 181);
  const sum = FC.depositsSummary(s, '2026-07-10T12:00');
  assert.equal(sum.total, 1000); assert.equal(sum.atEnd, 48.6); assert.ok(sum.accrued > 0 && sum.accrued < 48.6);
  assert.equal(FC.netWorth(s).net, 5000, 'valoarea totală nu se schimbă la constituire');
});

test('Modificare: sumă, dobândă și data dobânzii, cu tranzacția din fond actualizată', () => {
  const s = st();
  const d = FC.depositAdd(s, { amount: 1000, months: 6, apr: 0.05, start: '2026-01-10' });
  FC.depositEdit(s, d.id, { amount: 1500, apr: 0.052, end: '2026-07-15' });
  const x = s.deposits[0];
  assert.equal(x.amount, 1500); assert.equal(x.apr, 0.052); assert.equal(x.end, '2026-07-15');
  assert.equal(FC.balances(s)['Investiții'], 3500);
  assert.throws(() => FC.depositEdit(s, d.id, { end: '2026-01-01' }), /după data constituirii/);
});

test('Scadență cu retragere: principal + dobânda reală se întorc în fond, dobânda intră la venit pasiv', () => {
  const s = st();
  const d = FC.depositAdd(s, { amount: 1000, months: 3, apr: 0.0475, start: '2026-01-10' });
  FC.depositClose(s, d.id, { interest: 10.5, date: '2026-04-10', action: 'withdraw' });
  assert.equal(FC.balances(s)['Investiții'], 5010.5);
  assert.equal(FC.depositsBalance(s), 0);
  const pi = FC.passiveIncome(s, '2026-04-01T00:00', '2026-05-01T00:00');
  assert.equal(pi.deposits, 10.5); assert.equal(pi.total, 10.5);
  FC.depositReopen(s, d.id);
  assert.equal(FC.balances(s)['Investiții'], 4000); assert.equal(s.deposits[0].status, 'active');
});

test('Prelungire: cu dobânda capitalizată sau plătită în fond', () => {
  const s = st();
  const d = FC.depositAdd(s, { amount: 1000, months: 1, apr: 0.042, start: '2026-01-10' });
  const r = FC.depositClose(s, d.id, { date: '2026-02-10', action: 'renew', capitalize: true });
  assert.equal(r.next.amount, 1000 + r.closed.interest); assert.equal(r.next.start, '2026-02-10'); assert.equal(r.next.end, '2026-03-10');
  assert.equal(FC.balances(s)['Investiții'], 4000, 'cu capitalizare nu intră nimic în fond');
  const r2 = FC.depositClose(s, r.next.id, { interest: 3, date: '2026-03-10', action: 'renew', capitalize: false });
  assert.equal(r2.next.amount, r.next.amount); assert.equal(FC.balances(s)['Investiții'], 4003);
  assert.throws(() => FC.depositReopen(s, d.id), /deja închisă/);
  FC.depositDelete(s, r2.next.id);
  assert.equal(s.deposits.find((x) => x.id === r.next.id).status, 'active', 'ștergerea prelungirii redeschide depozitul dinainte');
  assert.equal(FC.balances(s)['Investiții'], 4000);
});

test('Ștergerea tranzacției din istoric șterge depozitul cu tot cu închiderea', () => {
  const s = st();
  const d = FC.depositAdd(s, { amount: 800, months: 6, apr: 0.05, start: '2026-01-10' });
  FC.depositClose(s, d.id, { interest: 15, date: '2026-07-10', action: 'withdraw' });
  const t = s.tx.find((x) => x.link === d.id && x.kind === 'invest');
  FC.deleteTx(s, t.id);
  assert.equal(s.deposits.length, 0); assert.equal(s.tx.filter((x) => x.link === d.id).length, 0);
  assert.equal(FC.balances(s)['Investiții'], 5000);
});

test('Venit pasiv: tipul de venit Pasiv / Honeygain intră la venit pasiv', () => {
  const s = FC.emptyState();
  s.settings.incomeTypes.push('Pasiv'); s.settings.splits.Pasiv = { 'Cheltuieli': 100 };
  FC.addTx(s, { kind: 'income', sub: 'Pasiv', amount: 25, date: '2026-03-05T10:00' });
  FC.addTx(s, { kind: 'income', sub: 'Salariu', amount: 3000, date: '2026-03-05T10:00' });
  const pi = FC.passiveIncome(s, '2026-03-01T00:00', '2026-04-01T00:00');
  assert.equal(pi.apps, 25); assert.equal(pi.total, 25);
  assert.equal(FC.isPassiveType(s, 'Honeygain'), true); assert.equal(FC.isPassiveType(s, 'Salariu'), false);
  s.settings.passiveTypes = ['Extra'];
  assert.equal(FC.isPassiveType(s, 'Extra'), true);
});

test('Backup vechi fără depozite se încarcă; cu depozite se păstrează', () => {
  const old = JSON.parse(JSON.stringify(st())); delete old.deposits; delete old.settings.depositRates;
  const re = FC.validateBackup(old);
  assert.deepEqual(re.deposits, []); assert.equal(FC.depositRate(re, 12, 'maturity'), 0.054);
  FC.depositAdd(re, { amount: 100, months: 3, apr: 0.0475, start: '2026-01-10' });
  const back = FC.validateBackup(JSON.parse(JSON.stringify(re)));
  assert.equal(back.deposits.length, 1); assert.equal(FC.depositsBalance(back), 100);
});
