/* Fonduri — logica de bază (fără interfață). Toate calculele pleacă din evenimentele salvate. */
(function (root) {
  'use strict';

  const DEFAULT_FUNDS = [
    { name: 'Cheltuieli', color: '#FF6961', icon: 'cart' }, { name: 'Datorii', color: '#E3B341', icon: 'receipt' },
    { name: 'Achiziție', color: '#F5883F', icon: 'bag' }, { name: 'Investiții', color: '#6FCF97', icon: 'invest' },
    { name: 'Reward', color: '#B768A2', icon: 'gift' }, { name: 'Rezervă', color: '#4B9CD3', icon: 'shield' }
  ];
  const FUNDS = DEFAULT_FUNDS.map((f) => f.name);
  const FUND_COLORS = {}; DEFAULT_FUNDS.forEach((f) => { FUND_COLORS[f.name] = f.color; });
  const PALETTE = ['#FF6961', '#E3B341', '#F5883F', '#6FCF97', '#B768A2', '#4B9CD3', '#4FD1C5', '#8F7CF0', '#F2A0C4', '#C9CCD8'];
  const INCOME_TYPES = ['Salariu', 'Extra'];
  const CATEGORIES = ['Mâncare', 'Ieșiri', 'Transport', 'Casă', 'Facturi', 'Abonamente', 'Sănătate',
    'Haine', 'Echipament', 'Animal de companie', 'Cadouri', 'Altele'];
  const DENOMS = [
    { id: '20lei', label: '20 lei', value: 20, cur: 'RON' },
    { id: '500lei', label: '500 lei', value: 500, cur: 'RON' },
    { id: 'eur', label: 'Euro', value: 1, cur: 'EUR' }
  ];

  /* Reguli de început pentru plățile din Wallet: lanțuri naționale, editabile în Setări → Plăți automate. */
  const PAY_RULES = [
    ['LIDL', 'Mâncare'], ['KAUFLAND', 'Mâncare'], ['MEGA IMAGE', 'Mâncare'], ['PROFI', 'Mâncare'], ['CARREFOUR', 'Mâncare'],
    ['AUCHAN', 'Mâncare'], ['PENNY', 'Mâncare'], ['UBER', 'Transport'], ['BOLT', 'Transport'], ['CATENA', 'Sănătate'],
    ['DR MAX', 'Sănătate'], ['HELP NET', 'Sănătate'], ['SENSIBLU', 'Sănătate'], ['PRIMARK', 'Haine'], ['MR DIY', 'Casă'],
    ['DEDEMAN', 'Casă'], ['IKEA', 'Casă'], ['JYSK', 'Casă']
  ];
  function defaultPay() {
    return { mainCard: '', cards: [], warnDays: 3, rules: PAY_RULES.map((r, i) => ({ id: 'r' + i, m: r[0], cat: r[1], fund: null, auto: true })) };
  }

  function defaultSettings() {
    return {
      splits: {
        'Salariu': { 'Cheltuieli': 0.70, 'Datorii': 0.10, 'Achiziție': 0.10, 'Investiții': 0.10, 'Reward': 0, 'Rezervă': 0 },
        'Extra':   { 'Cheltuieli': 0.50, 'Datorii': 0.10, 'Achiziție': 0.20, 'Investiții': 0.10, 'Reward': 0.10, 'Rezervă': 0 }
      },
      negPriority: 0.5,            // partea din fiecare venit care merge întâi în fondurile pe minus
      categories: CATEGORIES.slice(),
      pay: defaultPay(),           // plăți din Wallet: card principal, reguli, atenționare
      eurRate: 5,                  // 1 € = 5 lei (regula ta)
      cashOrder: ['Rezervă', 'Achiziție', 'Investiții'],
      binance: { cardFee: 0.036, tradeFee: 0.001, bnbDiscount: 0.25, payFeeInBnb: true, cryptoFund: 'Investiții' },
      savings: { name: 'Cont de economii', apr: 0.0275, tax: 0.10, fund: 'Investiții', payDay: 1, setupThrough: null },
      // dobânzile depozitelor la termen în lei (BT, verificate pe 11.12.2026); m = la scadență, l = plătită lunar. Se pot schimba din aplicație.
      depositRates: { bank: 'BT', date: '2026-12-11', m: { 1: 0.042, 3: 0.0475, 6: 0.05, 12: 0.054, 24: 0.0585, 36: 0.0625 }, l: { 3: 0.045, 6: 0.0475, 12: 0.0525 } },
      lock: { enabled: false, credId: null },
      discreet: false,
      lastExport: null,
      funds: DEFAULT_FUNDS.map((f) => Object.assign({ archived: false }, f)),
      incomeTypes: INCOME_TYPES.slice(),
      expenseFund: 'Cheltuieli',          // de unde pleacă o cheltuială obișnuită
      denoms: DENOMS.map((d) => Object.assign({}, d)),
      name: '',
      profile: { pet: '', bank: '', exchange: 'Binance' },   // le alegi la prima pornire, le schimbi din Setări
      setupDone: false,
      eurGainType: 'Extra',                // venitul în care intră câștigul de la schimbul de euro
      live: { enabled: true },             // prețuri crypto în timp real
      lockAfterMin: 2,                     // după câte minute în fundal cere Face ID din nou
      exportRemindDays: 7,
      home: { hero: true, negWarn: true, mini: true, month: true, compare: true, goal: true, funds: true, recent: true, recentCount: 6 },
      available: ['Cheltuieli', 'Datorii', 'Achiziție', 'Investiții', 'Reward'],   // „bani disponibili” pe Acasă (Rezerva nu intră)
      monthStart: 1,                       // ziua din lună de la care începe luna ta financiară
      theme: { accent: 'mov', bg: 'denim', size: 'normal' },
      startTab: 'home',
      homeRange: 90,
      currency: { main: 'RON', sub: 'USD', zones: {} }   // cum se afișează sumele din Investiții: principală + una mai mică ('' = fără); zones: crypto / savings cu valuta lor
    };
  }

  function emptyState() {
    return {
      v: 1,
      settings: defaultSettings(),
      tx: [],          // mișcări de bani în lei (fonduri)
      crypto: [],      // depuneri, tranzacții, retrageri, recompense, poziții de start
      cash: [],        // bancnote și euro puși deoparte
      savings: [],     // contul de economii
      deposits: [],    // depozite la termen (Locked): sumă, perioadă, dobândă, data scadenței (1.16.0)
      earn: [],        // poziții Binance Earn (până la 1.15.0; după primul raport rămân doar ca istoric)
      earnReport: null, // Earn din rapoarte: ultimul raport, soldurile și perioada (1.15.0)
      recurring: [],   // plăți recurente
      shortcuts: [],   // scurtături salvate manual
      goals: [],       // obiective: { id, name, fund, target, by, done }
      inbox: [],       // plăți din Wallet care așteaptă aprobarea ta
      paySeen: [],     // id-urile plăților deja primite (nu le iau de două ori)
      hist: {},        // prețuri de închidere pe zile: { SOL: { 'YYYY-MM-DD': 171.2 }, _ts: ... }
      snapshots: {},   // avere netă pe zile: { 'YYYY-MM-DD': lei }
      prices: {},      // { BTC: { p, ch, ts } }
      fx: { usdRon: null, ts: 0, byDate: {} }
    };
  }

  /* ---------- utilitare ---------- */
  let _idc = 0;
  function uid() { return Date.now().toString(36) + (++_idc).toString(36) + Math.random().toString(36).slice(2, 6); }
  const r2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function localISO(d) {
    d = d || new Date();
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + 'T' + pad(d.getHours()) + ':' + pad(d.getMinutes());
  }
  const dayOf = (iso) => String(iso).slice(0, 10);
  const exName = (state) => ((state.settings.profile || {}).exchange || 'exchange');
  const monthOf = (iso) => String(iso).slice(0, 7);
  /* fondurile vin din setări (le poți redenumi, adăuga, arhiva) */
  const fundNames = (state) => (state.settings.funds || []).map((f) => f.name);
  const activeFunds = (state) => (state.settings.funds || []).filter((f) => !f.archived).map((f) => f.name);
  function fundInfo(state, name) { return (state.settings.funds || []).find((f) => f.name === name) || { name, color: '#C9CCD8', icon: 'funds' }; }
  function zeroFunds(state) { const o = {}; fundNames(state).forEach((f) => { o[f] = 0; }); return o; }
  function byDate(a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : 0; }

  /* ---------- fonduri ---------- */
  function balances(state, uptoISO) {
    const b = zeroFunds(state);
    state.tx.forEach((t) => {
      if (uptoISO && t.date > uptoISO) return;
      Object.keys(t.alloc || {}).forEach((f) => { if (b[f] !== undefined) b[f] += t.alloc[f]; });
    });
    Object.keys(b).forEach((f) => { b[f] = r2(b[f]); });
    return b;
  }
  function fundsTotal(b) { return r2(Object.keys(b).reduce((s, f) => s + (b[f] || 0), 0)); }

  /* Împarte un venit: întâi partea de prioritate merge în fondurile pe minus (proporțional cu golul),
     restul se împarte după procentele tipului de venit. */
  function incomeAlloc(state, amount, type, atISO) {
    return allocWith(state, balances(state, atISO), amount, type);
  }
  // aceeași împărțire, dar pe soldurile date (folosită și de calculatorul de venit)
  function allocWith(state, b, amount, type) {
    const s = state.settings;
    const split = s.splits[type];
    if (!split) throw new Error('Tip de venit necunoscut: ' + type);
    const FUNDS = activeFunds(state);
    const alloc = zeroFunds(state);
    const deficits = FUNDS.filter((f) => b[f] < 0).map((f) => ({ f, gap: -b[f] }));
    let rest = amount;
    if (deficits.length && s.negPriority > 0) {
      const prio = amount * s.negPriority;
      const totalGap = deficits.reduce((x, d) => x + d.gap, 0);
      const usable = Math.min(prio, totalGap);
      deficits.forEach((d) => { alloc[d.f] += usable * (d.gap / totalGap); });
      rest = amount - usable;
    }
    const sum = FUNDS.reduce((x, f) => x + (split[f] || 0), 0) || 1;
    FUNDS.forEach((f) => { alloc[f] += rest * ((split[f] || 0) / sum); });
    // rotunjim, iar diferența de bani mărunți o punem la fondul cel mai mare
    const out = {};
    Object.keys(alloc).forEach((f) => { if (Math.abs(alloc[f]) > 0.0001) out[f] = r2(alloc[f]); });
    const diff = r2(amount - Object.values(out).reduce((x, v) => x + v, 0));
    if (diff !== 0) {
      const big = Object.keys(out).sort((a, c) => out[c] - out[a])[0];
      if (big) out[big] = r2(out[big] + diff);
    }
    return out;
  }

  /* Calculator: cât trebuie să câștigi ca să ajungă `target` lei în fondul ales.
     Folosește exact împărțirea reală (inclusiv partea care merge întâi în fondurile pe minus).
     p: { target, fund, type, base: [{ type, amount }] }  base = venituri pe care le primești sigur înainte.
     Nu salvează nimic. */
  function incomeNeeded(state, p) {
    const fund = p.fund || state.settings.expenseFund || 'Cheltuieli';
    const target = r2(parseFloat(p.target) || 0);
    const b = Object.assign({}, balances(state));
    if (!(fund in b)) throw new Error('Fond necunoscut: ' + fund);
    const add = (al) => Object.keys(al).forEach((f) => { b[f] = r2((b[f] || 0) + al[f]); });
    const now = r2(b[fund] || 0);
    const baseOut = [];
    (p.base || []).forEach((x) => {
      const amt = r2(parseFloat(x.amount) || 0);
      if (!(amt > 0)) return;
      const al = allocWith(state, b, amt, x.type); add(al);
      baseOut.push({ type: x.type, amount: amt, toFund: r2(al[fund] || 0), alloc: al });
    });
    const have = r2(b[fund] || 0), missing = r2(Math.max(0, target - have));
    const res = { fund, target, now, have, missing, base: baseOut, type: p.type, need: 0, alloc: {}, possible: true };
    if (!(missing > 0)) return res;
    const gets = (cents) => { const al = allocWith(state, b, cents / 100, p.type); return { al, v: r2(al[fund] || 0) }; };
    let hi = Math.max(1, Math.round(missing * 100));
    let g = gets(hi), guard = 0;
    while (g.v < missing && guard++ < 40) { hi *= 2; g = gets(hi); }
    if (g.v < missing) { res.possible = false; return res; }
    let lo = 0;                                        // gets(lo) < missing, gets(hi) >= missing
    while (hi - lo > 1) { const mid = Math.floor((lo + hi) / 2); if (gets(mid).v >= missing) hi = mid; else lo = mid; }
    const fin = gets(hi);
    res.need = hi / 100; res.alloc = fin.al;
    return res;
  }

  /* Creează o tranzacție de fond. kind: income | expense | fund | transfer | invest | divest | adjust */
  function makeTx(state, p) {
    const amount = r2(Math.abs(parseFloat(p.amount) || 0));
    if (!(amount > 0) && p.kind !== 'adjust') throw new Error('Suma trebuie să fie mai mare ca 0.');
    const t = {
      id: p.id || uid(), date: p.date || localISO(), kind: p.kind, amount,
      sub: p.sub || null, cat: p.cat || null, fund: p.fund || null, to: p.to || null,
      note: p.note || '', src: p.src || null, link: p.link || null, eur: p.eur || null
    };
    if (p.kind === 'income') t.alloc = p.alloc || incomeAlloc(state, amount, p.sub, t.date);
    else if (p.kind === 'expense') t.alloc = { [p.fund || state.settings.expenseFund || 'Cheltuieli']: -amount };
    else if (p.kind === 'fund' || p.kind === 'invest') t.alloc = { [p.fund]: -amount };
    else if (p.kind === 'divest') t.alloc = { [p.fund]: amount };
    else if (p.kind === 'transfer') {
      if (!p.fund || !p.to || p.fund === p.to) throw new Error('Alege două fonduri diferite.');
      t.alloc = { [p.fund]: -amount, [p.to]: amount };
    } else if (p.kind === 'adjust') t.alloc = p.alloc || {};
    else throw new Error('Tip necunoscut: ' + p.kind);
    if (p.kind === 'expense' && !t.fund) t.fund = state.settings.expenseFund || 'Cheltuieli';
    return t;
  }
  function addTx(state, p) { const t = makeTx(state, p); state.tx.push(t); state.tx.sort(byDate); return t; }

  /* La editare păstrăm aceeași împărțire, doar o scalăm la noua sumă (veniturile nu se recalculează). */
  function updateTx(state, id, patch) {
    const i = state.tx.findIndex((t) => t.id === id);
    if (i < 0) throw new Error('Tranzacția nu mai există.');
    const old = state.tx[i];
    const merged = Object.assign({}, old, patch);
    let t;
    if (old.kind === 'income' && patch.amount != null && (!patch.sub || patch.sub === old.sub)) {
      const k = (parseFloat(patch.amount) || 0) / (old.amount || 1);
      const alloc = {};
      Object.keys(old.alloc).forEach((f) => { alloc[f] = r2(old.alloc[f] * k); });
      t = makeTx(state, Object.assign({}, merged, { alloc }));
    } else if (old.kind === 'income' && patch.sub && patch.sub !== old.sub) {
      state.tx.splice(i, 1);
      t = makeTx(state, Object.assign({}, merged, { alloc: null }));
      state.tx.push(t); state.tx.sort(byDate);
      return t;
    } else {
      t = makeTx(state, Object.assign({}, merged, { alloc: old.kind === 'adjust' ? old.alloc : null }));
    }
    t.id = old.id;
    state.tx[i] = t; state.tx.sort(byDate);
    return t;
  }
  function deleteTx(state, id) {
    const t = state.tx.find((x) => x.id === id);
    if (!t) return;
    if (t.link) {
      // ștergem și evenimentul legat (depunere crypto, economii, schimb euro)
      const isDep = (state.deposits || []).some((d) => d.id === t.link);
      ['crypto', 'savings', 'cash', 'deposits'].forEach((k) => { state[k] = (state[k] || []).filter((e) => e.id !== t.link); });
      if (isDep) state.tx = state.tx.filter((x) => x.link !== t.link);   // depozitul are și tranzacția de închidere: pleacă împreună
    }
    state.tx = state.tx.filter((x) => x.id !== id);
  }

  /* ---------- plăți din Wallet (Apple Pay) ----------
     Scurtătura trimite cardul, comerciantul și suma. Pe cardul principal, un comerciant cu regulă automată
     intră direct ca cheltuială; restul (alt card, comerciant necunoscut, altă monedă) așteaptă în inbox. */
  function payNorm(s) { return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/[^A-Z0-9]/g, ''); }
  function payRuleFor(state, merchant) {
    const m = payNorm(merchant); let best = null;
    (state.settings.pay.rules || []).forEach((r) => { const k = payNorm(r.m); if (k && m.indexOf(k) >= 0 && (!best || k.length > payNorm(best.m).length)) best = r; });
    return best;
  }
  function payIsMain(state, card) { const k = payNorm(state.settings.pay.mainCard); return !!k && payNorm(card).indexOf(k) >= 0; }
  function payCat(state, c) { return state.settings.categories.indexOf(c) >= 0 ? c : (state.settings.categories.indexOf('Altele') >= 0 ? 'Altele' : state.settings.categories[0]); }
  function payFund(state, f) { return f && fundNames(state).indexOf(f) >= 0 ? f : null; }
  /* suma vine din Wallet ca text: „12,50 RON”, „18,00 US$”, „1.234,56 lei”, „€5.00” */
  function payAmount(v) {
    if (typeof v === 'number') return { amount: v, cur: null };
    let s = String(v || '').replace(/\s| /g, '');
    const cur = /US\$|USD|\$/i.test(s) ? 'USD' : /EUR|€/i.test(s) ? 'EUR' : /RON|LEI/i.test(s) ? 'RON' : null;
    s = s.replace(/[^0-9.,-]/g, '');
    const lc = Math.max(s.lastIndexOf(','), s.lastIndexOf('.'));
    if (lc >= 0 && s.length - lc - 1 <= 2) s = s.slice(0, lc).replace(/[.,]/g, '') + '.' + s.slice(lc + 1);
    else s = s.replace(/[.,]/g, '');
    return { amount: Math.abs(parseFloat(s) || 0), cur };
  }
  function payDup(state, it) {
    const day = it.date.slice(0, 10);
    return state.tx.some((t) => t.kind === 'expense' && t.src !== 'wallet' && t.date.slice(0, 10) === day && Math.abs(t.amount - it.amount) < 0.005);
  }
  function payIngest(state, items) {
    const P = state.settings.pay, res = { auto: [], pending: [], skipped: 0 };
    (Array.isArray(items) ? items : []).forEach((raw) => {
      if (!raw || typeof raw !== 'object') { res.skipped++; return; }
      const id = String(raw.id || '').slice(0, 64);
      if (!/^[\w.:-]{6,64}$/.test(id) || state.paySeen.indexOf(id) >= 0) { res.skipped++; return; }
      const a = payAmount(raw.amount);
      const merchant = String(raw.merchant || '').replace(/\s+/g, ' ').trim().slice(0, 80) || 'Plată fără nume';
      const card = String(raw.card || '').replace(/\s+/g, ' ').trim().slice(0, 60);
      const cur = String(raw.cur || a.cur || 'RON').toUpperCase().slice(0, 3);
      if (!(a.amount > 0) || a.amount > 1e6) { res.skipped++; return; }
      const d = /^\d{4}-\d\d-\d\dT\d\d:\d\d/.test(raw.date || '') ? String(raw.date).slice(0, 16) : localISO();
      state.paySeen.push(id); if (state.paySeen.length > 1000) state.paySeen.splice(0, state.paySeen.length - 1000);
      if (card && P.cards.indexOf(card) < 0) { P.cards.push(card); if (P.cards.length > 12) P.cards.shift(); }
      const rule = payRuleFor(state, merchant), main = payIsMain(state, card);
      const it = { id, date: d, merchant, card, amount: r2(a.amount), cur, got: localISO() };
      const noCard = !payNorm(card) || !payNorm(P.mainCard);   // fără card trimis sau fără card principal ales: regulile automate se aplică oricum
      if ((main || noCard) && rule && rule.auto && cur === 'RON') {
        const t = addTx(state, { kind: 'expense', cat: payCat(state, rule.cat), fund: payFund(state, rule.fund), amount: it.amount, date: d, note: merchant, src: 'wallet' });
        res.auto.push(t); return;
      }
      it.cat = rule ? payCat(state, rule.cat) : null; it.fund = rule ? payFund(state, rule.fund) : null;
      it.dup = cur === 'RON' && payDup(state, it);
      it.why = cur !== 'RON' ? 'cur' : !main && !noCard ? 'card' : rule ? 'manual' : 'new';
      state.inbox.push(it); res.pending.push(it);
    });
    state.inbox.sort(byDate);
    return res;
  }
  /* Aprob o plată: devine cheltuială din fondul ales. remember=true: comerciantul trece la reguli (automat pe cardul principal). */
  function payApprove(state, id, o) {
    const it = state.inbox.find((x) => x.id === id); if (!it) throw new Error('Plata nu mai e în listă.');
    if (it.cur !== 'RON') throw new Error('Plata e în ' + it.cur + '. Treci-o ca depunere crypto sau șterge-o.');
    const cat = payCat(state, o.cat), fund = payFund(state, o.fund);
    if (!fund) throw new Error('Alege fondul.');
    const t = addTx(state, { kind: 'expense', cat, fund, amount: it.amount, date: it.date, note: it.merchant, src: 'wallet' });
    if (o.remember) payRemember(state, it.merchant, cat, fund);
    state.inbox = state.inbox.filter((x) => x.id !== id);
    return t;
  }
  function payRemember(state, merchant, cat, fund) {
    const rules = state.settings.pay.rules, k = payNorm(merchant);
    let r = rules.find((x) => payNorm(x.m) === k);
    if (!r) { r = { id: uid(), m: String(merchant).toUpperCase().slice(0, 40), cat, fund: fund || null, auto: true }; rules.push(r); }
    else Object.assign(r, { cat, fund: fund || null, auto: true });
    return r;
  }
  function payDismiss(state, id) { state.inbox = state.inbox.filter((x) => x.id !== id); }
  function payOverdue(state) {
    const lim = Date.now() - (state.settings.pay.warnDays || 3) * 864e5;
    return state.inbox.filter((x) => new Date(x.got || x.date).getTime() < lim);
  }

  /* ---------- pușculița (bancnote + euro) ---------- */
  function cashSummary(state) {
    const denoms = state.settings.denoms || DENOMS;
    const counts = {}; denoms.forEach((d) => { counts[d.id] = 0; });
    state.cash.forEach((e) => { if (counts[e.denom] !== undefined) counts[e.denom] += e.count; });
    const rate = state.settings.eurRate;
    const items = denoms.map((d) => ({
      id: d.id, label: d.label, cur: d.cur, count: r2(counts[d.id]),
      lei: r2(d.cur === 'EUR' ? counts[d.id] * d.value * rate : counts[d.id] * d.value)
    }));
    const total = r2(items.reduce((x, i) => x + i.lei, 0));
    // Împărțim automat cash-ul pe fonduri: întâi ordinea ta, apoi restul fondurilor (fără Cheltuieli).
    const b = balances(state);
    const act = activeFunds(state);
    const order = state.settings.cashOrder.filter((f) => act.indexOf(f) >= 0)
      .concat(act.filter((f) => f !== state.settings.expenseFund && state.settings.cashOrder.indexOf(f) < 0));
    const perFund = {};
    let left = total;
    order.forEach((f) => {
      if (left <= 0) return;
      const take = Math.min(left, Math.max(0, b[f]));
      if (take > 0) { perFund[f] = r2(take); left -= take; }
    });
    return { items, total, perFund, uncovered: r2(Math.max(0, left)) };
  }
  function addCash(state, denom, count, note, date) {
    const e = { id: uid(), date: date || localISO(), denom, count: parseFloat(count) || 0, note: note || '' };
    state.cash.push(e); return e;
  }
  /* Schimbi euro în lei: diferența față de cursul tău merge la venitul ales în Setări (sau la cheltuieli, dacă pierzi). */
  function exchangeEur(state, eur, leiReceived, date) {
    eur = parseFloat(eur) || 0; leiReceived = parseFloat(leiReceived) || 0;
    const it = cashSummary(state).items.find((i) => i.cur === 'EUR' && i.id === 'eur') || cashSummary(state).items.find((i) => i.cur === 'EUR');
    const held = it ? it.count : 0;
    if (eur <= 0 || eur > held + 1e-9) throw new Error('Ai doar ' + held + ' € în pușculiță.');
    const e = { id: uid(), date: date || localISO(), denom: it.id, count: -eur, note: 'Schimb în lei: ' + leiReceived + ' lei' };
    state.cash.push(e);
    const diff = r2(leiReceived - eur * state.settings.eurRate);
    if (diff > 0) addTx(state, { kind: 'income', sub: state.settings.incomeTypes.indexOf(state.settings.eurGainType) >= 0 ? state.settings.eurGainType : state.settings.incomeTypes[state.settings.incomeTypes.length - 1], amount: diff, date: e.date, note: 'Câștig la schimbul a ' + eur + ' €', src: 'cash', link: e.id });
    else if (diff < 0) addTx(state, { kind: 'expense', cat: 'Altele', amount: -diff, date: e.date, note: 'Pierdere la schimbul a ' + eur + ' €', src: 'cash', link: e.id });
    return { event: e, diff };
  }

  /* ---------- crypto ---------- */
  /* Depunere în Binance: tu scrii $ și lei din SMS; restul se calculează. */
  function cryptoDeposit(state, p) {
    const s = state.settings.binance;
    const usd = parseFloat(p.usd) || 0;
    if (!(usd > 0)) throw new Error('Scrie suma în $.');
    const fee = p.fee != null ? parseFloat(p.fee) : s.cardFee;
    const received = p.received != null && p.received !== '' ? parseFloat(p.received) : r2(usd * (1 - fee) * 1e6) / 1e6;
    let lei = parseFloat(p.lei);
    const ref = p.refRate ? parseFloat(p.refRate) : null;
    let estimated = false;
    if (!(lei > 0)) {
      if (!ref) throw new Error('Scrie suma în lei din SMS (nu am cursul zilei).');
      lei = r2(usd * ref * 1.009); estimated = true;     // marja obișnuită a unei bănci, corectezi oricând
    }
    const e = { id: uid(), kind: 'deposit', date: p.date || localISO(), usd, received, lei: r2(lei), refRate: ref, fee, estimated, note: p.note || '' };
    state.crypto.push(e);
    addTx(state, { kind: 'invest', fund: s.cryptoFund, amount: e.lei, date: e.date, cat: 'Crypto', note: 'Depunere ' + exName(state) + ' ' + usd + ' $', src: 'crypto', link: e.id });
    return e;
  }
  /* Cumpărare / vânzare pe Spot. Fee-ul în BNB se calculează automat dacă nu îl scrii. */
  function cryptoTrade(state, p) {
    const s = state.settings.binance;
    const coin = String(p.coin || '').trim().toUpperCase();
    const qty = parseFloat(p.qty) || 0, usd = parseFloat(p.usd) || 0;
    if (!coin) throw new Error('Alege moneda.');
    if (!(qty > 0) || !(usd > 0)) throw new Error('Scrie cantitatea și suma în $.');
    const feeRate = s.tradeFee * (s.payFeeInBnb ? (1 - s.bnbDiscount) : 1);
    let feeUsd = p.feeUsd != null && p.feeUsd !== '' ? parseFloat(p.feeUsd) : r2(usd * feeRate * 1e6) / 1e6;
    let feeQty = null, feeAsset = s.payFeeInBnb ? 'BNB' : (p.side === 'buy' ? coin : 'USD');
    if (feeAsset === 'BNB') {
      const bnb = p.bnbPrice || (state.prices.BNB && state.prices.BNB.p);
      feeQty = bnb ? feeUsd / bnb : null;
    }
    if (p.side === 'sell') {
      const pos = cryptoReplay(state).coins[coin];
      if (!pos || pos.qty + 1e-12 < qty) throw new Error('Nu ai destul ' + coin + ' (ai ' + (pos ? +pos.qty.toFixed(8) : 0) + ').');
    }
    const e = { id: uid(), kind: 'trade', side: p.side === 'sell' ? 'sell' : 'buy', date: p.date || localISO(), coin, qty, usd, feeUsd, feeQty, feeAsset, note: p.note || '' };
    state.crypto.push(e);
    return e;
  }
  /* Convert (ca pe exchange): schimbi direct o monedă în alta, fără comision separat (costul e în curs).
     Din dolari (USDT/USDC) = o cumpărare fără fee; în dolari = o vânzare fără fee;
     monedă în monedă = vânzare + cumpărare la valoarea în $, iar costul în lei trece pe moneda nouă. */
  const isStable = (c) => ['USD', 'USDT', 'USDC'].includes(String(c || '').toUpperCase());
  function convertAvailable(state, coin, exceptId) {
    const st = exceptId ? Object.assign({}, state, { crypto: state.crypto.filter((x) => x.id !== exceptId) }) : state;
    const rp = cryptoReplay(st);
    coin = String(coin || '').trim().toUpperCase();
    if (isStable(coin)) return rp.stableUsd + ['USDT', 'USDC'].reduce((a, c) => a + (rp.coins[c] ? rp.coins[c].qty : 0), 0);
    return rp.coins[coin] ? rp.coins[coin].qty : 0;
  }
  function cryptoConvert(state, p) {
    const from = String(p.from || '').trim().toUpperCase(), to = String(p.to || '').trim().toUpperCase();
    const fromQty = parseFloat(p.fromQty) || 0, toQty = parseFloat(p.toQty) || 0;
    if (!from || !to) throw new Error('Alege din ce monedă și în ce monedă convertești.');
    if (!/^[A-Z0-9]{2,20}$/.test(from) || !/^[A-Z0-9]{2,20}$/.test(to)) throw new Error('Numele monedei nu e valid.');
    if (from === to || (isStable(from) && isStable(to))) throw new Error('Alege două monede diferite (între USDT și USDC nu se schimbă portofoliul).');
    if (!(fromQty > 0) || !(toQty > 0)) throw new Error('Scrie cât dai și cât primești.');
    let usd = isStable(from) ? fromQty : isStable(to) ? toQty : parseFloat(p.usd) || 0;
    if (!(usd > 0)) throw new Error('Scrie valoarea în $ a schimbului.');
    const have = convertAvailable(state, from);
    if (have + 1e-9 < fromQty) throw new Error('Nu ai destul ' + from + ' (ai ' + +have.toFixed(8) + ').');
    const e = { id: uid(), kind: 'convert', date: p.date || localISO(), from, fromQty, coin: to, qty: toQty, usd: Math.round(usd * 1e8) / 1e8, note: p.note || '' };
    const keep = state.crypto.slice();
    state.crypto.push(e);
    try { cryptoCheck(state); } catch (err) { state.crypto = keep; throw err; }
    return e;
  }
  function cryptoWithdraw(state, p) {
    const usd = parseFloat(p.usd) || 0, lei = parseFloat(p.lei) || 0;
    if (!(usd > 0) || !(lei > 0)) throw new Error('Scrie suma în $ și cât a intrat în lei.');
    const e = { id: uid(), kind: 'withdraw', date: p.date || localISO(), usd, lei: r2(lei), fund: p.fund || 'Investiții', note: p.note || '' };
    state.crypto.push(e);
    addTx(state, { kind: 'divest', fund: e.fund, amount: e.lei, date: e.date, cat: 'Crypto', note: 'Retragere din ' + exName(state) + ' ' + usd + ' $', src: 'crypto', link: e.id });
    return e;
  }
  function cryptoReward(state, p) {
    const coin = String(p.coin || '').toUpperCase(), qty = parseFloat(p.qty) || 0;
    if (!coin || !(qty > 0)) throw new Error('Scrie moneda și cantitatea primită.');
    const e = { id: uid(), kind: 'reward', date: p.date || localISO(), coin, qty, note: p.note || 'Earn' };
    state.crypto.push(e); return e;
  }

  /* Modifici sau ștergi o cumpărare, vânzare, depunere ori retragere din istoric.
     Dacă schimbarea lasă o vânzare fără monede sau Earn-ul fără acoperire, nu se salvează nimic. */
  const EDITABLE = ['trade', 'deposit', 'withdraw', 'convert'];
  function cryptoCheck(state) {
    const ev = state.crypto.slice().sort(byDate);
    // După trecerea pe rapoarte, vânzările vechi nu se mai verifică: au fost verificate cu modelul vechi
    // (care socotea și Earn-ul estimat), iar cantitățile de după sunt aliniate cu exchange-ul.
    const R = state.earnReport && state.earnReport.mode === 'report' ? state.earnReport : null;
    const since = R && R.switchedAt ? R.switchedAt : null;
    ev.forEach((e) => {
      if (since && e.date < since) return;
      const isConv = e.kind === 'convert' && !isStable(e.from);
      if (!isConv && (e.kind !== 'trade' || e.side !== 'sell')) return;
      const coin = isConv ? e.from : e.coin, q = isConv ? e.fromQty : e.qty;
      // ce aveai chiar înainte de vânzare (replay-ul pune la 0 soldurile negative, așa că o scoatem pe ea)
      const before = cryptoReplay(Object.assign({}, state, { crypto: ev.filter((x) => x !== e && x.date <= e.date) }), e.date).coins[coin];
      const have = before ? before.qty : 0;
      if (isConv && have + 1e-9 < q) throw new Error('Convertul din ' + coin + ' din ' + e.date.slice(0, 10).split('-').reverse().join('.') + ' ar rămâne fără monede (ar lipsi ' + +(q - have).toFixed(8) + ' ' + coin + '). Modifică sau șterge întâi convertul.');
      if (isConv) return;
      if (have + 1e-9 < e.qty) throw new Error('Vânzarea de ' + e.coin + ' din ' + e.date.slice(0, 10).split('-').reverse().join('.') + ' ar rămâne fără monede (ar lipsi ' + +(e.qty - have).toFixed(8) + ' ' + e.coin + '). Modifică sau șterge întâi vânzarea.');
    });
    const rp = cryptoReplay(state), seen = {};
    state.earn.filter((x) => x.active !== false && !x.auto).forEach((x) => {
      const g = STABLES.includes(x.coin) ? 'USD' : x.coin;
      if (seen[g]) return; seen[g] = 1;
      const total = g === 'USD' ? rp.stableUsd + STABLES.reduce((a, c) => a + (rp.coins[c] ? rp.coins[c].qty : 0), 0) : (rp.coins[g] ? rp.coins[g].qty : 0);
      const res = state.earn.filter((y) => y.active !== false && !y.auto && (g === 'USD' ? STABLES.includes(y.coin) : y.coin === g)).reduce((a, y) => a + y.qty, 0);
      if (res > total + 1e-9) throw new Error('Ai ' + +res.toFixed(8) + ' ' + x.coin + ' în Earn, dar ar rămâne doar ' + +Math.max(0, total).toFixed(8) + ' în portofoliu. Scoate întâi din Earn sau corectează poziția.');
    });
  }
  function cryptoUndoable(state, f) {
    const keep = { crypto: state.crypto.slice(), tx: state.tx.slice(), earn: JSON.parse(JSON.stringify(state.earn)) };
    try { const r = f(); cryptoCheck(state); return r; }
    catch (err) { state.crypto = keep.crypto; state.tx = keep.tx; state.earn = keep.earn; throw err; }
  }
  function cryptoDeleteEvent(state, id) {
    const e = state.crypto.find((x) => x.id === id);
    if (!e || EDITABLE.indexOf(e.kind) < 0) throw new Error('Operațiunea nu se poate șterge de aici.');
    return cryptoUndoable(state, () => {
      state.crypto = state.crypto.filter((x) => x.id !== id);
      state.tx = state.tx.filter((t) => !(t.src === 'crypto' && t.link === id));
      return e;
    });
  }
  function cryptoEditEvent(state, id, p) {
    const old = state.crypto.find((x) => x.id === id);
    if (!old || EDITABLE.indexOf(old.kind) < 0) throw new Error('Operațiunea nu se poate modifica de aici.');
    return cryptoUndoable(state, () => {
      const oldTx = state.tx.find((t) => t.src === 'crypto' && t.link === id);
      state.crypto = state.crypto.filter((x) => x.id !== id);
      state.tx = state.tx.filter((t) => !(t.src === 'crypto' && t.link === id));
      const q = Object.assign({ note: old.note }, p);
      if (old.kind === 'trade' && old.feeQty && old.feeUsd && !q.bnbPrice) q.bnbPrice = old.feeUsd / old.feeQty;   // fee-ul în BNB la prețul de atunci
      if (old.kind === 'withdraw' && !q.fund) q.fund = old.fund;
      const e = old.kind === 'trade' ? cryptoTrade(state, q) : old.kind === 'convert' ? cryptoConvert(state, q) : old.kind === 'deposit' ? cryptoDeposit(state, q) : cryptoWithdraw(state, q);
      const t = state.tx.find((x) => x.src === 'crypto' && x.link === e.id);
      e.id = id; e.edited = localISO();
      if (t) { t.link = id; if (oldTx) t.id = oldTx.id; }
      return e;
    });
  }

  /* Reface tot portofoliul din evenimente: cost mediu în $ și în lei (cu toate fee-urile incluse). */
  function cryptoReplay(state, uptoISO) {
    const ev = state.crypto.filter((e) => !uptoISO || e.date <= uptoISO).sort(byDate);
    let stableUsd = 0, stableLei = 0;           // dolari în Binance și cât te-au costat în lei
    let depositedLei = 0, withdrawnLei = 0, realizedUsd = 0;
    const coins = {};
    const fees = [];                            // { date, type, usd, lei }
    const pos = (c) => (coins[c] = coins[c] || { coin: c, qty: 0, costUsd: 0, costLei: 0, earnQty: 0 });
    const leiPerUsd = () => (stableUsd > 1e-9 ? stableLei / stableUsd : (state.fx.usdRon || 4.8));
    ev.forEach((e) => {
      if (e.kind === 'open') {
        const p = pos(e.coin); p.qty += e.qty; p.costUsd += e.usd; p.costLei += e.lei; depositedLei += e.lei;
      } else if (e.kind === 'openStable') {
        stableUsd += e.usd; stableLei += e.lei; depositedLei += e.lei;
      } else if (e.kind === 'deposit') {
        stableUsd += e.received; stableLei += e.lei; depositedLei += e.lei;
        if (e.refRate) {
          const bank = r2(e.lei - e.usd * e.refRate);
          fees.push({ date: e.date, type: 'Marja băncii', usd: null, lei: bank });
          fees.push({ date: e.date, type: 'Fee card ' + exName(state), usd: r2((e.usd - e.received) * 1e4) / 1e4, lei: r2((e.usd - e.received) * e.refRate) });
        } else {
          fees.push({ date: e.date, type: 'Fee card ' + exName(state), usd: r2((e.usd - e.received) * 1e4) / 1e4, lei: r2((e.usd - e.received) * (e.lei / e.usd)) });
        }
      } else if (e.kind === 'trade') {
        const rate = leiPerUsd();
        const p = pos(e.coin);
        if (e.side === 'buy') {
          const leiCost = e.usd * rate;
          stableUsd -= e.usd; stableLei -= leiCost;
          p.qty += e.qty; p.costUsd += e.usd + (e.feeUsd || 0); p.costLei += leiCost + (e.feeUsd || 0) * rate;
        } else {
          const share = p.qty > 0 ? Math.min(1, e.qty / p.qty) : 0;
          const outUsd = p.costUsd * share, outLei = p.costLei * share;
          p.qty -= e.qty; p.costUsd -= outUsd; p.costLei -= outLei;
          const net = e.usd - (e.feeAsset === 'BNB' ? 0 : (e.feeUsd || 0));
          stableUsd += net; stableLei += outLei * (net / (e.usd || 1));
          realizedUsd += net - outUsd - (e.feeAsset === 'BNB' ? (e.feeUsd || 0) : 0);
        }
        if (e.feeAsset === 'BNB' && e.feeQty) {
          const b = pos('BNB');
          const take = Math.min(b.qty, e.feeQty);
          if (b.qty > 0) { const k = take / b.qty; b.costUsd -= b.costUsd * k; b.costLei -= b.costLei * k; }
          b.qty -= take;
        }
        fees.push({ date: e.date, type: 'Fee tranzacționare', usd: e.feeUsd || 0, lei: r2((e.feeUsd || 0) * rate) });
      } else if (e.kind === 'convert') {
        // fără comision; valoarea în $ e costul monedei primite, costul în lei se mută de pe moneda dată
        const rate = leiPerUsd();
        let outLei;
        if (isStable(e.from)) {
          const take = Math.min(Math.max(0, stableUsd), e.usd);
          outLei = take * rate; stableUsd -= take; stableLei -= take * rate;
          let rest = e.usd - take;
          (e.from === 'USDT' ? ['USDT', 'USDC'] : ['USDC', 'USDT']).forEach((c) => {    // restul din pozițiile USDC/USDT
            const sp = coins[c]; if (!(rest > 1e-12) || !sp || !(sp.qty > 0)) return;
            const q = Math.min(sp.qty, rest), k = q / sp.qty;
            outLei += sp.costLei * k; sp.costUsd -= sp.costUsd * k; sp.costLei -= sp.costLei * k; sp.qty -= q; rest -= q;
          });
          if (rest > 1e-12) { outLei += rest * rate; stableUsd -= rest; stableLei -= rest * rate; }
        } else {
          const a = pos(e.from), share = a.qty > 0 ? Math.min(1, e.fromQty / a.qty) : 0;
          const outUsd = a.costUsd * share; outLei = a.costLei * share;
          a.qty -= e.fromQty; a.costUsd -= outUsd; a.costLei -= outLei;
          realizedUsd += e.usd - outUsd;
        }
        if (isStable(e.coin)) { stableUsd += e.qty; stableLei += outLei; }
        else { const b = pos(e.coin); b.qty += e.qty; b.costUsd += e.usd; b.costLei += outLei; }
      } else if (e.kind === 'withdraw') {
        const rate = leiPerUsd();
        stableUsd -= e.usd; stableLei -= e.usd * rate; withdrawnLei += e.lei;
      } else if (e.kind === 'reward') {
        if (e.archived) return;                       // recompensă veche înlocuită de raport: rămâne doar în istoric
        const p = pos(e.coin); p.qty += e.qty; if (!rewardNeedsReview(e) && e.incomeClass !== 'correction') p.earnQty += e.qty;
      } else if (e.kind === 'costFix') {
        const p=pos(e.coin), rate=p.costUsd>1e-9?p.costLei/p.costUsd:leiPerUsd();
        p.costUsd=e.costUsd;p.costLei=e.costUsd*rate;
      } else if (e.kind === 'fix') {
        const p = pos(e.coin), oldLei = p.costLei;
        const ratio = p.costUsd > 1e-9 ? p.costLei / p.costUsd : leiPerUsd();
        if (e.costUsd != null) { p.costUsd = e.costUsd; p.costLei = e.costUsd * ratio; }
        else if (p.qty > 1e-12) { const k = e.qty / p.qty; p.costUsd *= k; p.costLei *= k; }
        p.qty = e.qty; p.earnQty = Math.min(p.earnQty, e.qty);
        depositedLei += p.costLei - oldLei;            // ce lipsea din import intră la bani băgați
      } else if (e.kind === 'fixStable') {
        const rate = leiPerUsd(), d = e.usd - stableUsd;
        stableUsd = e.usd; stableLei += d * rate; depositedLei += d * rate;
      } else if (e.kind === 'fixLei') {
        depositedLei += e.lei;
      }
    });
    // recompensele Earn care curg zilnic și n-au fost încă trecute ca sumă reală
    const at = uptoISO ? new Date(uptoISO).getTime() : Date.now();
    const reportMode = state.earnReport && state.earnReport.mode === 'report';
    if (!reportMode) (state.earn || []).forEach((stored) => {
      const e = earnAt(state, stored, uptoISO);
      if (!e) return;
      if (stored.archived || e.active === false || !e.start || e.start > (uptoISO || '9999')) return;
      const a = earnAccrued(e, at);
      if (a.acc > 0) { const p = pos(e.coin); p.qty += a.acc; p.earnQty += a.acc; p.earnLive = (p.earnLive || 0) + a.acc; }
    });
    Object.keys(coins).forEach((c) => { if (coins[c].qty < 1e-12) { coins[c].qty = 0; } });
    return { coins, stableUsd: Math.max(0, stableUsd), stableLei: Math.max(0, stableLei), depositedLei, withdrawnLei, realizedUsd, fees };
  }

  /* Valoarea portofoliului la prețurile curente. */
  function cryptoValue(state) {
    const rp = cryptoReplay(state);
    const rate = state.fx.usdRon || 4.8;
    let valueUsd = rp.stableUsd, costUsd = 0, costLei = 0, missing = [];
    const list = Object.values(rp.coins).filter((c) => c.qty > 1e-12).map((c) => {
      const pr = c.coin === 'USDT' || c.coin === 'USDC' ? { p: 1, ch: 0 } : state.prices[c.coin];
      const v = pr ? c.qty * pr.p : null;
      if (v == null) missing.push(c.coin);
      // fără preț (monedă delistată / fără pereche USDT): o socotim la cât te-a costat, ca să nu strice totalul
      valueUsd += v != null ? v : c.costUsd; costUsd += c.costUsd; costLei += c.costLei;
      return {
        coin: c.coin, qty: c.qty, avgUsd: c.qty ? c.costUsd / c.qty : 0, avgLei: c.qty ? c.costLei / c.qty : 0,
        price: pr ? pr.p : null, ch: pr ? pr.ch : null, valueUsd: v, costUsd: c.costUsd, costLei: c.costLei,
        plUsd: v != null ? v - c.costUsd : null, plPct: v != null && c.costUsd ? (v - c.costUsd) / c.costUsd : null,
        earnQty: c.earnQty
      };
    }).sort((a, b) => (b.valueUsd || 0) - (a.valueUsd || 0));
    const valueLei = valueUsd * rate;
    const netInvestedLei = rp.depositedLei - rp.withdrawnLei;
    return {
      list, stableUsd: rp.stableUsd, valueUsd, valueLei: r2(valueLei), costUsd, costLei,
      unrealizedUsd: valueUsd - rp.stableUsd - costUsd, realizedUsd: rp.realizedUsd,
      netInvestedLei: r2(netInvestedLei), realPlLei: r2(valueLei - netInvestedLei),
      fees: rp.fees, missing, rate
    };
  }

  /* De unde vine plusul sau minusul din crypto, în lei la cursul de azi. Părțile adunate dau exact câștigul total.
     price: cât au urcat sau coborât monedele pe care le ai, față de cât te-au costat (cu fee-urile de tranzacționare)
     earn: valoarea recompenselor Earn (au cost zero)
     realized: profitul sau pierderea din ce ai vândut deja
     fees: comisioanele plătite la depunere (marja băncii, fee-ul cardului)
     fx: restul — schimbarea cursului dolarului față de ziua depunerii și corecturile manuale */
  function cryptoBreakdown(state) {
    const cv = cryptoValue(state), rate = cv.rate;
    let earnUsd = 0;
    cv.list.forEach((c) => { if (c.price != null && c.earnQty > 0) earnUsd += Math.min(c.earnQty, c.qty) * c.price; });
    const depFees = cv.fees.filter((f) => f.type !== 'Fee tranzacționare').reduce((x, f) => x + (f.lei || 0), 0);
    const parts = { price: (cv.unrealizedUsd - earnUsd) * rate, earn: earnUsd * rate, realized: cv.realizedUsd * rate, fees: -depFees };
    parts.fx = cv.realPlLei - parts.price - parts.earn - parts.realized - parts.fees;
    Object.keys(parts).forEach((k) => { parts[k] = r2(parts[k]); });
    return { total: cv.realPlLei, invested: cv.netInvestedLei, pct: cv.netInvestedLei > 0 ? cv.realPlLei / cv.netInvestedLei : 0, parts, rate };
  }

  /* ---------- Earn ---------- */
  /* Recompensa Earn vine zilnic. Flexible cu auto-subscribe: se adaugă la suma din Earn și produce și ea
     (dobândă la dobândă). Locked: tot zilnic, fără să se adune la suma care produce. */
  function earnAccrued(e, atMs) {
    const start = new Date(e.start).getTime();
    let end = atMs;
    if (e.end && e.type === 'locked') end = Math.min(end, new Date(e.end + 'T23:59').getTime());
    if (e.active === false && e.stoppedAt) end = Math.min(end, new Date(e.stoppedAt).getTime());
    const days = Math.max(0, Math.floor((end - start) / 864e5));   // recompensa vine o dată pe zi
    const r = e.apr / 365;
    const acc = e.type === 'locked' ? e.qty * r * days : e.qty * (Math.pow(1 + r, days) - 1);
    return { days, acc };
  }
  function earnSummary(state) {
    const now = Date.now();
    return state.earn.filter((e) => e.active !== false).map((e) => {
      const end = e.end ? new Date(e.end).getTime() : null;
      const pr = e.coin === 'USDT' || e.coin === 'USDC' ? 1 : (state.prices[e.coin] && state.prices[e.coin].p);
      const rate = state.fx.usdRon || 4.8;
      const a = earnAccrued(e, now);
      const cur = e.qty + (e.type === 'locked' ? 0 : a.acc);         // ce produce acum
      const total = e.qty + a.acc;                                     // ce ai acum în Earn, cu recompensele
      const today = cur * e.apr / 365;
      return Object.assign({}, e, {
        days: a.days, estReward: a.acc, qtyNow: total, todayQty: today,
        daysLeft: end ? Math.max(0, Math.ceil((end - now) / 864e5)) : null,
        price: pr || null, valueUsd: pr ? total * pr : null, valueLei: pr ? total * pr * rate : null,
        rewardUsd: pr ? a.acc * pr : null, rewardLei: pr ? a.acc * pr * rate : null,
        todayUsd: pr ? today * pr : null,
        yearUsd: pr ? cur * pr * (e.type === 'locked' ? e.apr : Math.pow(1 + e.apr / 365, 365) - 1) : null
      });
    });
  }
  // Earn allocations are transfers within the portfolio, never income.
  function earnLog(state, e, action, date, before, extra) {
    const event = Object.assign({ id: uid(), kind: 'earnMove', action, date, coin: e.coin,
      earnId: e.id, qty: e.qty, before: before || null, after: JSON.parse(JSON.stringify(e)) }, extra || {});
    state.crypto.push(event); return event;
  }
  function earnAt(state, stored, uptoISO) {
    if (!uptoISO) return stored;
    const moves = state.crypto.filter((x) => x.kind === 'earnMove' && x.earnId === stored.id).sort(byDate);
    const previous = moves.filter((x) => x.date <= uptoISO);
    if (previous.length) return previous[previous.length - 1].after;
    if (moves.length) return moves[0].before;
    return stored;
  }
  function validateEarnAllocation(state, coin, quantity, excludeId) {
    const rp = cryptoReplay(state);
    const total = (rp.coins[coin] ? rp.coins[coin].qty : 0) + (coin === 'USDT' || coin === 'USDC' ? rp.stableUsd : 0);
    const reserved = state.earn.filter((x) => x.active !== false && x.id !== excludeId && !x.auto && (coin === 'USDT' || coin === 'USDC' ? ['USDT', 'USDC'].includes(x.coin) : x.coin === coin)).reduce((sum, x) => sum + x.qty, 0);
    if (quantity + reserved > total + 1e-9) throw new Error('Cantitatea în Earn depășește portofoliul. Înregistrează întâi monedele sau corectează importul din Setări.');
  }
  function earnAdd(state, p) {
    const coin = String(p.coin || '').trim().toUpperCase(), qty = Number(p.qty), apr = Number(p.apr);
    if (!/^[A-Z0-9]{2,20}$/.test(coin) || !Number.isFinite(qty) || qty <= 0 || !Number.isFinite(apr) || apr < 0) throw new Error('Verifică moneda, cantitatea și APR-ul.');
    let date = p.start || localISO();
    // „2026-11-10” singur e citit de browser ca miezul nopții UTC (02:00 la noi): între 00:00 și 02:00 părea „în viitor”
    if (/^\d{4}-\d{2}-\d{2}$/.test(date)) date = date === localISO().slice(0, 10) ? localISO() : date + 'T00:00';
    if (!Number.isFinite(new Date(date).getTime()) || new Date(date).getTime() > Date.now()) throw new Error('Data de început nu poate fi în viitor.');
    if (p.type === 'locked' && (!p.end || p.end < date.slice(0, 10))) throw new Error('Verifică data de încheiere Locked.');
    validateEarnAllocation(state, coin, qty);
    const e = { id: uid(), coin, qty, apr, type: p.type === 'locked' ? 'locked' : 'flexible', start: date, end: p.end || null, active: true };
    state.earn.push(e); earnLog(state, e, 'add', date, null); return e;
  }
  function earnFix(state, id, actualQty, date, mode) {
    const e = state.earn.find((x) => x.id === id);
    actualQty = Number(actualQty); mode = mode || 'correction'; date = date || localISO();
    if (!e || e.active === false) throw new Error('Poziția Earn nu este activă.');
    if (!Number.isFinite(actualQty) || actualQty < 0) throw new Error('Scrie o cantitate validă.');
    if (!['correction', 'transfer', 'reward'].includes(mode)) throw new Error('Alege tipul operațiunii.');
    if (new Date(date).getTime() < new Date(e.start).getTime()) throw new Error('Data este înaintea ultimei operațiuni Earn.');
    const before = JSON.parse(JSON.stringify(e)), diff = actualQty - e.qty;
    if (mode === 'reward' && diff < 0) throw new Error('O recompensă nu poate fi negativă. Alege corectură sau transfer.');
    if (mode !== 'reward') validateEarnAllocation(state, e.coin, actualQty, e.id);
    if (mode === 'reward' && diff > 1e-12) state.crypto.push({ id: uid(), kind: 'reward', date, coin: e.coin, qty: diff, note: 'Recompensă Earn confirmată', earnId: e.id, confirmed: true });
    e.qty = actualQty; e.start = date;
    earnLog(state, e, mode, date, before, { delta: diff });
    return diff;
  }
  function earnStop(state, id, date) {
    const e = state.earn.find((x) => x.id === id);
    if (!e || e.active === false) return;
    date = date || localISO();
    const before = JSON.parse(JSON.stringify(e));
    e.active = false; e.stoppedAt = date;
    earnLog(state, e, 'stop', date, before);
  }
  /* ---------- Auto-subscribe: ce ai în Spot dintr-o monedă intră singur în Earn Flexible ---------- */
  const STABLES = ['USDT', 'USDC'];
  const sameGroup = (a, b) => (STABLES.includes(a) ? STABLES.includes(b) : a === b);
  // cât ai dintr-o monedă (dolarii stabili se socotesc împreună), cât e în Earn și cât stă liber în Spot
  function earnSpot(state, coin, atMs) {
    const rp = cryptoReplay(state), at = atMs || Date.now();
    const total = STABLES.includes(coin) ? rp.stableUsd + STABLES.reduce((x, c) => x + (rp.coins[c] ? rp.coins[c].qty : 0), 0) : (rp.coins[coin] ? rp.coins[coin].qty : 0);
    let inEarn = 0;
    (state.earn || []).forEach((x) => { if (x.active !== false && sameGroup(x.coin, coin)) inEarn += x.qty + (x.type === 'locked' ? 0 : earnAccrued(x, at).acc); });
    return { total, inEarn, free: total - inEarn };
  }
  /* Mută în pozițiile cu auto-subscribe tot ce a rămas liber în Spot (cumpărări noi, recompense Locked)
     sau scoate din ele ce ai vândut. Recompensele de până atunci rămân ca recompense estimate,
     iar ziua de plată a recompensei nu se mută. Rulează după fiecare salvare; dacă nu e nimic de mutat, nu face nimic. */
  function earnAutoSync(state, atMs) {
    if (state.earnReport && state.earnReport.mode === 'report') return 0;   // Earn din rapoarte: nu se mai mută nimic singur
    const at = atMs || Date.now(), seen = [];
    let moved = 0;
    (state.earn || []).forEach((f) => {
      if (f.active === false || !f.auto || f.type === 'locked' || seen.some((c) => sameGroup(c, f.coin))) return;
      seen.push(f.coin);
      const sp = earnSpot(state, f.coin, at);
      if (Math.abs(sp.free) <= Math.max(1e-10, sp.total * 1e-9)) return;
      const a = earnAccrued(f, at), before = JSON.parse(JSON.stringify(f));
      const date = localISO(new Date(new Date(f.start).getTime() + a.days * 864e5));
      if (a.acc > 1e-12) state.crypto.push({ id: uid(), kind: 'reward', date, coin: f.coin, qty: a.acc, earnId: f.id, confirmed: true, est: true, note: 'Recompensă Earn estimată (auto-subscribe)' });
      f.qty = Math.max(0, f.qty + a.acc + sp.free); f.start = date;
      earnLog(state, f, 'auto', localISO(new Date(at)), before, { delta: sp.free });   // în istoric apare după cumpărarea care l-a declanșat
      moved++;
    });
    return moved;
  }
  /* Pornește sau oprește auto-subscribe pentru o monedă. La pornire folosește poziția Flexible existentă
     sau deschide una nouă, apoi mută imediat ce e liber în Spot. */
  function earnAutoSet(state, coin, on, apr) {
    coin = String(coin || '').trim().toUpperCase();
    if (!/^[A-Z0-9]{2,20}$/.test(coin)) throw new Error('Alege moneda.');
    const date = localISO();
    const flex = state.earn.filter((x) => x.active !== false && x.type !== 'locked' && x.coin === coin);
    if (!on) {
      flex.filter((x) => x.auto).forEach((x) => { const before = JSON.parse(JSON.stringify(x)); x.auto = false; earnLog(state, x, 'autoOff', date, before); });
      return null;
    }
    if (apr != null && !(Number.isFinite(apr) && apr >= 0)) throw new Error('Scrie APR-ul de pe ' + exName(state) + '.');
    let f = flex[0];
    if (f) {
      const before = JSON.parse(JSON.stringify(f));
      if (apr != null && Math.abs(apr - f.apr) > 1e-9) {               // APR nou: recompensele de până acum rămân la APR-ul vechi
        const a = earnAccrued(f, Date.now()), d = localISO(new Date(new Date(f.start).getTime() + a.days * 864e5));
        if (a.acc > 1e-12) state.crypto.push({ id: uid(), kind: 'reward', date: d, coin, qty: a.acc, earnId: f.id, confirmed: true, est: true, note: 'Recompensă Earn estimată (auto-subscribe)' });
        f.qty += a.acc; f.start = d; f.apr = apr;
      }
      f.auto = true; earnLog(state, f, 'autoOn', date, before);
    } else {
      if (apr == null) throw new Error('Scrie APR-ul de pe ' + exName(state) + '.');
      f = { id: uid(), coin, qty: 0, apr, type: 'flexible', start: date, end: null, active: true, auto: true };
      state.earn.push(f); earnLog(state, f, 'autoOn', date, null);
    }
    earnAutoSync(state);
    return f;
  }
  /* ---------- Earn din rapoarte (1.15.0) ----------
     Aplicația nu mai ghicește recompensele din APR. Le ia din rapoartele de pe exchange (Flexible și Locked):
     Income = recompensă reală; Subscribe / Redeem = mutare între Spot și Earn (nu e venit).
     Soldurile din Earn vin din tabelul „Solduri” (instantaneu), iar rândurile care apar în două rapoarte intră o singură dată. */
  const toISO = (t) => { const m = String(t || '').trim().match(/^(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2})/); return m ? m[1] + 'T' + m[2] : null; };
  // „1,459,061.56” (exchange) și „0,15” (românesc) se citesc amândouă corect
  const numOf = (v) => { if (typeof v === 'number') return v; const x = String(v == null ? '' : v).trim().replace(/\s/g, ''); if (x === '') return NaN; if (x.indexOf('.') < 0 && !/^\d{1,3}(,\d{3})+$/.test(x)) return parseFloat(x.replace(',', '.')); return parseFloat(x.replace(/,/g, '')); };
  /* Citește un tabel (rânduri ca liste de celule). Recunoaște raportul original (Time, Product, Type, Quantity, Coin),
     tabelul „Earn” și tabelul „Solduri” din fișierul de import. Antetul cu datele contului nu se citește. */
  function parseEarnSheet(aoa, name) {
    const rows = (aoa || []).map((r) => (r || []).map((c) => (c == null ? '' : String(c).trim())).filter((c, i, a) => c !== '' || a.slice(i).some((x) => x !== '')));
    const clean = rows.map((r) => r.filter((c) => c !== ''));
    const out = { rows: [], snapshot: null, period: null, product: null };
    clean.forEach((r) => {
      if (r.length === 1 && /^(Flexible|Locked)$/i.test(r[0])) out.product = /lock/i.test(r[0]) ? 'Locked' : 'Flexible';
      const i = r.findIndex((c) => /^Period/i.test(c) || /^Perioad/i.test(c));
      if (i >= 0 && r[i + 1]) { const m = r[i + 1].match(/(\d{4}-\d{2}-\d{2}).*?(\d{4}-\d{2}-\d{2})/); if (m) out.period = { from: m[1], to: m[2] }; }
    });
    const hi = clean.findIndex((r) => ['time', 'data'].includes((r[0] || '').toLowerCase()) && r.some((c) => /^(coin|moned)/i.test(c)));
    if (hi >= 0) {
      clean.slice(hi + 1).forEach((r) => {
        if (r.length < 5) return;
        const date = toISO(r[0]), q = numOf(r[3]), coin = String(r[4] || '').toUpperCase();
        if (!date || !(q > 0) || !/^[A-Z0-9]{2,20}$/.test(coin)) return;
        const product = /fixed|lock/i.test(r[1]) ? 'Locked' : 'Flexible';
        const t = r[2].toLowerCase(), type = t.indexOf('income') >= 0 || t.indexOf('recompens') >= 0 ? 'Income' : t.indexOf('sub') === 0 || t.indexOf('intrare') === 0 ? 'Subscribe' : t.indexOf('rede') === 0 || t.indexOf('ieșire') === 0 || t.indexOf('iesire') === 0 ? 'Redeem' : null;
        if (type) out.rows.push({ date, product, type, qty: q, coin });
      });
    }
    const si = clean.findIndex((r) => /^moned/i.test(r[0] || '') && r.some((c) => /^total/i.test(c)));
    if (si >= 0 || /^solduri/i.test(name || '')) {
      const head = rows[rows.findIndex((r) => /^moned/i.test((r.find((c) => c !== '') || '')))] || [];
      const col = (re) => head.findIndex((c) => re.test(c));
      const C = { coin: col(/^moned/i), total: col(/^total/i), flex: col(/flexible/i), lock: col(/^earn locked/i), days: col(/zile/i), aprF: col(/apr flex/i), aprL: col(/apr lock/i), cum: col(/cumulat/i), avg: col(/pre[țt] mediu/i), date: col(/^data/i) };
      const start = rows.indexOf(head) + 1, snap = [];
      let at = null;
      if (start > 0) rows.slice(start).forEach((r) => {
        const coin = String(r[C.coin] || '').toUpperCase();
        if (!/^[A-Z0-9]{2,20}$/.test(coin)) return;
        const g = (k) => (C[k] >= 0 ? numOf(r[C[k]]) : NaN);
        if (C.date >= 0 && toISO(r[C.date])) at = toISO(r[C.date]);
        snap.push({ coin, total: g('total'), flex: g('flex') || 0, locked: g('lock') || 0, days: C.days >= 0 ? String(r[C.days] || '') : '', aprFlex: g('aprF'), aprLocked: g('aprL'), cum: g('cum'), avgUsd: g('avg') });
      });
      if (snap.length) out.snapshot = { at, coins: snap };
    }
    return out;
  }
  const earnRid = (r) => [r.date, r.product, r.type, r.qty, r.coin].join('|');
  function earnHistPrice(state, coin, iso) {
    if (isStable(coin)) return 1;
    const h = state.hist && state.hist[coin]; if (!h) return null;
    const d = String(iso).slice(0, 10);
    if (h[d] != null) return h[d];
    const keys = Object.keys(h).filter((k) => k <= d).sort();          // ziua dinainte, dacă lipsește chiar ziua
    return keys.length ? h[keys[keys.length - 1]] : null;
  }
  /* Ce s-ar întâmpla la import, fără să salveze nimic. parts = rezultatele parseEarnSheet din toate fișierele. */
  function earnImportPlan(state, parts, opt) {
    opt = opt || {};
    const all = [], seen = {}, have = {};
    state.crypto.forEach((e) => { if (e.rid) have[e.rid] = 1; });
    let from = null, to = null, snapshot = null;
    const products = {};
    parts.forEach((p) => {
      if (p.product) products[p.product] = 1;
      if (p.period) { if (!from || p.period.from < from) from = p.period.from; if (!to || p.period.to > to) to = p.period.to; }
      if (p.snapshot) snapshot = p.snapshot;
      p.rows.forEach((r) => { products[r.product] = 1; const k = earnRid(r); if (seen[k]) return; seen[k] = 1; all.push(r); });
    });
    all.sort((a, b) => (a.date < b.date ? -1 : 1));
    if (all.length) { const d0 = all[0].date.slice(0, 10), d1 = all[all.length - 1].date.slice(0, 10); if (!from || d0 < from) from = d0; if (!to || d1 > to) to = d1; }
    const income = all.filter((r) => r.type === 'Income'), fresh = income.filter((r) => !have[earnRid(r)]);
    const moves = {};
    all.filter((r) => r.type !== 'Income').forEach((r) => { const m = moves[r.coin] || (moves[r.coin] = { sub: 0, red: 0 }); if (r.type === 'Subscribe') m.sub += r.qty; else m.red += r.qty; });
    const byCoin = {};
    fresh.forEach((r) => { const c = byCoin[r.coin] || (byCoin[r.coin] = { qty: 0, n: 0, usd: 0 }); c.qty += r.qty; c.n++; const pr = earnHistPrice(state, r.coin, r.date); if (pr != null) c.usd += r.qty * pr; });
    const first = !(state.earnReport && state.earnReport.mode === 'report');
    // la trecerea pe rapoarte: recompensele estimate și diferențele de verificat dispar din calcule,
    // iar cele confirmate rămân doar dacă sunt dinaintea perioadei raportului
    const archive = first ? state.crypto.filter((e) => e.kind === 'reward' && !e.archived && e.src !== 'earnReport' && (e.est || rewardNeedsReview(e) || (from && (e.earnId || /earn/i.test(e.note || '')) && e.date.slice(0, 10) >= from))) : [];
    const oldEarn = first ? (state.earn || []).filter((e) => e.active !== false) : [];
    const fixes = [];
    if (snapshot) {
      const sim = JSON.parse(JSON.stringify(state));
      archive.forEach((a) => { const x = sim.crypto.find((y) => y.id === a.id); if (x) x.archived = true; });
      sim.earn.forEach((e) => { if (e.active !== false) e.archived = true; });
      fresh.forEach((r) => sim.crypto.push({ id: 'x', kind: 'reward', date: r.date, coin: r.coin, qty: r.qty, confirmed: true }));
      const rp = cryptoReplay(sim);
      snapshot.coins.forEach((c) => {
        if (!(c.total >= 0) || isNaN(c.total)) return;
        if (isStable(c.coin)) { const cur = rp.stableUsd + ['USDT', 'USDC'].reduce((a, k) => a + (rp.coins[k] ? rp.coins[k].qty : 0), 0); if (Math.abs(cur - c.total) > 1e-8) fixes.push({ coin: c.coin, stable: true, from: cur, to: c.total }); return; }
        const p = rp.coins[c.coin], cur = p ? p.qty : 0, avgNow = p && p.qty > 0 ? p.costUsd / p.qty : null;
        const setAvg = c.avgUsd >= 0 && (opt.alignCost || !p || !(p.qty > 0));
        if (Math.abs(cur - c.total) > 1e-10 || (setAvg && avgNow != null && Math.abs(avgNow - c.avgUsd) > Math.max(1e-12, c.avgUsd * 1e-6)) || (setAvg && avgNow == null))
          fixes.push({ coin: c.coin, from: cur, to: c.total, avgFrom: avgNow, avgTo: setAvg ? c.avgUsd : null, isNew: !p || !(p.qty > 0) });
      });
    }
    return { first, from, to, products: Object.keys(products), rows: all.length, income: income.length, fresh, dupes: income.length - fresh.length, byCoin, moves, snapshot, fixes, archive: archive.map((e) => e.id), oldEarn: oldEarn.map((e) => e.id), alignCost: !!opt.alignCost };
  }
  function earnImportApply(state, plan, nowISO) {
    const now = nowISO || localISO();
    if (!plan.rows && !plan.snapshot) throw new Error('În fișiere nu am găsit rânduri Earn sau solduri.');
    const keep = JSON.stringify({ crypto: state.crypto, earn: state.earn, earnReport: state.earnReport });
    try {
      if (plan.first) {
        plan.oldEarn.forEach((id) => { const e = state.earn.find((x) => x.id === id); if (!e) return; const before = JSON.parse(JSON.stringify(e)); e.active = false; e.auto = false; e.archived = true; e.stoppedAt = now; earnLog(state, e, 'archive', now, before); });
        const ids = {}; plan.archive.forEach((id) => { ids[id] = 1; });
        state.crypto.forEach((e) => { if (ids[e.id]) e.archived = true; });
      }
      plan.fresh.forEach((r) => {
        const pr = earnHistPrice(state, r.coin, r.date);
        const e = { id: uid(), kind: 'reward', src: 'earnReport', rid: earnRid(r), product: r.product, date: r.date, coin: r.coin, qty: r.qty, confirmed: true, note: 'Earn ' + r.product + ' (din raport)' };
        if (pr != null) e.usd = Math.round(r.qty * pr * 1e8) / 1e8;
        state.crypto.push(e);
      });
      const at = (plan.snapshot && plan.snapshot.at) || now;
      plan.fixes.forEach((f) => {
        if (f.stable) { const e = cryptoFixStable(state, f.to, at); e.note = 'Aliniat cu exchange-ul (import Earn)'; return; }
        const e = cryptoFix(state, { coin: f.coin, qty: f.to, avgUsd: f.avgTo != null ? f.avgTo : null, date: at }); e.note = 'Aliniat cu exchange-ul (import Earn)';
      });
      const R = state.earnReport && state.earnReport.mode === 'report' ? state.earnReport : { mode: 'report', switchedAt: now, positions: [], snapshotAt: null, from: null, to: null, imports: [] };
      if (plan.from && (!R.from || plan.from < R.from)) R.from = plan.from;
      if (plan.to && (!R.to || plan.to > R.to)) R.to = plan.to;
      if (plan.snapshot) {
        R.snapshotAt = at;
        R.positions = [];
        plan.snapshot.coins.forEach((c) => {
          if (c.flex > 0) R.positions.push({ coin: c.coin, type: 'flexible', qty: c.flex, apr: c.aprFlex >= 0 ? c.aprFlex / 100 : null, cum: c.locked > 0 ? null : (c.cum >= 0 ? c.cum : null) });
          if (c.locked > 0) {
            const m = String(c.days || '').match(/(\d+)\s*\/\s*(\d+)/), end = m ? localISO(new Date(new Date(at).getTime() + (m[2] - m[1]) * 864e5)).slice(0, 10) : null;
            R.positions.push({ coin: c.coin, type: 'locked', qty: c.locked, apr: c.aprLocked >= 0 ? c.aprLocked / 100 : null, days: c.days || '', end });
          }
        });
        plan.snapshot.coins.forEach((c) => { if (c.cum >= 0 && c.locked > 0) { const f = R.positions.find((x) => x.coin === c.coin && x.type === 'flexible'); if (f) f.cum = c.cum; } });
      }
      R.imports = (R.imports || []).concat([{ at: now, from: plan.from, to: plan.to, rewards: plan.fresh.length, dupes: plan.dupes, rows: plan.rows, snapshot: !!plan.snapshot, fixes: plan.fixes.length, first: !!plan.first }]).slice(-24);
      state.earnReport = R;
      cryptoCheck(state);
    } catch (err) { const k = JSON.parse(keep); state.crypto = k.crypto; state.earn = k.earn; state.earnReport = k.earnReport; throw err; }
    return state.earnReport;
  }
  /* Ce arată ecranul Earn: ultimul raport, recompensele reale pe monedă și pe lună, soldurile din instantaneu. */
  function earnReportSummary(state) {
    const R = state.earnReport && state.earnReport.mode === 'report' ? state.earnReport : null;
    if (!R) return null;
    const rate = state.fx.usdRon || 4.8, price = (c) => (isStable(c) ? 1 : (state.prices[c] && state.prices[c].p) || null);
    const rewards = state.crypto.filter((e) => e.kind === 'reward' && e.src === 'earnReport' && !e.archived);
    const coins = {}, months = {};
    rewards.forEach((e) => {
      const usd = e.usd != null ? e.usd : (earnHistPrice(state, e.coin, e.date) || price(e.coin) || 0) * e.qty;   // fără istoric: prețul de acum
      const c = coins[e.coin] || (coins[e.coin] = { coin: e.coin, qty: 0, usd: 0, n: 0 }); c.qty += e.qty; c.usd += usd; c.n++;
      const m = e.date.slice(0, 7), mm = months[m] || (months[m] = { ym: m, usd: 0, n: 0 }); mm.usd += usd; mm.n++;
    });
    const positions = (R.positions || []).map((p) => { const pr = price(p.coin); return Object.assign({}, p, { valueUsd: pr != null ? p.qty * pr : null }); });
    const totalUsd = Object.values(coins).reduce((a, c) => a + c.usd, 0);
    const d = new Date(), prevEnd = localISO(new Date(d.getFullYear(), d.getMonth(), 0)).slice(0, 10);
    const monthNames = ['ianuarie', 'februarie', 'martie', 'aprilie', 'mai', 'iunie', 'iulie', 'august', 'septembrie', 'octombrie', 'noiembrie', 'decembrie'];
    const due = !R.to || R.to < prevEnd;
    return { report: R, coins: Object.values(coins).sort((a, b) => b.usd - a.usd), months: Object.values(months).sort((a, b) => (a.ym < b.ym ? 1 : -1)), positions,
      positionsUsd: positions.reduce((a, p) => a + (p.valueUsd || 0), 0), totalUsd, totalLei: totalUsd * rate, due, dueMonth: monthNames[new Date(d.getFullYear(), d.getMonth() - 1, 1).getMonth()] };
  }
  function rewardNeedsReview(e) {
    return e.kind === 'reward' && !!e.earnId && !e.confirmed && !e.incomeClass;
  }
  function classifyReward(state, id, classification) {
    const e = state.crypto.find((x) => x.id === id);
    if (!e || e.kind !== 'reward' || !['reward', 'correction'].includes(classification)) throw new Error('Operațiune invalidă.');
    if (classification === 'reward' && e.qty < 0) throw new Error('O diferență negativă nu este recompensă.');
    const before = e.incomeClass || 'unreviewed'; e.incomeClass = classification;
    state.crypto.push({ id: uid(), kind: 'classification', date: localISO(), coin: e.coin, target: id, beforeClass: before, incomeClass: classification, qty: e.qty });
  }
  function cryptoHistory(state) {
    const events = state.crypto.slice();
    // Old backups do not contain allocation events. Show only the last known state, without inventing transactions.
    state.earn.forEach((e) => {
      if (!events.some((x) => x.kind === 'earnMove' && x.earnId === e.id)) events.push({ id: 'legacy-' + e.id, kind: 'earnMove', action: 'legacy', date: e.start, coin: e.coin, qty: e.qty, after: e });
    });
    return events.sort(byDate).reverse();
  }
  function cryptoEventLabel(e) {
    if(e.kind==='costFix')return 'Corectură preț mediu';
    if (e.kind === 'convert') return 'Convert ' + e.from + ' → ' + e.coin;
    if (e.kind === 'earnMove') return { add: 'Intrare în Earn', stop: 'Ieșire din Earn', transfer: 'Transfer Spot ↔ Earn', correction: 'Corectură Earn', reward: 'Sold Earn confirmat', legacy: 'Earn: ultimul sold din backup', checkpoint: 'Actualizare bază Earn', auto: e.delta < 0 ? 'Auto-subscribe: scos din Earn' : 'Auto-subscribe: mutat din Spot în Earn', autoOn: 'Auto-subscribe pornit', autoOff: 'Auto-subscribe oprit', archive: 'Earn vechi oprit (trecut pe rapoarte)' }[e.action] || 'Operațiune Earn';
    if (e.kind === 'reward' && e.archived) return 'Recompensă veche (înlocuită de raport)';
    if (e.kind === 'reward' && e.src === 'earnReport') return 'Recompensă Earn ' + (e.product === 'Locked' ? 'Locked' : 'Flexible');
    return { deposit: 'Depunere', trade: e.side === 'sell' ? 'Vânzare' : 'Cumpărare', withdraw: 'Retragere', reward: rewardNeedsReview(e) ? 'Diferență Earn de verificat' : e.incomeClass === 'correction' ? 'Corectură import Earn' : e.est ? 'Recompensă Earn estimată' : 'Recompensă', open: 'Poziție inițială', openStable: 'Dolari inițiali', fix: 'Corectură monedă', fixStable: 'Corectură dolari', fixLei: 'Corectură lei investiți', classification: 'Clasificare diferență veche' }[e.kind] || e.kind;
  }

  /* ---------- cont de economii ---------- */
  function savingsDeposit(state, amount, date, note) {
    const s = state.settings.savings;
    amount = r2(parseFloat(amount) || 0);
    if (!(amount > 0)) throw new Error('Scrie suma.');
    const e = { id: uid(), kind: 'deposit', date: date || localISO(), amount, note: note || '' };
    state.savings.push(e);
    addTx(state, { kind: 'invest', fund: s.fund, amount, date: e.date, cat: 'Economii', note: 'Depunere ' + s.name, src: 'savings', link: e.id });
    return e;
  }
  function savingsWithdraw(state, amount, fund, date) {
    amount = r2(parseFloat(amount) || 0);
    if (!(amount > 0)) throw new Error('Scrie suma.');
    const e = { id: uid(), kind: 'withdraw', date: date || localISO(), amount };
    state.savings.push(e);
    addTx(state, { kind: 'divest', fund: fund || state.settings.savings.fund, amount, date: e.date, cat: 'Economii', note: 'Retragere ' + state.settings.savings.name, src: 'savings', link: e.id });
    return e;
  }
  function savingsBalance(state, uptoISO) {
    let b = 0;
    state.savings.slice().sort(byDate).forEach((e) => {
      if (uptoISO && e.date > uptoISO) return;
      if (e.kind === 'withdraw') b -= e.amount; else if (e.kind === 'set') b = e.amount; else b += e.amount;
    });
    return r2(b);
  }
  /* ---------- Depozite la termen (Locked) ----------
     Banii pleacă din fond la constituire. Dobânda e fixă, calculată pe zile (an de 365 de zile), cu impozitul reținut.
     La scadență (sau la plata lunară) dobânda netă se înregistrează când o închizi: suma reală din aplicația băncii. */
  const dDays = (a, b) => Math.round((new Date(String(b).slice(0, 10) + 'T12:00') - new Date(String(a).slice(0, 10) + 'T12:00')) / 864e5);
  function addMonths(ymd, n) {
    const [y, m, d] = String(ymd).slice(0, 10).split('-').map(Number);
    const t = new Date(y, m - 1 + n, 1), dim = new Date(t.getFullYear(), t.getMonth() + 1, 0).getDate();
    return t.getFullYear() + '-' + pad(t.getMonth() + 1) + '-' + pad(Math.min(d, dim));
  }
  function depositRate(state, months, payout) {
    const R = state.settings.depositRates || {}, t = payout === 'monthly' ? R.l || {} : R.m || {};
    return t[months] != null ? t[months] : null;
  }
  function depositCheck(p) {
    const amount = r2(parseFloat(p.amount) || 0), apr = parseFloat(p.apr), months = parseInt(p.months, 10) || 0;
    if (!(amount > 0)) throw new Error('Scrie suma depozitului.');
    if (!(apr >= 0) || apr > 1) throw new Error('Scrie dobânda pe an (de exemplu 5,40%).');
    const start = String(p.start || localISO()).slice(0, 10), end = String(p.end || (months ? addMonths(start, months) : '')).slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(end) || end <= start) throw new Error('Data dobânzii (scadența) trebuie să fie după data constituirii.');
    const tax = p.tax == null || p.tax === '' ? 0.10 : parseFloat(p.tax);
    return { amount, apr, months, start, end, tax: tax >= 0 && tax < 1 ? tax : 0.10, payout: p.payout === 'monthly' ? 'monthly' : 'maturity', name: String(p.name || 'Depozit').slice(0, 60), autoRenew: !!p.autoRenew };
  }
  // dobânda netă pe o perioadă (de la start până la `upto`, cel mult până la scadență)
  function depositInterest(d, uptoISO) {
    const to = uptoISO ? (String(uptoISO).slice(0, 10) < d.end ? String(uptoISO).slice(0, 10) : d.end) : d.end;
    const days = Math.max(0, dDays(d.start, to));
    const gross = d.amount * d.apr * days / 365;
    return { days, total: dDays(d.start, d.end), gross: r2(gross), net: r2(gross * (1 - d.tax)) };
  }
  function depositAdd(state, p) {
    const c = depositCheck(p);
    const d = Object.assign({ id: uid(), status: 'active', fund: p.fund || state.settings.savings.fund, created: localISO() }, c);
    state.deposits = state.deposits || [];
    state.deposits.push(d);
    if (!p.noTx) addTx(state, { kind: 'invest', fund: d.fund, amount: d.amount, date: d.start + 'T09:00', cat: 'Economii', note: d.name + ' · ' + (d.months ? d.months + ' luni' : 'depozit'), src: 'deposit', link: d.id });
    return d;
  }
  function depositEdit(state, id, p) {
    const d = (state.deposits || []).find((x) => x.id === id);
    if (!d) throw new Error('Depozitul nu mai există.');
    if (d.status !== 'active') throw new Error('Depozitul e închis. Șterge închiderea ca să-l modifici.');
    const c = depositCheck(Object.assign({}, d, p));
    Object.assign(d, c, { fund: p.fund || d.fund });
    const t = state.tx.find((x) => x.link === id && x.kind === 'invest');
    if (t) updateTx(state, t.id, { amount: d.amount, fund: d.fund, date: d.start + 'T09:00', note: d.name + ' · ' + (d.months ? d.months + ' luni' : 'depozit') });
    return d;
  }
  /* Închidere la scadență: dobânda netă reală (implicit cea calculată), apoi banii se întorc în fond sau depozitul se prelungește. */
  function depositClose(state, id, p) {
    const d = (state.deposits || []).find((x) => x.id === id);
    if (!d || d.status !== 'active') throw new Error('Depozitul nu e activ.');
    const date = String(p.date || d.end).slice(0, 10);
    const interest = p.interest === '' || p.interest == null ? depositInterest(d, date).net : r2(parseFloat(p.interest));
    if (!(interest >= 0)) throw new Error('Scrie dobânda netă primită (0 dacă l-ai spart înainte de termen).');
    const fund = p.fund || d.fund;
    d.status = 'closed'; d.closedAt = date; d.interest = interest; d.action = p.action === 'renew' ? 'renew' : 'withdraw';
    let next = null;
    if (d.action === 'renew') {
      const cap = !!p.capitalize, months = parseInt(p.months, 10) || d.months;
      const apr = p.apr != null && p.apr !== '' ? parseFloat(p.apr) : (depositRate(state, months, d.payout) != null ? depositRate(state, months, d.payout) : d.apr);
      next = depositAdd(state, { amount: r2(d.amount + (cap ? interest : 0)), apr, months, start: date, payout: d.payout, name: d.name, tax: d.tax, autoRenew: d.autoRenew, fund: d.fund, noTx: true });
      next.prev = d.id; d.next = next.id;
      if (!cap && interest > 0) addTx(state, { kind: 'divest', fund, amount: interest, date: date + 'T10:00', cat: 'Economii', note: 'Dobândă ' + d.name, src: 'deposit', link: d.id });
    } else {
      addTx(state, { kind: 'divest', fund, amount: r2(d.amount + interest), date: date + 'T10:00', cat: 'Economii', note: 'Scadență ' + d.name + (interest ? ' (cu dobândă ' + interest + ' lei)' : ''), src: 'deposit', link: d.id });
    }
    return { closed: d, next };
  }
  // anulează închiderea (de ex. o sumă greșită): depozitul redevine activ, prelungirea și banii întorși dispar
  function depositReopen(state, id) {
    const d = (state.deposits || []).find((x) => x.id === id);
    if (!d || d.status !== 'closed') throw new Error('Depozitul nu e închis.');
    if (d.next) {
      const n = state.deposits.find((x) => x.id === d.next);
      if (n && n.status !== 'active') throw new Error('Prelungirea lui e deja închisă. Anulează întâi închiderea aceea.');
      state.deposits = state.deposits.filter((x) => x.id !== d.next);
    }
    state.tx = state.tx.filter((t) => !(t.link === id && t.kind === 'divest'));
    delete d.closedAt; delete d.interest; delete d.action; delete d.next; d.status = 'active';
    return d;
  }
  function depositDelete(state, id) {
    const d = (state.deposits || []).find((x) => x.id === id);
    if (!d) return;
    if (d.next) throw new Error('Depozitul a fost prelungit. Șterge întâi prelungirea sau anulează închiderea.');
    if (d.prev) { const pv = state.deposits.find((x) => x.id === d.prev); if (pv) { depositReopen(state, pv.id); return; } }
    state.tx = state.tx.filter((t) => t.link !== id);
    state.deposits = state.deposits.filter((x) => x.id !== id);
  }
  function depositsBalance(state, uptoISO) {
    const at = uptoISO ? String(uptoISO).slice(0, 10) : '9999-12-31';
    return r2((state.deposits || []).filter((d) => d.start <= at && (!d.closedAt || d.closedAt > at)).reduce((a, d) => a + d.amount, 0));
  }
  function depositsSummary(state, nowISO) {
    const today = String(nowISO || localISO()).slice(0, 10);
    const active = (state.deposits || []).filter((d) => d.status === 'active').map((d) => {
      const acc = depositInterest(d, today), full = depositInterest(d);
      return Object.assign({}, d, { accrued: acc.net, atEnd: full.net, daysLeft: Math.max(0, dDays(today, d.end)), progress: full.days ? Math.min(1, acc.days / full.days) : 1, due: today >= d.end,
        monthly: d.payout === 'monthly' ? r2(d.amount * d.apr / 12 * (1 - d.tax)) : null });
    }).sort((a, b) => (a.end < b.end ? -1 : 1));
    const closed = (state.deposits || []).filter((d) => d.status === 'closed').sort((a, b) => (a.closedAt < b.closedAt ? 1 : -1));
    return { active, closed, total: r2(active.reduce((a, d) => a + d.amount, 0)), accrued: r2(active.reduce((a, d) => a + d.accrued, 0)),
      atEnd: r2(active.reduce((a, d) => a + d.atEnd, 0)), received: r2(closed.reduce((a, d) => a + (d.interest || 0), 0)), next: active[0] || null, due: active.filter((d) => d.due).length };
  }

  /* Dobânda: procent anual, calculată zilnic pe sold, plătită lunar în ziua „payDay” (ex. 19), cu impozitul deja reținut.
     O plată din ziua P acoperă zilele de după plata anterioară până la P inclusiv. */
  const dayAdd = (key, n) => { const d = new Date(key + 'T12:00'); d.setDate(d.getDate() + n); return dayOf(localISO(d)); };
  function payOn(state, y, m0) {
    const d = new Date(y, m0, 1), dim = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(Math.min(dim, Math.max(1, state.settings.savings.payDay || 1)));
  }
  function nextPayAfter(state, key) {            // prima zi de plată strict după „key”
    const [y, m] = key.split('-').map(Number);
    const p = payOn(state, y, m - 1);
    return p > key ? p : payOn(state, y, m);
  }
  function lastPayOnOrBefore(state, key) {
    const [y, m] = key.split('-').map(Number);
    const p = payOn(state, y, m - 1);
    return p <= key ? p : payOn(state, y, m - 2);
  }
  function dailyInterest(state, key) {
    const s = state.settings.savings;
    const g = Math.max(0, savingsBalance(state, key + 'T23:59')) * s.apr / 365;
    return { gross: g, net: g * (1 - s.tax) };
  }
  /* dobânda pentru zilele din (fromExcl, toIncl] */
  function interestBetween(state, fromExcl, toIncl) {
    let gross = 0, net = 0;
    for (let d = dayAdd(fromExcl, 1), g = 0; d <= toIncl && g < 400; d = dayAdd(d, 1), g++) { const x = dailyInterest(state, d); gross += x.gross; net += x.net; }
    return { gross: r2(gross), net: r2(net), grossRaw: gross, netRaw: net };
  }
  const savFirstDay = (state) => (state.savings.length ? dayOf(state.savings.slice().sort(byDate)[0].date) : null);
  function accrueSavings(state, now) {
    now = now || new Date();
    // estimările vechi (versiunea 1.4, pe luni calendaristice) se refac pe perioadele de plată
    state.savings = state.savings.filter((e) => !(e.kind === 'interest' && e.est && !e.payOn));
    const first = savFirstDay(state);
    if (!first) return 0;
    const today = dayOf(localISO(now)), through = state.settings.savings.setupThrough || '';
    let P = nextPayAfter(state, first), added = 0;
    for (let g = 0; g < 600 && P <= today; g++) {
      const prev = lastPayOnOrBefore(state, dayAdd(P, -1));
      if (P > through && !state.savings.some((e) => e.kind === 'interest' && dayOf(e.date) === P)) {
        const it = interestBetween(state, prev, P);
        if (it.net > 0) { state.savings.push({ id: uid(), kind: 'interest', payOn: P, date: P + 'T09:00', amount: it.net, gross: it.gross, est: true, note: 'Dobândă netă (estimată)' }); added++; }
      }
      P = nextPayAfter(state, P);
    }
    return added;
  }
  /* Suma reală primită de la bancă înlocuiește estimarea. */
  function setInterestReal(state, id, amount) {
    const e = state.savings.find((x) => x.id === id && x.kind === 'interest');
    amount = r2(parseFloat(amount));
    if (!e) throw new Error('Nu găsesc dobânda.');
    if (!(amount >= 0)) throw new Error('Scrie suma primită.');
    e.amount = amount; e.est = false; e.note = 'Dobândă netă primită';
    return e;
  }
  /* Câștigat de la ultima plată până azi (zilele încheiate) și cât vine la plata următoare. */
  function savingsNext(state, now) {
    now = now || new Date();
    const today = dayOf(localISO(now)), first = savFirstDay(state);
    const next = nextPayAfter(state, today);   // dacă azi e ziua plății, dobânda de azi e deja trecută
    if (!first) return { since: today, date: next, accrued: 0, estNext: 0, daily: 0, grossAccrued: 0 };
    let since = lastPayOnOrBefore(state, today);
    if (since < dayAdd(first, -1)) since = dayAdd(first, -1);
    const acc = interestBetween(state, since, dayAdd(today, -1));
    const daily = dailyInterest(state, today).net;
    let left = 0; for (let d = today, g = 0; d <= next && g < 40; d = dayAdd(d, 1), g++) left++;
    return { since, date: next, accrued: r2(acc.netRaw), grossAccrued: r2(acc.grossRaw), daily, estNext: r2(acc.netRaw + daily * left) };
  }
  /* Configurarea contului: ziua plății, de când îl ai, cât ai depus, câtă dobândă ai primit până acum. */
  function savingsSetup(state, p) {
    const s = state.settings.savings;
    const payDay = Math.min(31, Math.max(1, parseInt(p.payDay, 10) || 1));
    const start = String(p.start || '').slice(0, 10), principal = r2(parseFloat(p.principal) || 0), received = r2(parseFloat(p.received) || 0);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(start)) throw new Error('Alege data de când ai contul.');
    if (!(principal > 0)) throw new Error('Scrie cât ai depus.');
    s.payDay = payDay;
    state.savings = state.savings.filter((e) => e.kind !== 'set' && e.kind !== 'interest');
    state.savings.push({ id: uid(), kind: 'set', date: start + 'T08:00', amount: principal, note: 'Sold de pornire' });
    const today = dayOf(localISO(p.now || new Date()));
    const lastP = lastPayOnOrBefore(state, today);
    s.setupThrough = lastP > start ? lastP : null;
    if (received > 0 && lastP > start) state.savings.push({ id: uid(), kind: 'interest', payOn: lastP, date: lastP + 'T09:00', amount: received, est: false, note: 'Dobândă primită până la configurare' });
    if (p.fromFund && p.fund) addTx(state, { kind: 'invest', fund: p.fund, amount: principal, date: start + 'T08:00', cat: 'Economii', note: 'Depunere ' + s.name, src: 'savings-setup' });
    return accrueSavings(state, p.now);
  }

  /* ---------- calculator de dobândă (nu salvează nimic) ----------
     Același model ca la cont: dobândă zilnică pe sold (apr/365), adunată și plătită lunar în ziua payDay,
     cu impozitul reținut la plată. Depunerile: prima chiar în ziua de pornire, apoi la fiecare lună / săptămână. */
  function savCalcRates(apr, tax) { const a = Math.max(0, apr) * (1 - Math.min(1, Math.max(0, tax))); return { a, day: a / 365, week: a * 7 / 365, month: a / 12, year: Math.pow(1 + a / 12, 12) - 1 }; }
  function savCalcEarn(amount, apr, tax) {
    const r = savCalcRates(apr, tax), P = Math.max(0, amount || 0);
    return { day: P * r.day, week: P * r.week, month: P * r.month, year: P * r.year, yearGross: P * (Math.pow(1 + Math.max(0, apr) / 12, 12) - 1) };
  }
  function savCalcNeeded(want, per, apr, tax) {
    const r = savCalcRates(apr, tax)[per];
    return r > 0 ? Math.max(0, want || 0) / r : Infinity;
  }
  function savCalcRun(o) {
    const apr = Math.max(0, o.apr || 0), keep = 1 - Math.min(1, Math.max(0, o.tax || 0));
    const months = Math.min(600, Math.max(0, Math.round(o.months || 0))), dep = Math.max(0, o.dep || 0), weekly = o.freq === 'w';
    const payDay = Math.min(31, Math.max(1, parseInt(o.payDay, 10) || 1));
    const d0 = o.from ? new Date(String(o.from).slice(0, 10) + 'T12:00') : new Date();
    d0.setHours(12, 0, 0, 0);
    const addM = (k) => { const x = new Date(d0.getFullYear(), d0.getMonth() + k, 1, 12); x.setDate(Math.min(d0.getDate(), new Date(x.getFullYear(), x.getMonth() + 1, 0).getDate())); return x; };
    const key = (x) => x.getFullYear() * 10000 + (x.getMonth() + 1) * 100 + x.getDate();
    const isPay = (x) => x.getDate() === Math.min(payDay, new Date(x.getFullYear(), x.getMonth() + 1, 0).getDate());
    const marks = []; for (let k = 0; k <= months; k++) marks.push(key(addM(k)));
    const end = marks[months];
    let bal = Math.max(0, o.start || 0), acc = 0, paid = 0, put = 0, nDep = 0, mi = 1, day = 0, nextDep = dep > 0 && months > 0 ? key(d0) : Infinity, depM = 1;
    const series = [{ m: 0, bal, put: bal, int: 0 }];
    for (let x = new Date(d0); key(x) < end; x.setDate(x.getDate() + 1), day++) {
      const k = key(x);
      if (k === nextDep) {
        bal += dep; put += dep; nDep++;
        if (weekly) { const y = new Date(x); y.setDate(y.getDate() + 7); nextDep = key(y); } else nextDep = marks[depM++] < end ? marks[depM - 1] : Infinity;
      }
      acc += bal * apr / 365;
      if (isPay(x) && day > 0) { const net = acc * keep; bal += net; paid += net; acc = 0; }
      const kn = new Date(x); kn.setDate(kn.getDate() + 1);
      if (key(kn) === marks[mi]) { series.push({ m: mi, bal: bal + acc * keep, put: Math.max(0, o.start || 0) + put, int: paid + acc * keep }); mi++; }
    }
    const pending = acc * keep, start = Math.max(0, o.start || 0);
    return { final: bal + pending, start, deposits: put, nDep, interest: paid + pending, pending, months, series };
  }
  /* Cât trebuie depus periodic ca să ajungi la „target” în „months”. Soldul final crește liniar cu depunerea. */
  function savCalcGoal(o) {
    const base = savCalcRun(Object.assign({}, o, { dep: 0 })).final;
    if (base >= o.target) return { dep: 0, run: savCalcRun(Object.assign({}, o, { dep: 0 })), already: true };
    const one = savCalcRun(Object.assign({}, o, { dep: 1 }));
    const per = one.final - base;
    if (!(per > 0)) return { dep: Infinity, run: null };
    const dep = Math.ceil((o.target - base) / per * 100) / 100;
    return { dep, run: savCalcRun(Object.assign({}, o, { dep })), already: false };
  }

  /* ---------- venit pasiv: dobândă + recompense Earn + venituri pasive (Honeygain etc.) ---------- */
  // un tip de venit e „pasiv” dacă e bifat în Setări sau dacă numele lui spune asta (Pasiv, Honeygain)
  function isPassiveType(state, type) {
    if (!type) return false;
    const L = state.settings.passiveTypes;
    if (Array.isArray(L) && L.indexOf(type) >= 0) return true;
    return /pasiv|passive|honeygain/i.test(type);
  }
  function passiveIncome(state, fromISO, toISO) {
    const rate = state.fx.usdRon || 4.8;
    const price = (c) => (c === 'USDT' || c === 'USDC' ? 1 : (state.prices[c] && state.prices[c].p) || 0);
    let interest = 0, earnLei = 0, earnEstimatedLei = 0, reviewCount = 0;
    state.savings.forEach((e) => { if (e.kind === 'interest' && e.date >= fromISO && e.date < toISO) interest += e.amount; });
    let deposits = 0, apps = 0;
    (state.deposits || []).forEach((d) => { if (d.status === 'closed' && d.interest && d.closedAt >= fromISO.slice(0, 10) && d.closedAt < toISO.slice(0, 10)) deposits += d.interest; });
    state.tx.forEach((t) => { if (t.kind === 'income' && isPassiveType(state, t.sub) && t.date >= fromISO && t.date < toISO) apps += t.amount; });   // Honeygain și alte venituri pasive
    state.crypto.forEach((e) => { if (e.kind === 'reward' && !e.archived && e.date >= fromISO && e.date < toISO) { if (rewardNeedsReview(e)) reviewCount++; else if (e.est) earnEstimatedLei += e.qty * price(e.coin) * rate; else if (e.incomeClass !== 'correction') earnLei += (e.src === 'earnReport' && e.usd != null ? e.usd : e.qty * price(e.coin)) * rate; } });
    const a = new Date(fromISO).getTime(), b = Math.min(Date.now(), new Date(toISO).getTime());
    if (b > a) (state.earn || []).forEach((e) => {
      if (e.active === false || e.archived) return;
      const q = Math.max(0, earnAccrued(e, b).acc - earnAccrued(e, a).acc);
      earnEstimatedLei += q * price(e.coin) * rate;
    });
    return { interest: r2(interest + deposits), savingsInterest: r2(interest), deposits: r2(deposits), apps: r2(apps), earnLei: r2(earnLei), earnEstimatedLei: r2(earnEstimatedLei), reviewCount, total: r2(interest + deposits + apps + earnLei) };
  }
  function passiveYearEstimate(state) {
    const s = state.settings.savings, rate = state.fx.usdRon || 4.8;
    const sav = savingsBalance(state) * (Math.pow(1 + s.apr * (1 - s.tax) / 12, 12) - 1);
    const R = state.earnReport && state.earnReport.mode === 'report' ? state.earnReport : null;
    const pr = (c) => (isStable(c) ? 1 : (state.prices[c] && state.prices[c].p) || 0);
    const earn = (R ? (R.positions || []).reduce((x, p) => x + p.qty * pr(p.coin) * (p.apr || 0), 0) : earnSummary(state).reduce((x, e) => x + (e.yearUsd || 0), 0)) * rate;
    const dep = (state.deposits || []).filter((d) => d.status === 'active').reduce((x, d) => x + d.amount * d.apr * (1 - d.tax), 0);
    const now = new Date(), yAgo = localISO(new Date(now.getTime() - 365 * 864e5));
    const apps = state.tx.filter((t) => t.kind === 'income' && isPassiveType(state, t.sub) && t.date >= yAgo).reduce((x, t) => x + t.amount, 0);   // ce a adus în ultimul an
    return { savings: r2(sav), deposits: r2(dep), earn: r2(earn), apps: r2(apps), total: r2(sav + dep + earn + apps) };
  }

  /* ---------- corecturi (când ceva nu s-a importat bine) ---------- */
  function fundSetBalance(state, fund, target, date) {
    target = r2(parseFloat(target));
    if (!Number.isFinite(target)) throw new Error('Scrie soldul.');
    const diff = r2(target - (balances(state)[fund] || 0));
    if (Math.abs(diff) < 0.005) return 0;
    const al = {}; al[fund] = diff;
    addTx(state, { kind: 'adjust', amount: Math.abs(diff), alloc: al, date: date || localISO(), note: 'Corectură sold ' + fund });
    return diff;
  }
  /* moneda: cantitatea totală reală (inclusiv ce e în Earn) și, opțional, prețul mediu în $ */
  function cryptoFix(state, p) {
    const coin = String(p.coin || '').trim().toUpperCase(), q = parseFloat(p.qty);
    if (!/^[A-Z0-9]{2,20}$/.test(coin) || !Number.isFinite(q) || !(q >= 0)) throw new Error('Scrie moneda și cantitatea.');
    const date = p.date || localISO();
    const previous = cryptoReplay(state).coins[coin];
    const e = { id: uid(), kind: 'fix', date, coin, qty: q, previousQty: previous ? previous.qty : 0, previousCostUsd: previous ? previous.costUsd : 0 };
    if (p.avgUsd != null && p.avgUsd !== '' && (!Number.isFinite(Number(p.avgUsd)) || Number(p.avgUsd) < 0)) throw new Error('Prețul mediu trebuie să fie un număr pozitiv sau zero.');
    if (p.avgUsd != null && p.avgUsd !== '' && parseFloat(p.avgUsd) >= 0) e.costUsd = q * parseFloat(p.avgUsd);
    if(p.priceOnly){if(e.costUsd==null)throw new Error('Lipsește prețul mediu.');e.kind='costFix';state.crypto.push(e);return e;}
    // Earn pe moneda asta: recompensele de până acum sunt deja în cifra reală
    (state.earn || []).forEach((x) => { if (x.active !== false && x.coin === coin) { const before = JSON.parse(JSON.stringify(x)); x.qty = x.qty + (x.type === 'locked' ? 0 : earnAccrued(x, new Date(date).getTime()).acc); x.start = date; earnLog(state, x, 'checkpoint', date, before); } });
    state.crypto.push(e); return e;
  }
  function cryptoFixStable(state, usdAmount, date) {
    const u = parseFloat(usdAmount); if (!(u >= 0)) throw new Error('Scrie suma în dolari.');
    const e = { id: uid(), kind: 'fixStable', date: date || localISO(), usd: u }; state.crypto.push(e); return e;
  }
  function cryptoFixInvested(state, targetLei, date) {
    const t = parseFloat(targetLei); if (!(t >= 0)) throw new Error('Scrie suma în lei.');
    const d = r2(t - cryptoValue(state).netInvestedLei);
    if (Math.abs(d) < 0.005) return 0;
    state.crypto.push({ id: uid(), kind: 'fixLei', date: date || localISO(), lei: d }); return d;
  }

  /* ---------- recurente ---------- */
  function runRecurring(state, now) {
    now = now || new Date();
    let added = 0;
    state.recurring.forEach((r) => {
      if (!r.active) return;
      let ym = r.lastYM || r.startYM || (now.getFullYear() + '-' + pad(now.getMonth() + 1));
      if (!r.lastYM) {   // prima lună: o adăugăm dacă ziua a trecut
        const [y, m] = ym.split('-').map(Number);
        ym = new Date(y, m - 2, 1); ym = ym.getFullYear() + '-' + pad(ym.getMonth() + 1);
      }
      for (let guard = 0; guard < 24; guard++) {
        const [y, m] = ym.split('-').map(Number);
        const nd = new Date(y, m, 1);
        const nYM = nd.getFullYear() + '-' + pad(nd.getMonth() + 1);
        const dim = new Date(nd.getFullYear(), nd.getMonth() + 1, 0).getDate();
        const due = new Date(nd.getFullYear(), nd.getMonth(), Math.min(r.day, dim), 9, 0);
        if (due > now) break;
        addTx(state, { kind: r.kind, sub: r.sub, amount: r.amount, cat: r.cat, fund: r.fund, to: r.to,
          note: (r.note ? r.note + ' ' : '') + '(recurent)', date: localISO(due), src: 'recurring', link: r.id });
        r.lastYM = nYM; ym = nYM; added++;
      }
    });
    return added;
  }

  /* ---------- statistici ---------- */
  const isExpense = (t) => t.kind === 'expense' || (t.kind === 'fund' && t.src !== 'crypto' && t.src !== 'savings');
  function periodStats(state, from, to, opts) {
    opts = opts || {};
    let income = 0, expense = 0, invested = 0, fromFunds = 0;
    const cats = {}, incTypes = {}, days = {};
    state.tx.forEach((t) => {
      if (t.date < from || t.date >= to) return;
      if (t.kind === 'income') { income += t.amount; incTypes[t.sub] = (incTypes[t.sub] || 0) + t.amount; }
      else if (isExpense(t)) {
        const c = t.cat || (t.kind === 'fund' ? 'Din ' + t.fund : 'Altele');
        if (opts.cat && c !== opts.cat) return;
        expense += t.amount; cats[c] = (cats[c] || 0) + t.amount;
        if (t.kind === 'fund') fromFunds += t.amount;
        const d = dayOf(t.date); days[d] = (days[d] || 0) + t.amount;
      } else if (t.kind === 'invest') invested += t.amount;
    });
    const catList = Object.keys(cats).map((k) => ({ name: k, value: r2(cats[k]) })).sort((a, b) => b.value - a.value);
    return { income: r2(income), expense: r2(expense), invested: r2(invested), saved: r2(income - expense),
      fromFunds: r2(fromFunds), fromCheltuieli: r2(expense - fromFunds), cats: catList, incTypes, days };
  }
  function monthRange(ym, start) {
    const [y, m] = ym.split('-').map(Number);
    const sd = Math.min(28, Math.max(1, start || 1));
    const n = new Date(y, m, 1);
    return [ym + '-' + pad(sd) + 'T00:00', n.getFullYear() + '-' + pad(n.getMonth() + 1) + '-' + pad(sd) + 'T00:00'];
  }
  /* luna financiară în care cade o zi (dacă luna ta începe pe 20, 5 noiembrie e încă „octombrie”) */
  function finYM(d, start) {
    d = d || new Date();
    const sd = Math.min(28, Math.max(1, start || 1));
    const x = d.getDate() < sd ? new Date(d.getFullYear(), d.getMonth() - 1, 1) : d;
    return x.getFullYear() + '-' + pad(x.getMonth() + 1);
  }
  function monthsBack(ym, n) {
    const out = [];
    const [y, m] = ym.split('-').map(Number);
    for (let i = n - 1; i >= 0; i--) { const d = new Date(y, m - 1 - i, 1); out.push(d.getFullYear() + '-' + pad(d.getMonth() + 1)); }
    return out;
  }
  function feeReport(state) {
    const cv = cryptoValue(state);
    const byMonth = {}, byType = {};
    let total = 0;
    cv.fees.forEach((f) => {
      const m = monthOf(f.date);
      byMonth[m] = (byMonth[m] || 0) + f.lei; byType[f.type] = (byType[f.type] || 0) + f.lei; total += f.lei;
    });
    return { total: r2(total), byMonth, byType, pctOfInvested: cv.netInvestedLei > 0 ? total / cv.netInvestedLei : 0 };
  }

  /* ---------- avere netă ---------- */
  function netWorth(state) {
    const b = balances(state);
    const funds = fundsTotal(b);
    const crypto = cryptoValue(state);
    const sav = savingsBalance(state), dep = depositsBalance(state);
    return { funds, crypto: crypto.valueLei, savings: r2(sav + dep), deposits: dep, net: r2(funds + crypto.valueLei + sav + dep), balances: b, cryptoDetail: crypto };
  }
  function snapshot(state, now) {
    const d = dayOf(localISO(now || new Date()));
    state.snapshots[d] = netWorth(state).net;
  }
  /* Serie pentru grafic: zilele cu poză reală + în rest fonduri + economii calculate din istoric. */
  function worthSeries(state, days) {
    const out = [];
    const today = new Date();
    const firsts = [state.tx[0], state.savings.slice().sort(byDate)[0]].filter(Boolean).map((e) => dayOf(e.date)).sort();
    const firstDay = firsts[0] || dayOf(localISO(today));
    for (let i = days - 1; i >= 0; i--) {
      const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() - i);
      const key = dayOf(localISO(d));
      if (key < firstDay) continue;              // nu desenăm zilele dinainte să existe date
      let v = state.snapshots[key];
      if (v == null) {
        // fără poză reală: fonduri + economii + ce ai băgat în crypto până atunci (în lei)
        const upto = key + 'T23:59';
        const inCrypto = state.crypto.reduce((s, e) => {
          if (e.date > upto) return s;
          if (e.kind === 'deposit' || e.kind === 'open' || e.kind === 'openStable') return s + e.lei;
          if (e.kind === 'withdraw') return s - e.lei;
          return s;
        }, 0);
        v = r2(fundsTotal(balances(state, upto)) + savingsBalance(state, upto) + depositsBalance(state, upto) + inCrypto);
      }
      out.push({ d: key, v });
    }
    return out;
  }

  /* ---------- profil: animalul de companie e o categorie, banca dă numele contului de economii ---------- */
  function setPet(state, name) {
    const s = state.settings, old = s.profile.pet || 'Animal de companie';
    name = String(name || '').trim();
    s.profile.pet = name;
    if (!name) return;
    if (s.categories.indexOf(old) >= 0 && s.categories.indexOf(name) < 0) renameCategory(state, old, name);
    else if (s.categories.indexOf(name) < 0) s.categories.splice(Math.max(0, s.categories.length - 2), 0, name);
  }
  function setBank(state, bank) {
    const s = state.settings, old = s.profile.bank;
    bank = String(bank || '').trim();
    if (s.savings.name === 'Cont de economii' || s.savings.name === 'Economii ' + old) s.savings.name = bank ? 'Economii ' + bank : 'Cont de economii';
    s.profile.bank = bank;
  }

  /* ---------- bani disponibili (Acasă) ---------- */
  function availableFunds(state) {
    const act = activeFunds(state), a = state.settings.available;
    return Array.isArray(a) ? act.filter((f) => a.indexOf(f) >= 0) : act;
  }
  /* Soldul fondurilor alese, zi cu zi (o singură trecere prin tranzacții). */
  function fundSeries(state, days, funds) {
    const set = {}; (funds || availableFunds(state)).forEach((f) => { set[f] = 1; });
    const tx = state.tx.slice().sort(byDate);
    const today = new Date();
    const firstDay = tx.length ? dayOf(tx[0].date) : dayOf(localISO(today));
    const out = [];
    let i = 0, v = 0;
    for (let k = days - 1; k >= 0; k--) {
      const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() - k);
      const key = dayOf(localISO(d)), upto = key + 'T23:59';
      while (i < tx.length && tx[i].date <= upto) { const al = tx[i].alloc || {}; Object.keys(al).forEach((f) => { if (set[f]) v += al[f]; }); i++; }
      if (key < firstDay) continue;
      out.push({ d: key, v: r2(v) });
    }
    return out;
  }

  /* ---------- raport investiții: cât ai băgat și cât valorează ---------- */
  function savingsReport(state, uptoISO) {
    let bal = 0, principal = 0, interest = 0;
    state.savings.slice().sort(byDate).forEach((e) => {
      if (uptoISO && e.date > uptoISO) return;
      if (e.kind === 'deposit') { bal += e.amount; principal += e.amount; }
      else if (e.kind === 'withdraw') { const k = bal > 0 ? Math.min(1, e.amount / bal) : 0; principal -= principal * k; interest -= interest * k; bal -= e.amount; }
      else if (e.kind === 'interest') { bal += e.amount; interest += e.amount; }
      else if (e.kind === 'set') {
        const diff = e.amount - bal;
        if (bal <= 0.005 && principal <= 0.005) principal += diff;   // primul sold: e bani puși de tine
        else interest += diff;                                        // corecturi ulterioare: dobânda reală
        bal = e.amount;
      }
    });
    return { balance: r2(bal), principal: r2(principal), interest: r2(interest) };
  }
  function investReport(state) {
    const cv = cryptoValue(state), sv = savingsReport(state);
    sv.accrued = savingsNext(state).accrued;               // dobândă câștigată, încă neplătită
    sv.interest = r2(sv.interest + sv.accrued); sv.balance = r2(sv.balance + sv.accrued);
    const fr = feeReport(state), ds = depositsSummary(state);
    const dp = { invested: ds.total, value: r2(ds.total + ds.accrued), pl: ds.accrued, plPct: ds.total > 0 ? ds.accrued / ds.total : 0, received: ds.received, count: ds.active.length };
    const invested = cv.netInvestedLei + sv.principal + dp.invested, value = cv.valueLei + sv.balance + dp.value;
    const pl = value - invested;
    return {
      invested: r2(invested), value: r2(value), pl: r2(pl), plPct: invested > 0 ? pl / invested : 0,
      crypto: { invested: cv.netInvestedLei, value: cv.valueLei, pl: cv.realPlLei, plPct: cv.netInvestedLei > 0 ? cv.realPlLei / cv.netInvestedLei : 0, detail: cv },
      savings: Object.assign({ pl: sv.interest, plPct: sv.principal > 0 ? sv.interest / sv.principal : 0 }, sv),
      deposits: dp,
      fees: fr.total
    };
  }
  /* Monedele deținute vreodată (pentru istoricul de prețuri). */
  function coinsEver(state) {
    const set = {};
    state.crypto.forEach((e) => { [e.coin, e.from].forEach((c) => { if (c && !isStable(c)) set[c] = 1; }); });
    return Object.keys(set);
  }
  /* Valoare portofoliu vs bani băgați, zi cu zi. Prețurile vin din state.hist (închideri zilnice Binance). */
  function portfolioSeries(state, days) {
    const today = new Date();
    const firsts = [state.crypto.slice().sort(byDate)[0], state.savings.slice().sort(byDate)[0]].filter(Boolean).map((e) => dayOf(e.date)).sort();
    if (!firsts.length) return [];
    const rate = state.fx.usdRon || 4.8, hist = state.hist || {};
    const last = {};
    const out = [];
    for (let k = days - 1; k >= 0; k--) {
      const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() - k);
      const key = dayOf(localISO(d));
      Object.keys(hist).forEach((c) => { if (c[0] !== '_' && hist[c][key] != null) last[c] = hist[c][key]; });
      if (key < firsts[0]) continue;
      const upto = key + 'T23:59';
      const rp = cryptoReplay(state, upto), sv = savingsReport(state, upto);
      let usd = rp.stableUsd;
      Object.values(rp.coins).forEach((c) => {
        if (c.qty <= 1e-12) return;
        const p = c.coin === 'USDT' || c.coin === 'USDC' ? 1 : (k === 0 && state.prices[c.coin] ? state.prices[c.coin].p : last[c.coin]);
        usd += p != null ? c.qty * p : c.costUsd;
      });
      out.push({ d: key, value: r2(usd * rate + sv.balance), invested: r2(rp.depositedLei - rp.withdrawnLei + sv.principal) });
    }
    return out;
  }

  /* ---------- obiective ---------- */
  function goalProgress(state, g) {
    const b = balances(state);
    // dacă mai multe obiective sunt pe același fond, banii se dau în ordinea în care le-ai creat
    const same = state.goals.filter((x) => x.fund === g.fund && !x.done);
    let left = Math.max(0, b[g.fund] || 0), have = 0;
    for (const x of same) { const take = Math.min(left, x.target); if (x.id === g.id) { have = take; break; } left -= take; }
    if (g.done) have = g.target;
    let perMonth = null, monthsLeft = null;
    if (g.by && !g.done) {
      const now = new Date(), end = new Date(g.by + 'T12:00');
      monthsLeft = Math.max(0, (end.getFullYear() - now.getFullYear()) * 12 + end.getMonth() - now.getMonth() + (end.getDate() >= now.getDate() ? 0 : -1));
      perMonth = r2(Math.max(0, g.target - have) / Math.max(1, monthsLeft));
    }
    return { have: r2(have), share: g.target > 0 ? Math.min(1, have / g.target) : 0, left: r2(Math.max(0, g.target - have)), perMonth, monthsLeft };
  }

  /* ---------- comparație cu perioada de dinainte, la aceeași zi ---------- */
  function paceCompare(state, start, now) {
    now = now || new Date();
    const ym = finYM(now, start);
    const [from] = monthRange(ym, start);
    const [y, m] = ym.split('-').map(Number);
    const pd = new Date(y, m - 2, 1), prevYM = pd.getFullYear() + '-' + pad(pd.getMonth() + 1);
    const [pFrom, pTo] = monthRange(prevYM, start);
    const elapsed = now.getTime() - new Date(from).getTime();
    const pCut = localISO(new Date(new Date(pFrom).getTime() + elapsed));
    const cur = periodStats(state, from, localISO(now) + ':59').expense;
    const prev = periodStats(state, pFrom, pCut < pTo ? pCut : pTo).expense;
    const prevFull = periodStats(state, pFrom, pTo).expense;
    return { cur, prev, prevFull, prevYM, diffPct: prev > 0 ? (cur - prev) / prev : null };
  }

  /* ---------- setări: fonduri, venituri, categorii, bancnote ---------- */
  function cleanName(n) { n = String(n || '').trim(); if (!n) throw new Error('Scrie un nume.'); return n; }
  function renameFund(state, oldN, newN) {
    newN = cleanName(newN);
    if (oldN === newN) return;
    if (fundNames(state).indexOf(newN) >= 0) throw new Error('Există deja un fond „' + newN + '”.');
    const s = state.settings;
    fundInfo(state, oldN).name = newN;
    const sw = (v) => (v === oldN ? newN : v);
    (state.goals || []).forEach((g) => { g.fund = sw(g.fund); });
    if (Array.isArray(s.available)) s.available = s.available.map(sw);
    state.tx.forEach((t) => {
      if (t.alloc && t.alloc[oldN] !== undefined) { t.alloc[newN] = t.alloc[oldN]; delete t.alloc[oldN]; }
      t.fund = sw(t.fund); t.to = sw(t.to);
    });
    Object.keys(s.splits).forEach((k) => { const sp = s.splits[k]; if (sp[oldN] !== undefined) { sp[newN] = sp[oldN]; delete sp[oldN]; } });
    s.cashOrder = s.cashOrder.map(sw); s.expenseFund = sw(s.expenseFund);
    s.binance.cryptoFund = sw(s.binance.cryptoFund); s.savings.fund = sw(s.savings.fund);
    state.recurring.forEach((r) => { r.fund = sw(r.fund); r.to = sw(r.to); });
    state.crypto.forEach((e) => { e.fund = sw(e.fund); });
    state.shortcuts.forEach((x) => { ['fund', 'fundFrom', 'fundTo'].forEach((k) => { x.preset[k] = sw(x.preset[k]); }); });
  }
  function addFund(state, name, color, icon) {
    name = cleanName(name);
    if (fundNames(state).indexOf(name) >= 0) throw new Error('Există deja un fond „' + name + '”.');
    state.settings.funds.push({ name, color: color || PALETTE[state.settings.funds.length % PALETTE.length], icon: icon || 'funds', archived: false });
    Object.keys(state.settings.splits).forEach((k) => { state.settings.splits[k][name] = 0; });
    if (Array.isArray(state.settings.available)) state.settings.available.push(name);   // un fond nou e bani de folosit
  }
  function setFundArchived(state, name, archived) {
    const s = state.settings;
    if (archived) {
      const bal = balances(state)[name] || 0;
      if (Math.abs(bal) > 0.009) throw new Error('„' + name + '” mai are ' + bal + ' lei. Mută-i întâi în alt fond.');
      if (activeFunds(state).length <= 1) throw new Error('Trebuie să rămână cel puțin un fond.');
      if ([s.expenseFund, s.binance.cryptoFund, s.savings.fund].indexOf(name) >= 0) throw new Error('„' + name + '” e folosit de cheltuieli, crypto sau economii. Alege alt fond acolo întâi.');
      const used = Object.keys(s.splits).filter((k) => (s.splits[k][name] || 0) > 0);
      if (used.length) throw new Error('„' + name + '” primește procente din ' + used.join(', ') + '. Pune 0% acolo întâi.');
    }
    fundInfo(state, name).archived = !!archived;
  }
  function addIncomeType(state, name) {
    name = cleanName(name);
    const s = state.settings;
    if (s.incomeTypes.indexOf(name) >= 0) throw new Error('Există deja „' + name + '”.');
    s.incomeTypes.push(name);
    s.splits[name] = {}; fundNames(state).forEach((f) => { s.splits[name][f] = 0; });
    s.splits[name][s.expenseFund] = 1;          // pornește cu 100% la cheltuieli, apoi îl ajustezi
  }
  function renameIncomeType(state, oldN, newN) {
    newN = cleanName(newN);
    const s = state.settings;
    if (oldN === newN) return;
    if (s.incomeTypes.indexOf(newN) >= 0) throw new Error('Există deja „' + newN + '”.');
    s.incomeTypes = s.incomeTypes.map((t) => (t === oldN ? newN : t));
    s.splits[newN] = s.splits[oldN]; delete s.splits[oldN];
    state.tx.forEach((t) => { if (t.kind === 'income' && t.sub === oldN) t.sub = newN; });
    state.recurring.forEach((r) => { if (r.sub === oldN) r.sub = newN; });
    state.shortcuts.forEach((x) => { if (x.preset.sub === oldN) x.preset.sub = newN; });
  }
  function deleteIncomeType(state, name) {
    const s = state.settings;
    if (state.tx.some((t) => t.kind === 'income' && t.sub === name)) throw new Error('Ai venituri „' + name + '” în istoric. Îl poți doar redenumi.');
    if (s.incomeTypes.length <= 1) throw new Error('Trebuie să rămână cel puțin un tip de venit.');
    s.incomeTypes = s.incomeTypes.filter((t) => t !== name); delete s.splits[name];
  }
  function renameCategory(state, oldN, newN) {
    newN = cleanName(newN);
    const s = state.settings;
    if (oldN === newN) return;
    if (s.categories.indexOf(newN) >= 0) throw new Error('Există deja categoria „' + newN + '”.');
    s.categories = s.categories.map((c) => (c === oldN ? newN : c));
    state.tx.forEach((t) => { if (t.cat === oldN) t.cat = newN; });
    state.recurring.forEach((r) => { if (r.cat === oldN) r.cat = newN; });
    state.shortcuts.forEach((x) => { if (x.preset.cat === oldN) x.preset.cat = newN; if (x.label === oldN) x.label = newN; });
  }
  function addDenom(state, label, value, cur) {
    label = cleanName(label); value = parseFloat(value);
    if (!(value > 0)) throw new Error('Scrie valoarea bancnotei.');
    state.settings.denoms.push({ id: uid(), label, value, cur: cur === 'EUR' ? 'EUR' : 'RON' });
  }
  function deleteDenom(state, id) {
    const it = cashSummary(state).items.find((i) => i.id === id);
    if (it && Math.abs(it.count) > 1e-9) throw new Error('Mai ai ' + it.count + ' × ' + it.label + ' în pușculiță. Scoate-le întâi.');
    state.settings.denoms = state.settings.denoms.filter((d) => d.id !== id);
  }

  /* ---------- import / export ---------- */
  function validateBackup(obj) {
    if (!obj || typeof obj !== 'object' || !Array.isArray(obj.tx)) throw new Error('Fișierul nu e un backup Fonduri.');
    const base = emptyState();
    const st = Object.assign(base, obj);
    st.settings = Object.assign(defaultSettings(), obj.settings || {});
    st.settings.binance = Object.assign(defaultSettings().binance, (obj.settings || {}).binance || {});
    st.settings.savings = Object.assign(defaultSettings().savings, (obj.settings || {}).savings || {});
    st.settings.lock = (obj.settings && obj.settings.lock) || { enabled: false, credId: null };
    st.settings.home = Object.assign(defaultSettings().home, (obj.settings || {}).home || {});
    st.settings.live = Object.assign(defaultSettings().live, (obj.settings || {}).live || {});
    st.settings.theme = Object.assign(defaultSettings().theme, (obj.settings || {}).theme || {});
    st.settings.profile = Object.assign(defaultSettings().profile, (obj.settings || {}).profile || {});
    st.settings.currency = Object.assign(defaultSettings().currency, (obj.settings || {}).currency || {});
    const zs = st.settings.currency.zones; st.settings.currency.zones = {};
    if (zs && typeof zs === 'object') ['crypto', 'savings'].forEach((z) => { if (zs[z] && /^(RON|USD|EUR)$/.test(zs[z].main)) st.settings.currency.zones[z] = { main: zs[z].main, sub: /^(RON|USD|EUR)?$/.test(zs[z].sub || '') ? (zs[z].sub || '') : '' }; });
    if (st.tx.length || st.crypto.length) st.settings.setupDone = true;   // are deja date: nu mai arătăm ecranul de început
    if (!Array.isArray(st.goals)) st.goals = [];
    const pay = (obj.settings || {}).pay;
    st.settings.pay = Object.assign(defaultPay(), pay && typeof pay === 'object' ? pay : {});
    ['cards', 'rules'].forEach((k) => { if (!Array.isArray(st.settings.pay[k])) st.settings.pay[k] = k === 'rules' ? defaultPay().rules : []; });
    if (!Array.isArray(st.inbox)) st.inbox = [];
    if (!Array.isArray(st.paySeen)) st.paySeen = [];
    if (!st.hist || typeof st.hist !== 'object') st.hist = {};
    // fonduri care apar în tranzacții dar lipsesc din listă (fișiere vechi) se adaugă singure
    const known = st.settings.funds.map((f) => f.name);
    st.tx.forEach((t) => Object.keys(t.alloc || {}).forEach((f) => {
      if (known.indexOf(f) < 0) { known.push(f); st.settings.funds.push({ name: f, color: PALETTE[known.length % PALETTE.length], icon: 'funds', archived: false }); }
    }));
    Object.keys(st.settings.splits).forEach((k) => { if (st.settings.incomeTypes.indexOf(k) < 0) st.settings.incomeTypes.push(k); });
    st.tx.sort(byDate);
    return st;
  }
  function exportRows(state) {
    const tx = state.tx.map((t) => ({
      'Dată': t.date.replace('T', ' '), 'Tip': kindLabel(t), 'Sumă (lei)': t.amount, 'Categorie': t.cat || '',
      'Fond': t.fund || '', 'Fond destinație': t.to || '', 'Notă': t.note || '',
      'Împărțire': Object.keys(t.alloc || {}).map((f) => f + ' ' + t.alloc[f]).join(', ')
    }));
    const crypto = cryptoHistory(state).reverse().map((e) => ({
      'Dată': e.date.replace('T', ' '), 'Tip': cryptoEventLabel(e),
      'Monedă': e.kind === 'convert' ? e.from + ' → ' + e.coin : e.coin || 'USD', 'Cantitate': e.kind === 'convert' ? e.fromQty + ' → ' + e.qty : e.qty || e.received || e.usd || '', 'Sumă $': e.usd || '', 'Lei': e.lei || '',
      'Fee $': e.feeUsd != null ? e.feeUsd : (e.kind === 'deposit' ? r2((e.usd - e.received) * 1e4) / 1e4 : ''), 'Notă': e.note || ''
    }));
    const b = balances(state);
    const funds = fundNames(state).map((f) => ({ 'Fond': f, 'Sold (lei)': b[f] }));
    const savings = state.savings.slice().sort(byDate).map((e) => ({ 'Dată': e.date.replace('T', ' '), 'Tip': e.kind, 'Sumă': e.amount, 'Notă': e.note || '' }));
    const cash = cashSummary(state).items.map((i) => ({ 'Bancnote': i.label, 'Bucăți': i.count, 'Valoare (lei)': i.lei }));
    const goals = (state.goals || []).map((g) => { const pr = goalProgress(state, g); return { 'Obiectiv': g.name, 'Fond': g.fund, 'Țintă (lei)': g.target, 'Strâns (lei)': pr.have, 'Până la': g.by || '', 'Atins': g.done ? 'da' : '' }; });
    const ir = investReport(state);
    const inv = [
      { 'Ce': 'Crypto', 'Băgat (lei)': ir.crypto.invested, 'Valoare acum (lei)': ir.crypto.value, 'Profit (lei)': ir.crypto.pl },
      { 'Ce': state.settings.savings.name, 'Băgat (lei)': ir.savings.principal, 'Valoare acum (lei)': ir.savings.balance, 'Profit (lei)': ir.savings.interest },
      { 'Ce': 'Total', 'Băgat (lei)': ir.invested, 'Valoare acum (lei)': ir.value, 'Profit (lei)': ir.pl }
    ];
    return { Tranzactii: tx, Crypto: crypto, Fonduri: funds, Economii: savings, Pusculita: cash, Obiective: goals, Investitii: inv };
  }
  function kindLabel(t) {
    return { income: t.sub || 'Venit', expense: 'Cheltuială', fund: 'Din fond', transfer: 'Mutare', invest: 'Investit', divest: 'Retras', adjust: 'Sold inițial' }[t.kind] || t.kind;
  }

  const FC = {
    FUNDS, FUND_COLORS, INCOME_TYPES, CATEGORIES, DENOMS, PALETTE,
    fundNames, activeFunds, fundInfo, renameFund, addFund, setFundArchived,
    addIncomeType, renameIncomeType, deleteIncomeType, renameCategory, addDenom, deleteDenom,
    defaultSettings, emptyState, uid, r2, pad, localISO, dayOf, monthOf, byDate,
    balances, fundsTotal, incomeAlloc, incomeNeeded, makeTx, addTx, updateTx, deleteTx,
    cashSummary, addCash, exchangeEur,
    cryptoDeposit, cryptoTrade, cryptoConvert, convertAvailable, isStable, cryptoWithdraw, cryptoReward, cryptoEditEvent, cryptoDeleteEvent, cryptoCheck, cryptoReplay, cryptoValue,
    earnAdd, earnLog, parseEarnSheet, earnImportPlan, earnImportApply, earnReportSummary, earnHistPrice, rewardNeedsReview, classifyReward, cryptoHistory, cryptoEventLabel, earnSummary, depositAdd, depositEdit, depositClose, depositReopen, depositDelete, depositsBalance, depositsSummary, depositInterest, depositRate, addMonths, isPassiveType, savingsDeposit, savingsWithdraw, savingsBalance, accrueSavings,
    runRecurring, periodStats, monthRange, monthsBack, feeReport, isExpense,
    payNorm, payRuleFor, payIsMain, payAmount, payIngest, payApprove, payRemember, payDismiss, payOverdue, defaultPay,
    netWorth, snapshot, worthSeries, validateBackup, exportRows, kindLabel,
    savCalcRates, savCalcEarn, savCalcNeeded, savCalcRun, savCalcGoal,
    exName, cryptoBreakdown, earnSpot, earnAutoSync, earnAutoSet, setPet, setBank, savingsSetup, passiveIncome, passiveYearEstimate, fundSetBalance, cryptoFix, cryptoFixStable, cryptoFixInvested, interestBetween, earnAccrued, earnFix, earnStop, setInterestReal, savingsNext, finYM, availableFunds, fundSeries, savingsReport, investReport, coinsEver, portfolioSeries, goalProgress, paceCompare
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = FC;
  else root.FC = FC;
})(typeof window !== 'undefined' ? window : globalThis);
