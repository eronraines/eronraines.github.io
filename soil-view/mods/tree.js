/* One-tap tree tool for Terrafirmalog. The trunk finder was set on 378 trunks with taped widths (Zenodo 10776713, CC BY 4.0). */
(self.soilMods = self.soilMods || {}).tree = app => {
const WT = [-.34, 2.68, 4.64, 5.66, .5, -3.68, .01, .61, 2.62, .18, 11.28, 3.35, .97]; const SKYK = .84;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
// A straight strip of colour picture round the trunk, rows running up it. Finds the two sides of the trunk.
// d: RGBA, w x h, row 0 at the top. x0: where the trunk stands at row y0 (the mark). lim: smallest and largest width in pixels. mark: how far the mark may be off the axis, in trunk widths.
function trunkFind(d, w, h, x0, y0, lim, mark = .3) {
  const sx = Math.max(1, Math.round(w / 420)), sy = Math.max(1, Math.round(h / 90)), W = Math.floor(w / sx), H = Math.floor(h / sy), C = new Float32Array(W * H * 3), bin = new Uint8Array(W * H);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { let r = 0, g = 0, b = 0, n = 0; for (let y = 0; y < sy; y++) for (let x = 0; x < sx; x++) { const k = ((j * sy + y) * w + i * sx + x) * 4; if (d[k + 3]) { r += d[k]; g += d[k + 1]; b += d[k + 2]; n++; } } n ||= 1; r /= n; g /= n; b /= n; const k = (j * W + i) * 3; C[k] = (r + g + b) / 3; C[k + 1] = 1.5 * (r - g); C[k + 2] = 1.5 * ((r + g) / 2 - b); }
  // colour classes: brightness in 6 steps spread evenly over this picture, times 3 x 3 of colour
  const cut = (c, n) => { const a = []; for (let i = c; i < C.length; i += 3 * 7) a.push(C[i]); a.sort((p, q) => p - q); return Array.from({ length: n - 1 }, (_, i) => a[Math.floor(a.length * (i + 1) / n)]); }, q0 = cut(0, 6), q1 = cut(1, 3), q2 = cut(2, 3), of = (v, q) => { let i = 0; while (i < q.length && v > q[i]) i++; return i; }, NB = 54;
  for (let i = 0; i < W * H; i++) bin[i] = of(C[3 * i], q0) * 9 + of(C[3 * i + 1], q1) * 3 + of(C[3 * i + 2], q2);
  const cum = new Uint16Array(H * (W + 1) * NB); for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const a = (j * (W + 1) + i) * NB; for (let b = 0; b < NB; b++) cum[a + NB + b] = cum[a + b]; cum[a + NB + bin[j * W + i]]++; }
  // strength of the change from left to right
  const M = new Float32Array(W * H), G = new Float32Array(W * H * 3), all = []; for (let j = 0; j < H; j++) for (let i = 2; i < W - 2; i++) { let s = 0; for (let c = 0; c < 3; c++) { const k = (j * W + i) * 3 + c, v = (C[k + 3] - C[k - 3]) * .6 + (C[k + 6] - C[k - 6]) * .4; G[(j * W + i) * 3 + c] = v; s += v * v; } s = Math.sqrt(s); M[j * W + i] = s; if ((i + j * 3) % 5 === 0) all.push(s); }
  all.sort((a, b) => a - b); const mid = Math.max(4, all[Math.floor(all.length * .7)]); for (let i = 0; i < M.length; i++) M[i] = M[i] / (M[i] + mid);
  const P = new Float32Array(W * H); for (let j = 0; j < H; j++) for (let i = 1; i < W - 1; i++) { const k = j * W + i; P[k] = Math.max(M[k - 1], M[k], M[k + 1]); }
  // every straight line: x at the middle row, and pixels sideways for each row down
  const jm = (H - 1) / 2, kk = sy / sx, KS = []; for (let k = -1; k <= 1.001; k += .025) KS.push(k * kk); const nk = KS.length, L = new Float32Array(nk * W);
  KS.forEach((k, a) => { for (let i = 0; i < W; i++) { let s = 0, n = 0; for (let j = 0; j < H; j++) { const x = Math.round(i + k * (j - jm)); if (x > 0 && x < W - 1) { s += P[j * W + x]; n++; } } L[a * W + i] = n > H * .45 ? s / n : 0; } });
  const X0 = x0 / sx, J0 = y0 / sy, lo = Math.max(3, lim[0] / sx), hi = Math.min(W * .9, lim[1] / sx), few = [];
  // the best pairs of lines, for each width and lean, with the mark between them
  for (let a = 0; a < nk; a++) for (let t = 0; t <= 2; t++) { const l = a - t, r = a + t; if (l < 0 || r >= nk) continue;      // the trunk grows wider downward, or not at all
    for (let wd = lo; wd <= hi; wd *= 1.07) { const at = X0 + KS[a] * (jm - J0); let b = null; for (let c = at - mark * wd - 2; c <= at + mark * wd + 2; c++) { const i = Math.round(c - wd / 2), e = Math.round(c + wd / 2); if (i < 1 || e > W - 2) continue; const p = L[l * W + i], q = L[r * W + e], s = p + q + Math.min(p, q); if (!b || s > b.s) b = { s, i, e, l, r }; } if (b) few.push(b); } }
  few.sort((a, b) => b.s - a.s);
  const hist = (A, j, u, v, g) => { u = clamp(Math.round(u), 0, W); v = clamp(Math.round(v), 0, W); if (v <= u) return 0; const p = (j * (W + 1) + u) * NB, q = (j * (W + 1) + v) * NB; for (let b = 0; b < NB; b++) A[b] += cum[q + b] - cum[p + b]; return v - u; };
  const chi = (A, B, n, m) => { if (n < 8 || m < 8) return 0; let s = 0; for (let b = 0; b < NB; b++) { const p = A[b] / n, q = B[b] / m; if (p + q) s += (p - q) ** 2 / (p + q); } return s / 2; };
  // how far the change along a line keeps one direction of colour, and how it stands out from the lines beside it
  const run = (i, k) => { let tot = 0; for (let part = 0; part < 3; part++) { const v = [0, 0, 0]; let n = 0; for (let j = Math.floor(H * part / 3); j < Math.floor(H * (part + 1) / 3); j++) { const x0 = Math.round(i + k * (j - jm)); let b = 0, at = 0; for (let x = Math.max(1, x0 - 1); x <= Math.min(W - 2, x0 + 1); x++) if (M[j * W + x] > b) { b = M[j * W + x]; at = x; } n++; if (!b) continue; const q = (j * W + at) * 3, l = Math.hypot(G[q], G[q + 1], G[q + 2]) + mid; for (let c = 0; c < 3; c++) v[c] += G[q + c] / l; } tot += Math.hypot(...v) / n / 3; } return tot; };
  const lone = (a, i) => { const at = q => L[a * W + clamp(q, 1, W - 2)]; return at(i) - (at(i - 5) + at(i + 5) + at(i - 9) + at(i + 9)) / 4; };
  let best = null; const took = [], per = {}, mean = L.reduce((a, v) => a + v, 0) / Math.max(1, L.reduce((a, v) => a + (v > 0), 0));
  for (const c of few) { const z0 = Math.round(Math.log(c.e - c.i) / Math.log(1.15)); if ((per[z0] ||= 0) >= 9) continue; if (took.some(q => Math.abs(q.i - c.i) < 2 && Math.abs(q.e - c.e) < 2 && Math.abs(q.l - c.l) + Math.abs(q.r - c.r) < 3)) continue; per[z0]++; took.push(c);
    const wd = c.e - c.i, z = clamp(wd * .3, 3, 40), N = 3, IN = new Float32Array(NB), OUT = new Float32Array(NB), ra = run(c.i, KS[c.l]), rb = run(c.e, KS[c.r]), la = lone(c.l, c.i), lb = lone(c.r, c.e); let ni = 0, no = 0; let lft = 0, rgt = 0, odd = 0, core = 0, low = 0;      // three heights apart, so a patch of sun on one stretch does not decide
    for (let part = 0; part < N; part++) { const A = new Float32Array(NB), B = new Float32Array(NB), Q = new Float32Array(NB), R = new Float32Array(NB), O = new Float32Array(NB); let a = 0, b = 0, q = 0, r = 0, o = 0; for (let j = Math.floor(H * part / N); j < Math.floor(H * (part + 1) / N); j++) { const xl = c.i + KS[c.l] * (j - jm), xr = c.e + KS[c.r] * (j - jm); a += hist(A, j, xl - z - 1, xl - 1); b += hist(B, j, xl + 1, xl + 1 + z); q += hist(Q, j, xr - 1 - z, xr - 1); r += hist(R, j, xr + 1, xr + 1 + z); o += hist(O, j, (xl + xr) / 2 - z / 2, (xl + xr) / 2 + z / 2); if (j % 2) { ni += hist(IN, j, xl + 1, xr - 1); no += hist(OUT, j, xl - wd * .8 - 6, xl - 1) + hist(OUT, j, xr + 1, xr + wd * .8 + 6); } }
      const u = chi(A, B, a, b), v = chi(Q, R, q, r); lft += u / N; rgt += v / N; low += Math.min(u, v) / N; odd += chi(B, Q, b, q) / N; core += Math.max(chi(O, B, o, b), chi(O, Q, o, q)) / N; }
    c.lft = lft; c.rgt = rgt; c.f = [c.s / 3 - mean, (lft + rgt) / 2, Math.min(lft, rgt), low, odd, core, Math.log(wd * sx / w), (ra + rb) / 2, Math.min(ra, rb), (la + lb) / 2, Math.min(la, lb), chi(IN, OUT, ni, no), Math.abs(KS[c.l] + KS[c.r]) / 2 / kk]; c.all = c.f.reduce((s, v, i) => s + v * WT[i], 0); if (!best || c.all > best.all) best = c; }
  if (!best) return null;
  took.sort((p, q) => q.all - p.all); const y = (jm + .5) * sy, tell = (best, sc) => {
  // each side again, row by row, close to its line
  const side = (i, k) => { let x = i, m = k; for (let go = 0; go < 4; go++) { const win = [4, 3, 2, 2][go], R = []; for (let j = 0; j < H; j++) { const c = x + m * (j - jm); let b = 0, at = 0; for (let e = Math.max(2, Math.round(c - win)); e <= Math.min(W - 3, Math.round(c + win)); e++) { const v = M[j * W + e]; if (v > b) { b = v; at = e; } } if (b > .35) { const p = M[j * W + at - 1], q = M[j * W + at + 1], dn = p - 2 * b + q; R.push([j - jm, at + (dn < 0 ? clamp(.5 * (p - q) / dn, -.5, .5) : 0), b]); } }
    if (R.length < H * .2) return { x, m, n: R.length / H }; let sw = 0, sj = 0, sx2 = 0, jj = 0, jx = 0; for (const [j, v, q] of R) { const e = v - x - m * j, u = q / (1 + e * e); sw += u; sj += u * j; sx2 += u * v; jj += u * j * j; jx += u * j * v; } const dt = sw * jj - sj * sj; if (Math.abs(dt) < 1e-6) break; m = (sw * jx - sj * sx2) / dt; x = (sx2 - m * sj) / sw; }
    return { x, m, n: 1 }; };
  let a = side(best.i, KS[best.l]), b = side(best.e, KS[best.r]); { const wd = best.e - best.i, y1 = H * .35, bad = q => Math.abs((b.x + b.m * q - a.x - a.m * q) / (wd + (KS[best.r] - KS[best.l]) * q) - 1) > .3; if (bad(0) || bad(-y1) || bad(y1)) { a = { x: best.i, m: KS[best.l] }; b = { x: best.e, m: KS[best.r] }; } }
  const line = q => ({ x: (q.x + .5) * sx, k: q.m * sx / sy });
  const second = took.filter(c => c.all && (c.e < best.i + 2 || c.i > best.e - 2 || Math.abs((c.e - c.i) / (best.e - best.i) - 1) > .25)).reduce((m, c) => Math.max(m, sc(c)), 0);
  // sun on one side splits a trunk in two: is there a wider pair on one of the same sides, whose new side is as clear?
  const wb = best.e - best.i, edge = Math.min(L[best.l * W + best.i], L[best.r * W + best.e]); let half = null; for (const c of took) { const wc = (c.e - c.i) / wb; if (wc < 1.25 || wc > 2.6) continue; const sl = Math.abs(c.i - best.i) < 4, sr = Math.abs(c.e - best.e) < 4; if (sl === sr) continue; const v = (sl ? L[c.r * W + c.e] : L[c.l * W + c.i]) / edge, u = sl ? c.rgt : c.lft, k = Math.min(v, u / .5) + .02 * (sc(c) - sc(best)); if (!half || k > half.k) half = { k, v, u, w: wc, da: sc(c) - sc(best) }; }
  const all = took.map(c => (c.at || (c.at = row => { const j = row / sy - .5 - jm; return [(c.i + .5 + KS[c.l] * j) * sx, (c.e + .5 + KS[c.r] * j) * sx]; }), c));
  return { l: line(a), r: line(b), y, half, score: best.all, all, pick: f => tell(took.reduce((p, q) => f(q) > f(p) ? q : p), f), gap: sc(best) - second, sides: [best.lft, best.rgt], at(row) { return [this.l.x + this.l.k * (row - y), this.r.x + this.r.k * (row - y)]; } };
  }; return tell(best, c => c.all);
}
const RAD = Math.PI / 180;
// One picture out of many. Directions are angles: right of the marked foot, and up from level. Each frame holds its picture {d, w, h}, its focal length f in pixels, and where it looked: F forward, R right, U up (x right of the foot line, y away, z up).
function stitch(frames, { a0, a1, e0, e1, st }) {
  const w = Math.max(1, Math.round((a1 - a0) / st)), h = Math.max(1, Math.round((e1 - e0) / st)), d = new Uint8ClampedArray(w * h * 4), sa = [], ca = []; for (let i = 0; i < w; i++) { const a = (a0 + (i + .5) * st) * RAD; sa.push(Math.sin(a)); ca.push(Math.cos(a)); }
  for (let j = 0; j < h; j++) { const e = (e1 - (j + .5) * st) * RAD, ce = Math.cos(e), se = Math.sin(e);
    const near = frames.filter(q => q.off !== true && Math.abs(Math.asin(clamp(q.F[2], -1, 1)) - e) < q.reach);
    for (let i = 0; i < w; i++) { const x = sa[i] * ce, y = ca[i] * ce; let W = 0, r = 0, g = 0, b = 0;
      for (const q of near) { const c = x * q.F[0] + y * q.F[1] + se * q.F[2]; if (c < .4) continue; const u = q.w / 2 + q.f * (x * q.R[0] + y * q.R[1] + se * q.R[2]) / c, v = q.h / 2 - q.f * (x * q.U[0] + y * q.U[1] + se * q.U[2]) / c; if (u < 1 || v < 1 || u > q.w - 2 || v > q.h - 2) continue;
        const k = Math.min(u, q.w - u) / q.w * 2, m = Math.min(v, q.h - v) / q.h * 2; let t = m * Math.min(1, k * 8); t = t * t * t * t * t * t + 1e-7; if (t < W * .02) continue; const X = u - .5 | 0, Y = v - .5 | 0, p = u - .5 - X, z = v - .5 - Y, o = (Y * q.w + X) * 4, n = o + q.w * 4, D = q.d, A = (1 - p) * (1 - z) * t, B = p * (1 - z) * t, C = (1 - p) * z * t, E = p * z * t;
        r += D[o] * A + D[o + 4] * B + D[n] * C + D[n + 4] * E; g += D[o + 1] * A + D[o + 5] * B + D[n + 1] * C + D[n + 5] * E; b += D[o + 2] * A + D[o + 6] * B + D[n + 2] * C + D[n + 6] * E; W += t; }
      if (W) { const o = (j * w + i) * 4; d[o] = r / W; d[o + 1] = g / W; d[o + 2] = b / W; d[o + 3] = 255; } } }
  return { d, w, h, a0, e1, st, az: x => a0 + x * st, el: y => e1 - y * st, px: a => (a - a0) / st, py: e => (e1 - e) / st };
}
// Sky or not. For each strength of blue, the sky has an expected brightness, which changes slowly with height. A leaf or twig is darker than sky of its own blueness. Gives 0 no picture, 1 sky, 2 not sky.
function skyOf(P, low = 1) {
  const { d, w, h } = P, out = new Uint8Array(w * h), NS = 12, top = Math.max(0, Math.min(h, Math.round(P.py(low)))), band = Math.max(8, Math.round(6 / P.st)), nb = Math.max(1, Math.ceil(top / band)), sat = o => clamp((d[o + 2] - d[o]) / Math.max(20, d[o + 2]), 0, .999) * NS | 0;
  const H = Array.from({ length: nb }, () => Array.from({ length: NS }, () => new Uint32Array(64)));
  for (let j = 0; j < top; j++) for (let i = 0; i < w; i += 2) { const o = (j * w + i) * 4; if (d[o + 3]) H[j / band | 0][sat(o)][d[o + 2] >> 2]++; }
  const T = Array.from({ length: nb }, (_, b) => { const t = new Float32Array(NS); let tot = 0; const S = Array.from({ length: NS }, (_, s) => { const a = new Float64Array(64); for (let k = 0; k < 64; k++) { for (const c of [b - 1, b, b + 1]) if (H[c]) a[k] += H[c][s][k] * (c === b ? 1 : .5); tot += a[k]; } return a; }); let m = 0;
    for (let s = NS - 1; s >= 0; s--) { const n = S[s].reduce((x, y) => x + y, 0); if (n > tot * .004) { let q = n * .15, k = 63; while (k > 0 && (q -= S[s][k]) > 0) k--; m = Math.max(m, k * 4 + 2); } t[s] = m; } return t; });
  // where leaves fill the whole height of the picture, the brightest leaves must not pass for sky: sky is nowhere less than half as bright as its brightest part of the same blueness
  for (let s = 0; s < NS; s++) { const g = Math.max(...T.map(t => t[s])); for (const t of T) t[s] = Math.max(t[s], .5 * g); }
  // a band with no sky in it takes its measure from the bands above
  for (let b = 1; b < nb; b++) for (let s = 0; s < NS; s++) if (T[b][s] < T[b - 1][s] * .72) T[b][s] = T[b - 1][s] * .85;
  for (let j = 0; j < h; j++) { const y = clamp(j / band - .5, 0, nb - 1), b = y | 0, c = Math.min(nb - 1, b + 1), k = y - b; for (let i = 0; i < w; i++) { const o = (j * w + i) * 4; if (!d[o + 3]) continue; const s = sat(o), lim = T[b][s] * (1 - k) + T[c][s] * k; out[j * w + i] = j < top && d[o + 2] > lim * SKYK ? 1 : 2; } }
  return out;
}
// The crown of the marked tree in the joined picture. t: { el0 foot, lean: angle right for each degree up }. Works on small cells, so that a bare crown counts as one body.
const DIP = [.03, .1], PAIR = [4.79, 1, 10.71, -5.77];
function crownOf(P, S, foot, trunk) {
  const { w, h, st } = P, cs = Math.max(2, Math.round(.6 / st)), cw = Math.floor(w / cs), ch = Math.floor(h / cs), D = new Float32Array(cw * ch).fill(-1);
  for (let j = 0; j < ch; j++) for (let i = 0; i < cw; i++) { let n = 0, t = 0; for (let y = 0; y < cs; y++) for (let x = 0; x < cs; x++) { const v = S[(j * cs + y) * w + i * cs + x]; if (v) { n++; t += v === 2; } } if (n > cs * cs * .5) D[j * cw + i] = t / n; }
  const cx = a => clamp(Math.floor(P.px(a) / cs), 0, cw - 1), cy = e => clamp(Math.floor(P.py(e) / cs), 0, ch - 1), az = i => P.az((i + .5) * cs), el = j => P.el((j + .5) * cs), at = (i, j) => i < 0 || j < 0 || i >= cw || j >= ch ? -1 : D[j * cw + i];
  // everything joined to the trunk, cell to cell
  const ON = .1, B = new Uint8Array(cw * ch), Q = [], j0 = cy(foot.e + 1), put = (i, j) => { if (at(i, j) > ON && !B[j * cw + i]) { B[j * cw + i] = 1; Q.push(j * cw + i); } };
  for (let j = j0; j >= 0; j--) { const e = el(j), a = trunk ? trunk(e) : foot.a, i = cx(a); if (at(i, j) <= ON && at(i - 1, j) <= ON && at(i + 1, j) <= ON) break; put(i, j); put(i - 1, j); put(i + 1, j); }
  while (Q.length) { const k = Q.pop(), i = k % cw, j = k / cw | 0; for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) put(i + x, j + y); }
  // the highest joined cell in each column
  const top = new Float32Array(cw).fill(-99), seen = new Uint8Array(cw), dn = Math.max(3, Math.round(3.5 / (cs * st))); for (let i = 0; i < cw; i++) { for (let j = 0; j < ch; j++) { if (D[j * cw + i] >= 0) seen[i] = 1; if (B[j * cw + i]) { let k = 0, n = 0; for (let y = j; y < Math.min(ch, j + dn); y++) { n++; k += B[y * cw + i]; } if (k < n * .5) continue; top[i] = el(j) + cs * st / 2; break; } } }      // a branch of another tree that hangs over, with sky below it, does not count
  const sm = top.map((v, i) => { let s = 0, n = 0; for (let k = -2; k <= 2; k++) { const q = top[i + k]; if (q > -90) { s += q; n++; } } return n ? s / n : -99; });
  // Outward from the trunk along the skyline of the joined body. A neighbour starts where the skyline has sunk and climbs again. The trees and ground behind form a low line; the crown ends where the skyline comes down to it.
  const up = e => Math.tan(e * RAD) - Math.tan(foot.e * RAD), H = Array.from(sm, v => v > -90 ? Math.max(0, up(v)) : 0), any = i => i >= 0 && i < cw && seen[i], wide = Math.max(2, Math.round(3 / (cs * st)));
  let i0 = cx(foot.a), hi = i0; const reach = Math.round(9 / (cs * st)); for (let i = i0 - reach; i <= i0 + reach; i++) if (any(i) && H[i] * (1 - .25 * Math.abs(i - i0) / reach) > H[hi] * (1 - .25 * Math.abs(hi - i0) / reach)) hi = i;
  const ew = i => { let s = 0; const f = foot.e + .3 * (sm[hi] - foot.e); for (let j = Math.max(0, cy(sm[hi] + 8)); j <= cy(f); j++) if (B[j * cw + i]) s += D[j * cw + i]; return s; }, raw = Array.from({ length: cw }, (_, i) => ew(i)), mass = raw.map((v, i) => { let s = 0, n = 0; for (let k = -wide; k <= wide; k++) if (any(i + k)) { s += raw[i + k]; n++; } return n ? s / n : 0; });
  // crowns that touch: the wood thins between two trunks and thickens again
  const thin = s => { let pk = 0, lo = 1e9, at = 0; for (let i = i0; any(i); i += s) { const m = mass[i]; if (m > pk && lo > .6 * pk) { pk = m; lo = m; at = i; continue; } if (m < lo) { lo = m; at = i; } if (lo < .45 * pk && m > 1.7 * lo && m > lo + .2 * pk) return at; } return null; };
  // Two crowns seen as one body: from the trunk outward the wood and leaves thin and then thicken again. Gives how deep the dip is, as a share of the thickest part, and where. The limits below were set on 136 scanned trees with and without a second scanned tree beside them.
  const dip = (s, end) => { let pk = 0, lo = 0, li = i0, b = 0, at = i0; for (let i = i0; any(i) && (end - i) * s >= 0; i += s) { const m = mass[i]; if (Math.min(pk, m) - lo > b) { b = Math.min(pk, m) - lo; at = li; } if (m > pk) { pk = m; lo = m; li = i; } else if (m < lo) { lo = m; li = i; } } return { deep: pk ? b / pk : 0, at }; };
  const walk = s => { let M = H[hi], low = M, li = hi, i = hi, stop = 0; for (i = hi + s; any(i); i += s) { const t = H[i]; if (t > M && low > .75 * M) { M = t; low = t; li = i; continue; } if (t < low) { low = t; li = i; } if (low < .72 * M && t > low + .16 * M && t > 1.25 * low) { stop = 1; break; } }
    let end = stop ? li : i - s, touch = false; const th = thin(s); if (th != null && (end - th) * s > 0) { end = th; stop = 1; touch = H[th] > .4 * M; }
    const tail = []; for (let k = 0, m = Math.max(3, Math.round(wide * 2)); (end - s * k - hi) * s > 0 && tail.length < m && k < 4 * m; k++) if (H[end - s * k] > 0) tail.push(H[end - s * k]);      // a column where only sky was photographed says nothing about how high the trees behind stand
    tail.sort((a, b) => a - b); const flat = tail.filter(v => v < .4 * M), far = flat.length > 2 ? flat : tail, back = far.length ? far[far.length >> 1] : low, bk8 = far.length ? far[Math.floor(far.length * .85)] : low;      // columns of the crown itself do not count as the trees behind
    let e = end; const lim = stop ? (low < .4 * M ? low + .08 * M : 0) : back < .4 * M ? Math.max(bk8 + .05 * M, back + .08 * M) : 0; { let far = hi; for (let i = hi, g = 0; (e - i) * s >= 0 && g <= wide; i += s) { if (H[i] >= lim) { far = i; g = 0; } else g++; } e = far; }      // outward from the crown to the first wide gap: a tree behind that just tops the line is not part of it
    const two = dip(s, e); if (two.deep > DIP[1]) return { i: two.at, lim: 0, back: back / M, stop: 1, touch: true, cut: false }; if (two.deep > DIP[0]) touch = true;
    return { i: e, lim, back: back / M, stop, touch, cut: !stop && back >= .4 * M }; };
  const L = walk(-1), R = walk(1); let ap = L.i; for (let i = L.i; i <= R.i; i++) if (top[i] > top[ap]) ap = i;
  // branches that reach the edge of what was seen, in 3 rows or more, go on outside the picture
  for (const [q, s] of [[L, -1], [R, 1]]) { if (q.stop || q.cut) continue; const low = Math.max(foot.e + 6, Math.atan(q.lim + Math.tan(foot.e * RAD)) / RAD); let n = 0; for (let j = cy(top[ap]); j < ch && el(j) > low; j++) { let i = s < 0 ? 0 : cw - 1; while (i !== hi && D[j * cw + i] < 0) i -= s; for (let k = 0; k < 2; k++) if (B[j * cw + i - s * k] && D[j * cw + i - s * k] > .25) { n++; break; } } if (n >= 3) q.cut = true; }
  // the exact top, from the picture itself: the highest place where a twig shows in its joined cell
  let te = top[ap]; { let y1 = 1e9; for (let i = Math.max(L.stop ? L.i : 0, ap - 3); i <= Math.min(R.stop ? R.i : cw - 1, ap + 3); i++) for (let j = 0; j < ch; j++) if (B[j * cw + i]) { for (let y = j * cs; y < (j + 1) * cs; y++) { let n = 0; for (let x = i * cs; x < (i + 1) * cs; x++) n += S[y * w + x] === 2; if (n > 0) { y1 = Math.min(y1, y); break; } } break; } if (y1 < 1e9) te = P.el(y1); }
  let sky = 0, n = 0; for (let i = Math.max(0, ap - 6); i <= Math.min(cw - 1, ap + 6); i++) { n++; const j = cy(te) - 3; if (j >= 0 && at(i, j) >= 0) sky++; }
  // the exact sides too: the outermost leaf or twig in the outermost column that holds a joined cell. The smoothed skyline runs up to two columns past it
  const side = ({ i, lim }, s) => { while (i !== ap && !(top[i] > -90 && up(top[i]) >= lim)) i -= s; let b = null; const low = Math.atan(lim + Math.tan(foot.e * RAD)) / RAD; for (let j = cy(te); j < ch && el(j) > low; j++) if (B[j * cw + i]) for (let y = j * cs; y < (j + 1) * cs; y++) for (let x = i * cs; x < (i + 1) * cs; x++) if (S[y * w + x] === 2 && (b == null || (x - b) * s > 0)) b = x; return b == null ? az(i) + s * cs * st / 2 : P.az(b + (s > 0 ? 1 : 0)); };
  // A neighbour whose crown hides the join: its own trunk shows below, or one side reaches much further than the other, or very far for the height. The weights were fitted on 136 scanned trees, alone and with a second one beside them (tests/tree/crown/fit.py); above 0 the wider side is not clear.
  const l = side(L, -1), r = side(R, 1), tall = up(te), cell = cs * st * RAD / tall, row = f => cy(Math.atan(f * tall + Math.tan(foot.e * RAD)) / RAD), on = (i, j) => at(i, j) > ON, post = (s, end) => {
    const y0 = row(.32), y1 = row(.18), n = y1 - y0 + 1, g = Math.max(3, Math.round(.05 / cell)); let best = 0; for (let i = i0 + s * Math.round(.06 / cell); i >= 0 && i < cw && (end - i) * s >= 0; i += s) {
      let f = 0, c = 0; for (let j = y0; j <= y1; j++) { f += on(i - 1, j) || on(i, j) || on(i + 1, j); let a = 0, b = 0; for (let k = 2; k <= g + 1; k++) { a += !on(i + k, j); b += !on(i - k, j); } c += Math.min(a, b) / g; } if (f / n > .75) best = Math.max(best, f / n * Math.min(1, c / n)); } return best; };
  const wl = Math.abs(Math.sin(l * RAD)), wr = Math.abs(Math.sin(r * RAD)), pl = post(-1, L.i), pr = post(1, R.i), pair = PAIR[0] * Math.max(pl, pr) + PAIR[1] * Math.log(Math.min(9, Math.max(wl / Math.max(.01, wr), wr / Math.max(.01, wl)))) + PAIR[2] * Math.max(wl, wr) / tall + PAIR[3];
  if (pair > 0 && !L.touch && !R.touch) (Math.abs(pl - pr) > .2 ? pl > pr : wl > wr) ? L.touch = true : R.touch = true;
  return { L, R, ap, te, tops: n && sky / n > .5, l, r, pair, ta: az(ap), D, B, cw, ch, cs, top, sm, cx, cy, az, el, seen };
}
const grayOf = P => { const g = new Float32Array(P.w * P.h); for (let i = 0; i < g.length; i++) g[i] = P.d[4 * i + 3] ? P.d[4 * i] * .3 + P.d[4 * i + 1] * .59 + P.d[4 * i + 2] * .11 : NaN; return g; };
const look = q => [Math.atan2(q.F[0], q.F[1]) / RAD, Math.asin(clamp(q.F[2], -1, 1)) / RAD];
// How far two frames disagree about where things stand, in degrees right and up, when both are laid out by the motion sensor. Null when the overlap is too small or too plain.
function apartOf(p, q) {
  const [a, e] = look(p), [b, f] = look(q), st = .22, halfA = Math.atan(p.w / 2 / p.f) / RAD, halfE = Math.atan(p.h / 2 / p.f) / RAD, da = ((b - a + 540) % 360) - 180, me = (e + f) / 2, sp = 1 / Math.max(.35, Math.cos(me * RAD));
  const box = { a0: a + da / 2 - (halfA * sp - Math.abs(da) / 2) * .8, a1: a + da / 2 + (halfA * sp - Math.abs(da) / 2) * .8, e0: Math.max(e, f) - halfE * .92, e1: Math.min(e, f) + halfE * .92, st }; if (box.a1 - box.a0 < 6 || box.e1 - box.e0 < 6) return null;
  box.e1 = Math.min(box.e1, 82); const A = stitch([{ ...p, reach: 2 }], box), B = stitch([{ ...q, reach: 2 }], box), w = A.w, h = A.h, X = grayOf(A), Y = grayOf(B);
  // slow changes of light are taken out first, so that sky over dark ground does not decide
  const flat = g => { const o = new Float32Array(g.length), r = 4, t = new Float32Array(g.length); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { let s = 0, n = 0; for (let k = -r; k <= r; k++) { const v = g[j * w + clamp(i + k, 0, w - 1)]; if (v === v) { s += v; n++; } } t[j * w + i] = n ? s / n : NaN; } for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { let s = 0, n = 0; for (let k = -r; k <= r; k++) { const v = t[clamp(j + k, 0, h - 1) * w + i]; if (v === v) { s += v; n++; } } o[j * w + i] = g[j * w + i] - s / n; } return o; };
  const x = flat(X), y = flat(Y), M = 16, score = (u, v, sk) => { let n = 0, xy = 0, xx = 0, yy = 0; for (let j = M; j < h - M; j += sk) for (let i = M; i < w - M; i += sk) { const s = x[j * w + i], t = y[(j + v) * w + i + u]; if (s === s && t === t) { n++; xy += s * t; xx += s * s; yy += t * t; } } return n < 60 || xx < n * 2 || yy < n * 2 ? -1 : xy / Math.sqrt(xx * yy); };
  let b0 = -1, bu = 0, bv = 0; for (let v = -M; v <= M; v += 2) for (let u = -M; u <= M; u += 2) { const s = score(u, v, 3); if (s > b0) { b0 = s; bu = u; bv = v; } }
  b0 = -1; const cu = bu, cv = bv, C = {}; for (let v = cv - 2; v <= cv + 2; v++) for (let u = cu - 2; u <= cu + 2; u++) { if (Math.abs(u) > M || Math.abs(v) > M) continue; const s = C[u + ',' + v] = score(u, v, 2); if (s > b0) { b0 = s; bu = u; bv = v; } }
  if (b0 < .45) return null; const sub = (l, m, r) => { const d = l - 2 * m + r; return d < 0 ? clamp(.5 * (l - r) / d, -.5, .5) : 0; }, c = (u, v) => C[u + ',' + v] ?? (Math.abs(u) > M || Math.abs(v) > M ? b0 : score(u, v, 2));
  return { a: (bu + sub(c(bu - 1, bv), b0, c(bu + 1, bv))) * st, e: -(bv + sub(c(bu, bv - 1), b0, c(bu, bv + 1))) * st, s: b0 };
}
function solve(A, b) { const n = b.length, M = A.map((r, i) => [...r, b[i]]); for (let a = 0; a < n; a++) { let p = a; for (let q = a; q < n; q++) if (Math.abs(M[q][a]) > Math.abs(M[p][a])) p = q; [M[a], M[p]] = [M[p], M[a]]; if (Math.abs(M[a][a]) < 1e-12) return null; for (let q = 0; q < n; q++) if (q !== a) { const k = M[q][a] / M[a][a]; for (let z = a; z <= n; z++) M[q][z] -= k * M[a][z]; } } return M.map((r, i) => r[n] / r[i]); }
const spinZ = (v, a) => { const c = Math.cos(a * RAD), s = Math.sin(a * RAD); return [v[0] * c + v[1] * s, v[1] * c - v[0] * s, v[2]]; };      // to the right by a
const tipUp = (v, ax, a) => { const c = Math.cos(a * RAD), s = Math.sin(a * RAD), k = ax[0] * v[0] + ax[1] * v[1] + ax[2] * v[2], x = [ax[1] * v[2] - ax[2] * v[1], ax[2] * v[0] - ax[0] * v[2], ax[0] * v[1] - ax[1] * v[0]]; return v.map((q, i) => q * c + x[i] * s + ax[i] * k * (1 - c)); };
// Settles where every frame looked, and the lens. The motion sensor holds each frame near its reading, closely when the phone was still and loosely when it moved. Pairs of pictures tie the frames to each other.
function settle(fr, pairs) {
  const n = fr.length, one = (key, up) => { const m = n + 1, A = Array.from({ length: m }, () => new Array(m).fill(0)), b = new Array(m).fill(0), add = (r, v, w) => { for (const i in r) { b[i] += w * r[i] * v; for (const j in r) A[i][j] += w * r[i] * r[j]; } };
    fr.forEach((q, i) => add({ [i]: 1 }, 0, 1 / (.09 + (q.rate * .05) ** 2))); add({ [n]: 1 }, 0, up ? 1 / .05 ** 2 : 1e9);
    // `far` is how many degrees the lens turned between the two pictures
    for (let go = 0; go < 3; go++) { const AA = A.map(r => [...r]), bb = [...b]; for (const p of pairs) { const w = p.w * 25; const r = { [p.i]: 1, [p.j]: -1, [n]: up ? look(fr[p.j])[1] - look(fr[p.i])[1] : 0 }; for (const i in r) { bb[i] += w * r[i] * p.m[key]; for (const j in r) AA[i][j] += w * r[i] * r[j]; } }
      const x = solve(AA, bb); if (!x) return null; if (go === 2) return x; for (const p of pairs) { const e = p.m[key] - (x[p.i] - x[p.j] + (up ? x[n] * (look(fr[p.j])[1] - look(fr[p.i])[1]) : 0)); p.w = 1 / (1 + (e / .15) ** 2); } } };
  for (const p of pairs) p.w = 1; const e = one('e', true); for (const p of pairs) p.w = 1; const a = one('a', false); if (!e || !a) return { f: 1 };
  fr.forEach((q, i) => { const g = [q.F, q.R, q.U].map(v => tipUp(spinZ(v, a[i]), spinZ([Math.cos(look(q)[0] * RAD), -Math.sin(look(q)[0] * RAD), 0], a[i]), e[i])); [q.F, q.R, q.U] = g; q.f *= 1 - e[n]; });
  return { f: 1 - e[n], e: e.slice(0, n), a: a.slice(0, n) };
}
let UP = 1, UPM = 1.2, UPA = .5, UPT = .5;
// From the joined pictures to metres. T: { d: level distance to the front of the trunk, p: angle down to the foot (negative), eye: phone height above the foot, rel: likely error of the distance as a share }.
const BH = 1.37, r2 = v => Math.round(v * 100) / 100;
// The line to the top touches the crown nearer to the student than the trunk, by a share of the crown's half width. The share comes from 43 scanned park and street trees seen from 48 places each (Zenodo 8412120, CC BY 4.0): for each angle up to the top, the 5%, 50% and 95% values.
const REACH = [[15, -.14, .17, .45], [25, -.15, .19, .46], [35, -.11, .23, .5], [45, .02, .29, .58], [55, .08, .37, .69], [65, .16, .53, .81], [75, .49, .69, .93]];
const topRange = (D, eye, e, half) => { const n = clamp((e - 15) / 10, 0, 5.999), i = n | 0, q = n - i, t = Math.tan(e * RAD); return [3, 2, 1].map(c => eye + Math.max(.3, D - (REACH[i][c] * (1 - q) + REACH[i + 1][c] * q) * half) * t); };      // low, middle, high
function trunkAt(frames, T, wide) {      // the strip of trunk round chest height, straight from the sharpest frames
  const st = clamp(.7 / T.d, .03, .12), up = z => Math.atan2(z - T.eye, T.d) / RAD, A = clamp(Math.atan(wide / T.d) / RAD, 5, 36), P = stitch(frames, { a0: -A, a1: A, e0: up(.45), e1: up(2.35), st }); let n = 0; for (let i = 3; i < P.d.length; i += 4 * 7) n += P.d[i] > 0; if (n < P.d.length / 28 * .5) return null;
  const k = 1 / (RAD * T.d * st), lim = [.05 * k, Math.min(1.5 * wide * k, P.w * .9)], y = P.py(up(BH)); let t = trunkFind(P.d, P.w, P.h, P.px(0), P.py(T.p), lim); if (!t) return null;
  // the same trunk goes on above: a pair of sides counts for more when the strip above holds a pair in line with it
  const Q = UP && stitch(frames, { a0: -A, a1: A, e0: up(2.2), e1: up(4.1), st }); let m = 0; if (Q) for (let i = 3; i < Q.d.length; i += 28) m += Q.d[i] > 0;
  if (Q && m > Q.d.length / 28 * .8) { const u = trunkFind(Q.d, Q.w, Q.h, P.px(0), Q.py(T.p), lim, UPM); if (u) { const y1 = Q.h * .75, y0 = P.h * .15, gapY = P.py(Q.el(y1)) - y0; for (const c of t.all) { const [l, r] = c.at(y0 + gapY * .5), w0 = r - l; let b = 0; if (w0 > lim[0] * .6) for (const v of u.all) { const [p, q] = v.at(y1 - gapY * .5), miss = (Math.abs(p - l) + Math.abs(q - r)) / w0; b = Math.max(b, (UPA * v.all) * Math.max(0, 1 - miss / UPT)); } c.sum = c.all + b; } t = t.pick(c => c.sum); } }
  const [l, r] = t.at(y); if (!(r - l > .04 * k)) return null;
  return { l: P.az(l), r: P.az(r), kl: t.l.k, kr: t.r.k, gap: t.gap, score: t.score, half: t.half, sure: t.gap > 2 && t.score > 5.5 && !(t.half && t.half.v > .8 && t.half.u > .45 && t.half.da > -6), P, e: up(BH), y };
}
// Trunk width: 90% of the 251 taped trunks the finder was sure of came within 14%. A thin or far trunk adds one and a half camera pixels on each side.
// Crown width: true width as a share of the marked width, for each angle up to the top: the 5% and 95% values. From 136 scanned trees, 62 of them forest trees in leaf, seen from up to 30 places each (Zenodo 10035928, 4557401 and 8412120, CC BY 4.0). It is the width seen from where the student stands.
const CROWN = [[25, .94, 1.17], [35, .93, 1.15], [45, .9, 1.17], [55, .87, 1.21], [65, .82, 1.26], [75, .73, 1.56]];
const crownShare = e => { const n = clamp((e - 25) / 10, 0, 4.999), i = n | 0, q = n - i; return [1, 2].map(c => CROWN[i][c] * (1 - q) + CROWN[i + 1][c] * q); };
function sizes(m, T) {       // m: the marks, as angles. Gives the record the app keeps.
  const half = Math.abs(m.wr - m.wl) / 2 * RAD, r = T.d * Math.sin(half) / (1 - Math.sin(half)), D = T.d + r, c = (m.wl + m.wr) / 2, z = e => T.eye + D * Math.tan(e * RAD), x = a => D * Math.sin(a * RAD);
  const k = m.lx, lean = Math.atan(k) / RAD, xl = Math.min(x(m.l), -r), xr = Math.max(x(m.r), r), cb = clamp(z(m.cb), .3, 1e3), HH = topRange(D, T.eye, m.te, (xr - xl) / 2), H = Math.max(1, HH[1]), w = 2 * r * Math.cos(Math.atan(k)), ew = Math.hypot(T.rel, .14, 3 * T.d * (T.px || 0) / w), et = D / Math.cos(m.te * RAD) ** 2 * .35 * RAD;
  return { d: D, H, w, cb: Math.min(cb, H * .95), xl, xr, lean: Math.abs(lean), sign: lean < 0 ? -1 : 1, Hr: [Math.max(1, H - Math.hypot(H - HH[0], H * T.rel, et)), H + Math.hypot(HH[2] - H, H * T.rel, et)], wr: [w * Math.max(.1, 1 - ew), w * (1 + ew)], leanEr: m.leanEr || 2, cwr: crownShare(m.te).map((k, i) => (xr - xl) * (i ? 1 + Math.hypot(k - 1, T.rel) : Math.max(.1, 1 - Math.hypot(1 - k, T.rel)))) };
}
function measure(frames, near, T) {    // everything the pictures can tell
  
  // looked for twice: trunks up to 1.2 m wide in a narrow strip, then up to 2.4 m in a wide one. The wide one counts only when it is clearly better
  const tryAt = f => { const a = trunkAt(f, T, .8); const b = trunkAt(f, T, 1.6); if (!a || !b) return a || b; if (b.sure && b.score > a.score + 2 && !T.slim) return Object.assign(b, { alt: true }); if (Math.abs((b.r - b.l) / (a.r - a.l) - 1) > .25 && a.score < 9) a.sure = false; return a; }, tk = near.length && tryAt(near) || tryAt(frames), half0 = tk ? (tk.r - tk.l) / 2 : 1.5, mid0 = tk ? (tk.l + tk.r) / 2 : 0;
  let e1 = -90, e0 = 90, a0 = 0, a1 = 0; for (const q of frames) { const [a, e] = look(q), h = Math.atan(q.h / 2 / q.f) / RAD, s = Math.atan(q.w / 2 / q.f) / RAD; e1 = Math.max(e1, e + h); e0 = Math.min(e0, e - h); const m = s / Math.max(.45, Math.cos(e * RAD)); a0 = Math.min(a0, a - m); a1 = Math.max(a1, a + m); }
  e1 = Math.min(e1, 84); e0 = Math.max(e0, T.p - 14); a0 = Math.max(a0, -85); a1 = Math.min(a1, 85); const st = Math.max(.09, Math.sqrt((a1 - a0) * (e1 - e0) / 1.1e6)), P = stitch(frames, { a0, a1, e0, e1, st }), S = skyOf(P);
  // the middle line of the trunk, only when the trunk is certain, as degrees right for each degree up: straight on from chest height
  const st2 = tk ? tk.P.st : 1, kl = tk && tk.score > 5.5 && (tk.sure || tk.gap > 1) && Math.abs(tk.kl + tk.kr) < 1.1 ? -(tk.kl + tk.kr) / 2 : 0, line = tk ? e => mid0 + clamp((e - tk.e) * kl, -25, 25) : null, C = crownOf(P, S, { a: 0, e: T.p }, line);
  const lx = kl, D = T.d; // near level, degrees right for each degree up is metres right for each metre up
  // the lowest big branches: the lowest row above the trees behind where the joined body is clearly wider than the trunk
  const back = Math.max(C.L.back, C.R.back) * (Math.tan(C.te * RAD) - Math.tan(T.p * RAD)) + Math.tan(T.p * RAD), eb = Math.atan(back) / RAD, spread = Math.max(4 * half0 / .5, .12 * (C.r - C.l), 3); let cb = null, first = null, rows = 0, held = 0, most = 0;
  for (let j = C.cy(Math.max(tk ? tk.e + 1 : T.p + 5, T.p + 4)); j >= C.cy(C.te); j--) { const e = C.el(j); let i = C.cx(line ? line(e) : 0), l = i, r = i, g = 0, n = 0; const on = q => q >= 0 && q < C.cw && C.B[j * C.cw + q]; for (g = 0; g < 3 && l > 0; l--) { if (on(l)) { n++; g = 0; } else g++; } for (g = 0; g < 3 && r < C.cw; r++) { if (on(r)) { n++; g = 0; } else g++; } const wide = n * C.cs * st > spread && r - l > 0; if (e > eb + 1) { if (first == null) first = [e, wide]; rows++; held += n > 0; most = Math.max(most, n * C.cs * st); if (wide) { cb = e; break; } } }
  const bare = cb == null && rows > 2 && held > .6 * rows && most < 1.5 * 2 * half0 + 2 * C.cs * st;      // nothing above the trees behind is wider than the trunk itself, by more than the size of a cell on each side
  { const lo = Math.tan(T.p * RAD), hi = Math.tan(C.te * RAD); if (cb != null && Math.tan(cb * RAD) - lo > .7 * (hi - lo)) cb = null; }      // a crown that is only the top third is a missed branch
  const cbSure = cb != null && first && !first[1]; if (!cbSure) { const lo = Math.tan(T.p * RAD), hi = Math.tan(C.te * RAD), share = (back - lo) / (hi - lo); cb = Math.atan(lo + (hi - lo) * (first && share < .35 ? Math.max(share, .12) : .3)) / RAD; }
  const marks = { te: C.te, ta: C.ta, l: C.l, r: C.r, cb, wl: tk ? tk.l : -1.5, wr: tk ? tk.r : 1.5, lx, leanEr: 2 };
  return { P, tk, C, marks, bare, wide: [most, 2 * half0, C.cs * st, rows, cb], sure: { top: C.tops, l: !C.L.cut && !C.L.touch, r: !C.R.cut && !C.R.touch, w: !!tk && tk.sure, cb: cbSure }, off: { l: C.L.cut, r: C.R.cut } };
}
let P = null, st = null, raf = 0, S = [], onM = null, abs = null; const $ = q => P.el.querySelector(q), now = () => performance.now();
const CSS = `.tr{font:16px/1.35 -apple-system,"Segoe UI",Roboto,sans-serif}.tr button{font:inherit;color:#fff}.tr .x{position:absolute;right:12px;top:calc(10px + var(--sat));width:44px;height:44px;border-radius:12px;background:rgba(16,16,16,.8);font-size:26px;line-height:1}
.tr .say{position:absolute;left:12px;right:64px;top:calc(10px + var(--sat));background:rgba(16,16,16,.8);border-radius:12px;padding:9px 14px;pointer-events:none}.tr .say b{display:block;font-size:18px;line-height:1.25}.tr .say span{display:block;font-size:15px;color:#d6d6d6;margin-top:2px}.tr .say span:empty{display:none}
.tr .how{position:absolute;left:50%;bottom:calc(84px + var(--sab));width:190px;margin-left:-95px;background:rgba(16,16,16,.62);border-radius:16px;pointer-events:none}.tr .how.low{left:12px;margin:0;width:140px}.tr .how svg{display:block;width:100%}
.tr .go{position:absolute;left:12px;right:12px;bottom:calc(16px + var(--sab));height:54px;border-radius:14px;background:#f5f5f5;color:#111!important;font-weight:600;font-size:17px}.tr .go.dim{background:rgba(16,16,16,.8);color:#fff!important;font-weight:400}
.tr .go.back{right:50%;margin-right:5px;background:#2c2c2c;color:#fff!important;font-weight:400}.tr .go.back:not([hidden])+.yes{left:50%;margin-left:5px}
.tr .alt{position:absolute;left:12px;right:12px;bottom:calc(80px + var(--sab));height:50px;border-radius:14px;background:rgba(16,16,16,.85);font-size:17px}
.tr canvas.pic{position:absolute;touch-action:none}.tr.fit{background:#101010}.tr .vals{position:absolute;right:12px;display:flex;flex-direction:column;gap:7px;width:118px}.tr .vals div{font-size:13px;color:#a3a3a3;line-height:1.2}.tr .vals b{display:block;color:#fff;font-size:17px}
.tr .vals.wide{display:grid;grid-template-columns:1fr 1fr;width:auto;align-content:center;gap:12px 8px}
.tr .zc{font-size:13px;color:#a3a3a3;position:absolute;right:12px;width:118px}
@keyframes trS{0%,12%{transform:rotate(14deg)}70%,100%{transform:rotate(-42deg)}}@keyframes trF{0%,12%{opacity:0}30%{opacity:1}}@keyframes trL{0%,10%{transform:translateX(22px)}75%,100%{transform:translateX(-26px)}}@keyframes trR{0%,10%{transform:translateX(-22px)}75%,100%{transform:translateX(26px)}}`;
const PERSON = `<g stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round"><circle cx="34" cy="80" r="6" fill="#fff" stroke="none"/><path d="M34 88v22M34 110l-7 16M34 110l7 16M34 93l15 -6"/></g>`, TREE = `<path d="M150 126V66" stroke="#b98a5a" stroke-width="7"/><ellipse cx="150" cy="46" rx="27" ry="34" fill="#8fc08a" fill-opacity=".75"/><path d="M10 127h170" stroke="#a3a3a3" stroke-width="2"/>`;
const SWEEP = up => `<svg viewBox="0 0 190 134">${TREE}${PERSON}<g style="transform-origin:52px 86px;${up ? 'animation:trS 3s ease-in-out infinite' : 'transform:rotate(21deg)'}"><rect x="48" y="76" width="5" height="19" rx="2" fill="#ffd08a"/><path d="M56 86h84" stroke="#ffd08a" stroke-width="2.5" stroke-dasharray="6 5"/></g>${up ? '' : '<circle cx="150" cy="124" r="9" fill="none" stroke="#ffd08a" stroke-width="3"/>'}</svg>`;
const WALK = `<svg viewBox="0 0 190 134">${TREE}<g style="animation:trR 2.6s ease-in-out infinite">${PERSON}<rect x="48" y="76" width="5" height="19" rx="2" fill="#ffd08a" transform="rotate(50 50 86)"/><path d="M54 90l26 34" stroke="#ffd08a" stroke-width="2.5" stroke-dasharray="6 5"/></g></svg>`;
const TURN = s => `<svg viewBox="0 0 190 90"><path d="M95 78V52" stroke="#b98a5a" stroke-width="6"/><ellipse cx="95" cy="36" rx="58" ry="24" fill="#8fc08a" fill-opacity=".75"/><g style="animation:${s < 0 ? 'trL' : 'trR'} 2.4s ease-in-out infinite"><rect x="78" y="16" width="34" height="56" rx="6" fill="none" stroke="#ffd08a" stroke-width="3"/></g><path d="${s < 0 ? 'M30 82H10m7 -6l-7 6 7 6' : 'M160 82h20m-7 -6l7 6 -7 6'}" stroke="#ffd08a" stroke-width="3" fill="none"/></svg>`;
// ---------- where the phone points, from its own sensor ----------
function feel(e) {
  if (e.beta == null) return; const isAbs = e.type === 'deviceorientationabsolute'; if (isAbs && abs === false) return; if (!isAbs) abs = false;
  const A = (e.alpha || 0) * RAD, B = e.beta * RAD, G = e.gamma * RAD, cA = Math.cos(A), sA = Math.sin(A), cB = Math.cos(B), sB = Math.sin(B), cG = Math.cos(G), sG = Math.sin(G), X = [cA * cG - sA * sB * sG, cG * sA + cA * sB * sG, -cB * sG], Y = [-cB * sA, cA * cB, sB], Z = [cG * sA * sB + cA * sG, sA * sG - cA * cG * sB, cB * cG], s = (screen.orientation?.angle ?? self.orientation ?? 0) * RAD, F = Z.map(v => -v), U = X.map((x, i) => x * Math.sin(s) + Y[i] * Math.cos(s));
  const t = now(), ts = Math.abs(e.timeStamp - t) < 1000 ? e.timeStamp : t; if (S.length && ts <= S[S.length - 1].t) return; S.push({ t: ts, F, U }); if (S.length > 400) S.splice(0, 100);
}
const orth = (F, U) => { const lf = Math.hypot(...F); F = F.map(v => v / lf); const k = U[0] * F[0] + U[1] * F[1] + U[2] * F[2]; U = U.map((v, i) => v - k * F[i]); const l = Math.hypot(...U); U = U.map(v => v / l); return { F, U, R: [F[1] * U[2] - F[2] * U[1], F[2] * U[0] - F[0] * U[2], F[0] * U[1] - F[1] * U[0]] }; };
function poseAt(t, half = 25) {      // the mean over a short time round t, and how fast the phone was turning then
  const q = S.filter(s => Math.abs(s.t - t) <= half); if (!q.length) { let b = null; for (const s of S) if (!b || Math.abs(s.t - t) < Math.abs(b.t - t)) b = s; if (!b || Math.abs(b.t - t) > 250) return null; q.push(b); }
  const m = k => [0, 1, 2].map(i => q.reduce((a, s) => a + s[k][i], 0) / q.length), w = S.filter(s => Math.abs(s.t - t) < 120), a = w[0], b = w[w.length - 1], rate = w.length > 1 ? Math.acos(clamp(a.F[0] * b.F[0] + a.F[1] * b.F[1] + a.F[2] * b.F[2], -1, 1)) / RAD / Math.max(.02, (b.t - a.t) / 1000) : 0; return { ...orth(m('F'), m('U')), rate };
}
const LAG = () => { let v = 0; const q = app.picDelay; if (q && q.known) v = +q.s; else try { v = +localStorage.lensL2; } catch {} return (v > 0 && v < .35 ? v : .07) * 1000; };
const lensOf = v => app.F / Math.max(app.W / v.videoWidth, app.H / v.videoHeight);      // focal length in pixels of the camera's own picture
// ---------- inside the iPhone app ----------
// The app tracks the phone itself and hands over single pictures, each with the direction it was taken in. So the direction comes from there, and a walk back from the trunk is measured by the app.
const nat = () => { const v = app.video(); return v && typeof v.pose === 'function' ? v : null; };
const feelApp = () => { const V = app.V; if (V && V.f && V.u) { S.push({ t: now(), F: [...V.f], U: [...V.u] }); if (S.length > 400) S.splice(0, 100); } };
// ---------- pictures ----------
let cvS = null, cvB = null;
function snap(big) {
  const v = app.video(); if (!v || v.readyState < 2 || !v.videoWidth) return null; const N = nat(), q0 = N && N.pose(); if (N && !q0) return null; const t = N ? N.at : now() - LAG(), p = N ? { ...orth(q0.f, q0.u), rate: (poseAt(t - 120, 60) || { rate: 0 }).rate } : poseAt(t); if (!p) return null; const vw = v.videoWidth, vh = v.videoHeight, k = big ? 1 : Math.min(1, 960 / Math.max(vw, vh)), w = Math.round(vw * k), h = Math.round(vh * k), c = big ? (cvB ||= document.createElement('canvas')) : (cvS ||= document.createElement('canvas')); if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
  const g = c.getContext('2d', { willReadFrequently: true }); let cx = 0, cw = w; if (big) { cw = Math.min(w, Math.round(w * .8)); cx = (w - cw) >> 1; } g.drawImage(v, 0, 0, w, h); const im = g.getImageData(cx, 0, cw, h); return { d: im.data, w: cw, h, f: (N ? q0.F / Math.max(app.W / vw, app.H / vh) : lensOf(v)) * k, ...p, F: spinZ(p.F, -st.az), R: spinZ(p.R, -st.az), U: spinZ(p.U, -st.az), reach: .7, t };
}
function groundOn(p, m) {      // along the sight line over the real ground, until it meets the soil
  const b = (m ? m.b : app.bearing()) * RAD, e = m || app.eye, z0 = app.elev(e.x, e.y), hh = phoneUp(), t = Math.tan(p * RAD), hit = q => app.elev(e.x + Math.sin(b) * q, e.y + Math.cos(b) * q) - z0 - hh; let was = -hh; if (t > .15) return null;
  for (let q = .1; q <= 60; q += .1) { const gap = hit(q) - q * t; if (gap >= 0) { const d = q - .1 + .1 * -was / (gap - was); return { d, z: hit(d) + hh, x: e.x + Math.sin(b) * d, y: e.y + Math.cos(b) * d }; } was = gap; } return null;
}
// The phone's height: learned by the camera while walking (app.phoneCm). Not learned: somewhere between the elbow of a short woman and the eyes of a tall man, 0.93 to 1.75 m (5% and 95% values, 2012 survey of U.S. Army personnel, tables of the Ergonomics Center of North Carolina).
const phoneCm = () => { if (nat()) return app.tall ? 2 : 0; let c = 0; try { c = +localStorage.phoneCm; } catch {} return app.phoneCm || c || 0; }, phoneUp = () => phoneCm() ? app.phoneH : 1.34, phoneSd = () => { const c = phoneCm(); return c > 0 ? Math.max(.02, c / 200) : .21; };
// Where the trunk stands and how sure that is, from the sight line at the tap. Worked out again when the phone's height is learned later.
function place(m) {
  const g = groundOn(m.e, m); if (!g) return null; const sB = Math.sin(m.b * RAD), cB = Math.cos(m.b * RAD), s = m.s / 1.73, rise = app.elev(g.x + sB * .5, g.y + cB * .5) - app.elev(g.x - sB * .5, g.y - cB * .5), dip = Math.max(.02, rise - Math.tan(m.e * RAD)), hand = phoneSd() / dip / g.d, tilt = .35 * RAD / Math.cos(m.e * RAD) ** 2 / dip;
  // the student may stand somewhere else on the map than the app thinks: the same sight line from 8 places round it. s holds 95 of 100, which is 2.45 times the spread along one axis; the 8 places stand at 1.41 times that spread
  let q = 0; for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, k = groundOn(m.e, { ...m, x: m.x + s * Math.sin(a), y: m.y + s * Math.cos(a) }), v = k ? k.d / g.d - 1 : 1; q += Math.min(1, v * v) / 8; } const land = Math.sqrt(q);
  // the mean hides the rare spot where the sight line skims a rise and lands far off: the worst of 8 places on the full circle, and of the tilt error up and down
  let worst = 0; for (let i = 0; i < 10; i++) { const a = i * Math.PI / 4, on = i < 8, k = groundOn(m.e + (on ? 0 : i === 8 ? .35 : -.35), on ? { ...m, x: m.x + m.s * Math.sin(a), y: m.y + m.s * Math.cos(a) } : m); worst = Math.max(worst, k ? Math.abs(Math.log(k.d / g.d)) : 9); }
  return { g, hand, land, worst, T: { d: g.d, p: m.e, eye: phoneUp() - g.z, rel: Math.min(.8, Math.hypot(1.64 * hand, tilt, 1.64 * land)) } };
}
// ---------- the steps ----------
function open() {
  const v = app.video(); if (!app.camOn || !app.motion || !v) return app.say('Measuring a tree needs the camera and the motion sensor. Tap Start on the first screen and allow both.', 7000);
  if (!document.getElementById('trcss')) { const s = document.createElement('style'); s.id = 'trcss'; s.textContent = CSS; document.head.append(s); }
  S = []; abs = null; onM = feel; if (!nat()) { addEventListener('deviceorientation', onM); addEventListener('deviceorientationabsolute', onM); } P = app.full('tree', shut); P.el.classList.add('tr');
  restart();
}
const spotOf = () => { if (st && st.walk) return st.walk; if (!nat() || !st || !st.k0 || !st.at || st.far) return null; return { x: st.at.x, y: st.at.y, er: st.m ? Math.hypot(.15, st.T.d * Math.hypot(st.k0.hand * 1.64, .35 * RAD * (st.T.d ** 2 + st.T.eye ** 2) / st.T.eye / st.T.d)) : ARM, e: [app.eye.x, app.eye.y], t: now() }; };
function restart(goal, keep, why, trunk) {
  P.el.classList.remove('fit');
  P.el.innerHTML = `<div class="say" role="status"><b></b><span></span></div><button class="x" aria-label="Close">\u00d7</button><div class="how"></div><button class="alt" hidden></button><button class="go"></button>`; $('.x').onclick = () => P.close(); aim(goal, keep, why, trunk); cancelAnimationFrame(raf); raf = requestAnimationFrame(tick);
}
function shut() { cancelAnimationFrame(raf); removeEventListener('deviceorientation', onM); removeEventListener('deviceorientationabsolute', onM); S = []; st = null; P = null; if (cvB) cvB.width = cvB.height = 0; if (cvS) cvS.width = cvS.height = 0; }
const tell = (b, s = '') => { const x = $('.say b'), y = $('.say span'); if (x.textContent !== b) x.textContent = b; if (y.textContent !== s) y.textContent = s; };
const how = (k, html) => { if (st.how !== k) { st.how = k; $('.how').innerHTML = html; $('.how').hidden = !html; $('.how').className = 'how' + (k === 'up' ? ' low' : ''); } }, key = (t, fn, dim) => { const b = $('.go'); b.hidden = !t; b.textContent = t; b.onclick = fn; b.className = 'go' + (dim ? ' dim' : ''); alt(''); }, alt = (t, fn) => { const b = $('.alt'); if (!b) return; b.hidden = !t; b.textContent = t; b.onclick = fn; const h = $('.how'); h.hidden = !!t || !h.innerHTML; };
// The camera learns the phone's height from a few steps (the ground tool, app.fit). Only while it runs and does not know it yet, and never as a condition.
const learning = () => { const f = app.fit; return !phoneCm() && !!(f && f.state && f.state.on); };
// The other way to know the distance, without the map: the student stands at the trunk, then walks back while the camera follows the walk (app.fit.view). The sight line to the foot then gives the phone's height over it.
// PATH: share the camera's walk was off beside Apple's tracking on real iPhone clips, at most (topofit/README.md). ARM: the phone is held up to about an arm's length from the trunk.
const PATH = () => nat() ? .01 : .16, ARM = .5, walkAt = () => { if (nat()) return [app.eye.x, app.eye.y]; const v = app.fit && app.fit.view && app.fit.view(); return v && !v.late ? v.eye : null; };
const JUMP = .4;      // m between two looks: more than a step, so the camera corrected its place and the trunk moves along with it
function follow() {      // while the student stands and tilts, the camera may lose the ground: the first place it gives afterwards is where the student still stands
  const w = st.walk; if (!w) return; if (st.step !== 'aim' && st.step !== 'to') { w.still = true; return; } if (w.lost) return; const e = walkAt(); const t = now(); if (!e) { if (!w.still && t - w.t > 2500) w.lost = true; return; } if (!w.e) { w.x = e[0]; w.y = e[1]; } else { const dx = e[0] - w.e[0], dy = e[1] - w.e[1]; if (w.still || Math.hypot(dx, dy) > JUMP + 2 * (t - w.t) / 1000) { w.x += dx; w.y += dy; } } w.still = false; w.e = [e[0], e[1]]; w.t = t; }
