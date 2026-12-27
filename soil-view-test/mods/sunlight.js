/* Terrafirmalog: sunlight at the ground, and what follows from it: light for grass, drying of the surface, soil temperature
   and biological activity, month by month.
   Lidar gives the height and density of the trees, the app's topography gives slope and shade from hills, and a NOAA station
   gives the sunlight. Values and sources: mods/sunlight.json. Method and tests: soil-ar/sunlight/README.md.
   Litter that the student measures stays on this phone. */
(self.soilMods = self.soilMods || {}).sunlight = app => {
'use strict';
const G = 480, C5 = 5, HALF = 1200, KEY = 'sunLitter', MON = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const SITES = [['campus', 35.1188, -89.941], ['overton', 35.1461, -89.9865], ['shelby-farms', 35.1385, -89.8385], ['zodiac', 35.0012, -89.9635], ['big-river-crossing', 35.135, -90.0835]];
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const num = v => v >= 10 ? String(Math.round(v)) : v >= .95 ? String(+v.toFixed(1)) : String(+v.toFixed(1)), span = (a, b, f = num) => f(a) === f(b) ? f(a) : `${f(a)} to ${f(b)}`;

const mj = (a, b) => b < .05 ? 'Under 0.1' : span(a, b);

// ---------- the light model. It has no outside names, so the same text runs in a worker, on the page and in the tests ----------
function lightModel() {
  let L = null;
  const G = 480, C = 5;
  // One ray from the ground toward the sky. out[0] and out[1] add up how much wood and leaf canopy it crosses, out[2] is 1 when
  // no hill is in the way, out[3] is 1 when no roof is in the way.
  function ray(x, y, sx, sy, tan, out) {
    const { z, top, base, tc, tu, cov, roof, zmax } = L, i0 = y * G + x, z0 = z[i0], sin = tan / Math.sqrt(1 + tan * tan), up = C * tan; let wood = 0, leaf = 0, h0 = z0, fx = x + .5 + sx / 2, fy = y + .5 + sy / 2; out[2] = out[3] = 1;
    for (let k = 0; k < 200 && h0 <= zmax; k++, h0 += up, fx += sx, fy += sy) {
      if (fx < 0 || fy < 0 || fx >= G || fy >= G) break;
      const i = (fy | 0) * G + (fx | 0), g = z[i], mid = h0 + up / 2, h1 = h0 + up;
      if (k && mid < g - .3) { out[2] = out[3] = 0; return; }
      if (roof[i]) { if (i !== i0 && mid < g + (top[i] > 3 ? top[i] : 3)) out[3] = 0; continue; }
      const t = g + top[i]; if (h0 >= t && h0 >= g + 3) continue;
      if (tu[i] > 0) { const o = (h1 < g + 3 ? h1 : g + 3) - (h0 > g ? h0 : g); if (o > 0) wood += tu[i] / 3 * o / sin; }
      if (top[i] > 0) { const b = g + base[i], o = (h1 < t ? h1 : t) - (h0 > b ? h0 : b); if (o > 0) { const q = o / (t - b) / sin; wood += tc[i] * q; leaf += cov[i] * q; } }
    }
    out[0] = wood; out[1] = leaf;
  }
  const SKY = []; for (const s of [1, 3, 5, 7]) for (let a = 0; a < 8; a++) { const e = Math.asin(Math.sqrt(s / 8)), b = (a + (s % 4 === 1 ? 0 : .5)) * Math.PI / 4; SKY.push([Math.sin(b), Math.cos(b), Math.tan(e)]); }
  function set(q) { let m = -1e9; for (let i = 0; i < G * G; i++) m = Math.max(m, q.z[i] + (q.roof[i] ? Math.max(q.top[i], 3) : q.top[i])); L = { ...q, zmax: m }; }
  // Adds one month's sunlight for one cell: a[0..2] low, middle, high at the ground, a[3] the same slope with no trees or roofs.
  function cell(x, y, sun, leafT, sky, a) {
    const { z } = L, xa = Math.max(0, x - 1), xb = Math.min(G - 1, x + 1), ya = Math.max(0, y - 1), yb = Math.min(G - 1, y + 1), gx = (z[y * G + xb] - z[y * G + xa]) / ((xb - xa) * C), gy = (z[yb * G + x] - z[ya * G + x]) / ((yb - ya) * C), n = Math.sqrt(1 + gx * gx + gy * gy), o = cell.o; a[0] = a[1] = a[2] = a[3] = 0; let dif = 0;
    for (const r of sun) {
      dif += r[3]; if (r[2] <= 0) continue; const c = (Math.sin(r[0]) - Math.cos(r[0]) * (Math.sin(r[1]) * gx + Math.cos(r[1]) * gy)) / n; if (c <= 0) continue;
      const sx = Math.sin(r[1]), sy = Math.cos(r[1]), t = Math.tan(r[0]), v = c * r[2]; ray(x, y, sx, sy, t, o); if (!o[2]) continue; a[3] += v; if (!o[3]) continue; const w = v * Math.exp(-o[0]); for (let k = 0; k < 3; k++) a[k] += w * Math.exp(-o[1] * leafT[k]);
    }
    const f = dif * (1 + 1 / n) / 2; for (let k = 0; k < 4; k++) a[k] += f * sky[k];
  }
  cell.o = new Float64Array(4);
  function skyAt(x, y, leafT, s) { const o = cell.o; s[0] = s[1] = s[2] = s[3] = 0; for (const d of SKY) { ray(x, y, d[0], d[1], d[2], o); if (!o[2]) continue; s[3]++; if (!o[3]) continue; const w = Math.exp(-o[0]); for (let k = 0; k < 3; k++) s[k] += w * Math.exp(-o[1] * leafT[k]); } for (let k = 0; k < 4; k++) s[k] /= SKY.length; }
  const rad = sun => sun.map(r => [r[0] * Math.PI / 180, r[1] * Math.PI / 180, r[2], r[3]]).filter(r => r[0] > 0);
  function month(sun, leafT) {      // the whole scene; light from the open sky is worked out on 10 m squares
    const S = rad(sun), out = [0, 1, 2, 3].map(() => new Float32Array(G * G)), H = G / 2, sk = new Float32Array(H * H * 4), s = [0, 0, 0, 0], a = [0, 0, 0, 0];
    for (let y = 0; y < H; y++) for (let x = 0; x < H; x++) { let bx = 2 * x, by = 2 * y; if (L.roof[by * G + bx]) for (const [p, q] of [[1, 0], [0, 1], [1, 1]]) if (!L.roof[(by + q) * G + bx + p]) { bx += p; by += q; break; } skyAt(bx, by, leafT, s); sk.set(s, 4 * (y * H + x)); }
    for (let y = 0; y < G; y++) for (let x = 0; x < G; x++) { const j = 4 * ((y >> 1) * H + (x >> 1)); for (let k = 0; k < 4; k++) s[k] = sk[j + k]; cell(x, y, S, leafT, s, a); const i = y * G + x; for (let k = 0; k < 4; k++) out[k][i] = a[k]; }
    return out;
  }
  function year(x, y, suns, leafTs) { return suns.map((sun, m) => { const s = [0, 0, 0, 0], a = [0, 0, 0, 0]; skyAt(x, y, leafTs[m], s); cell(x, y, rad(sun), leafTs[m], s, a); return a; }); }
  return { set, month, year };
}

// ---------- running the model off the page, so the camera view stays smooth ----------
let wk = null, asked = 0; const wait = new Map();
function ask(fn, ...args) {
  if (wk === null) try {
    const u = URL.createObjectURL(new Blob([`const M=(${lightModel.toString()})();onmessage=e=>{const{id,fn,args}=e.data;try{const r=M[fn](...args);postMessage({id,r},fn==='month'?r.map(q=>q.buffer):[])}catch(x){postMessage({id,e:x.message})}}`], { type: 'text/javascript' }));
    wk = new Worker(u); wk.onmessage = e => { const w = wait.get(e.data.id); wait.delete(e.data.id); if (w) e.data.e ? w[1](Error(e.data.e)) : w[0](e.data.r); }; wk.onerror = () => { for (const w of wait.values()) w[1](Error('worker')); wait.clear(); wk = false; };
  } catch (e) { wk = false; }
  if (!wk) { ask.m = ask.m || lightModel(); return new Promise(k => setTimeout(() => k(ask.m[fn](...args)), 30)); }
  return new Promise((a, b) => { wait.set(++asked, [a, b]); wk.postMessage({ id: asked, fn, args }); });
}

// ---------- trees from lidar, laid on the app's 5 m squares ----------
const bytes = s => { const t = atob(s), u = new Uint8Array(t.length); for (let i = 0; i < u.length; i++) u[i] = t.charCodeAt(i); return u; };
async function picture(f) { const im = new Image(); im.src = f; try { await im.decode(); } catch (e) { throw Error('tree map'); } const c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0); const d = g.getImageData(0, 0, c.width, c.height); c.width = c.height = 0; return d; }
async function trees(S) {
  const N = G * G, o = { top: new Float32Array(N), base: new Float32Array(N), tc: new Float32Array(N), tu: new Float32Array(N), cov: new Float32Array(N), roof: new Uint8Array(N), none: new Uint8Array(N).fill(1), sat: null, when: [] };
  const mx = app.mPerLon(S.lat), my = app.mPerLat, q = SITES.find(q => Math.abs(q[1] - S.lat) * my < 1400 && Math.abs(q[2] - S.lon) * mx < 1400); let left = N;
  if (q) try {
    const F = await app.more(`mods/sunlight/sites/${q[0]}.json`), b = F.u || (F.u = bytes(F.d)), n = F.n, M = n * n, dx = (S.lon - q[2]) * mx + F.r, dy = (S.lat - q[1]) * my + F.r;
    for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) { const x = Math.floor((i * 5 - 1197.5 + dx) / F.c), y = Math.floor((j * 5 - 1197.5 + dy) / F.c); if (x < 0 || y < 0 || x >= n || y >= n) continue; const p = y * n + x, k = j * G + i, v = b[4 * M + p]; if (v === 254) continue; o.none[k] = 0; left--; o.top[k] = b[p] / 2; o.base[k] = b[M + p]; if (v === 255) o.roof[k] = 1; else { o.tc[k] = b[2 * M + p] * .05; o.tu[k] = b[3 * M + p] * .05; o.cov[k] = v * .05; } }
    o.when.push(F.when);
  } catch (e) { if (!/40[34]/.test(e.message)) app.note('ERROR sunlight: a tree map did not load'); }
  // Everywhere else with a tree map: 10 m squares in small pictures. Red is the density of the crowns, green the height in m (200 building, 255 no data),
  // blue the low plants and the crown cover, 4 bits each. The newest flight comes first; the next one fills what it lacks.
  if (left) for (const Q of D.flights) {
    const T = .05, names = new Set(); for (const a of [-HALF, HALF]) for (const b of [-HALF, HALF]) names.add(Math.floor((S.lat + a / my) / T + 1e-9) + '_' + Math.floor((S.lon + b / mx) / T + 1e-9)); let hit = 0;
    for (const k of names) { if (!Q.tiles.includes(k)) continue; const [a, b] = k.split('_').map(Number), F = await picture(`mods/sunlight/${Q.dir}/${k}.png`).catch(() => null); if (!F) { app.note('ERROR sunlight: a tree map did not load'); continue; } const w = F.width, h = F.height, d = F.data;
      for (let j = 0; j < G; j++) { const y = Math.floor((S.lat + (j * 5 - 1197.5) / my - a * T) / T * h); if (y < 0 || y >= h) continue; for (let i = 0; i < G; i++) { const c = j * G + i; if (!o.none[c]) continue; const x = Math.floor((S.lon + (i * 5 - 1197.5) / mx - b * T) / T * w); if (x < 0 || x >= w) continue; const p = 4 * ((h - 1 - y) * w + x), t = d[p + 1]; if (t === 255) continue; o.none[c] = 0; left--; hit++;
        if (t === 200) { o.roof[c] = 1; o.top[c] = 4; continue; } o.tc[c] = d[p] * .05; o.tu[c] = (d[p + 2] >> 4) * .1; o.top[c] = t; o.base[c] = t * Q.base; o.cov[c] = (d[p + 2] & 15) / 15; } } }
    if (hit) o.when.push(Q.when); if (!left) break;
  }
  if (left > 200) try { await treeCover(S, o, mx, my); } catch (e) { app.note('sunlight: no satellite tree cover'); }
  return o;
}
// Where no lidar map is stored: tree cover from satellite, 30 m squares, the lower 48 states. It comes from the same server as the land cover.
// D.cover turns the cover into crowns, as lidar saw them at the same cover in 40 squares of southwest Tennessee.
async function treeCover(S, o, mx, my) {
  const n = 80, a = HALF / mx, b = HALF / my, L = 'nlcd_tcc_conus_2021_v2021-4', u = `https://www.mrlc.gov/geoserver/mrlc_display/${L}/wms?SERVICE=WMS&VERSION=1.1.1&REQUEST=GetMap&LAYERS=${L}&STYLES=&SRS=EPSG:4326&BBOX=${[S.lon - a, S.lat - b, S.lon + a, S.lat + b].map(v => v.toFixed(6)).join()}&WIDTH=${n}&HEIGHT=${n}&FORMAT=image/png`;
  const r = await Promise.race([fetch(u), new Promise((_, no) => setTimeout(() => no(Error('slow')), 15000))]); if (!r.ok || !(r.headers.get('content-type') || '').startsWith('image')) throw Error('cover');
  const url = URL.createObjectURL(await r.blob()); let d; try { d = (await picture(url)).data; } finally { URL.revokeObjectURL(url); }
  const pct = new Float32Array(n * n); let any = 0; for (let p = 0; p < n * n; p++) { const v = d[4 * p]; pct[p] = v >= 254 || !d[4 * p + 3] ? 0 : clamp((211 - v) / 2.136, 1, 100); if (pct[p]) any++; }
  if (!any) return; const c = D.cover, at = (f, x) => { let k = 1; while (k < c.at.length - 1 && x > c.at[k]) k++; return f[k - 1] + (f[k] - f[k - 1]) * clamp((x - c.at[k - 1]) / (c.at[k] - c.at[k - 1]), 0, 1); };
  o.sat = new Uint8Array(G * G); for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) { const k = j * G + i; if (!o.none[k]) continue; const x = pct[(n - 1 - Math.floor(j * n / G)) * n + Math.floor(i * n / G)]; o.none[k] = 0; o.sat[k] = 1; if (!x) continue; o.top[k] = c.top; o.base[k] = c.top * c.base; o.tc[k] = at(c.tc, x); o.tu[k] = at(c.tu, x); o.cov[k] = at(c.cov, x); }
}

