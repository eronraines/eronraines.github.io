// Split the grain: a cube is cut in half along each side, again and again, and its surface doubles each time. Terrafirmalog module, README.md beside it.
(self.soilMods = self.soilMods || {}).grain = app => {
  const TOP = 14, small = () => self.innerHeight < 600; let k = 0;      // k = number of splits, from a 2 mm cube
  const side = k => 2 / 2 ** k, gram = k => 6 / (2.65 * side(k) * 1000);      // mm; m2 per gram = 6 / (density x side), a model for cubes
  const kind = mm => mm > .05 ? 'sand' : mm >= .002 ? 'silt' : 'clay', len = mm => mm >= .1 ? `${+mm.toPrecision(2)} mm` : `${+(mm * 1000).toPrecision(2)} µm`;
  const big = n => n < 1e4 ? n.toLocaleString('en-US') : n < 1e6 ? `${+(n / 1e3).toPrecision(2)} thousand` : n < 1e9 ? `${+(n / 1e6).toPrecision(2)} million` : n < 1e12 ? `${+(n / 1e9).toPrecision(2)} billion` : `${+(n / 1e12).toPrecision(2)} trillion`;
  const m2 = v => v < .01 ? `${+(v * 1e4).toPrecision(2)} cm²` : `${+v.toPrecision(2)} m²`;
  const INFO = `<p><b>What it shows.</b> Cutting a cube in half along each side makes 8 cubes. The weight stays the same and the surface doubles.</p>
<p><b>Why it matters.</b> Water and nutrients are held on surfaces, so the finest grains control most of what a soil can hold.</p>
<p><b>A model.</b> Real grains are not cubes. The surface of 1 gram is 6 / (density × side), with a density of 2.65 g/cm³. Size limits are USDA’s: sand 2 to 0.05 mm, silt 0.05 to 0.002 mm, clay under 0.002 mm.</p>
<p><b>Real clay</b> is made of thin plates, so it has far more surface than a cube of the same width. Measured with nitrogen gas, per gram: kaolinite 10 to 24 m², montmorillonite 32 to 97 m² (<a href="https://www.agry.purdue.edu/cjohnston/sourceclays/chem.htm" target="_blank" rel="noopener">Source Clays, Purdue</a>). Nitrogen does not get between the layers of montmorillonite. Counting those inner surfaces, expanding clays reach up to 810 m² (<a href="https://eprints.nwisrl.ars.usda.gov/id/eprint/734/1/587.pdf" target="_blank" rel="noopener">Carter and others 1986</a>).</p>`;
  function cube(k) {      // up to 16 pieces along a side are drawn; after that the picture moves in on one piece
    const z = Math.max(0, k - 4), n = 2 ** Math.min(k, 4), s = 74, cx = 100, cy = 8, a = [s * .866, s * .5], pt = (u, v, f) => f === 0 ? [cx + (u - v) * a[0], cy + (u + v) * a[1]] : f === 1 ? [cx - a[0] + u * a[0], cy + a[1] + u * a[1] + v * s] : [cx + a[0] - u * a[0], cy + a[1] + u * a[1] + v * s];
    const gap = n === 1 ? 0 : .1; let h = ''; const col = ['#c79a6b', '#a57a4f', '#83603d'];
    for (let f = 0; f < 3; f++) { let d = ''; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const q = [[i, j], [i + 1 - gap, j], [i + 1 - gap, j + 1 - gap], [i, j + 1 - gap]].map(p => pt(p[0] / n, p[1] / n, f).map(v => v.toFixed(1)).join(' ')); d += `M${q.join('L')}z`; } h += `<path d="${d}" fill="${col[f]}"/>`; }
    return `<svg viewBox="0 0 200 172" style="display:block;width:100%;height:${small() ? 118 : 158}px" role="img" aria-label="A cube cut into smaller cubes">${h}<text x="100" y="169" text-anchor="middle" fill="#c9c9c9" font-size="11">${z ? `Zoomed in: this block is ${len(side(z))} wide` : 'This block is 2 mm wide'}</text></svg>`;
  }
  function show() {
    const s = side(k), t = (a, b, c) => `<div class="tile"><small>${a}</small><b>${b}</b>${c ? `<span>${c}</span>` : ''}</div>`;
    app.sheetUp('split the grain', { t: 'Split the grain', s: k ? `Cut ${k} time${k > 1 ? 's' : ''}: ${big(8 ** k)} pieces` : 'One grain of very coarse sand', tall: true, info: INFO, me: show, body: `${cube(k)}<div class="tiles">${t('Each piece', `${len(s)}, ${kind(s)}`)}${t('Surface', k ? `${big(2 ** k)} times` : 'start')}${`<div class="tile" style="grid-column:1/3"><small>Surface of 1 gram, model</small><b>${m2(gram(k))}</b></div>`}</div>`, bar: [['Start over', () => { k = 0; show(); }], ['Real clay', real], ['Split', () => { if (k >= TOP) return real(); k++; show(); }, false, true]] });
  }
  const real = () => app.sheetUp('split the grain', { t: 'Real clay', s: 'Surface of 1 gram, measured', back: show, tall: small(), info: INFO, me: real, body: app.fact('Kaolinite', '10 to 24 m²', 'Thin plates that do not swell') + app.fact('Montmorillonite, outside', '32 to 97 m²', 'Thinner plates') + app.fact('Expanding clay, inside too', 'up to 810 m²', 'Water gets between the layers') });
  return { open() { k = 0; show(); }, _: { side, gram, kind } };
};
