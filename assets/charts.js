'use strict';
// Small dependency-free SVG charts. Data comes from assets/dfn-data.js (window.DFN).
(() => {
  const D = window.DFN;
  const NS = 'http://www.w3.org/2000/svg';
  const color = i => `var(--c${i})`;

  function el(tag, attrs, parent, text) {
    const e = document.createElementNS(NS, tag);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    if (text != null) e.textContent = text;
    if (parent) parent.append(e);
    return e;
  }

  function interp(xs, ys, x) {
    if (x < xs[0] || x > xs[xs.length - 1]) return null;
    let i = 1;
    while (i < xs.length - 1 && xs[i] < x) i++;
    return ys[i - 1] + (ys[i] - ys[i - 1]) * (x - xs[i - 1]) / (xs[i] - xs[i - 1]);
  }

  // o: {x:[lo,hi], y:[lo,hi], xt, yt, xl, yl, bands, series(): [{i, xs, ys, dots}], tip(x): {head, rows:[[i, text]]}}
  function chart(host, o) {
    const tip = document.createElement('div');
    tip.className = 'tip';
    tip.hidden = true;
    let cursor = null, draw = () => {};

    function build() {
      const W = Math.max(280, host.clientWidth), H = o.h || (W < 480 ? 270 : 330);
      const m = {l: o.ml || 48, r: 12, t: o.bands ? 26 : 12, b: 46};
      const X = v => m.l + (v - o.x[0]) / (o.x[1] - o.x[0]) * (W - m.l - m.r);
      const Y = v => H - m.b - (v - o.y[0]) / (o.y[1] - o.y[0]) * (H - m.t - m.b);
      host.querySelector('svg')?.remove();
      const svg = el('svg', {viewBox: `0 0 ${W} ${H}`, role: 'img', tabindex: 0, 'aria-label': o.label});
      host.prepend(svg);
      (o.bands || []).forEach(([a, b, name], k) => {
        if (k === 1) el('rect', {x: X(a), y: m.t, width: X(b) - X(a), height: H - m.t - m.b, fill: 'var(--sand)'}, svg);
        const short = W < 480 && k === 1 ? 'Sep.' : name;
        el('text', {x: (X(a) + X(b)) / 2, y: 14, 'text-anchor': 'middle'}, svg, short);
      });
      o.yt.forEach(t => {
        el('line', {x1: m.l, x2: W - m.r, y1: Y(t), y2: Y(t), class: 'gridline'}, svg);
        el('text', {x: m.l - 8, y: Y(t) + 4, 'text-anchor': 'end'}, svg, o.yf ? o.yf(t) : t);
      });
      o.xt.forEach(t => el('text', {x: X(t), y: H - m.b + 19, 'text-anchor': 'middle'}, svg, o.xf ? o.xf(t) : t));
      el('text', {x: (m.l + W - m.r) / 2, y: H - 5, 'text-anchor': 'middle'}, svg, o.xl);
      const marks = el('g', {}, svg), over = el('g', {}, svg);

      draw = () => {
        marks.replaceChildren();
        for (const s of o.series()) {
          if (s.dots) s.xs.forEach((x, k) => {
            if (k % s.dots === 0) el('circle', {cx: X(x), cy: Y(s.ys[k]), r: 3.2, fill: 'var(--surface)', stroke: color(s.i), 'stroke-width': 1.5}, marks);
          });
          else el('path', {d: 'M' + s.xs.map((x, k) => `${X(x).toFixed(1)},${Y(s.ys[k]).toFixed(1)}`).join('L'), fill: 'none', stroke: color(s.i), 'stroke-width': 2, 'stroke-linejoin': 'round'}, marks);
        }
        hover();
      };
      function hover() {
        over.replaceChildren();
        const t = cursor == null ? null : o.tip(cursor);
        tip.hidden = !t;
        if (!t) return;
        el('line', {x1: X(cursor), x2: X(cursor), y1: m.t, y2: H - m.b, class: 'cross'}, over);
        const head = document.createElement('b');
        head.textContent = t.head;
        tip.replaceChildren(head, ...t.rows.map(([i, text]) => {
          const r = document.createElement('span'), k = document.createElement('i');
          k.style.setProperty('--k', color(i));
          r.append(k, text);
          return r;
        }));
        const px = X(cursor), w = tip.offsetWidth;
        tip.style.transform = `translate(${Math.max(0, Math.min(W - w, px + 14 + w > W ? px - w - 14 : px + 14))}px,${m.t + 6}px)`;
      }
      const set = v => { cursor = v; hover(); };
      svg.addEventListener('pointermove', e => {
        const r = svg.getBoundingClientRect(), px = (e.clientX - r.left) * W / r.width;
        const v = o.x[0] + (px - m.l) / (W - m.l - m.r) * (o.x[1] - o.x[0]);
        set(v < o.x[0] || v > o.x[1] ? null : v);
      });
      svg.addEventListener('pointerleave', () => set(null));
      svg.addEventListener('blur', () => set(null));
      svg.addEventListener('keydown', e => {
        const step = {ArrowRight: 1, ArrowLeft: -1}[e.key];
        if (!step) return;
        e.preventDefault();
        const span = o.x[1] - o.x[0], from = cursor ?? o.x[0] + span / 2;
        set(Math.min(o.x[1], Math.max(o.x[0], from + step * span / 50)));
      });
      draw();
    }
    host.append(tip);
    let width = 0;
    new ResizeObserver(() => {
      if (host.clientWidth !== width) { width = host.clientWidth; build(); }
    }).observe(host);
    return () => draw();
  }

  window.lineChart = chart; // reused by cells/app.js
  if (!D) return;

  document.querySelectorAll('[data-chart=voltage]').forEach(host => chart(host, {
    label: 'Cell voltage against discharged capacity at C/5, C/2 and 1C. Model lines closely follow the measured points. Error values are in the table on this page.',
    x: [0, 1.6], y: [2.6, 3.5], xt: [0, 0.4, 0.8, 1.2, 1.6], yt: [2.6, 2.8, 3.0, 3.2, 3.4],
    yf: t => t.toFixed(1) + ' V', xl: 'Discharged capacity (Ah)',
    series: () => D.cases.flatMap((c, i) => [{i, xs: c.sq, ys: c.sV}, {i, xs: c.mq, ys: c.mV, dots: 4}]),
    tip(q) {
      const rows = D.cases.flatMap((c, i) => {
        const a = interp(c.mq, c.mV, q), b = interp(c.sq, c.sV, q);
        return a == null || b == null ? [] : [[i, `${c.label}: measured ${a.toFixed(3)} V, model ${b.toFixed(3)} V`]];
      });
      return rows.length ? {head: `${q.toFixed(2)} Ah`, rows} : null;
    }
  }));

  const slider = document.querySelector('#discharge');
  if (!slider) return;
  const at = () => Number(slider.value), n = D.x.length / 3;
  const L = D.edges, bands = [[L[0], L[1], 'Graphite'], [L[1], L[2], 'Separator'], [L[2], L[3], 'LFP']];
  const xn = D.x.slice(0, n), xp = D.x.slice(2 * n);
  const common = {x: [0, L[3]], xt: [0, 40, 80, 120], xl: 'Position through the cell (µm)', bands};
  const redraw = [
    chart(document.querySelector('[data-chart=electrolyte]'), {
      ...common, label: 'Electrolyte lithium concentration through the cell thickness at three discharge rates',
      y: [1100, 1300], yt: [1100, 1150, 1200, 1250, 1300],
      series: () => D.cases.map((c, i) => ({i, xs: D.x, ys: c.ce[at()]})),
      tip(x) {
        x = Math.min(D.x[D.x.length - 1], Math.max(D.x[0], x));
        return {head: `${x.toFixed(0)} µm`, rows: D.cases.map((c, i) => [i, `${c.label}: ${interp(D.x, c.ce[at()], x).toFixed(0)} mol/m³`])};
      }
    }),
    chart(document.querySelector('[data-chart=surface]'), {
      ...common, label: 'Lithium fraction at the particle surface through each electrode at three discharge rates',
      y: [0, 1], yt: [0, 0.25, 0.5, 0.75, 1],
      series: () => D.cases.flatMap((c, i) => [{i, xs: xn, ys: c.sn[at()]}, {i, xs: xp, ys: c.sp[at()]}]),
      tip(x) {
        const rows = D.cases.flatMap((c, i) => {
          const v = interp(xn, c.sn[at()], x) ?? interp(xp, c.sp[at()], x);
          return v == null ? [] : [[i, `${c.label}: ${v.toFixed(3)}`]];
        });
        return rows.length ? {head: `${x.toFixed(0)} µm`, rows} : null;
      }
    })
  ];
  const out = document.querySelector('#discharge-out');
  slider.addEventListener('input', () => {
    out.textContent = `${at() * 5}% discharged`;
    redraw.forEach(f => f());
  });
})();
