/* Terrafirmalog function 4, "Through the year" (tool id yearsoil). Water, air and heat in the soil by month, down to 1 m.
   The numbers come from the closest soil-moisture station on the same soil, or on a soil with the same drainage (mods/yearsoil.json, made by build/year_data.py).
   The wet depth line is the soil survey's, for the map unit here. The USDA service is asked by map unit symbol, never by position. */
(self.soilMods = self.soilMods || {}).yearsoil = app => {
  'use strict';
  const MON = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'], C = { solid: '#8b6b4c', water: '#3585e4', air: '#eef3f8', mix: '#b3a08c' }, esc = app.esc;
  const EDGE = [0, 7.5, 15, 35, 75, 100], WETSILT = /^(Falaya|Waverly|Arkabutla|Rosebloom)$/, NOSOIL = /urban|water|levee|pits|gullied|fill|dump/i;
  let D = null, now = new Date().getMonth(), here = null, job = 0, timer = 0;
  const units = {};

  // ---- which station stands for the soil here ----
  function place() {
    const p = app.aimed || app.eye, m = app.muAt(p.x, p.y), S = app.S, lat = S.lat + p.y / app.mPerLat, lon = S.lon + p.x / app.mPerLon(S.lat); if (!m || !m.comps || !m.comps.length) return { none: 'No soil map here, so no soil can be shown.' };
    const c = m.comps.find(q => q.n && !NOSOIL.test(q.n) && (D.same[q.n] || q.dr)); if (!c) return { none: 'The soil map names no natural soil here. Try open ground nearby.' };
    const east = lon > -86.5, id = east ? 'Crossville' : D.same[c.n] || D.drain[c.dr]; if (!id) return { none: 'The soil map gives no drainage class here.' };
    const st = D.st.find(q => q.id === id), km = Math.hypot((st.lat - lat) * 111, (st.lon - lon) * 111 * Math.cos(lat * Math.PI / 180));
    return { m, c, st, east, same: !east && c.n === st.soil, km: Math.round(km / 5) * 5, far: km > 400 };
  }
  async function survey(h) {      // shallowest wet depth in each month, cm, for the main soil of this map unit
    const k = h.m.area + '|' + h.m.sym + '|' + h.c.n; if (k in units) return units[k];
    const safe = s => String(s).replace(/[^\w .+-]/g, ''), stop = new AbortController(), t = setTimeout(() => stop.abort(), 12000);
    try {
      const r = await fetch('https://sdmdataaccess.sc.egov.usda.gov/Tabular/post.rest', { method: 'POST', signal: stop.signal, body: JSON.stringify({ format: 'JSON+COLUMNNAME', query: `SELECT mo.monthseq, MIN(CASE WHEN s.soimoiststat='Wet' THEN s.soimoistdept_r END) AS t FROM legend l JOIN mapunit m ON m.lkey=l.lkey JOIN component c ON c.mukey=m.mukey JOIN comonth mo ON mo.cokey=c.cokey JOIN cosoilmoist s ON s.comonthkey=mo.comonthkey WHERE l.areasymbol='${safe(h.m.area)}' AND m.musym='${safe(h.m.sym)}' AND c.compname='${safe(h.c.n)}' GROUP BY mo.monthseq` }) });
      const q = r.ok && (await r.json()).Table; if (!q || q.length < 2) return null; const w = Array(12).fill(null); for (const a of q.slice(1)) if (a[1] != null && a[1] !== '') w[a[0] - 1] = +a[1]; return units[k] = w;
    } catch (e) { return null; } finally { clearTimeout(t); }
  }

  // ---- one month; m may lie between two months while it plays ----
  const at = (row, m) => { const i = Math.floor(m) % 12, a = row[i], b = row[(i + 1) % 12], f = m - Math.floor(m); return a == null || b == null ? f < .5 ? a : b : a + (b - a) * f; };
  const layers = (st, m) => D.dep.map((d, k) => { const w = at(st.w[k], m), p = st.po[k]; return { d, w, p, t: at(st.t[k], m), full: w != null && p != null && w >= p - D.err }; });
  // Full by the sensor, but the soil map shows no wet layer (or a well drained soil): the reading or the pore space may be off, so the app does not say that air is shut out
  const doubt = (h, m) => h.wet ? h.wet[m] == null : h.c.dr === 'Well drained';
  function svg(h, m) {
    const L = layers(h.st, m), X = 34, W = 196, y = d => 8 + d * 1.72; let s = '';
    L.forEach((l, k) => {
      const a = y(EDGE[k]), b = y(EDGE[k + 1]), g = (x, w, c) => w > 0 ? `<rect x="${x.toFixed(1)}" y="${a}" width="${w.toFixed(1)}" height="${(b - a - 1).toFixed(1)}" fill="${c}"/>` : '';
      if (l.w == null) { s += g(X, W, '#3a3a3a') + `<text x="${X + W / 2}" y="${(a + b) / 2 + 4}" text-anchor="middle" fill="#ccc" font-size="11">no reading</text>`; return; }
      if (l.p == null) { s += g(X, W * (1 - l.w / 100), C.mix) + g(X + W * (1 - l.w / 100), W * l.w / 100, C.water); return; }
      const sol = W * (1 - l.p / 100), wat = W * Math.min(l.w, l.p) / 100; s += g(X, sol, C.solid) + g(X + sol, wat, C.water) + g(X + sol + wat, W - sol - wat, C.air);
    });
    for (const d of [0, 20, 50, 100]) s += `<text x="${X - 5}" y="${y(d) + 4}" text-anchor="end" fill="#a3a3a3" font-size="11">${d}</text>`;
    [[0, 3.75], [2, 25], [3, 55], [4, 90]].forEach(([k, d]) => { const t = L[k].t; if (t != null) s += `<text x="${X + W + 12}" y="${y(d) + 5}" fill="${t < D.zero ? '#8fc3e8' : '#f5f5f5'}" font-size="14" font-weight="600">${t < D.zero && t >= 4.5 ? Math.min(4.9, t).toFixed(1) : Math.round(t)} °C</text>`; });
    const w = h.wet && h.wet[Math.round(m) % 12]; if (w != null && w <= 100) s += `<path d="M${X} ${y(w)}H${X + W}" stroke="#111" stroke-width="4"/><path d="M${X} ${y(w)}H${X + W}" stroke="#ffd84d" stroke-width="2" stroke-dasharray="6 4"/>`;
    return `<svg viewBox="0 0 300 186" role="img" aria-label="${esc(MON[Math.round(m) % 12] + '. ' + words(h, Math.round(m) % 12)[0])}" style="display:block;width:100%;max-height:230px">${s}</svg>`;
  }
  function words(h, m) {
    const L = layers(h.st, m), f = L.findIndex(l => l.full), t = f < 0 ? L[0].t : L[f].t, from = f < 0 ? 0 : Math.max(8, EDGE[f]);
    if (h.st.how === 'none') return ['Air: can’t tell. The pore space was not measured there.', L[0].t < D.zero ? 'Under 5 °C near the surface, soil life is very slow.' : 'More water means less room for air.'];
    const z = h.wet ? h.wet[m] : null, wetKind = /poorly/i.test(h.c.dr || h.st.dr);
    if (f < 0 && z != null && z < 100) return [z ? `Air below ${z} cm: can’t tell.` : 'Air: can’t tell.', 'The station had room for air on average. The soil map says this soil is wet there.'];
    if (f < 0 && wetKind) return ['The monthly mean leaves room for air.', 'This kind of soil also has short wet spells, which a mean hides.'];
    if (f < 0) return ['Air reaches every depth measured.', t < D.zero ? 'Near the surface it is under 5 °C, so soil life is very slow.' : 'With air, iron stays rusty: brown and red colors last.'];
    if (doubt(h, m)) return [f ? `Air reaches the upper ${from} cm. Deeper: can’t tell.` : 'Air: can’t tell.', 'The sensor there reads nearly full, but the soil here is not known to stay wet.'];
    return [f ? `Full of water from about ${from} cm down. Little air gets in.` : 'Full of water from the top. Little air gets in.', t < D.zero ? 'It is under 5 °C there, so microbes use up oxygen slowly.' : 'Microbes can use up the oxygen. Then iron dissolves and the soil turns gray.'];
  }
  function oxygen(h, m) {
    if (!WETSILT.test(h.c.n)) return 'Oxygen in this soil’s air: not measured.'; const v = D.ox.filter(o => o[0] === 30 && o[1] === m + 1).map(o => o[2]); if (!v.length) return 'Oxygen, 30 cm deep, Louisiana: no reading this month.';
    const a = Math.min(...v), b = Math.max(...v); return `Oxygen, 30 cm deep, wet silty soil in Louisiana: ${a === b ? a : a + ' to ' + b}%. Open air has 21%.`;
  }
  const hide = () => !!(app.later && app.later.on);
  const inner = (h, m) => { const k = Math.round(m) % 12, w = words(h, k), z = h.wet && !hide() ? h.wet[k] : undefined; return `<b style="display:block;font-size:17px;text-align:center" aria-live="polite">${MON[k]}</b>${svg(hide() ? { ...h, wet: null } : h, m)}<p style="margin:4px 0 0"><b>${w[0]}</b> ${w[1]}</p><p class="note" style="margin:3px 0 0">${hide() ? '' : oxygen(h, k)}${z === undefined ? '' : z === null ? ' Soil map: no wet layer this month.' : ` <span style="color:#ffd84d">╌</span> Soil map: wet ${z ? `below ${z} cm` : 'from the top'}.`}</p>`; };
  const key = h => `<p class="note" style="margin:0 0 2px;text-align:center"><span style="color:${h.st.how === 'none' ? C.mix : C.solid}">■</span> ${h.st.how === 'none' ? 'Solids and air' : 'Solids'} &nbsp;<span style="color:${C.water}">■</span> Water${h.st.how === 'none' ? '' : ` &nbsp;<span style="color:${C.air}">■</span> Air`} &nbsp;Depth in cm</p>`;

  const box = () => document.getElementById('ysB'), label = t => { const b = document.querySelector('#panel .bar [data-n="1"]'); if (b) b.textContent = t; };
  const stop = () => { if (timer) cancelAnimationFrame(timer); timer = 0; label('Play the year'); };
  function draw(m) { const b = box(); if (b && here && here.st) b.innerHTML = inner(here, m); }
  const step = k => { stop(); now = (now + k + 12) % 12; draw(now); };
  function play() {
    if (timer) { stop(); draw(now); return; } const from = now, t0 = performance.now(); let last = 0; label('Pause');
    const f = t => { if (!box()) { timer = 0; return; } const m = Math.max(0, (t - t0) / 1300); if (m >= 12) { now = from; stop(); draw(now); return; } if (t - last > 60) { last = t; now = Math.round(from + m) % 12; draw((from + m) % 12); } timer = requestAnimationFrame(f); };
    timer = requestAnimationFrame(f);
  }
  function info(h) {
    const st = h.st, q = st.po, why = h.east ? `This is the closest station to Maryville. It is on another soil, higher and cooler. Nobody measured this for the soils of Maryville.` : h.same ? `It is on the same soil series as here.` : `It is on ${esc(st.soil)} soil, which has a drainage class like the soil here.`;
    return `<p><b>Where the numbers come from.</b> Water and temperature were measured at ${esc(st.n)}, about ${h.km} km away, under ${st.cov === 'field' ? 'an open field' : st.cov}. ${why} They were not measured at this spot.</p>
<p>Each bar is the mean of ${st.yr[0] === st.yr[1] ? st.yr[0] : st.yr[0] + ' to ' + st.yr[1]} years, at 5, 10, 20, 50 and 100 cm. Between years, water differs by about ${Math.min(...st.sd.flat().filter(v => v != null))} to ${Math.max(...st.sd.flat().filter(v => v != null))}% of the soil’s volume. A mean hides single wet days.</p>
<p><b>Air</b> is the pore space minus the water. ${st.how === 'none' ? 'The pore space was not measured there, so the air can’t be told.' : st.how === 'survey' ? 'The pore space here comes from the bulk density in the soil survey, not from a pit.' : st.how === 'near' ? `The pore space comes from Grenada soil pits in the region: ${Math.min(...st.poR.map(v => v[0]))} to ${Math.max(...st.poR.map(v => v[1]))}% of the volume.` : `The pore space comes from the soil pit at the station: ${Math.min(...q)} to ${Math.max(...q)}% of the volume.`} The water sensors are off by about ${D.err}% of the volume. When water comes that close to the pore space, the app says full. If the soil map shows no wet layer, it says can’t tell. It also says so when the soil map shows a wet layer but the sensors found room for air.</p>
<p><b>Oxygen</b> in soil air was measured in 1982 to 1985 in Arkabutla and Rosebloom soils on the Pearl River floodplain, Louisiana, not near Memphis. The app shows it only for wet silty floodplain soils.</p>
<p><b>Why gray?</b> In soil that stays full of water, microbes use up the oxygen. Then they change iron to a form that dissolves and moves away, and gray soil is left. This takes more than a few days, and microbes that are active. Under ${D.zero} °C, called biological zero, they are very slow.</p>
<p><b>Yellow line:</b> the top of the wet layer in the USDA soil survey for this soil and month. It is an estimate, not a measurement here.</p>
<p>Sources: <a href="https://www.nrcs.usda.gov/resources/data-and-reports/soil-climate-analysis-network" target="_blank" rel="noopener">USDA SCAN</a>. <a href="https://www.ncei.noaa.gov/access/crn/" target="_blank" rel="noopener">NOAA Climate Reference Network</a>. <a href="https://sdmdataaccess.sc.egov.usda.gov" target="_blank" rel="noopener">USDA soil survey</a>. <a href="https://apps.dtic.mil/sti/pdfs/ADA237766.pdf" target="_blank" rel="noopener">Faulkner and others 1991</a>, oxygen. USDA NRCS, Field Indicators of Hydric Soils, version 9.2.</p>`;
  }
  function page() {
    stop(); const h = here, back = way; if (h.none) { app.sheetUp('yearsoil', { t: 'Through the year', body: `<p>${h.none}</p>`, back }); return; }
    if (h.far) { app.sheetUp('yearsoil', { t: 'Through the year', body: '<p>No soil station near here is stored. This works around Memphis, Jackson and Maryville.</p>', back }); return; }
    app.sheetUp('yearsoil', { tall: true, need: 400, t: 'Through the year', s: hide() ? `Measured ${h.km} km away` : `${h.same ? esc(h.c.n) + ' soil' : 'Not the same soil'}, measured ${h.km} km away`, me: page, back, info: info(h), body: `${key(h)}<div id="ysB">${inner(h, now)}</div>`, bar: [['Earlier', () => step(-1)], ['Play the year', play], ['Later', () => step(1)]] });
  }
  let way;
  async function open(o) {
    way = o && o.back; const mine = ++job; if (o && o.month >= 0 && o.month < 12) now = Math.floor(o.month);
    if (!D) { app.sheetUp('yearsoil', { t: 'Through the year', body: '<p class="note">Loading…</p>', back: way }); try { D = await app.more('mods/yearsoil.json'); } catch (e) { if (mine === job) app.sheetUp('yearsoil', { t: 'Through the year', body: '<p>It did not load. Check your signal.</p>', back: way, bar: [['Try again', () => open(o), false, true]] }); return; } if (mine !== job) return; }
    here = place(); page(); if (!here.st || here.far) return; const h = here, w = await survey(h); if (mine !== job || here !== h || !w) { return; } h.wet = w; if (box() && !timer) draw(now);
  }
  document.addEventListener('soil-later', () => { if (box() && here && here.st) page(); });
  return { open, test: { words, layers, place: () => here, set: d => { D = d; } } };
};
