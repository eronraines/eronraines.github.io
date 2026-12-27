/* Terrafirmalog: change through time, and what the soil gains and loses each year.
   One global, SoilTime. SoilTime.open(ctx) fills the screen; the page closes itself. README.md lists what ctx needs.
   Every number below carries its kind (m = measured, c = calculated from measured values) and its source. */
(function (root) {
'use strict';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), f2 = v => v >= 100 ? String(Math.round(v)) : String(+v.toPrecision(2)), esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const span = (a, b) => f2(a) === f2(b) ? f2(a) : `${f2(a)} to ${f2(b)}`, years = v => Math.round(v).toLocaleString('en-US');

// ---------- sources ----------
const SRC = {
  dust: ['Smith, Twiss and Krauss 1970', 'https://infosys.ars.usda.gov/WindErosion/publications/Andrew_pdf/1076.pdf', 'Dust falling now: 0.20 to 0.74 tonnes per hectare a year. The high end was trapped at Oxford, north Mississippi. The low end is the lowest site in the humid East (Coshocton, Ohio). Water-filled traps, 27 months, 1964 to 1966. The traps also caught some local dust.'],
  dustmix: ['Zhang and others 2015', 'https://bg.copernicus.org/articles/12/5771/2015/', 'What dust is made of: calcium 3.8%, potassium 1.7%, magnesium 0.48%, phosphorus 0.072%. These are modelled averages for North American dust. Nutrients in dust = dust measured at the traps times these shares.'],
  rain: ['National Atmospheric Deposition Program, site TN14', 'https://nadp.slh.wisc.edu/sites/ntn-TN14/', 'Rain: calcium, magnesium, potassium and the low end for nitrogen (2.5 kg, 1986) measured at Hatchie refuge, Tennessee, 1985 to 1995.'],
  duffy: ['Duffy and others 1986', 'https://pubs.usgs.gov/misc/FISC_1947-2006/pdf/1st-7thFISCs-CD/4thFISC/4Fisc-V2/4Fisc2-8.PDF', 'Forest: nitrogen and phosphorus washed off small loess catchments at Lexington, Tennessee and Coffeeville, Mississippi. Lexington reports only dissolved nitrogen, 0.40 kg. Sediment carried at least 40% of the total, so its total is at least 0.67 (calculated). Phosphorus in rain and the high end for nitrogen in rain (8.4 kg) also come from these sites.'],
  dendy: ['Dendy and others 1979', 'https://wrri.msstate.edu/pdf/Dendy79.pdf', 'Measured soil loss on north Mississippi loess: forest 0.025 to 0.30, pasture 2.7 to 4.6, plowed 16.6 to 53.5 tonnes per hectare a year.'],
  rusle: ['RUSLE2 guide (Renard and others 2011); fit to local rates', 'https://www.tucson.ars.ag.gov/unit/Publications/PDFfiles/2122.pdf', 'Rain wash uses the RUSLE equation with the rain, soil and slope here. Its cover factors are fitted, so that the model gives the loss found on real land: forest 0.0001 to 0.0009, pasture 0.0027 to 0.0126, plowed 0.125 to 0.212. The fit uses measured forest and pasture loss in north Mississippi, and state estimates for plowed land along the Wolf and Loosahatchie rivers. No spot loses more than 96.6 tonnes per hectare a year, the most measured in any year on a loess field nearby.'],
  watem: ['Van Rompaey and others 2001', 'https://lirias.kuleuven.be/retrieve/83465', 'Where washed soil settles: a published transport model for loess farmland in Belgium. It is used here because the soil is the same silt and no such model was fitted near Memphis. Its error there was about 41%.'],
  creep: ['Quarrier and others 2023', 'https://doi.org/10.1130/G50667.1', 'Slow creep downhill: 0.003 to 0.007 square metres a year. It was measured on Midwest prairie, not here.'],
  creepLocal: ['Our own calculation from lidar, not published or field checked', '', 'Creep near Memphis is probably slower, at most about 0.002 square metres a year. That comes from how much an earthwork at Pinson Mounds, about 1,500 to 2,000 years old, has rounded. The model still uses the published rate, so creep may be overstated here.'],
  flood: ['Bazemore and others 1991', 'https://pubs.usgs.gov/wri/wrir91-4106/pdf/wrir_91-4106_a.pdf', 'Flood mud: 1.8 to 7.6 mm a year at 11 West Tennessee wetlands. These rates cover decades, so the app adds flood mud for 100 years only.'],
  mcdowell: ['McDowell and McGregor 1980', 'https://doi.org/10.13031/2013.34638', 'Plowed: nitrogen and phosphorus washed off one soybean field on Providence soil, north Mississippi (low ends for both). The high ends are from one cotton field on Delta clay (McDowell and others 1984).'],
  odell: ['O’Dell thesis, Lexington, Tennessee', 'https://trace.tennessee.edu/items/eec3be87-04ba-4b9a-a5b0-f2aab5b8d3a8', 'Pasture phosphorus = soil loss times 0.41 to 0.48 g of phosphorus per kg of soil.'],
  leach: ['Schreiber and Cullum 1998; Kawonga 1990', 'https://doi.org/10.13031/2013.17228', 'Nitrogen leached = nitrate in water below the roots times the yearly recharge. Plowed soybean had 6.0 mg per liter, and Memphis soil without fertilizer 3.5. Water under a streamside forest had 0.29. Recharge estimates run from 10 to 43 cm a year, so the range is wide.'],
  river: ['USGS water quality records: Wolf and Hatchie rivers', 'https://www.waterqualitydata.us/', 'Dissolved losses: what the Wolf and Hatchie rivers carry away, divided by their drainage area. This is an average for whole basins, not this spot, and it includes farm inputs.'],
  harvest: ['Mississippi State Extension; USDA county yields 2024', 'https://extension.msstate.edu/publications/useful-nutrient-management-planning-data', 'Harvest: nutrients per bushel of soybean times the 2024 Shelby County yield, 45.5 bushels an acre.'],
  fix: ['Soybean nitrogen fixation, U.S. fields', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC8529188/', 'Nitrogen that soybean takes from the air: 130 ± 39 kg per hectare, from 148 U.S. observations.'],
  lab: ['USDA soil lab data', 'https://sdmdataaccess.sc.egov.usda.gov', 'Potassium, calcium and magnesium washed off = soil loss here times the exchangeable amount in the top 20 cm of this soil, from USDA lab pits. Exchangeable means the part plants can take up. The total is larger.'],
  peoria: ['Pigati and others 2015; Markewich and others 1998', 'https://doi.org/10.1016/s1040-6182%2897%2900041-4', 'Ice-age dust started to pile up about 30,000 years ago. It ended between 16,000 and 9,000 years ago. The picture uses 12,000. The pile is drawn growing at an even pace.'],
  lime: ['Goddéris and others 2013', 'https://bg.copernicus.org/articles/10/135/2013/bg-10-135-2013.pdf', 'Lime leaches down 0.41 mm a year in a model of Mississippi Valley loess, and 0.44 to 0.78 when calculated for Helena, Arkansas. The picture uses 0.41.'],
  tax: ['Soil Taxonomy; Aslan and Autin 1998', 'https://doi.org/10.1130/0016-7606%281998%29110%3C0433%3AHFPSFI%3E2.3.CO%3B2', 'A clay-rich subsoil takes at least a few thousand years. The picture fades it in between 2,000 and 4,000 years.'],
  pan: ['Ciolkosz and others 1995', 'https://doi.org/10.2136/sh1995.1.0005', 'A weak fragipan took about 6,000 years in Pennsylvania. No Memphis pan has been dated.'],
  leafoff: ['Xia and others 2019; Zhu and others', 'https://scispace.com/papers/effects-of-forest-litter-cover-on-hydrological-response-of-4ubyecmsnn', 'Leaves raked off: 2.4 to 8.2 times the soil loss. Leaf litter cut loss by 58 to 78% on a 5 degree loess slope under made rain. In two loess forests, taking the litter away raised loss about 3 and 8 times. All are in China. They are used because the soil is the same wind-laid silt and no such test was found near Memphis.'],
  worn: ['USDA Handbook 537, table 10', 'https://www.ars.usda.gov/ARSUserFiles/60600505/RUSLE/AH_537%20Predicting%20Rainfall%20Soil%20Losses.pdf', 'Worn bare: cover factor 0.125 to 0.45. The low end is the one fitted here for plowed soil. The high end is the USDA value for untilled ground with no cover at all. No study was found that measures what dogs do, so they count the same as feet.'],
  mow: ['USDA Handbook 537, equation 3', 'https://www.ars.usda.gov/ARSUserFiles/60600505/RUSLE/AH_537%20Predicting%20Rainfall%20Soil%20Losses.pdf', 'Packed by mowing: packing slows water entry. In the USDA soil equation, each step to a slower class adds 0.025 to the soil factor. The range runs from no step to three steps, moderate to very slow. This is a limit from an equation, not a measurement. No study was found that compares a zero-turn mower with a push mower.'],
  wet: ['Auerswald and others 1994; McDowell and Sharpley 2002', 'https://scispace.com/papers/the-influence-of-tillage-induced-differences-in-surface-1b96k2v6dk', 'Wet ground: 0.6 to 1.5 times the soil loss. On Mississippi silt loam, wetter soil lost less (about 0.6, calculated from the abstract). On Pennsylvania silt loam plots, wetter soil gave twice the runoff with less mud in it (1.5, calculated). Both tests are on farm soil, so forest and grass may differ.'],
  notill: ['Meyer and others 1999', 'https://doi.org/10.13031/2013.13358', 'Not plowed: 0.1 to 0.2 of the plowed soil loss. Six years on silty hills in north Mississippi: soybean without plowing lost 1.1 tonnes per hectare a year, and plowed soybean 10.7.'],
  worms: ['Reichle and others 1973', '', 'Earthworms in a Tennessee tulip poplar forest pass about 50 tonnes of soil per hectare through their bodies each year. That mixes soil in place. It is not a loss, so it has no arrow here. It is part of what drives creep.'],
  top: ['Daniels and others 2004', 'https://doi.org/10.21000/jasmr04010421', 'A dark topsoil shows after 4 to 20 years on new ground (Virginia mine soils).']
};
// ---------- rates. Land: t/ha/yr. Nutrients: kg/ha/yr. [low, high, kind, source] ----------
const DUST = [.20, .74], FLOOD = [1.8, 7.6], CREEP = [.003, .007], ROCK = [.07, .19], FLOODYEARS = 100, MOST = 96.6;
const COVER = [null, { n: 'Forest', c: [.0001, .0009], k: 42 }, { n: 'Pasture', c: [.0027, .0126], k: 42 }, { n: 'Plowed', c: [.125, .212], k: 75 }];
const EL = { N: 'Nitrogen', P: 'Phosphorus', K: 'Potassium', Ca: 'Calcium', Mg: 'Magnesium' }, ELAB = { N: 'Nitrogen, total', K: 'Potassium, exchangeable', Ca: 'Calcium, exchangeable', Mg: 'Magnesium, exchangeable' };
const DMIX = { P: .00072, K: .0167, Ca: .038, Mg: .0048 }, RAIN = { N: [2.5, 8.4, 'm', 'duffy'], P: [.061, .41, 'm', 'duffy'], K: [.2, .4, 'm', 'rain'], Ca: [.7, 1.6, 'm', 'rain'], Mg: [.2, .5, 'm', 'rain'] };
const WASH = { N: { 1: [.67, .85, 'c', 'duffy'], 3: [46.4, 49.7, 'm', 'mcdowell'] }, P: { 1: [.03, .30, 'm', 'duffy'], 3: [17.6, 19.7, 'm', 'mcdowell'] } };
const LEACH = { N: { 1: [.3, 1.2, 'c', 'leach'], 3: [3.6, 26, 'c', 'leach'] } }, RIVER = { K: [7.8, 9.5, 'm', 'river'], Ca: [12, 30, 'm', 'river'], Mg: [4.7, 7.6, 'm', 'river'] };
// What if: c = cover factors, x = times the usual loss, k = added to the soil factor. Each is [slow case, fast case].
const WORN = { n: 'Worn bare by feet or dogs', c: [.125, .45], kt: 75, s: 'worn', w: () => 'As if this whole 20 m square were bare soil.' }, WET = { n: 'Soil kept wet', x: [.6, 1.5], s: 'wet', w: () => 'Tests disagree: 0.6 to 1.5 times the usual soil loss.' };
const IFS = [null, [{ n: 'Leaves on the ground' }, { n: 'Leaves raked off', x: [2.4, 8.2], s: 'leafoff', w: () => 'Rain washes off 2.4 to 8.2 times more soil without leaves.' }, WORN, WET],
  [{ n: 'Grass left alone' }, { n: 'Packed by mowing', k: [0, .075], s: 'mow', w: K => `Packed soil loses at most ${Math.round(7.5 / (K || .43))}% more. Keeping the grass matters most.` }, WORN, WET],
  [{ n: 'Plowed each year' }, { n: 'Not plowed, stubble left', x: [.1, .2], s: 'notill', w: () => 'Loses 10 to 20% as much as plowed soil.' }, WET]];
const LB = 45.5 / 40 * 1.12085, HARVEST = { N: 152 * LB, P: 34 * LB * .4364, K: 52 * LB * .8301 };

// ---------- the land model: rain wash and settling (WaTEM/SEDEM form), creep, dust, flood mud. 20 m cells ----------
// g: { n, d, z, K (US soil factor, 0 = not modelled), rho (t/m3), flood (0/1) }, R in US units. hi = 1 fast case, 0 slow case.
function heapFill(n, z) {                       // lift hollows to their spill level so water and mud always have a way out
  const M = n * n, f = Float64Array.from(z), done = new Uint8Array(M), H = [], up = Array(M), put = (k) => { let i = H.length; H.push(k); while (i) { const p = (i - 1) >> 1; if (f[H[p]] <= f[k]) break; H[i] = H[p]; i = p; } H[i] = k; }, pop = () => { const t = H[0], k = H.pop(); if (H.length) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= H.length) break; if (c + 1 < H.length && f[H[c + 1]] < f[H[c]]) c++; if (f[H[c]] >= f[k]) break; H[i] = H[c]; i = c; } H[i] = k; } return t; };
  for (let i = 0; i < n; i++) for (const k of [i, (n - 1) * n + i, i * n, i * n + n - 1]) if (!done[k]) { done[k] = 1; put(k); }
  const order = new Int32Array(M); let m = 0;
  while (H.length) { const k = pop(); order[m++] = k; const x = k % n, y = (k - x) / n; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const X = x + a, Y = y + b; if ((!a && !b) || X < 0 || Y < 0 || X >= n || Y >= n) continue; const q = Y * n + X; if (done[q]) continue; done[q] = 1; if (f[q] <= f[k]) f[q] = f[k] + 1e-4; put(q); } }
  return { f, order };                          // order runs low to high
}
function makeRun(g, R, cover, hi, cs) {
  cs = cs || {};
  const n = g.n, d = g.d, M = n * n, z = Float64Array.from(g.z), C = cs.c ? cs.c[hi] : COVER[cover].c[hi] * (cs.x ? cs.x[hi] : 1), KT = cs.kt || COVER[cover].k, KP = cs.k ? cs.k[hi] : 0, rock = ROCK[hi], D = CREEP[hi], dust = DUST[1 - hi], flood = FLOOD[1 - hi] / 1000, area = d * d, A = new Float64Array(M), Q = new Float64Array(M), W = new Float64Array(M * 8), out = { t: 0, z, E: null, S: null, dust: 0, rock: 0, flood: 0, lost: 0 };
  const DX = [1, 1, 0, -1, -1, -1, 0, 1], DY = [0, 1, 1, 1, 0, -1, -1, -1], CW = [.5, .354, .5, .354, .5, .354, .5, .354], off = DX.map((a, i) => DY[i] * n + a), inside = k => { const x = k % n; return x > 0 && x < n - 1 && k >= n && k < M - n; };
  let ord = null, slope = new Float64Array(M), asp = new Float64Array(M);
  function route() {
    const { f, order } = heapFill(n, z); ord = order; A.fill(area); W.fill(0);
    for (let k = 0; k < M; k++) { if (!inside(k)) { slope[k] = 0; asp[k] = 1; continue; } const gx = (z[k + 1] - z[k - 1]) / 2 / d, gy = (z[k + n] - z[k - n]) / 2 / d, s = Math.hypot(gx, gy); slope[k] = s; asp[k] = s ? (Math.abs(gx) + Math.abs(gy)) / s : 1;
      let sum = 0; for (let q = 0; q < 8; q++) { const u = (f[k] - f[k + off[q]]) / (d * (q & 1 ? Math.SQRT2 : 1)); if (u > 0) sum += W[k * 8 + q] = CW[q] * Math.pow(u, 1.1); } if (sum) for (let q = 0; q < 8; q++) W[k * 8 + q] /= sum; }
    for (let i = M - 1; i >= 0; i--) { const k = ord[i]; if (inside(k)) for (let q = 0; q < 8; q++) { const w = W[k * 8 + q]; if (w) A[k + off[q]] += A[k] * w; } }
  }
  const CAP = 121.92, LSof = (k, ain) => { const s = slope[k], sn = s / Math.sqrt(1 + s * s), be = (sn / .0896) / (3 * Math.pow(sn, .8) + .56), m = be / (1 + be), L = (Math.pow(ain + area, m + 1) - Math.pow(ain, m + 1)) / (Math.pow(d, m + 2) * Math.pow(asp[k], m) * Math.pow(22.13, m)), Sf = s < .09 ? 10.8 * sn + .03 : 16.8 * sn - .5; return [L * Sf, s]; };
  out.step = dt => {
    if (!ord || out.t % 50 === 0) route(); Q.fill(0); const first = out.t < 100, w10 = dt / 100; if (!out.E) { out.E = new Float64Array(M); out.S = new Float64Array(M); out.creep = new Float64Array(M); out.G = new Float64Array(M); } const { E, S, G } = out, start = !out.t, dz = new Float64Array(M);
    for (let i = M - 1; i >= 0; i--) {          // high to low
      const k = ord[i]; if (!inside(k)) { out.lost += Q[k]; continue; } const rk = g.K[k] ? R * (g.K[k] + KP) * .22417 : 0, inn = Q[k]; let go = inn, e = 0, s = 0;   // t/ha -> kg/m2
      if (rk) {
        let low = 0, high = 1e9; for (let q = 0; q < 8; q++) { const u = z[k + off[q]] - z[k]; if (u < low) low = u; if (u > 0 && u < high) high = u; }
        const ain = A[k] - area, [ls] = LSof(k, Math.min(ain, Math.max(0, CAP * d - area))), [lt, sl] = LSof(k, ain), T = Math.max(0, KT * rk * (lt - 4.12 * Math.pow(sl, .8))) * d * asp[k] * dt;   // kg over the step
        e = Math.min(Math.min(rk * ls * C, MOST / 10) * area * dt, -low * .5 * g.rho[k] * 1000 * area); const have = inn + e;
        if (have > T && high < 1e9) s = Math.min(have - T, high * .5 * g.rho[k] * 1000 * area); go = have - s; dz[k] = (s - e) / (g.rho[k] * 1000 * area);
      }
      if (start) G[k] = rk ? rk * LSof(k, Math.min(A[k] - area, Math.max(0, CAP * d - area)))[0] * 10 : 0; if (first) { const net = Math.min(e, s); E[k] += (e - net) / dt / area * 10 * w10; S[k] += (s - net) / dt / area * 10 * w10; }
      for (let q = 0; q < 8; q++) { const w = W[k * 8 + q]; if (w) Q[k + off[q]] += go * w; }
    }
    const c = D * dt / area, z0 = Float64Array.from(z), cr = out.creep;
    for (let k = 0; k < M; k++) { if (!inside(k)) continue; let u = dz[k]; const v = c * (z0[k + 1] + z0[k - 1] + z0[k + n] + z0[k - n] - 4 * z0[k]); if (first) cr[k] += v / dt * w10; u += v; if (!g.water[k]) { const a = dt / 1e4 / g.rho[k]; u += (dust - rock) * a; out.dust += dust * dt / 10 * area; out.rock += rock * dt / 10 * area; if (g.flood[k] && out.t < FLOODYEARS) { u += flood * dt; out.flood += flood * dt * g.rho[k] * area * 1000; } } z[k] += u; }
    out.t += dt;
  };
  return out;
}

