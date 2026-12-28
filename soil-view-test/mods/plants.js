/* Terrafirmalog: what the plants here do to the soil. Rooting depth, the water roots can reach, water use by month, days until
   plants run short, root fungi and likely digging animals.
   Plant cover comes from USGS and LANDFIRE maps for 2025, corrected with lidar trees and the soil survey. Plants that the student
   names with the camera change the maps around them. They stay on this phone.
   Values and sources: mods/plants.json. Method and tests: soil-ar/plants/README.md. */
(self.soilMods = self.soilMods || {}).plants = app => {
'use strict';
const G = 480, HALF = 1200, KEY = 'plantSeen', NEAR = 15, MON = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'], DAYS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
const SITES = [['campus', 35.1188, -89.941], ['overton', 35.1461, -89.9865], ['shelby-farms', 35.1385, -89.8385], ['zodiac', 35.0012, -89.9635], ['big-river-crossing', 35.135, -90.0835]];
const WATER = 1, BUILT = 2, LAWN = 3, UPLAND = 7, BOTTOM = 10, TOWN = 13, WOODS = new Set([7, 8, 9, 10]);
// ---------- where we are: rain, root depths, plants and animals of this place ----------
const AT = { S: null, base: null, st: null, east: '', far: '', live: '', cty: '', bits: null, n: 0 }, BEASTS = ['dillo', 'ant', 'cray', 'mole', 'chip', 'hog', 'pig', 'turkey', 'wasp', 'cic'], SRC_OF = { cic: 'cic', cic2: 'cic', dillo: 'dillo', ant: 'ant', cray: 'cray', cray2: 'cray', chip: 'chip', hog: 'hog' };
const isHome = S => { const g = app.region && app.region(); return g ? !!g.home : S.lat > 34.75 && S.lat < 35.75 && S.lon > -90.5 && S.lon < -89.3; };
const away = (a, S) => Math.hypot((a[1] - S.lat) * 111.2, (a[2] - S.lon) * 111.2 * Math.cos(S.lat * Math.PI / 180));
async function settle(S) {      // the numbers that change with the place. Memphis keeps its own
  if (D && AT.S === S) return; const J = AT.base || (AT.base = await app.more('mods/plants.json')), h = app.elev(0, 0), N = { ...J, C: { ...J.C }, src: { ...J.src } }; let st = null, tt = null, far = '', east = '';
  if (!isHome(S)) {
    try { const L = await app.more(`mods/plants/rain/${Math.floor(S.lat / 3)}_${Math.floor(S.lon / 3)}.json`), cost = q => away(q, S) + (h > -100 ? Math.abs(q[3] - h) / 10 : 0), by = L.slice().sort((a, b) => cost(a) - cost(b)); st = by[0]; tt = by.find(q => q[5] !== null); } catch (e) { app.note('plants: no rain table for this place'); }
    if (st) { N.rain = st[4]; N.src.norm = [`Monthly rain at ${st[0]}, 1991 to 2020`, 'NOAA climate normals', J.src.norm[2]]; const wet = st[4].reduce((a, b) => a + b, 0); far = wet < 900 ? 'drier' : tt && tt[5] < 10 ? 'colder' : tt && tt[5] > 21 ? 'warmer' : ''; }
    if (S.lat > 34.5 && S.lat < 37 && S.lon > -85.6 && S.lon < -81.6) { east = h >= 600 ? 'mount' : 'valley'; const Q = J.E[east]; for (const k in Q.C) N.C[k] = { ...N.C[k], ...Q.C[k] }; N.nz = [Q.nz, J.nz[1]]; }
    if (!(S.lat > 33 && S.lat < 37.5 && S.lon > -91.5 && S.lon < -88)) { N.C[8] = { ...N.C[8], n: 'Pines and other evergreens', k: 'Pines, evergreens' }; N.C[9] = { ...N.C[9], n: 'Evergreens and hardwood', k: 'Evergreen, hardwood' }; }
  }
  D = N; AT.S = S; AT.st = st; AT.far = far; AT.east = east; AT.n = Object.keys(J.P).length;
}
async function county() {      // which plants and digging animals have a record in this county
  const c = String((app.region && app.region() || {}).county || ''); if (AT.cty === c) return; AT.cty = c; AT.bits = null; const q = /^(.+), ([A-Za-z ]+)$/.exec(c) || /Smoky Mountains/.test(c) && [c, c, 'Tennessee']; if (!q) return;
  const key = q[1].replace(/\b(County|Parish|Borough|Census Area|City and Borough|Municipality)\b/g, '').toLowerCase().replace('saint ', 'st ').replace('st. ', 'st ').replace(/[^a-z]/g, '');
  try { const F = await app.more(`mods/plants/here/${q[2].replace(/ /g, '-')}.json`); if (AT.cty === c && F[key]) AT.bits = bytes(F[key]); } catch (e) { AT.cty = ''; }
}
const cname = () => AT.cty.split(',')[0], bit = i => !AT.bits || i < 0 || !!(AT.bits[i >> 3] & 1 << (i & 7));      // no list for this county: nothing is claimed
const known = s => bit(AT.base ? Object.keys(AT.base.P).indexOf(s) : -1), beast = b => !b || bit(175 + BEASTS.indexOf(b));
const digs = C => (C.g || []).filter(g => beast(SRC_OF[g[1]]));
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const span = (a, b, f) => f(a) === f(b) ? f(a) : `${f(a)} to ${f(b)}`, one = v => v < .05 ? '0' : v.toFixed(1), whole = v => String(Math.round(v)), five = v => String(5 * Math.round(v / 5));

// ---------- the numbers. No outside names here except D and U, so the tests can run it alone ----------
let D = null, U = null, U0 = null, RAIN = null;      // D: plants.json. U0: sunlight.json, which owns the reference evapotranspiration, the sun and the leaf calendar. U: the same with the values of the nearest town
const nearest = (L, S) => { const w = Math.cos(S.lat * Math.PI / 180); let o = null, d = Infinity; for (const p of L || []) { const q = Math.hypot(p.lat - S.lat, (p.lon - S.lon) * w); if (q < d) { d = q; o = p; } } return o; };
function town(S) { U = { ...U0, ...nearest(U0.places, S) }; const q = nearest(D.places, S); RAIN = AT.st ? AT.st[4] : q ? q.rain : D.rain; return q ? q.n : ''; }
// The soil of one map unit: its largest part that has layers
function soilOf(m) {
  if (!m || !m.comps) return null; if (m.plantSoil !== undefined) return m.plantSoil;
  const c = m.comps.filter(c => c.hz && c.hz.some(h => h[12] > 0)).sort((a, b) => b.pct - a.pct)[0]; if (!c) return m.plantSoil = null;
  const L = c.hz.filter(h => h[12] > 0 && h[2] > h[1]).map(h => ({ a: h[1], b: h[2], w: h[12], dry: dry15(h) })), dr = String(c.dr || '');
  return m.plantSoil = { n: c.n, L, wt: c.wd > 0 || c.wd === 0 ? c.wd : null, stop: c.rd > 0 ? c.rd : null, kind: String(c.rk || '').toLowerCase(), low: lowOf(dr, String(c.geom || ''), String(c.pm || ''), String(c.tax || '')) };
}
// Bottomland: flood plains, wet soils that are not on a mountain, and young stream soils. In valleys and mountains the survey often names only the valley, so the soil's own name decides
const lowOf = (dr, geom, pm, tax) => /flood|bottom|swamp|levee/i.test(geom) || /alluvi/i.test(pm) && /fluv|cumulic|udipsamments|oxyaquic dystr/i.test(tax) || /^(very )?poorly/i.test(dr) && (!/mountain|cove|ridge/i.test(geom) || /alluvi/i.test(pm));
function dry15(h) {      // water still in the soil at 15 bar, as a fraction. Saxton and Rawls 2006, equation 1
  if (!(h[4] >= 0) || !(h[6] >= 0)) return null; const c = h[4] / 100, s = h[6] / 100, o = Math.min(8, Math.max(0, h[8] || 0)), t = -.024 * s + .487 * c + .006 * o + .005 * s * o - .013 * c * o + .068 * s * c + .031; return Math.max(.01, t + .14 * t - .02);
}
// Water between a drained soil and the plant's own limit, in mm. The survey's number stops at 1.5 MPa.
function water(S, cm, mpa) {
  let t = 0, end = 0; for (const q of S.L) { const d = Math.min(cm, q.b) - q.a; if (d <= 0) continue; let w = q.w; if (mpa && q.dry) { const k = Math.log((q.dry + q.w) / q.dry) / Math.log(1500 / 33); w += q.dry * (1 - Math.pow(1.5 / Math.abs(mpa), k)); } t += w * d * 10; end = q.b; }
  return end ? t : NaN;
}
// Rooting depth in cm: [low, high, what stops them]
function roots(z, S) {
  let lo = z[0] * 100, hi = z[1] * 100, why = ''; if (!S) return [lo, hi, '']; if (S.wt !== null && S.wt < lo) { lo = Math.max(15, S.wt); why = 'water table'; }
  if (S.stop && S.stop < hi) { hi = S.stop; lo = Math.min(lo, hi); why = S.kind || 'hard layer'; } return [lo, Math.max(lo, hi), why];
}
// Evapotranspiration in mm a day: [low, middle, high]. r = sunlight on this slope / sunlight on level ground.
// cov = crown cover, 0 to 1: trees slow the wind over lawn and pasture (etMicro in sunlight.json). Shade is not counted. Tree crowns stand in the open wind.
// bottom = river-bottom woods: from the hardwood equation (low) up to a flux tower on a Louisiana floodplain plus its spread (high)
function useOf(kind, m, r, cov = 0) {
  const n = DAYS[m], [a, b, c] = U.et[m], E = n * Math.max(0, a * r + b + c), P = RAIN[m], leaf = [Math.min(U.leafLo[m], U.leafHi[m]), Math.max(U.leafLo[m], U.leafHi[m])];
  const wind = U.etMicro ? U.etMicro[m] : [0, 0], [El, Eh] = wind.map(w => Math.max(0, E + n * cov * w)), eq = (k, l, e = E) => { const q = D.eq[k]; return Math.max(0, q[0] + q[1] * e + q[2] * P + q[3] * l); }, out = (l, v, h) => { const q = [l, v, h].map(x => Math.max(0, x) / n); return [Math.min(q[0], q[1]), q[1], Math.max(q[1], q[2])]; };
  const wood = (k, on) => { const L = D.lai[k], lo = eq(k, L[0] * on[0]), hi = eq(k, L[1] * on[1]), e = D.eq[k][4], v = (lo + hi) / 2, f = (D.fit && D.fit[k]) || [1, 0], w = Math.max(0, f[0] * v + f[1] * n), d = Math.abs(hi - lo) / 2 + e; return [w - d, w, Math.max(w + d, w * (D.gapHigh || 1))]; };      // fit: the equation gives too little water in summer and too much in winter against Duke Forest towers. gapHigh: towers may miss up to 30%
  const grass = (k, mid) => { const L = D.lai[k], K = D.kc[k]; const e = (El + Eh) / 2; return [eq('grass', L[0], El) - D.eq.grass[4], (eq('grass', (L[0] + L[1]) / 2, e) + mid * e) / 2, K[1] * Eh]; };
  const T = { water: () => { const v = D.kc.water * E; return [v, v, v]; }, marsh: () => { const v = D.kc.marsh[m] * E; return [v, v, v]; }, decid: () => wood('decid', leaf), pine: () => wood('pine', [1, 1]), bottom: () => { const d = wood('decid', leaf)[1], t = D.fld.k[m] * E; return [Math.min(d, t), (d + t) / 2, t * (1 + D.fld.s[m])]; }, mixed: () => wood('mixed', [.5 + leaf[0] / 2, .5 + leaf[1] / 2]),
    turf: () => grass('turf', .85), pasture: () => grass('pasture', .85), crop: () => { const k = D.kc.crop[m], v = eq('crop', D.lai.crop[0][m]), e = D.eq.crop[4]; return k ? [v - e, (v + k * E) / 2, Math.max(k * E, v)] : [v - e, v, v + e]; },
    town: () => two('turf', 'decid'), shrub: () => two('pasture', 'decid') }, two = (a, b) => { const x = T[a](), y = T[b](); return [Math.min(x[0], y[0]), (x[1] + y[1]) / 2, Math.max(x[2], y[2])]; };
  return T[kind] ? out(...T[kind]()) : null;
}
// Days without rain until water limits the plant, from a full root zone: [low, middle, high]. FAO-56: the share used first falls as water use rises
function short(p, w, e) { const f = (q, v) => Math.min(.8, Math.max(.1, q + .04 * (5 - v))) , a = f(p[0], e[2]) * w[0] / e[2], b = f(p[1], e[0]) * w[1] / Math.max(.2, e[0]), m = f((p[0] + p[1]) / 2, e[1]) * (w[0] + w[1]) / 2 / Math.max(.2, e[1]); return [a, m, b]; }
function tilt(gx, gy, m) {      // sunlight on the slope / sunlight on level ground, no shade
  const n = Math.sqrt(1 + gx * gx + gy * gy), R = Math.PI / 180; let a = 0, b = 0; for (const [e, z, d, f] of U.sun[m]) { if (e <= 0) continue; const s = Math.sin(e * R), c = Math.cos(e * R); a += f * (1 + 1 / n) / 2; b += f + s * d; const t = (s - c * (Math.sin(z * R) * gx + Math.cos(z * R) * gy)) / n; if (t > 0) a += t * d; } return b ? a / b : 1;
}

// ---------- plant cover on the app's 5 m squares ----------
const bytes = s => { const t = atob(s), u = new Uint8Array(t.length); for (let i = 0; i < u.length; i++) u[i] = t.charCodeAt(i); return u; };
const names = (S, T) => { const s = new Set(), mx = app.mPerLon(S.lat), my = app.mPerLat; for (const a of [-HALF, HALF]) for (const b of [-HALF, HALF]) s.add(Math.floor((S.lat + a / my) / T + 1e-9) + '_' + Math.floor((S.lon + b / mx) / T + 1e-9)); return s; };
async function picture(f) { const im = new Image(); im.src = f; await im.decode(); const c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0); const d = g.getImageData(0, 0, c.width, c.height); c.width = c.height = 0; return d; }
async function coverMap(S) {      // the 2025 land cover
  const t = new Uint8Array(G * G), mx = app.mPerLon(S.lat), my = app.mPerLat;
  for (const k of names(S, .1)) { if (!D.tiles.includes(k)) continue; const F = await app.more(`mods/plants/tiles/${k}.json`); if (!F.u) { const b = bytes(F.d); F.u = new Uint8Array(F.n * F.n); for (let i = 0, o = 0; i < b.length; i += 2) { F.u.fill(b[i], o, o + b[i + 1]); o += b[i + 1]; } }
    for (let j = 0; j < G; j++) { const y = Math.floor((S.lat + (j * 5 - 1197.5) / my - F.lat) * 10 * F.n); if (y < 0 || y >= F.n) continue; for (let i = 0; i < G; i++) { const x = Math.floor((S.lon + (i * 5 - 1197.5) / mx - F.lon) * 10 * F.n); if (x >= 0 && x < F.n) t[j * G + i] = F.u[y * F.n + x]; } } }
  AT.live = ''; let gap = 0; for (const v of t) gap += !v; if (gap < G * G / 200) return t;
  let w = null; try { w = await live(S); AT.live = 'nlcd'; } catch (e) { app.note('plants: the live land cover did not load'); }
  for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) { const c = j * G + i; if (t[c]) continue; if (w) t[c] = w[c]; if (!t[c]) { t[c] = SOME[app.coverAt(i * 5 - 1197.5, j * 5 - 1197.5)] || 0; if (t[c] && !w) AT.live = 'other'; } }
  return t;
}
// No tile for this place: the national land cover, read live from the same map service as the rest of the app. Colors are its legend
const SOME = [0, UPLAND, 4, 6, BUILT, 12, WATER, 11], LEGEND = [[70, 107, 159, 1], [222, 197, 197, 3], [217, 146, 130, 3], [235, 0, 0, 3], [171, 0, 0, 2], [179, 172, 159, 12], [104, 171, 95, 7], [28, 95, 44, 8], [181, 197, 143, 9], [204, 184, 121, 5], [223, 223, 194, 4], [220, 217, 57, 4], [171, 108, 40, 6], [184, 217, 235, 10], [108, 159, 184, 11]];
async function live(S) {
  const k = HALF / app.mPerLon(S.lat), q = HALF / app.mPerLat, a = new AbortController(), z = setTimeout(() => a.abort(), 15000); let d;
  try { const res = await fetch(`https://www.mrlc.gov/geoserver/mrlc_display/NLCD_2021_Land_Cover_L48/wms?SERVICE=WMS&VERSION=1.1.1&REQUEST=GetMap&LAYERS=NLCD_2021_Land_Cover_L48&STYLES=&SRS=EPSG:4326&BBOX=${[S.lon - k, S.lat - q, S.lon + k, S.lat + q].map(v => v.toFixed(6)).join()}&WIDTH=${G}&HEIGHT=${G}&FORMAT=image/png`, { signal: a.signal }); if (!res.ok || !/^image/.test(res.headers.get('content-type') || '')) throw Error('cover'); const u = URL.createObjectURL(await res.blob()); try { d = (await picture(u)).data; } finally { URL.revokeObjectURL(u); } } finally { clearTimeout(z); }
  const o = new Uint8Array(G * G), memo = {}; for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) { const p = 4 * ((G - 1 - j) * G + i); if (d[p + 3] < 128) continue; const id = d[p] << 16 | d[p + 1] << 8 | d[p + 2]; if (memo[id] === undefined) { let b = 600, v = 0; for (const e of LEGEND) { const x = (e[0] - d[p]) ** 2 + (e[1] - d[p + 1]) ** 2 + (e[2] - d[p + 2]) ** 2; if (x < b) { b = x; v = e[3]; } } memo[id] = v; } o[j * G + i] = memo[id]; }
  return o;
}
async function treeMap(S) {      // tree crowns and roofs from lidar: the same files as the sunlight tool
  const N = G * G, o = { cov: new Float32Array(N), roof: new Uint8Array(N), none: new Uint8Array(N).fill(1) }, mx = app.mPerLon(S.lat), my = app.mPerLat, q = SITES.find(q => Math.abs(q[1] - S.lat) * my < 1400 && Math.abs(q[2] - S.lon) * mx < 1400);
  if (q) try {
    const F = await app.more(`mods/sunlight/sites/${q[0]}.json`), b = F.u || (F.u = bytes(F.d)), n = F.n, M = n * n, dx = (S.lon - q[2]) * mx + F.r, dy = (S.lat - q[1]) * my + F.r;
    for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) { const x = Math.floor((i * 5 - 1197.5 + dx) / F.c), y = Math.floor((j * 5 - 1197.5 + dy) / F.c); if (x < 0 || y < 0 || x >= n || y >= n) continue; const p = y * n + x, k = j * G + i, v = b[4 * M + p]; if (v === 254) continue; o.none[k] = 0; if (v === 255) o.roof[k] = 1; else o.cov[k] = v * .05; }
  } catch (e) { app.note('ERROR plants: a tree map did not load'); }
  // Elsewhere: 10 m squares in small pictures. Green is the tree height in m (200 building, 255 no data), the low 4 bits of blue the crown cover. The newest flight comes first.
  for (const Q of U0.flights) for (const k of names(S, .05)) {
    if (!Q.tiles.includes(k)) continue; let F; try { F = await picture(`mods/sunlight/${Q.dir}/${k}.png`); } catch (e) { app.note('ERROR plants: a tree map did not load'); continue; } const [a, b] = k.split('_').map(Number), w = F.width, h = F.height, d = F.data;
    for (let j = 0; j < G; j++) { const y = Math.floor((S.lat + (j * 5 - 1197.5) / my - a * .05) / .05 * h); if (y < 0 || y >= h) continue; for (let i = 0; i < G; i++) { const c = j * G + i; if (!o.none[c]) continue; const x = Math.floor((S.lon + (i * 5 - 1197.5) / mx - b * .05) / .05 * w); if (x < 0 || x >= w) continue; const p = 4 * ((h - 1 - y) * w + x), t = d[p + 1]; if (t === 255) continue; o.none[c] = 0; if (t === 200) o.roof[c] = 1; else if (t >= 5) o.cov[c] = (d[p + 2] & 15) / 15; } }
  }
  return o;
}
function woodsOf(cov, roof) {      // woods: crowns over 80% of a 45 m square, as in the sunlight tool
  const W = G + 1, I = new Float64Array(W * W), w = new Uint8Array(G * G); for (let j = 0; j < G; j++) for (let i = 0, r = 0; i < G; i++) { r += cov[j * G + i]; I[(j + 1) * W + i + 1] = I[j * W + i + 1] + r; }
  for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) { const a = Math.max(0, i - 4), b = Math.min(G, i + 5), c = Math.max(0, j - 4), d = Math.min(G, j + 5); w[j * G + i] = (I[d * W + b] - I[c * W + b] - I[d * W + a] + I[c * W + a]) / ((b - a) * (d - c)) > .8 && !roof[j * G + i] ? 1 : 0; } return w;
}
// The map says what grew in 2025. Lidar moves the edges to the real crowns, and the soil tells upland woods from river bottoms.
function kindOf(t, soil, wood, crown, seen) {
  if (t === WATER) return t; const hard = soil ? (soil.low ? BOTTOM : UPLAND) : 0;
  if (WOODS.has(t)) return t === UPLAND || t === BOTTOM ? hard || t : t; if (wood) return hard || UPLAND; if (crown && t) return TOWN; if (t === TOWN && seen) return LAWN; return t;
}

