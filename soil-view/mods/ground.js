// Ground cut: opens the ground across the view and shows what lies below, layer by layer.
// A Terrafirmalog tool (MODULES.md): soilMods.ground(app).open(). Data: ground.json and the folder ground/ beside this file.
// Shared with other parts of the app: GroundCut.profile(component, pmClass), GroundCut.stack(place), GroundCut.drawColumn(ctx, layers, box).
(function () {
'use strict';
const G = self.GroundCut = {}, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), $ = id => document.getElementById(id);
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const FONT = 'system-ui,-apple-system,"Segoe UI",Roboto,sans-serif', SURVEY = ['USDA soil survey (SSURGO)', 'https://sdmdataaccess.sc.egov.usda.gov'], SSM = ['USDA Soil Survey Manual, chapter 3', 'https://www.nrcs.usda.gov/sites/default/files/2022-09/SSM-ch3.pdf'];

// ---------- the layers of one soil ----------
// Reasons follow the horizon definitions in the Soil Survey Manual, chapter 3. [test, plain name (time.js finds horizons by it), why, color, meaning if not the plain name]
// On screen a horizon goes by the letters the survey gives it (term). Without letters it is a layer and gets none.
const KINDS = [
  [/^O/, 'O horizon', 'Dead leaves and roots pile up here faster than they decompose.', '#3a2a20'],
  [/^A.*b/, 'Buried A horizon', 'This was once the surface. New sediment covered it.', '#5a4330'],
  [/^Ap/, 'Ap horizon', 'Plowing or other use mixed it. Humus from plants makes it darker.', '#6f523a'],
  [/^A(?!.*E)/, 'A horizon', 'Humus from plants is mixed in, so it is darker than the horizons below.', '#6f523a'],
  [/x/, 'Fragipan, a dense layer', 'It is firm and brittle, and it holds back roots and water.', '#b98654', 'A dense horizon below the surface'],
  [/^E|^BE|^EB|^AE|^B\/E|^E\/B/, 'E horizon', 'Water carried clay and iron out of it and left sand and silt.', '#d8c7a4', 'Pale horizon that lost clay and iron'],
  [/^B.*ss/, 'Bss horizon', 'The clay swells when wet. Blocks slide past each other and leave shiny, grooved faces.', '#7d7a70'],
  [/^B.*t.*g|^B.*g.*t/, 'Btg horizon', 'It stays wet, so iron lost its red color. Clay from above collected here.', '#a3a08f'],
  [/^B.*g/, 'Bg horizon', 'It stays wet, so iron lost its red color or was leached.', '#a9aaa0'],
  [/^B.*t/, 'Bt horizon', 'Lessivage: water carried clay down from the horizons above, and it collected here.', '#a9673a'],
  [/^B.*k/, 'Bk horizon', 'Carbonate was leached from higher up and settled here.', '#c9ab7c', 'Subsoil with added carbonate'],
  [/^BC|^CB|^B/, 'B horizon', 'Soil formation gave it color and structure, with little added clay.', '#b27a48'],
  [/^C.*g/, 'Cg horizon', 'Soil formation has changed it little. It stays wet, so it is gray.', '#b1b3a9'],
  [/^C/, 'C horizon', 'Soil formation has barely changed it. The soil above formed from parent material like this.', '#cda56b'],
  [/^R/, 'Bedrock', 'Hard rock.', '#77736c']];
const lettered = (n, k) => k === KINDS[4] ? 'Fragipan' : /^R/.test(n) ? 'Bedrock' : /^A.*b/.test(n) ? 'Buried A horizon' : n.replace(/\d+/g, '') + ' horizon';
const NOPE = /^(water|pits?|gravel pit|mines|borrow|urban|udorthents?|udults|made land|arents|levee|dam|spillway|gullied|graded|filled|landfill)/i;
const RIVER2 = { 'Mississippi River alluvium, clayey': 'Mississippi River alluvium, sandy and loamy', 'Loess over Coastal Plain sediment': 'Coastal Plain sediment', 'Loess': 'Coastal Plain sediment' };
G.profile = function (c, pmc) {
  const hz = ((c && c.hz) || []).filter(h => h[1] != null && h[2] != null && h[2] > h[1]), out = [];
  let pan = -1; if (c && /fragipan/i.test(c.rk || '') && !hz.some(h => /x/.test(h[0] || ''))) { let k = 3; hz.forEach((h, i) => { if (i && h[11] != null && h[11] < k) { k = h[11]; pan = i; } }); }      // the survey gives a fragipan but no letter for it: the layer that passes water slowest
  const first = /^Loess over/.test(pmc || '') ? 'Loess' : pmc || 'Not rated';
  hz.forEach((h, i) => {
    const raw = h[0] || '', n = raw.replace(/^\d+/, '').replace(/'/g, ''), two = /^[2-9]/.test(raw); let k = KINDS.find(q => q[0].test(n) && !/^H\d/.test(raw)), term = k && lettered(n, k), mean = k && (k[4] ? k[4] + '. ' : '') + k[2];
    if (/^(Fill|Gullied)/.test(pmc || '') && !k) k = /^Fill/.test(pmc) ? [0, 'Ground moved by people', 'People dug it up, filled it or graded it, so it has no natural layers yet.', '#8b7355'] : [0, i ? 'Sediment laid bare' : 'Washed ground', 'Erosion removed the old topsoil and subsoil.', '#cda56b'], term = /^Fill/.test(pmc) ? 'Fill and graded land' : i ? 'Exposed parent material' : 'Eroded surface', mean = /^Fill/.test(pmc) ? 'Human-transported material. People dug it up, filled it or graded it, so it has no natural horizons yet.' : 'Erosion removed the horizons that were here.';
    if (!k) { const up = hz[0][4], cl = h[4], more = cl != null && up != null && cl >= 1.2 * up && cl - up >= 3; term = i === pan ? 'Fragipan' : i === 0 ? 'Surface layer' : more ? 'Layer with more clay' : i === hz.length - 1 ? 'Lower layer' : 'Middle layer'; mean = i === pan ? 'A dense horizon that holds back roots and water. The survey gives no depth for it, so we chose the layer that passes water slowest.' : 'The survey gives no horizon letter here, so only its properties are shown.';
      k = i === pan ? KINDS[4] : i === 0 ? KINDS[3] : cl != null && up != null && cl >= 1.2 * up && cl - up >= 3 ? KINDS[9] : [0, i === hz.length - 1 ? 'Lower layer' : 'Subsoil', 'The survey gives no letter for this layer, so its history is not stated.', i === hz.length - 1 ? '#cda56b' : '#b27a48']; }
    out.push({ top: h[1], bottom: h[2], name: raw, plain: k[1], term, why: mean, color: k[3], pm: two ? NEWPM.test(pmc || '') ? restOf(c.pm) || 'Not rated' : (pmc === 'Loess' && !/marine/i.test(c.pm || '') ? 'Not rated' : RIVER2[pmc] || 'Not rated') : first, second: two, tex: h[3] || '',
      v: { clay: h[4], ph: h[5], sand: h[6], silt: h[7], om: h[8], cec: h[9], db: h[10], ksat: h[11], awc: h[12], lime: h[13] } });
  });
  out.forEach(l => { for (const q in l.v) if (l.v[q] === undefined) l.v[q] = null; });
  if (c && c.wd != null) out.wet = c.wd; return out;
};

// ---------- what can be shown by depth ----------
const RAMP = [[250, 238, 200], [240, 190, 110], [214, 120, 74], [140, 58, 92], [62, 24, 84]], ACID = [[196, 62, 40], [232, 140, 60], [240, 214, 110], [120, 184, 130], [58, 130, 176]], BLUE = [[236, 244, 246], [160, 205, 222], [84, 154, 196], [40, 96, 156], [22, 48, 100]];
const mix = (R, t) => { const q = clamp(t, 0, 1) * 4, a = Math.min(3, Math.floor(q)); return 'rgb(' + R[a].map((v, i) => Math.round(v + (R[a + 1][i] - v) * (q - a))).join() + ')'; };
const mmh = v => { const q = v * 3.6; return q >= 10 ? Math.round(q) : +q.toPrecision(1); }, one = v => String(+(+v).toFixed(1));
// key: [name, one line, low word, high word, low, high, ramp, how the value reads, axis unit]
const LONG = { cec: 'Cation exchange capacity (CEC)', ksat: 'Saturated hydraulic conductivity (Ksat)' }, DEF = {
  layers: ['Horizon', 'A layer about parallel to the surface, made by soil formation. Its letters come from the soil survey.'], soil: ['Soil series', 'A named soil. The map shows the largest one in each map unit.'], pm: ['Parent material', 'The loose mineral or organic material the soil formed from.'],
  clay: ['Texture', 'The shares of sand, silt and clay.'], ph: ['pH', 'How acid or alkaline the soil is. 7 is neutral.'], om: ['Organic matter', 'Remains of plants and animals, at any stage of decomposition.'], cec: ['Cation exchange capacity (CEC)', 'How many nutrient ions with a positive charge the soil can hold, such as calcium and potassium.'],
  lime: ['Carbonate', 'Mainly calcite and dolomite. Leaching removes it: water moving down takes dissolved material away.'], db: ['Bulk density', 'Dry weight of soil for its volume.'], ksat: ['Saturated hydraulic conductivity (Ksat)', 'How fast water moves through soil that is full of water.'], awc: ['Plant-available water', 'Water the soil can store and roots can take up.'], wet: ['Water table', 'The level below which soil is saturated.'] };
DEF.silt = DEF.sand = DEF.clay; const say = k => `<p><b>${DEF[k][0]}.</b> ${DEF[k][1]}</p>`;
const SHOW = {
  layers: ['Horizons', 'Made by soil formation'], soil: ['Soil series', 'Which soil is where'], pm: ['Parent material', 'What the soil formed from'],
  clay: ['Clay', 'Texture: finest grains', 'Little clay', 'Much', 0, 60, RAMP, v => `${Math.round(v)}% clay`, '%'],
  silt: ['Silt', 'Texture: floury grains', 'Little silt', 'Much', 0, 100, RAMP, v => `${Math.round(v)}% silt`, '%'],
  sand: ['Sand', 'Texture: gritty grains', 'Little sand', 'Much', 0, 100, RAMP, v => `${Math.round(v)}% sand`, '%'],
  ph: ['pH', '7 is neutral', 'Acid', 'Alkaline', 4.5, 8.5, ACID, v => `pH ${one(v)}`, 'pH'],
  om: ['Organic matter', 'Remains of plants', 'Little', 'Much', 0, 3, RAMP, v => `${one(v)}% organic`, '%'],
  cec: ['CEC', 'Nutrients it can hold', 'Little', 'Much', 0, 45, RAMP, v => `${one(v)} cmol/kg`, 'cmol/kg'],
  lime: ['Carbonate', 'Leaching removes it', 'None', 'Much', 0, 20, RAMP, v => v > 0 ? `${one(v)}% carbonate` : 'No carbonate', '%'],
  db: ['Bulk density', 'Tight soil stops roots', 'Loose', 'Tight', 1.1, 1.8, RAMP, v => `${(+v).toFixed(2)} g/cm³`, 'g/cm³'],
  ksat: ['Ksat', 'How fast water moves in', 'Slow', 'Fast', -1, 2, BLUE, v => `${mmh(v)} mm an hour`, 'mm an hour'],
  awc: ['Plant-available water', 'What roots can use', 'Low', 'High', 0, .25, BLUE, v => `${Math.round(v * 100)} mm per 10 cm`, 'mm per 10 cm'],
  wet: ['Water table', 'In the wet season', 'Dry', 'Wet']
};
const tOf = (k, v) => { const s = SHOW[k]; return ((k === 'ksat' ? Math.log10(Math.max(.05, v)) : v) - s[4]) / (s[5] - s[4]); };
const PMKEY = { 'Loess': 'loess', 'Coastal Plain sediment': 'eocene', 'Upland Complex gravel': 'gravel', 'Stream alluvium': 'stream', 'Mississippi River alluvium, sandy and loamy': 'river', 'Mississippi River alluvium, clayey': 'clay', 'Fill and graded land': 'fill', 'Loess over Coastal Plain sediment': 'loess', 'Loess over terrace sediment': 'loess', 'Gullied land, silty': 'loess', 'Gullied land, sandy': 'eocene', 'Limestone residuum': 'limeres', 'Shale residuum': 'shaleres', 'Sandstone residuum': 'sandres', 'Metamorphic rock residuum': 'metares', 'Igneous rock residuum': 'ignres', 'Mixed rock residuum': 'mixres', 'Colluvium': 'slope', 'Old alluvium': 'oldalluv', 'Glacial till': 'till', 'Glacial outwash': 'outwash', 'Lake sediment': 'lakesed', 'Windblown sand': 'dune', 'Organic material': 'peat', 'Volcanic ash': 'ash', 'Rock at the surface': 'rock' };
// Outside the five Memphis counties the cards come from ground-away.json, so no Memphis measurement is shown there
const FAR = { loess: 'loess2', stream: 'stream2', eocene: 'coast2', fill: 'fill2', slope: 'slope', oldalluv: 'oldalluv' }, NEWPM = /residuum$|^(Colluvium|Old alluvium|Glacial|Lake sed|Windblown|Organic|Volcanic|Rock at)/;
const awayNow = () => { const S = HOST && HOST.scene(), e = S && HOST.eye(), m = e && HOST.soilAt(e.x, e.y); return !!m && !FIVE.test(m.area || ''); }, cardOf = (k, area) => { const M = DB.mats[k]; return M && M.by && M.by[area] ? Object.assign({}, M, M.by[area]) : M; };
const restOf = pm => { const t = String(pm || '').toLowerCase().split(/ over /).slice(1).join(' over '); if (!t) return ''; if (!/residuum|weathered/.test(t)) return /alluvi/.test(t) ? 'Old alluvium' : ''; const k = [/limestone|dolomite|dolostone/.test(t) && 'Limestone', /shale|siltstone/.test(t) && 'Shale', /sandstone|quartzite/.test(t) && 'Sandstone', /metased|metamorph|slate|gneiss|schist|phyllite/.test(t) && 'Metamorphic rock'].filter(Boolean); return (k.length === 1 ? k[0] : 'Mixed rock') + ' residuum'; };
let DB = null, HOST = null; const BLANK = { name: 'Not known', col: '#6f6f6f', pat: '', one: '' }, GAP = { name: '', col: '#2b2b2b', pat: '' }, mat = k => k === 'gap' ? GAP : DB && DB.mats[k] || BLANK;
const pmCol = p => mat(PMKEY[p]).col, fillOf = (l, by, m) => {
  if (l.fill) return l.fill; if (by === 'soil') return m && m.soilCol || l.color; if (by === 'pm') return pmCol(l.pm); if (by === 'wet') return l.wetCol || '#c9b48e';
  if (by !== 'layers' && SHOW[by]) { const v = l.v && l.v[by]; return v == null ? '#565656' : mix(SHOW[by][6], tOf(by, v)); } return l.color;
};
// Little marks that tell the materials apart without color: pebbles, sand dots, clay lines
function pattern(g, pat, x, y, w, h, s) {
  if (!pat || pat === 'silt' || w < 3 || h < 5) return; g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.fillStyle = g.strokeStyle = 'rgba(255,255,255,.34)'; g.lineWidth = 1.2; const d = pat === 'sand' ? 9 : pat === 'clay' ? 15 : 21, X0 = Math.floor(x / d) * d; s = s || 0;
  for (let j = 0, q = y + d / 2; q < y + h + d; q += d, j++) for (let i = 0, p = X0 + (j % 2 ? d / 2 : 0); p < x + w + d; p += d, i++) { const n = Math.abs(Math.sin((i + Math.round(X0 / d)) * 12.9898 + j * 78.233)) % 1; g.beginPath();
    if (pat === 'sand') { g.arc(p + n * 4, q + n * 3, 1.1, 0, 7); g.fill(); } else if (pat === 'clay') { g.moveTo(p, q); g.lineTo(p + 8, q); g.stroke(); } else if (pat === 'gravel') { g.ellipse(p + n * 5, q + n * 5, 3 + n * 4, 2.4 + n * 2.6, n * 3, 0, 7); g.stroke(); } else { const r = 3 + n * 5; g.moveTo(p, q - r); g.lineTo(p + r, q + r * .7); g.lineTo(p - r * .8, q + r * .5); g.closePath(); g.stroke(); } }
  g.restore();
}
function hatch(g, x, y, w, h) { g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.fillStyle = '#2b2b2b'; g.fillRect(x, y, w, h); g.strokeStyle = 'rgba(255,255,255,.13)'; g.lineWidth = 1; g.beginPath(); for (let q = Math.floor((x - h) / 12) * 12; q < x + w; q += 12) { g.moveTo(q, y + h); g.lineTo(q + h, y); } g.stroke(); g.restore(); }
// One soil as a core. box: {x, y, w, h, top, bottom, by, labels}, depths in cm. A negative top sits above today's surface.
G.drawColumn = function (g, layers, b) {
  const top = b.top == null ? Math.min(0, layers.length ? layers[0].top : 0) : b.top, bot = b.bottom == null ? 200 : b.bottom, k = b.h / (bot - top), Y = v => b.y + (clamp(v, top, bot) - top) * k, by = b.by || 'layers', put = [];
  g.save(); hatch(g, b.x, Y(0), b.w, b.y + b.h - Y(0));
  for (const l of layers) { const y0 = Y(l.top), y1 = Y(l.bottom); if (y1 - y0 < .4) continue; g.fillStyle = fillOf(l, by); g.fillRect(b.x, y0, b.w, y1 - y0); if (by === 'pm' || l.fill) pattern(g, l.pat || mat(PMKEY[l.pm]).pat, b.x, y0, b.w, y1 - y0); g.fillStyle = 'rgba(0,0,0,.45)'; g.fillRect(b.x, y1 - .5, b.w, 1); put.push({ l, y0, y1 }); }
  const s = g.createLinearGradient(b.x, 0, b.x + b.w, 0); s.addColorStop(0, 'rgba(0,0,0,.42)'); s.addColorStop(.28, 'rgba(255,255,255,.14)'); s.addColorStop(.6, 'rgba(0,0,0,0)'); s.addColorStop(1, 'rgba(0,0,0,.42)'); g.fillStyle = s; g.fillRect(b.x, b.y, b.w, b.h);
  if (top < 0) { g.fillStyle = '#fff'; g.fillRect(b.x - 5, Y(0) - 1, b.w + 10, 2); }
  if (b.labels) labels(g, put.map(q => ({ y0: q.y0, y1: q.y1, a: textOf(q.l, by)[0], b: textOf(q.l, by)[1] })), b.x + b.w, b.y, b.y + b.h, b.labelW || 150);
  g.restore(); return put;
};
const span = l => `${Math.round(l.top)} to ${Math.round(l.bottom)} cm`;
function textOf(l, by) {
  if (l.deep) return l.deep; if (by === 'layers' || by === 'soil') return [l.term || l.plain, span(l)]; if (by === 'pm') return [mat(PMKEY[l.pm]).name, span(l)]; if (by === 'wet') return [l.wetText, span(l)];
  const v = l.v[by]; return [v == null ? 'Not given' : SHOW[by][7](v), span(l)];
}
const DARK = c => { const n = parseInt(c.slice(1), 16), v = [n >> 16, n >> 8 & 255, n & 255].map(q => (q /= 255) <= .03928 ? q / 12.92 : Math.pow((q + .055) / 1.055, 2.4)); return .2126 * v[0] + .7152 * v[1] + .0722 * v[2] > .3; };
function wrap(g, t, w) { const out = []; let b = ''; for (const q of t.split(' ')) { if (b && g.measureText(b + ' ' + q).width > w) { out.push(b); b = q; } else b = b ? b + ' ' + q : q; } out.push(b); return out; }
// Labels to the right of a core, spread out so that they never overlap, each joined to its layer
function labels(g, list, x, y0, y1, w, hits) {
  g.textBaseline = 'middle'; g.textAlign = 'left'; const pad = 8, tw = w - 40, sm = innerWidth < 350, fz = sm ? 13 : 15, lh = sm ? 15 : 17;
  for (const q of list) { g.font = `600 ${fz}px ` + FONT; q.t = wrap(g, q.a, tw).slice(0, 5); q.h = q.t.length * lh + lh + (sm ? 5 : 8); q.y = clamp((Math.max(y0, q.y0) + Math.min(y1, q.y1)) / 2 - q.h / 2, y0, y1 - q.h); }
  let need = list.reduce((a, q) => a + q.h + 3, 0); while (need > y1 - y0 && list.length > 1) { let k = 0; list.forEach((q, i) => { if (q.y1 - q.y0 < list[k].y1 - list[k].y0) k = i; }); need -= list[k].h + 3; list.splice(k, 1); }
  for (let i = 1; i < list.length; i++) list[i].y = Math.max(list[i].y, list[i - 1].y + list[i - 1].h + 3);
  for (let i = list.length - 1, lim = y1; i >= 0; i--) { list[i].y = Math.min(list[i].y, lim - list[i].h); lim = list[i].y - 3; }
  for (const q of list) {
    const m = (Math.max(y0, q.y0) + Math.min(y1, q.y1)) / 2, lx = x + 14, ly = q.y + q.h / 2; g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(x, m); g.lineTo(lx, ly); g.stroke();
    g.fillStyle = 'rgba(14,14,14,.8)'; g.beginPath(); if (g.roundRect) g.roundRect(lx, q.y, w - 14, q.h, 8); else g.rect(lx, q.y, w - 14, q.h); g.fill();
    g.fillStyle = '#fff'; g.font = `600 ${fz}px ` + FONT; q.t.forEach((t, i) => g.fillText(t, lx + pad, q.y + (sm ? 11 : 13) + i * lh)); g.fillStyle = '#d2d2d2'; g.font = (sm ? '12px ' : '13px ') + FONT; g.fillText(q.b, lx + pad, q.y + (sm ? 11 : 13) + q.t.length * lh - 1, w - 14 - pad - 17);
    if (q.go) { g.strokeStyle = '#fff'; g.lineWidth = 1.8; g.beginPath(); g.moveTo(x + w - 13, ly - 5); g.lineTo(x + w - 8, ly); g.lineTo(x + w - 13, ly + 5); g.stroke(); if (hits) hits.push([lx, q.y, x + w, q.y + q.h, q.go]); }
  }
}

// ---------- what lies deeper: parent materials, from maps and drill holes ----------
const TILES = {}, UNDER = { 4: 'eocene', 8: 'eocene', 13: 'eocene', 17: 'eocene', 12: 'gravel' };      // DeSoto County, state map OF-276. Class 1 is stream sediment
function tile(la, lo) {
  const a = Math.floor(la * 10 + 1e-6) / 10, b = Math.floor(lo * 10 + 1e-6) / 10, k = a.toFixed(1) + '_' + b.toFixed(1); let t = TILES[k];
  if (!t) { t = TILES[k] = { d: null, a, b }; const i = new Image(); i.onload = () => { const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(i, 0, 0); t.d = g.getImageData(0, 0, i.width, i.height).data; t.w = i.width; V.dirty = true; if (V.on && V.tab === 'mats') matsPage(); }; i.onerror = () => { t.none = true; }; i.src = (HOST && HOST.base || '') + 'ground2/' + k + '.png'; }
  tile.of = t; if (!t.d) return null; const x = clamp(Math.floor((lo - t.b) * 2000), 0, 199), y = clamp(199 - Math.floor((la - t.a) * 2000), 0, 199); const get = n => t.d[(y * t.w + x + n * 200) * 4];
  // the base of the loose deposits, eased between squares so that the slice has no steps
  get.base = () => { const u = clamp((lo - t.b) * 2000 - .5, 0, 199), v = clamp(199.5 - (la - t.a) * 2000, 0, 199), i = Math.min(198, Math.floor(u)), j = Math.min(198, Math.floor(v)), a = u - i, b = v - j, q = (c, d) => t.d[((j + d) * t.w + i + c + 200) * 4], w = [q(0, 0), q(1, 0), q(0, 1), q(1, 1)]; if (w.some(z => !z)) return get(1) / 5 || null; return ((w[0] * (1 - a) + w[1] * a) * (1 - b) + (w[2] * (1 - a) + w[3] * a) * b) / 5; };
  return get;
}
// Outside the Memphis area: the material that the survey names beneath the loess, with a card that holds only the survey's words
const BELOW = [[/limestone/, 'Weathered limestone'], [/sandstone/, 'Weathered sandstone'], [/shale/, 'Weathered shale'], [/residuum/, 'Weathered rock'], [/till/, 'Glacial till'], [/outwash/, 'Glacial outwash'], [/lacustrine/, 'Lake sediment'], [/alluvi/, 'River or stream sediment'], [/gravelly marine/, 'Gravelly coastal sediment'], [/marine/, 'Old sea or coastal sediment']];
function under(pm) {
  const t = pm.split(/ over /i).slice(1).join(' over '), n = t ? (BELOW.find(q => q[0].test(t.toLowerCase())) || [0, 'Older material'])[1] : 'A different material', k = 'under:' + n; if (!DB) return k;
  DB.mats[k] = { name: n, col: '#7d6b5d', pat: 'mix', one: 'Lies under the loess', origin: t ? `The survey calls this soil’s parent material “${pm}”.` : 'The survey marks a second parent material here, but does not name it.', none: 'The app has no measurements of this material.', stats: [], src: [SURVEY] }; return k;
}
const SH = 'TN157', L = (key, top, bot, lo, hi, how, open) => ({ key, top, bot, lo, hi, how, open });
// place: {lat, lon, elev, pmc, area, comp}. Gives [{key, top, bot, lo, hi, how, open}] in metres. lo and hi are the range of the bottom. open: the bottom is not known.
G.stack = function (p) {
  const t = p.lat == null ? null : tile(p.lat, p.lon); if (!t && p.lat != null && !tile.of.none) { const q = []; q.wait = true; return q; } const at = n => { const v = t ? t(n) : 0; return v || null; }, w = ((p.comp && p.comp.n) || '').split(/[ ,(]/)[0], pr = G.profile(p.comp || {}, p.pmc), sec = pr.find(l => l.second), out = [], sh = p.area === SH;
  const ER = 8.6, NINE = 'Nine of ten wells were within 8.6 m of this map', BM = 'Mapped from about 250 wells and a 2023 University of Memphis map. ' + NINE, near = sh && t ? around(p) : null, mapB = sh && t ? t.base() : null, clay = mapB && near && near.deep > mapB ? near.deep : mapB, BH = clay && clay !== mapB ? `${near.many} drill holes within 1 km were still in loose deposits, the middle one at ${m1(near.deep)}. So the base is at least about that deep` : BM, DR = 'Modeled from drill holes and elevation', MD = 'Middle value and range of Shelby County drill holes. Not measured here';
  const coast = d => out.push(L('eocene', d, null, null, null, 'Its base is far deeper', true)), unk = () => { if (out.length) out[out.length - 1].open = true; };
  const lo = d => Math.max(d, clay === mapB ? mapB - ER : mapB), hi = (clay || 0) + ER;
  // what lies between the loess and the old beds: named after the nearest drill hole within 1 km, otherwise the Upland Complex, as in most holes
  const gravel = d => {
    if (clay == null) { out.push(L('gravel', d, d + 11.4, d + 1.8, d + 24.1, MD)); return coast(d + 11.4); }
    if (clay <= d + 1) { coast(d); out[out.length - 1].how = 'The map puts these beds right under the loess here. ' + NINE + ', so other deposits may lie between'; return; }
    const hole = near && near.units.length ? `a drill hole ${farOf(near.d)} ${near.dir}` : '', low = !hole && near && near.low, u = (hole ? near.units : [[low ? 'sandgravel' : 'gravel', 0, clay]]).filter((z, i, A) => z[1] < clay - .5 && (z[2] > d + .5 || i === A.length - 1)); let top = d; const named = hole && u.length; if (!u.length) u.push(['sandgravel', 0, clay]);
    u.forEach((z, i) => { const last = i === u.length - 1; if (last) out.push(L(z[0], top, clay, lo(top), hi, BH + (named ? `. Named after ${hole}` : hole ? '. The nearest drill hole through loess does not show which deposit this is' : low ? '. The drill holes within 1 km met no loess, so they do not show which deposit this is' : ''))); else { out.push(L(z[0], top, z[2], null, null, `Found in ${hole}. Not measured here`)); top = z[2]; } }); coast(clay);
  };
  const k = p.pmc;
  if (k === 'Loess' || k === 'Gullied land, silty') {
    if (sh) { const v = at(0), d = p.loess != null ? p.loess : v ? v / 10 : null; if (d != null) out.push(L('loess', 0, Math.max(.3, d), Math.max(0, d - 3), d + 3, DR + '. The error is about 3 m')); else out.push(L('loess', 0, 7.9, 1, 14.9, MD)); gravel(out[0].bot); }
    else if (p.area === 'MS033' && at(3) && at(3) !== 1) { const u = UNDER[at(3)] || 'eocene', g5 = at(4); out.push(L('loess', 0, 3.4, 2.1, 4.6, 'The mappers’ estimate for these map sheets, not a measurement here')); if (u === 'gravel') { const b = g5 ? Math.max(4, g5 / 6) : null; if (b) { out.push(L('gravel', 3.4, b, Math.max(3.4, b - 3), b + 3, 'Modeled from the state geologic map. The error is about 3 m')); coast(b); } else { out.push(L('gravel', 3.4, null, null, null, 'The state map shows it here. Its base is not mapped', true)); } } else coast(3.4); }
    else if (/ over /i.test((p.comp && p.comp.pm) || '')) { const u = under(p.comp.pm); if (sec) { out.push(L('loess', 0, sec.top / 100, null, null, 'Typical depth in the soil survey')); out.push(L(u, sec.top / 100, null, null, null, 'Its base is not known here', true)); } else { out.push(Object.assign(L('loess', 0, 3, null, null, 'The survey does not say how deep it goes'), { say: 'On top' }), Object.assign(L('gap', 3, 5), { say: '' }), Object.assign(L(u, 5, null, null, null, 'The survey does not say where it begins', true), { say: 'Under the loess' })); } }
    else if (sec) { out.push(L('loess', 0, sec.top / 100, null, null, 'Typical depth in the soil survey')); out.push(L(under(''), sec.top / 100, null, null, null, 'The survey does not name it. Its base is not known here', true)); }
    else { out.push(L('loess', 0, null, null, null, 'No map gives its depth here', true)); }
  } else if (k === 'Loess over Coastal Plain sediment' || k === 'Loess over terrace sediment') { const d = sec ? sec.top / 100 : /^(Lexington|Providence)$/.test(w) && FIVE.test(p.area || '') ? .9 : (q => q ? q.top / 100 : null)(pr.find((l, i) => i && l.v.sand != null && l.v.sand >= 30 && pr[i - 1].v.sand != null && pr[i - 1].v.sand < 20)); if (d) { out.push(L('loess', 0, d, null, null, 'Typical depth in the soil survey')); if (/Coastal/.test(k) && /gravelly/i.test((p.comp && p.comp.pm) || '')) out.push(L(under(p.comp.pm), d, null, null, null, 'Its base is not known here', true)); else if (/Coastal/.test(k)) coast(d); else if (clay != null && clay > d + 1) { out.push(L('terrace', d, clay, lo(d), hi, BH)); coast(clay); } else { out.push(L('terrace', d, null, null, null, 'Its base is not known here', true)); } } else { out.push(L('loess', 0, null, null, null, 'The survey gives no depth for the change', true)); } }
  else if (k === 'Coastal Plain sediment' || k === 'Gullied land, sandy') coast(0);
  else if (k === 'Upland Complex gravel' && clay != null && clay > 1) { out.push(L('gravel', 0, clay, lo(0), hi, BH)); coast(clay); }
  else if (k === 'Upland Complex gravel') { out.push(L('gravel', 0, null, null, null, 'Its base is not known here', true)); }
  else if (k === 'Stream alluvium') { if (sh) { out.push(L('stream', 0, 5.2, 2.4, 9.2, MD)); if (clay != null && clay > 6.5) { out.push(L('streamsand', 5.2, clay, lo(5.2), hi, BH)); coast(clay); } else { out.push(L('streamsand', 5.2, null, null, null, 'Its base is not known here', true)); } } else { out.push(L('stream', 0, null, null, null, 'No map gives its depth here', true)); } }
  else if (NEWPM.test(k || '')) {
    const key = PMKEY[k], c = p.comp || {}, rock = /bedrock/i.test(c.rk || '') && c.rd != null ? c.rd / 100 : null, two = sec && restOf(c.pm), end = 'No map gives its depth here';
    if (key === 'rock') out.push(L('rock', 0, null, null, null, 'The survey maps rock or rubble here', true));
    else if (two) { out.push(L(key, 0, sec.top / 100, null, null, 'Typical depth in the soil survey')); if (rock != null && rock > sec.top / 100) out.push(L(PMKEY[two], sec.top / 100, rock, null, null, 'Typical depth in the soil survey'), L('rock', rock, null, null, null, 'Rock starts here', true)); else out.push(L(PMKEY[two], sec.top / 100, null, null, null, end, true)); }
    else if (rock != null) out.push(L(key, 0, rock, null, null, 'Typical depth to rock in the soil survey'), L('rock', rock, null, null, null, 'Rock starts here', true));
    else { const d = Math.max(0, ...pr.map(l => l.bottom)) / 100; out.push(L(key, 0, null, null, null, d ? `The survey describes the top ${m1(d)} and meets no rock. ${end}` : end, true)); }
  }
  else if (/^Mississippi River/.test(k || '') && !FIVE.test(p.area || '')) out.push(L(/clayey/.test(k) ? 'clay' : 'river', 0, null, null, null, 'No map gives its depth here', true));
  else if (/^Mississippi River/.test(k || '')) {
    const b = at(2) ? at(2) / 2.5 : { AR035: 44, TN157: 36, TN167: 46, MS033: 39 }[p.area], top = /clayey/.test(k) ? 'clay' : 'river', ms = p.area === 'MS033', f = ms ? [4.5, 1.8, 7.3] : [10.1, 5.5, 15.2], src = ms ? 'Range in four drill holes in DeSoto and Tunica Counties' : 'Middle value and range of five Shelby County drill holes. Not measured here';
    const thin = top === 'clay' && / over /i.test((p.comp && p.comp.pm) || '') ? sec || pr.find((l, i) => i && l.v.clay != null && l.v.clay < 35) : null;
    if (thin) { out.push(L('clay', 0, thin.top / 100, null, null, 'Typical depth in the soil survey')); out.push(L('river', thin.top / 100, f[0], f[1], f[2], src)); } else out.push(L(top, 0, f[0], f[1], f[2], src)); if (b) { out.push(L('riversand', f[0], b, b - 8, b + 8, 'USGS map of the base of the river alluvium. The error is about 6 to 8 m')); coast(b); } else { out.push(L('riversand', f[0], null, null, null, 'Its base is not known here', true)); }
  } else if (k === 'Fill and graded land') { if (sh) { out.push(L('fill', 0, 3, .6, 4.3, (/fill|levee/i.test(p.unit || '') ? '' : 'This land was graded, so it may be cut and not filled. ') + 'Range in 21 Shelby County drill holes through fill. Not measured here')); out.push(L('silt', 3, null, null, null, 'Loess or silty alluvium lies below. Its base is not known here', true)); } else out.push(L('fill', 0, null, null, null, 'No map gives its depth here', true)); }
  if (out.length > 1 && out[out.length - 1].top == null) out.pop(); if (out[0] && t && at(6)) { const c = at(6); out[0].sure = Math.floor(c / 20); out[0].other = c % 20; out[0].why = at(5); } if (p.area && !FIVE.test(p.area)) out.forEach(s => { if (DB && DB.mats[FAR[s.key]]) s.key = FAR[s.key]; s.area = p.area; }); return out;
};
// Drill holes within 1 km. One hole that disagrees with the map does not beat it: in 11 tests with a hole over 6 m deeper than the map, the map was closer.
// Holes that stopped in loose deposits are true minimums, so three or more of them that went deeper than the map set the least depth.
const NEAR = new Map();
function around(p) {
  if (!DB || p.lat == null) return null; const id = p.lat.toFixed(3) + p.lon.toFixed(3); if (NEAR.has(id)) return NEAR.get(id); const at = { la: p.lat, lo: p.lon }, q = DB.logs.filter(l => l.k === 'hole').map(l => ({ l, d: kmOf(at, l) })).filter(z => z.d < 1).sort((a, b) => a.d - b.d), r = { deep: 0, many: 0, units: [] };
  const ends = q.map(z => z.l.l[z.l.l.length - 1]).filter(z => z[3] && z[0] !== 'eocene').map(z => z[2]).sort((a, b) => a - b); if (ends.length >= 3) { r.deep = ends[Math.floor((ends.length - 1) / 2)]; r.many = ends.length; }
const n = q.find(z => z.l.l.some(u => /^(loess|peoria|roxana|loveland|crowley)$/.test(u[0]))); r.low = !n && q.length > 0; if (n) { r.units = n.l.l.filter(u => !/^(loess|peoria|roxana|loveland|crowley|fill|silt|top|eocene)$/.test(u[0]) && DB.mats[u[0]]); r.d = n.d; r.dir = dirOf(at, n.l); } NEAR.set(id, r); return r;
}
const farOf = d => d < 1 ? `${Math.max(10, Math.round(d * 100) * 10)} m` : `${d < 10 ? d.toFixed(1) : Math.round(d)} km`;
const m1 = v => v < 1 ? `${Math.round(v * 100)} cm` : v < 10 ? `${+v.toFixed(1)} m` : `${Math.round(v)} m`;
const WHY = ['', 'Two or more sources agree', 'No detailed geologic map covers this place, but the land shape fits', 'It is close to a line between two materials', 'The land shape does not settle it', 'It is Mississippi River alluvium for sure. Only the soil map says whether clay or sand is on top', '', '', '', '', 'The soil map and the geologic map disagree', 'The land shape does not fit the soil map', 'People filled or cut the ground since the survey', 'People graded or filled this land, so the natural material may be buried or gone', 'Gullies may have cut through to what lies below', 'The geologic map shows fill here', 'A landform map shows clayey river alluvium here', 'This map area mixes materials', 'Small outcrops like this are poorly mapped'], OTHER = ['', 'loess', 'thin loess over Coastal Plain sand', 'Coastal Plain sand', 'Upland Complex gravel', 'gullied land', 'stream alluvium', 'loess over terrace sand', 'clayey Mississippi River alluvium', 'sandy and loamy Mississippi River alluvium', 'fill', 'a pit', 'water', 'graded land'];
const sureText = s => s.sure ? `<b>${['', 'Uncertain', 'Likely', 'Well supported'][s.sure]}.</b> ${WHY[s.why] ? WHY[s.why] + '. ' : ''}${s.sure < 3 && s.other && OTHER[s.other] ? `Other evidence points to ${OTHER[s.other]}.` : ''}` : '';
const deepText = s => s.say != null ? s.say : s.open ? (s.top ? `From about ${m1(s.top)} down` : 'Depth not known here') : s.lo != null ? `To ${m1(s.bot)} (${s.lo < 1 ? +s.lo.toFixed(1) : m1(s.lo).replace(/ m$/, '')} to ${m1(s.hi)})` : s.top ? `${m1(s.top)} to ${m1(s.bot)}` : `To about ${m1(s.bot)}`;
const stackMax = st => { let d = 0; for (const s of st) d = Math.max(d, s.open ? s.top + 3 : s.bot); return Math.max(8, d * 1.18); };

// ---------- the view ----------
const V = G.view = { on: false, tab: 'soil', by: 'layers', d: null, dep: 200, yc: null, still: false, hits: [], dirty: true, key: '' };
const CSS = `#gc{position:absolute;inset:0;color:#f5f5f5;font:16px/1.35 ${FONT};-webkit-user-select:none;user-select:none;touch-action:none;-webkit-tap-highlight-color:transparent}#gc canvas{position:absolute;left:0;top:0}
#gc button,#gc select{font:inherit;color:inherit;background:none;border:0;padding:0;margin:0;cursor:pointer;touch-action:manipulation}#gc .gcg{background:rgba(18,18,18,.82);border-radius:12px}
#gctop{position:absolute;left:10px;right:10px;top:calc(8px + env(safe-area-inset-top));display:flex;gap:8px;align-items:flex-start;pointer-events:none}#gctop>*{pointer-events:auto}#gcname{padding:0 12px;min-height:44px;margin-right:auto;min-width:0;display:flex;flex-direction:column;justify-content:center}
#gci{flex:none;width:44px;height:44px;font:italic 600 18px Georgia,serif!important}#gchint{position:absolute;left:10px;right:10px;top:calc(60px + env(safe-area-inset-top));padding:7px 12px;font-size:15px;line-height:1.3;font-weight:600;pointer-events:none}#gchint[hidden]{display:none}
#gc .gcx{flex:none;width:44px;height:44px;font-size:26px;line-height:1;text-align:center}
#gcby{min-height:44px;text-align:left!important;font-weight:600!important;font-size:15px!important;line-height:1.15!important}#gcby::after{content:" ▾"}#gcleg{display:flex;align-items:center;gap:7px;font-size:12.5px;line-height:1.2;white-space:nowrap}#gcby:not([hidden])+#gcleg{margin:-7px 0 6px}#gcleg:empty{display:none}#gcleg i{flex:1;height:9px;border-radius:4px;min-width:20px}#gchold{flex:none;width:44px;height:44px}#gchold svg{display:block;margin:auto}#gchold[aria-pressed=true]{background:#f5f5f5;color:#111}
#gcnav{position:absolute;left:0;right:0;bottom:0;display:grid;grid-template-columns:repeat(3,1fr);background:#121212;padding-bottom:env(safe-area-inset-bottom)}#gcnav button{height:50px;font-size:15px;color:#c4c4c4}#gcnav button[aria-pressed=true]{color:#fff;font-weight:600;box-shadow:inset 0 2px #fff}
#gcp{position:absolute;left:0;right:0;bottom:0;background:#161616;border-radius:18px 18px 0 0;display:flex;flex-direction:column;overflow:hidden;padding-bottom:env(safe-area-inset-bottom)}#gcp[hidden]{display:none}#gcp.full{top:0;border-radius:0;padding-top:env(safe-area-inset-top)}
#gcp .hd{flex:none;display:flex;align-items:center;min-height:54px;padding:4px 4px 2px 16px}#gcp .hd>div{flex:1;min-width:0}#gcp h2{margin:0;font-size:18px;line-height:1.2;font-weight:600}#gcp .hd small{display:block;color:#bdbdbd;font-size:13.5px;line-height:1.3}#gcp .bk{width:44px;height:44px;font-size:32px!important;line-height:1;margin-left:-14px!important}#gcp .nf{width:44px;height:44px;font:italic 600 18px Georgia,serif!important;color:#c4c4c4}
#gcp .bd{flex:1;min-height:0;overflow:hidden;padding:0 16px 10px;position:relative}#gcp .bd p{margin:0 0 9px;font-size:15.5px;line-height:1.4}#gcp .bar{flex:none;display:flex;border-top:1px solid #333}#gcp .bar button{flex:1;height:50px;font-size:15px;color:#c4c4c4}#gcp .bar button[aria-pressed=true]{color:#fff;font-weight:600;box-shadow:inset 0 2px #fff}#gcp .bar button:disabled{opacity:.3}
#gc .g2{display:grid;grid-template-columns:1fr 1fr;gap:0 14px}#gc .g2 button{text-align:left;min-height:47px;border-top:1px solid #303030}#gc .g2 b{display:block;font-size:15.5px;font-weight:600;line-height:1.2}#gc .g2 small{color:#b5b5b5;font-size:12.5px;line-height:1.2;display:block}#gc .g2 button[aria-pressed=true] b::before{content:"✓ "}#gc .g2 .m{display:flex;align-items:center;gap:9px;min-height:48px}#gc .g2 .m b{font-size:15px;line-height:1.15}#gc .g2 .m i{flex:none;width:18px;height:30px;border-radius:4px}
#gc dl{margin:0;font-size:15.5px;line-height:1.36}#gc dt{color:#b5b5b5;font-size:13px}#gc dd{margin:0 0 8px}#gc .bars{display:flex;height:34px;border-radius:7px;overflow:hidden;margin:4px 0 3px;color:#111;font-size:13px;font-weight:600}#gc .bars span{display:flex;align-items:center;justify-content:center;overflow:hidden;white-space:nowrap;min-width:0}#gc .cap{color:#b5b5b5;font-size:12.5px;line-height:1.3;margin:0 0 8px}#gc .st{display:grid;grid-template-columns:minmax(92px,auto) 1fr;gap:1px 12px;font-size:14.5px;line-height:1.3;margin-bottom:5px}#gc .st b{font-weight:600}#gc .st span{grid-column:1/3;color:#bdbdbd;font-size:13px}#gc .kk{display:flex;flex-wrap:wrap;gap:1px 12px;font-size:13px;margin-bottom:3px}#gc .kk i{display:inline-block;width:11px;height:11px;border-radius:3px;margin-right:5px;vertical-align:-1px}
#gc .go{display:block;width:100%;min-height:44px;margin-top:4px;border:1px solid #666;border-radius:9px;font-size:15px;font-weight:600}#gc .ct{display:grid;grid-template-columns:1fr auto auto;gap:3px 14px;font-size:14.5px;line-height:1.3;margin-bottom:6px}#gc .ct b{text-align:right;font-weight:600;white-space:nowrap}#gc .ct i{font-style:normal;color:#bdbdbd;font-size:13px;white-space:nowrap;text-align:right}#gc .ct em{grid-column:2/4;font-style:normal;color:#bdbdbd;text-align:right}#gc .cs{display:grid;grid-template-columns:auto 1fr auto;gap:9px 12px;align-items:center;font-size:15px}#gc .cs u{display:block;height:14px}#gc .cs u i{display:block;height:14px;border-radius:3px;background:#cfa978}#gc .cs b{font-weight:600;text-align:right;white-space:nowrap}#gc .rw{display:flex;gap:8px;margin-bottom:8px}#gc .rw button{flex:1;height:44px;border:1px solid #666;border-radius:9px;font-size:14.5px;font-weight:600;white-space:nowrap}#gc .hr{border-top:1px solid #333;margin:4px 0 8px}#gc a{color:#fff}#gcsite{max-width:100%;font-weight:600!important;font-size:18px!important;padding:6px 0!important;border-radius:8px}#gcsite option{color:#111}
@media(max-width:349px){#gc .g2{gap:0 10px}#gc .g2 button{min-height:44px}#gc .g2 b{font-size:13.5px;line-height:1.15}#gc .g2 small{font-size:11.5px;line-height:1.15}#gc dl{font-size:14px;line-height:1.28}#gc dt{font-size:12.5px}#gc dd{margin-bottom:5px}#gc .g2 .m{min-height:44px}#gc .g2 .m b{font-size:14px}#gc .g2 .m i{height:26px}#gc .ct{gap:1px 10px;font-size:14px}#gcp h2{font-size:16.5px}#gcp .hd small{font-size:12.5px}#gcname{padding:0 9px}#gcby{font-size:14px!important}}
#gcaim{position:absolute;left:50%;width:0;height:0;pointer-events:none}body.gcon #cal{visibility:hidden}body.gcon:not(.paper) #ov,body.gcon:not(.paper) #gl{opacity:.004}`;
// The app keeps drawing its lines behind the slice. Hidden fully (opacity 0), Chromium saves up those drawings and the page stops for 30 s on closing. At .004 nobody sees them and nothing piles up.
let cv, g, W = 1, H = 1, DPR = 1, raf = 0, bg = null, anim = null;
function build() {
  const old = $('gc'); if (old) old.remove(); if (!$('gccss')) { const s = document.createElement('style'); s.id = 'gccss'; s.textContent = CSS; document.head.appendChild(s); } const d = document.createElement('div'); d.id = 'gc';
  d.innerHTML = `<canvas id="gccv"></canvas><div id="gctop"><div id="gcname" class="gcg"><button id="gcby"></button><div id="gcleg"></div></div><button id="gchold" class="gcg" aria-pressed="false" aria-label="Hold the picture still"></button><button id="gci" class="gcg" aria-label="What the words mean">i</button><button class="gcx gcg" data-x aria-label="Close">&times;</button></div><div id="gchint" class="gcg" hidden></div>
<div id="gcnav"><button data-t="soil">Horizons</button><button data-t="deep">Parent material</button><button data-t="mats">Drill holes</button></div><div id="gcp" hidden></div>`;
  HOST.root.appendChild(d); cv = $('gccv'); g = cv.getContext('2d');
  d.addEventListener('click', e => { const x = e.target.closest('[data-x]'), t = e.target.closest('#gcnav [data-t]'); if (x) return G.close(); if (t) return tab(t.dataset.t); });
  $('gcby').onclick = menu; $('gci').onclick = words; $('gchold').onclick = () => hold(!V.still);
  press(cv, (x, y) => { for (let i = V.hits.length - 1; i >= 0; i--) { const q = V.hits[i]; if (x >= q[0] && x <= q[2] && y >= q[1] && y <= q[3]) return q[4](); } });
}
addEventListener('resize', () => { if (!V.on) return; sizeUp(); V.dirty = true; if (V.redo) V.redo(); });
// Older Safari sends no click after a slow press, so a press counts when the finger lifts close to where it landed. The click that may follow is dropped, or it would hit the page that just opened.
function press(el, fn) {
  let at = null; el.addEventListener('pointerdown', e => { at = [e.clientX, e.clientY]; }); el.addEventListener('pointercancel', () => { at = null; });
  el.addEventListener('pointerup', e => { if (!at || Math.hypot(e.clientX - at[0], e.clientY - at[1]) > 14) { at = null; return; } at = null; const drop = c => { c.stopPropagation(); c.preventDefault(); end(); }, end = () => removeEventListener('click', drop, true); addEventListener('click', drop, true); setTimeout(end, 350); const r = el.getBoundingClientRect(); fn(e.clientX - r.left, e.clientY - r.top); });
}
const log = t => { if (HOST && HOST.note) HOST.note('slice: ' + t); };
const ICON = p => p ? '<svg width="18" height="20" viewBox="0 0 18 20"><path d="M3 2l13 8-13 8z" fill="currentColor"/></svg>' : '<svg width="18" height="20" viewBox="0 0 18 20"><path d="M3 2h4v16H3zM11 2h4v16h-4z" fill="currentColor"/></svg>';
function hold(on, quiet) {      // keeps the picture and the cut as they are, so the phone can be lowered
  if (on && !V.still) { const s = HOST.camera && HOST.camera(); bg = null; if (s && s.videoWidth) { bg = document.createElement('canvas'); bg.width = Math.round(W * DPR); bg.height = Math.round(H * DPR); const k = Math.max(bg.width / s.videoWidth, bg.height / s.videoHeight), w = s.videoWidth * k, h = s.videoHeight * k; try { bg.getContext('2d').drawImage(s, (bg.width - w) / 2, (bg.height - h) / 2, w, h); } catch (e) { bg = null; } } }
  if (!on) bg = null; V.still = on; V.dirty = true; const b = $('gchold'); b.innerHTML = ICON(on); b.setAttribute('aria-pressed', on); b.setAttribute('aria-label', on ? 'Follow the phone again' : 'Hold the picture still'); if (!quiet) log(on ? 'held still' : 'following');
}
G.load = base => DB ? Promise.resolve(DB) : G.load.p || (G.load.p = (HOST && HOST.data ? HOST.data() : fetch((base || '') + 'ground.json').then(r => { if (!r.ok) throw new Error('ground data ' + r.status); return r.json(); })).then(d => DB = d).catch(e => { G.load.p = null; throw e; }));
G.setData = d => { DB = d; };
G.open = function (host, which) {
  HOST = host; build(); V.on = true; V.d = V.yc = null; V.dep = 200; V.cache = new Map(); V.key = ''; V.fail = false; V.hint = true; V.h0 = V.said = V.fix = V.lent = null; V.at0 = undefined; document.body.classList.add('gcon'); sizeUp(); hold(false, true); shut(); fetchData();
  tab(which || 'soil'); cancelAnimationFrame(raf); raf = requestAnimationFrame(frame);
};
function fetchData() {
  V.fail = false; V.dirty = true; clearTimeout(V.wait); const lost = () => { if (DB) return; V.fail = true; V.dirty = true; log('depth data did not load'); if (V.on && V.tab === 'mats') matsPage(); }; if (!DB) V.wait = setTimeout(lost, 12000);
  G.load(HOST.base).then(() => { clearTimeout(V.wait); V.fail = false; V.dirty = true; if (V.cache) V.cache.clear(); if (V.on && V.tab === 'mats') matsPage(); }).catch(() => { clearTimeout(V.wait); lost(); });
}
G.close = function () { if (!V.on) return; V.on = false; cancelAnimationFrame(raf); bg = null; document.body.classList.remove('gcon'); if (HOST.closed) HOST.closed(); };
G.isOpen = () => V.on; G.card = (k, t) => { mtab = t; matCard(k, null, allMats); }; G.here = () => hereSpot();
function shut() { const p = $('gcp'); p.hidden = true; p.innerHTML = ''; V.redo = null; }
function tab(t) {
  V.tab = t; log('opened ' + t); shut(); $('gcnav').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.t === t)); if (V.cardHeld) { V.cardHeld = false; hold(false, true); }
  if (t === 'mats') { V.site = 'here'; V.hole = null; return matsPage(); } legend(); V.dirty = true; zoomTo(t === 'soil' ? 200 : null);
}
function zoomTo(d) { anim = { from: V.dep, to: d, t: performance.now() }; }
function legend() {
  const s = SHOW[V.by], el = $('gcleg'), deep = V.tab === 'deep'; $('gcby').hidden = deep; $('gcby').firstChild ? $('gcby').firstChild.nodeValue = s[0] : $('gcby').textContent = s[0];
  el.style.visibility = '';      // the ends of the color ramp, with the unit
  const ends = !s[6] ? null : V.by === 'ksat' ? ['0.1', '100 mm/h'] : V.by === 'awc' ? ['0', W < 430 ? '25 mm' : '25 mm per 10 cm'] : V.by === 'ph' ? ['pH ' + s[4], s[5]] : [s[4], s[5] + (s[8] === '%' ? '%' : ' ' + s[8])];
  if (deep) el.innerHTML = '<span>Tap a layer</span>'; else if (s[6]) el.innerHTML = `<span>${ends[0]}</span><i style="background:linear-gradient(90deg,${[0, .25, .5, .75, 1].map(t => mix(s[6], t)).join()})"></i><span>${ends[1]}</span>`; else if (V.by === 'wet') el.innerHTML = '<i style="flex:none;width:16px;background:#3f7fb5"></i>' + '<span>Saturated</span>'; else el.innerHTML = '';
}

// ---------- where the cut stands ----------
// Corrections of the finished parent material map (Dec 27): soils whose survey text put them in the wrong class
const FIXED = [[/^Vicksburg/, 'Stream alluvium', /MS033/], [/^Mhoon/, 'Mississippi River alluvium, sandy and loamy'], [/^Lexington/, 'Loess over Coastal Plain sediment']], FIVE = /^(TN157|TN047|TN167|MS033|AR035)$/;
const pmOf = m => { const n = m.comps[0] && m.comps[0].n || m.name, f = FIVE.test(m.area || '') && FIXED.find(q => q[0].test(n) && (!q[2] || q[2].test(m.area))); return f ? f[1] : m.pmc; };
function place(m, x, y, z) { const S = HOST.scene(); return { lat: S.lat + y / 111195, lon: S.lon + x / (111195 * Math.cos(S.lat * Math.PI / 180)), elev: z, pmc: m && pmOf(m), unit: m && m.name, area: m && m.area, comp: m && m.comps[0], loess: HOST.loess ? HOST.loess(x, y) : null }; }
function prof(m) { if (!m) return []; let p = V.cache.get(m); if (!p) { p = G.profile(m.comps[0], pmOf(m)); wetten(p); m.soilCol = m.col; V.cache.set(m, p); } return p; }
function wetten(p) { const w = p.wet; p.forEach(l => { const a = w == null ? 2 : l.top >= w ? 0 : l.bottom <= w ? 2 : 1; l.wetCol = ['#3f7fb5', '#8a9a9a', '#c9b48e'][a]; l.wetText = ['Saturated', 'Water table rises into it', 'Not saturated'][a]; }); }
const coreX = () => Math.round(W * .36);      // the core stands left of the middle, so the names beside it have room
const openAt = () => { const r = HOST.openTo && HOST.openTo() || 0; return r > 250 ? 0 : r; };      // a radius past the farthest choice (250 m) is still offered, but the cut opens near the student
function look() {
  const f = HOST.forward(), u = HOST.up(), e = HOST.eye(), dn = Math.max(0, -f[2]), hx = f[0] + u[0] * dn, hy = f[1] + u[1] * dn, n = Math.hypot(hx, hy) || 1, fx = hx / n, fy = hy / n, p = HOST.hit(W / 2, H * .5), R = openAt();
  V.under = f[2] < (V.under ? -.57 : -.64); if (V.under) { const N = 40, x0 = e.x, y0 = e.y, z = HOST.elev(x0, y0), m = HOST.soilAt(x0, y0), pts = []; for (let i = 0; i <= N; i++) { const s = (i / N * 2 - 1) * 1.5, x = x0 + fy * s, y = y0 - fx * s; pts.push({ x, y, z: HOST.elev(x, y), sx: i / N * W * 1.12 - W * .06, dy: 0, m: HOST.soilAt(x, y) }); } V.d = 1; const to = H * .5; V.yc = V.yc == null ? to : V.yc + (to - V.yc) * .2; return { pts, half: 1.5, under: true, c: { x: x0, y: y0, z, m } }; }
  let d = p ? Math.hypot(p.x - e.x, p.y - e.y) : V.d || 25; if (R && V.at0 === undefined) V.at0 = f[2]; if (V.at0 != null && Math.abs(f[2] - V.at0) > .15) V.at0 = null;      // it opens at the suggested radius and follows the aim once the phone tilts
  d = V.fix || (R && V.at0 != null ? R : clamp(d, 1, R || 25));      // looking ahead, the cut stands at the suggested radius, where tree cover begins. Without one it stays within 25 m
  if (V.d == null) V.d = d; else { const r = Math.log(d / V.d); if (Math.abs(r) > .04) V.d *= Math.exp(r * .22); }
  const P = s => { const x = e.x + fx * V.d + fy * s, y = e.y + fy * V.d - fx * s, z = HOST.elev(x, y); return [x, y, z, HOST.project(x, y, z)]; }, a = P(-.5), b = P(.5), px = a[3] && b[3] ? Math.abs(b[3][0] - a[3][0]) : 0, half = px > 1 ? W / 2 / px * 1.12 : V.d * .5, c0 = P(0), c = P(((coreX() + W * .06) / (W * 1.12) * 2 - 1) * half), cy = c0[3] ? c0[3][1] : H * .5, N = 40, pts = [];
  for (let i = 0; i <= N; i++) { const s = (i / N * 2 - 1) * half, q = P(s), t = i / N * W * 1.12 - W * .06; pts.push({ x: q[0], y: q[1], z: q[2], sx: t, dy: q[3] ? clamp(q[3][1] - cy, -H * .1, H * .1) : 0, m: HOST.soilAt(q[0], q[1]) }); }
  // Hand shake moves the aim less than 16 pixels, so the line stays put until the phone really turns
  const want = clamp(cy, H * .52, H * .57); const off = V.yc == null ? 0 : Math.abs(want - V.yc); if (V.yc == null) V.yc = want; else { if (off > 16) V.go = true; if (off < 1.5) V.go = false; if (V.go) V.yc += (want - V.yc) * .2; } return { pts, half, c: { x: c[0], y: c[1], z: c[2], m: HOST.soilAt(c[0], c[1]) } };
}
const surf = (K, x) => { const t = (x + W * .06) / (W * 1.12) * (K.pts.length - 1), i = clamp(Math.floor(t), 0, K.pts.length - 2), a = t - i; return V.yc + K.pts[i].dy * (1 - a) + K.pts[i + 1].dy * a; };
function sizeUp() { const r = $('gc').getBoundingClientRect(), w = r.width || innerWidth, h = r.height || innerHeight, d = Math.min(2, devicePixelRatio || 1); if (w !== W || h !== H || d !== DPR) { W = w; H = h; DPR = d; cv.width = Math.round(W * d); cv.height = Math.round(H * d); cv.style.width = W + 'px'; cv.style.height = H + 'px'; V.dirty = true; return; } if (cv.width !== Math.round(W * DPR)) { cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR); cv.style.width = W + 'px'; cv.style.height = H + 'px'; } }
// First words: how far the cut is, and how to move it. They leave once the student has tilted the phone, or after 12 s
function hint() {
  const el = $('gchint'), R = openAt(), m = v => v >= 1000 ? '1 km' : v + ' m', now = performance.now(), lent = V.lent; let t = '';
  if (V.hint && !V.still) { const near = V.K.under || V.d < (R || 25) * .6; if (V.h0 == null) { V.h0 = near; V.hAt = now; } if (V.K.under || V.fix || R && V.at0 === null && now - V.hAt > 2500 || near !== V.h0 && now - V.hAt > 2500 || now - V.hAt > 12000) V.hint = false; else t = R ? `Cut ${m(R)} ahead, at the suggested radius. Tilt down to bring it closer.` : 'Cut ahead. Tilt down to bring it closer.'; }
  if (lent) t = lent; if (V.said !== t) { V.said = t; el.textContent = t; el.hidden = !t; } if (t) el.style.top = $('gctop').getBoundingClientRect().bottom + 8 + 'px';
}
function radius() {
  const R = HOST.openTo && HOST.openTo() || 0, q = [[null, 'Where I aim'], ...(R ? [[R, `${R >= 1000 ? '1 km' : R + ' m'}, suggested`]] : []), ...[5, 10, 25, 50, 100, 250].filter(v => v !== R).map(v => [v, v + ' m'])]; log('distance to the cut');
  sheet({ t: 'Distance to the cut', s: R ? R >= 1000 ? 'No tree cover within 1 km' : 'The suggested radius ends where tree cover begins' : 'No suggested radius here', h: 66 + 48 * Math.ceil(q.length / 2) + 24, body: `<div class="g2">${q.map((z, i) => `<button data-r="${i}" aria-pressed="${z[0] === (V.fix || (V.at0 != null ? R : null))}"><b>${z[1]}</b></button>`).join('')}</div>`, on: el => el.querySelectorAll('[data-r]').forEach(b => b.onclick = () => { V.fix = q[+b.dataset.r][0]; V.at0 = null; V.hint = false; log('distance picked'); if (V.still) hold(false, true); shut(); V.dirty = true; }) });
}
function frame() {
  if (!V.on) return; raf = requestAnimationFrame(frame); if (V.tab === 'mats') return;
  try { sizeUp(); if (!HOST.scene()) return; if (!V.still || !V.K) V.K = look(); else if (!V.dirty && !anim) return;
    hint();
    const st = V.tab === 'deep' || anim ? G.stack(place(V.K.c.m, V.K.c.x, V.K.c.y, V.K.c.z)) : null, goal = V.tab === 'deep' ? stackMax(st) * 100 : 200;
    if (anim) { const t = clamp((performance.now() - anim.t) / 900, 0, 1), e = t * t * (3 - 2 * t); V.dep = Math.exp(Math.log(anim.from) * (1 - e) + Math.log(goal) * e); if (t === 1) anim = null; } else V.dep += (goal - V.dep) * .15;
    draw(V.K); V.dirty = false;
  } catch (e) { if (!V.err) { V.err = 1; log('error ' + e.message); console.error(e); } }
}
function draw(K) {
  g.setTransform(DPR, 0, 0, DPR, 0, 0); g.clearRect(0, 0, W, H); if (bg) g.drawImage(bg, 0, 0, W, H); V.hits = [];
  const sab = parseFloat(getComputedStyle($('gcnav')).paddingBottom) || 0, bot = H - 56 - sab, y0 = V.yc, k = (bot - y0) / V.dep, deep = V.tab === 'deep', n = K.pts.length, cx = coreX(), cw = W < 380 ? 48 : 58, by = deep ? 'pm' : V.by, lent = !deep && K.c.m && !/^water/i.test(K.c.m.short) && !prof(K.c.m).length ? lend(K.c.m, K.c.x, K.c.y) : null, m = lent ? lent.m : K.c.m;
  const S = K.pts.map(p => surf(K, p.sx)), Y = (i, d) => Math.min(H, S[i] + d * k);
  // Pointing down there is no slice: only the core of the soil under the student, over the camera picture
  const land = !K.under; if (land) {
  g.beginPath(); g.moveTo(K.pts[0].sx, S[0]); K.pts.forEach((p, i) => g.lineTo(p.sx, S[i])); g.lineTo(W + 30, H); g.lineTo(-30, H); g.closePath(); g.save(); g.clip(); g.fillStyle = '#2b2b2b'; g.fillRect(0, y0 - H * .1, W, H);
  // layers of every column, joined where neighbors share them
  const cols = (deep || (anim && V.dep > 260)) && !DB ? K.pts.map(() => []) : deep || (anim && V.dep > 260) ? K.pts.map(p => G.stack(place(p.m, p.x, p.y, p.z)).map(s => ({ top: s.top * 100, bottom: s.open ? 1e6 : s.bot * 100, key: s.key, open: s.open, c: mat(s.key).col, pat: mat(s.key).pat, fade: s.open }))) : K.pts.map(p => { const o = lent && p.m === K.c.m ? m : p.m; return prof(o).map((l, j) => ({ top: l.top, bottom: l.bottom, key: (o ? o.sym : '') + j, c: fillOf(l, by, o), pat: by === 'pm' ? mat(PMKEY[l.pm]).pat : '' })); });
  hatch(g, 0, y0 - H * .1, W, H);
  const seen = {}; for (let i = 0; i < n - 1; i++) for (const l of cols[i]) { const id = i + '|' + l.key; if (seen[id]) continue; const run = [[i, l]]; for (let q = i + 1; q < n; q++) { const o = cols[q].find(z => z.key === l.key); if (!o) break; run.push([q, o]); seen[q + '|' + l.key] = 1; }
    if (run.length < 2) run.push([i + 1, l]); const last = run[run.length - 1]; let ex = last[0] < n - 1 && cols[last[0] + 1] ? (K.pts[last[0] + 1].sx - K.pts[last[0]].sx) : 0;
    g.beginPath(); run.forEach((r, j) => { const x = K.pts[r[0]].sx, y = Y(r[0], r[1].top); j ? g.lineTo(x, y) : g.moveTo(x, y); }); if (ex) g.lineTo(K.pts[last[0]].sx + ex, Y(last[0], last[1].top)); if (ex) g.lineTo(K.pts[last[0]].sx + ex, Y(last[0], last[1].bottom)); for (let j = run.length - 1; j >= 0; j--) g.lineTo(K.pts[run[j][0]].sx, Y(run[j][0], run[j][1].bottom)); g.closePath(); g.fillStyle = l.c; g.fill();
    if (l.pat) { g.save(); g.clip(); const a = K.pts[run[0][0]].sx, b = K.pts[last[0]].sx + ex, ya = Math.min(...run.map(r => Y(r[0], r[1].top))); pattern(g, l.pat, a, ya, b - a, Math.min(H, Math.max(...run.map(r => Y(r[0], r[1].bottom)))) - ya); g.restore(); }
    g.strokeStyle = 'rgba(0,0,0,.5)'; g.lineWidth = 1; g.beginPath(); run.forEach((r, j) => { const x = K.pts[r[0]].sx, y = Y(r[0], r[1].bottom); j ? g.lineTo(x, y) : g.moveTo(x, y); }); g.stroke(); }
  if (deep) { g.fillStyle = 'rgba(70,40,20,.45)'; g.beginPath(); K.pts.forEach((p, i) => i ? g.lineTo(p.sx, S[i]) : g.moveTo(p.sx, S[i])); for (let i = n - 1; i >= 0; i--) g.lineTo(K.pts[i].sx, Y(i, 200)); g.fill(); }
  // borders between soils, with a name for each
  if (!deep) for (let i = 0; i < n;) { let j = i; while (j < n - 1 && K.pts[j + 1].m === K.pts[i].m) j++; const a = K.pts[i].sx, b = K.pts[Math.min(n - 1, j + 1)].sx; if (i && Math.min(W, b) - Math.max(0, a) > 22) { g.strokeStyle = '#fff'; g.lineWidth = 2; g.setLineDash([5, 5]); g.beginPath(); g.moveTo(a, S[i]); g.lineTo(a, H); g.stroke(); g.setLineDash([]); } if (K.pts[i].m && K.pts[i].m !== K.c.m && Math.min(W, b) - Math.max(0, a) > 22) (K.tags = K.tags || []).push([Math.max(0, a), Math.min(W, b), K.pts[i].m]); i = j + 1; }
  g.fillStyle = 'rgba(0,0,0,.28)'; g.fillRect(0, 0, cx - cw / 2, H); g.fillRect(cx + cw / 2, 0, W, H); g.restore();
  g.strokeStyle = '#fff'; g.lineWidth = 2.5; g.lineJoin = 'round'; g.beginPath(); K.pts.forEach((p, i) => i ? g.lineTo(p.sx, S[i]) : g.moveTo(p.sx, S[i])); g.stroke();
  }
  // depth marks at the left
  const steps = [10, 20, 50, 100, 200, 500, 1000, 2000], st = steps.find(q => q * k > 44) || 2000, s0 = surf(K, land ? 20 : cx), xm = land ? 0 : cx - cw / 2 - 56; g.textAlign = 'left'; g.textBaseline = 'middle'; for (let d = 0; d * k + s0 < bot + 2; d += st) { const y = s0 + d * k; if (y > bot - 6) break; g.strokeStyle = '#fff'; g.lineWidth = 2; g.beginPath(); land ? (g.moveTo(0, y), g.lineTo(9, y)) : (g.moveTo(cx - cw / 2 - 9, y), g.lineTo(cx - cw / 2, y)); g.stroke(); if (!d) continue; const t = V.dep < 260 ? `${d} cm` : `${d / 100} m`; g.font = '600 13.5px ' + FONT; g.lineWidth = 3.5; g.strokeStyle = 'rgba(0,0,0,.75)'; g.strokeText(t, land ? 13 : xm, y); g.fillStyle = '#fff'; g.fillText(t, land ? 13 : xm, y); }
  // the core at the aimed spot
  const yc = surf(K, cx), core = deep ? DB ? G.stack(place(m, K.c.x, K.c.y, K.c.z)) : [] : prof(m), kind = by === 'soil' && core.length, lay = kind ? [{ top: 0, bottom: core[core.length - 1].bottom, fill: m.soilCol, pat: 'silt', deep: [m.short, m.comps[0].pct ? `${m.comps[0].pct}% of this map area` : 'The main soil here'] }] : deep ? core.map(s => ({ top: s.top * 100, bottom: s.open ? 1e6 : s.bot * 100, fill: mat(s.key).col, pat: mat(s.key).pat, deep: [mat(s.key).name + (s.sure === 1 ? ', uncertain' : ''), deepText(s)], s })) : core;
  const put = G.drawColumn(g, lay, { x: cx - cw / 2, y: yc, w: cw, h: bot - yc, top: 0, bottom: (bot - yc) / k, by }); g.strokeStyle = '#fff'; g.lineWidth = 2; g.strokeRect(cx - cw / 2, yc, cw, bot - yc);
  if (!put.length) { const t = core.wait ? 'The depth maps are loading.' : !m ? 'No soil is mapped here.' : /^(misc.* )?water/i.test((m.comps[0] || {}).n || m.name) ? 'Open water. No soil is mapped here.' : deep ? /^(Pits|Fill)/.test(m.pmc || '') ? 'No map shows the parent material here, because people dug this ground.' : 'The survey names no parent material here.' : NOPE.test((m.comps[0] || {}).n || m.name) ? 'The survey gives no horizons here, because erosion or people changed this ground.' : 'The survey gives no horizons here.'; g.fillStyle = 'rgba(14,14,14,.9)'; g.font = '600 15px ' + FONT; const lost = deep && !DB, T = wrap(g, lost ? V.fail ? 'The depth data did not load. Check your signal, then tap here to try again.' : 'The depth data is loading.' : t, 220), w = 250, h = T.length * 20 + (deep ? 20 : 66), mx = W / 2, x = mx - w / 2, y = yc + 14; g.fillRect(x, y, w, h); g.textAlign = 'center'; g.fillStyle = '#fff'; T.forEach((q, i) => g.fillText(q, mx, y + 20 + i * 20)); if (!deep) { g.fillStyle = '#f5f5f5'; const by0 = y + h - 48; g.fillRect(mx - 90, by0, 180, 38); g.fillStyle = '#111'; g.fillText('See the parent material', mx, by0 + 19); V.hits.push([x, y, x + w, y + h, () => tab('deep')]); } else if (lost && V.fail) V.hits.push([x, y, x + w, y + h, fetchData]); }
  g.fillStyle = '#fff'; g.beginPath(); g.moveTo(cx, yc - 3); g.lineTo(cx - 8, yc - 16); g.lineTo(cx + 8, yc - 16); g.closePath(); g.fill(); g.strokeStyle = 'rgba(0,0,0,.6)'; g.lineWidth = 1; g.stroke();
  if (deep && land) { const y = yc + Math.min(200, (z => z ? z.top * 100 : 200)(core.find(s => s.key === 'rock'))) * k; if (y - yc > 4) { g.font = '600 13px ' + FONT; g.textAlign = 'right'; const t = 'Soil', x = cx - cw / 2 - 12, my = (yc + y) / 2; g.strokeStyle = '#fff'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x + 7, yc + 1); g.lineTo(x + 3, yc + 1); g.lineTo(x + 3, y); g.lineTo(x + 7, y); g.stroke(); g.lineWidth = 3.5; g.strokeStyle = 'rgba(0,0,0,.75)'; g.strokeText(t, x - 3, my); g.fillStyle = '#fff'; g.fillText(t, x - 3, my); } }
  const seenL = [], list = []; put.forEach((q, i) => { if (deep && q.l.s.key === 'gap') { list.push({ y0: q.y0, y1: q.y1, a: 'Changes in here', b: 'Depth not known' }); return; } const t = textOf(q.l, by), p = seenL[seenL.length - 1]; const go = () => { if (deep) { matCard(q.l.s.key, q.l.s); } else layerCard(m, kind ? 0 : core.indexOf(q.l)); }; V.hits.push([0, q.y0, W, q.y1, go]); if (!deep && p && p.a === t[0]) { p.y1 = q.y1; p.end = q.l.bottom; p.b = span({ top: p.l.top, bottom: q.l.bottom }); return; } const r = { y0: q.y0, y1: q.y1, a: t[0], b: t[1], l: q.l, go }; seenL.push(r); list.push(r); });
  const lastY = put.length ? put[put.length - 1].y1 : bot; if (!deep && put.length && bot - lastY > 20) list.push({ y0: lastY, y1: bot, a: 'Not surveyed', b: `below ${Math.round(lay[lay.length - 1].bottom)} cm` });
  if (list.length) labels(g, list, cx + cw / 2, yc + 4, bot, W - cx - cw / 2 - 4, V.hits);
  // what the triangle marks, and the soils on both sides of a border
  const pill = (t, mid, y) => { g.font = '600 13.5px ' + FONT; const w = g.measureText(t).width + 16, x = clamp(mid - w / 2, 6, W - 6 - w); g.fillStyle = 'rgba(14,14,14,.82)'; g.fillRect(x, y, w, 23); g.fillStyle = '#fff'; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(t, x + 8, y + 12); return [x, x + w]; };
  if (!K.under) { ctx0: { const q = [[1, 0], [-1, 0], [0, 1], [0, -1]]; g.save(); g.lineCap = 'round'; for (const [c, w] of [['rgba(0,0,0,.6)', 4.5], ['#fff', 2]]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); for (const [i, j] of q) { g.moveTo(cx + i * 6, yc + j * 6); g.lineTo(cx + i * 18, yc + j * 18); } g.stroke(); } g.restore(); } }
  const far = K.under ? 'Under you' : `About ${V.d < 10 ? +V.d.toFixed(1) : Math.round(V.d)} m ahead ▾`, tags = K.tags || [], own = pill(far, cx, yc - 41), name = lent ? `Nearest soil: ${m.short}` : m ? m.short : 'No soil mapped'; { const o = pill(name, cx, yc - 66); own[0] = Math.min(own[0], o[0]); own[1] = Math.max(own[1], o[1]); } if (!K.under) V.hits.push([own[0] - 6, yc - 68, own[1] + 6, yc - 18, radius]);
  let up = 0; for (const [a, b, q] of tags) { g.font = '600 13.5px ' + FONT; const w = g.measureText(q.short).width + 16, mid = (a + b) / 2, x = clamp(mid - w / 2, 6, W - 6 - w), hit = x < own[1] + 4 && x + w > own[0] - 4, y0 = Math.min(surf(K, x), surf(K, x + w)) - 34, y = hit ? yc - 91 - 25 * up++ : y0; pill(q.short, mid, y); g.fillStyle = '#fff'; g.fillRect(mid - 1, y + 23, 2, surf(K, mid) - y - 25); } K.tags = null;
  V.lent = lent ? `${K.c.m.short} is not surveyed. These are horizons of ${m.short}, ${Math.round(lent.d / 10) * 10} m away.` : '';
}

