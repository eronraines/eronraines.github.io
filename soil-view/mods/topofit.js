// Terrafirmalog: the camera corrects the ground map. Built from soil-ar/topofit/src by build.mjs. Edit there.
(function () {
// ---------- small matrix helpers. 3x3 by rows ----------
const D2R = Math.PI / 180;
const mul = (a, b) => { const o = new Array(9); for (let i = 0; i < 9; i += 3) for (let j = 0; j < 3; j++) o[i + j] = a[i] * b[j] + a[i + 1] * b[3 + j] + a[i + 2] * b[6 + j]; return o; };
const tr = a => [a[0], a[3], a[6], a[1], a[4], a[7], a[2], a[5], a[8]];
const rot = (a, v) => [a[0] * v[0] + a[1] * v[1] + a[2] * v[2], a[3] * v[0] + a[4] * v[1] + a[5] * v[2], a[6] * v[0] + a[7] * v[1] + a[8] * v[2]];
const spin = v => { const t = Math.hypot(v[0], v[1], v[2]); if (t < 1e-12) return [1, 0, 0, 0, 1, 0, 0, 0, 1]; const x = v[0] / t, y = v[1] / t, z = v[2] / t, c = Math.cos(t), s = Math.sin(t), k = 1 - c; return [c + x * x * k, x * y * k - z * s, x * z * k + y * s, y * x * k + z * s, c + y * y * k, y * z * k - x * s, z * x * k - y * s, z * y * k + x * s, c + z * z * k]; };
const vecOf = m => { const t = Math.acos(Math.max(-1, Math.min(1, (m[0] + m[4] + m[8] - 1) / 2))), k = t < 1e-6 ? .5 : t / 2 / Math.sin(t); return [(m[7] - m[5]) * k, (m[2] - m[6]) * k, (m[3] - m[1]) * k]; };
function chol(A, n) { for (let j = 0; j < n; j++) { let d = A[j * n + j]; for (let k = 0; k < j; k++) d -= A[j * n + k] ** 2; if (!(d > 1e-14)) return false; d = A[j * n + j] = Math.sqrt(d); for (let i = j + 1; i < n; i++) { let s = A[i * n + j]; for (let k = 0; k < j; k++) s -= A[i * n + k] * A[j * n + k]; A[i * n + j] = s / d; } } return true; }
function back(A, n, b) { for (let i = 0; i < n; i++) { let s = b[i]; for (let k = 0; k < i; k++) s -= A[i * n + k] * b[k]; b[i] = s / A[i * n + i]; } for (let i = n - 1; i >= 0; i--) { let s = b[i]; for (let k = i + 1; k < n; k++) s -= A[k * n + i] * b[k]; b[i] = s / A[i * n + i]; } return b; }

// ---------- attitude: the way the phone points, from the motion sensor, at any moment ----------
function attitude(keep = 60) {
  const T = [], Q = []; const A = { T, Q };
  A.add = (t, R) => { if (T.length && t <= T[T.length - 1]) return; T.push(t); Q.push(R); if (T.length > 4000 && T[0] < t - keep) { let i = 0; while (T[i] < t - keep) i++; T.splice(0, i); Q.splice(0, i); } };
  const idx = t => { let a = 0, b = T.length - 1; while (b - a > 1) { const m = (a + b) >> 1; if (T[m] <= t) a = m; else b = m; } return a; };
  A.at = t => { if (T.length < 2 || t < T[0] - .03) return null; const i = Math.min(idx(t), T.length - 2), e = Math.min(4, (t - T[i]) / (T[i + 1] - T[i])); if (t > T[T.length - 1] + .05) return null; const d = vecOf(mul(Q[i + 1], tr(Q[i]))); return mul(spin([d[0] * e, d[1] * e, d[2] * e]), Q[i]); };
  A.rate = t => { const a = A.at(t - .02), b = A.at(t + .02); return a && b ? vecOf(mul(b, tr(a))).map(v => v / .04) : [0, 0, 0]; };      // turning, radians a second, world axes
  return A;
}

// ---------- pictures: gray, four sizes ----------
function pyramid(g, w, h, n = 4) {
  const L = [{ g, w, h }]; for (let l = 1; l < n; l++) { const p = L[l - 1], W = p.w >> 1, H = p.h >> 1, o = new Uint8Array(W * H), s = p.g, pw = p.w; for (let y = 0; y < H; y++) for (let x = 0, k = 2 * y * pw, q = y * W; x < W; x++, k += 2, q++) o[q] = (s[k] + s[k + 1] + s[k + pw] + s[k + pw + 1] + 2) >> 2; L.push({ g: o, w: W, h: H }); } return L;
}
const HP = 4, NP = (2 * HP + 1) ** 2, tT = new Float32Array(NP), tX = new Float32Array(NP), tY = new Float32Array(NP), tI = new Float32Array(NP);
const samp = (L, x, y) => { const i = x | 0, j = y | 0, a = x - i, b = y - j, k = j * L.w + i, g = L.g, w = L.w; return (g[k] * (1 - a) + g[k + 1] * a) * (1 - b) + (g[k + w] * (1 - a) + g[k + w + 1] * a) * b; };
// Finds the small patch at (u, v) of picture A in picture B, starting from p. M: how the patch is stretched between them. Pixel centers sit at whole numbers.
function follow(A, B, u, v, M, p, top = 3) {
  let x = p[0], y = p[1], score = 0; for (let l = top; l >= 0; l--) {
    const La = A[l], Lb = B[l], s = 1 << l, o = (s - 1) / 2, ua = (u - o) / s, va = (v - o) / s; if (ua < HP + 2 || va < HP + 2 || ua > La.w - HP - 3 || va > La.h - HP - 3) { if (l) continue; return null; }
    let k = 0, mT = 0; for (let j = -HP; j <= HP; j++) for (let i = -HP; i <= HP; i++, k++) { const a = ua + i, b = va + j, c = samp(La, a, b); tT[k] = c; mT += c; tX[k] = (samp(La, a + 1, b) - samp(La, a - 1, b)) / 2; tY[k] = (samp(La, a, b + 1) - samp(La, a, b - 1)) / 2; }
    mT /= NP; let mx = 0, my = 0, vT = 0; for (k = 0; k < NP; k++) { mx += tX[k]; my += tY[k]; } mx /= NP; my /= NP; let h0 = 0, h1 = 0, h2 = 0; for (k = 0; k < NP; k++) { tT[k] -= mT; tX[k] -= mx; tY[k] -= my; h0 += tX[k] * tX[k]; h1 += tX[k] * tY[k]; h2 += tY[k] * tY[k]; vT += tT[k] * tT[k]; }
    const det = h0 * h2 - h1 * h1; if (det < 1e3 || vT < 400) { if (l) continue; return null; }
    let bx = (x - o) / s, by = (y - o) / s; for (let it = 0; it < (l ? 6 : 10); it++) {
      let m = 0; k = 0; let out = false; for (let j = -HP; j <= HP && !out; j++) for (let i = -HP; i <= HP; i++, k++) { const a = bx + M[0] * i + M[1] * j, b = by + M[2] * i + M[3] * j; if (a < 0 || b < 0 || a >= Lb.w - 1.01 || b >= Lb.h - 1.01) { out = true; break; } const c = samp(Lb, a, b); tI[k] = c; m += c; } if (out) return null; m /= NP;
      let vI = 0, c = 0; for (k = 0; k < NP; k++) { const e = tI[k] - m; tI[k] = e; vI += e * e; c += e * tT[k]; } const gain = Math.sqrt(vT / (vI || 1)); score = c / Math.sqrt(vT * vI || 1); let b0 = 0, b1 = 0; for (k = 0; k < NP; k++) { const e = tI[k] * gain - tT[k]; b0 += e * tX[k]; b1 += e * tY[k]; }
      const dx = (h2 * b0 - h1 * b1) / det, dy = (h0 * b1 - h1 * b0) / det, sx = M[0] * dx + M[1] * dy, sy = M[2] * dx + M[3] * dy, z = Math.hypot(sx, sy); if (z > 6) return l ? null : null; bx -= sx; by -= sy; if (z < (l ? .05 : .015)) break; }
    x = bx * s + o; y = by * s + o; }
  return [x, y, score];
}
// How grainy is a picture? The usual size of what is left after each dot is compared with its neighbours (Immerkaer 1996). Dim light makes grain, and a little smoothing then helps.
function calm(g, w, h) {
  let s = 0, n = 0, c = 0; for (let y = 2; y < h - 2; y += 7) for (let x = 2 + y % 5; x < w - 2; x += 5) { const k = y * w + x; s += Math.abs(g[k - w - 1] + g[k - w + 1] + g[k + w - 1] + g[k + w + 1] - 2 * (g[k - 1] + g[k + 1] + g[k - w] + g[k + w]) + 4 * g[k]); c += Math.abs(g[k + 2] - g[k - 2]) + Math.abs(g[k + 2 * w] - g[k - 2 * w]); n++; }
  const grain = s / n * Math.sqrt(Math.PI / 2) / 6, step = c / n / 2; if (grain < 3 || grain < .45 * step) return [g, grain]; const o = new Uint8Array(g); for (let y = 1; y < h - 1; y++) for (let x = 1, k = y * w + 1; x < w - 1; x++, k++) o[k] = (4 * g[k] + 2 * (g[k - 1] + g[k + 1] + g[k - w] + g[k + w]) + g[k - w - 1] + g[k - w + 1] + g[k + w - 1] + g[k + w + 1] + 8) >> 4; return [o, grain]; }
// good spots to follow: strong corners, spread evenly
function corners(L, w, h, have, want, mask) {
  const C = 24, nx = Math.floor(w / C), ny = Math.floor(h / C), full = new Uint8Array(nx * ny); for (const q of have) { const i = q[0] / C | 0, j = q[1] / C | 0; if (i >= 0 && j >= 0 && i < nx && j < ny) full[j * nx + i] = 1; }
  const out = [], P = L[1], g = P.g, W = P.w; for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { if (full[j * nx + i] || !mask((i + .5) * C, (j + .5) * C)) continue; let best = 0, bu = 0, bv = 0; const x0 = Math.max(7, i * C >> 1), x1 = Math.min(P.w - 8, (i + 1) * C >> 1), y0 = Math.max(7, j * C >> 1), y1 = Math.min(P.h - 8, (j + 1) * C >> 1);
    for (let y = y0; y < y1; y += 2) for (let x = x0; x < x1; x += 2) { let a = 0, b = 0, c = 0; for (let q = -2; q <= 2; q++) for (let p = -2, k = (y + q) * W + x - 2; p <= 2; p++, k++) { const dx = g[k + 1] - g[k - 1], dy = g[k + W] - g[k - W]; a += dx * dx; b += dx * dy; c += dy * dy; } const e = (a + c - Math.sqrt((a - c) ** 2 + 4 * b * b)) / 2; if (e > best) { best = e; bu = x; bv = y; } }
    if (best > 300) out.push([best, bu * 2 + .5, bv * 2 + .5]); }
  out.sort((a, b) => b[0] - a[0]); return out.slice(0, want);
}

// ---------- steps: follows the phone over the ground. The motion sensor gives the turning, spots on the ground give the path ----------
// World: x and y level, z up. Unit of length: the phone's first height above the ground, until the true size is known.
// Camera looks along its own -z, y up. cam = { w, h, f }.
function odometer(cam, att, opt = {}) {
  const { w, h } = cam; let f = cam.f; const cx = (w - 1) / 2, cy = (h - 1) / 2, NK = opt.window || 10, WANT = opt.points || 150, O = { kfs: [], pts: [], path: [], lost: 0, n: 0, stat: {}, lag: opt.lag ?? .07, lagS: opt.lagS ?? .08, fS: opt.fS ?? .08 };      // lag: how much later a picture is stamped than the sensor reading of the same moment, and how unsure that is (seconds)
  O.lens = () => f; // the lens width is learned as well: when the phone turns by a known angle, the picture must move by the right number of pixels
  let vel = [0, 0, 0], last = null, ids = 0;
  const ray = (u, v) => [(u - cx) / f, (cy - v) / f, -1];
  const sense = K => { const R = att.at(K.t - O.lag); if (!R) return null; K.Rs = R; K.om = att.rate(K.t - O.lag); return K; };
  // project X into K. J: optional derivative by camera coordinates
  function proj(K, X, out) { const a = X[0] - K.p[0], b = X[1] - K.p[1], c = X[2] - K.p[2], R = K.R; let x = R[0] * a + R[3] * b + R[6] * c, y = R[1] * a + R[4] * b + R[7] * c, z = R[2] * a + R[5] * b + R[8] * c; if (z > -.05) return null; out[5] = a; out[6] = b; out[7] = c;
    out[0] = cx + f * x / -z; out[1] = cy - f * y / -z; out[2] = x; out[3] = y; out[4] = z; return out; }
  const po = new Float64Array(8), po2 = new Float64Array(8);
  const dirOf = (K, u, v) => rot(K.R, ray(u, v));
  // the ground as known so far: height below a place, from a plane through nearby points
  let plane = [0, 0, -1];      // z = a x + b y + c
  function refit() { const P = O.pts.filter(q => q.good); if (P.length < 15) return; let use = P, pl = plane; for (let it = 0; it < 3; it++) { const A = new Float64Array(9), b = [0, 0, 0]; const m = last.p; for (const q of use) { const x = q.X[0] - m[0], y = q.X[1] - m[1], z = q.X[2], wt = 1 / (1 + (x * x + y * y) / 4); A[0] += wt * x * x; A[3] += wt * x * y; A[4] += wt * y * y; A[6] += wt * x; A[7] += wt * y; A[8] += wt; b[0] += wt * x * z; b[1] += wt * y * z; b[2] += wt * z; } A[0] += .5; A[4] += .5; if (!chol(A, 3)) return; back(A, 3, b); pl = [b[0], b[1], b[2] - b[0] * m[0] - b[1] * m[1]]; const e = P.map(q => Math.abs(q.X[2] - pl[0] * q.X[0] - pl[1] * q.X[1] - pl[2])), s = [...e].sort((a, b) => a - b)[e.length >> 1]; use = P.filter((_, i) => e[i] < 3 * s + .01); } plane = pl; }
  const hit = (K, u, v) => { const d = dirOf(K, u, v), g = d[2] - plane[0] * d[0] - plane[1] * d[1]; if (g > -.08 * Math.hypot(d[0], d[1])) return null; const s = -(K.p[2] - plane[0] * K.p[0] - plane[1] * K.p[1] - plane[2]) / g; return s > 0 && s < 12 ? [K.p[0] + s * d[0], K.p[1] + s * d[1], K.p[2] + s * d[2]] : null; };
  O.ground = (x, y) => plane[0] * x + plane[1] * y + plane[2]; O.plane = () => plane;
  // where the camera is, from spots whose place is known. Turning is held near the sensor's.
  function locate(K, obs) {
    let sg = 1.5; for (let it = 0; it < 8; it++) { const A = new Float64Array(36), b = new Float64Array(6), res = []; let n = 0;
      for (const q of obs) { const r = proj(K, q.X, po); if (!r) { res.push(1e9); continue; } const eu = q.u - r[0], ev = q.v - r[1], e2 = eu * eu + ev * ev; res.push(Math.sqrt(e2)); const wt = 1 / (1 + e2 / sg / sg); if (e2 > 400) continue; n++; jac(K, r, J6); for (let a = 0; a < 6; a++) { b[a] += wt * (J6[a] * eu + J6[6 + a] * ev); for (let c = 0; c <= a; c++) A[a * 6 + c] += wt * (J6[a] * J6[c] + J6[6 + a] * J6[6 + c]); } }
      if (n < 8) return null; const s = [...res].sort((a, b) => a - b)[res.length >> 1] * 1.2; sg = Math.max(.25, Math.min(3, s)); const pr = sg * sg / ((.12 * D2R) ** 2 + (O.lagS * Math.hypot(...K.om)) ** 2) / 4; const e = vecOf(mul(K.R, tr(K.Rp))); for (let a = 0; a < 3; a++) { A[(3 + a) * 7] += pr; b[3 + a] -= pr * e[a]; } for (let a = 0; a < 3; a++) A[a * 7] += 1e-3;
      if (!chol(A, 6)) return null; back(A, 6, b); K.p = [K.p[0] + b[0], K.p[1] + b[1], K.p[2] + b[2]]; K.R = mul(spin([b[3], b[4], b[5]]), K.R); K.res = res; K.sg = sg; if (Math.hypot(b[0], b[1], b[2]) < 1e-5) break; }
    return K;
  }
  const J6 = new Float64Array(12), J3 = new Float64Array(6);
  // derivative of the picture position by camera place (3) and a small turn about world axes (3); J3: by the point
  function jac(K, r, J, Jp) { const R = K.R, x = r[2], y = r[3], z = r[4], i = f / -z, a = f * x / (z * z), b = -f * y / (z * z); for (let k = 0; k < 3; k++) { const cxk = R[3 * k], cyk = R[3 * k + 1], czk = R[3 * k + 2], du = i * cxk + a * czk, dv = -i * cyk + b * czk; J[k] = -du; J[6 + k] = -dv; if (Jp) { Jp[k] = du; Jp[3 + k] = dv; } } const qx = r[5], qy = r[6], qz = r[7], u0 = -J[0], u1 = -J[1], u2 = -J[2], v0 = -J[6], v1 = -J[7], v2 = -J[8]; // dX' = -(dth x q)
    J[3] = -(u2 * qy - u1 * qz); J[4] = -(u0 * qz - u2 * qx); J[5] = -(u1 * qx - u0 * qy); J[9] = -(v2 * qy - v1 * qz); J[10] = -(v0 * qz - v2 * qx); J[11] = -(v1 * qx - v0 * qy); }
  // all kept pictures and spots together
  function bundle(iters = 4) {
    const K = O.kfs, n = K.length, fixed = Math.min(2, n - 1), m = (n - fixed) * 6; if (n < 3) return; K.forEach((k, i) => { k.i = i; }); const P = O.pts.filter(q => q.obs.length > 1 && q.obs.some(o => o.k.i >= fixed)); const f0 = f; let lam = 1e-4, dl = 0, lagI = 0, fI = 0;
    const cost = () => { let c = 0; for (const q of P) for (const o of q.obs) { const r = proj(o.k, q.X, po2); if (!r) { c += 9; continue; } const e2 = (o.u - r[0]) ** 2 + (o.v - r[1]) ** 2; c += Math.log(1 + e2 / S2) * S2; } for (let i = 1; i < n; i++) c += rotCost(K[i - 1], K[i], null); for (let i = fixed; i < n; i++) { const e = tiltE(K[i]); c += WT * (e[0] * e[0] + e[1] * e[1]); } return c + WL * dl * dl + WF * Math.log(f / f0) ** 2; };
    const S2 = .36, WR = S2 / (.05 * D2R) ** 2, WT = S2 / (.6 * D2R) ** 2, WL = S2 / O.lagS ** 2, WF = S2 / O.fS ** 2, N = m + 2, tiltE = k => vecOf(mul(k.R, tr(k.Rs))).map((v, i) => v - dl * k.om[i]); const relE = (a, b) => { const ea = vecOf(mul(a.R, tr(a.Rs))), eb = vecOf(mul(b.R, tr(b.Rs))); return [0, 1, 2].map(i => eb[i] - ea[i] - dl * (b.om[i] - a.om[i])); }, rotCost = (a, b) => { const e = relE(a, b); return WR * (e[0] * e[0] + e[1] * e[1] + e[2] * e[2]); };
    let c0 = cost(); for (let it = 0; it < iters; it++) {
      const A = new Float64Array(N * N), b = new Float64Array(N), keep = [];
      for (const q of P) { const V = [1e-6, 0, 0, 1e-6, 0, 1e-6], g = [0, 0, 0], Ws = [], Fg = [0, 0, 0]; for (const o of q.obs) { const r = proj(o.k, q.X, po); if (!r) continue; const eu = o.u - r[0], ev = o.v - r[1], wt = 1 / (1 + (eu * eu + ev * ev) / S2); jac(o.k, r, J6, J3); V[0] += wt * (J3[0] * J3[0] + J3[3] * J3[3]); V[1] += wt * (J3[0] * J3[1] + J3[3] * J3[4]); V[2] += wt * (J3[0] * J3[2] + J3[3] * J3[5]); V[3] += wt * (J3[1] * J3[1] + J3[4] * J3[4]); V[4] += wt * (J3[1] * J3[2] + J3[4] * J3[5]); V[5] += wt * (J3[2] * J3[2] + J3[5] * J3[5]); for (let a = 0; a < 3; a++) g[a] += wt * (J3[a] * eu + J3[3 + a] * ev);
          const gu = r[0] - cx, gv = r[1] - cy; Fg[0] += wt * (gu * J3[0] + gv * J3[3]); Fg[1] += wt * (gu * J3[1] + gv * J3[4]); Fg[2] += wt * (gu * J3[2] + gv * J3[5]); A[(m + 1) * (N + 1)] += wt * (gu * gu + gv * gv); b[m + 1] += wt * (gu * eu + gv * ev);
          const i = (o.k.i - fixed) * 6; if (i < 0) continue; for (let a = 0; a < 6; a++) A[(m + 1) * N + i + a] += wt * (J6[a] * gu + J6[6 + a] * gv); const w = new Float64Array(18); for (let a = 0; a < 6; a++) { b[i + a] += wt * (J6[a] * eu + J6[6 + a] * ev); for (let c = 0; c <= a; c++) A[(i + a) * N + i + c] += wt * (J6[a] * J6[c] + J6[6 + a] * J6[6 + c]); for (let c = 0; c < 3; c++) w[a * 3 + c] = wt * (J6[a] * J3[c] + J6[6 + a] * J3[3 + c]); } Ws.push([i, w]); }
        V[0] *= 1 + lam; V[3] *= 1 + lam; V[5] *= 1 + lam; const [a, d, e, p, s, t] = V, c0 = p * t - s * s, c1 = e * s - d * t, c2 = d * s - e * p, dt = a * c0 + d * c1 + e * c2; if (!(Math.abs(dt) > 1e-20)) continue; const I = [c0 / dt, c1 / dt, c2 / dt, (a * t - e * e) / dt, (d * e - a * s) / dt, (a * p - d * d) / dt];
        const Vg = [I[0] * g[0] + I[1] * g[1] + I[2] * g[2], I[1] * g[0] + I[3] * g[1] + I[4] * g[2], I[2] * g[0] + I[4] * g[1] + I[5] * g[2]]; keep.push([q, I, g, Ws, Fg]); const Fy = [Fg[0] * I[0] + Fg[1] * I[1] + Fg[2] * I[2], Fg[0] * I[1] + Fg[1] * I[3] + Fg[2] * I[4], Fg[0] * I[2] + Fg[1] * I[4] + Fg[2] * I[5]]; b[m + 1] -= Fy[0] * g[0] + Fy[1] * g[1] + Fy[2] * g[2]; A[(m + 1) * (N + 1)] -= Fy[0] * Fg[0] + Fy[1] * Fg[1] + Fy[2] * Fg[2]; for (const [i, w] of Ws) for (let a = 0; a < 6; a++) A[(m + 1) * N + i + a] -= Fy[0] * w[a * 3] + Fy[1] * w[a * 3 + 1] + Fy[2] * w[a * 3 + 2];
        for (const [i, w] of Ws) { const y = new Float64Array(18); for (let r = 0; r < 6; r++) { const x0 = w[r * 3], x1 = w[r * 3 + 1], x2 = w[r * 3 + 2]; y[r * 3] = x0 * I[0] + x1 * I[1] + x2 * I[2]; y[r * 3 + 1] = x0 * I[1] + x1 * I[3] + x2 * I[4]; y[r * 3 + 2] = x0 * I[2] + x1 * I[4] + x2 * I[5]; b[i + r] -= x0 * Vg[0] + x1 * Vg[1] + x2 * Vg[2]; } for (const [j, z] of Ws) { if (j > i) continue; for (let r = 0; r < 6; r++) for (let c = 0; c < (i === j ? r + 1 : 6); c++) A[(i + r) * N + j + c] -= y[r * 3] * z[c * 3] + y[r * 3 + 1] * z[c * 3 + 1] + y[r * 3 + 2] * z[c * 3 + 2]; } } }
      A[(m + 1) * (N + 1)] += WF; b[m + 1] -= WF * Math.log(f / f0); A[m * N + m] += WL; b[m] -= WL * dl;
      for (let k = 1; k < n; k++) { const e = relE(K[k - 1], K[k]), z = [0, 1, 2].map(i => K[k].om[i] - K[k - 1].om[i]), i = (k - fixed) * 6 + 3, j = i - 6; for (let a = 0; a < 3; a++) { A[m * N + m] += WR * z[a] * z[a]; b[m] += WR * z[a] * e[a]; if (i >= 3) A[m * N + i + a] -= WR * z[a]; if (j >= 3) A[m * N + j + a] += WR * z[a]; if (i >= 3) { A[(i + a) * (N + 1)] += WR; b[i + a] -= WR * e[a]; } if (j >= 3) { A[(j + a) * (N + 1)] += WR; b[j + a] += WR * e[a]; A[(i + a) * N + j + a] -= WR; } } }
      for (let k = fixed; k < n; k++) { const e = tiltE(K[k]), i = (k - fixed) * 6 + 3; for (let a = 0; a < 2; a++) { A[(i + a) * (N + 1)] += WT; b[i + a] -= WT * e[a]; A[m * N + i + a] -= WT * K[k].om[a]; A[m * N + m] += WT * K[k].om[a] ** 2; b[m] += WT * K[k].om[a] * e[a]; } A[(i + 2) * (N + 1)] += WT * .01; b[i + 2] -= WT * .01 * e[2]; }
      for (let a = 0; a < m; a++) A[a * (N + 1)] *= 1 + lam; if (!chol(A, N)) { lam *= 100; continue; } back(A, N, b);
      const d0 = dl, fo = f; dl += b[m]; f *= Math.exp(Math.max(-.1, Math.min(.1, b[m + 1]))); fI = A[(m + 1) * (N + 1)] ** 2; const sK = K.map(k => [k.p, k.R]), sP = keep.map(q => q[0].X); for (let k = fixed; k < n; k++) { const i = (k - fixed) * 6; K[k].p = [K[k].p[0] + b[i], K[k].p[1] + b[i + 1], K[k].p[2] + b[i + 2]]; K[k].R = mul(spin([b[i + 3], b[i + 4], b[i + 5]]), K[k].R); }
      for (const [q, I, g, Ws, Fg] of keep) { const r = g.map((v, c) => v - Fg[c] * b[m + 1]); for (const [i, w] of Ws) for (let c = 0; c < 3; c++) for (let a = 0; a < 6; a++) r[c] -= w[a * 3 + c] * b[i + a]; q.X = [q.X[0] + I[0] * r[0] + I[1] * r[1] + I[2] * r[2], q.X[1] + I[1] * r[0] + I[3] * r[1] + I[4] * r[2], q.X[2] + I[2] * r[0] + I[4] * r[1] + I[5] * r[2]]; }
      const c1 = cost(); if (c1 < c0) { const small = c0 - c1 < 1e-3 * c0; c0 = c1; lam = Math.max(1e-7, lam / 10); if (small) break; } else { K.forEach((k, i) => { [k.p, k.R] = sK[i]; }); keep.forEach((q, i) => { q[0].X = sP[i]; }); dl = d0; f = fo; lam *= 20; } }
    if (dl && Math.abs(dl) < .2) { O.lag -= dl; O.lagS = Math.max(.002, Math.min(O.lagS, 3 * Math.sqrt(S2 / lagI) + .3 * Math.abs(dl))); for (const k of K) sense(k); } if (fI) O.fS = Math.max(.0015, Math.min(O.fS, 2 * Math.sqrt(S2 / fI) + .3 * Math.abs(Math.log(f / f0)))); O.stat.f = f; O.stat.lag = O.lag; O.stat.lagS = O.lagS; O.stat.cost = c0; let e = []; for (const q of P) { let worst = 0, sum = 0; for (const o of q.obs) { const r = proj(o.k, q.X, po), d = r ? Math.hypot(o.u - r[0], o.v - r[1]) : 99; o.e = d; e.push(d); worst = Math.max(worst, d); sum += d; } q.good = q.obs.length > 2 && worst < 2.5; if (worst > 4) { q.obs = q.obs.filter(o => o.e < 3); if (q.obs.length < 2) q.dead = true; } } e.sort((a, b) => a - b); O.stat.rms = e[e.length >> 1]; O.stat.p90 = e[e.length * .9 | 0];
  }
  O.reset = () => { O.kfs = []; O.pts = []; last = null; vel = [0, 0, 0]; plane = [0, 0, -1]; O.run = (O.run || 0) + 1; };
  O.run = 0;
  // one picture. t: when it was taken, on the sensor's clock (seconds). Returns the camera's place, or null
  O.see = (g, t) => {
    const K = sense({ t, ts: t, L: null, p: last ? last.p.map((v, i) => v + vel[i] * (t - last.ts)) : [0, 0, 0]}); if (!K) return null; O.n++; const Rs = K.R = K.Rs, [g1, grain] = calm(g, w, h), L = K.L = pyramid(g1, w, h); O.grain = grain; O.soft = g1 !== g; if (last) { const c = mul(last.R, tr(last.Rs)); K.R = mul(c, Rs); } K.Rp = K.R;
    if (!last || t - last.ts > 1) { if (last) O.reset(); K.p = [0, 0, 0]; key(K); last = K; return K.p2 = K; }
    const obs = []; let tried = 0; for (const q of O.pts) { if (q.dead || !q.ref) continue; tried++; const r0 = proj(K, q.X, po); if (!r0) continue; const pu = r0[0], pv = r0[1]; if (pu < 8 || pv < 8 || pu > w - 9 || pv > h - 9) continue; const Rf = q.ref.k, d = 3, X1 = shift(Rf, q, d, 0), X2 = shift(Rf, q, 0, d); let M = [1, 0, 0, 1]; const a = proj(K, X1, po); if (a) { const a0 = a[0] - pu, a1 = a[1] - pv, b = proj(K, X2, po); if (b) M = [a0 / d, (b[0] - pu) / d, a1 / d, (b[1] - pv) / d]; } const dt = Math.abs(M[0] * M[3] - M[1] * M[2]); if (!(dt > .1 && dt < 8)) continue;
      const m = follow(Rf.L, L, q.ref.u, q.ref.v, M, [pu, pv], K.p && last.sure ? 2 : 3); if (m && m[2] > (O.soft ? .6 : .8)) obs.push({ q, X: q.X, u: m[0], v: m[1], s: dt }); }
    O.stat.tried = tried; O.stat.got = obs.length; const ok = obs.length >= 12 && locate(K, obs); const inn = ok ? obs.filter((o, i) => K.res[i] < Math.max(1.2, 3.5 * K.sg)) : [];
    if (!ok || inn.length < 10 || inn.length < .3 * obs.length) { if (++O.lost > 6) { O.reset(); O.lost = 0; } return null; } O.lost = 0; O.stat.inn = inn.length; O.stat.sg = K.sg; K.sure = K.sg < 1 && inn.length > 25;
    const dt = t - last.ts, v1 = K.p.map((v, i) => (v - last.p[i]) / dt), e = Math.min(1, dt / .08); vel = vel.map((v, i) => v + (v1[i] - v) * e);
    const k0 = O.kfs[O.kfs.length - 1], far = Math.hypot(K.p[0] - k0.p[0], K.p[1] - k0.p[1], K.p[2] - k0.p[2]), H = Math.max(.2, K.p[2] - O.ground(K.p[0], K.p[1])); K.H = H;
    if (far > .12 * H || inn.length < WANT * .45 || t - k0.ts > .6 && far > .03 * H) { for (const o of inn) { o.q.obs.push({ k: K, u: o.u, v: o.v }); if (o.s > 2 || o.s < .5 || K.n - o.q.ref.k.n > 4) o.q.ref = { k: K, u: o.u, v: o.v }; } last = K; key(K); } else last = K;
    return K;
  };
  const shift = (K, q, dx, dy) => { const d = dirOf(K, q.ref.u + dx, q.ref.v + dy), n = [-plane[0], -plane[1], 1], c = n[0] * (q.X[0] - K.p[0]) + n[1] * (q.X[1] - K.p[1]) + (q.X[2] - K.p[2]), g = d[0] * n[0] + d[1] * n[1] + d[2], s = Math.abs(g) < 1e-6 ? 1 : c / g; return [K.p[0] + s * d[0], K.p[1] + s * d[1], K.p[2] + s * d[2]]; };
  function key(K) {
    K.n = ids++; O.kfs.push(K); if (O.kfs.length > 2) bundle(O.kfs.length < 6 ? 8 : 4); refit2(K);
    while (O.kfs.length > NK) { const k = O.kfs.shift(); O.onkey?.(k); for (const q of O.pts) { q.obs = q.obs.filter(o => o.k !== k); if (q.ref?.k === k) { const o = q.obs[q.obs.length - 1]; q.ref = o ? { k: o.k, u: o.u, v: o.v } : null; } } }
    O.pts = O.pts.filter(q => !q.dead && q.ref && q.obs.length && K.n - q.obs[q.obs.length - 1].k.n < 3);
    const have = []; for (const q of O.pts) { const r = proj(K, q.X, po); if (r) have.push([r[0], r[1]]); }
    for (const [, u, v] of corners(K.L, w, h, have, Math.max(0, WANT - have.length), (u, v) => !!hit(K, u, v))) { const X = hit(K, u, v); if (X) O.pts.push({ X, ref: { k: K, u, v }, obs: [{ k: K, u, v }], good: false }); }
  }
  const refit2 = K => { const l = last; last = K; refit(); last = l; };
  return O;
}


// ---------- true size ----------
// The step tracker knows the shape of the path but not its size. The motion sensor feels the real acceleration of the same path in m/s2. path = k x real path, so k comes from fitting the camera's acceleration to the sensor's.
// The camera is the noisy side of the two, so it must be the side that is fitted (fitting the other way round shrinks the answer).
// P: [{ t, p }] camera places on the sensor's clock. acc: [{ t, a }] readings with gravity, phone axes, pointing up at rest. att: the phone's direction. arm: sensor's place in the phone, unsure by armS metres.
// Pictures come only 8 to 30 times a second, which rounds off the bob of each step. So the sensor's readings are turned into a path as well, and that path is read at the same moments as the pictures and joined up the same way: both sides then lose the same.
// smooth curve through the camera places (straight lines between them would hide part of the acceleration)
const cub = (P, i, e, c) => { const A = P[i], B = P[i + 1], Z = P[i - 1] || A, C = P[i + 2] || B, h = B.t - A.t, m0 = i ? (B.p[c] - Z.p[c]) / (B.t - Z.t) * h : B.p[c] - A.p[c], m1 = C !== B ? (C.p[c] - A.p[c]) / (C.t - A.t) * h : B.p[c] - A.p[c], e2 = e * e, e3 = e2 * e; return (2 * e3 - 3 * e2 + 1) * A.p[c] + (e3 - 2 * e2 + e) * m0 + (3 * e2 - 2 * e3) * B.p[c] + (e3 - e2) * m1; };
function pathSize(P, acc, att, opt = {}) {
  const dt = .01, sg = opt.sg ?? .05, K = Math.ceil(4 * sg / dt), armS = opt.armS ?? .08, t0 = P[0].t, n = Math.floor((P[P.length - 1].t - t0) / dt); if (n < 300) return null;
  const G = [], G2 = []; { let q = 0; for (let k = -K; k <= K; k++) { const g = Math.exp(-((k * dt) ** 2) / 2 / sg / sg); G.push(g); q += g; } for (let k = 0; k <= 2 * K; k++) G[k] /= q; for (let k = 0; k <= 2 * K; k++) G2.push(G[k] * (((k - K) * dt) ** 2 / sg ** 4 - 1 / sg / sg)); const m = G2.reduce((a, b) => a + b) / G2.length; for (let k = 0; k <= 2 * K; k++) G2[k] -= m; const w = G2.reduce((q, v, k) => q + v * ((k - K) * dt) ** 2 / 2, 0); for (let k = 0; k <= 2 * K; k++) G2[k] /= w; }
  const pos = new Float64Array(n * 3), wa = new Float64Array(n * 3), RR = new Float64Array(n * 9); let i0 = 0, j0 = 0; while (j0 < acc.length - 2 && acc[j0 + 1].t < t0) j0++;
  for (let i = 0; i < n; i++) { const t = t0 + i * dt; while (i0 < P.length - 2 && P[i0 + 1].t < t) i0++; while (j0 < acc.length - 2 && acc[j0 + 1].t < t) j0++; const A = P[i0], B = P[i0 + 1], e = (t - A.t) / (B.t - A.t); const C = acc[j0], E = acc[j0 + 1], f = Math.max(0, Math.min(1, (t - C.t) / (E.t - C.t))), R = att.at(t); if (!R || B.t - A.t > .25) return null;
    const a = [0, 1, 2].map(c => C.a[c] * (1 - f) + E.a[c] * f); for (let c = 0; c < 3; c++) { pos[3 * i + c] = cub(P, i0, e, c); wa[3 * i + c] = R[3 * c] * a[0] + R[3 * c + 1] * a[1] + R[3 * c + 2] * a[2]; } for (let c = 0; c < 9; c++) RR[9 * i + c] = R[c]; }
  const conv = (A, w, k) => { const m = n - 2 * K, o = new Float64Array(m * w); for (let i = 0; i < m; i++) for (let c = 0; c < w; c++) { let v = 0; for (let q = 0; q <= 2 * K; q++) v += A[(i + q) * w + c] * k[q]; o[i * w + c] = v; } return o; };
  const M = n - 2 * K, hp = (A, w) => { const r = 50, S = new Float64Array((M + 1) * w), o = new Float64Array(M * w); for (let i = 0; i < M; i++) for (let c = 0; c < w; c++) S[(i + 1) * w + c] = S[i * w + c] + A[i * w + c]; for (let i = 0; i < M; i++) { const a = Math.max(0, i - r), b = Math.min(M, i + r + 1); for (let c = 0; c < w; c++) o[i * w + c] = A[i * w + c] - (S[b * w + c] - S[a * w + c]) / (b - a); } return o; };
  const lone = (A, w) => { const r = 50, S = new Float64Array((n + 1) * w), o = new Float64Array(n * w); for (let i = 0; i < n; i++) for (let c = 0; c < w; c++) S[(i + 1) * w + c] = S[i * w + c] + A[i * w + c]; for (let i = 0; i < n; i++) { const a = Math.max(0, i - r), b = Math.min(n, i + r + 1); for (let c = 0; c < w; c++) o[i * w + c] = A[i * w + c] - (S[b * w + c] - S[a * w + c]) / (b - a); } return o; };
  const ha = lone(wa, 3), sp = new Float64Array(n * 3); for (let c = 0; c < 3; c++) { let v = 0; for (let i = 1; i < n; i++) { const a0 = ha[3 * i - 3 + c], a1 = ha[3 * i + c]; sp[3 * i + c] = sp[3 * i - 3 + c] + v * dt + (2 * a0 + a1) * dt * dt / 6; v += (a0 + a1) * dt / 2; } }      // the slow part is left out on both sides, so it cannot run away
  const seen = (A, w) => { const q = P.map(e => { const u = Math.max(0, Math.min(n - 1.001, (e.t - t0) / dt)), i = u | 0, f = u - i, p = []; for (let c = 0; c < w; c++) p.push(A[i * w + c] * (1 - f) + A[i * w + w + c] * f); return { t: e.t, p }; }), o = new Float64Array(n * w); let j = 0; for (let i = 0; i < n; i++) { const t = t0 + i * dt; while (j < q.length - 2 && q[j + 1].t < t) j++; const e = (t - q[j].t) / (q[j + 1].t - q[j].t); for (let c = 0; c < w; c++) o[i * w + c] = cub(q, j, e, c); } return o; };
  const Y = hp(conv(lone(pos, 3), 3, G2), 3), X = hp(conv(seen(sp, 3), 3, G2), 3), Q = hp(conv(seen(lone(RR, 9), 9), 9, G2), 9);
  let wt = [1, 1, 1], z = null, N = null, k = 0, v = null; const r = 40;
  const solve = (lo, hi, wt, k) => { const N = new Float64Array(16), b = [0, 0, 0, 0], u = [0, 0, 0, 0]; for (let i = lo; i < hi; i++) for (let c = 0; c < 3; c++) { u[0] = X[3 * i + c]; for (let q = 0; q < 3; q++) u[1 + q] = -Q[9 * i + 3 * c + q]; const y = Y[3 * i + c]; for (let a = 0; a < 4; a++) { b[a] += wt[c] * u[a] * y; for (let d = 0; d <= a; d++) N[4 * a + d] += wt[c] * u[a] * u[d]; } } if (k) for (let q = 1; q < 4; q++) N[5 * q] += 8 / (k * armS) ** 2; if (!chol(N, 4)) return null; return { z: back(N, 4, b), N }; };
  for (let it = 0; it < 6; it++) { const s = solve(r, M - r, wt, k); if (!s) return null; z = s.z; N = s.N; k = Math.max(1e-4, Math.abs(z[0])); v = [0, 0, 0]; for (let i = r; i < M - r; i++) for (let c = 0; c < 3; c++) v[c] += (Y[3 * i + c] - z[0] * X[3 * i + c] + Q[9 * i + 3 * c] * z[1] + Q[9 * i + 3 * c + 1] * z[2] + Q[9 * i + 3 * c + 2] * z[3]) ** 2; v = v.map(q => q / (M - 2 * r)); wt = v.map(q => 1 / (q + 1e-6)); }
  if (!(z[0] > 0)) return null; const e = [1, 0, 0, 0]; back(N, 4, e); const sd = Math.sqrt(e[0] * 8) / z[0];      // neighbouring samples share their noise: about one free sample in 8 (0.05 s smoothing at 100 Hz)
  let yy = 0, xx = 0; for (let i = r; i < M - r; i++) for (let c = 0; c < 3; c++) xx += wt[c] * (z[0] * X[3 * i + c]) ** 2; return { metres: 1 / z[0], sd, arm: z.slice(1).map(q => q / z[0]), snr: Math.sqrt(xx / 3 / (M - 2 * r)) };
}


// ---------- laying the walk on the lidar ----------
// The walk knows its own shape to about a centimetre, but not where on the map it is. GPS and compass say roughly where. The lie of the land says the rest: only near one place and direction do the measured heights follow the lidar.
// nodes: [x, y, z, s] ground heights every half metre (s = how far along the walk). place: { x, y, sd, head, headSd } where the walk's start of axes should lie on the map, and how it should be turned (radians).
// The tilt sensor lets heights drift slowly along the walk, so a slow bend is allowed: a height every 4 m, joined by straight lines, changing by about `drift` metres per metre.
const FIT = { knot: 4, drift: .009, lidar: .067, area: 8, size: .04 };   // drift: half a degree of tilt. lidar: tested error of the Shelby 2017 heights. area: neighbouring half-metre spots share their lidar error, so 8 count as one
function* layOn(nodes, lidar, place, opt = {}) {
  const F = { ...FIT, ...opt }, n = nodes.length; if (n < 30) return null; const S = nodes.reduce((a, q) => Math.max(a, q[3]), 0), m = Math.max(2, Math.ceil(S / F.knot) + 1), kn = S / (m - 1) || 1; let cx = 0, cy = 0; for (const q of nodes) { cx += q[0] / n; cy += q[1] / n; }
  const ki = new Int32Array(n), ke = new Float64Array(n), wt = new Float64Array(n).fill(1); nodes.forEach((q, i) => { const u = Math.min(m - 1.000001, q[3] / kn); ki[i] = u | 0; ke[i] = u - (u | 0); }); const sg2 = (F.lidar ** 2) * F.area, pr = 1 / (F.drift * kn) ** 2;
  const c0 = Math.cos(place.head), s0 = Math.sin(place.head), mx = place.x + cx * c0 - cy * s0, my = place.y + cx * s0 + cy * c0;      // turning is about the middle of the walk, where GPS knows the place best
  const d0 = new Float64Array(m), d1 = new Float64Array(m), rh = new Float64Array(m), sol = new Float64Array(m), res = new Float64Array(n);
  // cost of one place: what is left after the best slow bend
  function cost(dx, dy, th, g = 0, keep) { const c = Math.cos(place.head + th) * (1 + g), s = Math.sin(place.head + th) * (1 + g); d0.fill(1e-6); d1.fill(0); rh.fill(0); for (let i = 1; i < m; i++) { d0[i] += pr; d0[i - 1] += pr; d1[i] = -pr; } let rr = 0;
    for (let i = 0; i < n; i++) { const q = nodes[i], x = q[0] - cx, y = q[1] - cy, r = q[2] - lidar(mx + dx + x * c - y * s, my + dy + x * s + y * c), w = wt[i] / sg2, a = ki[i], e = ke[i], e1 = 1 - e; res[i] = r; rr += w * r * r; d0[a] += w * e1 * e1; d0[a + 1] += w * e * e; d1[a + 1] += w * e * e1; rh[a] += w * e1 * r; rh[a + 1] += w * e * r; }
    let k = rr; for (let i = 1; i < m; i++) { const f = d1[i] / d0[i - 1]; d0[i] -= f * d1[i]; rh[i] -= f * rh[i - 1]; } for (let i = 0; i < m; i++) k -= rh[i] * rh[i] / d0[i]; if (keep) { sol[m - 1] = rh[m - 1] / d0[m - 1]; for (let i = m - 2; i >= 0; i--) sol[i] = (rh[i] - d1[i + 1] * sol[i + 1]) / d0[i]; } return k + (dx * dx + dy * dy) / place.sd ** 2 + (th / place.headSd) ** 2 + (g / F.size) ** 2; }
  const reach = Math.min(25, 2.5 * place.sd), hr = Math.min(35 * D2R, 2.5 * place.headSd), step = Math.max(1, reach / 14), L = Math.max(5, Math.sqrt(nodes.reduce((a, q) => a + (q[0] - cx) ** 2 + (q[1] - cy) ** 2, 0) / n)), hs = Math.max(1 * D2R, Math.min(4 * D2R, step / L)), list = []; let lo = 1e18;
  for (let th = -hr; th <= hr + 1e-9; th += hs, yield) for (let dy = -reach; dy <= reach; dy += step) for (let dx = -reach; dx <= reach; dx += step) { const k = cost(dx, dy, th); if (k < lo) lo = k; list.push([k, dx, dy, th]); }
  // finer around every likely place
  list.sort((a, b) => a[0] - b[0]); const tops = []; for (const q of list) { if (q[0] > lo + 14 || tops.length > 7) break; if (tops.every(p => Math.hypot(p[1] - q[1], p[2] - q[2]) > 1.6 * step || Math.abs(p[3] - q[3]) > 1.6 * hs)) tops.push(q); }
  const polish = q => { let [k, x, y, t, g = 0] = q, a = step / 2, b = hs / 2; for (let it = 0; it < 40 && a > .02; it++) { let best = null; for (const [i, j, l, o = 0] of [[0, 0, 0, 1], [0, 0, 0, -1], [1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1], [1, 1, 0], [-1, -1, 0], [1, -1, 0], [-1, 1, 0]]) { const u = [x + i * a, y + j * a, t + l * b, g + o * b], c = cost(...u); if (c < k - 1e-9 && (!best || c < best[0])) best = [c, ...u]; } if (best) [k, x, y, t, g] = best; else { a /= 2; b /= 2; } } return [k, x, y, t, g]; };
  let P = []; for (const q of tops) { P.push(polish(q)); yield; } P.sort((a, b) => a[0] - b[0]); for (let r = 0; r < 2; r++) { cost(...P[0].slice(1), true); const e = nodes.map((q, i) => Math.abs(res[i] - sol[ki[i]] * (1 - ke[i]) - sol[ki[i] + 1] * ke[i])), md = [...e].sort((a, b) => a - b)[n >> 1] * 1.48; e.forEach((v, i) => { wt[i] = 1 / (1 + (v / (2.5 * md + .02)) ** 2); }); yield; P = P.map(q => polish([cost(...q.slice(1)), ...q.slice(1)])).sort((a, b) => a[0] - b[0]); }
  const [k, x, y, t, g] = P[0]; cost(x, y, t, g, true); const bend = Array.from(sol);
  // how sure: the curvature of the cost here, and whether another place fits nearly as well
  const h = [.25, .25, Math.max(.3 * D2R, .25 / L)], A = new Float64Array(9), c = (...d) => cost(x + (d[0] || 0), y + (d[1] || 0), t + (d[2] || 0), g); for (let i = 0; i < 3; i++) for (let j = 0; j <= i; j++) { const u = [0, 0, 0], v = [0, 0, 0]; const G = (a, b) => { const d = [0, 0, 0]; d[i] += a * h[i]; d[j] += b * h[j]; return c(...d); }; A[3 * i + j] = (i === j ? (G(1, 0) - 2 * k + G(-1, 0)) : (G(1, 1) - G(1, -1) - G(-1, 1) + G(-1, -1)) / 4) / (h[i] * h[j]) / 2; }
  let sd = place.sd, hsd = place.headSd; for (let i = 0; i < 3; i++) A[4 * i] = Math.max(A[4 * i], 1e-6); if (chol(A, 3)) { const e0 = back(A, 3, [1, 0, 0])[0], e1 = back(A, 3, [0, 1, 0])[1], e2 = back(A, 3, [0, 0, 1])[2]; sd = Math.sqrt((e0 + e1) / 2); hsd = 1.5 * Math.sqrt(e2); }
  let p0 = 1, pw = 0; for (const q of P.slice(1)) { const d = Math.hypot(q[1] - x, q[2] - y); if (d < .7) continue; const l = Math.exp(-(q[0] - k) / 2); p0 += l; pw += l * d * d; } sd = Math.sqrt(sd * sd + pw / p0);
  const th = place.head + t, C = Math.cos(th) * (1 + g), Sn = Math.sin(th) * (1 + g); return { th, k: 1 + g, x: mx + x - cx * C + cy * Sn, y: my + y - cx * Sn - cy * C, sd, headSd: hsd, moved: Math.hypot(x, y), turned: t, bend, knot: kn, cx, cy, mid: [mx + x, my + y] };
}
// where GPS and compass put the walk. pts: [[walk x, walk y, map x, map y, accuracy]]
function gpsPlace(pts, head, headSd) {
  if (!pts.length) return null; let W = 0, a = [0, 0, 0, 0]; for (const p of pts) { const w = 1 / p[4] ** 2; W += w; for (let i = 0; i < 4; i++) a[i] += w * p[i]; } a = a.map(v => v / W); let c = 0, s = 0, l = 0; for (const p of pts) { const w = 1 / p[4] ** 2 / W, x = p[0] - a[0], y = p[1] - a[1], X = p[2] - a[2], Y = p[3] - a[3]; c += w * (x * X + y * Y); s += w * (x * Y - y * X); l += w * (x * x + y * y); }
  // the direction of the GPS track against the direction walked: worth its own error, about 2.5 m over the length of the walk
  let sd = headSd, h = head; if (l > 9) { const g = Math.atan2(s, c), gs = Math.min(3, 2.5 / Math.sqrt(12 * l) * 2), d = Math.atan2(Math.sin(g - head), Math.cos(g - head)), v = 1 / headSd ** 2 + 1 / gs ** 2; h = head + d / gs ** 2 / v; sd = Math.sqrt(1 / v); }
  const C = Math.cos(h), S = Math.sin(h); return { head: h, headSd: sd, x: a[2] - a[0] * C + a[1] * S, y: a[3] - a[0] * S - a[1] * C, sd: Math.max(.5, Math.sqrt(1 / (W / pts.length))), n: pts.length };
}




// ---------- the engine: pictures and motion in, corrected ground out ----------
// "Walk" places: metres, x and y level in the sensor's own directions, z up, 0 where the walk began. The fit turns and slides the walk onto the map.
// The walk is cut into stretches of 40 m. Each is laid on the lidar by itself, so small errors of size and direction cannot pile up.
// Slow jobs are generators. work(ms) runs them a little at a time, so following the phone never waits.
const CELL = .05, TN = 40, HOLD = .05;       // HOLD: how steady people hold a phone, as a share of its height: 8 real walks gave 1.23 to 1.49 m, a scatter of 6%, size error included
const med = a => { a.sort((x, y) => x - y); return a[a.length >> 1]; };
function engine(cam, opt = {}) {
  const att = attitude(opt.keep || 90), E = { att, h: opt.h || null, n: 0, area: 0, seq: 0, lidarSd: FIT.lidar }, STRETCH = opt.stretch || 40, { w, h } = cam, cx = (w - 1) / 2, cy = (h - 1) / 2;
  const O = E.O = odometer(cam, att, { lag: opt.lag, lagS: opt.lagS, fS: opt.fS }); let acc = [], gps = [], lidar = null, heading = { a: 0, sd: 180 }, carry = null, gen = 0;
  const fresh = m0 => ({ keys: [], parts: [], wins: [], cells: new Map(), used: 0, fit: null, m0, len: 0 }); let S = fresh([0, 0, 0]);
  // ---- size of the path: the motion sensor's answer for each few seconds, tied together by the phone being held at about the same height ----
  let recent = [], lastSize = 0;
  function sizes(S) {
    const { keys, wins } = S, w = wins.filter(q => q.m); if (!wins.length || (!w.length && !E.h)) return;
    let W = 0, L = 0; if (E.h) { const v = (E.h.sd / E.h.m) ** 2 + HOLD ** 2; W += 1 / v; L += Math.log(E.h.m) / v; } for (const q of w) { const v = q.sd ** 2 + HOLD ** 2; W += 1 / v; L += Math.log(q.m * q.H) / v; }
    const lh = L / W, sh = Math.sqrt(1 / W), vh = sh * sh + HOLD ** 2; if (w.length) E.learned = { m: Math.exp(lh), sd: Math.exp(lh) * Math.max(.02, sh) };
    for (const q of wins) { const a = q.m ? 1 / q.sd ** 2 : 0, b = 1 / vh; q.ls = ((q.m ? Math.log(q.m) * a : 0) + (lh - Math.log(q.H)) * b) / (a + b); q.ss = Math.sqrt(1 / (a + b)); } E.sizeSd = wins[wins.length - 1].ss;
    let j = 0; for (const k of keys) { while (j < wins.length - 1 && wins[j + 1].t <= k.t) j++; const q = wins[j], r = wins[j + 1], e = r && k.t > q.t ? (k.t - q.t) / (r.t - q.t) : 0; k.s = Math.exp(r ? q.ls * (1 - e) + r.ls * e : q.ls); }
  }
  function place(S) { let p = S.m0, a = 0; S.keys.forEach((k, i) => { const q = S.keys[i - 1]; if (q) { const s = Math.sqrt(k.s * q.s), d = [s * (k.p[0] - q.p[0]), s * (k.p[1] - q.p[1]), s * (k.p[2] - q.p[2])]; p = [p[0] + d[0], p[1] + d[1], p[2] + d[2]]; a += Math.hypot(d[0], d[1]); } k.m = p; k.a = a; }); S.len = a; }
  function step(t) {
    for (const e of S.keys) if (e.K) { e.p = e.K.p; if (!O.kfs.includes(e.K)) e.K = null; }
    const R = recent.filter(q => q.t > t - 8), ks = S.keys.filter(k => k.t > t - 2.5); if (!ks.length) return; let z = null; if (R.length > 60 && R[0].t < t - 5) z = pathSize(R.map(q => ({ t: q.t - O.lag, p: q.p })), acc, att);
    S.wins.push({ t: t - (z ? (t - R[0].t) / 2 : 1), H: med(ks.map(k => k.H)), m: z && z.sd < .25 ? z.metres : 0, sd: z ? Math.hypot(z.sd, .03) * 1.4 : 9 }); S.wins.sort((a, b) => a.t - b.t); sizes(S); place(S); }
  // ---- ground heights from the kept pictures: each spot is tried at many heights, and the height where the pictures agree wins ----
  const N7 = 49, bufs = Array.from({ length: 7 }, () => new Float32Array(N7));
  const px = (K, x, y, z) => { const R = K.R, a = x - K.p[0], b = y - K.p[1], c = z - K.p[2], Z = R[2] * a + R[5] * b + R[8] * c, f = O.lens(); return Z > -.05 ? null : [cx - f * (R[0] * a + R[3] * b + R[6] * c) / Z, cy + f * (R[1] * a + R[4] * b + R[7] * c) / Z]; };
  function patch(K, x, y, z, gx, gy, s, out) {      // 7 x 7 spots of ground, read from one picture. The picture is close to linear across a patch, so three places give the rest
    const L = 3 * s, o = px(K, x, y, z), a = px(K, x + L, y, z + gx * L), b = px(K, x, y + L, z + gy * L); if (!o || !a || !b) return false; const ax = (a[0] - o[0]) / 3, ay = (a[1] - o[1]) / 3, bx = (b[0] - o[0]) / 3, by = (b[1] - o[1]) / 3, rx = 3 * (Math.abs(ax) + Math.abs(bx)) + 1, ry = 3 * (Math.abs(ay) + Math.abs(by)) + 1; if (o[0] < rx || o[1] < ry || o[0] > w - 2 - rx || o[1] > h - 2 - ry) return false;
    const g = K.L[0].g; let m = 0, k = 0; for (let j = -3; j < 4; j++) for (let i = -3; i < 4; i++, k++) { const u = o[0] + ax * i + bx * j, v = o[1] + ay * i + by * j, p = u | 0, q = v | 0, e = u - p, r = v - q, c = q * w + p, t = (g[c] * (1 - e) + g[c + 1] * e) * (1 - r) + (g[c + w] * (1 - e) + g[c + w + 1] * e) * r; out[k] = t; m += t; }
    m /= N7; let n = 0; for (k = 0; k < N7; k++) { out[k] -= m; n += out[k] * out[k]; } if (n < 200) return false; n = 1 / Math.sqrt(n); for (k = 0; k < N7; k++) out[k] *= n; return true; }
  const agree = (V, x, y, z, gx, gy, s) => { let n = 0; for (let i = 0; i < V.length; i++) if (patch(V[i], x, y, z, gx, gy, s, bufs[n])) n++; else if (!i) return -1; if (n < 3) return -1; let c = 0; for (let i = 1; i < n; i++) { let d = 0; const a = bufs[0], b = bufs[i]; for (let k = 0; k < N7; k++) d += a[k] * b[k]; c += d; } return c / (n - 1); };
  const done = new Set(), prof = new Float32Array(64), away = (a, b) => Math.hypot(a.p[0] - b.p[0], a.p[1] - b.p[1], a.p[2] - b.p[2]);
  function* measure(J, only) {               // K leaves the window: the ground just ahead of it has now been seen by all later pictures
    const { K, key, win, good, pl, parts, run } = J, s = key.s, near = [], f = O.lens(), gr = (x, y) => pl[0] * x + pl[1] * y + pl[2], fl = Math.hypot(K.R[2], K.R[5]) || 1, fx = -K.R[2] / fl, fy = -K.R[5] / fl; if (good.length < 15 || win.length < 5) return;
    for (const [pitch, lo, hi] of [[CELL, .5, 2.6], [2 * CELL, 2.2, 4.5]]) { if (only && pitch > CELL) continue; const c = pitch / s, R = hi / s, i0 = Math.floor((K.p[0] - R) / c), i1 = Math.ceil((K.p[0] + R) / c), j0 = Math.floor((K.p[1] - R) / c), j1 = Math.ceil((K.p[1] + R) / c);
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const x = i * c, y = j * c, a = (x - K.p[0]) * fx + (y - K.p[1]) * fy; if (a < lo / s || a > R) continue;
        const X = key.m[0] + s * (x - K.p[0]), Y = key.m[1] + s * (y - K.p[1]), id = gen * 16 + (pitch > CELL ? 8 : 0) + ':' + Math.round(X / pitch) + ':' + Math.round(Y / pitch); if (done.has(id)) continue;
        let W0 = 1e-3, z0 = W0 * gr(x, y); const g0 = gr(x, y); for (const q of good) { const d2 = (q[0] - x) ** 2 + (q[1] - y) ** 2; if (d2 > .16) continue; const wt = 1 / (.003 + d2); W0 += wt; z0 += wt * (q[2] - gr(q[0], q[1]) + g0); } z0 /= W0;      // start from the followed spots nearby
        const V = []; for (const k of win) { const q = px(k, x, y, z0); if (q && q[0] > 14 && q[1] > 14 && q[0] < w - 15 && q[1] < h - 15) V.push([Math.hypot(x - k.p[0], y - k.p[1], z0 - k.p[2]), k]); } if (V.length < 4) continue; V.sort((a, b) => a[0] - b[0]);
        const ref = V[0][1], d = V[0][0]; let par = 0; for (const v of V) par = Math.max(par, v[2] = away(v[1], ref)); if (par < .12 * d) continue;
        const views = [ref]; for (const e of [.35, .6, .8, 1]) { let b = null, bd = 9; for (const v of V) { if (views.includes(v[1])) continue; const q = Math.abs(v[2] / par - e); if (q < bd) { bd = q; b = v[1]; } } if (b) views.push(b); }
        done.add(id); yield; const sp = Math.max(.012 / s, 1.2 * d / f), H = ref.p[2] - z0, dz = Math.max(.008 / s, .8 * d * d / (f * par * Math.max(.25, Math.sqrt(1 - Math.min(.99, (H / d) ** 2) * .7)))), n = Math.min(41, 2 * Math.ceil(.22 / s / dz) + 1), m = n >> 1; let b = 0; const look = k => { prof[k] = agree(views, x, y, z0 + (k - m) * dz, pl[0], pl[1], sp); };
        for (let k = 0; k < n; k++) prof[k] = -1; for (let k = 0; k < n; k += 2) { look(k); if (prof[k] > prof[b]) b = k; } if (prof[b] < .45) continue; for (const k of [b - 1, b + 1]) if (k > 0 && k < n) look(k); if (b > 0 && prof[b - 1] > prof[b]) b--; else if (b < n - 1 && prof[b + 1] > prof[b]) b++; if (b > 0 && prof[b - 1] < 0) look(b - 1); if (b < n - 1 && prof[b + 1] < 0) look(b + 1);
        if (prof[b] < (O.soft ? .55 : .7) || b < 1 || b > n - 2) continue; let second = -1; for (let k = 0; k < n; k++) if (Math.abs(k - b) > 3 && prof[k] > second) second = prof[k]; if (second > prof[b] - .08) continue;      // two heights fit about as well: say nothing
        const l = prof[b - 1], c0 = prof[b], r = prof[b + 1], q = l - 2 * c0 + r, z = z0 + (b - m + (q < 0 && l > -.9 && r > -.9 ? .5 * (l - r) / q : 0)) * dz, sd = Math.max(.004, .25 * dz * s) * (1 + 4 * (1 - c0)); near.push(x - K.p[0], y - K.p[1], z - K.p[2], sd, pitch); } }
    if (near.length) parts.push({ k: key, a: near }); if (done.size > 60000) done.clear(); }
  const line = []; O.onkey = K => { if (!K.key) return; line.push({ K, key: K.key, parts: K.sec.parts, win: [K, ...O.kfs], good: O.pts.filter(q => q.good).map(q => q.X), pl: O.plane() }); if (line.length > 9) line.shift(); };
  // ---- the measured ground of one stretch on a grid. Lone spots that stick out from their neighbours are dropped ----
  function* grid(S) { const C = S.cells; if (S.moved) { C.clear(); S.used = 0; S.moved = false; } const put = (x, y, z, sd, pitch, key) => { const i = Math.round(x / CELL), j = Math.round(y / CELL), id = i * 1048576 + j, wt = 1 / (sd * sd) * (pitch > CELL ? .5 : 1); let c = C.get(id); if (!c) C.set(id, c = { i, j, w: 0, z: 0, k: key, bad: 0 }); c.z = (c.z * c.w + z * wt) / (c.w + wt); c.w += wt; };
    for (; S.used < S.parts.length; S.used++) { const { k, a } = S.parts[S.used]; for (let i = 0; i < a.length; i += 5) put(k.m[0] + k.s * a[i], k.m[1] + k.s * a[i + 1], k.m[2] + k.s * a[i + 2], a[i + 3], a[i + 4], k); yield; }
    let n = 0; for (const c of C.values()) { const v = []; for (let q = -3; q <= 3; q++) for (let p = -3; p <= 3; p++) { const e = (p || q) && C.get((c.i + p) * 1048576 + c.j + q); if (e) v.push(e.z); } if (v.length < 5) c.bad = 1; else { const m = med(v), s = med(v.map(z => Math.abs(z - m))); c.bad = Math.abs(c.z - m) > Math.max(.035, 4 * s) ? 1 : 0; } if (++n % 100 === 0) yield; } }
  // ---- onto the map ----
  const walkAt = (S, t) => { const k = S.keys; let a = 0; if (!k.length || t < k[0].t - .5 || t > k[k.length - 1].t + 2) return null; while (a < k.length - 2 && k[a + 1].t < t) a++; const A = k[a], B = k[a + 1] || A, e = B === A ? 0 : Math.max(0, Math.min(1, (t - A.t) / (B.t - A.t))); return [A.m[0] * (1 - e) + B.m[0] * e, A.m[1] * (1 - e) + B.m[1] * e]; };
  const toMap = (F, x, y) => { const k = F.k || 1, c = Math.cos(F.th) * k, s = Math.sin(F.th) * k; return [F.x + c * x - s * y, F.y + s * x + c * y]; }, bendAt = (F, a) => { if (!F?.bend) return null; const u = Math.max(0, Math.min(F.bend.length - 1.000001, a / F.knot)), i = u | 0; return F.bend[i] * (1 - u + i) + F.bend[i + 1] * (u - i); };
  function prior(S, g) {                     // GPS and compass, together with where the last stretch ended
    const c = carry; if (!c || c.gen !== gen && !g) return g; const mid = S.keys[S.keys.length >> 1].m; let q; if (c.gen === gen) q = { head: c.F.th, x: c.X - c.p[0] * Math.cos(c.F.th) + c.p[1] * Math.sin(c.F.th), y: c.Y - c.p[0] * Math.sin(c.F.th) - c.p[1] * Math.cos(c.F.th), sure: c.F.sure, sd: Math.hypot(c.F.sd, .3), headSd: Math.hypot(c.F.headSd, D2R) }; else return g; if (!g) return q;
    const at = o => [o.x + mid[0] * Math.cos(o.head) - mid[1] * Math.sin(o.head), o.y + mid[0] * Math.sin(o.head) + mid[1] * Math.cos(o.head)], a = at(g), b = at(q), va = g.sd ** 2, vb = q.sd ** 2, u = va / (va + vb), ha = g.headSd ** 2, hb = q.headSd ** 2, hd = g.head + Math.atan2(Math.sin(q.head - g.head), Math.cos(q.head - g.head)) * ha / (ha + hb), m = [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u];
    return { sure: c.F.sure, head: hd, headSd: Math.sqrt(ha * hb / (ha + hb)), x: m[0] - mid[0] * Math.cos(hd) + mid[1] * Math.sin(hd), y: m[1] - mid[0] * Math.sin(hd) - mid[1] * Math.cos(hd), sd: Math.sqrt(va * vb / (va + vb)) }; }
  function* lay(S) {
    const pts = gps.map(q => { const p = walkAt(S, q.t); return p && [p[0], p[1], q.x, q.y, q.a]; }).filter(Boolean), pl = prior(S, gpsPlace(pts, heading.a, heading.sd * D2R)); if (!pl) return; S.prior = pl;
    const N = new Map(); for (const c of S.cells.values()) { if (c.bad) continue; const id = Math.floor(c.i / 10) * 65536 + Math.floor(c.j / 10); let q = N.get(id); if (!q) N.set(id, q = [0, 0, [], c.k]); q[0] += c.i; q[1] += c.j; q[2].push(c.z); } const nodes = []; for (const q of N.values()) { const n = q[2].length; if (n >= 12) nodes.push([q[0] / n * CELL, q[1] / n * CELL, med(q[2]), q[3].a]); } yield;
    let F = null; if (lidar && nodes.length >= 30) { const o = { lidar: E.lidarSd }; F = yield* layOn(nodes, lidar, pl, o); if (F) F.sd = Math.hypot(1.5 * F.sd, .3); const sure = F && S.len > 12 && (F.sd < .6 * pl.sd && F.sd < 1.8 || F.sd < .6); if (F && !sure) F = yield* layOn(nodes, lidar, { ...pl, sd: .01, headSd: .1 * D2R }, o); if (F) { F.sure = sure || pl.sure && pl.sd < 2; if (!sure) { F.sd = pl.sd; F.headSd = pl.headSd; } } }      // two places fit about as well: stay where GPS says, and only follow the slope
    S.fit = F || { th: pl.head, x: pl.x, y: pl.y, sd: pl.sd, headSd: pl.headSd, bend: null, sure: false }; }
  // ---- finished ground, in map places ----
  const store = new Map(); E.store = store;
  function* splat(S, f) { const F = S.fit; if (!F?.bend) return; let n = 0; const c0 = Math.cos(F.th) * F.k, s0 = Math.sin(F.th) * F.k; for (const c of S.cells.values()) { if (c.bad) continue; const x = c.i * CELL, y = c.j * CELL; f(F.x + c0 * x - s0 * y, F.y + s0 * x + c0 * y, c.z - bendAt(F, c.k.a), Math.min(c.w, 1e4)); if (++n % 1500 === 0) yield; } }
  function* close(S, g) { yield* refine(S); if (!S.fit) return; yield* splat(S, (X, Y, z, w) => { const i = Math.round(X / CELL), j = Math.round(Y / CELL), id = Math.floor(i / TN) + '_' + Math.floor(j / TN); let q = store.get(id); if (!q) store.set(id, q = { z: new Float32Array(TN * TN), w: new Float32Array(TN * TN) }); const k = ((j % TN) + TN) % TN * TN + ((i % TN) + TN) % TN; if (!q.w[k]) E.area += CELL * CELL; q.z[k] = (q.z[k] * q.w[k] + z * w) / (q.w[k] + w); q.w[k] = Math.min(2e4, q.w[k] + w); }); { const p = S.end, [X, Y] = toMap(S.fit, p[0], p[1]); carry = { F: S.fit, gen: g, p, X, Y }; } if (store.size > 900) for (const k of store.keys()) { store.delete(k); if (store.size < 800) break; } S.keys = []; S.parts = []; S.cells = new Map(); S.closed = true; }
  function* refine(S) { if (S.keys.length < 8) return; yield* grid(S); yield* lay(S); }
  // The ground around a place, as what the camera adds to the lidar: the same shape as the app's other patches. ok: measured by the camera. sd: one standard deviation, metres.
  E.patch = function* (x, y, h = 6, s = CELL) {
    if (!lidar) return null; const n = Math.round(2 * h / s) + 1, Z = new Float32Array(n * n), W = new Float32Array(n * n); x = Math.round(x / s) * s; y = Math.round(y / s) * s; const x0 = x - h, y0 = y - h, add = (X, Y, z, w) => { const i = Math.round((X - x0) / s), j = Math.round((Y - y0) / s); if (i < 0 || j < 0 || i >= n || j >= n) return; const k = j * n + i; Z[k] = (Z[k] * W[k] + (z - lidar(X, Y)) * w) / (W[k] + w); W[k] += w; };
    const a0 = Math.floor(x0 / CELL / TN), a1 = Math.floor((x + h) / CELL / TN), b0 = Math.floor(y0 / CELL / TN), b1 = Math.floor((y + h) / CELL / TN); for (let b = b0; b <= b1; b++) for (let a = a0; a <= a1; a++) { const q = store.get(a + '_' + b); if (q) { for (let k = 0; k < TN * TN; k++) if (q.w[k]) add((a * TN + k % TN) * CELL, (b * TN + (k / TN | 0)) * CELL, q.z[k], q.w[k]); yield; } } if (old) yield* splat(old, add); yield* splat(S, add);
    let any = 0; const m = new Float32Array(n * n); for (let k = 0; k < n * n; k++) if (W[k]) { m[k] = 1; any++; } if (any < 60) return null;
    const blur = function* (A, r, t) { for (let q = 0; q < t; q++) for (const [st, rw] of [[1, n], [n, 1]]) { const o = new Float32Array(n * n); for (let L = 0; L < n; L++) { let c = 0; const b = L * rw; for (let i = -r; i < n; i++) { if (i + r < n) c += A[b + (i + r) * st]; if (i - r - 1 >= 0) c -= A[b + (i - r - 1) * st]; if (i >= 0) o[b + i * st] = c / (2 * r + 1); } } A = o; yield; } return A; };
    const v = Float32Array.from(m, (q, k) => q * Z[k]), v1 = yield* blur(v, 1, 2), m1 = yield* blur(m, 1, 2), v2 = yield* blur(v, 3, 2), m2 = yield* blur(m, 3, 2), sup = yield* blur(Float32Array.from(m2, q => q > .12 ? 1 : 0), 4, 2), ls = E.lidarSd ** 2, d = new Float32Array(n * n), sd = new Float32Array(n * n).fill(E.lidarSd), ok = new Uint8Array(n * n); let area = 0;
    for (let k = 0; k < n * n; k++) { if (!(m2[k] > .03)) continue; const c = m1[k] > .25 ? v1[k] / m1[k] : v2[k] / m2[k], e = (m1[k] > .25 ? .012 : .025) ** 2, t = Math.max(0, Math.min(1, (sup[k] - .5) * 2)), g = ls / (ls + e) * t * t * (3 - 2 * t); d[k] = c * g; sd[k] = Math.sqrt((1 - g) ** 2 * ls + g * g * e); if (m2[k] > .12 && t > .5) { ok[k] = 1; area++; } }
    return { x, y, h, s, n, d, ok, sd, area: area * s * s }; };
  // ---- jobs, a little at a time ----
  let old = null, want = null, job = null, jobIs = ''; const queue = [];
  const next = () => { if (line.length && (line.length > 5 || !queue.length)) { const J = line.shift(); jobIs = 'measure'; return measure(J, line.length > 6); } const q = queue.shift(); if (q) { jobIs = q[0]; return q[1](); } return null; };
  E.work = ms => { const t0 = performance.now(); for (;;) { if (!job && !(job = next())) return false; if (job.next().done) job = null; if (performance.now() - t0 > ms) return true; } };
  // asks for a new fit and a new patch around the phone. then(patch) runs when they are ready
  E.refresh = (then, quick) => {      // quick: only the ground just ahead, with the place as it was
    if (queue.some(q => q[0] === 'refresh') || jobIs === 'refresh' && job) return; const T = S; queue.push(['refresh', function* () { const ks = [...O.kfs], K = ks[ks.length - 1]; if (K?.key && K.sec === T) yield* measure({ K, key: K.key, parts: T.parts, win: ks.reverse(), good: O.pts.filter(q => q.good).map(q => q.X), pl: O.plane() }); if (quick && T.fit) yield* grid(T); else { T.moved = true; yield* refine(T); } if (T.fit) { E.seq++; const l = last && E.pose(last), P = l ? yield* E.patch(l.x, l.y) : null; then?.(P); } }]); };
  E.after = f => queue.push(['patches', f]);
  const cut = lost => { if (S.keys.length < 8) { if (lost) { S = fresh([0, 0, 0]); gen++; } return; } step(S.keys[S.keys.length - 1].t); const o = S, L = o.keys[o.keys.length - 1], g = gen; o.end = L.m; while (line.length) { const J = line.shift(); const m = measure(J, true); while (!m.next().done); } old = o; queue.push(['close', function* () { yield* close(o, g); if (old === o) old = null; }]); if (E.learned) E.h = { m: E.learned.m, sd: Math.max(.03, E.learned.sd) };
    if (lost) { S = fresh([0, 0, 0]); gen++; } else { S = fresh(L.m); S.fit = o.fit; const e = { ...L, a: 0 }; S.keys.push(e); S.wins = o.wins.slice(-2); if (L.K) { L.K.key = e; L.K.sec = S; } } };
  // ---- one picture ----
  let last = null; E.see = (g, t) => {
    const run = O.run, had = O.kfs[O.kfs.length - 1], K = O.see(g, t); if (O.run !== run) { E.lost = (E.lost || 0) + 1; line.length = 0; if (jobIs === 'measure') job = null; cut(true); recent = []; last = null; }
    if (!K) return null; E.n++; const now = O.kfs[O.kfs.length - 1]; if (now === K && now !== had) { const L = S.keys[S.keys.length - 1]; K.H = K.H || 1; const s = L ? L.s : E.h ? E.h.m / K.H : 1.45 / K.H; K.key = { t: K.t, p: K.p, H: K.H, s, m: L ? L.m.map((v, i) => v + s * (K.p[i] - L.p[i])) : S.m0, a: 0, K }; K.sec = S; S.keys.push(K.key); }
    recent.push({ t, p: K.p }); while (recent.length && recent[0].t < t - 9) recent.shift(); K.cur = S.keys[S.keys.length - 1]; last = K; if (t - lastSize > 2 && S.keys.length > 8) { lastSize = t; step(t); if (S.len > STRETCH) cut(false); K.cur = S.keys[S.keys.length - 1]; } return K; };
  // the phone now, on the map: place, height on the lidar's zero, direction, height above the ground
  E.pose = K => { const F = S.fit; if (!K || !F || !K.cur) return null; const e = K.cur, m = [0, 1, 2].map(i => e.m[i] + e.s * (K.p[i] - e.p[i])), [x, y] = toMap(F, m[0], m[1]), b = bendAt(F, e.a); return { x, y, z: b == null ? null : m[2] - b, R: mul(spin([0, 0, F.th]), K.R), sd: F.sd, sure: F.sure, up: K.H * e.s }; };
  E.sense = (t, R) => att.add(t, R); E.push = (t, a) => { acc.push({ t, a }); if (acc.length > 1500) acc.splice(0, 500); }; E.gps = (t, x, y, a, known) => { a = known ? a : Math.max(3, a); gps.push({ t, x, y, a }); if (gps.length > 300) gps.shift(); };
  E.lidar = (fn, sd) => { lidar = fn; if (sd) E.lidarSd = sd; }; E.head = (a, sd) => { heading = { a, sd }; }; E.sec = () => S; E.oldSec = () => old; E.finish = () => { E.work(1e9); step(S.keys[S.keys.length - 1].t); S.moved = true; for (const _ of refine(S)); }; E.toMap = toMap; E.waiting = () => line.length;
  return E;
}

// ---------- the corrected ground the app keeps: what the camera adds to the lidar, in 5 cm cells, 2 m squares ----------
// Each cell remembers the stretch of the walk (seg) that wrote it. When that stretch is laid on the map anew, its cells are taken out and written again, so ground never stays at an old, wrong place.
function groundStore() {
  const TN = 40, C = .05, G = { area: 0 }; let T = new Map(), box = null, last = null, lastKey = -1;
  const key = (a, b) => (a + 32768) * 65536 + b + 32768, tile = (i, j) => { const k = key(Math.floor(i / TN), Math.floor(j / TN)); if (k !== lastKey) { lastKey = k; last = T.get(k) || null; } return last; }, idx = (i, j) => (j - Math.floor(j / TN) * TN) * TN + i - Math.floor(i / TN) * TN, D = (i, j) => { const q = tile(i, j); return q ? q.d[idx(i, j)] : 0; };
  G.add = (x, y) => { if (!box || x < box[0] || y < box[1] || x > box[2] || y > box[3]) return 0; const u = x / C, v = y / C, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j; return (D(i, j) * (1 - a) + D(i + 1, j) * a) * (1 - b) + (D(i, j + 1) * (1 - a) + D(i + 1, j + 1) * a) * b; };
  G.near = (x, y) => { const i = Math.round(x / C), j = Math.round(y / C), q = tile(i, j); return q && q.ok[idx(i, j)] ? q.sd[idx(i, j)] : null; };
  G.clear = seg => { for (const [k, q] of T) { let n = 0; for (let m = 0; m < TN * TN; m++) { if (q.seg[m] === seg) { if (q.ok[m]) G.area -= C * C; q.ok[m] = q.d[m] = q.seg[m] = 0; } if (q.seg[m]) n++; } if (!n) T.delete(k); } lastKey = -1; };
  G.keep = (P, seg) => { const n = P.n, i0 = Math.round((P.x - P.h) / C), j0 = Math.round((P.y - P.h) / C), M = 12;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const k = j * n + i, d = P.d[k], ok = P.ok[k]; if (!d && !ok) continue; const a = i0 + i, b = j0 + j; let q = tile(a, b); const m = idx(a, b); if (q && q.ok[m] && (!ok || Math.min(i, j, n - 1 - i, n - 1 - j) < M)) continue;      // the rim of a piece fades out: never over measured ground
      if (!q) { T.set(key(Math.floor(a / TN), Math.floor(b / TN)), q = { d: new Float32Array(TN * TN), sd: new Float32Array(TN * TN), ok: new Uint8Array(TN * TN), seg: new Uint16Array(TN * TN) }); lastKey = -1; } if (ok && !q.ok[m]) G.area += C * C; q.d[m] = d; q.sd[m] = P.sd[k]; q.ok[m] = ok; q.seg[m] = seg; }
    const x = P.x - P.h, y = P.y - P.h, X = x + 2 * P.h, Y = y + 2 * P.h; box = box ? [Math.min(box[0], x), Math.min(box[1], y), Math.max(box[2], X), Math.max(box[3], Y)] : [x, y, X, Y]; if (T.size > 1500) for (const k of T.keys()) { T.delete(k); lastKey = -1; if (T.size < 1300) break; } };
  G.each = f => { for (const [k, q] of T) { const a = Math.floor(k / 65536) - 32768, b = k % 65536 - 32768; for (let m = 0; m < TN * TN; m++) if (q.ok[m]) f((a * TN + m % TN) * C, (b * TN + (m / TN | 0)) * C, q.d[m], q.sd[m]); } }; return G;
}
// Asks the engine for ground at the right moments and says what to do with it: { P, seg, clear }. out(...) may be called several times.
function feeder(E, out) {
  let sent = 0, walked = 0, turn = 0, seg = 1, S = null, was = null, spots = [], sure = false;
  const ends = (S, F) => [S.keys[0].m, S.keys[S.keys.length - 1].m].map(m => E.toMap(F, m[0], m[1]));
  return (t, live) => {
    const N = E.sec(); if (N !== S) { if (S && was) { const id = seg, at = spots, ok = sure; E.after(function* () { const p = []; if (ok) for (const [x, y] of at) { const q = yield* E.patch(x, y); if (q) p.push(q); } out({ all: p, seg: id, clear: true, sure: ok }); }); } S = N; seg++; was = null; spots = []; sure = false; walked = 0; }      // a finished stretch is written once more with its last placing. Never surely placed: taken out
    if (!live || t - sent < 1.2 || Math.abs(N.len - walked) < .15) return; const quick = turn++ % 2 === 1, id = seg; sent = t; walked = N.len;
    E.refresh(P => { if (!P || E.sec() !== N || !N.fit || !N.keys.length) return; const F = N.fit; if (quick) return out({ all: [P], seg: id, clear: !F.sure, quick, sure: !!F.sure });
      const now = { F, e: null }, moved = !was || was.sure !== !!F.sure || ends(N, F).some((p, i) => { const q = ends(N, was.F)[i]; return Math.hypot(p[0] - q[0], p[1] - q[1]) > .1; }); sure = !!F.sure; spots = []; let a = -9; for (const k of N.keys) if (k.a - a > 5) { a = k.a; spots.push(E.toMap(F, k.m[0], k.m[1])); }
      if (!sure || !moved) return void out({ all: [P], seg: id, clear: !sure, sure, now: true }); was = { F, sure }; const at = spots.slice(); E.after(function* () { const p = []; for (const [x, y] of at) { const q = yield* E.patch(x, y); if (q) p.push(q); } p.push(P); if (E.sec() === N) out({ all: p, seg: id, clear: true, sure }); }); }, quick);
  };
}