// ---------- state ----------
let what = 'cover', now = new Date().getMonth(), T0 = null, made = null, tone = null, job = 0, busy = '', tick = 0, card = null;
const seenList = () => { try { const p = JSON.parse(localStorage[KEY] || '[]'); return Array.isArray(p) ? p.filter(p => p && D.P[p.s] && isFinite(p.lat) && isFinite(p.lon)) : []; } catch (e) { return []; } };
const cellAt = (x, y) => { const i = Math.floor((x + HALF) / 5), j = Math.floor((y + HALF) / 5); return i < 0 || j < 0 || i >= G || j >= G ? -1 : j * G + i; }, spot = () => app.aimed || app.eye;
async function ready() {
  const S = app.S; await settle(S); await county(); if (app.S !== S) throw Error('moved'); if (!U0) U0 = await app.more('mods/sunlight.json'); if (T0 && T0.S === S) return T0;
  const [t, r] = await Promise.all([coverMap(S), treeMap(S)]), woods = woodsOf(r.cov, r.roof); if (app.S !== S) throw Error('moved'); const place = town(S);
  const N = G * G, kind = new Uint8Array(N), si = new Uint8Array(N), soils = [null];
  for (let j = 0; j < G; j += 2) for (let i = 0; i < G; i += 2) { const s = soilOf(app.muAt(i * 5 - 1195, j * 5 - 1195)); let k = soils.indexOf(s); if (k < 0) { soils.push(s); k = soils.length - 1; } for (const c of [j * G + i, j * G + i + 1, (j + 1) * G + i, (j + 1) * G + i + 1]) si[c] = k; }
  for (let i = 0; i < N; i++) kind[i] = r.roof[i] ? BUILT : kindOf(t[i], soils[si[i]], woods[i], r.cov[i] >= .5, !r.none[i]);
  return T0 = { S, place, empty: !t.some(v => v), kind, cov: r.cov, si, soils, lidar: r.none.some(v => !v), own: new Uint16Array(N), pts: [], key: null };
}
function named(R) {      // plants the student named: each one speaks for the ground within 15 m, about as far as tree roots were followed
  const S = R.S, L = seenList(), key = L.map(p => p.t + p.s).join(); if (R.key === key) return; R.key = key; R.own.fill(0); const mx = app.mPerLon(S.lat), my = app.mPerLat; R.pts = L.map(p => ({ ...p, x: (p.lon - S.lon) * mx, y: (p.lat - S.lat) * my })).filter(p => Math.abs(p.x) < HALF && Math.abs(p.y) < HALF);
  const d = new Float32Array(G * G).fill(NEAR); R.pts.forEach((p, n) => { const tree = D.P[p.s].t, ci = Math.floor((p.x + HALF) / 5), cj = Math.floor((p.y + HALF) / 5); for (let j = Math.max(0, cj - 3); j <= Math.min(G - 1, cj + 3); j++) for (let i = Math.max(0, ci - 3); i <= Math.min(G - 1, ci + 3); i++) { const c = j * G + i, q = Math.hypot(i * 5 - 1197.5 - p.x, j * 5 - 1197.5 - p.y), k = R.kind[c]; if (q > d[c] || !k || k === WATER || k === BUILT || tree && !WOODS.has(k) && k !== TOWN && q > 5) continue; d[c] = q; R.own[c] = n + 1; } });
}
const plantAt = (R, i) => R.own[i] ? D.P[R.pts[R.own[i] - 1].s] : null;
// What roots and leaves do at one square. The named plant's own numbers come first, then those of the plant cover.
function facts(kind, soil, P) {
  // Depths measured in a climate like ours come first. One record alone cannot give a range, so it only widens the range of the plant cover.
  const C = D.C[kind], m = P && P.z && P.z[3] ? P.z : null, q = P && P.r && P.r[1], z = m ? m[2] > 1 ? [m[0], m[1]] : [Math.min(m[0], C.z ? C.z[0] : m[0]), Math.max(m[1], C.z ? C.z[1] : m[1])] : q ? [q[0] || Math.min(C.z ? C.z[0] : q[1], q[1]), q[1] || Math.max(C.z ? C.z[1] : q[0], q[0])] : C.z, w = P && P.w ? P.w[0] === null ? [P.w[2], P.w[2]] : [P.w[0], P.w[1]] : C.w; if (!z) return null; const r = roots(z, soil), a = soil ? water(soil, r[0], w ? w[1] : 0) : NaN, b = soil ? water(soil, r[1], w ? w[0] : 0) : NaN; return { r, w: [a, b], limit: w, own: !!m || !!q || !!(P && P.w) };
}
const memo = new Map();
function factsAt(R, i) { const k = R.kind[i], o = R.own[i], id = k + '|' + R.si[i] + '|' + (o ? R.pts[o - 1].s : ''); if (!memo.has(id)) memo.set(id, k && D.C[k] ? facts(k, R.soils[R.si[i]], plantAt(R, i)) : null); return memo.get(id); }
function ratio(i) { const x = i % G * 5 - 1197.5, y = Math.floor(i / G) * 5 - 1197.5; return tilt((app.elev(x + 5, y) - app.elev(x - 5, y)) / 10, (app.elev(x, y + 5) - app.elev(x, y - 5)) / 10, now); }
const useAt = (R, i, r) => D.C[R.kind[i]] ? useOf(D.C[R.kind[i]].et, now, r === undefined ? ratio(i) : r, R.cov[i]) : null;

