/* Terrafirmalog: a leaf pile. How leaves fall, move downhill and rot, how deep the leaf layer should get in the pile
   and under the trees, and what the moving leaves take from the soil over a tree's life.
   Every value is measured in the study named in SRC, or calculated from those. README: soil-ar-time/README-leaves.md */
(self.soilMods = self.soilMods || {}).leaves = app => {
'use strict';
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, f2 = v => v >= 100 ? Math.round(v).toLocaleString('en-US') : String(+v.toPrecision(2)), span = (a, b) => f2(a) === f2(b) ? f2(a) : `${f2(a)} to ${f2(b)}`, esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
// ---------- measured values: [low, high] ----------
const FALL = [342, 398];                        // leaves, dry g per m2 a year (Oak Ridge, three hardwood forests)
const MOVE = [.01, .24];                        // share of the leaves within 20 m uphill that moves down in a year (Ohio)
const FAR = 20;                                 // m, the farthest a leaf was seen to travel (same study)
const ROT = [.29, .47];                         // decay rate, per year (Illinois low; Holly Springs, Mississippi high)
const DENS = [.02, .09];                        // leaf layer, g per cm3 (Goodwin Creek, Mississippi)
const OCT = .75, SPRING = .8;                   // share that falls in October (Missouri); share that moves January to April (Ohio)
const EL = [['K', 'Potassium', 1.5, 1.8], ['P', 'Phosphorus', .205, .215], ['Ca', 'Calcium', 3.82, 4.58], ['Mg', 'Magnesium', .68, .77], ['N', 'Nitrogen', 2.7, 3.04]];      // g per m2 a year in fallen leaves (Oak Ridge)
const MON = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'], YEARS = 15;
const SRC = [
  ['Leaf fall: 342 to 398 g of dry leaves per square metre a year in three hardwood forests at Oak Ridge, Tennessee. An oak and hickory forest in Missouri had 349. The potassium, phosphorus, calcium, magnesium and nitrogen in the fallen leaves come from the same Oak Ridge study. Its climate and trees are close to ours, but its rock is dolomite, so calcium may be lower here. The scan is hard to read in places.', 'Grizzard, Henderson and Clebsch, Walker Branch', 'https://www.osti.gov/servlets/purl/7366129'],
  ['When leaves fall: 75% fell in October in Missouri. At Oak Ridge the peak ran from late October to mid November, by kind of tree. The picture uses October.', 'Rochow 1974', 'https://scispace.com/papers/litter-fall-relations-in-a-missouri-forest-4ojoeu0kt2'],
  ['How leaves move: in an Ohio valley, 14 to 24% of the leaves that fell within 20 m uphill moved down on dry oak ground, and 1 to 8% on moist ground. About 80% of this was from January to April. Used here because it is the only hardwood study found that measured the yearly amount. No study near Memphis was found. In southern Illinois, wind also moved oak leaves downhill quickly.', 'Boerner and Kooser 1989', 'https://scispace.com/papers/leaf-litter-redistribution-among-forest-patches-within-an-451msgrg43'],
  ['How fast leaves rot: 0.33 to 0.47 per year for southern red oak at Holly Springs, Mississippi (calculated from 70 to 78% left after 277 days). Missouri had 0.35 and white oak in southern Illinois 0.29.', 'Rietl and Jackson 2012', 'https://doi.org/10.1016/j.soilbio.2012.03.008'],
  ['Weight of the leaf layer: 0.02 to 0.09 g per cubic centimetre under old oaks on loess at Goodwin Creek, Mississippi. The layer there was 2 to 3 cm deep in most profiles.', 'Harden and others 1999', 'https://pubs.usgs.gov/of/1999/of99-319/Miss_Soil.txt'],
  ['Check: the leaf layer measured at Holly Springs was 1.1 to 5.4 cm deep. The depth calculated here for under the trees covers that range.', 'Rietl and Jackson 2012', 'https://doi.org/10.1016/j.soilbio.2012.03.008'],
  ['Check: moving leaves took 4.5 to 5.7 kg of nitrogen and 0.3 to 0.5 kg of phosphorus per hectare a year from the ridges in Ohio. The high ends calculated here are 7.3 and 0.52.', 'Boerner and Kooser 1989', 'https://scispace.com/papers/leaf-litter-redistribution-among-forest-patches-within-an-451msgrg43']];
const LEAD = {
  pile: ['The leaf layer stops growing when the leaves that rot in a year equal the leaves that arrive. Depth = leaves arriving ÷ rate of rotting ÷ weight of the layer.', 'Stand at the pile. The app reads the slope above you from the topography. Leaves are counted from as far as 20 m uphill, or to the top if it is closer.', 'Pace the width of the pile, across the direction the leaves come from. Then measure its depth with a ruler and compare. A deeper pile means leaves come from farther away, or rot more slowly. A shallow one may be young, or washed or raked away.'],
  year: ['Bars show when each step happens. The yearly mass is on the right. Rotting is drawn even through the year, because no monthly rate was found for this area.', 'Leaves can also move in the fall. In Luxembourg most moved from October to December.'],
  tree: ['Leaves carry elements that the roots took from the soil. Leaves that rot under the tree give them back. Leaves that move away do not.', 'The high end treats the crown as this wide all its life. The low end lets it widen evenly from zero, which gives one third of the ground covered. The leaf fall of a closed forest is used for one tree.', 'This is not the net loss from the soil. Dust, rain and dissolving minerals put some back. Wood, seeds and water flow are not counted.'] };
const CSS = `#leafpile{position:fixed;left:0;right:0;top:0;bottom:0;background:#121212;color:#f5f5f5;display:flex;flex-direction:column;overflow:hidden;touch-action:none;font-size:15px;line-height:1.3;padding:env(safe-area-inset-top,0px) 0 env(safe-area-inset-bottom,0px);-webkit-user-select:none;user-select:none}
#leafpile button{min-height:44px;color:#d6d6d6}#leafpile .h{flex:none;display:flex;align-items:center;padding:4px 4px 0 16px}#leafpile .h div{flex:1;min-width:0}#leafpile .h b,#leafpile .h small{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}#leafpile .h b{font-size:18px;font-weight:600}#leafpile .h small{color:#a3a3a3;font-size:13px}#leafpile .h button{flex:none;width:44px;font-size:26px;line-height:1}#leafpile .h .i{font:italic 600 18px Georgia,serif}
#leafpile .c{flex:1;min-height:0;position:relative}#leafpile canvas{position:absolute;left:0;top:0;width:100%;height:100%;display:block}
#leafpile .s{flex:none;padding:4px 16px 0;height:64px;overflow:hidden}#leafpile .s b{display:block;font-size:min(17px,4.3vw);font-weight:600;white-space:nowrap}#leafpile .s span{display:block;color:#c4c4c4;font-size:13.5px}
#leafpile .e{flex:none;display:flex;align-items:center;padding:0 12px}#leafpile .e b{flex:1;text-align:center;font-size:15px;font-weight:600}#leafpile .e button{flex:none;width:52px;font-size:24px;line-height:1}#leafpile .e button:disabled{opacity:.25}
#leafpile .n{flex:none;display:flex;border-top:1px solid rgba(255,255,255,.14)}#leafpile .n button{flex:1;height:50px;font-size:14.5px}#leafpile .n button[aria-pressed=true]{color:#fff;font-weight:600;box-shadow:inset 0 2px #fff}
#leafpile .a{position:absolute;left:0;right:0;top:0;bottom:0;background:#121212;z-index:2;padding:4px 16px;overflow:hidden}#leafpile .a p{margin:0 0 12px;line-height:1.42}#leafpile .a a{color:#fff;display:block;font-size:13px}#leafpile .p{flex:none;display:flex;justify-content:center;align-items:center;gap:18px;color:#a3a3a3;height:48px}#leafpile .p button{width:56px;font-size:26px}#leafpile .p button:disabled{opacity:.25}#leafpile [hidden]{display:none!important}`;
const INK = '#f5f5f5', MUT = '#b4b4b4', LEAF = '#d98a3d', PALE = 'rgba(217,138,61,.35)', DOWN = '#f0c060', ROTC = '#8a9a5b';
let U = null;

// ---------- the ground above the student ----------
function uphill() {
  const e = app.eye, z = (x, y) => app.elev(x, y), gx = (z(e.x + 5, e.y) - z(e.x - 5, e.y)) / 10, gy = (z(e.x, e.y + 5) - z(e.x, e.y - 5)) / 10, m = Math.hypot(gx, gy); if (!(m > 0)) return { len: 0, deg: 0 };
  let len = 0, last = z(e.x, e.y), x = e.x, y = e.y; const z0 = last; for (let d = 2.5; d <= FAR; d += 2.5) { x += gx / m * 2.5; y += gy / m * 2.5; const q = z(x, y); if (!(q > last)) break; last = q; len = d; }
  return { len, deg: Math.atan2(len ? last - z0 : 0, len || 1) * 180 / Math.PI };
}
// ---------- the leaf layer: dry g per m2, month by month from bare ground ----------
// c: 0 thin case, 1 thick case. Under the trees leaves leave; in the pile they arrive.
const fallIn = m => m === 9 ? OCT : (1 - OCT) / 11, moveIn = m => m < 4 ? SPRING / 4 : (1 - SPRING) / 8;
function grow(c, len, wide) {
  const F = FALL[c], k = ROT[1 - c], up = [[0, 0]], a = Math.exp(-k / 12); let s = 0, p = 0;
  for (let i = 0; i < YEARS * 12; i++) { const m = (i + 9) % 12; s = Math.max(0, s * a + F * fallIn(m) - F * MOVE[1 - c] * moveIn(m)); p = p * a + F * fallIn(m) + F * MOVE[c] * len / wide * moveIn(m); up.push([s, p]); }
  return up;                                    // starts in October
}
const deep = (g, c) => g / 1e4 / DENS[1 - c];   // cm
// how many times deeper the pile is than the layer under the trees: the same leaves, rot and weight on both sides
const ratio = (len, wide) => MOVE.map(f => (1 + f * len / wide) / (1 - f));
const steady = (len, wide) => [0, 1].map(c => { const F = FALL[c], k = ROT[1 - c]; return [deep(F * (1 - MOVE[1 - c]) / k, c), deep(F * (1 + MOVE[c] * len / wide) / k, c)]; });

// ---------- page ----------
function open(from) {
  if (!document.getElementById('leafpile-css')) { const s = document.createElement('style'); s.id = 'leafpile-css'; s.textContent = CSS; document.head.append(s); }
  const page = app.full('leaf pile', () => { if (U) { cancelAnimationFrame(U.raf); removeEventListener('resize', U.rs); U = null; } }), el = document.createElement('div'); el.id = 'leafpile';
  el.innerHTML = `<div class="h"><div><b>Leaf pile</b><small></small></div><button class="i" aria-label="About and sources">i</button><button class="q" aria-label="Close">&times;</button></div><div class="c"><canvas></canvas><div class="a" hidden></div></div><div class="p" hidden><button aria-label="Page before">&lsaquo;</button><span></span><button aria-label="Next page">&rsaquo;</button></div><div class="s"><b></b><span></span></div><div class="e e1"><button aria-label="Less">&lsaquo;</button><b></b><button aria-label="More">&rsaquo;</button></div><div class="e e2"><button aria-label="Less">&lsaquo;</button><b></b><button aria-label="More">&rsaquo;</button></div><div class="n"><button data-k="pile">Depth</button><button data-k="year">Timing</button><button data-k="tree">Elements</button></div>`;
  page.el.append(el); const q = s => el.querySelector(s); U = { page, el, q, tab: 'pile', wide: 2, crown: clamp(Math.round(from && from.crown || 10), 2, 30), age: clamp(Math.round((from && from.age || 80) / 10) * 10, 10, 300), up: uphill(), t: 0, dots: [], pg: 0 };
  U.sure = !!(from && from.crown); const step = (n, i, f) => { q(n).children[i].onclick = () => { f(); sync(); }; };
  step('.e1', 0, () => { if (U.tab === 'pile') U.wide = Math.max(1, U.wide - 1); else U.crown = Math.max(2, U.crown - 1); log(); }); step('.e1', 2, () => { if (U.tab === 'pile') U.wide = Math.min(10, U.wide + 1); else U.crown = Math.min(30, U.crown + 1); log(); });
  step('.e2', 0, () => { U.age = Math.max(10, U.age - 10); log(); }); step('.e2', 2, () => { U.age = Math.min(300, U.age + 10); log(); });
  Array.from(q('.n').children).forEach(b => { b.onclick = () => { U.tab = b.dataset.k; U.about = false; U.t = 0; app.note('leaf pile: ' + U.tab); sync(); }; }); q('.q').onclick = () => page.close(); q('.i').onclick = () => { U.about = !U.about; sync(); };
  U.rs = () => { U.box = null; if (U.about) about(0); }; addEventListener('resize', U.rs); sync(); U.raf = requestAnimationFrame(tick);
}
const log = () => { if (U.tab === 'tree') U.sure = true; app.note(`leaf pile: ${U.tab === 'pile' ? 'width ' + U.wide : 'crown ' + U.crown + ', age ' + U.age}`); };
function sync() {
  const u = U, q = u.q, p = u.tab === 'pile', t = u.tab === 'tree', ab = !!u.about; Array.from(q('.n').children).forEach(b => b.setAttribute('aria-pressed', String(!ab && b.dataset.k === u.tab)));
  q('.a').hidden = q('.p').hidden = !ab; q('.s').hidden = ab; q('.e1').hidden = ab || !(p || t); q('.e2').hidden = ab || !t; q('.e1 b').textContent = p ? `Pile is ${u.wide} m wide` : `Crown is ${u.crown} m wide`; q('.e2 b').textContent = `Tree is ${u.age} years old`;
  q('.h small').textContent = ab ? 'How this works, and sources' : p ? 'Stand at the pile' : t ? u.sure ? 'What moving leaves take away' : 'Example tree. Set your crown and age.' : 'One year of leaves';
  const lo = p ? 1 : 2, hi = p ? 10 : 30, v = p ? u.wide : u.crown; q('.e1').children[0].disabled = v <= lo; q('.e1').children[2].disabled = v >= hi; q('.e2').children[0].disabled = u.age <= 10; q('.e2').children[2].disabled = u.age >= 300;
  u.runs = [0, 1].map(c => grow(c, u.up.len, u.wide)); u.box = null; words(); if (ab) about(0);
}
function words() {
  const u = U; let a = '', b = ''; if (u.tab === 'pile') { const r = ratio(u.up.len, u.wide); a = u.up.len ? `Pile: ${span(r[0], r[1])} times as deep` : 'No slope above you'; b = u.up.len ? `Leaves come from ${f2(u.up.len)} m uphill, a slope of ${Math.round(u.up.deg)}°. Calculated.` : 'Leaves leave a hilltop more than they arrive. Try the foot of a slope.'; }
  else if (u.tab === 'year') { a = `${span(FALL[0], FALL[1])} g of leaves per m² a year`; b = `Of these, ${span(FALL[0] * MOVE[0], FALL[1] * MOVE[1])} g move downhill. The rest rot in place.`; }
  else { const e = took(EL[0]); a = `${u.sure ? 'Potassium moved away' : 'Example tree'}: ${mass(e.away)}`; b = u.sure ? `In ${u.age} years, under one tree. Calculated from measured leaves.` : `Potassium moved away in ${u.age} years. Set your own tree below.`; }
  u.q('.s b').textContent = a; u.q('.s span').textContent = b;
}
const took = e => { const A = Math.PI * U.crown * U.crown / 4, lo = A / 3 * U.age * e[2] / 1000, hi = A * U.age * e[3] / 1000; return { all: [lo, hi], away: [lo * MOVE[0], hi * MOVE[1]] }; };      // kg
const mass = ([a, b]) => b < 1 ? `${span(a * 1000, b * 1000)} g` : a < .1 ? `${f2(a * 1000)} g to ${f2(b)} kg` : `${span(a, b)} kg`;
function tick(now) {
  if (!U) return; const u = U, dt = Math.min(60, now - (u.last || now)); u.last = now; if (!u.about) { u.t += dt / 1000; paint(dt); } u.raf = requestAnimationFrame(tick);
}
const say = (g, s, x, y, o) => { o = o || {}; g.font = `${o.b ? 600 : 400} ${o.s || 13}px -apple-system,"Segoe UI",Roboto,Helvetica,Arial,sans-serif`; g.textAlign = o.a || 'left'; g.fillStyle = o.c || INK; g.fillText(s, x, y); };
const hs = (i, m) => { const v = Math.sin(i * 127.1 + m * 311.7) * 43758.5453; return v - Math.floor(v); };
function paint(dt) {
  const u = U, c = u.q('canvas'); if (!u.box) { const r = c.parentNode.getBoundingClientRect(), k = Math.min(2, self.devicePixelRatio || 1); c.width = Math.round(r.width * k); c.height = Math.round(r.height * k); u.box = { w: r.width, h: r.height, k }; }
  const g = c.getContext('2d'), { w, h, k } = u.box; g.setTransform(k, 0, 0, k, 0, 0); g.clearRect(0, 0, w, h); if (w < 40 || h < 40) return; ({ pile, year, tree })[u.tab](g, w, h, dt);
}
// ---------- depth: the hillslope above, the two leaf layers below ----------
function pile(g, w, h, dt) {
  const u = U, all = YEARS * 12, i = Math.min(all, u.t * 9), idx = Math.floor(i), m = (idx + 9) % 12, yr = Math.floor(idx / 12) + 1, len = u.up.len, H1 = Math.round(h * .5); if (u.t * 9 > all + 27) u.t = 0;
  say(g, idx >= all ? `After ${YEARS} years` : `Year ${yr}, ${MON[m]}`, w / 2, 18, { a: 'center', b: 1, s: 15 });
  // the slope at its true angle, tree uphill on the left, pile at the foot
  const x0 = 16, xf = w * .66, x1 = w - 12, rise = clamp(Math.tan(u.up.deg * Math.PI / 180) * (xf - x0), 0, H1 * .42), yf = H1 - 20, gy = x => x < xf ? yf - rise * (xf - x) / (xf - x0) : yf;
  g.fillStyle = '#6d5c48'; g.beginPath(); g.moveTo(0, gy(x0) - (len ? rise * x0 / (xf - x0) : 0)); g.lineTo(xf, yf); g.lineTo(w, yf); g.lineTo(w, H1 - 4); g.lineTo(0, H1 - 4); g.closePath(); g.fill();
  const S = Math.min(1, H1 / 230); [.1, .34, .58].forEach((f, q) => { const x = w * f, y = gy(x), t = (74 + 10 * hs(q, 2)) * S; g.fillStyle = '#7a6248'; g.fillRect(x - 3, y - t * .6, 6, t * .6 + 2); const full = m >= 3 && m <= 8 ? 1 : m === 9 ? .55 : .12; g.globalAlpha = .25 + .65 * full; g.fillStyle = m === 9 ? '#c98a3a' : full < .2 ? '#6f6a60' : '#5f8a4e'; g.beginPath(); g.ellipse(x, y - t * .78, 24 * S + 4, 26 * S, 0, 0, 7); g.fill(); g.globalAlpha = 1; });
  const ph = clamp((u.runs[1][idx][1]) / u.runs[1][all][1], 0, 1) * 18 * S + (idx ? 2 : 0); g.fillStyle = LEAF; g.beginPath(); g.moveTo(xf - 12, yf + 1); g.quadraticCurveTo(xf + (x1 - xf) * .35, yf - ph * 2, x1, yf + 1); g.closePath(); g.fill();
  if (idx < all) { if (m === 9 && u.dots.length < 60) for (let q = 0; q < 3; q++) { const f = [.1, .34, .58][Math.floor(Math.random() * 3)], x = w * f + (Math.random() - .5) * 48 * S; u.dots.push({ x, y: gy(x) - (40 + 40 * Math.random()) * S, k: 0 }); } if (m < 4 && len && u.dots.length < 60 && Math.random() < .5) u.dots.push({ x: x0 + Math.random() * (xf - x0), y: 0, k: 1, a: 0 }); }
  u.dots = u.dots.filter(d => { if (d.k) { d.x += dt * .07; d.a += dt; d.y = gy(d.x) - 3 - Math.abs(Math.sin(d.a / 90 + d.x)) * 5; if (d.x > xf + 14 || d.a > 1500) return false; } else { d.y += dt * .05; d.x += Math.sin(d.y / 7) * .5; if (d.y > gy(d.x)) return false; } g.fillStyle = d.k ? DOWN : LEAF; g.beginPath(); g.ellipse(d.x, d.y, 3.2, 1.9, d.x / 5, 0, 7); g.fill(); return true; });
  say(g, 'Leaves fall', w * .34, H1 - 7, { a: 'center', s: 12, c: m === 9 && idx < all ? INK : '#cbbfae' }); say(g, 'Pile: you', (xf + x1) / 2, H1 - 7, { a: 'center', s: 12, c: INK });
  // the two layers, same scale, with a ruler
  const end = steady(len, u.wide), top = Math.max(end[1][0], end[1][1]), y0 = h - 30, T = H1 + 26, k = (y0 - T) / top, st = [.5, 1, 2, 5, 10, 20, 50, 100].find(v => v * k > 22) || 100, cw = Math.min(86, w * .22), cx = [w * .36, w * .72];
  for (let v = 0; v <= top + 1e-6; v += st) { const y = y0 - v * k; g.strokeStyle = 'rgba(255,255,255,.14)'; g.lineWidth = 1; g.beginPath(); g.moveTo(40, y); g.lineTo(w - 12, y); g.stroke(); say(g, f2(v), 34, y + 4, { s: 12, c: MUT, a: 'right' }); } say(g, 'cm', 34, T - 10, { s: 12, c: MUT, a: 'right' });
  ['Under the trees', 'In the pile'].forEach((n, s) => { const lo = deep(u.runs[0][idx][s], 0), hi = deep(u.runs[1][idx][s], 1), x = cx[s] - cw / 2; g.fillStyle = PALE; g.fillRect(x, y0 - hi * k, cw, hi * k); g.fillStyle = LEAF; g.fillRect(x, y0 - lo * k, cw, lo * k); g.fillStyle = '#5a4634'; g.fillRect(x, y0, cw, 8); say(g, `${span(lo, hi)} cm`, cx[s], Math.max(T - 4, y0 - hi * k - 6), { a: 'center', b: 1, s: 14 }); say(g, n, cx[s], h - 7, { a: 'center', s: 13, c: '#d6d6d6' }); });
}
// ---------- timing: when each step happens, and the mass a year ----------
function year(g, w, h) {
  const u = U, x0 = 16, cw = (w - 32) / 12, now = (u.t * 1.6) % 12, im = Math.floor(now), rows = [['Leaves fall', LEAF, fallIn, FALL], ['Leaves move downhill', DOWN, moveIn, [FALL[0] * MOVE[0], FALL[1] * MOVE[1]]], ['Leaves rot', ROTC, () => 1 / 12, [FALL[0] * (1 - MOVE[1]), FALL[1] * (1 - MOVE[0])]]], top = 6, H = (h - 30 - top) / 3;
  g.fillStyle = 'rgba(255,255,255,.08)'; g.fillRect(x0 + im * cw, top, cw, h - top - 6);
  rows.forEach((r, i) => { const y = top + H * i, b = y + H - 8, full = Math.max(10, H - 52); say(g, r[0], x0, y + 18, { b: 1, s: 14 }); say(g, `${span(r[3][0], r[3][1])} g per m² a year`, w - 16, y + 18, { a: 'right', s: 13, c: '#d6d6d6' }); const mx = Math.max(...MON.map((_, m) => r[2](m)));
    for (let m = 0; m < 12; m++) { const v = r[2](m) / mx * (i === 2 ? .35 : 1) * full; g.globalAlpha = m === im ? 1 : .62; g.fillStyle = r[1]; g.fillRect(x0 + m * cw + 2, b - v, cw - 4, v); g.globalAlpha = 1; } g.strokeStyle = 'rgba(255,255,255,.25)'; g.beginPath(); g.moveTo(x0, b + .5); g.lineTo(w - 16, b + .5); g.stroke(); });
  MON.forEach((n, m) => say(g, n[0], x0 + (m + .5) * cw, h - 12, { a: 'center', s: 13, b: m === im, c: m === im ? INK : MUT }));
}
// ---------- elements over the tree's life ----------
function tree(g, w, h) {
  const u = U, R = EL.map(e => ({ n: e[1], ...took(e) })), mx = Math.max(...R.map(r => r.all[1])), top = 26, H = (h - top - 6) / 5, x0 = 16, W = w - 32, sq = v => Math.sqrt(v / mx) * W;
  g.fillStyle = 'rgba(255,255,255,.2)'; g.fillRect(x0, 6, 10, 10); say(g, 'In all its leaves', x0 + 15, 15, { s: 12, c: '#d6d6d6' }); g.fillStyle = DOWN; g.fillRect(w / 2 + 6, 6, 10, 10); say(g, 'Moved away', w / 2 + 21, 15, { s: 12, c: '#d6d6d6' });
  R.forEach((r, i) => { const y = top + H * i, bh = clamp(H - 30, 6, 26), yb = y + 22; say(g, r.n, x0, y + 16, { b: 1, s: 14 }); say(g, mass(r.away), w - 16, y + 16, { a: 'right', s: 13.5, b: 1, c: DOWN }); g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(x0, yb, sq(r.all[1]), bh); g.fillStyle = 'rgba(255,255,255,.2)'; g.fillRect(x0, yb, sq(r.all[0]), bh); g.fillStyle = 'rgba(240,192,96,.45)'; g.fillRect(x0, yb, sq(r.away[1]), bh); g.fillStyle = DOWN; g.fillRect(x0, yb, Math.max(1.5, sq(r.away[0])), bh); if (bh >= 14) say(g, mass(r.all), x0 + W - 6, yb + bh / 2 + 4.5, { a: 'right', s: 12, c: '#d6d6d6' }); });
}
function about(at) {
  const u = U, box = u.q('.a'), P = u.q('.p'), use = { pile: [2, 3, 0, 4, 5], year: [0, 1, 2, 3], tree: [0, 2, 6] }[u.tab], L = LEAD[u.tab].concat(u.tab === 'tree' ? ['Bar lengths use a square root scale, so that small amounts can be seen.'] : []).map(t => `<p>${esc(t)}</p>`).concat(use.map(i => `<p>${esc(SRC[i][0])}<a href="${SRC[i][2]}" target="_blank" rel="noopener">${esc(SRC[i][1])}</a></p>`));
  box.innerHTML = ''; const pages = [[]], hMax = box.clientHeight - 8, m = document.createElement('div'); box.append(m); L.forEach(p => { m.insertAdjacentHTML('beforeend', p); if (m.offsetHeight > hMax && pages[pages.length - 1].length) { pages.push([]); m.innerHTML = p; } pages[pages.length - 1].push(p); });
  const show = i => { u.pg = i; m.innerHTML = pages[i].join(''); P.children[1].textContent = `${i + 1} of ${pages.length}`; P.children[0].disabled = !i; P.children[2].disabled = i === pages.length - 1; }; P.children[0].onclick = () => show(u.pg - 1); P.children[2].onclick = () => show(u.pg + 1); show(clamp(at, 0, pages.length - 1));
}
return { open, core: { grow, steady, ratio, deep, uphill, took, YEARS }, peek: () => U };
};
