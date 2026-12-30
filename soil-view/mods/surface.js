/* Terrafirmalog: what covers the ground at each place, for the water and erosion models. One global, TerraSurface.
   Three sources, best first: (1) ground surveys by the student, only within the reach the student gave them, (2) EPA's 1 m land cover of the Memphis area, 2012, used only for paved ground and roofs, (3) the cover map each model already had.
   How a survey changes erosion: the cover, roughness and canopy equations of RUSLE2 (Science Documentation, equations 6.2, 6.6, 6.26). They are used as a ratio to the usual cover, so a place without a survey keeps its value.
   Surveys stay on this phone (localStorage groundPts). Nothing here has been checked against measured erosion at Eron's sites. */
(root => {
'use strict';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), KEY = 'groundPts', B = 'https://enviroatlas.epa.gov/arcgis/rest/services/Supplemental/Landcover_AllCommunities/ImageServer/exportImage';
const RGB = [[84, 117, 168, 1], [255, 0, 0, 2], [210, 205, 192, 3], [38, 115, 0, 4], [205, 170, 102, 5], [137, 205, 102, 6], [255, 211, 127, 7], [207, 139, 23, 7], [200, 230, 248, 8], [100, 179, 213, 8]], NAME = ['', 'water', 'paved or roof', 'bare soil', 'trees', 'shrubs', 'grass', 'farmland', 'wetland'];
const PX = 1200;                                  // squares along one side: 2 m each
let M = null;                                     // { S, half, a } or { S, wait } or { S, none }
function load(app) {
  const S = app.S; if (!S || S.lat == null || typeof document === 'undefined') return Promise.resolve(false); if (M && M.S === S && (M.a || M.none)) return Promise.resolve(!!M.a); if (M && M.S === S && M.wait) return M.wait;
  const m = M = { S, half: app.HALF }, dx = app.HALF / app.mPerLon(S.lat), dy = app.HALF / app.mPerLat, u = `${B}?bbox=${[S.lon - dx, S.lat - dy, S.lon + dx, S.lat + dy].map(v => v.toFixed(6)).join()}&bboxSR=4326&imageSR=4326&size=${PX},${PX}&format=png8&interpolation=RSP_NearestNeighbor&renderingRule=${encodeURIComponent('{"rasterFunction":"None"}')}&f=image`;
  m.wait = (async () => {
    const c = new AbortController(), k = setTimeout(() => c.abort(), 20000);
    try {
      const r = await fetch(u, { signal: c.signal, referrerPolicy: 'no-referrer', credentials: 'omit' }); if (!r.ok || !/^image/.test(r.headers.get('content-type') || '')) throw new Error('answer ' + r.status);
      const im = await createImageBitmap(await r.blob(), { colorSpaceConversion: 'none' }), cv = document.createElement('canvas'); cv.width = cv.height = PX; const g = cv.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0); const d = g.getImageData(0, 0, PX, PX).data, a = new Uint8Array(PX * PX); let n = 0;
      for (let i = 0; i < a.length; i++) { const o = 4 * i; if (d[o + 3] < 128) continue; let b = 900, q = 0; for (const v of RGB) { const e = (d[o] - v[0]) ** 2 + (d[o + 1] - v[1]) ** 2 + (d[o + 2] - v[2]) ** 2; if (e < b) { b = e; q = v[3]; } } a[i] = q; if (q) n++; }
      if (n < a.length * .02) { m.none = true; app.note('surface map: none for this place'); return false; } m.a = a; app.note(`surface map: loaded, ${Math.round(100 * a.reduce((s, v) => s + (v === 2), 0) / n)}% paved or roof`); return true;
    } catch (e) { m.none = true; setTimeout(() => { if (M === m) M = null; }, 60000); app.note('surface map did not load: ' + String(e && e.message || e).slice(0, 60)); return false; } finally { clearTimeout(k); m.wait = null; }
  })(); return m.wait;
}
const mapped = (app, x, y) => { if (!M || !M.a || M.S !== app.S) return 0; const i = Math.floor((x + M.half) / (2 * M.half) * PX), j = Math.floor((M.half - y) / (2 * M.half) * PX); return i < 0 || j < 0 || i >= PX || j >= PX ? 0 : M.a[j * PX + i]; };

