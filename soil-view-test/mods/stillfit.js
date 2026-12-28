/* Terrafirmalog: "Which soils still fit?" (tool id stillfit). A second way into the Soil series key, with no hole needed.
   It starts with the land. Every layer keeps its real top and bottom, and a depth nobody reached never counts as "no".
   The survey and the slope stay hidden until the student opens them. Rules come from whichsoil.js (USDA descriptions).
   Answers stay in memory only. README, sources, tests: soil-ar/new-functions/23-which-soils-still-fit/README.md */
(self.soilMods = self.soilMods || {}).stillfit = app => {
'use strict';
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const AREAS = /^(TN157|TN047|TN167|MS033|AR035)$/;      // Shelby, Fayette, Tipton, DeSoto, Crittenden
const INF = Infinity;
// where the clayey soil ends, in cm, from the USDA descriptions. Infinity: no lower limit is given
const CAP = { Bowdre: [30, 51], Tunica: [51, 91], Sharkey: [102, INF], Roellen: [107, INF], Dowling: [71, INF] };
let R = null, E = null, last = '', log = [], shown = false;      // log: the changes since the list was last looked at
const fresh = () => ({ moved: '', place: '', swamp: '', surf: {}, layers: [], slope: null, survey: false });
// ---------- what the layers say. Each answer is the set of key codes that are still possible, or null when nobody could tell ----------
const cm = l => `${l.top} to ${l.bot} cm`, sorted = () => [...E.layers].sort((a, b) => a.top - b.top);
const reach = ok => { let at = 0; for (const l of sorted()) { if (l.top > at || !ok(l)) break; at = Math.max(at, l.bot); } return at; };      // how deep it is true without a gap, from the surface
const GRAY = /^g/, aHor = l => l.top === 0 && l.bot <= 25;      // the key looks for gray below the A horizon
const covered = (a, b, ok) => { let at = a; for (const l of sorted()) if (ok(l) && l.top <= at) at = Math.max(at, l.bot); return at >= b; };
const pans = () => { const out = []; for (const l of sorted()) { if (l.snap !== true) continue; const p = out[out.length - 1]; if (p && p.bot === l.top) { p.bot = l.bot; p.roots = p.roots || l.roots; p.slakes = p.slakes || l.slakes; } else out.push({ top: l.top, bot: l.bot, roots: l.roots, slakes: l.slakes }); } return out; };
const OBS = {
  place: () => E.place && E.place !== '?' ? { c: E.place, t: { u: 'Hill, ridge or high flat', c: 'Creek bottom', r: 'Mississippi floodplain' }[E.place] } : null,
  wet: () => E.swamp === 'y' ? { c: 'y', t: 'Swamp or old channel' } : E.swamp === 'n' ? { c: 'n', t: 'Not a swamp' } : null,
  dark: () => { const d = reach(l => l.color === 'dk'); if (d > 25) return { c: 'y', t: `Very dark to ${d} cm` }; const n = sorted().find(l => l.bot > d); return n && n.top === d && n.color && n.color !== 'dk' ? { c: 'n', t: d ? `Very dark to ${d} cm only` : 'Not very dark' } : null; },
  gray: () => {
    const L = sorted(), g = L.find(l => GRAY.test(l.color || '') && !aHor(l)), clear = reach(l => !!l.color && (!GRAY.test(l.color) || aHor(l)));
    if (!g) return clear < 25 ? null : { c: clear < 50 ? 'bc' : 'c', t: `No gray down to ${clear} cm` };
    const lo = Math.min(clear, g.top), hi = g.top; return { c: (lo < 25 ? 'a' : '') + (hi >= 25 && lo < 50 ? 'b' : '') + (hi >= 50 ? 'c' : ''), t: lo === hi ? `Gray starts at ${hi} cm` : `Gray starts between ${lo} and ${hi} cm` };
  },
  look: () => { const len = k => E.layers.filter(l => l.color === k).reduce((s, l) => s + Math.max(0, Math.min(50, l.bot) - Math.max(25, l.top)), 0); if (len('gm') > 12.5) return { c: 'm', t: 'Mostly gray above 50 cm' }; return len('gs') > 0 && covered(25, 50, l => l.color && l.color !== 'gx') ? { c: 's', t: 'Gray spots above 50 cm' } : null; },
  red: () => { const r = E.layers.find(l => l.color === 'rd' && l.bot > 20); if (r) return { c: 'y', t: `Red at ${cm(r)}` }; const n = E.layers.find(l => (l.color === 'br' || l.color === 'dk') && l.bot > 51); return n ? { c: 'n', t: `Not red at ${cm(n)}` } : null; },      // Smithdale: brown A and E horizons reach 51 cm at most
  pan: () => { const p = pans().find(q => q.top <= 100 && q.bot - q.top >= 15 && q.roots && q.slakes); if (p) return { c: 'y', t: `All four signs at ${cm(p)}` }; return covered(25, 100, l => l.snap === false) ? { c: 'n', t: 'Moist pieces bent, 25 to 100 cm' } : null; },
  sand: () => { const g = sorted().find(l => l.feel === 'g'), clear = reach(l => l.feel && l.feel !== 'g'); if (g) { const lo = Math.min(clear, g.top); return { c: (lo <= 20 ? 't' : '') + (g.top > 20 ? 'd' : '') + (g.top > 120 ? 'n' : ''), t: `Sandy from ${g.top} cm` }; } return clear > 20 ? { c: clear >= 120 ? 'n' : 'dn', t: `No sandy soil down to ${clear} cm` } : null; },
  shell: () => { const l = E.layers.find(q => q.shell && q.top <= 120); return l ? { c: 'y', t: `Shells or carbonate at ${cm(l)}` } : null; },
  strat: () => { const l = E.layers.find(q => q.thin); return l ? { c: 'y', t: `Thin layers at ${cm(l)}` } : null; },
};
const FEEL = { g: 'Sandy', f: 'Silty', s: 'Clayey' }, sub = () => sorted().filter(l => l.feel && l.bot > 25 && l.top < 100);
// the range of depths where the clayey soil can end. Clay still there at the bottom is only a lower limit
function clayEnd() { const L = sorted().filter(l => l.feel && l.bot > 25); if (!L.length) return null; const i = L.findIndex(l => l.feel !== 's'); if (i < 0) return [L[L.length - 1].bot, INF]; return [i ? L[i - 1].bot : 0, Math.max(25, L[i].top)]; }
const endText = c => c[1] === INF ? `Clayey down to ${c[0]} cm. Its end was not reached` : c[0] === c[1] ? `The clay ends at ${c[0]} cm` : c[0] ? `The clay ends between ${c[0]} and ${c[1]} cm` : c[1] > 25 ? `Not clayey at ${c[1]} cm` : 'Not clayey below 25 cm';
// property: name, how deep the soil must be seen to settle it (cm)
const PROP = { place: ['The land', 0], wet: ['Swamp or old channel', 0], feel: ['Texture below 25 cm', 26], cap: ['Depth of the clay', 102], dark: ['Very dark A horizon', 26], gray: ['First gray', 50], look: ['How gray', 50], red: ['Red color', 52], pan: ['Fragipan', 100], sand: ['Depth to sand', 120], shell: ['Shells or carbonate', 120], strat: ['Thin layers of alluvium', 100] };
// USDA: ponded Sharkey lies in old channels and backswamps, so a swamp does not rule it out
const codes = (s, k) => k === 'wet' && s.n === 'Sharkey' ? 'yn' : s.a[k];
function judge(s) {
  const out = []; const put = (k, st, t) => out.push({ k, st, t });
  for (const k of Object.keys(PROP)) {
    if (k === 'cap') { const c = CAP[s.n]; if (!c) continue; const e = clayEnd(); if (!e) put(k, 'open'); else if (e[1] < c[0] || e[0] > c[1]) put(k, 'no', endText(e)); else put(k, e[0] >= c[0] && e[1] <= c[1] ? 'fit' : 'open', endText(e)); continue; }
    if (!codes(s, k)) continue;
    if (k === 'feel') { if (CAP[s.n]) continue; const L = sub(), b = L.filter(l => !s.a.feel.includes(l.feel)); if (!L.length) put(k, 'open'); else { const u = b.length ? b : L; put(k, b.length ? 'no' : 'fit', u.map(l => `${FEEL[l.feel]} at ${cm(l)}`).join(', ')); } continue; }
    const o = OBS[k](); if (!o) { put(k, 'open'); continue; } const ok = [...o.c].filter(c => codes(s, k).includes(c)).length; put(k, !ok ? 'no' : ok === o.c.length ? 'fit' : 'open', o.t);
  }
  if (E.slope) put('slope', E.slope[0] > s.top || E.slope[1] < s.low ? 'no' : 'fit', slopeText());
  return out;
}
const slopeText = () => `Slope ${Math.round(E.slope[0])} to ${Math.round(E.slope[1])}%`, nameOf = k => k === 'slope' ? 'Slope' : PROP[k][0];
function sort() { const r = R.SOILS.map(s => { const j = judge(s); return { s, j, no: j.filter(q => q.st === 'no') }; }); return { all: r, fit: r.filter(q => !q.no.length), off: r.filter(q => q.no.length === 1) }; }
// the property that separates the most pairs of soils still on the list, and is not settled yet
function best(fit, max = INF) {
  let top = null; for (const k of Object.keys(PROP)) { if (k === 'wet' && E.place !== 'r' || k === 'place' && E.place || k === 'wet' && E.swamp || PROP[k][1] > max) continue; const left = fit.filter(r => r.j.some(q => q.k === k && q.st === 'open')); let n = 0;
    for (let i = 0; i < left.length; i++) for (let j = i + 1; j < left.length; j++) { const a = left[i].s, b = left[j].s; if (k === 'cap' ? CAP[a.n][0] > CAP[b.n][1] || CAP[b.n][0] > CAP[a.n][1] : ![...codes(a, k)].some(c => codes(b, k).includes(c))) n++; } if (n && (!top || n > top.n)) top = { k, n }; }
  return top && top.k;
}
const deepest = () => E.layers.reduce((m, l) => Math.max(m, l.bot), 0);
function hint(fit) { if (fit.length < 2) return ''; const d0 = deepest(); if (!d0 && !E.slope && E.place && E.place !== 'r') return 'Next, with no hole: the slope here.'; const k = best(fit, d0) || best(fit); if (!k) return 'Nothing here separates these. More than one answer is right.'; const [t, d] = PROP[k]; return `Would help most: ${t[0].toLowerCase() + t.slice(1)}.${d ? ` It needs soil seen to ${d === 26 ? 'below 25' : d === 102 ? 'past 1 m' : d === 52 ? 'below 51' : d}${d === 102 ? '' : ' cm'}.${deepest() < d ? ` You have ${deepest() ? `${deepest()} cm` : 'the surface only'}.` : ''}` : ''}`; }
// signs that are kept but never take a soil off the list
function signs() {
  const o = [], s = E.surf; for (const p of pans()) { if (OBS.pan()) break; const miss = [p.bot - p.top < 15 && '15 cm thick', !p.roots && 'almost no roots', !p.slakes && 'a dry piece slakes'].filter(Boolean); o.push(['A piece snaps', `At ${cm(p)}. One sign of a fragipan, not proof. Not seen: ${miss.join(', ')}.`]); }
  if (E.layers.some(l => l.milky)) o.push(['Milky water', 'The clay disperses. Sodium is one cause. Only a lab test can tell.']);
  if (s.pinch) o.push([`${FEEL[s.pinch]} at the surface`, 'This does not tell the texture below 25 cm.']); if (s.water) o.push(['Standing water', 'It shows water today. It does not show how long, or why.']); if (s.crack) o.push(['Open cracks', 'Clay that shrinks as it dries. Sharkey, Tunica and Roellen do this.']); if (s.cray) o.push(['Crayfish chimneys', 'The water table may come near the surface in the wet season.']);
  const f = sub(), kinds = [...new Set(f.map(l => l.feel))]; if (kinds.length > 1) o.push(['Two textures', `${f.map(l => `${FEEL[l.feel]} at ${cm(l)}`).join(', ')}. Both stay. Clay may have moved down, or the material changes.`]); return o;
}
// ---------- pages ----------
const INFO = `<p>This is an untested guide. Nobody has tried it in the field yet. A soil that is left still fits what you saw. That does not prove it.</p><p>Fits: what you saw agrees with the USDA description. Does not fit: it disagrees. Not checked: nobody could tell yet.</p><p>A depth nobody reached never counts as “no”. If the tray ends at 40 cm, gray or a fragipan may still lie below.</p><p>The rules come from the USDA official descriptions of 27 soil series around Memphis. <a href="https://github.com/ncss-tech/OSDRegistry" target="_blank" rel="noopener">USDA descriptions</a></p><p>Clayey soil ends at 30 to 51 cm in Bowdre and 51 to 91 cm in Tunica. In Sharkey it goes past 102 cm, in Roellen past about 107 cm, and in Dowling past at least 71 cm.</p><p>A fragipan is accepted only with four signs together: a moist piece snaps, it is 15 cm or more thick, it has almost no roots, and a dry piece slakes, which means it falls apart in water. USDA also asks how far apart the gaps are, which a hole cannot show. <a href="https://www.nrcs.usda.gov/resources/guides-and-instructions/keys-to-soil-taxonomy" target="_blank" rel="noopener">USDA Keys to Soil Taxonomy, 2022</a>, page 24</p><p>Slope comes from lidar. It takes a soil off only when it is outside the USDA range and beyond 95 of 100 random points mapped as that soil.</p><p>“Mostly gray” means more than half of the soil you saw between 25 and 50 cm. That limit is ours.</p><p>Your answers are not saved or sent. They are gone when the page closes or you start over.</p>`;
const CSS = '.sfl{display:flex;flex-wrap:wrap;gap:6px;margin:4px 0 8px}.sfl button{min-height:44px;padding:4px 12px;border-radius:12px;background:#f5f5f5;color:#111;font:600 15px inherit;border:0}.sfl.off button{background:transparent;color:inherit;border:1px solid rgba(255,255,255,.4);font-weight:400}#panel h4.sfh{margin:6px 0 2px;font-size:14px;font-weight:600}.sfb{display:grid;gap:8px}.sfb label{display:flex;align-items:center;gap:10px;font-size:15.5px}.sfb span{flex:1}.sfb input{width:92px;height:44px;font:600 18px inherit;text-align:center;border-radius:12px;border:1px solid rgba(255,255,255,.4);background:none;color:inherit}';
const need = () => { if (!document.getElementById('sfcss')) { const s = document.createElement('style'); s.id = 'sfcss'; s.textContent = CSS; document.head.append(s); } };
const sheet = (t, o) => app.sheetUp('stillfit', { t, tall: true, info: INFO, ...o });
const pick = (t, s, rows, back, extra) => sheet(t, { s, back, me: () => pick(t, s, rows, back, extra), body: `${extra && extra.n ? `<p class="note">${extra.n}</p>` : ''}${rows.map((r, i) => `<button class="pick" data-w="${i}"${r[3] ? ' aria-pressed="true"' : ''}><b>${r[0]}</b><small>${r[1]}</small></button>`).join('')}`, bar: extra && extra.bar, on: el => el.querySelectorAll('[data-w]').forEach(b => { b.onclick = () => rows[+b.dataset.w][2](); }) });
// every change goes through here, so the list can say which observation changed it
function change(what, f) { const a = sort().fit.map(r => r.s.n); f(); const b = sort().fit.map(r => r.s.n), off = a.filter(n => !b.includes(n)), on = b.filter(n => !a.includes(n)), few = l => l.length > 5 ? `${l.length} soils` : l.join(', '); const did = off.length || on.length, line = `${what} ${did ? [off.length && `took off ${few(off)}`, on.length && `brought back ${few(on)}`].filter(Boolean).join(' and ') : 'did not change the list'}.`; if (shown) { log = []; shown = false; } if (did) log.push(line); last = (log.length ? log.slice(-2) : [line]).join(' '); }
let mod = null; const getKey = () => mod ||= new Promise((ok, no) => { if (self.soilMods.whichsoil) return ok(); const e = document.createElement('script'), k = setTimeout(() => no(new Error('slow')), 20000); e.src = 'mods/whichsoil.js'; e.onload = () => { clearTimeout(k); ok(); }; e.onerror = () => { clearTimeout(k); e.remove(); no(new Error('no answer')); }; document.head.append(e); }).then(() => { R = self.soilMods.whichsoil(app).rules; }).catch(e => { mod = null; throw e; });
let at = null;      // the place this session is about
async function open() {
  need(); const S = app.S; if (!S) return app.say('Open a place first.', 4000);
  if (!S.mus || !S.mus.some(q => AREAS.test(q.area))) return sheet('Which soils still fit?', { body: '<p class="note">These rules cover only the soils around Memphis: Shelby, Fayette, Tipton, DeSoto and Crittenden counties.</p><p class="note">Elsewhere the only list comes from the soil survey, and this tool keeps the survey hidden until the end. Try the Soil series key.</p>' });
  try { await getKey(); } catch (e) { return app.say('It did not load. Check your signal and try again.', 5000); } if (app.S !== S) return;
  const p = app.spot(); if (E && E.moved && at && at.S === S && Math.hypot(at.x - p.x, at.y - p.y) < 25) return home(); at = { S, x: p.x, y: p.y, s: p.s }; E = fresh(); last = ''; app.note('still fit: start'); moved();
}
function moved() {
  const go = v => () => { E.moved = v; v === 'y' ? movedGround() : land(); };
  pick('Did people move the soil?', 'Untested guide', [['No sign of it', 'The ground looks natural', go('n')], ['Yes', 'Brick, fill, a graded bank or mixed lumps', go('y')], ['Can’t tell', 'Go on. The list holds only for natural soil', go('?')]], undefined, { n: 'Look at the ground around you. No hole is needed.' });
}
function movedGround() { sheet('Moved ground', { s: 'This is a full answer', back: moved, me: movedGround, body: '<p class="note">People moved or mixed this soil, so no natural soil series has to fit.</p><p class="note">Say what you saw that shows it.</p>', bar: [['See the list anyway', land], ['See the survey', () => survey(movedGround), false, true]] }); }
function land() {
  const go = v => () => { change({ u: 'High ground', c: 'A creek bottom', r: 'The Mississippi floodplain', '?': 'No answer for the land' }[v], () => { E.place = v; if (v !== 'r') E.swamp = ''; }); v === 'r' ? swamp() : home(); };
  pick('Where are you?', 'Look around you', [['Hill, ridge or high flat', 'Above the creeks and the river', go('u'), E.place === 'u'], ['Creek bottom', 'Flat ground beside a creek or small river', go('c'), E.place === 'c'], ['Mississippi floodplain', 'Flat ground the Mississippi has flooded', go('r'), E.place === 'r']], () => E.layers.length || E.place ? home() : moved(), { bar: [['Not sure', go('?')]] });
}
function swamp() { const go = v => () => { change(v === 'y' ? 'A swamp or old channel' : v === 'n' ? 'No swamp' : 'No answer for the swamp', () => { E.swamp = v; }); home(); }; pick('Swamp or old channel?', 'Look around you', [['Yes', 'It stays wet most of the year', go('y')], ['No', '', go('n')], ['Can’t tell', 'Water today does not show how long it stays', go('?')]], land); }
const chips = (r, off) => `<div class="sfl${off ? ' off' : ''}">${r.map(q => `<button data-s="${q.s.n}">${q.s.n}</button>`).join('')}</div>`, cards = back => el => el.querySelectorAll('[data-s]').forEach(b => { b.onclick = () => card(b.dataset.s, back); });
function home() {
  const { fit, off } = sort(), n = signs().length; shown = true;
  sheet(fit.length === 1 ? '1 soil still fits' : fit.length ? `${fit.length} soils still fit` : 'None of these fit', { s: 'Tap one to see why', me: home, back: land,
    body: `${last ? `<p class="note">${last}</p>` : ''}${fit.length ? chips(fit) : ''}${fit.length <= 3 && off.length ? `<h4 class="sfh">One thing does not fit</h4>${chips(off.slice(0, 6), true)}` : ''}${fit.length ? '' : '<p class="note">That can be right. Check what you saw, or say none of these.</p>'}<p class="note">${hint(fit)}${fit.length === 1 ? 'It fits only what you saw, and only from 27 soils near Memphis.' : ''}${n ? ` ${n} ${n === 1 ? 'sign' : 'signs'} kept as a clue.` : ''}</p>`,
    bar: [['Add what you see', add, false, true], ['My answer', answer]], on: cards(home) });
}
function add() {
  const rows = [['A layer with its depth', E.layers.length ? `${E.layers.length} so far, ${deepest()} cm reached` : 'From a tray, a core or a bank', layers], ['Signs on the surface', 'Water, cracks, crayfish, a pinch of soil', surface], ['The slope here', E.slope ? slopeText() : 'Hidden until you open it', slope], ['The signs you kept', 'Clues that do not take a soil off', clues]];
  pick('Add what you see', 'Only what is in front of you', rows, home, { bar: [['Start over', () => { E = fresh(); last = ''; moved(); }]] });
}
function clues() { const s = signs(); sheet('Signs, not proof', { back: add, me: clues, body: s.length ? s.map(q => app.fact(q[0], '', q[1])).join('') : '<p class="note">None yet.</p>' }); }
const toggles = (o, q, where) => el => el.querySelectorAll('[data-t]').forEach(b => { b.onclick = () => { const k = q[+b.dataset.t][0]; change(`${q[+b.dataset.t][1]}${o[k] ? ' left out' : ''}${where || ''}`, () => { o[k] = !o[k]; }); b.setAttribute('aria-pressed', !!o[k]); }; }), togs = (o, q) => q.map((r, i) => `<button class="pick" data-t="${i}" aria-pressed="${!!o[r[0]]}"><b>${r[1]}</b><small>${r[2]}</small></button>`).join('');
const SURF = [['water', 'Standing water', 'Water on the ground now'], ['crack', 'Open cracks', 'Cracks in the bare soil'], ['cray', 'Crayfish chimneys', 'Small towers of mud']];
function surface() { sheet('On the surface', { s: 'Tap what you see', back: add, me: surface, body: togs(E.surf, SURF), bar: [['Rub a pinch', pinch], ['Done', clues, false, true]], on: toggles(E.surf, SURF) }); }
const FEELS = [['g', 'Sandy', 'Gritty. You feel or hear the grains'], ['f', 'Silty', 'Smooth, like flour'], ['s', 'Clayey', 'Sticky. It rolls into a long ribbon']];
function pinch() { pick('Pinch from the surface', 'A clue only', FEELS.map(q => [q[1], q[2], () => { E.surf.pinch = q[0]; clues(); }, E.surf.pinch === q[0]]), surface, { n: 'Wet it a little and rub it.', bar: [['Leave it out', () => { delete E.surf.pinch; surface(); }]] }); }
function slope() {
  const show = () => { const g = R.ground(at.x, at.y, at.s) || {}; if (!g.slope || g.rough) return sheet('Slope not used', { back: add, body: `<p class="note">${g.rough ? 'The ground here is uneven, as in a gully or on a bank, so its slope says nothing about the soil.' : 'No lidar height here.'}</p>` }); change('The slope', () => { E.slope = g.slope; }); app.note('still fit: slope shown'); slope(); };
  if (!E.slope) return sheet('The slope here', { back: add, me: slope, body: '<p class="note">First say it yourself: is it flat, gentle or steep here?</p><p class="note">Then the app shows the slope from lidar, and which soils it takes off.</p>', bar: [['Show the slope', show, false, true]] });
  const no = sort().all.filter(r => r.no.some(q => q.k === 'slope')); sheet(slopeText(), { s: 'From lidar, within 10 m', back: add, me: slope, body: `<p class="note">${no.length ? 'Too steep or too flat for these:' : 'It takes no soil off.'}</p>${chips(no, true)}<p class="note">${last}</p>`, bar: [['Leave it out', () => { change('Without the slope, the list', () => { E.slope = null; }); home(); }], ['See the list', home, false, true]], on: cards(slope) });
}
// ---------- layers ----------
const saw = l => [l.feel && FEEL[l.feel].toLowerCase(), l.color && COLOR[l.color], l.snap === true && 'snaps', l.snap === false && 'bends'].filter(Boolean).join(', ') || 'nothing noted yet';
const COLOR = { br: 'brown', dk: 'very dark', rd: 'red', gs: 'gray spots', gm: 'mostly gray', gx: 'gray' };
function layers(p = 0) {
  if (!E.layers.length && !record()) return depth(null); const L = sorted(), few = L.length > 3 ? L.slice(p * 3, p * 3 + 3) : L, r = !L.length && record();
  pick('Layers you saw', L.length ? `${deepest()} cm reached` : '', [...few.map(l => [cm(l), saw(l), () => layer(l)]), ...(r ? [['Use your depth record', `${r.length} samples from Record by depth`, () => { change('Your depth record', () => { E.layers = r; }); layers(); }]] : [])], add, { bar: [...(L.length > 3 ? [['More', () => layers((p + 1) * 3 < L.length ? p + 1 : 0)]] : []), ['Add a layer', () => depth(null), false, !L.length], ...(L.length ? [['See the list', home, false, true]] : [])] });
}
// samples kept by the tool "Record by depth" for this hole. Its color can come from a photo alone, which is too rough to call gray, so only the marks count
function record() {
  let H = []; try { H = JSON.parse(localStorage.bydepth || '[]'); } catch (e) {} if (!Array.isArray(H)) return null; const S = app.S, lat = S.lat + at.y / app.mPerLat, lon = S.lon + at.x / app.mPerLon(S.lat), h = H.find(q => q && Array.isArray(q.layers) && Math.hypot((q.lat - lat) * app.mPerLat, (q.lon - lon) * app.mPerLon(lat)) < 25 && Date.now() - q.t < 6048e5); if (!h) return null;
  const feel = t => { t = String(t || '').toLowerCase(); return /^(clay|silty clay|sandy clay)$/.test(t) ? 's' : /^(silt|silt loam)$/.test(t) ? 'f' : /sand$|^(coarse |fine |very fine )?sandy loam$/.test(t) ? 'g' : ''; }; const L = h.layers.filter(l => l.state === 'seen' && isFinite(l.top) && isFinite(l.bot) && l.bot > l.top).map(l => ({ top: +l.top, bot: +l.bot, feel: feel(l.texture), color: l.marks && l.marks.gray === true ? 'gx' : '', snap: null })); return L.length ? L : null;
}
function depth(l) {
  const v0 = l || { top: deepest(), bot: '' }, back = l ? () => layer(l) : E.layers.length ? () => layers() : add;
  sheet('Depth of the layer', { s: 'From the soil surface', back, me: () => depth(l), body: `<div class="sfb"><label><span>Top, cm</span><input data-k="top" inputmode="decimal" maxlength="5" autocomplete="off" value="${v0.top}"></label><label><span>Bottom, cm</span><input data-k="bot" inputmode="decimal" maxlength="5" autocomplete="off" value="${v0.bot}"></label></div><p class="note">Read a tape or the marks on the tray. With no depth, keep it as a pinch from the surface.</p>`,
    bar: [['Describe it', () => { const [t, b] = ['top', 'bot'].map(k => { const s = document.querySelector(`#panel [data-k="${k}"]`).value.trim().replace(',', '.'); return /^\d+(\.\d+)?$/.test(s) ? +s : NaN; }); if (!(t >= 0 && b <= 300)) return app.say('Type both depths in cm, 0 to 300.', 3500); if (b <= t) return app.say('The bottom must be deeper than the top.', 3500); const hit = E.layers.find(o => o !== l && t < o.bot && b > o.top); if (hit) return app.say(`This overlaps ${cm(hit)}.`, 4000);
      if (l) { change('The new depth', () => { l.top = t; l.bot = b; }); layer(l); } else { l = { top: t, bot: b, feel: '', color: '', snap: null }; E.layers.push(l); layer(l); } }, false, true]] });
}
function layer(l) {
  const set = (k, v, what) => { change(`${what} at ${cm(l)}`, () => { l[k] = v; }); layer(l); }, back = () => layer(l), clear = k => ({ bar: [['Not sure', () => set(k, k === 'snap' ? null : '', 'No answer')]] });
  const feel = () => pick('Texture', cm(l), FEELS.map(q => [q[1], q[2], () => set('feel', q[0], `${q[1]} soil`), l.feel === q[0]]), back, { n: 'Wet it a little and rub it.', ...clear('feel') });
  const color = () => pick('Color, moist', cm(l), [['Brown', 'Or yellowish brown', () => set('color', 'br', 'Brown'), l.color === 'br'], ['Very dark', 'Munsell value 3 or less', () => set('color', 'dk', 'Very dark soil'), l.color === 'dk'], ['Red', 'Munsell hue 5YR or 2.5YR', () => set('color', 'rd', 'Red'), l.color === 'rd'], ['Gray', 'Munsell chroma 2 or less', gray, GRAY.test(l.color || '')]], back, clear('color'));
  const gray = () => pick('How gray?', cm(l), [['Gray spots', 'Redox depletions in brown soil', () => set('color', 'gs', 'Gray spots'), l.color === 'gs'], ['Mostly gray', 'Gleyed', () => set('color', 'gm', 'Mostly gray'), l.color === 'gm']], color);
  const snap = () => pick('Does a moist piece snap?', cm(l), [['It snaps', 'It breaks at once instead of bending', () => { change(`One piece that snaps at ${cm(l)}`, () => { l.snap = true; }); panSigns(); }, l.snap === true], ['It bends', 'Or it flattens', () => set('snap', false, 'A piece that bends'), l.snap === false]], back, clear('snap'));
  const PS = [['roots', 'Almost no roots', 'In the pieces that snap'], ['slakes', 'A dry piece slakes', 'It falls apart in water']], done = () => layer(l);
  const panSigns = () => sheet('Other fragipan signs', { s: cm(l), back: snap, me: panSigns, body: `<p class="note">One piece that snaps is not proof. Tap what else you saw. The layer must also be 15 cm or more thick.</p>${togs(l, PS)}`, bar: [['Done', done, false, true]], on: toggles(l, PS, ` at ${cm(l)}`) });
  const OT = [['shell', 'Shells or carbonate', 'Snail shells or white lumps'], ['thin', 'Thin layers of alluvium', 'A few mm to a few cm thick'], ['milky', 'Milky water', 'A dry piece in still, distilled water']], other = () => sheet('Other signs', { s: cm(l), back, me: other, body: togs(l, OT), bar: [['Done', done, false, true]], on: toggles(l, OT, ` at ${cm(l)}`) });
  pick(cm(l), 'What is it like?', [['Texture', l.feel ? FEEL[l.feel] : 'By feel', feel], ['Color', l.color ? COLOR[l.color][0].toUpperCase() + COLOR[l.color].slice(1) : 'Moist soil', color], ['Does it snap?', l.snap === true ? 'It snaps' : l.snap === false ? 'It bends' : 'A sign of a fragipan', snap], ['Other signs', OT.filter(q => l[q[0]]).map(q => q[1].toLowerCase()).join(', ') || 'Shells, thin layers, milky water', other]], () => layers(), { bar: [['Change depth', () => depth(l)], ['Take it out', () => { change(`Without ${cm(l)}, the list`, () => { E.layers = E.layers.filter(o => o !== l); }); E.layers.length ? layers() : home(); }], ['Done', () => layers(), false, true]] });
}
// ---------- one soil: fits, does not fit, not checked ----------
function card(n, back) {
  const j = judge(R.SOILS.find(s => s.n === n)), row = st => j.filter(q => q.st === st), say = q => q.t ? `${nameOf(q.k)}: ${q.t}` : nameOf(q.k), no = row('no'), fit = row('fit'), open = row('open');
  sheet(n, { s: esc(R.SOILS.find(s => s.n === n).why), back, me: () => card(n, back), body: app.fact('Does not fit', no.length ? '' : 'Nothing so far', no.map(say).join('. ')) + app.fact('Fits', fit.length ? '' : 'Nothing yet', fit.map(say).join('. ')) + app.fact('Not checked or not settled', open.length ? '' : 'Nothing', open.map(say).join('. ')) });
}
// ---------- the student's answer first, the survey last ----------
function answer() {
  const { fit } = sort(), go = v => () => { E.said = v; app.note('still fit: answer given'); survey(answer); };
  pick('What is your answer?', 'Then the survey opens', [[fit.length > 1 ? 'One of these soils' : fit.length ? fit[0].s.n : 'Nothing fits everything', fit.length ? esc(fit.slice(0, 4).map(r => r.s.n).join(', ')) + (fit.length > 4 ? ` and ${fit.length - 4} more` : '') : 'One observation may be wrong', go('some')], ['None of these', 'Another soil, or not one of the 27', go('none')], ['Moved ground', 'People moved or mixed it', go('moved')]], home);
}
function survey(back) {
  const m = app.muAt(at.x, at.y), { all, fit } = sort(), C = m ? m.comps.map(c => c.n).filter(Boolean) : [], n = (C[0] || '').split(/[ ,(]/)[0], r = all.find(q => q.s.n === n), made = m && /fill|graded|pits/i.test(m.pmc || ''); E.survey = true;
  sheet('What the survey says', { s: 'A guess for a whole area', back, me: () => survey(back), body: `${app.fact('Soil survey', C.length ? esc(C[0]) : 'No soil named here', made ? 'On filled or graded ground' : C.length > 1 ? `Also in this area: ${esc(C.slice(1, 4).join(', '))}` : '')}${r ? app.fact('With what you saw', r.no.length ? 'Does not fit' : fit.length > 1 ? 'Fits, and so do others' : 'Fits', r.no.map(q => `${nameOf(q.k)}: ${q.t}`).join('. ')) : C.length ? '<p class="note">This soil is not one of the 27 in the list.</p>' : ''}<p class="note">${r && r.no.length ? 'Say which one you trust more, and why.' : 'The same name is not proof. Say what would change your mind.'}</p>`, bar: [['Back to the list', home], ['Done', () => app.closePanel(), false, true]] });
}
return { open, draw() {}, rules: { CAP, OBS, judge: n => judge(R.SOILS.find(s => s.n === n)), sort, signs, hint, best, clayEnd, set: (e, r) => { if (r) R = r; E = { ...fresh(), ...e }; } } };
};