// ---------- runs beside the page, so the view never waits ----------
function serve(self) {
  let E = null, F = null, W = 0, H = 0, run = 0, lastK = null, feed = null;
  const grid = m => { const { x0, y0, n, z } = m; return (x, y) => { const u = Math.max(0, Math.min(n - 1.001, x - x0)), v = Math.max(0, Math.min(n - 1.001, y - y0)), i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * n + i; return (z[k] * (1 - a) + z[k + 1] * a) * (1 - b) + (z[k + n] * (1 - a) + z[k + n + 1] * a) * b; }; };
  const tell = t => { const p = lastK && E.pose(lastK); postMessage({ k: 'state', run, t, up: E.learned || null, sizeSd: E.sizeSd, lost: E.lost || 0, lens: E.O.lens(), lag: E.O.lag, lagS: E.O.lagS, on: !!lastK, p: p && { x: p.x, y: p.y, R: p.R, sd: p.sd, sure: p.sure, up: p.up }, walked: E.sec().len }); };
  const pump = () => { if (E.work(14)) setTimeout(pump, 4); else pump.on = false; }, wake = () => { if (!pump.on) { pump.on = true; setTimeout(pump, 0); } };
  self.onmessage = e => {
    const m = e.data; try {
      if (m.k === 'start') { run = m.run; F = null; lastK = null; W = m.w; H = m.h; E = engine({ w: W, h: H, f: m.f }, { h: m.up, fS: m.fS, lag: m.lag, lagS: m.lagS }); const r = run; feed = feeder(E, o => { if (r === run) postMessage({ k: 'patch', run, seg: o.seg, clear: o.clear, quick: o.quick, sure: o.sure, all: o.all.map(P => ({ x: P.x, y: P.y, h: P.h, s: P.s, n: P.n, d: P.d, ok: P.ok, sd: P.sd })) }); }); return; }
      if (!E || m.run !== run) { if (m.k === 'pic') postMessage({ k: 'ready', run: m.run }); return; }
      if (m.k === 'lidar') return E.lidar(grid(m), m.sd);
      if (m.k !== 'pic') return;
      const a = m.att; for (let i = 0; i < a.length; i += 10) E.sense(a[i], Array.from(a.subarray(i + 1, i + 10))); const b = m.acc; for (let i = 0; i < b.length; i += 4) E.push(b[i], [b[i + 1], b[i + 2], b[i + 3]]); for (const g of m.gps) E.gps(...g); if (m.head) E.head(...m.head);
      const c = new Uint8ClampedArray(m.buf), g = new Uint8Array(W * H); for (let i = 0, k = 0; i < g.length; i++, k += 4) g[i] = (c[k] * 77 + c[k + 1] * 151 + c[k + 2] * 28) >> 8;
      const t0 = performance.now(); lastK = E.see(g, m.t); E.work(12); tell(m.t); postMessage({ k: 'ready', run, buf: m.buf, ms: performance.now() - t0 }, [m.buf]); wake();
      feed(m.t, !!lastK); wake();
    } catch (err) { postMessage({ k: 'error', run, m: err.message + ' ' + String(err.stack).split('\n')[1] }); if (m.k === 'pic') postMessage({ k: 'ready', run }); }
  };
}