// ---------- state ----------
let ALL = null, far = 0, D = null, now = new Date().getMonth(), what = 'sun', made = null, job = 0, busy = '', T0 = null, tone = null, tick = 0, chart = null, pts = null, lit = null;
const load = () => { if (pts) return; try { pts = JSON.parse(localStorage[KEY] || '[]'); } catch (e) { pts = []; } if (!Array.isArray(pts)) pts = []; }, save = () => { try { localStorage[KEY] = JSON.stringify(pts.slice(-200)); } catch (e) {} };
// The nearest town with its own climate: sunlight, leaves, air and soil temperature. The first one, Memphis, is the top level of the file.
async function climate() {
  if (!ALL) ALL = D || await app.more('mods/sunlight.json'); const S = app.S, P = ALL.places || []; let b = null; far = 0;
  for (const p of P) { const d = Math.hypot((p.lon - S.lon) * app.mPerLon(S.lat), (p.lat - S.lat) * app.mPerLat) / 1000; if (!b || d < far) { b = p; far = d; } }
  if (!D || D.town !== (b && b.n)) D = Object.assign({}, ALL, b, { town: b && b.n, src: ALL.src.filter(s => !b || !b.src || !b.src.some(q => q[0] === s[0] && q[0] !== 'temp')).concat(b && b.src || []) });
}
const some = () => far > 500 ? ['cold', 'lit'] : Object.keys(KIND);      // past 500 km no number that needs a town's climate is shown
const leafT = m => [D.leafTau[2] * D.leafHi[m], D.leafTau[1] * (D.leafLo[m] + D.leafHi[m]) / 2, D.leafTau[0] * D.leafLo[m]];
const cellAt = (x, y) => { const i = Math.floor((x + HALF) / 5), j = Math.floor((y + HALF) / 5); return i < 0 || j < 0 || i >= G || j >= G ? -1 : j * G + i; };
const sig = S => { let s = 0; for (let k = 0; k < 400; k++) { const a = (k % 20 - 9.5) * 118, b = (Math.floor(k / 20) - 9.5) * 118; s += app.elev(a, b); } for (let k = 0; k < 100; k++) s += app.elev(app.eye.x + (k % 10 - 5) * 4, app.eye.y + (Math.floor(k / 10) - 5) * 4); return S.lat + ',' + S.lon + ',' + s.toFixed(1); };
async function ready() {      // the land and the trees; made again when the camera has refined the ground
  const S = app.S, k = sig(S); if (T0 && T0.k === k) return T0; const t = T0 && T0.S === S ? T0.t : await trees(S), z = new Float32Array(G * G); for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) z[j * G + i] = app.elev(i * 5 - 1197.5, j * 5 - 1197.5);
  if (app.S !== S) throw Error('moved');
  if (!t.woods) { const I = new Float64Array((G + 1) * (G + 1)); for (let j = 0; j < G; j++) for (let i = 0, r = 0; i < G; i++) { r += t.cov[j * G + i]; I[(j + 1) * (G + 1) + i + 1] = I[j * (G + 1) + i + 1] + r; } t.woods = new Uint8Array(G * G); t.near = new Float32Array(G * G); for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) { const a = Math.max(0, i - 4), b = Math.min(G, i + 5), c = Math.max(0, j - 4), d = Math.min(G, j + 5); const v = (I[d * (G + 1) + b] - I[c * (G + 1) + b] - I[d * (G + 1) + a] + I[c * (G + 1) + a]) / ((b - a) * (d - c)); t.near[j * G + i] = v; t.woods[j * G + i] = v > .8 && !t.roof[j * G + i] ? 1 : 0; } }
  await ask('set', { z, top: t.top, base: t.base, tc: t.tc, tu: t.tu, cov: t.cov, roof: t.roof }); return T0 = { k, S, t, z, cold: lowGround(z), months: {} };
}
// Low ground where cold air can gather on clear nights: 1 no pattern (nearly flat), 2 unlikely, 3 possible, 4 likely
function lowGround(z) {
  const n = G / 4, c = new Float32Array(n * n), out = new Uint8Array(G * G), R = D.cold.far / 20 / 2; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) c[j * n + i] = z[(4 * j + 2) * G + 4 * i + 2];
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { let a = 1e9, b = -1e9; for (let y = Math.max(0, j - R); y <= Math.min(n - 1, j + R); y++) for (let x = Math.max(0, i - R); x <= Math.min(n - 1, i + R); x++) { const v = c[y * n + x]; if (v < a) a = v; if (v > b) b = v; }
    for (let y = 4 * j; y < 4 * j + 4; y++) for (let x = 4 * i; x < 4 * i + 4; x++) { const q = (z[y * G + x] - a) / (b - a || 1); out[y * G + x] = b - a < D.cold.deep ? 1 : q < .25 ? 4 : q < .5 ? 3 : 2; } }
  return out;
}
async function run(m) { const R = await ready(); if (!R.months[m]) { const f = await ask('month', D.sun[m], leafT(m)); const keep = Object.keys(R.months); if (keep.length > 2) delete R.months[keep[0]]; R.months[m] = f; } return R; }

