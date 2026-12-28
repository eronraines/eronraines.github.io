/* Terrafirmalog function 19, "Sun energy at the ground" (tool id sunenergy). Monthly mean sunlight on the slope here, split into light and heat sent back,
   evaporation, warm air and warm soil, for forest, lawn and pavement. Forest and grass use shares measured at flux towers (mods/sunenergy.json, made by build/);
   the split for pavement is worked out from a surface heat balance. */
(self.soilMods = self.soilMods || {}).sunenergy = app => {
  'use strict';
  const MON = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'], KEY = [['back', 'Sent back', '#8f8f8f'], ['water', 'Evaporation', '#3987e5'], ['air', 'Warm air', '#d95926'], ['soil', 'Warm soil', '#9085e9']], NAME = { forest: 'Forest', lawn: 'Lawn', pave: 'Pavement' };
  let D = null, now = new Date().getMonth(), here = null, way, job = 0, timer = 0;

  // ---- sunlight on this slope / sunlight on level ground, no shade ----
  function tilt(T, gx, gy, m) {
    const n = Math.sqrt(1 + gx * gx + gy * gy), R = Math.PI / 180; let a = 0, b = 0;
    for (const [e, z, d, f] of T.sun[m]) { if (e <= 0) continue; const s = Math.sin(e * R), c = Math.cos(e * R); a += f * (1 + 1 / n) / 2; b += f + s * d; const t = (s - c * (Math.sin(z * R) * gx + Math.cos(z * R) * gy)) / n; if (t > 0) a += t * d; }
    return b ? a / b : 1;
  }
  const SB = 5.67e-8, W = .0864;      // W per m2 per K4; MJ per m2 a day in 1 W per m2
  // One surface in one month, MJ per m2 a day. e = 0 low, 1 middle, 2 high evaporation; al = share of sunlight reflected; u = wind, m per s
  function split(T, kind, m, r, e = 1, al, u = D.wind) {
    const sun = T.level[m] * r, G = kind === 'pave' ? .07 * (T.air[(m + 1) % 12] - T.air[(m + 11) % 12]) : D.g[kind][m], q = { sun, soil: Math.max(0, G), from: Math.max(0, -G) };
    if (kind === 'pave') {
      const a = al === undefined ? (D.alb.pave[0] + D.alb.pave[1]) / 2 : al, h = 5.8 + 3.95 * u, rad = 4 * .95 * SB * Math.pow(T.air[m] + 273.16, 3), dT = Math.max(0, (sun * (1 - a) - T.lw[m] - G) / W / (h + rad));
      q.water = 0; q.air = h * dT * W; q.back = sun + q.from - q.soil - q.air;
    } else {
      const left = Math.max(0, sun * (1 - D.alb[kind]) - T.lw[m] - G); q.water = left * T[kind][m][e]; q.air = left - q.water; q.back = sun + q.from - q.soil - q.air - q.water;
    }
    q.all = sun + q.from; return q;
  }
  const pct = (v, q) => Math.round(100 * v / q.all), to = (a, b) => a === b ? `${a}%` : `${a} to ${b}%`;
  function ranges(kind, m) {      // [evaporation low, high, warm air low, high], percent
    const { T, r } = here; if (kind === 'pave') { const q = []; for (const a of D.alb.pave) for (const u of [1, 3]) { const s = split(T, kind, m, r, 1, a, u); q.push(pct(s.air, s)); } return [0, 0, Math.min(...q), Math.max(...q)]; }
    const a = split(T, kind, m, r, 0), b = split(T, kind, m, r, 2); return [pct(a.water, a), pct(b.water, b), pct(b.air, b), pct(a.air, a)];
  }
  function place() {
    const S = app.S, p = app.aimed || app.eye, lat = S.lat + p.y / app.mPerLat, lon = S.lon + p.x / app.mPerLon(S.lat); let T = null, best = 1e9;
    for (const q of D.places) { const d = Math.hypot((q.lat - lat) * 111, (q.lon - lon) * 111 * Math.cos(lat * Math.PI / 180)); if (d < best) { best = d; T = q; } }
    if (best > 80) return { none: true }; const gx = (app.elev(p.x + 5, p.y) - app.elev(p.x - 5, p.y)) / 10, gy = (app.elev(p.x, p.y + 5) - app.elev(p.x, p.y - 5)) / 10, ok = isFinite(gx) && isFinite(gy);
    return { T, gx, gy, ok, slope: ok ? Math.round(100 * Math.hypot(gx, gy)) : null, face: ok && Math.hypot(gx, gy) >= .02 ? ['north', 'northeast', 'east', 'southeast', 'south', 'southwest', 'west', 'northwest'][Math.round((Math.atan2(-gx, -gy) * 180 / Math.PI + 360) / 45) % 8] : '' };
  }
  const set = m => { here.r = here.ok ? tilt(here.T, here.gx, here.gy, m) : 1; };
  function svg(m) {
    let s = ''; const y = v => 172 - v * 160 / here.top;
    ['forest', 'lawn', 'pave'].forEach((k, i) => {
      const q = split(here.T, k, m, here.r), x = 14 + i * 100; let base = 0;
      for (const [id, , c] of [KEY[3], KEY[2], KEY[1], KEY[0]]) { const v = q[id]; if (v <= 0) continue; const a = y(base + v), h = y(base) - a, p = pct(v, q); s += `<rect x="${x}" y="${a.toFixed(1)}" width="72" height="${Math.max(.5, h - 1.5).toFixed(1)}" rx="2" fill="${c}"/>`; if (h > 15) s += `<text x="${x + 36}" y="${(a + h / 2 + 3.6).toFixed(1)}" text-anchor="middle" font-size="12.5" font-weight="600" fill="#111">${p}%</text>`; base += v; }
      s += `<text x="${x + 36}" y="189" text-anchor="middle" font-size="13.5" font-weight="600" fill="#f5f5f5">${NAME[k]}</text>`;
    });
    return `<svg viewBox="0 0 300 194" role="img" aria-label="${MON[m]}: ${['forest', 'lawn', 'pave'].map(k => { const q = split(here.T, k, m, here.r); return `${NAME[k]}, ${KEY.map(z => `${z[1].toLowerCase()} ${pct(q[z[0]], q)}%`).join(', ')}`; }).join('. ')}" style="display:block;width:100%;max-height:230px">${s}</svg>`;
  }
  function inner(m) {
    set(m); const f = ranges('forest', m), l = ranges('lawn', m), p = ranges('pave', m), q = split(here.T, 'lawn', m, here.r), cell = (a, b, c) => `<div style="display:grid;grid-template-columns:86px 1fr 1fr 1fr;gap:4px;font-size:13px;line-height:1.35"><span style="color:#b9bdc3">${a}</span>${[b, c[0], c[1]].map(t => `<span style="text-align:center;white-space:nowrap">${t}</span>`).join('')}</div>`;
    return `<p style="margin:0;text-align:center"><b aria-live="polite" style="font-size:17px">${MON[m]}</b> <span class="note">Sunlight ${q.sun.toFixed(0)} MJ per m² a day</span></p>${svg(m)}${cell('Evaporation', to(f[0], f[1]), [to(l[0], l[1]), 'near 0'])}${cell('Warm air', to(f[2], f[3]), [to(l[2], l[3]), to(p[2], p[3])])}<p class="note" style="margin:4px 0 0">${q.from > .05 ? `The soil is cooling and gives ${q.from.toFixed(1)} MJ back.` : q.soil > .05 ? `Only ${q.soil.toFixed(1)} MJ a day stays to warm the soil.` : 'The soil gains and loses about the same heat.'}</p>`;
  }
  const key = `<p class="note" style="margin:0 0 2px;text-align:center">${KEY.map(k => `<span style="white-space:nowrap"><span style="color:${k[2]}">■</span> ${k[1]}</span>`).join(' &nbsp;')}</p>`;
  const box = () => document.getElementById('seB'), label = t => { const b = document.querySelector('#panel .bar [data-n="1"]'); if (b) b.textContent = t; }, draw = () => { const b = box(); if (b) b.innerHTML = inner(now); };
  const stop = () => { clearInterval(timer); timer = 0; label('Play the year'); }, step = k => { stop(); now = (now + k + 12) % 12; draw(); };
  function play() { if (timer) return stop(); let n = 0; label('Pause'); timer = setInterval(() => { if (!box()) { clearInterval(timer); timer = 0; return; } now = (now + 1) % 12; draw(); if (++n === 12) stop(); }, 1100); }
  function info() {
    const T = here.T;
    return `<p><b>What it shows.</b> The sun’s energy for an average day of the month, on the slope ${app.aimed ? 'under the circle' : 'where you stand'}, without shade. Taller bars mean more sunlight.</p>
<p><b>Sent back:</b> light that is reflected, and heat that the ground and trees radiate to the sky. <b>Evaporation:</b> energy that turns water into vapor, from soil and plants. Forest means crowns and soil together.</p>
<p><b>Lawn</b> uses the split measured over a grazed pasture at Goodwin Creek, Mississippi, about 100 km from Memphis, 2002 to 2006. No mown lawn was measured near Memphis.</p>
<p><b>Forest</b> uses the same water use as the plants tool: hardwoods measured at Duke Forest, North Carolina, 2001 to 2004, and flux-tower equations for each month. April to September gave 480 to 510 mm there. No forest was measured at Memphis.</p>
<p><b>Sunlight</b> was measured at Holly Springs, Mississippi${T.n === 'Memphis' ? '' : ', or Crossville, Tennessee, and adjusted with the town’s own weather records'}. Forest reflects 16% of it (Ohio tower) and grass 23% (FAO). Heat sent to the sky is calculated (FAO). The energy left is within 4% of Goodwin Creek over a year, but in winter up to twice as much: winter bars are rough.</p>
<p>Towers find only about 65 to 80% of the summer energy again. In the bars the missing part counts as warm air, so warm air may be too high. The ranges show what happens if it is evaporation.</p>
<p><b>Pavement</b> is worked out from a heat balance for dry asphalt (8% reflected) to concrete (29%), in wind of 1 to 3 m per second. Rain on pavement evaporates a little; the app leaves that out.</p>
<p><b>Compared with measurements.</b> Oak forest at Oak Ridge, Tennessee, 1995 to 1997: evaporation 1.39 and warm air 1.05 GJ per m² a year, with about 20% of the energy missing. The app gives ${year('forest')} for forest here. Asphalt in Osaka, Japan, gave 128 W per m² to the air, the mean of three August days and nights. The app gives ${Math.round(split(T, 'pave', 7, 1, 1, .082).air / W)} for an average August day here.</p>
<p>Sources: <a href="https://nature.berkeley.edu/biometlab/pdf/wilson_ddb_agfm_200_100_1.pdf" target="_blank" rel="noopener">Wilson and Baldocchi 2000</a>, Oak Ridge. <a href="https://zenodo.org/records/15634375" target="_blank" rel="noopener">Volk and others 2025</a>, FLUXNET2015 towers US-Goo (Goodwin Creek, T. Meyers) and US-Oho (Oak Openings, Ohio, J. Chen). <a href="https://scispace.com/pdf/study-on-surface-heat-budget-of-various-pavements-for-urban-dyctg3mla5.pdf" target="_blank" rel="noopener">Takebayashi and Moriyama 2012</a>, pavement. <a href="https://www.fao.org/4/x0490e/x0490e07.htm" target="_blank" rel="noopener">FAO-56</a>. <a href="https://doi.org/10.1111/j.1365-2486.2006.01244.x" target="_blank" rel="noopener">Stoy and others 2006</a>, Duke Forest. Fang and others 2016, evaporation equations. <a href="https://www.ncei.noaa.gov/access/crn/" target="_blank" rel="noopener">NOAA Climate Reference Network</a>.</p>`;
  }
  const esc = app.esc, DAYS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31], year = k => { let e = 0, a = 0; DAYS.forEach((d, m) => { const q = split(here.T, k, m, 1); e += q.water * d; a += q.air * d; }); return `${(e / 1e3).toFixed(2)} and ${(a / 1e3).toFixed(2)}`; };
  function page() {
    stop(); if (here.none) { app.sheetUp('sunenergy', { t: 'Sun energy at the ground', body: '<p>No weather record is stored for this area. This works around Memphis, Jackson and Maryville.</p>', back: way }); return; }
    here.top = 0; for (let m = 0; m < 12; m++) { set(m); here.top = Math.max(here.top, split(here.T, 'lawn', m, here.r).all); }
    app.sheetUp('sunenergy', { tall: true, need: 400, t: 'Sun energy at the ground', s: `Calculated${here.slope === null ? ', slope not known' : here.face ? `, ${here.slope}% slope facing ${here.face}` : `, ${here.slope}% slope`}`, me: page, back: way, info: info(), body: `${key}<div id="seB">${inner(now)}</div>`, bar: [['Earlier', () => step(-1)], ['Play the year', play], ['Later', () => step(1)]] });
  }
  async function open(o) {
    way = o && o.back; const mine = ++job; if (o && o.month >= 0 && o.month < 12) now = Math.floor(o.month);
    if (!D) { app.sheetUp('sunenergy', { t: 'Sun energy at the ground', body: '<p class="note">Loading…</p>', back: way }); try { D = await app.more('mods/sunenergy.json'); } catch (e) { if (mine === job) app.sheetUp('sunenergy', { t: 'Sun energy at the ground', body: '<p>It did not load. Check your signal.</p>', back: way, bar: [['Try again', () => open(o), false, true]] }); return; } if (mine !== job) return; }
    here = place(); page();
  }
  return { open, test: { split, tilt, set: d => { D = d; } } };
};
