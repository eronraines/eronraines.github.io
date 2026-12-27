// How it formed: change one thing. Two profiles side by side: the Memphis soil, and the soil predicted when one soil-forming factor changes.
// Everything is inside this file, so it works with no signal. Sources and ranges: README.md, and the i in the tool.
(self.soilMods = self.soilMods || {}).formed = app => {
  const RGB = { '10YR 4/2': '#6e5d4b', '10YR 4/3': '#735c41', '7.5YR 4/4': '#7c593a', '10YR 4/4': '#785b36', '10YR 5/4': '#92754e', '10YR 5/6': '#9b7236', '10YR 7/1': '#b5aca2', '10YR 6/2': '#a1917d', '10YR 5/2': '#877764', '10YR 5/3': '#8d765a', '10YR 5/1': '#81786f', '10YR 6/3': '#a79072', '5YR 5/8': '#ae6931', '5YR 4/6': '#89532e', '2.5YR 4/8': '#964b26', '5YR 4/4': '#7f573f', '5YR 3/4': '#633f2a', '10YR 6/6': '#b68c4f', '10YR 3/2': '#544535', '10YR 4/1': '#685f55', '2.5Y 5/1': '#80796e', '2.5Y 4/1': '#665f55' };      // Munsell colors turned into screen colors (renotation data, illuminant C); a screen never matches the book exactly
  const DEEP = 200;      // cm drawn
  // A horizon: [name, top cm, bottom cm, moist color, origin, sign to look for, range, marks]. origin: f formed in place, l laid down, b a second sediment that a horizon then formed in.
  // marks: seams (gray seams of a fragipan), beds, shells, sand, mix (pale tongues), q (depth not known, drawn dashed)
  const MEMPHIS = [
    ['A', 0, 10, '10YR 4/2', 'f', 'Darker than below, with crumbs and roots', 'Thickness 5 to 20 cm'],
    ['E', 10, 23, '10YR 4/3', 'f', 'Paler than the Bt, and less clay', 'Thickness 0 to 15 cm'],
    ['Bt', 23, 130, '7.5YR 4/4', 'f', 'Clay films on the peds', 'Clay 20 to 35% in its upper 51 cm'],
    ['C', 130, 203, '7.5YR 4/4', 'l', 'Massive silt loam, no peds: loess', 'Starts at 81 to more than 203 cm']];
  const F = [
    { t: 'Parent material', o: [
      { t: 'Coastal Plain sand', s: 'Smithdale', p: 'a redder, sandier Bt, from 28 to 127 cm.', look: 'red sandy clay loam, and pockets of sand.', also: 'time. This sediment is older.', h: [
        ['A', 0, 5, '10YR 4/2', 'f', 'Dark fine sandy loam with roots', 'Thickness 5 to 20 cm'],
        ['E', 5, 28, '10YR 5/3', 'f', 'Pale fine sandy loam', 'Thickness 0 to 30 cm'],
        ['Bt', 28, 99, '5YR 5/8', 'f', 'Clay films on red peds', 'Hue 2.5YR or 5YR; sometimes 7.5YR at the top', 'sand'],
        ['Bt2', 99, 127, '5YR 4/6', 'f', 'Clay films, and pockets of sand', 'Same color range as the upper Bt', 'sand'],
        ['BC', 127, 211, '2.5YR 4/8', 'f', 'Red sandy loam, flakes of mica', 'Bottom at 152 to more than 254 cm', 'sand']] },
      { t: 'Thin loess over sand', s: 'Lexington', p: 'one Bt through two sediments. Sand starts near 89 cm.', look: 'silt loam that turns to sandy loam with depth.', rg: [61, 91], bar: 'the loess is about', h: [
        ['Ap', 0, 18, '10YR 4/3', 'f', 'Even color, sharp lower edge: plowed', 'Thickness 13 to 20 cm'],
        ['Bt1', 18, 51, '5YR 4/4', 'f', 'Clay films on peds', 'Bt horizons together 51 to 102 cm'],
        ['Bt2', 51, 89, '5YR 4/6', 'f', 'Clay films on peds', 'Loess about 61 to 91 cm thick, always under 122'],
        ['2Bt', 89, 140, '7.5YR 4/4', 'b', 'Sandy loam. The 2 means a second sediment', '2Bt horizons together 0 to 152 cm', 'sand'],
        ['2E&Bt', 140, 183, '10YR 6/6', 'b', 'Loamy sand with thin clay bands', 'Not in every Lexington soil', 'sand']] },
      { t: 'Creek alluvium', s: 'Collins', p: 'no B horizon. Thin beds below the plowed A.', look: 'thin flat beds from about 18 cm down.', also: 'time and wetness. Flood silt is often younger.', h: [
        ['Ap', 0, 18, '10YR 5/3', 'f', 'Even color, sharp lower edge: plowed', 'Thickness 8 to 23 cm'],
        ['C1', 18, 41, '10YR 5/4', 'l', 'Thin flat beds in more than half of it', 'C1 and C2 together 30 to 51 cm', 'beds'],
        ['C2', 41, 58, '10YR 4/3', 'l', 'Thin beds, first gray spots', 'Gray spots commonly begin near 41 cm', 'beds'],
        ['C3', 58, 86, '10YR 6/3', 'l', 'Beds of different colors', 'Brown and gray mixed', 'beds'],
        ['Cg', 86, 122, '10YR 6/2', 'l', 'Gray, with orange iron oxide', 'Described only to 122 cm', 'beds']] },
      { t: 'Backswamp clay', s: 'Sharkey', p: 'gray clay that cracks. No Bt horizon.', look: 'shiny grooved faces (slickensides) and wide cracks.', also: 'wetness and time.', h: [
        ['Ap', 0, 25, '10YR 3/2', 'f', 'Dark, very sticky clay', 'A horizon 10 to 30 cm thick'],
        ['Bssg', 25, 99, '10YR 4/1', 'f', 'Slickensides, gray clay', 'Clay 60 to 90%. Cracks 1 to 3 cm wide, to 51 cm or more'],
        ['Bssyg', 99, 163, '2.5Y 5/1', 'f', 'Slickensides, fine threads of gypsum', 'Not in every Sharkey soil'],
        ['Bssg', 163, 213, '2.5Y 5/1', 'f', 'Slickensides, a little carbonate', 'Bottom of the B at 91 to more than 203 cm']] }] },
    { t: 'Slope', o: [
      { t: 'Steep, 12 to 50%', s: 'Natchez', p: 'a weak Bw, no Bt. Carbonate is left below 69 cm.', look: 'snail shells and white nodules. Acid makes them fizz.', rg: [46, 122], bar: 'the C starts at', h: [
        ['A', 0, 23, '10YR 4/2', 'f', 'Dark, crumbly silt loam', 'Thickness 10 to 30 cm'],
        ['Bw', 23, 69, '10YR 4/4', 'f', 'Weak peds, no clay films', 'Thickness 36 to 97 cm'],
        ['C', 69, 168, '10YR 5/4', 'l', 'Loess with shells and carbonate nodules', 'Starts at 46 to 122 cm', 'shells']] }] },
    { t: 'Wetness', o: [
      { t: 'Moderately well drained', s: 'Loring', p: 'a fragipan near 71 cm.', look: 'gray seams between brittle brown prisms.', rg: [36, 89], h: [
        ['Ap', 0, 18, '10YR 4/3', 'f', 'Even color, sharp lower edge: plowed', 'Thickness 10 to 23 cm'],
        ['Bt', 18, 71, '7.5YR 4/4', 'f', 'Faint clay films on peds', 'Thickness 30 to 81 cm'],
        ['Btx', 71, 127, '7.5YR 4/4', 'f', 'Brittle prisms, gray seams between them', 'Starts at 36 to 89 cm', 'seams'],
        ['C', 127, 165, '7.5YR 4/4', 'l', 'Massive silt loam: loess', 'Starts at 114 to more than 203 cm']] },
      { t: 'Moderately well drained', s: 'Grenada', p: 'a pale E on a fragipan near 61 cm.', look: 'a light gray band just above a brittle layer.', rg: [46, 91], h: [
        ['Ap', 0, 13, '10YR 4/2', 'f', 'Dark, crumbly silt loam', 'Thickness 10 to 20 cm'],
        ['Bw', 13, 53, '10YR 5/4', 'f', 'Weak peds, black iron and manganese lumps', 'Thickness 28 to 61 cm'],
        ['E', 53, 61, '10YR 7/1', 'f', 'Light gray, less clay', 'Thickness 5 to 10 cm'],
        ['Btx/E', 61, 127, '10YR 5/6', 'f', 'Brittle prisms with gray between them', 'Starts at 46 to 91 cm; 30 where eroded', 'seams'],
        ['Btx', 127, 152, '10YR 5/6', 'f', 'Slightly brittle, few clay films', 'Bottom below 203 cm', 'seams']] },
      { t: 'Somewhat poorly drained', s: 'Calloway', p: 'gray colors higher up, a fragipan near 79 cm.', look: 'gray in the B horizon, and black lumps of iron and manganese.', rg: [36, 97], h: [
        ['A', 0, 5, '10YR 4/2', 'f', 'Thin, dark, crumbly', 'Thickness 0 to 15 cm'],
        ['E', 5, 18, '10YR 5/2', 'f', 'Grayish, less clay', 'Thickness 0 to 20 cm'],
        ['Bt/E', 18, 51, '10YR 5/4', 'f', 'Brown with light gray spots, about 20%', 'Thickness 20 to 41 cm', 'mix'],
        ["E'g", 51, 79, '10YR 6/2', 'f', 'Gray, less clay, many black lumps', 'Thickness 0 to 30 cm'],
        ['Btx', 79, 155, '10YR 5/2', 'f', 'Brittle in about 75% of it', 'Starts at 36 to 97 cm', 'seams']] },
      { t: 'Poorly drained', s: 'Henry', p: 'gray from about 23 cm down, a fragipan near 79 cm.', look: 'gray (gleyed) soil right below the plowed A.', rg: [51, 91], h: [
        ['Ap', 0, 23, '10YR 5/3', 'f', 'Even color, sharp lower edge: plowed', 'Thickness 13 to 25 cm'],
        ['Eg', 23, 79, '10YR 5/1', 'f', 'Gray, with small lumps of iron oxide', 'Two Eg horizons, 33 to 69 cm together'],
        ['Btxg', 79, 127, '10YR 5/1', 'f', 'Gray, brittle, thick clay films', 'Starts at 51 to 91 cm', 'seams'],
        ['BCg', 127, 152, '10YR 5/2', 'f', 'Gray, weak peds', 'Thickness 25 to 51 cm'],
        ['C', 152, 229, '10YR 6/3', 'l', 'Massive silt: loess', 'Starts at 122 to more than 183 cm']] }] },
    { t: 'Cover', o: [
      { t: 'Plowed and eroded', p: 'the A and E wash away. The Bt is plowed at the surface.', look: 'sticky, browner soil at the surface, few crumbs.', rg: [95, 125], bar: 'the Bt now ends at', h: [
        ['Ap', 0, 15, '7.5YR 4/4', 'f', 'Bt clay mixed in by the plow', 'Clay at 8 to 15 cm: 22% slightly eroded, 25 to 36% severely or more', 'q'],
        ['Bt', 15, 107, '7.5YR 4/4', 'f', 'Clay films on the peds', 'Bottom rises 5 to 35 cm, the A and E that were lost'],
        ['C', 107, 203, '7.5YR 4/4', 'l', 'Massive silt loam: loess', 'Loess more than 122 cm thick']] },
      { t: 'Prairie grass', p: "a darker A. How much darker: can't tell here.", look: 'Munsell value 3 in the A horizon.', also: 'wetness, in the prairie soil this rests on.', h: [
        ['A', 0, 18, '10YR 3/2', 'f', 'Dark crumbs, many fine roots', "Arkansas prairie soil: value 3 to 5; dark ones under 18 cm. Near Memphis: can't tell", 'q'],
        ['E', 18, 31, '10YR 4/3', 'f', 'Drawn as in the Memphis soil', "Can't tell if it would form"],
        ['Bt', 31, 130, '7.5YR 4/4', 'f', 'Clay films on the peds', "Drawn as in the Memphis soil. Can't tell the change"],
        ['C', 130, 203, '7.5YR 4/4', 'l', 'Massive silt loam: loess', 'Drawn as in the Memphis soil']] }] },
    { t: 'Time', o: [
      { t: '20 years', p: 'an A horizon on almost unchanged loess.', look: 'darker crumbs at the top, and no B horizon.', h: [
        ['A', 0, 6, '10YR 4/3', 'f', 'Darker, with crumbs and roots', 'Formed within 4 to 20 years on mine soils in Virginia. Thickness drawn is not measured', 'q'],
        ['C', 6, 203, '10YR 5/4', 'l', 'Loess with its carbonate and shells', 'Carbonate leached only 0.8 to 1.6 cm (model)', 'shells']] },
      { t: '2,100 years', p: 'a thin A and a weak B, 75 to 100 cm deep in all.', look: 'weak peds, and only a few clay films.', also: 'parent material. The dated soil began acid.', rg: [75, 100], h: [
        ['A', 0, 6, '10YR 4/2', 'f', 'Thin and dark', 'Thickness drawn is not measured', 'q'],
        ['Bw/Bt', 6, 88, '10YR 4/4', 'f', 'Few clay films. Bw on slopes, weak Bt on top', 'Bottom at 75 to 100 cm (West Virginia mound)'],
        ['C', 88, 203, '10YR 5/4', 'l', 'Loess. Carbonate leaves first', 'Carbonate gone to 86 to 164 cm (model)', 'shells']] },
      { t: '75,000 to 95,000 years', p: "a thicker, redder Bt with more clay. Depth: can't tell.", look: 'redder color, more clay, lower pH.', also: 'climate. It changed during that time.', h: [
        ['A', 0, 10, '10YR 4/2', 'f', 'Drawn as in the Memphis soil', 'Not measured'],
        ['E', 10, 23, '10YR 4/3', 'f', 'Drawn as in the Memphis soil', 'Not measured'],
        ['Bt', 23, 200, '5YR 4/4', 'f', 'More clay, and more of it kaolinite', 'Thicker than today. Depth and color are not measured', 'q']] }] }];
  const HELD = ['sediment', 'slope', 'wetness', 'cover', 'time'];      // said on the screen, so that only one thing changes
  const START = { t: 'Start: Memphis', h: MEMPHIS };
  const U = u => `<a href="${u}" target="_blank" rel="noopener">${u.replace(/^https:\/\/(www\.)?/, '')}</a>`;
  const ABOUT = [
    ['How to read it', '<b>Left:</b> the Memphis soil. Loess, gentle ridge, well drained, forest, 9,000 to 16,000 years.', '<b>Right:</b> a prediction for one changed factor. Tap a horizon to read it. Tap again for the next one down.', 'Depths under erosion are the Memphis soil with its A and E gone. The <b>white bar</b> shows how much a depth varies. A <b>dashed edge</b> means that nobody measured that depth.'],
    ['It is a prediction', 'Each named soil is a real soil that differs mostly in that factor. Its depths come from one described profile; its ranges cover the series.', 'Real soils often differ in more than one factor. Then the screen says so.', 'Only an auger or a bank can show what is here.'],
    ['Held the same', 'Climate is the fifth factor. It stays the same here, because Memphis has one climate.', 'In wet soils the fragipan also holds water up. So wetness is partly a result of the soil, not only a cause.', 'Loring, Grenada and Calloway differ by water. They are not proven steps in time.'],
    ['Laid down or formed', 'A <b>layer</b> was laid down by wind or water. Look for thin beds, or a sharp change in grain size.', 'A <b>horizon</b> formed in place. Look for clay films, peds, roots, or color that follows the land surface.', 'Both can be true: a Bt can form in an old layer of sand.'],
    ['Sources: soils', 'USDA official series descriptions, opened Dec 27, 2026: Memphis, Smithdale, Lexington, Collins, Sharkey, Natchez, Loring, Grenada, Calloway, Henry, Dewitt.', U('https://github.com/ncss-tech/OSDRegistry'), 'Inches were turned into centimeters.', 'Fragipan seams: Lindbo and others 1995 (abstract).' + U('https://doi.org/10.2136/sssaj1995.03615995005900020032x')],
    ['Sources: cover', 'Clay on eroded Memphis soil, Fayette County, Tennessee: Sutarman 1991, thesis.' + U('https://trace.tennessee.edu/handle/20.500.14382/43331'), 'Prairie: the Dewitt series, eastern Arkansas. It is poorly drained, so it is not a clean comparison. No forest and prairie pair on loess near Memphis was found.'],
    ['Sources: time', '20 years: Daniels and others 2004 (abstract). Mine soils, not loess.' + U('https://doi.org/10.21000/JASMR04010421'), '2,100 years: Cremeens 1995 (abstract). A silty, acid mound.' + U('https://doi.org/10.2136/sssaj1995.03615995005900050026x'), '75,000 years or more: Schumacher and others 1987 (abstract). Loess in Louisiana.' + U('https://doi.org/10.2136/sssaj1987.03615995005100040034x')],
    ['Sources: age and carbonate', 'Loess stopped falling 16,000 to 9,000 years ago, as in Projected soil change.', 'Climate changed over the last 80,000 years: Markewich and others 2011 (abstract).' + U('https://doi.org/10.1130/B30208.1'), 'Flood plain soils, under 5,400 years: Aslan and Autin 1998 (abstract).', 'Leaching depth is a model amount, for loess: 0.41 to 0.78 mm a year. Projected soil change uses the same rates.', 'Goddéris and others 2013: the Mississippi Valley, and Helena, Arkansas.' + U('https://bg.copernicus.org/articles/10/135/2013/')]];
  const CSS = `#howformed{background:#121212;color:#f5f5f5;display:flex;flex-direction:column;overflow:hidden;touch-action:manipulation;font-size:15px;line-height:1.3;z-index:40;padding:env(safe-area-inset-top,0px) 0 env(safe-area-inset-bottom,0px);-webkit-user-select:none;user-select:none}
#howformed button{background:none;border:0;min-height:44px;color:#d6d6d6;font-family:inherit;padding:0}#howformed .h{flex:none;display:flex;align-items:center;padding:4px 4px 0 16px}#howformed .h div{flex:1;min-width:0}#howformed .h b,#howformed .h small{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}#howformed .h b{font-size:min(18px,4.8vw);font-weight:600}#howformed .h small{color:#a3a3a3;font-size:13px}#howformed .h button{position:relative;right:auto;top:auto;flex:none;width:44px;height:44px;font-size:26px;line-height:1}#howformed .h .i{font:italic 600 20px Georgia,serif}
#howformed .h button::after{inset:0}
#howformed .g{flex:none;display:flex;align-items:center;padding:0 12px}#howformed .g div{flex:1;min-width:0;text-align:center}#howformed .g b,#howformed .g small{display:block;white-space:nowrap;font-weight:600}#howformed .g small{color:#a3a3a3;font-size:12px;font-weight:400}#howformed .g button{flex:none;width:52px;font-size:26px;line-height:1}
#howformed .c{flex:1;min-height:0;position:relative}#howformed canvas{position:absolute;left:0;top:0;width:100%;height:100%;display:block}
#howformed .s{flex:none;padding:4px 16px 0;height:118px;overflow:hidden}#howformed .s p{margin:0 0 4px;font-size:14px;line-height:1.28;color:#dcdcdc}#howformed .s p:first-child{font-size:15px;color:#fff}#howformed .s .m{color:#b0b0b0;font-size:13px}@media(max-width:350px){#howformed .g small{font-size:10.5px}#howformed .s p,#howformed .s p:first-child{font-size:13px;margin-bottom:3px}#howformed .s .m{font-size:12px}#howformed .a p{font-size:14px;margin-bottom:9px}}
#howformed .n{flex:none;display:flex;border-top:1px solid rgba(255,255,255,.14)}#howformed .n button{flex:1;height:50px;font-size:14px}#howformed .n button[aria-pressed=true]{color:#fff;font-weight:600;box-shadow:inset 0 2px #fff}
#howformed .a{flex:1;min-height:0;padding:4px 16px;overflow:hidden}#howformed .a h2{margin:0 0 10px;font-size:18px}#howformed .a p{margin:0 0 12px;font-size:15px;line-height:1.42}#howformed .a a{color:#fff;display:block;font-size:13px;padding:6px 0;overflow-wrap:anywhere}#howformed .p{flex:none;display:flex;justify-content:center;align-items:center;gap:18px;color:#a3a3a3;height:50px}#howformed .p button{width:56px;font-size:26px}#howformed .p button:disabled{opacity:.25}#howformed [hidden]{display:none!important}`;
  let st = { f: 0, o: F.map(() => 0), view: 'h', sel: null };      // kept while the page is open, so Cut one link can come back to the same choice
  let p = null, page = -1, mapped = '';
  const opt = () => F[st.f].o[st.o[st.f]], esc = app.esc || (s => s), $ = s => p.el.querySelector(s), has = id => !!(app.has && app.has(id));
  const cols = () => [START, opt()], KIND = { f: 'Formed in place', l: 'Laid down', b: 'Laid down as a second sediment, then a horizon formed in it' };

  function here() {      // the mapped soil here, only to open on the factor that leads to it
    try { const e = app.eye, m = e && app.muAt && app.muAt(e.x, e.y), c = m && m.comps && m.comps[0]; return c && c.n ? String(c.n) : ''; } catch { return ''; }
  }
  function text() {
    const o = opt(), s = $('.s'); let t;
    if (st.sel) { const h = cols()[st.sel[0]].h[st.sel[1]], q = h[7] === 'q'; t = [`<b>${esc(h[0])}</b>, ${h[1]} to ${h[2] >= DEEP ? DEEP + ' cm or more' : h[2] + ' cm'}${q ? ' (not measured)' : ''}`, `${KIND[h[4]]}. Look for: ${low(h[5])}.`]; t.push(`<span class="m">${esc(h[6])}.</span>`); }
    else if (st.view === 'o') { const a = k => o.h.filter(h => h[4] === k).map(h => h[0]).filter((v, i, l) => l.indexOf(v) === i).join(', '), f = a('f'), l = a('l'), b = a('b'); t = [`<b>Prediction:</b> formed in place: ${f || 'none'}.`, l ? `Laid down: ${l}. Look for thin beds or massive sediment.` : b ? `Both: ${b}. Sand laid down first, then a horizon formed in it.` : 'The laid down sediment, unchanged, lies deeper than this.']; if (l && b) t.push(`Both: ${b}.`); t.push('<span class="m">Tap a horizon for its sign.</span>'); }
    else { t = [`<b>Prediction:</b> ${o.p}`, `<b>Look for:</b> ${o.look}`]; const m = o.also ? `Also differs: ${o.also}` : o.rg ? `White bar: ${o.bar || 'the fragipan starts at'} ${o.rg[0]} to ${o.rg[1]} cm${o.bar && o.bar.includes('loess') ? ' thick' : ''}.` : ''; if (m) t.push(`<span class="m">${m}</span>`); }
    s.innerHTML = t.map(x => `<p>${x}</p>`).join('');
  }
  const low = s => /^(A |Bt|C1|E )/.test(s) ? s : s[0].toLowerCase() + s.slice(1);
  function geo() { const c = $('canvas'), W = c.clientWidth, H = c.clientHeight, top = 22, l = 38, gap = 14, r = 16, w = (W - l - gap - r) / 2; return { c, W, H, top, k: (H - top - 6) / DEEP, x: [l, l + w + gap], w }; }
  function draw() {
    if (!p || page >= 0) return; const g0 = geo(), { c, W, H, top, k, x, w } = g0; if (!W || !H) return; const d = Math.min(3, self.devicePixelRatio || 1); c.width = Math.round(W * d); c.height = Math.round(H * d);
    const g = c.getContext('2d'); g.scale(d, d); const font = (s, b) => { g.font = `${b ? 600 : 400} ${s}px Inter,'Helvetica Neue',Helvetica,Arial,sans-serif`; };
    g.textBaseline = 'middle'; font(11); g.fillStyle = '#a3a3a3'; g.textAlign = 'right';
    for (let z = 0; z <= DEEP; z += 50) { const y = top + z * k; g.fillText(z ? z : '0 cm', x[0] - 6, Math.min(H - 6, Math.max(top + (z ? 0 : 5), y))); g.fillRect(x[0] - 4, y - .5, 4, 1); }
    const T = ['Start: Memphis', opt().s ? `Predicted: ${opt().s}` : 'Predicted']; g.textAlign = 'left'; font(13, 1); g.fillStyle = '#fff'; T.forEach((t, i) => g.fillText(t, x[i], 11, w));
    cols().forEach((q, i) => {
      const X = x[i]; let end = 0; g.save(); g.beginPath(); g.rect(X, top, w, DEEP * k); g.clip();
      for (const h of q.h) { const y = top + h[1] * k, hh = (h[2] - h[1]) * k; end = h[2]; g.fillStyle = st.view === 'o' ? h[4] === 'l' ? '#b3935f' : '#3f6f8f' : RGB[h[3]]; g.fillRect(X, y, w, hh + .6); marks(g, h, X, y, w, hh); }
      if (end < DEEP) { const y = top + end * k; g.fillStyle = '#1e1e1e'; g.fillRect(X, y, w, H); if (H - y > 26) { font(11); g.fillStyle = '#a3a3a3'; g.fillText('not described', X + 8, y + 12, w - 12); } }
      g.lineWidth = 1; for (const h of q.h.slice(0, -1)) { g.strokeStyle = 'rgba(0,0,0,.55)'; g.setLineDash(h[7] === 'q' ? [5, 4] : []); if (h[7] === 'q') g.strokeStyle = '#fff'; const y = top + h[2] * k; g.beginPath(); g.moveTo(X, y); g.lineTo(X + w, y); g.stroke(); } g.setLineDash([]);
      let last = -99; font(12, 1); for (const h of q.h) { const a = top + h[1] * k, b = top + Math.min(DEEP, h[2]) * k, y = (a + b) / 2; if (b - a < 9 || y - last < 12.5) continue; last = y; const t = st.view === 'o' && w > 120 ? `${h[0]}  ${h[4] === 'f' ? 'formed' : h[4] === 'l' ? 'laid down' : 'both'}` : h[0], tw = Math.min(w - 22, g.measureText(t).width); g.fillStyle = 'rgba(0,0,0,.5)'; g.fillRect(X + 5, y - 6, tw + 8, 12); g.fillStyle = '#fff'; g.fillText(t, X + 9, y + .5, w - 24); }
      g.restore();
      if (st.sel && st.sel[0] === i) { const h = q.h[st.sel[1]], y = top + h[1] * k, b = top + Math.min(DEEP, h[2]) * k; g.strokeStyle = '#ffd34d'; g.lineWidth = 3; g.strokeRect(X + 1, y + 1, w - 2, Math.max(3, b - y - 2)); }
    });
    const r = opt().rg; if (r && st.view === 'h') { const X = x[1] + w + 7, a = top + r[0] * k, b = top + r[1] * k; g.strokeStyle = '#fff'; g.lineWidth = 2; g.beginPath(); g.moveTo(X - 4, a); g.lineTo(X + 4, a); g.moveTo(X, a); g.lineTo(X, b); g.moveTo(X - 4, b); g.lineTo(X + 4, b); g.stroke(); }
  }
  function marks(g, h, X, y, w, hh) {      // simple signs, not to scale; the same every time
    const m = h[7]; if (!m || m === 'q') return; g.save(); g.beginPath(); g.rect(X, y, w, hh); g.clip(); let r = 7; const rnd = () => (r = r * 16807 % 2147483647) / 2147483647; for (let i = 0; i < 5; i++) rnd();
    if (m === 'beds') { g.strokeStyle = 'rgba(255,240,210,.45)'; g.lineWidth = 1; for (let a = 3; a < hh; a += 5) { g.beginPath(); g.moveTo(X, y + a); g.lineTo(X + w, y + a + rnd() * 1.5); g.stroke(); } }
    if (m === 'seams') { g.fillStyle = 'rgba(190,185,176,.85)'; for (let a = X + 10; a < X + w; a += 24 + rnd() * 12) { g.beginPath(); g.moveTo(a - 3, y); g.lineTo(a + 3, y); g.lineTo(a + 1, y + hh); g.lineTo(a, y + hh); g.fill(); } }
    if (m === 'mix') { g.fillStyle = 'rgba(188,171,150,.8)'; for (let i = 0; i < w * hh / 160; i++) { g.beginPath(); g.ellipse(X + rnd() * w, y + rnd() * hh, 4, 2.4, 0, 0, 7); g.fill(); } }
    if (m === 'sand') { g.fillStyle = 'rgba(255,225,170,.5)'; for (let i = 0; i < w * hh / 60; i++) g.fillRect(X + rnd() * w, y + rnd() * hh, 1.6, 1.6); }
    if (m === 'shells') { g.fillStyle = 'rgba(255,255,255,.85)'; for (let i = 0; i < w * hh / 420; i++) { g.beginPath(); g.arc(X + rnd() * w, y + rnd() * hh, 1.7, 0, 7); g.fill(); } }
    g.restore();
  }
  function tap(e) {
    const g = geo(), b = g.c.getBoundingClientRect(), X = e.clientX - b.left, z = (e.clientY - b.top - g.top) / g.k, i = X < g.x[1] - 7 ? 0 : 1, H = cols()[i].h.filter(h => h[1] < DEEP); let j = H.findIndex(h => z < h[2]); if (z < -4) { st.sel = null; } else { if (j < 0) j = H.length - 1; const s = st.sel; if (s && s[0] === i && st.hit != null && Math.abs(st.hit - z) * g.k < 14) j = (s[1] + 1) % H.length; st.sel = [i, j]; st.hit = st.hit != null && s && s[0] === i && Math.abs(st.hit - z) * g.k < 14 ? st.hit : z; }
    text(); draw();
  }
  function step(d, what) {
    if (what === 'f') st.f = (st.f + d + F.length) % F.length; else { const n = F[st.f].o.length; st.o[st.f] = (st.o[st.f] + d + n) % n; } st.sel = null; st.hit = null; paint();
  }
  function paint() {
    const f = F[st.f], o = opt(), n = f.o.length; $('.ft').innerHTML = `${f.t}<small>held: ${HELD.filter((h, i) => i !== st.f && !(o.also || '').split('.')[0].replace('parent material', 'sediment').includes(h)).join(', ')}</small>`; $('.ot').innerHTML = `${o.t}<small>${n > 1 ? `change ${st.o[st.f] + 1} of ${n}` : 'one change'}</small>`;
    p.el.querySelectorAll('.og button').forEach(b => { b.style.visibility = n > 1 ? '' : 'hidden'; }); p.el.querySelectorAll('.n [data-v]').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === st.view)); text(); draw();
  }
  function about(n) {
    page = n; const on = n >= 0; ['.fg', '.og', '.c', '.s', '.n'].forEach(q => { $(q).hidden = on; }); $('.a').hidden = $('.p').hidden = !on; $('.i').setAttribute('aria-pressed', on); if (!on) return paint();
    const a = ABOUT[n]; $('.a').innerHTML = `<h2>${a[0]}</h2>` + a.slice(1).map(t => `<p>${t}</p>`).join(''); $('.p span').textContent = `${n + 1} of ${ABOUT.length}`; $('.pb').disabled = !n; $('.pn').disabled = n === ABOUT.length - 1;
  }
  return {
    open(o = {}) {
      if (!document.getElementById('howformed-css')) { const s = document.createElement('style'); s.id = 'howformed-css'; s.textContent = CSS; document.head.append(s); }
      mapped = here(); if (!o.keep) { st = { f: 0, o: F.map(() => 0), view: 'h', sel: null }; const want = String(o.soil || mapped).toLowerCase(); F.forEach((f, i) => f.o.forEach((q, j) => { if (q.s && q.s.toLowerCase() === want) { st.f = i; st.o[i] = j; } })); }
      page = -1; let ro = null; const me = app.full('how it formed', () => { if (ro) ro.disconnect(); if (p === me) p = null; }); p = me; const el = me.el; el.id = 'howformed';
      const known = mapped && (mapped.toLowerCase() === 'memphis' || F.some(f => f.o.some(q => q.s && q.s.toLowerCase() === mapped.toLowerCase())));
      el.innerHTML = `<div class="h"><div><b>How it formed</b><small>${known ? `Soil map here: ${esc(mapped)}` : 'Change one factor'}</small></div><button class="i" aria-label="About and sources">i</button><button class="x" aria-label="Close">&times;</button></div>
<div class="g fg"><button aria-label="Previous factor">&lsaquo;</button><div><b class="ft"></b></div><button aria-label="Next factor">&rsaquo;</button></div><div class="g og"><button aria-label="Previous change">&lsaquo;</button><div><b class="ot"></b></div><button aria-label="Next change">&rsaquo;</button></div>
<div class="c"><canvas role="img" aria-label="Two soil profiles, Memphis and the predicted soil"></canvas></div><div class="s" aria-live="polite"></div><div class="a" hidden></div><div class="p" hidden><button class="pb" aria-label="Previous page">&lsaquo;</button><span></span><button class="pn" aria-label="Next page">&rsaquo;</button></div>
<div class="n"><button data-v="h">Horizons</button><button data-v="o">Laid down or formed</button>${has('cutlink') ? '<button class="cl">Cut one link</button>' : ''}${has('floodlayers') ? '<button class="fl">Flood layers</button>' : ''}</div>`;
      const fb = el.querySelectorAll('.fg button'), ob = el.querySelectorAll('.og button'); fb[0].onclick = () => step(-1, 'f'); fb[1].onclick = () => step(1, 'f'); ob[0].onclick = () => step(-1); ob[1].onclick = () => step(1);
      el.querySelector('.x').onclick = () => page >= 0 ? about(-1) : me.close(); el.querySelector('.i').onclick = () => about(page >= 0 ? -1 : 0); el.querySelector('.pb').onclick = () => about(Math.max(0, page - 1)); el.querySelector('.pn').onclick = () => about(Math.min(ABOUT.length - 1, page + 1));
      el.querySelectorAll('.n [data-v]').forEach(b => { b.onclick = () => { st.view = b.dataset.v; st.sel = null; st.hit = null; paint(); }; }); el.querySelector('canvas').onclick = tap;
      const fl = el.querySelector('.fl'); if (fl) fl.onclick = () => app.tool('floodlayers', { back: () => app.tool('formed', { keep: true }) }); const cl = el.querySelector('.cl'); if (cl) cl.onclick = () => { const s = opt().s, q = { back: () => app.tool('formed', { keep: true }) }; if (s) q.soil = s.toUpperCase(); app.tool('cutlink', q); };
      if (self.ResizeObserver) { ro = new ResizeObserver(() => draw()); ro.observe(el.querySelector('.c')); } paint();
    },
    data: { start: START, factors: F, about: ABOUT }      // for tests
  };
};