// ---------- the surveys. cover: whole percent that adds to 100. err: metres the place may be off. reach: metres round the point that the student says look the same ----------
const KINDS = ['litter', 'soil', 'plants', 'gravel', 'asphalt', 'concrete', 'brick'], HARD = ['asphalt', 'concrete', 'brick'];
const VEG = [['none', 'None', 0, 0], ['grass', 'Grass', .5, 0], ['herb', 'Herbs, ferns', 1.5, 0], ['shrub', 'Shrubs', 5, 0], ['sapling', 'Saplings', 10, 0], ['cane', 'Cane', 8, 0]];      // height the drops fall from, feet: chosen by us from the usual size, not measured
let P = null; const all = () => { if (P) return P; try { P = JSON.parse(localStorage.getItem(KEY) || '[]').filter(ok); } catch { P = []; } return P; }, save = () => { try { localStorage.setItem(KEY, JSON.stringify(P)); return true; } catch { return false; } };
const ok = p => p && [p.lat, p.lon, p.reach].every(Number.isFinite) && p.cover && KINDS.every(k => p.cover[k] == null || p.cover[k] >= 0);
const add = p => { if (!ok(p)) return false; all(); const id = Date.now().toString(36); P.push({ id, t: Date.now(), err: 3, ...p }); return save() ? id : false; }, remove = id => { all(); P = P.filter(p => p.id !== id); return save(); };
// The same spot again? Place alone can't tell, since two visits can lie meters apart. So the survey must also look alike: the same mix of covers (Bray-Curtis difference of 0.25 or less) and, where both were measured, a roughness within a factor of two. Both limits are ours
const bray = (a, b) => { let d = 0, s = 0; for (const k of KINDS) { d += Math.abs((a[k] || 0) - (b[k] || 0)); s += (a[k] || 0) + (b[k] || 0); } return s ? d / s : 1; };
function match(app, p) { let best = null; for (const q of near(app)) { const d = Math.hypot(q.x - p.x, q.y - p.y), lim = Math.max(5, 2.45 * Math.hypot(p.err || 3, q.err || 3)); if (d > lim) continue; const c = bray(p.cover, q.cover), r = p.rough > 0 && q.rough > 0 ? Math.abs(Math.log(p.rough / q.rough)) : 0; if (c <= .25 && r <= Math.LN2 && (!best || d < best.d)) best = { id: q.id, t: q.t, d, c, was: q }; } return best; }
function update(id, p) { all(); const q = P.find(o => o.id === id); if (!q) return false; const was = (q.was || []).concat([{ t: q.t, cover: q.cover, rough: q.rough, veg: q.veg, canopy: q.canopy }]).slice(-10); Object.assign(q, p, { lat: q.lat, lon: q.lon, id, t: Date.now(), was }); return save() ? id : false; }
const near = app => { const S = app.S, kx = app.mPerLon(S.lat); return all().map(p => ({ ...p, x: (p.lon - S.lon) * kx, y: (p.lat - S.lat) * app.mPerLat })).filter(p => Math.max(Math.abs(p.x), Math.abs(p.y)) < app.HALF); };
// the survey that speaks for a place: the nearest one that reaches it. Between two that both reach it, their distance shares them
function told(L, x, y) { let w = 0, o = null; for (const p of L) { const d = Math.hypot(p.x - x, p.y - y); if (d > p.reach) continue; const v = 1 / (.5 + d) ** 2; o = o || { hard: 0, bare: 0, gravel: 0, rough: 0, rw: 0, canopy: 0, n: 0, drop: 0 }; const c = p.cover, s = KINDS.reduce((a, k) => a + (c[k] || 0), 0) || 1; o.hard += v * HARD.reduce((a, k) => a + (c[k] || 0), 0) / s; o.bare += v * (c.soil || 0) / s; o.gravel += v * (c.gravel || 0) / s; if (p.rough > 0) { o.rough += v * p.rough; o.rw += v; } const g = VEG.find(q => q[0] === p.veg); o.canopy += v * (p.canopy || 0) / 100; o.drop += v * (g ? g[2] : 0); w += v; o.n++; } if (!o) return null; for (const k of ['hard', 'bare', 'gravel', 'canopy', 'drop']) o[k] /= w; o.rough = o.rw ? o.rough / o.rw : 0; return o; }

