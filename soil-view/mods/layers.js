/* Color the land: every map layer, by theme. Plain functions, Safari 13 and up.
   Uses app.tint (MODULES.md), and two small additions: app.paintLayer(key) colors by a layer the app already has, without opening its page, and app.keyFor(key) gives that layer's key.
   The fitted maps come from topo/ (its README), through app.landReady(); the data sit in land/. */
(self.soilMods = self.soilMods || {}).layers = app => {
  'use strict';
  const NONE = ['No data here', '#d9d2c8'], BLANK = ['Not given in the survey', '#d9d2c8'], DEPTHS = [[0, 'Surface', 0], [3, '30 cm', 30], [4, '60 cm', 60], [5, '100 cm', 100], [6, '150 cm', 150]], NDEP = [0, 3, 4, 5, 5], G = 480;
  const RAMP = [[255, 243, 176], [246, 176, 74], [217, 84, 58], [138, 35, 99], [53, 16, 74]], esc = app.esc, by = id => LIST.find(l => l.id === id);
  let LIST = null, cur = null, dep = 0, made = null, job = 0, soils = {}, shown = '', tick = 0, tone = null, later = null, slow = 0;
  const col = t => { const q = Math.max(0, Math.min(1, t)) * 4, a = Math.min(3, Math.floor(q)), f = q - a; return `rgb(${RAMP[a].map((v, i) => Math.round(v + (RAMP[a + 1][i] - v) * f)).join()})`; };
  const site = () => { const S = app.S; return [['campus', 35.1188, -89.941], ['overton', 35.1461, -89.9865], ['shelby-farms', 35.1385, -89.8385], ['zodiac', 35.0012, -89.9635], ['big-river-crossing', 35.135, -90.0835]].find(q => Math.abs(q[1] - S.lat) < .0216 && Math.abs(q[2] - S.lon) < .0264); };
  // Where the scene is centred on the student and not on the site, the stored squares are shifted by dx, dy metres.
  const shift = q => { const S = app.S; return [(S.lon - q[2]) * app.mPerLon(S.lat), (S.lat - q[1]) * app.mPerLat]; };

  function unpack(b) {
    const s = atob(b.d), n = s.length, u = new Uint8Array(n); for (let i = 0; i < n; i++) u[i] = s.charCodeAt(i); const q = b.t === 'u2' ? new Uint16Array(u.buffer) : u, v = new Float32Array(q.length);
    for (let i = 0; i < q.length; i++) v[i] = q[i] ? b.lo + (q[i] - 1) * b.st : NaN; return v;
  }
  function spread(v, n, half, dx, dy) {           // a stored square on the app's 5 m cells, cell by cell, nothing averaged
    const o = new Float32Array(G * G).fill(NaN), c = 2 * half / n; for (let j = 0; j < G; j++) { const r = Math.floor((j * 5 - 1197.5 + dy + half) / c); if (r < 0 || r >= n) continue; for (let i = 0; i < G; i++) { const k = Math.floor((i * 5 - 1197.5 + dx + half) / c); if (k >= 0 && k < n) o[j * G + i] = v[r * n + k]; } } return o;
  }
  const fitter = () => app.landReady();      // the app loads the topo work once for everyone

  // ---- the survey: the largest soil of each map unit ----
  const COLS = ['claytotal', 'sandtotal', 'silttotal', 'sandvf', 'dbthirdbar', 'lep', 'pi', 'om', 'ph1to1h2o', 'cec7', 'ksat', 'awc'];
  async function sda(q) { const r = await fetch('https://sdmdataaccess.sc.egov.usda.gov/Tabular/post.rest', { method: 'POST', body: JSON.stringify({ format: 'JSON+COLUMNNAME', query: q }) }); if (!r.ok) throw new Error('The USDA soil survey did not answer. Try again.'); const t = (await r.json()).Table || []; return t.slice(1).map(x => Object.fromEntries(t[0].map((k, i) => [k, x[i]]))); }
  async function survey() {                 // stored for the teaching sites; elsewhere asked by map unit symbol, never by position
    const S = app.S, need = S.mus.filter(m => m.area && m.sym && !soils[m.area + '|' + m.sym]); if (!need.length) return;
    const take = d => { for (const r of d.u) soils[r.a + '|' + r.s] = { u: r, h: [], k: null }; for (const r of d.h) { const o = soils[r.a + '|' + r.s]; if (!o) continue; if (!o.k) { o.k = r.k; o.c = r; } if (o.k === r.k && r.t != null) o.h.push(r); } };
    if (!survey.stored) { take(await app.more('mods/layers/survey.json')); survey.stored = true; } const left = need.filter(m => !soils[m.area + '|' + m.sym]); if (!left.length) return;
    const safe = s => String(s).replace(/[^\w .+-]/g, ''), areas = [...new Set(left.map(m => m.area))], W = '(' + areas.map(a => `(l.areasymbol='${safe(a)}' AND m.musym IN (${left.filter(m => m.area === a).map(m => `'${safe(m.sym)}'`).join()}))`).join(' OR ') + ')';
    const [h, u] = await Promise.all([
      sda(`SELECT l.areasymbol AS a, m.musym AS s, c.cokey AS k, c.comppct_r AS p, c.compname AS n, c.taxsubgrp, c.runoff, c.hydgrp, c.corsteel, c.nirrcapcl, h.hzdept_r AS t, h.hzdepb_r AS b, ${COLS.map(x => `h.${x}_l, h.${x}_r, h.${x}_h`).join(', ')} FROM legend l JOIN mapunit m ON m.lkey=l.lkey JOIN component c ON c.mukey=m.mukey LEFT JOIN chorizon h ON h.cokey=c.cokey WHERE ${W} AND c.majcompflag='Yes' ORDER BY a, s, p DESC, k, t`),
      sda(`SELECT l.areasymbol AS a, m.musym AS s, g.wtdepannmin, g.flodfreqdcd, g.pondfreqprs, g.hydclprs, g.aws0100wta FROM legend l JOIN mapunit m ON m.lkey=l.lkey JOIN muaggatt g ON g.mukey=m.mukey WHERE ${W}`)]); take({ h, u });
  }
  const soilOf = m => soils[m.area + '|' + m.sym], num = v => v == null || v === '' ? NaN : +v;
  function surveyAt(m, id, cm) { const o = soilOf(m), r = o && o.h.find(h => +h.t <= cm && cm < +h.b); return r ? [num(r[id + '_r']), num(r[id + '_l']), num(r[id + '_h'])] : null; }
  function perUnit(f) { const S = app.S, v = S.mus.map(f), o = new Float32Array(G * G).fill(NaN); for (let q = 0; q < G * G; q++) { const p = S.id[q]; if (p) o[q] = v[S.polys[p - 1][0]]; } return o; }

  // ---- build one layer: cells (class numbers for the app to color), names and colors, and a reader for one spot ----
  const said = (l, v) => `${v.toFixed(l.dp || 0)}${l.u ? (l.u[0] === '%' ? '' : ' ') + l.u : ''}`;
  function nice(v, l) {                     // five or six steps on round numbers, from the values around the student
    if (l.b0) return l.b0; const a = []; for (let i = 0; i < v.length; i += 7) if (v[i] === v[i]) a.push(v[i]); if (!a.length) return null; a.sort((p, q) => p - q); const lo = a[Math.floor(a.length * .02)], hi = a[Math.floor(a.length * .98)], sm = Math.pow(10, -(l.dp || 0)); if (hi - lo < sm) return [];
    const raw = (hi - lo) / 5.5, e = Math.pow(10, Math.floor(Math.log10(raw))), st = Math.max(sm, [1, 2, 2.5, 5, 10].map(k => k * e).find(k => k >= raw * .999)), b = []; for (let x = Math.ceil((lo + st * .25) / st) * st; x < hi - st * .1 && b.length < 7; x += st) b.push(+x.toFixed(6)); return b;
  }
  function numeric(l, v, more) {
    const gone = l.ty === 'surv' || l.ty === 'sunit' ? BLANK : NONE, b = nice(v, l), cells = new Uint8Array(G * G); if (!b) return { cells, cls: [gone], ramp: null, at: () => gone[0] }; const f = x => { const d = l.dp || 0; return x.toFixed(b.some(q => Math.abs(q * Math.pow(10, d) - Math.round(q * Math.pow(10, d))) > .01) ? d + 1 : d); }, n = b.length + 1, u = l.u ? (l.u[0] === '%' ? '%' : ' ' + l.u) : '';
    let one = NaN; for (let q = 0; q < v.length; q++) { const x = v[q]; if (x !== x) continue; one = x; let k = 0; while (k < b.length && x >= b[k]) k++; cells[q] = k + 1; }
    const cls = [gone, ...Array.from({ length: n }, (_, k) => [n === 1 ? 'About ' + said(l, one) : k === 0 ? `Under ${f(b[0])}${u}` : k === n - 1 ? `${f(b[k - 1])}${u} or more` : `${f(b[k - 1])} to ${f(b[k])}${u}`, col(n === 1 ? .4 : k / (n - 1))])];
    return { cells, cls, ramp: b.length ? b.map(f) : null, same: b.length ? '' : said(l, one), at: q => v[q] === v[q] ? said(l, v[q]) + (more ? more(q) : l.err ? ` (${l.err})` : '') : gone[0] };
  }
  function classes(names, code, gone = NONE) { const keys = Object.keys(names).map(Number), pos = new Map(keys.map((k, i) => [k, i + 1])), cells = new Uint8Array(G * G); for (let q = 0; q < G * G; q++) cells[q] = pos.get(code[q]) || 0; const cls = [gone, ...keys.map(k => names[k])]; return { cells, cls, at: q => cls[cells[q]][0] }; }
  const range = (l, lo, hi) => lo === lo && hi === hi ? ` (${lo.toFixed(l.dp || 0)} to ${hi.toFixed(l.dp || 0)})` : '', missing = t => { const e = new Error(t); e.plain = true; return e; };

  // A smoothed map must not invent a value where the publisher gives none. val: the publisher's cells, cellOf: which cell a spot falls in.
  const only = (v, val, cellOf) => { const o = Float32Array.from(v); for (let i = 0; i < o.length; i++) { const x = val[cellOf(i)]; if (x !== x || x === undefined) o[i] = NaN; } return o; };
  async function build(l, d) {
    const S = app.S, q = site();
    if (l.ty === 'solus') {
      let r = null; try { await fitter(); r = await self.soilLayer(l.id, l.id === 'resdept' ? 0 : DEPTHS[d][0], S.z, app.N, app.STEP, S.lat, S.lon); } catch (e) { if (!l.sv) throw e; }
      if (r) { const C = r.coarse, cellOf = i => { const [a, b] = C.at((i % G) * 5 - 1197.5, Math.floor(i / G) * 5 - 1197.5); return Math.round(b) * C.w + Math.round(a); }; return numeric(l, only(r.v, C.val, cellOf), i => range(l, C.lo[cellOf(i)], C.hi[cellOf(i)])); }
      if (!l.sv) throw missing('This map is stored for the Memphis area only.'); l = { ...l, ty: 'surv', id: l.sv, swap: 1 };
    }
    if (l.ty === 'surv') { await survey(); const cm = DEPTHS[d][2], at = S.mus.map(m => surveyAt(m, l.id, cm)), o = numeric(l, perUnit(m => { const r = surveyAt(m, l.id, cm); return r ? r[0] : NaN; }), i => { const r = at[S.polys[S.id[i] - 1][0]]; return r ? range(l, r[1], r[2]) : ''; }); o.swap = l.swap; return o; }
    if (l.ty === 'sunit') { await survey(); return numeric(l, perUnit(m => { const o = soilOf(m); return o ? num(o.u[l.id]) : NaN; })); }
    if (l.ty === 'sclass') {
      await survey(); const val = m => { const o = soilOf(m); return o && (l.id in o.u ? o.u[l.id] : o.c && o.c[l.id]) || ''; }, ORD = ['None', 'Negligible', 'Very rare', 'Rare', 'Very low', 'Low', 'Occasional', 'Moderate', 'Medium', 'Frequent', 'High', 'Very high', 'Very frequent'], names = [...new Set(S.mus.map(val).filter(Boolean))].sort((a, b) => ORD.indexOf(a) - ORD.indexOf(b) || a.localeCompare(b)), tax = l.id === 'taxsubgrp';
      const N = Object.fromEntries(names.map((t, i) => [i + 1, [(l.pre || '') + t, tax ? `hsl(${Math.round(i * 137.5) % 360},48%,${46 + (i % 3) * 11}%)` : col(names.length < 2 ? .4 : i / (names.length - 1))]])); if (!names.length) throw missing('The survey gives no value for the soils here.'); return classes(N, perUnit(m => names.indexOf(val(m)) + 1), BLANK);
    }
    if (l.ty === 'nit') {                   // soil nitrogen: 250 m cells, spread smoothly by the topo work
      const L = q && (await app.more(`land/more/${q[0] === 'big-river-crossing' ? 'bigriver' : q[0].replace('-', '')}.json`)).soilgrids_nitrogen_g_kg; if (!L) throw missing('This map is stored for the five teaching sites only.'); await fitter();
      const [dx, dy] = shift(q), a = L.at, at = (x, y) => [a[0] + a[1] * (x + dx) + a[2] * (y + dy), a[3] + a[4] * (x + dx) + a[5] * (y + dy)], k = NDEP[d], f = t => Float32Array.from(L[t][k], v => v === null ? NaN : v), lo = f('lo'), hi = f('hi'), val = f('val'), r = self.fitGrid({ z: S.z, n: app.N, step: app.STEP, land: false, coarse: { w: L.w, h: L.h, val, lo, hi, at } }), cellOf = i => { const [u, v] = at((i % G) * 5 - 1197.5, Math.floor(i / G) * 5 - 1197.5); return Math.round(v) * L.w + Math.round(u); };
      return numeric(l, only(r.v, val, cellOf), i => range(l, lo[cellOf(i)], hi[cellOf(i)]));
    }
    if (!q) throw missing('This map is stored for the five teaching sites only.');
    const [dx, dy] = shift(q); let F; try { F = await app.more(`mods/layers/${q[0]}/${l.id}.json`); } catch (e) { throw missing(/40[34]/.test(e.message) ? 'This map does not cover this site.' : 'This map did not load. Check your signal and try again.'); }
    if (l.ty === 'class') {
      const raw = unpack(F.b[0]).map(v => v === v ? F.codes[v] : -1), n = F.n, c = 2 * F.r / n; let code = null, fitted = false;
      if (!l.raw) try { await fitter(); const coarse = { w: n, h: n, code: raw, at: (x, y) => [(x + dx + F.r) / c - .5, (y + dy + F.r) / c - .5] };
        if (l.id === 'pmap') { code = self.classOnSoils(coarse, (S.fit && S.fit.usda || S).id, S.id, G, app.STEP).code; fitted = 'soil'; } else { code = self.fitClass({ z: S.z, n: app.N, step: app.STEP, cell: l.cell, coarse }).code; fitted = 'smooth'; } } catch (e) { app.note('ERROR fitting ' + l.id + ': ' + e.message); }
      const o = classes(l.c, code || spread(raw, n, F.r, dx, dy)); o.fitted = fitted; return o;
    }
    const B = F.b.map(b => spread(unpack(b), F.n, F.r, dx, dy)); let v = B[0];
    if (l.rel) { v = v.map((b, i) => b === b ? app.elev((i % G) * 5 - 1197.5, Math.floor(i / G) * 5 - 1197.5) - b : NaN); return numeric(l, v.map(x => x > 0 ? x : NaN)); }
    return numeric(l, v, l.rng ? i => range(l, B[1][i], B[2][i]) : l.sd && B[1] ? i => B[1][i] === B[1][i] ? ` ± ${B[1][i].toFixed(l.dp || 0)}` : '' : null);
  }

  // ---- the page ----
  const cellAt = (x, y) => { const i = Math.floor((x + 1200) / 5), j = Math.floor((y + 1200) / 5); return i < 0 || j < 0 || i >= G || j >= G ? -1 : j * G + i; };
  const deep = l => l.ty === 'surv' || l.ty === 'nit' || l.ty === 'solus' && l.id !== 'resdept';
  const chip = (c, t) => `<span class="chip"${t.length > 20 ? ' style="grid-column:1/3"' : ''}><i style="background:${c}"></i>${esc(t)}</span>`, rows = q => `<div class="kr">${q.join('')}</div>`;
  function key(l) {
    if (l.ty === 'app') return app.keyFor(l.id); if (!made || made.l !== l) return ''; const o = made.o, near = new Map(); for (let y = -500; y <= 500; y += 10) for (let x = -500; x <= 500; x += 10) { const q = cellAt(app.eye.x + x, app.eye.y + y); if (q >= 0) near.set(o.cells[q], (near.get(o.cells[q]) || 0) + 1); }
    const gap = near.has(0) ? rows([chip(o.cls[0][1], o.cls[0][0])]) : '';
    if (o.ramp) { const n = o.cls.length - 1; return `<div class="ramp" style="display:flex;background:none;overflow:hidden">${o.cls.slice(1).map(c => `<i style="flex:1;background:${c[1]}"></i>`).join('')}</div><div class="rl" style="padding:0 ${50 / n}%">${o.ramp.map(t => `<span style="flex:1;text-align:center">${t}</span>`).join('')}</div>${gap}`; }
    if (o.same) return `<p class="note">Every place here has about the same value: ${o.same}.</p>`;
    const by = new Map(); near.forEach((n, k) => { const c = o.cls[k]; by.set(c[0], [c, (by.get(c[0]) || [0, 0])[1] + n]); }); const all = [...by.values()].sort((a, b) => b[1] - a[1]), keep = []; let room = 16; for (const [c] of all) { room -= c[0].length > 20 ? 2 : 1; if (room < 0) break; keep.push(chip(c[1], c[0])); }
    return rows(keep) + (keep.length < all.length ? '<p class="note">Aim the circle at any other color to read its name.</p>' : '');
  }
  function builtIn(l, at) {                 // what a layer of the app says about one spot
    if (l.id === 'topo') return `${app.elev(at.x, at.y).toFixed(1)} m above sea level`; if (l.id in app.LAND) return app.landAt(at.x, at.y)[0]; const m = app.muAt(at.x, at.y); if (!m) return 'No data here';
    if (l.id in app.PROPS) { const v = app.PROPS[l.id][1](m.comps[0]); return v == null ? 'None mapped' : app.PROPS[l.id][2](v); } return l.id === 'pm' ? m.pmc : l.id === 'dr' ? m.dr : l.id === 'wind' ? app.windOf(m) : m.short;
  }
  function underText() {
    const l = cur, p = app.aimed, at = p || app.eye; if (!l || l.ty !== 'app' && !(made && made.l === l)) return ''; const q = cellAt(at.x, at.y);
    return `<b>${esc(q < 0 ? 'No data here' : l.ty === 'app' ? builtIn(l, at) : made.o.at(q))}</b> ${p ? 'under the circle' : 'where you stand'}`;
  }
  function about(l) {
    if (l.ty === 'app') return '<p>Worked out by the app from the soil survey and the land surface. Open Soil under you for the sources.</p>'; const o = made && made.l === l ? made.o : {};
    return `<p>${l.kind}.</p><p>${l.src}</p>${o.swap ? '<p>Outside the Memphis area the app shows the soil survey value instead.</p>' : ''}${o.fitted === 'soil' ? '<p>The lines follow the soil lines, because this map was made from the soil survey.</p>' : o.fitted ? '<p>The stair steps between map cells were smoothed, by at most one cell. The lines were not moved to fit the land, because tests showed no gain.</p>' : l.ty === 'num' || l.raw && l.ty === 'class' ? '<p>Laid over the land as published. No detail was added.</p>' : ''}`;
  }
  const here = () => { const q = site(); const S = app.S, box = S.lat > 34.87 && S.lat < 35.44 && S.lon > -90.34 && S.lon < -89.59; return LIST.filter(l => (!l.at || q && l.at.includes(q[0])) && (l.ty !== 'solus' || l.sv || box)); };      // only the maps that cover this place
  function page() {
    const l = cur, all = here(), th = [...new Set(all.map(q => q.th))], busy = l.ty !== 'app' && !(made && made.l === l), o = made && made.l === l ? made.o : {}, st = 'font:600 15px inherit;color:#f5f5f5;background:#2a2a2a;border:1px solid var(--line);border-radius:10px;padding:8px 6px;min-height:44px;width:100%;min-width:0;text-overflow:ellipsis';
    const sel = (id, lab, opts, more = '') => `<select id="${id}" aria-label="${lab}" style="${st}${more}">${opts}</select>`, k = busy ? '' : key(l), n = (k.match(/class="chip"/g) || []).length + (k.match(/grid-column:1\/3/g) || []).length;
    app.sheetUp('layers', { need: n > 8 ? Math.min(app.H * .82, 250 + 15 * n) : 330, t: 'Color the land', s: l.ty === 'app' ? '' : o.swap ? 'Mapped, USDA soil survey' : l.kind, me: page, back: () => app.home.soil(), info: about(l),
      body: `<div style="display:grid;grid-template-columns:minmax(0,9fr) minmax(0,12fr);gap:8px;margin:4px 0 8px">${sel('lyT', 'Theme', th.map(t => `<option${t === l.th ? ' selected' : ''}>${t}</option>`).join(''))}${sel('lyL', 'Map', all.filter(q => q.th === l.th).map(q => `<option value="${q.id}"${q === l ? ' selected' : ''}>${q.n}</option>`).join(''))}</div>`
        + `<div style="display:flex;align-items:center;gap:8px;min-height:30px"><p class="aim" id="lyV" style="flex:1;min-width:0;margin:0!important;white-space:normal">${busy ? shown || 'Loading the map…' : underText()}</p>${deep(l) ? sel('lyD', 'Depth', DEPTHS.map((d, i) => `<option value="${i}"${i === dep ? ' selected' : ''}>${d[1]}</option>`).join(''), ';width:104px;flex:none') : ''}</div>`
        + k + (l.id === 'topo' ? `<button class="tog" id="lyC">Contour lines every ${app.opt.ci} m. Tap to change.</button>` : `<label class="slide one"><span>Color</span><input id="lyO" type="range" min="20" max="100" value="${100 - app.opt.trans}"></label>`),
      on: el => {
        const g = i => el.querySelector('#' + i), redo = () => l.ty === 'app' ? app.paintLayer(l.id) : tone && app.tint(tone); el.querySelectorAll('canvas[data-i]').forEach(app.swatch); el.querySelectorAll('.chip').forEach(c => { if (c.scrollWidth > c.clientWidth + 1) c.style.gridColumn = '1/3'; });
        g('lyT').onchange = e => pick(here().find(q => q.th === e.target.value)); g('lyL').onchange = e => pick(by(e.target.value)); if (g('lyD')) g('lyD').onchange = e => { dep = +e.target.value; pick(l); };
        if (g('lyO')) g('lyO').oninput = e => { app.opt.trans = 100 - e.target.value; if (!slow) slow = setTimeout(() => { slow = 0; redo(); }, 160); };
        if (g('lyC')) g('lyC').onclick = () => { app.opt.ci = { .25: .5, .5: 1, 1: 2, 2: .25 }[app.opt.ci] || .5; redo(); page(); };
      } });
  }
  async function pick(l, quiet) {      // quiet: color the land again without opening the page
    const S = app.S, my = ++job; cur = l; made = null; shown = ''; app.note('layer ' + l.id + (deep(l) ? ' ' + DEPTHS[dep][1] : '')); quiet = quiet && app.open !== 'layers'; if (l.ty === 'app') { tone = null; app.paintLayer(l.id); return page(); } if (!quiet) page(); await new Promise(k => setTimeout(k, 30));
    try { const o = await build(l, dep); if (my !== job) return; if (app.S !== S) { later = l; return; } put(l, o, S); } catch (e) { if (my !== job) return; shown = e.plain ? e.message : 'The map did not load. Try again.'; if (!e.plain) app.note('ERROR layer ' + l.id + ': ' + e.message); tone = null; app.tint(null); }
    if (app.open === 'layers') page();
  }
  function put(l, o, S) {
    made = { l, o, S, id: S.id }; const P = G * 2, cv = document.createElement('canvas'), one = document.createElement('canvas'); one.width = one.height = G; cv.width = cv.height = P; const g = one.getContext('2d'), im = g.createImageData(G, G);
    const rgb = o.cls.map(c => { g.fillStyle = c[1]; g.fillRect(0, 0, 1, 1); return g.getImageData(0, 0, 1, 1).data; }); for (let q = 0; q < G * G; q++) im.data.set(rgb[o.cells[q]], ((G - 1 - Math.floor(q / G)) * G + q % G) * 4); g.putImageData(im, 0, 0);
    const c = cv.getContext('2d'); c.imageSmoothingEnabled = false; c.drawImage(one, 0, 0, P, P); c.drawImage(one, 1, -1, P, P);      // the app lays the picture half a cell to the south-west, so it is moved back here
    tone = { id: l.id + ',' + dep, name: l.n, pic: cv, key: o.cls.slice(1), at: (x, y) => { const q = cellAt(x, y); return q < 0 ? 'No data here' : o.at(q); } }; app.tint(tone);
  }
  const ours = () => !!tone && app.opt.by === 'tint' && !!app.LAND.tint && app.LAND.tint[1] === tone.key;
  return {
    async open(id) {
      if (!LIST) LIST = await app.more('mods/layers.json'); const k = app.opt.by, l = id && by(id) || (ours() ? made && made.l : by(k)) || LIST[0];
      if (l.ty === 'app' ? k === l.id && app.opt.fill : ours() && made && made.l === l && made.S === app.S) { cur = l; return page(); } return pick(l);
    },
    async again(id, d) { if (!LIST) LIST = await app.more('mods/layers.json'); const l = by(id); if (l && l.ty !== 'app') { dep = +d || 0; await pick(l, true); } },      // the map chosen on the last visit
    draw() {
      if (later && app.S.ready) { const l = later; later = null; pick(l, true); }
      if (made && made.S === app.S && made.id !== app.S.id) { made.id = app.S.id; if (['surv', 'sunit', 'sclass'].includes(made.l.ty) || made.o.swap || made.l.id === 'pmap') later = made.l; }      // the soil lines were just fitted to the land
      if (made && made.S !== app.S) { const l = made.l, on = ours(); made = null; if (on) app.tint(null); if (on || app.open === 'layers') later = l; }      // a new place: the old colors go at once, the new ones follow
      if (app.open !== 'layers' || !cur || performance.now() - tick < 150) return; tick = performance.now(); const e = document.getElementById('lyV'), t = underText(); if (e && t && e.dataset.t !== t) { e.innerHTML = t; e.dataset.t = t; }
    },
    test: { build, unpack, list: () => LIST }
  };
};