// ---------- litter: a usual depth in the woods, changed near the places the student measured ----------
function litter(R) {
  load(); const S = app.S, my = app.mPerLat, mx = app.mPerLon(S.lat), P = pts.map(p => ({ ...p, x: (p.lon - S.lon) * mx, y: (p.lat - S.lat) * my })).filter(p => Math.abs(p.x) < 1300 && Math.abs(p.y) < 1300), key = R.k + '|' + now + '|' + pts.map(p => [p.t, p.d, p.c].join()).join(';'); if (lit && lit.key === key) return lit;
  const n = G * G, W = R.t.woods, dep = new Float32Array(n), cov = new Float32Array(n), covLo = new Float32Array(n), covHi = new Float32Array(n), near = new Uint8Array(n), U = D.litter; for (let i = 0; i < n; i++) if (W[i]) { dep[i] = U.month[now][1]; cov[i] = covLo[i] = covHi[i] = 1; }
  const own = P.map(p => { const q = cellAt(p.x, p.y); return q < 0 ? 0 : W[q]; });
  if (P.length) for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) { const q = j * G + i, x = i * 5 - 1197.5, y = j * 5 - 1197.5; let w = 1 / 2500, a = w * dep[q], b = w * cov[q], lo = b, hi = b, hit = 0; P.forEach((p, k) => { if (own[k] !== W[q]) return; const d2 = (x - p.x) ** 2 + (y - p.y) ** 2; if (d2 > 22500) return; const v = 1 / (d2 + 25); w += v; a += v * p.d; b += v * p.c; lo += v * (p.r ? p.r[0] : p.c); hi += v * (p.r ? p.r[1] : p.c); if (d2 < 2500) hit = 1; }); if (w > 1 / 2500) { dep[q] = a / w; cov[q] = b / w; covLo[q] = lo / w; covHi[q] = hi / w; near[q] = hit; } }
  return lit = { key, dep, cov, covLo, covHi, near, n: P.length };
}
const pass = (dep, cov, dens) => 1 - cov + cov * Math.exp(-D.litter.k * dep * dens * 1e4);      // dens in g per cm3, k in m2 per g

