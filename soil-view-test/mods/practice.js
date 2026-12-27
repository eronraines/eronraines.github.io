/* Terrafirmalog: "Practice samples". A Memphis soil as USDA described it: read the signs, name two horizons, then name the soil. Works anywhere, needs no place.
   Data: practice.json, made by build_practice.py from USDA official series descriptions. Nothing is kept: no answers, no counts, no log of what was right. */
(self.soilMods = self.soilMods || {}).practice = app => {
  const esc = app.esc, NAME = { A: 'A horizon', E: 'E horizon', Bw: 'Bw horizon', Bt: 'Bt horizon', Btg: 'Btg horizon', Btx: 'Btx horizon', Bg: 'Bg horizon', Bss: 'Bss horizon', C: 'C horizon', Cg: 'Cg horizon' };
  // Short reasons, after the Soil Survey Manual, chapter 3, pages 95 to 105
  const WHY = { A: 'It formed at the surface.', Bw: 'Soil structure has formed, and no clay films are listed.', Bt: 'Silicate clay has collected here.', Btg: 'Clay has collected, and the gray says that iron was reduced.', Btx: 'It is brittle. This is a fragipan.', Bg: 'It has soil structure, and the gray says that iron was reduced.', Bss: 'Clay that shrinks and swells has slid along these faces.', C: 'It has no soil structure. Soil formation has changed it little.', Cg: 'It has no soil structure, and the gray says that iron was reduced.' };
  const HINT = { A: 'Look at the top, and at the shape of the pieces.', Bw: 'Look for structure without clay films.', Bt: 'Look for clay films.', Btg: 'Look at the color, and for clay films.', Btx: 'Look for a brittle horizon.', Bg: 'Look at the color.', Bss: 'Look for slickensides.', C: 'Look for a horizon without structure.', Cg: 'Look at the color and the structure.' };
  const FOUR = { A: ['A', 'Bw', 'Bt', 'C'], Bw: ['A', 'Bw', 'Bt', 'C'], Bt: ['Bw', 'Bt', 'Btx', 'C'], Btg: ['A', 'Bw', 'Btg', 'Btx'], Btx: ['Bw', 'Bt', 'Btx', 'C'], Bg: ['A', 'Bt', 'Bg', 'C'], Bss: ['Bt', 'Btx', 'Bss', 'C'], C: ['A', 'Bw', 'Bt', 'C'], Cg: ['A', 'Bw', 'Btx', 'Cg'] };
  // soils whose signs here are too close to tell apart are never offered together
  const CLOSE = [['Grenada', 'Loring', 'Calloway'], ['Collins', 'Adler'], ['Waverly', 'Routon', 'Henry'], ['Natchez', 'Memphis'], ['Calloway', 'Henry']], near = (a, b) => CLOSE.some(q => q.includes(a) && q.includes(b));
  const INFO = `<p><b>Real descriptions.</b> Each sample is the typical profile in a USDA official soil series description. It was dug where the last page says, some in Mississippi or Louisiana. The words are USDA’s, shortened to the signs you need.</p>
<p>The colors are the Munsell colors of moist soil, turned into screen colors. A screen shows them only roughly. The spots show that other colors are there, not how they look.</p>
<p><b>Horizon names</b> follow the USDA <a href="https://www.nrcs.usda.gov/sites/default/files/2022-09/SSM-ch3.pdf" target="_blank" rel="noopener">Soil Survey Manual</a>, chapter 3. Text of the descriptions: <a href="https://github.com/ncss-tech/OSDRegistry" target="_blank" rel="noopener">USDA series descriptions</a>.</p>
<p>Your answers are not kept.</p>`;
  let D = null, left = [], s = null, at = 0, ask = [], step = 0, turn = 0, back0 = null, run = 0;
  const mix = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const low = () => self.innerHeight < 600 ? 225 : 300;
  // the profile, drawn to scale. Thin horizons are drawn a little thicker so a finger can hit them
  function column(names, on) {
    const H = low(), h = s.h, end = Math.min(h[h.length - 1].b, 160), top = h[0].a, q = h.filter(l => l.a < end).map(l => Math.max(26, (Math.min(l.b, end) - l.a) / (end - top) * H)), sum = q.reduce((a, b) => a + b, 0);
    return `<div style="flex:none;width:92px">${h.filter(l => l.a < end).map((l, i) => { const hh = Math.floor(q[i] * H / sum), light = parseInt(l.rgb.slice(1, 3), 16) > 135; let dots = '', r = 7 * i + 3; for (const [c, n] of l.spots) for (let k = 0; k < n * 3; k++) { r = (r * 73 + 41) % 997; const x = 6 + r % 80; r = (r * 73 + 41) % 997; dots += `<ellipse cx="${x}" cy="${3 + r % Math.max(4, hh - 6)}" rx="${2 + n}" ry="2.5" fill="${c}"/>`; }
      return `<button data-l="${i}" aria-label="Horizon ${i + 1}" aria-pressed="${on === i}" style="display:block;position:relative;width:92px;height:${hh}px;padding:0;border:0;border-bottom:1px solid rgba(0,0,0,.45);border-radius:0;background:${l.rgb};overflow:hidden;${on === i ? 'box-shadow:inset 0 0 0 3px #fff' : ''}"><svg width="92" height="${hh}" style="position:absolute;left:0;top:0" aria-hidden="true">${dots}</svg><b style="position:relative;font-size:14px;padding:1px 5px;border-radius:6px;background:${light ? 'rgba(255,255,255,.75)' : 'rgba(0,0,0,.6)'};color:${light ? '#111' : '#fff'}">${names ? esc(l.n) : i + 1}</b></button>`; }).join('')}</div>`;
  }
  const depth = l => `${l.a} to ${l.b} cm`, signs = l => { const sm = self.innerHeight < 520, p = `class="note" style="margin:${sm ? 2 : 4}px 0;line-height:1.${sm ? 18 : 25}${sm ? ';font-size:13px' : ''}"`; return `<b style="font-size:15px">${depth(l)}</b><p ${p}>${esc(l.head)}.</p>${l.signs.map(t => `<p ${p}>${esc(t[0].toUpperCase() + t.slice(1))}</p>`).join('')}`; };
  const page = (name, o, names, on, right, tap) => app.sheetUp(name, { tall: true, info: INFO, ...o, body: `<div style="display:flex;gap:12px">${column(names, on)}<div style="flex:1;min-width:0">${right}</div></div>`, on: el => { el.querySelectorAll('[data-l]').forEach(b => b.onclick = () => tap(+b.dataset.l)); el.querySelectorAll('[data-o]').forEach(b => b.onclick = () => o.pick(+b.dataset.o)); } });
  const list = q => q.map((t, i) => `<button class="pick" data-o="${i}"><b style="font-size:16px">${esc(t[0])}</b>${t[1] ? `<small style="display:block;line-height:1.2">${esc(t[1])}</small>` : ''}</button>`).join('');
  function look() { const q = ask[step]; page('practice', { t: 'Practice sample', s: 'Tap each horizon and read its signs', back: back0, me: look, bar: [[self.innerWidth < 350 ? 'Next' : 'Next horizon', () => { at = (at + 1) % s.h.filter(l => l.a < 160).length; look(); }], [step < ask.length ? `Name horizon ${q + 1}` : 'Name the soil', () => step < ask.length ? name() : soil(), false, true]] }, false, at, signs(s.h[at]), i => { at = i; look(); }); }
  function name() {
    const i = ask[step], l = s.h[i], o = FOUR[l.c].map(c => [NAME[c]]); at = i;
    page('practice name', { t: `What is horizon ${i + 1}?`, s: run < 2 ? HINT[l.c] : depth(l), back: look, me: name, pick: k => told(FOUR[l.c][k] === l.c, l) }, false, i, list(o), k => { at = k; look(); });
  }
  function told(ok, l) { step++; page('practice told', { t: ok ? 'Yes' : 'Not this one', s: `USDA calls it ${l.n}`, me: () => { step--; told(ok, l); }, bar: [['Go on', () => step < ask.length ? (at = ask[step], look()) : look(), false, true]] }, false, s.h.indexOf(l), `<b style="font-size:16px">${NAME[l.c]}</b><p class="note">${WHY[l.c]}</p><p class="note">The sign: ${esc(l.why)}.</p>`, () => {}); }
  function soil() {
    if (!s.four) { const o = []; for (const q of mix(D.soils)) if (o.length < 3 && q !== s && !near(q.id, s.id) && q.key !== s.key && !o.some(e => e.key === q.key)) o.push(q); s.four = mix([s, ...o]); }
    page('practice soil', { t: 'Which soil is it?', s: 'Match the signs to the soil', back: look, me: soil, pick: k => end(s.four[k] === s) }, false, -1, list(s.four.map(q => [q.id, q.key])), k => { at = k; look(); });
  }
  function end(ok) { page('practice end', { t: ok ? `Yes, ${s.id}` : `It is ${s.id}`, me: () => end(ok), bar: [['Next sample', next, false, true]] }, true, -1, `<p class="note">${esc(s.say)}</p><p class="note">USDA dug this profile in ${esc(s.at)}.</p>`, () => {}); }
  function next() {
    if (!left.length) left = mix(D.soils.map((q, i) => i)); const i = left.pop(); s = { ...D.soils[i] }; at = 0; step = 0; run++;
    // two horizons to name, of two kinds, the most telling ones first
    const rank = ['Btx', 'Bss', 'Btg', 'Bt', 'Bg', 'Cg', 'Bw', 'C', 'A'], q = s.h.map((l, k) => [l.c, k]).filter(e => e[0] && s.h[e[1]].a < 150).sort((a, b) => rank.indexOf(a[0]) - rank.indexOf(b[0]) || a[1] - b[1]); ask = q.filter((e, k) => q.findIndex(f => f[0] === e[0]) === k).slice(0, 2).map(e => e[1]).sort((a, b) => a - b); look();
  }
  return { async open(o) {
    back0 = o && o.back || null; run = 0; const t = ++turn; if (!D) try { const r = await fetch('mods/practice.json', { cache: 'no-cache' }); if (!r.ok) throw 0; D = await r.json(); } catch (e) { return app.say('The samples did not load. Try again with a signal.', 5000); }
    if (t === turn) { left = []; next(); }
  }, _: { get s() { return s; }, get ask() { return ask; }, get step() { return step; }, near, get D() { return D; } } };
};
