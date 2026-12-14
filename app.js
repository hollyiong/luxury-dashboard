/* ============================================================
   Maison Lumière · Executive Intelligence
   Client-side deterministic generator + footfall + period filter
   + Power BI-style cross-filtering + ECharts visuals
   ============================================================ */

const GOLD = '#B8924A';
const INK  = '#2C2A29';
const SAGE = '#4A6B5D';
const MUTED = '#6B6865';
const NEG  = '#A63A3A';
const BORDER = '#E6E0D6';

let DATA = null;
const CHARTS = {};
const state = {
  view: 'executive',
  period: 'Last 30D',       // Yesterday | WTD | MTD | QTD | YTD | Last 7D | Last 30D | All Time
  reportDate: null,          // 'YYYY-MM-DD' — anchor for period computation
  filters: { boutiques: [], universes: [], tiers: [], dateStart: null, dateEnd: null },
  cross:   { residency: null, universe: null, advisor: null, day: null },
  explorer:{ search: '', sortKey: 'd', sortDir: 'desc', page: 1, pageSize: 15 },
};

/* ============================================================
   DETERMINISTIC PRNG + GENERATOR (adds footfall)
   ============================================================ */
function mulberry32(seed) {
  return function () {
    let t = seed += 0x6D2B79F5;
    t = Math.imul(t ^ t >>> 15, t | 1);
    t ^= t + Math.imul(t ^ t >>> 7, t | 61);
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

function generateData() {
  const rand = mulberry32(42);

  const BOUTIQUES = [
    { name: 'Macau Galaxy',       monthly_target: 4000000, weight: 1.15 },
    { name: 'Four Seasons Cotai', monthly_target: 3200000, weight: 0.95 },
    { name: 'Paris Montaigne',    monthly_target: 4500000, weight: 1.20 },
    { name: 'Tokyo Ginza',        monthly_target: 2800000, weight: 0.85 },
  ];
  const ADVISORS = {
    'Macau Galaxy':       ['A. Chan', 'M. Wong'],
    'Four Seasons Cotai': ['L. Cheung', 'T. Ho'],
    'Paris Montaigne':    ['C. Dubois'],
    'Tokyo Ginza':        ['H. Tanaka'],
  };
  const TIERS     = ['VVIC', 'VIC', 'Repeat', 'New-to-Brand'];
  const TIER_W    = [0.10, 0.20, 0.45, 0.25];
  const UNIVERSES = ['High Jewelry', 'Fine Watches', 'Leather Goods', 'RTW', 'Fragrance & Beauty', 'Accessories'];
  const UNIV_W    = [0.08, 0.12, 0.30, 0.20, 0.18, 0.12];
  const CATEGORIES = {
    'High Jewelry':       ['Fine Jewelry'],
    'Fine Watches':       ['Watches'],
    'Leather Goods':      ['Handbags', 'Small Leather Goods'],
    'RTW':                ['Ready-to-Wear'],
    'Fragrance & Beauty': ['Fragrance', 'Beauty'],
    'Accessories':        ['Shoes', 'Accessories'],
  };
  const RESIDENCIES = ['Local', 'Regional', 'International Tourist'];
  const RESI_W      = [0.35, 0.30, 0.35];
  const CHANNELS    = ['Private Salon Appointment', 'Boutique Walk-In', 'Remote Pay-by-Link'];
  const CHAN_W      = [0.30, 0.55, 0.15];
  const PRICE_RANGE = {
    'High Jewelry':       [80000, 500000],
    'Fine Watches':       [40000, 300000],
    'Leather Goods':      [8000, 45000],
    'RTW':                [6000, 35000],
    'Fragrance & Beauty': [1200, 5500],
    'Accessories':        [3000, 18000],
  };
  const TIER_MULT = { 'VVIC': 1.8, 'VIC': 1.3, 'Repeat': 1.0, 'New-to-Brand': 0.7 };
  const WD_MULT   = [0.75, 0.75, 0.85, 0.95, 1.15, 1.35, 1.20];
  const MO_MULT   = [0, 1.00, 1.15, 0.95, 0.95, 1.00, 0.90, 0.90, 0.90, 0.95, 1.00, 1.05, 1.40];
  const YR_MULT   = { 2024: 0.88, 2025: 1.00, 2026: 1.12 };
  const BASE_RATE = 1.3;

  function wpick(weights) {
    const r = rand();
    let acc = 0;
    for (let i = 0; i < weights.length; i++) {
      acc += weights[i];
      if (r <= acc) return i;
    }
    return weights.length - 1;
  }

  const START = new Date('2024-01-01T00:00:00Z');
  const END   = new Date('2026-12-15T00:00:00Z');
  const transactions = [];
  const clienteling  = [];
  const traffic      = [];
  let txId = 1, clId = 1;

  const current = new Date(START);
  while (current <= END) {
    const d  = current.toISOString().slice(0, 10);
    const wd = WD_MULT[current.getUTCDay()];
    const mo = MO_MULT[current.getUTCMonth() + 1];
    const yr = YR_MULT[current.getUTCFullYear()] || 1.0;

    for (const b of BOUTIQUES) {
      const baseN = BASE_RATE * b.weight * wd * mo * yr;
      const n = Math.max(1, Math.floor(baseN * (0.85 + rand() * 0.3)));

      for (let i = 0; i < n; i++) {
        const tier     = TIERS[wpick(TIER_W)];
        const universe = UNIVERSES[wpick(UNIV_W)];
        const catList  = CATEGORIES[universe];
        const category = catList[Math.floor(rand() * catList.length)];
        const residency = RESIDENCIES[wpick(RESI_W)];
        const channel  = CHANNELS[wpick(CHAN_W)];
        const advList  = ADVISORS[b.name];
        const advisor  = advList[Math.floor(rand() * advList.length)];
        const [lo, hi] = PRICE_RANGE[universe];
        const price    = Math.round((lo + rand() * (hi - lo)) * TIER_MULT[tier] / 100) * 100;
        const units    = [1, 1, 1, 2, 2, 3][Math.floor(rand() * 6)];
        const fp       = rand() < 0.88;

        transactions.push({
          id: `TX-${String(txId++).padStart(5, '0')}`,
          d, b: b.name, t: tier, r: residency, u: universe,
          c: category, a: advisor, ch: channel,
          q: units, p: price, rev: price * units, fp,
        });
      }

      // Footfall: ~6-14 visitors per transaction → 7-14% conversion rate
      const ffMultiplier = 6 + rand() * 8;
      const footfall = Math.floor(n * ffMultiplier + 3 + rand() * 5);
      traffic.push({ d, b: b.name, ff: footfall });

      const outreach  = 6 + Math.floor(rand() * 11);
      const bookedBase = Math.max(2, Math.floor(outreach / 3));
      const booked    = 2 + Math.floor(rand() * bookedBase);
      const completed = Math.max(1, Math.min(booked, Math.floor(booked * 0.6 + rand() * 2)));
      const converted = Math.floor(rand() * (completed + 1));

      clienteling.push({
        id: `CL-${String(clId++).padStart(5, '0')}`,
        d, b: b.name, t: TIERS[wpick(TIER_W)],
        out: outreach, bk: booked, cm: completed, cv: converted,
      });
    }

    current.setUTCDate(current.getUTCDate() + 1);
  }

  return {
    meta: {
      generated_at: new Date().toISOString().slice(0, 10),
      date_range: { start: '2024-01-01', end: '2026-12-15' },
      boutiques: BOUTIQUES,
      tiers: TIERS,
      universes: UNIVERSES,
      residencies: RESIDENCIES,
      channels: CHANNELS,
      advisors: ADVISORS,
      source: 'client-side-generator',
    },
    transactions,
    clienteling,
    traffic,
  };
}

/* ============================================================
   FORMATTERS
   ============================================================ */
const fmtMoney = (v) => {
  if (Math.abs(v) >= 1e6) return `$${(v / 1e6).toFixed(2)}M`;
  if (Math.abs(v) >= 1e3) return `$${(v / 1e3).toFixed(0)}K`;
  return `$${Math.round(v).toLocaleString()}`;
};
const fmtPct = (v, d = 1) => `${v >= 0 ? '+' : ''}${v.toFixed(d)}%`;
const fmtInt = (v) => Math.round(v).toLocaleString();

/* ============================================================
   PERIOD LOGIC
   ============================================================ */
function getPeriodBounds(period, reportDate) {
  const rd = new Date(reportDate + 'T00:00:00Z');
  const iso = (dt) => dt.toISOString().slice(0, 10);
  switch (period) {
    case 'Yesterday': {
      const d = new Date(rd); d.setUTCDate(d.getUTCDate() - 1);
      return { start: iso(d), end: iso(d) };
    }
    case 'WTD': {
      const d = new Date(rd);
      const day = d.getUTCDay();
      const diff = day === 0 ? 6 : day - 1;
      d.setUTCDate(d.getUTCDate() - diff);
      return { start: iso(d), end: iso(rd) };
    }
    case 'MTD': {
      const d = new Date(Date.UTC(rd.getUTCFullYear(), rd.getUTCMonth(), 1));
      return { start: iso(d), end: iso(rd) };
    }
    case 'QTD': {
      const q = Math.floor(rd.getUTCMonth() / 3) * 3;
      const d = new Date(Date.UTC(rd.getUTCFullYear(), q, 1));
      return { start: iso(d), end: iso(rd) };
    }
    case 'YTD': {
      const d = new Date(Date.UTC(rd.getUTCFullYear(), 0, 1));
      return { start: iso(d), end: iso(rd) };
    }
    case 'Last 7D': {
      const d = new Date(rd); d.setUTCDate(d.getUTCDate() - 6);
      return { start: iso(d), end: iso(rd) };
    }
    case 'Last 30D': {
      const d = new Date(rd); d.setUTCDate(d.getUTCDate() - 29);
      return { start: iso(d), end: iso(rd) };
    }
    case 'All Time':
    default:
      return { start: DATA.meta.date_range.start, end: DATA.meta.date_range.end };
  }
}

function applyPeriod() {
  const b = getPeriodBounds(state.period, state.reportDate);
  state.filters.dateStart = b.start;
  state.filters.dateEnd = b.end;
}

/* ============================================================
   CHART HELPERS
   ============================================================ */
function chart(id) {
  if (CHARTS[id]) return CHARTS[id];
  const dom = document.getElementById(id);
  if (!dom) return null;
  CHARTS[id] = echarts.init(dom);
  return CHARTS[id];
}
window.addEventListener('resize', () => Object.values(CHARTS).forEach(c => c.resize()));

const axisStyle = {
  axisLine: { lineStyle: { color: BORDER } },
  axisTick: { show: false },
  axisLabel: { color: MUTED, fontSize: 10, fontFamily: 'Inter' },
  splitLine: { lineStyle: { color: BORDER, type: 'dashed' } },
};
const tooltipStyle = {
  backgroundColor: '#FFFFFF',
  borderColor: GOLD,
  borderWidth: 1,
  textStyle: { color: INK, fontFamily: 'Inter', fontSize: 11 },
  extraCssText: 'box-shadow: 0 2px 8px rgba(0,0,0,0.08); border-radius: 0;',
};

/* ============================================================
   FILTERING
   ============================================================ */
function getRows(excludeCrossKey) {
  let rows = DATA.transactions;
  const f = state.filters;
  if (f.boutiques.length) rows = rows.filter(r => f.boutiques.includes(r.b));
  if (f.universes.length) rows = rows.filter(r => f.universes.includes(r.u));
  if (f.tiers.length)     rows = rows.filter(r => f.tiers.includes(r.t));
  if (f.dateStart) rows = rows.filter(r => r.d >= f.dateStart);
  if (f.dateEnd)   rows = rows.filter(r => r.d <= f.dateEnd);
  const c = state.cross;
  if (excludeCrossKey !== 'residency' && c.residency) rows = rows.filter(r => r.r === c.residency);
  if (excludeCrossKey !== 'universe'  && c.universe)  rows = rows.filter(r => r.u === c.universe);
  if (excludeCrossKey !== 'advisor'   && c.advisor)   rows = rows.filter(r => r.a === c.advisor);
  if (excludeCrossKey !== 'day'       && c.day)       rows = rows.filter(r => r.d === c.day);
  return rows;
}

function getTraffic(excludeCrossKey) {
  let rows = DATA.traffic;
  const f = state.filters;
  if (f.boutiques.length) rows = rows.filter(r => f.boutiques.includes(r.b));
  if (f.dateStart) rows = rows.filter(r => r.d >= f.dateStart);
  if (f.dateEnd)   rows = rows.filter(r => r.d <= f.dateEnd);
  const c = state.cross;
  if (excludeCrossKey !== 'day' && c.day) rows = rows.filter(r => r.d === c.day);
  return rows;
}

function getClienteling(excludeCrossKey) {
  let rows = DATA.clienteling;
  const f = state.filters;
  if (f.boutiques.length) rows = rows.filter(r => f.boutiques.includes(r.b));
  if (f.tiers.length)     rows = rows.filter(r => f.tiers.includes(r.t));
  if (f.dateStart) rows = rows.filter(r => r.d >= f.dateStart);
  if (f.dateEnd)   rows = rows.filter(r => r.d <= f.dateEnd);
  const c = state.cross;
  if (excludeCrossKey !== 'day' && c.day) rows = rows.filter(r => r.d === c.day);
  return rows;
}

/* ============================================================
   DAILY SERIES (adds ff and convRate)
   ============================================================ */
function dailySeries(rows, traffic) {
  const byDay = {};
  const ensure = (d) => {
    if (!byDay[d]) byDay[d] = { rev: 0, units: 0, tx: 0, fpUnits: 0, fpTotal: 0, vicRev: 0, ff: 0 };
    return byDay[d];
  };
  rows.forEach(r => {
    const d = ensure(r.d);
    d.rev += r.rev; d.units += r.q; d.tx += 1;
    if (r.fp) d.fpUnits += r.q;
    d.fpTotal += r.q;
    if (r.t === 'VVIC' || r.t === 'VIC') d.vicRev += r.rev;
  });
  (traffic || []).forEach(t => { ensure(t.d).ff += t.ff; });
  const dates = Object.keys(byDay).sort();
  return dates.map(dt => {
    const d = byDay[dt];
    return {
      date: dt, sales: d.rev, tx: d.tx, units: d.units, ff: d.ff,
      atv: d.tx ? d.rev / d.tx : 0,
      upt: d.tx ? d.units / d.tx : 0,
      vicShare: d.rev ? d.vicRev / d.rev * 100 : 0,
      fpRate: d.fpTotal ? d.fpUnits / d.fpTotal * 100 : 0,
      convRate: d.ff ? (d.tx / d.ff) * 100 : 0,
    };
  });
}

/* ============================================================
   KPI COMPUTATION (adds footfall + conversion)
   ============================================================ */
function computeKPI(rows, traffic) {
  const sales  = rows.reduce((s, r) => s + r.rev, 0);
  const units  = rows.reduce((s, r) => s + r.q, 0);
  const tx     = rows.length;
  const fpUnits = rows.filter(r => r.fp).reduce((s, r) => s + r.q, 0);
  const vicRev = rows.filter(r => r.t === 'VVIC' || r.t === 'VIC').reduce((s, r) => s + r.rev, 0);
  const fpRate = units ? fpUnits / units * 100 : 0;
  const vicShare = sales ? vicRev / sales * 100 : 0;
  const footfall = (traffic || []).reduce((s, t) => s + t.ff, 0);
  const conversion = footfall ? (tx / footfall) * 100 : 0;

  const activeBoutiques = state.filters.boutiques.length
    ? DATA.meta.boutiques.filter(b => state.filters.boutiques.includes(b.name))
    : DATA.meta.boutiques;
  const dailyTarget = activeBoutiques.reduce((s, b) => s + b.monthly_target / 30, 0);
  const startStr = state.filters.dateStart || DATA.meta.date_range.start;
  const endStr   = state.filters.dateEnd   || DATA.meta.date_range.end;
  const days = Math.max(1, Math.floor((new Date(endStr + 'T00:00:00Z') - new Date(startStr + 'T00:00:00Z')) / 86400000) + 1);
  const target = dailyTarget * days;
  const targetPct = target ? (sales / target * 100) : 0;

  return { sales, units, tx, atv: tx ? sales / tx : 0, upt: tx ? units / tx : 0,
           fpRate, vicShare, footfall, conversion, target, targetPct };
}

/* ============================================================
   SPARKLINE
   ============================================================ */
function sparklineSVG(values, color = GOLD) {
  if (!values || values.length < 2) return '';
  const w = 100, h = 26;
  const min = Math.min(...values), max = Math.max(...values);
  const span = max - min || 1;
  const pts = values.map((v, i) =>
    `${((i / (values.length - 1)) * w).toFixed(1)},${(h - 2 - ((v - min) / span) * (h - 4)).toFixed(1)}`
  ).join(' ');
  return `<svg class="w-full h-6" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none">
    <polyline fill="none" stroke="${color}" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" points="${pts}" />
  </svg>`;
}

/* ============================================================
   SLICER BAR (adds Period + Report Date)
   ============================================================ */
function renderSlicerBar() {
  const bar = document.getElementById('slicer-bar');
  if (!bar) return;
  bar.innerHTML = `
    <div class="flex items-center gap-2">
      <span class="text-[10px] uppercase tracking-widest text-muted">Period</span>
      <select id="sl-period" class="period-select">
        <option value="Yesterday">Yesterday</option>
        <option value="WTD">WTD</option>
        <option value="MTD">MTD</option>
        <option value="QTD">QTD</option>
        <option value="YTD">YTD</option>
        <option value="Last 7D">Last 7D</option>
        <option value="Last 30D">Last 30D</option>
        <option value="All Time">All Time</option>
      </select>
    </div>
    <div class="flex items-center gap-2">
      <span class="text-[10px] uppercase tracking-widest text-muted">Report Date</span>
      <input id="sl-report-date" type="date" class="text-xs border border-line px-2 py-1" />
    </div>
    <div class="flex items-center gap-2">
      <span class="text-[10px] uppercase tracking-widest text-muted">Boutique</span>
      <div id="sl-boutique" class="flex gap-1 flex-wrap"></div>
    </div>
    <div class="flex items-center gap-2">
      <span class="text-[10px] uppercase tracking-widest text-muted">Universe</span>
      <div id="sl-universe" class="flex gap-1 flex-wrap"></div>
    </div>
    <div class="flex items-center gap-2">
      <span class="text-[10px] uppercase tracking-widest text-muted">Tier</span>
      <div id="sl-tier" class="flex gap-1 flex-wrap"></div>
    </div>
  `;

  const renderPills = (id, options, selection) => {
    const c = document.getElementById(id);
    if (!c) return;
    c.innerHTML = '';
    options.forEach(opt => {
      const p = document.createElement('button');
      p.className = 'pill' + (selection.includes(opt) ? ' active' : '');
      p.textContent = opt;
      p.onclick = () => {
        const idx = selection.indexOf(opt);
        if (idx >= 0) selection.splice(idx, 1); else selection.push(opt);
        renderAll();
      };
      c.appendChild(p);
    });
  };

  renderPills('sl-boutique', DATA.meta.boutiques.map(b => b.name), state.filters.boutiques);
  renderPills('sl-universe', DATA.meta.universes, state.filters.universes);
  renderPills('sl-tier',     DATA.meta.tiers, state.filters.tiers);

  const periodEl = document.getElementById('sl-period');
  periodEl.value = state.period;
  periodEl.onchange = (e) => { state.period = e.target.value; applyPeriod(); renderAll(); };

  const reportEl = document.getElementById('sl-report-date');
  reportEl.value = state.reportDate;
  reportEl.min = DATA.meta.date_range.start;
  reportEl.max = DATA.meta.date_range.end;
  reportEl.onchange = (e) => {
    state.reportDate = e.target.value;
    applyPeriod();
    renderAll();
  };
}

/* ============================================================
   VIEW TABS
   ============================================================ */
function renderViewTabs() {
  const nav = document.getElementById('view-tabs');
  if (!nav) return;
  const tabs = [
    { key: 'executive', label: 'Executive Briefing' },
    { key: 'boutique',  label: 'Boutique Manager' },
    { key: 'explorer',  label: 'Data Explorer' },
  ];
  nav.innerHTML = tabs.map(t =>
    `<div class="view-tab${state.view === t.key ? ' active' : ''}" data-view="${t.key}">${t.label}</div>`
  ).join('');
  nav.querySelectorAll('.view-tab').forEach(el => {
    el.onclick = () => switchView(el.dataset.view);
  });
}

function switchView(view) {
  state.view = view;
  document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
  document.getElementById('view-' + view).classList.add('active');
  document.querySelectorAll('.view-tab').forEach(t => t.classList.remove('active'));
  document.querySelector(`[data-view="${view}"]`).classList.add('active');
  setTimeout(() => {
    Object.values(CHARTS).forEach(c => c.resize());
    renderAll();
  }, 50);
}

/* ============================================================
   INSIGHTS BANNER (adds footfall + conversion)
   ============================================================ */
function renderInsights() {
  const el = document.getElementById('exec-insights');
  if (!el) return;
  const rows = getRows();
  const traffic = getTraffic();
  if (!rows.length) { el.textContent = 'No data for current filters.'; return; }

  const kpi = computeKPI(rows, traffic);
  const byBoutique = {};
  rows.forEach(r => byBoutique[r.b] = (byBoutique[r.b] || 0) + r.rev);
  const topB = Object.entries(byBoutique).sort((a, b) => b[1] - a[1])[0];

  const byUniv = {};
  rows.forEach(r => byUniv[r.u] = (byUniv[r.u] || 0) + r.rev);
  const topU = Object.entries(byUniv).sort((a, b) => b[1] - a[1])[0];

  const byTier = {};
  rows.forEach(r => byTier[r.t] = (byTier[r.t] || 0) + r.rev);
  const topT = Object.entries(byTier).sort((a, b) => b[1] - a[1])[0];

  const pace = kpi.targetPct - 100;
  const paceWord = pace >= 0 ? 'ahead of' : 'behind';
  const paceClass = pace >= 0 ? 'delta-pos' : 'delta-neg';

  el.innerHTML = `
    <span class="font-semibold">${topB[0]} is pacing ${pace >= 0 ? '+' : ''}${pace.toFixed(1)}% ${paceWord} target</span>,
    driven by <span class="delta-pos">${topT[0]}</span> clients
    and <strong>${topU[0]}</strong> (${(topU[1] / kpi.sales * 100).toFixed(1)}% of revenue).
    Net sales reached <strong>${fmtMoney(kpi.sales)}</strong> across ${fmtInt(kpi.tx)} transactions,
    with <strong>${fmtInt(kpi.footfall)}</strong> boutique visits and a conversion rate of
    <strong>${kpi.conversion.toFixed(1)}%</strong> — pacing
    <span class="${paceClass}">${fmtPct(kpi.targetPct - 100)}</span> vs. target.
  `;
}

/* ============================================================
   KPI CARDS — 7 cards in 2 rows (4 + 3)
   ============================================================ */
function renderKPIs() {
  const row1El = document.getElementById('exec-kpis-row1');
  const row2El = document.getElementById('exec-kpis-row2');
  if (!row1El || !row2El) return;
  const rows = getRows();
  const traffic = getTraffic();
  const kpi = computeKPI(rows, traffic);
  const daily = dailySeries(rows, traffic);

  const cards = [
    { label: 'Net Sales',              value: kpi.sales,     fmt: fmtMoney, spark: daily.map(d => d.sales),    delta: kpi.targetPct - 100, deltaLabel: 'vs. target' },
    { label: 'Footfall',               value: kpi.footfall,  fmt: fmtInt,   spark: daily.map(d => d.ff),       delta: null, deltaLabel: '' },
    { label: 'Conversion Rate',        value: kpi.conversion,fmt: v => `${v.toFixed(1)}%`, spark: daily.map(d => d.convRate), delta: null, deltaLabel: '' },
    { label: 'Avg Transaction Value',  value: kpi.atv,       fmt: fmtMoney, spark: daily.map(d => d.atv),      delta: null, deltaLabel: '' },
    { label: 'Units Per Transaction',  value: kpi.upt,       fmt: v => v.toFixed(2), spark: daily.map(d => d.upt), delta: null, deltaLabel: '' },
    { label: 'VIC Revenue Share',      value: kpi.vicShare,  fmt: v => `${v.toFixed(1)}%`, spark: daily.map(d => d.vicShare), delta: null, deltaLabel: '' },
    { label: 'Full-Price Sell-Through',value: kpi.fpRate,    fmt: v => `${v.toFixed(1)}%`, spark: daily.map(d => d.fpRate), delta: null, deltaLabel: '' },
  ];

  const renderCard = (c, i) => `
    <div class="card p-3 flex flex-col justify-between" style="min-height:110px;">
      <div class="text-[10px] uppercase tracking-widest text-muted">${c.label}</div>
      <div class="kpi-value text-2xl mt-1" id="kpi-val-${i}">${c.fmt(c.value)}</div>
      <div class="text-[10px] mt-1 ${c.delta !== null ? (c.delta >= 0 ? 'delta-pos' : 'delta-neg') : 'text-muted'}">
        ${c.delta !== null ? `${c.delta >= 0 ? '▲' : '▼'} ${Math.abs(c.delta).toFixed(1)}% ${c.deltaLabel}` : c.deltaLabel || '&nbsp;'}
      </div>
      <div class="spark mt-2 opacity-80">${sparklineSVG(c.spark)}</div>
    </div>
  `;

  row1El.innerHTML = cards.slice(0, 4).map((c, i) => renderCard(c, i)).join('');
  row2El.innerHTML = cards.slice(4, 7).map((c, i) => renderCard(c, i + 4)).join('');
}

/* ============================================================
   DAILY PACING CHART
   ============================================================ */
function renderDailyChart() {
  const c = chart('chart-daily');
  if (!c) return;
  const rows = getRows('day');
  const traffic = getTraffic('day');
  const daily = dailySeries(rows, traffic);
  const activeBoutiques = state.filters.boutiques.length
    ? DATA.meta.boutiques.filter(b => state.filters.boutiques.includes(b.name))
    : DATA.meta.boutiques;
  const dailyTarget = activeBoutiques.reduce((s, b) => s + b.monthly_target / 30, 0);

  const zoomStart = daily.length > 400 ? Math.max(0, 100 - (180 / daily.length) * 100) : 0;

  c.setOption({
    tooltip: { trigger: 'axis', ...tooltipStyle,
      formatter: (p) => {
        const date = p[0].axisValue;
        const sales = p.find(x => x.seriesName === 'Sales')?.value || 0;
        const target = p.find(x => x.seriesName === 'Target')?.value || 0;
        const gap = sales - target;
        return `<div class="font-semibold mb-1">${date}</div>
          Sales: <b>${fmtMoney(sales)}</b><br/>
          Target: <b>${fmtMoney(target)}</b><br/>
          Gap: <span style="color:${gap >= 0 ? SAGE : NEG};font-weight:600">${gap >= 0 ? '+' : ''}${fmtMoney(gap)}</span>`;
      }},
    grid: { left: 55, right: 20, top: 15, bottom: 55 },
    xAxis: { type: 'category', data: daily.map(d => d.date.slice(5)), ...axisStyle,
             axisLabel: { ...axisStyle.axisLabel, hideOverlap: true } },
    yAxis: { type: 'value', ...axisStyle,
             axisLabel: { ...axisStyle.axisLabel, formatter: v => fmtMoney(v) } },
    dataZoom: [
      { type: 'inside', start: zoomStart, end: 100 },
      { type: 'slider', start: zoomStart, end: 100, height: 22, bottom: 8,
        borderColor: BORDER, fillerColor: 'rgba(184,146,74,0.15)',
        handleStyle: { color: GOLD }, textStyle: { color: MUTED, fontSize: 10 } },
    ],
    series: [
      { name: 'Sales', type: 'line', smooth: false,
        data: daily.map(d => d.sales),
        lineStyle: { color: GOLD, width: 1.8 },
        areaStyle: { color: 'rgba(184,146,74,0.12)' },
        symbol: 'circle', symbolSize: 4, showSymbol: false,
        emphasis: { itemStyle: { color: INK, borderColor: GOLD, borderWidth: 2 } } },
      { name: 'Target', type: 'line',
        data: daily.map(() => dailyTarget),
        lineStyle: { color: INK, type: 'dashed', width: 1.3 },
        symbol: 'none' },
    ],
    animationDuration: 600,
  }, true);

  c.off('click');
  c.on('click', (p) => {
    if (p.componentType !== 'series') return;
    const dateIdx = p.dataIndex;
    const clickedDate = daily[dateIdx]?.date;
    if (!clickedDate) return;
    state.cross.day = state.cross.day === clickedDate ? null : clickedDate;
    renderAll();
  });
}

/* ============================================================
   RESIDENCY DONUT
   ============================================================ */
function renderResidencyChart() {
  const c = chart('chart-residency');
  if (!c) return;
  const rows = getRows('residency');
  const byR = {};
  rows.forEach(r => byR[r.r] = (byR[r.r] || 0) + r.rev);
  const data = Object.entries(byR)
    .filter(([, v]) => v > 0)
    .map(([name, value]) => ({ name, value }));

  c.setOption({
    tooltip: { trigger: 'item', ...tooltipStyle,
      formatter: (p) => `<b>${p.name}</b><br/>${fmtMoney(p.value)}<br/>${p.percent}%` },
    legend: { bottom: 0, textStyle: { color: INK, fontSize: 11, fontFamily: 'Inter' } },
    series: [{
      type: 'pie', radius: ['42%', '68%'], center: ['50%', '45%'],
      data,
      label: { formatter: '{b}\n{d}%', fontSize: 11, color: INK, fontFamily: 'Inter' },
      itemStyle: { borderColor: '#FFFFFF', borderWidth: 2 },
      color: [GOLD, INK, '#C9B98F'],
    }],
    animationDuration: 600,
  }, true);

  c.off('click');
  c.on('click', (p) => {
    state.cross.residency = state.cross.residency === p.name ? null : p.name;
    renderAll();
  });
}

/* ============================================================
   STORE MIX DONUT (NEW)
   ============================================================ */
function renderStoreMixChart() {
  const c = chart('chart-store-mix');
  if (!c) return;
  const rows = getRows();
  const byB = {};
  rows.forEach(r => byB[r.b] = (byB[r.b] || 0) + r.rev);
  const data = Object.entries(byB)
    .filter(([, v]) => v > 0)
    .sort((a, b) => b[1] - a[1])
    .map(([name, value]) => ({ name, value }));

  c.setOption({
    tooltip: { trigger: 'item', ...tooltipStyle,
      formatter: (p) => `<b>${p.name}</b><br/>${fmtMoney(p.value)}<br/>${p.percent}%` },
    legend: { bottom: 0, textStyle: { color: INK, fontSize: 10, fontFamily: 'Inter' } },
    series: [{
      type: 'pie', radius: ['42%', '68%'], center: ['50%', '45%'],
      data,
      label: {
        formatter: (p) => p.name.length > 14 ? p.name.slice(0, 12) + '…\n' + p.percent.toFixed(1) + '%' : p.name + '\n' + p.percent.toFixed(1) + '%',
        fontSize: 10, color: INK, fontFamily: 'Inter',
      },
      itemStyle: { borderColor: '#FFFFFF', borderWidth: 2 },
      color: [GOLD, INK, '#C9B98F', '#8C6D46'],
    }],
    animationDuration: 600,
  }, true);

  c.off('click');
  c.on('click', (p) => {
    const idx = state.filters.boutiques.indexOf(p.name);
    if (idx >= 0) state.filters.boutiques.splice(idx, 1);
    else state.filters.boutiques.push(p.name);
    renderAll();
  });
}

/* ============================================================
   TIER MIX DONUT (NEW)
   ============================================================ */
function renderTierMixChart() {
  const c = chart('chart-tier-mix');
  if (!c) return;
  const rows = getRows();
  const byT = {};
  rows.forEach(r => byT[r.t] = (byT[r.t] || 0) + r.rev);
  const tierOrder = ['VVIC', 'VIC', 'Repeat', 'New-to-Brand'];
  const data = tierOrder
    .filter(t => byT[t])
    .map(t => ({ name: t, value: byT[t] }));
  const colorMap = { 'VVIC': INK, 'VIC': GOLD, 'Repeat': '#C9B98F', 'New-to-Brand': '#8C6D46' };

  c.setOption({
    tooltip: { trigger: 'item', ...tooltipStyle,
      formatter: (p) => `<b>${p.name}</b><br/>${fmtMoney(p.value)}<br/>${p.percent}%` },
    legend: { bottom: 0, textStyle: { color: INK, fontSize: 10, fontFamily: 'Inter' } },
    series: [{
      type: 'pie', radius: ['42%', '68%'], center: ['50%', '45%'],
      data: data.map(d => ({ ...d, itemStyle: { color: colorMap[d.name] } })),
      label: { formatter: '{b}\n{d}%', fontSize: 10, color: INK, fontFamily: 'Inter' },
      itemStyle: { borderColor: '#FFFFFF', borderWidth: 2 },
    }],
    animationDuration: 600,
  }, true);

  c.off('click');
  c.on('click', (p) => {
    const idx = state.filters.tiers.indexOf(p.name);
    if (idx >= 0) state.filters.tiers.splice(idx, 1);
    else state.filters.tiers.push(p.name);
    renderAll();
  });
}

/* ============================================================
   UNIVERSE BAR — with % mix labels
   ============================================================ */
function renderUniverseChart() {
  const c = chart('chart-universe');
  if (!c) return;
  const rows = getRows('universe');
  const byU = {};
  rows.forEach(r => byU[r.u] = (byU[r.u] || 0) + r.rev);
  const total = Object.values(byU).reduce((s, v) => s + v, 0);
  const data = Object.entries(byU).sort((a, b) => a[1] - b[1]);

  c.setOption({
    tooltip: { trigger: 'axis', ...tooltipStyle, axisPointer: { type: 'shadow' },
      formatter: (p) => {
        const val = p[0].value;
        const pct = total ? (val / total * 100).toFixed(1) : '0';
        return `<b>${p[0].name}</b><br/>${fmtMoney(val)}<br/>${pct}% of total`;
      }},
    grid: { left: 140, right: 110, top: 10, bottom: 20 },
    xAxis: { type: 'value', ...axisStyle,
             axisLabel: { ...axisStyle.axisLabel, formatter: v => fmtMoney(v) } },
    yAxis: { type: 'category', data: data.map(d => d[0]), ...axisStyle },
    series: [{
      type: 'bar', data: data.map(d => ({
        value: d[1],
        itemStyle: { color: state.cross.universe === d[0] ? INK : GOLD },
      })),
      barMaxWidth: 24,
      label: {
        show: true, position: 'right',
        formatter: (p) => `${fmtMoney(p.value)}  ·  ${total ? (p.value / total * 100).toFixed(1) : 0}%`,
        color: INK, fontSize: 11, fontFamily: 'Inter', fontWeight: 500,
      },
    }],
    animationDuration: 600,
  }, true);

  c.off('click');
  c.on('click', (p) => {
    state.cross.universe = state.cross.universe === p.name ? null : p.name;
    renderAll();
  });
}

/* ============================================================
   FUNNEL
   ============================================================ */
function renderFunnelChart() {
  const c = chart('chart-funnel');
  if (!c) return;
  const cl = getClienteling();
  const stages = [
    { name: 'Outreach Sent', value: cl.reduce((s, r) => s + r.out, 0), color: GOLD },
    { name: 'Appointments',  value: cl.reduce((s, r) => s + r.bk, 0),  color: '#C9A85C' },
    { name: 'Completed',     value: cl.reduce((s, r) => s + r.cm, 0),  color: '#8F7A4A' },
    { name: 'Converted',     value: cl.reduce((s, r) => s + r.cv, 0),  color: INK },
  ];

  c.setOption({
    tooltip: { trigger: 'item', ...tooltipStyle },
    series: [{
      type: 'funnel', left: '10%', right: '10%', top: 20, bottom: 20,
      width: '80%', minSize: '30%', maxSize: '100%',
      sort: 'descending', gap: 4,
      label: { show: true, position: 'inside', fontSize: 11, color: '#FFFFFF',
               fontFamily: 'Inter', formatter: p => `${p.name}\n${p.value}` },
      data: stages.map(s => ({ name: s.name, value: s.value, itemStyle: { color: s.color } })),
    }],
    animationDuration: 600,
  }, true);
}

/* ============================================================
   CHANNEL BREAKDOWN
   ============================================================ */
function renderChannelChart() {
  const c = chart('chart-channel');
  if (!c) return;
  const rows = getRows();
  const byCh = {};
  rows.forEach(r => byCh[r.ch] = (byCh[r.ch] || 0) + r.rev);
  const total = Object.values(byCh).reduce((s, v) => s + v, 0);
  const data = Object.entries(byCh).sort((a, b) => b[1] - a[1]);

  c.setOption({
    tooltip: { trigger: 'axis', ...tooltipStyle, axisPointer: { type: 'shadow' },
      formatter: (p) => `<b>${p[0].name}</b><br/>${fmtMoney(p[0].value)}` },
    grid: { left: 140, right: 110, top: 10, bottom: 20 },
    xAxis: { type: 'value', ...axisStyle,
             axisLabel: { ...axisStyle.axisLabel, formatter: v => fmtMoney(v) } },
    yAxis: { type: 'category', data: data.map(d => d[0]), ...axisStyle },
    series: [{
      type: 'bar', data: data.map(d => d[1]), barMaxWidth: 24,
      itemStyle: { color: GOLD },
      label: {
        show: true, position: 'right',
        formatter: (p) => `${fmtMoney(p.value)}  ·  ${total ? (p.value / total * 100).toFixed(1) : 0}%`,
        color: INK, fontSize: 11, fontFamily: 'Inter',
      },
    }],
    animationDuration: 600,
  }, true);
}

/* ============================================================
   CA LEADERBOARD — with % of Sales column
   ============================================================ */
window.toggleAdvisor = (name) => {
  state.cross.advisor = state.cross.advisor === name ? null : name;
  renderAll();
};

function renderCALeaderboard() {
  const el = document.getElementById('ca-leaderboard');
  if (!el) return;
  const rows = getRows('advisor');
  const totalRevenue = rows.reduce((s, r) => s + r.rev, 0);
  const byA = {};
  rows.forEach(r => {
    if (!byA[r.a]) byA[r.a] = { b: r.b, rev: 0, tx: 0, units: 0, vicTx: 0 };
    byA[r.a].rev += r.rev;
    byA[r.a].tx += 1;
    byA[r.a].units += r.q;
    if (r.t === 'VVIC' || r.t === 'VIC') byA[r.a].vicTx += 1;
  });

  const data = Object.entries(byA).map(([name, d]) => ({
    name, boutique: d.b, rev: d.rev, tx: d.tx,
    atv: d.tx ? d.rev / d.tx : 0,
    upt: d.tx ? d.units / d.tx : 0,
    vicRate: d.tx ? d.vicTx / d.tx * 100 : 0,
    share: totalRevenue ? (d.rev / totalRevenue * 100) : 0,
  })).sort((a, b) => b.rev - a.rev);

  let html = '<table><thead><tr><th>Advisor</th><th>Boutique</th><th>Transactions</th><th>Revenue</th><th>Share %</th><th>ATV</th><th>UPT</th><th>VIC Rate</th></tr></thead><tbody>';
  data.forEach(d => {
    const active = state.cross.advisor === d.name;
    html += `<tr class="cursor-pointer" onclick="toggleAdvisor('${d.name}')" style="${active ? 'background:#FAF8F5;' : ''}">
      <td class="font-medium">${d.name}${active ? ' <span class="text-gold">●</span>' : ''}</td>
      <td>${d.boutique}</td>
      <td class="tabular">${fmtInt(d.tx)}</td>
      <td class="tabular">${fmtMoney(d.rev)}</td>
      <td class="tabular font-semibold">${d.share.toFixed(1)}%</td>
      <td class="tabular">${fmtMoney(d.atv)}</td>
      <td class="tabular">${d.upt.toFixed(2)}</td>
      <td class="tabular">${d.vicRate.toFixed(1)}%</td>
    </tr>`;
  });
  html += '</tbody></table>';
  el.innerHTML = html;
}

/* ============================================================
   DATA EXPLORER
   ============================================================ */
window.sortExplorer = (key) => {
  if (state.explorer.sortKey === key) {
    state.explorer.sortDir = state.explorer.sortDir === 'asc' ? 'desc' : 'asc';
  } else {
    state.explorer.sortKey = key;
    state.explorer.sortDir = 'desc';
  }
  renderExplorerTable();
};

window.goToPage = (p) => {
  state.explorer.page = p;
  renderExplorerTable();
};

function renderExplorerTable() {
  const el = document.getElementById('explorer-table');
  if (!el) return;
  const rows = getRows();
  const search = state.explorer.search.toLowerCase();
  let filtered = rows.filter(r => {
    if (!search) return true;
    return [r.id, r.d, r.b, r.t, r.r, r.u, r.c, r.a, r.ch]
      .some(v => String(v).toLowerCase().includes(search));
  });

  const k = state.explorer.sortKey;
  const dir = state.explorer.sortDir === 'asc' ? 1 : -1;
  filtered.sort((a, b) => {
    const av = a[k], bv = b[k];
    if (typeof av === 'number' && typeof bv === 'number') return (av - bv) * dir;
    return String(av).localeCompare(String(bv)) * dir;
  });

  const total = filtered.length;
  const ps = state.explorer.pageSize;
  const totalPages = Math.max(1, Math.ceil(total / ps));
  if (state.explorer.page > totalPages) state.explorer.page = 1;
  const start = (state.explorer.page - 1) * ps;
  const pageRows = filtered.slice(start, start + ps);

  const cols = [
    { key: 'id',  label: 'ID' },
    { key: 'd',   label: 'Date' },
    { key: 'b',   label: 'Boutique' },
    { key: 't',   label: 'Tier' },
    { key: 'r',   label: 'Residency' },
    { key: 'u',   label: 'Universe' },
    { key: 'c',   label: 'Category' },
    { key: 'a',   label: 'Advisor' },
    { key: 'ch',  label: 'Channel' },
    { key: 'q',   label: 'Units' },
    { key: 'rev', label: 'Revenue' },
    { key: 'fp',  label: 'Full Price' },
  ];

  let html = '<table><thead><tr>';
  cols.forEach(c => {
    const arrow = state.explorer.sortKey === c.key ? (state.explorer.sortDir === 'asc' ? ' ↑' : ' ↓') : '';
    html += `<th onclick="sortExplorer('${c.key}')">${c.label}${arrow}</th>`;
  });
  html += '</tr></thead><tbody>';
  pageRows.forEach(r => {
    html += `<tr>
      <td class="tabular">${r.id}</td>
      <td>${r.d}</td>
      <td>${r.b}</td>
      <td>${r.t}</td>
      <td>${r.r}</td>
      <td>${r.u}</td>
      <td>${r.c}</td>
      <td>${r.a}</td>
      <td>${r.ch}</td>
      <td class="tabular">${r.q}</td>
      <td class="tabular">${fmtMoney(r.rev)}</td>
      <td>${r.fp ? '<span class="delta-pos">✓</span>' : '<span class="text-muted">—</span>'}</td>
    </tr>`;
  });
  html += '</tbody></table>';
  el.innerHTML = html;

  const pag = document.getElementById('explorer-pagination');
  if (pag) {
    let phtml = `<span class="text-muted">Showing ${start + 1}–${Math.min(start + ps, total)} of ${fmtInt(total)}</span>`;
    if (totalPages > 1) {
      phtml += '<div class="flex gap-1">';
      if (state.explorer.page > 1) phtml += `<button class="pill" onclick="goToPage(${state.explorer.page - 1})">‹</button>`;
      for (let i = Math.max(1, state.explorer.page - 2); i <= Math.min(totalPages, state.explorer.page + 2); i++) {
        phtml += `<button class="pill ${i === state.explorer.page ? 'active' : ''}" onclick="goToPage(${i})">${i}</button>`;
      }
      if (state.explorer.page < totalPages) phtml += `<button class="pill" onclick="goToPage(${state.explorer.page + 1})">›</button>`;
      phtml += '</div>';
    }
    pag.innerHTML = phtml;
  }
}

/* ============================================================
   CSV EXPORT
   ============================================================ */
function downloadCSV() {
  const rows = getRows();
  if (!rows.length) return;
  const headers = Object.keys(rows[0]);
  let csv = headers.join(',') + '\n';
  rows.forEach(r => {
    csv += headers.map(h => {
      const v = r[h];
      if (typeof v === 'string' && (v.includes(',') || v.includes('"')))
        return `"${v.replace(/"/g, '""')}"`;
      return v;
    }).join(',') + '\n';
  });
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `transactions_${state.filters.dateStart}_${state.filters.dateEnd}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

/* ============================================================
   ORCHESTRATOR
   ============================================================ */
function renderAll() {
  renderSlicerBar();
  if (state.view === 'executive') {
    renderInsights();
    renderKPIs();
    renderDailyChart();
    renderResidencyChart();
    renderStoreMixChart();
    renderTierMixChart();
    renderUniverseChart();
  } else if (state.view === 'boutique') {
    renderFunnelChart();
    renderChannelChart();
    renderCALeaderboard();
  } else if (state.view === 'explorer') {
    renderExplorerTable();
  }
}

/* ============================================================
   EVENTS
   ============================================================ */
function bindEvents() {
  document.getElementById('reset-btn').onclick = () => {
    state.period = 'Last 30D';
    state.reportDate = DATA.meta.date_range.end;
    applyPeriod();
    state.filters.boutiques = [];
    state.filters.universes = [];
    state.filters.tiers = [];
    state.cross = { residency: null, universe: null, advisor: null, day: null };
    state.explorer.page = 1;
    renderAll();
  };
  const searchEl = document.getElementById('explorer-search');
  if (searchEl) {
    searchEl.oninput = (e) => {
      state.explorer.search = e.target.value;
      state.explorer.page = 1;
      renderExplorerTable();
    };
  }
  const dlEl = document.getElementById('explorer-download');
  if (dlEl) dlEl.onclick = downloadCSV;
}

/* ============================================================
   INIT
   ============================================================ */
function init() {
  try {
    DATA = generateData();
    state.reportDate = DATA.meta.date_range.end;   // '2026-12-15'
    applyPeriod();
    renderViewTabs();
    bindEvents();
    renderAll();
    console.log(`✓ Generated ${DATA.transactions.length} transactions + ${DATA.clienteling.length} clienteling + ${DATA.traffic.length} traffic records (${DATA.meta.date_range.start} → ${DATA.meta.date_range.end})`);
  } catch (e) {
    document.body.innerHTML = `<div style="padding:40px;font-family:Inter;color:#A63A3A">
      <h2>Failed to generate data</h2><p>${e.message}</p></div>`;
    console.error(e);
  }
}
document.addEventListener('DOMContentLoaded', init);
