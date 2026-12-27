// landform for the app, form 1, number 10
/* Landform: finds, outlines and measures the landform a student points at. Plain functions, no page elements. Local meters: x east, y north, z up.
   Cutoffs marked [source] come from published work; those marked [ours] are search settings, tuned on lidar and made-up ground. */
var landformCore = function () {
  'use strict';
  const RULE = {
    gullyDepth: .5,        // m. Smallest gully [Thwaites and others 2021, from USDA]
    rillArea: .0929,       // m2 of cross-section, one square foot. Below it is a rill [Poesen and others 2003, in Vanmaercke and others 2021]
    steepBank: 20,         // %. "Steep" starts here [Soil Survey Manual 2017, Table 2-3]
    level: 3,              // %. Nearly level [Soil Survey Manual 2017, Table 2-3]
    low: 1.4, high: 2.9,   // degrees. Hillslope position [Miller and Schaetzl 2015]
    straight: 1 / 600,     // 1/m. Linear [Dikau 1989, in MacMillan and Shary 2009]
    cell: .2,              // ground cell at most this share of the mean gully width [Castillo and others 2014]
    flat: 1,               // degrees. Geomorphon flatness [Jasiewicz and Stepinski 2013; GRASS r.geomorphon default]
    minLength: 10, reach: 32, gap: 5, tol: 2, mouth: 12, round: .35, pond: .2, basin: 1e4   // m [ours]. Basin: steep ground joined over more than 1 ha is a dissected hillside, not one basin. Mouth: longest opening of a side channel that is bridged. Round: share of its length squared that a hollow fills; a 2 by 1 ellipse fills 0.39. Reach: the widest measured gully in Shelby County is 28 to 30 m across [McNelis 2016; Li and others 2020]
  };
  const D = Math.PI / 180, clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const med = a => { const b = a.slice().sort((p, q) => p - q), n = b.length; return n ? n % 2 ? b[n >> 1] : (b[n / 2 - 1] + b[n / 2]) / 2 : NaN; };
  const pct = (a, p) => { const b = a.slice().sort((x, y) => x - y), f = p * (b.length - 1), i = f | 0; return b[i] + (f - i) * ((b[i + 1] ?? b[i]) - b[i]); };

  // ---- the ground around the student, and the way water runs over it ----
  function prepare(h, cx, cy, half, s, o) {
    half = half || 200; s = s || 1; const n = Math.round(2 * half / s) + 1, x0 = cx - half, y0 = cy - half, raw = new Float32Array(n * n), z = new Float64Array(n * n);
    if (h instanceof Float32Array) { raw.set(h); h = null; } else for (let j = 0, k = 0; j < n; j++) for (let i = 0; i < n; i++, k++) raw[k] = h(x0 + i * s, y0 + j * s);
    for (let j = 0, k = 0; j < n; j++) for (let i = 0; i < n; i++, k++) { let a = 0, w = 0; for (let q = -1; q <= 1; q++) for (let p = -1; p <= 1; p++) { const u = i + p, v = j + q; if (u < 0 || v < 0 || u >= n || v >= n) continue; const g = (2 - Math.abs(p)) * (2 - Math.abs(q)); a += g * raw[v * n + u]; w += g; } z[k] = a / w; }
    // Water routes found from the edge inward, lowest ground first, so a route through a dammed creek stays on the creek floor (the way GRASS r.watershed works). The order it finds gives the flow count in one pass back.
    const N = n * n, dir = new Int32Array(N).fill(-1), done = new Uint8Array(N), ord = new Int32Array(N), heap = new Int32Array(N + 1); let hn = 0, on = 0;
    const push = k => { let i = ++hn; const v = z[k]; while (i > 1) { const p = i >> 1; if (z[heap[p]] <= v) break; heap[i] = heap[p]; i = p; } heap[i] = k; };
    const pop = () => { const top = heap[1], k = heap[hn--], v = z[k]; let i = 1; for (;;) { let c = 2 * i; if (c > hn) break; if (c < hn && z[heap[c + 1]] < z[heap[c]]) c++; if (z[heap[c]] >= v) break; heap[i] = heap[c]; i = c; } heap[i] = k; return top; };
    for (let i = 0; i < n; i++) for (const k of [i, (n - 1) * n + i, i * n, i * n + n - 1]) if (!done[k]) { done[k] = 1; push(k); }
    const DX = [1, 1, 0, -1, -1, -1, 0, 1], DY = [0, 1, 1, 1, 0, -1, -1, -1];
    while (hn) { const c = pop(), ci = c % n, cj = (c - ci) / n; ord[on++] = c; for (let e = 0; e < 8; e++) { const i = ci + DX[e], j = cj + DY[e]; if (i < 0 || j < 0 || i >= n || j >= n) continue; const k = j * n + i; if (done[k]) continue; done[k] = 1; dir[k] = c; push(k); } }
    const acc = new Float32Array(N).fill(1); for (let i = N - 1; i >= 0; i--) { const k = ord[i]; if (dir[k] >= 0) acc[dir[k]] += acc[k]; }
    const rule = Object.assign({ depth: RULE.gullyDepth, minLength: RULE.minLength, gap: RULE.gap, reach: Math.min(RULE.reach, half * .8), need: Math.min(100, half * half / 25) }, o); return { rule, x: cx, y: cy, half, s, n, x0, y0, z, raw, dir, acc, h };
  }
  const at = (G, x, y) => { const i = Math.round((x - G.x0) / G.s), j = Math.round((y - G.y0) / G.s); return i < 1 || j < 1 || i >= G.n - 1 || j >= G.n - 1 ? -1 : j * G.n + i; };
  const pos = (G, k) => { const i = k % G.n; return [G.x0 + i * G.s, G.y0 + (k - i) / G.n * G.s]; };
  const height = (G, x, y, rough) => { const u = clamp((x - G.x0) / G.s, 0, G.n - 1.001), v = clamp((y - G.y0) / G.s, 0, G.n - 1.001), i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * G.n + i, z = rough ? G.raw : G.z; return (z[k] * (1 - a) + z[k + 1] * a) * (1 - b) + (z[k + G.n] * (1 - a) + z[k + G.n + 1] * a) * b; };
  const upstream = (G, k) => { let b = 0, q = -1; for (const e of [1, -1, G.n, -G.n, G.n + 1, G.n - 1, 1 - G.n, -1 - G.n]) if (G.dir[k + e] === k && G.acc[k + e] > b) { b = G.acc[k + e]; q = k + e; } return q; };

  // ---- one cut across a channel ----
  // Edge of a bank: the place that stands highest above the straight line from the floor to the land beyond. The land looked at shrinks to twice the bank's width, so a gully inside a broad valley is measured, not the valley.
  function bank(T, Z, o) {
    let r = 0; for (let it = 0; it < 12; it++) { const g = (Z[o] - Z[0]) / T[o]; let b = -1; r = o; for (let i = 1; i <= o; i++) { const q = Z[i] - Z[0] - g * T[i]; if (q > b + 1e-9) { b = q; r = i; } } let m = o; while (m > r + 1 && T[m] > 2 * T[r] + 4 * T[1]) m--; if (m === o) break; o = m; }
    const up = (Z[r] - Z[0]) / T[r], land = o > r ? (Z[o] - Z[r]) / (T[o] - T[r]) : 0; return { r, up, land, ok: up > 0 && land < up / 2 };
  }
  function section(h, x, y, ux, uy, ds, reach) {
    const vx = -uy, vy = ux, m = Math.round(reach / ds), Z = new Float64Array(2 * m + 1); for (let i = -m; i <= m; i++) Z[i + m] = h(x + vx * i * ds, y + vy * i * ds);
    let f = m; const w = Math.max(1, Math.round(Math.min(2, reach / 8) / ds)); for (let i = m - w; i <= m + w; i++) if (Z[i] < Z[f]) f = i;
    const side = q => { const T = [0], H = [Z[f]]; let top = Z[f], o = 0; for (let i = 1; ; i++) { const k = f + q * i; if (k < 0 || k > 2 * m) break; T.push(i * ds); H.push(Z[k]); if (Z[k] > top) { top = Z[k]; o = i; } else if (top - Z[k] > .3 * Math.max(top - Z[f], .3)) break; } if (o < 2) return null; const b = bank(T, H, Math.max(o, Math.min(H.length - 1, o + 1))); return b.ok ? { ...b, k: f + q * b.r } : null; };
    const L = side(-1), R = side(1); if (!L || !R) return null; return shape(Z, m, ds, x, y, vx, vy, f, L.k, R.k);
  }
  // Where a side channel comes in, one bank is missing for a few meters. The other bank still stands there.
  function oneBank(G, h, x, y, ux, uy, reach) {
    const vx = -uy, vy = ux, z0 = h(x, y); for (const sg of [1, -1]) { let rise = 0, steep = 0; for (let q = 1; q <= reach; q++) { const z = h(x + sg * vx * q, y + sg * vy * q), a = h(x + sg * vx * (q - 1), y + sg * vy * (q - 1)); steep = Math.max(steep, 100 * (z - a)); rise = Math.max(rise, z - z0); } if (rise >= RULE.gullyDepth && steep >= RULE.steepBank) return true; } return false;
  }
  function shape(Z, m, ds, x, y, vx, vy, f, l, r) {
    const a = Z[l], g = (Z[r] - a) / (r - l); let area = 0, deep = 0, low = f; for (let i = l; i <= r; i++) { const d = a + g * (i - l) - Z[i]; if (d > deep) { deep = d; low = i; } area += Math.max(0, d) * ds; }
    const P = i => [x + vx * (i - m) * ds, y + vy * (i - m) * ds, Z[i]], q = Math.max(1, Math.round(Math.min(1, 4 * ds) / ds)), steep = (p, e, sg) => { let b = 0; for (let i = p; sg * (e - i) > 0; i += sg) { const o = sg > 0 ? Math.min(e, i + q) : Math.max(e, i - q); b = Math.max(b, (Z[o] - Z[i]) / (q * ds)); } return 100 * b; };      // steepest meter of each bank, or steepest 20 cm on ground the camera measured
    return { x, y, Z, m, ds, vx, vy, f, l, r, L: P(l), R: P(r), F: P(low), w: (r - l) * ds, d: deep, a: area, bl: steep(f, l, -1), br: steep(f, r, 1) };
  }

  // ---- every gully, ditch and creek around the student ----
  // Follows the flow lines. The branch with more land draining into it keeps its line through a junction; the smaller one ends there.
  const NB = G => [1, -1, G.n, -G.n, G.n + 1, G.n - 1, 1 - G.n, -1 - G.n];
  const smooth = (P, t) => { for (; t > 0; t--) P = P.map((q, i) => i && i < P.length - 1 ? [(P[i - 1][0] + 2 * q[0] + P[i + 1][0]) / 4, (P[i - 1][1] + 2 * q[1] + P[i + 1][1]) / 4] : q); return P; };
  function rawChannels(G) {
    if (G.chan0) return G.chan0; const n = G.n, need = G.rule.need / (G.s * G.s), out = [], h = (x, y) => height(G, x, y, 1), inn = k => { const i = k % n, j = (k - i) / n; return i > 2 && j > 2 && i < n - 3 && j < n - 3; }, heads = [];
    for (let k = 0; k < n * n; k++) if (G.acc[k] >= need && inn(k) && (G.dir[k] < 0 || !inn(G.dir[k]) || upstream(G, G.dir[k]) !== k)) heads.push(k);      // the lower end of each branch
    for (const end of heads) {
      const ks = []; for (let k = end; k >= 0 && inn(k) && G.acc[k] >= Math.min(need, G.rule.need / 5 / (G.s * G.s)); k = upstream(G, k)) ks.push(k); if (ks.length * G.s < G.rule.minLength) continue; ks.reverse();
      const P = smooth(ks.map(k => pos(G, k)), 6), m = P.length, S = new Array(m).fill(null), q = Math.max(2, Math.round(Math.min(5, G.rule.minLength / 2) / G.s));
      for (let i = 0; i < m; i++) { const a = P[Math.max(0, i - q)], b = P[Math.min(m - 1, i + q)], d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, s = section(h, P[i][0], P[i][1], (b[0] - a[0]) / d, (b[1] - a[1]) / d, .5 * Math.min(1, G.s), G.rule.reach); if (s && (!G.rule.seen || [s.L, s.R, s.F].every(q => G.rule.seen(q[0], q[1]))) && s.d >= G.rule.depth && Math.min(s.bl, s.br) >= RULE.steepBank) S[i] = s; }
      const bridged = (b, i) => { let mouth = false; for (let e = b; e <= i; e++) if (e && G.acc[ks[e]] - G.acc[ks[e - 1]] >= need) mouth = true; if (!mouth) return false; for (let e = b + 1; e < i; e++) { const u = P[Math.max(0, e - q)], v = P[Math.min(m - 1, e + q)], d = Math.hypot(v[0] - u[0], v[1] - u[1]) || 1; if (!oneBank(G, h, P[e][0], P[e][1], (v[0] - u[0]) / d, (v[1] - u[1]) / d, Math.max(6, S[b].w))) return false; } return true; };
      const gap = Math.round(G.rule.gap / G.s); let a = -1, b = -1; const close = () => { if (a >= 0) { const R = build(S.slice(a, b + 1).filter(Boolean)); if (R && R.len >= Math.max(G.rule.minLength, R.w)) { R.joins = b >= m - 1 - gap && G.dir[end] >= 0 && inn(G.dir[end]); R.edge = !inn(ks[a]) || (b >= m - 1 - gap && !R.joins); R.catch = G.acc[ks[b]] * G.s * G.s; R.headCatch = G.acc[ks[a]] * G.s * G.s; R.id = 'g' + ks[(a + b) >> 1]; out.push(R); } } a = b = -1; };
      for (let i = 0; i < m; i++) if (S[i]) { if (a >= 0 && i - b > gap && !(G.s === 1 && i - b <= RULE.mouth && bridged(b, i))) close(); if (a < 0) a = i; b = i; } close();
    }
    return G.chan0 = out;
  }
  // A channel is longer than it is wide: a notch in a bank or an open low place is not one [ours].
  // Steady edges: each is the middle value of eleven neighbours, and the size is worked out again from those.
  function build(Q) {
    if (Q.length < 3) return null; const T = Q.map((s, i) => { const w = Q.slice(Math.max(0, i - 5), i + 6), l = clamp(Math.round(s.m + med(w.map(q => q.l - q.m))), 0, s.f - 1), r = clamp(Math.round(s.m + med(w.map(q => q.r - q.m))), s.f + 1, 2 * s.m); return shape(s.Z, s.m, s.ds, s.x, s.y, s.vx, s.vy, s.f, l, r); });
    let len = 0; const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y), step = T.map((s, i) => { const e = i ? dist(s, T[i - 1]) : 0, f = i < T.length - 1 ? dist(s, T[i + 1]) : 0; len += f; return (e + f) / 2; });
    return { T, step, len, w: med(T.map(s => s.w)), d: med(T.map(s => s.d)), vol: T.reduce((v, s, i) => v + s.a * step[i], 0) };
  }
  const within = (T, x, y) => { let b = 1e9, s = null; for (const q of T) { const d = Math.hypot(q.x - x, q.y - y); if (d < b) { b = d; s = q; } } const v = (x - s.x) * s.vx + (y - s.y) * s.vy, l = (s.l - s.m) * s.ds, r = (s.r - s.m) * s.ds, u = Math.abs((x - s.x) * s.vy - (y - s.y) * s.vx); return Math.max(l - v, v - r, u - 2); };
  function channel(G, x, y, tol, list) { tol = tol ?? RULE.tol; let b = null, bd = 1e9; for (const R of list || channels(G)) { const d = within(R.T, x, y); if (d <= tol && (d < bd - 1 || (b && Math.abs(d - bd) <= 1 && R.len > b.len))) { b = R; bd = d; } } return b; }

  // ---- ground cut out over a wide area: a gullied basin, pit or pond bank ----
  // Steep cells are joined and their holes filled. A lid is laid over the edge heights (inverse distance, as Castillo and others 2014 measured gully volume). Ground cut below that lid is a basin; a plain steep hillside has none.
  function basins(G) {
    if (G.basin) return G.basin; const n = G.n, N = n * n, R = Math.max(1, Math.round(3 / G.s)), A = new Uint8Array(N); for (let j = 1; j < n - 1; j++) for (let i = 1; i < n - 1; i++) { const k = j * n + i; if (100 * Math.hypot(G.z[k + 1] - G.z[k - 1], G.z[k + n] - G.z[k - n]) / (2 * G.s) >= RULE.steepBank) A[k] = 1; }
    const spread = (B, v, R) => { const run = (S, d, m) => { const o = S.slice(); for (let r = 0; r < n; r++) { let last = -1e9; for (let c = 0; c < n; c++) { const k = m ? r * n + c : c * n + r; if (S[k] === v) last = c; if (c - last <= R) o[k] = v; } last = 1e9; for (let c = n - 1; c >= 0; c--) { const k = m ? r * n + c : c * n + r; if (S[k] === v) last = c; if (last - c <= R) o[k] = v; } } return o; }; return run(run(B, 0, 1), 0, 0); };
    let B = spread(spread(A, 1, R), 0, R); const out = new Uint8Array(N), Q = []; for (let i = 0; i < n; i++) for (const k of [i, (n - 1) * n + i, i * n, i * n + n - 1]) if (!B[k] && !out[k]) { out[k] = 1; Q.push(k); } for (let q = 0; q < Q.length; q++) { const k = Q[q], i = k % n, j = (k - i) / n; for (const [e, ok] of [[1, i < n - 1], [-1, i > 0], [n, j < n - 1], [-n, j > 0]]) if (ok && !B[k + e] && !out[k + e]) { out[k + e] = 1; Q.push(k + e); } } for (let k = 0; k < N; k++) if (!out[k]) B[k] = 1;
    B = spread(spread(B, 0, 2 * R), 1, 2 * R).map((v, k) => v && B[k] ? 1 : 0);      // drops arms narrower than about 12 m: those are single gullies
    const lab = new Int32Array(N), list = [null]; for (let s = 0; s < N; s++) if (B[s] && !lab[s]) { const id = list.length, C = [s], rim = []; lab[s] = id; let edge = false; for (let q = 0; q < C.length; q++) { const k = C[q], i = k % n, j = (k - i) / n; if (i < 2 || j < 2 || i > n - 3 || j > n - 3) { edge = true; continue; } let r = 0; for (const e of [1, -1, n, -n]) { if (!B[k + e]) r = 1; else if (!lab[k + e]) { lab[k + e] = id; C.push(k + e); } } if (r) rim.push(k); } list.push({ C, rim, edge }); }
    const ch = rawChannels(G), share = id => { let b = 0; for (const R of ch) { const S = new Set(); for (const s of R.T) for (let i = s.l; i <= s.r; i++) { const k = at(G, s.x + s.vx * (i - s.m) * s.ds, s.y + s.vy * (i - s.m) * s.ds); if (k >= 0 && lab[k] === id) S.add(k); } b = Math.max(b, S.size); } return b; };
    const res = list.map((L, id) => { if (!L || L.C.length * G.s * G.s < 400 || L.rim.length < 20) return null; const st = Math.max(1, Math.floor(L.rim.length / 160)), P = L.rim.filter((_, i) => i % st === 0).map(k => [...pos(G, k), G.z[k]]), skip = Math.max(1, Math.floor(L.C.length / 1500)); let v = 0, m = 0, top = 0, cut = 0;
      for (let q = 0; q < L.C.length; q += skip) { const [x, y] = pos(G, L.C[q]); let a = 0, w = 0; for (const p of P) { const e = 1 / (((p[0] - x) ** 2 + (p[1] - y) ** 2) + .25) ; a += e * p[2]; w += e; } const d = a / w - G.z[L.C[q]]; v += d; m++; if (d > .5 * RULE.gullyDepth) cut++; if (d > top) top = d; }
      const area = L.C.length * G.s * G.s; if (v / m < RULE.gullyDepth || area > RULE.basin || share(id) > .4 * L.C.length) return null; return { id, C: L.C, area, vol: v / m * area, mean: v / m, d: top, cut: cut / m, edge: L.edge }; });
    for (let k = 0; k < N; k++) if (lab[k] && !res[lab[k]]) lab[k] = 0; return G.basin = { lab, list: res };
  }
  // ---- closed ground: water cannot run out until it fills to the lowest place on the rim ----
  // Follows the way out from the lowest cell. The highest place on that way is where it would spill, and all joined ground below that height is the hollow.
  const isFlat = (G, k) => { const z = G.raw, n = G.n; return Math.abs(z[k + 1] - z[k]) < .003 && Math.abs(z[k - 1] - z[k]) < .003 && Math.abs(z[k + n] - z[k]) < .003 && Math.abs(z[k - n] - z[k]) < .003; };      // water is made level in lidar ground
  // Level water that is not a river: at least 100 m2 and not much longer than wide.
  function wet(G, k0) {
    if (!isFlat(G, k0)) return null; G.wets = G.wets || new Map(); if (G.wets.has(k0)) return G.wets.get(k0); const n = G.n, S = new Set([k0]), C = [k0], P = { S, C, z: G.z[k0], ok: false }; let edge = false; for (let q = 0; q < C.length; q++) for (const e of [1, -1, n, -n]) { const k = C[q] + e, i = k % n, j = (k - i) / n; if (i < 2 || j < 2 || i > n - 3 || j > n - 3) { edge = true; continue; } if (!S.has(k) && isFlat(G, k)) { S.add(k); C.push(k); } }
    const area = C.length * G.s * G.s; if (!edge && area >= 100) { let long = 0; for (let a = 0; a < 18; a++) { const u = Math.sin(a * 10 * D), v = Math.cos(a * 10 * D); let lo = 1e9, hi = -1e9; for (const k of C) { const p = pos(G, k), t = p[0] * u + p[1] * v; if (t < lo) lo = t; if (t > hi) hi = t; } long = Math.max(long, hi - lo + G.s); } P.ok = area >= RULE.pond * long * long; } for (const k of C) G.wets.set(k, P); return P;
  }
  function pool(G, k0) {
    G.pools = G.pools || new Map(); if (G.pools.has(k0)) return G.pools.get(k0); const n = G.n, z = G.z; let top = z[k0]; for (let q = k0; q >= 0; q = G.dir[q]) top = Math.max(top, z[q]); top -= .13; const wt = wet(G, k0), pond = !!wt && wt.ok; if (pond) top = Math.max(top, wt.z + .05); if (top - z[k0] < 1e-6) return null;      // 1.96 times the lidar height error, so a noisy rim does not let the hollow run out over level ground
    const S = new Set([k0]), C = [k0]; let low = k0, vol = 0, flat = 0; for (let q = 0; q < C.length; q++) { const k = C[q], i = k % n, j = (k - i) / n; if (i < 2 || j < 2 || i > n - 3 || j > n - 3) return null; vol += (top - z[k]) * G.s * G.s; if (z[k] < z[low]) low = k; if (isFlat(G, k)) flat++; for (const e of [1, -1, n, -n]) if (!S.has(k + e) && z[k + e] < top - 1e-6) { S.add(k + e); C.push(k + e); } }
    let long = 0, wide = 1e9; for (let a = 0; a < 36; a++) { const u = Math.sin(a * 5 * D), v = Math.cos(a * 5 * D); let lo = 1e9, hi = -1e9; for (const k of C) { const p = pos(G, k), t = p[0] * u + p[1] * v; if (t < lo) lo = t; if (t > hi) hi = t; } long = Math.max(long, hi - lo + G.s); wide = Math.min(wide, hi - lo + G.s); }
    const area = C.length * G.s * G.s, d = top - z[low], P = { C, S, area, vol, d, long, wide, low, water: pond || (flat * G.s * G.s >= 100 && flat > .4 * C.length) }; P.ok = pond || d >= RULE.gullyDepth && 100 * d / Math.sqrt(area / Math.PI) >= RULE.level && (P.water || area >= RULE.round * long * long); for (const k of C) G.pools.set(k, P); return P;
  }
  const foot = (G, k) => { for (let t = 0; t < 60; t++) { let b = k; for (const e of NB(G)) { const c = k + e; if (c >= 0 && c < G.z.length && G.z[c] < G.z[b] - 1e-6) b = c; } if (b === k) break; k = b; } return k; };      // straight down to the lowest place nearby
  // A cut that is only the floor of such a hollow. A creek held back by a road stays a creek: its closed part is long and narrow.
  const shutIn = (G, R) => { let b = null; for (const s of R.T) { const k = at(G, s.F[0], s.F[1]); if (k >= 0 && (b == null || G.z[k] < G.z[b])) b = k; } const P = b == null ? null : pool(G, b); return !!P && P.ok && R.T.filter(s => P.S.has(at(G, s.F[0], s.F[1]))).length > .6 * R.T.length; };
  // Single gullies, also those inside a gullied basin: the student gets the gully when the circle is on it, and the basin beside it.
  // A long level floor is standing water or a dug canal, not a gully: on 7 of 10 cross-sections at least half the width lies within .1 m of the bottom, and those bottoms lie within .13 m of each other (1.96 times the lidar height error) over 100 m2 or more [shares ours, tested on 1,138 channels].
  function still(R) { const m = med(R.T.map(s => s.F[2])); let n = 0, a = 0; for (const s of R.T) { let c = 0; for (let i = s.l; i <= s.r; i++) if (s.Z[i] - s.Z[s.f] < .1) c++; if (c * s.ds >= .5 * s.w && Math.abs(s.F[2] - m) < .13) { n++; a += c * s.ds; } } return n >= .7 * R.T.length && a / R.T.length * R.len >= 100; }
  function channels(G) { if (G.chan) return G.chan; G.canals = []; const keep = []; for (const R of rawChannels(G).slice().sort((a, b) => b.len - a.len)) { if (shutIn(G, R)) continue; if (G.s === 1 && still(R)) { G.canals.push(R); continue; } if (keep.some(K => near(K, R) && R.T.filter(s => within(K.T, s.x, s.y) < 0).length > .6 * R.T.length)) continue; keep.push(R); } return G.chan = keep; }      // on a wide flat floor water lines run side by side: only the longest is kept
  const box = R => R.box = R.box || R.T.reduce((b, s) => [Math.min(b[0], s.x - s.w), Math.min(b[1], s.y - s.w), Math.max(b[2], s.x + s.w), Math.max(b[3], s.y + s.w)], [1e9, 1e9, -1e9, -1e9]), near = (a, b) => { const p = box(a), q = box(b); return p[0] < q[2] && q[0] < p[2] && p[1] < q[3] && q[1] < p[3]; };

  // ---- slope and curvature from a best-fit curved surface in a square window (Evans 1980; Wood 1996) ----
  function surface(h, x, y, half, m) {
    const s = half / m; let z = 0, zx = 0, zy = 0, zxx = 0, zyy = 0, zxy = 0, q2 = 0, q4 = 0; const n = 2 * m + 1, M = m * (m + 1) / 3; for (let i = -m; i <= m; i++) { q2 += i * i; q4 += (i * i - M) ** 2; }
    for (let j = -m; j <= m; j++) for (let i = -m; i <= m; i++) { const v = h(x + i * s, y + j * s); z += v; zx += v * i; zy += v * j; zxx += v * (i * i - M); zyy += v * (j * j - M); zxy += v * i * j; }
    zx /= n * q2 * s; zy /= n * q2 * s; const xx = 2 * zxx / (n * q4 * s * s), yy = 2 * zyy / (n * q4 * s * s), xy = zxy / (q2 * q2 * s * s), g = zx * zx + zy * zy, up = 1 + g;
    return { x: zx, y: zy, pct: 100 * Math.sqrt(g), deg: Math.atan(Math.sqrt(g)) / D, down: g ? (xx * zx * zx + 2 * xy * zx * zy + yy * zy * zy) / (g * up ** 1.5) : 0, across: g ? (xx * zy * zy - 2 * xy * zx * zy + yy * zx * zx) / (g * Math.sqrt(up)) : 0 };
  }
  // Where a spot lies on the hill: the published rules of Miller and Schaetzl (2015), at their window sizes (slope 9 m, curvature 63 m, relative height 135 m).
  function position(h, x, y) {
    const a = surface(h, x, y, 4.5, 3); if (a.deg > RULE.high) return 'Backslope'; if (a.deg >= RULE.low) return surface(h, x, y, 31.5, 7).down < 0 ? 'Shoulder' : 'Footslope';
    let lo = 1e9, hi = -1e9; for (let v = -130; v <= 130; v += 10) for (let u = -130; u <= 130; u += 10) if (u * u + v * v <= 135 * 135) { const z = h(x + u, y + v); if (z < lo) lo = z; if (z > hi) hi = z; } return 2 * h(x, y) - lo - hi > 0 ? 'Summit' : 'Toeslope';
  }
  // Level ground is a summit or toeslope only beside a hillslope: somewhere within 63 m, the land falls away from it or rises from it by more than 1.4 degrees over at least 10 m [distances ours].
  function beside(h, x, y, p) {
    const sg = p === 'Summit' ? -1 : 1; for (let a = 0; a < 16; a++) { const u = Math.sin(a * 22.5 * D), v = Math.cos(a * 22.5 * D); let run = 0; for (let q = 5; q <= 63; q += 5) { const g = sg * (h(x + u * q, y + v * q) - h(x + u * (q - 5), y + v * (q - 5))) / 5; run = g > Math.tan(RULE.low * D) ? run + 1 : 0; if (run >= 2 && sg * (h(x + u * q, y + v * q) - h(x, y)) > .5) return p; } } return 'Nearly level ground';
  }
  const SHAPE = v => v < -RULE.straight ? 'Convex' : v > RULE.straight ? 'Concave' : 'Linear';

  // ---- a hillslope, from its crest to its foot, along the way water would run through the spot ----
  function hillslope(G, x, y) {
    const h = G.h, st = 2, lim = G.half - 6, go = sg => { const P = []; let X = x, Y = y, last = null, soft = 0, why = 'edge'; for (let i = 0; i < 400; i++) { if (Math.max(Math.abs(X - G.x), Math.abs(Y - G.y)) > lim) break; const a = surface(h, X, Y, 4.5, 3), g = Math.hypot(a.x, a.y) || 1e-9, d = [sg * a.x / g, sg * a.y / g]; if (last && d[0] * last[0] + d[1] * last[1] < 0) { why = sg > 0 ? 'crest' : 'foot'; break; } soft = a.deg < RULE.low ? soft + st : 0; if (i) P.push([X, Y]); if (soft >= 10) { P.length = Math.max(0, P.length - 5); why = sg > 0 ? 'crest' : 'foot'; break; } if (sg < 0 && i) { const c = channel(G, X, Y, 0); if (c) { why = 'gully'; break; } } last = last ? [last[0] + d[0], last[1] + d[1]] : d; const k = Math.hypot(...last) || 1; last = [last[0] / k, last[1] / k]; X += last[0] * st; Y += last[1] * st; } return { P, why }; };
    const up = go(1), dn = go(-1), P = smooth(up.P.reverse().concat([[x, y]], dn.P), 3).map(q => [q[0], q[1], h(q[0], q[1])]); if (P.length < 4) return null; const s = [0]; for (let i = 1; i < P.length; i++) s.push(s[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
    const L = s[s.length - 1], a = P[0], b = P[P.length - 1], drop = a[2] - b[2], parts = []; let steep = 0; for (let i = 0; i < P.length; i++) { const p = i % 2 && i < P.length - 1 && parts.length ? null : position(h, P[i][0], P[i][1]); if (p) { const o = parts[parts.length - 1]; if (!o || o.name !== p) parts.push({ name: p, a: i, b: i }); else o.b = i; } const g = surface(h, P[i][0], P[i][1], 4.5, 3).pct; if (g > steep) steep = g; }
    for (let go = true; go && parts.length > 1;) { go = false; let k = -1, b = 10; parts.forEach((p, i) => { const e = s[i < parts.length - 1 ? parts[i + 1].a : P.length - 1] - s[p.a]; if (e < b) { b = e; k = i; } }); if (k >= 0) { go = true; const q = parts.splice(k, 1)[0]; if (!k) parts[0].a = q.a; else if (parts[k] && parts[k].name === parts[k - 1].name) parts.splice(k, 1); } }      // parts shorter than 10 m join their neighbour [ours]
    // From crest to foot the parts of a plain slope come in one order. The order that changes the least of its length is used if that is a fifth or less [ours]. A slope with steps keeps its parts as measured, and a level piece in its middle is a tread [NRCS soil survey glossary], not a summit.
    const ORD = ['Summit', 'Shoulder', 'Backslope', 'Footslope', 'Toeslope'], long = (p, i) => s[i < parts.length - 1 ? parts[i + 1].a : P.length - 1] - s[p.a]; let cost = [0, 0, 0, 0, 0], path = [[], [], [], [], []]; parts.forEach((p, i) => { const c = [], w = []; let b = 0; for (let o = 0; o < 5; o++) { if (cost[o] < cost[b]) b = o; c.push(cost[b] + (ORD[o] === p.name ? 0 : long(p, i))); w.push(path[b].concat(o)); } cost = c; path = w; }); const bo = cost.indexOf(Math.min(...cost)), steps = cost[bo] > .2 * L;
    if (steps) parts.forEach((p, i) => { if (i && i < parts.length - 1 && (p.name === 'Summit' || p.name === 'Toeslope')) p.name = 'Tread'; }); else parts.forEach((p, i) => { p.name = ORD[path[bo][i]]; }); for (let i = parts.length - 1; i > 0; i--) if (parts[i].name === parts[i - 1].name) parts.splice(i, 1); const mine = parts.filter(p => p.a <= up.P.length).pop() || parts[0];
    for (let i = 1; i < parts.length; i++) parts[i - 1].b = parts[i].a; parts[parts.length - 1].b = P.length - 1; const c = surface(h, x, y, 31.5, 10);
    return { P, s, len: Math.hypot(L, drop), run: L, drop, pct: 100 * drop / L, steep, parts, steps, mine: mine.name, faces: ((Math.atan2(b[0] - a[0], b[1] - a[1]) / D) + 360) % 360, down: SHAPE(c.down), across: { Convex: 'spreads water', Linear: 'linear', Concave: 'gathers water' }[SHAPE(c.across)], top: up.why, foot: dn.why, slopeHere: surface(h, x, y, 4.5, 3).pct };
  }

  // ---- closed hollows and mounds: ground ringed by higher ground, or the reverse ----
  // The level of the lowest way out is found by flooding the square inward. Kept when deeper than the height error allows (1.96 x) and steeper than nearly level ground.
  function ring(G, x, y, err, sign) {
    const s = Math.min(1, G.s), m = Math.round(Math.min(30, G.half * .8) / s), n = 2 * m + 1, Z = new Float64Array(n * n), F = new Float64Array(n * n).fill(1e9), done = new Uint8Array(n * n); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) Z[j * n + i] = sign * height(G, x + (i - m) * s, y + (j - m) * s);
    const E = []; for (let i = 0; i < n; i++) for (const k of [i, (n - 1) * n + i, i * n, i * n + n - 1]) F[k] = Z[k]; let go = true, t = 0; while (go && t++ < 60) { go = false; for (let p = 0; p < 2; p++) for (let q = 0; q < n * n; q++) { const k = p ? n * n - 1 - q : q, i = k % n, j = (k - i) / n; if (!i || !j || i === n - 1 || j === n - 1) continue; const v = Math.max(Z[k], Math.min(F[k - 1], F[k + 1], F[k - n], F[k + n])); if (v < F[k] - 1e-9) { F[k] = v; go = true; } } }
    const c = m * n + m; if (F[c] - Z[c] < 1e-6) return null; const C = [c]; done[c] = 1; let deep = 0, low = c, vol = 0; for (let q = 0; q < C.length; q++) { const k = C[q], d = F[k] - Z[k]; vol += d * s * s; if (d > deep) { deep = d; low = k; } for (const e of [1, -1, n, -n]) if (!done[k + e] && F[k + e] - Z[k + e] > 1e-6 && Math.abs(F[k + e] - F[c]) < 1e-6) { done[k + e] = 1; C.push(k + e); } }
    const area = C.length * s * s, r = Math.sqrt(area / Math.PI); if (deep < Math.max(1.96 * err, .1) || 100 * deep / r < RULE.level || r < 2 * s) return null; const inC = new Set(C), xy = k => { const i = k % n; return [x + (i - m) * s, y + ((k - i) / n - m) * s]; }, o = xy(low);
    // The outermost closed line wanders far out over nearly level ground and stops short on a slope. So the edge is found the way a gully's is: out from the middle in 48 directions, the place that stands farthest from the straight line to the land beyond.
    const clear = [low], K = new Set(clear), cut = Math.min(1.96 * err, deep / 2); for (let q = 0; q < clear.length; q++) for (const e of [1, -1, n, -n]) { const k = clear[q] + e; if (!K.has(k) && inC.has(k) && F[k] - Z[k] > cut) { K.add(k); clear.push(k); } }
    let mx = 0, my = 0; for (const k of clear) { const p = xy(k); mx += p[0] / clear.length; my += p[1] / clear.length; } let far = 0; for (const k of clear) { const p = xy(k); far = Math.max(far, Math.hypot(p[0] - mx, p[1] - my)); } const reach = Math.min(m * s * 1.4, 2 * far + 3 * s), g = s / 2, rad = [];
    for (let a = 0; a < 48; a++) { const u = Math.sin(a / 24 * Math.PI), v = Math.cos(a / 24 * Math.PI), T = [], H = []; for (let q = 0; q <= reach; q += g) { T.push(q); H.push(sign * height(G, mx + u * q, my + v * q)); } let o = 0; for (let q = 1; q < H.length; q++) { if (H[q] > H[o]) o = q; else if (H[o] - H[q] > .3 * Math.max(H[o] - H[0], .3)) break; } rad.push(o > 1 ? T[bank(T, H, o).r] : 0); }
    const R = rad.map((_, a) => Math.max(s, med([-2, -1, 0, 1, 2].map(q => rad[(a + q + 48) % 48])))), rim = R.map((q, a) => [mx + Math.sin(a / 24 * Math.PI) * q, my + Math.cos(a / 24 * Math.PI) * q]); let w1 = 0, w2 = 1e9; for (let a = 0; a < 36; a++) { const t = rim.map(p => p[0] * Math.sin(a * 5 * D) + p[1] * Math.cos(a * 5 * D)), w = Math.max(...t) - Math.min(...t); w1 = Math.max(w1, w); w2 = Math.min(w2, w); }
    // Height above (or depth below) the sloping land around it: a plane through the ground one cell outside the edge.
    const foot = rim.map(p => { const d = Math.hypot(p[0] - mx, p[1] - my) || 1; return [p[0] + (p[0] - mx) / d * s, p[1] + (p[1] - my) / d * s]; }), zs = foot.map(p => sign * height(G, p[0], p[1])), z0 = zs.reduce((a, b) => a + b, 0) / 48, cx = foot.reduce((a, p) => a + p[0], 0) / 48, cy = foot.reduce((a, p) => a + p[1], 0) / 48; let xx = 0, xy2 = 0, yy = 0, xz = 0, yz = 0; foot.forEach((p, i) => { const a = p[0] - cx, b = p[1] - cy, c = zs[i] - z0; xx += a * a; xy2 += a * b; yy += b * b; xz += a * c; yz += b * c; }); const dt = xx * yy - xy2 * xy2 || 1, pa = (xz * yy - yz * xy2) / dt, pb = (yz * xx - xz * xy2) / dt; let above = 0, v2 = 0, ar = 0; const lim = Math.ceil(Math.max(...R) / s); for (let j = -lim; j <= lim; j++) for (let i = -lim; i <= lim; i++) { const a = i * s, b = j * s, q = Math.hypot(a, b), t = ((Math.atan2(a, b) / Math.PI * 24) + 48) % 48; if (q > R[Math.round(t) % 48]) continue; const e = z0 + pa * (mx + a - cx) + pb * (my + b - cy) - sign * height(G, mx + a, my + b, 1); above = Math.max(above, e); v2 += Math.max(0, e) * s * s; ar += s * s; }
    if (above < Math.max(1.96 * err, .1)) return null;
    return { out: rim, area: ar, d: above, vol: v2, spill: deep, long: w1, wide: w2, at: [o[0], o[1], height(G, o[0], o[1])] };
  }

  // ---- the form of the ground, from how far up and down one can see in eight directions (geomorphon; Jasiewicz and Stepinski 2013; table from GRASS r.geomorphon) ----
  const TABLE = ['flat flat flat footslope footslope valley valley valley pit', 'flat flat footslope footslope footslope valley valley valley', 'flat shoulder slope slope hollow hollow valley', 'shoulder shoulder slope slope slope hollow', 'shoulder shoulder spur slope slope', 'ridge ridge spur spur', 'ridge ridge ridge', 'ridge ridge', 'peak'].map(r => r.split(' '));
  function form(h, x, y, L) {
    L = L || 63; const z = h(x, y); let plus = 0, minus = 0; for (let a = 0; a < 8; a++) { const u = Math.sin(a * 45 * D), v = Math.cos(a * 45 * D); let hi = -90, lo = 90; for (let q = 3; q <= L; q += 3) { const e = Math.atan((h(x + u * q, y + v * q) - z) / q) / D; if (e > hi) hi = e; if (e < lo) lo = e; } const up = hi, dn = -lo; if (Math.abs(up - dn) > RULE.flat && (up > RULE.flat || dn > RULE.flat)) up > dn ? plus++ : minus++; } return TABLE[minus][plus] || 'slope';
  }

  // ---- ranges ----
  // Along the gully: the middle 80% of the cuts across it. Error: edges are placed to one ground cell; the lid height carries the height error plus the drop of the bank over a quarter of a cell.
  function sizes(G, R, errAt) {
    const E = errAt || (() => .067), w = R.T.map(s => s.w), d = R.T.map(s => s.d); let e = 0, area = 0, dn = 0, up = 0, lid = 0; R.T.forEach((s, i) => { const q = E(s.x, s.y), k = Math.hypot(1.96 * q, Math.min(Math.max(s.bl, s.br), 100) / 100 * G.s * .7); e += q; lid += k; dn += 1.96 * q * s.w * R.step[i]; up += k * s.w * R.step[i]; area += s.w * R.step[i]; }); e /= R.T.length; lid /= R.T.length;
    return { len: [Math.max(0, R.len - G.rule.gap - 2 * G.s), R.len + G.rule.gap + 2 * G.s], width: [Math.max(0, pct(w, .1) - G.s), pct(w, .9) + G.s], depth: [Math.max(0, pct(d, .1) - 1.96 * e), pct(d, .9) + Math.max(1.96 * e, lid)], vol: [Math.max(0, R.vol - dn), R.vol + up], area: [area * .9, area * 1.1], err: e, coarse: med(w) * RULE.cell < G.s };
  }

  // ---- what is the student pointing at? ----
  // Order: a gully, then a closed hollow or mound, then a gullied basin, then the hillslope or level ground around it.
  function identify(G, x, y, o) {
    o = o || {}; const tol = o.tol ?? RULE.tol, err = o.errorAt ? o.errorAt(x, y) : .067, k = at(G, x, y); if (k < 0) return null; const base = { x, y, z: height(G, x, y), err };
    const R = channel(G, x, y, tol), V = R ? null : channel(G, x, y, Math.min(tol, 1), G.canals);
    if (V) { const a = V.T.map(s => s.L), b = V.T.map(s => s.R).reverse(), wet = V.T.filter(s => { const I = s.Z.map((z, i) => i).filter(i => i >= s.l && i <= s.r && s.Z[i] - s.Z[s.f] < .1), P = I.map(i => at(G, s.x + s.vx * (i - s.m) * s.ds, s.y + s.vy * (i - s.m) * s.ds)); return P.filter(q => q >= 0 && isFlat(G, q)).length >= .5 * P.length; }).length >= .5 * V.T.length, z = sizes(G, V, o.errorAt); return { ...base, id: 'w' + V.id, kind: 'level', name: wet ? 'Water' : 'Ditch', others: ['Water', 'Ditch', 'Pond', 'Lake', 'River', 'Creek', 'Gully'], outline: ease(a).concat(ease(b)), pct: 0, pos: 'Water', water: true, still: { wet, w: V.w, d: V.d, width: z.width, depth: z.depth } }; }
    if (R) { const a = R.T.map(s => s.L), b = R.T.map(s => s.R).reverse(), rill = med(R.T.map(s => s.a)) < RULE.rillArea; return { ...base, id: R.id, kind: 'gully', name: rill ? 'Rill' : 'Gully', others: rill ? ['Rill', 'Ditch', 'Animal path'] : ['Gully', 'Gulch', 'Creek', 'Ditch', 'Road cut', 'Pond'], outline: ease(a).concat(ease(b)), line: ease(R.T.map(s => s.F)), cut: R.T, R, size: sizes(G, R, o.errorAt), open: R.edge }; }
    const W = pool(G, foot(G, k)); if (W && W.ok && W.S.has(k)) { const lab = W.lab = W.lab || new Int32Array(G.n * G.n); if (!W.out) { for (const c of W.C) lab[c] = 1; W.out = border(G, lab, 1); W.lab = null; } const o2 = pos(G, W.low); return { ...base, id: 'p' + W.low, kind: 'hollow', name: W.water ? 'Pond' : 'Depression', others: ['Depression', 'Pond', 'Dug pit', 'Tree throw pit'], outline: W.out, water: W.water, ring: { water: W.water, area: W.area, d: W.d, vol: W.vol, long: W.long, wide: W.wide, at: [o2[0], o2[1], G.raw[W.low]] } }; }
    if (!o.quick) for (const sg of [1, -1]) { const q = ring(G, x, y, err, sg); if (q) return { ...base, id: 'r' + q.at.slice(0, 2).map(Math.round), kind: sg > 0 ? 'hollow' : 'mound', name: sg > 0 ? 'Depression' : 'Mound', others: sg > 0 ? ['Depression', 'Tree throw pit', 'Pond', 'Dug pit'] : ['Mound', 'Knoll', 'Tree throw mound', 'Animal mound'], outline: q.out.map(p => [p[0], p[1], height(G, p[0], p[1])]), ring: q }; }
    const B = basins(G), id = B.lab[k]; if (id) { const b = B.list[id]; b.out = b.out || border(G, B.lab, id); if (b.shut == null) { let lo = b.C[0], q; for (const c of b.C) if (G.z[c] < G.z[lo]) lo = c; let top = G.z[lo]; for (q = lo; q >= 0 && B.lab[q] === id; q = G.dir[q]) top = Math.max(top, G.z[q]); if (q >= 0) top = Math.max(top, G.z[q]); const W = pool(G, lo); b.shut = top - G.z[lo] > b.d / 2 || (!!W && W.ok && b.C.filter(c => W.S.has(c)).length > .4 * b.C.length); b.water = !!W && W.water; }      // water cannot run out of a pond or pit, but it can out of a gullied basin
      return { ...base, id: 'b' + id, kind: 'basin', name: b.shut ? b.water ? 'Pond' : 'Depression' : 'Gullied basin', others: b.shut ? ['Depression', 'Pond', 'Dug pit', 'Borrow pit'] : ['Gullied basin', 'Gulch', 'Borrow pit', 'Pond'], outline: b.out, basin: b, open: b.edge }; }
    const f = form(G.h, x, y), s = surface(G.h, x, y, 4.5, 3); if (G.s === 1 && isFlat(G, k)) { const F = new Set([k]), Q = [k]; for (let q = 0; q < Q.length && Q.length < 101; q++) for (const e of [1, -1, G.n, -G.n]) { const c = Q[q] + e, i = c % G.n, j = (c - i) / G.n; if (i > 1 && j > 1 && i < G.n - 2 && j < G.n - 2 && !F.has(c) && isFlat(G, c)) { F.add(c); Q.push(c); } } if (Q.length > 100) return { ...base, id: 'w' + Math.round(x / 20) + ',' + Math.round(y / 20), kind: 'level', name: 'Water', others: ['Pond', 'Lake', 'River', 'Creek'], outline: [], form: f, pct: 0, pos: 'Water', water: true }; } if (s.deg < RULE.low) { const p = beside(G.h, x, y, position(G.h, x, y)); return { ...base, id: 'f' + Math.round(x / 10) + ',' + Math.round(y / 10), kind: 'level', name: p, others: ['Floodplain', 'Terrace', 'Summit', 'Toeslope'], outline: [], form: f, pct: s.pct, pos: p }; }
    const H = hillslope(G, x, y); if (!H) return { ...base, id: 'f' + Math.round(x / 10) + ',' + Math.round(y / 10), kind: 'level', name: 'Short slope', others: ['Road bank', 'Terrace edge', 'Levee side'], outline: [], form: f, pct: s.pct, pos: position(G.h, x, y) }; return { ...base, id: 'h' + Math.round(x / 6) + ',' + Math.round(y / 6), kind: 'hillslope', name: 'Hillslope', others: ['Hillslope', 'Bluff', 'Road bank', 'Levee side', 'Terrace edge'], outline: [], line: H.P, slope: H, form: f, pos: H.mine };
  }
  const ease = P => { for (let t = 0; t < 2; t++) P = P.map((q, i) => i && i < P.length - 1 ? q.map((v, k) => (P[i - 1][k] + 2 * v + P[i + 1][k]) / 4) : q); return P; };
  function border(G, lab, id, most) {      // walks once around the outside of a labelled area
    const n = G.n; let s = lab.indexOf(id), k = s, d = 0, out = []; const E = [1, n + 1, n, n - 1, -1, -n - 1, -n, 1 - n]; for (let t = 0; t < (most || 6000); t++) { out.push(k); let e = 0; for (; e < 8; e++) { const q = (d + 6 + e) % 8; if (lab[k + E[q]] === id) { d = q; k += E[q]; break; } } if (e === 8 || (k === s && t > 2)) break; }
    return ease(out.filter((_, i) => i % 2 === 0).map(q => [...pos(G, q), G.raw[q]]));
  }
  // ---- small channels, from ground the camera measured: ditches and rills that 1 m lidar misses ----
  // banks(X, Z, near): the channel in one cross-section. X: meters along the cut, rising. Z: heights. near: where its floor is expected.
  // Edge: the point that stands highest over the straight line from the floor to the outer end of the ground seen. The land past it must show and be flatter than the bank.
  // Answers {left, right, floor, w, d, A} with left, right and floor as places in X, or null when there are not two banks.
  function banks(X, Z, near, o) {
    o = o || {}; const n = X.length, wide = o.cell || (X[n - 1] - X[0]) / (n - 1), room = o.room || Math.max(.5, .3 * (X[n - 1] - X[0]) / 2); if (n < 7) return null;
    if (!o.flat) { const q = Math.max(3, Math.round(n * .15)), a = med(X.slice(0, q)), b = med(X.slice(-q)), za = med(Z.slice(0, q)), t = (med(Z.slice(-q)) - za) / (b - a); Z = Z.map((z, i) => z - za - t * (X[i] - a)); }      // the slope of the land itself is taken out, from both ends of the cut
    if (near == null) near = (X[0] + X[n - 1]) / 2;
    let f = -1; for (let k = 1; k < n - 1; k++) if (Math.abs(X[k] - near) <= room && (f < 0 || Z[k] < Z[f])) f = k; if (f < 0) return null;
    const rim = d => { const e = d > 0 ? n - 1 : 0; if (Math.abs(e - f) < 3) return -1; const ex = X[e] - X[f], ez = Z[e] - Z[f], l = Math.hypot(ex, ez); let h = -1, m = -1; for (let k = f + d; d > 0 ? k <= e : k >= e; k += d) { const q = (ex * (Z[k] - Z[f]) - ez * (X[k] - X[f])) / l * d; if (q > h) { h = q; m = k; } } if (h < .02 || Math.abs(X[e] - X[m]) < Math.max(.14, 2 * wide - .01)) return -1; const bank = (Z[m] - Z[f]) / Math.abs(X[m] - X[f]), land = (Z[e] - Z[m]) / Math.abs(X[e] - X[m]); return bank > 0 && land < bank / 2 ? m : -1; };
    let l = rim(-1), g = rim(1); const crest = [l, g]; if (l < 0 || g < 0) return null; for (let k = l; k < g; k++) if (X[k + 1] - X[k] > Math.max(.35, 2.1 * wide)) return null;
    // Soil thrown out beside a ditch is not its edge: where the land past the crest lies clearly lower, the edge is where the bank meets that land.
    const past = (m, d) => { const e = d > 0 ? n - 1 : 0, a = []; for (let k = e; d > 0 ? k > m : k < m; k -= d) { a.push(Z[k]); if (a.length > 4) break; } if (a.length < 3) return m; const y = med(a), h = Z[m] - y; if (h < Math.max(.03, .12 * (Z[m] - Z[f]))) return m; for (let k = f + d; k !== m; k += d) if (Z[k] >= y) return k; return m; }; l = past(l, -1); g = past(g, 1); if (g - l < 2) return null;
    // Both banks have a steep part, or it is only a swale.
    const reach = Math.max(.099, wide - .001), steep = (p, q) => { let m = 0; for (let k = p; k < q; k++) for (let j = k + 1; j <= q; j++) if (X[j] - X[k] >= reach) { m = Math.max(m, Math.abs(Z[j] - Z[k]) / (X[j] - X[k])); break; } return 100 * m; }; const least = o.bank ?? RULE.steepBank; if (steep(l, f) < least || steep(f, g) < least) return null;
    const w = X[g] - X[l], lid = x => Z[l] + (Z[g] - Z[l]) * (x - X[l]) / w; let d = 0, A = 0, low = f; for (let k = l; k <= g; k++) { const q = lid(X[k]) - Z[k]; if (q > d) { d = q; low = k; } if (k < g) A += (Math.max(0, q) + Math.max(0, lid(X[k + 1]) - Z[k + 1])) / 2 * (X[k + 1] - X[k]); }
    return { left: X[l], right: X[g], floor: X[low], w, d, A, l, r: g, f: low, crest, off: Z.filter((_, k) => k < crest[0] || k > crest[1]).map((z, i) => { const k = i < crest[0] ? i : i - crest[0] + crest[1] + 1; return Math.abs(z - lid(X[k])); }) };
  }
  // crossSection(high, A, B, step): the land cut along a line between two points [x, y], and the channel between them if there is one. X is in meters from A; the cut runs on past both ends by half its length, so the land beside a channel shows.
  function crossSection(high, A, B, step) {
    const L = Math.hypot(B[0] - A[0], B[1] - A[1]); if (!(L > 0)) return null; const more = L / 2, n = Math.max(8, Math.min(800, Math.ceil(2 * L / (step || .1)))), X = [], Z = []; for (let i = 0; i <= n; i++) { const x = -more + 2 * L * i / n, z = high(A[0] + (B[0] - A[0]) * x / L, A[1] + (B[1] - A[1]) * x / L); if (isFinite(z)) { X.push(x); Z.push(z); } }
    if (X.length < 7) return null; return { X, Z, len: L, drop: high(A[0], A[1]) - high(B[0], B[1]), channel: banks(X, Z, L / 2, { room: L / 2 }) };
  }
  // ditch(P, o): a small channel in the measured ground around a point. P: [[x, y, height], ...], any even spread of cells. o.at: the point. o.cell: size of the cells. o.sizes: how far around the point to look, small to large, because over a wide look the bend of the land hides a small channel.
  // The slope of the land is taken out first, so a ditch that runs straight down a slope is still seen as one. It must be followed for at least three cuts, 25 cm apart or two cells.
  // Answers the same kind of landform as identify, or null.
  function ditch(P, o) {
    const S = o.sizes || (o.cell > .15 ? [2, 3, 4.5, 6] : [.8, 1.5, 2.5, 3.75]); for (const half of S) { const r = trough(P, o, half); if (r) return r; }
    // A low with two banks, neither of them steep: a swale. At least 9 cm deep [ours], since uneven ground is full of lesser ones.
    if (o.swale) for (const half of S.slice(1)) { const r = trough(P, { ...o, no: null, bank: 0 }, half); if (r && r.R.d >= .09 && r.R.len >= Math.max(1.5, r.R.w)) return { ...r, name: 'Ditch or swale', others: ['Ditch', 'Swale', 'Gully', 'Animal path'], swale: true }; } return null;
  }      // o.no, when given, collects why each size of circle was turned down, for the log
  // Not a measurement, only a reason to look further: the ground seen so far holds one bank, or a low whose edges lie outside it. Answers the side that is still missing, or null.
  // A bank: 9 cm or more, 20% steeper than the land around it, along at least half of the ground seen, with less than 1.5 m seen past its foot. A low: most of the relief runs one way, and the middle lies 7 cm or more under both sides (close to the iPhone app's test).
  // Lows are looked for only within 1.5 m: over 2.5 m, any gently curved land holds one (tests/ditch/compare.js). Once the land is measured 3.5 m around and still no ditch is found, there is nothing more to sweep for.
  function hint(P, o) {
    if (o.half) return hintIn(P, o); let n = 0; for (const p of P) if (Math.hypot(p[0] - o.at[0], p[1] - o.at[1]) <= 3.5) n++; if (n * o.cell * o.cell > .85 * Math.PI * 3.5 * 3.5) return null;
    // The wider ground tells a bank from a step in the land. A low must show in both circles.
    const b = hintIn(P, { ...o, half: 2.5 }); return !b || b.why === 'bank' || hintIn(P, { ...o, half: o.cell > .15 ? 2 : 1.5 }) ? b : null;
  }
  function hintIn(P, o) {
    const at = o.at, cell = o.cell, half = o.half, Q = []; for (const p of P) { const x = p[0] - at[0], y = p[1] - at[1]; if (x * x + y * y <= half * half && isFinite(p[2])) Q.push([x, y, p[2]]); } if (Q.length < 60) return null;
    const n = Q.length, m = [0, 1, 2].map(k => Q.reduce((a, q) => a + q[k], 0) / n); let A = 0, B = 0, D = 0, F = 0, G = 0; for (const q of Q) { const x = q[0] - m[0], y = q[1] - m[1], z = q[2] - m[2]; A += x * x; B += x * y; D += y * y; F += x * z; G += y * z; } const det = A * D - B * B; if (!(det > 1e-6)) return null;
    const a = (F * D - G * B) / det, b = (G * A - F * B) / det, wide = Math.max(.1, cell), R = Q.map(q => [q[0], q[1], q[2] - m[2] - a * (q[0] - m[0]) - b * (q[1] - m[1])]), all = R.reduce((s, r) => s + r[2] * r[2], 0);
    const strips = t => { const u = -Math.sin(t), v = Math.cos(t), S = new Map(); for (const r of R) { const k = Math.round((r[0] * u + r[1] * v) / wide), e = S.get(k); e ? e.push(r) : S.set(k, [r]); } return S; }, left = t => { let s = 0; for (const e of strips(t).values()) { const c = e.reduce((q, r) => q + r[2], 0) / e.length; for (const r of e) s += (r[2] - c) ** 2; } return s; };
    let th = 0, best = 1e99; for (let k = 0; k < 36; k++) { const s = left(k * Math.PI / 36); if (s < best) { best = s; th = k * Math.PI / 36; } } if (!(best < (o.share || .4) * all)) return null;
    // It must show in both halves along its run, or it is a hollow or a bump.
    const U = [Math.cos(th), Math.sin(th)], both = (x0, x1) => { const V = [-U[1], U[0]], g = [1, -1].map(h => [x0, x1].map(x => med(R.filter(r => h * (r[0] * U[0] + r[1] * U[1]) > .25 * half && Math.abs(r[0] * V[0] + r[1] * V[1] - x) < Math.max(.2, cell)).map(r => r[2])))); return Math.min(...g.map(q => q[0] - q[1])); };
    const S = strips(th), v = [-Math.sin(th), Math.cos(th)], few = cell > .15 ? 3 : 6, K = [...S.keys()].filter(k => S.get(k).length >= few).sort((p, q) => p - q); if (K.length < 5) return null; const X = K.map(k => k * wide), Z = K.map(k => med(S.get(k).map(r => r[2]))), e = X.length - 1, spot = x => [at[0] + v[0] * x, at[1] + v[1] * x];
    let f = -1; for (let k = Math.ceil(e / 5); k <= e - Math.ceil(e / 5); k++) if (f < 0 || Z[k] < Z[f]) f = k; if (f > 0) { const l = Math.max(...Z.slice(0, f)), r = Math.max(...Z.slice(f + 1)), d = Math.min(l, r) - Z[f]; const li = Z.indexOf(l), ri = f + 1 + Z.slice(f + 1).indexOf(r); if (d >= .07 && both(X[li], X[f]) > .6 * d && both(X[ri], X[f]) > .6 * d) {
      const j = Math.max(1, Math.round(.3 / wide)), wall = (p, q) => { let m = 0; for (let k = p; k + j <= q; k++) m = Math.max(m, Math.abs(Z[k + j] - Z[k]) / (X[k + j] - X[k])); return m; }, wl = wall(0, f), wr = wall(f, e), one = Math.max(wl, wr) > 2.5 * Math.min(wl, wr), side = one ? (wl < wr ? -1 : 1) : l < r ? -1 : 1, past = side < 0 ? X[f] - X[0] : X[e] - X[f];
      return one && past >= 1.5 ? null : { why: one ? 'bank' : 'low', d, to: spot(X[f] + side * 1.2) };      // one steep side and much even ground on the other: a step in the land, such as a terrace edge
    } }
    const land = med(Z.slice(1).map((z, k) => (z - Z[k]) / (X[k + 1] - X[k]))), step = Math.max(1, Math.round(.3 / wide)); let q = null; for (let k = 0; k + step <= e; k++) { const g = (Z[k + step] - Z[k]) / (X[k + step] - X[k]) - land; if (!q || Math.abs(g) > Math.abs(q.g)) q = { k, g }; } if (!q || Math.abs(q.g) < .2) return null;
    const way = q.g > 0 ? 1 : -1, tilt = (k, j) => (Z[j] - Z[k] - land * (X[j] - X[k])) * way, go = (k, d) => { while (k + d >= 0 && k + d <= e && (tilt(Math.min(k, k + d), Math.max(k, k + d)) / Math.abs(X[k + d] - X[k])) > .07) k += d; return k; }, lo = go(q.k, -1), hi = go(q.k + step, 1), d = tilt(lo, hi), foot = way > 0 ? lo : hi, past = way > 0 ? X[foot] - X[0] : X[e] - X[foot]; if (d < .09 || past >= 1.5 || Math.abs(X[hi] - X[lo]) > 1.3 || !(both(X[way > 0 ? hi : lo], X[foot]) - land * (X[way > 0 ? hi : lo] - X[foot]) > .5 * d)) return null;
    return { why: 'bank', d, to: spot(X[foot] - way * 1.2) };
  }
  function trough(P, o, half) {
    const no = (say, d, w) => { if (o.no) o.no.push({ say, d: d || 0, w: w || 0 }); return null; }, at = o.at, cell = o.cell, qt = (a, f) => { a = [...a].sort((p, q) => p - q); const i = f * (a.length - 1), k = Math.floor(i); return a[k] + (a[Math.min(a.length - 1, k + 1)] - a[k]) * (i - k); }, Q = []; for (const p of P) { const x = p[0] - at[0], y = p[1] - at[1]; if (x * x + y * y <= half * half && isFinite(p[2])) Q.push([x, y, p[2]]); } if (Q.length < 60) return no('too little ground');
    let a = 0, b = 0, c = med(Q.map(p => p[2])); for (let t = 0; t < 15; t++) { const m = [0, 0, 0, 0, 0, 0, 0, 0, 0]; for (const [x, y, z] of Q) { const w = 1 / Math.max(.01, Math.abs(z - a * x - b * y - c)); m[0] += w * x * x; m[1] += w * x * y; m[2] += w * x; m[3] += w * y * y; m[4] += w * y; m[5] += w; m[6] += w * x * z; m[7] += w * y * z; m[8] += w * z; }
      const [A, B, C, D, E, F, G, H, I] = m, d = A * (D * F - E * E) - B * (B * F - C * E) + C * (B * E - C * D); if (!(Math.abs(d) > 1e-9)) return null; a = (G * (D * F - E * E) - B * (H * F - E * I) + C * (H * E - D * I)) / d; b = (A * (H * F - E * I) - G * (B * F - C * E) + C * (B * I - C * H)) / d; c = (A * (D * I - H * E) - B * (B * I - C * H) + G * (B * E - C * D)) / d; }
    const wide = Math.max(cell, .05), every = Math.max(.25, 2 * cell), R = Q.map(([x, y, z]) => [x, y, z - a * x - b * y - c]);
    // the way it runs: heights change least along it
    const spread = t => { const u = -Math.sin(t), v = Math.cos(t), B = new Map(); let s = 0, n = 0; for (const [x, y, z] of R) { const i = Math.round((x * u + y * v) / Math.max(.1, cell)); let e = B.get(i); if (!e) B.set(i, e = [0, 0, 0]); e[0]++; e[1] += z; e[2] += z * z; } for (const e of B.values()) if (e[0] > 3) { s += e[2] - e[1] * e[1] / e[0]; n += e[0]; } return n > 40 ? s / n : 1e9; };
    let best = 1e9, th = 0; for (let k = 0; k < 36; k++) { const s = spread(k * Math.PI / 36); if (s < best) { best = s; th = k * Math.PI / 36; } } for (let k = -4, t0 = th; k <= 4; k++) { const t = t0 + k * Math.PI / 180, s = spread(t); if (s < best) { best = s; th = t; } }
    const u = [Math.cos(th), Math.sin(th)], v = [-u[1], u[0]], bins = new Map(); for (const [x, y, z] of R) { const i = Math.floor((x * u[0] + y * u[1]) / every), j = Math.round((x * v[0] + y * v[1]) / wide); let r = bins.get(i); if (!r) bins.set(i, r = new Map()); const l = r.get(j); if (l) l.push(z); else r.set(j, [z]); }
    const cut = (i, near) => { const r = bins.get(i); if (!r || r.size < 7) return null; const K = [...r.keys()].sort((p, q) => p - q), X = K.map(k => k * wide), z0 = K.map(k => med(r.get(k))), Z = z0.map((z, k) => k && k < K.length - 1 ? med([z0[k - 1], z, z0[k + 1]]) : z), s = banks(X, Z, near, { flat: true, cell: wide, room: Math.max(.5, .3 * half), bank: o.bank }); return s ? { ...s, i, X, Z } : null; };
    const S = [], stop = []; for (const by of [1, -1]) { let near = by < 0 && S.length ? S[0].floor : 0, miss = 0, i = by > 0 ? 0 : -1; for (; miss < 3 && Math.abs(i * every) <= half + every; i += by) { const s = cut(i, near); if (s) { S.push(s); near = s.floor; miss = 0; } else miss++; } let e = i - by * (miss + 1); while (miss < 3 && miss) { miss = 3; e = i - by; } const g = bins.get(e + by); stop.push(!!g && g.size * wide > 1.2 * half && [...g.keys()].some(k => Math.abs(k * wide - near) < 1.5 * wide)); }
    S.sort((p, q) => p.i - q.i); if (S.length < 3) return no(`two banks in ${S.length} cuts`, S.length && med(S.map(s => s.d)), S.length && med(S.map(s => s.w))); const keep = k => { const m = med(S.map(s => s[k])), e = Math.max(.1 * m, 1.4826 * med(S.map(s => Math.abs(s[k] - m)))); return s => Math.abs(s[k] - m) < 3 * e; }, kw = keep('w'), kd = keep('d'), T = S.filter(s => kw(s) && kd(s)); if (T.length < Math.max(3, Math.ceil(.5 * Math.min(6, 2 * half / every)))) return no('cuts do not agree', med(S.map(s => s.d)), med(S.map(s => s.w)));
    const rough = 1.4826 * med(T.flatMap(s => s.off)), d = med(T.map(s => s.d)), w = med(T.map(s => s.w)), A = med(T.map(s => s.A)), len = T.length * every; if (d < Math.max(.04, (w / d > 8 ? 5 : 3.5) * rough)) return no('no deeper than the ground is rough', d, w);
    if (len <= 1.6 * w && (stop[0] || stop[1])) return no('a pit', d, w);      // it ends inside the ground seen and is about as long as wide: a pit
    const lift = (s, q, z) => { const m = (s.i + .5) * every, x = m * u[0] + q * v[0], y = m * u[1] + q * v[1]; return [x + at[0], y + at[1], z + a * x + b * y + c]; };
    // Cells even out the edges, so a cut reads about one cell too wide (tests/ditch/bias.js). The size shown first and the drawn edges are drawn in by that; the ranges already allow for it.
    const slim = Math.min(.4 * w, 1.1 * cell), draw = (s, q) => q === s.left ? q + slim / 2 : q - slim / 2;
    const cuts = T.map(s => { const n = Math.round((s.X[s.X.length - 1] - s.X[0]) / wide), Z = [], tip = a * v[0] + b * v[1]; for (let k = 0, j = 0; k <= n; k++) { const x = s.X[0] + k * wide; while (j < s.X.length - 2 && s.X[j + 1] < x) j++; const e = s.X[j + 1] - s.X[j]; Z.push(s.Z[j] + (s.Z[j + 1] - s.Z[j]) * Math.max(0, Math.min(1, (x - s.X[j]) / e)) + tip * x); } const m = (s.i + .5) * every, to = x => Math.round((x - s.X[0]) / wide); return { L: lift(s, draw(s, s.left), s.Z[s.l]), R: lift(s, draw(s, s.right), s.Z[s.r]), F: lift(s, s.floor, s.Z[s.f]), w: Math.max(cell / 2, s.w - slim), d: s.d, a: s.A, Z, ds: wide, l: to(s.left), r: to(s.right), f: to(s.floor), m: 0, x: at[0] + m * u[0] + s.X[0] * v[0], y: at[1] + m * u[1] + s.X[0] * v[1], vx: v[0], vy: v[1] }; });
    // Ranges: the middle 80% of the cuts, widened by what the cells of the ground even out. These factors come from made-up ditches of known size (tests/ditch.js).
    const wq = [qt(T.map(s => s.w), .1), qt(T.map(s => s.w), .9)], dq = [qt(T.map(s => s.d), .1), qt(T.map(s => s.d), .9)], Aq = [qt(T.map(s => s.A), .1), qt(T.map(s => s.A), .9)], f = cell / w, on = !(stop[0] && stop[1]);
    const area = [Aq[0] * .8, Math.max(Aq[1], A * (1 + 2.5 * f)) * 1.15], size = { width: [Math.max(cell, Math.min(wq[0], w - 2.5 * cell) - (w < 9 * cell ? 1.5 * cell : 0)), wq[1] + cell], depth: [Math.max(.01, dq[0] * .9 - .01), Math.max(dq[1], d * (1 + 3 * f)) * 1.03 + .01], section: area, len: [on ? len : Math.max(every, len - 2 * every), on ? null : len + 2 * every], vol: [area[0] * (on ? len : Math.max(every, len - 2 * every)), on ? null : area[1] * (len + 2 * every)] };
    const L = cuts.map(s => s.L), M = cuts.map(s => s.R).reverse(), mid = cuts[cuts.length >> 1].F, rill = A < RULE.rillArea, near = Math.min(...cuts.map(s => Math.hypot(s.F[0] - at[0], s.F[1] - at[1])));
    return { x: mid[0], y: mid[1], z: mid[2], err: Math.max(.01, rough), id: 'd' + Math.round(at[0]) + ',' + Math.round(at[1]), kind: 'gully', name: rill ? 'Ditch or rill' : 'Ditch or gully', others: rill ? ['Ditch', 'Rill', 'Animal path'] : ['Ditch', 'Gully', 'Creek', 'Animal path'], outline: ease(L).concat(ease(M)), line: ease(cuts.map(s => s.F)), cut: cuts, R: { id: 'd', T: cuts, len, w: w - slim, d, vol: A * len, edge: on, area: A }, size, open: on, sharp: true, ditch: true, off: near };
  }
  // ---- where the water comes from: all land that drains into a gully or gullied basin ----
  // Seeds are places on its floor and banks. Where it meets a larger channel the last few cuts are left out, so the land behind that channel is not counted.
  function seeds(G, r) {
    if (r.kind === 'basin') { const st = Math.max(1, Math.floor(r.basin.C.length / 3000)); const P = r.basin.C.filter((_, i) => i % st === 0).map(k => pos(G, k)); return { all: P, head: null }; }
    const T = r.R.T, n = r.R.joins ? Math.max(3, T.length - Math.max(3, Math.round(r.R.w / 2 / G.s))) : T.length, cut = s => { const P = []; for (let i = s.l; i <= s.r; i++) P.push([s.x + s.vx * (i - s.m) * s.ds, s.y + s.vy * (i - s.m) * s.ds]); return P; };
    return { all: T.slice(0, n).flatMap(cut), upper: T.slice(0, Math.max(1, n >> 1)).flatMap(cut), head: T.slice(0, Math.max(2, Math.min(n >> 1, Math.round(15 / G.s)))).flatMap(cut), wide: r.R.w };      // head: the first 15 m, or the upper half of a short one
  }
  function water(G, sd) {
    const n = G.n, NBR = NB(G), far = NBR.map((_, i) => i < 4 ? G.s : G.s * Math.SQRT2), climb = P => { const D = new Float32Array(n * n).fill(-1), Q = []; for (const p of P) { const k = at(G, p[0], p[1]); if (k >= 0 && D[k] < 0) { D[k] = 0; Q.push(k); } } for (let q = 0; q < Q.length; q++) { const k = Q[q], i = k % n, j = (k - i) / n; for (let e = 0; e < 8; e++) { const b = k + NBR[e], u = b % n; if (b < 0 || b >= n * n || Math.abs(u - i) > 1 || D[b] >= 0 || G.dir[b] !== k) continue; D[b] = D[k] + far[e]; Q.push(b); } } return { D, Q }; };
    // Follow the gully down from its upper half. Where a larger channel takes over, one of two things is true. If the gully runs on for more than its own width, that channel is a side channel and its land counts. If not, the gully has met a larger channel at its mouth: that land is not counted, and the page says so.
    const cell = G.s * G.s, sides = []; let all = sd.all, left = null; const own = new Set(all.map(p => at(G, p[0], p[1]))), most = P => { let k = -1; for (const p of P) { const q = at(G, p[0], p[1]); if (q >= 0 && (k < 0 || G.acc[q] > G.acc[k])) k = q; } return k; };
    const runs = k => { let m = 0; while (k >= 0 && own.has(k)) { const d = G.dir[k]; if (d < 0) break; const e = Math.abs(d - k); m += e === 1 || e === n ? G.s : G.s * Math.SQRT2; k = d; } return m; };
    if (sd.upper) for (let k = most(sd.upper); k >= 0 && own.has(k);) { const d = G.dir[k]; if (d < 0 || !own.has(d)) break; const u = upstream(G, d); if (u !== k && runs(d) <= Math.max(sd.wide, 3 * G.s)) { const cap = G.acc[k]; left = { at: pos(G, u), area: G.acc[u] * cell }; all = all.filter(p => { const q = at(G, p[0], p[1]); return q >= 0 && G.acc[q] <= cap; }); break; } k = d; }
    if (sd.head) for (let k = most(sd.head), t = 0; k >= 0 && own.has(k); k = G.dir[k]) { const d = G.dir[k]; if (d < 0 || !own.has(d) || (left && G.acc[d] * cell > left.area)) break; t++; for (const e of NBR) { const b = d + e; if (b !== k && b >= 0 && b < n * n && G.dir[b] === d) sides.push({ at: pos(G, b), area: G.acc[b] * cell }); } }
    const { D, Q } = climb(all); if (!Q.length) return null; let edge = false, i0 = n, i1 = 0, j0 = n, j1 = 0; const lab = new Uint8Array(n * n); for (const k of Q) { const i = k % n, j = (k - i) / n; lab[k] = 1; if (i < 2 || j < 2 || i > n - 3 || j > n - 3) edge = true; if (i < i0) i0 = i; if (i > i1) i1 = i; if (j < j0) j0 = j; if (j > j1) j1 = j; }
    const top = Q.slice().sort((a, b) => D[b] - D[a]), L = D[top[0]], lines = [], starts = []; for (const k of top) { if (lines.length > 7 || D[k] < Math.max(4 * G.s, L * .15)) break; const p = pos(G, k); if (starts.some(q => Math.hypot(q[0] - p[0], q[1] - p[1]) < L / 4)) continue; starts.push(p); const P = []; for (let q = k; q >= 0; q = G.dir[q]) { const [x, y] = pos(G, q); P.push([x, y, G.raw[q]]); if (!D[q]) break; } const S = smooth(P.map(q => q.slice(0, 2)), 3).map((q, i) => [q[0], q[1], P[i][2]]), st = Math.max(1, Math.floor(S.length / 120)); lines.push(S.filter((_, i) => i % st === 0 || i === S.length - 1)); }
    const q = Math.max(1, Math.ceil(Math.max(i1 - i0, j1 - j0) / 70)), cells = []; for (let j = j0; j <= j1; j += q) for (let i = i0; i <= i1; i += q) if (lab[j * n + i]) cells.push(pos(G, j * n + i));
    const m = lines[0]; return { area: Q.length * cell, head: sd.head ? climb(sd.head).Q.length * cell : null, left, sides: sides.filter(q => q.area >= .2 * Q.length * cell).sort((a, b) => b.area - a.area), edge, long: L, fall: m && m.length > 1 ? m[0][2] - m[m.length - 1][2] : 0, lines, cells, size: q * G.s, out: border(G, lab, 1, 40000), box: [G.x0 + i0 * G.s, G.y0 + j0 * G.s, G.x0 + i1 * G.s, G.y0 + j1 * G.s] };
  }
  // The same answer on three grids of different cell size, from one 2 m map. The range is the lowest and highest of the three, widened by 0.7 and 1.4: set so that it holds the answer of a separate program for 59 of 67 gullies and basins [ours].
  function feeds(q) {
    const A = prepare(q.raw, q.x, q.y, q.half, 2), h = (x, y) => height(A, x, y, 1), w = water(A, q.sd); if (!w) return null; const T = [w]; for (const s of [2.5, 3]) { const e = water(prepare(h, q.x, q.y, Math.floor((q.half - 2) / s) * s, s), q.sd); if (e) T.push(e); }
    const a = T.map(e => e.area); w.range = [.7 * Math.min(...a), 1.4 * Math.max(...a)]; w.edge = T.some(e => e.edge); if (w.head != null) { const f = T.map(e => Math.min(1, e.head / e.area)); w.share = [Math.min(...f), Math.max(...f)]; } w.left = w.left || (T.find(e => e.left) || {}).left || null; w.a3 = a; return w;
  }
  // The nearest gully that the student has not measured yet, for the arrow.
  function nearest(G, x, y, skip, shut) { let b = null, d = 1e9; const far = q => { const e = Math.hypot(q[0] - x, q[1] - y); return e; }; for (const R of channels(G)) { if (skip && skip.has(R.id)) continue; for (const s of R.T) { const e = far(s.F); if (e < d && !(shut && shut(s.F[0], s.F[1]))) { d = e; b = { x: s.F[0], y: s.F[1], z: s.F[2], d: e, id: R.id, depth: R.d }; } } } return b; }
  return { RULE, banks, crossSection, ditch, hint, prepare, height, section, channels, channel, within, basins, hillslope, ring, form, surface, position, identify, nearest, seeds, water, feeds, sizes, at, pos, upstream, med, pct };
};
var Landform = landformCore();
if (typeof module !== 'undefined') module.exports = Landform;

