/* ============================================================
   Maison Lumière · Executive Intelligence
   State machine + Power BI-style cross-filtering + ECharts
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
  filters: { boutiques: [], universes: [], tiers: [], dateStart: null, dateEnd: null },
  cross:   { residency: null, universe: null, advisor: null, day: null },
  explorer:{ search: '', sortKey: 'd', sortDir: 'desc', page: 1, pageSize: 15 },
};

/* ---------- Utility ---------- */
const fmtMoney = (v) => {
  if (Math.abs(v) >= 1e6) return `$${(v / 1e6).toFixed(2)}M`;
  if (Math.abs(v) >= 1e3) return `$${(v / 1e3).toFixed(0)}K`;
  return `$${Math.round(v).toLocaleString()}`;
};
const fmtPct = (v, d = 1) => `${v >= 0 ? '+' : ''}${v.toFixed(d)}%`;
const fmtInt = (v) => Math.round(v).toLocaleString();

/* ---------- Chart helper ---------- */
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
  axisLabel: { color: MUTED, fontSize: 10, fontFamily: 'er' },
  splitLine: { lineStyle: { color: BORDER, type: 'dashed' } },
};
const tooltipStyle = {
  backgroundColor: '#FFFFFF',
  borderColor: GOLD,
  borderWidth: 1,
  textStyle: { color: INK, fontFamily: 'er', fontSize: 11 },
  extraCssText: 'box-shadow: 0 2px 8px rgba(0,0,0,0.08); border-radius: 0;',
};

/* ---------- Filtering ---------- */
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

/* ---------- Daily series ---------- */
function dailySeries(rows) {
  const byDay = {};
  rows.forEach(r => {
    if (!byDay[r.d]) byDay[r.d] = { rev: 0, units: 0, tx: 0, fpUnits: 0, fpTotal: 0, vicRev: 0 };
    const d = byDay[r.d];
    d.rev += r.rev; d.units += r.q; d.tx += 1;
    if (r.fp) d.fpUnits += r.q;
    d.fpTotal += r.q;
    if (r.t === 'VVIC' || r.t === 'VIC') d.vicRev += r.rev;
  });
  const dates = Object.keys(byDay).sort();
  return dates.map(dt => {
    const d = byDay[dt];
    return {
      date: dt, sales: d.rev, tx: d.tx, units: d.units,
      atv: d.tx ? d.rev / d.tx : 0,
      upt: d.tx ? d.units / d.tx : 0,
      vicShare: d.rev ? d.vicRev / d.rev * 100 : 0,
      fpRate: d.fpTotal ? d.fpUnits / d.fpTotal * 100 : 0,
    };
  });
}

/* ---------- KPIs ---------- */
function computeKPI(rows) {
  const sales = rows.reduce((s, r) => s + r.rev, 0);
  const units = rows.reduce((s, r) => s + r.q, 0);
  const tx = rows.length;
  const fpUnits = rows.filter(r => r.fp).reduce((s, r) => s + r.q, 0);
  const vicRev = rows.filter(r => r.t === 'VVIC' || r.t === 'VIC').reduce((s, r) => s + r.rev, 0);
  const fpRate = units ? fpUnits / units * 100 : 0;
  const vicShare = sales ? vicRev / sales * 100 : 0;

  const activeBoutiques = state.filters.boutiques.length
    ? DATA.meta.boutiques.filter(b => state.filters.boutiques.includes(b.name))
    : DATA.meta.boutiques;
  const dailyTarget = activeBoutiques.reduce((s, b) => s + b.monthly_target / 30, 0);
  const startStr = state.filters.dateStart || DATA.meta.date_range.start;
  const endStr   = state.filters.dateEnd   || DATA.meta.date_range.end;
  const days = Math.max(1, Math.floor((new Date(endStr) - new Date(startStr)) / 86400000) + 1);
  const target = dailyTarget * days;
  const targetPct = target ? (sales / target * 100) : 0;

  return { sales, units, tx, atv: tx ? sales / tx : 0, upt: tx ? units / tx : 0,
           fpRate, vicShare, target, targetPct };
}