// ---------- sheets ----------
function sheet(o) {
  const p = $('gcp'); p.hidden = false; p.className = o.full ? 'full' : ''; p.style.height = o.full ? '' : Math.min(H - 60, o.h || H * .64) + 'px';
  p.innerHTML = `<div class="hd">${o.back ? '<button class="bk" aria-label="Back">&lsaquo;</button>' : ''}<div>${o.head || `<h2>${o.t}</h2>${o.s ? `<small>${o.s}</small>` : ''}`}</div>${o.info ? '<button class="nf" aria-label="Sources">i</button>' : ''}<button class="gcx" ${o.back ? 'data-x' : 'data-shut'} aria-label="Close">&times;</button></div><div class="bd">${o.body}</div>${o.bar ? `<div class="bar">${o.bar.map((b, i) => `<button data-b="${i}" aria-pressed="${!!b[2]}"${b[3] ? ' disabled' : ''}>${b[0]}</button>`).join('')}</div>` : ''}`;
  if (o.back) { p.querySelector('.bk').onclick = o.back; p.querySelector('[data-x]').onclick = e => { e.stopPropagation(); o.shut ? o.shut() : G.close(); }; } else p.querySelector('[data-shut]').onclick = () => o.shut ? o.shut() : shut();
  if (o.info) p.querySelector('.nf').onclick = o.info; if (o.bar) p.querySelectorAll('[data-b]').forEach(b => b.onclick = () => o.bar[+b.dataset.b][1]()); if (o.on) o.on(p.querySelector('.bd'));
}
const links = q => q.map(s => `<p><a href="${esc(s[1])}" target="_blank" rel="noopener">${esc(s[0])}</a></p>`).join('');
function words() {      // the terms on this screen
  log('what the words mean'); const two = V.tab === 'deep' ? say('pm') + '<p><b>Loess.</b> Silt laid down by wind.</p><p><b>Alluvium.</b> Sand, silt or clay laid down by streams.</p><p><b>Colluvium.</b> Loose, unsorted material moved down a slope to its sides or base.</p>' : say('layers') + (V.by === 'layers' ? '<p><b>Fragipan.</b> A dense horizon below the surface that slows water and roots.</p>' : say(V.by));
  sheet({ t: 'What the words mean', h: Math.min(H - 60, 430), body: '<p><b>Soil profile.</b> The soil seen in a vertical cut.</p>' + two + links([SSM]) });
}
function menu() {
  log('chose what to show'); sheet({ t: 'Show in the soil profile', info: () => sheet({ t: 'What the words mean', h: H - 56, back: menu, shut: shut, body: ['layers', 'clay', 'cec', 'ksat', 'db', 'awc'].map(say).join('') }), h: 60 + 48 * 7 + 14, body: `<div class="g2">${Object.keys(SHOW).map(k => `<button data-k="${k}" aria-pressed="${k === V.by}"><b>${LONG[k] || SHOW[k][0]}</b><small>${LONG[k] ? '' : SHOW[k][1]}</small></button>`).join('')}</div>`, on: el => el.querySelectorAll('[data-k]').forEach(b => b.onclick = () => { V.by = b.dataset.k; log('shows ' + V.by); shut(); legend(); V.dirty = true; }) });
}
function free() { shut(); if (V.cardHeld) { V.cardHeld = false; hold(false, true); } }
// One soil by depth: grains, and one property, on the same depth scale. The lab pit is a real pit dug and measured by USDA.
let cardP = 'ph', pitOn = false;
function layerCard(m, i) {
  if (!m) return; if (!V.still) { hold(true, true); V.cardHeld = true; } const P = prof(m), l0 = P[i] || P[0]; let i0 = P.indexOf(l0), i1 = i0; while (i0 && P[i0 - 1].term === l0.term) i0--; while (i1 < P.length - 1 && P[i1 + 1].term === l0.term) i1++;
  const l = Object.assign({}, l0, { top: P[i0].top, bottom: P[i1].bottom, name: i0 === i1 ? l0.name : `${P[i0].name} to ${P[i1].name}` }), c = m.comps[0], name = (c.n || '').split(' ')[0], pit = DB && DB.pits[name]; if (V.by in l.v && !/clay|silt|sand/.test(V.by)) cardP = V.by; log('layer card'); if (!pit) pitOn = false;
  const props = ['ph', 'om', 'cec', 'db', 'ksat', 'lime'], again = () => layerCard(m, i), pd = pit && pitOn, wh = pit ? pit.km == null || !pit.la ? 'in Shelby County' : `${pit.km} km from Memphis` : '';
  sheet({ t: esc(l.term), s: pd ? `Measured in a real pit ${wh}` : `${esc(c.n)} soil, ${span(l)}${l.name && !/^H\d/.test(l.name) ? ` · ${i0 === i1 ? 'horizon' : 'horizons'} ${esc(l.name)}` : ''}`, h: Math.min(H - 56, 520), shut: free, body: `<p>${esc(l.why)}</p><canvas id="gcd"></canvas>`,
    bar: [[SHOW[cardP][0] + ' ▸', () => { const k = props.indexOf(cardP); cardP = props[(k + 1) % props.length]; again(); }], [pit ? (pd ? 'Survey values' : 'Measured pit') : 'No measured pit', () => { pitOn = !pitOn; log(pitOn ? 'measured pit' : 'survey values'); again(); }, false, !pit]],
    info: () => sheet({ t: 'Where this comes from', h: H - 56, back: again, shut: free, body: `<p>The survey gives typical values for ${esc(c.n)} soil. They were not measured at your spot.</p>${pit ? `<p>The measured pit is USDA pit ${esc(pit.id)}, ${wh}, named ${esc(name)} by the laboratory. Clay and silt by pipette, pH in water. The laboratory gives no error.</p>` : ''}${say('layers')}${say(cardP)}${links([SURVEY, ...(pit ? [['USDA soil laboratory database', SURVEY[1]]] : []), SSM])}` }),
    on: el => { const cv2 = $('gcd'); cv2.style.cssText = 'position:static;display:block;height:10px'; const w = el.clientWidth - 32, h = Math.max(150, el.clientHeight - cv2.offsetTop - 12); cv2.style.width = w + 'px'; cv2.style.height = h + 'px'; cv2.width = w * DPR; cv2.height = h * DPR; const q = cv2.getContext('2d'); q.scale(DPR, DPR); graph(q, w, h, pd ? pit.l.map(z => ({ top: z[0], bottom: z[1], v: { clay: z[3], silt: z[4], sand: z[5], ph: z[6], om: z[7] == null ? null : z[7] * 1.724, cec: z[8], lime: z[9], db: z[10], ksat: null } })) : P, pd ? null : l, pd, wh); } });
  V.redo = again;
}
function graph(q, w, h, P, sel, pd, wh) {
  const end = Math.max(...P.map(l => l.bottom)), dm = Math.min(250, Math.max(100, end)), t = 38, b = h - 6, Y = d => t + clamp(d, 0, dm) / dm * (b - t), x0 = 56, gw = Math.round((w - x0 - 16) * .5), x1 = x0 + gw + 16, pw = w - x1, s = SHOW[cardP], miss = P.every(l => l.v.clay == null);
  q.textBaseline = 'middle'; q.font = '600 13.5px ' + FONT; q.fillStyle = '#fff'; q.textAlign = 'left'; q.fillText('Texture', x0, 8); q.fillText(s[0], x1, 8); q.font = '12.5px ' + FONT; q.fillStyle = '#bdbdbd'; { let x = x0; [['#f0d58a', 'sand'], ['#cfa978', 'silt'], ['#b5653a', 'clay']].forEach(z => { q.fillStyle = z[0]; q.fillRect(x, 20, 10, 10); q.fillStyle = '#d2d2d2'; q.fillText(z[1], x + 13, 25); x += 19 + q.measureText(z[1]).width; }); q.fillStyle = '#bdbdbd'; } if (s[8]) q.fillText(s[8] === 'pH' ? 'Low is acid' : s[8], x1, 25, pw);
  const st = [10, 20, 25, 50].find(d => dm / d <= 5) || 50; q.textAlign = 'right'; for (let d = 0; d <= dm; d += st) { const y = Y(d); q.fillStyle = '#bdbdbd'; q.fillText(d ? d + ' cm' : '0', x0 - 6, clamp(y, t + 5, b - 5)); }
  for (const l of P) { if (l.top >= dm) continue; const y = Y(l.top), hh = Y(l.bottom) - y; let a = l.v.sand, si = l.v.silt, c = l.v.clay; if (c == null) { hatch(q, x0, y, gw, hh); } else { if (a == null || si == null) { hatch(q, x0, y, gw, hh); q.fillStyle = '#b5653a'; q.fillRect(x0 + gw * (1 - c / 100), y, gw * c / 100, hh); } else { const T = a + si + c || 100; let x = x0; [[a, '#f0d58a', 'sand'], [si, '#cfa978', 'silt'], [c, '#b5653a', 'clay']].forEach(z => { const ww = gw * z[0] / T; q.fillStyle = z[1]; q.fillRect(x, y, ww, hh); if (hh > 17 && ww > 27) { q.fillStyle = '#111'; q.textAlign = 'center'; q.font = '600 12.5px ' + FONT; q.fillText(Math.round(z[0]) + '%', x + ww / 2, y + hh / 2); } x += ww; }); } } q.fillStyle = '#161616'; q.fillRect(x0, y + hh - .8, w - x0, 1.2); }
  q.fillStyle = '#222'; q.fillRect(x1, t, pw, b - t); const val = P.map(l => l.v[cardP]), any = val.some(v => v != null);
  if (!any) { q.fillStyle = '#d6d6d6'; q.textAlign = 'center'; q.font = '13.5px ' + FONT; wrap(q, pd ? 'Not measured in this pit' : 'The survey gives no values', pw - 16).forEach((z, i) => q.fillText(z, x1 + pw / 2, (t + b) / 2 + i * 17)); }
  else P.forEach((l, i) => { const v = val[i]; if (l.top >= dm) return; const y = Y(l.top), hh = Y(l.bottom) - y; if (v == null) { hatch(q, x1, y, pw, hh); return; } const ww = Math.max(3, clamp(tOf(cardP, v), 0, 1) * pw); q.fillStyle = mix(s[6], tOf(cardP, v)); q.fillRect(x1, y, ww, hh - 1); if (hh > 14) { const txt = cardP === 'ksat' ? String(mmh(v)) : cardP === 'db' ? (+v).toFixed(2) : one(v); q.font = '600 13px ' + FONT; const inside = ww > 44; q.textAlign = inside ? 'right' : 'left'; const X = inside ? x1 + ww - 6 : x1 + ww + 6; q.lineWidth = 3; q.strokeStyle = 'rgba(0,0,0,.7)'; q.strokeText(txt, X, y + hh / 2); q.fillStyle = '#fff'; q.fillText(txt, X, y + hh / 2); } });
  if (sel) { q.strokeStyle = '#fff'; q.lineWidth = 2.5; q.strokeRect(x0 - 1, Y(sel.top), w - x0, Math.max(4, Y(sel.bottom) - Y(sel.top))); }
}
// One parent material
const PAL = { 'Quartz': '#f2e6c8', 'Carbonate': '#9cc7d8', 'K-feldspar': '#e7a78f', 'Plagioclase': '#d8866b', 'Chert': '#a68a64', 'Iron-stained chert': '#8a4b2f', 'Mica and illite': '#b9b0d8', 'Swelling clays': '#7f9f6d', 'Kaolinite': '#c7d9a7', 'Pyroxene': '#5f7a5c', 'Hornblende': '#46604a' };
let mtab = 0;
// Chemistry of one material: elements, clay minerals with iron, density and carbon, and the soils formed on it. chemistry.py reads every number from the finished tables.
let ctab = 0;
function chemCard(k, s, back) {
  const M = DB.mats[k], C = M.chem, again = () => chemCard(k, s, back), card = () => { mtab = 1; matCard(k, s, back); }, no = 'No measurement found.'; log('material chemistry ' + k + ' ' + ctab);
  const leached = `<p class="cap">Middle value and range of ${C.n} places. Leached soil from about 1 m down, not fresh material.${C.enote ? ' ' + esc(C.enote) : ''}</p>`, tb = q => `<div class="ct">${q.map(z => `<span>${esc(z[0])}</span><b>${z[1]}${z[3] === '%' ? '%' : ''}</b><i>${z[2]}${z[3] === '%' ? '%' : ' ' + z[3]}</i>`).join('')}</div>`; let body;
  if (ctab === 0) body = C.els.length ? leached + tb(C.els) : `<p>${no}</p>`;
  else if (ctab === 1) body = `<b>Clay minerals, share of the whole soil</b>${C.clays.length ? leached + tb(C.clays) : `<p>${no}</p>`}<div class="hr"></div><b>Lab measurements</b>${C.where && C.lab.some(z => z[1]) ? `<p class="cap">${esc(C.where)}.${C.lab.some(z => /±/.test(z[1])) ? ' Average, and how much places differ.' : ''}</p>` : ''}<div class="ct">${C.lab.map(z => z[1] ? `<span>${z[0]}</span><b>${z[1]}</b><i>${z[2]}</i>` : `<span>${z[0]}</span><em>${no}</em>`).join('')}</div>`;
  else { const mx = C.soils.length ? C.soils[0][1] : 1; body = C.soils.length ? `<p class="cap">Area on the soil map in Shelby, Fayette, Tipton, DeSoto and Crittenden counties.${C.snote ? ' ' + esc(C.snote) : ''}</p><div class="cs">${C.soils.map(z => `<span>${esc(z[0])}</span><u><i style="width:${Math.max(1, z[1] / mx * 100)}%"></i></u><b>${z[1]} km²</b>`).join('')}</div>${C.more ? `<p class="cap">And ${C.more} smaller ${C.more > 1 ? 'soils' : 'soil'}.</p>` : ''}` : '<p>The soil map lists no soil formed on it.</p>'; }
  sheet({ t: esc(M.name), s: ['Elements', 'Clay, iron, bulk density, organic carbon', 'Main soil series formed on it'][ctab], full: !!back, h: H - 56, back: card, shut: back ? undefined : free, body, bar: ['Elements', 'Clay and iron', 'Soil series'].map((t, i) => [t, () => { ctab = i; again(); }, ctab === i]), info: () => sheet({ t: 'How it was measured', s: esc(M.name), full: !!back, h: H - 56, back: again, shut: back ? undefined : free, body: `<p><b>Elements.</b> The sample was dissolved in four acids. 10,000 mg/kg is 1%. 0 means not detected.</p><p><b>Clay minerals.</b> X-ray diffraction. 0 means not detected.</p><p><b>Free iron.</b> Iron in iron oxides.</p><p><b>Bulk density.</b> Dry weight of moist soil, for its volume.</p><p><b>Soils.</b> Each map area counts as its largest soil.</p>${links(C.src)}` }) }); V.redo = again;
}
function matCard(k, s, back) {
  if (!DB || !DB.mats[k]) return; if (!back && !V.still) { hold(true, true); V.cardHeld = true; } const M = cardOf(k, s && s.area), again = () => matCard(k, s, back), out = back || free; log('material card ' + k); const dd = (a, b) => b ? `<dt>${a}</dt><dd>${esc(b)}</dd>` : '';
  let body; if (mtab === 0) body = `<dl>${s ? `<dt>${s.site ? 'At this place' : 'Here'}</dt><dd><b>${deepText(s)}</b>${s.how ? `. ${esc(s.how)}.` : ''}</dd>` : ''}${s && s.sure ? `<dt>How sure the map is</dt><dd>${sureText(s)}</dd>` : ''}${dd('How it got here', M.origin)}${dd('How old', M.age)}${dd('Still being added?', M.add)}${s && s.lo != null ? '' : dd(M.away ? 'How thick' : 'How thick near Memphis', M.thick)}${dd('What it does to the soil', M.effect)}${M.map && !s ? dd('On the surface map?', M.map[1]) : ''}</dl>`;
  else if (mtab === 2) body = `<dl>${dd('What to look for', M.spot)}${dd('What it is', M.one + '.')}</dl>`;
  else { const gr = M.grains, bar = q => `<div class="bars">${q.map(z => `<span style="flex:${z[1]} 1 0;background:${z[2]}">${z[1] >= 12 ? z[3] : ''}</span>`).join('')}</div>`; let sum = 0;
    body = M.none ? `<p>${esc(M.none)}</p>` : ''; if (gr) { const si = gr[1] == null ? Math.round((100 - gr[0] - gr[2]) * 10) / 10 : gr[1]; body += `<b>Texture</b>${bar([['s', gr[0], '#f0d58a', gr[0] < 17 ? '' : 'Sand ' + gr[0] + '%'], ['i', si, '#cfa978', 'Silt ' + (gr[1] == null ? '' : si + '%')], ['c', gr[2], '#c9794c', gr[2] < 17 ? '' : 'Clay ' + gr[2] + '%']].filter(z => z[1] > 0))}<p class="cap">${gr[1] == null ? 'The rest is silt. ' : ''}${gr[0] < 17 || gr[2] < 17 ? `${[gr[0] < 17 ? `Sand ${gr[0]}%` : '', gr[2] < 17 ? `clay ${gr[2]}%` : ''].filter(Boolean).join(', ').replace(/^c/, 'C')}.` : ''}</p>`; }
    if (M.mins) { const q = M.mins.map(z => { sum += z[1]; return [z[0], z[1], PAL[z[0]] || '#999', z[1] + '%']; }); if (sum < 97) q.push(['Other', 100 - sum, '#555', '']); body += `<b>Minerals</b>${bar(q)}<div class="kk">${q.map(z => `<span><i style="background:${z[2]}"></i>${z[0]}${z[1] < 12 && z[0] !== 'Other' ? ` ${z[1]}%` : ''}</span>`).join('')}</div>`; }
    body += M.stats.map(z => `<div class="st"><div>${esc(z[0])}</div><b>${esc(z[1])}</b><span>${esc(z[2])}</span></div>`).join('') + (M.chem ? '<button class="go" data-chem>Chemistry and soil series &rsaquo;</button>' : ''); }
  sheet({ on: el => { const b = el.querySelector('[data-chem]'); if (b) b.onclick = () => { ctab = 0; chemCard(k, s, back); }; }, t: esc(M.name), s: esc(M.one), full: !!back, h: H - 56, back, shut: back ? undefined : free, body, bar: ['Origin', 'Composition', 'Identify'].map((t, i) => [t, () => { mtab = i; again(); }, mtab === i]), info: () => sheet({ t: 'Sources', s: esc(M.name), full: !!back, h: H - 56, back: again, shut: back ? undefined : free, body: `${M.grains ? `<p><b>Texture.</b> ${esc(M.gnote)}</p>` : ''}${M.mins ? `<p><b>Minerals.</b> ${esc(M.mnote)}</p>` : ''}<p>± shows how much places differ. ${M.stats.some(z => /^Cation/.test(z[0])) ? 'Cation exchange capacity counts the nutrient ions that a kilogram can hold.' : ''}</p>${links(M.src)}` }) }); V.redo = again;
}
// ---------- the parent material viewer: this place beside the nearest places where people looked ----------
const kmOf = (a, b) => Math.hypot((a.la - b.la) * 111.2, (a.lo - b.lo) * 111.2 * Math.cos(a.la * Math.PI / 180)), DIRS = ['north', 'northeast', 'east', 'southeast', 'south', 'southwest', 'west', 'northwest'], dirOf = (a, b) => DIRS[Math.round(Math.atan2((b.lo - a.lo) * Math.cos(a.la * Math.PI / 180), b.la - a.la) / Math.PI * 4 + 8) % 8];
// Gullied, graded or filled ground has no layers in the survey. The nearest surveyed soil is shown instead, and the title says so.
function lend(m, x, y) {
  const c = lend.c; if (c && c.of === m && c.S === HOST.scene() && Math.hypot(c.x - x, c.y - y) < 15) return c.got; let got = null, alt = null; const up = /^Gullied/.test(pmOf(m) || '');      // gullies cut hills, so a soil on alluvium is no guide to them
  for (let d = 10; d <= 600 && !got; d += 10) for (let a = 0, n = Math.max(8, Math.round(d / 2)); a < n; a++) { const q = HOST.soilAt(x + d * Math.sin(a / n * 2 * Math.PI), y + d * Math.cos(a / n * 2 * Math.PI)); if (q && prof(q).length) { if (up && /alluvium/.test(pmOf(q) || '')) { alt ||= { m: q, d }; continue; } got = { m: q, d }; break; } }
  got ||= alt;
  lend.c = { of: m, S: HOST.scene(), x, y, got }; return got;
}
function hereSpot() { const S = HOST.scene(), e = HOST.eye(); if (!S) return null; const p = place(HOST.soilAt(e.x, e.y), e.x, e.y, HOST.elev(e.x, e.y)); return { la: p.lat, lo: p.lon, n: "Under you", st: G.stack(p), p }; }
const NAV = () => [['Horizons', () => tab('soil')], ['Parent material', () => tab('deep')], ['Drill holes', () => tab('mats'), true]];
const holeName = (c, z) => `${farOf(z.d)} ${dirOf(c, z.l)}`, holeKind = z => z.l.k === 'hole' ? 'Drill hole' : 'Open face';
const holesNear = c => DB.logs.map(l => ({ l, d: kmOf(c, l) })).sort((a, b) => a.d - b.d).filter((q, i) => q.d < (c.p && c.p.area && !FIVE.test(c.p.area) ? 25 : 150) && i < 16);
function holesPage(c) {       // the nearest places where people looked, one tap opens one
  log('list of drill holes'); const q = holesNear(c); V.redo = () => holesPage(c);
  sheet({ full: true, t: 'Drill holes and open faces', s: 'Nearest first', back: () => matsPage(), bar: NAV(), body: `<div class="g2">${q.map((z, i) => `<button data-h="${i}" aria-pressed="${z.l === V.hole}"><b>${holeName(c, z)}</b><small>${holeKind(z)}, ${+Math.max(...z.l.l.map(r => r[2] || r[1])).toFixed(1)} m deep</small></button>`).join('')}</div>`,
    on: el => el.querySelectorAll('[data-h]').forEach(b => b.onclick = () => { V.hole = q[+b.dataset.h].l; log('opened a drill hole'); matsPage(); }) });
}
function matsPage() {
  V.redo = matsPage; const near = !DB ? 'The depth data is loading.' : ''; if (!DB) return sheet({ full: true, t: 'Drill holes', body: `<p>${V.fail ? 'The depth data did not load. Check your signal, then try again.' : near}</p>${V.fail ? '<button class="go" data-again>Try again</button>' : ''}`, shut: G.close, bar: NAV(), on: el => { const b = el.querySelector('[data-again]'); if (b) b.onclick = () => { fetchData(); matsPage(); }; } });
  const sites = DB.sites || [], c = V.site === 'here' ? hereSpot() : sites[+V.site]; if (!c) return sheet({ full: true, t: 'Drill holes', body: '<p>Your place is still loading.</p>', shut: G.close, bar: NAV() });
  if (V.site !== 'here') c.st = G.stack(c.p); const near16 = holesNear(c), two = near16.filter(z => z.l === V.hole).concat(near16).slice(0, 1);
  const back = () => { shut(); matsPage(); };
  sheet({ full: true, shut: G.close, head: `<select id="gcsite" aria-label="Place"><option value="here">Under you</option>${sites.map((s, i) => `<option value="${i}"${String(i) === V.site ? ' selected' : ''}>${esc(s.n)}</option>`).join('')}</select><small>${c.st.some(s => s.lo != null) ? 'Dot: likely depth. Bar: where it could be' : 'Tap a layer to learn about it'}</small>`, body: `<div class="rw">${two.length ? `<button data-list>Choose a hole ▾</button>` : ''}<button data-all>All materials</button></div><canvas id="gcm"></canvas>`,
    bar: NAV(), info: () => sheet({ full: true, t: 'Where this comes from', back, body: `<p>The left column is an estimate for ${V.site === 'here' ? 'the spot where you stand' : esc(c.n)}. The numbers in brackets show how far off it could be.</p><p>The other column is a drill hole, or a face cut by a river or people, that someone described.</p>${two.map(q => `<p><a href="${esc(DB.refs[q.l.r][1])}" target="_blank" rel="noopener">${esc(DB.refs[q.l.r][0])}</a>, ${esc(q.l.n)}</p>`).join('')}${links(c.p && c.p.area && !FIVE.test(c.p.area) ? [SURVEY] : [['Surface and depth maps: this course, from USGS, state and USDA data', 'https://claude.ai/artifact/8Qz8TWUW5zuXmXSmCoosGF'], ['Hossain 2023, University of Memphis (old river deposits)', 'https://digitalcommons.memphis.edu/etd/3349/'], SURVEY])}` }),
    on: el => { const lb = el.querySelector('[data-list]'); if (lb) lb.onclick = () => holesPage(c); el.querySelector('[data-all]').onclick = () => allMats(); $('gcsite').onchange = e => { V.site = e.target.value; V.hole = null; log('place changed'); matsPage(); }; const cv2 = $('gcm'), w = el.clientWidth - 32, h = el.clientHeight - 12 - 52; cv2.style.cssText = 'position:static;display:block'; cv2.style.width = w + 'px'; cv2.style.height = h + 'px'; cv2.width = w * DPR; cv2.height = h * DPR; const q = cv2.getContext('2d'); q.scale(DPR, DPR); drawMats(q, w, h, c, two, cv2, back); } });
}
function drawMats(q, w, h, c, two, el, back) {
  const st = c.st, all = [{ st, a: V.site === 'here' ? 'Under you' : 'Here', b: 'Estimate' }].concat(two.map(z => ({ d: z, a: `${farOf(z.d)} ${dirOf(c, z.l)}`, b: z.l.k === 'hole' ? 'Drill hole' : 'Open face', st: z.l.l.map((r, i, A) => ({ key: r[0], top: r[1], bot: r[2], open: r[3] && i === A.length - 1, end: !r[3] && i === A.length - 1, site: true, how: `${esc(z.l.n)}` })) })));
  const dm = Math.max(...all.map(o => stackMax(o.st))), t = 42, b = h - 4, k = (b - t) / dm, x0 = 40, cw = (w - x0 - 8) / 2, hits = []; q.textBaseline = 'middle';
  const step = [1, 2, 5, 10, 20].find(s => s * k > 38) || 20; q.font = '600 13px ' + FONT; q.textAlign = 'left'; for (let d = 0; d <= dm; d += step) { const y = t + d * k; q.fillStyle = 'rgba(255,255,255,.16)'; q.fillRect(x0 - 6, y, w - x0 + 6, 1); if (y < b - 5) { q.fillStyle = '#d0d0d0'; q.fillText(d ? d + ' m' : '0', 0, y); } }
  all.forEach((o, i) => {
    const x = x0 + i * (cw + 8); q.textAlign = 'left'; q.fillStyle = '#fff'; q.font = '600 13.5px ' + FONT; q.fillText(o.a, x, 9, cw); q.fillStyle = '#bdbdbd'; q.font = '12.5px ' + FONT; q.fillText(o.b, x, 26, cw);
    if (!o.st.length) { hatch(q, x, t, cw, b - t); q.fillStyle = '#ddd'; q.font = '13.5px ' + FONT; wrap(q, o.st.wait ? 'The depth maps are loading.' : 'No depth is known for this ground.', cw - 12).forEach((s, j) => q.fillText(s, x + 6, t + 20 + j * 17)); }
    o.st.forEach((s, j) => { const M = mat(s.key), y0 = t + s.top * k, y1 = s.open || s.bot == null ? (o.d ? t + s.bot * k : b) : t + s.bot * k, hh = Math.max(3, y1 - y0); q.fillStyle = M.col; q.fillRect(x, y0, cw, hh); pattern(q, M.pat, x, y0, cw, hh); q.fillStyle = 'rgba(0,0,0,.5)'; q.fillRect(x, y0 + hh - 1, cw, 1.4);
      if (s.open && !o.d) { const gr = q.createLinearGradient(0, Math.max(y0, y1 - 70), 0, y1); gr.addColorStop(0, 'rgba(22,22,22,0)'); gr.addColorStop(1, 'rgba(22,22,22,1)'); q.fillStyle = gr; q.fillRect(x, Math.max(y0, y1 - 70), cw, 71); }
      if (s.key === 'gap') { q.fillStyle = '#ddd'; q.font = '13px ' + FONT; wrap(q, 'Depth of the change not known', cw - 12).forEach((z, n) => q.fillText(z, x + 6, y0 + 11 + n * 16)); return; }
      q.font = '600 13.5px ' + FONT; const T = wrap(q, M.name, cw - 22).slice(0, Math.max(1, Math.floor((hh - 4) / 16))), r = o.d ? s.open ? `past ${+s.bot.toFixed(1)} m` : `${+s.top.toFixed(1)} to ${+s.bot.toFixed(1)} m` : s.say != null ? s.say.toLowerCase() : s.open ? (s.top ? `from ${m1(s.top)}` : 'depth unknown') : `to ${m1(s.bot)}`; if (hh > 16) { q.lineJoin = 'round'; const dk = DARK(M.col); q.lineWidth = 3; q.strokeStyle = M.col; T.forEach((z, n) => { q.fillStyle = dk ? '#111' : '#fff'; q.strokeText(z, x + 6, y0 + 11 + n * 16); q.fillText(z, x + 6, y0 + 11 + n * 16); }); if (hh > T.length * 16 + 18) { q.font = '13px ' + FONT; const y = y0 + 11 + T.length * 16; q.strokeText(r, x + 6, y, cw - 20); q.fillText(r, x + 6, y, cw - 20); } }
      hits.push([x, y0, x + cw, y0 + Math.max(hh, 12), s]); });
    let nb = 0; o.st.forEach(s => { if (s.lo != null && !s.open) { q.strokeStyle = '#fff'; q.lineWidth = 2; const xx = x + cw - 9 - (nb++ % 2) * 12, a = Math.max(t, t + s.lo * k), e = Math.min(b, t + s.hi * k); q.beginPath(); q.moveTo(xx, a); q.lineTo(xx, e); q.moveTo(xx - 4, a); q.lineTo(xx + 4, a); q.moveTo(xx - 4, e); q.lineTo(xx + 4, e); q.stroke(); const yb = t + s.bot * k; q.fillStyle = '#fff'; q.strokeStyle = '#111'; q.lineWidth = 1.5; q.beginPath(); q.arc(xx, yb, 4.5, 0, 7); q.fill(); q.stroke(); } });
  });
  if (!two.length) { q.fillStyle = '#ddd'; q.font = '14px ' + FONT; q.textAlign = 'left'; wrap(q, `No drill hole is on file within ${c.p && c.p.area && !FIVE.test(c.p.area) ? 25 : 150} km.`, cw - 20).forEach((s, j) => q.fillText(s, x0 + cw + 20, t + 24 + j * 18)); }
  press(el, (x, y) => { for (const z of hits) if (x >= z[0] && x <= z[2] && y >= z[1] && y <= z[3]) { mtab = 0; return matCard(z[4].key, z[4].site ? Object.assign({}, z[4], { lo: null }) : z[4], back); } }); G.view.mhits = hits;
}
function allMats() { log('all materials'); const far = awayNow() && DB.far; V.redo = allMats; const back = () => matsPage(); sheet({ full: true, t: 'All parent materials', s: far ? '' : 'Youngest first. Gray: not on the surface map', back, bar: NAV(), body: `<div class="g2">${(far || DB.all).map(k => `<button class="m" data-m="${k}"><i style="background:${DB.mats[k].col}"></i><span><b>${esc(DB.mats[k].name)}</b>${DB.mats[k].map && DB.mats[k].map[0] ? '' : `<small>${esc(DB.mats[k].map ? DB.mats[k].map[2] : '')}</small>`}</span></button>`).join('')}</div>`, on: el => el.querySelectorAll('[data-m]').forEach(b => b.onclick = () => { mtab = 0; matCard(b.dataset.m, null, allMats); }) }); }
// ---------- the plug ----------
(self.soilMods = self.soilMods || {}).ground = app => ({
  open(which) {
    const page = app.full('slice', () => G.close());
    G.open({ root: page.el, base: 'mods/', data: () => Promise.all([app.more('mods/ground.json'), app.more('mods/ground-away.json').catch(() => null)]).then(([d, a]) => { if (a) { Object.assign(d.mats, a.mats); d.far = a.all; } return d; }), scene: () => app.S, eye: () => app.eye, forward: () => app.V.f, up: () => app.V.u, hit: app.hit, project: app.project, elev: app.elevHi, soilAt: app.muAt, loess: app.loessAt, openTo: app.openTo,
      note: app.note, camera: () => app.mode === 'live' && app.camOn && !document.body.classList.contains('paper') ? app.video() : null, closed: () => page.close() }, which);
  }
});
})();