// Between the app and landform.js: takes a square of heights once, then names and measures what the student taps.
// Heights in meters, row by row from the southwest corner. Answers are plain lists the app can draw.
var ground = null;
function setGround(a, x, y, half, step) {
  var G = Landform.prepare(Float32Array.from(a), x, y, half, step);
  G.h = function (u, v) { return Landform.height(G, u, v, 1); };
  Landform.channels(G); ground = G; return Landform.channels(G).length;
}
function tapped(x, y, away) {
  if (!ground) return null;
  var r = Landform.identify(ground, x, y, { tol: Math.max(1, away * .02) }); if (!r) return null;
  if ((r.kind === 'hillslope' || r.kind === 'level' && !r.water) && away < 60) { var l = lidarDitch(x, y); if (l) return shown(l, 'Lidar is coarse for a ditch this small. Measure it closer with the camera.'); }
  var two = function (v) { return v >= 100 ? String(+v.toPrecision(2)) : v >= 10 ? String(Math.round(v)) : v.toFixed(v < .5 ? 2 : 1); };
  var span = function (q, u) { var a = two(q[0]), b = two(q[1]); return (a === b ? a : a + ' to ' + b) + ' ' + u; };
  var way = function (b) { return ['north', 'northeast', 'east', 'southeast', 'south', 'southwest', 'west', 'northwest'][Math.round((((b % 360) + 360) % 360) / 45) % 8]; };
  var err = 1.96 * r.err, about = function (v, e, u) { return span([Math.max(0, v - e), v + e], u); }, rows = [], q;
  if (r.kind === 'gully') {
    q = r.size;
    rows = [['Length', span(q.len, 'm'), r.open ? 'It runs on past the mapped ground.' : 'The part at least 0.5 m deep.'], ['Width', span(q.width, 'm'), 'Edge to edge, for the middle 80% of the cuts across it.'],
      ['Depth', span(q.depth, 'm'), 'From a line across the edges to the floor.'], ['Soil lost', span(q.vol, 'm³'), 'If the land was once level from edge to edge.']];
  } else if (r.kind === 'basin') {
    q = r.basin; var shut = !/basin/i.test(r.name); rows = [['Area', two(q.area) + ' m²', r.open ? 'It runs on past the mapped ground.' : ''], ['Deepest', about(q.d, err, 'm'), 'Below a lid laid across its edges.'], [shut ? 'Volume' : 'Soil lost', about(q.vol, err * q.area, 'm³'), 'The space under that lid.']];
  } else if (r.ring) {
    q = r.ring; rows = [[r.kind === 'mound' ? 'Height' : 'Depth', about(q.d, err, 'm'), q.water != null ? 'Below the lowest place where water could spill out.' : r.kind === 'mound' ? 'Above the land around it.' : 'Below the land around it.'], ['Across', q.wide === q.long ? two(q.long) + ' m' : two(q.wide) + ' by ' + two(q.long) + ' m', ''], ['Volume', about(q.vol, err * q.area, 'm³'), '']];
  } else if (r.kind === 'hillslope') {
    q = r.slope; rows = [['Position', r.pos, 'Where you tapped, from summit to toeslope.'], ['Slope', Math.round(q.slopeHere) + '%', 'Here. The whole slope averages ' + Math.round(q.pct) + '%, and its steepest slope is ' + Math.round(q.steep) + '%.'],
      ['Length', two(q.len) + ' m', 'Top to bottom, with a drop of ' + two(q.drop) + ' m.'], ['Aspect', way(q.faces), ''], ['Shape', q.down + ' downhill', 'Across the slope: ' + q.across + '.']];
  } else if (r.still) { q = r.still; rows = [['Width', span(q.width, 'm'), 'Edge to edge.'], ['Bank height', span(q.depth, 'm'), q.wet ? 'Down to the water. Lidar does not see through it.' : 'Down to a level floor, like water or a dug ditch.']];
  } else if (r.name === 'Water') rows = [['Surface', 'level', 'Lidar does not see through water, so its depth is not known.']];
  else rows = [['Slope', Math.round(r.pct) + '%', '']].concat(r.pos === r.name || r.name === 'Short slope' ? [['Position', r.pos, '']] : []);
  var P = function (a) { return (a || []).map(function (p) { return [p[0], p[1]]; }); };
  return { kind: r.kind, name: r.name, outline: P(r.outline), line: P(r.kind === 'hillslope' ? r.line : null), parts: r.slope ? r.slope.parts.map(function (p) { return [p.name, p.a, p.b]; }) : [], rows: rows };
}