// ---------- the page ----------
const CSS = `#soiltime{position:fixed;left:0;right:0;top:0;bottom:0;z-index:40;background:#121212;color:#f5f5f5;display:flex;flex-direction:column;overflow:hidden;touch-action:none;font-size:15px;line-height:1.3;padding:env(safe-area-inset-top,0px) 0 env(safe-area-inset-bottom,0px);-webkit-user-select:none;user-select:none}
#soiltime button{min-height:44px;color:#d6d6d6}#soiltime .h{flex:none;display:flex;align-items:center;padding:4px 4px 0 16px}#soiltime .h div{flex:1;min-width:0}#soiltime .h b,#soiltime .h small{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}#soiltime .h b{font-size:18px;font-weight:600}#soiltime .h small{color:#a3a3a3;font-size:13px}#soiltime .h button{flex:none;width:44px;font-size:26px;line-height:1}#soiltime .h .i{font:italic 600 18px Georgia,serif}
#soiltime .c{flex:1;min-height:0;position:relative}#soiltime canvas{position:absolute;left:0;top:0;width:100%;height:100%;display:block}
#soiltime .s{flex:none;padding:2px 16px 0;height:62px;overflow:hidden}#soiltime .s b{display:block;font-size:min(17px,4.3vw);white-space:nowrap;font-weight:600}#soiltime .s span{display:block;color:#c4c4c4;font-size:13.5px}
#soiltime .t{flex:none;display:flex;align-items:center;gap:12px;padding:0 16px 0 10px}#soiltime .t button{flex:none;width:44px}#soiltime .t svg{width:26px;height:26px;display:block;margin:auto}#soiltime .t div{flex:1;min-width:0;height:48px;position:relative}#soiltime .t input{width:100%;height:38px;margin:0;accent-color:#fff;display:block}#soiltime .t i{position:absolute;bottom:0;font-style:normal;font-size:12px;line-height:14px;color:#a3a3a3;white-space:nowrap}#soiltime .t i.now{color:#fff}#soiltime .t i.now:before{content:"";position:absolute;left:50%;top:-14px;height:12px;border-left:2px solid #fff}
#soiltime .g{flex:none;display:flex;gap:6px;padding:2px 12px 6px}#soiltime .g button{flex:1;min-width:0;min-height:44px;border:1px solid rgba(255,255,255,.22);border-radius:22px;font-size:14px;padding:0 2px}#soiltime .g button[aria-pressed=true]{background:#f5f5f5;color:#111;font-weight:600}
#soiltime .g.e{align-items:center;padding:0 12px}#soiltime .g.e b{flex:1;text-align:center;font-size:15px;font-weight:600}#soiltime .g.e button{flex:none;width:52px;font-size:24px;line-height:1;border:0}
#soiltime .n{flex:none;display:flex;border-top:1px solid rgba(255,255,255,.14)}#soiltime .n button{flex:1;height:50px;font-size:14.5px}#soiltime .n button[aria-pressed=true]{color:#fff;font-weight:600;box-shadow:inset 0 2px #fff}
#soiltime .a{position:absolute;left:0;right:0;top:0;bottom:0;background:#121212;z-index:2;padding:4px 16px;overflow:hidden}#soiltime .a p{margin:0 0 12px;font-size:15px;line-height:1.42}#soiltime .a a{color:#fff;display:block;font-size:13px}#soiltime .p{flex:none;display:flex;justify-content:center;align-items:center;gap:18px;color:#a3a3a3;height:48px}#soiltime .p button{width:56px;font-size:26px}#soiltime .p button:disabled{opacity:.25}#soiltime [hidden]{display:none!important}`;
const LOSS = [240, 150, 60], GAIN = [80, 165, 235], INK = '#f5f5f5', MUT = '#b4b4b4';
let U = null;                                   // everything about the open page
const PLAY = '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M7 4l13 8-13 8z"/></svg>', STOP = '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M6 4h4v16H6zM14 4h4v16h-4z"/></svg>';
const FRAMES = [0, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100, 150, 200, 250, 300, 350, 400, 450, 500], END = 500;