// ---------- the maps ----------
const RAMP = { depth: ['#f1e4d3', '#dcbd97', '#c0935f', '#976637', '#6b4220'], water: ['#e3eef6', '#b8d5ea', '#84b4d9', '#4c8cc0', '#205f97'], et: ['#f0f3e0', '#cfe0ab', '#a3c676', '#6fa54a', '#3f7d2e', '#1d5320'], dry: ['#a8412c', '#d4733f', '#eca95f', '#f3d9a0', '#cfe0d8'] };
const steps = (cuts, ramp, unit) => ({ cls: cuts.map((c, i) => [(i === cuts.length - 1 ? `Over ${c}` : i ? `${c} to ${cuts[i + 1]}` : `Under ${cuts[1]}`) + ' ' + unit, ramp[i]]), of: v => { let k = 0; while (k + 1 < cuts.length && v >= cuts[k + 1]) k++; return k; } });
const EAT = [['Both kinds', '#8f7cc0', 'Both kinds of root fungi'], ['Arbuscular', '#dfb45a', 'Mostly arbuscular fungi'], ['Ectomycorrhizal', '#5d7a4c', 'Mostly ectomycorrhizal fungi'], ['Not known', '#cfc8bd', 'Root fungi of this mix are not known']];
const eat = f => !f || !Object.keys(f).length ? 3 : (f.A || 0) >= 65 ? 1 : (f.E || 0) >= 65 ? 2 : 0;
const MOLES = [[[['fire ants', 'ant'], ['voles']], '#e2b25a'], [[['cicadas', 'cic'], ['armadillos', 'dillo']], '#7d9c4b'], [[['worms'], ['crayfish', 'cray']], '#5b7fc0'], [[['armadillos', 'dillo']], '#2f6a55'], [[['earthworms']], '#efe0a0'], [[['cicadas', 'cic'], ['fire ants', 'ant']], '#a9bd62'], [[['crayfish', 'cray']], '#7fc4b8'], [[], '#cfc8bd']], moles = () => MOLES.map(([a, c]) => { const t = a.filter(q => beast(q[1])).map(q => q[0]).join(', '); return [t ? t[0].toUpperCase() + t.slice(1) : 'No count found', c]; }), WHO = { 3: 0, 4: 0, 5: 7, 6: 4, 7: 1, 8: 3, 9: 1, 10: 2, 11: 6, 13: 5 };
const cm = v => v >= 100 ? (v / 100).toFixed(1) + ' m' : Math.round(v / 5) * 5 + ' cm', depth = r => r[1] - r[0] < 5 ? `About ${cm(r[1])}` : r[0] < 100 && r[1] >= 100 ? `${cm(r[0])} to ${cm(r[1])}` : r[1] < 100 ? `${five(r[0])} to ${five(r[1])} cm` : span(r[0], r[1], v => (v / 100).toFixed(1)) + ' m';
const days = v => v > 60 ? 'over 60' : v < 1 ? 'under 1' : whole(v), dayspan = (a, b) => a > 60 ? 'Over 60 days' : b > 60 ? `${days(a)} to over 60 days` : span(a, b, days) + ' days';
const KIND = {
  cover: { n: 'Plant cover', make: () => { const k = Object.keys(D.C); return { cls: k.map(k => [D.C[k].k || D.C[k].n, D.C[k].c]), of: v => k.indexOf(String(v)) }; }, v: (R, i) => R.kind[i] || NaN, say: (R, i) => { const p = plantAt(R, i); return (p ? `${p.n}, named here. ` : '') + D.C[R.kind[i]].n; } },
  roots: { n: 'Rooting depth', make: () => steps([0, 50, 100, 150, 200], RAMP.depth, 'cm'), v: (R, i) => { const f = factsAt(R, i); return f ? (f.r[0] + f.r[1]) / 2 : NaN; }, say: (R, i) => { const f = factsAt(R, i); return f ? depth(f.r) + (f.r[2] ? `, limited by the ${f.r[2]}` : '') : null; } },
  water: { n: 'Water roots can reach', make: () => steps([0, 100, 200, 300, 400], RAMP.water, 'mm'), v: (R, i) => { const f = factsAt(R, i); return f ? (f.w[0] + f.w[1]) / 2 : NaN; }, say: (R, i) => { const f = factsAt(R, i); return f && f.w[1] > 0 ? span(f.w[0], f.w[1], v => String(10 * Math.round(v / 10))) + ' mm in a full root zone' : null; } },
  et: { n: 'Evapotranspiration', month: 1, make: () => steps([0, 1, 2, 3, 4, 5], RAMP.et, 'mm a day'), v: (R, i, r) => { const e = useAt(R, i, r); return e ? e[1] : NaN; }, say: (R, i) => { const e = useAt(R, i); return e ? e[0] === e[2] ? `About ${one(e[1])} mm a day` : `${span(e[0], e[2], one)} mm a day` : null; } },
  dry: { n: 'Days until plants run short', month: 1, make: () => steps([0, 14, 28, 42, 60], RAMP.dry, 'days'), v: (R, i, r) => { const f = factsAt(R, i), e = useAt(R, i, r); return f && e && f.w[1] > 0 && D.C[R.kind[i]].p ? short(D.C[R.kind[i]].p, f.w, e)[1] : NaN; }, say: (R, i) => { const f = factsAt(R, i), e = useAt(R, i); return f && e && f.w[1] > 0 && D.C[R.kind[i]].p ? (q => dayspan(q[0], q[2]) + ' without rain')(short(D.C[R.kind[i]].p, f.w, e)) : null; } },
  feed: { n: 'Root fungi', make: () => ({ cls: EAT, of: v => v }), v: (R, i) => { const p = plantAt(R, i), k = R.kind[i]; if (!D.C[k] || !D.C[k].f) return NaN; return p && p.f ? { A: 1, E: 2, both: 0 }[p.f[0]] : eat(D.C[k].f); }, say: (R, i) => { const p = plantAt(R, i), C = D.C[R.kind[i]]; if (!C.f) return null; if (p && p.f) return `${p.n}: ${FUN[p.f[0]]}`; const f = C.f; return EAT[eat(f)][2] + (f.A && f.E ? `: ${f.E}% of trees use ectomycorrhizal fungi` : '') ; } },
  dig: { n: 'Likely digging animals', make: () => ({ cls: moles(), of: v => v }), v: (R, i) => { const w = WHO[R.kind[i]]; return w === undefined ? NaN : w; }, say: (R, i) => { const p = plantAt(R, i), C = D.C[R.kind[i]]; return p && p.g && beast(SRC_OF[p.g[1]]) ? `${p.n}. ${p.g[0].replace(/\.$/, '')}` : digs(C)[0] ? digs(C)[0][0].replace(/\.$/, '') : null; } },
};
const FUN = { A: 'arbuscular fungi', E: 'ectomycorrhizal fungi', both: 'both kinds of root fungi' };
function paint(R) {
  named(R); memo.clear(); const K = KIND[what], c = K.make(), n = G * G, cells = new Uint8Array(n);
  let sl = null; if (K.month) { sl = new Float32Array(n); for (let j = 0; j < G; j += 2) for (let i = 0; i < G; i += 2) { const q = ratio(j * G + i); sl[j * G + i] = sl[j * G + i + 1] = sl[(j + 1) * G + i] = sl[(j + 1) * G + i + 1] = q; } }
  for (let i = 0; i < n; i++) { const k = R.kind[i]; if (k === BUILT && what !== 'cover') { cells[i] = 1; continue; } const v = k ? K.v(R, i, sl ? sl[i] : 1) : NaN; cells[i] = v === v ? 2 + c.of(v) : 0; }
  const cls = [['No data here', '#d9d2c8'], [D.C[BUILT].k, '#8b8b8b'], ...c.cls], P = G * 2, cv = document.createElement('canvas'), s = document.createElement('canvas'); s.width = s.height = G; cv.width = cv.height = P; const g = s.getContext('2d'), im = g.createImageData(G, G), rgb = cls.map(q => [1, 3, 5].map(k => parseInt(q[1].slice(k, k + 2), 16)));
  for (let i = 0; i < n; i++) { const p = ((G - 1 - Math.floor(i / G)) * G + i % G) * 4, q = rgb[cells[i]]; im.data[p] = q[0]; im.data[p + 1] = q[1]; im.data[p + 2] = q[2]; im.data[p + 3] = 255; } g.putImageData(im, 0, 0);
  const q = cv.getContext('2d'); q.imageSmoothingEnabled = false; q.drawImage(s, 0, 0, P, P); q.drawImage(s, 1, -1, P, P);      // the app lays the picture half a cell to the south-west
  made = { S: R.S, R, cells, cls, what, m: now }; tone = { id: 'plants', name: K.n, pic: cv, key: cls, at: (x, y) => said(cellAt(x, y)), tag: (x, y) => { const i = cellAt(x, y); return i < 0 ? 'No data here' : cls[cells[i]][0]; } }; app.tint(tone);
}
function said(i) { if (i < 0 || !made) return 'No data here'; const R = made.R, k = R.kind[i]; if (!k) return R.empty ? 'The land cover map did not load' : 'No data here'; if (k === BUILT) return D.C[k].n; const t = KIND[made.what].say(R, i); return t || (k === WATER ? 'Water' : k === 12 ? 'Bare ground' : !R.soils[R.si[i]] ? 'The soil survey has no layers here' : 'Not known here'); }
const ours = () => !!tone && app.opt.by === 'tint' && !!app.LAND.tint && app.LAND.tint[1] === tone.key;
async function show() {
  const my = ++job; busy = 'Working out the plants…'; if (app.open === 'plants') page();
  try { const R = await ready(); if (my !== job) return; busy = ''; paint(R); } catch (e) { if (my !== job) return; if (e.message === 'moved') return show(); busy = 'The map did not load. Check your signal and try again.'; app.note('ERROR plants: the map was not made'); }
  if (app.open === 'plants') page();
}

