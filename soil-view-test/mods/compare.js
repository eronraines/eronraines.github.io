/* Terrafirmalog, function 3: Compare two profiles.
   Two soils side by side, level at the surface. A window slides down both. The eye covers that depth, then everything below it, and the answers say what can no longer be told. Names stay hidden until asked for. A hole from Record by depth can stand on either side; its gaps stay gaps.
   Data: compare.json (official series descriptions for color, horizons and roots; soil survey for sand, silt, clay, water). README: soil-ar/new-functions/03-compare-two-profiles/README.md */
(self.soilMods = self.soilMods || {}).compare = app => {
  const FONT = '-apple-system,BlinkMacSystemFont,"SF Pro Text",Inter,Roboto,sans-serif', esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), title = n => n.toLowerCase().replace(/(^|[\s-])\w/g, c => c.toUpperCase()), one = v => v >= 10 ? String(Math.round(v)) : String(+v.toFixed(1));
  const TABS = [['color', 'Color'], ['texture', 'Texture'], ['water', 'Water'], ['roots', 'Roots']], AREA = [['near', 'Nearby'], ['M', 'Memphis'], ['J', 'Jackson'], ['B', 'Maryville']], MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const SAND = '#e3c67c', SILT = '#b98f5e', CLAY = '#8a4a35', SLOW = [22, 58, 110], FAST = [176, 218, 245], WET = '#4db2ff';
  const CSS = `#cp{position:absolute;inset:0;background:#111;color:#f5f5f5;font:15px/1.3 ${FONT};display:flex;flex-direction:column;-webkit-user-select:none;user-select:none;-webkit-tap-highlight-color:transparent;padding:env(safe-area-inset-top) 0 env(safe-area-inset-bottom);box-sizing:border-box}
#cp *{box-sizing:border-box}#cp button{font:inherit;color:inherit;background:none;border:0;padding:0;margin:0;cursor:pointer;touch-action:manipulation}
#cp .top{display:flex;align-items:center;gap:6px;padding:6px 8px 0}#cp .top .n{flex:1;min-width:0;height:44px;background:#262626;border-radius:11px;font-weight:600;font-size:15px;padding:0 6px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}#cp .top .n::after{content:" ▾";color:#bbb}#cp .top .na::after,#cp .top .hid::after{content:none}#cp .ic{flex:none;width:44px;height:44px;font-size:25px;line-height:1;text-align:center}#cp .ic i{font:italic 600 19px Georgia,serif}
#cp .key{display:flex;justify-content:center;align-items:center;gap:12px;height:24px;font-size:12.5px;color:#d6d6d6;white-space:nowrap}#cp .key span{display:flex;align-items:center;gap:5px}#cp .key i{width:12px;height:12px;border-radius:3px;flex:none}
#cp .mid{flex:1;min-height:0;position:relative;touch-action:none}#cp canvas{position:absolute;left:0;top:0}
#cp .ans{padding:7px 10px 8px;border-top:1px solid #333;min-height:110px}#cp .ans h3{margin:0 0 3px;font-size:13px;font-weight:600;color:#c4c4c4;text-align:center}#cp .ans div{display:grid;grid-template-columns:1fr 1fr;gap:14px}#cp .ans p{margin:0;font-size:14px;line-height:1.25;text-align:center}#cp .ans p.no{color:#ffc861}
#cp .cptabs{display:grid;grid-template-columns:repeat(4,1fr);background:#0a0a0a;border-top:2px solid #0a0a0a}#cp .cptabs button{height:48px;font-size:14.5px;color:#bdbdbd;border-top:2px solid transparent;margin-top:-2px}#cp .cptabs button[aria-pressed=true]{color:#fff;font-weight:650;border-top-color:#fff}
#cp .sh{position:absolute;inset:0;background:#161616;display:flex;flex-direction:column;padding:env(safe-area-inset-top) 0 env(safe-area-inset-bottom);z-index:2}#cp .sh .h{display:flex;align-items:center;padding:6px 6px 4px 16px}#cp .sh h2{flex:1;margin:0;font-size:18px;font-weight:650}
#cp .seg{display:grid;grid-template-columns:repeat(4,1fr);margin:0 12px 8px;background:#2a2a2a;border-radius:11px}#cp .seg button{height:44px;font-size:14px;color:#cfcfcf;border-radius:11px}#cp .seg button[aria-pressed=true]{background:#f3f3f3;color:#111;font-weight:650}
#cp .li{flex:1;min-height:0;display:grid;grid-template-columns:1fr 1fr;grid-auto-rows:46px;gap:0 14px;padding:0 16px;align-content:start}#cp .li button{text-align:left;border-top:1px solid #333;font-size:15.5px;font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}#cp .li small{display:block;font-size:12px;font-weight:500;color:#bbb;line-height:1.1}#cp .li button[aria-pressed=true]::before{content:"✓ "}
#cp .pg{display:flex;justify-content:space-between;align-items:center;padding:0 16px 8px;color:#bbb;font-size:14px}#cp .pg button{height:44px;min-width:80px;font-weight:600;color:#fff}#cp .pg button:last-child{text-align:right}#cp .pg button:disabled{opacity:.25}
#cp table{border-collapse:collapse;margin:0 12px;width:calc(100% - 24px);font-size:14px;line-height:1.25}#cp td,#cp th{padding:7px 5px;text-align:left;vertical-align:top;border-top:1px solid #333;width:37%}#cp td:first-child,#cp th:first-child{width:26%;color:#b9b9b9;font-size:12.5px}#cp tr.d td{color:#ffd27a}#cp tr.d td:first-child{color:#b9b9b9}#cp .bd{padding:4px 16px;font-size:14.5px;line-height:1.35}#cp .bd p{margin:0 0 9px}#cp .big{margin:10px 16px;height:44px;border-radius:11px;background:#2c2c2c!important;font-weight:600!important}
@media(max-width:349px){#cp .top{gap:3px;padding:6px 4px 0}#cp .top .n{padding:0 3px}#cp .key{font-size:11.5px;gap:9px}#cp .ans p{font-size:13px}#cp .ans div{gap:8px}#cp td,#cp th{padding:5px 4px;font-size:13px}#cp .bd{font-size:13.5px}#cp .li{grid-auto-rows:44px}}`;
  let DB, p, el, V, ro, raf = 0;
  const $ = q => el.querySelector(q), log = t => { try { app.note('compare: ' + t); } catch { /* the log is not needed here */ } };

  // ---------- one soil, the same shape from either source ----------
  const regionHere = () => { const lo = app.S && app.S.lon; return lo == null ? 'M' : lo < -89.35 ? 'M' : lo < -87 ? 'J' : 'B'; };
  function stored(name, reg) {
    const s = DB.s[name]; if (!s) return null; const k = s.r[reg] ? reg : Object.keys(s.r)[0], r = s.r[k];
    return { name, reg: k, rev: s.rev, mu: r.mu, sym: r.sym, pm: r.pm, gm: r.gm, hp: r.hp, dr: r.dr, res: r.res, wet: r.wet, h: s.h.map(q => ({ n: q[0], t: q[1], b: q[2], col: q[3], tex: q[4], rt: q[5], rtx: q[6], gray: !!q[7], film: !!q[8] })), z: r.hz.map(q => ({ n: q[0], t: q[1], b: q[2], sa: q[3], si: q[4], cl: q[5], ks: q[6], tex: q[10] })) };
  }
  // a soil mapped here that is not among the stored ones: the survey's numbers only, so color and roots stay blank
  function fromMap(name) {
    for (const m of app.S && app.S.mus || []) for (const c of m.comps) if (c.n.toUpperCase() === name && c.hz && c.hz.length) return { name, mu: m.name, pm: c.pm, gm: c.geom, hp: c.hill, dr: c.dr, res: c.rk ? [[c.rk, null, c.rd, null]] : [], wet: null, wd: c.wd, h: null, z: c.hz.map(q => ({ n: q[0], t: q[1], b: q[2], sa: q[6], si: q[7], cl: q[4], ks: q[11], tex: q[3] })) };
    return null;
  }
  // the student's own holes, kept on this phone by Record by depth: [{ id, t, end, layers: [{ top, bot, state, name, hue, value, chroma, texture, marks, css }] }], newest first
  const mine = () => { try { const d = JSON.parse(localStorage.bydepth || '[]'); return Array.isArray(d) ? d.filter(o => o && Array.isArray(o.layers) && o.layers.some(l => l.state === 'seen')).slice(0, 4) : []; } catch { return []; } };
  const when = o => { try { return new Date(o.t).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }); } catch { return ''; } };
  function own(o) {
    const L = o.layers.filter(l => l.state === 'seen' && l.bot > l.top).sort((a, b) => a.top - b.top), end = Math.max(...L.map(l => l.bot), +o.end || 0);
    return { name: '@' + o.id, own: when(o), end, res: [], wet: null, h: L.map(l => { const m = l.marks || {}, c = l.hue && l.chroma != null ? `${l.hue} ${l.value}/${l.chroma}` : null; return { n: l.name || '', t: l.top, b: l.bot, col: c, css: c && /^#[0-9a-f]{6}$/i.test(l.css) ? l.css : null, tex: l.texture || null, rt: null, gray: m.gray === true, film: m.films === true, pan: m.pan === true, noPan: m.pan === false, unk: m.gray == null && !c }; }) };
  }
  const soil = (name, reg) => { if (name[0] === '@') { const o = mine().find(q => '@' + q.id === name); return o ? own(o) : null; } return stored(name, reg) || fromMap(name); };
  const nameOf = q => q.own ? 'My hole' : title(q.name), shown = i => V.hide ? `Soil ${'AB'[i]}` : nameOf(V.s[i]);
  const nearby = () => { const o = [], add = n => { n = n.toUpperCase(); if (!o.includes(n) && soil(n, regionHere())) o.push(n); }, S = app.S; if (!S) return o; const here = app.muAt(app.eye.x, app.eye.y); if (here) here.comps.forEach(c => (c.pct || 0) >= 15 && add(c.n)); S.mus.forEach(m => m.comps[0] && add(m.comps[0].n)); return o; };
  const listOf = a => a === 'near' ? nearby() : Object.keys(DB.s).filter(n => DB.s[n].r[a]).sort((x, y) => DB.s[y].r[a].ac - DB.s[x].r[a].ac);
  const START = { M: ['MEMPHIS', 'GRENADA'], J: ['LEXINGTON', 'GRENADA'], B: ['DEWEY', 'HAMBLEN'] };
  function first(o) {
    const r = regionHere(), d = START[r], ok = n => n && soil(String(n).toUpperCase(), r) ? String(n).toUpperCase() : null, a = ok(o.a) || d.find(n => n !== ok(o.b)), b = ok(o.b) || d.find(n => n !== a);
    return [soil(a, r), soil(b, r)];
  }

  // ---------- what can be told, with one depth covered ----------
  const over = (t, b, c) => c && Math.min(b, c[1]) - Math.max(t, c[0]) > .5, hid = (l, c) => c && l.t >= c[0] - .5 && (l.b == null ? 999 : l.b) <= c[1] + .5, seen = (l, c) => !hid(l, c);
  const topseen = (l, c) => c && l.t >= c[0] && l.t < c[1] ? Math.round(c[1]) : l.t, CANT = 'Can’t tell. It may be under the cover.';
  const chroma = c => c ? +c.split('/')[1] : null, value = c => c ? +c.split(' ')[1].split('/')[0] : null, isA = l => /^\d?(A|O)/.test(l.n) && !/^\d?A.*b/.test(l.n);
  const gray = l => !isA(l) && l.b != null && (l.gray || l.col && chroma(l.col) <= 2 && value(l.col) >= 4);
  function tellOwn(q, k, c) {
    if (k === 'texture') { const s = q.h.filter(l => l.tex && seen(l, c)); return s.length ? ['Clay not measured. Drag to read the texture by hand.', 0] : [q.h.some(l => l.tex) ? CANT : 'No texture recorded', 1]; }
    if (k === 'water') return ['Not measured in this hole', 0]; if (k === 'roots') return ['Not recorded in this hole', 0];
    const G = [...(c ? [c] : [])]; let at = 0; for (const l of q.h) { if (l.t > at) G.push([at, l.t]); if (l.unk) G.push([l.t, l.b]); at = l.b; } const first = q.h.find(l => !isA(l)), from = first ? first.t : q.end, g = q.h.find(l => (l.gray || !isA(l) && l.col && chroma(l.col) <= 2 && value(l.col) >= 4) && seen(l, c)), hole = (a, b) => G.some(x => over(a, b, x));
    if (g) { const d = topseen(g, c); return hole(Math.min(from, d), d) ? [`Seen at ${d} cm. It may start higher.`, 1] : [`From ${d} cm`, 0]; }
    return hole(0, q.end) ? [`Can’t tell. Not every depth ${c ? 'is in view' : 'was checked'}.`, 1] : [`None seen, to ${q.end} cm. Deeper was not reached.`, 0];
  }
  function tell(q, k, c) {      // [text, true when the answer is hidden or not known]
    if (q.own) return tellOwn(q, k, c);
    if (k === 'color') {
      if (!q.h) return ['No description stored for this soil', 0]; const H = q.h.filter(l => l.b != null), from = (H.find(l => !isA(l)) || H[0]).t, end = H[H.length - 1].b, g = H.find(l => gray(l) && seen(l, c));
      if (!g) return over(from, end, c) ? [CANT, 1] : [`None described, to ${end} cm`, 0];
      const d = topseen(g, c); return over(from, d, c) ? [`Seen at ${d} cm. It may start higher, under the cover.`, 1] : [`From ${d} cm`, 0];
    }
    if (k === 'texture') {
      const Z = q.z.filter(l => l.cl != null && l.t < V.max), s = Z.filter(l => seen(l, c)); if (!Z.length) return ['Not given', 0]; if (!s.length) return [CANT, 1];
      const m = s.reduce((x, y) => y.cl > x.cl ? y : x), t = `${one(m.cl)}%, at ${m.t} to ${m.b} cm`; return s.length < Z.length ? [`${t}. More may be under the cover.`, 1] : [t, 0];
    }
    if (k === 'water') {
      const Z = q.z.filter(l => l.ks != null && l.t < V.max), s = Z.filter(l => seen(l, c)); if (!Z.length) return ['Not given', 0]; if (!s.length) return [CANT, 1];
      const m = s.reduce((x, y) => y.ks < x.ks ? y : x), lo = Math.min(...s.map(l => l.ks)), hi = Math.max(...s.map(l => l.ks)), t = lo === hi && s.length > 1 ? `All ${one(lo * 3.6)} mm an hour` : `${one(m.ks * 3.6)} mm an hour, from ${m.t} cm`; return s.length < Z.length ? [`${t}. Slower may be covered.`, 1] : [t, 0];
    }
    if (!q.h) return ['No description stored for this soil', 0]; const R = q.h.filter(l => l.rt > 0), s = R.filter(l => seen(l, c)), end = q.h.filter(l => l.b != null).pop().b; if (!R.length) return ['The description does not mention roots', 0];
    if (!s.length) return [CANT, 1]; const m = s[s.length - 1], d = c && m.b > c[0] && m.b <= c[1] ? Math.round(c[0]) : m.b; return over(d, end, c) ? [`Seen to ${d} cm. More may be under the cover.`, 1] : [d >= end ? `To ${d} cm, the end of the description` : `To ${d} cm`, 0];
  }
  const ASK = { color: 'Where does gray start, below the topsoil?', texture: 'Where is the most clay?', water: 'Where does water move slowest?', roots: 'How deep are roots described?' };
  function wetOf(q) {      // shallowest saturated zone over the year, and its months
    if (q.own) return { own: true }; if (!q.wet) return q.wd != null ? { t: q.wd, b: null, m: '' } : null; const W = q.wet.map((w, i) => w && [w[0], w[1], i]).filter(Boolean); if (!W.length) return { none: true };
    const t = Math.min(...W.map(w => w[0])), at = W.filter(w => w[0] === t), on = new Set(W.map(w => w[2])); let s = [...on].find(i => !on.has((i + 11) % 12)); if (s == null) return { t, b: Math.max(...at.map(w => w[1])), m: 'all year' }; let e = s; while (on.has((e + 1) % 12) && (e + 1) % 12 !== s) e = (e + 1) % 12;
    return { t, b: Math.max(...at.map(w => w[1])), m: s === e ? MON[s] : `${MON[s]} to ${MON[e]}` };
  }

  // ---------- drawing ----------
  const mixc = (a, b, t) => `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * t)).join()})`, ksT = v => clamp((Math.log10(Math.max(.01, v * 3.6)) + 1) / 3.5, 0, 1), dark = c => { const n = parseInt(c.slice(1), 16); return (n >> 16) * .3 + (n >> 8 & 255) * .59 + (n & 255) * .11 < 135; };
  let cv, g, W = 0, H = 0;
  function hatch(x, y, w, h, col = 'rgba(255,255,255,.2)') { g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.strokeStyle = col; g.lineWidth = 1; g.beginPath(); for (let i = -h; i < w; i += 8) { g.moveTo(x + i, y + h); g.lineTo(x + i + h, y); } g.stroke(); g.restore(); }
  function text(t, x, y, o = {}) { g.font = `${o.w || 600} ${o.s || 13}px ${FONT}`; g.textAlign = o.a || 'left'; g.textBaseline = 'middle'; if (o.halo) { g.lineWidth = 3; g.lineJoin = 'round'; g.strokeStyle = o.halo; g.strokeText(t, x, y); } g.fillStyle = o.c || '#fff'; g.fillText(t, x, y); }
  const rnd = i => { const s = Math.sin(i * 127.1) * 43758.5453; return s - Math.floor(s); };
  function column(q, x, w) {
    const k = V.k, Y = d => V.y0 + d / V.max * (V.y1 - V.y0), desc = k === 'color' || k === 'roots', L = desc || q.own ? q.h : q.z, full = V.y1 - V.y0;
    g.save(); g.beginPath(); g.rect(x, V.y0, w, full); g.clip(); g.fillStyle = '#1d1d1d'; g.fillRect(x, V.y0, w, full); hatch(x, V.y0, w, full, 'rgba(255,255,255,.13)');
    if (!L) { g.restore(); text('Not stored', x + w / 2, V.y0 + full / 2, { a: 'center', c: '#cfcfcf' }); return; }
    L.forEach((l, i) => {
      if (l.t >= V.max) return; const y = Y(l.t), b = l.b == null ? V.max : l.b, h = Y(Math.min(b, V.max)) - y, rock = /^\d?(Cr|R)/.test(l.n); let tc = '#fff', halo = 'rgba(0,0,0,.75)';
      if (rock) { g.fillStyle = '#6d6d6d'; g.fillRect(x, y, w, h); g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 1; g.beginPath(); for (let j = 0, yy = y + 9; yy < y + h; yy += 13, j++) { g.moveTo(x, yy); g.lineTo(x + w, yy); for (let xx = x + (j % 2 ? 14 : 28); xx < x + w; xx += 34) { g.moveTo(xx, yy); g.lineTo(xx, yy + 13); } } g.stroke(); }
      else if (k === 'color') { const c = l.css || l.col && DB.col[l.col]; if (c) { g.fillStyle = c; g.fillRect(x, y, w, h); if (!dark(c)) { tc = '#111'; halo = 'rgba(255,255,255,.6)'; } if (l.gray) { g.fillStyle = '#b9b7ab'; g.strokeStyle = 'rgba(0,0,0,.3)'; for (let j = 0, n = Math.round(w * h / 420); j < n; j++) { g.beginPath(); g.ellipse(x + rnd(j + i * 50) * w, y + 4 + rnd(j * 3 + i * 70 + 9) * Math.max(0, h - 8), 5, 2.6, rnd(j + 5) * 3, 0, 7); g.fill(); } } } else if (q.own) { g.fillStyle = '#3a3a3a'; g.fillRect(x, y, w, h); } if (l.film) { g.strokeStyle = '#4a2015'; g.lineWidth = 2; g.beginPath(); for (let j = 0, n = Math.max(2, Math.round(w * h / 1000)); j < n; j++) { const a = x + 8 + rnd(j * 11 + i * 17 + 2) * (w - 24), c2 = y + 6 + rnd(j * 5 + i * 41 + 8) * Math.max(0, h - 12); g.moveTo(a, c2); g.quadraticCurveTo(a + 6, c2 - 5, a + 13, c2); } g.stroke(); } }
      else if (q.own) { if (k !== 'texture' || !l.tex) return; g.fillStyle = '#5b4a3a'; g.fillRect(x, y, w, h); if (h > 15) text(l.tex, x + w / 2 + 8, y + h / 2, { a: 'center', s: 12, halo }); }
      else if (k === 'texture') { if (l.cl == null || l.sa == null) return; const s = l.sa + l.si + l.cl || 100; let xx = x; for (const [v, c] of [[l.sa, SAND], [l.si, SILT], [l.cl, CLAY]]) { g.fillStyle = c; g.fillRect(xx, y, w * v / s + .5, h); xx += w * v / s; } if (h > 15) text(`${one(l.cl)}%`, x + w - 5, y + Math.min(h / 2, 40), { a: 'right', s: 13, halo }); }
      else if (k === 'water') { if (l.ks == null) return; g.fillStyle = mixc(SLOW, FAST, ksT(l.ks)); g.fillRect(x, y, w, h); if (ksT(l.ks) > .6) { tc = '#111'; halo = 'rgba(255,255,255,.6)'; } if (h > 15) text(`${one(l.ks * 3.6)}`, x + w - 5, y + Math.min(h / 2, 40), { a: 'right', s: 13, c: tc, halo }); }
      else { if (l.rt == null) { g.fillStyle = '#1d1d1d'; g.fillRect(x, y, w, h); hatch(x, y, w, h); } else { g.fillStyle = '#4a3527'; g.fillRect(x, y, w, h); const n = Math.round([0, .35, .9, 1.9][l.rt] * w * h / 400); g.strokeStyle = '#f0d9ae'; g.lineWidth = 1.1; g.beginPath(); for (let j = 0; j < n; j++) { const a = x + rnd(j + i * 31) * w, c = y + rnd(j * 7 + i * 13 + 3) * h, d = (rnd(j + 77) - .5) * 12; g.moveTo(a, c); g.quadraticCurveTo(a + d, c + 5, a + d * .4, c + 12); } g.stroke(); } }
      g.fillStyle = 'rgba(0,0,0,.45)'; if (i) g.fillRect(x, y, w, 1); if (h > 13 && l.n) text(l.n, x + 5, y + Math.min(h / 2, 40), { c: tc, halo, s: h > 16 ? 13 : 11 });
    });
    // the layer that slows water and stops roots, where the source gives one
    if (k === 'water' || k === 'roots') { const d = panAt(q, k === 'water'); if (d != null && d < V.max) { const y = Y(d); g.fillStyle = '#ff9d5c'; g.fillRect(x, y - 1.5, w, 3); text('fragipan', x + w - 4, y + 11, { a: 'right', s: 12, c: '#ffc39c', halo: 'rgba(0,0,0,.8)' }); } }
    if (q.own && Y(q.end) < V.y1 - 12) { const y = Y(q.end); g.fillStyle = '#111'; g.fillRect(x, y, w, V.y1 - y); g.fillStyle = '#ffc861'; g.fillRect(x, y, w, 1.5); text('Not reached', x + w / 2, Math.min(y + 14, V.y1 - 8), { a: 'center', s: 12, c: '#ffc861' }); }
    if (k === 'water') { const w0 = wetOf(q); if (w0 && !w0.none && !w0.own && w0.t < V.max) { const a = Y(w0.t), b = Y(Math.min(V.max, w0.b == null ? w0.t : w0.b)); g.fillStyle = 'rgba(77,178,255,.45)'; g.fillRect(x, a, w, b - a); g.strokeStyle = WET; g.lineWidth = 2.5; g.beginPath(); for (let i = 0; i <= w; i += 2) { const yy = a + 1 + Math.sin(i / 4) * 2; i ? g.lineTo(x + i, yy) : g.moveTo(x + i, yy); } g.stroke(); } }
    g.restore();
  }
  const panAt = (q, survey) => { if (survey && !q.own) { const r = q.res && q.res.find(x => /fragipan/i.test(x[0])); return r ? r[2] : null; } const l = q.h && q.h.find(x => x.pan || !q.own && /x/.test(x.n)); return l ? l.t : null; };
  const at = (L, d) => L && L.find(l => d >= l.t && (l.b == null || d < l.b));
  function windowText(q) {
    const d = mid0(), k = V.k, l = at(k === 'color' || k === 'roots' || q.own ? q.h : q.z, d); if (!l) return [q.own ? d > q.end ? 'Not reached' : 'No soil recorded' : 'Not described']; const r = `${l.n ? l.n + ', ' : ''}${l.t}${l.b == null ? ' cm down' : ` to ${l.b} cm`}`; if (/^\d?(Cr|R)/.test(l.n)) return [r, 'Bedrock'];
    return [r, k === 'color' ? l.col || (q.own ? 'Color not recorded' : 'No color given') : q.own ? k === 'texture' ? l.tex || 'Texture not recorded' : k === 'water' ? 'Not measured' : 'Not recorded' : k === 'texture' ? l.tex || 'Class not given' : k === 'water' ? l.ks == null ? 'Not given' : `${one(l.ks * 3.6)} mm an hour` : l.rt == null ? 'Not described' : l.rt === 0 ? 'No roots' : ['', 'Few', 'Common', 'Many'][l.rt] + ' roots', k === 'color' ? l.film ? 'clay films' : '' : k === 'texture' && !q.own && l.cl != null ? `clay ${one(l.cl)}%, sand ${one(l.sa)}%` : ''].filter(Boolean);
  }
  function draw() {
    raf = 0; if (!V || !el.isConnected) return; const m = $('.mid'), w = m.clientWidth, h = m.clientHeight, D = Math.min(3, self.devicePixelRatio || 1); if (w !== W || h !== H || !cv.width) { W = w; H = h; cv.width = w * D; cv.height = h * D; cv.style.width = w + 'px'; cv.style.height = h + 'px'; }
    g.setTransform(D, 0, 0, D, 0, 0); g.clearRect(0, 0, W, H); V.y0 = 5; V.y1 = H - 6; const gap = 58, cw = (W - gap - 16) / 2, x2 = W - 8 - cw, Y = d => V.y0 + d / V.max * (V.y1 - V.y0), mid = W / 2;
    column(V.s[0], 8, cw); column(V.s[1], x2, cw); g.fillStyle = '#7ec46b'; g.fillRect(8, V.y0 - 4, cw, 4); g.fillRect(x2, V.y0 - 4, cw, 4);
    const a = V.cover === 2 ? Y(mid0()) : Math.max(V.y0, Y(V.win[0])), b = V.cover === 2 ? V.y1 : Math.min(V.y1, Y(V.win[1])), yc = clamp(Y(mid0()), V.y0 + 36, V.y1 - 34), ly = yc < V.y0 + 66 ? yc + 42 : yc - 42, step = V.max > 120 ? 50 : 25; for (let d = 0; d <= V.max; d += step) { const y = clamp(Y(d), 8, H - 9); if (y > Math.min(ly, yc - 32) - 14 && y < Math.max(ly, yc + 32) + 12) continue; text(d ? String(d) : '0 cm', mid, y, { a: 'center', s: 12, w: 500, c: '#cfcfcf' }); g.fillStyle = '#888'; g.fillRect(9 + cw, Y(d), 5, 1); g.fillRect(x2 - 6, Y(d), 5, 1); }
    [[V.s[0], 8], [V.s[1], x2]].forEach(([q, x]) => { if (V.cover) { g.fillStyle = '#050505'; g.fillRect(x - 3, a, cw + 6, b - a); hatch(x - 3, a, cw + 6, b - a, 'rgba(255,255,255,.1)'); text('Covered', x + cw / 2, (a + b) / 2, { a: 'center', c: '#ffc861' }); return; }
      g.strokeStyle = '#fff'; g.lineWidth = 2.5; g.strokeRect(x - 2, a, cw + 4, b - a); const t = windowText(q), n = t.length, hb = n * 17 + 5, yt = clamp(Y(mid0()), V.y0 + hb / 2 + 1, V.y1 - hb / 2 - 1); g.fillStyle = 'rgba(0,0,0,.82)'; g.fillRect(x - 1, yt - hb / 2, cw + 2, hb); t.forEach((s, i) => { let z = cw < 128 ? 12 : 13; const w0 = i ? 500 : 600; do g.font = `${w0} ${z}px ${FONT}`; while (g.measureText(s).width > cw - 4 && --z > 9); text(s, x + cw / 2, yt + (i - (n - 1) / 2) * 17, { a: 'center', s: z, w: w0 }); }); });
    // the handle: drag to move, tap to cover or open
    text(`${V.cover === 2 ? '↓ ' : ''}${Math.round(mid0())} cm`, mid, ly, { a: 'center', s: 13 }); g.fillStyle = V.cover ? '#ffc861' : '#fff'; g.beginPath(); g.arc(mid, yc, 21, 0, 7); g.fill(); g.strokeStyle = '#111'; g.lineWidth = 2; g.beginPath(); g.moveTo(mid - 10, yc); g.quadraticCurveTo(mid, yc - 11, mid + 10, yc); g.quadraticCurveTo(mid, yc + 11, mid - 10, yc); g.stroke(); g.fillStyle = '#111'; g.beginPath(); g.arc(mid, yc, 3.4, 0, 7); g.fill(); if (V.cover) { g.lineWidth = 2.6; g.beginPath(); g.moveTo(mid - 9, yc + 9); g.lineTo(mid + 9, yc - 9); g.stroke(); }
    g.fillStyle = V.cover ? '#ffc861' : '#fff'; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(mid, yc + s * 31); g.lineTo(mid - 6, yc + s * 25); g.lineTo(mid + 6, yc + s * 25); g.fill(); }
  }
  const mid0 = () => (V.win[0] + V.win[1]) / 2, cov = () => V.cover === 2 ? [Math.round(mid0()), 999] : V.cover ? V.win : null, move = c => { const h = V.win[1] - V.win[0]; c = clamp(c, 2, V.max - 2); V.win = [c - h / 2, c + h / 2]; };
  const redraw = () => { if (!raf) raf = requestAnimationFrame(draw); };
  const KEY = { color: () => `<span><i style="background:#b9b7ab"></i>gray flecks</span><span><i style="background:none;border-top:2.5px solid #b4543a;border-radius:50%;height:8px;margin-top:5px"></i>clay films</span>`, texture: () => `<span><i style="background:${SAND}"></i>sand</span><span><i style="background:${SILT}"></i>silt</span><span><i style="background:${CLAY}"></i>clay %</span>`, water: () => `<span>mm an hour</span><span><i style="background:${WET}"></i>saturated</span>`, roots: () => `<span><i style="background:repeating-linear-gradient(135deg,#777 0 1px,#1d1d1d 1px 5px)"></i>not described</span>` };
  function words() {
    $('.key').innerHTML = V.cover === 1 ? '<span>Covered. Tap again to cover all below.</span>' : V.cover ? `<span>All below ${Math.round(mid0())} cm is covered.</span>` : V.hint ? '<span>Drag the window. Tap the eye to cover it.</span>' : KEY[V.k](); const c = cov();
    $('.ans').innerHTML = `<h3>${ASK[V.k]}</h3><div>${V.s.map(q => { const t = tell(q, V.k, c), w = V.k === 'water' && wetOf(q); let more = ''; if (V.k === 'water') more = !w ? 'Saturated: not given' : w.own ? '' : c && (w.none || w.t >= c[0]) ? 'Saturated: can’t tell' : w.none ? 'Not saturated in any month' : `Saturated from ${w.t} cm${w.m ? ', ' + w.m : ''}`; return `<p class="${t[1] ? 'no' : ''}">${esc(t[0])}${more ? '<br>' + esc(more) : ''}</p>`; }).join('')}</div>`;
  }
  // names of up to 12 letters fit the narrowest phone: smaller letters first, then without the arrow
  function names() { el.querySelectorAll('.n').forEach(b => { b.classList.remove('na'); let f = 15; b.style.fontSize = f + 'px'; while (b.scrollWidth > b.clientWidth && f > 11) { f -= .5; if (f === 12.5) b.classList.add('na'); b.style.fontSize = f + 'px'; } }); }
  function show() { el.querySelectorAll('.n').forEach((b, i) => { b.textContent = V.hide ? `${shown(i)}: name?` : shown(i); b.classList.toggle('hid', !!V.hide); }); names(); el.querySelectorAll('.cptabs button').forEach(b => b.setAttribute('aria-pressed', b.dataset.k === V.k)); words(); redraw(); }
  function fit() { const ends = V.s.flatMap(q => [q.h ? Math.max(...q.h.map(l => l.b == null ? l.t + 20 : l.b)) : 0, q.h ? 0 : Math.max(0, ...(q.z || []).map(l => l.b))]); V.max = clamp(Math.ceil(Math.max(...ends) / 10) * 10, 60, 200); const h = V.max * .17; const c = Math.min(60, V.max * .4); V.win = [c - h / 2, c + h / 2]; }

  // ---------- pages over it ----------
  function sheet(t, body, on) { $('.sh') && $('.sh').remove(); const s = document.createElement('div'); s.className = 'sh'; s.innerHTML = `<div class="h"><h2>${t}</h2><button class="ic" data-x aria-label="Close">×</button></div>${body}`; el.append(s); s.querySelector('[data-x]').onclick = () => s.remove(); on && on(s); return s; }
  function pick(i, area = V.area || 'near', page = 0) {
    V.area = area; let L = listOf(area); if (area === 'near') L = [...mine().map(o => '@' + o.id), ...L]; if (area === 'near' && !L.length) return pick(i, regionHere()); const rows = Math.max(3, Math.floor((el.clientHeight - 168) / 46)), per = rows * 2, n = Math.ceil(L.length / per); page = clamp(page, 0, n - 1);
    sheet(i ? 'Soil on the right' : 'Soil on the left', `<div class="seg">${AREA.map(a => `<button data-a="${a[0]}" aria-pressed="${a[0] === area}">${a[1]}</button>`).join('')}</div><div class="li">${L.slice(page * per, page * per + per).map(q => `<button data-s="${esc(q)}" aria-pressed="${q === V.s[i].name}">${q[0] === '@' ? `My hole<small>${esc(when(mine().find(o => '@' + o.id === q)))}</small>` : esc(title(q))}</button>`).join('')}</div>${n > 1 ? `<div class="pg"><button data-p="-1" ${page ? '' : 'disabled'}>‹ Back</button><span>${page + 1} of ${n}</span><button data-p="1" ${page < n - 1 ? '' : 'disabled'}>More ›</button></div>` : ''}`, s => {
      s.querySelectorAll('[data-a]').forEach(b => b.onclick = () => pick(i, b.dataset.a)); s.querySelectorAll('[data-p]').forEach(b => b.onclick = () => pick(i, area, page + +b.dataset.p));
      s.querySelectorAll('[data-s]').forEach(b => b.onclick = () => { const q = soil(b.dataset.s, area === 'near' ? regionHere() : area); if (!q) return; V.s[i] = q; V.hide = false; log('chose a soil'); s.remove(); fit(); show(); }); });
  }
  const PAN = q => {
    const c = cov(); if (q.own) { const x = q.h.find(l => l.pan && seen(l, c)); return x ? `Fragipan seen at ${topseen(x, c)} cm` : !c && q.h.every(l => l.noPan) && q.h.every((l, i) => l.t <= (i ? q.h[i - 1].b : 0)) ? `No fragipan seen, to ${q.end} cm` : 'Can’t tell'; }
    const x = q.h && q.h.find(l => /x/.test(l.n)); if (c && (!x || !seen(x, c))) return 'Can’t tell. Part is covered.'; return x ? `Fragipan at ${topseen(x, c)} cm` : q.res && q.res.length ? `${q.res[0][0]}${q.res[0][2] != null ? ` at ${q.res[0][2]} cm` : ''}` : 'None given'; };
  const cap = t => t ? t[0].toUpperCase() + t.slice(1) : 'Not given', loess = t => /loess/i.test(t || '');
  function about() {
    const [a, b] = V.s, R = [['Parent material', cap(a.pm), cap(b.pm), a.pm === b.pm || loess(a.pm) && loess(b.pm)], ['Landform', cap(a.gm), cap(b.gm)], ['Slope position', cap(a.hp), cap(b.hp)], ['Drainage class', cap(a.dr), cap(b.dr)], ['Holds back roots', PAN(a), PAN(b), /can’t tell/i.test(PAN(a) + PAN(b)) || PAN(a).split(' at ')[0] === PAN(b).split(' at ')[0]]]; log('opened same and different');
    sheet('Same or different?', `<table><tr><th></th><th>${esc(shown(0))}</th><th>${esc(shown(1))}</th></tr>${R.map(r => { const same = r[3] != null ? r[3] : r[1] === r[2] || /can’t tell/i.test(r[1] + r[2]); return `<tr class="${same || /^Not given$/.test(r[1] + '') || r[2] === 'Not given' ? '' : 'd'}"><td>${r[0]}</td><td>${esc(r[1])}</td><td>${esc(r[2])}</td></tr>`; }).join('')}</table><div class="bd"><p style="margin:8px 0 0">Yellow rows differ.</p></div><button class="big" data-w>Where this comes from</button><button class="big" data-h style="margin-top:0">${V.hide ? 'Show the names' : 'Hide the names'}</button>`, s => { s.querySelector('[data-w]').onclick = sources; s.querySelector('[data-h]').onclick = () => { V.hide = !V.hide; log(V.hide ? 'names hidden' : 'names shown'); s.remove(); show(); }; });
  }
  function sources() {
    const f = (q, i) => q.own ? `${shown(i)}: your own record` : `${shown(i)}: ${q.h ? q.rev ? 'text revised ' + q.rev : 'date not given' : 'no description stored'}${q.sym && !V.hide ? ', map unit ' + q.sym : ''}`;
    sheet('Where this comes from', `<div class="bd"><p><b>Color, horizons and roots:</b> USDA official series descriptions. Each is one real pit, often in another county. ${esc(V.s.map(f).join('. '))}.</p><p><b>Texture and water:</b> USDA soil survey, 2026, for one map unit of each soil: not eroded where there is one, Shelby County first, then the largest. These are typical values, not measurements at your spot. Its horizon depths can differ from the pit.</p><p><b>Gray</b> means a Munsell chroma of 2 or less and a value of 4 or more, below the A horizon. An E horizon can also be pale because water washed iron out of it.</p><p><b>Not described</b> means the writer said nothing. It does not mean there is none.</p></div>`);
  }

  // ---------- open ----------
  function touch() {
    const m = $('.mid'), D = y => (y - V.y0) / (V.y1 - V.y0) * V.max; let d0 = null, moved = false, mode = '';
    m.onpointerdown = e => { const r = m.getBoundingClientRect(), y = e.clientY - r.top, x = e.clientX - r.left, d = D(y); try { m.setPointerCapture(e.pointerId); } catch { /* a made-up touch */ } moved = false; const inside = d >= V.win[0] - 4 && d <= V.win[1] + 4 || Math.abs(x - W / 2) < 26 && Math.abs(y - clamp(V.y0 + mid0() / V.max * (V.y1 - V.y0), V.y0 + 36, V.y1 - 34)) < 26; mode = Math.abs(x - W / 2) < 30 && inside ? 'eye' : 'go'; if (!inside) { move(d); words(); redraw(); } d0 = [d, mid0(), y]; };
    m.onpointermove = e => { if (!d0) return; const y = e.clientY - m.getBoundingClientRect().top; if (Math.abs(y - d0[2]) > 6) moved = true; if (!moved) return; move(d0[1] + D(y) - d0[0]); if (V.hint && !V.cover) V.hint = false; words(); redraw(); };
    m.onpointerup = m.onpointercancel = e => { if (d0 && !moved && mode === 'eye' && e.type === 'pointerup') { V.cover = (V.cover + 1) % 3; V.hint = false; log(['opened the cover', 'covered a depth', 'covered all below'][V.cover]); words(); redraw(); } else if (moved && !V.moved) { V.moved = true; log('moved the window'); } d0 = null; };
  }
  return {
    async open(o = {}) {
      try { DB = DB || await app.more('mods/compare.json'); } catch { app.say('Compare two profiles could not load. Try again with signal.', 4000); return; }
      p = app.full('compare', () => { removeEventListener('resize', redraw); if (ro) ro.disconnect(); V = null; if (o.back) o.back(); }); el = document.createElement('div'); el.id = 'cp'; W = H = 0;
      el.innerHTML = `<style>${CSS}</style><div class="top"><button class="n"></button><button class="n"></button><button class="ic" data-i aria-label="Same or different"><i>i</i></button><button class="ic" data-close aria-label="Close">×</button></div><div class="key"></div><div class="mid"><canvas></canvas></div><div class="ans" aria-live="polite"></div><div class="cptabs">${TABS.map(t => `<button data-k="${t[0]}">${t[1]}</button>`).join('')}</div>`; p.el.append(el); cv = $('canvas'); g = cv.getContext('2d');
      V = { k: o.tab || 'color', s: first(o), cover: 0, hint: true, hide: !(o.a || o.b) }; fit(); el.querySelectorAll('.n').forEach((b, i) => { b.onclick = () => { if (V.hide) { V.hide = false; log('names shown'); show(); } else pick(i); }; }); $('[data-i]').onclick = about; $('[data-close]').onclick = () => p.close();
      el.querySelectorAll('.cptabs button').forEach(b => b.onclick = () => { V.k = b.dataset.k; if (V.k !== 'color') V.hint = false; log('shows ' + V.k); show(); }); touch(); addEventListener('resize', redraw); show(); if (self.ResizeObserver) { ro = new ResizeObserver(() => V && names()); ro.observe($('.top .n')); }
    },
    // for tests
    get v() { return V; }, read: () => V.s.map(windowText), set: (d, c) => { move(d); V.cover = c; show(); }, tell: (n, reg, k, c) => { if (!V) V = { max: 200 }; return tell(soil(n, reg), k, c); }, load: d => { DB = d; }
  };
};
