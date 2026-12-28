/* Soil and land maps: every map layer, by theme. Plain functions, Safari 13 and up.
   Uses app.tint (MODULES.md), and two small additions: app.paintLayer(key) colors by a layer the app already has, without opening its page, and app.keyFor(key) gives that layer's key.
   The fitted maps come from topo/ (its README), through app.landReady(); the data sit in land/. */
(self.soilMods = self.soilMods || {}).layers = app => {
  'use strict';
  const NONE = ['No data here', '#d9d2c8'], BLANK = ['Not given in the survey', '#d9d2c8'], DEPTHS = [[0, 'Surface', 0], [3, '30 cm', 30], [4, '60 cm', 60], [5, '100 cm', 100], [6, '150 cm', 150]], NDEP = [0, 3, 4, 5, 5], G = 480;
  const RAMP = [[255, 243, 176], [246, 176, 74], [217, 84, 58], [138, 35, 99], [53, 16, 74]], esc = app.esc, by = id => LIST.find(l => l.id === id);
  let LIST = null, cur = null, dep = 0, stp = 0, made = null, job = 0, soils = {}, shown = '', only = null, title = '', tick = 0, tone = null, later = null, slow = 0, all = false;      // all: every map is listed, not only the ones the course uses (use, in layers.json)
  const col = t => { const q = Math.max(0, Math.min(1, t)) * 4, a = Math.min(3, Math.floor(q)), f = q - a; return `rgb(${RAMP[a].map((v, i) => Math.round(v + (RAMP[a + 1][i] - v) * f)).join()})`; };
  const site = () => { const S = app.S; return [['campus', 35.1188, -89.941], ['overton', 35.1461, -89.9865], ['shelby-farms', 35.1385, -89.8385], ['zodiac', 35.0012, -89.9635], ['big-river-crossing', 35.135, -90.0835]].find(q => Math.abs(q[1] - S.lat) < .0216 && Math.abs(q[2] - S.lon) < .0264); };
  // Where the scene is centred on the student and not on the site, the stored squares are shifted by dx, dy metres.
  const shift = q => { const S = app.S; return [(S.lon - q[2]) * app.mPerLon(S.lat), (S.lat - q[1]) * app.mPerLat]; };

  // Two towns away from Memphis: one file for each map, for the whole box (course-dev/map-layers/scripts/pack_town.py). Only the name of the town is asked for, never a place in it.
  const TOWNS = { jackson: [35.5, -88.95, 35.75, -88.7], maryville: [35.65, -84.1, 35.9, -83.85] }, town = () => { const S = app.S; return Object.keys(TOWNS).find(t => { const b = TOWNS[t]; return S.lat > b[0] && S.lon > b[1] && S.lat < b[2] && S.lon < b[3]; }); }, packs = new Map();
  async function inflate(b) {               // one stored grid as bytes, 0 = no value; m: each cell is stored as the step from its west (1) or north (2) neighbor
    const s = atob(b.d), n = s.length, z = new Uint8Array(n); for (let i = 0; i < n; i++) z[i] = s.charCodeAt(i); const u = new Uint8Array(await new Response(new Blob([z]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer()), w = b.w;
    if (b.m === 1) for (let i = 0; i < u.length; i++) { if (i % w) u[i] += u[i - 1]; } else if (b.m === 2) for (let i = w; i < u.length; i++) u[i] += u[i - w]; return u;
  }
  async function townFile(t, id) {
    const k = t + '/' + id, had = packs.get(k); if (had) return had; if (!self.DecompressionStream) throw missing('This map needs iOS 16.4 or newer.');
    let F; try { F = { ...await app.more(`mods/layers/${k}.json`) }; } catch (e) { throw missing('This map did not load. Check your signal and try again.'); }
    const open = a => Promise.all((a || []).map(async b => { const u = await inflate(b), tab = Float32Array.from({ length: 256 }, (_, q) => q ? (F.log ? Math.max(0, Math.pow(10, b.lo + (q - 1) * b.st) - F.log) : b.lo + (q - 1) * b.st) : NaN); return { w: b.w, h: b.h, at: (c, r) => c < 0 || r < 0 || c >= b.w || r >= b.h ? NaN : tab[u[r * b.w + c]] }; }));
    [F.b, F.l, F.h] = [await open(F.b), await open(F.l), await open(F.h)]; packs.set(k, F); if (packs.size > 6) packs.delete(packs.keys().next().value); return F;      // F.l and F.h: low and high, on cells twice as wide
  }
  const townAt = (F, x, y) => { const S = app.S, u = S.lon + x / app.mPerLon(S.lat) - F.lo, v = S.lat + y / app.mPerLat - F.la; return F.k.map(k => k[0] + k[1] * u + k[2] * v + k[3] * u * u + k[4] * u * v + k[5] * v * v); };      // metres from the middle of the scene, to column and row
  async function townCut(t, id) {           // the same square a class site has stored: 3 km wide, 10 m apart, the nearest cell and nothing averaged
    const F = await townFile(t, id), n = 300, r = 1500, st = 2 * r / n, m = F.l.length ? 3 : 1, v = Array.from({ length: m }, () => new Float32Array(n * n));
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const [c, w] = townAt(F, (i + .5) * st - r, (j + .5) * st - r).map(Math.floor), q = j * n + i, x = v[0][q] = F.b[0].at(c, w); if (m > 1) { const a = F.l[0].at(c >> 1, w >> 1), b = F.h[0].at(c >> 1, w >> 1); v[1][q] = Math.min(x, a); v[2][q] = Math.max(x, b); } }
    return { n, r, codes: F.codes, c: F.c, err: F.err, b: v.map(a => ({ v: a })) };
  }
  async function townSoil(t, l, d) {        // a 100 m USDA map for one depth, spread smoothly inside each cell's low and high, as in the Memphis area
    const F = await townFile(t, l.id), k = F.z.length > 1 ? F.z.indexOf(DEPTHS[d][0]) : 0, S = app.S, sh = [75, -25], P = (x, y) => townAt(F, x + sh[0], y + sh[1]).map(q => q - .5), [c, r] = P(0, 0), [cx, rx] = P(1000, 0), [cy, ry] = P(0, 1000), w = 41, c0 = Math.round(c) - 20, r0 = Math.round(r) - 20;
    const at = (x, y) => [c - c0 + (cx - c) * x / 1000 + (cy - c) * y / 1000, r - r0 + (rx - r) * x / 1000 + (ry - r) * y / 1000], val = new Float32Array(w * w), lo = new Float32Array(w * w), hi = new Float32Array(w * w);
    for (let j = 0; j < w; j++) for (let i = 0; i < w; i++) { const a = c0 + i, b = r0 + j, q = j * w + i, x = val[q] = F.b[k].at(a, b), p = F.l[k].at(a >> 1, b >> 1), g = F.h[k].at(a >> 1, b >> 1); lo[q] = Math.min(x, p); hi[q] = Math.max(x, g); }
    await fitter(); const f = await self.soilLand.fitOff('fitGrid', { z: S.z, n: app.N, step: app.STEP, land: false, coarse: { w, h: w, val, lo, hi, at } }), cellOf = i => { const [u, v] = at((i % G) * 5 - 1197.5, Math.floor(i / G) * 5 - 1197.5); return Math.round(v) * w + Math.round(u); };
    return numeric(l, onlyIn(f.v, val, cellOf), i => range(l, lo[cellOf(i)], hi[cellOf(i)]));
  }

  function unpack(b) {
    if (b.v) return b.v;
    const s = atob(b.d), n = s.length, u = new Uint8Array(n); for (let i = 0; i < n; i++) u[i] = s.charCodeAt(i); const q = b.t === 'u2' ? new Uint16Array(u.buffer) : u, v = new Float32Array(q.length);
    for (let i = 0; i < q.length; i++) v[i] = q[i] ? b.lo + (q[i] - 1) * b.st : NaN; return v;
  }
  function spread(v, n, half, dx, dy) {           // a stored square on the app's 5 m cells, cell by cell, nothing averaged
    const o = new Float32Array(G * G).fill(NaN), c = 2 * half / n; for (let j = 0; j < G; j++) { const r = Math.floor((j * 5 - 1197.5 + dy + half) / c); if (r < 0 || r >= n) continue; for (let i = 0; i < G; i++) { const k = Math.floor((i * 5 - 1197.5 + dx + half) / c); if (k >= 0 && k < n) o[j * G + i] = v[r * n + k]; } } return o;
  }
  const SURE = ['', 'uncertain', 'likely', 'well supported'], OTHER = { 1: 'loess', 6: 'stream alluvium', 8: 'Mississippi River clay', 10: 'fill' };      // codes from the course map files
  const WHY = { 1: 'Two or more sources agree', 2: 'No detailed geology map here, but the land shape fits', 3: 'Close to a line between two materials', 4: 'The land shape does not settle it', 5: 'River sediment for sure, but only the soil map says clay or sand', 10: 'The soil and geology maps disagree', 11: 'The land shape does not fit the soil map', 12: 'People filled or cut this ground since the survey', 13: 'People graded or filled this land', 14: 'Gullies may have cut into what lies below', 15: 'The geology map shows fill here', 16: 'A landform map shows river clay here', 17: 'The soil area mixes materials', 18: 'Small outcrops are poorly mapped' };
  const fitter = () => app.landReady();      // the app loads the topo work once for everyone

  // ---- the survey: the largest soil of each map unit ----
  const COLS = ['claytotal', 'sandtotal', 'silttotal', 'sandvf', 'dbthirdbar', 'lep', 'pi', 'om', 'ph1to1h2o', 'cec7', 'ecec', 'ksat', 'awc'];
  async function sda(q) { const r = await fetch('https://sdmdataaccess.sc.egov.usda.gov/Tabular/post.rest', { method: 'POST', body: JSON.stringify({ format: 'JSON+COLUMNNAME', query: q }) }); if (!r.ok) throw new Error('The USDA soil survey did not answer. Try again.'); const t = (await r.json()).Table || []; return t.slice(1).map(x => Object.fromEntries(t[0].map((k, i) => [k, x[i]]))); }
  async function survey() {                 // stored for the teaching sites; elsewhere asked by map unit symbol, never by position
    const S = app.S, need = S.mus.filter(m => m.area && m.sym && !soils[m.area + '|' + m.sym]); if (!need.length) return;
    const take = d => { for (const r of d.u) soils[r.a + '|' + r.s] = { u: r, h: [], k: null }; for (const r of d.h) { const o = soils[r.a + '|' + r.s]; if (!o) continue; if (!o.k) { o.k = r.k; o.c = r; } if (o.k === r.k && r.t != null) o.h.push(r); } };
    if (!survey.stored) { take(await app.more('mods/layers/survey.json')); survey.stored = true; } const left = need.filter(m => !soils[m.area + '|' + m.sym]); if (!left.length) return;
    const safe = s => String(s).replace(/[^\w .+-]/g, ''), areas = [...new Set(left.map(m => m.area))], W = '(' + areas.map(a => `(l.areasymbol='${safe(a)}' AND m.musym IN (${left.filter(m => m.area === a).map(m => `'${safe(m.sym)}'`).join()}))`).join(' OR ') + ')';
    const [h, u, e] = await Promise.all([
      sda(`SELECT l.areasymbol AS a, m.musym AS s, c.cokey AS k, c.comppct_r AS p, c.compname AS n, c.taxsubgrp, c.runoff, c.hydgrp, c.corsteel, c.nirrcapcl, h.hzdept_r AS t, h.hzdepb_r AS b, ${COLS.map(x => `h.${x}_l, h.${x}_r, h.${x}_h`).join(', ')} FROM legend l JOIN mapunit m ON m.lkey=l.lkey JOIN component c ON c.mukey=m.mukey LEFT JOIN chorizon h ON h.cokey=c.cokey WHERE ${W} AND c.majcompflag='Yes' ORDER BY a, s, p DESC, k, t`),
      sda(`SELECT l.areasymbol AS a, m.musym AS s, g.wtdepannmin, g.flodfreqdcd, g.pondfreqprs, g.hydclprs, g.aws0100wta FROM legend l JOIN mapunit m ON m.lkey=l.lkey JOIN muaggatt g ON g.mukey=m.mukey WHERE ${W}`),
      sda(`SELECT c.cokey AS k, x.ecoclassname AS n, (SELECT TOP 1 i.interphr FROM cointerp i WHERE i.cokey=c.cokey AND i.ruledepth=0 AND i.mrulename LIKE 'NCCPI%') AS y FROM legend l JOIN mapunit m ON m.lkey=l.lkey JOIN component c ON c.mukey=m.mukey LEFT JOIN coecoclass x ON x.cokey=c.cokey AND x.ecoclasstypename LIKE 'NRCS%' WHERE ${W} AND c.majcompflag='Yes'`).catch(() => [])]); take({ h, u });      // the ecological site and the crop index may be missing, the rest may not
    const site = new Map(e.map(x => [x.k, x])); for (const r of u) { const o = soils[r.a + '|' + r.s], x = o && site.get(o.k); if (x) { o.u.eco = x.n ? x.n.replace(/^Northern (?=Loess|Moderately|Deep|Alluvial|Natric)/, '') : null; o.u.nccpi = x.y; } }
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
    const gone = l.no ? [l.no, BLANK[1]] : l.ty === 'surv' || l.ty === 'sunit' ? BLANK : NONE, b = nice(v, l), cells = new Uint8Array(G * G); if (!b) return { cells, cls: [gone], ramp: null, at: () => gone[0] }; const f = x => { const d = l.dp || 0; return x.toFixed(b.some(q => Math.abs(q * Math.pow(10, d) - Math.round(q * Math.pow(10, d))) > .01) ? d + 1 : d); }, n = b.length + 1, u = l.u ? (l.u[0] === '%' ? '%' : ' ' + l.u) : '';
    let one = NaN; for (let q = 0; q < v.length; q++) { const x = v[q]; if (x !== x) continue; one = x; let k = 0; while (k < b.length && x >= b[k]) k++; cells[q] = k + 1; }
    const cls = [gone, ...Array.from({ length: n }, (_, k) => [n === 1 ? 'About ' + said(l, one) : k === 0 ? `Under ${f(b[0])}${u}` : k === n - 1 ? `${f(b[k - 1])}${u} or more` : `${f(b[k - 1])} to ${f(b[k])}${u}`, col(n === 1 ? .4 : k / (n - 1))])];
    return { cells, cls, num: true, ramp: b.length ? b.map(f) : null, same: b.length ? '' : said(l, one), at: q => v[q] === v[q] ? said(l, v[q]) + (more ? more(q) : l.err ? ` (${l.err})` : '') : gone[0] };
  }
  function classes(names, code, gone = NONE) { const keys = Object.keys(names).map(Number), pos = new Map(keys.map((k, i) => [k, i + 1])), cells = new Uint8Array(G * G); for (let q = 0; q < G * G; q++) cells[q] = pos.get(code[q]) || 0; const cls = [gone, ...keys.map(k => names[k])]; return { cells, cls, at: q => cls[cells[q]][0] }; }
  // The EMIT map: 30 m squares in UTM zone 16 north, from course-dev/map-layers/scripts/emit_county.py. The nearest square is found on the phone, so no place is sent anywhere.
  function utm16(lat, lon) {
    const a = 6378137, f = 1 / 298.257223563, e = f * (2 - f), p = e / (1 - e), t = lat * Math.PI / 180, s = Math.sin(t), c = Math.cos(t), N = a / Math.sqrt(1 - e * s * s), T = (s / c) ** 2, C = p * c * c, A = c * (lon + 87) * Math.PI / 180;
    const M = a * ((1 - e / 4 - 3 * e * e / 64 - 5 * e ** 3 / 256) * t - (3 * e / 8 + 3 * e * e / 32 + 45 * e ** 3 / 1024) * Math.sin(2 * t) + (15 * e * e / 256 + 45 * e ** 3 / 1024) * Math.sin(4 * t) - 35 * e ** 3 / 3072 * Math.sin(6 * t));
    return [500000 + .9996 * N * (A + (1 - T + C) * A ** 3 / 6 + (5 - 18 * T + T * T + 72 * C - 58 * p) * A ** 5 / 120), .9996 * (M + N * (s / c) * (A * A / 2 + (5 - T + 9 * C + 4 * C * C) * A ** 4 / 24 + (61 - 58 * T + T * T + 600 * C - 330 * p) * A ** 6 / 720))];
  }
  async function emitMap() {
    let F; try { F = await app.more('mods/layers/emit.json'); } catch (e) { throw missing('This map did not load. Check your signal and try again.'); }
    if (!F.v) { const t = atob(F.d), v = new Uint8Array(F.w * F.h); let o = 0; for (let i = 0; i < t.length; i++) { const b = t.charCodeAt(i); let n = b >> 3; if (n === 31) { n = t.charCodeAt(i + 1) | t.charCodeAt(i + 2) << 8 | t.charCodeAt(i + 3) << 16; i += 3; } if (b & 7) v.fill(b & 7, o, o + n); o += n; } F.v = v; } return F;
  }
  const emitAt = (F, e, n) => { const i = Math.floor((e - F.x0) / F.c), j = Math.floor((n - F.y0) / F.c); return i < 0 || j < 0 || i >= F.w || j >= F.h ? 0 : F.v[j * F.w + i]; };
  function emitNear(F) {                    // metres and direction from the student to the nearest farmland the satellite read
    const S = app.S, [e, n] = utm16(S.lat + app.eye.y / app.mPerLat, S.lon + app.eye.x / app.mPerLon(S.lat)), a = (e - F.x0) / F.c - .5, b = (n - F.y0) / F.c - .5; let d = Infinity, x = 0, y = 0;
    for (let j = 0; j < F.h; j++) { const v = (j - b) * (j - b); if (v >= d) continue; for (let i = 0; i < F.w; i++) if (F.v[j * F.w + i]) { const q = (i - a) * (i - a) + v; if (q < d) { d = q; x = i - a; y = j - b; } } }
    return d < Infinity ? [Math.sqrt(d) * F.c, ['north', 'northeast', 'east', 'southeast', 'south', 'southwest', 'west', 'northwest'][(Math.round(Math.atan2(x, y) / (Math.PI / 4)) + 8) % 8]] : null;
  }
  const range = (l, lo, hi) => lo === lo && hi === hi ? ` (${lo.toFixed(l.dp || 0)} to ${hi.toFixed(l.dp || 0)})` : '', missing = t => { const e = new Error(t); e.plain = true; return e; };

  // A smoothed map must not invent a value where the publisher gives none. val: the publisher's cells, cellOf: which cell a spot falls in.
  const onlyIn = (v, val, cellOf) => { const o = Float32Array.from(v); for (let i = 0; i < o.length; i++) { const x = val[cellOf(i)]; if (x !== x || x === undefined) o[i] = NaN; } return o; };
  async function build(l, d) {
    const S = app.S, q = site();
    if (l.ty === 'emit') {                  // satellite mineral labels on farmland; listed at every place, because students ask for it
      const F = await emitMap(), k = emitNear(F), c = new Uint8Array(G * G), P = [[-1197.5, -1197.5], [1197.5, -1197.5], [-1197.5, 1197.5], [1197.5, 1197.5]].map(([x, y]) => utm16(S.lat + y / app.mPerLat, S.lon + x / app.mPerLon(S.lat)));
      if (!k || k[0] > 60000) throw missing('This map covers farmland around Memphis only.');
      let any = false; for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) { const u = i / (G - 1), v = j / (G - 1), at = n => (P[0][n] * (1 - u) + P[1][n] * u) * (1 - v) + (P[2][n] * (1 - u) + P[3][n] * u) * v, m = emitAt(F, at(0), at(1)); if (m) { c[j * G + i] = m; any = true; } }
      const tell = q => `${q[0] < 950 ? Math.max(1, Math.round(q[0] / 50)) * 50 + ' m' : (q[0] / 1000).toFixed(1) + ' km'} ${q[1]}`; if (!any) throw missing(`No open farmland here. The nearest is ${tell(k)}.`);
      const o = classes(l.c, c, l.gone); let was = '', said = ''; o.more = i => { if (c[i] > 0) return ''; const id = Math.round(app.eye.x / 10) + ',' + Math.round(app.eye.y / 10); if (id !== was) { was = id; const k = emitNear(F); said = k ? `The nearest farmland is ${tell(k)} of you.` : ''; } return said; }; return o;
    }
    if (l.ty === 'since') {                 // land change since the maps behind the soil survey
      await fitter(); const B = S.since || await self.soilLand.changeBlock(S.lat, S.lon, app.HALF, app.STEP); if (!B || B.none) throw missing('No older map is stored for this place. It covers the Memphis area.'); const p = i => self.soilLand.changeIn(B, (i % G) * 5 - 1197.5, Math.floor(i / G) * 5 - 1197.5), c = new Uint8Array(G * G); for (let i = 0; i < G * G; i++) { const q = p(i); c[i] = q ? q.c : 255; }
      const o = classes({ 1: ['Higher now', '#3a8c5a'], 2: ['Lower now', '#b04a8c'], 3: ['Water now', '#a0d6e8'], 0: ['No change shown', '#efe9df'] }, c), base = o.at; o.at = i => { const q = p(i); return q && (q.c === 1 || q.c === 2) ? `${Math.abs(q.m).toFixed(1)} m ${q.c === 1 ? 'higher' : 'lower'} now` : base(i); };
      o.more = i => { const q = p(i); return q && q.c === 0 ? `A change under ${q.lim.toFixed(1)} m could be hidden.` : ''; }; return o;
    }
    if (l.ty === 'steps') {                 // one place at several times: each stored byte holds the class at all three times
      const at = i => [S.lat + (Math.floor(i / G) * 5 - 1197.5) / app.mPerLat, S.lon + ((i % G) * 5 - 1197.5) / app.mPerLon(S.lat)], T = new Map(), names = [], c = new Uint8Array(G * G), all3 = new Uint8Array(G * G), name = (a, o) => Math.floor(a / .05 + 1e-9) + '_' + Math.floor(o / .05 + 1e-9);
      for (const i of [0, G - 1, G * (G - 1), G * G - 1]) { const k = name(...at(i)); if (l.tiles.includes(k) && !names.includes(k)) names.push(k); }
      if (!names.length) throw missing('No open ground is mapped near here.');
      await Promise.all(names.map(async k => { let F; try { F = await app.more(`mods/layers/${l.id}/${k}.json`); } catch (e) { throw missing('This map did not load. Check your signal and try again.'); } T.set(k, { ...F, s: atob(F.d) }); }));
      for (let i = 0; i < G * G; i++) { const [a, o] = at(i); for (const F of T.values()) { const y = Math.floor((a - F.lat) / F.dy), x = Math.floor((o - F.lon) / F.dx); if (y >= 0 && x >= 0 && y < F.h && x < F.w) { const v = F.s.charCodeAt(y * F.w + x); if (v) { all3[i] = v; c[i] = 1 + Math.floor((v - 1) / Math.pow(6, d)) % 6; } break; } } }
      const o = classes(l.c, c, l.gone); o.ramp = ['Driest', '', '', '', 'Wettest']; o.more = i => { const v = all3[i] - 1; const w = ['driest', 'dry', 'a little dry', 'a little wet', 'wet', 'wettest']; return v < 0 ? '' : l.said.map((t, k) => t[0].toUpperCase() + t.slice(1) + ': ' + w[Math.floor(v / Math.pow(6, k)) % 6]).join('. ') + '.'; }; return o;
    }
    const tn = q ? '' : town(), own = tn && l.towns && l.towns.includes(tn); if (own && l.ty === 'solus') return townSoil(tn, l, d);
    if (l.ty === 'solus') {
      let r = null; try { await fitter(); r = await self.soilLayer(l.id, l.id === 'resdept' ? 0 : DEPTHS[d][0], S.z, app.N, app.STEP, S.lat, S.lon); } catch (e) { if (!l.sv) throw e; }
      if (r) { const C = r.coarse, cellOf = i => { const [a, b] = C.at((i % G) * 5 - 1197.5, Math.floor(i / G) * 5 - 1197.5); return Math.round(b) * C.w + Math.round(a); }; const v = onlyIn(r.v, C.val, cellOf), fill = new Uint8Array(G * G); let any = false, sv = null, gap = false;
        for (let i = 0; i < v.length; i++) if (v[i] !== v[i] && S.id[i]) { gap = true; break; }      // the 100 m map is blank beside open water, where the soil survey may still have a soil
        if (gap && l.sv) { try { await survey(); sv = S.mus.map(m => surveyAt(m, l.sv, DEPTHS[d][2])); for (let i = 0; i < v.length; i++) if (v[i] !== v[i] && S.id[i]) { const a = sv[S.polys[S.id[i] - 1][0]]; if (a && a[0] === a[0]) { v[i] = a[0]; fill[i] = 1; any = true; } } } catch (e) { app.note('ERROR survey values for ' + l.id + ': ' + e.message); } }
        const o = numeric(l, v, i => { if (!fill[i]) return range(l, C.lo[cellOf(i)], C.hi[cellOf(i)]); const a = sv[S.polys[S.id[i] - 1][0]]; return range(l, a[1], a[2]) + ', soil survey value,'; });
        const twin = { cec7: ['ecec', 'Effective CEC'], ecec: ['cec7', 'CEC at pH 7'] }[l.sv];      // the survey gives each soil only one of the two: name the one it has
        if (sv && twin) { const other = S.mus.map(m => surveyAt(m, twin[0], DEPTHS[d][2])), was = o.at; o.at = i => { const p = S.id[i], r = p && v[i] !== v[i] && other[S.polys[p - 1][0]]; if (!r || r[0] !== r[0]) return was(i); any = o.filled = true; return `${twin[1]}: ${r[0].toFixed(1)} meq/100 g${range(l, r[1], r[2])}, soil survey value,`; }; }
        o.filled = any; return o; }
      if (!l.sv) throw missing('This map is stored for the Memphis area only.'); l = { ...l, ty: 'surv', id: l.sv, swap: 1 };
    }
    if (l.ty === 'surv') { await survey(); const cm = DEPTHS[d][2], at = S.mus.map(m => surveyAt(m, l.id, cm)), o = numeric(l, perUnit(m => { const r = surveyAt(m, l.id, cm); return r ? r[0] : NaN; }), i => { const r = at[S.polys[S.id[i] - 1][0]]; return r ? range(l, r[1], r[2]) : ''; }); o.swap = l.swap; if (l.id === 'cec7') { const was = o.at, eff = S.mus.map(m => surveyAt(m, 'ecec', cm)); o.at = i => { const p = S.id[i], k = p && S.polys[p - 1][0], r = p && eff[k]; return r && r[0] === r[0] && !(at[k] && at[k][0] === at[k][0]) ? `Effective CEC ${r[0].toFixed(1)} meq/100 g${range(l, r[1], r[2])}` : was(i); }; } return o; }
    if (l.ty === 'sunit' && tn && (l.id === 'soc0_100' || l.id === 'nccpi')) { await survey(); const T = await app.more('mods/layers/units.json'), k = ['soc0_100', 'nccpi'].indexOf(l.id); return numeric(l, perUnit(m => { const a = T[m.area + '|' + m.sym]; return a && a[k] !== null ? a[k] : NaN; })); }
    if (l.ty === 'sunit') { await survey(); return numeric(l, perUnit(m => { const o = soilOf(m); return o ? num(o.u[l.id]) : NaN; })); }
    if (l.ty === 'sclass') {
      await survey(); const val = m => { const o = soilOf(m); return o && (l.id in o.u ? o.u[l.id] : o.c && o.c[l.id]) || ''; }, ORD = ['None', 'Negligible', 'Very rare', 'Rare', 'Very low', 'Low', 'Occasional', 'Moderate', 'Medium', 'Frequent', 'High', 'Very high', 'Very frequent'], names = [...new Set(S.mus.map(val).filter(Boolean))].sort((a, b) => ORD.indexOf(a) - ORD.indexOf(b) || a.localeCompare(b)), tax = l.id === 'taxsubgrp';
      const N = Object.fromEntries(names.map((t, i) => [i + 1, [(l.pre || '') + t, tax ? `hsl(${Math.round(i * 137.5) % 360},48%,${46 + (i % 3) * 11}%)` : col(names.length < 2 ? .4 : i / (names.length - 1))]])); if (!names.length) throw missing('The survey gives no value for the soils here.'); return classes(N, perUnit(m => names.indexOf(val(m)) + 1), BLANK);
    }
    if (l.ty === 'nit') {                   // soil nitrogen: 250 m cells, spread smoothly by the topo work
      const L = q && (await app.more(`land/more/${q[0] === 'big-river-crossing' ? 'bigriver' : q[0].replace('-', '')}.json`)).soilgrids_nitrogen_g_kg; if (!L) throw missing('This map is stored for the five teaching sites only.'); await fitter();
      const [dx, dy] = shift(q), a = L.at, at = (x, y) => [a[0] + a[1] * (x + dx) + a[2] * (y + dy), a[3] + a[4] * (x + dx) + a[5] * (y + dy)], k = NDEP[d], f = t => Float32Array.from(L[t][k], v => v === null ? NaN : v), lo = f('lo'), hi = f('hi'), val = f('val'), r = await self.soilLand.fitOff('fitGrid', { z: S.z, n: app.N, step: app.STEP, land: false, coarse: { w: L.w, h: L.h, val, lo, hi, at } }), cellOf = i => { const [u, v] = at((i % G) * 5 - 1197.5, Math.floor(i / G) * 5 - 1197.5); return Math.round(v) * L.w + Math.round(u); };
      return numeric(l, onlyIn(r.v, val, cellOf), i => range(l, lo[cellOf(i)], hi[cellOf(i)]));
    }
    if (!q && !own) throw missing('This map is not stored for this place.');
    const [dx, dy] = q ? shift(q) : [0, 0]; let F; if (!q) F = await townCut(tn, l.id); else try { F = await app.more(`mods/layers/${q[0]}/${l.id}.json`); } catch (e) { throw missing(/40[34]/.test(e.message) ? 'This map does not cover this site.' : 'This map did not load. Check your signal and try again.'); }
    if (l.ty === 'class') {
      const raw = unpack(F.b[0]).map(v => v === v ? F.codes[v] : -1), n = F.n, c = 2 * F.r / n; let code = null, fitted = false;
      if (!l.raw) try { await fitter(); const coarse = { w: n, h: n, code: raw, at: (x, y) => [(x + dx + F.r) / c - .5, (y + dy + F.r) / c - .5] };
        if (l.soil) { code = self.classOnSoils(coarse, (S.fit && S.fit.usda || S).id, S.id, G, app.STEP).code; fitted = 'soil'; } else { code = (await self.soilLand.fitOff('fitClass', { z: S.z, n: app.N, step: app.STEP, cell: l.cell, coarse })).code; fitted = 'smooth'; } } catch (e) { app.note('ERROR fitting ' + l.id + ': ' + e.message); }
      const o = classes(F.c ? { ...l.c, ...F.c } : l.c, code || spread(raw, n, F.r, dx, dy)); o.fitted = fitted;
      if (F.x) {                            // the parent material maps also say how sure they are
        const X = {}; for (const k in F.x) { const u = unpack(F.x[k].b); X[k] = i => { const p = Math.floor(((i % G) * 5 - 1197.5 + dx + F.r) / c), j = Math.floor((Math.floor(i / G) * 5 - 1197.5 + dy + F.r) / c); return p < 0 || j < 0 || p >= n || j >= n ? 0 : F.x[k].codes[u[j * n + p]] || 0; }; }
        const base = o.at; if (X.sure) o.at = i => { const t = base(i), s = X.sure(i); return s ? t + ', ' + SURE[s] : t; }; else o.more = i => { const y = X.why(i), z = X.other(i); return (WHY[y] ? WHY[y] + '.' : '') + (OTHER[z] && y !== 15 && y !== 16 ? ` Could be ${OTHER[z]}.` : ''); };
      }
      return o;
    }
    if (F.err) l = { ...l, err: F.err }; const B = F.b.map(b => spread(unpack(b), F.n, F.r, dx, dy)); let v = B[0];
    if (l.rel) { v = v.map((b, i) => b === b ? app.elev((i % G) * 5 - 1197.5, Math.floor(i / G) * 5 - 1197.5) - b : NaN); return numeric(l, v.map(x => x > 0 ? x : NaN)); }
    return numeric(l, v, l.rng ? i => B[1][i] === B[2][i] ? '' : range(l, B[1][i], B[2][i]) : l.sd && B[1] ? i => B[1][i] === B[1][i] ? ` ± ${B[1][i].toFixed(l.dp || 0)}` : '' : null);
  }

  // ---- the page ----
  const cellAt = (x, y) => { const i = Math.floor((x + 1200) / 5), j = Math.floor((y + 1200) / 5); return i < 0 || j < 0 || i >= G || j >= G ? -1 : j * G + i; };
  const nth = l => l.ty === 'steps' ? stp : dep, deep = l => l.ty === 'surv' || l.ty === 'nit' || l.ty === 'solus' && l.id !== 'resdept';
  const chip = (c, t) => `<span class="chip"${t.length > 20 ? ' style="grid-column:1/3"' : ''}><i style="background:${c}"></i>${esc(t)}</span>`, rows = q => `<div class="kr">${q.join('')}</div>`;
  // Soils by name, one swatch for the gentlest and one for the steepest part. The survey codes stand behind the i.
  function soilNames() {
    const near = new Set(), by = new Map(), steep = m => +(/(\d+) percent/.exec(m.name) || [0, 0])[1] + (m.ero || 0) / 10; for (let y = -500; y <= 500; y += 20) for (let x = -500; x <= 500; x += 20) { const m = app.muAt(app.eye.x + x, app.eye.y + y); if (m) near.add(m); }
    near.forEach(m => { const t = m.short.replace(/ (silt loam|silty clay loam|silty clay|clay|loam|very fine sandy loam|fine sand|soils?|complex)s?$/i, ''); by.set(t, [...(by.get(t) || []), m]); }); return [...by].sort((a, b) => a[0].localeCompare(b[0])).map(([t, ms]) => [t, ms.sort((a, b) => steep(a) - steep(b))]);
  }
  function soilKey() {
    const q = soilNames(), sw = m => `<canvas width="44" height="32" data-i="${app.S.mus.indexOf(m)}"></canvas>`, many = q.some(([, m]) => m.length > 1);
    return rows(q.map(([t, m]) => `<span class="chip">${sw(m[0])}${m.length > 1 ? sw(m[m.length - 1]) : ''}${esc(t)}</span>`)) + (many ? '<p class="note">Darker is steeper. Stripes mean eroded.</p>' : '');
  }
  function key(l) {
    if (l.id === 'comp') return soilKey(); if (l.ty === 'app') return app.keyFor(l.id); if (!made || made.l !== l) return ''; const o = made.o, near = new Map(); for (let y = -500; y <= 500; y += 10) for (let x = -500; x <= 500; x += 10) { const q = cellAt(app.eye.x + x, app.eye.y + y); if (q >= 0) near.set(o.cells[q], (near.get(o.cells[q]) || 0) + 1); }
    const gap = near.has(0) ? rows([chip(o.cls[0][1], o.cls[0][0])]) : '';
    if (o.ramp) { const n = o.cls.length - 1; return `<div class="ramp" style="display:flex;background:none;overflow:hidden">${o.cls.slice(1).map(c => `<i style="flex:1;background:${c[1]}"></i>`).join('')}</div><div class="rl" style="padding:0 ${50 / n}%">${o.ramp.map(t => `<span style="flex:1;text-align:center">${t}</span>`).join('')}</div>${gap}`; }
    if (o.same) return near.has(0) ? rows([chip(o.cls[1][1], o.same), chip(o.cls[0][1], o.cls[0][0])]) : `<p class="note">Every place here has about the same value: ${o.same}.</p>`;
    const by = new Map(); near.forEach((n, k) => { const c = o.cls[k]; by.set(c[0], [c, (by.get(c[0]) || [0, 0])[1] + n]); }); const all = [...by.values()].sort((a, b) => b[1] - a[1]), keep = []; let room = 16; for (const [c] of all) { room -= c[0].length > 20 ? 2 : 1; if (room < 0) break; keep.push(chip(c[1], c[0])); }
    return rows(keep) + (keep.length < all.length ? '<p class="note">Aim the circle at any other color to read its name.</p>' : '');
  }
  function builtIn(l, at) {                 // what a layer of the app says about one spot
    if (l.id === 'topo') return `${app.elev(at.x, at.y).toFixed(1)} m above sea level`; if (l.id in app.LAND) return app.landAt(at.x, at.y)[0]; const m = app.muAt(at.x, at.y); if (!m) return 'No data here';
    if (l.id in app.PROPS) { const v = app.PROPS[l.id][1](m.comps[0]); return v == null ? 'None mapped' : app.PROPS[l.id][2](v); } return l.id === 'pm' ? m.pmc : l.id === 'dr' ? m.dr : l.id === 'wind' ? app.windOf(m) : m.short;
  }
  function underText() {
    const l = cur, p = app.aimed, at = p || app.eye; if (!l || l.ty !== 'app' && !(made && made.l === l)) return ''; const q = cellAt(at.x, at.y);
    return `<b>${esc(q < 0 ? 'No data here' : l.ty === 'app' ? builtIn(l, at) : made.o.at(q))}</b> ${p ? 'under the circle' : 'where you stand'}${l.ty !== 'app' && made.o.more && q >= 0 && made.o.more(q) ? '. ' + esc(made.o.more(q)) : ''}`;
  }
  const local = l => { const S = app.S, t = town(), far = S.lat < 34.8 || S.lat > 35.5 || S.lon < -90.4 || S.lon > -89.5; return (far ? l.src.replace(/ ?The lines come from the printed surveys:[^.]*\./, '') : l.src) + (t && l.say && l.say[t] ? ' ' + l.say[t] : ''); };
  function about(l) {
    if (l.id === 'comp') return `<p>${l.tip}</p><p>From the USDA soil survey. Codes on its maps: ${soilNames().map(([t, m]) => `${esc(t)} ${[...new Set(m.map(q => esc(q.sym)))].join(', ')}`).join('; ')}.</p>`;
    if (l.ty === 'app') return `${l.tip ? `<p>${l.tip}</p>` : ''}<p>Worked out by the app from the soil survey and the land surface. Open Mapped soil for the sources.</p>${l.id === 'pm' ? '<p>Around Memphis the survey has no map unit for Upland Complex gravel, older loess, lake sediment, braided-stream sand or colluvium, so this map cannot show them there.</p>' : ''}`; const o = made && made.l === l ? made.o : {};
    const kept = (l.ty === 'num' && l.id !== 'since') || l.ty === 'steps' || l.ty === 'emit' || l.raw && l.ty === 'class', part = ['flood', 'wetlands', 'geology', 'terrace', 'landforms'].includes(l.id) ? 'lines' : 'cells';
    return `<p>${l.kind}.</p>${kept ? `<p>The colors lie on the real shape of the land. The map’s own ${part} were not moved to fit it, because that would invent detail its makers did not map.</p>` : ''}<p>${local(l)}</p>${o.filled ? '<p>USDA’s 100 m map is blank beside open water. There the app shows the soil survey value, and says so.</p>' : ''}${o.swap ? '<p>Outside the Memphis area the app shows the soil survey value instead.</p>' : ''}${o.fitted === 'soil' ? '<p>The lines follow the soil lines, because this map was made from the soil survey.</p>' : o.fitted ? '<p>The stair steps between map cells were smoothed, by at most one cell. The lines were not moved to fit the land, because tests showed no gain.</p>' : ''}`;
  }
  const here = () => { const q = site(), t = town(), S = app.S, box = S.lat > 34.87 && S.lat < 35.44 && S.lon > -90.34 && S.lon < -89.59; return LIST.filter(l => (only ? only.includes(l.th) : all || l.use) && (!l.at && !l.towns || (q ? !l.at || l.at.includes(q[0]) : l.towns && l.towns.includes(t) || !l.at && box)) && (!l.areas || l.areas.some(({ box: b }) => S.lat > b[0] && S.lon > b[1] && S.lat < b[2] && S.lon < b[3])) && (l.ty !== 'solus' || l.sv || box || l.towns && l.towns.includes(t)) && (l.ty !== 'since' || box) && (l.ty !== 'emit' || Math.hypot((S.lat - 35.1) * 111, (S.lon + 89.95) * 91) < 100)); };      // only the maps that cover this place
  // Two lists side by side, or one above the other where a full name would be cut short.
  const ink = document.createElement('canvas').getContext('2d'), wide = t => { ink.font = '600 15px Inter, system-ui, sans-serif'; return Math.ceil(ink.measureText(t).width) + 42; };
  function page() {
    if (!cur.use && !only) all = true; const l = cur, maps = here(), th = [...new Set(maps.map(q => q.th))], busy = l.ty !== 'app' && !(made && made.l === l), o = made && made.l === l ? made.o : {}, st = 'font:600 15px inherit;color:#f5f5f5;background:#25282d;border:1px solid var(--line);border-radius:12px;padding:8px 6px;min-height:44px;width:100%;min-width:0;text-overflow:ellipsis';
    const sel = (id, lab, opts, more = '') => `<select id="${id}" aria-label="${lab}" style="${st}${more}">${opts}</select>`, k = busy ? '' : key(l), left = Math.max(150, wide(l.th)), side = left + 8 + wide(l.n) <= Math.min(app.W, 520) - 44;
    app.sheetUp('layers', { need: app.H * .82, t: title || 'All maps', s: l.ty === 'app' ? '' : o.swap ? 'Mapped, USDA soil survey' : l.kind, me: page, back: () => (app.home.maps || app.home.soil)(), info: about(l),
      body: `<div style="display:grid;grid-template-columns:${side ? left + 'px minmax(0,1fr)' : 'minmax(0,1fr)'};gap:8px;margin:4px 0 8px">${sel('lyT', 'Theme', th.map(t => `<option value="${t}"${t === l.th ? ' selected' : ''}>${t}${t === 'Texture' && t !== l.th ? ' (clay, silt, sand)' : ''}</option>`).join('') + (only ? '' : `<option value="*">${all ? 'Class maps only' : 'More maps…'}</option>`))}${sel('lyL', 'Map', maps.filter(q => q.th === l.th).map(q => `<option value="${q.id}"${q === l ? ' selected' : ''}>${q.n}</option>`).join('') + (all || only ? '' : '<option value="*">More maps…</option>'))}</div>`
        + `<div style="display:flex;align-items:center;gap:8px;min-height:30px"><p class="aim" id="lyV" style="flex:1;min-width:0;margin:0!important;white-space:normal">${busy ? shown || 'Loading the map…' : underText()}</p>${deep(l) ? sel('lyD', 'Depth', DEPTHS.map((d, i) => `<option value="${i}"${i === dep ? ' selected' : ''}>${d[1]}</option>`).join(''), ';width:104px;flex:none') : l.ty === 'steps' ? sel('lyS', 'Time', l.steps.map((t, i) => `<option value="${i}"${i === stp ? ' selected' : ''}>${t}</option>`).join(''), ';width:150px;flex:none') : l.id === 'sunground' && app.has?.('sunlight') ? '<button class="lnk2" id="lyM">By month</button>' : ''}</div>`
        + k + (l.id === 'topo' ? `<button class="tog" id="lyC">Contour lines every ${app.opt.ci} m. Tap to change.</button>` : `<label class="slide one" style="padding-bottom:8px"><span>See-through</span><input id="lyO" type="range" min="0" max="80" value="${app.opt.trans}"></label>`),
      on: el => {
        const g = i => el.querySelector('#' + i), redo = () => l.ty === 'app' ? app.paintLayer(l.id) : tone && app.tint(tone); el.querySelectorAll('canvas[data-i]').forEach(app.swatch); el.querySelectorAll('.chip').forEach(c => { if (c.scrollWidth > c.clientWidth + 1) c.style.gridColumn = '1/3'; });
        const swap = () => { all = !all; app.note(all ? 'more maps' : 'class maps'); if (all) app.say('Both lists now show every map.', 3500); if (!all && !l.use) pick(here().find(q => q.th === l.th) || here()[0]); else page(); };
        g('lyT').onchange = e => e.target.value === '*' ? swap() : pick(here().find(q => q.th === e.target.value)); g('lyL').onchange = e => e.target.value === '*' ? swap() : pick(by(e.target.value)); if (g('lyD')) g('lyD').onchange = e => { dep = +e.target.value; pick(l); }; if (g('lyM')) g('lyM').onclick = () => app.tool('sunlight', 'sun'); if (g('lyS')) g('lyS').onchange = e => { stp = +e.target.value; pick(l); };
        if (g('lyO')) g('lyO').oninput = e => { app.opt.trans = +e.target.value; if (!slow) slow = setTimeout(() => { slow = 0; redo(); }, 160); };
        if (g('lyC')) g('lyC').onclick = () => { app.opt.ci = { .25: .5, .5: 1, 1: 2, 2: .25 }[app.opt.ci] || .5; redo(); page(); };
      } });
  }
  async function pick(l, quiet) {      // quiet: color the land again without opening the page
    const S = app.S, my = ++job; cur = l; made = null; shown = ''; app.note('layer ' + l.id + (deep(l) ? ' ' + DEPTHS[dep][1] : '')); quiet = quiet && app.open !== 'layers'; if (l.ty === 'app') { tone = null; app.paintLayer(l.id); return page(); } if (!quiet) page(); await new Promise(k => setTimeout(k, 30));
    try { const o = await build(l, nth(l)); await new Promise(k => requestAnimationFrame(() => setTimeout(k))); if (my !== job) return;      // each heavy step gets its own turn, so buttons answer in between
      if (app.S !== S) { later = l; return; } put(l, o, S); } catch (e) { if (my !== job) return; shown = e.plain ? e.message : 'The map did not load. Try again.'; if (!e.plain) app.note('ERROR layer ' + l.id + ': ' + e.message); tone = null; app.tint(null); }
    if (app.open === 'layers') page();
  }
  function put(l, o, S) {
    made = { l, o, S, id: S.id }; const P = G * 2, cv = document.createElement('canvas'), one = document.createElement('canvas'); one.width = one.height = G; cv.width = cv.height = P; const g = one.getContext('2d'), im = g.createImageData(G, G);
    const rgb = o.cls.map(c => { g.fillStyle = c[1]; g.fillRect(0, 0, 1, 1); return g.getImageData(0, 0, 1, 1).data; }); for (let q = 0; q < G * G; q++) im.data.set(rgb[o.cells[q]], ((G - 1 - Math.floor(q / G)) * G + q % G) * 4); g.putImageData(im, 0, 0);
    const c = cv.getContext('2d'); c.imageSmoothingEnabled = false; c.drawImage(one, 0, 0, P, P); c.drawImage(one, 1, -1, P, P);      // the app lays the picture half a cell to the south-west, so it is moved back here
    tone = { id: l.id + ',' + nth(l), name: l.n, pic: cv, key: o.cls.slice(1), at: (x, y) => { const q = cellAt(x, y); return q < 0 ? 'No data here' : o.at(q); }, tag: (x, y) => { const q = cellAt(x, y); if (q < 0) return 'No data here'; if (!(o.num && o.cells[q])) return o.at(q); const t = `${l.tg || l.n} ${o.at(q)}`; return t.length > 24 ? t.replace(/ (\(|±).*/, '') : t; } }; const me = tone; setTimeout(() => tone === me && app.tint(me), 30);
  }
  const ours = () => !!tone && app.opt.by === 'tint' && !!app.LAND.tint && app.LAND.tint[1] === tone.key;
  return {
    async open(id, themes, name) {      // themes: the menu topic's own maps; without them every map is listed
      only = themes || null; title = name || '';
      if (!LIST) LIST = await app.more('mods/layers.json'); const k = app.opt.by, fits = q => q && (!only || only.includes(q.th)), on = ours() ? made && made.l : by(k), l = fits(on) && app.opt.fill ? on : id && here().find(q => q.id === id) || (only ? here()[0] : id && by(id) || on || LIST[0]); if (!l) return app.say('No such map here.', 4000);
      if (l.ty === 'app' ? k === l.id && app.opt.fill : ours() && made && made.l === l && made.S === app.S) { cur = l; return page(); } return pick(l);
    },
    async again(id, d) { if (!LIST) LIST = await app.more('mods/layers.json'); const l = by(id); if (l && l.ty !== 'app') { if (l.ty === 'steps') stp = +d || 0; else dep = +d || 0; await pick(l, true); } },      // the map chosen on the last visit
    draw() {
      if (later && app.S.ready) { const l = later; later = null; pick(l, true); }
      if (made && made.S === app.S && made.id !== app.S.id) { made.id = app.S.id; if (['surv', 'sunit', 'sclass'].includes(made.l.ty) || made.o.swap || made.l.soil) later = made.l; }      // the soil lines were just fitted to the land
      if (made && made.S !== app.S) { const l = made.l, on = ours(); made = null; if (on) app.tint(null); if (on || app.open === 'layers') later = l; }      // a new place: the old colors go at once, the new ones follow
      if (app.open !== 'layers' || !cur || performance.now() - tick < 150) return; tick = performance.now(); const e = document.getElementById('lyV'), t = underText(); if (e && t && e.dataset.t !== t) { e.innerHTML = t; e.dataset.t = t; }
    },
    test: { build, unpack, list: () => LIST }
  };
};