// Roughness that the phone app measured while the student walked, 1 m squares: { lat, lon, r (mm) }. It needs no height of the land, only the unevenness inside each square
const RK = 'groundRough'; let R = null; const roughAll = () => { if (R) return R; try { R = JSON.parse(localStorage.getItem(RK) || '[]').filter(p => p && [p.lat, p.lon, p.r].every(Number.isFinite)); } catch { R = []; } return R; };
function roughAdd(L) { const A = roughAll(), id = p => p.lat.toFixed(5) + ',' + p.lon.toFixed(5), m = new Map(A.map(p => [id(p), p])); let n = 0; for (const p of L) if ([p.lat, p.lon, p.r].every(Number.isFinite) && p.r >= 0 && p.r < 300) { m.set(id(p), { lat: +p.lat.toFixed(6), lon: +p.lon.toFixed(6), r: +p.r.toFixed(1) }); n++; } R = [...m.values()].slice(-3000); try { localStorage.setItem(RK, JSON.stringify(R)); } catch { } return n; }
const roughNear = app => { const S = app.S, kx = app.mPerLon(S.lat), o = new Map(); for (const p of roughAll()) { const x = (p.lon - S.lon) * kx, y = (p.lat - S.lat) * app.mPerLat; if (Math.max(Math.abs(x), Math.abs(y)) < app.HALF) o.set(Math.floor(x) + ',' + Math.floor(y), p.r); } return o; };
const roughAt = (app, x, y, m = roughNear(app)) => { let s = 0, n = 0; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const v = m.get((Math.floor(x) + i) + ',' + (Math.floor(y) + j)); if (v != null) { s += v; n++; } } return n ? s / n : 0; };

// ---------- RUSLE2 equations. cover in percent, roughness in mm, drop height in feet ----------
const USUAL = [0, 98, 95, 10], RA0 = .24, CT = [0, [.0001, .0009], [.0027, .0126], [.125, .212]], C0 = [.125, .45];      // usual ground cover of forest, pasture and plowed land, percent (ours). CT: their cover factors in time.js. C0: no cover at all, USDA Handbook 537, as in time.js (SRC.worn)
// b of equation 6.6 is set so that the usual cover gives CT and no cover gives C0. Forest 0.063 to 0.073, pasture 0.038 to 0.040; plowed 0.035, the middle of the usual range. Handbook 537 gives forest with 40 to 70% covered 0.003 to 0.009; this gives 0.002 to 0.014 at 55%
const BS = CT.map((c, i) => !c ? 0 : i === 3 ? [.035, .035] : c.map((v, h) => Math.log(C0[h] / v) / USUAL[i]));
const ground = (b, f, ra) => Math.exp(-b * f * Math.pow(RA0 / ra, .08)), roughF = ra => Math.exp(-.66 * (ra - RA0)), canopyF = (f, h) => 1 - f * Math.exp(-.1 * h);
// how many times the usual soil loss, [slow, fast]
function times(o, cover) {
  const soilShare = 1 - o.hard; if (soilShare < .02) return [0, 0]; const f = clamp(100 * (1 - o.bare / soilShare), 0, 100), u = USUAL[cover] || USUAL[1], ra = o.rough > 0 ? clamp(o.rough / 25.4, .1, 3) : RA0, c = o.canopy > 0 ? canopyF(o.canopy, o.drop) : 1;
  return (BS[cover] || BS[1]).map(b => ground(b, f, ra) / ground(b, u, RA0) * (o.rough > 0 ? roughF(ra) : 1) * c * soilShare);
}
// Runoff of a paved square against unpaved ground, for 50 mm of rain (USDA curve numbers). Only the fast case takes it, since the erosion model was not made for it
const runoff = (cn, p = 50) => { const s = 25400 / cn - 254, a = p - .2 * s; return a > 0 ? a * a / (p + .8 * s) : 0; }, PAVED = clamp(runoff(98) / Math.max(1, runoff(75)), 1, 10);