function grid(ctx) {                            // 20 m cells from the app's 5 m terrain
  const n = Math.floor((ctx.N - 1) / 4) + 1, d = ctx.step * 4, M = n * n, g = { n, d, z: new Float64Array(M), K: new Float64Array(M), rho: new Float64Array(M), flood: new Uint8Array(M), water: new Uint8Array(M) };
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { let s = 0, m = 0; for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) { const X = i * 4 + a, Y = j * 4 + b; if (X >= 0 && Y >= 0 && X < ctx.N && Y < ctx.N) { s += ctx.z[Y * ctx.N + X]; m++; } } const k = j * n + i, q = ctx.ground(-ctx.half + i * d, -ctx.half + j * d) || {}; g.z[k] = s / m; g.K[k] = ctx.R != null && q.kw ? q.kw : 0; g.rho[k] = q.db || 1.4; g.flood[k] = q.flood ? 1 : 0; g.water[k] = q.water ? 1 : 0; }
  return g;
}
const BL = 160;                                 // half width of the block, m
function need(cover) {                          // run the slow and the fast case for one cover, a little at a time
  const u = U, cs = IFS[cover][u.cs], key = cover + 10 * u.cs; if (u.sim[key]) return u.sim[key]; const g = u.g, n = g.n, ci = clamp(Math.round((u.ctx.eye.x + u.ctx.half) / g.d), 10, n - 11), cj = clamp(Math.round((u.ctx.eye.y + u.ctx.half) / g.d), 10, n - 11), w = 19, sim = u.sim[key] = { done: 0, dz: [[], []], i0: ci - 9, j0: cj - 9, w, run: [] };
  const snap = (r, hi) => { const a = new Float32Array(w * w); for (let j = 0; j < w; j++) for (let i = 0; i < w; i++) { const k = (sim.j0 + j) * n + sim.i0 + i; a[j * w + i] = g.K[k] && u.ctx.R != null ? r.z[k] - g.z[k] : 0; } sim.dz[hi].push(a); };
  let hi = 1, r = makeRun(g, u.ctx.R || 0, cover, 1, cs), f = 1; snap(r, 1); const go = () => { if (U !== u) return; const t0 = Date.now(); while (Date.now() - t0 < 24) { r.step(10); if (r.t === FRAMES[f]) { snap(r, hi); f++; } sim.done = ((hi ? 0 : END) + r.t) / 2 / END; if (r.t >= END) { sim.run[hi] = r; if (!hi) { sim.done = 1; sim.ready = true; u.scale = null; text(); return; } hi = 0; r = makeRun(g, u.ctx.R || 0, cover, 0, cs); f = 1; snap(r, 0); } } setTimeout(go, 4); };
  setTimeout(go, 0); return sim;
}
function dzAt(sim, hi, x, y, t) {               // metres, smooth in space and time
  const F = sim.dz[hi], u = U; let f = 0; while (f < FRAMES.length - 2 && FRAMES[f + 1] <= t) f++; const a = F[f], b = F[f + 1], q = clamp((t - FRAMES[f]) / (FRAMES[f + 1] - FRAMES[f]), 0, 1), w = sim.w, X = clamp((x + u.ctx.half) / u.g.d - sim.i0, 0, w - 1.001), Y = clamp((y + u.ctx.half) / u.g.d - sim.j0, 0, w - 1.001), i = Math.floor(X), j = Math.floor(Y), fx = X - i, fy = Y - j, v = s => (s[j * w + i] * (1 - fx) + s[j * w + i + 1] * fx) * (1 - fy) + (s[(j + 1) * w + i] * (1 - fx) + s[(j + 1) * w + i + 1] * fx) * fy;
  return v(a) * (1 - q) + v(b) * q;
}
const midAt = (sim, x, y, t) => (dzAt(sim, 0, x, y, t) + dzAt(sim, 1, x, y, t)) / 2;
const here = (sim, t) => { const e = U.ctx.eye, a = dzAt(sim, 0, e.x, e.y, t), b = dzAt(sim, 1, e.x, e.y, t); return [Math.min(a, b), Math.max(a, b)]; };
const cm = v => { const a = Math.abs(v) * 100; return a >= 100 ? `${f2(a / 100)} m` : a < 1 ? `${f2(Math.max(a, .1))} cm` : `${f2(a)} cm`; };
function change([a, b]) { if (Math.max(Math.abs(a), Math.abs(b)) < .001) return 'no change you could see'; const two = (p, q) => { const m = Math.max(Math.abs(p), Math.abs(q)) >= 1, k = m ? 1 : 100, s = [Math.abs(p) * k, Math.abs(q) * k].sort((x, y) => x - y).map(v => f2(v < .1 ? 0 : v)); return `${s[0] === s[1] ? s[0] : s.join(' to ')} ${m ? 'm' : 'cm'}`; }; return b <= 0 ? `loses ${two(a, b)}` : a >= 0 ? `gains ${two(a, b)}` : `${cm(a)} lost to ${cm(b)} gained`; }