// ---------- the page side: feeds the camera and the motion sensor to the worker, and keeps the corrected ground ----------
function page(app, url) {
  const D = Math.PI / 180, SIDE = 512, GAP = 1000 / 16, BIG = 80, now = () => performance.now();      // 16 pictures a second are enough: the tests ran at 15
  const st = { run: 0, on: false, wk: null, busy: 0, s: null, up: null, p: null, area: 0, at: 0, msg: '', slow: 0, err: 0 }; let dots = true, told = false, P0 = null;
  try { dots = localStorage.fitDots !== '0'; } catch { }
  let G = groundStore(); const add = (x, y) => G.add(x, y), near = (x, y) => G.near(x, y);
  const wipe = () => { G = groundStore(); P0 = null; st.area = 0; st.p = null; app.ground(null); };
  const ears = []; const fit = { onchange: null, listen(f) { ears.push(f); }, heightAt: (x, y) => app.elev(x, y), errorAt: (x, y) => near(x, y) ?? lidarSd(), seenAt: (x, y) => near(x, y) != null, changeAt: add, place: () => st.p && now() - st.at < 500 ? st.p : null, view, get placeSd() { return st.p ? st.p.sd : null; }, get placed() { return !!(st.p && st.p.sure); }, get height() { return st.up; }, get area() { return st.area; }, get state() { return st; } };
  const lidarSd = () => /2017/.test(app.flown?.when || '') ? .067 : .1;      // stated by the USGS reports: 6.7 cm at 52 open spots for the 2017 flight, 10 cm class for the others
  // ---- sensors, kept until the next picture goes out ----
  const turns = []; let att = [], acc = [], gps = [], R0 = null, R1 = null, tz = 0, fix = 0, rel = false, vert = 0, hd = null, tHead = 0, t0 = 0;
  const mul = (a, b) => { const o = new Array(9); for (let i = 0; i < 9; i += 3) for (let j = 0; j < 3; j++) o[i + j] = a[i] * b[j] + a[i + 1] * b[3 + j] + a[i + 2] * b[6 + j]; return o; }, wr = a => Math.atan2(Math.sin(a), Math.cos(a)), clock = e => { const n = now(); return (Math.abs(e.timeStamp - n) < 1000 ? e.timeStamp : n) / 1000; }, side = () => (screen.orientation?.angle ?? window.orientation ?? 0) * D;
  function onTurn(e) {
    if (e.beta == null || !st.on) return; const abs = e.absolute || e.type === 'deviceorientationabsolute'; if (abs) { if (rel) return; } else if (!rel) { rel = true; if (att.length || R0) return begin(); }      // the gyroscope stream, where there is one: it never jumps to follow the compass
    const A = (e.alpha || 0) * D, B = e.beta * D, G = e.gamma * D, cA = Math.cos(A), sA = Math.sin(A), cB = Math.cos(B), sB = Math.sin(B), cG = Math.cos(G), sG = Math.sin(G), X = [cA * cG - sA * sB * sG, cG * sA + cA * sB * sG, -cB * sG], Y = [-cB * sA, cA * cB, sB], Z = [cG * sA * sB + cA * sG, sA * sG - cA * cG * sB, cB * cG], s = side(), c = Math.cos(s), k = Math.sin(s);
    let R = []; for (let i = 0; i < 3; i++) R.push(X[i] * c - Y[i] * k, X[i] * k + Y[i] * c, Z[i]); const t = clock(e); if (tz && t <= tz) return;
    // no hand changes its speed of turning by 3 degrees between two readings: that is the sensor correcting itself, and is taken out again
    const spinZ = a => [Math.cos(a), -Math.sin(a), 0, Math.sin(a), Math.cos(a), 0, 0, 0, 1], zOf = (M, N) => { let c = 0, s = 0; for (let j = 0; j < 3; j++) { c += M[j] * N[j] + M[3 + j] * N[3 + j]; s += M[3 + j] * N[j] - M[j] * N[3 + j]; } return Math.atan2(s, c); };      // turn about the vertical from N to M
    R = mul(spinZ(fix), R); if (R0 && R1 && t - tz < .06) { const j = wr(zOf(R, R0) - zOf(R0, R1)); if (Math.abs(j) > 3 * D) { fix = wr(fix - j); R = mul(spinZ(-j), R); } } R1 = R0; R0 = R; tz = t; turns.push([t, R]); if (turns.length > 90) turns.shift(); att.push(t, ...R); if (att.length > 6000) att.splice(0, 3000);
    // which way the walk's own directions lie on the map: the view's direction, compass or lined up, against the sensor's
    if (Math.hypot(R[2], R[5]) > .35 && Math.hypot(app.V.f[0], app.V.f[1]) > .35) { const w = app.rawF(), a = wr(Math.atan2(w[1], w[0]) - Math.atan2(-R[5], -R[2])); hd = hd == null || Math.abs(wr(a - hd)) > 20 * D ? a : hd + .02 * wr(a - hd); }
  }
  function onPush(e) { const q = e.accelerationIncludingGravity; if (!st.on || !q || q.x == null || !R0) return; const s = side(), c = Math.cos(s), k = Math.sin(s), a = [q.x * c - q.y * k, q.x * k + q.y * c, q.z], z = R0[6] * a[0] + R0[7] * a[1] + R0[8] * a[2]; vert += (z - vert) * .05; const g = vert < 0 ? -1 : 1; acc.push(clock(e), g * a[0], g * a[1], g * a[2]); if (acc.length > 3000) acc.splice(0, 1500); }      // an iPhone gives the opposite sign: made to point up at rest
  let gw = null; const onGps = p => { const S = app.S; if (!S || !st.on || app.marked) return; const x = (p.coords.longitude - S.lon) * app.mPerLon(S.lat), y = (p.coords.latitude - S.lat) * app.mPerLat; if (Math.hypot(x, y) < app.HALF) gps.push([now() / 1000, x, y, p.coords.accuracy || 10]); };
  // ---- pictures ----
  const cv = document.createElement('canvas'); let g2 = null, vw = 0, vh = 0, pt = 0, vf = 0, flew = 0; const v = () => app.video();
  function onFrame(n, m) { vf = 0; if (!st.on) return; ask(); const t = m && Math.abs(m.presentationTime - now()) < 500 ? m.presentationTime : n; if (t - pt < GAP - 6) return; if (st.busy && now() - st.busy < 1500) { st.slow++; return; } snap(t); }
  function ask() { const e = v(); if (vf || !st.on) return; if (e.requestVideoFrameCallback) vf = e.requestVideoFrameCallback(onFrame); else vf = requestAnimationFrame(n => onFrame(n, null)); }
  function snap(t) {
    const e = v(); if (e.readyState < 2 || !e.videoWidth || !att.length) return; const k = SIDE / Math.max(e.videoWidth, e.videoHeight), w = Math.round(e.videoWidth * k) & ~1, h = Math.round(e.videoHeight * k) & ~1; if (w !== vw || h !== vh) { vw = w; vh = h; cv.width = w; cv.height = h; g2 = cv.getContext('2d', { willReadFrequently: true }); return begin(); } if (!st.ready) return;
    pt = t; g2.imageSmoothingQuality = 'medium'; g2.drawImage(e, 0, 0, w, h); const buf = g2.getImageData(0, 0, w, h).data.buffer, a = Float64Array.from(att), b = Float64Array.from(acc); att = []; acc = []; const G = gps; gps = [];
    if (now() - tHead > 1000 && hd != null) { tHead = now(); if (app.marked) { const q = app.spot(); G.push([t / 1000, q.x, q.y, Math.max(.6, q.s / 1.63), true]); } land(); }      // sureM holds 95 of 100, a GPS accuracy 68 of 100: 2.45 / 1.5
    st.busy = now(); st.wk.postMessage({ k: 'pic', run: st.run, t: t / 1000, buf, att: a, acc: b, gps: G, head: hd == null ? null : [hd, app.marked ? 3 : 12] }, [buf, a.buffer, b.buffer]);
  }
  // ---- the lidar around the student, without the camera's own part ----
  let landIs = ''; function land() { const f = app.fine; if (!here()) return; const x = Math.round(app.eye.x / 25) * 25, y = Math.round(app.eye.y / 25) * 25, id = [f.id, x, y].join(); if (id === landIs) return; landIs = id; const n = 2 * BIG + 1, z = new Float32Array(n * n); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const X = x - BIG + i, Y = y - BIG + j; z[j * n + i] = app.elev(X, Y) - (app.groundOn() ? add(X, Y) : 0); } st.wk.postMessage({ k: 'lidar', run: st.run, x0: x - BIG, y0: y - BIG, n, z, sd: lidarSd() }, [z.buffer]); }
  // ---- starting and stopping, all by itself ----
  function begin() {
    st.run++; st.seg = 0; st.ready = false; st.busy = 0; att = []; acc = []; gps = []; R0 = R1 = null; hd = null; tz = 0; landIs = ''; if (!vw) return; if (!st.wk) { st.wk = new Worker(url); st.wk.onmessage = heard; st.wk.onerror = e => { st.msg = 'It stopped working on this phone.'; app.note('ground fit: ERROR ' + e.message); stop(); st.err = 9; }; }
    let fov = 65, sd = .08; try { const q = +localStorage.fitLens; if (q > 40 && q < 95) { fov = q; sd = .02; } else if (+localStorage.lensW > 45) { fov = +localStorage.lensW; sd = .05; } } catch { } let up = null; try { up = JSON.parse(localStorage.fitUp || 'null'); } catch { }
    st.wk.postMessage({ k: 'start', run: st.run, w: vw, h: vh, f: SIDE / 2 / Math.tan(fov * D / 2), fS: sd, up }); st.ready = true;
  }
  function heard(e) {
    const m = e.data; if (m.k === 'error') { if (st.err++ < 3) app.note('ground fit: ERROR ' + m.m); return; } if (m.k === 'ready') { st.busy = 0; if (m.ms) st.ms = (st.ms || m.ms) * .95 + m.ms * .05; return; } if (m.run !== st.run || !st.on) return;
    if (m.k === 'state') { st.at = now(); st.s = m; if (m.p) { const q = st.p, dt = m.t - (q ? q.t : 0); m.p.t = m.t; m.p.v = [0, 0]; if (q && dt > 0 && dt < .5) { const a = [(m.p.x - q.x) / dt, (m.p.y - q.y) / dt], g = Math.hypot(...a) < 3 ? .25 : 0; m.p.v = [0, 1].map(i => q.v[i] + g * (a[i] - q.v[i])); } } st.p = m.p; if (m.lost > (st.lostN || 0)) app.note('ground fit: started over'); st.lostN = m.lost; if (m.up && m.up.sd / m.up.m < .08) { const f = !st.up, h = m.up.m, big = !st.up || Math.abs(h - st.up.m) > .02; if (big && h > .6 && h < 2.4) { st.up = { m: h, sd: m.up.sd }; app.phone(+h.toFixed(2), Math.max(1, Math.round(m.up.sd * 200))); try { localStorage.fitUp = JSON.stringify({ m: h, sd: Math.max(.08, m.up.sd) }); localStorage.fitLens = (2 * Math.atan(SIDE / 2 / m.lens) / D).toFixed(2); } catch { } if (f) app.note(`ground fit: phone height ${h.toFixed(2)} m, ${Math.round(m.up.sd * 100)} cm sure`); } } return; }
    if (m.k === 'patch') {
      if (m.clear) G.clear(m.seg); for (const P of m.all) { if (!m.sure) for (let k = 0; k < P.sd.length; k++) if (P.ok[k]) P.sd[k] = Math.max(P.sd[k], .04); G.keep(P, m.seg); }      // not surely placed: made-up walks then gave up to 4 cm
      st.area = G.area; if (app.scanning) return; const q = m.all[m.all.length - 1]; if (q && m.seg >= (st.seg || 0)) { st.seg = m.seg; P0 = q; } if (!P0) return; if (!m.quick) app.ground(P0, add); spots(); if (m.quick) return; if (!told) { told = true; app.note(`ground fit: first ground after ${Math.round((now() - t0) / 1000)} s, ${m.sure ? 'fitted' : 'placed by GPS'}`);  } fit.onchange?.(); for (const f of ears) try { f(); } catch { } }
  }
  const should = () => app.S?.ready && app.camOn && app.motion && app.mode === 'live' && !app.scanning && !document.hidden && st.err < 9 && here();
  const here = () => { const f = app.fine, e = app.eye; return !!f && Math.max(Math.abs(e.x - f.x), Math.abs(e.y - f.y)) < f.h - 25; };      // 1 m lidar under the student's feet
  function stop() { if (!st.on) return; st.on = false; removeEventListener('deviceorientation', onTurn); removeEventListener('deviceorientationabsolute', onTurn); removeEventListener('devicemotion', onPush); if (gw != null) navigator.geolocation.clearWatch(gw); gw = null; st.p = null; st.ready = false; if (vf && v().cancelVideoFrameCallback) try { v().cancelVideoFrameCallback(vf); } catch { } vf = 0; }
  function go() { st.on = true; rel = false; t0 = now(); addEventListener('deviceorientation', onTurn); addEventListener('deviceorientationabsolute', onTurn); addEventListener('devicemotion', onPush); try { gw = navigator.geolocation.watchPosition(onGps, () => { }, { enableHighAccuracy: true, maximumAge: 0 }); } catch { } begin(); ask(); }
  let scene = null; setInterval(() => { if (app.S !== scene) { const q = app.S; if (scene && !(q && q.lat === scene.lat && q.lon === scene.lon)) { stop(); wipe(); } landIs = ''; scene = q; } const w = should(); if (w && !st.on) go(); else if (!w && st.on) stop(); else if (w) ask(); }, 400);
  // The view that belongs to the picture now on the screen: eye place, right, up, forward (east, north, up) and pixels per unit slope. It holds while walking. null: not known now
  const turnAt = t => { let i = turns.length - 1; if (i < 1 || t < turns[0][0]) return null; while (i > 1 && turns[i - 1][0] > t) i--; const a = turns[i - 1], b = turns[i], e = Math.max(0, Math.min(1, (t - a[0]) / (b[0] - a[0]))); return a[1].map((v, k) => v * (1 - e) + b[1][k] * e); }, flip = a => [a[0], a[3], a[6], a[1], a[4], a[7], a[2], a[5], a[8]];
  function view() {
    const p = fit.place(); if (!p || !st.s || !vw) return null; const t = now() / 1000, lag = st.s.lag, A = turnAt(t - lag), B = turnAt(p.t - lag); if (!A || !B) return null; const R = mul(mul(A, flip(B)), p.R), dt = Math.min(.25, Math.max(0, t - p.t)), x = p.x + p.v[0] * dt, y = p.y + p.v[1] * dt, un = v => { const l = Math.hypot(...v); return v.map(q => q / l); };
    return { eye: [x, y, app.elev(x, y) + p.up], r: un([R[0], R[3], R[6]]), u: un([R[1], R[4], R[7]]), f: un([-R[2], -R[5], -R[8]]), F: st.s.lens * Math.max(app.W / vw, app.H / vh), sd: p.sd, sure: p.sure }; }
  // ---- the sign on the ground: a dot each 25 cm where the camera has measured. Orange: higher than the map, blue: lower, white: the same within the error ----
  let S3 = []; const STEP = .25; function spots() { S3 = []; if (!P0) return; const R = 5; for (let y = Math.ceil((P0.y - R) / STEP) * STEP; y <= P0.y + R; y += STEP) for (let x = Math.ceil((P0.x - R) / STEP) * STEP; x <= P0.x + R; x += STEP) { const e = near(x, y); if (e == null) continue; const d = add(x, y); S3.push([x, y, app.elev(x, y), Math.abs(d) < Math.max(.02, 2 * e) ? 0 : d > 0 ? 1 : 2, Math.min(1, Math.abs(d) / .15)]); } }
  const COL = ['rgba(255,255,255,.55)', '#ff9a3c', '#4db4ff'];
  function draw(g) {
    if (!dots || !st.on || !S3.length || !app.groundOn()) return;
    if (st.area > 1 && !app.open && !app.leading) { const t = `Ground corrected: ${st.area.toFixed(0)} m²`, y = app.H - 66; g.font = '600 12.5px system-ui, sans-serif'; g.textAlign = 'left'; g.textBaseline = 'middle'; const w = g.measureText(t).width + 32; g.fillStyle = 'rgba(18,18,18,.55)'; g.beginPath(); g.rect(10, y - 12, w, 24); g.fill(); g.fillStyle = COL[1]; g.beginPath(); g.arc(20, y, 3, 0, 7); g.fill(); g.fillStyle = COL[2]; g.beginPath(); g.arc(28, y, 3, 0, 7); g.fill(); g.fillStyle = '#f2f2f2'; g.fillText(t, 36, y + .5); } const w = view(); if (!w) return; const { eye: E, r, u, f, F } = w, W = app.W, H = app.H;
    for (const [x, y, z, c, k] of S3) { const X = x - E[0], Y = y - E[1], Z = z - E[2], d = X * f[0] + Y * f[1] + Z * f[2]; if (d < .3 || d > 7) continue; const a = W / 2 + F * (X * r[0] + Y * r[1] + Z * r[2]) / d, b = H / 2 - F * (X * u[0] + Y * u[1] + Z * u[2]) / d; if (a < 0 || b < 0 || a > W || b > H) continue; g.fillStyle = COL[c]; g.beginPath(); g.arc(a, b, (c ? 1.8 + 2 * k : 1.3) * Math.min(1.6, 2.2 / d + .5), 0, 7); g.fill(); }
  }
  // ---- the page ----
  const cm = v => `${Math.round(v * 100)} cm`;
  function sums() { const a = []; let hi = 0, lo = 0, n = 0; G.each((x, y, d) => { if (n++ % 3) return; a.push(Math.abs(d)); if (d > hi) hi = d; if (d < lo) lo = d; }); a.sort((x, y) => x - y); return a.length ? { mid: a[a.length >> 1], hi, lo } : null; }
  function open() {
    const s = sums(), why = !here() ? 'There is no detailed lidar here yet, so there is nothing to correct.' : !app.camOn || !app.motion ? 'Turn on the camera and the motion sensor first.' : st.err >= 9 ? st.msg : 'Walk a few steps with the camera on the ground 1 to 3 m ahead. It starts by itself.';
    app.sheetUp('topofit', { t: 'Ground seen by the camera', body: s ? `${app.fact('Ground measured', `${st.area.toFixed(0)} m², usual correction ${cm(s.mid)}`)}${app.fact('Place on the map', st.p ? (st.p.sure ? `Fitted to the land, to about ${st.p.sd.toFixed(1)} m` : `By GPS only, to about ${Math.round(st.p.sd)} m. Uneven ground helps.`) : 'Walk on to find it')}${app.fact('Against the lidar map', `Up to ${cm(s.hi)} higher and ${cm(-s.lo)} lower`)}` : `<p class="note">${why}</p>`,
      info: `<p>While you walk, the camera follows small marks on the ground and works out the shape of the land. The motion sensor gives the size, so your phone's height is learned, not typed.${st.up ? ` It is ${st.up.m.toFixed(2)} m, give or take ${cm(st.up.sd * 2)}.` : ''}</p><p>That shape is laid on the lidar map and replaces it where the camera has looked. Orange dots are higher than the map, and blue dots are lower. Plants count as ground: the camera sees their tops, so in tall grass the ground reads too high.</p><p>Test on three made-up walks over the real lidar: in your view, the usual error was 1 to 2 cm, against 3 to 5 cm for the lidar alone. As a point on the map it is no better than the lidar, because the place is known to about half a metre on uneven ground, and only as well as GPS on even ground. Not yet checked with a tape on real ground.</p>`,
      bar: [[dots ? 'Hide dots' : 'Show dots', () => { dots = !dots; try { localStorage.fitDots = dots ? '1' : '0'; } catch { } app.closePanel(); }], ...(s ? [['Undo', () => { wipe(); S3 = []; begin(); app.closePanel(); app.say('The map is back to the lidar.', 4000); }]] : [])] });
  }
  app.fit = fit; Object.defineProperty(st, "dots", { get: () => S3 }); return { open, draw, fit, st };
}

const own = typeof document === 'undefined' ? null : document.currentScript.src;
if (own) (self.soilMods = self.soilMods || {}).topofit = app => page(app, own); else serve(self);
})();
