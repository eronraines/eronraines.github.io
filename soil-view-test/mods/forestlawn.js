// Forest and lawn: litter or thatch, then the mineral A horizon, side by side, each measured from its own top. Then: more input, or slower decay? Terrafirmalog module, README.md beside it.
// Everything is inside this file, so it works with no signal. No place, picture or carbon amount is kept or worked out from what the student enters.
(self.soilMods = self.soilMods || {}).forestlawn = app => {
  const KEY = 'forestlawn', PLACE = { f: 'Forest', l: 'Lawn' }, TOP = { f: 'Litter', l: 'Thatch' };
  const SIGN = [['cover', 'Soil covered'], ['casts', 'Worm casts'], ['path', 'Foot or tire paths'], ['graded', 'Graded'], ['mixed', 'Pits or burrows']];
  // Drawn dashed until measured. Litter: Rietl and Jackson 2012, unburned oak forest, 3.9 and 5.4 cm. Thatch: no measurement near Memphis; 1.3 cm is where extension offices start to remove it. A: Memphis series, 5 to 20 cm.
  const NEAR = { f: { o: 4.6, a: 12 }, l: { o: 1.3, a: 12 } };
  // Example store: Memphis soil 86P0119, 0 to 34 cm, 3.45 kg of carbon per m2. Input: Bray and Gorham 1964, 5.5 t of litter per ha, half of it carbon.
  const STORE = 3.45, INPUT = .275, YEARS = STORE / INPUT, SPAN = 60;
  let db = { f: {}, l: {}, s: {} }, ex = ['in', 1];
  try { const d = JSON.parse(localStorage[KEY] || 'null'); if (d && d.f && d.l && d.s) db = d; } catch (e) {}
  const save = () => { try { localStorage[KEY] = JSON.stringify(db); } catch (e) {} };
  const num = v => { const t = String(v).trim().replace(',', '.'); return t === '' ? null : /^(\d+\.?\d*|\.\d+)$/.test(t) ? +t : NaN; };
  const cm = v => `${+v.toFixed(1)} cm`, sheet = (t, o) => app.sheetUp('forest and lawn', { t, tall: true, info: INFO, ...o });

  const INFO = `<p><b>Two layers, two tops.</b> Litter or thatch is measured from its top down to the mineral soil. The A horizon starts at the mineral soil, so litter is never part of its thickness.</p>
<p><b>Thatch</b> is dead and decaying plant matter between the soil and the green grass. In home lawns, more than 1.3 cm (half an inch) causes problems (<a href="https://www.uaex.uada.edu/publications/PDF/FSA-6139.pdf" target="_blank" rel="noopener">University of Arkansas</a>). We found no measured thatch near Memphis.</p>
<p><b>Litter near Holly Springs, Mississippi</b>, in unburned oak forest: 3.9 ± 0.4 and 5.4 ± 0.3 cm at two sites. Red oak leaves there still had 77 to 78% of their mass after 277 days (<a href="https://doi.org/10.1016/j.soilbio.2012.03.008" target="_blank" rel="noopener">Rietl and Jackson 2012</a>).</p>
<p><b>Grass clippings in Auburn, Alabama</b> lost 62% of their mass in 46 weeks for bermudagrass and 87% for tall fescue (<a href="https://doi.org/10.4236/ajcc.2016.54033" target="_blank" rel="noopener">Hamido and others 2016</a>, summary only). Clippings are not thatch: thatch is mostly stems and roots, which decay slowly.</p>
<p><b>A horizon of the Memphis soil:</b> 5 to 20 cm thick (<a href="https://soilseries.sc.egov.usda.gov/OSD_Docs/M/MEMPHIS.html" target="_blank" rel="noopener">USDA series description</a>). Other soils, and graded soils, differ.</p>
<p><b>Same carbon, different top.</b> On 64 lots in southwest Virginia, soil under lawn held 6.5 kg of carbon per m² to 30 cm and the forest beside it 7.1. The difference was not clear (p = 0.08). Bulk density at 0 to 5 cm was 1.10 g/cm³ in lawn and 0.81 in forest (<a href="https://www.mdpi.com/1999-4907/5/3/425" target="_blank" rel="noopener">Campbell and others 2014</a>). Those soils are stonier and cooler than ours. It is here because we found no such pair measured near Memphis.</p>
<p><b>Worms</b> eat thatch and mix soil into it (University of Arkansas). So a thin layer can mean more mixing, not less input.</p>
<p><b>The example</b> uses store = input × years stayed. It holds only at steady state, when gains equal losses, and treats the soil as one well-mixed store. A graded lawn may still be gaining or losing carbon, so it may not be steady. The store is a Memphis soil in Haywood County, 0 to 34 cm: 3.45 kg of carbon per m² (USDA lab data, sample 86P0119). The input is a general forest value, 5.5 t of litter per hectare a year, half of it carbon (Bray and Gorham 1964). Roots add carbon too, so the real time is shorter.</p>
<p><b>Never from a picture.</b> A picture, or the thickness of litter, cannot give the amount of carbon or its age.</p>
<p>What you enter stays on this phone, with no place.</p>`;

  // ---------- the two columns ----------
  // The mineral soil starts at the same line in both. Litter goes up from it, the A horizon down. One scale for all four layers.
  function columns() {
    const v = p => ({ o: db[p].o != null ? db[p].o : NEAR[p].o, a: db[p].a != null ? db[p].a : NEAR[p].a, om: db[p].o != null, am: db[p].a != null }), q = { f: v('f'), l: v('l') };
    const UP = 78, DOWN = 118, k = Math.min(7, UP / Math.max(q.f.o, q.l.o, 1), DOWN / Math.max(q.f.a, q.l.a, 1)), y0 = 22 + Math.max(34, k * Math.max(q.f.o, q.l.o)), H = y0 + Math.max(44, k * Math.max(q.f.a, q.l.a)) + 22;
    const layer = (x, y, h, fill, ok) => h < .5 ? '' : `<rect x="${x}" y="${y}" width="58" height="${h}" fill="${fill}" ${ok ? '' : 'fill-opacity=".28" stroke="#cfcfcf" stroke-dasharray="4 3"'}/>`;
    const arrow = (x, y, h) => h < 6 ? '' : `<path d="M${x} ${y}V${y + h - 1}M${x - 3} ${y + h - 5}L${x} ${y + h - 1}L${x + 3} ${y + h - 5}M${x - 4} ${y}H${x + 4}" fill="none" stroke="currentColor" stroke-width="1.4"/>`;
    const label = (x, y, a, b) => `<text x="${x}" y="${y}" font-size="13.5" font-weight="600" fill="currentColor">${a}</text><text x="${x}" y="${y + 16}" font-size="13" fill="currentColor" opacity=".75">${b}</text>`;
    const one = (p, x) => { const d = q[p], ho = d.o * k, ha = d.a * k, yo = y0 - ho; return `<text x="${x}" y="13" font-size="15" font-weight="600" fill="currentColor">${PLACE[p]}</text>${layer(x, yo, ho, p === 'f' ? '#9a6b3c' : '#b5a24c', d.om)}${layer(x, y0, ha, '#54402c', d.am)}${arrow(x + 67, yo, ho)}${arrow(x + 67, y0, ha)}
${label(x + 77, y0 - 25, TOP[p], d.om ? cm(d.o) : 'not measured')}${label(x + 77, y0 + 20, 'A horizon', d.am ? cm(d.a) : 'not measured')}`; };
    return `<svg viewBox="0 0 340 ${Math.round(H)}" style="display:block;width:100%;max-width:420px;margin:4px auto 0" role="img" aria-label="Forest and lawn columns, litter or thatch above the A horizon">${one('f', 2)}${one('l', 174)}<path d="M0 ${y0}H340" stroke="currentColor" stroke-width="1.4"/><text x="0" y="${H - 4}" font-size="12.5" fill="currentColor" opacity=".75">White line: top of the mineral soil</text></svg>`;
  }
  const dashed = () => ['f', 'l'].some(p => db[p].o == null || db[p].a == null);
  function home() { sheet('Forest and lawn', { s: 'Two layers, each from its own top', me: home, body: `${columns()}${dashed() ? '<p class="note">Dashed layers are examples, not your site.</p>' : ''}`, bar: [['Thickness', () => thick('f')], ['Signs', signs], ['Input or decay?', example]] }); }

  // ---------- thickness, one place at a time ----------
  let typed = null;
  function thick(p) {
    const d = db[p], q = [['o', `${TOP[p]}, down to mineral soil`], ['a', 'A horizon, from the mineral soil down']]; if (!typed || typed.p !== p) typed = { p, o: d.o, a: d.a };
    const go = () => { const r = {}; for (const [k, t] of q) { const v = num(typed[k] ?? ''); if (Number.isNaN(v) || v > (k === 'o' ? 30 : 100)) return app.say(`Check ${t.split(',')[0].toLowerCase()}: 0 to ${k === 'o' ? 30 : 100} cm.`, 4000); if (v != null) r[k] = v; } db[p] = r; typed = null; save(); app.note('forest and lawn: thickness saved'); p === 'f' ? thick('l') : home(); };
    const bar = [[p === 'f' ? 'Next: lawn' : 'Done', go, false, true]]; if (p === 'f' && app.has('litterdepth')) bar.unshift(['Measure litter', () => app.tool('litterdepth', { done: v => { if (v != null) typed = { ...typed, p, o: +v.toFixed(1) }; setTimeout(() => thick(p), 50); } })]);
    sheet(PLACE[p], { s: 'Use a ruler on a core', me: () => thick(p), back: () => { typed = null; p === 'f' ? home() : thick('f'); }, bar,
      body: `<div style="display:grid;gap:10px">${q.map(([k, t]) => `<label style="display:flex;align-items:center;gap:10px;font-size:15.5px;line-height:1.2"><span style="flex:1;min-width:0">${t}</span><input data-k="${k}" inputmode="decimal" autocomplete="off" maxlength="5" placeholder="?" value="${typed[k] == null ? '' : app.esc(String(typed[k]))}" style="width:86px;height:44px;font:600 18px inherit;text-align:center;border-radius:10px;border:1px solid var(--line);background:none;color:inherit"><i style="width:24px;font-style:normal;color:var(--mut);font-size:14px">cm</i></label>`).join('')}</div><p class="note">Type 0 if the layer is not there. Leave it empty if you did not measure it.</p>`,
      on: el => el.querySelectorAll('[data-k]').forEach(x => { if (typed && typed[x.dataset.k] != null) x.value = typed[x.dataset.k]; x.oninput = () => { typed[x.dataset.k] = x.value; }; }) });      // typed numbers stay when the info page is opened
  }

  // ---------- signs ----------
  function signs() {
    const pick = (k, p) => { const v = (db.s[k] || {})[p] || ''; return `<select data-s="${k}" data-p="${p}" aria-label="${SIGN.find(r => r[0] === k)[1]}, ${PLACE[p]}" style="width:100%;height:44px;font:inherit;font-size:16px;border-radius:10px;border:1px solid var(--line);background:#222;color:inherit;padding:0 4px">${[['', 'Can’t tell'], ['y', 'Yes'], ['n', 'No']].map(([a, t]) => `<option value="${a}"${a === v ? ' selected' : ''}>${t}</option>`).join('')}</select>`; };
    sheet('Signs', { s: 'What do you see?', me: signs, back: home, bar: [['What it means', means, false, true]],
      body: `<div style="display:grid;grid-template-columns:1fr 98px 98px;gap:5px 7px;align-items:center;font-size:15px;line-height:1.2"><span></span><b>Forest</b><b>Lawn</b>${SIGN.map(([k, t]) => `<span>${t}</span>${pick(k, 'f')}${pick(k, 'l')}`).join('')}</div>`,
      on: el => el.querySelectorAll('[data-s]').forEach(x => x.onchange = () => { (db.s[x.dataset.s] = db.s[x.dataset.s] || {})[x.dataset.p] = x.value; save(); }) });
  }
  function means() {
    const s = (k, p) => (db.s[k] || {})[p] || '', any = k => s(k, 'f') === 'y' || s(k, 'l') === 'y', where = k => ['f', 'l'].filter(p => s(k, p) === 'y').map(p => PLACE[p].toLowerCase()).join(' and '), F = db.f, L = db.l, out = [];
    if (F.o != null && L.o != null) { const d = F.o - L.o; out.push(Math.abs(d) < .05 ? '<b>Same thickness on top.</b> The input and the decay can still differ.' : `<b>Thicker on top: ${d > 0 ? 'forest' : 'lawn'}, by ${cm(Math.abs(d))}.</b> More input, slower decay, or both. Thickness can’t tell which.`); }
    else out.push('<b>Litter and thatch: can’t tell.</b> Measure both places first.');
    const bare = ['f', 'l'].filter(p => s('cover', p) === 'n').map(p => PLACE[p].toLowerCase()).join(' and '); if (bare) out.push(`<b>Bare soil (${bare}).</b> No litter here to compare.`);
    if (any('casts')) out.push(`<b>Worm casts (${where('casts')}).</b> Less on top can mean more mixing.`);
    if (any('graded') || any('path')) out.push(`<b>${[any('graded') && `Graded (${where('graded')})`, any('path') && `Paths (${where('path')})`].filter(Boolean).join('. ')}.</b> Plants alone can’t explain a difference.`);
    if (any('mixed')) out.push(`<b>Pits or burrows (${where('mixed')}).</b> The A horizon can be thick, thin or missing.`);
    const no = SIGN.filter(([k]) => !s(k, 'f') || !s(k, 'l')).length; if (no) out.push(`${no} of 5 signs: can’t tell yet.`);
    out.push('<b>To find out:</b> catch litter for a year (input). Weigh leaves in a mesh bag twice (decay).');
    sheet('What it means', { s: 'From what you entered', me: means, back: signs, bar: [['Input or decay?', example, false, true]], body: out.map(t => `<p style="margin:6px 0;line-height:1.3">${t}</p>`).join('') });
  }

  // ---------- example: change one thing ----------
  function example() {
    const [w, m] = ex, inp = INPUT * (w === 'in' ? m : 1), yrs = YEARS * (w === 'yr' ? m : 1), end = inp * yrs, X = t => 34 + t / SPAN * 290, Y = c => 122 - c / 7.5 * 108, f = v => v.toFixed(v < 1 ? 3 : v > 20 ? 0 : 1).replace(/^(0\.\d\d)0$/, '$1');
    let path = `M${X(0)} ${Y(STORE)}`; for (let t = 1; t <= SPAN; t++) path += `L${X(t).toFixed(1)} ${Y(end + (STORE - end) * Math.exp(-t / yrs)).toFixed(1)}`;
    const seg = (k, t, names) => `<p class="note" style="margin:8px 0 4px">${t}</p><select data-x="${k}" aria-label="${t}" style="width:100%;height:44px;font:inherit;font-size:16px;border-radius:10px;border:1px solid var(--line);background:#222;color:inherit;padding:0 8px">${[.5, 1, 2].map((v, i) => `<option value="${v}"${(w === k ? m : 1) === v ? ' selected' : ''}>${names[i]}</option>`).join('')}</select>`;
    const say = m === 1 ? 'Steady: each year’s gain equals the loss.' : `${m > 1 ? 'Twice' : 'Half'} the store in the end. ${w === 'in' ? (m > 1 ? 'Slower decay' : 'Faster decay') : (m > 1 ? 'More input' : 'Less input')} gives the same end, at a different speed.`;
    sheet('Input or decay?', { s: 'Example, not your site', me: example, back: home,
      body: `<svg viewBox="0 0 340 142" style="display:block;width:100%;max-width:420px;margin:0 auto" role="img" aria-label="Carbon store over ${SPAN} years"><path d="M34 ${Y(0)}H324M34 ${Y(0)}V12" stroke="currentColor" opacity=".5"/><path d="M34 ${Y(STORE)}H324" stroke="currentColor" opacity=".45" stroke-dasharray="4 4"/><path d="${path}" fill="none" stroke="#e0a100" stroke-width="3"/><g font-size="12.5" fill="currentColor"><text x="28" y="${Y(0) + 4}" text-anchor="end">0</text><text x="28" y="${Y(STORE) + 4}" text-anchor="end">3.5</text><text x="28" y="${Y(6.9) + 4}" text-anchor="end">6.9</text><text x="34" y="138">now</text><text x="324" y="138" text-anchor="end">${SPAN} years</text><text x="40" y="14" opacity=".75">kg of carbon per m²</text></g></svg>
<p style="margin:4px 0;font-weight:600">${f(inp)} a year × ${f(yrs)} years = ${f(end)} kg/m²</p><p class="note" style="margin:2px 0">${say}</p>${seg('in', 'Input: litter each year', ['Half', 'As now', 'Twice'])}${seg('yr', 'Decay: years carbon stays', ['Faster: half the years', 'As now', 'Slower: twice the years'])}`,
      on: el => el.querySelectorAll('[data-x]').forEach(x => x.onchange = () => { ex = [x.dataset.x, +x.value]; example(); }) });      // choosing one puts the other back to "as now": one change at a time
  }
  return { open: () => { typed = null; ex = ['in', 1]; home(); } };
};
