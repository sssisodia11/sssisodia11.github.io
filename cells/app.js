'use strict';
const $ = s => document.querySelector(s);
const fmt = (v, d = 1) => v.toLocaleString('en-IN', {maximumFractionDigits: d, minimumFractionDigits: d});

// ---- Charts (data in notebook-data.js) ----
if (window.NB && window.lineChart) {
  const lerp = (xs, ys, x) => { // xs must increase
    if (x < xs[0] || x > xs[xs.length - 1]) return null;
    let i = 1;
    while (i < xs.length - 1 && xs[i] < x) i++;
    return ys[i - 1] + (ys[i] - ys[i - 1]) * (x - xs[i - 1]) / (xs[i] - xs[i - 1]);
  };
  if ($('#ocp')) lineChart($('#ocp'), {
    label: 'Electrode potential against lithium. LFP is flat near 3.4 V, NMC811 slopes from 4.3 to 3.6 V, and graphite stays below 0.3 V over most of its range.',
    x: [0, 1], y: [0, 4.5], xt: [0, 0.25, 0.5, 0.75, 1], yt: [0, 1, 2, 3, 4], yf: t => t + ' V', xl: 'Lithium in the electrode (fraction of maximum)',
    series: () => NB.ocp.map((c, i) => ({i, xs: c.x, ys: c.y})),
    tip: x => ({head: `Lithium fraction ${x.toFixed(2)}`, rows: NB.ocp.flatMap((c, i) => { const v = lerp(c.x, c.y, x); return v == null ? [] : [[i, `${c.label}: ${v.toFixed(3)} V`]]; })})
  });
  if ($('#dqdv')) {
    const cs = NB.dqdv.map(c => ({label: c.label, v: [...c.v].reverse(), y: [...c.y].reverse()}));
    lineChart($('#dqdv'), {
      label: 'Incremental capacity against voltage at C/5, C/2 and 1C. At C/5 there are two tall peaks at 3.30 V and 3.26 V. Peaks shrink and move to lower voltage as the rate rises.',
      x: [3.0, 3.35], y: [0, 60], xt: [3.0, 3.1, 3.2, 3.3], yt: [0, 20, 40, 60], xf: t => t.toFixed(1), xl: 'Cell voltage (V)',
      series: () => cs.map((c, i) => ({i, xs: c.v, ys: c.y})),
      tip(x) {
        const rows = cs.flatMap((c, i) => { const v = lerp(c.v, c.y, x); return v == null ? [] : [[i, `${c.label}: ${v.toFixed(1)} Ah/V`]]; });
        return rows.length ? {head: `${x.toFixed(3)} V`, rows} : null;
      }
    });
  }
  if ($('#lit')) {
    const fit = {LFP: 8.47e-18, Graphite: 5.70e-15}, rows = ['LFP', 'Graphite'];
    const sup = n => String(n).replace(/./g, c => ({'-': '⁻', 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹'})[c]);
    const sci = v => { const e = Math.floor(Math.log10(v)); return `${(v / 10 ** e).toFixed(1)} × 10${sup(e)}`; };
    const pts = rows.flatMap((m, r) => [...NB.lit[m].map(d => ({r, D: d.D, i: 0, text: `${m}, ${d.ref}: ${sci(d.D)}`})), {r, D: fit[m], i: 1, text: `${m}, my fit: ${sci(fit[m])}`}]);
    lineChart($('#lit'), {
      label: 'Solid diffusivity from the literature compared with my fitted values. Both fitted values fall inside the published range. Values are in the table below.',
      h: 210, ml: 66, x: [-20, -13], y: [0.4, 2.6], xt: [-20, -18, -16, -14], xf: t => '10' + sup(t), yt: [1, 2], yf: t => rows[t - 1], xl: 'Solid diffusivity (m²/s), log scale',
      series: () => pts.map(p => ({i: p.i, xs: [Math.log10(p.D)], ys: [p.r + 1], dots: 1})),
      tip(x) {
        const near = pts.filter(p => Math.abs(Math.log10(p.D) - x) < 0.2);
        return near.length ? {head: 'Diffusivity (m²/s)', rows: near.map(p => [p.i, p.text])} : null;
      }
    });
  }
}

// ---- Calculators ----
const CELLS = { // published values; vmax/vmin only where the source lists them
  lfp105: {v: 3.2, q: 105, m: 1980, i: 315, vmax: 3.65, vmin: 2.5},
  ifr18500: {v: 3.2, q: 1.5, m: 45, i: 4.5, vmax: 3.65, vmin: 2.0},
  p45b: {v: 3.6, q: 4.5, m: 69, i: 45},
  p50b: {v: 3.6, q: 5, m: 71, i: 60}
};
// Values from a form, or null if any field is empty or out of range
function read(form) {
  if (!form.checkValidity()) return null;
  return Object.fromEntries([...form.querySelectorAll('input')].map(e => [e.name, Number(e.value)]));
}
function show(form, out) {
  form.querySelectorAll('[data-out]').forEach(e => { e.textContent = out ? out[e.dataset.out] : '–'; });
  form.querySelector('.msg').textContent = out ? out.msg : 'Enter a positive number in every field.';
}
function sizePack(c, volts, kWh, kW) {
  const s = Math.max(1, Math.round(volts / c.v)), p = Math.max(1, Math.ceil(kWh * 1000 / (s * c.v * c.q) - 1e-9));
  const V = s * c.v, I = kW * 1000 / V;
  return {s, p, n: s * p, V, E: V * p * c.q / 1000, mass: s * p * c.m / 1000, I, rate: I / (p * c.q), cell: I / p, limit: c.i * p};
}
const cellForm = $('#cell-form'), packForm = $('#pack-form');
if (cellForm) {
  const update = () => {
    const f = read(cellForm);
    show(cellForm, f && {
      energy: fmt(f.v * f.q, 2) + ' Wh', specific: fmt(f.v * f.q * 1000 / f.m, 0) + ' Wh/kg',
      current: fmt(f.rate * f.q, 2) + ' A', time: fmt(60 / f.rate, 0) + ' min', heat: fmt((f.rate * f.q) ** 2 * f.r / 1000, 2) + ' W', msg: ''
    });
  };
  cellForm.addEventListener('input', update);
  cellForm.addEventListener('submit', e => e.preventDefault());
  update();
}
if (packForm) {
  const update = () => {
    const f = read(packForm), c = CELLS[packForm.querySelector('select').value];
    if (!f) return show(packForm, null);
    const k = sizePack(c, f.volts, f.energy, f.power);
    show(packForm, {
      config: `${k.s}s${k.p}p`, cells: fmt(k.n, 0), nominal: fmt(k.V, 0) + ' V',
      range: c.vmax ? `${fmt(k.s * c.vmin, 0)}–${fmt(k.s * c.vmax, 0)} V` : 'Not in source',
      energy: fmt(k.E, 1) + ' kWh', mass: fmt(k.mass, 0) + ' kg', current: fmt(k.I, 0) + ' A', rate: fmt(k.rate, 2) + 'C',
      msg: k.cell > c.i ? `Each cell would carry ${fmt(k.cell, 1)} A, above its published ${c.i} A limit. Add parallel cells or lower the power.`
        : `Each cell carries ${fmt(k.cell, 1)} A, against a published limit of ${c.i} A.`
    });
  };
  packForm.addEventListener('input', update);
  packForm.addEventListener('submit', e => e.preventDefault());
  update();
}
