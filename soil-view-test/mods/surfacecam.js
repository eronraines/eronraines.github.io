/* Terrafirmalog: names the surface in a picture of the ground: soil, litter, plants, asphalt, concrete, brick, gravel, other. The picture is read on the phone and never leaves it.
   Same reader as groundcover.js; the network is MobileNetV4 small. Test results: soil-ar/surface/README.md */
(self.soilMods = self.soilMods || {}).surfacecam = app => {
  'use strict';
  const DIR = 'mods/identify/', V = '?v=41a34655', KIND = ['soil', 'litter', 'plants', 'asphalt', 'concrete', 'brick', 'gravel', 'other'], M = [.485, .456, .406], D = [.229, .224, .225], Z = 224; let net = null;
  const get = async (f, type) => { for (let k = 0; ; k++) try { const r = await fetch(f); if (!r.ok) throw new Error(f + ' ' + r.status); const b = await r.arrayBuffer(); return type ? URL.createObjectURL(new Blob([b], { type })) : b; } catch (e) { if (k >= 2) throw e; await new Promise(z => setTimeout(z, 900 * (k + 1))); } };
  const ready = () => net = net || (async () => { if (!self.picNet) { const u = await get(DIR + 'picnet.js' + V, 'text/javascript'); await new Promise((ok, no) => { const e = document.createElement('script'); e.src = u; e.onload = ok; e.onerror = () => { e.remove(); no(new Error('picnet')); }; document.head.append(e); }); } const [b, w] = await Promise.all([get('mods/surface.bin?v=473a7870'), get(DIR + 'picnet-simd.wasm' + V, 'application/wasm')]); await self.picNet.start(w, new URL(DIR + 'picnet.wasm' + V, location.href).href); return self.picNet.load(b); })().catch(e => { net = null; throw e; });
  // the middle square of the picture. shares add to 1; sure: how likely the most common kind is
  async function look(src) {
    const n = await ready(), w = src.videoWidth || src.width, h = src.videoHeight || src.height; if (!(w > 31 && h > 31)) return null; let e = Math.min(w, h), a = src, x0 = (w - e) / 2, y0 = (h - e) / 2; const cv = z => { const c = document.createElement('canvas'); c.width = c.height = z; const g = c.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high'; return [c, g]; };
    while (e / 2 >= Z) { const z = Math.round(e / 2), [c, g] = cv(z); g.drawImage(a, x0, y0, e, e, 0, 0, z, z); a = c; e = z; x0 = y0 = 0; } const [, g] = cv(Z); g.drawImage(a, x0, y0, e, e, 0, 0, Z, Z); const d = g.getImageData(0, 0, Z, Z).data, x = new Float32Array(Z * Z * 3); for (let p = 0; p < Z * Z; p++) for (let q = 0; q < 3; q++) x[p * 3 + q] = (d[4 * p + q] / 255 - M[q]) / D[q];
    // the reader gives the last inner layer; the final step to eight kinds is done here
    const v = (await n.run(x, Z, 1))[0], [sc, W, B] = n.meta.last, z = sc.map((k, q) => { let t = 0; const w = W[q]; for (let i = 0; i < w.length; i++) if (v[i] > 0) t += v[i] * w[i]; return t * k + B[q]; }), m = Math.max(...z), e1 = z.map(q => Math.exp(q - m)), s1 = e1.reduce((a, b) => a + b, 0), o = e1.map(q => q / s1);
    const out = { sure: Math.max(...o) }; KIND.forEach((k, i) => { out[k] = o[i]; }); return out;
  }
  return { look, ready };
};