// ---------- what follows from the light ----------
const lerp = (T, v) => { for (let i = 1; i < T.length; i++) if (v <= T[i][0]) { const [a, b] = T[i - 1], [c, d] = T[i]; return b + (d - b) * (v - a) / (c - a); } return T[T.length - 1][1]; };
const blocked = (a, o) => o > 0 ? clamp(1 - a / o, 0, 1) : 0;
const erf = x => { const t = 1 / (1 + .3275911 * Math.abs(x)), y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - .284496736) * t + .254829592) * t * Math.exp(-x * x); return x < 0 ? -y : y; }, below = (t, sd) => .5 * (1 + erf((D.temp.zero - t) / sd / Math.SQRT2));
function drying(i, m, F, L, rew) {      // days for the surface to use up its easily lost water: [low, middle, high]
  const [rs, rl, ae] = D.et[m], sh = T0 && T0.t.near ? T0.t.near[i] : 0, W = D.etMicro[m], E0 = (F[3][i] / D.level[m]) * rs + rl + ae, mass = d => L.dep[i] * d * 1e4, one = (kc, sun, cov, dens, w) => Math.max(.02, kc * Math.max(.05, E0 + sh * w) * (1 - lerp(D.dry.shade, blocked(F[sun][i], F[3][i]))) * (1 - cov[i] * lerp(D.dry.litter, mass(dens))));
  const hi = one(D.dry.kc[1], 2, L.covLo, D.litter.dens[0], W[1]), lo = one(D.dry.kc[0], 0, L.covHi, D.litter.dens[1], W[0]), a = rew[0] / hi, b = rew[1] / lo; return [a, Math.sqrt(a * b), b];
}
function warmth(i, m, F) {      // soil temperature at 5 cm: [low, middle, high]
  const Q = D.temp, s = clamp(blocked(F[1][i], F[3][i]) / D.forestShade[m], 0, 1), d = (Q.open[m] - Q.forest[m]) * s, dx = F[3][i] - D.level[m], sl = [Q.slope[0] * dx, Q.slope[1] * dx], a = Math.min(Q.open[m], Q.farm[m]) - d, b = Math.max(Q.open[m], Q.farm[m]) - d; const low = T0 && T0.cold && T0.cold[i] === 4 ? D.cold.night / 2 : 0; return [a + Math.min(...sl) - low, Q.open[m] - d + (sl[0] + sl[1]) / 2, b + Math.max(...sl)];
}
const act = (t, q) => Math.pow(q, (t - D.temp.open[6]) / 10), textures = new Map();
// Texture of the top layer, from the first soil of the map unit that has layers. null: none listed. 0: water or a pit, which gets no texture.
function rewAt(x, y) {
  const m = app.muAt(x, y); if (!m) return null; if (textures.has(m)) return textures.get(m);
  let o = null; if (/water|^pits?\b|^mines/i.test(m.name || '')) o = 0; else for (const [n, c] of (m.comps || []).entries()) { const h = c.hz && c.hz[0], t = h ? String(h[3] || '').toLowerCase() : '', k = t && Object.keys(D.dry.rew).sort((a, b) => b.length - a.length).find(q => t.includes(q)); if (k) { o = { k, r: D.dry.rew[k], from: n ? c.n || '' : '' }; break; } }
  textures.set(m, o); return o;
}
// The same on every 10 m square; a square without a texture takes the nearest soil that has one, up to 500 m away, and keeps that soil's name
function topsoil() {
  const n = G / 2, a = new Array(n * n); let q = [];
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const p = j * n + i; a[p] = rewAt(i * 10 - 1195, j * 10 - 1195); if (a[p]) q.push([p, p]); }
  const src = new Map(), d2 = (p, s) => (p % n - s % n) ** 2 + (Math.floor(p / n) - Math.floor(s / n)) ** 2, best = new Map();
  while (q.length) { const w = []; for (const [p, s] of q) { const x = p % n, y = Math.floor(p / n); for (const [u, v] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const X = x + u, Y = y + v; if (X < 0 || Y < 0 || X >= n || Y >= n) continue; const t = Y * n + X; if (a[t] !== null) continue; const e = d2(t, s); if (e > 2500 || (best.has(t) && best.get(t) <= e)) continue; best.set(t, e); src.set(t, s); w.push([t, s]); } } q = w; }
  for (const [t, s] of src) { const m = app.muAt(s % n * 10 - 1195, Math.floor(s / n) * 10 - 1195), c = m.comps.find(z => z.hz && z.hz[0]); a[t] = { k: a[s].k, r: a[s].r, from: a[s].from || (c && c.n) || m.name, far: 1 }; }
  return i => a[Math.floor(i / G / 2) * n + Math.floor(i % G / 2)];
}
const days = v => v < 1 ? 'under 1' : String(Math.round(v)), deg = v => v.toFixed(0), pc = v => String(Math.round(v * 100));
const RAMP = { sun: ['#33270f', '#5c4314', '#87611a', '#b38222', '#dca52f', '#fbd15c'], dry: ['#d6e9f5', '#a9cfe8', '#77b0d8', '#4a8dc2', '#2a68a0', '#164672'], temp: ['#f6dcd0', '#efb79f', '#e18e70', '#c96548', '#a3432c', '#742a1b'], life: ['#e5e0f2', '#c5bbe2', '#a294cd', '#7f6db5', '#5f4b99', '#402f75'], wind: ['#3b4a2f', '#5f7547', '#8fa86b', '#c0d09c', '#eef2dc'], lit: ['#efe3d0', '#d9bd92', '#bb9259', '#916a35', '#644619'] };
const bins = (cuts, unit) => cuts.map((c, i) => i ? `${c} to ${cuts[i + 1] ?? ''}` : `Under ${cuts[1]}`).map((t, i) => (i === cuts.length - 1 ? `Over ${cuts[i]}` : t) + (unit ? ' ' + unit : ''));
const steps = (cuts, ramp, unit) => { const t = bins(cuts, unit); return { cls: t.map((n, i) => [n, ramp[i]]), of: v => { let k = 0; while (k + 1 < cuts.length && v >= cuts[k + 1]) k++; return k; } }; };
const off = (m, k) => 1 + k * D.levelSd[m] / D.level[m];      // sunny and cloudy years: one standard deviation between years
let close = false;      // the whole map differs by less than the error
const spread = (a, b, sizes, ramp) => { const z = sizes.find(q => Math.ceil(b / q) - Math.floor(a / q) <= 6) || sizes[sizes.length - 1], from = Math.floor(a / z) * z, n = Math.max(2, Math.min(6, Math.ceil(b / z) - Math.floor(a / z))), f = v => String(+v.toFixed(1)); return { cls: Array.from({ length: n }, (_, k) => [`${f(from + k * z)} to ${f(from + k * z + z)}`, ramp[Math.round(k * 5 / (n - 1))]]), of: v => clamp(Math.floor((v - from) / z), 0, n - 1) }; };
const KIND = {
  sun: { n: 'Sunlight at the ground', u: 'MJ per square meter a day', make: () => steps([0, 1, 3, 6, 10, 15], RAMP.sun), v: (i, m, F) => F[1][i], say: (i, m, F) => [`${mj(F[0][i] * off(m, -1), F[2][i] * off(m, 1))} MJ a day`, `${span(100 * Math.min(1, F[0][i] / D.level[m]), 100 * F[2][i] / D.level[m], v => String(Math.round(v)))}% of level open ground`] },
  soil: { n: 'Light under the litter', u: 'MJ per square meter a day', make: () => steps([0, .1, 1, 3, 6, 10], RAMP.sun), v: (i, m, F, L) => F[1][i] * pass(L.dep[i], L.cov[i], D.litter.densMid), say: (i, m, F, L) => [`${mj(F[0][i] * off(m, -1) * pass(L.dep[i], L.covHi[i], D.litter.dens[1]), F[2][i] * off(m, 1) * pass(L.dep[i], L.covLo[i], D.litter.dens[0]))} MJ a day`, L.near[i] ? `Under ${L.dep[i].toFixed(1)} cm of litter, measured nearby` : L.cov[i] > 0 ? `If litter is ${L.dep[i].toFixed(1)} cm deep. Not measured here` : 'No litter counted here'] },
  grass: { n: 'Enough light for grass', u: 'Plant light, mol per square meter', make: () => ({ cls: [['Too dark for lawn grass', '#4b4a45', 'too dark'], ['Tall fescue may grow', '#a8c99a', 'fescue'], ['Zoysia may grow too', '#5f9e57', '+ zoysia'], ['Bermuda may grow too', '#1f6b2c', '+ bermuda']], of: v => { const z = D.grass.zoysia[now], b = D.grass.bermuda[now]; return v < 8.8 ? 0 : !z || v < z ? 1 : v < b ? 2 : 3; } }), v: (i, m, F) => F[1][i] * D.par[1], say: (i, m, F) => { const z = D.grass.zoysia[m], b = D.grass.bermuda[m]; return [`${span(F[0][i] * off(m, -1) * D.par[0], F[2][i] * off(m, 1) * D.par[2])} mol a day`, z ? `Least needed: fescue 8.8, zoysia ${num(z)}, bermuda ${num(b)}` : 'Tall fescue needs at least 8.8']; } },
  dry: { n: 'Days for the surface to dry', u: 'Days without rain, after a soaking rain', make: () => steps([0, 2, 4, 7, 14, 30], RAMP.dry), v: (i, m, F, L, r) => r ? drying(i, m, F, L, r.r)[1] : NaN, say: (i, m, F, L, r) => { if (!r) return r === 0 ? ['No drying time', 'Water or a pit'] : ['No data here', 'The soil survey gives no surface texture nearby']; const d = drying(i, m, F, L, r.r), w = d[1] > D.gap[m] ? `Rain usually returns in ${D.gap[m]} days` : ''; return [`${d[0] > 30 ? 'Over 30' : `${days(d[0])} to ${d[2] > 30 ? 'over 30' : days(d[2])}`} days`, [w, r.from ? `${w ? 'Texture' : 'Surface texture'}: ${r.from}${r.far ? ', nearest soil' : ''}` : ''].filter(Boolean).join('. ')]; } },
  temp: { n: 'Soil temperature at 5 cm', u: '°C, average for the month', make: (a, b) => { close = b - a < 2; return spread(a, b, [.5, 1, 2, 5], RAMP.temp); }, v: (i, m, F) => warmth(i, m, F)[1], say: (i, m, F) => { const t = warmth(i, m, F); return [`${deg(t[0])} to ${deg(t[2])} °C`, close ? 'Colors show differences smaller than the error' : T0.cold[i] === 4 ? 'Low ground: cold air can make nights cooler' : '']; } },
  life: { n: 'Biological activity', u: '% of open ground in July, if the soil is moist', make: (a, b) => spread(a, b, [2, 5, 10, 20], RAMP.life), v: (i, m, F) => 100 * act(warmth(i, m, F)[1], D.temp.q10[1]), say: (i, m, F) => { const t = warmth(i, m, F), s = D.temp.sd[m], a = act(t[0], D.temp.q10[2]), b = act(t[2], D.temp.q10[0]), z = [30 * below(t[2], s[0]), 30 * below(t[0], s[1])].sort((p, q) => p - q); return [`${pc(a)} to ${pc(b)}%`, z[1] < .5 ? 'No days below biological zero' : `Below biological zero ${span(z[0], z[1], v => String(Math.round(v)))} days a month`]; } },
  wind: { n: 'Wind shelter', u: '% of the wind in open ground', make: () => steps([0, 45, 60, 75, 90], RAMP.wind), v: i => 100 * (1 - T0.t.near[i] * (1 - D.wind[now][1])), say: (i, m) => { const n = T0.t.near[i], c = `Crowns cover ${pc(n)}% of the ground nearby`; return [n < .05 ? 'Open to the wind' : `${span(100 * (1 - n * (1 - D.wind[m][0])), 100 * (1 - n * (1 - D.wind[m][2])), v => String(Math.round(v)))}%`, c]; } },
  cold: { n: 'Cold air on clear nights', u: '', make: () => ({ cls: [['Too flat to tell', '#8f9aa3', 'too flat'], ['Unlikely to gather', '#dfe7ee', 'unlikely'], ['May gather', '#8db4d6', 'may gather'], ['Likely to gather', '#2c5f99', 'likely']], of: v => v - 1 }), v: i => T0.cold[i], say: i => [['', 'Too flat to tell', 'Unlikely to gather', 'May gather', 'Likely to gather'][T0.cold[i]], ['', 'Less than 6 m of height change nearby', 'High ground: cold air drains away', 'Lower ground', 'Low ground'][T0.cold[i]]] },
  lit: { n: 'Litter depth', u: 'cm', make: () => { const q = steps([0, .5, 1, 2, 4], RAMP.lit); return { cls: [['Not measured', '#8f9aa3', 'not measured'], ...q.cls], of: v => v < 0 ? 0 : 1 + q.of(v) }; }, v: (i, m, F, L) => L.near[i] ? L.dep[i] : -1, say: (i, m, F, L) => L.near[i] ? [`${L.dep[i].toFixed(1)} cm`, 'From what you measured nearby'] : ['Not measured here', L.dep[i] ? `In woods usually ${D.litter.month[now][0]} to ${D.litter.month[now][2]} cm this month. Counted as ${D.litter.month[now][1]}` : 'Counted as none'] } };

