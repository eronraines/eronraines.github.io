/* Terrafirmalog, function 18: Cut one link.
   The soil drawn as linked processes. Tap a line to cut it and see which parts rain no longer reaches.
   The 12 parts, 15 links and their reasons are those of the class network (computer lab W14, sheet "Links"). A teaching model: the links carry no amounts.
   For a named soil, compare.json (USDA) says which parts show a sign in it. README: soil-ar/new-functions/18-cut-one-link/README.md */
(self.soilMods = self.soilMods || {}).cutlink = app => {
  const FONT = '-apple-system,BlinkMacSystemFont,"SF Pro Text",Inter,Roboto,sans-serif', esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]), title = n => n.toLowerCase().replace(/(^|[\s-])\w/g, c => c.toUpperCase());
  // name, place on the drawing (share of the width and height)
  const PART = { rain: ['Rain', .5, 0], drain: ['Drainage', .17, .19], root: ['Plant roots', .84, .19], carb: ['Carbonate leached', .5, .33], acid: ['Acid on surfaces', .48, .62], clay: ['Clay movement', .17, .46], om: ['Organic matter', .84, .43], agg: ['Aggregates', .84, .69], bt: ['Bt horizon', .17, .64], slow: ['Slow layer', .17, .82], perch: ['Perched water', .17, 1], iron: ['Iron reduction', .61, 1] };
  const LINK = [['rain', 'drain', 'Water passes through.'], ['drain', 'carb', 'Leaching removes carbonate.'], ['carb', 'acid', 'Acid builds up once carbonate is gone.'], ['carb', 'clay', 'Clay moves once carbonate is gone.'], ['drain', 'acid', 'Bases leave with the water.'], ['drain', 'clay', 'Water carries clay down.'], ['clay', 'bt', 'Clay gathers in the subsoil.'], ['bt', 'slow', 'Pores fill, so water slows.'], ['slow', 'perch', 'Water stops on the slow layer.'], ['perch', 'iron', 'Oxygen runs out in standing water.'], ['rain', 'root', 'Water for plants.'], ['root', 'om', 'Litter and dead roots.'], ['om', 'agg', 'Glue for aggregates.'], ['om', 'iron', 'Food for microbes.'], ['acid', 'root', 'Aluminum in acid soil slows roots.', 'less']];
  const LOESS = ['MEMPHIS', 'LORING', 'GRENADA', 'CALLOWAY', 'HENRY', 'LEXINGTON', 'SMITHDALE', 'COLLINS', 'SHARKEY', 'DEWEY', 'DECATUR'];
  const CSS = `#cl{position:absolute;inset:0;background:#111;color:#f5f5f5;font:15px/1.3 ${FONT};display:flex;flex-direction:column;-webkit-user-select:none;user-select:none;-webkit-tap-highlight-color:transparent;padding:env(safe-area-inset-top) 0 env(safe-area-inset-bottom);box-sizing:border-box}#cl *{box-sizing:border-box}#cl button{font:inherit;color:inherit;background:none;border:0;padding:0;margin:0;cursor:pointer;touch-action:manipulation}
#cl .top{display:flex;align-items:center;gap:6px;padding:6px 8px 4px}#cl .top .n{flex:1;min-width:0;height:44px;background:#262626;border-radius:11px;font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;padding:0 8px}#cl .top .n::after{content:" ▾";color:#bbb}#cl .ic{flex:none;width:44px;height:44px;font-size:25px;line-height:1;text-align:center}#cl .ic i{font:italic 600 19px Georgia,serif}
#cl .mid{flex:1;min-height:0;position:relative}#cl canvas{position:absolute;left:0;top:0}#cl .say{border-top:1px solid #333;padding:9px 14px 10px;height:128px;font-size:14px;line-height:1.3}#cl .say b{font-weight:650}#cl .say p{margin:0 0 4px}#cl .say .s{color:#ff9d8a}#cl .say .w{color:#ffc861}#cl .say .q{color:#c6c6c6}
#cl .sh{position:absolute;inset:0;background:#16181b;z-index:2;padding:env(safe-area-inset-top) 0 env(safe-area-inset-bottom)}#cl .sh .h{display:flex;align-items:center;padding:6px 6px 4px 16px}#cl .sh h2{flex:1;margin:0;font-size:18px;font-weight:650}#cl .li{display:grid;grid-template-columns:1fr 1fr;gap:0 14px;padding:0 16px}#cl .li button{text-align:left;height:47px;border-top:1px solid #333;font-weight:600}#cl .li button[aria-pressed=true]::before{content:"✓ "}#cl .bd{padding:4px 16px;font-size:14.5px;line-height:1.35}#cl .bd p{margin:0 0 9px}
@media(max-width:349px){#cl .say{font-size:13px;padding:7px 10px;height:124px}}`;
  let DB = null, p, el, V, cv, g, W = 0, H = 0, raf = 0; const $ = q => el.querySelector(q), log = t => { try { app.note('cut one link: ' + t); } catch { /* the log is not needed here */ } };

  // ---------- the network for one soil ----------
  function network(name) {
    const part = {}, link = LINK.map(l => ({ a: l[0], b: l[1], why: l[2], less: !!l[3] })), gone = {}; for (const k in PART) part[k] = PART[k][0];
    const s = name && DB && DB.s[name]; if (!s) return { name: null, part, link, gone };
    const r = s.r[Object.keys(s.r)[0]], h = s.h, bt = h.some(l => /B[^\s/]*t/.test(l[0])), pan = h.some(l => /x/.test(l[0])) || r.res.some(q => /fragipan/i.test(q[0])), ks = r.hz.slice(1).filter(q => !/^\d?(Cr|R)/.test(q[0])).map(q => q[6]).filter(v => v != null), slow = ks.length && Math.min(...ks) <= 1, wet = r.wet && r.wet.some(Boolean);
    const grayed = h.some(l => !/^\d?(A|O|E)/.test(l[0]) && (l[7] || l[3] && +l[3].split('/')[1] <= 2 && +l[3].split(' ')[1].split('/')[0] >= 4)), drop = (a, b) => { const i = link.findIndex(l => l.a === a && l.b === b); if (i >= 0) link.splice(i, 1); };
    if (!bt) gone.bt = 1; if (!pan && !slow) gone.slow = 1;
    if (!bt && !gone.slow) { const old = h.some(l => /x.*b/.test(l[0])); part.slow = old ? 'Buried fragipan' : pan ? 'Fragipan' : 'Slow clay'; drop('bt', 'slow'); link.push({ a: 'rain', b: 'slow', why: old ? 'An older soil lies below. Its fragipan slows the water.' : pan ? 'A dense layer slows the water.' : 'The sediment was fine from the start, so water moves slowly.', edge: true }); }
    if (!wet) gone.perch = 1; else if (gone.slow) { part.perch = 'High water table'; drop('slow', 'perch'); link.push({ a: 'rain', b: 'perch', why: 'Groundwater rises in the wet months.', edge: true }); }
    if (!grayed) gone.iron = 1;
    if (gone.bt) for (const l of link) if (l.a === 'clay' && l.b === 'bt') l.dead = 1;
    return { name, part, link: link.filter(l => !gone[l.a] && !gone[l.b]), gone };
  }
  function reach(N, cut) {      // the parts rain still reaches, and at which step
    const at = { rain: 0 }; for (let n = 1, on = true; on; n++) { on = false; for (const l of N.link) if (l !== cut && !l.less && at[l.a] != null && at[l.a] < n && at[l.b] == null) { at[l.b] = n; on = true; } } return at;
  }
  function result(N, cut) {
    const a = reach(N, null), b = reach(N, cut), stop = Object.keys(a).filter(k => b[k] == null).sort((x, y) => a[x] - a[y]), weak = Object.keys(b).filter(k => k !== 'rain' && N.link.some(l => l.b === k && !l.less && (l === cut || a[l.a] != null && b[l.a] == null)));
    return { all: a, at: b, stop, weak, ease: !!cut && N.link.some(l => l.less && (l === cut || b[l.a] == null)) };
  }

  // ---------- drawing ----------
  const px = k => { const mx = 6 + V.bw / 2, my = 6 + V.bh / 2; return [Math.max(mx, Math.min(W - mx, PART[k][1] * W)), my + PART[k][2] * (H - 2 * my)]; };
  function path(l) {      // from box edge to box edge; an "edge" link runs down the left side
    const [x0, y0] = px(l.a), [x1, y1] = px(l.b); if (l.edge) { const x = 4; return [[x0 - V.bw / 2, y0], [x, y0], [x, y1], [x1 - V.bw / 2, y1]]; }
    if (l.a === 'om' && l.b === 'iron') return [[x0 - V.bw * .44, y0 + V.bh / 2 + 2], [x1, y1 - V.bh / 2 - 2]];      // clear of the aggregates box
    const dx = x1 - x0, dy = y1 - y0, e = (s) => { const t = Math.min(dx ? (V.bw / 2 + 2) / Math.abs(dx) : 9, dy ? (V.bh / 2 + 2) / Math.abs(dy) : 9); return s ? [x0 + dx * t, y0 + dy * t] : [x1 - dx * t, y1 - dy * t]; }; return [e(1), e(0)];
  }
  const along = (P, t) => { const L = P.slice(1).map((q, i) => Math.hypot(q[0] - P[i][0], q[1] - P[i][1])), sum = L.reduce((a, b) => a + b, 0); let d = t * sum; for (let i = 0; i < L.length; i++) { if (d <= L[i] || i === L.length - 1) { const f = L[i] ? d / L[i] : 0; return [P[i][0] + (P[i + 1][0] - P[i][0]) * f, P[i][1] + (P[i + 1][1] - P[i][1]) * f]; } d -= L[i]; } };
  function lines(t) { const w = t.split(' '); return t.length > 11 && w.length > 1 ? [w.slice(0, Math.ceil(w.length / 2)).join(' '), w.slice(Math.ceil(w.length / 2)).join(' ')] : [t]; }
  function draw(now) {
    raf = 0; if (!V || !el.isConnected) return; const m = $('.mid'), w = m.clientWidth, h = m.clientHeight, D = Math.min(3, self.devicePixelRatio || 1); if (w !== W || h !== H || !cv.width) { W = w; H = h; cv.width = w * D; cv.height = h * D; cv.style.width = w + 'px'; cv.style.height = h + 'px'; }
    V.bw = Math.min(104, W * .29); V.bh = Math.min(38, H * .105); g.setTransform(D, 0, 0, D, 0, 0); g.clearRect(0, 0, W, H); const { N, cut, r } = V, T = (now || performance.now()) - V.t0;
    for (const l of N.link) {
      const P = path(l), live = l !== cut && r.at[l.a] != null, late = !live && l !== cut && T < 260 * (r.all[l.a] + 1); g.lineWidth = l === cut ? 3 : 2; g.strokeStyle = l === cut ? '#ff6b52' : live || late ? l.less ? '#c99a5b' : '#7fb8ea' : '#3d3d3d'; g.setLineDash(l === cut ? [5, 7] : l.less ? [2, 4] : []); g.beginPath(); P.forEach((q, i) => i ? g.lineTo(...q) : g.moveTo(...q)); g.stroke(); g.setLineDash([]);
      const e = P[P.length - 1], f = P[P.length - 2], a = Math.atan2(e[1] - f[1], e[0] - f[0]); g.fillStyle = g.strokeStyle; g.beginPath(); g.moveTo(...e); g.lineTo(e[0] - 9 * Math.cos(a - .45), e[1] - 9 * Math.sin(a - .45)); g.lineTo(e[0] - 9 * Math.cos(a + .45), e[1] - 9 * Math.sin(a + .45)); g.fill();
      if (live && !l.less) { const q = along(P, (T / 1500 + r.at[l.a] * .3) % 1); g.fillStyle = '#d9efff'; g.beginPath(); g.arc(q[0], q[1], 2.6, 0, 7); g.fill(); }
      if (l === cut) { const q = along(P, l.edge ? .1 : .5); g.fillStyle = '#111'; g.beginPath(); g.arc(q[0], q[1], 11, 0, 7); g.fill(); g.strokeStyle = '#ff6b52'; g.lineWidth = 3; g.beginPath(); g.moveTo(q[0] - 6, q[1] - 6); g.lineTo(q[0] + 6, q[1] + 6); g.moveTo(q[0] + 6, q[1] - 6); g.lineTo(q[0] - 6, q[1] + 6); g.stroke(); }
    }
    for (const k in PART) {
      const [x, y] = px(k), out = N.gone[k], off = !out && r.at[k] == null && T >= 260 * (r.all[k] || 0), weak = !off && r.weak.includes(k) && T >= 260 * (r.all[k] || 0), s = V.bw < 98 ? 12 : 13; g.beginPath(); g.rect(x - V.bw / 2, y - V.bh / 2, V.bw, V.bh); g.fillStyle = out ? '#111' : off ? '#241a18' : weak ? '#4a3c14' : k === 'rain' ? '#1f5f95' : '#23435c'; g.fill(); g.lineWidth = 1.5; g.strokeStyle = out ? '#555' : off ? '#ff6b52' : weak ? '#ffc861' : '#7fb8ea'; g.setLineDash(out ? [4, 4] : []); g.stroke(); g.setLineDash([]);
      const t = lines(N.part[k]); g.font = `600 ${s}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = out ? '#8a8a8a' : off ? '#ff9d8a' : '#fff'; t.forEach((q, i) => g.fillText(q, x, y + (i - (t.length - 1) / 2) * (s + 2)));
    }
    if (!document.hidden) raf = requestAnimationFrame(draw);
  }
  const names = (N, a) => a.map(k => N.part[k]).join(', ');
  function words() {
    const { N, cut, r } = V, gone = Object.keys(N.gone); let t;
    if (!cut) t = `<p><b>Tap a line to cut it.</b></p><p class="q">${N.name ? gone.length ? `Dashed: the USDA description of ${esc(title(N.name))} shows no sign of it.` : `All parts show a sign in ${esc(title(N.name))}, or are common to every soil here.` : 'Blue dots show what rain drives.'}</p>`;
    else {
      const weak = r.weak.filter(k => k !== 'iron'), iron = r.weak.includes('iron') && N.link.filter(l => l.b === 'iron').length > 1;
      t = `<p><b>${esc(N.part[cut.a])} to ${esc(N.part[cut.b].toLowerCase().replace(/^bt/, 'Bt'))}, cut.</b> ${r.stop.length > 4 ? '' : `<span class="q">${esc(cut.why)}</span>`}</p>` + (r.stop.length ? `<p class="s">Stops: ${esc(names(N, r.stop))}</p>` : '') + (iron ? `<p class="w">Iron reduction needs both of its links: standing water, and food for microbes.</p>` : '') + (weak.length ? `<p class="w">Loses one of two links: ${esc(names(N, weak))}. A real soil may need both.</p>` : '') + (r.ease && cut.less ? '<p class="w">Roots are no longer held back.</p>' : '') + (!r.stop.length && !r.weak.length && !cut.less ? '<p>Nothing else stops.</p>' : '');
    }
    $('.say').innerHTML = t;
  }
  function set(cut) { V.cut = cut; V.r = result(V.N, cut); V.t0 = performance.now(); words(); $('.n').textContent = V.N.name ? title(V.N.name) : 'Class drawing'; }
  function tap(e) {
    const b = cv.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top; let best = null, d0 = 24; for (const l of V.N.link) { const P = path(l); for (let t = .06; t < .95; t += .04) { const q = along(P, t), d = Math.hypot(q[0] - x, q[1] - y); if (d < d0) { d0 = d; best = l; } } }
    if (!best) return; const back = best === V.cut; set(back ? null : best); log(back ? 'put a link back' : `cut ${best.a} to ${best.b}`);
  }
  function sheet(t, body, on) { const s = document.createElement('div'); s.className = 'sh'; s.innerHTML = `<div class="h"><h2>${t}</h2><button class="ic" data-x aria-label="Close">×</button></div>${body}`; el.append(s); s.querySelector('[data-x]').onclick = () => s.remove(); on && on(s); }
  function pick() { const q = ['', ...LOESS.filter(n => DB && DB.s[n])]; if (V.N.name && !q.includes(V.N.name)) q.push(V.N.name); sheet('Which soil?', `<div class="li">${q.map(n => `<button data-s="${n}" aria-pressed="${n === (V.N.name || '')}">${n ? title(n) : 'Class drawing'}</button>`).join('')}</div>`, s => s.querySelectorAll('[data-s]').forEach(b => b.onclick = () => { V.N = network(b.dataset.s); set(null); log('chose a soil'); s.remove(); })); }
  const about = () => sheet('What this shows', `<div class="bd"><p>One soil as linked processes. It is a teaching model from class. The lines carry no amounts.</p><p><b>Red</b> parts are no longer reached by rain. <b>Yellow</b> parts lost one link and still have another.</p><p><b>Dotted line:</b> a brake. Acid holds roots back.</p><p>For a named soil, the parts come from its USDA description: a Bt horizon, a fragipan or a layer slower than 3.6 mm an hour, a saturated zone, and gray colors. No sign in the description does not prove it never happens. A pale E horizon alone is not counted.</p></div>`);
  return {
    async open(o = {}) {
      try { DB = DB || await app.more('mods/compare.json'); } catch { DB = null; }      // without it the class drawing still works
      p = app.full('cutlink', () => { cancelAnimationFrame(raf); document.removeEventListener('visibilitychange', wake); V = null; if (o.back) o.back(); }); el = document.createElement('div'); el.id = 'cl'; W = H = 0;
      el.innerHTML = `<style>${CSS}</style><div class="top"><button class="n"></button><button class="ic" data-i aria-label="What this shows"><i>i</i></button><button class="ic" data-close aria-label="Close">×</button></div><div class="mid"><canvas></canvas></div><div class="say" aria-live="polite"></div>`; p.el.append(el); cv = $('canvas'); g = cv.getContext('2d');
      V = { N: network(o.soil && String(o.soil).toUpperCase()) }; set(null); $('.n').onclick = pick; $('[data-i]').onclick = about; $('[data-close]').onclick = () => p.close(); cv.onclick = tap; document.addEventListener('visibilitychange', wake); raf = requestAnimationFrame(draw);
    },
    // for tests
    get v() { return V; }, set: (a, b) => set(V.N.link.find(l => l.a === a && l.b === b) || null), mid: l => { const q = along(path(l), l.edge ? .1 : .5), b = cv.getBoundingClientRect(); return [q[0] + b.left, q[1] + b.top]; }, network: n => network(n), result
  };
  function wake() { if (!document.hidden && V && !raf) raf = requestAnimationFrame(draw); }
};
