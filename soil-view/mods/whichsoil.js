/* Terrafirmalog: "Soil series key" (tool id whichsoil). Slope and place rule soils out, then what the student feels and sees in augered soil,
   then lab results. It lists the soils that still fit and never gives one certain answer.
   Rules: USDA official soil descriptions, 27 soils near Memphis. README, sources and tests: soil-ar/which-soil/README.md */
(self.soilMods = self.soilMods || {}).whichsoil = app => {
'use strict';
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const has = id => app.has ? app.has(id) : !!self.soilMods[id];      // tools load when first opened, so the app has to say what it has
const AREAS = /^(TN157|TN047|TN167|MS033|AR035)$/;      // Shelby, Fayette, Tipton, DeSoto, Crittenden
const NEAR = 25, KEEP = 12, DOC = 'https://github.com/ncss-tech/OSDRegistry';
// ---------- questions. Only those that still separate the soils left are asked, in this order ----------
const Q = [
  { id: 'place', t: 'Where are you?', n: '', o: [['u', 'Hill, ridge or high flat', 'Above the creeks and the river'], ['c', 'Creek bottom', 'Flat ground beside a creek or small river'], ['r', 'Mississippi floodplain', 'Flat ground the Mississippi has flooded']] },
  { id: 'feel', h: 'Texture', i: 'tex', t: 'Rub moist soil from 25 to 100 cm down', n: 'Wet it a little and work it between your fingers.', o: [['g', 'Sandy', 'Gritty. You feel or hear the grains'], ['f', 'Silty', 'Smooth, like flour'], ['s', 'Clayey', 'Sticky. It rolls into a long ribbon']] },
  { id: 'cap', h: 'Depth of the clay', i: 'all', t: 'How deep does the clayey soil go?', n: 'Look for the first silty or sandy soil below it.', o: [['a', 'It ends by 50 cm', ''], ['b', 'It ends between 50 and 90 cm', ''], ['c', 'It goes past 1 m', '']] },
  { id: 'dark', h: 'Dark A horizon', i: 'a', t: 'Is the soil very dark from the surface to below 25 cm?', n: 'Moist Munsell value 3 or less.', o: [['y', 'Yes', ''], ['n', 'No', '']] },
  { id: 'wet', h: 'Wet ground', t: 'Is this a swamp or old channel?', n: 'It stays wet most of the year.', o: [['y', 'Yes', ''], ['n', 'No', '']] },
  { id: 'sand', h: 'Depth to sand', i: 'a', t: 'Where do you first meet sandy soil?', n: 'Rub each piece as it comes up.', o: [['t', 'Just under the A horizon', ''], ['d', 'Deeper, but by 120 cm', 'Silty soil lies on top of it'], ['n', 'Not by 120 cm', '']], when: a => a.place !== 'c' && a.place !== 'r' },
  { id: 'red', h: 'Color', i: 'a', t: 'Is the soil below the A horizon red?', n: 'Munsell hue 5YR or 2.5YR, moist.', o: [['y', 'Yes', ''], ['n', 'No, brown or gray', '']] },
  { id: 'pan', h: 'Fragipan', i: 'pan', t: 'Did you hit a fragipan by 1 m?', n: 'The auger is hard to push. A moist piece snaps instead of bending. Redox depletions, gray, run through it as seams.', o: [['y', 'Yes', ''], ['n', 'No', 'You reached 1 m and it stayed easy']] },
  { id: 'gray', h: 'First gray', i: 'red', t: 'Where do redox depletions or gleyed soil first show?', n: 'Gray is Munsell chroma 2 or less, moist. Start below the A horizon.', o: [['a', 'Above 25 cm', 'Just under the A horizon'], ['b', 'Between 25 and 50 cm', ''], ['c', 'Below 50 cm, or never', '']] },
  { id: 'look', h: 'How gray?', i: 'red', t: 'How gray is it between the A horizon and 50 cm?', n: '', o: [['s', 'Brown with redox depletions', 'Gray spots in brown soil'], ['m', 'Gleyed', 'Mostly gray']], when: a => a.gray === 'a' || a.gray === 'b' },
  { id: 'band', h: 'Above the fragipan', i: 'e', t: 'What lies just above the fragipan?', n: '', o: [['0', 'Brown soil', 'Redox depletions only in the fragipan'], ['p', 'An E horizon', 'Pale. The soil over it is brown'], ['h', 'Gray higher up too', 'Redox depletions start near the A horizon']], when: a => a.pan === 'y' },
  { id: 'jump', h: 'Lessivage', i: 'les', t: 'Is the soil below stickier than the A horizon?', n: 'Rub a piece from 10 cm, then one from 50 cm.', o: [['y', 'Yes', 'A sign of lessivage'], ['n', 'No, about the same', '']] },
  { id: 'strat', h: 'Layers of alluvium', i: 'all', t: 'Do you see thin layers of finer soil?', n: 'Floods lay them down, a few mm to a few cm thick. An auger can smear them.', o: [['y', 'Yes', ''], ['n', 'No', '']] },
  { id: 'shell', h: 'Shells or carbonate', t: 'Snail shells or white carbonate lumps by 120 cm?', n: '', o: [['y', 'Yes', ''], ['n', 'No', '']] },
];
// the i of a page starts with the term it uses. Sources: terrafirmalog-survey/terms.md
const SOIL_SURVEY = '<a href="https://www.nrcs.usda.gov/sites/default/files/2022-09/SSM-ch3.pdf" target="_blank" rel="noopener">USDA Soil Survey Manual</a>';
const TERM = {
  tex: '<p>Texture: the shares of sand, silt and clay.</p>', a: `<p>A horizon: the mineral horizon at or near the surface, with decayed organic matter mixed in. A horizon is a layer made by soil formation. ${SOIL_SURVEY}</p>`,
  pan: '<p>Fragipan: a dense horizon below the surface that slows water and roots. It is brittle: a moist piece snaps.</p>', red: '<p>Redox depletions: gray spots or seams that show the soil was saturated with water.</p><p>Gleyed: mostly gray from being wet for long periods.</p>',
  e: '<p>E horizon: a horizon that has lost clay, iron or aluminum. It is paler than the soil around it.</p>', les: '<p>Lessivage: water carries clay down from the upper horizons, and it collects in the B horizon.</p>', all: '<p>Alluvium: sand, silt or clay laid down by streams.</p>',
};
const LAB = [
  { id: 'ph', t: 'pH in water, soil from 25 to 100 cm', s: 'pH', n: 'Equal parts soil and distilled water, read with a meter.', o: [['l', '5.5 or less', ''], ['m', '5.6 to 7.3', ''], ['h', '7.4 or more', '']] },
  { id: 'cloud', t: 'Did a dry piece cloud still, distilled water?', s: 'Dry piece in water', n: 'Look within 30 minutes. Do not stir. Falling apart in clear water counts as no.', o: [['y', 'Yes, milky', 'A lot of sodium'], ['n', 'No, clear', '']] },
  { id: 'sieve', t: 'How much stayed on the 53 micron sieve?', s: 'Sieve', n: 'Dry weight, soil from 25 to 100 cm.', o: [['u', '2% or less', ''], ['o', 'More than 2%', '']] },
  { id: 'clay', t: 'Clay, soil from 25 to 100 cm', s: 'Clay', n: 'From the settling test.', o: [['l', 'Less than 18%', ''], ['m', '18 to 35%', ''], ['h', 'More than 35%', '']] },
];
const ALL = [...Q, ...LAB], qOf = id => ALL.find(q => q.id === id);
// ---------- soils: steepest and gentlest slope in %, then the answers each one allows. No entry = that question says nothing about it ----------
const parse = t => Object.fromEntries(t.split(' ').map(p => p.split(':')));
const SOILS = [
  ['Memphis', 0, 50, 'place:u feel:fs sand:n red:n pan:n gray:c jump:y strat:n shell:n ph:lm cloud:n sieve:u clay:m', 'No fragipan, brown, almost no coarse grains'],
  ['Loring', 0, 20, 'place:u feel:fs sand:n red:n pan:y gray:bc look:s band:0 jump:y strat:n shell:n ph:lm cloud:n clay:m', 'Fragipan with no E horizon above it'],
  ['Grenada', 0, 12, 'place:uc feel:fs sand:n red:n pan:y gray:bc band:p jump:y strat:n shell:n ph:lm cloud:n sieve:o clay:m', 'E horizon just above the fragipan'],
  ['Calloway', 0, 5, 'place:uc feel:fs sand:n red:n pan:y gray:ab look:s band:h jump:y strat:n shell:n ph:lmh cloud:n sieve:o clay:m', 'Redox depletions high up, then a fragipan'],
  ['Henry', 0, 2, 'place:uc feel:f sand:n red:n pan:y gray:ab look:m band:h strat:n shell:n ph:l cloud:n sieve:o clay:lm', 'Gleyed from the A horizon down, with a fragipan'],
  ['Routon', 0, 3, 'place:uc feel:fs sand:n red:n pan:n gray:a look:m jump:y strat:n shell:n ph:lm cloud:n clay:m', 'Gleyed, no fragipan, clear water'],
  ['Bonn', 0, 1, 'place:uc feel:fs sand:n red:n pan:n gray:a look:m jump:y strat:n ph:lmh cloud:y', 'Its sodium clouds water'],
  ['Natchez', 12, 60, 'place:u feel:f sand:n red:n pan:n gray:c jump:n strat:n shell:y ph:lmh cloud:n clay:l', 'Shells or carbonate, on steep ground'],
  ['Lexington', 0, 30, 'place:u sand:d pan:n gray:c jump:y strat:n shell:n ph:lm cloud:n clay:m', 'Sandy soil by 120 cm, no fragipan'],
  ['Providence', 0, 15, 'place:u sand:d pan:y gray:bc band:0 jump:y strat:n shell:n ph:lm cloud:n clay:m', 'Sandy soil by 120 cm, with a fragipan'],
  ['Smithdale', 0, 60, 'place:u feel:gs sand:t red:y pan:n gray:c jump:y shell:n ph:l cloud:n clay:m', 'Red and sandy just below the A horizon'],
  ['Vicksburg', 0, 3, 'place:c feel:gf red:n pan:n gray:c jump:n shell:n ph:l cloud:n clay:l', 'No gray above 50 cm, acid'],
  ['Morganfield', 0, 2, 'place:c feel:gf red:n pan:n gray:c jump:n ph:mh cloud:n clay:l', 'No gray above 50 cm, less acid'],
  ['Collins', 0, 2, 'place:c feel:gf red:n pan:n gray:ab look:s jump:n shell:n ph:l cloud:n clay:l', 'Redox depletions near 40 cm, acid'],
  ['Adler', 0, 2, 'place:c feel:gf red:n pan:n gray:abc look:s jump:n ph:mh cloud:n clay:l', 'Like Collins, less acid'],
  ['Falaya', 0, 2, 'place:c feel:f red:n pan:n gray:ab look:m shell:n ph:l cloud:n', 'Brown A horizon over gleyed soil'],
  ['Waverly', 0, 2, 'place:c feel:f red:n pan:n gray:a look:m jump:n shell:n ph:l cloud:n clay:l', 'Gleyed right below the A horizon'],
  ['Robinsonville', 0, 5, 'place:r feel:gf red:n pan:n gray:c ph:mh cloud:n clay:l', 'Brown and sandy, in thin layers of alluvium'],
  ['Convent', 0, 3, 'place:r feel:gf red:n pan:n gray:a look:m ph:mh cloud:n clay:l', 'Gleyed and silty, under 18% clay'],
  ['Commerce', 0, 5, 'place:r feel:fs red:n pan:n gray:a look:m ph:mh cloud:n clay:m', 'Gleyed, silty, 18 to 35% clay'],
  ['Crevasse', 0, 5, 'place:r feel:g red:n pan:n strat:n ph:mh cloud:n clay:l', 'Loose sand all through'],
  ['Bruno', 0, 5, 'place:r feel:g red:n pan:n strat:y ph:lmh cloud:n clay:l', 'Loose sand with thin finer layers'],
  ['Bowdre', 0, 8, 'place:r feel:s cap:a dark:y wet:n red:n pan:n ph:mh cloud:n', 'Dark clayey soil that ends by 50 cm'],
  ['Tunica', 0, 5, 'place:r feel:s cap:b dark:n wet:n red:n pan:n ph:mh cloud:n clay:mh', 'Clayey soil that ends between 50 and 90 cm'],
  ['Sharkey', 0, 5, 'place:r feel:s cap:c dark:n wet:n red:n pan:n ph:mh cloud:n clay:h', 'Clayey past 1 m, wide cracks when dry'],
  ['Roellen', 0, 2, 'place:r feel:s cap:c dark:y wet:n red:n pan:n ph:mh cloud:n clay:h', 'Thick, very dark A horizon, clayey'],
  ['Dowling', 0, 1, 'place:r feel:s cap:c dark:n wet:y red:n pan:n ph:mh cloud:n clay:h', 'Clayey swamp soil, few cracks'],
].map(([n, lo, hi, a, why]) => ({ n, lo, hi, a: parse(a), why }));
// Ground mapped as a soil is often steeper than its description, on banks and edges. So a slope counts against a soil only when it is also
// steeper than 95 of 100 unpaved random points mapped as that soil (lidar, same 20 m slope; soil-map-assessment/random-points.csv.gz). Natchez: gentler than 95 of 100.
// Too few points, so taken from a soil in the same place: Bonn (Henry), Morganfield (Vicksburg), Roellen (Sharkey). Providence: description only.
const P95 = { Memphis: 21.6, Loring: 13.6, Grenada: 10.5, Calloway: 5.3, Henry: 3.8, Routon: 2.2, Bonn: 3.8, Natchez: 48.6, Lexington: 20.4, Smithdale: 22.8, Vicksburg: 14.7, Morganfield: 14.7, Collins: 11.4, Adler: 12.8, Falaya: 10.4, Waverly: 5.4, Robinsonville: 17.1, Convent: 11.6, Commerce: 4.3, Crevasse: 27.7, Bruno: 10.7, Bowdre: 4.9, Tunica: 4.6, Sharkey: 5.5, Roellen: 5.5, Dowling: 1.2 }, P5 = { Natchez: 5.4 };
SOILS.forEach(s => { s.top = Math.max(s.hi, P95[s.n] || 0); s.low = Math.min(s.lo, P5[s.n] == null ? s.lo : P5[s.n]); });
// ---------- the rules ----------
const bad = (s, h) => { const b = []; if (h.slope && (h.slope[0] > s.top || h.slope[1] < s.low)) b.push('slope'); for (const k in h.a) if (h.a[k] !== '?' && s.a[k] && !s.a[k].includes(h.a[k])) b.push(k); return b; };
const sort = h => { const r = SOILS.map(s => ({ s, bad: bad(s, h) })); return { fit: r.filter(q => !q.bad.length), off: r.filter(q => q.bad.length === 1) }; };
const splits = (q, h, fit) => { if (q.id in h.a || q.when && !q.when(h.a)) return false; const n = q.o.map(o => fit.filter(r => !r.s.a[q.id] || r.s.a[q.id].includes(o[0])).length); return n.some(v => v > 0 && v < fit.length); };
const nextQ = (h, fit) => fit.length < 2 && h.a.place ? null : Q.find(q => q.id === 'place' ? !h.a.place : splits(q, h, fit));
const labFor = (h, fit) => LAB.filter(q => splits(q, h, fit));
// ---------- what the app measures: the slope of the ground 10 m around the hole, from the lidar ----------
function ground(x, y, s) {
  const plane = (cx, cy) => { let sx = 0, sy = 0, sz = 0, w = 0, n = 0; const P = []; for (let i = -10; i <= 10; i += 5) for (let j = -10; j <= 10; j += 5) { const z = app.elev(cx + i, cy + j); if (!isFinite(z)) return null; P.push([i, j, z]); sx += i * z; sy += j * z; sz += z; w += i * i; n++; } const a = sx / w, b = sy / w, m = sz / n; return { pct: Math.hypot(a, b) * 100, off: Math.max(...P.map(p => Math.abs(p[2] - m - a * p[0] - b * p[1]))) }; };
  const d = Math.min(Math.max(s || 0, 0), 30), R = [[0, 0], [d, 0], [-d, 0], [0, d], [0, -d]].map(q => plane(x + q[0], y + q[1])).filter(Boolean); if (!R.length) return null; const e = 1, v = R.map(r => r.pct);      // e: 95% error in % slope. Lidar heights are good to 6.7 cm (Shelby County, 2017): 1.96 x 6.7 cm x square root of 2 over 20 m
  return { rough: R[0].off > .5, slope: [Math.max(0, Math.min(...v) - e), Math.max(...v) + e] };
}
const posOf = (x, y) => { const L = app.S.land && app.S.land.pos, i = Math.round((x + app.HALF) / app.STEP), j = Math.round((y + app.HALF) / app.STEP), n = Math.round(Math.sqrt(L ? L.length : 0)); return L && i >= 0 && j >= 0 && i < n && j < n ? (app.LAND.pos[1][L[j * n + i]] || [''])[0] : ''; };
const mapSays = m => { const p = (m && m.pmc) || ''; return /Mississippi|^River/i.test(p) ? 'r' : /alluv|stream|creek/i.test(p) ? 'c' : /loess|coastal|terrace|upland|gullied/i.test(p) ? 'u' : ''; };
// ---------- a photo reading from the color tool (self.soilSeen), when there is one for this hole. Only layers the student matched to the Munsell book count:
// a photo alone is good to about 2 units of value and chroma, too rough to tell gray from brown ----------
const near1 = p => !!hole && Math.hypot((p.lat - hole.lat) * app.mPerLat, (p.lon - hole.lon) * app.mPerLon(hole.lat)) <= NEAR;
function photo() {
  const p = self.soilSeen; if (!p || p.moist !== true || !Array.isArray(p.layers) || !p.layers.length || !near1(p)) return {};
  const L = p.layers.filter(l => l.book === true && l.value != null && l.chroma != null && l.top != null), out = {}, under = L.filter(l => l.top > 0), span = (r, v, e) => Array.isArray(r) ? r : [v - (e || 0), v + (e || 0)];
  const i = p.layers.findIndex(l => l.top > 0 && l.book === true && l.chroma <= 2 && l.value >= 4), g = p.layers[i]; if (g && p.layers.slice(0, i).every(l => l.book === true || l.top === 0)) { const k = d => d < 25 ? 'a' : d < 50 ? 'b' : 'c', [lo, hi] = span(g.topRange, g.top, g.topErr).map(k); if (lo === hi && lo !== 'c') { out.gray = lo; out.look = 'm'; } }      // a brown layer can still hold gray spots, so the photo never answers "never"
  if (under.some(l => l.hue)) out.red = under.some(l => /^(5|2\.5)YR$|^\d+(\.\d+)?R$/.test(l.hue || '') && l.chroma > 3) ? 'y' : 'n';
  let d = 0; for (const l of L) { if (Math.abs(l.top - d) > 3 || l.value > 3 || l.bot == null) break; d = span(l.botRange, l.bot, l.botErr)[0]; } if (d > 25) out.dark = 'y';
  return out;
}
// ---------- a result from the guided hand tests (self.soilFelt), when there is one for this hole ----------
function felt() {
  const p = self.soilFelt; if (!p || !near1(p) || !Array.isArray(p.layers)) return {}; const out = {}, L = p.layers.filter(l => l.top != null && l.bot != null), F = L.filter(l => l.bot > 25 && l.top < 100), kinds = [...new Set(F.map(l => l.feel).filter(Boolean))];
  if (kinds.length === 1) out.feel = kinds[0]; if (F.some(l => l.brittle === true)) out.pan = 'y'; if (F.some(l => l.cloud === true)) out.cloud = 'y'; else if (F.some(l => l.cloud === false)) out.cloud = 'n'; return out;      // one test that is not brittle does not show that there is no brittle layer
}
// ---------- holes are kept on this phone only ----------
let holes = [], hole = null; const load = () => { try { holes = JSON.parse(localStorage.whichsoil || '[]'); } catch (e) { holes = []; } if (!Array.isArray(holes)) holes = []; }, save = () => { hole.t = Date.now(); holes = [hole, ...holes.filter(h => h.id !== hole.id)].slice(0, KEEP); try { localStorage.whichsoil = JSON.stringify(holes); } catch (e) {} };
const day = t => new Date(t).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }), count = n => `${n} soil series`;
const pct = h => h.rough ? 'Uneven ground, slope not used' : h.slope ? `Slope ${Math.round(h.slope[0])} to ${Math.round(h.slope[1])}%` : 'No slope here';
const CSS = '.wsl{display:flex;flex-wrap:wrap;gap:8px;margin:6px 0 10px}.wsl button{min-height:44px;padding:4px 14px;border-radius:12px;background:#f5f5f5;color:#111;font:600 15.5px inherit;border:0}.wsl.off button{background:transparent;color:inherit;border:1px solid rgba(255,255,255,.35);font-weight:400}#panel .wsq{margin:0 0 4px;font-size:17px;font-weight:600;line-height:1.3}#panel .pick.mine small{color:#f5f5f5}#panel h4.wsh{margin:8px 0 2px;font-size:14px;font-weight:600}';
const INFO = `<p>This is an untested guide. Nobody has tried these steps in the field yet. It lists the soil series that still fit your answers. It never proves one.</p><p>The rules come from the USDA official descriptions of 27 soil series found around Memphis. <a href="${DOC}" target="_blank" rel="noopener">USDA descriptions</a></p><p>Measured by the app: the slope of the ground within 10 m, from lidar. The range covers the lidar height error and how well the app knows your spot. A slope counts against a soil only when it is outside the USDA range and also steeper than 95 of 100 random points mapped as that soil. For Natchez, gentler than 95 of 100. The app does not use the slope where the ground is more than half a metre off an even slope, as in a gully.</p><p>From the soil survey: the mapped soil and the place marked on the first page. They are a guess. The mapped name matched 46% of 426 pits in this region.</p><p>From you: everything about the soil itself. Trained people named the right texture by feel for 66% of samples, and new ones for 27 to 41%. <a href="https://archive.jornada.nmsu.edu/files/bibliography/18-019.pdf" target="_blank" rel="noopener">Salley and others 2018</a> So a soil that misses by one answer stays on the list.</p><p>The 2% sieve limit comes from USDA lab pits: 68 of 72 Grenada, Calloway and Henry pits were above it, and 3 of 16 Memphis pits. Most of the Henry pits are in Kentucky.</p><p>Your answers stay on this phone.</p>`;
const need = () => { if (!document.getElementById('wscss')) { const s = document.createElement('style'); s.id = 'wscss'; s.textContent = CSS; document.head.append(s); } };
// ---------- pages ----------
function start() {
  need(); load(); const S = app.S; if (!S) return app.say('Open a place first.', 4000);
  const p = app.spot(), lat = S.lat + p.y / app.mPerLat, lon = S.lon + p.x / app.mPerLon(S.lat), m = app.muAt(p.x, p.y), here = holes.find(h => Math.hypot((h.lat - lat) * app.mPerLat, (h.lon - lon) * app.mPerLon(lat)) < NEAR);
  const fresh = () => {
    if (!S.mus || !S.mus.some(q => AREAS.test(q.area))) return app.sheetUp('whichsoil', { t: 'Soil series key', body: '<p class="note">These steps cover only the soils around Memphis: Shelby, Fayette, Tipton, DeSoto and Crittenden counties.</p>' });
    const g = ground(p.x, p.y, p.s) || {}, w = m ? (m.comps[0] || {}).n || m.short : ''; hole = { id: Date.now(), lat, lon, a: {}, order: [], slope: g.rough ? null : g.slope || null, rough: !!g.rough, pos: posOf(p.x, p.y), map: w || '', guess: mapSays(m), made: /fill|graded|pits/i.test((m && m.pmc) || '') }; app.note('which soil: new hole'); made();
  };
  const old = holes.filter(h => h !== here).slice(0, here ? 1 : 2);
  if (!holes.length) return fresh();
  const row = h => [h === here ? `Go on with this hole` : `Hole of ${`${day(h.t)}, ${new Date(h.t).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}`}`, `${count(sort(h).fit.length)} still fit${h === here ? '' : '. Add a lab result'}`, () => { hole = h; list(); }];
  app.choose('whichsoil', 'Soil series key', [['New auger hole', 'Start here', fresh], ...(here ? [row(here)] : []), ...old.map(row)], null, false, INFO);
}
function made() {
  app.sheetUp('whichsoil', { t: 'Is the soil natural?', s: 'Untested guide', info: INFO, me: made, body: `<p class="note">Look at what the auger brings up.${hole.made ? ' The soil survey marks this ground as filled or graded.' : ''}</p><button class="pick" data-w="n"><b>Yes</b><small>Even soil that changes with depth</small></button><button class="pick" data-w="y"><b>No</b><small>Brick, glass, or mixed lumps of different colors</small></button><button class="pick" data-w="u"><b>Not sure</b><small>Go on. The answer holds only for natural soil</small></button>`, on: el => el.querySelectorAll('[data-w]').forEach(b => b.onclick = () => { if (b.dataset.w !== 'y') { if (b.dataset.w === 'u') app.note('which soil: not sure if natural'); save(); return step(); } app.note('which soil: made ground'); app.sheetUp('whichsoil', { t: 'Fill and graded land', back: made, body: '<p class="note">This is human-transported or mixed material, so no natural soil series fits. Try a spot that was not graded.</p>' }); }) });
}
const step = () => { const q = nextQ(hole, sort(hole).fit); q ? ask(q) : list(); };
const undo = () => { const k = hole.order.pop(); if (!k) return made(); delete hole.a[k]; save(); ask(qOf(k)); };
function ask(q, lab) {
  const fit = sort(hole).fit, seen = photo()[q.id], hand = felt()[q.id], mine = seen || hand || (q.id === 'place' ? hole.guess : ''), from = seen ? 'Your photo' : hand ? 'Your hand test' : 'The soil survey', how = /^(feel|cap|pan|jump)$/.test(q.id) && has('fieldtests');
  const put = v => () => { if (!(q.id in hole.a)) hole.order.push(q.id); hole.a[q.id] = v; save(); app.note('which soil: ' + q.id); lab ? list() : step(); }, color = /^(gray|look|red|dark)$/.test(q.id) && has('soilcolor');
  app.sheetUp('whichsoil', { t: q.h || q.s || q.t, s: q.id === 'place' ? `${pct(hole)}${hole.pos ? ' · ' + esc(hole.pos) : ''}` : `${count(fit.length)} still fit`, tall: true, info: (TERM[q.i] || '') + INFO, me: () => ask(q, lab), back: lab ? labs : undo,
    body: `${q.id === 'place' ? '' : `<p class="wsq">${q.t}</p>`}${q.n ? `<p class="note">${q.n}</p>` : ''}${q.o.map(o => `<button class="pick${o[0] === mine ? ' mine' : ''}" data-w="${o[0]}"><b>${o[1]}</b><small>${[o[2], o[0] === mine ? `${from} suggests this` : ''].filter(Boolean).join('. ')}</small></button>`).join('')}`,
    bar: [['Not sure', put('?')], ...(color ? [['Read it from a photo', () => { self.soilSeenDone = () => { self.soilSeenDone = null; ask(q, lab); }; app.tool('soilcolor'); }]] : []), ...(how ? [['Show me how', () => { self.soilFeltAsk = q.id === 'pan' ? 'brittle' : 'texture'; self.soilFeltDone = () => { self.soilFeltDone = null; ask(q, lab); }; app.tool('fieldtests'); }]] : []), ...(q.id === 'place' ? [] : [['See the list', list]])],
    on: el => el.querySelectorAll('[data-w]').forEach(b => b.onclick = put(b.dataset.w)) });
}
const chips = (r, c) => `<div class="wsl${c || ''}">${r.map(q => `<button data-s="${q.s.n}">${q.s.n}</button>`).join('')}</div>`;
function list() {
  const { fit, off } = sort(hole), q = nextQ(hole, fit), L = labFor(hole, fit), near = off.filter(r => !fit.length || r.bad[0] !== 'place').slice(0, 8), t = !fit.length ? 'No series fits them all' : fit.length === 1 ? '1 soil series still fits' : `${fit.length} soil series still fit`;
  app.sheetUp('whichsoil', { t, s: 'Untested guide. Not proof', tall: true, info: INFO, me: list, back: hole.order.length ? undo : made,
    body: `${fit.length ? chips(fit) : '<p class="note">Check the answers again. This can also be a series the list does not have.</p>'}${fit.length <= 3 && near.length ? `<h4 class="wsh">Off by one answer</h4>${chips(near, ' off')}` : ''}<p class="note">${q ? '' : L.length ? `Only the lab can narrow this: ${L.map(l => l.s.toLowerCase().replace('ph', 'pH')).join(', ')}. ` : fit.length > 1 ? 'No step here separates these. Write down all the names. ' : ''}${hole.map ? `The soil survey maps ${esc(hole.map)} here. That is a guess.` : ''}</p>`,
    bar: [...(q ? [['Next question', () => ask(q), false, true]] : []), ['Add a lab result', labs, false, !q && L.length > 0], ['Done', () => app.closePanel()]],
    on: el => el.querySelectorAll('[data-s]').forEach(b => b.onclick = () => card(b.dataset.s)) });
}
const word = k => { if (k === 'slope') return `the slope (${Math.round(hole.slope[0])} to ${Math.round(hole.slope[1])}%)`; const q = qOf(k), o = q.o.find(v => v[0] === hole.a[k]); return `“${o[1]}” for “${q.t}”`; };
function card(n) {
  const s = SOILS.find(q => q.n === n), b = bad(s, hole); app.sheetUp('whichsoil', { t: n, s: b.length ? 'Off by one answer' : 'Fits every answer so far', back: list, info: INFO, body: `${app.fact('What sets it apart', esc(s.why))}${app.fact('Slope in the USDA description', `${s.lo} to ${s.hi}%`)}${b.length ? app.fact('What does not fit', '', esc(b.map(word).join(', '))) : ''}` });
}
function labs() {
  const { fit } = sort(hole), L = labFor(hole, fit), rest = LAB.filter(q => !L.includes(q) && q.id in hole.a), show = [...L, ...rest].slice(0, 3);
  app.sheetUp('whichsoil', { t: 'Lab results', s: L.length ? 'These can still narrow the list' : 'None of the lab tests narrows this list', tall: true, back: list, info: INFO, me: labs, body: show.map(q => `<button class="pick" data-w="${q.id}"><b>${q.s}</b><small>${q.id in hole.a && hole.a[q.id] !== '?' ? 'You entered: ' + q.o.find(o => o[0] === hole.a[q.id])[1] : q.n}</small></button>`).join('') || '<p class="note">Go back to see the soils that fit.</p>', on: el => el.querySelectorAll('[data-w]').forEach(b => b.onclick = () => ask(qOf(b.dataset.w), true)) });
}
return { open: start, draw() {}, rules: { felt, SOILS, Q, LAB, sort, nextQ, labFor, bad, setHole: h => { hole = h; }, photo, ground } };
};