// ---------- pages ----------
const SEL = 'font:600 15px inherit;color:#f5f5f5;background:#25282d;border:1px solid var(--line);border-radius:12px;padding:8px 6px;min-height:44px;width:100%;min-width:0;text-overflow:ellipsis', opt = (v, t, on) => `<option value="${esc(v)}"${on ? ' selected' : ''}>${esc(t)}</option>`, home = () => (app.home.maps || app.home.soil)();
function under() { if (busy || !made) return esc(busy || 'Working out the plants…'); const p = spot(), i = cellAt(p.x, p.y), k = i < 0 ? 0 : made.R.kind[i]; return `${app.aimed ? 'Under the circle' : 'Where you stand'}: <b>${esc(said(i))}.</b>${k && what !== 'cover' && k !== BUILT ? ` ${esc(D.C[k].n)}.` : ''}`; }
function keyRow() {
  if (busy || !made) return ''; const e = app.eye, on = new Map(); for (let y = -400; y <= 400; y += 10) for (let x = -400; x <= 400; x += 10) { const i = cellAt(e.x + x, e.y + y); if (i >= 0) on.set(made.cells[i], (on.get(made.cells[i]) || 0) + 1); }
  return `<div class="kr">${made.cls.map((q, i) => on.get(i) > 12 ? `<span class="chip"><i style="background:${q[1]}"></i>${esc(q[0])}</span>` : '').join('')}</div>`;
}
function page() {
  const M = KIND[what].month; app.sheetUp('plants', { need: app.H * .72, t: 'Plants and soil', s: AT.far && /roots|water|dry/.test(what) ? `Root depths come from less ${AT.far === 'drier' ? 'dry' : AT.far === 'colder' ? 'cold' : 'warm'} places` : T0 && !T0.lidar ? 'From maps and the soil survey' : 'From maps, lidar and the soil survey', me: page, back: home, info: about(),
    body: `<div style="display:grid;grid-template-columns:minmax(0,1fr)${M ? ' 124px' : ''};gap:8px;margin:4px 0 8px"><select id="plW" aria-label="Map" style="${SEL}">${Object.keys(KIND).map(k => opt(k, KIND[k].n, k === what)).join('')}</select>${M ? `<select id="plM" aria-label="Month" style="${SEL}">${MON.map((t, i) => opt(i, t, i === now)).join('')}</select>` : ''}</div><p class="aim" id="plV" style="margin:0!important;white-space:normal;min-height:36px">${under()}</p>${keyRow()}`,
    bar: [['Plant facts', () => plantPage()], ['Water through the year', yearPage]],
    on: el => { const again = () => { if (T0 && T0.S === app.S && !busy) { paint(T0); page(); } else show(); }; el.querySelector('#plW').onchange = e => { what = e.target.value; app.note('plants map ' + what); again(); }; const m = el.querySelector('#plM'); if (m) m.onchange = e => { now = +e.target.value; app.note('plants month ' + (now + 1)); again(); }; } });
}
const mpa = w => w[0] === null ? `${w[2].toFixed(1)} MPa` : `${w[1].toFixed(1)} to ${w[0].toFixed(1)} MPa`, FOOD = { High: 'rich', Medium: 'medium', Low: 'poor' };
function rowsOf(s) {      // one plant, in five short rows
  const P = D.P[s], r = P.r, L = [], add = (t, v) => L.push(`<div class="plF" style="display:grid;grid-template-columns:62px minmax(0,1fr);gap:8px;padding:3px 0;font-size:15px;line-height:1.3"><b>${t}</b><span>${v}</span></div>`);
  const v = P.z, met = v ? `Measured ${span(v[0], v[1], x => x.toFixed(1))} m deep ${v[3] ? v[2] > 1 ? `in ${v[2]} records` : 'in one record' : 'in a drier or colder place'}. ` : '', deep = v && v[3] ? met : met + (r && r[1] ? r[1][0] && r[1][1] ? `Deepest ${r[1][0]} to ${r[1][1]} m. ` : r[1][1] ? `Deepest about ${r[1][1]} m. ` : '' : '');
  add('Roots', r || v ? deep + (r ? esc(r[2]) : '') : P.m ? `Depth not measured. Needs at least ${P.m} cm of soil.` : 'Not measured.');
  add('Wilts at', P.w ? `${mpa(P.w).replace(/-/g, '−')} in the leaf.` : P.wg ? `Not measured. Close kin: ${P.wg[1].toFixed(1)} to ${P.wg[0].toFixed(1)} MPa.`.replace(/-/g, '−') : 'Not measured.');
  const f = []; if (P.f) f.push(`${P.f[1] ? 'Feeds' : 'Kin feed'} through ${FUN[P.f[0]]}.`); if (P.x && P.x !== 'Low') f.push('Adds nitrogen to the soil.'); if (P.q) f.push(P.q === 'Low' ? 'Grows on poor soil.' : `Needs ${FOOD[P.q]} soil.`); if (P.p) f.push(`pH ${P.p[0]} to ${P.p[1]}.`); if (P.l) f.push(`${P.l[2] ? 'Fallen hickory leaves' : 'Fallen leaves'}: ${P.l[1]}% calcium, ${P.l[0]}% nitrogen.`); add('Food', f.join(' ') || 'Not measured.');
  add('Water', P.u ? `${P.u} water use. ${P.d ? { None: 'No', Low: 'Low', Medium: 'Medium', High: 'High' }[P.d] + ' drought tolerance.' : ''} ${P.a ? { None: 'Dies in soil without air.', Low: 'Poor in soil without air.', Medium: 'Fair in soil without air.', High: 'Lives in soil without air.' }[P.a] : ''}` : 'Not rated.');
  add('Diggers', P.g && beast(SRC_OF[P.g[1]]) ? esc(P.g[0]) : 'No study found.'); return L.join('');
}
const save = L => { try { localStorage[KEY] = JSON.stringify(L.slice(-300)); } catch (e) { app.say('This phone is full. The plant was not saved.', 4000); } };
// A plant was named, by photo or from the list. It is kept on this phone, at the student's place or under the circle.
function found(q, at) {
  if (!D) return ready().then(() => found(q, at)); const s = D.P[q.latin] ? q.latin : Object.keys(D.P).find(k => D.P[k].n.toLowerCase() === String(q.name).toLowerCase()); if (!s) return; const S = app.S, a = at || app.eye, lat = +(S.lat + a.y / app.mPerLat).toFixed(6), lon = +(S.lon + a.x / app.mPerLon(S.lat)).toFixed(6);
  save(seenList().filter(p => p.s !== s || Math.hypot((p.lat - lat) * app.mPerLat, (p.lon - lon) * app.mPerLon(S.lat)) > 5).concat({ s, lat, lon, t: Date.now() })); card = s; if (T0 && T0.S === S && ours()) paint(T0);
}
function plantPage(s) {
  if (!D) return show(); const L = seenList(), N = [...new Set(L.slice().reverse().map(p => p.s))]; card = s && D.P[s] ? s : card || N[0] || 'Quercus alba'; const chosen = !!(s && D.P[s]) || !!N.length, all = Object.keys(D.P).filter(k => !N.includes(k)).sort((a, b) => D.P[a].n.localeCompare(D.P[b].n)), mine = L.some(p => p.s === card), P = D.P[card], again = () => { if (T0 && T0.S === app.S && ours()) paint(T0); plantPage(); };
  const k = [...new Set(['usda', P.z && 'rsip', P.r && P.r[3], P.w && P.w[3], P.f && 'myco', P.l && 'metz', P.g && P.g[1]].filter(Boolean))];
  app.sheetUp('plants facts', { need: app.H * .95, t: 'Plant facts', s: mine ? 'On your map' : !known(card) ? `No record found in ${cname()}` : 'Choose a plant, or name one by photo', back: page, me: () => plantPage(), info: `<p>The leaf goes limp when the water in it is held tighter than its wilting limit. Soil this dry gives the plant no more water. The soil survey uses −1.5 MPa for every plant.</p><p>Ratings of food and water come from USDA. They are ratings, not measurements.</p>${AT.bits ? HERE() : ''}${src(AT.bits ? k.concat('usdac', 'gbif') : k)}`,
    body: `<select id="plP" aria-label="Plant" style="${SEL};margin:4px 0 8px">${N.length ? `<optgroup label="You named">${N.map(k => opt(k, D.P[k].n, k === card)).join('')}</optgroup><optgroup label="All plants">` : ''}${all.filter(known).map(k => opt(k, D.P[k].n, k === card)).join('')}${N.length ? '</optgroup>' : ''}${all.every(known) ? '' : `<optgroup label="No record in ${esc(cname())}">${all.filter(k => !known(k)).map(k => opt(k, D.P[k].n, k === card)).join('')}</optgroup>`}</select>${rowsOf(card)}`,
    bar: [mine ? ['Take off the map', () => { save(seenList().filter(p => p.s !== card)); app.note('plant taken off'); again(); }] : ['It grows here', () => { const a = spot(); found({ name: P.n, latin: card }, a); app.say(`${P.n} is on your map.`, 3000); again(); }], ['Name by photo', () => app.tool('plant')]].filter((q, i) => i || mine || chosen), on: el => { el.querySelector('#plP').onchange = e => { app.note('plant facts'); plantPage(e.target.value); }; } });
}
function yearPage() {
  if (!made || busy) return app.say(busy || 'Working out the plants…', 3000); const p = spot(), i = cellAt(p.x, p.y), R = made.R, k = i < 0 ? 0 : R.kind[i]; if (!k || !D.C[k].et) return app.say(k === BUILT ? 'That is a building or pavement. Aim at plants.' : 'Nothing grows here on the map. Aim at plants.', 3000);
  const keep = now, Y = MON.map((_, m) => { now = m; return useAt(R, i).map(v => v * DAYS[m]); }); now = keep; let pick = now; const top = Math.max(...Y.map(a => a[2]), ...RAIN) * 1.05, W = 360, H = 156, x0 = 30, y0 = 130, sx = (W - x0 - 4) / 12, y = v => y0 - v * (y0 - 10) / top, aimed = !!app.aimed;
  const words = m => `<b>${MON[m]}: plants and soil give off ${span(Y[m][0], Y[m][2], five)} mm.</b> Rain brings ${whole(RAIN[m])} mm.`, tot = Y.reduce((a, b) => a + b[1], 0), wet = RAIN.reduce((a, b) => a + b, 0);
  const svg = m => `<svg viewBox="0 0 ${W} ${H}" style="display:block;width:100%;height:auto" role="img" aria-label="Evapotranspiration and rain in each month">${[0, 50, 100, 150].filter(v => v < top).map(v => `<line x1="${x0}" x2="${W}" y1="${y(v)}" y2="${y(v)}" stroke="#fff" stroke-opacity="${v ? .14 : .4}"/><text x="${x0 - 5}" y="${y(v) + 4}" text-anchor="end" font-size="11" fill="#bbb">${v}</text>`).join('')}${Y.map((a, q) => { const x = x0 + q * sx; return `<g data-k="${q}"><rect x="${x}" y="0" width="${sx}" height="${H}" fill="#fff" fill-opacity="${q === m ? .1 : 0}"/><rect x="${x + 4}" y="${y(a[1])}" width="${sx - 8}" height="${Math.max(1, y0 - y(a[1]))}" rx="2" fill="#7fb35a"/><line x1="${x + sx / 2}" x2="${x + sx / 2}" y1="${y(a[2])}" y2="${y(a[0])}" stroke="#e9f3df" stroke-width="1.5"/><line x1="${x + 1}" x2="${x + sx - 1}" y1="${y(RAIN[q])}" y2="${y(RAIN[q])}" stroke="#6db5ee" stroke-width="3"/><text x="${x + sx / 2}" y="${H - 9}" text-anchor="middle" font-size="11" fill="#ccc">${MON[q][0]}</text></g>`; }).join('')}</svg>`;
  app.sheetUp('plants year', { need: app.H * .8, t: 'Water through the year', s: `${D.C[k].n}, ${aimed ? 'under the circle' : 'where you stand'}`, back: page, me: null, info: about('et'), body: `<p class="note" style="margin:0 0 4px">mm a month. <span style="color:#9bcf74">Green: evapotranspiration.</span> <span style="color:#6db5ee">Blue: rain.</span> Tap a month.</p><div id="plC">${svg(pick)}</div><p id="plY" style="margin:6px 0 0">${words(pick)}</p><p class="note" style="margin:4px 0 0">In a year: about ${10 * Math.round(tot / 10)} mm given off, ${10 * Math.round(wet / 10)} mm of rain${AT.st ? ` at ${esc(AT.st[0])}` : ''}.</p>`,
    on: el => { const c = el.querySelector('#plC'); c.onclick = e => { const g = e.target.closest('[data-k]'); if (!g) return; pick = +g.dataset.k; c.innerHTML = svg(pick); el.querySelector('#plY').innerHTML = words(pick); }; } }); app.note('plants through the year');
}
const src = k => `<p><b>Sources</b></p>${k.filter(k => D.src[k]).map(k => `<p>${esc(D.src[k][0])}: <a href="${esc(D.src[k][2])}" target="_blank" rel="noopener">${esc(D.src[k][1])}</a></p>`).join('')}`;
const HERE = () => `<p>A record in ${esc(cname())} means that USDA PLANTS, GBIF or the Forest Service lists it there. A plant or animal can live here without a record.</p>`;
function about(k = what) {
  if (!D) return ''; const T = {
    cover: [(AT.live ? 'Satellite maps' : 'Satellite maps show what grew in 2025, on 30 m squares.') + (AT.live ? ' show the plant cover on 30 m squares.' : '') + ' About 1 square in 6 is wrong.', (T0 && !T0.lidar ? '' : 'Lidar moves the edge of the woods to the real tree crowns. ') + 'The soil survey then tells upland woods from river-bottom woods.', '“Pine and hardwood” is what the satellite reads. Nobody has checked it on the ground here. Naming the trees corrects it.', 'Name a plant by photo and it takes over the ground within 15 m. Your plants stay on this phone.'],
    roots: ['How deep the roots of these plants go. The range covers the plants measured, not every tree.', 'Woods use depths measured in places with a climate like ' + (AT.st ? 'western and central Tennessee' : 'Memphis') + ', for ' + D.nz[0] + ' kinds of upland trees and ' + D.nz[1] + ' kinds of river-bottom trees. Common trees count more' + (AT.east === 'mount' ? ', by forest plots above 600 m in the eastern Tennessee mountains. Only 1 tree in 7 there is of a kind with a measured depth, and hemlock, birch and chestnut oak are not among them' : AT.east ? ', by forest plots in the valleys of eastern Tennessee' : '') + '. Many were young trees, and old ones may go deeper. Lawns, pasture and crops use world averages for each plant.', 'Most fine roots sit much higher. In a Missouri oak wood on loess, 72% were in the top 30 cm.', 'Roots stop at a fragipan, bedrock or other hard layer. A few get through cracks: plants took 6 to 16% of their water from a Grenada fragipan in Mississippi. The shallow end of the range also stops at the season’s highest water table.', 'In Missouri, oaks had 2.6 times more fine roots in loess than in stony soil.'],
    water: ['Water held in the root zone after it drains, down to the driest soil the plants can use.', 'The soil survey stops at about 2 m, so deeper water is not counted.', 'The survey stops counting at −1.5 MPa. Hardwoods keep drinking to about −2 to −2.7 MPa, so they reach a little more. Loblolly pine wilts at −1.4 to −2.2 MPa, measured on seedlings in pots.', 'Lawn grass, pasture and crops use −1.5 MPa, because no measured limit was found for them.'],
    et: ['Water that plants and soil give off to the air, averaged over the month.', 'It starts from the same reference value as the sunlight tool, which counts the slope of the ground. Equations from flux towers and FAO plant factors turn it into water use for each plant cover.', 'Trees slow the wind over the grass near them, so grass there uses less water. The shade of the trees is not counted, so grass in deep shade uses less than shown.', 'Woods are fitted to towers in North Carolina, where April to September gave about 495 mm in both hardwoods and pine, and the whole year 580 to 640 mm in hardwoods and 560 to 740 mm in pine.', 'Check: an oak wood at Oak Ridge, Tennessee rose to about 3 mm a day in full leaf. One in Ohio, over shallow groundwater, gave 3.9 in summer.', 'Towers can miss 20 to 30% of the water, so the high end is at least 30% above the middle. Water leaving the whole Oak Ridge valley fit its tower without that, so the middle is not raised.', 'River-bottom woods use more, because floods and a high water table keep them wet. The middle value lies halfway between upland hardwoods and a tower in a Louisiana river bottom. The two are far apart, so the range is wide.' + (AT.st ? ' No tower stood in a stream bottom like the ones here.' : '')],
    dry: ['Days without rain before dry soil starts to slow the plants. It starts from a root zone full of water.', 'Plants do not die on that day. They use less water and grow less.', 'Trees that reach the water table last longer than the map shows.'],
    feed: ['Most plants trade sugar for nutrients with fungi on their roots.', 'Arbuscular fungi live with grass, maple, ash, elm and yellow-poplar. Ectomycorrhizal fungi live with oak, hickory, beech and pine.', 'Leaves of dogwood, redbud, hickory and yellow-poplar return the most calcium to the soil. Pine returns the least. These were measured in South Carolina.'],
    dig: ['Animals that studies counted in this kind of plant cover. Each count names the place where it was made. None is from ' + (AT.bits ? cname() : 'this county') + '.', 'This is what to look for. It does not show that an animal is here.' + (AT.bits ? ' Animals with no record in ' + cname() + ' are left out.' : ''), 'No study was found that ties most single plants to one animal. Oaks and cicadas are the clearest case.'] };
  const S = { cover: ['nlcd'], roots: ['rsip', 'silv', 'fao', 'pan2', 'loess'], water: ['sax', 'eis', 'mcg', 'mof', 'pin'], et: ['fang', 'stoy', 'wilson', 'xie', 'volk', 'fao', 'norm', 'oishi', 'ulm', 'allen'], dry: ['fao', 'eis', 'mcg', 'mof', 'pin'], feed: ['myco', 'metz'], dig: ['cic', 'cic2', 'cic3', 'dillo', 'worm', 'wormm', 'ant', 'cray'] }; return T[k].map(t => `<p>${t}</p>`).join('') + (k === 'cover' && T0 && !T0.lidar ? '<p>There is no lidar tree map here, so woods and tree crowns keep the 30 m squares of the satellite map.</p>' : '') + (AT.live && k === 'cover' ? `<p>For this place the app reads ${AT.live === 'nlcd' ? 'the 2021 national land cover' : 'a world land cover map, which does not tell kinds of trees apart'} live. It does not separate yard trees from lawn.</p>` : '') + (AT.far && /roots|water|dry/.test(k) ? `<p>This place is ${AT.far} than the places where most roots were measured, so depths here can differ.</p>` : '') + (k === 'dig' && AT.bits ? HERE() : '') + (T0 && AT.east && AWAY[k] ? `<p>${AWAY[k]}</p>` : '') + src(S[k].concat(k === 'dig' && AT.bits ? 'gbif' : [], AT.east && /roots|feed/.test(k) ? 'fia' : []));
}
const AWAY = {      // what is less sure in East Tennessee
  feed: 'The share of trees with each fungus comes from forest plots in eastern Tennessee. Sourwood and hemlock are not counted, because their fungi are not in the database. River-bottom woods still use plots around Memphis.', get et() { return `Near Maryville: ${U0.places ? 'the sun, leaf dates and rain are local' : 'the rain is local, but the sun and leaf dates are those of Memphis'}. High in the Smokies it is cooler and wetter than the map assumes.`; }, dry: 'Near Maryville: the high Smokies get more rain and use less water than the map assumes.' };