function paint(R) {
  const S = app.S, F = R.months[now], L = litter(R), K = KIND[what], n = G * G, cells = new Uint8Array(n), near = new Map();
  const rx = what === 'dry' ? topsoil() : null;
  const val = new Float32Array(n); let a = Infinity, b = -Infinity; for (let i = 0; i < n; i++) { const v = val[i] = R.t.roof[i] ? NaN : K.v(i, now, F, L, rx && rx(i)); if (v < a) a = v; if (v > b) b = v; }
  const c = K.make(a, b); for (let i = 0; i < n; i++) cells[i] = R.t.roof[i] ? 1 : val[i] === val[i] ? 2 + c.of(val[i]) : 0;
  const cls = [['No data here', '#d9d2c8'], ['Building', '#8b8b8b'], ...c.cls], P = G * 2, cv = document.createElement('canvas'), one = document.createElement('canvas'); one.width = one.height = G; cv.width = cv.height = P; const g = one.getContext('2d'), im = g.createImageData(G, G), rgb = cls.map(q => [1, 3, 5].map(k => parseInt(q[1].substr(k, 2), 16)));
  for (let i = 0; i < n; i++) { const p = ((G - 1 - Math.floor(i / G)) * G + i % G) * 4, q = rgb[cells[i]]; im.data[p] = q[0]; im.data[p + 1] = q[1]; im.data[p + 2] = q[2]; im.data[p + 3] = 255; } g.putImageData(im, 0, 0);
  const q = cv.getContext('2d'); q.imageSmoothingEnabled = false; q.drawImage(one, 0, 0, P, P); q.drawImage(one, 1, -1, P, P);      // the app lays the picture half a cell to the south-west
  made = { S, R, F, L, cells, cls, m: now, what, rx }; const me = made, at = (x, y) => said(cellAt(x, y), me)[0];
  tone = { id: 'sunlight', name: `${K.n}, ${MON[now]}`, pic: cv, key: cls, at, tag: (x, y) => { const i = cellAt(x, y); return i < 0 ? 'No data here' : cls[cells[i]][0]; } }; app.tint(tone);
}
function said(i, q = made) { if (i < 0) return ['No data here', '']; if (q.R.t.roof[i]) return ['Building', '']; return KIND[q.what].say(i, q.m, q.F, q.L, q.rx ? q.rx(i) : null); }      // [value, what goes with it]
const ours = () => !!tone && app.opt.by === 'tint' && !!app.LAND.tint && app.LAND.tint[1] === tone.key;

