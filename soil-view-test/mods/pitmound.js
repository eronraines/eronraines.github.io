/* Terrafirmalog: a pit and its mound against the old ground level.
   Two marks on ground that the fall did not move give the old ground line. The student then points the phone along that line, and the camera's own measured ground (topofit.js in the browser, terrafirmalogGround in the phone apps) gives the cut.
   The app finds the pit floor and the mound top. Depth and height are both taken from the one line. Ground that the camera did not see stays a gap. Tests: README.md in new-functions/12-pit-and-mound */
(self.soilMods = self.soilMods || {}).pitmound = app => {
'use strict';
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, f2 = v => String(+v.toPrecision(2)), len = m => m < .995 ? `${Math.round(m * 100)} cm` : `${(+m).toFixed(1)} m`, span = (a, b) => { const x = len(a), y = len(b), i = x.split(' '), j = y.split(' '); return x === y ? x : i[1] === j[1] ? `${i[0]} to ${y}` : `${x} to ${y}`; }, area = (a, b) => { const n = v => v < .1 ? String(+v.toFixed(2)) : f2(v), x = n(Math.max(0, a)), y = n(b); return x === y ? `${y} m²` : `${x} to ${y} m²`; };
const WAY = ['north', 'northeast', 'east', 'southeast', 'south', 'southwest', 'west', 'northwest'], way = (dx, dy) => WAY[Math.round(Math.atan2(dx, dy) * 4 / Math.PI + 8) % 8];
// ERR: height error of the camera's ground, 95 of 100 (topofit/README.md: three visits, 9.5 cm). THIN: a ditch 60 cm wide read at 60% of its depth there, so a narrow pit may be deeper than it reads.
const ERR = .095, THIN = [1, .6], STEP = .05, SIDE = [-.1, 0, .1], END = .25, FAR = 8, LONG = [1, 15], HOLE = .3, TILT = .35 * Math.PI / 180, SLOW = 25000;
const CSS = `.pitm{position:absolute;inset:0;display:flex;flex-direction:column;color:#f5f5f5;font-size:15px;line-height:1.32;padding-top:env(safe-area-inset-top,0px);overflow:hidden;-webkit-user-select:none;user-select:none;touch-action:none;pointer-events:none}.pitm>*{pointer-events:auto}.pitm [hidden]{display:none!important}.pitm button{min-height:44px;color:#d6d6d6}
.pitm .ph{flex:none;display:flex;align-items:center;background:#121212;padding:4px 4px 6px 16px}.pitm .ph div{flex:1;min-width:0}.pitm .ph b{display:block;font-size:17px}.pitm .ph small{display:block;color:#c4c4c4;font-size:14px}.pitm .ph button{flex:none;width:44px;font-size:26px;line-height:1}.pitm .ph .pi{font:italic 600 18px Georgia,serif}
.pitm .pg{flex:1;min-height:0;pointer-events:none}.pitm.show .pg,.pitm.read .pg{display:none}.pitm .pb{flex:none;display:flex;gap:8px;padding:8px 12px calc(12px + env(safe-area-inset-bottom,0px))}.pitm .pb button{flex:1;min-height:52px;border-radius:26px;font-size:16px;font-weight:600;background:rgba(18,18,18,.82);color:#fff;border:1px solid rgba(255,255,255,.3)}.pitm .pb .go{background:#fff;color:#111}.pitm .pb button:disabled{opacity:.5}
.pitm .pc{flex:1;min-height:0;background:#121212;padding:2px 16px;overflow:hidden;display:flex;flex-direction:column}.pitm canvas{display:block;width:100%;flex:1;min-height:120px;max-height:290px}.pitm .pt{display:grid;grid-template-columns:1fr 1fr;gap:8px 14px;padding:6px 0}.pitm .pt b{display:block;font-size:17px}.pitm .pt span{display:block;font-size:13px;color:#b4b4b4}.pitm .pn{font-size:14px;color:#d6d6d6;padding:2px 0 6px}.pitm.show .pb,.pitm.read .pb{background:#121212}
.pitm .pa{flex:1;min-height:0;background:#121212;padding:8px 16px;overflow:hidden}.pitm .pa p{margin:0 0 11px;font-size:14.5px;line-height:1.4}.pitm .pa a{color:#fff;display:block;font-size:14px;line-height:44px}
.pitm .pq{flex:none;margin-top:auto;background:#121212;padding:4px 16px calc(12px + env(safe-area-inset-bottom,0px))}.pitm .pq button{display:block;width:100%;min-height:56px;text-align:left;border-top:1px solid rgba(255,255,255,.14)}.pitm .pq button b{display:block;font-size:17px;color:#f5f5f5}.pitm .pq button span{font-size:14px;color:#b4b4b4}.pitm .pq p{margin:8px 0;font-size:15px}`;
const ABOUT = ['<p>When a tree tips over, its roots lift soil and leave a pit. The soil drops off the roots and builds a mound beside it.</p><p>The dashed line joins your two marks. It stands for the ground before the fall. Pit depth and mound height are both measured straight up or down from it. Keep the marks close to the pit and the mound: land that curves between them widens the range.</p><p>Red is soil missing below the line. Blue is soil piled above it. They need not match: some soil is still on the roots, has settled or washed away, or lies outside this one cut.</p>',
  '<p>The camera measures the ground as you point at it. In tests on made-up ground, 95 of 100 heights were within 9.5 cm, so each size is a range. A pit or mound smaller than 10 cm cannot be told from flat ground.</p><p>The camera reads narrow holes too shallow. For a pit under 1 m wide, the range runs deeper to allow for it.</p><p>Leaves count as ground. Standing water hides the floor. Striped parts were not seen.</p><p>The app cannot tell a pit from a natural hollow. Look for old roots, and for a mound beside it.</p>',
  '<p>The height of the roots is where your line of sight passes straight above their foot. If they lean toward you or away, it is off.</p>'];
let U = null, last = null;
const med = a => { const b = a.slice().sort((p, q) => p - q); return b.length ? b[b.length >> 1] : null; };
// Did the camera measure the ground here, now or on an earlier visit?
const saw = (x, y) => !!(app.camSeen && app.camSeen(x, y) || app.fit && (app.fit.storedAt && app.fit.storedAt(x, y) != null || app.fit.seenAt && app.fit.seenAt(x, y)));
const shapeErr = (x, y) => { const f = app.fit, s = f && f.seenAt && f.seenAt(x, y) ? f.errorAt(x, y) : 0; return Math.max(ERR, 1.96 * (s || 0)); };
const follows = () => !!(app.phoneTracks || app.fit && app.fit.state && app.fit.state.on);
// The ground along the line, one height each 5 cm: the middle of three heights across it. null where the camera saw too little.
function walkLine(A, B) {
  const L = Math.hypot(B.x - A.x, B.y - A.y), ux = (B.x - A.x) / L, uy = (B.y - A.y) / L, n = Math.round(L / STEP), P = [];
  for (let i = 0; i <= n; i++) { const s = L * i / n, x = A.x + ux * s, y = A.y + uy * s, v = [], e = []; for (const q of SIDE) { const X = x - uy * q, Y = y + ux * q; if (saw(X, Y)) { v.push(app.elev(X, Y)); e.push(shapeErr(X, Y)); } } P.push({ s, x, y, z: v.length > 1 ? med(v) : null, e: v.length > 1 ? med(e) : null }); }
  return { L, P };
}
function gaps(P) { const G = []; let a = -1; for (let i = 0; i <= P.length; i++) { const no = i < P.length && P[i].z == null; if (no && a < 0) a = i; else if (!no && a >= 0) { G.push([P[a].s, P[i - 1].s]); a = -1; } } return G; }
const holes = P => gaps(P).filter(g => g[1] - g[0] > HOLE);
// The pit and the mound against the line through the old ground at both marks
function solve(A, B, pick, up = [0, 0]) {      // up: how far the student moved each end of the line, m
  const { L, P } = walkLine(A, B), at = (a, b) => P.filter(p => p.z != null && p.s >= a && p.s <= b), a = at(0, END), b = at(L - END, L); if (a.length < 3 || b.length < 3) return { L, P, no: 'end' };
  // each end: the middle height of the last 25 cm, carried to the mark itself along the line between the two ends
  const za = med(a.map(p => p.z)) + up[0], zb = med(b.map(p => p.z)) + up[1], k = (zb - za) / (L - END), z0 = za - k * END / 2, line = s => z0 + k * s, H = P.map(p => p.z == null ? null : p.z - line(p.s)), R = { L, P, H, k, z0, A, B, up, G: holes(P), dir: k < 0 ? way(B.x - A.x, B.y - A.y) : way(A.x - B.x, A.y - B.y) };
  // the land may have curved between the marks before the fall. Its slope over 4 m outside each mark (lidar) gives the bend, and the range is widened by it
  const ux = (B.x - A.x) / L, uy = (B.y - A.y) / L, lid = (x, y) => app.elev(x, y) - (app.camAt ? app.camAt(x, y) : 0), out = (p, d) => (lid(p.x + ux * d, p.y + uy * d) - lid(p.x, p.y)) / d, c = (out(B, 4) - out(A, -4)) / L, bend = s => Math.abs(isFinite(c) ? c : 0) * s * (L - s) / 2; R.bend = bend(L / 2);
  const part = (sg, at) => {      // sg -1: the pit, 1: the mound. From its deepest or highest place out to where the ground meets the line again
    let i = -1; if (at != null) i = clamp(Math.round(at / L * (P.length - 1)), 0, P.length - 1); else H.forEach((h, j) => { if (h != null && (i < 0 || sg * h > sg * H[i])) i = j; }); if (i < 0 || H[i] == null) return null; const h = sg * H[i], e = Math.hypot(P[i].e, bend(P[i].s)); let l = i, r = i; while (l > 0 && (H[l - 1] == null || sg * H[l - 1] > 0)) l--; while (r < H.length - 1 && (H[r + 1] == null || sg * H[r + 1] > 0)) r++;
    const w = P[r].s - P[l].s; let A = 0; for (let j = l; j <= r; j++) if (H[j] != null) A += Math.max(0, sg * H[j]) * STEP; const open = R.G.some(g => g[1] >= P[l].s && g[0] <= P[r].s);      // a gap inside or beside it may hide a deeper floor or a higher top
    return { i, s: P[i].s, h, e, l: P[l].s, r: P[r].s, w, A, dA: e * w, open, some: h > e, lo: Math.max(0, h - e), hi: (h + e) / (sg < 0 && w < THIN[0] ? THIN[1] : 1) };
  };
  R.pit = part(-1, pick && pick.pit); R.top = part(1, pick && pick.top); return R;
}
const old = (R, s) => R.z0 + R.k * s;
// When the tracking corrects its place, the measured ground moves with it. The marks must move along, or the line would cross other ground.
// Phone apps: app.room is the tracking's own frame on the map, [walk, x, y, turn]. Browser: a leap of the camera's place between two looks (more than a step) is a correction.
const JUMP = .4; function stay(t) {
  const u = U, M = [u.A, u.B, u.foot].filter(Boolean), r = app.room; if (r) { const c = Math.cos(r[3]), n = Math.sin(r[3]); for (const p of M) { if (!p.in || p.in[0] !== r[0]) { const x = p.x - r[1], y = p.y - r[2]; p.in = [r[0], c * x + n * y, c * y - n * x]; } else { p.x = r[1] + c * p.in[1] - n * p.in[2]; p.y = r[2] + n * p.in[1] + c * p.in[2]; } } return; }
  if (app.phoneTracks) return; const v = app.fit && app.fit.view && app.fit.view(), e = v && !v.late && v.eye; if (!e) return; const w = u.was; if (w) { const x = e[0] - w[0], y = e[1] - w[1]; if (Math.hypot(x, y) > JUMP + 2 * (t - w[2]) / 1000) for (const p of M) { p.x += x; p.y += y; } } u.was = [e[0], e[1], t];
}
// ---------- steps ----------
const FELL = { up: ['The roots came up', 'Roots or moved soil are in view'], snap: ['The trunk snapped', 'The roots are still in the ground'], no: ['Not clear', 'No roots and no moved soil in view'] };
const SAY = { q: ['How did the tree fall?', 'Look at its foot'], snapped: ['The trunk snapped', 'No soil was lifted'], a: ['Mark old ground by the pit', 'Ground that the fall did not move'], b: ['Now past the mound', 'Cross the middle of both'], sweep: ['Point the phone along the line', 'Walk beside it until every dot is green'], r1: ['Mark the foot of the roots', 'Where they meet the ground'], r2: ['Now their top', 'Tilt straight up'] };
function aim() {      // what the circle is on
  const u = U; if (u.step === 'r2') { const f = u.foot, V = app.V.f, E = app.E, d = Math.hypot(f.x - E[0], f.y - E[1]), g = Math.hypot(V[0], V[1]), t = V[2] / (g || 1e-6), side = Math.abs(Math.atan2(V[0] * (f.y - E[1]) - V[1] * (f.x - E[0]), V[0] * (f.x - E[0]) + V[1] * (f.y - E[1]))), z = E[2] + d * t; if (side > .2) return { cue: 'Turn back to the foot' }; if (z - f.z < .1) return { cue: 'Tilt up' }; return { ok: true, z, d, t, g }; }
  const h = app.hit(app.W / 2, app.H / 2), d = h && Math.hypot(h.x - app.eye.x, h.y - app.eye.y); if (!h) return { cue: 'Tilt down', k: 'down' }; const p = { x: h.x, y: h.y, z: app.elev(h.x, h.y), d }; if (d > FAR) return { ...p, cue: 'Come closer', k: 'in' };
  if (u.step === 'b') { p.L = Math.hypot(p.x - u.A.x, p.y - u.A.y); if (p.L < LONG[0]) return { ...p, cue: 'Go past the mound' }; if (p.L > LONG[1]) return { ...p, cue: 'Closer to the first mark', k: 'in' }; }
  return { ...p, ok: true };
}
function mark() {
  const u = U, p = aim(); if (!p.ok) return; if (navigator.vibrate) navigator.vibrate(30);
  if (u.step === 'a') { u.A = p; u.step = 'b'; } else if (u.step === 'b') { u.B = p; u.step = 'sweep'; u.t0 = performance.now(); app.note('pit and mound: line set'); }
  else if (u.step === 'r1') { u.foot = p; u.step = 'r2'; } else if (u.step === 'r2') { const f = u.foot, R = u.R, s = clamp(((f.x - R.A.x) * (R.B.x - R.A.x) + (f.y - R.A.y) * (R.B.y - R.A.y)) / R.L, 0, R.L), h = p.z - old(R, s), dd = ERR * p.d / Math.max(.5, app.E[2] - f.z), e = Math.hypot(ERR, dd * Math.abs(p.t), p.d * TILT * (1 + p.t * p.t)); R.root = { s, h, lo: Math.max(0, h - e), hi: h + e }; app.note('pit and mound: roots marked'); u.step = 'show'; if (app.cue) app.cue(null); }
  sync();
}
function finish() {
  const u = U, R = solve(u.A, u.B); if (R.no) { u.step = 'a'; u.A = u.B = null; app.say('The camera did not see the ground at your marks. Mark them again from closer.', 5000); return sync(); }
  u.R = last = R; R.sc = app.S; R.fell = u.fell; u.step = 'show'; if (app.cue) app.cue(null); app.note(`pit and mound: cut drawn, ${R.G.length} gaps`); if (app.onPitMound) app.onPitMound(result(R)); sync();
}
const result = R => ({ length: R.L, pit: R.pit && R.pit.some ? [R.pit.lo, R.pit.open ? null : R.pit.hi] : null, mound: R.top && R.top.some ? [R.top.lo, R.top.open ? null : R.top.hi] : null, lost: R.pit ? [Math.max(0, R.pit.A - R.pit.dA), R.pit.A + R.pit.dA] : null, piled: R.top ? [Math.max(0, R.top.A - R.top.dA), R.top.A + R.top.dA] : null, gaps: R.G.length, fell: R.fell, moved: R.up });
function again() { const u = U; u.step = 'q'; u.A = u.B = u.R = null; sync(); }
const size = p => !p || !p.some ? 'Can’t tell' : p.open ? `Over ${len(p.lo)}` : span(p.lo, p.hi);
function sync() {
  const u = U, q = u.q, show = u.step === 'show' && u.page < 0, read = u.page >= 0; u.el.className = 'pitm' + (read ? ' read' : show ? ' show' : ''); q('.pa').hidden = !read; q('.pc').hidden = !show; q('.pq').hidden = true; const T = q('.ph b'), s = q('.ph small'), B = q('.pb'); B.innerHTML = '';
  const but = (t, f, c) => { const b = document.createElement('button'); b.textContent = t; b.className = c || ''; b.onclick = f; B.append(b); return b; };
  if (read) { T.textContent = 'About this cut'; s.textContent = `${u.page + 1} of ${ABOUT.length}`; q('.pa').innerHTML = ABOUT[u.page]; but(u.page ? 'Before' : 'Close', () => { u.page--; sync(); }); but(u.page < ABOUT.length - 1 ? 'Next' : 'Done', () => { u.page = u.page < ABOUT.length - 1 ? u.page + 1 : -1; sync(); }, 'go'); return; }
  if (show) { const R = u.R, p = R.pit, m = R.top, tilt = Math.abs(R.k) * 100; T.textContent = 'Pit and mound'; s.textContent = tilt < 1.5 ? 'Old ground: about level' : `Old ground falls ${Math.round(tilt)}% ${R.dir}`;
    const cell = (v, t) => `<div><b>${v}</b><span>${t}</span></div>`; q('.pt').innerHTML = cell(size(p), 'Pit depth') + cell(size(m), 'Mound height') + (p && p.some ? cell(area(p.A - p.dA, p.A + p.dA), 'Soil missing in this cut') : '') + (m && m.some ? cell(area(m.A - m.dA, m.A + m.dA), 'Soil piled in this cut') : '') + (R.fell === 'no' ? cell('Not clear', 'Did it mix the soil?') : '') + (R.root ? cell(span(R.root.lo, R.root.hi), 'Top of the roots') : '');
    q('.pn').textContent = !(p && p.some) && !(m && m.some) ? 'Nothing here stands out from the old ground by more than the error, so the app cannot tell a pit or a mound.' : p && p.open && p.some || m && m.open && m.some ? 'Striped ground was not seen. It may hide a deeper floor or a higher top.' : R.up.some(v => Math.abs(v) > .005) ? 'You moved the old ground. Every size follows it.' : 'Drag a yellow end to move the old ground, or a white dot to read another place.';
    but('Measure again', again); if (!R.root) but('Add the roots', () => { u.step = 'r1'; sync(); }, 'go'); chart(); return; }
  [T.textContent, s.textContent] = SAY[u.step]; q('.pq').hidden = u.step !== 'q' && u.step !== 'snapped';
  if (u.step === 'q') { q('.pq').innerHTML = Object.values(FELL).map(f => `<button><b>${f[0]}</b><span>${f[1]}</span></button>`).join(''); Array.from(q('.pq').children).forEach((b, i) => { b.onclick = () => { u.fell = Object.keys(FELL)[i]; app.note('pit and mound: ' + u.fell); u.step = u.fell === 'snap' ? 'snapped' : 'a'; sync(); }; }); const w = document.createElement('button'); w.innerHTML = '<b>See how they wear down</b><span>The next 25 years</span>'; w.onclick = () => { u.close(); app.tool('fallen', 'loss'); }; q('.pq').append(w); return; }
  if (u.step === 'snapped') { q('.pq').innerHTML = '<p>A snapped tree leaves its roots in place, so it makes no pit and no mound. Its fall did not mix the soil.</p>'; but('Back', () => { u.step = 'q'; sync(); }); but('Close', () => u.close(), 'go'); return; }
  if (u.step === 'sweep') { u.end = but('Draw what it saw', finish); u.end.hidden = true; } else { u.set = but(u.step === 'r2' ? 'Mark the top' : 'Mark', mark, 'go'); if (u.step === 'b') but('Back', () => { u.A = null; u.step = 'a'; sync(); }); if (u.step === 'r1') but('No roots left', () => { u.step = 'show'; sync(); }); if (u.step === 'r2') but('Back', () => { u.step = 'r1'; sync(); }); }
}
// ---------- the picture ----------
function chart() {
  const u = U, c = u.q('canvas'), R = u.R, w = c.clientWidth, h = c.clientHeight; if (!w || !h) return; const r = Math.min(3, devicePixelRatio || 1); c.width = w * r; c.height = h * r; const g = c.getContext('2d'); g.scale(r, r); g.clearRect(0, 0, w, h);
  const zs = R.P.map(p => p.z).filter(z => z != null).concat([old(R, 0), old(R, R.L)], R.root ? [old(R, R.root.s) + R.root.h] : []), lo = Math.min(...zs), hi = Math.max(...zs), pad = 34, kx = (w - 16) / R.L, room = h - pad * 2, ky = Math.min(room / Math.max(.05, hi - lo), kx * Math.max(1, Math.min(5, Math.floor(room * .6 / Math.max(.05, hi - lo) / kx)))), times = ky / kx, X = s => 8 + s * kx, Y = z => h / 2 - (z - (lo + hi) / 2) * ky; u.X = s => (s - 8) / kx;
  const run = (part, col) => { if (!part || !part.some) return; g.fillStyle = col; g.beginPath(); let on = false; const S = R.P.filter(p => p.s >= part.l && p.s <= part.r && p.z != null); if (S.length < 2) return; S.forEach(p => { const y = Y(p.z); on ? g.lineTo(X(p.s), y) : g.moveTo(X(p.s), y); on = true; }); g.lineTo(X(S[S.length - 1].s), Y(old(R, S[S.length - 1].s))); g.lineTo(X(S[0].s), Y(old(R, S[0].s))); g.closePath(); g.fill(); };
  run(R.pit, 'rgba(224,72,48,.55)'); run(R.top, 'rgba(64,150,240,.6)');
  for (const [a, b] of R.G) { g.save(); g.beginPath(); g.rect(X(a), 16, X(b) - X(a), h - 32); g.clip(); g.strokeStyle = 'rgba(255,255,255,.28)'; g.lineWidth = 1; for (let x = X(a) - h; x < X(b); x += 9) { g.beginPath(); g.moveTo(x, h); g.lineTo(x + h, 0); g.stroke(); } g.restore(); }
  g.strokeStyle = '#f5f5f5'; g.lineWidth = 2.5; g.lineJoin = 'round'; let on = false, was = 0; g.beginPath(); for (const p of R.P) { if (p.z == null) continue; on && p.s - was <= HOLE ? g.lineTo(X(p.s), Y(p.z)) : g.moveTo(X(p.s), Y(p.z)); on = true; was = p.s; } g.stroke();
  g.strokeStyle = '#ffca28'; g.lineWidth = 2; g.setLineDash([7, 5]); g.beginPath(); g.moveTo(X(0), Y(old(R, 0))); g.lineTo(X(R.L), Y(old(R, R.L))); g.stroke(); g.setLineDash([]);
  const text = (t, x, y, col = '#f5f5f5') => { g.font = '13px system-ui,sans-serif'; const q = g.measureText(t).width; x = clamp(x - q / 2, 4, w - q - 4); g.fillStyle = 'rgba(18,18,18,.8)'; g.fillRect(x - 3, y - 12, q + 6, 16); g.fillStyle = col; g.fillText(t, x, y); };
  u.dots = []; for (const [k, p, t, dn] of [['pit', R.pit, 'Pit floor', 1], ['top', R.top, 'Mound top', -1]]) { if (!p || !p.some) continue; const x = X(p.s), y = Y(R.P[p.i].z); g.strokeStyle = '#fff'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x, Y(old(R, p.s))); g.lineTo(x, y); g.stroke(); g.fillStyle = '#fff'; g.strokeStyle = '#111'; g.lineWidth = 2; g.beginPath(); g.arc(x, y, 8, 0, 7); g.fill(); g.stroke(); text(t, x, y + (dn > 0 ? 25 : -15)); u.dots.push([k, x, y]); }
  u.ky = ky; for (const [k, s] of [['L0', 0], ['L1', R.L]]) { const x = clamp(X(s), 11, w - 11), y = Y(old(R, s)); g.fillStyle = '#ffca28'; g.strokeStyle = '#111'; g.lineWidth = 2; g.beginPath(); g.arc(x, y, 9, 0, 7); g.fill(); g.stroke(); u.dots.push([k, x, y]); }
  if (R.root) { const x = X(R.root.s), z = old(R, R.root.s); g.strokeStyle = '#c58b5a'; g.lineWidth = 5; g.beginPath(); g.moveTo(x, Y(z)); g.lineTo(x, Y(z + R.root.h)); g.stroke(); text('Roots', x, Math.max(14, Y(z + R.root.h) - 8), '#e2b48c'); }
  text('Old ground', X(0) + 40, Y(old(R, 0)) - 8, '#ffca28'); text(`${len(R.L)} long${times > 1.05 ? `, height drawn ${f2(times)} times larger` : ''}`, w / 2, h - 4, '#b4b4b4');
}
function drag(c) {
  let on = null, y0 = 0; const at = e => { const b = c.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; }; c.onpointerdown = e => { const [x, y] = at(e); let best = 44; on = null; for (const [k, a, b] of U.dots || []) { const d = Math.hypot(a - x, b - y); if (d < best) { best = d; on = k; } } y0 = y; if (on && c.setPointerCapture) c.setPointerCapture(e.pointerId); };
  c.onpointermove = e => { if (!on || !U || U.step !== 'show') return; const R = U.R; if (on[0] === 'L') { const i = +on[1], y = at(e)[1], up = R.up.slice(); up[i] = clamp(up[i] - (y - y0) / U.ky, -1, 1); y0 = y; const N = solve(R.A, R.B, null, up); if (N.no) return; N.root = R.root && { ...R.root, h: R.root.h + old(R, R.root.s) - old(N, R.root.s) }; if (N.root) { const d = N.root.h - R.root.h; N.root.lo = Math.max(0, R.root.lo + d); N.root.hi = Math.max(0, R.root.hi + d); } N.sc = R.sc; N.fell = R.fell; U.R = last = N; return sync(); }
    const s = clamp(U.X(at(e)[0]), 0, R.L), pick = { pit: R.pit && R.pit.s, top: R.top && R.top.s, [on]: s }, N = solve(R.A, R.B, pick, R.up); if (N.no || !N[on === 'pit' ? 'pit' : 'top'] || !N[on === 'pit' ? 'pit' : 'top'].some) return; N.root = R.root; N.sc = R.sc; N.fell = R.fell; U.R = last = N; sync(); }; c.onpointerup = c.onpointercancel = () => { on = null; };
}
// ---------- over the camera ----------
function draw(g) {
  const u = U; if (!u || u.page >= 0 || !/^(b|sweep|r1|r2)$/.test(u.step)) return; const at = (p, z) => app.project(p.x, p.y, z), dot = (q, col, r, ring) => { if (!q) return; g.beginPath(); g.arc(q[0], q[1], r, 0, 7); g.fillStyle = col; g.fill(); g.strokeStyle = ring || '#111'; g.lineWidth = 2; g.stroke(); };
  if (u.step === 'r1' || u.step === 'r2') { if (u.foot && u.step === 'r2') { const a = at(u.foot, u.foot.z), b = u.now && u.now.ok && at(u.foot, u.now.z); if (a && b) { g.strokeStyle = '#ffca28'; g.lineWidth = 4; g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.stroke(); } dot(a, '#fff', 7); } return; }
  const A = u.A, B = u.step === 'b' ? u.now && u.now.x != null && u.now.L ? u.now : null : u.B; if (!B) return dot(at(A, A.z), '#fff', 8);
  const n = Math.max(4, Math.round(Math.hypot(B.x - A.x, B.y - A.y) / .25)), za = app.elev(A.x, A.y), zb = app.elev(B.x, B.y); let was = null; g.setLineDash([8, 6]); g.strokeStyle = '#ffca28'; g.lineWidth = 3; g.beginPath(); for (let i = 0; i <= n; i++) { const t = i / n, p = app.project(A.x + (B.x - A.x) * t, A.y + (B.y - A.y) * t, za + (zb - za) * t); if (p) was ? g.lineTo(...p) : g.moveTo(...p); was = p; } g.stroke(); g.setLineDash([]);
  if (u.step === 'sweep') for (let i = 0; i <= n; i++) { const t = i / n, x = A.x + (B.x - A.x) * t, y = A.y + (B.y - A.y) * t, ok = saw(x, y), p = app.project(x, y, app.elev(x, y)); dot(p, ok ? '#7CFF5B' : 'rgba(18,18,18,.5)', ok ? 6 : 7, ok ? '#111' : '#ffb02e'); }
  dot(at(A, za), '#fff', 8); dot(at(B, zb), '#fff', 8);
}
function look(t) {
  const u = U; if (!u) return; if (!/^(show|q|snapped)$/.test(u.step)) stay(t); if (u.page < 0 && !/^(show|q|snapped)$/.test(u.step)) {
    if (u.step === 'sweep') { if (t - (u.tt || 0) > 300) { u.tt = t; const { P } = walkLine(u.A, u.B), ok = P.filter(p => p.z != null).length / P.length, done = !holes(P).length && P[0].z != null && P[P.length - 1].z != null, late = performance.now() - u.t0; u.ok = ok; u.end.hidden = !(ok > .4 && late > 8000) || done; if (done) return finish();
      if (!follows() || late > SLOW && ok < .2) u.q('.ph small').textContent = 'The camera cannot follow this ground. More light and slower steps help.'; else u.q('.ph small').textContent = SAY.sweep[1]; } if (app.cue) { const e = Math.asin(clamp(app.V.f[2], -1, 1)) * 180 / Math.PI, k = e > -24 ? 'down' : e < -66 ? 'up' : 'ok'; app.cue(k, { down: 'Tilt down', up: 'Tilt up', ok: '' }[k], u.ok); } }
    else { const p = u.now = aim(); if (u.set) u.set.disabled = !p.ok; if (app.cue) app.cue(p.ok ? 'ok' : p.k || (u.step === 'r2' ? 'up' : 'in'), p.cue || ''); } }
  u.raf = requestAnimationFrame(look);
}
function open() {
  if (!document.getElementById('pitm-css')) { const s = document.createElement('style'); s.id = 'pitm-css'; s.textContent = CSS; document.head.append(s); }
  const rs = () => { if (U && U.step === 'show') chart(); }, page = app.full('pit and mound', () => { cancelAnimationFrame(U && U.raf); removeEventListener('resize', rs); U = null; }), el = document.createElement('div'); el.className = 'pitm'; page.el.append(el); addEventListener('resize', rs);
  el.innerHTML = '<div class="ph"><div><b></b><small></small></div><button class="pi" aria-label="About and sources">i</button><button class="px" aria-label="Close">&times;</button></div><div class="pg"></div><div class="pc" hidden><canvas></canvas><div class="pt"></div><div class="pn"></div></div><div class="pa" hidden></div><div class="pq" hidden></div><div class="pb"></div>';
  const q = s => el.querySelector(s); U = { el, q, step: 'q', page: -1, close: () => page.close() }; q('.px').onclick = () => page.close(); q('.pi').onclick = () => { U.page = U.page < 0 ? 0 : -1; sync(); }; drag(q('canvas'));
  if (last && last.sc === app.S) { U.R = last; U.step = 'show'; } sync(); U.raf = requestAnimationFrame(look);
}
return { open, draw, peek: () => U, solve };
};