/* ---------- Sparkline ---------- */
function sparklineSVG(values, color = GOLD) {
  if (!values || values.length < 2) return '';
  const w = 100, h = 26;
  const min = Math.min(...values), max = Math.max(...values);
  const span = max - min || 1;
  const pts = values.map((v, i) =>
    `${((i / (values.length - 1)) * w).toFixed(1)},${(h - 2 - ((v - min) / span) * (h - 4)).toFixed(1)}`
  ).join(' ');
  return `<svg class="w-full h-6" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none">
    <polyline fill="none" stroke="${color}" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" pos="${pts}" />
  </svg>`;
}

/* ---------- Count-up animation ---------- */
function animateValue(el, newValue, formatter) {
  if (!el) return;
  const old = parseFloat(el.dataset.v || '0');
  if (Math.abs(newValue - old) < 0.01) { el.textContent = formatter(newValue); return; }
  el.dataset.v = newValue;
  const t0 = performance.now(), dur = 500;
  function tick(now) {
    const t = Math.min((now - t0) / dur, 1);
    const eased = 1 - Math.pow(1 - t, 3);
    el.textContent = formatter(old + (newValue - old) * eased);
    if (t < 1) requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
}

/* ---------- Render slicer bar ---------- */
function renderSlicerBar() {
  const bar = document.getElementById('slicer-bar');
  if (!bar) return;
  bar.innerHTML = `
    <div class="flex items-center gap-2">
      <span class="text-[10px] uppercase tracking-widest text-muted">Boutique</span>
      <div id="sl-boutique" class="flex gap-1 flex-wrap"></div>
    </div>
    <div class="flex items-center gap-2">
      <span class="text-[10px] uppercase tracking-widest text-muted">Date</span>
      <input id="sl-date-start" type="date" class="px-2 py-1 border border-line" />
      <span class="text-muted">→</span>
      <input id="sl-date-end" type="date" class="px-2 py-1 border border-line" />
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

  const renderPills = (id, options, selection, key) => {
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

  const startEl = document.getElementById('sl-date-start');
  const endEl   = document.getElementById('sl-date-end');
  startEl.value = state.filters.dateStart || DATA.meta.date_range.start;
  endEl.value   = state.filters.dateEnd   || DATA.meta.date_range.end;
  startEl.onchange = (e) => { state.filters.dateStart = e.target.value; renderAll(); };
  endEl.onchange   = (e) => { state.filters.dateEnd = e.target.value; renderAll(); };
}

/* ---------- View tabs ---------- */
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

/* ---------- Insights banner ---------- */
function renderInsights() {
  const el = document.getElementById('exec-insights');
  if (!el) return;
  const rows = getRows();
  if (!rows.length) { el.textContent = 'No data for current filters.'; return; }

  const kpi = computeKPI(rows);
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
    Net sales reached <strong>${fmtMoney(kpi.sales)}</strong> across ${fmt(kpi.tx)} transactions,
    with <span class="${paceClass}">${fmtPct(kpi.targetPct - 100)}</span> vs. target.
  `;
}

/* ---------- KPI cards ---------- */
function renderKPIs() {
  const el = document.getElementById('exec-kpis');
  if (!el) return;
  const rows = getRows();
  const kpi = computeKPI(rows);
  const daily = dailySeries(rows);

  const cards = [
    { label: 'MTD Net Sales',    value: kpi.sales,     fmt: fmtMoney, spark: daily.map(d => d.sales),    delta: kpi.targetPct - 100, deltaLabel: 'vs. target' },
    { label: 'Target Achievement', value: kpi.targetPct, fmt: v => `${v.toFixed(1)}%`, spark: daily.map((_, i) => i), delta: kpi.targetPct - 100, deltaLabel: 'vs. target' },
    { label: 'Average Transaction Value', value: kpi.atv, fmt: fmtMoney, spark: daily.map(d => d.atv),  delta: null, deltaLabel: '' },
    { label: 'Units Per Transaction', value: kpi.upt,    fmt: v => v.toFixed(2), spark: daily.map(d => d.upt), delta: null, deltaLabel: '' },
    { label: 'VIC Revenue Share',  value: kpi.vicShare, fmt: v => `${v.toFixed(1)}%`, spark: daily.map(d => d.vicShare), delta: null, deltaLabel: '' },
    { label: 'Full-Price Sell-Through', value: kpi.fpRate, fmt: v => `${v.toFixed(1)}%`, spark: daily.map(d => d.fpRate), delta: null, deltaLabel: '' },
  ];

  // Render 5 cards in a row (first 5)
  el.innerHTML = cards.slice(0, 5).map((c, i) => `
    <div class="card p-3 flex flex-col justify-between" style="min-height:110px;">
      <div class="text-[10px] uppercase tracking-widest text-muted">${c.label}</div>
      <div class="kpi-value text-2xl mt-1" id="kpi-val-${i}" data-v="${c.value}">${c.fmt(c.value)}</div>
      <div class="text-[10px] mt-1 ${c.delta !== null ? (c.delta >= 0 ? 'delta-pos' : 'delta-neg') : 'text-muted'}">
        ${c.delta !== null ? `${c.delta >= 0 ? '▲' : '▼'} ${Math.abs(c.delta).toFixed(1)}% ${c.deltaLabel}` : c.deltaLabel || '&nbsp;'}
      </div>
      <div class="spark mt-2 opacity-80">${sparklineSVG(c.spark)}</div>
    </div>
  `).join('');
}

/* ---------- Daily combo chart ---------- */
function renderDailyChart() {
  const c = chart('chart-daily');
  if (!c) return;
  const rows = getRows('day');
  const daily = dailySeries(rows);
  const activeBoutiques = state.filters.boutiques.length
    ? DATA.meta.boutiques.filter(b => state.filters.boutiques.includes(b.name))
    : DATA.meta.boutiques;
  const dailyTarget = activeBoutiques.reduce((s, b) => s + b.monthly_target / 30, 0);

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
    grid: { left: 55, right: 20, top: 15, bottom: 40 },
    xAxis: { type: 'category', data: daily.map(d => d.date.slice(5)), ...axisStyle },
    yAxis: { type: 'value', axisLabel: { ...axisStyle.axisLabel, formatter: v => fmtMoney(v) }, ...axisStyle },
    series: [
      { name: 'Sales', type: 'bar',
        data: daily.map(d => ({ value: d.sales, itemStyle: { color: d.date === state.cross.day ? INK : GOLD } })),
        barMaxWidth: 22, itemStyle: { color: GOLD } },
      { name: 'Target', type: 'line', data: daily.map(() => dailyTarget),
        lineStyle: { color: INK, type: 'dashed', width: 1.5 }, symbol: 'none' },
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

/* ---------- Residency donut ---------- */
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
    legend: { bottom: 0, textStyle: { color: INK, fontSize: 11, fontFamily: 'er' } },
    series: [{
      type: 'pie', radius: ['42%', '68%'], center: ['50%', '45%'],
      data,
      label: { formatter: '{b}\n{d}%', fontSize: 11, color: INK, fontFamily: 'er' },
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

/* ---------- Universe horizontal bar ---------- */
function renderUniverseChart() {
  const c = chart('chart-universe');
  if (!c) return;
  const rows = getRows('universe');
  const byU = {};
  rows.forEach(r => byU[r.u] = (byU[r.u] || 0) + r.rev);
  const data = Object.entries(byU).sort((a, b) => a[1] - b[1]);

  c.setOption({
    tooltip: { trigger: 'axis', ...tooltipStyle, axisPoer: { type: 'shadow' },
      formatter: (p) => `<b>${p[0].name}</b><br/>${fmtMoney(p[0].value)}` },
    grid: { left: 140, right: 60, top: 10, bottom: 20 },
    xAxis: { type: 'value', ...axisStyle, axisLabel: { ...axisStyle.axisLabel, formatter: v => fmtMoney(v) } },
    yAxis: { type: 'category', data: data.map(d => d[0]), ...axisStyle },
    series: [{
      type: 'bar', data: data.map(d => ({
        value: d[1],
        itemStyle: { color: state.cross.universe === d[0] ? INK : GOLD }
      })),
      barMaxWidth: 24,
      label: { show: true, position: 'right', formatter: p => fmtMoney(p.value),
               color: INK, fontSize: 11, fontFamily: 'er' },
    }],
    animationDuration: 600,
  }, true);

  c.off('click');
  c.on('click', (p) => {
    state.cross.universe = state.cross.universe === p.name ? null : p.name;
    renderAll();
  });
}

/* ---------- Funnel ---------- */
function renderFunnelChart() {
  const c = chart('chart-funnel');
  if (!c) return;
  const cl = getClienteling();
  const stages = [
    { name: 'Outreach Sent',    value: cl.reduce((s, r) => s + r.out, 0), color: GOLD },
    { name: 'Appoments',     value: cl.reduce((s, r) => s + r.bk, 0),  color: '#C9A85C' },
    { name: 'Completed',        value: cl.reduce((s, r) => s + r.cm, 0),  color: '#8F7A4A' },
    { name: 'Converted',        value: cl.reduce((s, r) => s + r.cv, 0),  color: INK },
  ];

  c.setOption({
    tooltip: { trigger: 'item', ...tooltipStyle },
    series: [{
      type: 'funnel', left: '10%', right: '10%', top: 20, bottom: 20,
      width: '80%', minSize: '30%', maxSize: '100%',
      sort: 'descending', gap: 4,
      label: { show: true, position: 'inside', fontSize: 11, color: '#FFFFFF',
               fontFamily: 'er', formatter: p => `${p.name}\n${p.value}` },
      data: stages.map(s => ({ name: s.name, value: s.value, itemStyle: { color: s.color } })),
    }],
    animationDuration: 600,
  }, true);
}

/* ---------- Channel breakdown ---------- */
function renderChannelChart() {
  const c = chart('chart-channel');
  if (!c) return;
  const rows = getRows();
  const byCh = {};
  rows.forEach(r => byCh[r.ch] = (byCh[r.ch] || 0) + r.rev);
  const data = Object.entries(byCh).sort((a, b) => b[1] - a[1]);

  c.setOption({
    tooltip: { trigger: 'axis', ...tooltipStyle, axisPoer: { type: 'shadow' },
      formatter: (p) => `<b>${p[0].name}</b><br/>${fmtMoney(p[0].value)}` },
    grid: { left: 140, right: 60, top: 10, bottom: 20 },
    xAxis: { type: 'value', ...axisStyle, axisLabel: { ...axisStyle.axisLabel, formatter: v => fmtMoney(v) } },
    yAxis: { type: 'category', data: data.map(d => d[0]), ...axisStyle },
    series: [{
      type: 'bar', data: data.map(d => d[1]), barMaxWidth: 24,
      itemStyle: { color: GOLD },
      label: { show: true, position: 'right', formatter: p => fmtMoney(p.value),
               color: INK, fontSize: 11, fontFamily: 'er' },
    }],
    animationDuration: 600,
  }, true);
}

/* ---------- CA Leaderboard ---------- */
window.toggleAdvisor = (name) => {
  state.cross.advisor = state.cross.advisor === name ? null : name;
  renderAll();
};

function renderCALeaderboard() {
  const el = document.getElementById('ca-leaderboard');
  if (!el) return;
  const rows = getRows('advisor');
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
  })).sort((a, b) => b.rev - a.rev);

  let html = '<table><thead><tr><th>Advisor</th><th>Boutique</th><th>Transactions</th><th>Revenue</th><th>ATV</th><th>UPT</th><th>VIC Rate</th></tr></thead><tbody>';
  data.forEach(d => {
    const active = state.cross.advisor === d.name;
    html += `<tr class="cursor-poer" onclick="toggleAdvisor('${d.name}')" style="${active ? 'background:#FAF8F5;' : ''}">
      <td class="font-medium">${d.name}${active ? ' <span class="text-gold">●</span>' : ''}</td>
      <td>${d.boutique}</td>
      <td class="tabular">${fmtInt(d.tx)}</td>
      <td class="tabular">${fmtMoney(d.rev)}</td>
      <td class="tabular">${fmtMoney(d.atv)}</td>
      <td class="tabular">${d.upt.toFixed(2)}</td>
      <td class="tabular">${d.vicRate.toFixed(1)}%</td>
    </tr>`;
  });
  html += '</tbody></table>';
  el.innerHTML = html;
}

/* ---------- Data Explorer ---------- */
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
    return [r.id, r.d, r.b, r.t, r.r, r.u, r.c, r.a, r.ch].some(v => String(v).toLowerCase().includes(search));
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
    { key: 'id', label: 'ID' },
    { key: 'd',  label: 'Date' },
    { key: 'b',  label: 'Boutique' },
    { key: 't',  label: 'Tier' },
    { key: 'r',  label: 'Residency' },
    { key: 'u',  label: 'Universe' },
    { key: 'c',  label: 'Category' },
    { key: 'a',  label: 'Advisor' },
    { key: 'ch', label: 'Channel' },
    { key: 'q',  label: 'Units' },
    { key: 'rev',label: 'Revenue' },
    { key: 'fp', label: 'Full Price' },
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
    let phtml = `<span class="text-muted">Showing ${start + 1}–${Math.min(start + ps, total)} of ${total}</span>`;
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

/* ---------- CSV export ---------- */
function downloadCSV() {
  const rows = getRows();
  if (!rows.length) return;
  const headers = Object.keys(rows[0]);
  let csv = headers.join(',') + '\n';
  rows.forEach(r => {
    csv += headers.map(h => {
      const v = r[h];
      if (typeof v === 'string' && (v.includes(',') || v.includes('"'))) return `"${v.replace(/"/g, '""')}"`;
      return v;
    }).join(',') + '\n';
  });
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `transactions_${state.filters.dateStart || DATA.meta.date_range.start}_${state.filters.dateEnd || DATA.meta.date_range.end}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

/* ---------- Orchestrator ---------- */
function renderAll() {
  renderSlicerBar();
  if (state.view === 'executive') {
    renderInsights();
    renderKPIs();
    renderDailyChart();
    renderResidencyChart();
    renderUniverseChart();
  } else if (state.view === 'boutique') {
    renderFunnelChart();
    renderChannelChart();
    renderCALeaderboard();
  } else if (state.view === 'explorer') {
    renderExplorerTable();
  }
}

/* ---------- Bind events ---------- */
function bindEvents() {
  document.getElementById('reset-btn').onclick = () => {
    state.filters = { boutiques: [], universes: [], tiers: [], dateStart: null, dateEnd: null };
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

/* ---------- Init ---------- */
async function init() {
  try {
    const r = await fetch('data.json');
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    DATA = await r.json();
const defaultRange = DATA.meta.default_range || DATA.meta.date_range;
state.filters.dateStart = defaultRange.start;
state.filters.dateEnd = defaultRange.end;
    renderViewTabs();
    bindEvents();
    renderAll();
  } catch (e) {
    document.body.innerHTML = `<div style="padding:40px;font-family:Inter;color:#A63A3A">
      <h2>Failed to load data.json</h2><p>${e.message}</p>
      <p>If you opened index.html directly via file://, the browser blocks fetch. Use GitHub Pages or a local HTTP server.</p>
    </div>`;
  }
}
document.addEventListener('DOMContentLoaded', init);