async function show() {
  const my = ++job; busy = 'Working out the light…'; if (app.open === 'sunlight') page();
  try { await climate(); if (!some().includes(what)) what = 'cold'; const R = await run(now); if (my !== job) return; busy = ''; paint(R); }
  catch (e) { if (my !== job) return; if (e.message === 'moved') return show(); busy = 'The map did not load. Check your signal and try again.'; app.note('ERROR sunlight: the map was not made'); }
  if (app.open === 'sunlight') page();
}
const spot = () => app.aimed || app.eye;
function under() { if (busy || !made) return esc(busy || 'Working out the light…'); const p = spot(), t = said(cellAt(p.x, p.y)); return `<span style="display:block;white-space:nowrap">${app.aimed ? 'Under the circle' : 'Where you stand'}: <b>${esc(t[0])}</b></span><small style="display:block;height:18px;font-size:12.5px;line-height:18px;color:var(--mut);white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(t[1])}</small>`; }
// The key is one strip of colors, so the sheet stays below the circle it describes
function keyRow() {
  if (busy || !made) return ''; const e = app.eye, on = new Set(); for (let y = -500; y <= 500; y += 10) for (let x = -500; x <= 500; x += 10) { const i = cellAt(e.x + x, e.y + y); if (i >= 0) on.add(made.cells[i]); }
  const has = [...on].filter(q => q > 1), a = Math.min(...has), b = Math.max(...has), chip = (c, t) => `<span style="white-space:nowrap"><i style="display:inline-block;width:10px;height:10px;border-radius:3px;margin:0 4px 0 8px;background:${c}"></i>${t}</span>`, extra = (on.has(1) ? chip(made.cls[1][1], 'Building') : '') + (on.has(0) ? chip(made.cls[0][1], 'No data') : '');
  return `${app.H >= 600 ? `<div style="display:flex;justify-content:space-between;font-size:12.5px;line-height:18px;margin:4px 0 0;color:var(--mut);white-space:nowrap"><span>${esc(KIND[what].u)}</span><span>${extra}</span></div>` : ''}${has.length ? `<div data-key style="display:flex;gap:2px;margin:4px 0 0">${made.cls.slice(a, b + 1).map(q => `<span style="flex:1;min-width:0;max-width:110px;font-size:12px;line-height:16px;text-align:center;white-space:nowrap"><i style="display:block;height:12px;border-radius:3px;margin-bottom:2px;background:${q[1]}"></i>${esc(q[2] || q[0].toLowerCase())}</span>`).join('')}</div>` : ''}`;
}
const SEL = 'font:600 15px inherit;color:#f5f5f5;background:#2a2a2a;border:1px solid var(--line);border-radius:10px;padding:8px 6px;min-height:44px;width:100%;min-width:0;text-overflow:ellipsis';
function page() {
  const opt = (v, t, on) => `<option value="${v}"${on ? ' selected' : ''}>${t}</option>`;
  app.sheetUp('sunlight', { t: 'Sunlight and soil life', s: far > 500 ? 'No sunlight numbers are stored near here' : far > 150 && D ? `Rough: numbers for ${D.town}, ${Math.round(far)} km away` : made && made.R.t.none[cellAt(app.eye.x, app.eye.y)] ? 'No tree map here: trees are left out' : made && made.R.t.sat && made.R.t.sat[cellAt(app.eye.x, app.eye.y)] ? 'Rough: trees from satellite' : 'Calculated from lidar, slope and sun', me: page, back: () => (app.home.maps || app.home.soil)(), info: about(),
    body: `<div style="display:grid;grid-template-columns:minmax(0,1fr) 124px;gap:8px;margin:0 0 6px"><select id="snW" aria-label="Map" style="${SEL}">${some().map(k => opt(k, KIND[k].n, k === what)).join('')}</select><select id="snM" aria-label="Month" style="${SEL}">${MON.map((t, i) => opt(i, t, i === now)).join('')}</select></div><p class="aim" id="snV" style="margin:0!important;white-space:normal;line-height:20px">${under()}</p>${keyRow()}`,
    bar: [['Measure litter', () => litterPage()], ...(far > 500 ? [] : [['Year chart', yearPage]]), ...(app.tool && app.hasTool?.('sunenergy') ? [['Sun energy', () => app.tool('sunenergy', { month: now, back: page })]] : [])],
    on: el => { el.querySelector('#snW').onchange = e => { what = e.target.value; app.note('sunlight map ' + what); if (T0 && T0.months[now] && T0.S === app.S && !busy) { paint(T0); page(); } else show(); }; el.querySelector('#snM').onchange = e => { now = +e.target.value; app.note('sunlight month ' + (now + 1)); show(); }; } });
}