// What each 20 m square of the change model gets: g.cm = times the usual cover factor, g.rw = weight of its runoff, each [slow, fast]
// asIs false: the student looks at another cover than the one there now, so what was surveyed no longer holds; pavement does
function apply(app, g, half, cover, asIs = true) {
  const n = g.n, d = g.d, N = n * n, cm = [new Float32Array(N).fill(1), new Float32Array(N).fill(1)], rw = [new Float32Array(N).fill(1), new Float32Array(N).fill(1)], L = asIs ? near(app) : [], RM = asIs ? roughNear(app) : new Map(), st = 2, m = Math.round(d / st); let paved = 0, seen = 0; if (!L.length && !RM.size && !(M && M.a && M.S === app.S)) return g;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const k = j * n + i, X = -half + i * d, Y = -half + j * d, W = L.filter(p => Math.abs(p.x - X) < p.reach + d / 2 && Math.abs(p.y - Y) < p.reach + d / 2); let a = 0, b = 0, h = 0, s = 0; const cv = cover || app.coverAt(X, Y) || 1;
    for (let v = 0; v < m; v++) for (let u = 0; u < m; u++) { const x = X + (u + .5) * st - d / 2, y = Y + (v + .5) * st - d / 2, o = W.length ? told(W, x, y) : null; if (o) { const t = times(o, cv); a += t[0]; b += t[1]; h += o.hard; s++; } else if (mapped(app, x, y) === 2) h++; else { const r = RM.size ? roughAt(app, x, y, RM) : 0; if (r) { const ra = clamp(r / 25.4, .1, 3), u = USUAL[cv] || USUAL[1], q = (BS[cv] || BS[1]).map(b2 => ground(b2, u, ra) / ground(b2, u, RA0) * roughF(ra)); a += q[0]; b += q[1]; s++; } else { a++; b++; } } }
    const q = m * m; cm[0][k] = a / q; cm[1][k] = b / q; h /= q; rw[1][k] = 1 + h * (PAVED - 1); if (h > .5) paved++; if (s) seen++; }
  return { ...g, cm, rw, ground: { surveys: L.length, rough: RM.size, squares: seen, paved, map: !!(M && M.a && M.S === app.S) } };
}
// USDA curve numbers of a place, soil groups A to D: null where nothing better than the cover map is known
const CN = { hard: [98, 98, 98, 98], gravel: [76, 85, 89, 91], dirt: [72, 82, 87, 89] };
const CNof = (app, x, y, L = near(app)) => { const o = L.length ? told(L, x, y) : null; if (o) return o.hard > .5 ? CN.hard : o.gravel > .5 ? CN.gravel : o.bare > .7 ? [77, 86, 91, 94] : null; return mapped(app, x, y) === 2 ? CN.hard : null; };
const at = (app, x, y) => { const o = told(near(app), x, y); return o ? { from: 'survey', ...o } : { from: 'map', kind: NAME[mapped(app, x, y)] || '' }; };
root.TerraSurface = { match, update, bray, roughAdd, roughAt, load, mapped, apply, times, told, near, add, remove, all, at, CNof, KINDS, HARD, VEG, runoff, PAVED, forget: () => { P = null; R = null; }, _map: (S, half, a) => { M = { S, half, a }; } };
})(typeof self !== 'undefined' ? self : globalThis);