const follows = () => { const f = app.fit; return !!nat() || !!(f && f.view && (walkAt() || f.state && f.state.on)); };
const farSay = () => ['Line up first', 'Your place on this uneven land is not sure enough to size a tree.'];
// The distance is not sure from here: the pictures are taken first, then the student walks up to the trunk once, and the camera measures that way. Then the pictures are read with the true distance.
const NEARBY = 1.5;      // m walked before the button shows, so that it cannot be tapped at the start
function toTrunk() { st.step = 'to'; st.g = null; st.t2 = now(); st.sd0 = 1.64 * phoneSd() / phoneUp(); if (!st.walk) st.walk = {}; app.note('tree: pictures taken, walk to the trunk'); how('walk', WALK); st.say = ''; toSay(); }
function toSay() {
  const w = st.walk, d = walked(), k = w.lost ? 'lost' : !w.e || w.still ? now() - st.t2 > 15000 ? 'dark' : 'look' : d < NEARBY ? 'go' : 'near'; if (st.say === k) return; st.say = k;
  if (k === 'lost') { app.note('tree: the walk was lost'); tell('The camera lost the way', 'Go back to where you took the pictures. They are kept.'); return key('Walk again', () => { st.walk = {}; st.t2 = now(); st.say = ''; }); }
  if (k === 'look' || k === 'dark') { tell('Point the phone at the ground', k === 'look' ? 'Stay where you are until the app sees it.' : 'The camera cannot follow the ground here.'); key('', null); if (k === 'dark') alt('Line up instead', toLine); return; }
  tell('Walk to the tree', 'Point the phone at the ground ahead. Stop at the trunk.'); key(k === 'near' ? 'I am at the trunk' : '', atTrunk);
}
function atTrunk() {
  const w = st.walk, d0 = walked(); if (d0 == null) return; const d = d0 + ARM / 2, p = st.T.p, eye = -d * Math.tan(p * RAD), k = d / d0, x = w.x + (w.e[0] - w.x) * k, y = w.y + (w.e[1] - w.y) * k, hand = nat() ? 0 : Math.max(st.sd0, 1.64 * phoneSd() / phoneUp());
  st.m = null; st.far = false; st.walk = null; setPlace({ g: { d, z: phoneUp() - eye, x, y }, hand: 0, land: 0, T: { d, p, eye, rel: Math.min(.8, Math.hypot(hand, PATH(), ARM / d)) } }); app.note(`tree: walked ${d.toFixed(1)} m to the trunk`); st.step = 'work'; how('', ''); key('', null); tell('Working it out\u2026'); setTimeout(() => { if (st && st.step === 'work') read(); }, 60);
}
const toLine = () => { P.close(); app.lineUp ? app.lineUp() : app.say('Tap Line up at the top of the screen.', 5000); }, wayOn = () => key('Line up', toLine);
const walked = () => { const w = st.walk; return w && !w.lost && w.e ? Math.hypot(w.e[0] - w.x, w.e[1] - w.y) : null; };
function aim(goal, keep, why, trunk) { st = { walk: trunk || null, goal: +goal || 0, keep: keep || null, why: why || '', step: 'aim', learn: !goal && !why && learning(), az: 0, fr: [], near: [], pairs: [], t0: now() }; how('aim', SWEEP(false)); tell('Put the circle on the foot of the trunk'); key('Mark the tree', mark); }
// Where the circle pointed: the mean over the time the hand held it there, up to 0.7 s before the tap, so that shake cancels out
function steady() {
  const t = now() - 60, last = poseAt(t, 60); if (!last) return poseAt(t, 160); let from = t; for (let i = S.length - 1; i >= 0 && t - S[i].t < 700; i--) { const s = S[i], c = s.F[0] * last.F[0] + s.F[1] * last.F[1] + s.F[2] * last.F[2]; if (s.t <= t && Math.acos(clamp(c, -1, 1)) / RAD > .9) break; from = s.t; } return poseAt((from + t) / 2, Math.max(60, (t - from) / 2));
}
// How far off the student's place may be, 95 of 100. Before a line-up the phone's own GPS accuracy counts (68 of 100, so 1.63 times as much)
const spotS = e => { const N = nat(); if (N && app.natSeen && app.natSeen(app.eye.x, app.eye.y)) { const g = e == null ? null : groundOn(e); if (g && app.natSeen(g.x, g.y)) return .1; } const s = app.spot ? app.spot().s : app.sureM || 3; return app.lined || !app.acc ? s : Math.max(s, 1.63 * app.acc); };
const rough = e => { const k = place({ e, b: app.bearing(), x: app.eye.x, y: app.eye.y, s: spotS(e) }); return !!k && k.land > .15; };
const GOOD = .25;      // the height range grows with the error of the distance. Past a quarter, a walk to the trunk and back (off by about 17% at most, see PATH) knows the distance better
const MOST = .6;      // a distance known to 60% still gives a rough size, shown as a wide range with the reason. Beyond that the low end says nothing
const SKIM = .4, unsure = k => !k || k.T.rel > GOOD || k.worst > SKIM;      // SKIM: the worst case as a ratio, e to the .4 is 1.5. With it, 1 in 200 distances was off by over a third on the land round Overton, before about 1 in 95 (tests/tree/worst.mjs)
const placeOf = e => place({ e, b: app.bearing(), x: app.eye.x, y: app.eye.y, s: spotS(e) });
const setPlace = k => { st.k0 = k; st.at = { x: k.g.x, y: k.g.y }; st.gs = k.g.z / k.g.d * 100; st.T = { ...k.T, px: st.T ? st.T.px : 0 }; };
function up1(e) {
  st.step = 'up'; st.last = null; st.still = 0; st.hi = e; st.t1 = now(); app.note('tree marked'); how('up', SWEEP(true)); tell('Tilt up slowly to the top'); key('', null); if (navigator.vibrate) navigator.vibrate(30);
}
function markWalk(p, e) {
  const d = walked(); if (d == null) { app.note('tree: the walk was lost'); return restart(0, st.keep, 'The camera lost the way back'); } if (d < 2) return tell('Move back until the ring is green'); if (e > -1) return tell('Put the circle on the foot of the trunk', 'Tilt down a little.');
  st.az = Math.atan2(p.F[0], p.F[1]) / RAD; st.b = app.bearing(); st.m = null; const eye = -d * Math.tan(e * RAD), z = phoneUp() - eye, b = st.b * RAD, dn = nat() ? PATH() : Math.hypot(phoneSd() / phoneUp(), PATH()), rel = Math.min(.8, Math.hypot(dn, (st.walk.er ?? ARM) / d));
  if (eye > 6) return tell('Put the circle on the foot of the trunk'); setPlace({ g: { d, z, x: st.walk.x, y: st.walk.y }, hand: 0, land: 0, T: { d, p: e, eye, rel } }); app.note(`tree marked after a walk of ${d.toFixed(1)} m`);
  up1(e);
}
function mark() {
  const p = steady(); if (!p) return tell('Waiting for the motion sensor'); const e = Math.asin(p.F[2]) / RAD; if (st.walk) return markWalk(p, e); const g = groundOn(e), can = follows();
  if (!g && !(can && e < -1)) return tell('Put the circle on the foot of the trunk', 'The circle is above the ground. Tilt down.'); st.az = Math.atan2(p.F[0], p.F[1]) / RAD; st.b = app.bearing(); st.m = { e, b: st.b, x: app.eye.x, y: app.eye.y, s: spotS(e) }; const pl = g && place(st.m), rel = pl ? pl.T.rel : 9;
  if (can && unsure(pl)) {      // a rough distance is enough to take the pictures. No size is shown before the walk
    const d = clamp(g ? g.d : phoneUp() / Math.tan(-e * RAD), 4, 35), eye = -d * Math.tan(e * RAD), v = walkAt(); st.far = true; if (v) st.walk = { x: v[0], y: v[1], e: [v[0], v[1]], t: now() }; app.note('tree: distance to ' + Math.round(rel * 100) + '%, a walk will give it');
    setPlace({ g: { d, z: phoneUp() - eye, x: st.m.x, y: st.m.y }, hand: 0, land: 0, T: { d, p: e, eye, rel: MOST } }); return up1(e); }
  if (g.d < 2) return tell('Move back until the ring is green', ''); if (g.d > 40) return tell('Come closer until the ring is green', '');
  if (rel > MOST) { st.block = now(); app.note('tree held back: distance to ' + Math.round(rel * 100) + '%'); tell(...farSay()); wayOn(); return; }
  setPlace(pl);
  up1(e);
}
const keep = q => { q.rate = q.rate || 0; const n = st.fr.length, A = look(q); let best = -1, bd = 1e9; st.fr.forEach((k, i) => { if (i === n - 1) return; const B = look(k), d = Math.hypot((A[0] - B[0]) * Math.cos(A[1] * RAD), A[1] - B[1]); if (d < bd) { bd = d; best = i; } }); st.fr.push(q); const tie = i => { const m = apartOf(st.fr[i], q); if (m) st.pairs.push({ i, j: n, m }); }; if (n) tie(n - 1); if (best >= 0 && bd < 11 && (st.step === 'side' || n > 3 && bd < 5)) tie(best); };
function glance() {      // a quick small look at all the pictures so far: is there sky above the tree, and do the crown's sides show?
  const st0 = .3, q = st.fr.map(f => ({ ...f })); let e1 = -90, a0 = 0, a1 = 0; for (const f of q) { const [a, e] = look(f); e1 = Math.max(e1, e + Math.atan(f.h / 2 / f.f) / RAD); const m = Math.atan(f.w / 2 / f.f) / RAD / Math.max(.45, Math.cos(e * RAD)); a0 = Math.min(a0, a - m); a1 = Math.max(a1, a + m); }
  const p = stitch(q, { a0: Math.max(-85, a0), a1: Math.min(85, a1), e0: st.T.p - 4, e1: Math.min(84, e1), st: st0 }), c = crownOf(p, skyOf(p), { a: 0, e: st.T.p }, null); return c;
}
function tick() {
  if (!P || !st) return; raf = requestAnimationFrame(tick); if (!app.motion && st.step !== 'fit') { st.g = null; return; } if (nat()) { feelApp(); const N = nat(); N.most = st.step === 'side' || st.step === 'up' && st.e > 25 ? 960 : 1600; } const p = poseAt(now(), 40); if (!p) { if (now() - st.t0 > 2500 && st.step === 'aim') tell('Waiting for the motion sensor', 'Move the phone a little.'); return; } const e = Math.asin(clamp(p.F[2], -1, 1)) / RAD, a = ((Math.atan2(p.F[0], p.F[1]) / RAD - st.az + 540) % 360) - 180, t = now(); st.e = e; st.a = a;
  follow(); if (st.step === 'to') { toSay(); app.cue && app.cue(app.V && app.V.f[2] > -.3 ? 'down' : 'ok', app.V && app.V.f[2] > -.3 ? 'Tilt down' : 'Walk', null); return; }
  if (st.step === 'aim') { if (st.block) { st.g = null; if (t - st.block < 6000) return; st.block = 0; } if (t - (st.tt || 0) > 250) { st.tt = t; if (st.learn) { if (learning() && t - st.t0 < 25000) { st.g = null; how('walk', WALK); tell('Walk toward the tree', 'Follow the ring. The app is learning how high you hold the phone.'); { const w = app.V.f[2] > -.42 ? 'down' : app.V.f[2] < -.92 ? 'up' : 'ok'; app.cue && app.cue(w, w === 'ok' ? 'Walk' : w === 'up' ? 'Tilt up' : 'Tilt down', w === 'ok' ? (t - st.t0) / 25000 : null); } key('Skip', () => { st.learn = false; key('Mark the tree', mark); }, true); return; } st.learn = false; if (navigator.vibrate) navigator.vibrate(30); } how('aim', SWEEP(false)); key('Mark the tree', mark); if (st.why && t - st.t0 < 6000) return tell(st.why, 'Put the circle on the foot of the trunk.'); const g = st.walk ? (q => q == null ? null : { d: q })(walked()) : groundOn(e); st.g = st.walk ? null : g; if (st.walk && !g) return tell('The camera lost the way back', 'Point the phone at the ground.'); const far = !st.walk && g && follows() && unsure(placeOf(e)), w = far ? 'ok' : app.cueDist ? app.cueDist(g && g.d, st.goal ? st.goal * .85 : 2, st.goal ? 40 : 25) : 'ok'; app.cue && app.cue(w, { down: 'Tilt down', in: 'Come closer', out: 'Move back', ok: '' }[w], st.goal && g ? g.d / (st.goal * .85) : null); alt(''); if (w === 'ok' && !st.goal && !follows() && (k => !k || k.T.rel > MOST)(placeOf(e))) { wayOn(); return tell(...farSay()); } tell(st.goal && w === 'out' ? 'Move back until the ring is green' : 'Put the circle on the foot of the trunk', w === 'ok' && !st.walk && !follows() && rough(e) ? 'Your place on this uneven land is rough. For a closer answer, line up first.' : ''); } return; }
  if (st.step !== 'up' && st.step !== 'side') return;
  if (nat() && t - Math.max(nat().at, st.t1) > 4000) { if (!st.dry) { st.dry = true; app.note('tree: no picture from the phone app'); } tell('Waiting for the camera', 'If this stays, close the tool and open it again.'); return; } st.dry = false;
  if (nat()) { const N = nat(); if (N.at && N.at !== st.nAt && N.at > st.t1 - 300) { st.nAt = N.at; const q = snap(false); if (q) { const [qa, qe] = look(q), l = st.last, m = l ? Math.hypot((qa - l.a) * Math.cos(qe * RAD), qe - l.e) : 99, upN = Math.atan2(BH - st.T.eye, st.T.d) / RAD; if (st.step === 'up' && Math.abs(qa) < 9 && Math.abs(qe - upN) < 14) { const n = snap(true); if (n) { n.cost = n.rate + Math.abs(qe - upN) * .6; st.near.push(n); st.near.sort((x, y) => x.cost - y.cost); st.near.length = Math.min(2, st.near.length); } } if (m > 3 && q.rate < 60) { keep(q); st.last = { a: qa, e: qe }; st.fresh = true; } } } }
  const L = st.last, moved = L ? Math.hypot((a - L.a) * Math.cos(e * RAD), e - L.e) : 99, up = Math.atan2(BH - st.T.eye, st.T.d) / RAD, low = Math.atan2(3 * (1 + 2 * st.T.rel) - st.T.eye, st.T.d) / RAD;
  // the sharpest full-size picture that holds the trunk at chest height
  if (!nat() && st.step === 'up' && Math.abs(a) < 9 && Math.abs(e - up) < 14 && t - (st.tn || 0) > 180) { st.tn = t; const n = snap(true); if (n) { n.cost = n.rate + Math.abs(e - up) * .6; st.near.push(n); st.near.sort((x, y) => x.cost - y.cost); st.near.length = Math.min(2, st.near.length); } }
  if (!st.anc || Math.hypot((a - st.anc.a) * Math.cos(e * RAD), e - st.anc.e) > 1.8) st.anc = { a, e, t }; st.still = t - st.anc.t > 200 ? st.anc.t : 0;
  if (!nat() && (moved > 3.4 && p.rate < 60 || moved > 1.5 && st.still && t - st.still > 350)) { const q = snap(false); if (q) { keep(q); st.last = { a, e }; st.fresh = true; } }
  if (p.rate > (nat() ? 24 : 40)) { st.fast = t; } const hurry = t - (st.fast || 0) < 900;
  if (st.fresh && st.fr.length > 2 && t - (st.tg || 0) > 500) { st.tg = t; st.fresh = false; st.c = glance(); }
  if (st.step === 'up') {
    st.hi = Math.max(st.hi, e); const rise = e - st.T.p, c = st.c, gap = c ? look(st.fr[st.fr.length - 1])[1] + Math.atan(st.fr[0].h / 2 / st.fr[0].f) / RAD - c.te : 0;
    if (c && c.tops && gap > 16 && (st.T.d > 6 || c.te + gap > 78) && (c.te > low || e > c.te + 15) && c !== st.c1) { const was = st.c1; st.c1 = c; if (was && Math.abs(was.te - c.te) < 1.2) return sides(); } if (rise > 14 && st.still && t - st.still > 1400 && e > st.hi - 3 && t - st.t1 > 2500) return sides(true);
    tell(hurry ? 'Slower' : 'Tilt up slowly to the top', rise > 14 ? 'Hold still at the top of the tree.' : 'Stay where you are. Turn only the phone.'); key(rise > 14 ? 'This is the top' : '', () => sides(true), true); if (e > 74) sides(true);
  } else { const w = st.want; if ((a - w.a) * w.s > -5 / Math.cos(e * RAD) && Math.abs(e - w.e) < 12 && moved < 5) { const s = w.s; if ((st.turns[s] = (st.turns[s] || 0) + 1) >= 2 || !st.c || !(s < 0 ? st.c.L.cut : st.c.R.cut)) sides(); else aimSide(s); } else tell(hurry ? 'Slower' : w.s < 0 ? 'Turn left to the ring' : 'Turn right to the ring', 'The branches run off the picture there.'); }
}
const edgeOf = s => { let m = 0; for (const f of st.fr) { const [a, e] = look(f); if (Math.abs(e - st.mid) < 14) { const h = Math.atan(f.w / 2 / f.f) / RAD / Math.max(.45, Math.cos(e * RAD)); m = s < 0 ? Math.min(m, a - h) : Math.max(m, a + h); } } return m; };
function aimSide(s) { st.step = 'side'; const m = edgeOf(s), a = clamp(m + s * 5, -78, 78); st.want = { s, a, e: st.mid }; how('turn' + s, TURN(s)); key('Skip', () => { st.turns[s] = 9; sides(); }, true); }
function sides(held) {
  if (held) st.held = true; st.turns ||= {}; st.c = st.fr.length ? glance() : null; const c = st.c; if (!c) return aim(); st.mid = clamp(st.T.p + (c.te - st.T.p) * .55, st.T.p + 6, 60);
  const open1 = s => (s < 0 ? c.L.cut : c.R.cut) && (st.turns[s] || 0) < 2 && Math.abs(edgeOf(s)) < 55; const near = st.a < 0 ? [-1, 1] : [1, -1]; for (const s of near) if (open1(s)) return aimSide(s); done();
}
async function done() {
  st.step = 'work'; how('', ''); key('', null); tell('Working it out\u2026'); await new Promise(k => setTimeout(k, 60)); if (!st) return; const t = now(); let r; try { const z = settle(st.fr, st.pairs), f = z.f; for (const q of st.near) q.f *= f; st.T.px = 1 / (st.near[0] || st.fr[0]).f; if (st.far) { r = measure(st.fr, st.near, st.T); if (!r.sure.top && r.marks.te > 60 && st.goal < 40) { app.note('tree: top hidden, step back'); return restart(st.goal ? Math.min(40, Math.round(st.goal * 1.5)) : 15, null, 'The top is hidden from here. Move back until the ring is green.'); } return toTrunk(); } } catch (e) { return failed(e); }
  read(t);
}
const failed = e => { app.note('ERROR tree: ' + e.message); tell('That did not work', 'Mark the tree again.'); key('Try again', () => aim()); };
function read(t = now()) {      // the pictures, read with the distance now known
  let r; try { r = measure(st.fr, st.near, st.T); } catch (e) { return failed(e); }
  // `stout`: branches down to the chest were taken for the trunk, so the narrower pair is tried
  const roof = Math.max(...st.fr.map(q => look(q)[1] + Math.atan(q.h / 2 / q.f) / RAD)); if (st.T.d < 6 && roof < 78) r.sure.top = false; app.note(`tree worked out in ${Math.round(now() - t)} ms, ${st.fr.length} pictures, unsure: ${Object.keys(r.sure).filter(k => !r.sure[k]).join(' ') || 'nothing'}`); st.r = r; const near = st.near; st.near = []; try { st.bark = r.tk && r.sure.w ? barkOf(near, r) : null; } catch { st.bark = null; } let s = sizes(r.marks, st.T), no = refuse(r, s); if (no && no[0] === 'stout' && r.tk.alt) { st.r = r = measure(st.fr, near, { ...st.T, slim: true }); s = sizes(r.marks, st.T); no = refuse(r, s); } if (no && (st.no0 = no)) { app.note('tree refused: ' + no[0] + ' ' + r.wide.map(v => (+v || 0).toFixed(1)).join(' ')); return restart(st.goal, st.keep, no[0] === 'short' ? no[1] : no[1] + '. Walk around the tree and mark it from another side'); }
  // too close: the top is hidden behind the branches overhead. The trunk is kept and only the height is taken again
  if (!r.sure.top && (r.marks.te > 60 || st.T.d < 5) && st.goal < 40 && !(st.goal && s.d < .8 * st.goal)) {      // no room to go back so far: what shows from here is taken
     const far = clamp(Math.round(Math.max(1.5 * s.d, s.H, 12)), 12, 25), g = st.goal ? Math.min(40, Math.round(st.goal * 1.5)) : far; app.note('tree: top hidden, step back'); return restart(g, { w: s.w, wr: s.wr, sure: r.sure.w, bark: st.bark }, 'The top is hidden from here. Move back until the ring is green.', spotOf()); } fit();
}
// A square of bark from the sharpest near picture, at chest height, for the tool that names plants. Null when the trunk is too small in it.
function barkOf(near, r) {
  const q = near && near[0]; if (!q) return null; const a = (r.marks.wl + r.marks.wr) / 2 * RAD, e = Math.atan2(BH - st.T.eye, st.T.d), d = [Math.sin(a) * Math.cos(e), Math.cos(a) * Math.cos(e), Math.sin(e)], z = v => d[0] * v[0] + d[1] * v[1] + d[2] * v[2], f = z(q.F); if (f < .3) return null;
  const x = q.w / 2 + q.f * z(q.R) / f, y = q.h / 2 - q.f * z(q.U) / f, s = Math.round(q.f * (r.marks.wr - r.marks.wl) * RAD * .85); if (s < 90 || x - s / 2 < 0 || x + s / 2 > q.w || y - s / 2 < 0 || y + s / 2 > q.h) return null;
  const c = document.createElement('canvas'), b = document.createElement('canvas'); c.width = q.w; c.height = q.h; c.getContext('2d').putImageData(new ImageData(q.d, q.w, q.h), 0, 0); b.width = b.height = 448; const g = b.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(c, x - s / 2, y - s / 2, s, s, 0, 0, 448, 448); return b;
}
// Things that are not trees. 2.72 m: the tallest person ever measured (Guinness World Records). 4.7: height over trunk width of the stoutest tree of the eastern United States, the Cat Island bald cypress, over 80 feet tall and 17 feet through (worldatlas.com).
function refuse(r, s) {
  if (!r.tk) return ['no trunk', 'No trunk found there']; if (r.C.tops && s.H < 2.72) return ['short', `Only ${s.H.toFixed(1)} m tall. Mark a tree, and tilt up to its top`]; if (r.sure.top && s.H / s.w < 4.7) return ['stout', 'Too wide for its height to be a trunk']; if (r.bare && r.C.tops) return ['no branches', 'No branches found, so not a tree']; return null;
}
// Farther back the crown hides less, but the tilt of the phone makes the distance less sure. Where is the height range smallest, and is it worth the walk?
function betterFrom(s, T) {
  const half = (s.xr - s.xl) / 2, eye = Math.max(.5, T.eye), span = D => { const [a, b, c] = topRange(D, eye, Math.atan2(s.H - eye, Math.max(.5, D - .3 * half)) / RAD, half); return Math.hypot((c - a) / 2 / b, phoneSd() / eye, .35 * RAD * (D * D + eye * eye) / eye / D); };
  let at = 0, low = span(s.d); const now1 = low; for (let D = Math.ceil(s.d + 2); D <= 40; D++) { const q = span(D); if (q < low) { low = q; at = D; } } return low < .8 * now1 ? at : 0;
}
// ---------- does this fit? ----------
function fit() {
  const { r } = st, { P: pic, marks: m, sure } = r, W = app.W, H = app.H; st.step = 'fit'; P.el.classList.add('fit');
  const lo = clamp(st.T.p - 5, pic.e1 - pic.h * pic.st, pic.e1), hi = Math.min(pic.e1, m.te + 7), al = Math.max(pic.a0, Math.min(m.l - 6, -12)), ar = Math.min(pic.a0 + pic.w * pic.st, Math.max(m.r + 6, 12)); st.view = { a0: al, a1: ar, e0: lo, e1: hi };
  P.el.innerHTML = `<div class="say" role="status"><b></b><span></span></div><button class="x" aria-label="Close">\u00d7</button><canvas class="pic a"></canvas><canvas class="pic z"></canvas><div class="zc">At chest height</div><div class="vals"></div><button class="go back" hidden></button><button class="go yes">Yes, it fits</button>`; $('.x').onclick = () => P.close(); $('.yes').onclick = finish;
  const bad = Object.keys(sure).filter(k => !sure[k]); const s0 = sizes(m, st.T), far = betterFrom(s0, st.T), close = !st.goal && far > 0; if (close) { const b = $('.back'); b.hidden = false; b.textContent = 'Measure from farther'; b.onclick = () => { const s = st.s, k = { w: s.w, wr: s.wr, sure: sure.w, bark: st.bark }; app.note('tree again from farther'); restart(far, k, '', spotOf()); }; } tell('Does the outline fit the tree?', !bad.length ? close ? 'If not, drag a dot. From farther back, the height gets closer.' : 'If not, drag a dot.' : sure.top && sure.w && (!sure.l || !sure.r) ? 'This crown runs into the trees beside it. Drag the orange dots.' : 'The app is not sure of the orange dots. Drag them if they are off.');
  const un = !phoneCm(), off = st.k0.land > .15, why = un || off ? `The range is wide because the app does not know ${un ? 'how high you hold the phone' : ''}${un && off ? ' or ' : ''}${off ? 'exactly where you stand on this uneven land' : ''}. Line up first to fix that.` : ''; if (why) { const y = $('.say span'); y.textContent = (bad.length ? 'Drag the orange dots if they are off. ' : 'If not, drag a dot. ') + why; }
  clearInterval(st.poll); const me = st, cm0 = phoneCm(); if (!(cm0 > 0)) st.poll = setInterval(() => { if (st !== me || !P || st.step !== 'fit') return clearInterval(me.poll); if (phoneCm() > 0) { clearInterval(me.poll); const k = st.m && place(st.m); if (k) { setPlace(k); paint(); tell('Does the outline fit the tree?', 'The app has learned how high you hold the phone. The range is closer now.'); } } }, 500);
  const top = Math.round($('.say').getBoundingClientRect().bottom) + 10, bot = H - Math.round(H - $('.yes').getBoundingClientRect().top) - 10, wide = (ar - al) / (hi - lo) > .95, zw = 118, zh = wide ? 112 : Math.min(150, (bot - top) * .4), hh = bot - top - (wide ? zh + 34 : 0), aw = wide ? W - 24 : W - 24 - zw - 12, k = Math.min(aw / (ar - al), hh / (hi - lo)), A = $('.a'), Z = $('.z'), dpr = Math.min(2, devicePixelRatio || 1), set = (c, x, y, w, h) => { Object.assign(c.style, { left: x + 'px', top: y + 'px', width: w + 'px', height: h + 'px' }); c.width = w * dpr; c.height = h * dpr; c.w = w; c.h = h; };
  const w = (ar - al) * k, h = (hi - lo) * k; set(A, 12 + (aw - w) / 2, top + (hh - h) / 2, w, h); const zt = wide ? bot - zh - 22 : top, V = $('.vals'), C = $('.zc'); set(Z, wide ? 12 : W - 12 - zw, zt, zw, zh); C.style.top = zt + zh + 3 + 'px'; if (wide) { C.style.left = '12px'; V.className = 'vals wide'; Object.assign(V.style, { top: zt + 'px', left: 12 + zw + 16 + 'px', right: '12px', height: zh + 'px' }); } else V.style.top = zt + zh + 28 + 'px';
  const src = document.createElement('canvas'); src.width = pic.w; src.height = pic.h; src.getContext('2d').putImageData(new ImageData(pic.d, pic.w, pic.h), 0, 0); st.src = src; st.k = k;
  const tp = r.tk?.P || null; if (tp) { const c = document.createElement('canvas'); c.width = tp.w; c.height = tp.h; c.getContext('2d').putImageData(new ImageData(tp.d, tp.w, tp.h), 0, 0); st.tsrc = c; } const tw = r.tk ? Math.max(2.2 * (m.wr - m.wl), 3) : 8; st.zm = { a0: (m.wl + m.wr) / 2 - tw / 2, a1: (m.wl + m.wr) / 2 + tw / 2 };
  paint(); let grab = null; const X = a => (a - al) * k, Y = e => (hi - e) * k;
  const near = e => { const b = A.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top, D = dots(); let best = 44, n = null; for (const d of D) { const q = Math.hypot(d.x - x, d.y - y); if (q < best) { best = q; n = d.id; } } return n; };
  A.onpointerdown = e => { const id = near(e); if (!id) return; grab = { id, x: e.clientX, y: e.clientY, m: { ...m } }; A.setPointerCapture(e.pointerId); };
  A.onpointermove = e => { if (!grab) return; const dx = (e.clientX - grab.x) / k, dy = -(e.clientY - grab.y) / k, g = grab.m; if (grab.id === 'top') { m.te = clamp(g.te + dy, g.cb + 1, 84); m.ta = g.ta + dx; } if (grab.id === 'l') m.l = Math.min(g.l + dx, m.wl); if (grab.id === 'r') m.r = Math.max(g.r + dx, m.wr); if (grab.id === 'cb') m.cb = clamp(g.cb + dy, st.T.p + 1, m.te - 1); sure[grab.id] = true; paint(); };
  A.onpointerup = A.onpointercancel = () => { if (grab) app.note('tree dot moved: ' + grab.id); grab = null; };
  let zg = null; const zk = Z.w / (st.zm.a1 - st.zm.a0); Z.onpointerdown = e => { const x = e.clientX - Z.getBoundingClientRect().left, a = st.zm.a0 + x / zk; zg = { id: Math.abs(a - m.wl) < Math.abs(a - m.wr) ? 'wl' : 'wr', x: e.clientX, v: 0 }; zg.v = m[zg.id]; Z.setPointerCapture(e.pointerId); };
  Z.onpointermove = e => { if (!zg) return; const v = zg.v + (e.clientX - zg.x) / zk; m[zg.id] = zg.id === 'wl' ? Math.min(v, m.wr - .05) : Math.max(v, m.wl + .05); sure.w = true; paint(); }; Z.onpointerup = Z.onpointercancel = () => { if (zg) app.note('tree dot moved: trunk'); zg = null; };
}
const dots = () => { const m = st.r.marks, s = st.r.sure, v = st.view, k = st.k, X = a => (a - v.a0) * k, Y = e => (v.e1 - e) * k, em = m.cb + (m.te - m.cb) * .45; return [{ id: 'top', x: X(m.ta), y: Y(m.te), ok: s.top }, { id: 'l', x: X(m.l), y: Y(em), ok: s.l }, { id: 'r', x: X(m.r), y: Y(em), ok: s.r }, { id: 'cb', x: X((m.wl + m.wr) / 2 + clamp((m.cb - st.T.p) * m.lx, -25, 25)), y: Y(m.cb), ok: s.cb }]; };
function paint() {
  const { r, view: v, k } = st, { P: pic, marks: m, sure } = r, A = $('.a'), Z = $('.z'), dpr = A.width / A.w, g = A.getContext('2d'), X = a => (a - v.a0) * k, Y = e => (v.e1 - e) * k; g.setTransform(dpr, 0, 0, dpr, 0, 0); g.fillStyle = '#222'; g.fillRect(0, 0, A.w, A.h); g.drawImage(st.src, pic.px(v.a0), pic.py(v.e1), (v.a1 - v.a0) / pic.st, (v.e1 - v.e0) / pic.st, 0, 0, A.w, A.h);
  const D = dots(), [T, L, R, B] = D, line = f => { g.lineWidth = 4.5; g.strokeStyle = 'rgba(0,0,0,.55)'; g.beginPath(); f(); g.stroke(); g.lineWidth = 2; g.strokeStyle = '#fff'; g.beginPath(); f(); g.stroke(); };
  const q = .55; line(() => { g.moveTo(B.x, B.y); g.bezierCurveTo(B.x + (L.x - B.x) * q, B.y, L.x, L.y + (B.y - L.y) * q, L.x, L.y); g.bezierCurveTo(L.x, L.y + (T.y - L.y) * q, T.x + (L.x - T.x) * q, T.y, T.x, T.y); g.bezierCurveTo(T.x + (R.x - T.x) * q, T.y, R.x, R.y + (T.y - R.y) * q, R.x, R.y); g.bezierCurveTo(R.x, R.y + (B.y - R.y) * q, B.x + (R.x - B.x) * q, B.y, B.x, B.y); });
  const mid = (m.wl + m.wr) / 2, hw = (m.wr - m.wl) / 2; line(() => { g.moveTo(X(mid - hw), Y(st.T.p)); g.lineTo(B.x - hw * k, B.y); g.moveTo(X(mid + hw), Y(st.T.p)); g.lineTo(B.x + hw * k, B.y); });
  for (const d of D) { g.beginPath(); g.arc(d.x, d.y, 9, 0, 7); g.fillStyle = d.ok ? '#fff' : '#f0a030'; g.fill(); g.lineWidth = 2.5; g.strokeStyle = 'rgba(0,0,0,.7)'; g.stroke(); }
  const z = Z.getContext('2d'), zk = Z.w / (st.zm.a1 - st.zm.a0), tp = r.tk?.P; z.setTransform(dpr, 0, 0, dpr, 0, 0); z.fillStyle = '#222'; z.fillRect(0, 0, Z.w, Z.h); const e = Math.atan2(BH - st.T.eye, st.T.d) / RAD, span = Z.h / zk, src = tp || pic; z.imageSmoothingQuality = 'high'; z.drawImage(tp ? st.tsrc : st.src, src.px(st.zm.a0), src.py(e + span / 2), (st.zm.a1 - st.zm.a0) / src.st, span / src.st, 0, 0, Z.w, Z.h);
  for (const a of [m.wl, m.wr]) { const x = (a - st.zm.a0) * zk; z.lineWidth = 4; z.strokeStyle = 'rgba(0,0,0,.55)'; z.beginPath(); z.moveTo(x, 0); z.lineTo(x, Z.h); z.stroke(); z.lineWidth = 2; z.strokeStyle = sure.w ? '#fff' : '#f0a030'; z.stroke(); z.beginPath(); z.arc(x, Z.h / 2, 7, 0, 7); z.fillStyle = sure.w ? '#fff' : '#f0a030'; z.fill(); }
  const s = sizes(m, st.T), rg = (a, f) => `${f(a[0])} to ${f(a[1])}`; st.s = s; $('.vals').innerHTML = `<div><b>${rg(s.Hr, x => x.toFixed(0))} m</b>Height</div><div><b>${sure.w ? rg(s.wr, x => Math.round(x * 100)) + ' cm' : 'Set the lines'}</b>Trunk width</div><div><b>${sure.l && sure.r ? rg(s.cwr, x => x.toFixed(0)) + ' m' : 'Not clear'}</b>Crown width</div><div><b>${s.lean < 2 ? 'Under 2\u00b0' : Math.round(s.lean) + '\u00b0 ' + (s.sign < 0 ? 'left' : 'right')}</b>Lean</div>`;
}
// xcEr: how far the middle of the crown may be off, in metres. Made-up even trees gave up to 0.14 of the crown's half width. Not known when a side runs into other trees.
function finish() {
  const s = st.s, { at, b, gs, T } = st, n = b * RAD, F = [Math.sin(n), Math.cos(n)], R = [F[1], -F[0]], gr = (v, q) => (app.elev(at.x + v[0] * q, at.y + v[1] * q) - app.elev(at.x - v[0] * q, at.y - v[1] * q)) / (2 * q), fwd = gr(F, 2), side = gr(R, 2), gx = fwd * F[0] + side * R[0], gy = fwd * F[1] + side * R[1], deg = v => (v % 360 + 360) % 360;
  const kp = st.keep; const same = kp && kp.sure && (st.r.sure.w ? kp.wr[0] < s.wr[1] && kp.wr[1] > s.wr[0] : s.H / kp.w > 4.7); if (kp && kp.sure && !same) app.note('tree: the two looks at the trunk differ, the first is dropped'); if (same && (!st.r.sure.w || kp.wr[1] / kp.wr[0] < s.wr[1] / s.wr[0])) { s.w = kp.w; s.wr = kp.wr; st.r.sure.w = true; }      // the trunk is seen better from close by
  const { sign, ...rest } = s, t = { ...rest, dir: deg(b + 90 * sign), b, at, gs, slope: { pct: Math.hypot(gx, gy) * 100, dn: deg(Math.atan2(-gx, -gy) / RAD), rise: side * 100, map: side * 100 }, xcEr: st.r.sure.l && st.r.sure.r ? .15 * (s.xr - s.xl) / 2 : null, land: st.k0.land > .15, phone: phoneCm() > 0, sure: { ...st.r.sure } }; app.note('tree measured'); const bark = (same && kp.bark) || st.bark || null; P.close(); app.bark = bark ? { pic: bark, at: Date.now() } : null; if (app.treeDone) app.treeDone(t); else app.say(`Height ${s.Hr.map(v => v.toFixed(0)).join(' to ')} m. Trunk ${s.wr.map(v => Math.round(v * 100)).join(' to ')} cm wide.`, 8000); return t;
}
function draw(g) {      // over the camera: the circle, and the ring to turn to
  if (!P || !st || st.step === 'fit' || st.step === 'work') return; const W = app.W, H = app.H, ring = (x, y, r, c) => { g.beginPath(); g.arc(x, y, r, 0, 7); g.lineWidth = 6; g.strokeStyle = 'rgba(0,0,0,.5)'; g.stroke(); g.lineWidth = 3; g.strokeStyle = c; g.stroke(); }; g.clearRect(0, 0, W, H); g.save(); g.globalAlpha = 1; g.shadowBlur = 0; g.setLineDash([]);
  ring(W / 2, H / 2, 22, st.step === 'aim' && st.g ? '#9be39b' : '#fff'); g.beginPath(); g.arc(W / 2, H / 2, 3, 0, 7); g.fillStyle = '#fff'; g.fill();
  if (st.step === 'side') { const p = poseAt(now(), 40); if (p) { const a = (st.want.a + st.az) * RAD, e = st.want.e * RAD, d = [Math.sin(a) * Math.cos(e), Math.cos(a) * Math.cos(e), Math.sin(e)], q = d[0] * p.F[0] + d[1] * p.F[1] + d[2] * p.F[2], x = d[0] * p.R[0] + d[1] * p.R[1] + d[2] * p.R[2], y = d[0] * p.U[0] + d[1] * p.U[1] + d[2] * p.U[2]; let sx = W / 2 + app.F * x / Math.max(.2, q), sy = H / 2 - app.F * y / Math.max(.2, q); const off = q < .2 || sx < 30 || sx > W - 30 || sy < 120 || sy > H - 100; sx = clamp(sx, 34, W - 34); sy = clamp(sy, 130, H - 110); ring(sx, sy, 30, '#ffd08a'); const t = Math.atan2(sy - H / 2, sx - W / 2), l = Math.hypot(sx - W / 2, sy - H / 2) - 34; if (l > 34) { g.beginPath(); g.moveTo(W / 2 + Math.cos(t) * 28, H / 2 + Math.sin(t) * 28); g.lineTo(W / 2 + Math.cos(t) * l, H / 2 + Math.sin(t) * l); g.lineWidth = 3; g.strokeStyle = '#ffd08a'; g.stroke(); } } }
  g.restore();
}
return { open, draw, core: { stitch, skyOf, trunkFind, crownOf, apartOf, settle, measure, sizes }, peek: () => st };
};