// ---------- one place through the year ----------
async function yearPage() {
  const p = { ...spot() }, i = cellAt(p.x, p.y); if (i < 0 || !made || busy) return app.say(busy || 'Aim the circle at closer ground.', 3000); if (made.R.t.roof[i]) return app.say('That is a building. Aim at the ground.', 3000);
  const aimed = !!app.aimed; let Y; try { await ready(); Y = await ask('year', i % G, Math.floor(i / G), D.sun, MON.map((_, m) => leafT(m))); } catch (e) { app.note('ERROR sunlight year'); return app.say('That did not work. Try again.', 3000); }
  chart = Y; const W = 360, H = 172, x0 = 26, y0 = 144, top = 27, sx = (W - x0 - 4) / 12, sy = (y0 - 14) / top, y = v => y0 - v * sy; let pick = now;
  const words = m => { const a = Y[m]; return `<b>${MON[m]}: ${span(a[0] * off(m, -1), a[2] * off(m, 1))} MJ a day</b> at the ground. ${num(a[3])} with no trees.`; };
  const svg = m => `<svg viewBox="0 0 ${W} ${H}" style="display:block;width:100%;height:auto" role="img" aria-label="Sunlight at the ground in each month">${[0, 10, 20].map(v => `<line x1="${x0}" x2="${W}" y1="${y(v)}" y2="${y(v)}" stroke="#fff" stroke-opacity="${v ? .12 : .4}"/><text x="${x0 - 5}" y="${y(v) + 4}" fill="#b4b4b4" font-size="12" text-anchor="end">${v}</text>`).join('')}${Y.map((a, k) => { const x = x0 + k * sx, h = Math.max(1, y0 - y(a[1])), r = Math.min(4, h), w = sx - 6, c = x + sx / 2; return `<path d="M${x + 3} ${y0}v${-(h - r)}q0 ${-r} ${r} ${-r}h${w - 2 * r}q${r} 0 ${r} ${r}v${h - r}z" fill="#dca52f"${k === m ? '' : ' opacity=".6"'}/><path d="M${c} ${y(a[0] * off(k, -1))}V${y(a[2] * off(k, 1))}" stroke="#f5f5f5" stroke-width="2"/><path d="M${x + 2} ${y(a[3])}h${sx - 4}" stroke="#8fc3e8" stroke-width="2"/><text x="${c}" y="${y0 + 17}" fill="${k === m ? '#fff' : '#b4b4b4'}" font-size="12" text-anchor="middle">${MON[k][0]}</text><rect data-k="${k}" x="${x}" y="0" width="${sx}" height="${H}" fill="transparent"/>`; }).join('')}</svg>`;
  app.sheetUp('sunlight year', { need: 360, t: 'Sunlight through the year', s: aimed ? 'Under the circle' : 'Where you stand', back: page, me: null, info: about(), body: `<p class="note" style="margin:0 0 4px">MJ per square meter a day. <span style="color:#dca52f">■</span> At the ground <span style="color:#8fc3e8">▬</span> No trees</p><div id="snC">${svg(pick)}</div><p id="snY" style="margin:6px 0 0">${words(pick)}</p>`,
    on: el => { const c = el.querySelector('#snC'); c.onclick = e => { const r = e.target.closest('[data-k]'); if (!r) return; pick = +r.dataset.k; c.innerHTML = svg(pick); el.querySelector('#snY').innerHTML = words(pick); }; } });
  app.note('sunlight through the year');
}

