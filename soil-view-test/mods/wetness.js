/* Terrafirmalog: "Soil wetness" (tool id wetness). One card about the spot under the circle: what the soil map says about water in the soil,
   and how wet the bare or grassy ground looked to Sentinel-2 at three times after rain, beside open ground within 500 m.
   Reads mods/layers.json (entry wetsteps), its tiles in mods/layers/wetsteps/, and mods/layers/survey.json. The USDA service is asked by map unit symbol, never by position.
   Rule, tests and sources: course-dev/satellite-wetness/README.md */
(self.soilMods = self.soilMods || {}).wetness = app => {
  'use strict';
  const STEP = ['Driest', 'Dry', 'A little dry', 'A little wet', 'Wet', 'Wettest'], BLUE = ['#dbe9fb', '#b3d0f5', '#7fb0ec', '#3585e4', '#1b5cad', '#0d366b'], WHEN = ['1 to 3 days', '4 to 8 days', 'Dry spell'], esc = app.esc;
  const tile = (k, t, s) => `<div class="tile"><small>${k}</small><b>${t}</b>${s ? `<span>${s}</span>` : ''}</div>`, pairs = (...q) => { const v = q.filter(Boolean); let h = ''; for (let i = 0; i < v.length; i += 2) h += `<div class="tiles${v[i + 1] ? '' : ' one'}">${v[i]}${v[i + 1] || ''}</div>`; return h; };      // as in the app's own cards
  const units = {}, key = m => m.area + '|' + m.sym; let W = null, stored = null, last = null, job = 0, way = {};      // way: where Back and the maps button lead, given by the menu
  const floor = v => Math.floor(v / .05 + 1e-9), name = (a, o) => floor(a) + '_' + floor(o), areaOf = (a, o) => W.areas.find(q => a > q.box[0] && o > q.box[1] && a < q.box[2] && o < q.box[3]);

  // ---- the soil map: highest water table in a year, and flooding ----
  async function survey(m) {
    if (units[key(m)]) return units[key(m)]; if (!stored) { stored = await app.more('mods/layers/survey.json'); for (const r of stored.u) units[r.a + '|' + r.s] = r; if (units[key(m)]) return units[key(m)]; }
    const safe = s => String(s).replace(/[^\w .+-]/g, ''), stop = new AbortController(), t = setTimeout(() => stop.abort(), 12000);
    try {
      const r = await fetch('https://sdmdataaccess.sc.egov.usda.gov/Tabular/post.rest', { method: 'POST', signal: stop.signal, body: JSON.stringify({ format: 'JSON+COLUMNNAME', query: `SELECT g.wtdepannmin, g.flodfreqdcd FROM legend l JOIN mapunit m ON m.lkey=l.lkey JOIN muaggatt g ON g.mukey=m.mukey WHERE l.areasymbol='${safe(m.area)}' AND m.musym='${safe(m.sym)}'` }) });
      const q = r.ok && (await r.json()).Table; return q && q[1] ? units[key(m)] = { wtdepannmin: q[1][0], flodfreqdcd: q[1][1] } : null;
    } catch (e) { return null; } finally { clearTimeout(t); }
  }

  // ---- the satellite: this 20 m square at three times, and the mean of open ground within 500 m ----
  async function seen(la, lo) {
    if (!W) W = (await app.more('mods/layers.json')).find(l => l.id === 'wetsteps'); const A = areaOf(la, lo); if (!A) return { none: 'far' };
    const dy = 510 / app.mPerLat, dx = 510 / app.mPerLon(la), T = new Set(); for (const a of [la - dy, la, la + dy]) for (const o of [lo - dx, lo, lo + dx]) if (W.tiles.includes(name(a, o))) T.add(name(a, o));
    const got = await Promise.all([...T].map(k => app.more(`mods/layers/wetsteps/${k}.json`))); let here = 0, sum = 0, n = 0;
    for (const F of got) {
      const s = F.s || (F.s = atob(F.d)), y0 = Math.max(0, Math.ceil((la - dy - F.lat) / F.dy - .5)), y1 = Math.min(F.h - 1, Math.floor((la + dy - F.lat) / F.dy - .5)), x0 = Math.max(0, Math.ceil((lo - dx - F.lon) / F.dx - .5)), x1 = Math.min(F.w - 1, Math.floor((lo + dx - F.lon) / F.dx - .5));
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const v = s.charCodeAt(y * F.w + x); if (v) { const q = v - 1; sum += q % 6 + Math.floor(q / 6) % 6 + Math.floor(q / 36); n++; } }
      const y = Math.floor((la - F.lat) / F.dy), x = Math.floor((lo - F.lon) / F.dx); if (y >= 0 && x >= 0 && y < F.h && x < F.w) here = s.charCodeAt(y * F.w + x) || here;
    }
    if (!here) return { none: 'cover', A }; const q = here - 1, st = [q % 6, Math.floor(q / 6) % 6, Math.floor(q / 36)], d = (st[0] + st[1] + st[2]) / 3 - sum / n / 3; return { st, A, d: n >= 100 ? d : NaN };
  }
  const beside = d => d !== d ? 'Too little open ground nearby to compare' : d >= .5 ? 'Wetter than open ground nearby' : d <= -.5 ? 'Drier than open ground nearby' : 'About as wet as open ground nearby';

  function table(m, u) {
    if (!u) return ['Not loaded', 'No answer from USDA']; if (u.wtdepannmin == null || u.wtdepannmin === '') return ['None listed', 'Soil map']; const v = +u.wtdepannmin; return v ? [`${v} cm deep`, 'At its highest in a year'] : ['At the surface', 'At its highest in a year'];
  }
  function info(r) {
    const A = r && r.A;
    return `<p><b>Soil map.</b> Drainage class, water table and flooding are for the largest soil in this map unit. USDA gives one value and no range. Nobody measured them at this spot.</p>
<p><b>Satellite.</b> Sentinel-2 sees the top few millimeters to centimeters, in 20 m squares. There are six steps, from driest to wettest. Each holds a sixth of the open ground in the ${A ? esc(A.n) : 'local'} map.${A ? ` They are averages of ${A.dates[0]}, ${A.dates[1]} and ${A.dates[2]} image dates, after 15 mm or more of rain and in dry spells, October to June, 2015 to 2026.` : ''}</p>
<p><b>Nearby</b> means open ground within about 500 m. ${A ? `Where the app says wetter, odd and even years both agreed at ${A.agree[0]}% of squares. Where it says drier, at ${A.agree[1]}%.` : ''}</p>
<p>The satellite does not show the drainage class. Dark soil, crop residue and watering can also look wet.</p><p><a href="https://sdmdataaccess.sc.egov.usda.gov" target="_blank" rel="noopener">USDA soil survey</a>. <a href="https://planetarycomputer.microsoft.com/dataset/sentinel-2-l2a" target="_blank" rel="noopener">Copernicus Sentinel-2</a>.</p>`;
  }
  function page(r, u, wait) {
    const { m, p } = last, c = m && m.comps[0], w = m && !wait && table(m, u), fl = u && u.flodfreqdcd && u.flodfreqdcd !== 'None' ? u.flodfreqdcd : '', far = r && r.none === 'far', water = m && /^Water/.test(m.pmc || ''), moved = m && /^Fill/.test(m.pmc || '');
    const sky = wait ? '<p class="note">Loading…</p>' : r === null ? '<p class="note">The satellite map did not load. Try again with signal.</p>' : far ? '<p class="note">No satellite map here yet. It covers Memphis, Jackson and Maryville.</p>' : r.none ? '<p class="note">The satellite cannot see the soil here. Trees, roofs, roads or water cover it.</p>'
      : `<p class="note" style="margin:8px 0 6px"><b>${beside(r.d)}.</b> Surface after rain, by satellite:</p><div role="img" aria-label="After rain: ${WHEN.map((t, i) => t + ' ' + STEP[r.st[i]]).join(', ')}" style="display:grid;grid-template-columns:repeat(3,1fr);gap:6px">${r.st.map((k, i) => `<div style="text-align:center"><div style="height:34px;line-height:34px;border-radius:8px;font-weight:600;font-size:14px;background:${BLUE[k]};color:${k > 2 ? '#fff' : '#111'}">${STEP[k]}</div><small>${WHEN[i]}</small></div>`).join('')}</div>`;
    app.sheetUp('wetness', { need: app.H * .6, t: 'Soil wetness', s: p.aim ? 'Under the circle' : 'Where you stand', info: info(r), me: () => open(), back: () => (way.back || app.home.soil)(),
      body: (water ? '<p class="note"><b>Open water.</b> No soil is mapped here.</p>' : m ? `${moved ? '<p class="note"><b>People moved this ground.</b> The soil map may not fit.</p>' : ''}${pairs(tile('Drainage class', esc(c && c.dr || 'Not given'), 'Soil map'), tile('Water table', ...(w || ['Loading…', ''])), fl && tile('Flooding', esc(fl), 'Soil map'))}` : '<p class="note">No soil is mapped here.</p>') + sky,
      bar: [['Soil water maps', () => { const id = far ? 'wtdepannmin' : 'wetsteps'; return way.maps ? way.maps(id) : app.tool('layers', id); }], ...(way.spots ? [['Wet spots to check', () => way.spots()]] : []), ...(app.has && app.has('waterways') ? [['Where the water goes', () => app.tool('waterways')]] : [])] });
  }
  async function open(q) {
    if (q && (q.back || q.maps)) way = q;
    const S = app.S; if (!S) return app.say('Open a place first.', 4000); const a = app.aimed, near = a && Math.max(Math.abs(a.x), Math.abs(a.y)) < 1190, p = near ? { x: a.x, y: a.y, aim: 1 } : { x: app.eye.x, y: app.eye.y }, m = app.muAt(p.x, p.y), my = ++job; last = { p, m, S }; app.note('wetness card'); page(null, null, true);
    const [r, u] = await Promise.all([seen(S.lat + p.y / app.mPerLat, S.lon + p.x / app.mPerLon(S.lat)).catch(() => null), m && !/^Water/.test(m.pmc || '') ? survey(m).catch(() => null) : null]); if (my === job && app.S === S && app.open === 'wetness') page(r, u);
  }
  return { open, test: { seen, survey, beside } };
};
