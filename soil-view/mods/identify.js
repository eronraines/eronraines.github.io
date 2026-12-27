/* Terrafirmalog: name a plant from a leaf or bark, and read signs of digging. The pictures are read on the phone itself and are never sent or stored. */
(function () {
  'use strict';
  const DIR = 'mods/identify/', KEEP = 'identify-de68e395', SIZE = 224, now = () => performance.now();
  let app, info = null, net = null, getting = null, got = 0, P = null, kind = 'plant', shots = [], seen = [], raf = 0, sq = null, sel = 0, tally = {}, last = null, who = '', every = false, opt = {}, treeAsk = '';
  const $ = q => P.el.querySelector(q), esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const CSS = `body.idfon #gl,body.idfon #ov{visibility:hidden}.idf{font:16px/1.35 -apple-system,"Segoe UI",Roboto,sans-serif}.idf button,.idf label{font:inherit;color:#fff;-webkit-tap-highlight-color:transparent}.idf .x{position:absolute;right:12px;top:calc(10px + var(--sat));width:44px;height:44px;border-radius:12px;background:rgba(16,16,16,.8);font-size:26px;line-height:1}.idf .i{position:absolute;right:62px;top:calc(10px + var(--sat));width:44px;height:44px;border-radius:12px;font:italic 600 18px Georgia,serif}
.idf .say{position:absolute;left:12px;right:64px;top:calc(10px + var(--sat));background:rgba(16,16,16,.8);border-radius:12px;padding:9px 14px;pointer-events:none}.idf .say b{display:block;font-size:18px;line-height:1.25}.idf .say span{display:block;font-size:15px;color:#d6d6d6;margin-top:2px}.idf .say span:empty{display:none}
.idf .tk{position:absolute;inset:0;background:#101010;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;z-index:1}.idf .x{z-index:2}.idf .tk canvas{width:220px;height:220px;border-radius:14px}.idf .tk div{text-align:center;min-height:48px}.idf .tk b{display:block;font-size:19px}.idf .tk span{color:#a3a3a3}
.idf .sq{position:absolute;pointer-events:none;border-radius:18px;box-shadow:0 0 0 2.5px #fff,0 0 0 4.5px rgba(0,0,0,.45)}.idf .sq.dim{box-shadow:0 0 0 2.5px #f0a030,0 0 0 4.5px rgba(0,0,0,.45)}
.idf .bot{position:absolute;left:12px;right:12px;bottom:calc(16px + var(--sab));display:flex;gap:8px}.idf .bot>*{flex:1;height:54px;border-radius:14px;background:rgba(16,16,16,.8);font-size:16px;display:flex;align-items:center;justify-content:center;text-align:center;padding:0 8px;cursor:pointer}.idf .bot .go{flex:1.7;background:#f5f5f5;color:#111;font-weight:600;font-size:17px}.idf .bot input{position:absolute;width:1px;height:1px;opacity:0;pointer-events:none}
.idf.res{background:#101010}.idf.res .bot>*:not(.go){background:#2a2a2a}.idf .page{position:absolute;left:16px;right:16px;top:calc(12px + var(--sat));bottom:calc(84px + var(--sab));display:flex;flex-direction:column;gap:12px}
.idf .hd{display:flex;gap:14px;min-height:96px;padding-right:92px;flex:none}.idf .hd img{width:96px;height:96px;border-radius:12px;object-fit:cover;flex:none}.idf .hd h2{margin:0;font-size:21px;line-height:1.2}.idf .hd i{color:#a3a3a3;font-size:14px;display:block;margin-top:1px}
.idf .sure{display:flex;align-items:center;gap:8px;font-size:15px;flex:none;margin-top:6px}.idf .sure u{display:block;width:10px;height:10px;border-radius:50%;flex:none}.idf .pair{flex:1 1 0;min-height:0;display:flex;gap:8px}.idf .pair figure{margin:0;flex:1;min-width:0;display:flex;flex-direction:column}.idf .pair img{flex:1 1 0;min-height:0;width:100%;object-fit:cover;border-radius:12px;background:#222}.idf figcaption{font-size:13px;color:#a3a3a3;margin-top:4px;flex:none}
.idf .txt{font-size:15.5px;line-height:1.4;flex:none}.idf .txt b{font-weight:600}.idf .alt{flex:none;display:flex;gap:8px}.idf .alt button{flex:1;min-width:0;min-height:46px;border-radius:12px;background:#222;font-size:14px;line-height:1.2;padding:4px 6px;color:#d6d6d6}.idf .alt button[aria-pressed=true]{background:#3a3a3a;color:#fff;font-weight:600}
.idf .rows{flex:1 1 0;min-height:0;display:flex;flex-direction:column;gap:8px}.idf .rows button{flex:1 1 0;min-height:0;max-height:112px;display:flex;align-items:center;gap:12px;text-align:left;background:#1e1e1e;border-radius:14px;padding:0 14px 0 0;overflow:hidden}.idf .rows img{height:100%;width:96px;object-fit:cover;flex:none;background:#222}.idf .dr{width:96px;height:100%;flex:none;background:#2a2620;display:flex;align-items:center;justify-content:center}.idf .dr svg{width:78px;max-height:90%}.idf .dr.big{flex:1;width:auto;border-radius:12px}.idf .dr.big svg{width:200px}.idf .rows b{display:block;font-size:17px}.idf .rows span{font-size:14px;color:#a3a3a3}`;

  // ---------- which plants and animals have a record in this county: the same lists as the plants tool. No list, no claim ----------
  const BEASTS = ['dillo', 'ant', 'cray', 'mole', 'chip', 'hog', 'pig', 'turkey', 'wasp', 'cic'], KIN = { dillob: 'dillo', chip: 'x' }; let cty = '', bits = null, order = null;
  async function county() {
    const g = app.region && app.region() || {}, c = String(g.county || ''); if (c === cty) return; cty = c; bits = null; const q = /^(.+), ([A-Za-z ]+)$/.exec(c) || /Smoky Mountains/.test(c) && [c, c, 'Tennessee']; if (!q) return;
    const key = q[1].replace(/\b(County|Parish|Borough|Census Area|City and Borough|Municipality)\b/g, '').toLowerCase().replace('saint ', 'st ').replace('st. ', 'st ').replace(/[^a-z]/g, '');
    try { const F = await app.more(`mods/plants/here/${q[2].replace(/ /g, '-')}.json`); if (cty === c && F[key]) bits = Uint8Array.from(atob(F[key]), z => z.charCodeAt(0)); } catch (e) { cty = ''; }
  }
  const bit = i => !bits || i < 0 || !!(bits[i >> 3] & 1 << (i & 7)), cname = () => cty.split(',')[0];
  const known = c => { if (!order) order = info.plant.c.filter(q => !q.no).map(q => q.s); return bit(order.indexOf(c.s)); }, beast = w => { const i = BEASTS.indexOf(KIN[w] || w); return i < 0 || bit(175 + i); };
  // The 20 added plants can only be the answer outside the Memphis area, and only where a record says they grow or no list exists. In Memphis the tool stays as it was tested
  const home = () => app.region ? !!app.region().home : !!app.S && app.S.lat > 34.75 && app.S.lat < 35.75 && app.S.lon > -90.5 && app.S.lon < -89.3, out = c => !!c.e && (home() || !!bits && !known(c));

  // ---------- the network: fetched once, then kept on the phone ----------
  async function grab(f, bin, part) {
    let box = null; try { box = await caches.open(KEEP); const h = await box.match(f); if (h) { const b = await h.arrayBuffer(); if (part) got = 1; return bin ? b : JSON.parse(new TextDecoder().decode(b)); } } catch (e) {}
    for (let k = 0; ; k++) try {
      const r = await fetch(f); if (!r.ok) throw new Error(f + ' ' + r.status); let b;
      if (part && r.body && r.body.getReader) { const q = r.body.getReader(), a = []; let n = 0; for (;;) { const { done, value } = await q.read(); if (done) break; a.push(value); n += value.length; got = Math.min(.99, n / BYTES); } b = new Uint8Array(n); n = 0; for (const v of a) { b.set(v, n); n += v.length; } b = b.buffer; } else b = await r.arrayBuffer();
      if (part) got = 1; try { if (box) await box.put(f, new Response(b.slice(0))); } catch (e) {} return bin ? b : JSON.parse(new TextDecoder().decode(b));
    } catch (e) { if (k >= 2) throw e; await new Promise(z => setTimeout(z, 900 * (k + 1))); }
  }
  const BYTES = 0 + 7577100, tag = f => DIR + f + '?v=de68e395';
  function ready() {
    return getting || (getting = (async () => {
      const t = now(), url = (f, type) => grab(tag(f), true).then(b => URL.createObjectURL(new Blob([b], { type }))), js = self.picNet ? 0 : url('picnet.js', 'text/javascript').then(u => new Promise((ok, no) => { const e = document.createElement('script'); e.src = u; e.onload = ok; e.onerror = () => { e.remove(); no(new Error('picnet')); }; document.head.append(e); }));
      const [i, b, w] = await Promise.all([info || grab(tag('info.json')), grab(tag('net.bin'), true, true), url('picnet-simd.wasm', 'application/wasm'), js]); info = i; await self.picNet.start(w, new URL(tag('picnet.wasm'), location.href).href); net = self.picNet.load(b);
      try { for (const k of await caches.keys()) if (/^identify-/.test(k) && k !== KEEP) await caches.delete(k); } catch (e) {} app.note(`picture reader ready in ${Math.round(now() - t)} ms`); return net;
    })().catch(e => { getting = null; app.note('ERROR picture reader: ' + e.message); throw e; }));
  }

  // ---------- reading a picture ----------
  function cut(src, sw, sh, x, y, s) { const c = document.createElement('canvas'); c.width = c.height = 448; const g = c.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high'; g.drawImage(src, x, y, s, s, 0, 0, 448, 448); return c; }
  function sharp(c) { const q = document.createElement('canvas'); q.width = q.height = 160; const g = q.getContext('2d', { willReadFrequently: true }); g.drawImage(c, 0, 0, 160, 160); const d = g.getImageData(0, 0, 160, 160).data, v = new Float32Array(25600); let m = 0; for (let i = 0; i < 25600; i++) { v[i] = .3 * d[4 * i] + .59 * d[4 * i + 1] + .11 * d[4 * i + 2]; m += v[i]; } let s = 0; for (let y = 1; y < 159; y++) for (let x = 1; x < 159; x++) { const k = y * 160 + x, l = 4 * v[k] - v[k - 1] - v[k + 1] - v[k - 160] - v[k + 160]; s += l * l; } return { edge: Math.sqrt(s / 24964), light: m / 25600 }; }
  function shrink(c, x, y, s) {      // halve in steps, so fine bark does not turn into noise
    let a = c, w = s, ox = x, oy = y; while (w / 2 >= SIZE * 1.01) { const n = document.createElement('canvas'), h = Math.round(w / 2); n.width = n.height = h; const g = n.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(a, ox, oy, w, w, 0, 0, h, h); a = n; w = h; ox = oy = 0; }
    const n = document.createElement('canvas'); n.width = n.height = SIZE; const g = n.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high'; g.drawImage(a, ox, oy, w, w, 0, 0, SIZE, SIZE); return g.getImageData(0, 0, SIZE, SIZE).data;
  }
  const soft = (z, T) => { let m = -1e9; for (const v of z) m = Math.max(m, v / T); let s = 0; const p = Array.from(z, v => { const e = Math.exp(v / T - m); s += e; return e; }); return p.map(v => v / s); };
  async function read(c) {      // the whole square and its middle, each also mirrored: four looks at one picture
    const M = [.485, .456, .406], D = [.229, .224, .225], n = 4, N = SIZE * SIZE, x = new Float32Array(n * N * 3);
    [[0, 448], [48, 352]].forEach(([o, s], k) => { const d = shrink(c, o, o, s); for (let i = 0; i < N; i++) { const r = (i / SIZE) | 0, mir = r * SIZE + SIZE - 1 - (i - r * SIZE); for (let q = 0; q < 3; q++) { const v = (d[4 * i + q] / 255 - M[q]) / D[q]; x[(2 * k * N + i) * 3 + q] = v; x[((2 * k + 1) * N + mir) * 3 + q] = v; } } });
    const h = (await net.run(x, SIZE, n))[kind === 'plant' ? 0 : 1], m = h.length / n, z = new Float32Array(m); for (let k = 0; k < n; k++) for (let i = 0; i < m; i++) z[i] += h[k * m + i] / n; return z;
  }
  const lists = () => info[kind], leafTime = () => { const m = new Date().getMonth(); return m > 2 && m < 10; };      // April to October: green leaves
  function judge() {      // pictures of the same thing are read together
    const L = lists(), z = new Float32Array(L.c.length), tr = opt.tree, T = tr ? L.tT : L.T; for (const s of shots) for (let i = 0; i < z.length; i++) z[i] += s.z[i] / Math.pow(shots.length, .5); if (kind === 'plant') L.c.forEach((c, i) => { if (out(c)) z[i] = -1e9; }); const all = tr ? soft(z, L.T) : null; if (tr) L.c.forEach((c, i) => { if (!c.w3 && !c.no) z[i] = -1e9; }); const barkOnly = tr && shots.every(s => s.part === 'bark'), lo = barkOnly ? L.hi : L.lo, p = soft(z, T), o = p.map((v, i) => i).sort((a, b) => p[b] - p[a]), top = o[0], g = {}; if (kind === 'plant') p.forEach((v, i) => { const q = L.c[i].g; if (q) g[q] = (g[q] || 0) + v; });
    const gen = Object.entries(g).sort((a, b) => b[1] - a[1])[0]; return { p, o, none: !!L.c[top].no && p[top] >= .4, level: p[top] >= L.hi ? 2 : p[top] >= lo ? 1 : 0, lo, barkOnly, gen: gen && gen[1] >= L.hi ? gen[0] : null, ivy: all && L.c.find((c, i) => c.w && all[i] >= L.ivy) };
  }

  // ---------- step 1: fill the square ----------
  const WORDS = { plant: { t: 'Fill the square with one leaf, or bark', s: 'A fallen leaf works too.', b: 'Name this plant' }, digs: { t: 'Put the digging in the middle', s: 'Stand over it and point down.', b: 'Identify the animal' } };
  function open(k, o) {
    app = this.app; kind = k; opt = k === 'plant' && o || {}; treeAsk = ''; busy = false; if (!document.getElementById('idfcss')) { const s = document.createElement('style'); s.id = 'idfcss'; s.textContent = CSS; document.head.append(s); }
    shots = []; P = app.full(k === 'plant' ? 'plant' : 'digging signs', () => { cancelAnimationFrame(raf); document.body.classList.remove('idfon'); P = null; for (const s of shots) if (s.u) URL.revokeObjectURL(s.u); shots = []; }); P.el.classList.add('idf'); document.body.classList.add('idfon'); county(); aim(); ready().catch(() => {}); if (opt.tree && opt.bark) trunk(opt.bark);
  }
  async function trunk(b) {      // the trunk picture the tree tool took while it measured: read at once, so the student starts at a first answer
    if (busy) return; const w = b.width, s = Math.min(w, b.height); if (!(s >= 160)) return; const c = cut(b, w, b.height, (w - s) / 2, (b.height - s) / 2, s), q = sharp(c); if (q.light < 22 || q.edge < 3.2) return app.note('trunk picture not used: ' + (q.light < 22 ? 'dark' : 'blurred'));
    busy = true; const g = document.createElement('div'); g.className = 'tk'; g.innerHTML = '<div><b>Reading the bark</b><span></span></div>'; g.prepend(c); P.el.append(g); const me = P, t = setInterval(() => { if (!net) g.querySelector('span').textContent = `Loading ${Math.round(got * 100)}%`; else g.querySelector('span').textContent = ''; }, 200);
    try { await add(c, null, 'bark'); if (P === me && last && last.none) aim(); } catch (e) { g.remove(); if (P === me) fail(e); } clearInterval(t); if (P === me) busy = false;
  }
  const file = t => `<label tabindex="0">${t}<input type="file" accept="image/*"></label>`, live = () => { const v = app.video(); return app.camOn && v && v.videoWidth > 0; };
  function aim(more) {
    if (opt.tree) { treeAsk = ASK[more] ? more : next(); more = ''; } const w = WORDS[kind], W = app.W, H = app.H, on = live(); P.el.classList.toggle('res', !on); P.el.innerHTML = `<div class="say" role="status"><b></b><span></span></div><button class="x" aria-label="Close">×</button><div class="sq"></div><div class="bot">${on ? `${file('Use a photo')}<button class="go">${w.b}</button>` : `${file('Take or pick a picture').replace('<label', '<label class="go"')}`}</div>`;
    const T = more || (opt.tree ? (on ? 'Fill the square with ' : 'Take a picture of ') + ASK[treeAsk] : on ? w.t : kind === 'plant' ? 'Take a picture of one leaf, or of bark' : 'Take a picture of the digging'); const sub = opt.tree ? (treeAsk === 'fallen' ? 'Leaves blow in from other trees. Pick the kind that lies thickest here.' : '') : on ? w.s : ''; $('.say b').textContent = T; $('.say span').textContent = sub || (kind === 'digs' ? w.s : ''); if (on) $('button.go').textContent = goName(); $('.x').onclick = () => (more || opt.tree) && shots.length ? result() : P.close();
    const top = $('.say').getBoundingClientRect().bottom + 14, bot = $('.bot').getBoundingClientRect().top - 14, s = Math.floor(Math.min(W - 36, bot - top)); sq = { x: (W - s) / 2, y: top + (bot - top - s) / 2, s }; Object.assign($('.sq').style, { left: sq.x + 'px', top: sq.y + 'px', width: s + 'px', height: s + 'px', display: on ? '' : 'none' });
    if ($('button.go')) $('button.go').onclick = shoot; $('input').onchange = e => { const f = e.target.files[0]; if (f) picked(f); }; let t0 = 0; cancelAnimationFrame(raf);
    const tick = () => { if (!P || !$('.say span')) return; raf = requestAnimationFrame(tick); if (now() - t0 < 250) return; t0 = now(); const a = $('.say span'), c = across(), s = kind === 'digs' && c ? `The square is about ${c.t} across.` : sub; if (!busy && a.textContent !== s) a.textContent = s; }; raf = requestAnimationFrame(tick);
  }
  // for one tree: a second fallen leaf helps more than bark (tests/identify/README.md), so a leaf is always asked for first
  const next = () => leafTime() ? 'leaf' : 'fallen', ASK = { bark: 'bark from the trunk', leaf: 'one leaf of this tree', fallen: 'a fallen leaf or needles' }, addIt = k => k === 'bark' ? 'Add bark' : `Add a${shots.some(s => s.part === k) ? 'nother' : ''} ${k === 'leaf' ? 'leaf' : 'fallen leaf'}`;
  const goName = () => opt.tree ? 'Name this tree' : WORDS[kind].b;
  let busy = false;
  function across() {      // how wide the square is on the ground: the sight lines through its left and right middle, met with the app's ground
    if (!sq || !live() || !app.motion || app.V.f[2] > -.35) return null; const y = sq.y + sq.s / 2, a = app.hit(sq.x, y), b = app.hit(sq.x + sq.s, y); if (!a || !b) return null; const m = Math.hypot(a.x - b.x, a.y - b.y); if (!(m > .05 && m < 6)) return null; const c = m * 100; return { cm: c, t: c < 100 ? `${Math.round(c / 5) * 5} cm` : `${m.toFixed(1)} m` };
  }
  const tell = t => { if (P && $('.say span')) $('.say span').textContent = t; };
  async function shoot() {
    if (busy) return; const me = P, v = app.video(); if (!live()) return tell('Waiting for the camera.'); busy = true; const b = $('button.go'); b.textContent = 'Hold still…';
    try {
      const k = Math.max(app.W / v.videoWidth, app.H / v.videoHeight), s = sq.s / k, x = (v.videoWidth - app.W / k) / 2 + sq.x / k, y = (v.videoHeight - app.H / k) / 2 + sq.y / k, size = kind === 'digs' ? across() : null; let best = null;
      for (let i = 0; i < 4; i++) { const c = cut(v, 0, 0, x, y, s), q = sharp(c); if (!best || q.edge > best.q.edge) best = { c, q }; if (i < 3) await new Promise(z => setTimeout(z, 110)); }
      if (best.q.light < 22) { busy = false; b.textContent = goName(); return hold('Too dark. Find more light.'); } if (best.q.edge < 3.2) { busy = false; b.textContent = goName(); return hold('That was blurred. Hold still, and move back until it looks sharp.'); }
      await add(best.c, size);
    } catch (e) { if (P === me) fail(e); } if (P === me) busy = false;
  }
  function hold(t) { busy = true; tell(t); setTimeout(() => { busy = false; }, 3500); }
  function fail(e) { busy = false; app.note('ERROR identify: ' + e.message); if (!P) return; if ($('.say b')) { $('.say b').textContent = net ? 'That did not work. Try again.' : 'It did not load. Check your signal and try again.'; tell(''); if ($('button.go')) $('button.go').textContent = goName(); } }
  async function picked(f) {
    if (busy) return; busy = true; const me = P; try { const u = URL.createObjectURL(f), im = new Image(); im.src = u; await im.decode(); const w = im.naturalWidth, h = im.naturalHeight, s = Math.min(w, h); const c = cut(im, w, h, (w - s) / 2, (h - s) / 2, s); URL.revokeObjectURL(u); await add(c, null); } catch (e) { if (P === me) fail(e); } if (P === me) busy = false;
  }
  async function add(c, size, part) {
    const me = P, b = $('.go'), wait = setInterval(() => { if (!net && b.isConnected && b.tagName === 'BUTTON') b.textContent = `Loading ${Math.round(got * 100)}%`; else if (!net) tell(`Loading ${Math.round(got * 100)}%`); }, 200); if (b.tagName === 'BUTTON') b.textContent = 'Reading…';
    try { await ready(); } finally { clearInterval(wait); } if (P !== me) return; if (b.tagName === 'BUTTON') b.textContent = 'Reading…'; await new Promise(z => setTimeout(z, 30)); const t = now(), z = await read(c); if (P !== me) return;
    shots.push({ z, c, size, part: part || treeAsk }); if (shots.length > 4) shots.shift(); const r = judge(); app.note(`${kind} read in ${Math.round(now() - t)} ms, picture ${shots.length}, ${r.none ? 'none' : ['not sure', 'likely', 'very likely'][r.level]}`); sel = 0; who = ''; every = false; result();
  }

  // ---------- step 2: the answer ----------
  const ref = (c, i) => c.r && c.r[i] ? DIR + 'ref/' + c.r[i][0] + '.jpg' : '';
  // small drawings where no open photograph was good enough
  const G = '<path d="M2 58h96" stroke="#b98a5a" stroke-width="3"/>', DRAW = {
    worm: `<svg viewBox="0 0 100 80">${G}<g fill="#b98a5a"><circle cx="38" cy="52" r="6"/><circle cx="50" cy="52" r="6"/><circle cx="62" cy="52" r="6"/><circle cx="44" cy="43" r="6"/><circle cx="56" cy="43" r="6"/><circle cx="50" cy="34" r="6"/></g></svg>`,
    chip: `<svg viewBox="0 0 100 80">${G}<path d="M42 58c0 14 10 14 14 20h12c-6-8-10-8-10-20z" fill="#111"/><path d="M12 58q3-14 6 0M80 58q3-14 6 0" stroke="#8fc08a" stroke-width="3" fill="none"/></svg>`,
    turkey: `<svg viewBox="0 0 100 80"><path d="M50 14L22 66h56z" fill="#8a6a48"/><g fill="#c98f4a"><ellipse cx="16" cy="62" rx="9" ry="5"/><ellipse cx="84" cy="62" rx="9" ry="5"/><ellipse cx="30" cy="72" rx="9" ry="5"/><ellipse cx="50" cy="74" rx="9" ry="5"/><ellipse cx="70" cy="72" rx="9" ry="5"/></g><path d="M44 34l-6 22M50 32v26M56 34l6 22" stroke="#3a2c1c" stroke-width="2.5"/></svg>` };
  function rings(q, w, most) {      // the student's own picture with a ring of the true size, so that no one has to judge a width
    const c = document.createElement('canvas'), n = 224, f = Math.min(1, most * 2.54 * 1.7 / q.cm); c.width = c.height = n; const g = c.getContext('2d'); g.drawImage(q.c, 224 - 224 * f, 224 - 224 * f, 448 * f, 448 * f, 0, 0, n, n); g.beginPath(); g.arc(n / 2, n / 2, w * 2.54 / q.cm / f * n / 2, 0, 7); g.lineWidth = 9; g.strokeStyle = 'rgba(0,0,0,.55)'; g.stroke(); g.lineWidth = 5; g.strokeStyle = '#ffd21f'; g.stroke(); return c.toDataURL('image/jpeg', .85);
  }
  const DOT = ['#f0a030', '#d9d36a', '#8fd18a'], SAY = ['Not sure', 'Likely', 'Very likely'];
  function result() {
    cancelAnimationFrame(raf); const L = lists(), J = judge(), pic = shots[shots.length - 1].c.toDataURL('image/jpeg', .8); last = J; P.el.classList.add('res');
    const head = (h, i, lv, w) => `<div class="hd"><img src="${pic}" alt="Your picture"><div><h2>${h}</h2>${i ? `<i>${i}</i>` : ''}${lv != null ? `<div class="sure"><u style="background:${DOT[lv]}"></u>${w || SAY[lv]}</div>` : ''}</div></div>`, X = '<button class="i" aria-label="How this works">i</button><button class="x" aria-label="Close">×</button>';
    const plant = kind === 'plant'; let three = J.o.filter(i => !L.c[i].no), page, bot; if (plant) three = three.slice(0, 3);
    if (J.none) { page = head(opt.tree ? 'No tree the app knows' : plant ? 'No plant the app knows' : 'No digging found', '', 0, 'It may still be one'); page += `<div class="txt">${plant ? 'Fill the square with one leaf, or with bark from a trunk.' : 'Fill the square with the hole or the pile of soil. Look straight down at it.'}</div>`; bot = `<button class="go" data-a="more">Try another picture</button>`; }
    else if (!plant && !who && !(sel > 0) && (J.level === 0 || every)) {
      three = J.o.filter(i => !L.c[i].no); page = head(every ? 'Which looks most like it?' : 'Not sure yet', '', every ? null : 0, 'Pick the closest one') + `<div class="rows">${three.map((i, n) => `<button data-s="${n + 1}"><img src="${ref(L.c[i], 0)}" alt=""><div><b>${esc(L.c[i].n)}</b></div></button>`).join('')}</div>`; bot = `<button class="go" data-a="more">Add another picture</button>`;
    } else if (J.level === 0 && !(sel > 0)) {
      page = head(J.gen && plant ? `A kind of ${info.genus[J.gen] || J.gen}` : 'Not sure yet', '', J.gen ? 1 : 0, J.gen ? 'Exact kind not sure' : J.barkOnly ? 'One of these? From bark alone' : 'One of these?'); page += `<div class="rows">${three.map((i, n) => `<button data-s="${n + 1}"><img src="${ref(L.c[i], shotPart(L.c[i]))}" alt=""><div><b>${esc(L.c[i].n)}</b><span>${J.barkOnly ? '' : pct(J.p[i])}${known(L.c[i]) ? '' : `${J.barkOnly ? '' : '. '}No record in ${esc(cname())}`}</span></div></button>`).join('')}</div>`; const care = plant && !opt.tree && three.map(i => L.c[i]).find(c => c.w); if (care) page += `<div class="txt" style="color:#f0b95a"><b>This could be ${esc(care.n.toLowerCase())}. ${esc(care.w.split('. ')[0])}.</b></div>`; bot = opt.tree ? `<button data-a="ask" data-k="bark">Add bark</button><button class="go" data-a="more">${addIt(next())}</button>` : `<button class="go" data-a="more">${plant ? 'Add a picture of ' + (shots.length % 2 ? 'the bark or another leaf' : 'another leaf') : 'Add another picture'}</button>`;
    } else if (!plant && !who) {
      const c = L.c[sel > 0 ? three[sel - 1] : three[0]], s = shots.map(q => q.size && { cm: q.size.cm, c: q.c }).filter(Boolean).pop(), lv = sel > 0 ? 1 : J.level; page = head(esc(c.n), '', sel > 0 ? null : lv);
      const ring = c.z && s && c.w.every(id => s.cm > L.k[id].w * 2.54 * 1.1) ? id => rings(s, L.k[id].w, Math.max(...c.w.map(q => L.k[q].w))) : null;
      page += `<div class="txt"><b>${esc(ring ? c.z : c.q)}</b></div><div class="rows">${c.w.map(id => { const k = L.k[id]; return `<button data-w="${id}">${ring ? `<img src="${ring(id)}" alt="Your picture with a ring ${k.w} inches wide">` : k.r ? `<img src="${DIR}ref/${k.r[0][0]}.jpg" alt="">` : `<div class="dr">${DRAW[id] || ''}</div>`}<div><b>${esc(k.k)}</b><span>${esc(k.n)}${beast(id) ? '' : `. No record in ${esc(cname())}`}</span></div></button>`; }).join('')}</div>`; bot = `<button data-a="more">Add a picture</button><button data-a="else">Something else</button>`;
    } else if (!plant) {
      const k = L.k[who]; page = head(esc(k.n), esc(k.s || '')); page += k.r ? `<div class="pair">${k.r.map(r => `<figure><img src="${DIR}ref/${r[0]}.jpg" alt=""><figcaption>${esc(r[1])}</figcaption></figure>`).join('')}</div>` : `<div class="pair"><div class="dr big">${DRAW[who] || ''}</div></div>`;
      page += `<div class="txt"><b>Check:</b> ${esc(k.c)}</div><div class="txt"><b>Soil moved:</b> ${esc(k.m)}</div>${k.a ? `<div class="txt" style="color:#f0b95a">${esc(k.a)}</div>` : ''}${beast(who) ? '' : `<div class="txt" style="color:#f0b95a">No record of it in ${esc(cname())}. Compare the other choices.</div>`}`; bot = `<button data-a="back">Back</button><button class="go" data-a="yes">Yes, count it</button>`;
    } else {
      const at = sel > 0 ? three[sel - 1] : three[0], c = L.c[at], lv = J.p[at] >= L.hi ? 2 : J.p[at] >= J.lo ? 1 : 0; page = head(esc(c.n), esc(c.s || ''), lv, J.barkOnly && lv < 2 ? 'Not sure from bark alone' : `${SAY[lv]}, ${pct(J.p[at])}`);
      page += `<div class="pair">${(c.r || []).map((r, i) => `<figure><img src="${ref(c, i)}" alt=""><figcaption>${esc(r[1])}</figcaption></figure>`).join('')}</div>`;
      if (c.w) page += `<div class="txt" style="color:#f0b95a"><b>${esc(c.w)}</b></div>`; if (!known(c)) page += `<div class="txt" style="color:#f0b95a">No record of it in ${esc(cname())}. Compare the other choices.</div>`;
      page += `<div class="alt" role="group" aria-label="Compare with">${three.map((i, n) => `<button data-s="${n + 1}" aria-pressed="${i === at}">${esc(L.c[i].n)}</button>`).join('')}</div>`; bot = `<button data-a="more">${opt.tree ? addIt(next()) : 'Add a picture'}</button><button class="go" data-a="yes" data-c="${at}">Yes, it matches</button>`;
    }
    if (J.ivy && !J.none) page += `<div class="txt" style="color:#f0b95a"><b>${esc(J.ivy.n)} may be growing here. Do not touch.</b></div>`;
    P.el.innerHTML = `<div class="page">${page}</div>${X}<div class="bot">${bot}</div>`; $('.x').onclick = () => P.close(); $('.i').onclick = about; P.el.querySelectorAll('[data-s]').forEach(b => b.onclick = () => { sel = +b.dataset.s; every = false; result(); }); P.el.querySelectorAll('img').forEach(m => m.onerror = () => { m.style.visibility = 'hidden'; });
    P.el.querySelectorAll('[data-w]').forEach(b => b.onclick = () => { who = b.dataset.w; result(); }); const act = { ask: b => aim(b.dataset.k), more: () => aim(J.none || opt.tree ? '' : plant ? 'Same plant: now a leaf or the bark' : 'Same digging, from another side'), back: () => { who = ''; result(); }, else: () => { who = ''; every = true; result(); }, yes: b => yes(+b.dataset.c) };
    P.el.querySelectorAll('[data-a]').forEach(b => b.onclick = () => act[b.dataset.a](b)); last = J; if (J.none) shots = [];
  }
  const pct = p => p > .99 ? 'over 99%' : p < .01 ? 'under 1%' : Math.round(p * 100) + '%', shotPart = c => opt.tree && last && last.barkOnly && c.r[1] && /bark/i.test(c.r[1][1]) ? 1 : 0;
  function yes(i) {
    const c = lists().c[i]; app.note(`${kind} confirmed, ${kind === 'plant' ? 'choice ' + (sel || 1) : who}`);
    if (kind === 'plant') { const q = { name: c.n, latin: c.s, tree: c.t || null }, then = opt.then; P.close(); if (then) return then(q); if (app.plantFound) return app.plantFound(q); return app.say(`${c.n}.`, 5000); }
    const k = lists().k[who]; tally[who] = (tally[who] || 0) + 1; const n = tally[who]; P.close(); if (app.digFound) return app.digFound({ id: who, name: k.n, count: n }); app.say(`Counted: ${n} ${n > 1 ? k.pl : k.n.toLowerCase()}.`, 5000);
  }
  function about() {
    const L = lists(), c = who ? L.k[who] : last.none ? {} : L.c[last.o.filter(i => !L.c[i].no)[Math.max(0, sel - 1)]]; const back = document.createElement('div'); back.className = 'page'; back.style.cssText = 'background:#101010;z-index:2;left:0;right:0;top:0;bottom:0;padding:calc(12px + var(--sat)) 16px 16px;gap:0'; back.innerHTML = `<h2 style="margin:4px 56px 16px 0;font-size:20px">How this works</h2><div class="txt" style="font-size:14.5px">${opt.tree && L.aboutT || L.about}${bits ? `<p style="margin:8px 0 0">Records in ${esc(cname())}: <a href="https://plants.usda.gov/" target="_blank" rel="noopener">USDA PLANTS</a>, <a href="https://www.gbif.org/occurrence/search?country=US" target="_blank" rel="noopener">GBIF</a>. No record does not prove that it is absent.</p>` : ''}${c.src ? `<p style="margin:8px 0 0">Sources for ${esc(c.n.toLowerCase())}: ${c.src}</p>` : ''}${c.r ? `<p style="margin:8px 0 0;color:#a3a3a3">Example pictures: ${c.r.map(r => esc(r[2])).join('; ')}.</p>` : ''}</div>`; const x = document.createElement('button'); x.className = 'x'; x.textContent = '×'; x.setAttribute('aria-label', 'Back'); x.style.zIndex = 3; x.onclick = () => { back.remove(); x.remove(); }; P.el.append(back, x);
  }
  const make = k => a => ({ app: a, open(o) { open.call(this, k, o); } }); const M = self.soilMods = self.soilMods || {}; M.plant = make('plant'); M.digs = make('digs');
})();
