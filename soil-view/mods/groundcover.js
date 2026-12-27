/* Terrafirmalog: tells leaf litter from bare soil in a picture of the ground. The picture is read on the phone and never leaves it. README: soil-ar/ground-cover/README.md */
(self.soilMods = self.soilMods || {}).groundcover = app => {
  'use strict';
  const DIR = 'mods/identify/', V = '?v=41a34655', NET = 'mods/groundcover.bin?v=153400e4', SIZE = 448, KIND = ['soil', 'litter', 'plants', 'other', 'unsure'], M = [.485, .456, .406], D = [.229, .224, .225];
  const SURE = .5;      // a cell whose best kind is less likely than this is "unsure"
  // Range of the litter share. Widths were set on 55 hand-marked photos, then held in 46 of 47 fresh ones (tests/groundcover/fin.py)
  const range = (p, named) => { const s = 4 * p * (1 - p); return [Math.max(0, Math.min(named, p - .1 - .25 * s)), Math.min(1, Math.max(named, p + .1 + .35 * s))]; };
  let net = null, getting = null, line = Promise.resolve();
  const get = async (f, type) => { for (let k = 0; ; k++) try { const r = await fetch(f); if (!r.ok) throw new Error(f + ' ' + r.status); const b = await r.arrayBuffer(); return type ? URL.createObjectURL(new Blob([b], { type })) : b; } catch (e) { if (k >= 2) throw e; await new Promise(z => setTimeout(z, 900 * (k + 1))); } };
  // The network runs in the same reader as "Identify the plant", so only 0.3 MB is new
  const ready = () => getting = getting || (async () => {
    if (!self.picNet) { const u = await get(DIR + 'picnet.js' + V, 'text/javascript'); await new Promise((ok, no) => { const e = document.createElement('script'); e.src = u; e.onload = ok; e.onerror = () => { e.remove(); no(new Error('picnet')); }; document.head.append(e); }); }
    const [b, w] = await Promise.all([get(NET), get(DIR + 'picnet-simd.wasm' + V, 'application/wasm')]); await self.picNet.start(w, new URL(DIR + 'picnet.wasm' + V, location.href).href); net = self.picNet.load(b); return net;
  })().catch(e => { getting = null; app.note('ERROR ground cover reader: ' + e.message); throw e; });
  const sizeOf = s => [s.videoWidth || s.naturalWidth || s.width, s.videoHeight || s.naturalHeight || s.height];
  function shrink(src, x, y, s, z) {      // halve in steps, so fine soil does not turn into noise
    let a = src, w = s, ox = x, oy = y; const cv = n => { const c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high'; return [c, g]; };
    while (w / 2 >= z * 1.01) { const h = Math.round(w / 2), [c, g] = cv(h); g.drawImage(a, ox, oy, w, w, 0, 0, h, h); a = c; w = h; ox = oy = 0; }
    const [, g] = cv(z); g.drawImage(a, ox, oy, w, w, 0, 0, z, z); return g.getImageData(0, 0, z, z).data;
  }
  async function read(src, o) {
    const n0 = await ready(), [W, H] = sizeOf(src); if (!(W > 31 && H > 31)) return null; const t0 = performance.now(), z = Math.round((o.size || SIZE) / 32) * 32, G = z / 16, e = Math.min(W, H), k = Math.max(1, Math.ceil(Math.max(W, H) / e - .05)), tall = H > W, x = new Float32Array(k * z * z * 3), off = [];
    for (let i = 0; i < k; i++) { const f = k === 1 ? 0 : (Math.max(W, H) - e) * i / (k - 1); off.push(f); const d = shrink(src, tall ? 0 : f, tall ? f : 0, e, z); for (let p = 0; p < z * z; p++) for (let q = 0; q < 3; q++) x[(i * z * z + p) * 3 + q] = (d[4 * p + q] / 255 - M[q]) / D[q]; }
    const r = (await n0.run(x, z, k))[0], w = tall ? G : Math.round(G * W / H), h = tall ? Math.round(G * H / W) : G, cls = new Uint8Array(w * h), prob = new Float32Array(w * h), T = [0, 0, 0, 0, 0], P = [0, 0, 0, 0];
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {      // squares can overlap: each cell comes from the square whose middle is nearest
      const L = ((tall ? j : i) + .5) / (tall ? h : w) * Math.max(W, H); let b = 0; for (let s = 1; s < k; s++) if (Math.abs(off[s] + e / 2 - L) < Math.abs(off[b] + e / 2 - L)) b = s;
      const c = Math.min(G - 1, Math.max(0, Math.floor((L - off[b]) / e * G))), y = tall ? c : j, u = tall ? i : c, a = ((b * G + y) * G + u) * 4; let m = -1e9, s = 0, n = 0; for (let q = 0; q < 4; q++) if (r[a + q] > m) { m = r[a + q]; n = q; } for (let q = 0; q < 4; q++) s += Math.exp(r[a + q] - m); for (let q = 0; q < 4; q++) P[q] += Math.exp(r[a + q] - m) / s / (w * h); const v = j * w + i; prob[v] = 1 / s; cls[v] = 1 / s < SURE ? 4 : n; T[cls[v]]++;
    }
    const g = { grid: { w, h, cls, prob }, ms: Math.round(performance.now() - t0) }; KIND.forEach((q, i) => { g[q] = T[i] / (w * h); }); g.litterRange = range(P[1], g.litter); return g;
  }
  // look(canvas, image or video, { size }): null when it can't be read. Calls wait for each other
  const look = (src, o) => line = line.then(() => read(src, o || {})).catch(() => null);
  // Kind of ground at a place in the picture, x and y from 0 to 1
  const at = (g, x, y) => KIND[g.grid.cls[Math.min(g.grid.h - 1, Math.max(0, Math.floor(y * g.grid.h))) * g.grid.w + Math.min(g.grid.w - 1, Math.max(0, Math.floor(x * g.grid.w)))]];
  // Tints the litter cells, for a tool that wants to show what was read
  const paint = (c, g, x, y, w, h, col = 'rgba(255,176,32,.45)') => { c.fillStyle = col; const a = w / g.grid.w, b = h / g.grid.h; for (let j = 0; j < g.grid.h; j++) for (let i = 0; i < g.grid.w; i++) if (g.grid.cls[j * g.grid.w + i] === 1) c.fillRect(x + i * a, y + j * b, a + .5, b + .5); };
  return { look, at, paint, ready };
};