function open(ctx) {
  close(true); if (!document.getElementById('soiltime-css')) { const s = document.createElement('style'); s.id = 'soiltime-css'; s.textContent = CSS; document.head.appendChild(s); }
  const el = document.createElement('div'); el.id = 'soiltime'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Changes over time');
  el.innerHTML = `<div class="h"><div><b>Changes over time</b><small></small></div><button class="i" aria-label="About and sources">i</button><button class="q" aria-label="Close">&times;</button></div><div class="c"><canvas></canvas><div class="a" hidden></div></div><div class="p" hidden><button aria-label="Page before">&lsaquo;</button><span></span><button aria-label="Next page">&rsaquo;</button></div><div class="s" aria-live="off"><b></b><span></span></div><div class="t"><button aria-label="Play">${STOP}</button><div><input type="range" min="0" max="1000" step="1" value="0" aria-label="Time"><span></span></div></div><div class="g e" hidden></div><div class="g v"></div><div class="g e w"></div><div class="n"></div>`;
  (ctx.host || document.body).appendChild(el); const q = s => el.querySelector(s);
  U = { ctx, el, q, tab: ctx.tab || 'land', cs: 0, cover: clamp(ctx.cover || 1, 1, 3), el1: 'Soil', p: 0, play: true, hold: 0, az: .65, tilt: .52, sim: {}, g: grid(ctx), dots: [], last: 0, note: ctx.note || (() => {}), layers: [] };
  U.flood = !!(ctx.ground(ctx.eye.x, ctx.eye.y) || {}).flood; U.water = !!(ctx.ground(ctx.eye.x, ctx.eye.y) || {}).water; U.gully = /^Gullied/.test(ctx.pmc || ''); U.mud = !U.flood && !!(ctx.ground(ctx.eye.x, ctx.eye.y) || {}).wet; relayer();
  const row = (sel, items, on, act) => { const b = q(sel); b.innerHTML = items.map(k => `<button data-k="${k[0]}">${k[1]}</button>`).join(''); Array.from(b.children).forEach(x => { x.onclick = () => act(x.dataset.k); }); };
  row('.n', [['land', 'Land'], ['soil', 'Soil layers'], ['sum', 'Yearly balance']], 0, k => { U.tab = k; U.p = 0; U.play = true; U.about = false; U.note('changes over time: ' + k); sync(); });
  row('.g.v', [[1, 'Forest'], [2, 'Pasture'], [3, 'Plowed']], 0, k => { U.cover = +k; U.cs = 0; U.note('changes over time: cover ' + COVER[k].n); again(); });
  const flip = d => { const L = IFS[U.cover]; U.cs = (U.cs + d + L.length) % L.length; U.note('changes over time: if ' + L[U.cs].n); again(); }; q('.g.w').innerHTML = '<button aria-label="Condition before">&lsaquo;</button><b></b><button aria-label="Next condition">&rsaquo;</button>'; q('.g.w').children[0].onclick = () => flip(-1); q('.g.w').children[2].onclick = () => flip(1);
  const EK = ['Soil', 'N', 'P', 'K', 'Ca', 'Mg'], turn = d => { U.el1 = EK[(EK.indexOf(U.el1) + d + 6) % 6]; U.note('changes over time: balance ' + U.el1); sync(); }; q('.g.e').innerHTML = '<button aria-label="Previous">&lsaquo;</button><b></b><button aria-label="Next">&rsaquo;</button>'; q('.g.e').children[0].onclick = () => turn(-1); q('.g.e').children[2].onclick = () => turn(1);
  q('.q').onclick = () => close(); q('.i').onclick = () => { U.about = !U.about; sync(); }; q('.t button').onclick = () => { if (U.p >= 1) U.p = 0; U.play = !U.play; U.hold = 0; sync(); };
  q('input').oninput = e => { U.play = false; U.p = +e.target.value / 1000; button(); text(); };
  const c = q('canvas'); let x0 = null, y0 = 0; c.onpointerdown = e => { x0 = e.clientX; y0 = e.clientY; if (c.setPointerCapture) try { c.setPointerCapture(e.pointerId); } catch (_) {} }; c.onpointermove = e => { if (x0 == null || U.tab !== 'land') return; U.az += (e.clientX - x0) * .009; U.tilt = clamp(U.tilt + (e.clientY - y0) * .004, .28, 1.1); x0 = e.clientX; y0 = e.clientY; U.moved = true; }; c.onpointerup = c.onpointercancel = () => { x0 = null; };
  document.body.classList.add('covered'); U.rs = () => { U.box = null; if (U.about) about(0); }; addEventListener('resize', U.rs); U.note('opened changes over time'); need(U.cover); sync(); U.raf = requestAnimationFrame(tick);
}
// a paused student keeps the same year, so two choices can be compared; a playing picture starts again from today
function again() { if (U.tab !== 'sum' && U.play) U.p = startNow(); if (U.tab === 'soil' && U.p < startNow()) U.p = startNow(); sync(); }
function relayer() { U.layers = named(U.ctx); U.pan = U.layers.some(l => l.pan); U.bt = U.layers.some(l => l.bt); U.loess = /^Loess/.test(U.ctx.pmc || '') && U.layers.length > 0 && !U.ctx.far; }
function close(quiet) { if (!U) return; const u = U; U = null; cancelAnimationFrame(u.raf); removeEventListener('resize', u.rs); document.body.classList.remove('covered'); u.el.remove(); if (!quiet) { u.note('closed changes over time'); if (u.ctx.onclose) u.ctx.onclose(); } }
const marks = () => { const s = U.tab === 'soil' ? startNow() : 0, e = `<i style="right:0">+${SPAN()} years</i>`; return s ? `<i style="left:0">30,000 years ago</i><i class="now" style="left:calc(8px + ${s} * (100% - 16px));transform:translateX(-50%)">Today</i>${e}` : `<i style="left:0">Today</i>${e}`; };
const button = () => { const b = U.q('.t button'), s = U.play ? STOP : PLAY; if (b._s !== s) { b._s = s; b.innerHTML = s; b.setAttribute('aria-label', U.play ? 'Pause' : 'Play'); } };
function sync() {
  const u = U, q = u.q, on = (s, v) => Array.from(q(s).children).forEach(b => b.setAttribute('aria-pressed', String(b.dataset.k === String(v)))); need(u.cover); on('.n', u.about ? '' : u.tab); on('.g.v', u.cover); q('.g.e b').textContent = u.el1 === 'Soil' ? 'Soil and dust' : EL[u.el1];
  q('.h small').textContent = u.about ? 'Where the numbers come from' : u.ctx.soil || 'No soil mapped here'; q('.t').hidden = u.tab === 'sum' || u.about; q('.g.e').hidden = u.tab !== 'sum' || u.about; q('.g.v').hidden = q('.g.w').hidden = u.about; q('.g.w b').textContent = IFS[u.cover][u.cs].n; q('.t span').innerHTML = marks(); q('.s').hidden = u.about; q('.a').hidden = q('.p').hidden = !u.about; u.box = null; u.scale = null; button(); text(); if (u.about) about(0);
}
function tick(now) {
  if (!U) return; const u = U, dt = Math.min(60, now - (u.last || now)); u.last = now; u.now = now;
  if (u.play && !u.about && u.tab !== 'sum' && (u.tab === 'soil' && u.p < startNow() || need(u.cover).ready)) { if (u.p >= 1) { u.hold += dt; if (u.hold > 2600) { u.hold = 0; u.p = u.tab === 'soil' ? startNow() : 0; } } else { u.p = Math.min(1, u.p + dt / (u.tab === 'soil' && startNow() ? 22000 : 12000)); } text(); }
  const busy = u.tab !== 'soil' && !need(u.cover).ready; u.wait = busy ? (u.wait || 0) + dt : 1e9; if (!u.about && (u.wait > 400 || !u.box || u.moved)) { u.wait = 0; u.moved = false; const t0 = Date.now(); paint(dt); u.cost = Date.now() - t0; } u.raf = requestAnimationFrame(tick);
}
const atCap = v => { const k = v >= 1 ? 1 : 100, m = 10 ** Math.floor(Math.log10(v * k)); return `${+(Math.floor(v * k / m + 1e-9) * m).toPrecision(2)} ${k === 1 ? 'm' : 'cm'}`; };      // rounded down: past the cap nothing is known
const CAPT = 'Too steep for the data, so loss is held at the most measured nearby (97 t per hectare a year).', capped = () => { const u = U, i = Math.round((u.ctx.eye.x + u.ctx.half) / u.g.d), j = Math.round((u.ctx.eye.y + u.ctx.half) / u.g.d), r = need(u.cover).run; return Math.min(r[0].E[j * u.g.n + i], r[1].E[j * u.g.n + i]) > MOST * .97; };
const dry = () => { const u = U; return !u.water && !u.gully && (u.ctx.R == null || !at0(u.g.K)); };      // rain wash is not known here, so no total can be given
const at0 = a => { const u = U, n = u.g.n; return a[clamp(Math.round((u.ctx.eye.y + u.ctx.half) / u.g.d), 1, n - 2) * n + clamp(Math.round((u.ctx.eye.x + u.ctx.half) / u.g.d), 1, n - 2)]; };
const SPAN = () => U.flood ? FLOODYEARS : END;
// Soil layers run through three acts for loess: dust piles up, layers form, then the years ahead.
const startNow = () => U.loess ? .62 : 0;
const DUST0 = 30000, DUST1 = 12000;
function when() { const p = U.p, s = U.tab === 'soil' ? startNow() : 0; if (p < s) { const a = p / s; return a < .5 ? -(DUST0 + (DUST1 - DUST0) * a * 2) : -DUST1 * (1 - (a - .5) * 2); } return (p - s) / (1 - s) * SPAN(); }

