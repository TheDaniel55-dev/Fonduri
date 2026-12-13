/* Fonduri — interfața. Datele stau doar pe telefon (localStorage). */
(function () {
  'use strict';
  const FC = window.FC;
  const APP_VERSION = '1.16.0';            // aceeași cu VERSION din sw.js (verificat de teste)
  const APP_DATE = '13 decembrie 2026';
  const KEY = 'fonduri.data.v1';
  const $app = document.getElementById('app');

  /* ================= date ================= */
  let S = load();
  function load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) return FC.validateBackup(JSON.parse(raw));
    } catch (e) { console.error(e); }
    return FC.emptyState();
  }
  function save() {
    if (typeof citySoon === 'function') citySoon();
    try { localStorage.setItem(KEY, JSON.stringify(S)); }
    catch (e) { toast('Nu am putut salva pe telefon: ' + e.message, true); }
  }
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});

  /* ================= stare interfață ================= */
  const now0 = new Date();
  const UI = {
    tab: S.settings.startTab || 'home', page: null, sheet: null, args: {},
    range: S.settings.homeRange || 90, invSeg: 'report', repRange: 90, statsMode: 'luna',
    statsYM: FC.finYM(now0, S.settings.monthStart), statsCat: null,
    histQ: '', histF: 'all', histCat: '', openCoin: null, add: null, form: {}, openSet: {}, editFund: null, chartRange: '1L'
  };

  /* ================= formatare ================= */
  const nf = {};
  function fmt(n, d) {
    const k = d == null ? 'a' : d;
    if (!nf[k]) nf[k] = d == null
      ? new Intl.NumberFormat('ro-RO', { minimumFractionDigits: 0, maximumFractionDigits: 2 })
      : new Intl.NumberFormat('ro-RO', { minimumFractionDigits: d, maximumFractionDigits: d });
    return nf[k].format(n || 0);
  }
  const lei = (n, d) => fmt(n, d) + ' lei';
  /* câte zecimale trebuie ca să se vadă 4 cifre utile, și la monede foarte ieftine (PEPE ≈ 0,0000035 $) */
  function smallDec(a) { return a >= 1 || a === 0 ? 2 : Math.min(12, Math.max(4, Math.ceil(-Math.log10(a)) + 3)); }
  function fmtSmall(n, d) { const a = Math.abs(n || 0); if (a >= 1 || a === 0) return fmt(n, 2); return (+(n).toFixed(d)).toLocaleString('ro-RO', { minimumFractionDigits: 2, maximumFractionDigits: d }); }
  const usd = (n) => '$' + fmtSmall(n, smallDec(Math.abs(n || 0)));
  /* --- valuta din Investiții: una principală și una mai mică dedesubt, alese din Setări --- */
  const CURRENCIES = { RON: { s: 'lei', post: true, n: 'Lei (RON)' }, USD: { s: '$', n: 'Dolari (USD)' }, EUR: { s: '€', n: 'Euro (EUR)' } };
  /* zona afișată acum: 'all' (total și raport), 'crypto' (crypto și Earn) sau 'savings' (economii) */
  let ZONE = 'all';
  function zoneCur(z) {
    const g = S.settings.currency || {}, own = (g.zones || {})[z || ZONE];
    return own && CURRENCIES[own.main] ? own : g;
  }
  function inZone(z, f) { const o = ZONE; ZONE = z; try { return f(); } finally { ZONE = o; } }
  const curMain = () => { const c = zoneCur().main; return CURRENCIES[c] ? c : 'RON'; };
  const curSub = () => { const c = zoneCur().sub; return CURRENCIES[c] && c !== curMain() ? c : ''; };
  function perLei(code) {                     // câte unități din valută face 1 leu, la cursul de azi
    const ur = S.fx.usdRon || 4.8;
    return code === 'USD' ? 1 / ur : code === 'EUR' ? (S.fx.usdEur || 0.92) / ur : 1;
  }
  function inCur(l, code, d) {
    const v = (l || 0) * perLei(code), a = Math.abs(v), c = CURRENCIES[code];
    const t = d == null ? (a >= 100 ? fmt(v, 0) : fmtSmall(v, smallDec(a))) : fmt(v, d);
    return c.post ? t + ' ' + c.s : c.s + t;
  }
  const cm = (l, d) => inCur(l, curMain(), d);                                   // valuta principală
  const cms = (l, d) => sign(l, (x) => inCur(x, curMain(), d));                  // principală, cu semn
  const cs = (l, d) => (curSub() ? '≈ ' + inCur(l, curSub(), d) : '');           // secundară, sau nimic
  const css = (l, d) => (curSub() ? '≈ ' + sign(l, (x) => inCur(x, curSub(), d)) : '');
  const cmU = (u, d) => cm(u * (S.fx.usdRon || 4.8), d);                         // dintr-o sumă în dolari
  const csU = (u, d) => cs(u * (S.fx.usdRon || 4.8), d);
  const cmsU = (u, d) => cms(u * (S.fx.usdRon || 4.8), d);
  function bigM(l) {                          // suma mare din capul cardurilor, cu unitatea mai mică
    const code = curMain(), c = CURRENCIES[code], v = (l || 0) * perLei(code), d = Math.abs(v) >= 100 ? 0 : 2;
    return c.post ? fmt(v, d) + '<span style="font-size:.5em;color:var(--muted)"> ' + c.s + '</span>' : c.s + fmt(v, d);
  }
  function qty(n) { return n == null ? '—' : (+n.toFixed(8)).toLocaleString('ro-RO', { maximumFractionDigits: 8 }); }
  function sign(n, f) { return (n > 0 ? '+' : n < 0 ? '−' : '') + (f || fmt)(Math.abs(n)); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
  const MONTHS = ['ianuarie', 'februarie', 'martie', 'aprilie', 'mai', 'iunie', 'iulie', 'august', 'septembrie', 'octombrie', 'noiembrie', 'decembrie'];
  const MSHORT = ['ian', 'feb', 'mar', 'apr', 'mai', 'iun', 'iul', 'aug', 'sep', 'oct', 'noi', 'dec'];
  const DAYS = ['duminică', 'luni', 'marți', 'miercuri', 'joi', 'vineri', 'sâmbătă'];
  function cap(s) { return s.charAt(0).toUpperCase() + s.slice(1); }
  function dayLabel(iso) {
    const d = new Date(iso.slice(0, 10) + 'T12:00');
    const t = new Date(); t.setHours(12, 0, 0, 0);
    const diff = Math.round((t - d) / 864e5);
    if (diff === 0) return 'Azi';
    if (diff === 1) return 'Ieri';
    return cap(DAYS[d.getDay()]) + ', ' + d.getDate() + ' ' + MONTHS[d.getMonth()];
  }
  const timeOf = (iso) => iso.slice(11, 16);
  function ymLabel(ym) { const [y, m] = ym.split('-').map(Number); return cap(MONTHS[m - 1]) + ' ' + y; }
  function daysSince(iso) { return iso ? Math.floor((Date.now() - new Date(iso).getTime()) / 864e5) : null; }
  /* luna financiară (poate începe în altă zi decât 1, din Setări) */
  const MS = () => S.settings.monthStart || 1;
  const mr = (ym) => FC.monthRange(ym, MS());
  const curYM = () => FC.finYM(new Date(), MS());
  function spanLabel(ym) {
    if (MS() === 1) return '';
    const [a, b] = mr(ym), e = new Date(new Date(b).getTime() - 864e5);
    return (+a.slice(8, 10)) + ' ' + MSHORT[+a.slice(5, 7) - 1] + ' – ' + e.getDate() + ' ' + MSHORT[e.getMonth()];
  }

  /* ================= aspect (culori, fundal, mărime text) ================= */
  const THEMES = {
    mov: { name: 'Mov', violet: '#645394', act: '#6F5ADC', actTxt: '#B4A7FF', chart: '#8F7CF0' },
    albastru: { name: 'Albastru', violet: '#2E5C8A', act: '#3A78C9', actTxt: '#9CC3F5', chart: '#5E9BE0' },
    smarald: { name: 'Smarald', violet: '#1E6A57', act: '#1F8F6E', actTxt: '#8FE3C4', chart: '#3FC499' },
    pruna: { name: 'Prună', violet: '#74395F', act: '#A8487F', actTxt: '#F0A6D3', chart: '#D27AB0' },
    chihlimbar: { name: 'Chihlimbar', violet: '#7A5520', act: '#A86B12', actTxt: '#F2C879', chart: '#E3A846' },
    grafit: { name: 'Grafit', violet: '#3A3F52', act: '#555C7A', actTxt: '#C9CCD8', chart: '#9EA3B5' }
  };
  const BGS = {
    denim: { name: 'Black Denim', bg: '#191C27', deep: '#11131B', surf: '#222636', surf2: '#2C3144' },
    ardezie: { name: 'Ardezie', bg: '#1E2229', deep: '#15181D', surf: '#272C35', surf2: '#323843' },
    oled: { name: 'Negru complet', bg: '#000000', deep: '#000000', surf: '#14151C', surf2: '#20222D' }
  };
  const SIZES = { normal: ['Normal', 1], mare: ['Mare', 1.08], xl: ['Foarte mare', 1.16] };
  function applyTheme() {
    const t = S.settings.theme || {}, a = THEMES[t.accent] || THEMES.mov, b = BGS[t.bg] || BGS.denim;
    const r = document.documentElement.style;
    r.setProperty('--violet', a.violet); r.setProperty('--act', a.act); r.setProperty('--actTxt', a.actTxt); r.setProperty('--chart', a.chart);
    r.setProperty('--bg', b.bg); r.setProperty('--deep', b.deep); r.setProperty('--surf', b.surf); r.setProperty('--surf2', b.surf2);
    document.body.style.zoom = (SIZES[t.size] || SIZES.normal)[1];
    const m = document.querySelector('meta[name="theme-color"]'); if (m) m.setAttribute('content', b.bg);
  }

  /* ================= iconițe ================= */
  const P = {
    home: '<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z"/>',
    funds: '<path d="M12 3 2 8l10 5 10-5-10-5z"/><path d="m2 13 10 5 10-5"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    invest: '<path d="m3 17 6-6 4 4 8-8"/><path d="M15 7h6v6"/>',
    stats: '<path d="M5 20V11M12 20V5M19 20v-6"/>',
    gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
    eye: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    eyeOff: '<path d="M3 3l18 18M10.6 5.1A9.7 9.7 0 0 1 12 5c6.4 0 10 7 10 7a17 17 0 0 1-3 3.9M6.6 6.6A17 17 0 0 0 2 12s3.6 7 10 7a9.7 9.7 0 0 0 4.2-.9"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/>',
    down: '<path d="M12 3v12M7 10l5 5 5-5M4 19h16"/>',
    upload: '<path d="M12 21V9M7 14l5-5 5 5M4 5h16"/>',
    back: '<path d="m15 18-6-6 6-6"/>',
    left: '<path d="m15 18-6-6 6-6"/>', right: '<path d="m9 18 6-6-6-6"/>',
    close: '<path d="M6 6l12 12M18 6 6 18"/>',
    cart: '<path d="M3 4h2l2.4 11.2a1.5 1.5 0 0 0 1.5 1.2h8.4a1.5 1.5 0 0 0 1.5-1.1L21 8H6.2"/><circle cx="9.5" cy="20" r="1.2"/><circle cx="17" cy="20" r="1.2"/>',
    inc: '<path d="M17 7 7 17M7 9v8h8"/>',
    out: '<path d="M7 7l10 10M17 9v8H9"/>',
    swap: '<path d="M4 8h14l-4-4M20 16H6l4 4"/>',
    card: '<rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="M3 10h18M7 15h4"/>',
    receipt: '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6"/>',
    bag: '<path d="M5 8h14l-1 12H6z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/>',
    gift: '<path d="M4 10h16v10H4z"/><path d="M3 7h18v3H3zM12 7v13"/><path d="M12 7c-2-3-5-3-5-1s3 1 5 1c2 0 5 1 5-1s-3-2-5 1"/>',
    shield: '<path d="M12 3 4 6v6c0 4.5 3.4 8 8 9 4.6-1 8-4.5 8-9V6z"/>',
    repeat: '<path d="M4 12a8 8 0 0 1 13.7-5.6L20 9M20 4v5h-5M20 12a8 8 0 0 1-13.7 5.6L4 15M4 20v-5h5"/>',
    refresh: '<path d="M20 11a8 8 0 1 0-2.3 5.7M20 4v7h-7"/>',
    piggy: '<path d="M19 9c1 .6 2 1.8 2 3.5 0 1.6-.8 2.6-2 3.2V19h-3v-2h-5v2H8v-2.5A6 6 0 0 1 5 11c0-3.3 3.1-6 7-6 1.7 0 3.2.5 4.4 1.3L19 5z"/><circle cx="15.5" cy="10.5" r=".8"/>',
    face: '<path d="M4 8V6a2 2 0 0 1 2-2h2M16 4h2a2 2 0 0 1 2 2v2M20 16v2a2 2 0 0 1-2 2h-2M8 20H6a2 2 0 0 1-2-2v-2"/><path d="M9 9v1M15 9v1M12 9v4h-1M9.5 15.5c1.4 1 3.6 1 5 0"/>',
    flag: '<path d="M5 21V4M5 4h11l-2 4 2 4H5"/>',
    trash: '<path d="M4 7h16M10 11v6M14 11v6M5 7l1 13h12l1-13M9 7V4h6v3"/>'
  };
  function ic(name, size, sw) {
    return '<svg aria-hidden="true" width="' + (size || 22) + '" height="' + (size || 22) + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="' + (sw || 1.8) + '" stroke-linecap="round" stroke-linejoin="round">' + P[name] + '</svg>';
  }
  /* fondurile, veniturile și bancnotele vin din Setări */
  const FUNDS = () => FC.activeFunds(S);
  const fcol = (f) => FC.fundInfo(S, f).color;
  const ficon = (f) => (P[FC.fundInfo(S, f).icon] ? FC.fundInfo(S, f).icon : 'funds');
  const EXP = () => S.settings.expenseFund;
  const EXCH = () => S.settings.profile.exchange || 'exchange';
  const BANK = () => S.settings.profile.bank || 'bancă';
  const INC = () => S.settings.incomeTypes;
  const BANKS = ['BT', 'ING', 'BCR', 'BRD', 'Raiffeisen', 'CEC', 'UniCredit', 'Revolut', 'Salt Bank'];
  const EXCHS = ['Binance', 'Revolut', 'Coinbase', 'Kraken', 'Bybit', 'OKX', 'Bitget'];
  const ICON_CHOICES = ['cart', 'receipt', 'bag', 'invest', 'gift', 'shield', 'piggy', 'home', 'funds', 'repeat', 'swap', 'stats'];
  function rgba(hex, a) { const n = parseInt(hex.slice(1), 16); return 'rgba(' + (n >> 16) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a + ')'; }
  function fundBadge(f) { const c = fcol(f); return '<span class="badge" style="background:' + rgba(c, 0.16) + ';color:' + c + '">' + ic(ficon(f), 20) + '</span>'; }

  /* ================= notificări ================= */
  let toastT;
  function toast(msg, err) {
    document.querySelectorAll('.toast').forEach((t) => t.remove());
    const d = document.createElement('div');
    d.className = 'toast' + (err ? ' err' : ''); d.setAttribute('role', 'status'); d.textContent = msg;
    document.body.appendChild(d);
    clearTimeout(toastT); toastT = setTimeout(() => d.remove(), err ? 4200 : 2400);
  }
  /* întrebare de confirmare în aplicație (dialogul nativ al browserului nu merge peste tot) */
  function ask(msg, yes, onYes) {
    const d = document.createElement('div');
    d.className = 'ask';
    d.innerHTML = '<div class="ask-box" role="alertdialog" aria-modal="true" aria-labelledby="askMsg"><p id="askMsg">' + esc(msg) + '</p>' +
      '<div class="grid2"><button class="btn" data-x="no">Renunță</button><button class="btn ' + (/terge/.test(yes) ? 'danger' : 'primary') + '" data-x="yes">' + esc(yes) + '</button></div></div>';
    document.body.appendChild(d);
    d.querySelector('[data-x="yes"]').focus();
    d.addEventListener('click', (ev) => {
      const x = ev.target.closest('[data-x]');
      if (ev.target === d || (x && x.dataset.x === 'no')) { d.remove(); return; }
      if (x && x.dataset.x === 'yes') { d.remove(); guard(onYes)(); }
    });
  }
  function guard(fn) {
    return function () {
      try { return fn.apply(this, arguments); }
      catch (e) { toast(e.message || String(e), true); }
    };
  }

  /* ================= grafice mici ================= */
  function areaChart(series, w, h) {
    if (series.length < 2) return '';
    const vals = series.map((p) => p.v);
    let min = Math.min.apply(null, vals), max = Math.max.apply(null, vals);
    if (max - min < 1) { max += 1; min -= 1; }
    const x = (i) => (i / (series.length - 1)) * (w - 6) + 1;
    const y = (v) => h - 6 - ((v - min) / (max - min)) * (h - 14);
    let d = '';
    series.forEach((p, i) => { d += (i ? ' L' : 'M') + x(i).toFixed(1) + ' ' + y(p.v).toFixed(1); });
    const last = series[series.length - 1];
    return '<svg role="img" aria-label="Evoluția banilor disponibili" width="100%" height="' + h + '" viewBox="0 0 ' + w + ' ' + h + '" preserveAspectRatio="none" style="display:block;margin-top:14px">' +
      '<path d="' + d + ' L' + x(series.length - 1).toFixed(1) + ' ' + h + ' L' + x(0).toFixed(1) + ' ' + h + ' Z" fill="rgba(255,255,255,.10)"/>' +
      '<path d="' + d + '" fill="none" stroke="#F8F7F4" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>' +
      '<circle cx="' + x(series.length - 1).toFixed(1) + '" cy="' + y(last.v).toFixed(1) + '" r="4" fill="#F8F7F4"/></svg>';
  }
  function donut(parts, size) {
    const r = size / 2 - 14, c = 2 * Math.PI * r, total = parts.reduce((s, p) => s + Math.max(0, p.v), 0);
    let off = 0, out = '';
    if (total <= 0) return '<svg width="' + size + '" height="' + size + '" aria-hidden="true"><circle cx="' + size / 2 + '" cy="' + size / 2 + '" r="' + r + '" fill="none" stroke="rgba(255,255,255,.08)" stroke-width="20"/></svg>';
    parts.forEach((p) => {
      if (p.v <= 0) return;
      const len = (p.v / total) * c, dash = Math.max(0.5, len - (parts.length > 1 ? 4 : 0));
      out += '<circle cx="' + size / 2 + '" cy="' + size / 2 + '" r="' + r + '" stroke="' + p.c + '" stroke-dasharray="' + dash.toFixed(2) + ' ' + c.toFixed(2) + '" stroke-dashoffset="' + (-off).toFixed(2) + '"/>';
      off += len;
    });
    return '<svg role="img" aria-label="Împărțirea banilor pe fonduri" width="' + size + '" height="' + size + '" viewBox="0 0 ' + size + ' ' + size + '"><g transform="rotate(-90 ' + size / 2 + ' ' + size / 2 + ')" fill="none" stroke-width="20">' + out + '</g></svg>';
  }
  function ring(share, color) {
    const r = 14, c = 2 * Math.PI * r, len = Math.max(1.5, Math.min(1, share) * c);
    return '<svg aria-hidden="true" width="36" height="36" viewBox="0 0 36 36"><circle cx="18" cy="18" r="14" fill="none" stroke="rgba(255,255,255,.08)" stroke-width="5"/><circle cx="18" cy="18" r="14" fill="none" stroke="' + color + '" stroke-width="5" stroke-linecap="round" stroke-dasharray="' + len.toFixed(2) + ' ' + c.toFixed(2) + '" transform="rotate(-90 18 18)"/></svg>';
  }

  /* ================= rânduri de tranzacții ================= */
  function txVisual(t) {
    if (t.kind === 'income') return { c: '#6FCF97', icon: 'inc', title: t.sub, sub: t.eur ? fmt(t.eur) + ' € · împărțit în fonduri' : 'Împărțit în fonduri' };
    if (t.kind === 'expense') return { c: '#FF6961', icon: t.src === 'recurring' ? 'repeat' : t.src === 'wallet' ? 'card' : 'cart', title: t.note || t.cat || 'Cheltuială', sub: t.note ? (t.cat || '') : 'Din ' + (t.fund || EXP()) };
    if (t.kind === 'fund') return { c: fcol(t.fund), icon: 'bag', title: t.note || ('Din ' + t.fund), sub: 'Din ' + t.fund + (t.cat ? ', ' + t.cat : '') };
    if (t.kind === 'transfer') return { c: '#4B9CD3', icon: 'swap', title: t.fund + ' → ' + t.to, sub: t.note || 'Mutare între fonduri' };
    if (t.kind === 'invest') return { c: '#9C8CF0', icon: 'invest', title: t.note || 'Investit', sub: 'Din ' + t.fund };
    if (t.kind === 'divest') return { c: '#9C8CF0', icon: 'inc', title: t.note || 'Retras', sub: 'În ' + t.fund };
    return { c: '#9EA3B5', icon: 'funds', title: t.note || 'Ajustare', sub: 'Sold' };
  }
  function txAmount(t) {
    if (t.kind === 'income' || t.kind === 'divest') return '<span class="v green m">+' + fmt(t.amount, 2) + '</span>';
    if (t.kind === 'transfer' || t.kind === 'adjust') return '<span class="v soft m">' + fmt(t.amount, 2) + '</span>';
    return '<span class="v m">−' + fmt(t.amount, 2) + '</span>';
  }
  function txRow(t, showDay) {
    const v = txVisual(t);
    const when = showDay ? dayLabel(t.date) + ', ' + timeOf(t.date) : timeOf(t.date);
    return '<button class="list-row" data-a="editTx" data-id="' + t.id + '">' +
      '<span class="badge" style="background:' + rgba(v.c, 0.16) + ';color:' + v.c + '">' + ic(v.icon, 20) + '</span>' +
      '<span class="grow"><span class="t">' + esc(v.title) + '</span><span class="s">' + esc(v.sub ? v.sub + ', ' + when : when) + '</span></span>' +
      txAmount(t) + '</button>';
  }

  /* ================= ECRAN: Acasă ================= */
  function homeScreen() {
    const b = FC.balances(S), avail = FC.availableFunds(S);
    const now = avail.reduce((x, f) => x + (b[f] || 0), 0);
    const series = FC.fundSeries(S, UI.range, avail);
    if (!series.length) series.push({ d: FC.dayOf(FC.localISO()), v: now });
    series[series.length - 1].v = now;
    const delta = now - series[0].v;
    const spanTxt = series.length < UI.range ? 'de pe ' + (+series[0].d.slice(8)) + ' ' + MSHORT[+series[0].d.slice(5, 7) - 1]
      : 'în ' + (UI.range === 30 ? '30 de zile' : UI.range === 90 ? '3 luni' : 'un an');
    const ym = curYM();
    const cur = FC.periodStats(S, ...mr(ym));
    const pace = FC.paceCompare(S, MS());
    const expDays = daysSince(S.settings.lastExport);
    const exportChip = (expDays == null || expDays >= S.settings.exportRemindDays)
      ? '<button class="chip" data-a="sheet" data-s="export" style="border-color:rgba(227,179,65,.4)">' + ic('down', 16, 2) + (expDays == null ? 'Niciun export' : 'Export: acum ' + expDays + ' zile') + '</button>'
      : '';
    const cash = FC.cashSummary(S);
    const cashIn = avail.reduce((x, f) => x + (cash.perFund[f] || 0), 0);
    const tot = Math.max(1, avail.reduce((x, f) => x + Math.max(0, b[f]), 0));
    const H = S.settings.home;
    const recent = S.tx.slice(-(H.recentCount || 6)).reverse();
    const d = new Date();
    const neg = FUNDS().filter((f) => b[f] < 0);
    const allF = avail.length === FUNDS().length;
    return '<main class="screen">' +
      '<header class="row between"><div class="col" style="gap:2px"><span class="small muted">' + cap(DAYS[d.getDay()]) + ', ' + d.getDate() + ' ' + MONTHS[d.getMonth()] + '</span><span class="disp" style="font-size:26px;font-weight:600">Bună' + (S.settings.name ? ', ' + esc(S.settings.name) : '') + '</span></div>' +
      '<div class="row" style="gap:8px">' +
      '<button class="icon-btn" data-a="discreet" aria-label="' + (S.settings.discreet ? 'Arată sumele' : 'Ascunde sumele') + '">' + ic(S.settings.discreet ? 'eyeOff' : 'eye', 20) + '</button>' +
      '<button class="icon-btn" data-a="page" data-p="settings" aria-label="Setări">' + ic('gear', 20) + '</button></div></header>' +
      (exportChip ? '<div class="row">' + exportChip + '</div>' : '') + inboxCard() + earnDueCard() +
      (H.hero ? '<section class="hero">' +
      '<svg class="dial" aria-hidden="true" width="260" height="260" viewBox="0 0 260 260"><circle cx="130" cy="130" r="124" fill="none" stroke="rgba(255,255,255,.10)"/><circle cx="130" cy="130" r="96" fill="none" stroke="rgba(255,255,255,.10)"/><circle cx="130" cy="130" r="110" fill="none" stroke="rgba(255,255,255,.18)" stroke-width="6" stroke-dasharray="1.5 9"/><circle cx="130" cy="130" r="68" fill="none" stroke="rgba(255,255,255,.08)"/></svg>' +
      '<span class="small" style="color:rgba(248,247,244,.78)">Bani disponibili' + (allF ? '' : ', ' + avail.length + ' fonduri') + '</span>' +
      '<span class="big m" style="font-size:48px">' + fmt(Math.round(now)) + '<span style="font-size:22px;font-weight:500;color:rgba(248,247,244,.72);letter-spacing:-.01em"> lei</span></span>' +
      '<span class="pill ' + (delta >= 0 ? 'up' : 'down') + ' m" style="margin-top:6px">' + sign(Math.round(delta)) + ' lei ' + spanTxt + '</span>' +
      areaChart(series, 300, 84) +
      '<div class="seg" style="grid-template-columns:repeat(3,1fr);margin-top:10px">' +
      [[30, '1 lună'], [90, '3 luni'], [365, '1 an']].map((r) => '<button class="' + (UI.range === r[0] ? 'on' : '') + '" data-a="range" data-v="' + r[0] + '">' + r[1] + '</button>').join('') + '</div>' +
      '</section>' : '') +
      (H.negWarn && neg.length ? '<div class="warn">' + neg.map((f) => '<b>' + f + '</b> e pe minus (' + lei(b[f], 2) + ')').join(', ') + '. Următoarele încasări merg întâi acolo (' + Math.round(S.settings.negPriority * 100) + '%).</div>' : '') +
      (H.mini ? '<div class="grid3">' +
      miniStat('În bancă', lei(Math.round(now - cashIn)), 'funds') +
      miniStat('Cash', lei(Math.round(cashIn)), 'funds') +
      miniStat('De cheltuit', lei(Math.round(b[EXP()] || 0)), 'funds') + '</div>' : '') +
      (H.month ? '<section class="card col" style="gap:12px"><div class="row between"><h2 style="font-size:16px">' + ymLabel(ym).split(' ')[0] + (MS() > 1 ? ' <span class="small muted" style="font-weight:400">' + spanLabel(ym) + '</span>' : '') + '</h2><button class="link" data-a="tab" data-t="stats">Statistici</button></div>' +
      '<div class="grid3"><div class="col"><span class="tiny muted">Venituri</span><span class="m" style="font-size:16px;font-weight:600">' + fmt(Math.round(cur.income)) + '</span></div>' +
      '<div class="col"><span class="tiny muted">Cheltuieli</span><span class="m red" style="font-size:16px;font-weight:600">' + fmt(Math.round(cur.expense)) + '</span></div>' +
      '<div class="col"><span class="tiny muted">Rămas</span><span class="m ' + (cur.saved >= 0 ? 'green' : 'red') + '" style="font-size:16px;font-weight:600">' + sign(Math.round(cur.saved)) + '</span></div></div>' +
      (cur.income + cur.expense > 0 ? '<div class="bar"><div style="flex:' + cur.expense + ' 1 0;background:var(--red)"></div><div style="flex:' + Math.max(0, cur.saved) + ' 1 0;background:var(--green)"></div></div>' : '') +
      (H.compare && pace.diffPct != null ? '<span class="small soft" style="line-height:1.45">Până azi ai cheltuit <b class="' + (pace.diffPct <= 0 ? 'green' : 'red') + '">' + (pace.diffPct <= 0 ? fmt(Math.abs(pace.diffPct * 100), 0) + '% mai puțin' : fmt(pace.diffPct * 100, 0) + '% mai mult') + '</b> decât în ' + MONTHS[+pace.prevYM.slice(5) - 1] + ' la aceeași zi (' + fmt(Math.round(pace.prev)) + ' lei).</span>' : '') +
      '</section>' : '') +
      (H.goal ? goalHome() : '') +
      (H.funds ? '<section class="col" style="gap:12px"><div class="row between"><h2>Fonduri</h2><button class="link" data-a="tab" data-t="funds">Toate</button></div>' +
      '<div class="hscroll">' + avail.map((f) => '<button class="fund-mini" data-a="tab" data-t="funds">' + ring(Math.max(0, b[f]) / tot, fcol(f)) +
      '<span class="col" style="gap:2px"><span class="small soft">' + f + '</span><span class="disp m ' + (b[f] < 0 ? 'red' : '') + '" style="font-size:18px;font-weight:600">' + fmt(Math.round(b[f])) + ' lei</span></span></button>').join('') + '</div></section>' : '') +
      (H.recent ? '<section class="col" style="gap:4px"><div class="row between"><h2>Recente</h2><button class="link" data-a="page" data-p="history">Tot istoricul</button></div>' +
      (recent.length ? '<div class="card tight">' + recent.map((t) => txRow(t, true)).join('') + '</div>'
        : '<div class="card empty">Nicio tranzacție încă. Apasă + ca să adaugi prima, sau importă datele din Setări.</div>') +
      '</section>' : '') + '</main>';
  }
  /* obiectivul cel mai aproape de atins */
  function goalHome() {
    const list = (S.goals || []).filter((g) => !g.done).map((g) => ({ g, p: FC.goalProgress(S, g) })).sort((a, b) => b.p.share - a.p.share);
    if (!list.length) return '';
    const { g, p } = list[0], c = fcol(g.fund), by = g.by ? new Date(g.by + 'T12:00') : null;
    return '<button class="card col" data-a="tab" data-t="funds" style="border:0;text-align:left;color:var(--txt);gap:10px">' +
      '<div class="row between" style="width:100%"><span class="row" style="gap:10px"><span class="badge" style="background:' + rgba(c, 0.16) + ';color:' + c + '">' + ic('flag', 20) + '</span><span class="col" style="gap:2px"><span class="tiny muted">Cel mai aproape</span><span style="font-weight:600">' + esc(g.name) + '</span></span></span>' +
      '<span class="disp m" style="font-size:20px;font-weight:600">' + Math.round(p.share * 100) + '%</span></div>' +
      '<div class="track"><div style="width:' + Math.round(p.share * 100) + '%;background:' + c + '"></div></div>' +
      '<span class="tiny muted m">' + fmt(Math.round(p.have)) + ' din ' + fmt(g.target) + ' lei' + (p.share >= 1 ? ', <span class="green">ai strâns tot</span>' : ', mai ai ' + fmt(Math.round(p.left)) + (by ? ', ' + fmt(Math.ceil(p.perMonth)) + ' lei pe lună până în ' + MONTHS[by.getMonth()] : '')) + (list.length > 1 ? '. Încă ' + (list.length - 1) + ' la Fonduri' : '') + '</span></button>';
  }
  function miniStat(label, value, go) {
    return '<button class="card col" data-a="tab" data-t="' + go + '" style="border:0;text-align:left;color:var(--txt);padding:14px;gap:4px"><span class="tiny muted">' + label + '</span><span class="disp m" style="font-size:16px;font-weight:600">' + value + '</span></button>';
  }

  /* ================= ECRAN: Fonduri ================= */
  function fundsScreen() {
    const b = FC.balances(S), total = FC.fundsTotal(b);
    const cash = FC.cashSummary(S);
    const [from, to] = mr(curYM());
    const ir = FC.investReport(S);
    const flows = {}; FUNDS().forEach((f) => { flows[f] = { in: 0, out: 0 }; });
    S.tx.forEach((t) => {
      if (t.date < from || t.date >= to || t.kind === 'adjust') return;
      Object.keys(t.alloc || {}).forEach((f) => { if (!flows[f]) return; const v = t.alloc[f]; if (v > 0) flows[f].in += v; else flows[f].out -= v; });
    });
    return '<main class="screen">' +
      '<header class="row between"><h1>Fonduri</h1><button class="icon-btn" data-a="page" data-p="settings" aria-label="Setări">' + ic('gear', 20) + '</button></header>' +
      '<div class="grid2">' +
      '<div class="card col" style="gap:3px;padding:14px 16px"><span class="tiny muted">Total fonduri</span><span class="disp m" style="font-size:22px;font-weight:600">' + fmt(Math.round(total)) + ' <span class="small muted">lei</span></span><span class="tiny soft">' + FUNDS().length + ' fonduri, cash inclus</span></div>' +
      '<button class="card col" data-a="invSeg" data-v="report" style="border:0;text-align:left;color:var(--txt);gap:3px;padding:14px 16px"><span class="tiny muted">Total investiții</span><span class="disp m" style="font-size:22px;font-weight:600">' + fmt(Math.round(ir.value)) + ' <span class="small muted">lei</span></span><span class="tiny m ' + (ir.pl >= 0 ? 'green' : 'red') + '">' + sign(Math.round(ir.pl)) + ' lei (' + sign(ir.plPct * 100, (n) => fmt(n, 1)) + '%)</span></button></div>' +
      '<div class="card row between" style="padding:12px 16px"><span class="small soft">Avere totală (fonduri + investiții)</span><span class="m" style="font-weight:600">' + lei(Math.round(total + ir.value)) + '</span></div>' +
      '<div style="position:relative;width:220px;height:220px;align-self:center">' + donut(FUNDS().map((f) => ({ v: b[f], c: fcol(f) })), 220) +
      '<div style="position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px"><span class="small muted">Total</span><span class="big m" style="font-size:30px">' + fmt(Math.round(total)) + '</span><span class="small muted">lei</span></div></div>' +
      '<div class="grid2"><button class="btn primary" data-a="add" data-k="transfer">' + ic('swap', 18, 2) + 'Mută bani</button><button class="btn" data-a="add" data-k="income">' + ic('plus', 18, 2) + 'Adaugă venit</button></div>' +
      '<button class="btn block" data-a="incCalc">' + ic('stats', 18) + 'Cât trebuie să câștig?</button>' +
      '<div class="col" style="gap:10px">' + FUNDS().map((f) => {
        const fl = flows[f], c = cash.perFund[f];
        return '<div class="card col" style="gap:10px;padding:14px 16px"><div class="row">' + fundBadge(f) +
          '<div class="col grow" style="flex:1;min-width:0;gap:2px"><span style="font-size:16px;font-weight:600">' + f + '</span><span class="small muted">' + (total > 0 ? Math.round(Math.max(0, b[f]) / total * 100) + '% din total' : '') + (c ? ', din care cash ' + fmt(c) + ' lei' : '') + '</span></div>' +
          '<span class="disp m ' + (b[f] < 0 ? 'red' : '') + '" style="font-size:19px;font-weight:600">' + fmt(b[f], 2) + '</span></div>' +
          '<div class="row small" style="gap:14px;padding-left:52px"><span class="green m">+' + fmt(Math.round(fl.in)) + ' intrat</span><span class="red m">−' + fmt(Math.round(fl.out)) + ' ieșit</span><span class="muted">luna asta</span></div></div>';
      }).join('') + '</div>' +
      goalsCard() + piggyCard(cash) + '</main>';
  }
  /* --- obiective: pentru ce strângi banii dintr-un fond --- */
  function goalsCard() {
    const list = S.goals || [];
    const open = list.filter((g) => !g.done), done = list.filter((g) => g.done);
    return '<section class="card col" style="gap:14px"><div class="row between"><div class="row" style="gap:10px"><span class="badge" style="background:color-mix(in srgb,var(--act) 22%,transparent);color:var(--actTxt)">' + ic('flag', 20) + '</span><div class="col" style="gap:2px"><h2 style="font-size:17px">Obiective</h2><span class="small muted">Pentru ce strângi bani</span></div></div>' +
      '<button class="icon-btn" data-a="sheet" data-s="goalEdit" aria-label="Obiectiv nou" style="background:var(--surf2)">' + ic('plus', 18, 2) + '</button></div>' +
      (open.length ? open.map((g) => {
        const p = FC.goalProgress(S, g), c = fcol(g.fund);
        const by = g.by ? new Date(g.by + 'T12:00') : null;
        return '<button class="col" data-a="sheet" data-s="goalEdit" data-id="' + g.id + '" style="background:none;border:0;padding:0;color:inherit;text-align:left;gap:6px">' +
          '<div class="row between" style="width:100%"><span style="font-weight:600">' + esc(g.name) + '</span><span class="small m soft">' + fmt(Math.round(p.have)) + ' / ' + fmt(g.target) + ' lei</span></div>' +
          '<div class="track"><div style="width:' + Math.round(p.share * 100) + '%;background:' + c + '"></div></div>' +
          '<span class="tiny muted">' + (p.share >= 1 ? '<span class="green">Ai strâns tot în ' + esc(g.fund) + '.</span> Apasă ca să-l marchezi atins.'
            : 'Din ' + esc(g.fund) + ', mai ai ' + fmt(Math.round(p.left)) + ' lei' + (by ? ', adică ' + fmt(Math.ceil(p.perMonth)) + ' lei pe lună până în ' + MONTHS[by.getMonth()] + ' ' + by.getFullYear() : '')) + '</span></button>';
      }).join('') : '<span class="small muted" style="line-height:1.5">De exemplu „Dronă nouă, 4.000 lei din Achiziție, până în iunie”. Aplicația îți arată cât ai strâns și cât trebuie să pui pe lună.</span>') +
      (done.length ? '<span class="tiny muted">Atinse: ' + done.map((g) => esc(g.name)).join(', ') + '</span>' : '') + '</section>';
  }
  /* mesajul după o mișcare în pușculiță: „+5 × 20 lei = 100 lei · ai 12 buc.” (nu „+5 20 lei”, care se citea ca 520 lei) */
  function cashMsg(item, n) {
    const d = (S.settings.denoms || []).find((x) => x.id === item.id) || { value: 0, cur: item.cur };
    const after = FC.r2(item.count + n), eur = item.cur === 'EUR', k = Math.abs(n);
    const lei = FC.r2(k * d.value * (eur ? S.settings.eurRate : 1));
    const what = (n > 0 ? 'Pus deoparte ' : 'Scos ') + (eur ? qty(k) + ' €' : qty(k) + ' × ' + item.label + ' = ' + fmt(lei) + ' lei');
    return what + ' · ai ' + qty(after) + (eur ? ' €' : ' buc.');
  }
  /* Acasă: plățile din Wallet care așteaptă aprobarea */
  function inboxCard() {
    const n = S.inbox.length; if (!n) return '';
    const late = FC.payOverdue(S), ron = S.inbox.filter((x) => x.cur === 'RON').reduce((x, i) => x + i.amount, 0);
    return '<button class="card row between" data-a="sheet" data-s="inbox" style="text-align:left;width:100%;' + (late.length ? 'border-color:rgba(227,179,65,.45)' : '') + '"><span class="row" style="gap:10px"><span class="badge" style="background:rgba(227,179,65,.16);color:var(--amber)">' + ic('card', 20) + '</span>' +
      '<span class="col" style="gap:2px"><span style="font-weight:600">' + n + (n === 1 ? ' plată de aprobat' : ' plăți de aprobat') + '</span><span class="small muted">' + (late.length ? (late.length === 1 ? 'Una așteaptă' : late.length + ' așteaptă') + ' de peste ' + S.settings.pay.warnDays + ' zile' : 'Din Apple Pay' + (ron ? ', ' + fmt(ron, 2) + ' lei' : '')) + '</span></span></span>' + ic('right', 18) + '</button>';
  }
  const PAY_WHY = { card: 'Alt card decât cel principal', new: 'Comerciant nou', manual: 'Regulă cu aprobare', cur: 'Plată în altă monedă' };
  function inboxSheet() {
    if (!S.inbox.length) return sheetWrap('De aprobat', '<span class="small muted" style="line-height:1.5">Nu mai ai nimic de aprobat. Plățile noi din Apple Pay apar aici când deschizi aplicația.</span>', { cancel: 'Închide' });
    const funds = FUNDS(), cats = S.settings.categories;
    const items = S.inbox.slice().reverse().map((it) => {
      const head = '<div class="row between" style="gap:10px;align-items:flex-start"><div class="col" style="gap:2px;min-width:0"><span style="font-weight:600;overflow-wrap:anywhere">' + esc(it.merchant) + '</span><span class="small muted">' + esc(it.card || 'Card necunoscut') + ', ' + dateShort(it.date) + '</span><span class="tiny muted">' + PAY_WHY[it.why || 'new'] + '</span></div>' +
        '<span class="m" style="font-weight:600;white-space:nowrap">' + fmt(it.amount, 2) + ' ' + (it.cur === 'RON' ? 'lei' : esc(it.cur)) + '</span></div>' +
        (it.dup ? '<div class="warn">Ai deja o cheltuială de ' + fmt(it.amount, 2) + ' lei în aceeași zi. Poate ai trecut-o de mână.</div>' : '');
      if (it.cur !== 'RON') return '<div class="card col" style="gap:10px">' + head + '<div class="grid2"><button class="btn primary" data-a="payCrypto" data-id="' + esc(it.id) + '">Depunere crypto</button><button class="btn danger" data-a="payDel" data-id="' + esc(it.id) + '">' + ic('trash', 16) + 'Șterge</button></div></div>';
      return '<form class="card col" style="gap:10px" data-form="payOk"><input type="hidden" name="id" value="' + esc(it.id) + '">' + head +
        '<div class="grid2"><div class="field"><label>Categorie</label><select class="input" name="cat">' + cats.map((c) => '<option ' + (c === (it.cat || 'Altele') ? 'selected' : '') + '>' + esc(c) + '</option>').join('') + '</select></div>' +
        '<div class="field"><label>Fond</label><select class="input" name="fund"><option value="">Alege…</option>' + funds.map((f) => '<option ' + (f === it.fund ? 'selected' : '') + '>' + esc(f) + '</option>').join('') + '</select></div></div>' +
        '<label class="switch"><span class="small">Aprobă mereu acest comerciant' + (S.settings.pay.mainCard ? ' (pe ' + esc(S.settings.pay.mainCard) + ' intră singur)' : '') + '</span><input type="checkbox" name="remember"></label>' +
        '<div class="grid2"><button class="btn primary" type="submit">Aprobă</button><button class="btn danger" type="button" data-a="payDel" data-id="' + esc(it.id) + '">' + ic('trash', 16) + 'Șterge</button></div></form>';
    }).join('');
    return sheetWrap('De aprobat', '<span class="small muted" style="line-height:1.5">' + S.inbox.length + ' din Apple Pay. Alegi categoria și fondul, apoi aprobi. Ce ștergi nu se mai trece nicăieri.</span>' + items, { cancel: 'Închide' });
  }
  function payRuleSheet() {
    const r = S.settings.pay.rules.find((x) => x.id === UI.args.id) || { m: '', cat: 'Mâncare', fund: null, auto: true };
    return formSheet(UI.args.id ? 'Regulă: ' + r.m : 'Regulă nouă',
      field('Numele comerciantului conține', 'm', r.m, 'required autocapitalize="characters" placeholder="ex. LIDL"') +
      '<div class="grid2"><div class="field"><label>Categorie</label><select class="input" name="cat">' + S.settings.categories.map((c) => '<option ' + (c === r.cat ? 'selected' : '') + '>' + esc(c) + '</option>').join('') + '</select></div>' +
      '<div class="field"><label>Fond</label><select class="input" name="fund"><option value="">' + esc(EXP()) + ' (implicit)</option>' + FUNDS().map((f) => '<option ' + (f === r.fund ? 'selected' : '') + '>' + esc(f) + '</option>').join('') + '</select></div></div>' +
      '<label class="switch"><span>Intră direct, fără aprobare (doar pe cardul principal)</span><input type="checkbox" name="auto" ' + (r.auto ? 'checked' : '') + '></label>' +
      '<span class="small muted" style="line-height:1.5">Nu contează literele mari, spațiile sau diacriticele: „MEGA IMAGE” prinde și „Mega Image” și „MEGAIMAGE 1150”.</span>' +
      (UI.args.id ? '<button class="btn danger block" type="button" data-a="payRuleDel" data-id="' + esc(r.id) + '">' + ic('trash', 16) + 'Șterge regula</button>' : ''), 'Salvează', 'payRule');
  }
  function piggyCard(cash) {
    return '<section class="card col" style="gap:14px"><div class="row between"><div class="row" style="gap:10px"><span class="badge" style="background:rgba(227,179,65,.16);color:var(--amber)">' + ic('piggy', 20) + '</span><div class="col" style="gap:2px"><h2 style="font-size:17px">Pușculița</h2><span class="small muted">Bancnote și euro puși deoparte</span></div></div>' +
      '<span class="disp m" style="font-size:19px;font-weight:600">' + fmt(cash.total) + ' lei</span></div>' +
      cash.items.map((i) => '<div class="row between"><div class="col" style="gap:2px"><span style="font-weight:500">' + i.label + '</span><span class="small muted m">' + qty(i.count) + (i.id === 'eur' ? ' €' : ' buc.') + ' = ' + fmt(i.lei) + ' lei</span></div>' +
        '<div class="row" style="gap:8px"><button class="icon-btn" data-a="cash" data-d="' + i.id + '" data-n="-1" aria-label="Scoate ' + i.label + '" style="background:var(--surf2)">−</button><button class="icon-btn" data-a="cash" data-d="' + i.id + '" data-n="1" aria-label="Adaugă ' + i.label + '" style="background:var(--surf2)">+</button></div></div>').join('') +
      (Object.keys(cash.perFund).length ? '<div class="small soft" style="line-height:1.5">Stă în: ' + Object.keys(cash.perFund).map((f) => f + ' ' + fmt(cash.perFund[f]) + ' lei').join(', ') + '</div>' : '') +
      (cash.uncovered ? '<div class="warn">' + fmt(cash.uncovered) + ' lei din pușculiță nu mai încap în fonduri. Fondurile au mai puțini bani decât ai pus deoparte fizic.</div>' : '') +
      '<div class="grid2"><button class="btn" data-a="sheet" data-s="cashAdd">Adaugă mai multe</button><button class="btn" data-a="sheet" data-s="eurExchange">Schimbă euro</button></div></section>';
  }

  /* ================= ECRAN: Investiții ================= */
  function investScreen() {
    const ir = FC.investReport(S);
    const seg = '<div class="seg" style="grid-template-columns:repeat(4,1fr)">' +
      [['report', 'Raport'], ['crypto', 'Crypto'], ['earn', 'Earn'], ['savings', 'Economii']].map((s) => '<button class="' + (UI.invSeg === s[0] ? 'on' : '') + '" data-a="invSeg" data-v="' + s[0] + '">' + s[1] + '</button>').join('') + '</div>';
    const head = '<section class="card col" style="gap:4px;border-radius:28px;padding:18px 20px;background:linear-gradient(160deg,color-mix(in srgb,var(--violet) 55%,var(--surf)),var(--surf) 70%)">' +
      '<span class="small muted">Total investiții</span><span class="big m" style="font-size:40px">' + bigM(ir.value) + '</span>' +
      (curSub() ? '<span class="small soft m">' + cs(ir.value) + '</span>' : '') +
      '<span class="row" style="gap:8px;flex-wrap:wrap;margin-top:4px"><span class="pill ' + (ir.pl >= 0 ? 'up' : 'down') + ' m">' + cms(ir.pl, 0) + ', ' + sign(ir.plPct * 100, (n) => fmt(n, 1)) + '%</span><span class="small soft m">din ' + cm(ir.invested, 0) + ' băgați</span></span></section>';
    let body = '';
    if (UI.invSeg === 'report') body = reportBody(ir);
    else if (UI.invSeg === 'crypto') body = inZone('crypto', cryptoBody);
    else if (UI.invSeg === 'earn') body = inZone('crypto', earnBody);
    else body = inZone('savings', savingsBody);
    return '<main class="screen"><header class="row between"><h1>Investiții</h1>' +
      '<div class="row" style="gap:8px">' + (UI.invSeg !== 'savings' ? '<button class="icon-btn" data-a="refresh" aria-label="Actualizează prețurile">' + ic('refresh', 20) + '</button>' : '') + '<button class="icon-btn" data-a="page" data-p="settings" aria-label="Setări">' + ic('gear', 20) + '</button>' + '</div></header>' + head + seg + body + '</main>';
  }
  /* --- raport: cât ai băgat, cât valorează, pe plus sau pe minus --- */
  function reportBody(ir) {
    loadHist(false);
    const first = [S.crypto.slice().sort(FC.byDate)[0], S.savings.slice().sort(FC.byDate)[0]].filter(Boolean).map((e) => e.date).sort()[0];
    const allDays = first ? Math.min(1000, Math.ceil((Date.now() - new Date(first).getTime()) / 864e5) + 1) : 30;
    const days = UI.repRange === 'all' ? allDays : UI.repRange;
    const ser = FC.portfolioSeries(S, days);
    const cv = ir.crypto.detail;
    const block = (title, inv, val, pl, plPct, extra) => '<div class="col" style="gap:6px;background:var(--bg);border-radius:18px;padding:12px 14px">' +
      '<div class="row between"><span style="font-weight:600">' + title + '</span><span class="col" style="align-items:flex-end;gap:1px"><span class="m ' + (pl >= 0 ? 'green' : 'red') + '" style="font-weight:600">' + cms(pl) + ' <span class="small">(' + sign(plPct * 100, (n) => fmt(n, 1)) + '%)</span></span>' + (curSub() ? '<span class="tiny soft m">' + css(pl) + '</span>' : '') + '</span></div>' +
      kv('Băgat', cm(inv)) + kv('Valorează acum', cm(val) + (curSub() ? ' <span class="soft">' + cs(val) + '</span>' : '')) + (extra || '') + '</div>';
    const coins = cv.list.filter((c) => c.plUsd != null).slice().sort((a, b) => b.plUsd - a.plUsd);
    return '<section class="card col" style="gap:10px"><div class="row between"><h2 style="font-size:17px">În timp</h2><div class="row tiny soft" style="gap:10px"><span class="row" style="gap:5px"><span style="width:12px;height:3px;border-radius:2px;background:var(--actTxt)"></span>valoare</span><span class="row" style="gap:5px"><span style="width:12px;border-top:2px dashed var(--muted)"></span>băgat</span></div></div>' +
      dualChart(ser) +
      '<div class="seg" style="grid-template-columns:repeat(4,1fr)">' + [[30, '1 lună'], [90, '3 luni'], [365, '1 an'], ['all', 'Tot']].map((r) => '<button class="' + (UI.repRange === r[0] ? 'on' : '') + '" data-a="repRange" data-v="' + r[0] + '">' + r[1] + '</button>').join('') + '</div>' +
      '<span class="tiny muted" style="line-height:1.5">' + (S.hist && S.hist._ts ? 'Valoarea din trecut e calculată cu prețul de închidere al fiecărei zile și cursul dolarului de azi.' : 'Istoricul prețurilor se încarcă de pe internet; până atunci zilele trecute sunt socotite la cost.') + '</span></section>' +
      passiveCard() +
      '<section class="card col" style="gap:10px"><h2 style="font-size:17px">Pe fiecare investiție</h2>' +
      inZone('crypto', () => block('Crypto (' + esc(EXCH()) + ')', ir.crypto.invested, ir.crypto.value, ir.crypto.pl, ir.crypto.plPct, kv('Din care Earn', 'inclus în monede') + kv('Fee-uri plătite', cm(ir.fees)))) +
      inZone('savings', () => block(esc(S.settings.savings.name), ir.savings.principal, ir.savings.balance, ir.savings.interest, ir.savings.plPct, kv('Dobândă netă primită', cm(ir.savings.interest - ir.savings.accrued)) + kv('Câștigată, încă neplătită', cm(ir.savings.accrued)))) +
      (ir.deposits.count ? inZone('savings', () => block('Depozite la termen', ir.deposits.invested, ir.deposits.value, ir.deposits.pl, ir.deposits.plPct, kv('Dobândă câștigată, încă neplătită', cm(ir.deposits.pl)) + (ir.deposits.received ? kv('Dobândă primită din depozite închise', cm(ir.deposits.received)) : ''))) : '') + '</section>' +
      (coins.length ? inZone('crypto', () => '<section class="card col" style="gap:8px"><div class="row between"><h2 style="font-size:17px">Monede, de la cea mai bună</h2><span class="small muted">cost → acum</span></div>' +
        coins.map((c) => '<div class="row between"><span class="row" style="gap:8px"><b>' + esc(c.coin) + '</b><span class="small muted m">' + cmU(c.costUsd) + ' → ' + cmU(c.valueUsd) + '</span></span><span class="m ' + (c.plUsd >= 0 ? 'green' : 'red') + '" style="font-weight:600">' + cmsU(c.plUsd) + ' <span class="small">' + sign(c.plPct * 100, (n) => fmt(n, 1)) + '%</span></span></div>').join('') + '</section>') : '');
  }
  function passiveCard() {
    const [a, b] = mr(curYM());
    const m = FC.passiveIncome(S, a, b);
    const y = FC.passiveIncome(S, FC.localISO(new Date(Date.now() - 365 * 864e5)), FC.localISO(new Date(Date.now() + 864e5)));
    const est = FC.passiveYearEstimate(S), nx = FC.savingsNext(S);
    return '<section class="card col" style="gap:8px"><div class="row between"><h2 style="font-size:17px">Venit pasiv</h2><span class="small muted">dobândă + Earn + aplicații</span></div>' +
      '<div class="grid3"><div class="col"><span class="tiny muted">Luna asta</span><span class="m green" style="font-weight:600">+' + cm(m.total + nx.accrued) + '</span></div><div class="col"><span class="tiny muted">Ultimele 12 luni</span><span class="m green" style="font-weight:600">+' + cm(y.total) + '</span></div><div class="col"><span class="tiny muted">Pe an, estimat</span><span class="m green" style="font-weight:600">+' + cm(est.total) + '</span></div></div>' +
      kv('Dobândă primită luna asta', cm(m.interest)) + kv('Dobândă câștigată, încă neplătită', cm(nx.accrued)) + (m.apps || y.apps ? kv('Aplicații (Honeygain etc.) luna asta', cm(m.apps)) : '') + kv('Recompense confirmate (valoare la prețul actual)', cm(m.earnLei)) + kv('Earn estimat, neconfirmat', cm(m.earnEstimatedLei)) + (m.reviewCount ? '<button class="link" data-a="page" data-p="settings">Diferențe Earn vechi de verificat: ' + m.reviewCount + '</button>' : '') +
      '<span class="tiny muted">Earn la prețul de acum.</span></section>';
  }
  function dualChart(ser) {
    if (ser.length < 2) return '<div class="small muted" style="height:120px;display:flex;align-items:center;justify-content:center;text-align:center">Graficul apare după ce ai cel puțin două zile de date.</div>';
    const W = 320, Hh = 150, pT = 12, pB = 18;
    const vals = ser.map((p) => p.value).concat(ser.map((p) => p.invested));
    let mn = Math.min.apply(null, vals), mx = Math.max.apply(null, vals);
    if (mx - mn < 1) { mx += 1; mn -= 1; }
    const X = (i) => 2 + i / (ser.length - 1) * (W - 4);
    const Y = (v) => pT + (1 - (v - mn) / (mx - mn)) * (Hh - pT - pB);
    const path = (k) => ser.map((p, i) => (i ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(p[k]).toFixed(1)).join(' ');
    const last = ser[ser.length - 1], up = last.value >= last.invested;
    const dd = (key) => (+key.slice(8)) + ' ' + MSHORT[+key.slice(5, 7) - 1];
    return '<svg role="img" aria-label="Valoarea investițiilor față de banii băgați" width="100%" viewBox="0 0 ' + W + ' ' + Hh + '" style="display:block">' +
      '<path d="' + path('value') + ' L' + X(ser.length - 1).toFixed(1) + ' ' + (Hh - pB) + ' L' + X(0).toFixed(1) + ' ' + (Hh - pB) + ' Z" style="fill:color-mix(in srgb,var(--actTxt) 14%,transparent)"/>' +
      '<path d="' + path('invested') + '" fill="none" stroke="#9EA3B5" stroke-width="1.6" stroke-dasharray="5 4" stroke-linejoin="round"/>' +
      '<path d="' + path('value') + '" fill="none" style="stroke:var(--actTxt)" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"/>' +
      '<circle cx="' + X(ser.length - 1).toFixed(1) + '" cy="' + Y(last.value).toFixed(1) + '" r="4" fill="' + (up ? '#6FCF97' : '#FF6961') + '"/>' +
      '<text x="2" y="' + (Hh - 4) + '" fill="#9EA3B5" font-size="10">' + dd(ser[0].d) + '</text><text x="' + (W - 2) + '" y="' + (Hh - 4) + '" fill="#9EA3B5" font-size="10" text-anchor="end">azi</text>' +
      '<text x="' + (W - 2) + '" y="10" fill="#9EA3B5" font-size="10" text-anchor="end">max ' + cm(mx, 0) + '</text></svg>';
  }
  function cryptoBody() {
    const cv = FC.cryptoValue(S);
    const fr = FC.feeReport(S), bd = FC.cryptoBreakdown(S);
    const why = [['price', 'Prețul monedelor', 'cât au urcat sau coborât monedele pe care le ai, față de cât te-au costat'],
      ['earn', 'Recompense Earn', 'monede primite gratuit din Earn'], ['realized', 'Vânzări încasate', 'profit sau pierdere din ce ai vândut deja'],
      ['fees', 'Comisioane la depunere', 'marja băncii și fee-ul cardului'], ['fx', 'Cursul dolarului și corecturi', 'dolarul valorează azi altceva decât în ziua depunerii; aici intră și corecturile manuale']]
      .filter((w) => Math.abs(bd.parts[w[0]]) >= 0.5);
    const upd = isLive() ? '● Prețuri live' : S.fx.ts ? 'Prețuri ' + new Date(Math.max(...Object.values(S.prices).map((p) => p.ts || 0), 0) || S.fx.ts).toLocaleTimeString('ro-RO', { hour: '2-digit', minute: '2-digit' }) : 'Prețuri neîncărcate';
    return '<section class="card col" style="gap:14px;border-radius:28px;padding:20px">' +
      '<div class="col" style="gap:2px"><span class="small muted">Valoare totală în ' + esc(EXCH()) + '</span><span class="big m" style="font-size:42px">' + bigM(cv.valueLei) + '</span><span class="small soft m">' + (curSub() ? cs(cv.valueLei) + ', ' : '') + '1 $ = ' + fmt(cv.rate, 3) + ' lei</span></div>' +
      '<div class="col" style="background:var(--bg);border-radius:18px;padding:12px 14px;gap:8px">' +
        '<div class="row between" style="align-items:flex-start"><span class="col" style="gap:2px"><span class="small muted">Câștig total</span><span class="tiny soft m">față de ' + cm(bd.invested, 0) + ' băgați</span></span>' +
        '<span class="col" style="align-items:flex-end;gap:2px"><span class="m ' + (bd.total >= 0 ? 'green' : 'red') + '" style="font-size:20px;font-weight:600">' + cms(bd.total) + ' <span class="small">' + sign(bd.pct * 100, (n) => fmt(n, 1)) + '%</span></span>' + (curSub() ? '<span class="tiny soft m">' + css(bd.total) + '</span>' : '') + '</span></div>' +
        (why.length ? '<details class="why" data-set="cryptoWhy"' + (UI.openSet.cryptoWhy ? ' open' : '') + '><summary class="small">De unde vine' + ic('right', 14) + '</summary><div class="col" style="gap:8px;padding-top:8px">' +
          why.map((w) => '<div class="row between" style="align-items:flex-start;gap:12px"><span class="col" style="gap:1px;min-width:0"><span class="small">' + w[1] + '</span><span class="tiny muted" style="line-height:1.4">' + w[2] + '</span></span><span class="m small ' + (bd.parts[w[0]] >= 0 ? 'green' : 'red') + '" style="font-weight:600;white-space:nowrap">' + cms(bd.parts[w[0]]) + '</span></div>').join('') +
          '<span class="tiny muted" style="line-height:1.4">Adunate, dau câștigul total. Totul e socotit la cursul de azi.</span></div></details>' : '') +
      '</div>' +
      (cv.stableUsd > 0.009 ? '<div class="kv"><span>Dolari liberi (USDT/USDC)</span><span class="m">' + usd(cv.stableUsd) + (curMain() !== 'USD' ? ' ≈ ' + cmU(cv.stableUsd) : '') + '</span></div>' : '') +
      (cv.list.length ? '<div class="bar" style="height:10px">' + cv.list.map((c, i) => '<div style="flex:' + (c.valueUsd || 0) + ' 1 0;background:' + coinColor(i) + '"></div>').join('') + '</div>' : '') +
      '<div class="grid2"><button class="btn primary" data-a="sheet" data-s="deposit">Depunere</button><button class="btn" data-a="sheet" data-s="trade" data-side="buy">Cumpără</button>' +
      '<button class="btn" data-a="sheet" data-s="trade" data-side="sell">Vinde</button><button class="btn" data-a="sheet" data-s="withdraw">Retrage în lei</button></div>' +
      '<button class="btn block" data-a="sheet" data-s="convert">' + ic('swap', 18, 2) + 'Convert (o monedă în alta)</button>' +
      '<span class="tiny muted">' + upd + (cv.missing.length ? '. Fără preț live: ' + cv.missing.join(', ') + ' (socotite la cât te-au costat)' : '') + '</span></section>' +
      '<button class="btn block" data-a="page" data-p="cryptoHistory">Istoric crypto și Earn</button>' +
      '<section class="col" style="gap:8px"><div class="row between"><h2>Monedele tale</h2><span class="small muted">24h</span></div>' +
      (cv.list.length ? '<div class="card tight">' + cv.list.map((c, i) => coinRow(c, i)).join('') + '</div>' : '<div class="card empty">Nu ai monede încă.</div>') + '</section>' +
      '<section class="card col" style="gap:10px"><div class="row between"><h2 style="font-size:17px">Fee-uri plătite</h2><span class="disp m" style="font-size:18px;font-weight:600">' + cm(fr.total) + '</span></div>' +
      (fr.total > 0 ? Object.keys(fr.byType).map((k) => '<div class="kv"><span>' + k + '</span><span class="m">' + cm(fr.byType[k]) + '</span></div>').join('') +
        '<div class="small soft">Asta e ' + fmt(fr.pctOfInvested * 100, 2) + '% din banii băgați în crypto.</div>' : '<div class="small muted">Apar aici după prima depunere sau tranzacție înregistrată în aplicație.</div>') + '</section>';
  }
  const COIN_COLORS = ['#F5883F', '#8F7CF0', '#4FD1C5', '#E3B341', '#4B9CD3', '#C9CCD8', '#FF6961', '#6FCF97', '#B768A2'];
  const coinColor = (i) => COIN_COLORS[i % COIN_COLORS.length];
  function coinRow(c, i) {
    const col = coinColor(i), open = UI.openCoin === c.coin;
    const up = c.price != null && c.price >= c.avgUsd;
    return '<div><button class="list-row" data-a="coin" data-c="' + c.coin + '" aria-expanded="' + open + '">' +
      '<span class="badge" style="background:' + rgba(col, 0.16) + ';color:' + col + '">' + esc(c.coin.slice(0, 4)) + '</span>' +
      '<span class="grow"><span class="t">' + esc(c.coin) + (c.ch != null ? ' <span class="tiny ' + (c.ch >= 0 ? 'green' : 'red') + '">' + sign(c.ch, (n) => fmt(n, 1)) + '% 24h</span>' : '') + '</span>' +
      '<span class="s m">medie ' + cmU(c.avgUsd) + ' <span class="' + (c.price == null ? '' : up ? 'green' : 'red') + '">→ acum ' + (c.price != null ? cmU(c.price) : '—') + '</span></span></span>' +
      '<span class="col" style="align-items:flex-end;gap:2px"><span class="v m">' + (c.price != null ? cmU(c.valueUsd) : '—') + '</span>' +
      (c.plPct != null ? '<span class="small m ' + (c.plPct >= 0 ? 'green' : 'red') + '" style="font-weight:600">' + sign(c.plPct * 100, (n) => fmt(n, 1)) + '%</span>' : '') + '</span></button>' +
      (open ? '<div style="margin:0 14px 12px;background:var(--bg);border-radius:16px;padding:12px" class="col">' + coinChart(c) +
        kv('Cantitate', qty(c.qty) + (c.earnQty ? ' (din Earn ' + qty(c.earnQty) + ')' : '')) +
        kv('Preț mediu (cu fee-uri)', cmU(c.avgUsd) + (curMain() !== 'USD' ? ' <span class="soft">' + usd(c.avgUsd) + '</span>' : '')) + kv('Preț acum', c.price != null ? cmU(c.price) + (curMain() !== 'USD' ? ' <span class="soft">' + usd(c.price) + '</span>' : '') : '—') +
        kv('Valoare acum', c.price != null ? cmU(c.valueUsd) + (curSub() ? ' <span class="soft">' + csU(c.valueUsd) + '</span>' : '') : '—') +
        kv('Te-a costat', curMain() === 'RON' ? cm(c.costLei) : cmU(c.costUsd)) +
        kv('Profit pe monedă', c.plUsd != null ? cmsU(c.plUsd) + (curSub() ? ' <span class="soft">' + css(c.plUsd * (S.fx.usdRon || 4.8)) + '</span>' : '') : '—') + '</div>' : '') + '</div>';
  }
  /* --- grafic istoric preț (Binance), cu linia prețului tău mediu și punctele unde ai cumpărat --- */
  const KL = {};
  const KRANGES = [['1Z', '1h', 24], ['1S', '4h', 42], ['1L', '1d', 30], ['3L', '1d', 90], ['1A', '1w', 52]];
  function coinChart(c) {
    const r = KRANGES.find((x) => x[0] === UI.chartRange) || KRANGES[2];
    const key = c.coin + r[0], data = KL[key];
    if (!data || Date.now() - data.ts > 300000) loadKlines(c.coin, r);
    const tabs = '<div class="seg" style="grid-template-columns:repeat(5,1fr);margin-bottom:10px">' + KRANGES.map((x) => '<button class="' + (x[0] === r[0] ? 'on' : '') + '" data-a="chartRange" data-v="' + x[0] + '">' + x[0] + '</button>').join('') + '</div>';
    if (!data || !data.pts.length) return tabs + '<div class="small muted" style="height:150px;display:flex;align-items:center;justify-content:center;text-align:center">' + (data && data.err ? 'Graficul are nevoie de internet.' : 'Se încarcă graficul…') + '</div>';
    const pts = data.pts.slice();
    if (c.price != null) pts.push([Date.now(), c.price]);
    const W = 320, Hh = 150, padL = 4, padR = 4, padT = 14, padB = 18;
    const vals = pts.map((p) => p[1]).concat(c.avgUsd > 0 ? [c.avgUsd] : []);
    let mn = Math.min.apply(null, vals), mx = Math.max.apply(null, vals);
    if (mx - mn < mx * 0.002) { mx *= 1.01; mn *= 0.99; }
    const t0 = pts[0][0], t1 = pts[pts.length - 1][0];
    const X = (t) => padL + (t - t0) / ((t1 - t0) || 1) * (W - padL - padR);
    const Y = (v) => padT + (1 - (v - mn) / (mx - mn)) * (Hh - padT - padB);
    let d = ''; pts.forEach((p, i) => { d += (i ? ' L' : 'M') + X(p[0]).toFixed(1) + ' ' + Y(p[1]).toFixed(1); });
    const upC = pts[pts.length - 1][1] >= pts[0][1] ? '#6FCF97' : '#FF6961';
    const buys = S.crypto.filter((e) => (e.kind === 'trade' && e.coin === c.coin) || (e.kind === 'open' && e.coin === c.coin && e.qty > 0) || (e.kind === 'convert' && (e.coin === c.coin || e.from === c.coin)))
      .map((e) => (e.kind === 'convert' && e.from === c.coin ? { t: new Date(e.date).getTime(), p: e.usd / e.fromQty, side: 'sell' } : { t: new Date(e.date).getTime(), p: e.usd / e.qty, side: e.side || 'buy' })).filter((b) => b.t >= t0 && b.t <= t1);
    const avgY = Y(c.avgUsd);
    const fmtD = (t) => { const x = new Date(t); return r[1] === '1h' ? FC.pad(x.getHours()) + ':00' : x.getDate() + ' ' + MSHORT[x.getMonth()]; };
    const change = (pts[pts.length - 1][1] / pts[0][1] - 1) * 100;
    return tabs + '<div class="row between small" style="margin-bottom:4px"><span class="muted">' + r[0] + ': <span class="' + (change >= 0 ? 'green' : 'red') + '">' + sign(change, (n) => fmt(n, 1)) + '%</span></span><span class="muted">max ' + cmU(mx) + '</span></div>' +
      '<svg role="img" aria-label="Prețul ' + esc(c.coin) + ' în ultima perioadă, cu prețul tău mediu" width="100%" viewBox="0 0 ' + W + ' ' + Hh + '" style="display:block">' +
      '<path d="' + d + ' L' + X(t1).toFixed(1) + ' ' + (Hh - padB) + ' L' + X(t0).toFixed(1) + ' ' + (Hh - padB) + ' Z" fill="' + rgba(upC, 0.12) + '"/>' +
      '<path d="' + d + '" fill="none" stroke="' + upC + '" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>' +
      (c.avgUsd > 0 ? '<line x1="' + padL + '" x2="' + (W - padR) + '" y1="' + avgY.toFixed(1) + '" y2="' + avgY.toFixed(1) + '" style="stroke:var(--actTxt)" stroke-width="1.4" stroke-dasharray="5 4"/>' +
        '<text x="' + (W - padR) + '" y="' + (avgY - 5).toFixed(1) + '" style="fill:var(--actTxt)" font-size="10" text-anchor="end">medie ' + esc(usd(c.avgUsd)) + '</text>' : '') +
      buys.map((b) => '<circle cx="' + X(b.t).toFixed(1) + '" cy="' + Y(b.p).toFixed(1) + '" r="4" fill="' + (b.side === 'sell' ? '#FF6961' : '#F8F7F4') + '" stroke="#191C27" stroke-width="1.5"/>').join('') +
      '<text x="' + padL + '" y="' + (Hh - 4) + '" fill="#9EA3B5" font-size="10">' + fmtD(t0) + '</text><text x="' + (W - padR) + '" y="' + (Hh - 4) + '" fill="#9EA3B5" font-size="10" text-anchor="end">acum</text></svg>' +
      '<div class="row tiny muted" style="gap:12px;margin:6px 0 8px"><span class="row" style="gap:5px"><span style="width:14px;border-top:2px dashed var(--actTxt)"></span>prețul tău mediu</span>' + (buys.length ? '<span class="row" style="gap:5px"><span style="width:8px;height:8px;border-radius:50%;background:#F8F7F4"></span>cumpărări</span>' : '') + '</div>';
  }
  async function loadKlines(coin, r) {
    const key = coin + r[0];
    if (KL[key] && KL[key].loading) return;
    KL[key] = Object.assign(KL[key] || { pts: [] }, { loading: true });
    try {
      const rows = await fetchJSON('https://data-api.binance.vision/api/v3/klines?symbol=' + coin + 'USDT&interval=' + r[1] + '&limit=' + r[2], 9000);
      KL[key] = { ts: Date.now(), pts: rows.map((k) => [k[0], parseFloat(k[4])]) };
    } catch (e) { KL[key] = { ts: Date.now() - 240000, pts: KL[key].pts || [], err: true }; }
    if (UI.openCoin === coin && !UI.sheet) render();
  }
  /* istoric zilnic de prețuri pentru raport (o dată la 6 ore, păstrat pe telefon ca să meargă și offline) */
  let histLoading = false;
  async function loadHist(force) {
    if (histLoading) return;
    const h = S.hist || (S.hist = {});
    if (!force && h._ts && Date.now() - h._ts < 6 * 3600e3) return;
    if (!force && h._fail && Date.now() - h._fail < 120000) return;
    const coins = FC.coinsEver(S);
    const first = S.crypto.slice().sort(FC.byDate)[0];
    if (!coins.length || !first) return;
    const days = Math.min(1000, Math.max(30, Math.ceil((Date.now() - new Date(first.date).getTime()) / 864e5) + 2));
    histLoading = true;
    let ok = 0;
    await Promise.all(coins.map(async (c) => {
      try {
        const rows = await fetchJSON('https://data-api.binance.vision/api/v3/klines?symbol=' + c + 'USDT&interval=1d&limit=' + days, 12000);
        const m = {}; rows.forEach((k) => { m[FC.dayOf(FC.localISO(new Date(k[0])))] = parseFloat(k[4]); });
        h[c] = m; ok++;
      } catch (e) { /* monedă fără pereche USDT sau fără internet */ }
    }));
    histLoading = false;
    if (ok) { h._ts = Date.now(); delete h._fail; save(); } else h._fail = Date.now();
    if (UI.tab === 'invest' && UI.invSeg === 'report' && !UI.page && !UI.sheet) render();
  }
  function kv(k, v) { return '<div class="kv"><span>' + k + '</span><span class="m">' + v + '</span></div>'; }
  /* ----- Earn din rapoarte (1.15.0): datele vin din rapoartele exchange-ului, fără estimări ----- */
  const earnInput = (label) => '<button class="btn ' + label[1] + ' block" data-a="earnPick">' + ic('upload', 18, 2) + label[0] + '</button>';
  /* Alegerea fișierelor folosește un singur câmp, ținut în afara ecranului care se redesenează.
     Altfel prețurile live redesenau ecranul cât era deschis Files, câmpul dispărea și fișierul ales se pierdea fără niciun mesaj. */
  const filePick = document.createElement('input');
  filePick.type = 'file'; filePick.hidden = true; filePick.setAttribute('aria-hidden', 'true');
  document.body.appendChild(filePick);
  function pickFiles(accept, multiple, cb) {
    filePick.accept = accept; filePick.multiple = !!multiple; filePick.value = '';
    filePick.onchange = () => { const fs = Array.from(filePick.files || []); filePick.value = ''; if (fs.length) cb(fs); };
    filePick.click();
  }
  function earnDueCard() {
    const R = FC.earnReportSummary(S);
    if (!R || !R.due) return '';
    return '<section class="card col" style="gap:8px;border-color:rgba(227,179,65,.4)"><b>Încarcă raportul Earn pentru ' + esc(R.dueMonth) + '</b>' +
      '<span class="small soft" style="line-height:1.5">Din ' + esc(EXCH()) + ' exportă istoricul Earn Flexible și Locked pe luna trecută și alege ambele fișiere deodată.' + (R.report.to ? ' Ultimul raport ajunge până pe ' + esc(dmy(R.report.to)) + '.' : '') + '</span>' + earnInput(['Încarc rapoartele', 'primary']) + '</section>';
  }
  const dmy = (d) => String(d || '').slice(0, 10).split('-').reverse().join('.');
  function earnReportBody(R) {
    const tile = (label, val, sub) => '<div class="col" style="background:var(--bg);border-radius:16px;padding:10px 12px;gap:2px"><span class="tiny muted">' + label + '</span><span class="m green" style="font-size:17px;font-weight:600">' + val + '</span>' + (sub ? '<span class="tiny soft m">' + sub + '</span>' : '') + '</div>';
    const rep = R.report, last = (rep.imports || [])[rep.imports.length - 1];
    const pos = R.positions.slice().sort((a, b) => (b.valueUsd || 0) - (a.valueUsd || 0));
    const pre = (() => { try { return localStorage.getItem('fonduri.backup.preEarn') ? 1 : 0; } catch (e) { return 0; } })();
    return '<section class="card col" style="gap:12px;border-radius:28px;padding:20px"><span class="small muted">În Earn' + (rep.snapshotAt ? ', la ' + esc(dmy(rep.snapshotAt)) : '') + '</span><span class="big m" style="font-size:40px">' + bigM(R.positionsUsd * (S.fx.usdRon || 4.8)) + '</span>' + (curSub() ? '<span class="small soft m">' + cs(R.positionsUsd * (S.fx.usdRon || 4.8)) + '</span>' : '') +
      '<div class="grid2">' + tile('Recompense din rapoarte', '+' + cmU(R.totalUsd), R.coins.length + ' monede') + tile('Perioada', (rep.from ? dmy(rep.from) : '–'), 'până pe ' + (rep.to ? dmy(rep.to) : '–')) + '</div>' +
      '<span class="tiny muted" style="line-height:1.5">Fără estimări: recompensele vin doar din rapoartele ' + esc(EXCH()) + ', la valoarea din ziua în care le-ai primit. Soldurile sunt cele din ultimul instantaneu' + '.</span>' +
      (last ? '<div class="card col" style="gap:4px;background:var(--bg)"><span class="tiny muted">Ultimul import · ' + esc(dmy(last.at)) + ' ' + esc(String(last.at).slice(11, 16)) + '</span><span class="small">' + last.rewards + ' recompense noi' + (last.dupes ? ', ' + last.dupes + ' sărite (deja importate)' : '') + (last.fixes ? ', ' + last.fixes + ' monede aliniate' : '') + '</span></div>' : '') +
      earnInput(['Încarc raport Earn', '']) + '<button class="btn block" data-a="page" data-p="cryptoHistory">Istoric crypto și Earn</button></section>' +
      (pos.length ? '<div class="card tight">' + pos.map((p) => '<div class="list-row"><span class="badge" style="background:color-mix(in srgb,var(--act) 22%,transparent);color:var(--actTxt)">' + esc(p.coin.slice(0, 4)) + '</span>' +
        '<span class="grow"><span class="t">' + qty(+p.qty.toFixed(8)) + ' ' + esc(p.coin) + '</span><span class="s">' + (p.type === 'locked' ? 'Locked' + (p.days ? ' ' + esc(p.days) + ' zile' : '') + (p.end ? ', până pe ' + esc(dmy(p.end)) : '') : 'Flexible') + (p.apr != null ? ', APR ' + fmt(p.apr * 100, 2) + '%' : '') + '</span>' +
        (p.cum != null ? '<span class="s m">dobândă cumulată ' + qty(+p.cum.toFixed(8)) + '</span>' : '') + '</span>' +
        '<span class="v m">' + (p.valueUsd != null ? cmU(p.valueUsd) : '–') + '</span></div>').join('') + '</div>' : '<div class="card empty">Fără solduri Earn în ultimul instantaneu.</div>') +
      (R.coins.length ? '<section class="card col" style="gap:6px"><h2 style="font-size:17px">Recompense reale pe monedă</h2>' + R.coins.map((c) => kv(esc(c.coin) + ' <span class="tiny muted">' + c.n + '×</span>', '+' + qty(+c.qty.toFixed(8)) + ' · ' + cmU(c.usd))).join('') + '</section>' : '') +
      (R.months.length ? '<section class="card col" style="gap:6px"><h2 style="font-size:17px">Pe lună</h2>' + R.months.map((m) => kv(cap(MONTHS[+m.ym.slice(5) - 1]) + ' ' + m.ym.slice(0, 4), '+' + cmU(m.usd))).join('') + '</section>' : '') +
      (pre ? '<button class="link small" data-a="earnRestore" style="text-align:left">Restaurează copia de dinainte de trecerea pe rapoarte</button>' : '');
  }
  function earnBody() {
    const RS = FC.earnReportSummary(S);
    if (RS) return earnReportBody(RS);
    return '<section class="card col" style="gap:8px;border-color:color-mix(in srgb,var(--act) 45%,transparent)"><b>Earn nou: din rapoarte, fără estimări</b><span class="small soft" style="line-height:1.5">Încarcă rapoartele Earn (Flexible și Locked) sau fișierul de import pregătit. Înainte de schimbare aplicația face o copie a datelor, iar Earn-ul de acum rămâne doar ca istoric.</span>' + earnInput(['Încarc rapoartele', 'primary']) + '</section>' + earnBodyOld();
  }
  function earnBodyOld() {
    const list = FC.earnSummary(S);
    const sum = (k) => list.reduce((x, e) => x + (e[k] || 0), 0);
    const totUsd = sum('valueUsd'), totLei = sum('valueLei'), yearUsd = sum('yearUsd'), rewUsd = sum('rewardUsd'), todayUsd = sum('todayUsd');
    const tile = (label, val, sub) => '<div class="col" style="background:var(--bg);border-radius:16px;padding:10px 12px;gap:2px"><span class="tiny muted">' + label + '</span><span class="m green" style="font-size:17px;font-weight:600">' + val + '</span>' + (sub ? '<span class="tiny soft m">' + sub + '</span>' : '') + '</div>';
    return '<section class="card col" style="gap:12px;border-radius:28px;padding:20px"><span class="small muted">Valoare în Earn, cu recompensele</span><span class="big m" style="font-size:40px">' + bigM(totLei) + '</span>' + (curSub() ? '<span class="small soft m">' + cs(totLei) + '</span>' : '') +
      '<div class="grid2">' + tile('Recompensă estimată', '+' + cmU(rewUsd), csU(rewUsd)) + tile('Estimat azi', '+' + cmU(todayUsd), 'într-un an ≈ +' + cmU(yearUsd)) + '</div>' +
      '<button class="btn block" data-a="page" data-p="cryptoHistory">Istoric crypto și Earn</button><div class="grid2"><button class="btn primary" data-a="sheet" data-s="earnAdd">Pun în Earn</button><button class="btn" data-a="sheet" data-s="reward">Altă recompensă</button></div>' +
      '<span class="tiny muted" style="line-height:1.5">Recompensa vine în fiecare zi. La Flexible se adaugă singură la suma din Earn și produce și ea, iar valoarea intră automat în totalul investițiilor. Dacă suma din ' + esc(EXCH()) + ' e alta, apasă pe poziție și scrie cifra reală.</span></section>' +
      (list.length ? '<div class="card tight">' + list.map((e) => '<button class="list-row" data-a="sheet" data-s="earnFix" data-id="' + e.id + '"><span class="badge" style="background:color-mix(in srgb,var(--act) 22%,transparent);color:var(--actTxt)">' + esc(e.coin.slice(0, 4)) + '</span>' +
        '<span class="grow"><span class="t">' + qty(+e.qtyNow.toFixed(8)) + ' ' + esc(e.coin) + '</span><span class="s">' + (e.type === 'locked' ? 'Locked' + (e.daysLeft != null ? ', mai sunt ' + e.daysLeft + ' zile' : '') : 'Flexible' + (e.auto ? ', auto-subscribe' : '')) + ', APR ' + fmt(e.apr * 100, 2) + '%</span>' +
        '<span class="s m">' + (e.valueUsd != null ? cmU(e.valueUsd) + (curSub() ? ' ' + csU(e.valueUsd) : '') : 'fără preț acum') + '</span></span>' +
        '<span class="col" style="align-items:flex-end;gap:2px"><span class="v green m">+' + qty(+e.estReward.toFixed(8)) + '</span><span class="tiny muted m">azi +' + qty(+e.todayQty.toFixed(6)) + '</span><span class="tiny muted m">' + (e.rewardUsd != null ? '≈ ' + cmU(e.rewardUsd) + ', ' : '') + e.days + ' zile</span></span></button>').join('') + '</div>'
        : '<div class="card empty">Nimic în Earn încă.</div>') + autoCard();
  }
  /* Auto-subscribe pe fiecare monedă: ce ai în Spot trece singur în Earn Flexible */
  function autoCard() {
    const cv = FC.cryptoValue(S);
    const coins = cv.list.map((c) => c.coin).filter((c) => c !== 'USDT' && c !== 'USDC');
    if (cv.stableUsd > 0.009 || S.earn.some((e) => e.active !== false && (e.coin === 'USDT' || e.coin === 'USDC'))) coins.push('USDT');
    S.earn.forEach((e) => { if (e.active !== false && e.auto && !coins.includes(e.coin) && e.coin !== 'USDC') coins.push(e.coin); });
    if (!coins.length) return '';
    const rows = coins.map((c) => {
      const f = S.earn.find((e) => e.active !== false && e.auto && e.coin === c), sp = FC.earnSpot(S, c);
      const free = Math.max(0, sp.free), name = c === 'USDT' ? 'USDT / USDC' : c;
      const sub = f ? 'APR ' + fmt(f.apr * 100, 2) + '%, în Earn ' + qty(+sp.inEarn.toFixed(8)) + (free > 1e-9 ? ', se mută ' + qty(+free.toFixed(8)) : ', nimic liber în Spot')
        : (free > 1e-9 ? 'liber în Spot ' + qty(+free.toFixed(8)) : 'totul e deja în Earn');
      return '<label class="switch" style="border-top:1px solid var(--line);padding-top:6px"><span class="col" style="gap:2px;min-width:0"><b>' + esc(name) + '</b><span class="tiny muted m">' + sub + '</span></span>' +
        '<input type="checkbox" data-a2="earnAuto" data-c="' + esc(c) + '"' + (f ? ' checked' : '') + ' aria-label="Auto-subscribe ' + esc(name) + '"></label>';
    }).join('');
    return '<section class="card col" style="gap:6px"><h2 style="font-size:17px">Auto-subscribe</h2>' +
      '<span class="tiny muted" style="line-height:1.5">Pornit pe o monedă, tot ce ai din ea în Spot trece singur în Earn Flexible, la fel ca pe ' + esc(EXCH()) + '. Intră și ce cumperi de acum înainte, iar la vânzare se scoate singur.</span>' + rows + '</section>';
  }
  function savingsBody() {
    const seg = '<div class="seg" style="grid-template-columns:1fr 1fr"><button class="' + (UI.savSeg !== 'locked' ? 'on' : '') + '" data-a="savSeg" data-v="flex">Flexibil</button><button class="' + (UI.savSeg === 'locked' ? 'on' : '') + '" data-a="savSeg" data-v="locked">Locked (depozite)</button></div>';
    return seg + (UI.savSeg === 'locked' ? depositsBody() : savingsFlexBody());
  }
  /* ----- depozite la termen ----- */
  function depositsBody() {
    const D = FC.depositsSummary(S), R = S.settings.depositRates || {};
    const dd = (x) => { const d = new Date(x + 'T12:00'); return d.getDate() + ' ' + MONTHS[d.getMonth()] + ' ' + d.getFullYear(); };
    const card = (d) => '<section class="card col" style="gap:10px"><div class="row between"><span class="col" style="gap:2px"><b>' + esc(d.name) + '</b><span class="small muted">' + (d.months ? d.months + ' ' + (d.months === 1 ? 'lună' : 'luni') + ', ' : '') + fmt(d.apr * 100, 2) + '% pe an, ' + (d.payout === 'monthly' ? 'dobândă lunară' : 'dobândă la scadență') + '</span></span><span class="m" style="font-size:20px;font-weight:600">' + cm(d.amount, 2) + '</span></div>' +
      '<div style="height:6px;border-radius:4px;background:var(--bg);overflow:hidden"><div style="height:100%;width:' + Math.round(d.progress * 100) + '%;background:var(--act)"></div></div>' +
      '<div class="row between small"><span class="muted">' + esc(dd(d.start)) + '</span><span class="' + (d.due ? 'green' : 'soft') + '">' + (d.due ? 'A ajuns la scadență' : 'încă ' + d.daysLeft + ' zile') + '</span><span class="muted">' + esc(dd(d.end)) + '</span></div>' +
      kv('Dobânda netă la scadență', '<span class="green">+' + cm(d.atEnd, 2) + '</span>') + kv('Câștigat până azi', '+' + cm(d.accrued, 2)) + (d.monthly ? kv('Primești lunar', '≈ ' + cm(d.monthly, 2)) : '') + (d.autoRenew ? kv('La scadență', 'se prelungește') : '') +
      '<div class="grid2"><button class="btn ' + (d.due ? 'primary' : '') + '" data-a="depClose" data-id="' + d.id + '">' + (d.due ? 'Încasez dobânda' : 'Închid') + '</button><button class="btn" data-a="depEdit" data-id="' + d.id + '">Modific</button></div></section>';
    const top = '<section class="card col" style="gap:12px;border-radius:28px;padding:20px"><span class="small muted">În depozite</span><span class="big m" style="font-size:42px">' + bigM(D.total) + '</span>' +
      '<div class="grid3"><div class="col"><span class="tiny muted">Câștigat până azi</span><span class="m green" style="font-weight:600">+' + cm(D.accrued, 2) + '</span></div><div class="col"><span class="tiny muted">La scadențe</span><span class="m green" style="font-weight:600">+' + cm(D.atEnd, 2) + '</span></div><div class="col"><span class="tiny muted">Primit până acum</span><span class="m" style="font-weight:600">' + cm(D.received, 2) + '</span></div></div>' +
      (D.next ? '<span class="small soft">Următoarea dobândă: ' + esc(dd(D.next.end)) + ', ≈ ' + cm(D.next.atEnd, 2) + ' net.</span>' : '') +
      '<button class="btn primary block" data-a="depNew">' + ic('plus', 18, 2) + 'Depozit nou</button>' +
      '<span class="tiny muted" style="line-height:1.5">Dobânzile propuse sunt cele ' + esc(R.bank || 'BT') + ' pentru lei' + (R.date ? ', verificate pe ' + esc(R.date.split('-').reverse().join('.')) : '') + '; le poți schimba la fiecare depozit. Dobânda e fixă, pe zile, cu impozitul de 10% reținut.</span></section>';
    const closed = D.closed.slice(0, 10).map((d) => '<div class="list-row"><span class="badge" style="background:rgba(75,156,211,.16);color:#6FB3E2">' + ic(d.action === 'renew' ? 'repeat' : 'out', 18) + '</span><span class="grow"><span class="t">' + esc(d.name) + ' · ' + cm(d.amount, 0) + '</span><span class="s">' + esc(dd(d.closedAt)) + (d.action === 'renew' ? ', prelungit' : ', retras') + '</span></span><span class="v m green">+' + cm(d.interest || 0, 2) + '</span>' +
      '<button class="icon-btn" data-a="depReopen" data-id="' + d.id + '" aria-label="Anulează închiderea" style="width:36px;height:36px">' + ic('refresh', 16) + '</button></div>').join('');
    return top + (D.active.length ? D.active.map(card).join('') : '<div class="card empty">Niciun depozit activ. Apasă „Depozit nou” ca să-l adaugi pe cel din BT.</div>') +
      (closed ? '<h2 style="font-size:17px;margin:4px 4px 0">Închise</h2><div class="card tight">' + closed + '</div>' : '');
  }
  function savingsFlexBody() {
    const s = S.settings.savings, bal = FC.savingsBalance(S);
    if (!S.savings.length) return '<section class="card col" style="gap:12px;border-radius:28px;padding:20px"><span class="disp" style="font-size:20px;font-weight:600">Configurează contul de economii</span>' +
      '<span class="small soft" style="line-height:1.5">Spune-mi în ce zi primești dobânda, de când ai contul, cât ai depus și câtă dobândă ai primit până acum. De acolo aplicația calculează singură, zi de zi, cât câștigi.</span>' +
      '<button class="btn primary block" data-a="sheet" data-s="savSetup">Configurez contul</button><button class="btn block" data-a="savCalc">' + ic('stats', 18) + 'Încearcă calculatorul de dobândă</button></section>';
    const proj = (yrs) => bal * Math.pow(1 + s.apr * (1 - s.tax) / 12, yrs * 12);
    const nx = FC.savingsNext(S);
    const sd = new Date(nx.since + 'T12:00'), nd = new Date(nx.date + 'T12:00');
    const ints = S.savings.filter((e) => e.kind === 'interest');
    const yearAgo = FC.localISO(new Date(Date.now() - 365 * 864e5));
    const last12 = ints.filter((e) => e.date >= yearAgo).reduce((x, e) => x + e.amount, 0);
    const pendingEst = ints.filter((e) => e.est).length;
    const ev = S.savings.slice().sort(FC.byDate).reverse().slice(0, 30);
    const label = (e) => e.kind === 'interest' ? 'Dobândă primită' : { deposit: 'Depunere', withdraw: 'Retragere', set: e.note === 'Sold de pornire' ? 'Sold de pornire' : 'Sold corectat' }[e.kind];
    return '<section class="card col" style="gap:12px;border-radius:28px;padding:20px"><span class="small muted">' + esc(s.name) + '</span><span class="big m" style="font-size:42px">' + bigM(bal) + '</span>' + (curSub() ? '<span class="small soft m">' + cs(bal) + '</span>' : '') +
      '<span class="small soft" style="line-height:1.5">Dobândă ' + fmt(s.apr * 100, 2) + '% pe an, calculată zilnic și primită pe ' + (s.payDay || 1) + ' ale fiecărei luni, cu impozitul de ' + Math.round(s.tax * 100) + '% deja reținut.</span>' +
      '<div class="col" style="background:var(--bg);border-radius:16px;padding:12px 14px;gap:4px"><span class="tiny muted">Câștigat de pe ' + sd.getDate() + ' ' + MONTHS[sd.getMonth()] + ' până azi</span>' +
      '<span class="m green" style="font-size:26px;font-weight:600">+' + cm(nx.accrued, 2) + '</span>' +
      '<span class="tiny soft m">azi încă +' + cm(nx.daily, 4) + '. Pe ' + nd.getDate() + ' ' + MONTHS[nd.getMonth()] + ' primești ≈ ' + cm(nx.estNext, 2) + ' net</span></div>' +
      '<div class="grid3"><div class="col"><span class="tiny muted">Primit în 12 luni</span><span class="m green" style="font-weight:600">+' + cm(last12, 2) + '</span></div><div class="col"><span class="tiny muted">Peste 1 an</span><span class="m" style="font-weight:600">' + cm(proj(1), 0) + '</span></div><div class="col"><span class="tiny muted">Peste 5 ani</span><span class="m" style="font-weight:600">' + cm(proj(5), 0) + '</span></div></div>' +
      '<div class="grid3"><button class="btn primary" data-a="sheet" data-s="savDep">Depun</button><button class="btn" data-a="sheet" data-s="savWd">Retrag</button><button class="btn" data-a="sheet" data-s="savSet">Corectez</button></div>' +
      '<button class="btn block" data-a="savCalc">' + ic('stats', 18) + 'Calculator de dobândă</button>' +
      '<span class="tiny muted" style="line-height:1.5">Plata apare singură în ziua ei, ca estimare.' + (pendingEst ? ' Când vezi suma reală în aplicația băncii, apasă pe ea în listă și scrie cifra.' : '') + ' Proiecția nu include depunerile viitoare. <button class="link" data-a="sheet" data-s="savSetup" style="min-height:0;font-size:inherit">Reconfigurez contul</button></span></section>' +
      '<div class="card tight">' + ev.map((e) => {
        const isInt = e.kind === 'interest';
        return '<div class="list-row"' + (isInt ? ' data-a="sheet" data-s="savInt" data-id="' + e.id + '" role="button" tabindex="0" style="cursor:pointer"' : '') + '><span class="badge" style="background:rgba(75,156,211,.16);color:#6FB3E2">' + ic(isInt ? 'plus' : e.kind === 'withdraw' ? 'out' : e.kind === 'set' ? 'funds' : 'inc', 18) + '</span>' +
          '<span class="grow"><span class="t">' + label(e) + '</span><span class="s">' + dayLabel(e.date) + (isInt ? (e.est ? ', <span style="color:var(--amber)">estimată, apasă ca să pui suma reală</span>' : '') : e.note && e.kind !== 'set' ? ', ' + esc(e.note) : '') + '</span></span>' +
          '<span class="v m ' + (e.kind === 'withdraw' ? '' : 'green') + '">' + (e.kind === 'withdraw' ? '−' : e.kind === 'set' ? '' : '+') + cm(e.amount, 2) + '</span>' +
          (!isInt ? '<button class="icon-btn" data-a="savDel" data-id="' + e.id + '" aria-label="Șterge" style="width:36px;height:36px">' + ic('trash', 16) + '</button>' : '') + '</div>';
      }).join('') + '</div>';
  }

  /* ================= ECRAN: Statistici ================= */
  function statsScreen() {
    const year = UI.statsYM.slice(0, 4);
    const isYear = UI.statsMode === 'an';
    const range = isYear ? [year + '-01-01T00:00', (+year + 1) + '-01-01T00:00'] : mr(UI.statsYM);
    const st = FC.periodStats(S, range[0], range[1], { cat: UI.statsCat });
    const all = FC.periodStats(S, range[0], range[1]);
    const label = isYear ? year : ymLabel(UI.statsYM) + (MS() > 1 ? '<span class="small muted" style="display:block;text-align:center;font-weight:400">' + spanLabel(UI.statsYM) + '</span>' : '');
    const months = isYear ? Array.from({ length: 12 }, (_, i) => year + '-' + FC.pad(i + 1)) : FC.monthsBack(UI.statsYM, 6);
    const mdata = months.map((m) => { const p = FC.periodStats(S, ...mr(m), { cat: UI.statsCat }); return { m, i: p.income, e: p.expense }; });
    const max = Math.max(1, ...mdata.map((x) => Math.max(x.i, x.e)));
    const fr = FC.feeReport(S);
    const feeKeys = Object.keys(fr.byMonth).sort().slice(-6);
    return '<main class="screen"><header class="row between" style="flex-wrap:wrap;row-gap:8px"><h1>Statistici</h1><div class="row" style="gap:8px;margin-left:auto"><div class="seg stats-seg" style="grid-template-columns:1fr 1fr">' +
      [['luna', 'Lună'], ['an', 'An']].map((x) => '<button class="' + (UI.statsMode === x[0] ? 'on' : '') + '" data-a="statsMode" data-v="' + x[0] + '">' + x[1] + '</button>').join('') + '</div>' + '<button class="icon-btn" data-a="page" data-p="settings" aria-label="Setări">' + ic('gear', 20) + '</button>' + '</div></header>' +
      '<div class="row between"><button class="icon-btn" data-a="statsNav" data-d="-1" aria-label="Perioada anterioară">' + ic('left', 20) + '</button><span class="disp" style="font-size:18px;font-weight:600">' + label + '</span><button class="icon-btn" data-a="statsNav" data-d="1" aria-label="Perioada următoare">' + ic('right', 20) + '</button></div>' +
      (UI.statsCat ? '<button class="chip on" data-a="statsCat" data-c="">' + esc(UI.statsCat) + ' ' + ic('close', 14, 2) + '</button>' : '') +
      '<div class="grid2">' +
      statTile('Venituri', all.income, 'green') + statTile(UI.statsCat ? 'Cheltuit pe ' + UI.statsCat : 'Cheltuieli', st.expense, 'red') + '</div>' +
      (!UI.statsCat ? '<div class="card col" style="gap:6px">' + kv('Rămas după cheltuieli', '<span class="' + (all.saved >= 0 ? 'green' : 'red') + '">' + sign(Math.round(all.saved)) + ' lei</span>') +
        kv('Din fondul ' + EXP(), lei(Math.round(all.fromCheltuieli))) + kv('Din alte fonduri', lei(Math.round(all.fromFunds))) + kv('Investit (crypto, economii)', lei(Math.round(all.invested))) +
        (function () { const pi = FC.passiveIncome(S, range[0], range[1]); return pi.total > 0 ? kv('Venit pasiv (dobândă + Earn + aplicații)', '<span class="green">+' + fmt(pi.total, 2) + ' lei</span>') + kv('din care dobândă', lei(pi.interest, 2)) + kv('din care Earn', lei(pi.earnLei, 2)) + (pi.apps ? kv('din care aplicații (Honeygain etc.)', lei(pi.apps, 2)) : '') : ''; })() +
        Object.keys(all.incTypes).map((k) => kv(k, '<span class="green">+' + fmt(Math.round(all.incTypes[k])) + '</span>')).join('') + '</div>' : '') +
      '<section class="card col" style="gap:14px"><div class="row between"><h2 style="font-size:17px">' + (isYear ? 'Pe luni' : 'Ultimele 6 luni') + '</h2><div class="row tiny soft" style="gap:10px"><span class="row" style="gap:5px"><span style="width:8px;height:8px;border-radius:2px;background:var(--green)"></span>Venit</span><span class="row" style="gap:5px"><span style="width:8px;height:8px;border-radius:2px;background:var(--red)"></span>Cheltuit</span></div></div>' +
      '<div class="bars" role="img" aria-label="Venituri și cheltuieli pe luni">' + mdata.map((x) => '<button class="m" data-a="statsYM" data-v="' + x.m + '" style="background:none;border:0;padding:0;color:inherit"><div class="pair"><div style="height:' + Math.round(x.i / max * 116) + 'px;background:var(--green)"></div><div style="height:' + Math.round(x.e / max * 116) + 'px;background:var(--red)"></div></div><span class="tiny" style="color:' + (x.m === UI.statsYM ? 'var(--txt);font-weight:600' : 'var(--muted)') + '">' + MSHORT[+x.m.slice(5) - 1] + '</span></button>').join('') + '</div></section>' +
      (!isYear ? heatmap(st, range) : '') +
      '<section class="card col" style="gap:14px"><h2 style="font-size:17px">Pe ce s-au dus banii</h2>' +
      (all.cats.length ? all.cats.map((c) => '<button data-a="statsCat" data-c="' + esc(c.name) + '" style="background:none;border:0;padding:0;color:inherit;text-align:left" class="col"><div class="row between small" style="width:100%"><span style="font-size:13px">' + esc(c.name) + '</span><span class="soft m">' + fmt(Math.round(c.value)) + ' lei <span class="muted">(' + Math.round(c.value / all.expense * 100) + '%)</span></span></div><div class="track" style="margin-top:6px"><div style="width:' + Math.round(c.value / all.cats[0].value * 100) + '%;background:' + (UI.statsCat === c.name ? 'var(--txt)' : 'var(--chart)') + '"></div></div></button>').join('')
        : '<span class="small muted">Nicio cheltuială în perioada asta.</span>') + '</section>' +
      (fr.total > 0 ? '<section class="card col" style="gap:8px"><div class="row between"><h2 style="font-size:17px">Fee-uri crypto</h2><span class="m soft">' + lei(fr.total, 2) + ' în total</span></div>' + feeKeys.map((k) => kv(ymLabel(k), lei(fr.byMonth[k], 2))).join('') + '</section>' : '') +
      '</main>';
  }
  function statTile(label, v, cls) { return '<div class="card col" style="gap:4px;padding:14px 16px"><span class="small muted">' + esc(label) + '</span><span class="big m ' + cls + '" style="font-size:26px">' + fmt(Math.round(v)) + '</span><span class="tiny muted">lei</span></div>'; }
  function heatmap(st, range) {
    const first = new Date(range[0]), endT = new Date(range[1]).getTime();
    const lead = (first.getDay() + 6) % 7;
    const vals = Object.values(st.days), max = Math.max(1, ...vals);
    let cells = '';
    for (let i = 0; i < lead; i++) cells += '<div></div>';
    for (let x = new Date(first); x.getTime() < endT; x.setDate(x.getDate() + 1)) {
      const d = x.getDate(), v = st.days[FC.dayOf(FC.localISO(x))] || 0;
      const k = v / max;
      const bg = v === 0 ? 'rgba(255,255,255,.04)' : 'color-mix(in srgb,var(--chart) ' + (k < 0.25 ? 24 : k < 0.5 ? 46 : k < 0.8 ? 72 : 100) + '%,transparent)';
      cells += '<div title="' + d + ': ' + fmt(Math.round(v)) + ' lei" style="background:' + bg + ';color:' + (k >= 0.5 ? '#fff' : 'var(--soft)') + '">' + d + '</div>';
    }
    return '<section class="card col" style="gap:12px"><div class="row between"><h2 style="font-size:17px">Zi cu zi</h2><span class="small muted">cu cât mai închis, cu atât mai mult</span></div>' +
      '<div class="heat tiny muted" style="text-align:center"><span>L</span><span>Ma</span><span>Mi</span><span>J</span><span>V</span><span>S</span><span>D</span></div><div class="heat" role="img" aria-label="Cheltuieli pe zile">' + cells + '</div></section>';
  }

  function pasRow(x) {
    const p = x._p;
    return '<div class="list-row"><span class="badge" style="background:rgba(111,207,151,.14);color:var(--green)">' + ic('plus', 18) + '</span><span class="grow"><span class="t">' + esc(p.title) + '</span><span class="s">' + esc(p.sub) + ', ' + timeOf(x.date) + '</span></span>' +
      '<span class="v green m">+' + (p.q ? qty(+p.amount.toFixed(8)) : fmt(p.amount, 2)) + '<span class="tiny muted">' + esc(p.unit) + '</span></span></div>';
  }
  /* ================= PAGINĂ: Istoric ================= */

  function updateLivePreview() {
    const current = document.getElementById('livePreview');
    if (!current) return;
    const template = document.createElement('template'); template.innerHTML = sheetHTML();
    const next = template.content.querySelector('#livePreview');
    if (next) current.innerHTML = next.innerHTML;
    const c2 = document.getElementById('livePreview2'), n2 = template.content.querySelector('#livePreview2');
    if (c2 && n2) c2.innerHTML = n2.innerHTML;
  }
  function legacyEarnReview() {
    const rows = S.crypto.filter((e) => FC.rewardNeedsReview(e));
    if (!rows.length) return '<span class="small muted">Nu există diferențe Earn vechi neclasificate.</span>';
    return '<h3>Verifică diferențele Earn din versiunea veche</h3><p class="small muted">Aceste diferențe nu sunt incluse ca venit până le verifici. Cantitățile rămân neschimbate. Nu putem deduce din backup dacă ai primit recompense sau ai corectat un sold.</p>' + rows.map((e) =>
      '<div class="card col"><b>' + esc(e.coin) + ' · ' + qty(e.qty) + '</b><span class="small">' + esc(e.date) + ' · ' + esc(e.note || '') + '</span><button class="btn" data-a="classifyReward" data-id="' + esc(e.id) + '" data-kind="correction">A fost corectură / mutare</button>' + (e.qty >= 0 ? '<button class="btn" data-a="classifyReward" data-id="' + esc(e.id) + '" data-kind="reward">A fost recompensă reală</button>' : '') + '</div>').join('');
  }
  function cryptoHistoryPage() {
    const query = UI.histQ.trim().toLowerCase();
    const events = FC.cryptoHistory(S).filter((e) => !query || [FC.cryptoEventLabel(e), e.coin, e.date, e.note].join(' ').toLowerCase().includes(query));
    return '<main class="screen"><div class="row between"><button class="link row" data-a="page" data-p="" style="gap:2px">' + ic('back', 18, 2) + 'Înapoi</button>' + '<button class="icon-btn" data-a="page" data-p="settings" aria-label="Setări">' + ic('gear', 20) + '</button>' + '</div><h1>Istoric crypto și Earn</h1><p class="small muted">Operațiuni salvate, inclusiv corecturi. Pentru backupurile vechi afișăm doar informațiile existente, fără a inventa intrări sau retrageri.</p><label class="field">Caută moneda, operațiunea sau data<input id="q" class="input" type="search" data-bind="histQ" data-live="1" value="' + esc(UI.histQ) + '"></label>' +
      (events.length ? events.map((e) => '<section class="card col"><b>' + esc(FC.cryptoEventLabel(e)) + (e.kind === 'convert' ? '' : ' · ' + esc(e.coin || 'USD / lei')) + '</b><span class="small muted">' + esc(e.date || '') + '</span>' +
        (e.kind === 'convert' ? kv('Ai dat', qty(e.fromQty) + ' ' + esc(e.from)) + kv('Ai primit', qty(e.qty) + ' ' + esc(e.coin)) + kv('Valoare', usd(e.usd)) + kv('Comision', '0') :
        (e.qty != null ? kv('Cantitate', qty(e.qty)) : '') + (e.usd != null ? kv('Sumă $', usd(e.usd)) : '')) + (e.lei != null ? kv('Lei', lei(e.lei, 2)) : '') +
        (e.costUsd != null ? kv('Cost total corectat', usd(e.costUsd)) : '') + (e.feeUsd != null ? kv('Comision', usd(e.feeUsd)) : '') +
        (e.before ? kv('În Earn înainte', qty(e.before.qty)) : '') + (e.after ? kv('APR', fmt(e.after.apr * 100, 2) + '% · ' + esc(e.after.type)) : '') +
        (e.note ? '<span class="small">' + esc(e.note) + '</span>' : '') + (e.edited ? '<span class="tiny muted">Modificată ' + esc(e.edited.slice(0, 10).split('-').reverse().join('.')) + '</span>' : '') +
        (['trade', 'deposit', 'withdraw', 'convert'].indexOf(e.kind) >= 0 ? '<div class="grid2"><button class="btn" data-a="cxEdit" data-id="' + esc(e.id) + '">Modifică</button><button class="btn danger" data-a="cxDel" data-id="' + esc(e.id) + '">' + ic('trash', 16) + 'Șterge</button></div>' : '') +
        (e.kind === 'reward' && e.earnId ? '<button class="btn" data-a="classifyReward" data-id="' + esc(e.id) + '" data-kind="correction">Clasifică drept corectură</button>' + (e.qty >= 0 ? '<button class="btn" data-a="classifyReward" data-id="' + esc(e.id) + '" data-kind="reward">Clasifică drept recompensă</button>' : '') : '') + '</section>').join('') : '<p class="muted">Nicio operațiune pentru această căutare.</p>') + '</main>';
  }
  const COIN_CATALOG = [['BTC','Bitcoin'],['ETH','Ethereum'],['BNB','BNB'],['SOL','Solana'],['XRP','XRP'],['ADA','Cardano'],['DOGE','Dogecoin'],['DOT','Polkadot'],['LINK','Chainlink'],['AVAX','Avalanche'],['LTC','Litecoin'],['BCH','Bitcoin Cash'],['TRX','TRON'],['USDT','Tether'],['USDC','USD Coin'],['TON','Toncoin'],['SUI','Sui'],['NEAR','NEAR Protocol'],['UNI','Uniswap'],['ATOM','Cosmos'],['POL','Polygon'],['APT','Aptos'],['ARB','Arbitrum'],['OP','Optimism'],['SHIB','Shiba Inu'],['PEPE','Pepe']];
  let coinCatalogLoaded = false;
  async function loadCoinCatalog() {
    if (coinCatalogLoaded) return; coinCatalogLoaded = true;
    try {
      const data = await fetchJSON('https://data-api.binance.vision/api/v3/exchangeInfo?permissions=SPOT', 10000);
      const known = new Set(COIN_CATALOG.map((c) => c[0]));
      data.symbols.filter((x) => x.status === 'TRADING' && x.quoteAsset === 'USDT').forEach((x) => { if (!known.has(x.baseAsset)) { known.add(x.baseAsset); COIN_CATALOG.push([x.baseAsset, x.baseAsset + ' · Binance Spot']); } });
      const el = document.activeElement; if (el && el.dataset.coinSearch) showCoinSuggestions(el);
    } catch (_) { coinCatalogLoaded = false; }
  }
  function setupCoinSuggestions() {
    document.querySelectorAll('input[name="coin"], input[name="nc"]').forEach((el) => {
      el.removeAttribute('list'); el.dataset.coinSearch = '1'; el.setAttribute('autocomplete', 'off');
      if (!el.nextElementSibling || !el.nextElementSibling.classList.contains('coin-suggestions')) {
        const box = document.createElement('div'); box.className = 'coin-suggestions col'; el.after(box);
      }
    });
  }
  function showCoinSuggestions(el) {
    const q = el.value.trim().toLowerCase(), box = el.nextElementSibling;
    if (!box || !box.classList.contains('coin-suggestions')) return;
    box.replaceChildren(); if (q.length < 3) return;
    const matches = COIN_CATALOG.filter((c) => c[0].toLowerCase().includes(q) || c[1].toLowerCase().includes(q)).slice(0, 8);
    matches.forEach((c) => {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'btn'; b.textContent = c[0] + ' — ' + c[1];
      b.addEventListener('click', () => { el.value = c[0]; if (el.dataset.live) UI.form[el.dataset.live] = c[0]; box.replaceChildren(); el.focus({preventScroll:true}); }); box.appendChild(b);
    });
    if (!matches.length) { const t = document.createElement('span'); t.className = 'small muted'; t.textContent = 'Nicio potrivire în catalog. Verifică simbolul pe exchange înainte de salvare.'; box.appendChild(t); }
  }

  function historyPage() {
    const q = UI.histQ.trim().toLowerCase();
    const F = UI.histF, C = UI.histCat;
    let list = S.tx.filter((t) => {
      if (F === 'pas' && !(t.kind === 'income' && FC.isPassiveType(S, t.sub))) return false;
      if (F === 'exp' && !FC.isExpense(t)) return false;
      if (F === 'inc' && t.kind !== 'income') return false;
      if (F === 'tr' && t.kind !== 'transfer') return false;
      if (F === 'inv' && t.kind !== 'invest' && t.kind !== 'divest') return false;
      if (C && t.cat !== C) return false;
      if (q) { const v = txVisual(t); if ((v.title + ' ' + v.sub + ' ' + (t.cat || '') + ' ' + t.amount).toLowerCase().indexOf(q) < 0) return false; }
      return true;
    });
    // venit pasiv: dobânzile primite și recompensele Earn (rămân în cont / în exchange, nu intră în fonduri)
    if ((F === 'all' || F === 'pas') && !C) {
      const pas = [];
      (S.deposits || []).forEach((d) => { if (d.status === 'closed' && d.interest) pas.push({ date: d.closedAt + 'T10:00', _p: { title: 'Dobândă ' + d.name, sub: d.action === 'renew' ? 'depozit prelungit' : 'la scadență', amount: d.interest, unit: ' lei' } }); });
      S.savings.forEach((e) => { if (e.kind === 'interest') pas.push({ date: e.date, _p: { title: 'Dobândă ' + S.settings.savings.name, sub: (e.est ? 'estimată, ' : '') + 'rămâne în cont', amount: e.amount, unit: ' lei' } }); });
      S.crypto.forEach((e) => { if (e.kind === 'reward' && !e.archived && !FC.rewardNeedsReview(e) && e.incomeClass !== 'correction') pas.push({ date: e.date, _p: { title: 'Recompensă ' + e.coin, sub: e.note || 'Earn', amount: e.qty, unit: ' ' + e.coin, q: true } }); });
      pas.forEach((x) => { if (!q || (x._p.title + ' ' + x._p.sub).toLowerCase().indexOf(q) >= 0) list.push(x); });
    }
    if (F === 'pas') list = list.filter((x) => x._p || (x.kind === 'income' && FC.isPassiveType(S, x.sub)));
    list.sort(FC.byDate); list.reverse();
    const groups = [];
    list.slice(0, 400).forEach((t) => { const d = FC.dayOf(t.date); let g = groups[groups.length - 1]; if (!g || g.d !== d) { g = { d, items: [], sum: 0 }; groups.push(g); } g.items.push(t); if (FC.isExpense(t)) g.sum += t.amount; });
    const total = list.filter(FC.isExpense).reduce((s, t) => s + t.amount, 0);
    return '<main class="screen"><header class="col" style="gap:4px"><div class="row between"><button class="link row" data-a="page" data-p="" style="gap:2px">' + ic('back', 18, 2) + 'Înapoi</button>' + '<button class="icon-btn" data-a="page" data-p="settings" aria-label="Setări">' + ic('gear', 20) + '</button>' + '</div><h1>Istoric</h1></header>' +
      '<div class="field"><label for="q">Caută</label><input id="q" class="input" type="search" placeholder="Lidl, salariu' + (S.settings.profile.pet ? ', ' + esc(S.settings.profile.pet) : '') + '" value="' + esc(UI.histQ) + '" data-bind="histQ" data-live="1"></div>' +
      '<div class="chips" role="group" aria-label="Filtre">' + [['all', 'Toate'], ['exp', 'Cheltuieli'], ['inc', 'Venituri'], ['pas', 'Venit pasiv'], ['tr', 'Mutări'], ['inv', 'Investiții']].map((x) => '<button class="chip ' + (F === x[0] ? 'on' : '') + '" data-a="histF" data-v="' + x[0] + '">' + x[1] + '</button>').join('') + '</div>' +
      '<div class="chips">' + S.settings.categories.map((c) => '<button class="chip ' + (C === c ? 'on' : '') + '" data-a="histCat" data-v="' + esc(c) + '">' + esc(c) + '</button>').join('') + '</div>' +
      ((q || C || F !== 'all') && total ? '<div class="card row between" style="padding:12px 16px"><span class="small soft">Cheltuit în total' + (C ? ' pe ' + esc(C) : '') + '</span><span class="m" style="font-weight:600">' + lei(total, 2) + '</span></div>' : '') +
      (groups.length ? groups.map((g) => '<section class="col" style="gap:8px"><div class="row between small muted" style="padding:0 4px"><span class="soft" style="font-weight:600">' + dayLabel(g.d) + '</span>' + (g.sum ? '<span class="m">−' + fmt(g.sum, 2) + '</span>' : '') + '</div><div class="card tight">' + g.items.map((t) => (t._p ? pasRow(t) : txRow(t, false))).join('') + '</div></section>').join('')
        : '<div class="card empty">Nicio tranzacție pentru filtrele alese.</div>') + '</main>';
  }

  /* ================= PAGINĂ: Început (prima pornire) ================= */
  function setupPage() {
    const P = S.settings.profile;
    return '<main class="screen" style="padding-bottom:calc(var(--safe-bot) + 40px)">' +
      '<section class="hero" style="gap:8px"><svg class="dial" aria-hidden="true" width="260" height="260" viewBox="0 0 260 260"><circle cx="130" cy="130" r="124" fill="none" stroke="rgba(255,255,255,.10)"/><circle cx="130" cy="130" r="110" fill="none" stroke="rgba(255,255,255,.18)" stroke-width="6" stroke-dasharray="1.5 9"/></svg>' +
      '<span class="disp" style="font-size:30px;font-weight:600;line-height:1.1">Bun venit în Fonduri</span><span style="color:rgba(248,247,244,.82);line-height:1.5">Patru întrebări și ești gata. Le poți schimba oricând din Setări → Profil.</span></section>' +
      '<form class="col" data-form="setup" style="gap:14px">' +
      field('Cum te cheamă?', 'name', S.settings.name, 'autocomplete="given-name" required') +
      field('Ai un animal de companie? Cum îl cheamă?', 'pet', P.pet, 'placeholder="opțional, devine categorie de cheltuieli"') +
      '<div class="field"><label for="f_bank">La ce bancă ai contul de economii?</label><input id="f_bank" class="input" name="bank" list="banks" value="' + esc(P.bank) + '" placeholder="BT, ING, BCR"><datalist id="banks">' + BANKS.map((b) => '<option value="' + b + '">').join('') + '</datalist></div>' +
      '<div class="field"><label for="f_ex">Ce exchange folosești pentru crypto?</label><input id="f_ex" class="input" name="exchange" list="exchs" value="' + esc(P.exchange) + '"><datalist id="exchs">' + EXCHS.map((b) => '<option value="' + b + '">').join('') + '</datalist></div>' +
      '<button class="btn primary block" type="submit" style="min-height:56px;font-size:16px">Începe</button></form>' +
      '<div class="card col" style="gap:10px"><span style="font-weight:600">Ai deja un backup?</span><span class="small muted" style="line-height:1.5">Importă-l și aplicația își ia singură numele, procentele și toate datele.</span>' +
      '<button class="btn block" data-a="importPick">' + ic('upload', 18, 2) + 'Importă un fișier</button></div></main>';
  }

  /* ================= PAGINĂ: Setări ================= */
  /* Setările deschise dintr-un ecran arată întâi ce ține de ecranul acela, apoi restul. */
  const SET_CTX = {
    home: { name: 'Acasă', ids: ['home', 'pay', 'funds', 'priv', 'look', 'sc'] },
    funds: { name: 'Fonduri', ids: ['funds', 'inc', 'cash', 'rec', 'cat'] },
    report: { name: 'Raport', ids: ['cur', 'crypto', 'sav'] },
    crypto: { name: 'Crypto', ids: ['crypto', 'cur'] },
    earn: { name: 'Earn', ids: ['crypto', 'cur'] },
    savings: { name: 'Economii', ids: ['sav', 'cur'] },
    stats: { name: 'Statistici', ids: ['cat', 'month', 'inc'] },
    history: { name: 'Istoric', ids: ['cat', 'pay', 'funds', 'rec'] },
    cryptoHistory: { name: 'Istoric crypto', ids: ['crypto', 'cur'] }
  };
  function setContext() {
    if (UI.page === 'history' || UI.page === 'cryptoHistory') return UI.page;
    if (UI.tab === 'invest') return UI.invSeg || 'report';
    return UI.tab || 'home';
  }
  function settingsPage() {
    const s = S.settings;
    const pct = (v) => Math.round((v || 0) * 1000) / 10;
    const allF = s.funds, act = FUNDS();
    const opt = (list, sel) => list.map((x) => '<option ' + (x === sel ? 'selected' : '') + '>' + esc(x) + '</option>').join('');
    const grp = (id, title, sub, body) => '<details class="card set" data-set="' + id + '"' + (UI.openSet[id] ? ' open' : '') + '><summary><span class="col" style="gap:2px"><span class="disp" style="font-size:17px;font-weight:600">' + title + '</span>' + (sub ? '<span class="small muted">' + sub + '</span>' : '') + '</span>' + ic('right', 18, 2) + '</summary><div class="col" style="gap:12px;padding-top:14px">' + body + '</div></details>';
    const lbl = (text, inner) => '<label class="col" style="gap:6px"><span class="small muted">' + text + '</span>' + inner + '</label>';
    const H = s.home;
    const ef = UI.editFund && allF.find((f) => f.name === UI.editFund);

    const fundsBody = allF.map((f) => '<button class="list-row" data-a="editFund" data-f="' + esc(f.name) + '" style="padding:6px 0;min-height:52px' + (f.archived ? ';opacity:.5' : '') + '">' + fundBadge(f.name) +
        '<span class="grow"><span class="t">' + esc(f.name) + '</span><span class="s">' + (f.archived ? 'arhivat' : 'sold ' + fmt(FC.balances(S)[f.name] || 0, 2) + ' lei') + '</span></span>' + ic('right', 18, 2) + '</button>' +
        (ef && ef.name === f.name ? fundEditor(f) : '')).join('') +
      '<button class="btn block" data-a="sheet" data-s="fundFix">Corectez soldurile</button>' +
      '<form class="row" data-form="fundAdd" style="gap:8px"><input class="input" name="n" placeholder="Fond nou, de ex. Vacanță" aria-label="Nume fond nou"><button class="btn primary" type="submit">Adaugă</button></form>' +
      lbl('Fondul din care pleacă cheltuielile obișnuite', '<select class="input" data-a2="role" data-k="expenseFund">' + opt(act, s.expenseFund) + '</select>') +
      lbl('Fondul pentru depunerile în ' + esc(EXCH()), '<select class="input" data-a2="role" data-k="cryptoFund">' + opt(act, s.binance.cryptoFund) + '</select>') +
      lbl('Fondul pentru contul de economii', '<select class="input" data-a2="role" data-k="savingsFund">' + opt(act, s.savings.fund) + '</select>');

    const incBody = INC().map((t) => {
      const sum = act.reduce((x, f) => x + (s.splits[t][f] || 0), 0);
      return '<div class="col" style="gap:8px;padding-bottom:6px;border-bottom:1px solid var(--line)"><div class="row" style="gap:8px"><input class="input" style="flex:1" value="' + esc(t) + '" data-a2="incName" data-t="' + esc(t) + '" aria-label="Nume venit">' +
        '<span class="small ' + (Math.abs(sum - 1) < 0.001 ? 'green' : 'red') + '" style="min-width:52px;text-align:right">' + pct(sum) + '%</span><button class="icon-btn" data-a="incDel" data-t="' + esc(t) + '" aria-label="Șterge ' + esc(t) + '">' + ic('trash', 16) + '</button></div><div class="grid3">' +
        act.map((f) => '<label class="col" style="gap:4px"><span class="tiny muted">' + esc(f) + '</span><input class="input" style="height:42px;font-size:15px" inputmode="decimal" value="' + pct(s.splits[t][f]) + '" data-a2="split" data-t="' + esc(t) + '" data-f="' + esc(f) + '"></label>').join('') + '</div></div>';
    }).join('') +
      '<form class="row" data-form="incAdd" style="gap:8px"><input class="input" name="n" placeholder="Venit nou, de ex. DSL" aria-label="Tip de venit nou"><button class="btn primary" type="submit">Adaugă</button></form>' +
      lbl('Cât merge întâi într-un fond pe minus, din fiecare venit (%)', '<input class="input" inputmode="decimal" value="' + pct(s.negPriority) + '" data-a2="negPriority">');

    const catBody = s.categories.map((c) => '<div class="row" style="gap:8px"><input class="input" style="flex:1" value="' + esc(c) + '" data-a2="catName" data-c="' + esc(c) + '" aria-label="Categorie"><button class="icon-btn" data-a="catDel" data-c="' + esc(c) + '" aria-label="Șterge ' + esc(c) + '">' + ic('trash', 16) + '</button></div>').join('') +
      '<form class="row" data-form="catAdd" style="gap:8px"><input class="input" name="c" placeholder="Categorie nouă" aria-label="Categorie nouă"><button class="btn primary" type="submit">Adaugă</button></form>';

    const cashBody = '<span class="small soft" style="line-height:1.5">Cash-ul se împarte singur pe fonduri, în ordinea asta. Când un fond nu mai are bani, trece la următorul.</span>' +
      s.cashOrder.filter((f) => act.indexOf(f) >= 0).map((f, i, arr) => '<div class="row between"><span>' + (i + 1) + '. ' + esc(f) + '</span><div class="row" style="gap:6px"><button class="icon-btn" data-a="cashOrd" data-f="' + esc(f) + '" data-d="-1" aria-label="Mută mai sus" ' + (i === 0 ? 'disabled' : '') + '>↑</button><button class="icon-btn" data-a="cashOrd" data-f="' + esc(f) + '" data-d="1" aria-label="Mută mai jos" ' + (i === arr.length - 1 ? 'disabled' : '') + '>↓</button><button class="icon-btn" data-a="cashOrdDel" data-f="' + esc(f) + '" aria-label="Scoate din listă">' + ic('close', 16) + '</button></div></div>').join('') +
      (act.filter((f) => s.cashOrder.indexOf(f) < 0 && f !== s.expenseFund).length ? lbl('Adaugă în listă', '<select class="input" data-a2="cashOrdAdd"><option value="">alege un fond</option>' + opt(act.filter((f) => s.cashOrder.indexOf(f) < 0 && f !== s.expenseFund), '') + '</select>') : '') +
      lbl('Curs euro (lei pentru 1 €)', '<input class="input" inputmode="decimal" value="' + s.eurRate + '" data-a2="eurRate">') +
      lbl('Câștigul la schimbul de euro intră la venitul', '<select class="input" data-a2="eurGain">' + opt(INC(), s.eurGainType) + '</select>') +
      '<h3>Bancnote</h3>' + s.denoms.map((d) => '<div class="row between"><span>' + esc(d.label) + ' <span class="small muted">(' + fmt(d.value) + ' ' + (d.cur === 'EUR' ? '€' : 'lei') + ')</span></span><button class="icon-btn" data-a="denomDel" data-id="' + esc(d.id) + '" aria-label="Șterge ' + esc(d.label) + '">' + ic('trash', 16) + '</button></div>').join('') +
      '<form class="col" data-form="denomAdd" style="gap:8px"><div class="grid3"><input class="input" name="label" placeholder="Nume, ex. 100 lei" aria-label="Nume bancnotă"><input class="input" name="value" inputmode="decimal" placeholder="Valoare" aria-label="Valoare"><select class="input" name="cur" aria-label="Monedă"><option value="RON">lei</option><option value="EUR">€</option></select></div><button class="btn" type="submit">Adaugă bancnotă</button></form>';

    const cryptoBody = '<label class="switch"><span>Prețuri în timp real</span><input type="checkbox" ' + (s.live.enabled ? 'checked' : '') + ' data-a2="live"></label>' +
      lbl('Fee depunere cu card / Apple Pay (%)', '<input class="input" inputmode="decimal" value="' + pct(s.binance.cardFee) + '" data-a2="bin" data-k="cardFee">') +
      lbl('Fee tranzacționare Spot (%)', '<input class="input" inputmode="decimal" value="' + pct(s.binance.tradeFee) + '" data-a2="bin" data-k="tradeFee">') +
      lbl('Reducere când plătești fee-ul cu BNB (%)', '<input class="input" inputmode="decimal" value="' + pct(s.binance.bnbDiscount) + '" data-a2="bin" data-k="bnbDiscount">') +
      '<label class="switch"><span>Plătesc fee-ul cu BNB</span><input type="checkbox" ' + (s.binance.payFeeInBnb ? 'checked' : '') + ' data-a2="binBnb"></label>' +
      '<button class="btn block" data-a="sheet" data-s="cryptoFix">Corectez monedele și banii băgați</button>' + legacyEarnReview();

    const curOpts = (sel, none) => (none ? '<option value=""' + (!sel ? ' selected' : '') + '>Fără</option>' : '') + Object.keys(CURRENCIES).map((c) => '<option value="' + c + '"' + (c === sel ? ' selected' : '') + '>' + CURRENCIES[c].n + '</option>').join('');
    const zoneRow = (z, title, hint) => {
      const own = ((s.currency || {}).zones || {})[z] || {}, inh = !CURRENCIES[own.main];
      return '<div class="col" style="gap:6px;background:var(--bg);border-radius:16px;padding:10px 12px"><span style="font-weight:600">' + title + '</span><span class="tiny muted">' + hint + '</span>' +
        '<div class="grid2">' + lbl('Principală', '<select class="input" data-a2="curMain" data-z="' + z + '">' + (z !== 'all' ? '<option value=""' + (inh ? ' selected' : '') + '>Ca la total</option>' : '') + Object.keys(CURRENCIES).map((c) => '<option value="' + c + '"' + (!inh && c === own.main || z === 'all' && c === inZone('all', curMain) ? ' selected' : '') + '>' + CURRENCIES[c].n + '</option>').join('') + '</select>') +
        (z === 'all' || !inh ? lbl('Secundară', '<select class="input" data-a2="curSub" data-z="' + z + '">' + curOpts(inZone(z, curSub), true) + '</select>') : '<span></span>') + '</div></div>';
    };
    const curBody = '<span class="small soft" style="line-height:1.5">Cum vezi sumele din Investiții. Principala apare mare, secundara mai mică dedesubt. Totul se convertește la cursul BCE de azi. Crypto și Economiile pot avea valuta lor.</span>' +
      zoneRow('all', 'Total și Raport', 'Capul paginii Investiții, graficul și venitul pasiv') +
      zoneRow('crypto', 'Crypto și Earn', 'Cardul crypto, monedele, Earn și blocul Crypto din Raport') +
      zoneRow('savings', esc(s.savings.name), 'Pagina Economii și blocul ei din Raport') +
      '<span class="tiny muted m">Exemplu: 1.000 lei = ' + inCur(1000, 'USD', 2) + ' = ' + inCur(1000, 'EUR', 2) + '</span>';

    const savBody = lbl('Nume cont', '<input class="input" value="' + esc(s.savings.name) + '" data-a2="sav" data-k="name">') +
      '<div class="grid2">' + lbl('Dobândă pe an (%)', '<input class="input" inputmode="decimal" value="' + pct(s.savings.apr) + '" data-a2="sav" data-k="apr">') + lbl('Impozit (%)', '<input class="input" inputmode="decimal" value="' + pct(s.savings.tax) + '" data-a2="sav" data-k="tax">') + '</div>' +
      lbl('Ziua din lună în care primești dobânda', '<input class="input" inputmode="numeric" value="' + (s.savings.payDay || 1) + '" data-a2="payDay">') +
      '<button class="btn block" data-a="sheet" data-s="savSetup">Configurez contul (sold, dată, dobândă primită)</button>' +
      '<span class="small muted" style="line-height:1.5">Dobânda e anuală, dar banca o plătește lunar, calculată pe soldul din fiecare zi, cu impozitul deja reținut. Aplicația o adaugă singură, ca estimare, în ziua plății.</span>';

    const recBody = (S.recurring.length ? S.recurring.map((r) => '<button class="list-row" data-a="sheet" data-s="recEdit" data-id="' + r.id + '" style="padding:6px 0"><span class="badge" style="background:rgba(255,105,97,.15);color:var(--red)">' + ic('repeat', 18) + '</span><span class="grow"><span class="t">' + esc(r.note || r.cat) + '</span><span class="s">în fiecare lună pe ' + r.day + (r.active ? '' : ', oprită') + '</span></span><span class="v m">' + fmt(r.amount, 2) + '</span></button>').join('') : '<span class="small muted">Nicio plată recurentă.</span>') +
      '<button class="btn block" data-a="sheet" data-s="recEdit">' + ic('plus', 18, 2) + 'Adaugă plată recurentă</button>';

    const scBody = S.shortcuts.length ? S.shortcuts.map((x) => '<div class="row" style="gap:8px"><input class="input" style="flex:1" value="' + esc(x.label) + '" data-a2="scName" data-id="' + x.id + '" aria-label="Nume scurtătură"><button class="icon-btn" data-a="scDel" data-id="' + x.id + '" aria-label="Șterge scurtătura">' + ic('trash', 16) + '</button></div>').join('')
      : '<span class="small muted" style="line-height:1.5">Le creezi din ecranul de adăugare, cu „Salvează ca scurtătură”.</span>';

    const P = s.profile;
    const profBody = lbl('Numele tău', '<input class="input" value="' + esc(s.name) + '" data-a2="name" autocomplete="given-name">') +
      lbl('Animalul de companie (devine categorie de cheltuieli)', '<input class="input" value="' + esc(P.pet) + '" data-a2="pet" placeholder="opțional">') +
      lbl('Banca (contul de economii, SMS-urile de la depuneri)', '<input class="input" value="' + esc(P.bank) + '" data-a2="bank" list="banks" placeholder="BT, ING, BCR"><datalist id="banks">' + BANKS.map((b) => '<option value="' + b + '">').join('') + '</datalist>') +
      lbl('Exchange-ul pentru crypto', '<input class="input" value="' + esc(P.exchange) + '" data-a2="exchange" list="exchs"><datalist id="exchs">' + EXCHS.map((b) => '<option value="' + b + '">').join('') + '</datalist>') +
      '<span class="small muted" style="line-height:1.5">Prețurile live vin mereu din datele publice Binance, oricare ar fi exchange-ul tău; diferențele de preț între exchange-uri sunt de obicei foarte mici.</span>';
    const avail = FC.availableFunds(S);
    const homeBody = '<h3>Ce înseamnă „bani disponibili”</h3><span class="small soft" style="line-height:1.5">Fondurile bifate se adună în suma mare de pe Acasă. Debifează ce nu vrei să vezi ca bani de folosit (de exemplu Rezervă).</span>' +
      act.map((f) => '<label class="switch"><span class="row" style="gap:8px"><span class="dot" style="width:10px;height:10px;border-radius:4px;background:' + fcol(f) + '"></span>' + esc(f) + '</span><input type="checkbox" ' + (avail.indexOf(f) >= 0 ? 'checked' : '') + ' data-a2="avail" data-f="' + esc(f) + '"></label>').join('') +
      '<h3>Secțiuni</h3>' +
      [['hero', 'Bani disponibili și grafic'], ['negWarn', 'Avertisment fond pe minus'], ['mini', 'În bancă, cash, de cheltuit'], ['month', 'Luna curentă'], ['compare', 'Comparație cu luna trecută'], ['goal', 'Obiectivul cel mai aproape'], ['funds', 'Fondurile'], ['recent', 'Tranzacții recente']]
        .map((x) => '<label class="switch"><span>' + x[1] + '</span><input type="checkbox" ' + (H[x[0]] ? 'checked' : '') + ' data-a2="home" data-k="' + x[0] + '"></label>').join('') +
      lbl('Câte tranzacții recente', '<input class="input" inputmode="numeric" value="' + (H.recentCount || 6) + '" data-a2="recentCount">') +
      lbl('Graficul pornește pe', '<select class="input" data-a2="homeRange">' + [[30, '1 lună'], [90, '3 luni'], [365, '1 an']].map((r) => '<option value="' + r[0] + '" ' + (+s.homeRange === r[0] ? 'selected' : '') + '>' + r[1] + '</option>').join('') + '</select>');

    const th = s.theme || {};
    const swatch = (key, t) => '<button class="col" data-a="theme" data-k="accent" data-v="' + key + '" aria-pressed="' + (th.accent === key) + '" style="background:none;border:0;padding:0;color:inherit;align-items:center;gap:6px"><span style="width:44px;height:44px;border-radius:15px;background:linear-gradient(135deg,' + t.violet + ',' + t.act + ');' + (th.accent === key ? 'outline:2px solid var(--txt);outline-offset:3px' : '') + '"></span><span class="tiny ' + (th.accent === key ? '' : 'muted') + '">' + t.name + '</span></button>';
    const lookBody = '<span class="small muted">Culoarea principală</span><div class="grid3" style="row-gap:14px">' + Object.keys(THEMES).map((k) => swatch(k, THEMES[k])).join('') + '</div>' +
      '<span class="small muted">Fundal</span><div class="seg" style="grid-template-columns:repeat(3,1fr)">' + Object.keys(BGS).map((k) => '<button class="' + (th.bg === k ? 'on' : '') + '" data-a="theme" data-k="bg" data-v="' + k + '">' + BGS[k].name + '</button>').join('') + '</div>' +
      '<span class="small muted">Mărimea textului</span><div class="seg" style="grid-template-columns:repeat(3,1fr)">' + Object.keys(SIZES).map((k) => '<button class="' + (th.size === k ? 'on' : '') + '" data-a="theme" data-k="size" data-v="' + k + '">' + SIZES[k][0] + '</button>').join('') + '</div>' +
      lbl('Ecranul cu care pornește aplicația', '<select class="input" data-a2="startTab">' + [['home', 'Acasă'], ['funds', 'Fonduri'], ['invest', 'Investiții'], ['stats', 'Statistici']].map((x) => '<option value="' + x[0] + '" ' + (s.startTab === x[0] ? 'selected' : '') + '>' + x[1] + '</option>').join('') + '</select>');

    const monthBody = '<span class="small soft" style="line-height:1.5">Dacă salariul vine pe 20, pune 20: „octombrie” va fi 20 octombrie – 19 noiembrie, la statistici, pe Acasă și la Fonduri.</span>' +
      lbl('Luna mea începe în ziua', '<input class="input" inputmode="numeric" value="' + (s.monthStart || 1) + '" data-a2="monthStart">');

    const privBody = '<label class="switch"><span>Deblocare cu Face ID</span><input type="checkbox" ' + (s.lock.enabled ? 'checked' : '') + ' data-a2="lock"></label>' +
      lbl('Cere Face ID din nou după (minute în fundal)', '<input class="input" inputmode="numeric" value="' + s.lockAfterMin + '" data-a2="lockAfterMin">') +
      '<label class="switch"><span>Ascunde sumele (mod discret)</span><input type="checkbox" ' + (s.discreet ? 'checked' : '') + ' data-a2="discreet"></label>';

    const dataBody = '<span class="small soft" style="line-height:1.5">Datele stau doar pe telefonul ăsta. Exportă-le din când în când în Drive.</span>' +
      lbl('Amintește-mi de export după (zile)', '<input class="input" inputmode="numeric" value="' + s.exportRemindDays + '" data-a2="exportRemindDays">') +
      '<button class="btn primary block" data-a="sheet" data-s="export">' + ic('down', 18, 2) + 'Exportă</button>' +
      '<button class="btn block" data-a="importPick">' + ic('upload', 18, 2) + 'Importă un fișier</button>' +
      '<button class="btn danger block" data-a="wipe">Șterge toate datele</button>';

    const PY = s.pay;
    const payBody = '<span class="small soft" style="line-height:1.5">Plățile cu Apple Pay vin prin oraș. Pe cardul principal, comercianții cu regulă intră direct. Restul (alt card, comerciant nou, altă monedă) așteaptă pe Acasă, la De aprobat.</span>' +
      lbl('Cardul principal (numele din Wallet)', '<input class="input" value="' + esc(PY.mainCard) + '" data-a2="payMain" placeholder="ex. Visa 1234" autocomplete="off">') +
      (PY.cards.length ? '<div class="row" style="gap:6px;flex-wrap:wrap">' + PY.cards.map((c) => '<button class="chip ' + (FC.payNorm(c) === FC.payNorm(PY.mainCard) ? 'on' : '') + '" data-a="payMainSet" data-v="' + esc(c) + '">' + ic('card', 14) + esc(c) + '</button>').join('') + '</div><span class="tiny muted">Cardurile văzute până acum. Atinge unul ca să-l faci principal.</span>' : '<span class="tiny muted">Cardurile apar aici după prima plată primită.</span>') +
      lbl('Atenționare pe Acasă după (zile)', '<input class="input" inputmode="numeric" value="' + PY.warnDays + '" data-a2="payWarn">') +
      '<h3>Reguli (' + PY.rules.length + ')</h3>' +
      PY.rules.slice().sort((a, b) => a.m.localeCompare(b.m)).map((r) => '<button class="list-row" data-a="sheet" data-s="payRule" data-id="' + esc(r.id) + '" style="padding:6px 0"><span class="grow"><span class="t">' + esc(r.m) + '</span><span class="s">' + esc(r.cat) + ', ' + esc(r.fund || EXP()) + (r.auto ? '' : ', cu aprobare') + '</span></span>' + ic('right', 16) + '</button>').join('') +
      '<button class="btn block" data-a="sheet" data-s="payRule">' + ic('plus', 18, 2) + 'Adaugă regulă</button>' +
      '<button class="btn block" data-a="payTest">Trimite o plată de test în De aprobat</button>';
    const ctx = SET_CTX[UI.setCtx] || null;
    const all = [
      grp('prof', 'Profil', [s.name, P.pet, P.bank, P.exchange].filter(Boolean).map(esc).join(', ') || 'nume, animal, bancă, exchange', profBody),
      grp('funds', 'Fonduri', act.length + ' active', fundsBody),
      grp('inc', 'Venituri și împărțire', INC().join(', '), incBody),
      grp('cat', 'Categorii', s.categories.length + ' categorii', catBody),
      grp('cash', 'Pușculița', 'ordinea fondurilor, bancnote, curs euro', cashBody),
      grp('cur', 'Valute în Investiții', ['all', 'crypto', 'savings'].map((z) => inZone(z, () => CURRENCIES[curMain()].s + (curSub() ? ' / ' + CURRENCIES[curSub()].s : ''))).join(' · ').replace(/^(.*) · (.*) · (.*)$/, 'Total $1, crypto $2, economii $3'), curBody),
      grp('crypto', 'Crypto și ' + esc(EXCH()), 'prețuri live, fee-uri', cryptoBody),
      grp('sav', 'Economii', esc(s.savings.name), savBody),
      grp('rec', 'Plăți recurente', S.recurring.length + ' plăți', recBody),
      grp('pay', 'Plăți automate', (s.pay.mainCard ? esc(s.pay.mainCard) + ', ' : 'card principal nesetat, ') + s.pay.rules.length + ' reguli', payBody),
      grp('sc', 'Scurtături', S.shortcuts.length + ' salvate', scBody),
      grp('home', 'Ecranul Acasă', 'bani disponibili, secțiuni', homeBody),
      grp('look', 'Aspect', (THEMES[th.accent] || THEMES.mov).name + ', ' + (BGS[th.bg] || BGS.denim).name + ', text ' + (SIZES[th.size] || SIZES.normal)[0].toLowerCase(), lookBody),
      grp('month', 'Luna financiară', (s.monthStart || 1) === 1 ? 'de pe 1 până la sfârșitul lunii' : 'începe pe ' + s.monthStart, monthBody),
      grp('priv', 'Confidențialitate', 'Face ID, mod discret', privBody),
      grp('city', 'Orașul DSL', 'sincronizare automată prin Tailscale', cityBody()),
      grp('changeLog', 'Change Log', 'Istoricul versiunilor', '<dsl-change-log></dsl-change-log>'),
      grp('data', 'Date', 'export, import', dataBody)
    ].map((h) => ({ id: (h.match(/data-set="([^"]+)"/) || [])[1], h }));
    const head = '<main class="screen"><header class="col" style="gap:4px"><button class="link row" data-a="page" data-p="' + esc(UI.setBack || '') + '" style="gap:2px;align-self:flex-start">' + ic('back', 18, 2) + 'Înapoi</button><h1>Setări</h1></header>';
    const foot = '<div class="row" style="justify-content:center;flex-wrap:wrap;gap:10px"><span class="tiny muted">Fonduri ' + APP_VERSION + ' · ' + APP_DATE + '</span><button class="btn" data-a="updateApp">Verifică actualizări</button></div></main>';
    if (!ctx) return head + all.map((g) => g.h).join('') + foot;
    const first = ctx.ids.map((id) => all.find((g) => g.id === id)).filter(Boolean);
    const rest = all.filter((g) => ctx.ids.indexOf(g.id) < 0);
    return head + '<div class="row between" style="align-items:baseline"><span class="sec-t">Pentru ' + ctx.name + '</span><button class="link small" data-a="setCtxAll">Arată în ordinea obișnuită</button></div>' + first.map((g) => g.h).join('') +
      '<span class="sec-t">Restul setărilor</span>' + rest.map((g) => g.h).join('') + foot;
  }
  function fundEditor(f) {
    return '<div class="col" style="gap:12px;background:var(--bg);border-radius:18px;padding:14px;margin-bottom:8px">' +
      '<label class="col" style="gap:6px"><span class="small muted">Nume</span><input class="input" value="' + esc(f.name) + '" data-a2="fundName" data-f="' + esc(f.name) + '"></label>' +
      '<span class="small muted">Culoare</span><div class="row" style="flex-wrap:wrap;gap:8px">' + FC.PALETTE.map((c) => '<button class="icon-btn" data-a="fundColor" data-f="' + esc(f.name) + '" data-c="' + c + '" aria-label="Culoare ' + c + '" style="width:36px;height:36px;border-radius:12px;background:' + c + ';' + (f.color === c ? 'outline:2px solid var(--txt);outline-offset:2px' : '') + '"></button>').join('') + '</div>' +
      '<span class="small muted">Iconiță</span><div class="row" style="flex-wrap:wrap;gap:8px">' + ICON_CHOICES.map((i) => '<button class="icon-btn" data-a="fundIcon" data-f="' + esc(f.name) + '" data-i="' + i + '" aria-label="Iconiță ' + i + '" style="' + (f.icon === i ? 'background:var(--act);color:#fff' : 'background:var(--surf2)') + '">' + ic(i, 18) + '</button>').join('') + '</div>' +
      '<button class="btn ' + (f.archived ? '' : 'danger') + ' block" data-a="fundArchive" data-f="' + esc(f.name) + '">' + (f.archived ? 'Scoate din arhivă' : 'Arhivează fondul') + '</button></div>';
  }

  /* ================= FOI ================= */
  function sheetWrap(title, body, opts) {
    opts = opts || {};
    const st = UI.stay ? ' stay' : '';
    return '<div class="scrim' + st + '" data-a="close"></div><div class="sheet' + st + '" role="dialog" aria-modal="true" aria-label="' + esc(title) + '"><div class="grab"></div>' +
      '<div class="sheet-head"><button class="link" data-a="close" style="min-width:72px;text-align:left">' + (opts.cancel || 'Anulează') + '</button><span class="ttl">' + esc(title) + '</span><span style="min-width:72px;text-align:right">' + (opts.right || '') + '</span></div>' + body + '</div>';
  }
  function field(label, name, val, attrs) {
    return '<div class="field"><label for="f_' + name + '">' + label + '</label><input id="f_' + name + '" class="input" name="' + name + '" value="' + esc(val == null ? '' : val) + '" ' + (attrs || '') + '></div>';
  }
  const dateField = (val) => field('Data', 'date', val || FC.localISO(), 'type="datetime-local"');

  /* --- adăugare tranzacție --- */
  function newAdd(kind, preset) {
    return Object.assign({ kind: kind || 'expense', amount: '0', cat: S.settings.categories[0], fund: EXP(), fundFrom: FUNDS()[FUNDS().length - 1], fundTo: FUNDS().find((f) => f !== EXP()) || FUNDS()[0], sub: INC()[0], eur: false, keepEur: false, note: '', date: FC.localISO(), saveSc: false, shortcutName: '', editId: null }, preset || {});
  }
  function makeShortcut(a) {
    const label = a.shortcutName.trim();
    if (!label) throw new Error('Scrie numele scurtăturii.');
    const value = Number(String(a.amount).replace(',', '.'));
    if (!Number.isFinite(value) || value <= 0) throw new Error('Introdu suma prestabilită.');
    const {kind, cat, fund, fundFrom, fundTo, sub, note, eur, keepEur, amount} = a;
    return {id: FC.uid(), label, preset: {kind, cat, fund, fundFrom, fundTo, sub, note, eur, keepEur, amount}};
  }

  function addSheet() {
    const a = UI.add;
    const num = parseFloat(String(a.amount).replace(',', '.')) || 0;
    const parts = String(a.amount).split(',');
    const shown = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, '.') + (parts.length > 1 ? ',' + parts[1] : '');
    const leiAmt = a.kind === 'income' && a.eur ? num * S.settings.eurRate : num;
    const types = [['expense', 'Cheltuială'], ['income', 'Venit'], ['fund', 'Din fond'], ['transfer', 'Mutare']];
    let extra = '';
    if (a.kind === 'expense' || a.kind === 'fund') {
      // la modificare se poate schimba și fondul din care s-a plătit (de ex. o plată Apple Pay pusă greșit)
      if (a.kind === 'fund' || (a.kind === 'expense' && a.editId)) extra += (a.kind === 'expense' ? '<span class="small muted">Plătit din fondul</span>' : '') + '<div class="chips">' + FUNDS().map((f) => chipFund(f, a.fund === f, 'fund')).join('') + '</div>';
      extra += '<div class="chips">' + S.settings.categories.map((c) => '<button class="chip ' + (a.cat === c ? 'on' : '') + '" data-a="addSet" data-k="cat" data-v="' + esc(c) + '">' + esc(c) + '</button>').join('') + '</div>';
    } else if (a.kind === 'income') {
      let prev = {};
      try { prev = leiAmt > 0 ? FC.incomeAlloc(S, leiAmt, a.sub) : {}; } catch (e) { prev = {}; }
      extra += '<div class="seg" style="grid-template-columns:repeat(' + INC().length + ',minmax(0,1fr))">' + INC().map((t) => '<button class="' + (a.sub === t ? 'on' : '') + '" data-a="addSet" data-k="sub" data-v="' + t + '">' + t + '</button>').join('') + '</div>' +
        '<label class="switch"><span>Primit în euro (' + S.settings.eurRate + ' lei/€)</span><input type="checkbox" ' + (a.eur ? 'checked' : '') + ' data-a2="addEur"></label>' +
        (a.eur ? '<label class="switch"><span>Îi păstrez cash în pușculiță</span><input type="checkbox" ' + (a.keepEur ? 'checked' : '') + ' data-a2="addKeep"></label>' : '') +
        '<div class="card col income-distribution" aria-label="Împărțirea venitului"><div class="bar">' + FUNDS().filter((f) => prev[f] > 0).map((f) => '<div style="flex:' + prev[f] + ' 1 0;background:' + fcol(f) + '"></div>').join('') + '</div><div class="split-grid">' +
        (!num ? '<span class="small muted">Împărțirea apare aici când introduci suma.</span><button type="button" class="link small" data-a="incCalc" style="min-height:0;text-align:left">Cât trebuie să câștig ca să pot cheltui o sumă?</button>' : '') + FUNDS().filter((f) => prev[f]).map((f) => '<div class="row small" style="gap:8px"><span style="width:8px;height:8px;border-radius:3px;background:' + fcol(f) + '"></span><span class="soft" style="flex:1">' + f + '</span><span style="font-weight:600">' + fmt(prev[f], 2) + '</span></div>').join('') + '</div></div>';
    } else if (a.kind === 'transfer') {
      extra += '<span class="small muted">Din</span><div class="chips">' + FUNDS().map((f) => chipFund(f, a.fundFrom === f, 'fundFrom')).join('') + '</div>' +
        '<span class="small muted">În</span><div class="chips">' + FUNDS().map((f) => chipFund(f, a.fundTo === f, 'fundTo')).join('') + '</div>';
    }
    const sub = a.kind === 'expense' ? a.cat + ', din ' + (a.editId ? a.fund : EXP()) : a.kind === 'fund' ? a.cat + ', din ' + a.fund : a.kind === 'income' ? (a.eur ? '= ' + lei(leiAmt, 2) + ', se împarte automat' : 'Se împarte automat în fonduri') : a.fundFrom + ' → ' + a.fundTo;
    const sc = !a.editId && S.shortcuts.length ? '<div class="chips">' + S.shortcuts.map((x) => '<button class="chip" data-a="useSc" data-id="' + x.id + '" style="border-style:dashed">' + esc(x.label) + (x.preset.amount ? ' · ' + esc(x.preset.amount) + (x.preset.kind === 'income' && x.preset.eur ? ' €' : ' lei') : '') + '</button>').join('') + '</div>' : '';
    const ki = types.findIndex((t) => t[0] === a.kind);
    const fromI = UI.slideFrom != null ? UI.slideFrom : ki;
    const body = sc +
      '<div class="seg glide" style="grid-template-columns:repeat(4,1fr);--n:4;--i:' + ki + ';--from:' + fromI + '"><span class="ind" aria-hidden="true"></span>' + types.map((t) => '<button class="' + (a.kind === t[0] ? 'on' : '') + '" data-a="addSet" data-k="kind" data-v="' + t[0] + '" ' + (a.editId ? 'disabled' : '') + '>' + t[1] + '</button>').join('') + '</div>' +
      '<div class="kpane' + (UI.slideFrom != null && UI.slideFrom !== ki ? (ki > UI.slideFrom ? ' from-r' : ' from-l') : '') + '" data-swipe="kind">' +
      '<div class="amount"><span class="n ' + (a.kind === 'income' ? 'green' : '') + '">' + (a.kind === 'income' ? '+' : '') + shown + '<span class="u"> ' + (a.kind === 'income' && a.eur ? '€' : 'lei') + '</span></span><span class="small muted">' + esc(sub) + '</span></div>' +
      extra + '</div>' +
      // butonul Salvează stă în tastatură, lângă cifre: se vede mereu, fără scroll
      '<div class="keypad">' + saveKey(a, shown) + ['1', '2', '3', '4', '5', '6', '7', '8', '9', ',', '0', 'del'].map((k) => '<button data-a="key" data-k="' + k + '" aria-label="' + (k === 'del' ? 'Șterge cifra' : k) + '">' + (k === 'del' ? '⌫' : k) + '</button>').join('') + '</div>' +
      '<div class="note-row"><input id="f_note" class="input" value="' + esc(a.note) + '" data-bind="add.note" placeholder="Notă (opțional)" aria-label="Notă">' +
      '<label class="date-pill"><span id="dateLbl">' + dateShort(a.date) + '</span><input id="f_date" type="datetime-local" value="' + esc(a.date) + '" data-bind="add.date" aria-label="Data și ora"></label></div>' +
      (!a.editId ? '<label class="switch"><span>Salvează ca scurtătură</span><input type="checkbox" ' + (a.saveSc ? 'checked' : '') + ' data-a2="addSc"></label>' : '') +
      (!a.editId && a.saveSc ? '<div class="field"><label for="scLabel">Numele scurtăturii</label><input class="input" id="scLabel" data-bind="add.shortcutName" maxlength="60" value="' + esc(a.shortcutName) + '" placeholder="De exemplu: Venit suplimentar"><button type="button" class="btn" data-a="saveShortcutOnly">Salvează doar scurtătura</button></div>' : '') +
      (a.editId ? '<button class="btn danger block" data-a="delTx" data-id="' + a.editId + '">' + ic('trash', 18) + 'Șterge tranzacția</button>' : '');
    return sheetWrap(a.editId ? 'Modifică' : 'Tranzacție nouă', body);
  }
  function saveKey(a, shown) {
    const unit = a.kind === 'income' && a.eur ? '€' : 'lei';
    return '<button class="kp-save" data-a="saveAdd" aria-label="Salvează ' + shown + ' ' + unit + '"><span>' + 'Salvează' + '</span><small class="m">' + shown + ' ' + unit + '</small></button>';
  }
  function dateShort(iso) {
    if (!iso) return 'Acum';
    return dayLabel(iso).replace(/^[A-ZĂÂÎȘȚa-zăâîșț]+, /, '') + ', ' + timeOf(iso);
  }
  const ADD_KINDS = ['expense', 'income', 'fund', 'transfer'];
  function chipFund(f, on, key) {
    return '<button class="chip ' + (on ? 'on' : '') + '" data-a="addSet" data-k="' + key + '" data-v="' + f + '"><span class="dot" style="background:' + fcol(f) + '"></span>' + f + '</button>';
  }
  function editInfoSheet(t) {
    const v = txVisual(t);
    const rows = Object.keys(t.alloc || {}).map((f) => kv(f, '<span class="' + (t.alloc[f] >= 0 ? 'green' : 'red') + '">' + sign(t.alloc[f], (n) => fmt(n, 2)) + '</span>')).join('');
    return sheetWrap(v.title, '<div class="card col" style="gap:6px">' + kv('Data', dayLabel(t.date) + ', ' + timeOf(t.date)) + kv('Tip', FC.kindLabel(t)) + kv('Sumă', lei(t.amount, 2)) + (t.note ? kv('Notă', esc(t.note)) : '') + '</div>' +
      (rows ? '<div class="card col" style="gap:6px"><h3>Efect pe fonduri</h3>' + rows + '</div>' : '') +
      '<span class="small muted" style="line-height:1.5">' + (t.link ? 'Face parte dintr-o operațiune ' + (t.src === 'crypto' ? 'crypto' : t.src === 'savings' ? 'de economii' : 'din pușculiță') + '. Dacă o ștergi, se șterge și operațiunea.' : 'Soldul inițial importat din Google Sheets.') + '</span>' +
      '<button class="btn danger block" data-a="delTx" data-id="' + t.id + '">' + ic('trash', 18) + 'Șterge</button>', { cancel: 'Închide' });
  }

  /* --- formulare simple --- */
  function formSheet(title, inner, submitLabel, formName) {
    return sheetWrap(title, '<form class="col" style="gap:14px" data-form="' + formName + '">' + inner + '<button class="btn primary block" type="submit" style="min-height:54px">' + submitLabel + '</button></form>');
  }
  const editDel = () => (UI.args && UI.args.edit ? '<button type="button" class="btn danger block" data-a="cxDel" data-id="' + esc(UI.args.edit) + '">' + ic('trash', 18) + 'Șterge operațiunea</button><span class="tiny muted" style="line-height:1.5">Modificarea înlocuiește operațiunea veche. Dacă ai și vânzări sau Earn din moneda asta, verific că totul rămâne acoperit.</span>' : '');
  const numIn = (v) => (v == null || v === '' ? '' : String(+(+v).toFixed(8)).replace('.', ','));
  /* --- calculator de venit: cât trebuie să câștig ca să pot cheltui o sumă. Nu salvează nimic. --- */
  function incCalcSheet() {
    const F = UI.form, b = FC.balances(S);
    const seg = (k, opts) => '<div class="seg" style="grid-template-columns:repeat(' + opts.length + ',minmax(0,1fr))">' + opts.map((o) => '<button type="button" class="' + (F[k] === o[0] ? 'on' : '') + '" data-a="calcSet" data-k="' + esc(k) + '" data-v="' + esc(o[0]) + '">' + esc(o[1]) + '</button>').join('') + '</div>';
    const inp = (label, k) => field(label, 'c_' + k, F[k], 'inputmode="decimal" autocomplete="off" data-live="' + k + '"');
    const types = INC().map((t) => [t, t]);
    const chips = '<div class="chips">' + FUNDS().map((f) => '<button type="button" class="chip ' + (F.fund === f ? 'on' : '') + '" data-a="calcSet" data-k="fund" data-v="' + esc(f) + '">' + esc(f) + '</button>').join('') + '</div>';
    let inputs = inp('Vreau să cheltui (lei)', 'target') + '<div class="field"><label>Din fondul</label>' + chips + '<span class="tiny muted">Ai acum în ' + esc(F.fund) + ': ' + lei(b[F.fund] || 0, 2) + '</span></div>';
    if (F.mode === 'pro') inputs += inp('Primesc sigur (lei)', 'base') + '<div class="field"><label>Ca venit</label>' + seg('baseType', types) + '</div>' +
      '<div class="field"><label>Restul îl câștig din</label>' + seg('restType', types) + '</div>';
    return sheetWrap('Cât trebuie să câștig', '<div class="col" style="gap:14px">' + seg('mode', [['simple', 'Simplu'], ['pro', 'Complex']]) + inputs +
      '<div id="livePreview">' + incCalcResult() + '</div>' +
      '<span class="tiny muted" style="line-height:1.5">Folosește exact împărțirea din Setări → Venituri, cu soldurile de acum. Dacă un fond e pe minus, o parte din fiecare venit merge întâi acolo, așa că ai nevoie de mai mult. Calculatorul nu salvează nimic.</span></div>', { cancel: 'Închide' });
  }
  function incCalcResult() {
    const F = UI.form, target = num(F.target);
    const box = (h) => '<div class="card col" style="gap:8px">' + h + '</div>';
    if (!(target > 0)) return box('<span class="small soft">Scrie suma pe care vrei s-o cheltui.</span>');
    const neg = FUNDS().filter((f) => (FC.balances(S)[f] || 0) < 0);
    const negNote = neg.length ? '<span class="tiny muted">Pe minus: ' + neg.map(esc).join(', ') + '. Partea pentru ele e inclusă.</span>' : '';
    const splitRows = (al) => FUNDS().filter((f) => al[f]).map((f) => '<div class="row small" style="gap:8px"><span style="width:8px;height:8px;border-radius:3px;background:' + fcol(f) + '"></span><span class="soft" style="flex:1">' + esc(f) + '</span><span class="m">' + fmt(al[f], 2) + '</span></div>').join('');
    if (F.mode !== 'pro') {
      const rows = INC().map((t) => { const r = FC.incomeNeeded(S, { target, fund: F.fund, type: t }); return { t, r }; });
      const first = rows[0].r;
      if (!(first.missing > 0)) return box('<span class="green" style="font-weight:600">Îți ajung banii.</span><span class="small soft">Ai ' + lei(first.have, 2) + ' în ' + esc(F.fund) + ', deci poți cheltui ' + lei(target, 2) + ' fără alt venit.</span>');
      return box('<span class="small soft">Îți lipsesc <b>' + lei(first.missing, 2) + '</b> în ' + esc(F.fund) + '. Ca să-i ai, trebuie să câștigi:</span>' +
        rows.map((x) => x.r.possible ? kv('Din ' + esc(x.t), '<b>' + lei(x.r.need, 2) + '</b>') + '<span class="tiny muted" style="margin-top:-6px">' + lei(x.r.alloc[F.fund] || 0, 2) + ' ajung în ' + esc(F.fund) + '</span>'
          : kv('Din ' + esc(x.t), '<span class="muted">nu ajunge nimic în ' + esc(F.fund) + '</span>')).join('') + negNote);
    }
    const baseAmt = num(F.base) || 0;
    const r = FC.incomeNeeded(S, { target, fund: F.fund, type: F.restType, base: baseAmt > 0 ? [{ type: F.baseType, amount: baseAmt }] : [] });
    let h = kv('Ai acum în ' + esc(F.fund), lei(r.now, 2));
    if (r.base.length) h += kv('Din ' + esc(r.base[0].type) + ' ' + lei(r.base[0].amount, 2), '+' + lei(r.base[0].toFund, 2)) + kv('După el ai', lei(r.have, 2));
    if (!(r.missing > 0)) return box(h + '<span class="green" style="font-weight:600">Îți ajung banii' + (r.base.length ? ' cu venitul sigur' : '') + '.</span><span class="small soft">Mai rămân ' + lei(r.have - target, 2) + ' după ce cheltui ' + lei(target, 2) + '.</span>');
    if (!r.possible) return box(h + '<span class="small soft">Din ' + esc(F.restType) + ' nu ajunge nimic în ' + esc(F.fund) + '. Alege alt venit sau schimbă procentele din Setări.</span>');
    return box(h + kv('Mai lipsesc', lei(r.missing, 2)) +
      '<div class="row between" style="margin-top:4px"><span style="font-weight:600">Trebuie să câștigi din ' + esc(F.restType) + '</span><span class="m green" style="font-weight:700;font-size:18px">' + lei(r.need, 2) + '</span></div>' +
      (r.base.length ? kv('În total', lei(r.need + r.base[0].amount, 2)) : '') +
      '<span class="tiny muted">Unde merg cei ' + lei(r.need, 2) + ':</span><div class="split-grid">' + splitRows(r.alloc) + '</div>' + negNote);
  }

  /* --- import Earn: rezumatul de dinainte de salvare --- */
  let earnParts = null;
  function earnImportSheet() {
    const F = UI.form, P = FC.earnImportPlan(S, earnParts || [], { alignCost: !!F.alignCost });
    const coins = Object.keys(P.byCoin);
    const fx = (f) => '<div class="row small" style="gap:8px"><b style="min-width:52px">' + esc(f.coin) + '</b><span class="soft m" style="flex:1">' + (f.stable ? usd(f.from) + ' → ' + usd(f.to) : qty(+f.from.toFixed(8)) + ' → ' + qty(+f.to.toFixed(8))) + (f.avgTo != null ? '<br><span class="tiny muted">preț mediu ' + (f.avgFrom != null ? fmtSmall(f.avgFrom, smallDec(f.avgFrom)) + ' → ' : '') + fmtSmall(f.avgTo, smallDec(f.avgTo)) + ' $</span>' : '') + '</span>' + (f.isNew ? '<span class="tiny muted">nouă</span>' : '') + '</div>';
    const body = '<div class="card col" style="gap:6px">' + kv('Perioada', (P.from ? dmy(P.from) : '–') + ' – ' + (P.to ? dmy(P.to) : '–')) + kv('Rapoarte', P.products.join(' + ') || '–') +
      kv('Recompense noi', String(P.fresh.length)) + (P.dupes ? kv('Deja importate', String(P.dupes)) : '') + kv('Mutări Spot ↔ Earn', String(P.rows - P.income) + ' (nu sunt venit)') + '</div>' +
      (P.products.length === 1 && !P.snapshot ? '<span class="small" style="color:var(--warn,#e3b341);line-height:1.5">Ai ales doar raportul ' + esc(P.products[0]) + '. Recompensele ' + (P.products[0] === 'Locked' ? 'Flexible' : 'Locked') + ' sunt în celălalt fișier.</span>' : '') +
      (coins.length ? '<div class="card col" style="gap:6px">' + coins.map((c) => kv(esc(c), '+' + qty(+P.byCoin[c].qty.toFixed(8)) + (P.byCoin[c].usd ? ' · ' + cmU(P.byCoin[c].usd) : ''))).join('') + '</div>' : '') +
      (P.first ? '<div class="card col" style="gap:6px"><b>Trecerea pe rapoarte</b><span class="small soft" style="line-height:1.5">Se opresc ' + P.oldEarn.length + ' poziții Earn vechi (APR, auto-subscribe, estimări); rămân în istoric. ' + P.archive.length + ' recompense estimate sau diferențe vechi ies din calcule și rămân în istoric ca „înlocuite de raport”. Recompensele confirmate de dinainte de ' + (P.from ? dmy(P.from) : 'raport') + ' rămân.</span></div>' : '') +
      (P.snapshot ? '<div class="card col" style="gap:8px"><b>Aliniez cantitățile cu ' + esc(EXCH()) + '</b><span class="tiny muted">Diferența intră ca corectură, nu ca venit.' + (P.snapshot.at ? ' Instantaneu din ' + esc(dmy(P.snapshot.at)) + ' ' + esc(P.snapshot.at.slice(11, 16)) + '.' : '') + '</span>' +
        (P.fixes.length ? P.fixes.map(fx).join('') : '<span class="small soft">Cantitățile sunt deja la fel.</span>') +
        '<label class="switch"><span>Aliniază și prețul mediu cu ' + esc(EXCH()) + '</span><input type="checkbox" data-a2="earnAlign"' + (F.alignCost ? ' checked' : '') + '></label>' +
        '<span class="tiny muted">' + P.snapshot.coins.reduce((a, c) => a + (c.flex > 0) + (c.locked > 0), 0) + ' poziții Earn intră ca solduri.</span></div>' : '') +
      '<div class="card col" style="gap:8px"><b>Backup</b><span class="small soft" style="line-height:1.5">Păstrez automat o copie pe telefon înainte de import' + (P.first ? ', cu buton de restaurare în Earn' : '') + '. Pentru siguranță, exportă și un backup cu parolă.</span><button type="button" class="btn block" data-a="exportEnc">' + ic('shield', 18, 2) + 'Backup cu parolă acum</button></div>';
    return sheetWrap('Import Earn', '<div class="col" style="gap:14px">' + body + '<button type="button" class="btn primary block" data-a="earnApply"' + (P.fresh.length || P.snapshot ? '' : ' disabled') + '>' + (P.first ? 'Trec pe rapoarte și import' : 'Import') + '</button></div>', { cancel: 'Anulează' });
  }
  function earnDoneSheet() {
    const A = UI.args, coins = Object.keys(A.byCoin || {});
    const fx = (A.fixes || []).map((f) => kv(esc(f.coin) + (f.isNew ? ' <span class="tiny muted">nouă</span>' : ''), f.stable ? usd(f.from) + ' → ' + usd(f.to) : qty(+f.from.toFixed(8)) + ' → ' + qty(+f.to.toFixed(8)))).join('');
    const nothing = !A.fresh && !(A.fixes || []).length;
    return sheetWrap(nothing ? 'Nimic nou' : 'Import reușit', '<div class="col" style="gap:14px">' +
      '<div class="col" style="align-items:center;gap:6px;padding:6px 0"><span style="width:56px;height:56px;border-radius:50%;display:grid;place-items:center;background:color-mix(in srgb,var(--green,#3fb950) 22%,transparent);color:var(--green,#3fb950);font-size:28px">' + (nothing ? 'i' : '✓') + '</span>' +
      '<b style="font-size:17px">' + (nothing ? 'Raportul era deja importat' : A.first ? 'Earn e acum pe rapoarte' : 'Earn actualizat') + '</b>' +
      '<span class="small soft">Perioada ' + (A.from ? dmy(A.from) : '–') + ' – ' + (A.to ? dmy(A.to) : '–') + '</span></div>' +
      '<div class="card col" style="gap:6px">' + kv('Recompense noi', String(A.fresh)) + (A.dupes ? kv('Deja importate (sărite)', String(A.dupes)) : '') + kv('Mutări Spot ↔ Earn', A.moves + ' (nu sunt venit)') +
      (A.positions ? kv('Poziții Earn', String(A.positions)) : '') + kv('Copie de siguranță', A.copy ? 'salvată pe telefon' : 'nesalvată') + '</div>' +
      (coins.length ? '<div class="card col" style="gap:6px"><h3>Recompense adăugate</h3>' + coins.map((c) => kv(esc(c), '+' + qty(+A.byCoin[c].qty.toFixed(8)))).join('') + '</div>' : '') +
      (fx ? '<div class="card col" style="gap:6px"><h3>Cantități aliniate' + (A.align ? ' (și prețul mediu)' : '') + '</h3>' + fx + '</div>' : '') +
      (A.first ? '<span class="tiny muted" style="line-height:1.5">Pozițiile Earn vechi și estimările au rămas doar în istoric. Dacă ceva nu e cum trebuie, în Earn ai „Restaurează copia de dinainte”.</span>' : '') +
      '</div>', { cancel: 'Gata' });
  }
  async function readEarnFiles(files) {
    toast('Citesc ' + (files.length > 1 ? files.length + ' fișiere' : 'fișierul') + '…');
    try { await readEarnFilesRaw(files); } catch (e) { toast(e.message || String(e), true); }
  }
  async function readEarnFilesRaw(files) {
    if (typeof XLSX === 'undefined') throw new Error('Cititorul de Excel nu s-a încărcat. Deschide aplicația o dată cu internet.');
    const parts = [];
    for (const f of files) {
      const wb = XLSX.read(new Uint8Array(await f.arrayBuffer()), { type: 'array' });
      wb.SheetNames.forEach((n) => { parts.push(FC.parseEarnSheet(XLSX.utils.sheet_to_json(wb.Sheets[n], { header: 1, raw: true, defval: '' }), n)); });
    }
    if (!parts.some((p) => p.rows.length || p.snapshot)) throw new Error('Nu am găsit rânduri Earn în fișiere. Alege rapoartele Earn Flexible / Locked sau fișierul de import.');
    earnParts = parts;
    openSheet('earnImport', { alignCost: parts.some((p) => p.snapshot) });   // decis: prețul mediu se aliniază cu exchange-ul (se poate debifa)
  }

  /* --- Convert (ca pe exchange): o monedă direct în alta, fără comision separat --- */
  function convertSheet() {
    const F = UI.form, A = UI.args;
    const rp = FC.cryptoReplay(S);
    const held = Object.keys(rp.coins).filter((c) => rp.coins[c].qty > 1e-12 && !FC.isStable(c));
    const from = String(F.from || '').trim().toUpperCase(), to = String(F.to || '').trim().toUpperCase();
    const avail = from ? FC.convertAvailable(S, from, A.edit) : 0;
    const both = from && to && !FC.isStable(from) && !FC.isStable(to);
    const dl = (id, list) => '<datalist id="' + id + '">' + list.map((c) => '<option value="' + esc(c) + '">').join('') + '</datalist>';
    const coinIn = (label, k, list) => '<div class="field"><label for="f_' + k + '">' + label + '</label><input id="f_' + k + '" class="input" name="' + k + '" list="cl_' + k + '" autocapitalize="characters" autocomplete="off" value="' + esc(F[k] || '') + '" data-live="' + k + '" placeholder="USDC, BTC, PEPE" required>' + dl('cl_' + k, list) + '</div>';
    const maxBtn = from && avail > 0 ? '<div class="row" style="gap:16px;margin-top:-6px"><span class="tiny muted">Ai ' + qty(avail) + ' ' + esc(from) + '</span>' +
      ['0.25', '0.5', '1'].map((k) => '<button type="button" class="link small" data-a="calcSet" data-k="fromQty" data-v="' + esc(numIn(k === '1' ? avail : Math.floor(avail * +k * 1e8) / 1e8)) + '" style="min-height:0">' + (k === '1' ? 'Max' : (+k * 100) + '%') + '</button>').join('') + '</div>' : '';
    return formSheet(A.edit ? 'Modific convertul' : 'Convert',
      '<span class="small soft" style="line-height:1.5">Ca în ' + esc(EXCH()) + ' → Convert: scrii ce dai și ce primești, din ecranul Confirm Order. Fără comision separat.</span>' +
      coinIn('Din (ce dai)', 'from', ['USDC', 'USDT'].concat(held)) + field('Cantitate dată', 'fromQty', F.fromQty || '', 'inputmode="decimal" autocomplete="off" data-live="fromQty" required') + '<div id="livePreview2">' + maxBtn + '</div>' +
      coinIn('În (ce primești)', 'to', held.concat(['USDC', 'USDT'])) + field('Cantitate primită (To)', 'toQty', F.toQty || '', 'inputmode="decimal" autocomplete="off" data-live="toQty" required') +
      '<div id="livePreview">' + convertPreview() + '</div>' +
      '<div id="usdWrap" class="col" style="gap:6px"' + (both ? '' : ' hidden') + '>' + field('Valoarea în $ (monedă în monedă)', 'usd', F.usd || '', 'inputmode="decimal" autocomplete="off" data-live="usd" placeholder="goală = după prețul de acum"') + '<span class="tiny muted">Dacă o lași goală, folosesc prețul de acum (vezi Valoare mai sus).</span></div>' +
      '<div class="field"><label for="f_date">Data</label><input id="f_date" class="input" type="datetime-local" name="date" value="' + esc(F.date || FC.localISO()) + '" data-live="date"></div>' + editDel(),
      A.edit ? 'Salvează modificarea' : 'Salvează convertul', 'convert');
  }
  /* butoane 25% / 50% / 75% / Max: la cumpărare din dolarii liberi, la vânzare din monedele pe care le ai */
  function pctRow(side, coin, editId) {
    const c = String(coin || '').trim().toUpperCase();
    const avail = side === 'buy' ? FC.convertAvailable(S, 'USDT', editId) : c ? FC.convertAvailable(S, c, editId) : 0;
    if (!(avail > 1e-12)) return side === 'sell' && !c ? '<span class="tiny muted">Alege moneda ca să vezi cât ai.</span>' : '';
    return '<div class="row" style="gap:14px;flex-wrap:wrap;margin-top:-6px"><span class="tiny muted">Ai ' + (side === 'buy' ? usd(avail) : qty(+avail.toFixed(8)) + ' ' + esc(c)) + '</span>' +
      [0.25, 0.5, 0.75, 1].map((k) => '<button type="button" class="link small" data-a="tradePct" data-p="' + k + '" style="min-height:0">' + (k === 1 ? 'Max' : k * 100 + '%') + '</button>').join('') + '</div>';
  }
  function convertEstimate() {
    const F = UI.form, pr = (c) => (FC.isStable(c) ? 1 : (S.prices[c] && S.prices[c].p) || 0);
    const from = String(F.from || '').trim().toUpperCase(), to = String(F.to || '').trim().toUpperCase();
    const fq = num(F.fromQty) || 0, tq = num(F.toQty) || 0;
    if (FC.isStable(from)) return fq; if (FC.isStable(to)) return tq;
    return pr(to) * tq || pr(from) * fq || 0;
  }
  function convertPreview() {
    const F = UI.form;
    const from = String(F.from || '').trim().toUpperCase(), to = String(F.to || '').trim().toUpperCase();
    const fq = num(F.fromQty) || 0, tq = num(F.toQty) || 0;
    if (!from || !to || !(fq > 0) || !(tq > 0)) return '';
    const v = num(F.usd) || convertEstimate();
    return '<div class="card col" style="gap:6px">' + kv('Curs', '1 ' + esc(to) + ' = ' + fmtSmall(fq / tq, smallDec(fq / tq)) + ' ' + esc(from)) +
      kv('Invers', '1 ' + esc(from) + ' = ' + fmtSmall(tq / fq, smallDec(tq / fq)) + ' ' + esc(to)) + (v ? kv('Valoare', usd(v)) : '') + kv('Comision', '0') + '</div>';
  }

  /* --- calculator de dobândă (Economii). Nu salvează nimic; folosește aceeași regulă ca și contul. --- */
  function calcChart(ser, endLabel) {
    if (ser.length < 2) return '';
    const W = 320, Hh = 140, pT = 14, pB = 18;
    const mx = Math.max(1, ...ser.map((p) => p.bal)), mn = 0;
    const X = (i) => 2 + i / (ser.length - 1) * (W - 4);
    const Y = (v) => pT + (1 - (v - mn) / (mx - mn)) * (Hh - pT - pB);
    const path = (k) => ser.map((p, i) => (i ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(p[k]).toFixed(1)).join(' ');
    const last = ser[ser.length - 1];
    return '<svg role="img" aria-label="Soldul în timp față de banii depuși" width="100%" viewBox="0 0 ' + W + ' ' + Hh + '" style="display:block">' +
      '<path d="' + path('bal') + ' L' + X(ser.length - 1).toFixed(1) + ' ' + (Hh - pB) + ' L' + X(0).toFixed(1) + ' ' + (Hh - pB) + ' Z" style="fill:color-mix(in srgb,var(--green) 16%,transparent)"/>' +
      '<path d="' + path('put') + '" fill="none" stroke="#9EA3B5" stroke-width="1.6" stroke-dasharray="5 4" stroke-linejoin="round"/>' +
      '<path d="' + path('bal') + '" fill="none" style="stroke:var(--green)" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"/>' +
      '<circle cx="' + X(ser.length - 1).toFixed(1) + '" cy="' + Y(last.bal).toFixed(1) + '" r="4" style="fill:var(--green)"/>' +
      '<text x="2" y="' + (Hh - 4) + '" fill="#9EA3B5" font-size="10">azi</text><text x="' + (W - 2) + '" y="' + (Hh - 4) + '" fill="#9EA3B5" font-size="10" text-anchor="end">' + esc(endLabel) + '</text>' +
      '<text x="' + (W - 2) + '" y="10" fill="#9EA3B5" font-size="10" text-anchor="end">' + fmt(mx, 0) + ' lei</text></svg>' +
      '<div class="row tiny soft" style="gap:14px"><span class="row" style="gap:5px"><span style="width:10px;height:3px;border-radius:2px;background:var(--green)"></span>Sold</span><span class="row" style="gap:5px"><span style="width:10px;height:0;border-top:2px dashed #9EA3B5"></span>Depus de tine</span></div>';
  }
  function calcTable(run, view) {
    const ser = run.series, today = new Date();
    const monthly = view === 'm' || run.months <= 12;
    const idx = [];
    if (monthly) for (let k = 1; k <= Math.min(run.months, 120); k++) idx.push(k);
    else { for (let k = 12; k <= run.months; k += 12) idx.push(k); if (run.months % 12) idx.push(run.months); }
    const lbl = (k) => { if (!monthly) return k % 12 ? fmt(k / 12, 1) + ' ani' : 'Anul ' + k / 12; const d = new Date(today.getFullYear(), today.getMonth() + k, 1); return MSHORT[d.getMonth()] + ' ' + String(d.getFullYear()).slice(2); };
    let prev = ser[0];
    const rows = idx.map((k) => { const p = ser[k] || ser[ser.length - 1], it = p.int - prev.int; prev = p; return '<span>' + lbl(k) + '</span><span class="m">' + fmt(p.put, 0) + '</span><span class="m green">+' + fmt(it, 2) + '</span><span class="m">' + fmt(p.bal, 0) + '</span>'; }).join('');
    return '<div class="calc-tbl tiny"><span class="muted">' + (monthly ? 'Luna' : 'Când') + '</span><span class="muted">Depus</span><span class="muted">Dobândă</span><span class="muted">Sold</span>' + rows + '</div>' +
      (monthly && run.months > 120 ? '<span class="tiny muted">Afișez primele 120 de luni. Vezi restul pe ani.</span>' : '');
  }
  function savCalcSheet() {
    const F = UI.form, s = S.settings.savings, mode = F.mode;
    const seg = (k, opts) => '<div class="seg" style="grid-template-columns:repeat(' + opts.length + ',minmax(0,1fr))">' + opts.map((o) => '<button type="button" class="' + (F[k] === o[0] ? 'on' : '') + '" data-a="calcSet" data-k="' + k + '" data-v="' + o[0] + '">' + o[1] + '</button>').join('') + '</div>';
    const inp = (label, k) => field(label, 'c_' + k, F[k], 'inputmode="decimal" autocomplete="off" data-live="' + k + '"');
    const bal = Math.round(FC.savingsBalance(S) || 0);
    const period = '<div class="calc-per">' + inp('Perioada', 'n') + seg('unit', [['m', 'luni'], ['y', 'ani']]) + '</div>';
    const startRow = inp('Pornesc cu (lei)', 'start') + '<div class="row" style="gap:16px;margin-top:-6px"><button type="button" class="link small" data-a="calcSet" data-k="start" data-v="0" style="min-height:0">Pornesc de la 0</button>' + (bal ? '<button type="button" class="link small" data-a="calcSet" data-k="start" data-v="' + bal + '" style="min-height:0">Soldul meu (' + fmt(bal, 0) + ' lei)</button>' : '') + '</div>';
    let inputs = '';
    if (mode === 'earn') inputs = inp('Suma din cont (lei)', 'amt');
    else if (mode === 'plan') inputs = startRow + '<div class="calc-per">' + inp('Depun (lei)', 'dep') + seg('freq', [['m', 'pe lună'], ['w', 'pe săpt.']]) + '</div>' + period;
    else inputs = seg('gmode', [['income', 'Venit dorit'], ['sum', 'Sumă dorită']]) + (F.gmode === 'sum'
      ? inp('Vreau să am (lei)', 'target') + period + startRow + '<div class="field"><label>Depun</label>' + seg('freq', [['m', 'în fiecare lună'], ['w', 'în fiecare săpt.']]) + '</div>'
      : inp('Vreau să câștig (lei)', 'want') + seg('per', [['day', 'pe zi'], ['week', 'pe săpt.'], ['month', 'pe lună'], ['year', 'pe an']]));
    return sheetWrap('Calculator', '<div class="col" style="gap:14px">' + seg('mode', [['earn', 'Cât câștig'], ['plan', 'Depun'], ['goal', 'Țintă']]) + inputs +
      '<div id="livePreview">' + savCalcResult() + '</div>' +
      '<div class="grid2">' + inp('Dobândă pe an (%)', 'rate') + inp('Impozit (%)', 'tax') + '</div>' +
      '<div id="livePreview2" class="col" style="gap:8px">' + savCalcFoot() + '</div></div>', { cancel: 'Închide' });
  }
  function savCalcResult() {
    const F = UI.form, s = S.settings.savings, v = (k) => num(F[k]);
    const apr = v('rate') / 100, tax = v('tax') / 100;
    const box = (inner) => '<section class="card col" style="gap:10px;padding:16px;background:var(--bg)">' + inner + '</section>';
    const foot = '';
    if (!(apr >= 0) || !(tax >= 0) || tax >= 1) return box('<span class="small soft">Scrie dobânda pe an și impozitul, de exemplu 2,75 și 10.</span>') + foot;
    const tile = (l, x) => '<div class="col" style="gap:2px"><span class="tiny muted">' + l + '</span><span class="m green" style="font-size:20px;font-weight:600">+' + fmt(x, x < 1 ? 3 : 2) + '</span><span class="tiny muted">lei</span></div>';
    if (F.mode === 'earn') {
      const P = v('amt');
      if (!(P > 0)) return box('<span class="small soft">Scrie suma, de exemplu 500.</span>') + foot;
      const r = FC.savCalcEarn(P, apr, tax);
      return box('<span class="small muted">Cu ' + lei(P, P % 1 ? 2 : 0) + ' în cont câștigi, net:</span><div class="grid2" style="row-gap:12px">' + tile('Pe zi', r.day) + tile('Pe săptămână', r.week) + tile('Pe lună', r.month) + tile('Pe an', r.year) + '</div>' +
        '<span class="tiny muted" style="line-height:1.5">Pe an include dobânda la dobândă. Fără impozit ar fi ' + lei(r.yearGross, 2) + ' pe an.</span>') + foot;
    }
    const n = v('n'), months = Math.round(F.unit === 'y' ? n * 12 : n);
    const perLbl = F.unit === 'y' ? (n === 1 ? '1 an' : fmt(n, n % 1 ? 1 : 0) + ' ani') : (months === 1 ? '1 lună' : months + ' luni');
    const base = { start: Math.max(0, v('start') || 0), freq: F.freq, months, apr, tax, payDay: s.payDay, from: FC.localISO() };
    const needPeriod = F.mode === 'plan' || F.gmode === 'sum';
    if (needPeriod && !(months >= 1)) return box('<span class="small soft">Scrie perioada, de exemplu 2 ani.</span>') + foot;
    if (needPeriod && months > 600) return box('<span class="small soft">Perioada poate fi de cel mult 50 de ani.</span>') + foot;
    const each = F.freq === 'w' ? 'pe săptămână' : 'pe lună';
    const details = (run) => calcChart(run.series, 'peste ' + perLbl) + seg2('tview', [['y', 'Pe ani'], ['m', 'Pe luni']], run.months <= 12) + calcTable(run, F.tview);
    if (F.mode === 'plan') {
      const dep = Math.max(0, v('dep') || 0), run = FC.savCalcRun(Object.assign({}, base, { dep }));
      return box('<span class="small muted">Peste ' + perLbl + ' ai în cont</span><span class="big m" style="font-size:34px">' + lei(run.final, 2) + '</span>' +
        (run.start ? kv('Pornești cu', lei(run.start, 0)) : '') + kv('Depui tu', (run.nDep ? run.nDep + ' × ' + fmt(dep, dep % 1 ? 2 : 0) + ' = ' : '') + lei(run.deposits, 0)) + kv('Dobândă câștigată', '<span class="green">+' + lei(run.interest, 2) + '</span>') +
        (run.pending >= 0.01 ? '<span class="tiny muted" style="line-height:1.5">Din dobândă, ' + lei(run.pending, 2) + ' sunt câștigați până în ultima zi și intră în cont la plata următoare.</span>' : '') + details(run)) + foot;
    }
    if (F.gmode === 'sum') {
      const target = v('target');
      if (!(target > 0)) return box('<span class="small soft">Scrie suma la care vrei să ajungi.</span>') + foot;
      const g = FC.savCalcGoal(Object.assign({}, base, { target }));
      if (g.already) return box('<span class="small soft" style="line-height:1.5">Ajungi acolo fără depuneri: cu ' + lei(base.start, 0) + ' acum, peste ' + perLbl + ' ai ' + lei(g.run.final, 2) + '.</span>' + details(g.run)) + foot;
      if (!isFinite(g.dep)) return box('<span class="small soft">Nu pot calcula cu datele astea.</span>') + foot;
      return box('<span class="small muted">Ca să ai ' + lei(target, 0) + ' peste ' + perLbl + ', depui</span><span class="big m" style="font-size:34px">' + lei(g.dep, 2) + '</span><span class="small soft">' + each + '</span>' +
        kv('Depui în total', g.run.nDep + ' × ' + fmt(g.dep, 2) + ' = ' + lei(g.run.deposits, 0)) + kv('Dobândă câștigată', '<span class="green">+' + lei(g.run.interest, 2) + '</span>') + kv('Ajungi la', lei(g.run.final, 2)) + details(g.run)) + foot;
    }
    const want = v('want'), per = F.per;
    if (!(want > 0)) return box('<span class="small soft">Scrie cât vrei să câștigi, de exemplu 50.</span>') + foot;
    const need = FC.savCalcNeeded(want, per, apr, tax), perTxt = { day: 'pe zi', week: 'pe săptămână', month: 'pe lună', year: 'pe an' }[per];
    if (!isFinite(need)) return box('<span class="small soft">Cu dobândă 0% nu câștigi nimic, oricât ai pune.</span>') + foot;
    const bal = FC.savingsBalance(S) || 0, have = FC.savCalcEarn(bal, apr, tax)[per];
    return box('<span class="small muted">Ca să câștigi ' + lei(want, want % 1 ? 2 : 0) + ' ' + perTxt + ', net, îți trebuie în cont</span><span class="big m" style="font-size:34px">' + lei(Math.ceil(need), 0) + '</span>' +
      (bal ? kv('Ai acum', lei(bal, 0)) + (bal < need ? kv('Îți mai lipsesc', lei(Math.ceil(need - bal), 0)) : '') + kv('Acum câștigi ' + perTxt, '<span class="green">+' + fmt(have, have < 1 ? 3 : 2) + ' lei</span>') : '')) + foot;
  }
  function savCalcFoot() {
    const s = S.settings.savings, apr = num(UI.form.rate) / 100;
    return (apr >= 0 && Math.abs(apr - s.apr) > 1e-9 ? '<button type="button" class="link small" data-a="calcSet" data-k="rate" data-v="' + numIn(+(s.apr * 100).toFixed(4)) + '" style="min-height:0;align-self:flex-start">Revin la dobânda contului (' + fmt(s.apr * 100, 2) + '%)</button>' : '') +
      '<span class="tiny muted" style="line-height:1.5">Aceeași regulă ca la contul tău: dobândă calculată zilnic, primită pe ' + (s.payDay || 1) + ' ale lunii și adăugată la sold, cu impozitul deja reținut. Ce schimbi aici nu modifică contul.</span>';
  }
  function seg2(k, opts, hide) {
    if (hide) return '';
    return '<div class="seg" style="grid-template-columns:repeat(' + opts.length + ',minmax(0,1fr))">' + opts.map((o) => '<button type="button" class="' + (UI.form[k] === o[0] ? 'on' : '') + '" data-a="calcSet" data-k="' + k + '" data-v="' + o[0] + '">' + o[1] + '</button>').join('') + '</div>';
  }
  function sheetHTML() {
    const s = UI.sheet, A = UI.args || {}, F = UI.form;
    if (!s) return '';
    if (s === 'add') return addSheet();
    if (s === 'txInfo') { const t = S.tx.find((x) => x.id === A.id); return t ? editInfoSheet(t) : ''; }
    if (s === 'deposit') {
      const ref = F.ref, usdV = num(F.usd) || 0, leiV = num(F.lei) || 0;
      const fee = S.settings.binance.cardFee, rec = usdV * (1 - fee);
      let prev = '';
      if (usdV > 0) {
        prev = '<div class="card col" style="gap:6px">' + kv('Intră în ' + esc(EXCH()), usd(rec)) + kv('Fee ' + esc(EXCH()) + ' (' + fmt(fee * 100, 1) + '%)', usd(usdV - rec)) +
          (ref ? kv('Curs BCE din ziua aleasă', fmt(ref, 4) + ' lei/$') : kv('Curs BCE', F.refLoading ? 'se încarcă…' : 'indisponibil acum')) +
          (ref && leiV ? kv('Banca a luat', lei(leiV - usdV * ref, 2) + ' (' + fmt((leiV / (usdV * ref) - 1) * 100, 2) + '%)') + kv('Cost total real', lei(leiV - rec * ref, 2) + ' (' + fmt((1 - rec * ref / leiV) * 100, 2) + '%)') : '') + '</div>';
      }
      return formSheet((A.edit ? 'Modific depunerea în ' : 'Depunere în ') + EXCH(),
        '<div class="grid2">' + field('Sumă trimisă ($)', 'usd', F.usd || '', 'inputmode="decimal" data-live="usd" required') + field('Lei plecați din ' + esc(BANK()) + ' (din SMS)', 'lei', F.lei || '', 'inputmode="decimal" data-live="lei" placeholder="opțional"') + '</div>' +
        '<div class="field"><label for="f_date">Data</label><input id="f_date" class="input" type="datetime-local" name="date" value="' + esc(F.date || FC.localISO()) + '" data-live="date"></div><div id="livePreview">' + prev + '</div>' +
        '<span class="small muted" style="line-height:1.5">Banii pleacă din fondul ' + S.settings.binance.cryptoFund + '. Dacă nu scrii lei, îi estimez după cursul BCE; corectezi oricând.</span>' + editDel(), A.edit ? 'Salvează modificarea' : 'Salvează depunerea', 'deposit');
    }
    if (s === 'trade') {
      const side = F.side || A.side || 'buy';
      const cv = FC.cryptoReplay(S);
      const held = Object.keys(cv.coins).filter((c) => cv.coins[c].qty > 1e-12);
      const usdV = num(F.usd) || 0, b = S.settings.binance;
      const feeRate = b.tradeFee * (b.payFeeInBnb ? 1 - b.bnbDiscount : 1);
      return formSheet((A.edit ? 'Modific ' + (side === 'buy' ? 'cumpărarea' : 'vânzarea') : side === 'buy' ? 'Cumpărare' : 'Vânzare'),
        '<div class="seg" style="grid-template-columns:1fr 1fr"><button type="button" class="' + (side === 'buy' ? 'on' : '') + '" data-a="formSet" data-k="side" data-v="buy">Cumpăr</button><button type="button" class="' + (side === 'sell' ? 'on' : '') + '" data-a="formSet" data-k="side" data-v="sell">Vând</button></div>' +
        '<div class="field"><label for="f_coin">Moneda</label><input id="f_coin" class="input" name="coin" list="coins" autocapitalize="characters" value="' + esc(F.coin || '') + '" data-live="coin" placeholder="BTC, ETH, LINK" required><datalist id="coins">' + held.map((c) => '<option value="' + c + '">').join('') + '</datalist></div>' +
        '<div class="grid2">' + field('Cantitate', 'qty', F.qty || '', 'inputmode="decimal" data-live="qty" required') + field(side === 'buy' ? 'Total plătit ($)' : 'Total primit ($)', 'usd', F.usd || '', 'inputmode="decimal" data-live="usd" required') + '</div>' +
        '<div id="livePreview2">' + pctRow(side, F.coin, A.edit) + '</div>' +
        '<div id="livePreview">' + (usdV ? '<div class="card col" style="gap:6px">' + kv('Fee (' + fmt(feeRate * 100, 3) + '%' + (b.payFeeInBnb ? ', în BNB' : '') + ')', usd(usdV * feeRate)) + (F.qty ? kv('Preț pe bucată', usd(usdV / num(F.qty))) : '') + '</div>' : '') + '</div>' +
        '<div class="field"><label for="f_date">Data</label><input id="f_date" class="input" type="datetime-local" name="date" value="' + esc(F.date || FC.localISO()) + '" data-live="date"></div>' + editDel(), A.edit ? 'Salvează modificarea' : 'Salvează', 'trade');
    }
    if (s === 'withdraw') return formSheet(A.edit ? 'Modific retragerea' : 'Retragere în lei', '<div class="grid2">' + field('Dolari scoși ($)', 'usd', F.usd || '', 'inputmode="decimal" data-live="usd" required') + field('Lei intrați în ' + esc(BANK()), 'lei', F.lei || '', 'inputmode="decimal" data-live="lei" required') + '</div>' +
      (function () { const av = FC.convertAvailable(S, 'USDT', A.edit); return av > 0.005 ? '<div class="row" style="gap:14px;margin-top:-6px"><span class="tiny muted">Ai ' + usd(av) + ' liberi</span><button type="button" class="link small" data-a="maxSet" data-k="usd" data-v="' + esc(numIn(+av.toFixed(2))) + '" style="min-height:0">Max</button></div>' : ''; })() +
      '<div class="field"><label for="f_fund">În fondul</label><select id="f_fund" class="input" name="fund">' + FUNDS().map((f) => '<option ' + (f === (F.fund || S.settings.binance.cryptoFund) ? 'selected' : '') + '>' + f + '</option>').join('') + '</select></div>' + dateField(F.date) + editDel(), A.edit ? 'Salvează modificarea' : 'Salvează retragerea', 'withdraw');
    if (s === 'earnFix') {
      const e = FC.earnSummary(S).find((x) => x.id === A.id); if (!e) return '';
      return formSheet(e.coin + ' în Earn', '<div class="card col" style="gap:6px">' + kv('Pus inițial / la ultima corectură', qty(e.qty)) + kv('Estimat acum', qty(+e.qtyNow.toFixed(8))) + kv('Recompense de la ' + e.start.split('-').reverse().join('.'), '+' + qty(+e.estReward.toFixed(8))) + '</div>' +
        field('Cât ai acum în Earn (din aplicația ' + esc(EXCH()) + ')', 'qty', '', 'inputmode="decimal" required placeholder="' + (+e.qtyNow.toFixed(8)) + '"') +
        '<label class="field">Motiv<select class="input" name="mode"><option value="correction">Corectură de sold / import (fără venit)</option><option value="transfer">Am mutat monede între Spot și Earn</option><option value="reward">Diferența este numai recompensă primită</option></select></label><span class="small muted">Scrie soldul final. Transferurile și corecturile nu sunt venit. Monedele puse în Earn trebuie să existe deja în portofoliu. Pentru recompense alege explicit ultima opțiune.</span>' +
        '<input type="hidden" name="id" value="' + esc(e.id) + '">' +
        '<button type="button" class="btn danger block" data-a="earnStop" data-id="' + e.id + '">Am scos tot din Earn</button>', 'Salvează suma reală', 'earnFix');
    }
    if (s === 'earnAuto') {
      const c = A.id, f = S.earn.find((e) => e.active !== false && e.type !== 'locked' && e.coin === c), sp = FC.earnSpot(S, c);
      return formSheet('Auto-subscribe ' + (c === 'USDT' ? 'USDT / USDC' : c), '<span class="small soft" style="line-height:1.5">Mut acum în Earn Flexible ce ai liber în Spot (' + qty(+Math.max(0, sp.free).toFixed(8)) + ' ' + esc(c) + '). De acum, orice cumpărare de ' + esc(c) + ' intră singură în Earn, iar recompensa zilnică se adaugă la suma care produce.</span>' +
        field('APR Flexible de pe ' + esc(EXCH()) + ' (%)', 'apr', f ? fmt(f.apr * 100, 2) : '', 'inputmode="decimal" required') + '<input type="hidden" name="coin" value="' + esc(c) + '">' +
        '<span class="tiny muted">APR-ul îl vezi în ' + esc(EXCH()) + ' la Earn → Simple Earn → ' + esc(c) + '. Dacă se schimbă, îl actualizezi tot de aici.</span>', 'Pornesc auto-subscribe', 'earnAuto');
    }
    if (s === 'reward') return formSheet('Altă recompensă (airdrop, Launchpool)', '<div class="grid2">' + field('Moneda', 'coin', '', 'autocapitalize="characters" required') + field('Cantitate primită', 'qty', '', 'inputmode="decimal" required') + '</div>' + dateField(), 'Adaugă', 'reward');
    if (s === 'earnAdd') return formSheet('Pun în Earn', '<div class="grid2">' + field('Moneda', 'coin', '', 'autocapitalize="characters" required') + field('Cantitate', 'qty', '', 'inputmode="decimal" required') + '</div>' +
      '<div class="field"><label for="f_type">Tip</label><select id="f_type" class="input" name="type"><option value="flexible">Flexible</option><option value="locked">Locked</option></select></div>' +
      '<div class="grid2">' + field('APR (%)', 'apr', '', 'inputmode="decimal" required') + field('Până la (doar Locked)', 'end', '', 'type="date"') + '</div>' + field('Din data', 'start', FC.localISO().slice(0, 10), 'type="date"'), 'Salvează', 'earnAdd');
    if (s === 'dep') {
      const d = A.id ? (S.deposits || []).find((x) => x.id === A.id) : null;
      const months = +F.months || 12, payout = F.payout || 'maturity';
      const canMonthly = FC.depositRate(S, months, 'monthly') != null;
      const end = F.end || FC.addMonths(F.start || FC.localISO().slice(0, 10), months);
      const apr = num(F.apr) / 100, amt = num(F.amount);
      const taxP = num(F.tax) >= 0 && F.tax !== '' ? num(F.tax) / 100 : 0.10;
      const prev = amt > 0 && apr >= 0 && (F.start || FC.localISO().slice(0, 10)) < end ? FC.depositInterest({ amount: amt, apr, tax: taxP, start: F.start || FC.localISO().slice(0, 10), end }) : null;
      const seg = (k, opts) => '<div class="seg" style="grid-template-columns:repeat(' + opts.length + ',minmax(0,1fr))">' + opts.map((o) => '<button type="button" class="' + (String(F[k] || '') === String(o[0]) ? 'on' : '') + '" data-a="depSet" data-k="' + k + '" data-v="' + o[0] + '">' + o[1] + '</button>').join('') + '</div>';
      return formSheet(d ? 'Modific depozitul' : 'Depozit nou',
        field('Nume', 'name', F.name || 'Depozit BT', 'autocomplete="off" data-live="name"') + field('Sumă (lei)', 'amount', F.amount || '', 'inputmode="decimal" data-live="amount" required') +
        '<div class="field"><label>Perioada</label>' + seg('months', [[1, '1 l'], [3, '3 l'], [6, '6 l'], [12, '12 l'], [24, '24 l'], [36, '36 l']]) + '</div>' +
        '<div class="field"><label>Dobânda</label>' + seg('payout', canMonthly ? [['maturity', 'La scadență'], ['monthly', 'Lunar']] : [['maturity', 'La scadență']]) + '</div>' +
        '<div class="grid2">' + field('Dobândă pe an (%)', 'apr', F.apr || '', 'inputmode="decimal" data-live="apr" required') + field('Impozit (%)', 'tax', F.tax || '10', 'inputmode="decimal" data-live="tax"') + '</div>' +
        '<div class="grid2">' + field('Constituit pe', 'start', F.start || FC.localISO().slice(0, 10), 'type="date" data-live="start"') + field('Data dobânzii (scadența)', 'end', end, 'type="date" data-live="end"') + '</div>' +
        '<div id="livePreview">' + (prev ? '<div class="card col" style="gap:6px">' + kv('Zile', String(prev.days)) + kv('Dobândă brută', cm(prev.gross, 2)) + kv('Dobândă netă la scadență', '<span class="green">+' + cm(prev.net, 2) + '</span>') + '</div>' : '') + '</div>' +
        (d ? '' : '<div class="field"><label for="f_fund">Banii pleacă din fondul</label><select id="f_fund" class="input" name="fund">' + FUNDS().map((f) => '<option ' + (f === (F.fund || S.settings.savings.fund) ? 'selected' : '') + '>' + f + '</option>').join('') + '</select></div>') +
        '<label class="switch"><span>Se prelungește la scadență</span><input type="checkbox" name="autoRenew"' + (F.autoRenew ? ' checked' : '') + '></label>' +
        '<span class="tiny muted" style="line-height:1.5">Dobânda și scadența sunt completate după grila ' + esc((S.settings.depositRates || {}).bank || 'BT') + '; schimbă-le dacă în aplicația băncii scrie altceva.</span>' +
        (d ? '<button type="button" class="btn danger block" data-a="depDel" data-id="' + d.id + '">Șterg depozitul</button>' : ''), d ? 'Salvează modificarea' : 'Adaug depozitul', 'dep');
    }
    if (s === 'depClose') {
      const d = (S.deposits || []).find((x) => x.id === A.id); if (!d) return '';
      const date = F.date || (FC.localISO().slice(0, 10) < d.end ? FC.localISO().slice(0, 10) : d.end);
      const calc = FC.depositInterest(d, date).net, renew = F.action === 'renew';
      return formSheet('Închid ' + d.name, '<div class="card col" style="gap:6px">' + kv('Suma', cm(d.amount, 2)) + kv('Dobânda netă calculată', cm(calc, 2)) + (date < d.end ? '<span class="tiny" style="color:var(--amber)">Înainte de scadență banca de obicei nu plătește dobânda. Scrie ce ai primit, chiar și 0.</span>' : '') + '</div>' +
        '<div class="grid2">' + field('Dobânda netă primită (lei)', 'interest', F.interest != null ? F.interest : String(calc).replace('.', ','), 'inputmode="decimal" required') + field('Data', 'date', date, 'type="date"') + '</div>' +
        '<div class="seg" style="grid-template-columns:1fr 1fr"><button type="button" class="' + (!renew ? 'on' : '') + '" data-a="depSet" data-k="action" data-v="withdraw">Retrag în fond</button><button type="button" class="' + (renew ? 'on' : '') + '" data-a="depSet" data-k="action" data-v="renew">Prelungesc</button></div>' +
        (renew ? '<label class="switch"><span>Dobânda rămâne în depozit</span><input type="checkbox" name="capitalize"' + (F.capitalize !== false ? ' checked' : '') + '></label>' + field('Dobânda nouă pe an (%)', 'apr', F.apr || fmt(((FC.depositRate(S, d.months, d.payout) != null ? FC.depositRate(S, d.months, d.payout) : d.apr)) * 100, 2), 'inputmode="decimal"') : '') +
        '<div class="field"><label for="f_fund">' + (renew ? 'Dobânda plătită ajunge în' : 'Banii ajung în fondul') + '</label><select id="f_fund" class="input" name="fund">' + FUNDS().map((f) => '<option ' + (f === d.fund ? 'selected' : '') + '>' + f + '</option>').join('') + '</select></div>', renew ? 'Prelungesc depozitul' : 'Închid și retrag', 'depClose');
    }
    if (s === 'savDep') return formSheet('Depun în economii', field('Sumă (lei)', 'amount', '', 'inputmode="decimal" required') + dateField() + '<span class="small muted">Banii pleacă din fondul ' + S.settings.savings.fund + '.</span>', 'Depun', 'savDep');
    if (s === 'savWd') return formSheet('Retrag din economii', field('Sumă (lei)', 'amount', F.amount || '', 'inputmode="decimal" data-live="amount" required') +
      (function () { const b = FC.savingsBalance(S); return b > 0 ? '<div class="row" style="gap:14px;margin-top:-6px"><span class="tiny muted">Ai ' + lei(b, 2) + '</span><button type="button" class="link small" data-a="maxSet" data-k="amount" data-v="' + esc(numIn(b)) + '" style="min-height:0">Tot</button></div>' : ''; })() +
      '<div class="field"><label for="f_fund">În fondul</label><select id="f_fund" class="input" name="fund">' + FUNDS().map((f) => '<option ' + (f === S.settings.savings.fund ? 'selected' : '') + '>' + f + '</option>').join('') + '</select></div>' + dateField(), 'Retrag', 'savWd');
    if (s === 'fundFix') {
      const b = FC.balances(S);
      return formSheet('Corectez soldurile', '<span class="small soft" style="line-height:1.5">Scrie soldul real al fiecărui fond. Diferența se salvează ca o corectură în istoric, fără să apară la venituri sau cheltuieli.</span>' +
        FUNDS().map((f) => '<div class="row" style="gap:10px">' + fundBadge(f) + '<span class="grow" style="flex:1;min-width:0">' + esc(f) + '<span class="tiny muted" style="display:block">acum ' + fmt(b[f], 2) + ' lei</span></span><input class="input" style="width:130px" name="f_' + esc(f) + '" inputmode="decimal" placeholder="' + fmt(b[f], 2) + '" aria-label="Sold real ' + esc(f) + '"></div>').join(''), 'Salvează soldurile', 'fundFix');
    }
    if (s === 'cryptoFix') {
      const cv = FC.cryptoValue(S);
      const row = (c) => '<div class="col" style="gap:6px;padding:10px 0;border-bottom:1px solid var(--line)"><span style="font-weight:600">' + esc(c.coin) + '</span>' +
        '<div class="grid2"><label class="col" style="gap:4px"><span class="tiny muted">Cantitate</span><input class="input" name="q_' + esc(c.coin) + '" inputmode="decimal" placeholder="' + (+c.qty.toFixed(8)) + '"></label><label class="col" style="gap:4px"><span class="tiny muted">Preț mediu ($)</span><input class="input" name="p_' + esc(c.coin) + '" inputmode="decimal" placeholder="' + (+c.avgUsd.toFixed(4)) + '"></label></div></div>';
      return formSheet('Corectez crypto', '<span class="small soft" style="line-height:1.5">Completează doar ce nu se potrivește cu ' + esc(EXCH()) + '. Cantitatea e totalul, inclusiv ce ai în Earn. Prețul mediu e opțional.</span>' +
        cv.list.filter((c) => c.coin !== 'USDT' && c.coin !== 'USDC').map(row).join('') +
        '<h3>Monedă care lipsește</h3><div class="grid3"><input class="input" name="nc" autocapitalize="characters" placeholder="ex. DOT" aria-label="Monedă nouă"><input class="input" name="nq" inputmode="decimal" placeholder="Cantitate" aria-label="Cantitate"><input class="input" name="np" inputmode="decimal" placeholder="Preț mediu $" aria-label="Preț mediu"></div>' +
        field('Dolari liberi, USDT/USDC (acum ' + usd(cv.stableUsd) + ')', 'stable', '', 'inputmode="decimal" placeholder="' + (+cv.stableUsd.toFixed(2)) + '"') +
        field('Total lei băgați în crypto (acum ' + lei(Math.round(cv.netInvestedLei)) + ')', 'invLei', '', 'inputmode="decimal" placeholder="' + Math.round(cv.netInvestedLei) + '"') +
        '<span class="tiny muted" style="line-height:1.5">„Total lei băgați” e baza pentru plus sau minus. Pune-l ultimul, după monede, ca să rămână exact cifra ta.</span>', 'Salvează corecturile', 'cryptoFix');
    }
    if (s === 'savSetup') {
      const s0 = S.settings.savings, st = S.savings.find((e) => e.kind === 'set');
      return formSheet('Contul de economii', '<span class="small soft" style="line-height:1.5">Pui datele o singură dată; de aici aplicația calculează zilnic dobânda. Dacă reconfigurezi, soldul de pornire și dobânzile se refac (depunerile și retragerile rămân).</span>' +
        '<div class="grid2">' + field('Ziua plății dobânzii', 'payDay', s0.payDay || 1, 'inputmode="numeric" required') + field('De când ai contul', 'start', st ? st.date.slice(0, 10) : '', 'type="date" required') + '</div>' +
        '<div class="grid2">' + field('Cât ai depus (lei)', 'principal', st ? st.amount : '', 'inputmode="decimal" required') + field('Dobândă primită până acum (net)', 'received', '', 'inputmode="decimal" placeholder="0"') + '</div>' +
        '<div class="grid2">' + field('Dobânda pe an (%)', 'apr', fmt(s0.apr * 100, 2), 'inputmode="decimal" required') + field('Impozit (%)', 'tax', Math.round(s0.tax * 100), 'inputmode="decimal" required') + '</div>' +
        '<label class="switch"><span>Banii au plecat din fondul ' + esc(s0.fund) + ' (îi scad acum)</span><input type="checkbox" name="fromFund"></label>' +
        '<span class="tiny muted" style="line-height:1.5">Lasă nebifat dacă depunerea e deja scăzută din fonduri (de exemplu în importul din Google Sheets).</span>', 'Salvează', 'savSetup');
    }
    if (s === 'savInt') {
      const e = S.savings.find((x) => x.id === A.id); if (!e) return '';
      const pd = new Date(e.date);
      return formSheet('Dobânda din ' + pd.getDate() + ' ' + MONTHS[pd.getMonth()], '<span class="small soft" style="line-height:1.5">' + (e.est ? 'Am estimat ' + lei(e.amount, 2) + ' net. ' : '') + 'Scrie suma netă care a intrat în cont (după impozit), din aplicația băncii.</span>' +
        field('Dobândă primită (lei, net)', 'amount', e.est ? '' : e.amount, 'inputmode="decimal" required placeholder="' + fmt(e.amount, 2) + '"') +
        '<input type="hidden" name="id" value="' + esc(e.id) + '">', 'Salvează', 'savInt');
    }
    if (s === 'savCalc') return savCalcSheet();
    if (s === 'incCalc') return incCalcSheet();
    if (s === 'convert') return convertSheet();
    if (s === 'earnImport') return earnImportSheet();
    if (s === 'earnDone') return earnDoneSheet();
    if (s === 'earnFail') return sheetWrap('Importul nu s-a făcut', '<div class="col" style="gap:12px"><span class="small soft" style="line-height:1.5">Nu s-a schimbat nimic. Motivul:</span><div class="card"><span class="small">' + esc(UI.args.msg) + '</span></div><span class="tiny muted">Trimite-mi o captură cu mesajul ca să-l repar.</span></div>', { cancel: 'Închide' });
    if (s === 'inbox') return inboxSheet();
    if (s === 'payRule') return payRuleSheet();
    if (s === 'savSet') return formSheet('Soldul real din cont', field('Sold acum (lei)', 'amount', FC.savingsBalance(S) || '', 'inputmode="decimal" required') + '<span class="small muted" style="line-height:1.5">Pui cifra din aplicația băncii. Nu mută bani din fonduri, doar corectează soldul.</span>', 'Salvează', 'savSet');
    if (s === 'cashAdd') return formSheet('Pușculița', '<div class="field"><label for="f_d">Ce pui</label><select id="f_d" class="input" name="denom">' + S.settings.denoms.map((d) => '<option value="' + d.id + '">' + d.label + '</option>').join('') + '</select></div>' +
      '<div class="grid2">' + field('Câte (sau câți €)', 'count', '', 'inputmode="decimal" required') + '<div class="field"><label for="f_dir">Operație</label><select id="f_dir" class="input" name="dir"><option value="1">Pun deoparte</option><option value="-1">Scot</option></select></div></div>' +
      '<span class="small muted" style="line-height:1.5">Nu schimbă soldul fondurilor. Aplicația împarte singură cash-ul: întâi ' + S.settings.cashOrder.join(', apoi ') + '.</span>', 'Salvează', 'cashAdd');
    if (s === 'eurExchange') { const eurIt = FC.cashSummary(S).items.find((i) => i.cur === 'EUR'); const held = eurIt ? eurIt.count : 0; return formSheet('Schimb euro în lei', '<span class="small soft">Ai ' + fmt(held) + ' € în pușculiță.</span><div class="grid2">' + field('Euro schimbați', 'eur', held || '', 'inputmode="decimal" required') + field('Lei primiți', 'lei', '', 'inputmode="decimal" required') + '</div><span class="small muted" style="line-height:1.5">Diferența față de ' + S.settings.eurRate + ' lei/€ intră la ' + esc(S.settings.eurGainType) + '.</span>', 'Schimb', 'eurExchange'); }
    if (s === 'recEdit') {
      const r = S.recurring.find((x) => x.id === A.id) || { day: 1, amount: '', cat: 'Abonamente', note: '', active: true };
      return formSheet(A.id ? 'Plată recurentă' : 'Plată recurentă nouă', field('Nume', 'note', r.note, 'required placeholder="YouTube Premium"') +
        '<div class="grid2">' + field('Sumă (lei)', 'amount', r.amount, 'inputmode="decimal" required') + field('Ziua din lună', 'day', r.day, 'inputmode="numeric" required') + '</div>' +
        '<div class="field"><label for="f_cat">Categorie</label><select id="f_cat" class="input" name="cat">' + S.settings.categories.map((c) => '<option ' + (c === r.cat ? 'selected' : '') + '>' + esc(c) + '</option>').join('') + '</select></div>' +
        '<label class="switch"><span>Activă</span><input type="checkbox" name="active" ' + (r.active ? 'checked' : '') + '></label>' +
        '<input type="hidden" name="id" value="' + esc(A.id || '') + '">' + (A.id ? '<button type="button" class="btn danger block" data-a="recDel" data-id="' + A.id + '">Șterge plata</button>' : ''), 'Salvează', 'recEdit');
    }
    if (s === 'goalEdit') {
      const g = (S.goals || []).find((x) => x.id === A.id) || { name: '', target: '', fund: FUNDS().find((f) => /chizi/.test(f)) || FUNDS()[0], by: '' };
      const pr = A.id ? FC.goalProgress(S, g) : null;
      return formSheet(A.id ? 'Obiectiv' : 'Obiectiv nou', field('Ce vrei', 'name', g.name, 'required placeholder="Dronă nouă"') +
        '<div class="grid2">' + field('Cât costă (lei)', 'target', g.target, 'inputmode="decimal" required') + field('Până când (opțional)', 'by', g.by || '', 'type="date"') + '</div>' +
        '<div class="field"><label for="f_gf">Din fondul</label><select id="f_gf" class="input" name="fund">' + FUNDS().map((f) => '<option ' + (f === g.fund ? 'selected' : '') + '>' + esc(f) + '</option>').join('') + '</select></div>' +
        (pr ? '<div class="card col" style="gap:6px">' + kv('Strâns', lei(pr.have, 2)) + kv('Mai ai de strâns', lei(pr.left, 2)) + (pr.perMonth != null ? kv('Pe lună', lei(Math.ceil(pr.perMonth))) : '') + '</div>' : '') +
        '<span class="small muted" style="line-height:1.5">Progresul vine din soldul fondului. Dacă ai mai multe obiective pe același fond, banii merg întâi la primul creat.</span>' +
        '<input type="hidden" name="id" value="' + esc(A.id || '') + '">' +
        (A.id ? '<button type="button" class="btn block" data-a="goalDone" data-id="' + A.id + '">' + (g.done ? 'Nu e încă atins' : 'L-am atins / l-am cumpărat') + '</button><button type="button" class="btn danger block" data-a="goalDel" data-id="' + A.id + '">Șterge obiectivul</button>' : ''), 'Salvează', 'goalEdit');
    }
    if (s === 'export') {
      const d = daysSince(S.settings.lastExport);
      return sheetWrap('Export', '<span class="small soft" style="line-height:1.5">' + (d == null ? 'Nu ai făcut încă niciun export.' : 'Ultimul export acum ' + d + ' zile.') + ' Din fereastra care se deschide alegi „Salvează în Fișiere” sau Google Drive.</span>' +
        '<button class="btn primary block" data-a="exportEnc">' + ic('shield', 18, 2) + 'Backup cu parolă (recomandat)</button>' +
        '<button class="btn block" data-a="exportJson">' + ic('down', 18, 2) + 'Backup fără parolă</button>' +
        '<button class="btn block" data-a="exportXlsx">' + ic('down', 18, 2) + 'Excel (de citit pe PC, fără parolă)</button>' +
        '<span class="tiny muted" style="line-height:1.5">Backup-ul cu parolă e criptat pe telefon (AES-256) înainte să plece spre Drive. Fără parolă nu-l poate citi nimeni, nici tu: dacă o uiți, fișierul nu mai poate fi deschis.</span>', { cancel: 'Închide' });
    }
    return '';
  }

  /* ================= randare ================= */
  function tabbar() {
    const t = (id, label, icon) => '<button class="' + (UI.tab === id && !UI.page ? 'on' : '') + '" data-a="tab" data-t="' + id + '"' + (UI.tab === id && !UI.page ? ' aria-current="page"' : '') + '>' + ic(icon) + label + '</button>';
    return '<nav class="tabbar" aria-label="Navigare">' + t('home', 'Acasă', 'home') + t('funds', 'Fonduri', 'funds') +
      '<button class="plus" data-a="add" aria-label="Adaugă tranzacție">' + ic('plus', 24, 2.2) + '</button>' + t('invest', 'Investiții', 'invest') + t('stats', 'Statistici', 'stats') + '</nav>';
  }
  let lastKey = '', lastSheetName = null;
  function render() {
    applyTheme();
    document.body.classList.toggle('discreet', !!S.settings.discreet);
    const key = UI.page || UI.tab;
    const oldSheet = document.querySelector('.sheet');
    const sheetScroll = oldSheet ? oldSheet.scrollTop : 0;
    const active = document.activeElement && document.activeElement.id;
    const y = window.scrollY;
    let main;
    if (!S.settings.setupDone) main = setupPage();
    else if (UI.page === 'cryptoHistory') main = cryptoHistoryPage();
    else if (UI.page === 'history') main = historyPage();
    else if (UI.page === 'settings') main = settingsPage();
    else if (UI.tab === 'funds') main = fundsScreen();
    else if (UI.tab === 'invest') main = investScreen();
    else if (UI.tab === 'stats') main = statsScreen();
    else main = homeScreen();
    UI.stay = !!(oldSheet && lastSheetName === UI.sheet);
    if (UI.stay && !UI.full && UI.slideFrom == null && UI.sheet !== 'add') {
      updateLivePreview();
      return;
    }
    $app.innerHTML = main + (S.settings.setupDone ? tabbar() : '') + sheetHTML();
    setupCoinSuggestions();
    lastSheetName = UI.sheet; UI.slideFrom = null; UI.stay = false; UI.full = false;
    if (key !== lastKey) window.scrollTo(0, 0); else window.scrollTo(0, y);
    if (lastKey && key !== lastKey && !UI.sheet) {
      $app.querySelector('.screen')?.classList.add('screen-enter');
    }
    lastKey = key;
    const ns = document.querySelector('.sheet');
    if (ns && oldSheet) ns.scrollTop = sheetScroll;
    if (active && (active === 'q')) { const el = document.getElementById(active); if (el) { el.focus(); el.setSelectionRange(el.value.length, el.value.length); } }
  }

  /* ================= acțiuni ================= */
  function openSheet(name, args) { UI.sheet = name; UI.args = args || {}; UI.form = Object.assign({}, args || {}); render(); }
  function closeSheet() { UI.sheet = null; UI.args = {}; UI.add = null; UI.form = {}; render(); }
  function commit(msg) { try { FC.earnAutoSync(S); } catch (e) { /* auto-subscribe nu blochează salvarea */ } save(); FC.snapshot(S); save(); if (msg) toast(msg); }

  let checkingUpdate = false;
  async function checkAppUpdate(button) {
    if (checkingUpdate) return;
    checkingUpdate = true;
    button.disabled = true;
    button.textContent = 'Verific…';
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15000);
    try {
      if (!navigator.onLine) throw new Error('Conectează-te la internet pentru actualizare.');
      const response = await fetch('sw.js?update-check=' + Date.now(), {cache:'no-store', signal:controller.signal});
      if (!response.ok) throw new Error('Actualizarea nu este disponibilă momentan.');
      const source = await response.text();
      const version = source.match(/const VERSION = 'fonduri-v?([^']+)'/);
      if (!version) throw new Error('Nu am putut verifica versiunea disponibilă.');
      if ('serviceWorker' in navigator) {
        const registration = await navigator.serviceWorker.getRegistration();
        if (registration) {
          await registration.update();
          const worker = registration.installing || registration.waiting;
          if (worker) await new Promise((resolve, reject) => {
            const timer = setTimeout(() => finish(new Error('Actualizarea durează mai mult. Încearcă din nou.')), 20000);
            function finish(error) {
              clearTimeout(timer);worker.removeEventListener('statechange', changed);
              if (error) reject(error); else resolve();
            }
            function changed() {
              if (worker.state === 'activated') finish();
              else if (worker.state === 'redundant') finish(new Error('Descărcarea versiunii a eșuat. Încearcă din nou.'));
            }
            worker.addEventListener('statechange', changed);
            worker.postMessage({type:'SKIP_WAITING'});
            changed();
          });
        }
      }
      if (version[1] === APP_VERSION) { toast('Ai deja cea mai recentă versiune, ' + APP_VERSION + '.'); return; }
      localStorage.setItem(KEY, JSON.stringify(S));
      location.reload();
    } catch (error) {
      toast(error.name === 'AbortError' ? 'Verificarea a durat prea mult. Încearcă din nou.' : error.message, true);
    } finally {
      clearTimeout(timeout); checkingUpdate = false;
      button.disabled = false;button.textContent = 'Verifică actualizări';
    }
  }

  /* Orașul DSL: sincronizare automată (1.12.0) */
  function cityBody() {
    const c = window.cityStatus ? window.cityStatus() : {};
    const when = (t) => t ? new Date(t).toLocaleString('ro-RO', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '—';
    let h;
    if (c.u && c.id) {
      h = '<p class="small">Asociat. Portofoliul se trimite singur când deschizi Fonduri, dacă Tailscale e pornit. Nu-ți cere nicio confirmare.</p>' +
        '<p class="small"><b>Ultima sincronizare:</b> ' + esc(when(c.lastOk)) + (c.lastErr ? '<br><span class="muted">Ultima încercare: ' + esc(c.lastErr) + '</span>' : '') + '</p>' +
        '<button class="btn primary block" data-a="citySyncNow">Trimite acum</button>' +
        '<button class="btn" data-a="cityUnpair">Dezasociază acest telefon</button>';
    } else {
      h = '<p class="small">În aplicația orașului: Setări → Fonduri → Generează cheia de asociere. Copiaz-o, lipește-o aici și apasă Asociază. Cu Tailscale pornit, de acum portofoliul se trimite singur când deschizi Fonduri.</p>' +
        '<input class="input" id="cityKey" placeholder="Cheia din oraș (ORAS2.…)" autocomplete="off" autocapitalize="off" spellcheck="false">' +
        '<button class="btn primary block" data-a="cityPair">Asociază</button>';
    }
    return h + '<details class="small muted"><summary>Sincronizarea veche prin QR</summary><p class="small muted">Merge doar pe același Wi-Fi. Orașul nu mai ascultă pe Wi-Fi, deci QR-ul nu mai funcționează.</p><button class="btn block" data-a="syncCity">Scanează QR-ul din oraș</button>' +
      (localStorage.getItem('fonduri.receiver.v1') ? '<button class="btn" data-a="forgetCity">Uit cheia acestui PC</button>' : '') + '</details>';
  }
  var citySoonT;
  function citySync(force) { if (window.citySyncAuto && (unlocked || !S.settings.lock.enabled)) return window.citySyncAuto(force).then((r) => { cityPull(); return r; }); return Promise.resolve({ ok: false, skip: true }); }
  /* plățile din Apple Pay, păstrate de oraș până le iau: le pun în tranzacții sau în De aprobat, apoi confirm primirea */
  let pulling = false;
  async function cityPull() {
    if (!window.cityInbox || pulling) return; pulling = true;
    try {
      const P = S.settings.pay, cfg = JSON.stringify({ card: P.mainCard, auto: P.rules.filter((x) => x.auto).map((x) => x.m) });
      const r = await window.cityInbox([], cfg); if (!r || !r.ok || !Array.isArray(r.items) || !r.items.length) return;
      const res = FC.payIngest(S, r.items); commit();
      await window.cityInbox(r.items.map((x) => String(x.id || '')).filter(Boolean), cfg).catch(() => {});
      const a = res.auto.length, p = res.pending.length;
      if (a || p) toast([a ? a + (a === 1 ? ' plată trecută' : ' plăți trecute') : '', p ? p + ' de aprobat' : ''].filter(Boolean).join(', '));
      render();
    } catch (e) { /* orașul nu răspunde: încerc la următoarea deschidere */ } finally { pulling = false; }
  }
  function citySoon() { clearTimeout(citySoonT); citySoonT = setTimeout(() => citySync(false), 60000); }

  const actions = {
    cityPair: async (_, button) => {
      const v = (document.getElementById('cityKey') || {}).value;
      button.disabled = true;
      try { await window.cityPair(v); toast('Asociat cu orașul'); const r = await citySync(true); if (r && r.ok) toast('Sincronizat cu orașul'); render(); }
      catch (e) { toast(e.message, true); }
      finally { button.disabled = false; }
    },
    citySyncNow: async (_, button) => {
      button.disabled = true; button.textContent = 'Se trimite…';
      const r = await citySync(true);
      toast(r && r.ok ? (r.msg || 'Sincronizat cu orașul') : ((r && r.msg) || 'Nu s-a putut trimite.'), !(r && r.ok));
      render();
    },
    cityUnpair: () => ask('Dezasociezi telefonul de oraș? Sincronizarea automată se oprește până îl asociezi din nou.', 'Dezasociază', async () => { await window.cityForget(); render(); }),
    updateApp: (_, button) => checkAppUpdate(button),
    syncCity: () => window.startCitySync(),
    forgetCity: () => ask('Elimini cheia PC-ului de pe telefon? La următoarea scanare verifică fizic QR-ul pe PC-ul tău.', 'Uit cheia', () => { localStorage.removeItem('fonduri.receiver.v1'); render(); }),
    tab: (d) => { UI.tab = d.t; UI.page = null; render(); },
    setCtxAll: () => { UI.setCtx = null; render(); },
    page: (d) => {
      if (d.p === 'settings' && UI.page !== 'settings') { UI.setCtx = setContext(); UI.setBack = UI.page || ''; window.scrollTo(0, 0); }
      UI.page = d.p || null; render();
    },
    range: (d) => { UI.range = +d.v; render(); },
    repRange: (d) => { UI.repRange = d.v === 'all' ? 'all' : +d.v; render(); },
    theme: (d) => { S.settings.theme[d.k] = d.v; save(); render(); },
    goalDone: (d) => { const g = S.goals.find((x) => x.id === d.id); if (g) { g.done = !g.done; closeSheet(); commit(g.done ? 'Felicitări! Obiectiv atins' : 'Salvat'); } },
    goalDel: (d) => ask('Ștergi obiectivul? Banii rămân în fond.', 'Șterge', () => { S.goals = S.goals.filter((x) => x.id !== d.id); closeSheet(); commit('Șters'); }),
    discreet: () => { S.settings.discreet = !S.settings.discreet; save(); render(); },
    invSeg: (d) => { UI.tab = 'invest'; UI.page = null; UI.invSeg = d.v; render(); },
    coin: (d) => { UI.openCoin = UI.openCoin === d.c ? null : d.c; render(); },
    chartRange: (d) => { UI.chartRange = d.v; render(); },
    refresh: () => { refreshMarket(true); if (UI.invSeg === 'report') loadHist(true); },
    statsMode: (d) => { UI.statsMode = d.v; render(); },
    statsNav: (d) => {
      const [y, m] = UI.statsYM.split('-').map(Number);
      const n = UI.statsMode === 'an' ? new Date(y + (+d.d), m - 1, 1) : new Date(y, m - 1 + (+d.d), 1);
      UI.statsYM = n.getFullYear() + '-' + FC.pad(n.getMonth() + 1); render();
    },
    statsYM: (d) => { UI.statsYM = d.v; UI.statsMode = 'luna'; render(); },
    statsCat: (d) => { UI.statsCat = d.c && UI.statsCat !== d.c ? d.c : null; render(); },
    histF: (d) => { UI.histF = d.v; render(); },
    histCat: (d) => { UI.histCat = UI.histCat === d.v ? '' : d.v; render(); },
    sheet: (d) => openSheet(d.s, { id: d.id, side: d.side }),
    close: closeSheet,
    add: (d) => { UI.add = newAdd(d.k || 'expense'); openSheet('add'); },
    addSet: (d) => { if (d.k === 'kind') UI.slideFrom = ADD_KINDS.indexOf(UI.add.kind); UI.add[d.k] = d.v; if (d.k === 'kind' && d.v === 'expense') UI.add.fund = EXP(); if (d.k === 'kind' && d.v === 'fund' && UI.add.fund === EXP()) UI.add.fund = FUNDS().find((f) => f !== EXP()) || EXP(); render(); },
    key: (d) => {
      let a = String(UI.add.amount);
      if (d.k === 'del') a = a.length > 1 ? a.slice(0, -1) : '0';
      else if (d.k === ',') { if (a.indexOf(',') < 0) a += ','; }
      else if (a === '0') a = d.k;
      else if (a.split(',')[1] && a.split(',')[1].length >= 2) { /* maxim 2 zecimale */ }
      else if (a.replace(',', '').length < 9) a += d.k;
      UI.add.amount = a;
      const template=document.createElement('template');template.innerHTML=addSheet();
      const pane=document.querySelector('.sheet .kpane'), next=template.content.querySelector('.kpane');
      if(pane && next) pane.replaceChildren(...next.childNodes);
      const button=document.querySelector('.sheet [data-a="saveAdd"]'), nextButton=template.content.querySelector('[data-a="saveAdd"]');
      if(button&&nextButton){button.innerHTML=nextButton.innerHTML;button.setAttribute('aria-label',nextButton.getAttribute('aria-label'));}
    },
    useSc: (d) => { const x = S.shortcuts.find((s) => s.id === d.id); if (x && !UI.add.editId) { UI.add = newAdd(x.preset.kind, x.preset); render(); } },
    saveShortcutOnly: guard(() => {
      S.shortcuts.push(makeShortcut(UI.add));
      UI.add.saveSc = false;
      UI.add.shortcutName = '';
      commit('Scurtătură salvată'); render();
    }),
    saveAdd: guard(() => {
      const a = UI.add;
      const num = parseFloat(String(a.amount).replace(',', '.')) || 0;
      if (!(num > 0)) throw new Error('Scrie suma.');
      const date = a.date || FC.localISO();
      if (a.editId) {
        const patch = { amount: a.kind === 'income' && a.eur ? num * S.settings.eurRate : num, note: a.note, date };
        if (a.kind === 'expense' || a.kind === 'fund') { patch.cat = a.cat; patch.fund = a.fund; }
        if (a.kind === 'income') { patch.sub = a.sub; patch.eur = a.eur ? num : null; }
        if (a.kind === 'transfer') { patch.fund = a.fundFrom; patch.to = a.fundTo; }
        FC.updateTx(S, a.editId, patch);
        closeSheet(); commit('Modificat');
        return;
      }
      let p;
      if (a.kind === 'expense') p = { kind: 'expense', amount: num, cat: a.cat, note: a.note, date };
      else if (a.kind === 'fund') p = { kind: 'fund', amount: num, fund: a.fund, cat: a.cat, note: a.note, date };
      else if (a.kind === 'transfer') p = { kind: 'transfer', amount: num, fund: a.fundFrom, to: a.fundTo, note: a.note, date };
      else p = { kind: 'income', sub: a.sub, amount: a.eur ? num * S.settings.eurRate : num, eur: a.eur ? num : null, note: a.note, date };
      const shortcut = a.saveSc ? makeShortcut(a) : null;
      const t = FC.addTx(S, p);
      if (a.kind === 'income' && a.eur && a.keepEur) { const ed = S.settings.denoms.find((x) => x.cur === 'EUR'); if (ed) FC.addCash(S, ed.id, num / (ed.value || 1), 'Din ' + a.sub, date); }
      if (shortcut) S.shortcuts.push(shortcut);
      closeSheet(); commit(t.kind === 'income' ? 'Venit împărțit în fonduri' : 'Salvat');
    }),
    editTx: (d) => {
      const t = S.tx.find((x) => x.id === d.id); if (!t) return;
      if (t.link || t.kind === 'adjust' || t.kind === 'invest' || t.kind === 'divest') { openSheet('txInfo', { id: t.id }); return; }
      UI.add = newAdd(t.kind, {
        editId: t.id, amount: String(t.eur || t.amount).replace('.', ','), eur: !!t.eur, cat: t.cat || S.settings.categories[0],
        fund: t.fund || EXP(), fundFrom: t.fund || FUNDS()[0], fundTo: t.to || FUNDS()[1], sub: t.sub || INC()[0], note: t.note, date: t.date
      });
      openSheet('add');
    },
    delTx: (d) => ask('Ștergi tranzacția?', 'Șterge', guard(() => { const t = S.tx.find((x) => x.id === d.id); if (t && t.src === 'crypto' && t.link && S.crypto.some((e) => e.id === t.link)) FC.cryptoDeleteEvent(S, t.link); else FC.deleteTx(S, d.id); closeSheet(); commit('Șters'); })),
    cxEdit: (d) => {
      const e = S.crypto.find((x) => x.id === d.id); if (!e) return;
      const name = e.kind === 'trade' ? 'trade' : e.kind;
      if (e.kind === 'convert') return openSheet('convert', { edit: e.id, from: e.from, fromQty: numIn(e.fromQty), to: e.coin, toQty: numIn(e.qty), usd: FC.isStable(e.from) || FC.isStable(e.coin) ? '' : numIn(e.usd), date: (e.date || '').slice(0, 16) });
      openSheet(name, { edit: e.id, side: e.side, coin: e.coin, qty: numIn(e.qty), usd: numIn(e.usd), lei: numIn(e.lei), fund: e.fund, date: (e.date || '').slice(0, 16), ref: e.refRate || null });
    },
    cxDel: (d) => {
      const e = S.crypto.find((x) => x.id === d.id); if (!e) return;
      const what = e.kind === 'convert' ? 'convertul ' + qty(e.fromQty) + ' ' + e.from + ' → ' + qty(e.qty) + ' ' + e.coin : e.kind === 'trade' ? (e.side === 'sell' ? 'vânzarea de ' : 'cumpărarea de ') + qty(e.qty) + ' ' + e.coin : e.kind === 'deposit' ? 'depunerea de ' + usd(e.usd) : 'retragerea de ' + usd(e.usd);
      ask('Ștergi ' + what + ' din ' + (e.date || '').slice(0, 10).split('-').reverse().join('.') + '?', 'Șterge', guard(() => { FC.cryptoDeleteEvent(S, e.id); closeSheet(); commit('Operațiune ștearsă'); refreshMarket(false).then(startLive); }));
    },
    cash: guard((d) => {
      const n = +d.n, item = FC.cashSummary(S).items.find((i) => i.id === d.d);
      if (n < 0 && item.count < 1) throw new Error('Nu mai ai ' + item.label + ' în pușculiță.');
      FC.addCash(S, d.d, n); commit(cashMsg(item, n));
      render();
    }),
    classifyReward: (d) => ask('Schimbi clasificarea acestei diferențe? Cantitatea din portofoliu rămâne aceeași; se schimbă numai raportarea ca venit.', 'Confirmă', () => { FC.classifyReward(S, d.id, d.kind); commit('Clasificare salvată'); render(); }),
    earnStop: (d) => { const e = S.earn.find((x) => x.id === d.id); if (e) ask('Ai scos ' + e.coin + ' din Earn? Recompensele deja confirmate rămân în portofoliu. Confirmă întâi încasările reale; estimările nu se încasează automat.', 'Da, l-am scos', () => { FC.earnStop(S, d.id); closeSheet(); commit('Scos din Earn'); }); },
    savDel: (d) => ask('Ștergi operațiunea?', 'Șterge', () => { const tx = S.tx.find((t) => t.link === d.id); if (tx) FC.deleteTx(S, tx.id); else S.savings = S.savings.filter((e) => e.id !== d.id); commit('Șters'); render(); }),
    formSet: (d) => { UI.form[d.k] = d.v; lastSheetName = null; render(); },
    payDel: (d) => { const it = S.inbox.find((x) => x.id === d.id); if (!it) return; ask('Ștergi plata de ' + fmt(it.amount, 2) + ' ' + (it.cur === 'RON' ? 'lei' : it.cur) + ' la ' + it.merchant + '? Nu se trece nicăieri.', 'Șterge', () => { FC.payDismiss(S, d.id); commit('Plată ștearsă'); if (!S.inbox.length) closeSheet(); else render(); }); },
    payCrypto: (d) => { const it = S.inbox.find((x) => x.id === d.id); if (!it) return; openSheet('deposit', { usd: it.cur === 'USD' ? numIn(it.amount) : '', date: it.date, payInbox: it.id }); },
    payRuleDel: (d) => ask('Ștergi regula? Plățile viitoare de la acest comerciant vor aștepta aprobarea.', 'Șterge', () => { S.settings.pay.rules = S.settings.pay.rules.filter((r) => r.id !== d.id); closeSheet(); commit('Regulă ștearsă'); }),
    payMainSet: (d) => { S.settings.pay.mainCard = d.v; commit('Card principal: ' + d.v); render(); },
    payTest: () => { FC.payIngest(S, [{ id: 'test-' + FC.uid(), merchant: 'Plată de test', card: S.settings.pay.mainCard || 'Card de test', amount: '1,00 RON' }]); commit('Plată de test adăugată în De aprobat'); render(); },
    calcSet: (d) => { UI.form[d.k] = d.v; UI.full = true; render(); },
    tradePct: (d) => {
      const F = UI.form, A = UI.args, side = F.side || A.side || 'buy', c = String(F.coin || '').trim().toUpperCase(), k = +d.p;
      const pr = c && S.prices[c] && S.prices[c].p;
      if (side === 'buy') {
        const av = FC.convertAvailable(S, 'USDT', A.edit), u = k === 1 ? av : Math.floor(av * k * 100) / 100;
        F.usd = numIn(+u.toFixed(2)); if (pr) F.qty = numIn(+(u / pr).toFixed(8));
      } else {
        const av = FC.convertAvailable(S, c, A.edit), q = k === 1 ? av : Math.floor(av * k * 1e8) / 1e8;
        F.qty = numIn(+q.toFixed(8)); if (pr) F.usd = numIn(+(q * pr).toFixed(2));
      }
      UI.full = true; render();
    },
    maxSet: (d) => { UI.form[d.k] = d.v; UI.full = true; render(); },
    savSeg: (d) => { UI.savSeg = d.v; render(); },
    depNew: () => openSheet('dep', { months: 12, payout: 'maturity', apr: fmt(FC.depositRate(S, 12, 'maturity') * 100, 2), name: 'Depozit BT', tax: '10', start: FC.localISO().slice(0, 10), autoRenew: false }),
    depEdit: (d) => { const x = (S.deposits || []).find((y) => y.id === d.id); if (!x) return; openSheet('dep', { id: x.id, name: x.name, amount: numIn(x.amount), months: x.months, payout: x.payout, apr: fmt(x.apr * 100, 2), tax: String(Math.round(x.tax * 100)), start: x.start, end: x.end, autoRenew: x.autoRenew, endTouched: true }); },
    depSet: (d) => {
      const F = UI.form; F[d.k] = d.k === 'months' ? +d.v : d.v;
      if (d.k === 'months' || d.k === 'payout') {
        if (FC.depositRate(S, +F.months, F.payout) == null) F.payout = 'maturity';
        const r = FC.depositRate(S, +F.months, F.payout); if (r != null) F.apr = fmt(r * 100, 2);
        F.end = FC.addMonths(F.start || FC.localISO().slice(0, 10), +F.months);
      }
      UI.full = true; render();
    },
    depClose: (d) => { const x = (S.deposits || []).find((y) => y.id === d.id); openSheet('depClose', { id: d.id, action: x && x.autoRenew ? 'renew' : 'withdraw' }); },
    depReopen: (d) => ask('Anulez închiderea? Depozitul redevine activ, iar banii întorși în fond dispar.', 'Anulează închiderea', () => { FC.depositReopen(S, d.id); commit('Depozitul e din nou activ'); }),
    depDel: (d) => ask('Șterg depozitul? Banii se întorc în fondul din care au plecat.', 'Șterge', () => { FC.depositDelete(S, d.id); closeSheet(); commit('Depozit șters'); }),
    earnPick: () => pickFiles('.xlsx,.xls,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', true, readEarnFiles),
    importPick: () => pickFiles('.json,application/json', false, (fs) => importFile(fs[0])),
    earnApply: guard(() => {
      const P = FC.earnImportPlan(S, earnParts || [], { alignCost: !!UI.form.alignCost });
      const key = P.first ? 'fonduri.backup.preEarn' : 'fonduri.backup.preImport';
      const go = (copy) => {
        try { FC.earnImportApply(S, P); }
        catch (e) { openSheet('earnFail', { msg: e.message || String(e) }); return; }
        earnParts = null; commit();
        UI.tab = 'invest'; UI.invSeg = 'earn';
        // ecran de rezultat: ce s-a schimbat, ca să știi sigur că importul a mers
        openSheet('earnDone', { first: P.first, from: P.from, to: P.to, fresh: P.fresh.length, dupes: P.dupes, moves: P.rows - P.income, fixes: P.fixes, positions: (S.earnReport.positions || []).length, copy, byCoin: P.byCoin, align: P.alignCost });
      };
      // copia de siguranță fără istoricul prețurilor (se descarcă din nou), ca să încapă în memoria telefonului
      let copy = false;
      try { localStorage.removeItem('fonduri.backup.preImport'); localStorage.setItem(key, JSON.stringify(Object.assign({}, S, { hist: {} }))); copy = true; } catch (e) { copy = false; }
      if (copy) return go(true);
      ask('Nu am loc pe telefon pentru copia automată. Continui doar dacă ai exportat backup-ul cu parolă.', 'Continui fără copie', () => go(false));
    }),
    earnRestore: () => ask('Revin la datele de dinainte de trecerea pe rapoarte? Tot ce ai salvat de atunci se pierde.', 'Restaurează', () => {
      const raw = localStorage.getItem('fonduri.backup.preEarn'); if (!raw) return toast('Nu mai există copia.', true);
      const st = FC.validateBackup(JSON.parse(raw)); st.settings.lock = S.settings.lock; S = st; commit('Datele de dinainte de import au revenit'); render();
    }),
    incCalc: () => openSheet('incCalc', { mode: 'simple', target: '', fund: EXP(), base: '', baseType: INC()[0], restType: INC()[INC().length - 1] }),
    savCalc: () => { const s = S.settings.savings, b = Math.round(FC.savingsBalance(S) || 0); openSheet('savCalc', { mode: 'earn', rate: numIn(+(s.apr * 100).toFixed(4)), tax: numIn(+(s.tax * 100).toFixed(2)), amt: b ? String(b) : '500', start: b ? String(b) : '0', dep: '50', freq: 'm', n: '2', unit: 'y', gmode: 'income', want: '50', per: 'week', target: '5000', tview: 'y' }); },
    catDel: (d) => ask('Ștergi categoria „' + d.c + '”? Tranzacțiile vechi o păstrează.', 'Șterge', () => { S.settings.categories = S.settings.categories.filter((c) => c !== d.c); commit(); render(); }),
    cashOrd: (d) => { const o = S.settings.cashOrder, i = o.indexOf(d.f), j = i + (+d.d); if (i < 0 || j < 0 || j >= o.length) return; [o[i], o[j]] = [o[j], o[i]]; commit(); render(); },
    cashOrdDel: (d) => { S.settings.cashOrder = S.settings.cashOrder.filter((f) => f !== d.f); commit(); render(); },
    editFund: (d) => { UI.editFund = UI.editFund === d.f ? null : d.f; render(); },
    fundColor: (d) => { FC.fundInfo(S, d.f).color = d.c; commit(); render(); },
    fundIcon: (d) => { FC.fundInfo(S, d.f).icon = d.i; commit(); render(); },
    fundArchive: guard((d) => { const f = FC.fundInfo(S, d.f); FC.setFundArchived(S, d.f, !f.archived); UI.editFund = null; commit(f.archived ? 'Fond arhivat' : 'Fond activ din nou'); render(); }),
    incDel: (d) => ask('Ștergi tipul de venit „' + d.t + '”?', 'Șterge', () => { FC.deleteIncomeType(S, d.t); commit('Șters'); render(); }),
    denomDel: guard((d) => { FC.deleteDenom(S, d.id); commit('Ștearsă'); render(); }),
    scDel: (d) => { S.shortcuts = S.shortcuts.filter((x) => x.id !== d.id); commit(); render(); },
    recDel: (d) => ask('Ștergi plata recurentă?', 'Șterge', () => { S.recurring = S.recurring.filter((r) => r.id !== d.id); closeSheet(); commit('Ștearsă'); }),
    exportJson: () => exportFile('json'),
    exportEnc: () => askPass('Alege o parolă pentru backup', true, (pw) => exportFile('enc', pw)),
    exportXlsx: () => exportFile('xlsx'),
    wipe: () => ask('Ștergi TOATE datele de pe telefon? Nu se poate anula, așa că fă un export înainte.', 'Șterge tot', () => { S = FC.emptyState(); save(); UI.page = null; render(); toast('Date șterse'); })
  };

  const forms = {
    setup: (f) => {
      const name = f.name.value.trim();
      if (!name) throw new Error('Scrie-ți numele.');
      S.settings.name = name;
      FC.setPet(S, f.pet.value); FC.setBank(S, f.bank.value);
      S.settings.profile.exchange = f.exchange.value.trim() || 'Binance';
      S.settings.setupDone = true; UI.tab = 'home'; UI.page = null;
      commit('Gata, ' + name + '!'); render();
    },
    fundAdd: (f) => { FC.addFund(S, f.n.value); UI.openSet.funds = true; commit('Fond adăugat. Setează-i procentele la Venituri.'); render(); },
    incAdd: (f) => { FC.addIncomeType(S, f.n.value); UI.openSet.inc = true; commit('Adăugat. Pornește cu 100% la ' + EXP() + '; ajustează procentele.'); render(); },
    denomAdd: (f) => { FC.addDenom(S, f.label.value, num(f.value), f.cur.value); commit('Bancnotă adăugată'); render(); },
    catAdd: (f) => { const c = f.c.value.trim(); if (!c) return; if (S.settings.categories.indexOf(c) < 0) S.settings.categories.push(c); commit('Categorie adăugată'); render(); },
    deposit: (f) => {
      const p = { usd: num(f.usd), lei: num(f.lei), refRate: UI.form.ref, date: f.date.value };
      if (UI.args.edit) { FC.cryptoEditEvent(S, UI.args.edit, p); closeSheet(); commit('Depunere modificată'); return; }
      FC.cryptoDeposit(S, p); if (UI.args.payInbox) FC.payDismiss(S, UI.args.payInbox); closeSheet(); commit('Depunere salvată');
    },
    trade: (f) => {
      const side = UI.form.side || UI.args.side || 'buy';
      const p = { side, coin: f.coin.value, qty: num(f.qty), usd: num(f.usd), date: f.date.value }, ed = UI.args.edit;
      if (ed) FC.cryptoEditEvent(S, ed, p); else FC.cryptoTrade(S, p);
      closeSheet(); commit(ed ? (side === 'buy' ? 'Cumpărare modificată' : 'Vânzare modificată') : side === 'buy' ? 'Cumpărare salvată' : 'Vânzare salvată'); refreshMarket(false).then(startLive);
    },
    convert: (f) => {
      const p = { from: f.from.value, fromQty: num(f.fromQty), to: f.to.value, toQty: num(f.toQty), usd: (f.usd && num(f.usd)) || convertEstimate(), date: f.date.value }, ed = UI.args.edit;
      if (ed) FC.cryptoEditEvent(S, ed, p); else FC.cryptoConvert(S, p);
      closeSheet(); commit(ed ? 'Convert modificat' : 'Convert salvat: ' + p.from.trim().toUpperCase() + ' → ' + p.to.trim().toUpperCase()); refreshMarket(false).then(startLive);
    },
    withdraw: (f) => {
      const p = { usd: num(f.usd), lei: num(f.lei), fund: f.fund.value, date: f.date.value };
      if (UI.args.edit) { FC.cryptoEditEvent(S, UI.args.edit, p); closeSheet(); commit('Retragere modificată'); return; }
      FC.cryptoWithdraw(S, p); closeSheet(); commit('Retragere salvată');
    },
    earnFix: (f) => { FC.earnFix(S, f.id.value, num(f.qty), null, f.mode.value); closeSheet(); commit('Operațiune Earn salvată în istoric'); },
    earnAuto: (f) => {
      const apr = num(f.apr) / 100;
      if (!(apr >= 0) || !f.apr.value.trim()) throw new Error('Scrie APR-ul de pe ' + EXCH() + '.');
      FC.earnAutoSet(S, f.coin.value, true, apr); closeSheet(); commit('Auto-subscribe pornit pentru ' + f.coin.value); refreshMarket(false).then(startLive);
    },
    reward: (f) => { FC.cryptoReward(S, { coin: f.coin.value, qty: num(f.qty), date: f.date.value }); closeSheet(); commit('Recompensă adăugată'); },
    earnAdd: (f) => {
      const apr = num(f.apr) / 100;
      if (!f.coin.value.trim() || !(num(f.qty) > 0) || !(apr > 0)) throw new Error('Completează moneda, cantitatea și APR-ul.');
      FC.earnAdd(S, { coin: f.coin.value, qty: num(f.qty), type: f.type.value, apr, start: f.start.value, end: f.end.value });
      closeSheet(); commit('Salvat în Earn'); refreshMarket(false).then(startLive);
    },
    dep: (f) => {
      const p = { name: f.name.value, amount: num(f.amount), months: +UI.form.months || 0, payout: UI.form.payout, apr: num(f.apr) / 100, tax: (num(f.tax) >= 0 ? num(f.tax) : 10) / 100, start: f.start.value, end: f.end.value, autoRenew: f.autoRenew.checked, fund: f.fund ? f.fund.value : undefined };
      if (UI.args.id) FC.depositEdit(S, UI.args.id, p); else FC.depositAdd(S, p);
      closeSheet(); UI.savSeg = 'locked'; commit(UI.args.id ? 'Depozit modificat' : 'Depozit adăugat');
    },
    depClose: (f) => {
      const p = { interest: num(f.interest), date: f.date.value, action: UI.form.action, capitalize: f.capitalize ? f.capitalize.checked : false, apr: f.apr ? num(f.apr) / 100 : '', fund: f.fund.value };
      const r = FC.depositClose(S, UI.args.id, p);
      closeSheet(); commit(r.next ? 'Depozit prelungit până pe ' + r.next.end.split('-').reverse().join('.') : 'Depozit închis, banii sunt în ' + p.fund);
    },
    savDep: (f) => { FC.savingsDeposit(S, num(f.amount), f.date.value); closeSheet(); commit('Depus în economii'); },
    savWd: (f) => { FC.savingsWithdraw(S, num(f.amount), f.fund.value, f.date.value); closeSheet(); commit('Retras din economii'); },
    fundFix: (f) => {
      const draft = JSON.parse(JSON.stringify(S)); let n = 0;
      FUNDS().forEach((fd) => { const el = f['f_' + fd]; if (el && el.value.trim() !== '') { if (FC.fundSetBalance(draft, fd, num(el.value))) n++; } });
      S = draft; closeSheet(); commit(n ? n + (n === 1 ? ' fond corectat' : ' fonduri corectate') : 'Nimic de schimbat');
    },
    cryptoFix: (f) => {
      const draft = JSON.parse(JSON.stringify(S)); let n = 0;
      FC.cryptoValue(draft).list.forEach((c) => {
        const q = f['q_' + c.coin], pr = f['p_' + c.coin];
        if ((q && q.value.trim()) || (pr && pr.value.trim())) { FC.cryptoFix(draft, { coin: c.coin, priceOnly: !(q && q.value.trim()), qty: q && q.value.trim() ? num(q.value) : c.qty, avgUsd: pr && pr.value.trim() ? num(pr.value) : '' }); n++; }
      });
      if (f.nc.value.trim() && f.nq.value.trim()) { FC.cryptoFix(draft, { coin: f.nc.value, qty: num(f.nq.value), avgUsd: f.np.value.trim() ? num(f.np.value) : '' }); n++; }
      if (f.stable.value.trim()) { FC.cryptoFixStable(draft, num(f.stable.value)); n++; }
      if (f.invLei.value.trim()) { FC.cryptoFixInvested(draft, num(f.invLei.value)); n++; }
      S = draft; closeSheet(); commit(n ? 'Corecturi salvate: ' + n : 'Nimic de schimbat'); refreshMarket(false).then(startLive);
    },
    savSetup: (f) => {
      S.settings.savings.apr = num(f.apr) / 100; S.settings.savings.tax = num(f.tax) / 100;
      FC.savingsSetup(S, { payDay: f.payDay.value, start: f.start.value, principal: num(f.principal), received: num(f.received) || 0, fromFund: f.fromFund.checked, fund: S.settings.savings.fund });
      closeSheet(); commit('Contul de economii e configurat');
    },
    savInt: (f) => { FC.setInterestReal(S, f.id.value, num(f.amount)); closeSheet(); commit('Dobândă salvată'); },
    savSet: (f) => { const v = num(f.amount); if (!(v >= 0)) throw new Error('Scrie soldul.'); S.savings.push({ id: FC.uid(), kind: 'set', date: FC.localISO(), amount: FC.r2(v), note: 'din aplicația băncii' }); closeSheet(); commit('Sold actualizat'); },
    payOk: (f) => {
      const t = FC.payApprove(S, f.id.value, { cat: f.cat.value, fund: f.fund.value, remember: f.remember.checked });
      if (!S.inbox.length) closeSheet(); else render();
      commit((f.remember.checked ? 'Aprobat și ținut minte: ' : 'Aprobat: ') + t.note + ', ' + fmt(t.amount, 2) + ' lei din ' + t.fund);
    },
    payRule: (f) => {
      const m = f.m.value.trim(); if (!FC.payNorm(m)) throw new Error('Scrie numele comerciantului.');
      const rules = S.settings.pay.rules, r = rules.find((x) => x.id === UI.args.id);
      const o = { m: m.toUpperCase().slice(0, 40), cat: f.cat.value, fund: f.fund.value || null, auto: f.auto.checked };
      if (r) Object.assign(r, o); else rules.push(Object.assign({ id: FC.uid() }, o));
      closeSheet(); commit('Regulă salvată');
    },
    cashAdd: (f) => {
      const n = num(f.count) * (+f.dir.value);
      if (!n) throw new Error('Scrie câte.');
      const it = FC.cashSummary(S).items.find((i) => i.id === f.denom.value);
      if (n < 0 && it.count + n < -1e-9) throw new Error('Ai doar ' + it.count + '.');
      FC.addCash(S, f.denom.value, n); closeSheet(); commit(cashMsg(it, n));
    },
    eurExchange: (f) => { const r = FC.exchangeEur(S, num(f.eur), num(f.lei)); closeSheet(); commit(r.diff > 0 ? '+' + fmt(r.diff, 2) + ' lei la ' + S.settings.eurGainType : r.diff < 0 ? 'Pierdere ' + fmt(-r.diff, 2) + ' lei' : 'Schimb salvat'); },
    goalEdit: (f) => {
      const target = num(f.target), name = f.name.value.trim();
      if (!name || !(target > 0)) throw new Error('Scrie ce vrei și cât costă.');
      const data = { name, target: FC.r2(target), fund: f.fund.value, by: f.by.value || null };
      const id = f.id.value;
      if (id) Object.assign(S.goals.find((g) => g.id === id), data); else S.goals.push(Object.assign({ id: FC.uid(), done: false, created: FC.localISO() }, data));
      closeSheet(); commit('Obiectiv salvat');
    },
    recEdit: (f) => {
      const id = f.id.value, amount = num(f.amount), day = Math.min(31, Math.max(1, parseInt(f.day.value, 10) || 1));
      if (!(amount > 0) || !f.note.value.trim()) throw new Error('Completează numele și suma.');
      const now = new Date();
      const thisYM = now.getFullYear() + '-' + FC.pad(now.getMonth() + 1);
      const prev = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      const prevYM = prev.getFullYear() + '-' + FC.pad(prev.getMonth() + 1);
      const data = { note: f.note.value.trim(), amount, day, cat: f.cat.value, active: f.active.checked, kind: 'expense', fund: EXP() };
      if (id) Object.assign(S.recurring.find((r) => r.id === id), data);
      else S.recurring.push(Object.assign({ id: FC.uid(), lastYM: day <= now.getDate() ? thisYM : prevYM }, data));   // nu dublează luna curentă dacă ai plătit deja
      closeSheet(); commit('Salvat');
    }
  };
  function num(v) { const s = v && v.value !== undefined ? v.value : v; return parseFloat(String(s == null ? '' : s).replace(/\s/g, '').replace(',', '.')); }

  /* --- setări care se schimbă direct din câmp --- */
  function onSettingInput(el) {
    const s = S.settings, k = el.dataset.a2, v = num(el.value);
    if (k === 'split') { if (v >= 0 && v <= 100) s.splits[el.dataset.t][el.dataset.f] = v / 100; }
    else if (k === 'negPriority') { if (v >= 0 && v <= 100) s.negPriority = v / 100; }
    else if (k === 'eurRate') { if (v > 0) s.eurRate = v; }
    else if (k === 'bin') { if (v >= 0) s.binance[el.dataset.k] = v / 100; }
    else if (k === 'sav') { if (el.dataset.k === 'name') s.savings.name = el.value; else if (v >= 0) s.savings[el.dataset.k] = v / 100; }
    else if (k === 'name') s.name = el.value;
    else if (k === 'payMain') s.pay.mainCard = el.value.trim().slice(0, 60);
    else if (k === 'payWarn') { if (v >= 1 && v <= 30) s.pay.warnDays = Math.round(v); else return false; }
    else if (k === 'recentCount') { if (v >= 1 && v <= 30) s.home.recentCount = Math.round(v); }
    else if (k === 'lockAfterMin') { if (v >= 0) s.lockAfterMin = v; }
    else if (k === 'exportRemindDays') { if (v >= 1) s.exportRemindDays = Math.round(v); }
    else if (k === 'payDay') { if (v >= 1 && v <= 31) s.savings.payDay = Math.round(v); else return false; }
    else if (k === 'monthStart') { if (v >= 1 && v <= 28) { s.monthStart = Math.round(v); UI.statsYM = curYM(); } else return false; }
    else return false;
    save(); return true;
  }

  /* ================= export / import ================= */
  async function shareOrDownload(blob, name) {
    const file = new File([blob], name, { type: blob.type });
    try {
      if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: name }); return true; }
    } catch (e) { if (e && e.name === 'AbortError') return false; }
    const url = URL.createObjectURL(blob), a = document.createElement('a');
    a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    return true;
  }
  async function exportFile(kind, pw) {
    const day = FC.localISO().slice(0, 10);
    let ok;
    if (kind === 'json' || kind === 'enc') {
      const data = Object.assign({}, S, { exportedAt: new Date().toISOString(), app: 'Fonduri' });
      data.settings = Object.assign({}, S.settings, { lock: { enabled: false, credId: null } });   // cheia Face ID ține de telefonul ăsta
      let out = data;
      if (kind === 'enc') { toast('Criptez…'); out = await encryptBackup(data, pw); }
      ok = await shareOrDownload(new Blob([JSON.stringify(out)], { type: 'application/json' }), 'fonduri-backup-' + day + (kind === 'enc' ? '-parola' : '') + '.json');
    } else {
      if (!window.XLSX) { toast('Biblioteca Excel nu s-a încărcat.', true); return; }
      const rows = FC.exportRows(S), wb = XLSX.utils.book_new();
      Object.keys(rows).forEach((k) => XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rows[k].length ? rows[k] : [{ '': 'gol' }]), k));
      const out = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
      ok = await shareOrDownload(new Blob([out], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), 'fonduri-' + day + '.xlsx');
    }
    if (ok) { S.settings.lastExport = new Date().toISOString(); save(); closeSheet(); toast('Export gata'); }
  }
  function importFile(file) {
    const rd = new FileReader();
    rd.onload = guard(() => {
      const obj = JSON.parse(rd.result);
      if (obj && obj.enc) {
        askPass('Parola backup-ului', false, async (pw) => {
          try { proceedImport(await decryptBackup(obj, pw)); }
          catch (e) { toast('Parolă greșită sau fișier stricat.', true); }
        });
        return;
      }
      proceedImport(obj);
    });
    rd.readAsText(file);
  }
  function proceedImport(obj) {
    guard(() => {
      const st = FC.validateBackup(obj);
      const n = st.tx.length;
      ask('Import ' + n + ' tranzacții. Datele de acum de pe telefon se înlocuiesc.', 'Importă', () => {
      const keepLock = S.settings.lock;
      if (obj.fonduriImport) st.settings = Object.assign(st.settings, { discreet: S.settings.discreet });
      st.settings.lock = keepLock;
      S = st; FC.runRecurring(S); FC.accrueSavings(S); commit('Import reușit: ' + n + ' tranzacții');
      UI.page = null; UI.tab = 'home'; render(); refreshMarket(false);
      });
    })();
  }

  /* ================= backup criptat (PBKDF2 + AES-GCM, direct în browser) ================= */
  const ITER = 310000;
  function bytesB64(buf) {
    const u = new Uint8Array(buf); let s = '';
    for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000));
    return btoa(s);
  }
  async function passKey(pw, salt, iter) {
    const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(pw), 'PBKDF2', false, ['deriveKey']);
    return crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: iter, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  }
  async function encryptBackup(obj, pw) {
    const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
    const key = await passKey(pw, salt, ITER);
    const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(JSON.stringify(obj)));
    return { app: 'Fonduri', enc: 'AES-256-GCM', kdf: 'PBKDF2-SHA256', iter: ITER, salt: bytesB64(salt), iv: bytesB64(iv), data: bytesB64(ct), exportedAt: new Date().toISOString() };
  }
  async function decryptBackup(o, pw) {
    const key = await passKey(pw, unb64(o.salt), o.iter || ITER);
    const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(o.iv) }, key, unb64(o.data));
    return JSON.parse(new TextDecoder().decode(pt));
  }
  /* cere parola în aplicație (o dată la import, de două ori la export) */
  function askPass(title, twice, onOk) {
    const d = document.createElement('div');
    d.className = 'ask';
    d.innerHTML = '<form class="ask-box col" style="gap:12px" role="dialog" aria-modal="true" aria-label="' + esc(title) + '"><p style="margin:0;font-weight:600">' + esc(title) + '</p>' +
      '<input class="input" type="password" name="p1" autocomplete="' + (twice ? 'new-password' : 'current-password') + '" placeholder="Parola" aria-label="Parola" required minlength="' + (twice ? 6 : 1) + '">' +
      (twice ? '<input class="input" type="password" name="p2" autocomplete="new-password" placeholder="Încă o dată" aria-label="Parola încă o dată" required><span class="tiny muted" style="line-height:1.5">Minim 6 caractere. Ține-o într-un loc sigur: fără ea backup-ul nu se mai poate deschide.</span>' : '') +
      '<span class="tiny red" data-err></span><div class="grid2"><button type="button" class="btn" data-x="no">Renunță</button><button type="submit" class="btn primary">' + (twice ? 'Exportă' : 'Deschide') + '</button></div></form>';
    document.body.appendChild(d);
    const f = d.querySelector('form'); f.p1.focus();
    d.addEventListener('click', (ev) => { if (ev.target === d || (ev.target.closest('[data-x="no"]'))) d.remove(); });
    f.addEventListener('submit', (ev) => {
      ev.preventDefault(); ev.stopPropagation();
      if (twice && f.p1.value !== f.p2.value) { d.querySelector('[data-err]').textContent = 'Parolele nu sunt la fel.'; return; }
      const pw = f.p1.value; d.remove(); onOk(pw);
    });
  }

  /* ================= prețuri + curs ================= */
  const BIN = 'https://data-api.binance.vision/api/v3/ticker/24hr';
  const FX = 'https://api.frankfurter.dev/v1/';
  async function fetchJSON(url, ms) {
    const c = new AbortController(); const t = setTimeout(() => c.abort(), ms || 9000);
    try { const r = await fetch(url, { signal: c.signal }); if (!r.ok) throw new Error('HTTP ' + r.status); return await r.json(); }
    finally { clearTimeout(t); }
  }
  /* prețuri în timp real: flux WebSocket de la Binance; dacă nu merge, reîncărcăm la fiecare minut */
  let ws = null, liveDirty = false, wsRetry = null;
  function liveCoins() {
    const rp = FC.cryptoReplay(S);
    const set = {};
    Object.keys(rp.coins).forEach((c) => { if (rp.coins[c].qty > 1e-12) set[c] = 1; });
    S.earn.forEach((e) => { if (e.active !== false) set[e.coin] = 1; });
    set.BNB = 1; delete set.USDT; delete set.USDC;
    return Object.keys(set);
  }
  function startLive() {
    try { if (ws) { ws.onclose = null; ws.close(); } } catch (e) { /* deja închis */ }
    ws = null; clearTimeout(wsRetry);
    if (!S.settings.live.enabled || document.hidden || !('WebSocket' in window)) return;
    const coins = liveCoins();
    if (!coins.length) return;
    try {
      ws = new WebSocket('wss://data-stream.binance.vision/stream?streams=' + coins.map((c) => c.toLowerCase() + 'usdt@miniTicker').join('/'));
    } catch (e) { ws = null; return; }
    ws.onmessage = (m) => {
      try {
        const d = JSON.parse(m.data).data; if (!d || !d.s) return;
        const c = parseFloat(d.c), o = parseFloat(d.o);
        S.prices[d.s.replace(/USDT$/, '')] = { p: c, ch: o ? (c - o) / o * 100 : 0, ts: Date.now() };
        liveDirty = true;
      } catch (e) { /* mesaj greșit, îl ignorăm */ }
    };
    ws.onclose = () => { ws = null; if (S.settings.live.enabled && !document.hidden) wsRetry = setTimeout(startLive, 8000); };
  }
  const isLive = () => !!(ws && ws.readyState === 1);
  setInterval(() => {
    if (!liveDirty || document.hidden || UI.sheet || UI.page || document.querySelector('.ask')) return;
    const ae = document.activeElement;
    if (ae && (ae.tagName === 'INPUT' || ae.tagName === 'SELECT')) return;
    if (UI.tab !== 'invest' && UI.tab !== 'home') return;
    liveDirty = false; render();
  }, 2000);
  setInterval(() => { if (!document.hidden) { if (!isLive() && S.settings.live.enabled) refreshMarket(false); else { save(); } } }, 60000);
  let refreshing = false;
  async function refreshMarket(manual) {
    if (refreshing) return; refreshing = true;
    const rp = FC.cryptoReplay(S);
    const coins = Object.keys(rp.coins).filter((c) => rp.coins[c].qty > 1e-12 && c !== 'USDT' && c !== 'USDC');
    if (coins.indexOf('BNB') < 0) coins.push('BNB');
    let ok = 0, fail = 0;
    try {
      const fx = await fetchJSON(FX + 'latest?base=USD&symbols=RON,EUR');
      if (fx && fx.rates && fx.rates.RON) { S.fx.usdRon = fx.rates.RON; S.fx.ts = Date.now(); }
      if (fx && fx.rates && fx.rates.EUR) S.fx.usdEur = fx.rates.EUR;
    } catch (e) { fail++; }
    const put = (t) => { S.prices[t.symbol.replace(/USDT$/, '')] = { p: parseFloat(t.lastPrice), ch: parseFloat(t.priceChangePercent), ts: Date.now() }; ok++; };
    try {
      const data = await fetchJSON(BIN + '?symbols=' + encodeURIComponent(JSON.stringify(coins.map((c) => c + 'USDT'))));
      data.forEach(put);
    } catch (e) {
      // o monedă fără pereche USDT strică cererea comună: le luăm pe rând
      await Promise.all(coins.map(async (c) => { try { put(await fetchJSON(BIN + '?symbol=' + c + 'USDT', 7000)); } catch (er) { fail++; } }));
    }
    refreshing = false;
    save(); FC.snapshot(S); save();
    if (manual) toast(ok ? 'Prețuri actualizate' : 'Nu am putut lua prețurile acum. Încearcă din nou.', !ok);
    if (!UI.sheet || manual) render();
  }
  async function loadRefRate(dateStr) {
    const d = (dateStr || FC.localISO()).slice(0, 10);
    const form=UI.form;
    const current=()=>UI.sheet==='deposit' && UI.form===form && (form.date || FC.localISO()).slice(0,10)===d;
    if (S.fx.byDate[d]) { if(current()){form.ref = S.fx.byDate[d];form.refLoading=false;updateLivePreview();}return; }
    form.refLoading = true;
    try {
      const fx = await fetchJSON(FX + d + '?base=USD&symbols=RON');
      if (fx && fx.rates && fx.rates.RON) { S.fx.byDate[d] = fx.rates.RON; if(current())form.ref = fx.rates.RON; save(); }
    } catch (e) { if(current())form.ref = null; }
    if(current()){form.refLoading = false;updateLivePreview();}
  }

  /* ================= Face ID (passkey local) ================= */
  const b64 = (buf) => btoa(String.fromCharCode.apply(null, new Uint8Array(buf)));
  const unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
  const rnd = (n) => crypto.getRandomValues(new Uint8Array(n));
  async function enableLock() {
    if (!window.PublicKeyCredential) throw new Error('Telefonul nu permite Face ID aici.');
    const cred = await navigator.credentials.create({ publicKey: {
      challenge: rnd(32), rp: { name: 'Fonduri', id: location.hostname },
      user: { id: rnd(16), name: 'fonduri', displayName: 'Fonduri' },
      pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }],
      authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required', residentKey: 'preferred' }, timeout: 60000
    } });
    S.settings.lock = { enabled: true, credId: b64(cred.rawId) }; save();
  }
  let unlocked = false, hiddenAt = 0;
  async function unlock() {
    const btn = document.getElementById('unlockBtn');
    try {
      await navigator.credentials.get({ publicKey: {
        challenge: rnd(32), rpId: location.hostname, userVerification: 'required', timeout: 60000,
        allowCredentials: [{ type: 'public-key', id: unb64(S.settings.lock.credId) }]
      } });
      unlocked = true; fails = 0; document.querySelector('.lock') && document.querySelector('.lock').remove();
      afterUnlock();
    } catch (e) {
      fails++;
      if (btn) btn.textContent = 'Încearcă din nou';
      // portiță: dacă cheia Face ID s-a pierdut (ex. iPhone resetat), nu rămâi blocat pe dinafară
      if (fails >= 3 && !document.getElementById('lockOff')) {
        const a = document.createElement('button');
        a.id = 'lockOff'; a.className = 'link'; a.textContent = 'Nu mai merge Face ID? Oprește blocarea';
        a.addEventListener('click', () => {
          ask('Oprești blocarea cu Face ID? O poți porni din nou din Setări.', 'Oprește', () => {
            S.settings.lock = { enabled: false, credId: null }; save();
            document.querySelector('.lock').remove(); afterUnlock();
          });
        });
        document.querySelector('.lock').appendChild(a);
      }
    }
  }
  let fails = 0;
  function showLock() {
    unlocked = false;
    if (document.querySelector('.lock')) return;
    const d = document.createElement('div');
    d.className = 'lock';
    d.innerHTML = '<span class="badge" style="width:72px;height:72px;border-radius:24px;background:var(--violet);color:#fff">' + ic('face', 36) + '</span><h1 style="font-size:26px">Fonduri e blocat</h1><button id="unlockBtn" class="btn primary" style="min-width:220px">Deblochează cu Face ID</button>';
    document.body.appendChild(d);
    d.querySelector('button').addEventListener('click', unlock);
    unlock();
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { hiddenAt = Date.now(); save(); startLive(); }
    else if (unlocked || !S.settings.lock.enabled) { startLive(); refreshMarket(false); setTimeout(() => citySync(false), 2500); }
    if (document.hidden) return;
    else if (S.settings.lock.enabled && hiddenAt && Date.now() - hiddenAt > (S.settings.lockAfterMin || 0) * 60000) showLock();
  });

  /* fără zoom: aplicația stă fix pe ecran, ca o aplicație nativă (pinch și dublu-tap) */
  ['gesturestart', 'gesturechange', 'gestureend'].forEach((n) => document.addEventListener(n, (e) => e.preventDefault(), { passive: false }));
  document.addEventListener('touchmove', (e) => { if (e.touches && e.touches.length > 1) e.preventDefault(); }, { passive: false });

  /* ================= evenimente ================= */
  document.addEventListener('click', (ev) => {
    // pe calculator, câmpul de dată e invizibil peste etichetă: deschidem calendarul explicit
    if (ev.target.id === 'f_date' && ev.target.showPicker) { try { ev.target.showPicker(); } catch (e) { /* iPhone îl deschide singur */ } }
    const el = ev.target.closest('[data-a]');
    if (!el || el.disabled) return;
    const fn = actions[el.dataset.a];
    if (fn) { ev.preventDefault(); fn(el.dataset, el); }
  });
  /* glisezi stânga / dreapta pe sumă ca să schimbi tipul tranzacției */
  let sw0 = null;
  document.addEventListener('touchstart', (ev) => {
    const p = ev.target.closest('[data-swipe="kind"]');
    sw0 = p && !ev.target.closest('.chips') && UI.add && !UI.add.editId ? { x: ev.touches[0].clientX, y: ev.touches[0].clientY } : null;
  }, { passive: true });
  document.addEventListener('touchend', (ev) => {
    if (!sw0) return;
    const t = ev.changedTouches[0], dx = t.clientX - sw0.x, dy = t.clientY - sw0.y; sw0 = null;
    if (Math.abs(dx) < 60 || Math.abs(dy) > 40) return;
    const i = ADD_KINDS.indexOf(UI.add.kind), j = i + (dx < 0 ? 1 : -1);
    if (j < 0 || j >= ADD_KINDS.length) return;
    actions.addSet({ k: 'kind', v: ADD_KINDS[j] });
  }, { passive: true });
  document.addEventListener('toggle', (ev) => {
    const d = ev.target; if (d && d.dataset && d.dataset.set) UI.openSet[d.dataset.set] = d.open;
  }, true);
  document.addEventListener('submit', (ev) => {
    const f = ev.target.closest('[data-form]'); if (!f) return;
    ev.preventDefault();
    guard(forms[f.dataset.form])(f.elements);
  });
  document.addEventListener('input', (ev) => {
    const el = ev.target;
    if (el.dataset.coinSearch) { showCoinSuggestions(el); loadCoinCatalog(); }
    if (el.dataset.bind) {
      const path = el.dataset.bind.split('.');
      if (path[0] === 'add') UI.add[path[1]] = el.value; else UI[path[0]] = el.value;
      if (el.dataset.bind === 'add.date') { const l = document.getElementById('dateLbl'); if (l) l.textContent = dateShort(el.value); }
      if (el.dataset.live) render();
      return;
    }
    if (el.dataset.live) {
      UI.form[el.dataset.live] = el.value;
      if (UI.sheet === 'deposit' && el.dataset.live === 'date') { UI.form.ref = null; loadRefRate(el.value); }
      updateLivePreview();
      if (UI.sheet === 'convert') { const w = document.getElementById('usdWrap'), F = UI.form; if (w) w.hidden = !(F.from && F.to && !FC.isStable(String(F.from).trim()) && !FC.isStable(String(F.to).trim())); }
      return;
    }
    if (el.dataset.a2 && el.type !== 'checkbox' && el.type !== 'file') onSettingInput(el);
  });
  document.addEventListener('change', guard(async (ev) => {
    const el = ev.target, k = el.dataset.a2;
    if (el.dataset.bind === 'add.date' && UI.add) { UI.add.date = el.value; const l = document.getElementById('dateLbl'); if (l) l.textContent = dateShort(el.value); }
    if (!k) return;
    if (k === 'import') { if (el.files[0]) importFile(el.files[0]); el.value = ''; return; }
    if (k === 'earnAlign') { UI.form.alignCost = el.checked; render(); return; }
    if (k === 'addEur') { UI.add.eur = el.checked; render(); return; }
    if (k === 'addKeep') { UI.add.keepEur = el.checked; return; }
    if (k === 'addSc') { UI.add.saveSc = el.checked; render(); return; }
    if (k === 'binBnb') { S.settings.binance.payFeeInBnb = el.checked; save(); return; }
    if (k === 'live') { S.settings.live.enabled = el.checked; save(); startLive(); return; }
    if (k === 'home') { S.settings.home[el.dataset.k] = el.checked; save(); return; }
    if (k === 'pet') { FC.setPet(S, el.value); commit('Salvat'); render(); return; }
    if (k === 'bank') { FC.setBank(S, el.value); commit('Salvat'); render(); return; }
    if (k === 'exchange') { S.settings.profile.exchange = el.value.trim() || 'Binance'; commit('Salvat'); render(); return; }
    if (k === 'earnAuto') {
      if (el.checked) { el.checked = false; openSheet('earnAuto', { id: el.dataset.c }); return; }
      FC.earnAutoSet(S, el.dataset.c, false); commit('Auto-subscribe oprit pentru ' + el.dataset.c + '. Ce e deja în Earn rămâne acolo.'); render(); return;
    }
    if (k === 'eurGain') { S.settings.eurGainType = el.value; commit('Salvat'); return; }
    if (k === 'curMain' || k === 'curSub') {
      const g = S.settings.currency = Object.assign({ main: 'RON', sub: 'USD' }, S.settings.currency);
      const z = el.dataset.z || 'all';
      g.zones = Object.assign({}, g.zones);
      let c = g;
      if (z !== 'all') {
        if (k === 'curMain' && !el.value) { delete g.zones[z]; commit('Salvat'); render(); return; }   // „Ca la total”
        c = g.zones[z] = Object.assign({ main: g.main, sub: g.sub }, g.zones[z]);
      }
      c[k === 'curMain' ? 'main' : 'sub'] = el.value;
      if (c.sub === c.main) c.sub = c.main === 'RON' ? 'USD' : 'RON';      // secundara nu poate fi aceeași cu principala
      commit('Salvat'); render(); return;
    }
    if (k === 'avail') {
      const cur = FC.availableFunds(S).filter((f) => f !== el.dataset.f);
      if (el.checked) cur.push(el.dataset.f);
      if (!cur.length) { el.checked = true; throw new Error('Lasă cel puțin un fond bifat.'); }
      S.settings.available = FUNDS().filter((f) => cur.indexOf(f) >= 0); save(); return;
    }
    if (k === 'homeRange') { S.settings.homeRange = +el.value; UI.range = +el.value; save(); return; }
    if (k === 'startTab') { S.settings.startTab = el.value; save(); toast('Data viitoare pornește pe ' + el.options[el.selectedIndex].text); return; }
    if (k === 'fundName') { FC.renameFund(S, el.dataset.f, el.value); UI.editFund = el.value.trim(); commit('Fond redenumit'); render(); return; }
    if (k === 'incName') { FC.renameIncomeType(S, el.dataset.t, el.value); commit('Redenumit'); render(); return; }
    if (k === 'catName') { FC.renameCategory(S, el.dataset.c, el.value); commit('Categorie redenumită'); render(); return; }
    if (k === 'scName') { const x = S.shortcuts.find((y) => y.id === el.dataset.id); if (x && el.value.trim()) { x.label = el.value.trim(); commit(); } return; }
    if (k === 'cashOrdAdd') { if (el.value) { S.settings.cashOrder.push(el.value); commit(); render(); } return; }
    if (k === 'role') {
      if (el.dataset.k === 'expenseFund') S.settings.expenseFund = el.value;
      else if (el.dataset.k === 'cryptoFund') S.settings.binance.cryptoFund = el.value;
      else S.settings.savings.fund = el.value;
      commit('Salvat'); render(); return;
    }
    if (k === 'discreet') { S.settings.discreet = el.checked; save(); render(); return; }
    if (k === 'lock') {
      if (el.checked) { try { await enableLock(); toast('Face ID activat'); } catch (e) { el.checked = false; throw new Error(e.message && e.name !== 'NotAllowedError' ? e.message : 'Face ID nu a fost activat.'); } }
      else { S.settings.lock = { enabled: false, credId: null }; save(); toast('Face ID oprit'); }
      return;
    }
    if (onSettingInput(el)) render();
  }));
  // la deschiderea foii de depunere încărcăm cursul BCE
  const _open = openSheet;
  openSheet = function (name, args) { _open(name, args); if (name === 'deposit') loadRefRate(UI.form.date); };

  /* ================= pornire ================= */
  function afterUnlock() {
    unlocked = true;
    const a = FC.runRecurring(S), b = FC.accrueSavings(S), c = FC.earnAutoSync(S);
    if (c) toast('Auto-subscribe: Earn actualizat');
    commit(a ? a + (a === 1 ? ' plată recurentă adăugată' : ' plăți recurente adăugate') : null);
    if (b) toast('Dobânda la economii a fost adăugată');
    render();
    refreshMarket(false).then(startLive);
    setTimeout(() => citySync(false), 2500);   // orașul: trimite singur dacă s-a schimbat ceva
  }
  render();
  window.fonduriSnapshot = () => {
    if(S.settings.lock.enabled && !unlocked)throw Error('Deblochează Fonduri înainte de sincronizare.');
    if(!S.settings.setupDone || !(S.tx.length || S.crypto.length || S.earn.length))throw Error('Nu există un portofoliu în această fereastră. Deschide aplicația Fonduri în care îți vezi soldurile și scanează din Setări.');
    const rp = FC.cryptoReplay(S), b = FC.balances(S);
    return {v:1, at:Date.now(), source:APP_VERSION,
      funds:Object.keys(b).map(name=>({name,balance:b[name]})),
      coins:Object.values(rp.coins).filter(c=>c.qty>0).map(c=>({coin:c.coin,qty:Math.max(0,c.qty-(c.earnLive||0)),costUsd:c.costUsd,costLei:c.costLei})),
      stableUsd:rp.stableUsd,stableLei:rp.stableLei,netInvestedLei:rp.depositedLei-rp.withdrawnLei,
      earn:(S.earnReport&&S.earnReport.mode==='report'?(S.earnReport.positions||[]).map(p=>({coin:p.coin,qty:p.qty,apr:p.apr||0,type:p.type,start:S.earnReport.snapshotAt,end:p.end||null})):S.earn.filter(e=>e.active!==false).map(e=>({coin:e.coin,qty:e.qty,apr:e.apr,type:e.type,start:e.start,end:e.end||null})))};
  };
  if (S.settings.lock.enabled && S.settings.lock.credId) showLock(); else afterUnlock();

  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
})();