// ---------- litter where the student stands ----------
let form = null;
async function litterPage(keep) {
  if (!keep) form = { d: null, c: null, r: null, by: '' }; const f = form, cam = typeof app.groundCover === 'function' && app.camOn, dep = f.c !== null && f.c < .02 && !f.d ? 'No leaves' : f.d === null ? 'Not measured' : f.d + ' cm', cover = f.c === null ? 'Not set' : `${pc(f.r[0])} to ${pc(f.r[1])}% covered`;
  const card = app.camOn && app.motion && (app.tools || []).includes('litterdepth'), hand = [['Bare', 0, [0, .1]], ['Patchy', .5, [.25, .75]], ['Covered', .95, [.9, 1]]];
  app.sheetUp('sunlight litter', { need: 340, t: 'Litter on the ground', s: 'Dead leaves on the soil where you stand', back: () => made ? page() : app.home.maps(), me: () => litterPage(true), info: `<p>Part the leaves with your fingers until you see soil. Stand a 5 by 3 inch card on the soil, tall side up, and push the leaves back against it. The camera reads how much of the card they hide. A ruler works too: read the top of the leaves.</p><p>One layer of oak leaves, 25 g per square meter, lets about 60% of the light through. A layer 1 cm deep lets through 2% or less. So the share of the ground that is covered matters most.</p>${about()}`,
    body: `<p style="margin:0 0 6px">${cam ? `Point the phone straight down at the ground, then read it.` : 'How much of the ground do the leaves cover?'} <b>${cover}</b></p><div class="bar" style="padding:0;margin:0 0 12px">${cam && !f.hand ? '<button id="lcR" class="go">Read the ground</button><button id="lcH">Set by eye</button>' : hand.map((h, i) => `<button data-h="${i}" aria-pressed="${f.by === 'eye' && f.c === h[1]}">${h[0]}</button>`).join('')}</div><p style="margin:0 0 6px">Depth of the leaves${card ? '' : ', with a ruler'}. <b>${dep}</b></p><div class="bar" style="padding:0;margin:0">${card ? '<button id="ldC" style="flex:2">Read it from a card</button>' : ''}<button id="ldM" aria-label="Less deep">−</button><button id="ldP" aria-label="Deeper">+</button></div>`,
    bar: [['Save and update the maps', () => litterSave(), false, true]],
    on: el => { const g = i => el.querySelector('#' + i), again = () => litterPage(true); el.querySelectorAll('[data-h]').forEach(b => b.onclick = () => { const h = hand[+b.dataset.h]; f.c = h[1]; f.r = h[2]; f.by = 'eye'; if (!h[1]) f.d = 0; else if (f.d === 0) f.d = null; again(); });
      g('ldM').onclick = () => { f.d = Math.max(0, (f.d === null ? D.litter.month[now][1] : f.d) - .5); f.d = Math.round(f.d * 2) / 2; again(); }; g('ldP').onclick = () => { f.d = f.d === null ? 1 : Math.min(30, f.d + .5); again(); };
      if (g('ldC')) g('ldC').onclick = () => app.tool('litterdepth', { done: cm => { form = f; if (cm !== null) f.d = Math.round(cm * 10) / 10; litterPage(true); } }); if (g('lcH')) g('lcH').onclick = () => { f.hand = 1; again(); }; if (g('lcR')) g('lcR').onclick = () => readGround(); } });
}
async function readGround() {
  const v = app.video(), f = form; if (app.videoReady) await app.videoReady(); if (form !== f) return; if (!v || !v.videoWidth) return app.say('The camera is not ready yet.', 3000); if (app.V && app.V.f[2] > -.7) return app.say('Point the phone straight down at the ground.', 3000); app.say('Reading the ground…', 8000); const c = document.createElement('canvas'), k = Math.min(1, 640 / Math.max(v.videoWidth, v.videoHeight)); c.width = Math.round(v.videoWidth * k); c.height = Math.round(v.videoHeight * k); c.getContext('2d').drawImage(v, 0, 0, c.width, c.height); let g = null; try { g = await app.groundCover(c); } catch (e) { app.note('ERROR ground cover'); }
  c.width = c.height = 0; if (form !== f || app.open !== 'sunlight litter') return; if (!g || g.unsure > .5) { f.hand = 1; app.say('The camera can’t tell leaves from soil here. Set it by eye.', 4500); return litterPage(true); } f.c = clamp(g.litter, 0, 1); f.r = g.litterRange ? g.litterRange.map(q => clamp(q, 0, 1)) : [f.c, clamp(f.c + (g.unsure || 0), 0, 1)]; f.by = 'camera'; if (f.c < .02) f.d = 0; else if (f.d === 0) f.d = null; app.say('', 0); app.note('litter read by camera'); litterPage(true);
}
function litterSave() {
  const f = form; if (f.c === null) return app.say('First set how much of the ground is covered.', 3000); const guess = f.d === null; load(); const S = app.S, e = app.eye; pts.push({ t: Date.now(), lat: +(S.lat + e.y / app.mPerLat).toFixed(6), lon: +(S.lon + e.x / app.mPerLon(S.lat)).toFixed(6), d: guess ? D.litter.month[now][1] : f.d, c: f.c, r: f.r, by: f.by, guess }); save(); form = null; app.note('litter saved, ' + f.by + (guess ? ', usual depth' : ', depth measured')); app.say(guess ? 'Saved with the usual depth for woods. The maps now use it nearby.' : 'Saved on this phone. The maps now use it nearby.', 4000); if (what === 'sun' || what === 'grass' || what === 'temp' || what === 'life') what = far > 500 ? 'lit' : 'soil'; if (T0 && T0.months[now] && T0.S === app.S) { paint(T0); page(); } else show();
}

function about() {
  if (!D) return ''; const w = T0 && T0.t.when.length ? T0.t.when.join(' and ') : ''; const by = { sun: ['sun', 'lidar', 'leaf', 'under'], soil: ['litter', 'depth'], grass: ['grass', 'par'], dry: ['dry', 'rew', 'shade', 'wind', 'gap'], temp: ['temp', 'slope', 'cold'], life: ['q10', 'zero', 'temp'], wind: ['wind'], cold: ['cold'], lit: ['depth'] }[what], sat = T0 && T0.t.sat; if (sat) by.push('cover');
  const own = D.say && D.say[what], own2 = own ? [own].concat(D.about[what].slice(1)) : D.about[what], place = what === 'cold' || what === 'lit' || what === 'wind' || !D.town ? '' : `<p>Sunlight, air and leaf timing are for ${D.town}${far > 80 ? `, ${Math.round(far)} km away. That is the nearest place with values, so this is rough` : ''}. High ground is cooler than the towns, and that is not counted.</p>`;
  return `${own2.map(t => `<p>${t}</p>`).join('')}${place}<p>${w ? `Trees come from lidar flown ${w}. Trees cut or planted since then are not in it.${/201[12]/.test(w) ? ' Beside houses that map mixes roofs and trees, so trust it most in woods and on open ground.' : ''}` : sat ? '' : 'No tree map is stored here, so only slope and hills are counted.'}${sat ? ' Where no lidar map is stored, trees come from a satellite map of tree cover. It has 30 m squares and misses small groups of trees. Lidar of southwest Tennessee was used to turn cover into light. Against lidar in Jackson and Maryville, light through bare trees was off by about 14% of open light on one square, and read 3 to 4% too bright on average. Buildings are not counted there.' : ''}</p>${D.src.filter(s => by.includes(s[0])).map(s => `<p>${s[1]} <a href="${s[3]}" target="_blank" rel="noopener">${s[2]}</a></p>`).join('')}`;
}
return {
  async open(k) { if (k === 'litter') { await climate(); return litterPage(); } if (k && KIND[k]) what = k; if (made && made.S === app.S && made.m === now && made.what === what && ours() && T0.k === sig(app.S)) return page(); app.say(''); app.sheetUp('sunlight', { t: 'Sunlight and soil life', body: '<p>Working out the light…</p>', back: () => (app.home.maps || app.home.soil)() }); return show(); },
  draw() {
    if (made && made.S !== app.S && app.S.ready) { const on = ours(); made = null; T0 = lit = null; textures.clear(); if (on) app.tint(null); if (on || app.open === 'sunlight') show(); }
    if (app.open === 'sunlight' && !made && !busy && app.S.ready) show();
    if (app.open !== 'sunlight' || performance.now() - tick < 150) return; tick = performance.now(); const e = document.getElementById('snV'), t = under(); if (e && e.dataset.t !== t) { e.innerHTML = t; e.dataset.t = t; }
  },
  test: { lightModel, KIND, warmth, drying, litter, state: () => ({ D, made, T0, lit, chart }), set: d => { D = d; } }
};
};