// ---------- words under the picture ----------
function text() {
  const u = U; if (!u || u.about) return; const q = u.q, t = when(), sim = need(u.cover); let a = '', b = ''; q('input').value = Math.round(u.p * 1000);
  if (u.tab === 'sum') { const m = budget(u.el1); [a, b] = netWords(m); if (u.el1 === 'Soil' && sim.ready && !u.water && !dry() && capped()) { const n = m.net; if (n && n[1] < 0) a = `Loses over ${Math.floor(-n[1] / 5) * 5} t a year, at the cap`; b = CAPT; } }
  else if (t < 0) { const H = u.ctx.loess; const ago = Math.round(-t / 100) * 100; if (-t > DUST1) { a = `${years(ago)} years ago: ice-age dust piles up`; b = H ? `It reached about ${f2(H)} m here (modelled, error about 3 m).` : u.ctx.shelby ? 'It reached 1 to 18 m in Shelby County drill holes.' : 'How thick it got here is not mapped in the app.'; }
    else { const age = DUST1 + t; a = `${years(ago)} years ago: ${age < 2000 ? 'rain washes lime down' : age < 6000 || !u.pan ? (u.bt ? 'clay moves down' : 'the subsoil slowly forms') : 'a brittle layer (fragipan) forms'}`; b = `Lime is gone to about ${f2(age * .41 / 1000)} to ${f2(age * .78 / 1000)} m (calculated).`; } }
  else if (u.water) { a = 'You are on water'; b = 'Move to dry ground to see the soil change.'; }
  else if (dry()) { a = 'No total for this spot'; b = u.ctx.R == null ? 'There is no rain factor here, so rain wash is not known.' : 'The survey gives no soil factor here, so rain wash is not known.'; }
  else if (!sim.ready) { a = 'Working out the years ahead'; b = `${Math.round(sim.done * 100)}% done`; }
  else { const T = Math.round(t), y = here(sim, t); a = T ? capped() && y[1] < -.1 ? `In ${years(T)} years: loses over ${atCap(-y[1])}, at the cap` : `In ${years(T)} years: ${change(y)}` : 'Today';
    if (u.tab === 'land') { const s = u.scale || {}, cs = IFS[u.cover][u.cs]; b = !u.gully && !at0(u.g.K) ? 'The survey gives no soil factor here, so rain wash is left out.' : u.ctx.far ? 'These rates were measured near Memphis. They may not fit here.' : u.ctx.R == null ? 'No rain factor for this place, so rain wash is left out.' : cs.w ? cs.w(at0(u.g.K)) : u.gully ? 'Rain wash only. The gully itself can remove far more.' : u.mud ? 'Floods add mud here too, but nobody has measured how much.' : `A model estimate. Hills are drawn ${f2(s.h || 1)}× taller, change ${f2(s.c || 1)}×.`; }
    else b = u.ctx.borrow ? `No layers are mapped here. These are from ${u.ctx.borrow}.` : reach(sim); }
  if (sim.ready && t > 0 && !u.water && !dry() && u.tab !== 'soil' && capped()) b = CAPT;
  if (u.wa !== a) { u.wa = a; q('.s b').textContent = a; } if (u.wb !== b) { u.wb = b; q('.s span').textContent = b; }
}
function reach(sim) {                           // when erosion gets down to the next important layer
  const L = U.layers.find(l => l.key && l.top > 0); if (U.flood) return 'Flood mud buries the old surface. Rates were measured over decades, so this stops at 100 years.'; if (!L) return U.layers.length ? 'The survey names no special layer to reach here.' : 'The survey lists no layers for this ground.';
  const hit = hi => { for (let t = 10; t <= END; t += 10) { if (-dzAt(sim, hi, U.ctx.eye.x, U.ctx.eye.y, t) * 100 >= L.top) return t; } return 0; }, f = hit(1), s = hit(0), nm = L.plain.toLowerCase(); return f ? `Erosion reaches the ${nm} ${!s ? `in ${f} years at the fastest, or not within 500` : s === f ? `in ${f} years` : `in ${f} to ${s} years`}.` : `Erosion does not reach the ${nm} within 500 years.`;
}
function named(ctx) {                           // student words for the survey's layers, same words as the slice
  if (ctx.shared) return ctx.shared.map((l, i) => { const pan = /^Fragipan/.test(l.plain), bt = i > 0 && !pan && /clay-rich/i.test(l.plain); return { ...l, clay: l.v.clay, pan, bt, key: pan || bt, plain: pan ? 'Fragipan' : l.plain }; });
  const L = (ctx.layers || []).filter(l => l.top != null).map(l => ({ ...l })), s = (ctx.series || ''), c0 = L.length && L[0].clay != null ? L[0].clay : null;
  L.forEach((l, i) => { const x = l.name || '', coded = /^H\d/.test(x), panAt = { Loring: 71, Grenada: 61 }[s];
    l.pan = /x/.test(x) || coded && panAt && Math.abs(l.top - panAt) <= 6; const bt = /t/.test(x) && /B/.test(x) || coded && i && c0 != null && l.clay >= c0 + 3 && !L.slice(0, i).some(q => q.pan);
    l.plain = l.plain || (l.pan ? 'Brittle layer (fragipan)' : i === 0 ? 'Topsoil' : bt ? 'Clay-rich subsoil' : /^E|^Eg/.test(x) ? 'Pale layer' : /ss/.test(x) ? 'Shrink-swell clay' : /^\d?C/.test(x) ? 'Parent material' : /g/.test(x) ? 'Gray wet subsoil' : /^B/.test(x) ? 'Subsoil' : 'Deeper layer');
    l.key = l.pan || bt; l.bt = bt && !l.pan; l.color = l.color || (i === 0 ? '#7a5a40' : l.pan ? '#c08f5c' : l.bt ? '#a9673a' : /^E/.test(x) ? '#d8c7a4' : /g/.test(x) ? '#a9aaa0' : /^B/.test(x) ? '#b37a4a' : '#cda56b'); });
  return L;
}