// Small ditches and rills, which are not deep enough to count as a gully in the lidar.
function lidarDitch(x, y) {
  var P = [], i0 = Math.round(x), j0 = Math.round(y), i, j, q; for (j = -15; j <= 15; j++) for (i = -15; i <= 15; i++) if (i * i + j * j <= 225) P.push([i0 + i, j0 + j, ground.h(i0 + i, j0 + j)]);
  q = Landform.ditch(P, { at: [x, y], cell: 1, sizes: [8, 12, 15] }); return q && q.off < q.R.w / 2 + .5 && q.R.d >= .2 && q.R.len >= Math.max(6, 1.2 * q.R.w) ? q : null;
}
function shown(q, note) {
  var two = function (v) { return v >= 10 ? String(Math.round(v)) : v.toFixed(v < 1 ? 2 : 1); }, span = function (a, u) { return a[1] == null ? 'over ' + two(a[0]) + ' ' + u : two(a[0]) + ' to ' + two(a[1]) + ' ' + u; }, z = q.size, P = function (a) { return a.map(function (p) { return [p[0], p[1]]; }); };
  return { kind: 'gully', name: q.name, small: true, others: q.others, outline: P(q.outline), line: [], parts: [], cuts: q.cut.map(function (s) { return { left: s.L, right: s.R, low: s.F, width: s.w, depth: s.d, area: s.a }; }),
    width: z.width, depth: z.depth, area: z.section, length: z.len, volume: z.vol, best: { width: q.R.w, depth: q.R.d, area: q.R.area },
    rows: [['Width', span(z.width, 'm'), 'Edge to edge.'], ['Depth', span(z.depth, 'm'), 'From a line across the edges to the floor.'], ['Length', span(z.len, 'm'), note || (q.open ? 'It runs on past the ground that was measured.' : '')], ['Cut volume', span(z.vol, 'm\u00b3'), 'Soil lost if water cut it, soil dug out if people did.']] };
}
// ditch(cells, x, y, size): the same for ground the camera measured. cells: one flat list x, y, height, x, y, height, ... in meters, all measured cells within 3.75 m of the middle x, y. size: side of a cell.
// Answers null when no channel with two banks runs through.
function ditch(cells, x, y, size) {
  var P = [], i; for (i = 0; i + 2 < cells.length; i += 3) P.push([cells[i], cells[i + 1], cells[i + 2]]);
  var q = Landform.ditch(P, { at: [x, y], cell: size, swale: true }); return q && q.off < q.R.w / 2 + .4 ? shown(q) : null;
}
// hint(cells, x, y, size): when ditch() answers null, is there a reason to sweep further? Answers null, or { why: 'low' or 'bank', depth, to: [x, y], title, say }. to is where the phone should point next, or null when both sides are missing.
function hint(cells, x, y, size) {
  var P = [], i; for (i = 0; i + 2 < cells.length; i += 3) P.push([cells[i], cells[i + 1], cells[i + 2]]);
  var q = Landform.hint(P, { at: [x, y], cell: size }); if (!q) return null;
  return q.why === 'bank' ? { why: q.why, depth: q.d, to: q.to, title: 'One bank in view', say: 'Sweep over the low side, past the other bank.' } : { why: q.why, depth: q.d, to: null, title: 'Low spot. Its banks are not seen yet', say: 'Sweep the phone past both banks.' };
}
