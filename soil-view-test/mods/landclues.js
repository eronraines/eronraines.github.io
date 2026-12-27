/* Terrafirmalog: "Soil-landscape clues" (tool id landclues). Teaches a student to predict the soil from the land before augering:
   where rain goes, height above the low ground, wild trees, signs on the ground, then a claim to say out loud.
   Every count comes from USDA lab pits or US Forest Service plots. Nothing leaves the phone. README, sources, tests: soil-ar/land-clues/README.md */
(self.soilMods = self.soilMods || {}).landclues = app => {
'use strict';
const AREAS = /^(TN157|TN047|TN167|MS033|AR035)$/;      // Shelby, Fayette, Tipton, DeSoto, Crittenden
// 213 USDA lab pits in the loess belt: height above the lowest ground within 300 m (m, up to), pits, mostly gray by 50 cm, no Bt horizon
const PITS = [[2, 55, 29, 43], [5, 39, 12, 14], [10, 41, 2, 15], [Infinity, 78, 1, 16]];
// 733 US Forest Service plots, hills east of the river: score (creek bottom kinds minus hill kinds), hill plots, creek bottom plots
const SCORE = { low: [393, 8], mid: [167, 46], high: [21, 98] };
// w = creek bottom kind, h = hill kind, 0 = grows in both, so it does not count
const TREES = [['American beech', 'h'], ['Baldcypress', 'w'], ['Black cherry', 'h'], ['Black oak', 'h'], ['Black willow', 'w'], ['Blackjack oak', 'h'], ['Boxelder', 'w'], ['Cottonwood', 'w'], ['Dogwood', 'h'], ['Green ash', 'w'], ['Hophornbeam', 'h'], ['Mockernut hickory', 'h'], ['Post oak', 'h'], ['Red maple', 0], ['Redcedar', 'h'], ['River birch', 'w'], ['Sassafras', 'h'], ['Scarlet oak', 'h'], ['Shortleaf pine', 'h'], ['Silver maple', 'w'], ['Southern red oak', 'h'], ['Sugarberry', 'w'], ['Swamp chestnut oak', 'w'], ['Sweetgum', 0], ['Sycamore', 'w'], ['Water oak', 0], ['White oak', 'h'], ['Willow oak', 'w']];
const SIGNS = [['water', 'Standing water', 'Water enters slowly, or the water table is near. Expect gray near the top.'], ['cray', 'Crayfish chimneys', 'The water table comes near the surface in the wet season. Gray mud came from gleyed soil.'], ['crack', 'Wide cracks', 'Clay that shrinks as it dries. Sharkey does this.'], ['mud', 'Mud lines on trunks', 'Floods still add silt. Expect a young soil with no Bt horizon.'], ['bank', 'Gully or bare bank', 'Hill soil was lost. The B horizon or sand may be at the surface.'], ['fill', 'Brick or fill', 'No natural soil series fits here. Try another spot.']];
const WATER = [['off', 'It runs off'], ['through', 'It soaks in and drains'], ['collect', 'It collects here']];
const PLACE = { u: 'Hill, ridge or high flat', c: 'Creek bottom', r: 'Mississippi floodplain' };
const EXPECT = {
  u: ['Memphis, Loring or Grenada', 'Brown soil, stickier below. Only a fragipan separates Memphis from Loring.', 'Gray soil near the top'],
  f: ['Grenada, Calloway or Henry', 'A fragipan that holds water. The higher the gray starts, the wetter the soil.', 'Brown soil to 1 m with no fragipan'],
  c: ['Waverly, Falaya, Collins or Vicksburg', 'Silt with no Bt horizon. The depth to gray separates these four.', 'Much stickier soil below 25 cm'],
  r: ['Robinsonville, Commerce or Sharkey', 'Sand or silt on a natural levee, clay in a backswamp.', 'Stickier soil below, or a fragipan'],
};
const INFO = `<p>This is an untested guide. Nobody has tried it in the field yet. It gives a group of soils to expect, never a name.</p><p>Measured by the app: slope and height, from lidar. Height is taken above the lowest ground within 300 m. The range covers how well the app knows your spot.</p><p>Pit counts: 213 USDA lab pits in the loess belt. Their heights came from coarser 30 m elevation data, so a height near a limit can fall in either group.</p><p>Tree counts: 733 US Forest Service plots within 200 km, in the hills east of the river. Creek bottom kinds minus hill kinds gives the score. Wet high flats fool it. It was not tested on the Mississippi floodplain. <a href="https://apps.fs.usda.gov/fia/datamart" target="_blank" rel="noopener">Forest Service data</a></p><p>Ground signs come from USDA soil descriptions and published studies. They were not tested against pits.</p><p>The clues are shown one by one. No test has shown how often they are right together.</p><p><a href="https://github.com/ncss-tech/OSDRegistry" target="_blank" rel="noopener">USDA descriptions</a></p>`;
const CSS = '.lcs{display:grid;grid-template-columns:1fr 1fr;gap:6px;margin:4px 0}.lcs button{min-height:44px;padding:4px 8px;border-radius:12px;background:transparent;color:inherit;border:1px solid rgba(255,255,255,.4);font:400 15px inherit;line-height:1.15}.lcs button[aria-pressed=true]{background:#f5f5f5;color:#111;font-weight:600}#panel .lcq{margin:0 0 6px;font-size:17px;font-weight:600;line-height:1.3}';
let w = null;      // this walk
const need = () => { if (!document.getElementById('lccss')) { const s = document.createElement('style'); s.id = 'lccss'; s.textContent = CSS; document.head.append(s); } };
const latlon = p => [app.S.lat + p.y / app.mPerLat, app.S.lon + p.x / app.mPerLon(app.S.lat)];
// ---------- measured: slope over 20 m, and height above the lowest ground within 300 m, at the spot and at the edges of what the app knows of it ----------
function measure(p) {
  const d = Math.min(Math.max(p.s || 0, 0), 30), R = [[0, 0], [d, 0], [-d, 0], [0, d], [0, -d]], sl = [], up = []; let low = Infinity;
  if (Math.max(Math.abs(p.x), Math.abs(p.y)) <= app.HALF - 310) for (let i = -300; i <= 300; i += 30) for (let j = -300; j <= 300; j += 30) { const z = app.elev(p.x + i, p.y + j); if (z < low) low = z; }
  for (const [a, b] of R) { let sx = 0, sy = 0, s0 = 0, sw = 0, n = 0; for (let i = -10; i <= 10; i += 5) for (let j = -10; j <= 10; j += 5) { const z = app.elev(p.x + a + i, p.y + b + j); if (!isFinite(z)) continue; sx += i * z; sy += j * z; s0 += z; sw += i * i; n++; } if (n < 25) continue; sl.push(Math.hypot(sx, sy) / sw * 100); if (isFinite(low)) up.push(Math.max(0, s0 / n - low)); }
  return { slope: sl.length ? [Math.max(0, Math.min(...sl) - 1), Math.max(...sl) + 1] : null, up: up.length ? [Math.min(...up), Math.max(...up)] : null };      // 1% slope: 95% error of the lidar over 20 m, as in the Soil series key
}
const pitsFor = up => { const s = PITS.filter((q, i) => up[1] > (i ? PITS[i - 1][0] : -1) && up[0] <= q[0]); return s.reduce((a, q) => [a[0] + q[1], a[1] + q[2], a[2] + q[3]], [0, 0, 0]); };
const score = t => TREES.reduce((a, [n, k]) => t.includes(n) ? a + (k === 'w') - (k === 'h') : a, 0), group = s => s <= -2 ? 'low' : s >= 2 ? 'high' : 'mid';
const counted = t => TREES.filter(([n, k]) => k && t.includes(n)).length;
const rng = (a, u) => Math.round(a[0]) === Math.round(a[1]) ? `${Math.round(a[0])}${u}` : `${Math.round(a[0])} to ${Math.round(a[1])}${u}`;
// which place each clue points to. The height needs a clear majority of its pits, the trees two kinds more on one side
const fromHeight = m => { if (!m.up) return ''; const [n, , nobt] = pitsFor(m.up); return nobt / n >= .7 ? 'c' : nobt / n <= .3 ? 'u' : ''; };
const fromTrees = t => ({ low: 'u', mid: '', high: 'c' })[group(score(t))];
function verdict(q) { if (q.map === 'r') return { place: 'r', why: 'map' }; const a = fromHeight(q.m), b = fromTrees(q.trees); if (a && b && a !== b) return { place: '', why: 'clash' }; return { place: b || a, why: b && a ? 'both' : b ? 'trees' : a ? 'height' : 'none' }; }
const mapSays = m => { const p = (m && m.pmc) || ''; return /residuum$|^(Old alluv|Colluv|Glacial|Rock at|Windblown|Volcanic)/.test(p) ? 'u' : /Mississippi|^River/i.test(p) ? 'r' : /alluv|stream|creek/i.test(p) ? 'c' : /loess|coastal|terrace|upland|gullied/i.test(p) ? 'u' : ''; };
// ---------- pages ----------
const sheet = o => app.sheetUp('landclues', { info: INFO, tall: true, ...o });
function open() {
  need(); const S = app.S; if (!S) return app.say('Open a place first.', 4000);
  const R = app.region ? app.region() : { home: !!S.mus && S.mus.some(q => AREAS.test(q.area)), county: '' }; if (!R.home) return sheet({ t: 'Soil-landscape clues', info: '', body: `<p class="note">Not for ${R.county || 'this place'} yet. These clues were worked out from soil pits and trees around Memphis, and nobody has tested them here.</p><p class="note">The Soil series key works here.</p>` });
  const p = app.spot(), mu = app.muAt(p.x, p.y), [lat, lon] = latlon(p); w = { lat, lon, m: measure(p), map: mapSays(mu), water: '', trees: [], signs: [], at: 0 }; app.note('land clues: start'); water();
}
function water() {
  sheet({ t: 'Where does rain go?', s: 'Untested guide · 1 of 4', me: water, body: `<p class="note">Stand still and look around. Decide before the app shows its numbers.</p>${WATER.map(q => `<button class="pick" data-w="${q[0]}"><b>${q[1]}</b></button>`).join('')}`, on: el => el.querySelectorAll('[data-w]').forEach(b => b.onclick = () => { w.water = b.dataset.w; app.note('land clues: water'); height(); }) });
}
function height() {
  const { slope, up } = w.m, k = up && pitsFor(up), river = w.map === 'r', say = WATER.find(q => q[0] === w.water)[1].toLowerCase();
  sheet({ t: 'What the lidar shows', s: `You said: ${say}`, me: height, back: water, body: `${app.fact('Slope', slope ? rng(slope, '%') : 'Not known here', '')}${app.fact('Above the lowest ground nearby', up ? rng(up, ' m') : 'Not known here', '')}${river ? '<p class="note">On the Mississippi floodplain, height says little. Look for sand or clay instead.</p>' : k ? `<p class="note">Of ${k[0]} USDA pits at this height, ${k[1]} ${k[1] === 1 ? 'was' : 'were'} mostly gray by 50 cm, and ${k[2]} had no Bt horizon.</p><p class="note">Does that fit what you said?</p>` : ''}`, bar: [['Next: trees', () => trees(0), false, true]] });
}
// the plant tool covers the screen. When the student closes it, the tree list comes back with the marks kept
function plant() { const mine = w, t0 = Date.now(); let seen = false; app.tool('plant'); const k = setInterval(() => { const up = !!document.querySelector('.full'), sheetUp = !document.getElementById('panel').hidden; if (up) seen = true; else if (seen) { clearInterval(k); if (w === mine && !sheetUp) trees(w.at); } else if (Date.now() - t0 > 30000) clearInterval(k); }, 300); }
const per = () => innerHeight < 600 ? 8 : 14, chip = (id, t, on) => `<button data-c="${id}" aria-pressed="${on}">${t}</button>`;
function trees(at) {
  const n = per(), P = Math.ceil(TREES.length / n), T = TREES.slice(at * n, at * n + n); w.at = at;
  sheet({ t: 'Wild trees here', s: `2 of 4 · list ${at + 1} of ${P}`, me: () => trees(Math.min(at, Math.ceil(TREES.length / per()) - 1)), back: () => at ? trees(at - 1) : height(), body: `<p class="note">Tap each kind you can name. Skip planted trees.</p><div class="lcs">${T.map(([t]) => chip(t, t, w.trees.includes(t))).join('')}</div>`,
    bar: [...(!app.has || app.has('plant') ? [['Name a plant', plant]] : []), [at < P - 1 ? 'More trees' : 'Next', () => at < P - 1 ? trees(at + 1) : treeSays(), false, true]], on: el => flips(el, 'trees') });
}
const flips = (el, k) => el.querySelectorAll('[data-c]').forEach(b => b.onclick = () => { const v = b.dataset.c, on = !w[k].includes(v); w[k] = on ? [...w[k], v] : w[k].filter(q => q !== v); b.setAttribute('aria-pressed', on); });
const treeLine = () => { const [h, c] = SCORE[group(score(w.trees))], g = group(score(w.trees)); return g === 'mid' ? 'The trees do not settle it.' : g === 'low' ? `Hill. ${h} of ${h + c} plots with this result were hills.` : `Creek bottom. ${c} of ${h + c} plots with this result were creek bottoms.`; };
function treeSays() {
  const has = k => TREES.filter(q => q[1] === k && w.trees.includes(q[0])).map(q => q[0].toLowerCase()).join(', '), a = has('w'), b = has('h'), c = has(0);
  app.note('land clues: trees'); sheet({ t: 'What the trees say', s: '2 of 4', me: treeSays, back: () => trees(w.at), body: w.trees.length ? `${a ? app.fact('Creek bottom kinds', '', a) : ''}${b ? app.fact('Hill kinds', '', b) : ''}${c ? app.fact('Grow in both', '', c) : ''}<p class="note">${w.map === 'r' ? 'This count was not tested on the Mississippi floodplain, so it is not used here.' : treeLine()}</p><p class="note">Roots need air. Only some trees live through weeks of flooded soil.</p>` : '<p class="note">No trees marked. That is fine. Go on with the other clues.</p>', bar: [['Next: ground', signs, false, true]] });
}
function signs() {
  sheet({ t: 'What is on the ground?', s: '3 of 4', me: signs, back: treeSays, body: `<p class="note">Tap what you see. Leave it empty if you see none.</p><div class="lcs">${SIGNS.map(q => chip(q[0], q[1], w.signs.includes(q[0]))).join('')}</div>`, bar: [['Next: your claim', result, false, true]], on: el => flips(el, 'signs') });
}
function result() {
  const v = verdict(w), S = SIGNS.filter(q => w.signs.includes(q[0])), top = v.place ? `${PLACE[v.place]}` : v.why === 'clash' ? 'The clues disagree' : 'Not settled';
  const words = { map: 'The soil survey maps river sediment here. That is a guess.', clash: 'Height and trees point to different places. Say which one you trust, and why.', both: 'Height and trees agree.', trees: 'The trees point here. Height does not settle it.', height: 'Height points here. The trees do not settle it.', none: 'Neither height nor trees settles it. Look at the land again.' };
  app.note('land clues: result'); sheet({ t: top, s: 'What your clues say', me: result, back: signs, body: `<p class="note">${words[v.why]}</p>${S.map(q => app.fact(q[1], '', q[2])).join('')}`, bar: [['What to expect', claim, false, true]] });
}
const kind = v => v.place === 'u' && w.m.slope && w.m.slope[1] <= 3 ? 'f' : v.place;      // nearly flat even with the 1% error on both sides
function claim() {
  const v = verdict(w), e = EXPECT[kind(v)], fill = w.signs.includes('fill');
  sheet({ t: 'Say it out loud', s: '4 of 4', me: claim, back: result, body: fill ? '<p class="note">Brick or fill means people moved this soil. Say what you think happened here, then try a spot that was not graded.</p>' : e ? `${app.fact('Your claim could be', e[0], '')}${app.fact('Expect in the auger', '', e[1])}${app.fact('This would change your mind', '', e[2])}<p class="note">Tell your group which clue you trust least.</p>` : '<p class="note">Name one hill soil and one creek bottom soil that could be here. Then say what the auger would show for each.</p>', bar: [['Auger and check', done, false, true]] });
}
function done() {
  const v = verdict(w); self.soilLand = { lat: w.lat, lon: w.lon, time: Date.now(), place: v.place, why: v.why }; app.note('land clues: done'); const f = self.soilLandDone;
  if (f) return f(); if (!app.has || app.has('whichsoil')) return app.tool('whichsoil'); app.closePanel();
}
return { open, draw() {}, rules: { PITS, SCORE, TREES, SIGNS, EXPECT, measure, pitsFor, score, group, fromHeight, fromTrees, verdict, counted, kind: q => { w = q; return kind(verdict(q)); } } };
};
