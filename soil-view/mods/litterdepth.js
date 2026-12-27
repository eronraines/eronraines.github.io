/* Terrafirmalog: depth of leaf litter from one picture (request 225).
   A 5 by 3 inch card stands on the soil, tall side up, with the leaves against it. The camera sees how much of the card is left above the leaves.
   app.tool('litterdepth', { done(cm, [low, high]) }) gives the depth back to the tool that asked, or null if the student closes it. The picture is let go at once and never stored or sent. */
(self.soilMods = self.soilMods || {}).litterdepth = app => {
const CARD = [7.62, 12.7], LOW = 8, HIGH = 38, TURN = 15, LEAN = 7, SQUARE = .015;      // cm. LOW and HIGH: degrees the phone may look down. TURN, LEAN: degrees. SQUARE: error of a corner angle as found in the picture
const D2 = Math.PI / 180, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k], len = a => Math.hypot(a[0], a[1], a[2]);
const mid = a => { const b = [...a].sort((p, q) => p - q); return b[b.length >> 1]; };
// A straight line u = a + b * t through points that may hold strays: the middle of many slopes, then the middle offset
function line(P) { const s = [], n = P.length, h = n >> 1; for (let i = 0; i + h < n; i++) s.push((P[i + h][1] - P[i][1]) / (P[i + h][0] - P[i][0])); const b = mid(s), a = mid(P.map(p => p[1] - b * p[0])); return { a, b, off: mid(P.map(p => Math.abs(p[1] - a - b * p[0]))) }; }
// The card in the picture: ground of one brightness and color around the middle. Gives its two sides, its top, and the leaf line, in pixels of the picture
function find(im, cx, cy) {
  const { data: d, width: w, height: h } = im; let best = null;
  for (const tight of [1, .7, .45]) {
    const m = [0, 0, 0]; for (let j = -4; j <= 4; j++) for (let i = -4; i <= 4; i++) for (let q = 0; q < 3; q++) m[q] += d[((cy + j) * w + cx + i) * 4 + q] / 81; const s0 = m[0] + m[1] + m[2] + 1;
    const same = p => { const o = p * 4, a = d[o], b = d[o + 1], c = d[o + 2], s = a + b + c + 1; return Math.abs(Math.log(s / s0)) < .32 * tight && Math.abs(a / s - m[0] / s0) + Math.abs(b / s - m[1] / s0) + Math.abs(c / s - m[2] / s0) < .07 * tight; };
    const seen = new Uint8Array(w * h), st = [cy * w + cx]; seen[st[0]] = 1; let n = 0, rim = 0; while (st.length) { const p = st.pop(), i = p % w, j = p / w | 0; n++; if (i < 2 || j < 2 || i > w - 3 || j > h - 3) { rim++; continue; } for (const q of [p - 1, p + 1, p - w, p + w]) if (!seen[q] && same(q)) { seen[q] = 1; st.push(q); } }
    if (n < 1200) { best = best || { why: 'small' }; continue; } if (rim > 4 || n > w * h * .5) { best = { why: 'spill' }; continue; }
    // each row's run of card through the middle column of the card, with small holes (grain, a thin stem) passed over
    const rows = []; const run = (j, x0) => { let l = x0, r = x0, g = 0; for (let i = x0; i > 1 && g < 4; i--) if (seen[j * w + i]) { l = i; g = 0; } else g++; g = 0; for (let i = x0; i < w - 2 && g < 4; i++) if (seen[j * w + i]) { r = i; g = 0; } else g++; return [l, r]; };
    let x = cx; for (let j = cy; j > 1; j--) { const [l, r] = run(j, Math.round(x)); if (r - l < 8) break; rows.unshift([j, l, r]); x = (l + r) / 2; } x = cx; for (let j = cy + 1; j < h - 2; j++) { const [l, r] = run(j, Math.round(x)); if (r - l < 8) break; rows.push([j, l, r]); x = (l + r) / 2; }
    if (rows.length < 20) { best = { why: 'small' }; continue; } const W = mid(rows.map(r => r[2] - r[1])), ok = rows.filter(r => Math.abs(r[2] - r[1] - W) < W * .12); if (ok.length < 14) { best = { why: 'shape' }; continue; }
    const L = line(ok.map(r => [r[0], r[1] - .5])), R = line(ok.map(r => [r[0], r[2] + .5])), xs = [], up = [], dn = [], j0 = Math.round(mid(ok.map(r => r[0])));
    const A = L.a + L.b * j0, B = R.a + R.b * j0, lean = (L.b + R.b) / 2; for (let k = .1; k <= .9; k += .8 / Math.max(12, Math.min(60, W / 3))) { const at = j => Math.round(A + (B - A) * k + lean * (j - j0)); let g = 0, a = j0, b = j0; for (let j = j0; j > 1 && g < 4; j--) if (seen[j * w + at(j)]) { a = j; g = 0; } else g++; g = 0; for (let j = j0; j < h - 2 && g < 4; j++) if (seen[j * w + at(j)]) { b = j; g = 0; } else g++; up.push([at(a), a - .5]); dn.push([at(b), b + .5]); }
    const T = line(up); if (L.off > W * .03 || R.off > W * .03 || T.off > W * .03) { best = { why: 'shape' }; continue; }
    const cut = (S, y) => { let yy = y; for (let i = 0; i < 8; i++) yy = T.a + T.b * (S.a + S.b * yy); return [S.a + S.b * yy, yy]; }; return { ok: true, W, tl: cut(L, up[0][1]), tr: cut(R, up[0][1]), L, R, T, leaf: dn };
  }
  return best || { why: 'small' };
}
// Heights on the card. ray(px, py) is the direction of a picture point in the world, z up. The card is 7.62 cm wide with square corners. How it is turned and how far it leans are not known, so every pose is tried:
// poses that keep the corners square count most, and so do cards that nearly face the phone and stand nearly upright (TURN and LEAN, one standard deviation, our choice). The scatter of the answers gives the range
function solve(c, ray) {
  const y1 = mid(c.leaf.map(p => p[1])), a = ray(...c.tl), b = ray(...c.tr), a1 = ray(c.L.a + c.L.b * y1, y1), b1 = ray(c.R.a + c.R.b * y1, y1), m = c.leaf[c.leaf.length >> 1], low = ray(m[0], y1), f = ray(...['tl', 'tr'].reduce((s, k) => [s[0] + c[k][0] / 2, s[1] + c[k][1] / 2], [0, 0])), h = Math.hypot(f[0], f[1]), fx = f[0] / h, fy = f[1] / h, dir = (p, q) => { const v = sub(q, p); return mul(v, 1 / len(v)); };
  let sw = 0, s1 = 0, s2 = 0, far = 0, least = 1e9, pose = null;
  for (let t = -45; t <= 45; t += 1.5) for (let l = -15; l <= 15; l += 1.5) {
    const ct = Math.cos(t * D2), st = Math.sin(t * D2), cl = Math.cos(l * D2), n = [(fx * ct - fy * st) * cl, (fx * st + fy * ct) * cl, Math.sin(l * D2)], on = r => mul(r, 1 / dot(r, n)), P = on(a), Q = on(b), e = dir(P, Q), v0 = dir(P, on(a1)), v1 = dir(Q, on(b1)), E = ((dot(e, v0) ** 2 + dot(e, v1) ** 2) / SQUARE ** 2 + (t / TURN) ** 2 + (l / LEAN) ** 2) / 2;
    const w = Math.exp(-E), k = CARD[0] / len(sub(Q, P)), g = sub(on(low), P), x = dot(g, e), H = k * len(sub(g, mul(e, x))); sw += w; s1 += w * H; s2 += w * H * H; if (E < least) { least = E; pose = { on, P, e, k }; far = k * len(P); }
  }
  if (!(sw > 1e-9) || least > 8) return null; const down = v => { const t = sub(v, pose.P), x = dot(t, pose.e); return pose.k * len(sub(t, mul(pose.e, x))); }, G = c.leaf.map(p => down(pose.on(ray(...p)))).sort((x, y) => x - y), q = z => G[Math.floor(G.length * z)], seen = s1 / sw;
  return { seen, sd: Math.sqrt(Math.max(0, s2 / sw - seen * seen)), spread: (q(.84) - q(.16)) / 2, far, px: c.W };
}
function read(im, cx, cy, ray) {
  const c = find(im, cx, cy); if (!c.ok) return c; const q = solve(c, ray); if (!q) return { why: 'shape' }; if (q.px < 60) return { why: 'small' }; if (q.seen < 1.5) return { why: 'deep' };
  const cm = CARD[1] - q.seen, er = 2 * Math.hypot(q.sd, q.seen * 2 / q.px, q.spread / 3, .15); if (cm < -er - .3) return { why: 'shape' }; return { ok: true, cm: Math.max(0, cm), lo: Math.max(0, cm - er), hi: Math.max(.3, cm + er), c, q };      // two standard deviations either way
}
const WHY = { small: 'Come closer, so the card fills the frame.', spill: 'The card and what is behind it look alike. Use a darker background or shade.', shape: 'The card is not clear. Stand it straight and try again, or use a ruler.', deep: 'The leaves cover almost the whole card. Use a ruler here.' };
let U = null;
function open(o) {
  const v0 = app.video && app.video(); if (!app.camOn || !app.motion || !v0) return app.say('This needs the camera and the motion sensor. Use a ruler instead.', 5000);
  const give = o && o.done, p = app.full('litter depth', () => { U = null; }), el = p.el; U = { p, el, give, res: null };
  el.innerHTML = '<style>.ld0{position:absolute;inset:0;color:#fff;font:16px/1.35 system-ui,sans-serif}.ld0 canvas{position:absolute;inset:0;width:100%;height:100%}.ld0 .t{position:absolute;left:12px;right:68px;top:12px;background:rgba(20,20,18,.86);border-radius:14px;padding:10px 14px}.ld0 .x0{position:absolute;right:12px;top:12px;width:48px;height:48px;border:0;border-radius:14px;background:rgba(20,20,18,.86);color:#fff;font-size:22px}.ld0 .f{position:absolute;left:50%;top:50%;border:3px solid #ff9a3c;border-radius:6px;box-sizing:border-box;transform:translate(-50%,-50%)}.ld0 .f.on{border-color:#5fd068}.ld0 .c{position:absolute;left:50%;transform:translateX(-50%);background:rgba(20,20,18,.86);border-radius:12px;padding:6px 14px;font-weight:600;white-space:nowrap}.ld0 .b{position:absolute;left:12px;right:12px;bottom:calc(16px + env(safe-area-inset-bottom));display:flex;gap:10px;justify-content:center}.ld0 .b button{flex:1;max-width:240px;height:52px;border:0;border-radius:14px;font:600 17px system-ui,sans-serif;background:rgba(20,20,18,.86);color:#fff}.ld0 .b .go{background:#fff;color:#111}</style><div class="ld0"><canvas hidden></canvas><div class="t" aria-live="polite"></div><button class="x0" aria-label="Close">×</button><div class="f"></div><div class="c" hidden></div><div class="b"></div></div>';
  el.querySelector('.x0').onclick = () => { p.close(); if (give) give(null); }; live();
}
const $ = s => U.el.querySelector(s);
function live() {
  U.res = null; const w = Math.min(app.W * .42, app.H * .5 * .6), f = $('.f'); f.hidden = false; f.style.width = w + 'px'; f.style.height = w / .6 + 'px'; $('canvas').hidden = true;
  $('.t').innerHTML = '<b>Stand the 5 by 3 inch card on the soil</b><br>Tall side up, leaves back against it. Hold the phone low.'; $('.b').innerHTML = '<button class="go">Read the depth</button>'; $('.b button').onclick = shot; cue();
}
const pitchNow = () => Math.asin(Math.max(-1, Math.min(1, -app.V.f[2]))) / D2;
function cue() { if (!U || U.res) return; const a = pitchNow(), good = a >= LOW && a <= HIGH, c = $('.c'), f = $('.f'); f.classList.toggle('on', good); c.hidden = good; if (!good) { c.textContent = a > HIGH ? 'Hold the phone lower' : 'Tilt down a little'; c.style.top = `calc(50% + ${parseFloat(f.style.height) / 2 + 12}px)`; } }
function shot() {
  const v = app.video(), a = pitchNow(); if (!v || !v.videoWidth || v.readyState < 2) return app.say('The camera is not ready yet.', 3000); if (a < LOW || a > HIGH) return app.say(a > HIGH ? 'Hold the phone lower, beside the card.' : 'Tilt the phone down a little.', 3000);
  const W = app.W, H = app.H, V = app.V, B = { f: [...V.f], r: [...V.r], u: [...V.u] }, F = app.F, s = Math.max(W / v.videoWidth, H / v.videoHeight), k = Math.min(1, 1100 / Math.max(W, H) * 1, 1 / s) * Math.min(2, 1 / s), z = Math.max(1, Math.min(2, k || 1)), c = $('canvas'); c.width = Math.round(W * z); c.height = Math.round(H * z);
  const g = c.getContext('2d', { willReadFrequently: true }), vw = v.videoWidth * s * z, vh = v.videoHeight * s * z; g.imageSmoothingQuality = 'high'; g.drawImage(v, (c.width - vw) / 2, (c.height - vh) / 2, vw, vh);
  const im = g.getImageData(0, 0, c.width, c.height), ray = (x, y) => { const X = (x / z - W / 2) / F, Y = (H / 2 - y / z) / F; return [0, 1, 2].map(i => B.f[i] + B.r[i] * X + B.u[i] * Y); };
  const q = read(im, c.width >> 1, c.height >> 1, ray); if (!q.ok) { c.width = c.height = 1; app.note('litter depth not read: ' + q.why); return app.say(WHY[q.why], 5000); }
  U.res = q; c.hidden = false; $('.f').hidden = true; $('.c').hidden = true; g.lineWidth = 3 * z; g.strokeStyle = '#5fd068'; g.beginPath(); const l = q.c.leaf, n = l.length - 1; g.moveTo(...l[0]); g.lineTo(...q.c.tl); g.lineTo(...q.c.tr); g.lineTo(...l[n]); g.stroke(); g.strokeStyle = '#ffb27a'; g.beginPath(); l.forEach((p, i) => i ? g.lineTo(...p) : g.moveTo(...p)); g.stroke();
  const r = v => v.toFixed(1); $('.t').innerHTML = `<b>Litter ${r(q.cm)} cm deep</b> (${r(q.lo)} to ${r(q.hi)})<br>Does the outline fit the card and the top of the leaves?`; $('.b').innerHTML = `<button>Again</button><button class="go">${U.give ? 'Use it' : 'Done'}</button>`; const [b0, b1] = U.el.querySelectorAll('.b button'); b0.onclick = live; b1.onclick = () => { const f = U.give, cm = q.cm, rg = [q.lo, q.hi]; U.p.close(); if (f) f(cm, rg); }; app.note('litter depth read');
}
return { open, draw() { cue(); }, test: { find, solve, read } };
};