// ---------- drawing ----------
function paint(dt) {
  const u = U, c = u.q('canvas'); if (!u.box) { const r = c.parentNode.getBoundingClientRect(), k = Math.min(2, root.devicePixelRatio || 1); c.width = Math.round(r.width * k); c.height = Math.round(r.height * k); u.box = { w: r.width, h: r.height, k }; }
  const g = c.getContext('2d'), { w, h, k } = u.box; g.setTransform(k, 0, 0, k, 0, 0); g.clearRect(0, 0, w, h); if (w < 40 || h < 40) return; g.textBaseline = 'alphabetic'; g.textAlign = 'left';
  if (u.tab === 'land') land(g, w, h, dt); else if (u.tab === 'soil') soil(g, w, h, dt); else sums(g, w, h, dt);
}
const say = (g, s, x, y, o) => { o = o || {}; g.font = `${o.b ? 600 : 400} ${o.s || 13}px -apple-system,"Segoe UI",Roboto,Helvetica,Arial,sans-serif`; g.textAlign = o.a || 'left'; if (o.halo) { g.lineWidth = 3.5; g.lineJoin = 'round'; g.strokeStyle = 'rgba(18,18,18,.9)'; g.strokeText(s, x, y); } g.fillStyle = o.c || INK; g.fillText(s, x, y); };
const NB = 40;                                  // squares along one side of the block
function height(x, y) { const c = U.ctx, X = clamp((x + c.half) / c.step, 0, c.N - 1.001), Y = clamp((y + c.half) / c.step, 0, c.N - 1.001), i = Math.floor(X), j = Math.floor(Y), a = X - i, b = Y - j, z = c.z, n = c.N; return (z[j * n + i] * (1 - a) + z[j * n + i + 1] * a) * (1 - b) + (z[(j + 1) * n + i] * (1 - a) + z[(j + 1) * n + i + 1] * a) * b; }
function base() {
  const u = U, n = NB + 1, b = u.base = { z: new Float32Array(n * n), x: [], y: [], lim: 1200 - BL }, L = u.ctx.half - BL; b.cx = clamp(u.ctx.eye.x, -L, L); b.cy = clamp(u.ctx.eye.y, -L, L); let lo = 1e9, hi = -1e9;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const v = height(b.cx - BL + i / NB * 2 * BL, b.cy - BL + j / NB * 2 * BL); b.z[j * n + i] = v; lo = Math.min(lo, v); hi = Math.max(hi, v); } b.lo = lo; b.hi = hi; return b;
}
function land(g, w, h, dt) {
  const u = U, b = u.base || base(), n = NB + 1, sim = need(u.cover), t = when(), go = sim.ready;
  // The middle of the slow and the fast case is drawn, so every choice can be compared. Its height is stretched until it can be seen, but never past a quarter of the drawn hills.
  if (!u.scale && go) { const a = []; for (let j = 0; j < n; j += 2) for (let i = 0; i < n; i += 2) a.push(Math.abs(midAt(sim, b.cx - BL + i / NB * 2 * BL, b.cy - BL + j / NB * 2 * BL, SPAN()))); a.sort((p, q) => p - q); const top = Math.max(.002, a[Math.floor(a.length * .95)]), hx = clamp(56 / Math.max(1, b.hi - b.lo), 1, 8), most = clamp((b.hi - b.lo) * hx / 4, 5, 14); u.scale = { h: +f2(hx), c: Math.max(hx, +(most / top).toPrecision(2)), top }; text(); }
  const hx = u.scale ? u.scale.h : clamp(56 / Math.max(1, b.hi - b.lo), 1, 8), cx = u.scale ? u.scale.c : 0, ca = Math.cos(u.az), sa = Math.sin(u.az), si = Math.sin(u.tilt), co = Math.cos(u.tilt), S = Math.min(w / (2 * BL * 1.46), (h - 70) / (2 * BL * 1.42 * si + 130 * co)), ox = w / 2, oy = h / 2 + 24, mid = (b.lo + b.hi) / 2, P = (X, Y, z) => { const a = X * ca - Y * sa, d = X * sa + Y * ca; return [ox + a * S, oy - d * S * si - z * S * co]; };
  const D = u.D || (u.D = new Float32Array(n * n)), Zs = u.Z || (u.Z = new Float32Array(n * n)), px = u.px || (u.px = new Float32Array(n * n * 2)), at = i => -BL + i / NB * 2 * BL, lim = u.scale ? u.scale.top * 1.5 : 1;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const k = j * n + i, v = go ? midAt(sim, b.cx + at(i), b.cy + at(j), t) : 0; D[k] = v; Zs[k] = (b.z[k] - mid) * hx + clamp(v, -lim, lim) * cx; const q = P(at(i), at(j), Zs[k]); px[2 * k] = q[0]; px[2 * k + 1] = q[1]; }
  const floor = (b.lo - mid) * hx - 48, depth = (i, j) => at(i) * sa + at(j) * ca;
  // the block's near sides, with the old surface as a dashed line
  const side = (get, X, Y) => { g.beginPath(); for (let i = 0; i <= NB; i++) { const k = get(i); i ? g.lineTo(px[2 * k], px[2 * k + 1]) : g.moveTo(px[2 * k], px[2 * k + 1]); } const e = P(X[1], Y[1], floor), s = P(X[0], Y[0], floor); g.lineTo(e[0], e[1]); g.lineTo(s[0], s[1]); g.closePath(); g.fill(); g.stroke(); };
  const near = [[0, -1, i => i, [-BL, BL], [-BL, -BL]], [0, 1, i => NB * n + i, [-BL, BL], [BL, BL]], [-1, 0, i => i * n, [-BL, -BL], [-BL, BL]], [1, 0, i => i * n + NB, [BL, BL], [-BL, BL]]].filter(s => s[0] * sa + s[1] * ca < -1e-6);
  const i0 = sa > 0 ? NB - 1 : 0, di = sa > 0 ? -1 : 1, j0 = ca > 0 ? NB - 1 : 0, dj = ca > 0 ? -1 : 1, row = (j, i) => {
    const k = j * n + i, a = 2 * k, c = 2 * (k + 1), d = 2 * (k + n + 1), e = 2 * (k + n), v = (D[k] + D[k + 1] + D[k + n] + D[k + n + 1]) / 4, m = Math.abs(v) < .0005 ? 0 : clamp(Math.pow(Math.abs(v), .3), 0, 1), T = v < 0 ? LOSS : GAIN, sh = clamp(1 + (Zs[k + 1] - Zs[k] - (Zs[k + n] - Zs[k])) * .045, .55, 1.35);
    g.fillStyle = `rgb(${[126, 128, 112].map((q, z) => Math.round(clamp((q + (T[z] - q) * m) * sh, 0, 255))).join()})`; g.strokeStyle = g.fillStyle; g.lineWidth = .7; g.beginPath(); g.moveTo(px[a], px[a + 1]); g.lineTo(px[c], px[c + 1]); g.lineTo(px[d], px[d + 1]); g.lineTo(px[e], px[e + 1]); g.closePath(); g.fill(); g.stroke(); };
  if (Math.abs(ca) > Math.abs(sa)) for (let j = j0; j >= 0 && j < NB; j += dj) for (let i = i0; i >= 0 && i < NB; i += di) row(j, i); else for (let i = i0; i >= 0 && i < NB; i += di) for (let j = j0; j >= 0 && j < NB; j += dj) row(j, i);
  near.forEach((s, q) => { g.fillStyle = q ? '#6d5c48' : '#7d6a52'; g.strokeStyle = '#2b241c'; g.lineWidth = 1; side(s[2], s[3], s[4]); });
  if (t > 0) near.forEach(s => { g.beginPath(); g.setLineDash([4, 4]); g.strokeStyle = '#fff'; g.lineWidth = 1.4; for (let i = 0; i <= NB; i++) { const k = s[2](i), q = P(at(k % n), at((k - k % n) / n), (b.z[k] - mid) * hx); i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]); } g.stroke(); g.setLineDash([]); });
  // moving grains
  const zat = (X, Y) => { const i = clamp(Math.round((X + BL) / 2 / BL * NB), 0, NB), j = clamp(Math.round((Y + BL) / 2 / BL * NB), 0, NB); return Zs[j * n + i]; }, rnd = Math.random, many = v => clamp(Math.round(24 * Math.sqrt(v)), 0, 90), want = u.want && u.want.s === sim ? u.want : u.want = { s: sim, d: many((DUST[0] + DUST[1]) / 2), w: go ? many(washed(sim, b)) : 0, r: many((ROCK[0] + ROCK[1]) / 2) };
  if (go && !u.water) { for (const k of 'dwr') { const have = u.dots.filter(q => q.k === k).length; if (have < want[k] && rnd() < .5) { const X = (rnd() * 2 - 1) * BL, Y = (rnd() * 2 - 1) * BL; if (k === 'r') { const s = near[Math.floor(rnd() * near.length)], f = rnd(); u.dots.push({ k, x: s[3][0] + (s[3][1] - s[3][0]) * f, y: s[4][0] + (s[4][1] - s[4][0]) * f, a: 0, up: 0 }); } else u.dots.push({ k, x: X, y: Y, a: 0, up: k === 'd' ? 60 + rnd() * 70 : 0 }); } }
    u.dots = u.dots.filter(q => { q.a += dt / 1000; let z; if (q.k === 'd') { q.up -= dt * .035; q.x += dt * .008; if (q.up <= 0 || q.x > BL) return false; z = zat(q.x, q.y) + q.up; g.fillStyle = '#ffe9a8'; } else if (q.k === 'r') { q.up -= dt * .014; z = zat(q.x, q.y) + q.up; if (z < floor + 3) return false; g.fillStyle = '#7fd4ff'; } else { const e = 9, gx = zat(q.x + e, q.y) - zat(q.x - e, q.y), gy = zat(q.x, q.y + e) - zat(q.x, q.y - e), m = Math.hypot(gx, gy); if (m < .05 || q.a > 5) return false; q.x -= gx / m * dt * .03; q.y -= gy / m * dt * .03; if (Math.abs(q.x) > BL || Math.abs(q.y) > BL) return false; z = zat(q.x, q.y) + 1.5; g.fillStyle = '#ffb469'; } const s = P(q.x, q.y, z); g.beginPath(); g.arc(s[0], s[1], q.k === 'w' ? 2 : 1.7, 0, 7); g.fill(); return true; }); }
  const ex = u.ctx.eye.x - b.cx, ey = u.ctx.eye.y - b.cy, m = P(ex, ey, zat(ex, ey)); g.strokeStyle = '#fff'; g.lineWidth = 2; g.beginPath(); g.moveTo(m[0], m[1]); g.lineTo(m[0], m[1] - 34); g.stroke(); g.fillStyle = '#fff'; g.beginPath(); g.arc(m[0], m[1], 4, 0, 7); g.fill(); say(g, go && t > 0 ? dry() ? 'You: not known' : `You: ${change(here(sim, t))}` : 'You', clamp(m[0], 104, w - 104), m[1] - 40, { a: 'center', b: 1, halo: 1 });
  // key
  const key = [['#f0963c', 'Lost'], ['#50a5eb', 'Gained'], ['#ffe9a8', 'Dust'], ['#ffb469', 'Washed'], ['#7fd4ff', 'Dissolved']], kw = Math.min(82, (w - 20) / 5), kx = (w - kw * 5) / 2; key.forEach((q, i) => { g.fillStyle = q[0]; g.beginPath(); if (i < 2) g.rect(kx + i * kw, 9, 10, 10); else g.arc(kx + i * kw + 5, 14, 3, 0, 7); g.fill(); say(g, q[1], kx + i * kw + 14, 18, { s: 12, c: '#d6d6d6' }); });
  if (t > 0) say(g, 'Dashed line: today’s surface. Block 320 m wide.', w / 2, 36, { s: 12, c: MUT, a: 'center' });
}
// tonnes per hectare a year washed off, averaged over the block and both cases: sets how many dots move
function washed(sim, b) { const u = U, g = u.g; let s = 0, m = 0; for (let y = -BL; y <= BL; y += g.d) for (let x = -BL; x <= BL; x += g.d) { const k = Math.round((b.cy + y + u.ctx.half) / g.d) * g.n + Math.round((b.cx + x + u.ctx.half) / g.d); s += (sim.run[0].E[k] + sim.run[1].E[k]) / 2; m++; } return s / m; }
function soil(g, w, h, dt) {
  const u = U, t = when(), L = u.layers, sim = need(u.cover), x = 54, cw = Math.min(130, w * .32), top = 34, H = h - top - 14;
  if (!L.length) { say(g, u.water ? 'You are on water.' : 'No soil layers are mapped within 500 m.', w / 2, h / 2, { a: 'center', c: MUT }); return; }
  const end = Math.min(200, L[L.length - 1].bottom || 200), lab = [], X2 = x + cw;
  const hs = (i, m) => { const v = Math.sin(i * 127.1 + m * 311.7) * 43758.5453; return v - Math.floor(v); }, speck = (y0, y1) => { g.fillStyle = 'rgba(255,255,255,.75)'; for (let i = 0; i < 90; i++) { const y = y0 + hs(i, 1) * (y1 - y0); g.fillRect(x + 3 + hs(i, 2) * (cw - 6), y, 1.8, 1.8); } };
  const rain = (y, col, k) => { g.fillStyle = col; for (let i = 0; i < k; i++) { const q = ((u.now || 0) / 1800 + hs(i, 3)) % 1; g.beginPath(); g.arc(x + 4 + hs(i, 4) * (cw - 8), 4 + q * (y - 4), 1.6, 0, 7); g.fill(); } };
  const ruler = (s0, k, max, unit) => { g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 1; const st = [.1, .2, .5, 1, 2, 5, 10, 20, 50].find(v => v * k > 34) || 50; for (let v = 0; v <= max + 1e-6; v += st) { const y = s0 + v * k; if (y > h - 4) break; g.beginPath(); g.moveTo(x - 6, y); g.lineTo(x, y); g.stroke(); say(g, unit === 'cm' ? String(Math.round(v)) : String(+v.toFixed(1)), x - 9, y + 4, { s: 12, c: MUT, a: 'right' }); } say(g, unit, x - 9, 16, { s: 12, c: MUT, a: 'right' }); };
  if (t < 0) {
    const full = u.ctx.loess || 8, grow = clamp((DUST0 + t) / (DUST0 - DUST1), 0, 1), age = Math.max(0, DUST1 + t), zoom = -t > DUST1 ? 1 : 1, k = H / full * zoom, th = Math.max(.02, full * grow), y0 = top + H - th * k;
    g.fillStyle = '#e3c878'; g.fillRect(x, y0, cw, th * k); const lf = Math.min(th, age * .41 / 1000); speck(y0 + lf * k + 2, top + H - 2);
    const a = q => clamp(q, 0, 1), show = [[a(age / 20) * (age > 0), L[0]], ...L.slice(1).map(l => [l.pan ? a((age - 6000) / 3000) : l.bt ? a((age - 2000) / 2000) : /Parent|sediment|Lower/.test(l.plain) ? 0 : a(age / 500 - .4), l])];
    show.forEach(([q, l]) => { const b = Math.min(l.bottom, end, th * 100); if (!q || l.top >= b) return; g.globalAlpha = q; g.fillStyle = l.color; g.fillRect(x, y0 + l.top / 100 * k, cw, Math.max(1.5, (b - l.top) / 100 * k)); g.globalAlpha = 1; });
    g.strokeStyle = '#000'; g.strokeRect(x, y0, cw, th * k); if (-t > DUST1) rain(y0, '#ffe9a8', 26); else rain(y0, '#7fd4ff', 12);
    ruler(y0, k, th, 'm'); if (age > 300) lab.push([y0 + Math.min(60, end / 200 * k), 'Soil layers', 'They fill only the top 2 m']); if (lf < th - .1) lab.push([y0 + (age ? (lf + th) / 2 : th / 2) * k, age ? 'Lime still here' : 'Fresh dust, full of lime', '']); else if (age) lab.push([y0 + th * k * .7, 'Lime all gone', '']);
    if (age > 0 && lf > .4) { g.setLineDash([5, 4]); g.strokeStyle = '#fff'; g.beginPath(); g.moveTo(x, y0 + lf * k); g.lineTo(X2 + 8, y0 + lf * k); g.stroke(); g.setLineDash([]); }
  } else {
    const d = sim.ready ? here(sim, t) : [0, 0], dl = sim.ready ? here(sim, SPAN()) : [0, 0], fast = d[0] * 100, slow = d[1] * 100, up = Math.max(0, dl[1] * 100), pick = Math.abs(dl[1]) > Math.abs(dl[0]) ? slow : fast, max = Math.max(end, 100), k = H / (max + up), y0 = top + up * k;
    const col = root.GroundCut && u.ctx.shared, cut = L.map(l => ({ ...l, top: Math.max(l.top, -Math.min(0, pick)), bottom: Math.min(l.bottom, max) })).filter(l => l.bottom > l.top); if (pick > 0) cut.unshift({ top: -pick, bottom: 0, fill: '#50a5eb', v: {} });
    if (col) { const s = y0 - Math.max(0, pick) * k - 1; g.save(); g.beginPath(); g.rect(x - 6, s, cw + 12, top + H - s); g.clip(); root.GroundCut.drawColumn(g, cut, { x, y: top, w: cw, h: H, top: -up, bottom: max, by: 'layers' }); g.restore(); }
    L.forEach(l => { const a = Math.max(l.top, -Math.min(0, pick)), b = Math.min(l.bottom, max); if (b <= a) return; if (!col) { g.fillStyle = l.color; g.fillRect(x, y0 + a * k, cw, (b - a) * k); g.strokeStyle = 'rgba(0,0,0,.55)'; g.strokeRect(x, y0 + a * k, cw, (b - a) * k); } lab.push([y0 + (a + b) / 2 * k, l.plain, [l.name, l.clay != null ? `${Math.round(l.clay)}% clay` : ''].filter(Boolean).join(', ')]); });
    if (pick > 0) { if (!col) { g.fillStyle = '#50a5eb'; g.fillRect(x, y0 - pick * k, cw, pick * k); } if (pick * k > 5) lab.push([y0 - pick * k / 2, U.flood ? 'New flood mud' : 'New soil on top', '']); }
    if (pick < 0) { g.strokeStyle = '#f0963c'; g.lineWidth = 1.5; g.setLineDash([3, 4]); g.strokeRect(x, y0, cw, -pick * k); g.setLineDash([]); if (-pick * k > 16) lab.push([y0 - pick * k / 2, 'Gone', 'Fast case']); }
    const other = pick === fast ? slow : fast; if (sim.ready && t > 0 && Math.abs(other - pick) * k > 6) { const y = y0 - other * k; g.strokeStyle = '#fff'; g.lineWidth = 1.5; g.setLineDash([6, 4]); g.beginPath(); g.moveTo(x - 2, y); g.lineTo(X2 + 4, y); g.stroke(); g.setLineDash([]); say(g, 'Slow case', X2 - 4, y - 4, { s: 12, a: 'right', halo: 1 }); }
    ruler(y0, k, max, 'cm'); rain(y0 - Math.max(0, pick) * k, '#ffe9a8', 5);
  }
  lab.sort((a, b) => a[0] - b[0]); const G = 34; lab.forEach((l, i) => { l.y = Math.max(l[0], i ? lab[i - 1].y + G : 22); }); for (let i = lab.length - 1, lim = h - 22; i >= 0; i--) { lab[i].y = Math.min(lab[i].y, lim); lim = lab[i].y - G; }
  lab.forEach(l => { g.strokeStyle = 'rgba(255,255,255,.4)'; g.lineWidth = 1; g.beginPath(); g.moveTo(X2 + 2, l[0]); g.lineTo(X2 + 14, l.y); g.stroke(); say(g, l[1], X2 + 18, l.y + (l[2] ? -1 : 4), { b: 1, s: 14 }); if (l[2]) say(g, l[2], X2 + 18, l.y + 14, { s: 12, c: MUT }); });
}
// ---------- yearly balance ----------
function budget(k) {
  const u = U, sim = need(u.cover), c = u.ctx, cov = u.cover, ins = [], outs = [], i = clamp(Math.round((c.eye.x + c.half) / u.g.d), 1, u.g.n - 2), j = clamp(Math.round((c.eye.y + c.half) / u.g.d), 1, u.g.n - 2), at = j * u.g.n + i, r = sim.run, rg = f => sim.ready ? [f(r[0]), f(r[1])].sort((a, b) => a - b) : null, wash = rg(q => Math.max(0, q.E[at] - q.S[at])), sets = rg(q => Math.max(0, q.S[at] - q.E[at])), rho = u.g.rho[at], add = (l, n, v) => v && l.push({ n, lo: v[0], hi: v[1], k: v[2], s: v[3] }), q = (l, n) => l.push({ n, k: '?' });
  if (u.water) return { unit: '', ins, outs, water: 1 };
  if (k === 'Soil') {
    add(ins, 'Dust', [...DUST, 'm', 'dust']); if (sets && sets[1] > .01) add(ins, 'Settles from uphill', [...sets, 'c', 'watem']); if (u.flood) add(ins, 'Flood mud', [FLOOD[0] * rho * 10, FLOOD[1] * rho * 10, 'm', 'flood']); if (u.mud) q(ins, 'Flood mud');
    const cr = rg(q => q.creep[at] * rho * 1e4); if (cr && cr[0] > .01) add(ins, 'Creep from above', [...cr, 'c', 'creep']);
    if (c.R == null || !u.g.K[at]) q(outs, 'Washed off'); else if (wash) add(outs, 'Washed off by rain', [...wash, 'c', 'rusle']); if (cr && cr[1] < -.01) add(outs, 'Creep downhill', [-cr[1], -cr[0], 'c', 'creep']); add(outs, 'Dissolved', [...ROCK, 'm', 'river']);
    const net = hi => r[hi].S[at] - r[hi].E[at] + r[hi].creep[at] * rho * 1e4 + DUST[1 - hi] - ROCK[hi] + (u.flood ? FLOOD[1 - hi] * rho * 10 : 0); return { unit: 't', ins, outs, wait: !sim.ready, rho, net: sim.ready ? [net(0), net(1)].sort((a, b) => a - b) : null };
  }
  add(ins, 'Rain', RAIN[k]); if (DMIX[k]) add(ins, 'Dust', [DUST[0] * 1000 * DMIX[k], DUST[1] * 1000 * DMIX[k], 'c', 'dustmix']);
  if (k === 'N') cov === 3 ? add(ins, 'Soybean, from air', [91, 169, 'm', 'fix']) : q(ins, 'Plants, from air'); if (cov === 3 && k !== 'N') q(ins, k === 'Ca' || k === 'Mg' ? 'Lime' : 'Fertilizer'); if (k === 'K' || k === 'Ca' || k === 'Mg' || k === 'P') q(ins, 'Dissolving minerals');
  const lab = (c.el || []).find(r => r[0] === ELAB[k]); let W = u.cs ? null : (WASH[k] || {})[cov]; if (!W && k === 'P' && wash) W = [wash[0] * .41, wash[1] * .48, 'c', 'odell']; if (!W && lab && wash) W = [wash[0] * lab[1], wash[1] * lab[2], 'c', 'lab']; W ? add(outs, 'Washed off', W) : sim.ready || !lab ? q(outs, 'Washed off') : 0;
  const le = u.cs ? null : (LEACH[k] || {})[cov]; le ? add(outs, 'Leached', le) : RIVER[k] ? add(outs, 'Dissolved, to rivers', RIVER[k]) : q(outs, 'Leached'); if (cov === 3) HARVEST[k] ? add(outs, 'Harvest', [HARVEST[k], HARVEST[k], 'c', 'harvest']) : q(outs, 'Harvest'); if (cov === 2) q(outs, 'Hay and grazing'); if (k === 'N') q(outs, 'Lost as gas');
  return { unit: 'kg', ins, outs, wait: !sim.ready && (!!lab || k === 'P') && !!(u.cs || !(WASH[k] || {})[cov]) };
}
function netWords(m) {
  if (m.water) return ['You are on water', 'Move to dry ground to see its balance.']; if (m.wait) return ['Working out the balance', '']; if (m.unit === 't' && dry()) return ['No total: rain wash is not known here', 'Per hectare. The arrows show only the parts that are known.']; const s = (l, k) => l.reduce((a, r) => a + (r[k] || 0), 0), a = m.net ? m.net[0] : s(m.ins, 'lo') - s(m.outs, 'hi'), b = m.net ? m.net[1] : s(m.ins, 'hi') - s(m.outs, 'lo'), miss = m.ins.concat(m.outs).some(r => r.k === '?'), U1 = m.unit === 't' ? 't' : 'kg', K = miss ? 'Known parts: ' : '', L = miss ? 'loses' : 'Loses', G = miss ? 'gains' : 'Gains', w = K + (b <= 0 ? `${L} ${span(-b, -a)} ${U1} a year` : a >= 0 ? `${G} ${span(a, b)} ${U1} a year` : `${f2(-a)} ${U1} lost to ${f2(b)} ${U1} gained`);
  let t = miss ? 'Per hectare. “?” means not measured here.' : a < 0 && b > 0 ? 'Per hectare a year. It could go either way.' : 'Per hectare.'; if (m.unit === 't' && b < 0 && !miss) { const T = m.rho * 2000, q = v => { const y = T / v; return y > 1e4 ? 'over 10,000' : years(+y.toPrecision(2)); }; t = `Per hectare. At this pace the top 20 cm is gone in ${q(-a) === q(-b) ? q(-a) : `${q(-a)} to ${q(-b)}`} years.`; } if (U.ctx.far) t = 'Per hectare. Rates were measured near Memphis and may not fit here.'; return [w, t];
}
function sums(g, w, h, dt) {
  const u = U, m = budget(u.el1); if (m.water || m.wait) return; const bw = Math.min(110, w * .24), x0 = w / 2 - bw / 2, x1 = w / 2 + bw / 2, top = 34, B = h - 26, all = m.ins.concat(m.outs), mx = Math.max(...all.map(r => r.hi || 0), 1e-9);
  say(g, 'Comes in', x0 / 2, 20, { a: 'center', b: 1, s: 14, c: '#8cc8f0' }); say(g, 'Goes out', (x1 + w) / 2, 20, { a: 'center', b: 1, s: 14, c: '#f5b06a' });
  g.fillStyle = '#6d5c48'; g.fillRect(x0, top, bw, B - top); g.fillStyle = '#7a5a40'; g.fillRect(x0, top, bw, 16); say(g, u.el1 === 'Soil' ? 'Soil' : EL[u.el1], w / 2, (top + B) / 2, { a: 'center', b: 1, s: u.el1 === 'Soil' ? 17 : 14 }); say(g, '1 hectare', w / 2, (top + B) / 2 + 18, { a: 'center', s: 12, c: '#e2d8c8' });
  const side = (L, a, b, col, S) => { const st = (B - top) / Math.max(1, L.length); L.forEach((r, i) => { const y = top + st * (i + .5) + 9, full = Math.min(st * .42, 40), half = v => Math.max(.8, v / mx * full / 2), cx = (a + b) / 2, known = r.k !== '?';
      say(g, r.n, cx, y - (known ? half(r.hi) : 2) - 20, { a: 'center', b: 1, s: 12.5 }); say(g, known ? `${span(r.lo, r.hi)} ${m.unit}` : '?', cx, y - (known ? half(r.hi) : 2) - 6, { a: 'center', s: 12.5, c: known ? '#d6d6d6' : '#fff', b: !known });
      const X0 = a + 8, X1 = b - 12, arrow = (hw, al) => { const hd = Math.max(5, hw + 3); g.globalAlpha = al; g.fillStyle = col; g.beginPath(); g.moveTo(X0, y - hw); g.lineTo(X1, y - hw); g.lineTo(X1, y - hd); g.lineTo(X1 + 9, y); g.lineTo(X1, y + hd); g.lineTo(X1, y + hw); g.lineTo(X0, y + hw); g.closePath(); g.fill(); g.globalAlpha = 1; };
      if (!known) { g.strokeStyle = '#8a8a8a'; g.lineWidth = 1.2; g.setLineDash([2, 5]); g.beginPath(); g.moveTo(X0, y); g.lineTo(X1 + 8, y); g.stroke(); g.setLineDash([]); return; }
      arrow(half(r.hi), .38); g.fillStyle = col; const lw = half(r.lo); g.fillRect(X0, y - lw, X1 - X0, 2 * lw); if (r.k === 'c') { g.setLineDash([4, 3]); g.strokeStyle = '#fff'; g.lineWidth = 1; const q = half(r.hi) + 1.5; g.strokeRect(X0, y - q, X1 - X0, 2 * q); g.setLineDash([]); }
      const N = 1 + Math.round(5 * Math.sqrt(r.hi / mx)); g.fillStyle = '#fff'; for (let q = 0; q < N; q++) { const f = ((u.now || 0) / 2600 + q / N) % 1; g.beginPath(); g.arc(X0 + f * (X1 - X0), y, 1.9, 0, 7); g.fill(); } }); };
  side(m.ins, 0, x0, '#50a5eb'); side(m.outs, x1, w, '#f0963c');
  say(g, 'Solid: measured. Dashed box: calculated. Pale: up to.', w / 2, h - 7, { a: 'center', s: 12, c: MUT });
}
// ---------- about ----------
function about(at) {
  const u = U, box = u.q('.a'), P = u.q('.p'), use = { land: ['dust', 'rusle', 'watem', 'creep', 'creepLocal', 'flood'], soil: ['peoria', 'lime', 'top', 'tax', 'pan', 'dust'], sum: ['dust', 'dustmix', 'rain', 'rusle', 'creep', 'creepLocal', 'dendy', 'duffy', 'mcdowell', 'odell', 'leach', 'river', 'lab', 'fix', 'harvest', 'flood'] }[u.tab];
  const more = IFS[u.cover].map(c => c.s).filter(Boolean); use.splice(u.tab === 'land' ? 2 : use.length, 0, ...more); if (u.tab === 'sum') use.push('worms');
  const lead = { land: ['This is a forecast by a model, not a prediction of what will happen. It keeps one land cover and today’s rain for the whole time.', 'The range pairs the slowest loss with the most dust, and the fastest loss with the least dust. Dissolved loss is taken off too, as if the ground settles by the same amount. Gullies, streams cutting their banks, plows dragging soil and new building are left out, so real change can be larger.', 'The number is for a 20 m square around you. More moving dots mean more soil moved. Color is the same for every choice, and full color is 1 m. The picture draws the middle of the range. Slopes change as soil moves, so the pace can speed up or slow down. On gullied land the survey gives no soil factor, so the nearest mapped loess soil is used.', 'The arrows under Forest, Pasture and Plowed change one condition at a time. Each one changes the rain wash. Trees or grass that are lost or gained are the three buttons above them.'],
    soil: ['The past is a general story for loess soils here. No Memphis soil has a dated sequence, so the layer times come from other places.', 'The years ahead use the land model at your spot. The orange outline is soil that is gone in the case drawn, and the dashed line is the other end of the range. As the top wears away, roots turn the layer below into new, poorer topsoil. The picture does not show that.', 'The layers, their names and their colors are the same as in the slice. They come from the USDA soil survey.'],
    sum: ['Each arrow is one way in or out in a year. For soil it is the average of the next 100 years. The solid part is the low end and the pale part is the high end.', 'Nobody has measured a full nutrient budget for a Memphis soil. These values come from nearby studies, mostly on loess in West Tennessee and north Mississippi. A “?” means no measurement was found, or it depends on the farmer.', 'When a condition is changed, nitrogen and phosphorus washed off are calculated from the soil loss, and leaching is not known. Plowed means soybean here. The forest, pasture and plowed rates come from different fields and years.'] }[u.tab].map(t => `<p>${t}</p>`).concat(use.map(k => `<p>${esc(SRC[k][2])}${SRC[k][1] ? `<a href="${SRC[k][1]}" target="_blank" rel="noopener">${esc(SRC[k][0])}</a>` : `<br><small>${esc(SRC[k][0])}</small>`}</p>`));
  box.innerHTML = ''; const pages = [[]], hMax = box.clientHeight - 8; const m = document.createElement('div'); box.appendChild(m); lead.forEach(p => { m.insertAdjacentHTML('beforeend', p); if (m.offsetHeight > hMax && pages[pages.length - 1].length) { pages.push([]); m.innerHTML = p; } pages[pages.length - 1].push(p); });
  const show = i => { u.pg = i; m.innerHTML = pages[i].join(''); P.children[1].textContent = `${i + 1} of ${pages.length}`; P.children[0].disabled = !i; P.children[2].disabled = i === pages.length - 1; }; P.children[0].onclick = () => show(u.pg - 1); P.children[2].onclick = () => show(u.pg + 1); show(clamp(at, 0, pages.length - 1));
}
// ---------- plug-in for Terrafirmalog (MODULES.md) ----------
(root.soilMods = root.soilMods || {}).time = app => ({ open() {
  const S = app.S, eye = app.eye, m = app.muAt(eye.x, eye.y), own = (m && m.comps[0]) || {}, water = m && m.pmc === 'Water', has = c => (c.hz || []).some(h => h[1] != null);
  const near = ok => { for (let d = 10; d <= 500; d += 10) for (let a = 0; a < 360; a += 30) { const q = app.muAt(eye.x + d * Math.sin(a * Math.PI / 180), eye.y + d * Math.cos(a * Math.PI / 180)), k = q && q.comps[0]; if (k && ok(k, q)) return { c: k, m: q, d }; } return null; };
  const alt = has(own) || water ? null : near(has), c = alt ? alt.c : own, pmc = alt ? alt.m.pmc : m && m.pmc, first = k => (k.n || '').trim().split(/[ ,(]/)[0], ru = app.rusle(eye.x, eye.y, .43, 5), cov = app.coverAt(eye.x, eye.y), page = app.full('changes over time', () => close(true)), of = new Map(); let nk;
  const km = S.lat == null ? 0 : Math.hypot((S.lat - 35.12) * 111, (S.lon + 89.97) * 91), nearK = () => nk != null ? nk : nk = (near((k, q) => k.kw && /^Loess/.test(q.pmc || '')) || { c: {} }).c.kw || 0;
  const ctx = { host: page.el, z: S.z, N: app.N, step: app.STEP, half: app.HALF, eye: { x: eye.x, y: eye.y }, R: ru ? ru.R : null, cover: cov >= 1 && cov <= 3 ? cov : 1, soil: m && (m.short || m.name), series: first(c), shared: null, pmc: m && m.pmc, loess: app.loessAt(eye.x, eye.y),
    far: km > 160,                              // 160 km: the farthest study used here is at Lexington, Tennessee
    shelby: /^TN157/.test((m && m.area) || ''), borrow: alt ? `${first(c)} soil, ${alt.d} m away` : '',
    layers: (c.hz || []).map(h => ({ name: h[0], top: h[1], bottom: h[2] == null ? 200 : h[2], clay: h[4] })), el: ((app.EX && app.EX.el) || {})[first(own)], note: t => app.note(t), onclose: () => page.close(),
    ground: (x, y) => { const u = app.muAt(x, y); if (!u) return null; let v = of.get(u); if (!v) { const k = u.comps[0] || {}; of.set(u, v = { kw: k.kw || (/^Gullied/.test(u.pmc || '') ? nearK() : 0), db: k.db, wet: /(frequently|occasionally) flooded/i.test(u.name), water: u.pmc === 'Water', flood: u.pmc === 'Stream alluvium' && /(frequently|occasionally) flooded/i.test(u.name) }); } return v; } };
  // the slice tool's layer names, colors and column. The page opens at once with its own and takes these when they arrive.
  const share = () => { if (root.GroundCut && m && has(c)) ctx.shared = root.GroundCut.profile(c, pmc); }; share(); open(ctx);
  if (!root.GroundCut) { const e = document.createElement('script'); e.src = 'mods/ground.js'; e.onload = () => { share(); if (U && U.ctx === ctx && ctx.shared) { relayer(); sync(); } }; document.head.append(e); }
} });
root.SoilTime = { open, close, IFS, makeRun, grid, budget: k => budget(k), state: () => U, FRAMES, SRC, set: p => { U.p = p; U.play = false; button(); text(); } };
})(typeof self !== 'undefined' ? self : globalThis);