return {
  // open('roots') opens a map. open('plant', 'Quercus alba') opens that plant's facts
  async open(k, s) { if (k === 'plant') { await settle(app.S); await county(); return plantPage(s); } if (k && KIND[k]) what = k; if (made && made.S === app.S && made.what === what && made.m === now && ours() && T0.key === seenList().map(p => p.t + p.s).join()) return page(); app.say(''); app.sheetUp('plants', { t: 'Plants and soil', body: '<p>Working out the plants…</p>', back: home }); return show(); },
  draw() {
    if (made && made.S !== app.S && app.S.ready) { const on = ours(); made = T0 = null; memo.clear(); if (on) app.tint(null); if (on || app.open === 'plants') show(); }
    if (app.open === 'plants' && !made && !busy && app.S.ready) show();
    if (app.open !== 'plants' || performance.now() - tick < 150) return; tick = performance.now(); const e = document.getElementById('plV'), t = under(); if (e && e.dataset.t !== t) { e.innerHTML = t; e.dataset.t = t; }
  },
  found,
  // For other tools: plant cover (numbers as in plants.json C) and rooting depth in cm, on 480 x 480 squares of 5 m, south row first
  async grid() { const R = await ready(); named(R); memo.clear(); const lo = new Float32Array(G * G).fill(NaN), hi = new Float32Array(G * G).fill(NaN); for (let i = 0; i < G * G; i++) { const f = factsAt(R, i); if (f) { lo[i] = f.r[0]; hi[i] = f.r[1]; } } return { cell: 5, n: G, kind: R.kind, lo, hi }; },
  place: () => AT, test: { soilOf, lowOf, known, beast, settle, county, dry15, water, roots, useOf, short, tilt, kindOf, facts, rowsOf, KIND, state: () => ({ T0, made }), set0: d => { AT.base = d; }, set: (d, u, S = { lat: 35.1, lon: -90 }) => { D = d; U0 = u; return town(S); } }
};
};
