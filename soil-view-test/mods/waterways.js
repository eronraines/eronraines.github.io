// Where the water goes: four settings, four kinds of water, one at a time. The student draws the route first, then compares.
// Everything is inside this file, so it works with no signal. The drawing and the answers stay in memory only. Sources: README.md, and the i in the tool.
(self.soilMods = self.soilMods || {}).waterways = app => {
  // Survey horizons, Shelby County soil survey: [name, top cm, bottom cm, screen color, slowest-first flag]. k: Ksat of the slowest horizon in mm/h, low, typical, high (micrometers per second x 3.6)
  const P = [
    { t: 'Memphis upland', n: 'Memphis', tilt: .1, h: [['Ap', 0, 18, '#735c41'], ['Bt1', 18, 46, '#7c593a'], ['Bt2', 46, 188, '#7c593a']], k: [14.4, 32.4, 50.4], slow: 'every horizon' },
    { t: 'Falaya draw', n: 'Falaya', tilt: 0, foot: 1, h: [['Ap', 0, 15, '#735c41'], ['C', 15, 46, '#8d765a'], ['Cg', 46, 152, '#a1917d']], k: [15.2, 33, 50.8], slow: 'every horizon' },
    { t: 'Bonn flat', n: 'Bonn', tilt: 0, h: [['H1', 0, 25, '#877764'], ['H2, slow', 25, 91, '#9b9379'], ['H3', 91, 183, '#a39b80']], k: [.036, .76, 1.5], slow: 'H2, 25 to 91 cm' },
    { t: 'Grenada upland', n: 'Grenada', tilt: .08, h: [['Ap', 0, 18, '#6e5d4b'], ['Bw', 18, 58, '#92754e'], ['Eg', 58, 66, '#b5aca2'], ['Btx, slow', 66, 152, '#9b7236']], k: [1.5, 3.6, 5], slow: 'the fragipan (Btx), from 66 cm', field: .0125 }];
  const SRC = ['Rain', 'Runoff', 'Flood', 'Rising water table'];
  // a: what the picture shows. A leading ? means possible, drawn dashed. x: the route, sign: what to look for
  const R = [
    [{ a: ['rain', 'in180'], x: 'it can soak in and drain. No horizon here is slow.', sign: 'brown colors all the way down, no gray spots.' },
     { a: ['rain', '?over'], x: 'possible, and more on steep or bare ground. It can carry silt downhill.', sign: 'rills and bare silt.' },
     { a: ['none'], x: 'not expected. The soil survey gives no flooding here.', sign: 'no new silt over the leaves.' },
     { a: ['none'], x: 'not expected in the top 2 m. The survey gives no saturated zone.', sign: 'brown, not gray, in the Bt.' }],
    [{ a: ['rain', 'in90', '?pond'], x: 'it can soak in. When the soil is full, it stands or runs off slowly.', sign: 'standing water after rain.' },
     { a: ['foot', '?silt'], x: 'possible. Water from the slope can bring silt.', sign: 'new silt, thickest near the slope.' },
     { a: ['flood', '?silt'], x: 'the survey says frequent, for 4 to 48 hours.', sign: 'thin new beds of silt over leaves.' },
     { a: ['up61'], x: 'the survey says saturated below 61 cm, December to April. It leaves no silt.', sign: 'gray spots, but no new silt.' }],
    [{ a: ['rain', 'in25', 'pond', '?side25'], x: 'little gets past 25 cm. It stands, or moves off slowly.', sign: 'standing water. It cannot show the cause.' },
     { a: ['rain', '?over', 'pond'], x: 'slow. The slope is only 0 to 1%.', sign: 'wide, shallow standing water.' },
     { a: ['flood', '?silt'], x: 'the survey says occasional, for 2 to 7 days.', sign: 'new silt over leaves.' },
     { a: ['zone15-36'], x: 'the survey says saturated from 15 to 36 cm, December to April.', sign: 'gray soil near the surface.' }],
    [{ a: ['rain', 'in66', '?side62', '?thru66'], x: 'it soaks in, then slows at the fragipan. The rest is stored or moves sideways.', sign: 'gray just above a brittle layer.' },
     { a: ['rain', '?over'], x: 'low on 2 to 5% slopes, medium on eroded 5 to 8% slopes.', sign: 'rills and bare silt.' },
     { a: ['none'], x: 'not expected. The soil survey gives no flooding here.', sign: 'no new silt over the leaves.' },
     { a: ['rain', 'zone58-66'], x: 'water here is held up by the fragipan, at 58 to 66 cm, December to April. It does not rise from below.', sign: 'a pale, gray band on top of the pan.' }]];
  const CALL = ['not marked', 'seen', 'possible', 'not clear'], RAIN = [1, 2, 5, 10, 20, 50];
  const U = u => `<a href="${u}" target="_blank" rel="noopener">${u.replace(/^https:\/\/(www\.)?/, '')}</a>`;
  const ABOUT = [
    ['How to use it', 'Pick a place and a kind of water. <b>Draw</b> with a finger where you think the water goes.', 'Then tap <b>Show routes</b>. Solid arrows are what the soil survey supports. Dashed arrows are possible.', '<b>Your call</b> is for what you can see here: seen, possible or not clear. It is not saved.'],
    ['Four places, not one path', 'These four soils are mapped in Shelby County. Water does not have to flow from one to the next.', 'A flood, runoff and a rising water table can all wet a soil. Only the first two can bring new silt.', 'The picture is not to scale sideways. Slopes are drawn steeper than they are.'],
    ['Bonn and sodium', 'The USDA description of Bonn gives 15 to 50% exchangeable sodium below 41 cm, and very slow permeability.', 'Sodium is one possible reason for the slow flow. That comes from the description. You cannot see it here.', 'Standing or cloudy water does not prove it.'],
    ['Rates', '<b>Measured:</b> in a field test on a Grenada soil in Mississippi, 0.3 mm a day passed the fragipan, over 7 days.', '<b>Estimate:</b> the soil survey gives 3.6 mm/h (Ksat). That is about 290 times more. The other three places have only the estimate here.', 'The sum is a simple case: saturated soil, and flow driven by gravity alone.'],
    ['Sources', 'USDA soil survey of Shelby County, Tennessee (TN157), read Dec 27, 2026: horizons, Ksat, flooding, runoff, saturated zones.' + U('https://sdmdataaccess.sc.egov.usda.gov'), 'USDA series descriptions: Memphis, Falaya, Bonn, Grenada.' + U('https://github.com/ncss-tech/OSDRegistry'), 'Fragipan field test: Römkens and Whisler 1981, Appendix H.' + U('https://apps.dtic.mil/sti/pdfs/ADA101393.pdf')]];
  const CSS = `#waterways{background:#121212;color:#f5f5f5;display:flex;flex-direction:column;overflow:hidden;touch-action:manipulation;font-size:15px;line-height:1.3;z-index:40;padding:env(safe-area-inset-top,0px) 0 env(safe-area-inset-bottom,0px);-webkit-user-select:none;user-select:none}
#waterways button{background:none;border:0;min-height:44px;color:#d6d6d6;font-family:inherit;padding:0}#waterways .h{flex:none;display:flex;align-items:center;padding:4px 4px 0 16px}#waterways .h div{flex:1;min-width:0}#waterways .h b,#waterways .h small{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}#waterways .h b{font-size:min(18px,4.8vw);font-weight:600}#waterways .h small{color:#a3a3a3;font-size:13px}#waterways .h button{position:relative;right:auto;top:auto;flex:none;width:44px;height:44px;font-size:26px;line-height:1}#waterways .h .i{font:italic 600 20px Georgia,serif}
#waterways .h button::after{inset:0}
#waterways .g{flex:none;display:flex;align-items:center;padding:0 12px}#waterways .g div{flex:1;min-width:0;text-align:center}#waterways .g b,#waterways .g small{display:block;white-space:nowrap;font-weight:600}#waterways .g small{color:#a3a3a3;font-size:12px;font-weight:400}#waterways .g button{flex:none;width:52px;font-size:26px;line-height:1}
#waterways .c{flex:1;min-height:0;position:relative}#waterways canvas{position:absolute;left:0;top:0;width:100%;height:100%;display:block}
#waterways .r{flex:none;display:flex;gap:8px;padding:4px 12px 0}#waterways .r button{flex:1;min-width:0;border:1px solid rgba(255,255,255,.25);border-radius:22px;font-size:14px;padding:0 4px}#waterways .r button.go{background:#f5f5f5;color:#111;font-weight:600}
#waterways .s{flex:none;padding:4px 16px 0;height:118px;overflow:hidden}#waterways .s p{margin:0 0 4px;font-size:14px;line-height:1.28;color:#dcdcdc}#waterways .s p:first-child{font-size:15px;color:#fff}#waterways .s .m{color:#b0b0b0;font-size:13px}@media(max-width:350px){#waterways .s p,#waterways .s p:first-child{font-size:13px;margin-bottom:3px}#waterways .s .m{font-size:12px}#waterways .a p{font-size:14px;margin-bottom:9px}}
#waterways .n{flex:none;display:flex;border-top:1px solid rgba(255,255,255,.14)}#waterways .n button{flex:1;height:50px;font-size:14px}#waterways .n button[aria-pressed=true]{color:#fff;font-weight:600;box-shadow:inset 0 2px #fff}
#waterways .a{flex:1;min-height:0;padding:4px 16px;overflow:hidden}#waterways .a h2{margin:0 0 10px;font-size:18px}#waterways .a p{margin:0 0 12px;font-size:15px;line-height:1.42}#waterways .a a{color:#fff;display:block;font-size:13px;padding:6px 0;overflow-wrap:anywhere}#waterways .p{flex:none;display:flex;justify-content:center;align-items:center;gap:18px;color:#a3a3a3;height:50px}#waterways .p button{width:56px;font-size:26px}#waterways .p button:disabled{opacity:.25}#waterways [hidden]{display:none!important}`;
  let st = { p: 0, w: 0, line: {}, show: {}, call: {}, rain: 3, rate: 0 }, q = null, page = -1, rates = false, raf = 0;
  const $ = s => q.el.querySelector(s), key = () => st.p + '-' + st.w, esc = app.esc || (s => s), f1 = v => v === 0 ? '0' : v >= 10 ? String(Math.round(v)) : v >= 1 ? (Math.round(v * 10) / 10).toString() : v >= .1 ? v.toFixed(1) : v.toFixed(2);
  function here() { try { const e = app.eye, m = e && app.muAt && app.muAt(e.x, e.y); return m && m.comps && m.comps[0] && m.comps[0].n ? String(m.comps[0].n) : ''; } catch { return ''; } }
  const RATE = () => { const p = P[st.p], L = [['Estimate, typical', p.k[1]], ['Estimate, lowest', p.k[0]], ['Estimate, highest', p.k[2]]]; if (p.field) L.unshift(['Measured', p.field]); /* a measurement comes before an estimate */ return L; };
  function text() {
    const s = $('.s'), k = key(), r = R[st.p][st.w]; let t;
    if (rates) { const L = RATE(), [nm, v] = L[st.rate % L.length], a = RAIN[st.rain], pass = Math.min(a, v), rest = a - pass; t = [`<b>${f1(a)} mm/h</b> reaches ${P[st.p].slow}. <b>${f1(pass)}</b> can pass. ${rest > 0 ? `So <b>${rest > a - .05 ? 'almost all' : f1(rest)}</b> must be stored or flow sideways.` : 'Nothing is held up.'}`, `<span class="m">${nm === 'Measured' ? 'Measured on a Grenada soil in Mississippi: 0.3 mm a day.' : `Soil survey estimate, ${f1(P[st.p].k[0])} to ${f1(P[st.p].k[2])} mm/h.`} A simple case: saturated soil. It is not a rise of the water table.</span>`]; }
    else if (!st.show[k]) t = [`<b>Where does it go?</b> Draw the route on the picture with your finger.`, `<span class="m">Then tap Show routes.</span>`];
    else t = [`<b>${SRC[st.w]}:</b> ${r.x}`, `<b>Look for:</b> ${r.sign}`];
    s.innerHTML = t.map(x => `<p>${x}</p>`).join('');
  }
  function geo() { const c = $('canvas'), W = c.clientWidth, H = c.clientHeight, sky = Math.max(54, H * .27), l = 40; return { c, W, H, sky, l, w: W - l - 12, k: (H - sky - 8) / 150 }; }
  const surf = (g, x) => { const p = P[st.p], u = (x - g.l) / g.w; return g.sky + (p.foot ? -Math.max(0, .34 - u) * g.sky * 1.5 : (u - .5) * p.tilt * g.w); };
  function arrow(c, pts, dash, t) {
    c.save(); c.lineJoin = c.lineCap = 'round'; c.setLineDash(dash ? [3, 8] : [14, 6]); c.lineDashOffset = -t; for (const [w, col] of [[7, 'rgba(0,0,0,.5)'], [3.5, '#7cc4ff']]) { c.lineWidth = w; c.strokeStyle = col; c.beginPath(); pts.forEach((v, i) => i ? c.lineTo(...v) : c.moveTo(...v)); c.stroke(); }
    const [a, b] = pts.slice(-2), n = Math.atan2(b[1] - a[1], b[0] - a[0]); c.setLineDash([]); c.fillStyle = '#7cc4ff'; c.strokeStyle = 'rgba(0,0,0,.5)'; c.lineWidth = 1.5; c.translate(...b); c.rotate(n); c.beginPath(); c.moveTo(9, 0); c.lineTo(-5, -7); c.lineTo(-5, 7); c.closePath(); c.stroke(); c.fill(); c.restore();
  }
  function draw(now) {
    if (!q || page >= 0) return; const g = geo(), { c, W, H, sky, l, w, k } = g; if (!W || !H) return; const d = Math.min(3, self.devicePixelRatio || 1); if (c.width !== Math.round(W * d) || c.height !== Math.round(H * d)) { c.width = Math.round(W * d); c.height = Math.round(H * d); }
    const x = c.getContext('2d'); x.setTransform(d, 0, 0, d, 0, 0); x.clearRect(0, 0, W, H); const p = P[st.p], t = (now || 0) / 40, on = st.show[key()] && !rates, font = (s, b) => { x.font = `${b ? 600 : 400} ${s}px Inter,'Helvetica Neue',Helvetica,Arial,sans-serif`; }, S = u => surf(g, u), R1 = l + w;
    x.fillStyle = '#1d2933'; x.fillRect(l, 0, w, H); x.save(); x.beginPath(); x.rect(l, 0, w, H - 4); x.clip();
    const band = (a, b, col) => { x.fillStyle = col; x.beginPath(); for (let i = 0; i <= 24; i++) x.lineTo(l + w * i / 24, S(l + w * i / 24) + a * k); for (let i = 24; i >= 0; i--) x.lineTo(l + w * i / 24, S(l + w * i / 24) + b * k); x.closePath(); x.fill(); };
    p.h.forEach(h => band(h[1], Math.min(h[2], 400), h[3])); band(p.h[p.h.length - 1][2], 400, p.h[p.h.length - 1][3]); x.strokeStyle = 'rgba(0,0,0,.45)'; x.lineWidth = 1; p.h.slice(1).forEach(h => { x.beginPath(); for (let i = 0; i <= 24; i++) x.lineTo(l + w * i / 24, S(l + w * i / 24) + h[1] * k); x.stroke(); });
    x.strokeStyle = '#6fae5c'; x.lineWidth = 3; x.beginPath(); for (let i = 0; i <= 24; i++) x.lineTo(l + w * i / 24, S(l + w * i / 24)); x.stroke();
    const at = (u, z) => [l + w * u, S(l + w * u) + z * k], A = on ? R[st.p][st.w].a : rates ? ['rain', 'rate'] : [], note = [];
    for (const raw of A) { const m = raw[0] === '?', a = m ? raw.slice(1) : raw, z = parseFloat(a.replace(/^[a-z]+/, '')) || 0;
      if (a === 'pond') { x.fillStyle = 'rgba(90,170,240,.75)'; const a0 = p.foot ? .36 : .05, y = S(l + w * .7); x.fillRect(l + w * a0, y - 9, w * (1 - a0), 9); }
      if (a === 'flood') { const y = S(l + w * .7) - sky * .36; x.fillStyle = 'rgba(90,170,240,.6)'; x.fillRect(l, y, w, S(l + w * .7) - y); arrow(x, [[R1 - 6, y + 11], [l + w * .5, y + 11]], false, t); }
      if (a === 'silt') { x.fillStyle = '#e3c878'; x.beginPath(); const a0 = p.foot ? .3 : .04; for (let i = 0; i <= 12; i++) { const u = a0 + (1 - a0) * i / 12; x.lineTo(l + w * u, S(l + w * u) - (st.w === 1 ? 8 * (1 - i / 14) : 5)); } for (let i = 12; i >= 0; i--) { const u = a0 + (1 - a0) * i / 12; x.lineTo(l + w * u, S(l + w * u)); } x.fill(); note.push([.62, -13, 'new silt?']); }
      if (a.startsWith('up')) { band(z, 400, 'rgba(70,150,230,.5)'); for (const u of [.3, .6, .88]) arrow(x, [at(u, 140), at(u, z + 6)], false, t); note.push([.42, z + 9, 'saturated']); }
      if (a.startsWith('zone')) { const [e, f] = a.slice(4).split('-').map(Number); band(e, f, 'rgba(70,150,230,.8)'); note.push([.4, (e + f) / 2 + (f - e < 12 ? -13 : 0), 'saturated']); }
      if (a === 'rain') { x.strokeStyle = '#9fd3ff'; x.lineWidth = 2; for (let i = 0; i < 9; i++) { const X = l + w * (i + .5) / 9, y = 5 + (t * 1.4 + i * 17) % Math.max(10, S(X) - 22); x.beginPath(); x.moveTo(X, y); x.lineTo(X - 2, y + 10); x.stroke(); } }
      if (a.startsWith('in')) for (const u of [.36, .68]) arrow(x, [at(u, -6), at(u, Math.min(z - 4, 138))], m, t);
      if (a.startsWith('thru')) arrow(x, [at(.68, z + 8), at(.68, z + 46)], m, t);
      if (a.startsWith('side')) arrow(x, [at(.72, z), at(.97, z)], m, t);
      if (a === 'over') { arrow(x, [.12, .35, .6, .92].map(u => at(u, 0)).map(([X, Y]) => [X, Y - 9]), m, t); }
      if (a === 'foot') { arrow(x, [.03, .16, .3, .55].map(u => at(u, 0)).map(([X, Y]) => [X, Y - 11]), false, t); }
      if (a === 'none') { font(14, 1); x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('No route expected', l + w / 2, 18); }
      if (a === 'rate') { const L = RATE(), v = L[st.rate % L.length][1], r = RAIN[st.rain], ps = Math.min(r, v), sl = p.h.find(h => /slow/.test(h[0])), z0 = sl ? sl[1] : 60, W0 = v => Math.max(1.5, Math.min(26, v / r * 26)); const big = (a, b, wd) => { x.strokeStyle = '#7cc4ff'; x.lineWidth = wd; x.lineCap = 'butt'; x.beginPath(); x.moveTo(...a); x.lineTo(...b); x.stroke(); }; big(at(.5, 0), at(.5, z0), 26); big(at(.5, z0), at(.5, z0 + 55), W0(ps)); if (r - ps > .01) { const h = W0(r - ps); big([at(.5, z0)[0] - 13, at(.5, z0)[1] - h / 2], [at(.95, z0)[0], at(.95, z0)[1] - h / 2], h); note.push([.74, z0 + 9, r - ps > r - .05 ? 'almost all' : f1(r - ps) + ' held up']); } note.push([.56, z0 / 2 - 6, f1(r)]); note.push([.54, z0 + 44, f1(ps) + ' passes']); } }
    x.textBaseline = 'middle'; const tag = (X, Y, s) => { font(12, 1); x.textAlign = 'left'; const n = x.measureText(s).width; X = Math.min(X, R1 - n - 8); x.fillStyle = 'rgba(0,0,0,.6)'; x.fillRect(X - 4, Y - 7, n + 8, 14); x.fillStyle = '#fff'; x.fillText(s, X, Y + .5); };
    let last = -99; p.h.forEach(h => { const y = S(l + 8) + (h[1] + Math.min(150, h[2])) / 2 * k; if (Math.min(150, h[2]) - h[1] < 7 && k < 1.4 || y - last < 14 || y > H - 12) return; last = y; tag(l + 8, y, h[0]); }); note.forEach(n => { const [X, Y] = at(n[0], 0); tag(X, Y + (n[1] < 0 && n[2] === 'new silt?' ? n[1] : n[1] * k), n[2]); });
    const ln = st.line[key()]; if (ln && !rates) { x.strokeStyle = '#ffd34d'; x.lineWidth = 4; x.lineCap = x.lineJoin = 'round'; for (const s of ln) { x.beginPath(); s.forEach((v, i) => i ? x.lineTo(l + v[0] * w, v[1] * H) : x.moveTo(l + v[0] * w, v[1] * H)); x.stroke(); } }
    x.restore(); font(11); x.fillStyle = '#a3a3a3'; x.textAlign = 'right'; for (const z of [0, 50, 100]) { const y = S(l) + z * k; if (y < H - 6) x.fillText(z ? z : '0 cm', l - 5, y); }
  }
  function loop(n) { if (!q) return; if (page < 0 && (st.show[key()] || rates)) draw(n); raf = requestAnimationFrame(loop); }
  function paint() {
    const k = key(), L = RATE(); $('.fg .ft').innerHTML = `${P[st.p].t}<small>place ${st.p + 1} of 4</small>`; $('.og .ot').innerHTML = rates ? `${RAIN[st.rain]} mm/h arrives<small>change the water</small>` : `${SRC[st.w]}<small>water ${st.w + 1} of 4</small>`;
    const b = $('.r').children; b[0].textContent = rates ? L[st.rate % L.length][0] : st.show[k] ? 'Draw again' : 'Show routes'; b[0].className = !rates && !st.show[k] ? 'go' : ''; b[1].textContent = `Your call: ${CALL[st.call[k] || 0]}`; b[1].hidden = rates; b[2].textContent = rates ? 'Back to routes' : 'Rates'; text(); draw(performance.now());
  }
  function about(n) { page = n; const on = n >= 0; ['.fg', '.og', '.c', '.s', '.r'].forEach(s => { $(s).hidden = on; }); $('.a').hidden = $('.p').hidden = !on; if (!on) return paint(); const a = ABOUT[n]; $('.a').innerHTML = `<h2>${a[0]}</h2>` + a.slice(1).map(t => `<p>${t}</p>`).join(''); $('.p span').textContent = `${n + 1} of ${ABOUT.length}`; $('.pb').disabled = !n; $('.pn').disabled = n === ABOUT.length - 1; }
  return {
    open(o = {}) {
      if (!document.getElementById('waterways-css')) { const s = document.createElement('style'); s.id = 'waterways-css'; s.textContent = CSS; document.head.append(s); }
      const m = here(), want = String(o.soil || m).toLowerCase(), i = P.findIndex(p => p.n.toLowerCase() === want); st = { p: Math.max(0, i), w: 0, line: {}, show: {}, call: {}, rain: 3, rate: 0 }; page = -1; rates = false; let ro = null;
      const me = app.full('where the water goes', () => { cancelAnimationFrame(raf); if (ro) ro.disconnect(); if (q === me) q = null; }); q = me; const el = me.el; el.id = 'waterways';
      el.innerHTML = `<div class="h"><div><b>Where the water goes</b><small>${P.some(p => p.n.toLowerCase() === m.toLowerCase()) ? `Soil map here: ${esc(m)}` : 'Four places, not one path'}</small></div><button class="i" aria-label="About and sources">i</button><button class="x" aria-label="Close">&times;</button></div>
<div class="g fg"><button aria-label="Previous place">&lsaquo;</button><div><b class="ft"></b></div><button aria-label="Next place">&rsaquo;</button></div><div class="g og"><button aria-label="Previous water">&lsaquo;</button><div><b class="ot"></b></div><button aria-label="Next water">&rsaquo;</button></div>
<div class="c"><canvas role="img" aria-label="A cut through the soil with water routes" style="touch-action:none"></canvas></div><div class="s" aria-live="polite"></div><div class="r"><button></button><button></button><button></button></div><div style="height:6px;flex:none"></div><div class="a" hidden></div><div class="p" hidden><button class="pb" aria-label="Previous page">&lsaquo;</button><span></span><button class="pn" aria-label="Next page">&rsaquo;</button></div>`;
      const [f0, f1b] = el.querySelectorAll('.fg button'), [o0, o1] = el.querySelectorAll('.og button'), go = d => { st.p = (st.p + d + 4) % 4; st.rate = 0; paint(); }, wa = d => { if (rates) st.rain = Math.max(0, Math.min(RAIN.length - 1, st.rain + d)); else st.w = (st.w + d + 4) % 4; paint(); };
      f0.onclick = () => go(-1); f1b.onclick = () => go(1); o0.onclick = () => wa(-1); o1.onclick = () => wa(1);
      const b = el.querySelector('.r').children; b[0].onclick = () => { const k = key(); if (rates) st.rate = (st.rate + 1) % RATE().length; else if (st.show[k]) { st.show[k] = false; st.line[k] = null; } else st.show[k] = true; paint(); }; b[1].onclick = () => { const k = key(); st.call[k] = ((st.call[k] || 0) + 1) % 4; paint(); }; b[2].onclick = () => { rates = !rates; paint(); };
      el.querySelector('.x').onclick = () => page >= 0 ? about(-1) : me.close(); el.querySelector('.i').onclick = () => about(page >= 0 ? -1 : 0); el.querySelector('.pb').onclick = () => about(Math.max(0, page - 1)); el.querySelector('.pn').onclick = () => about(Math.min(ABOUT.length - 1, page + 1));
      const c = el.querySelector('canvas'); let cur = null; const pt = e => { const g = geo(), r = c.getBoundingClientRect(); return [Math.max(0, Math.min(1, (e.clientX - r.left - g.l) / g.w)), Math.max(0, Math.min(1, (e.clientY - r.top) / g.H))]; };
      c.onpointerdown = e => { if (rates || st.show[key()]) return; try { c.setPointerCapture(e.pointerId); } catch {} cur = [pt(e)]; (st.line[key()] ||= []).push(cur); }; c.onpointermove = e => { if (!cur) return; cur.push(pt(e)); draw(performance.now()); }; c.onpointerup = c.onpointercancel = () => { cur = null; };
      if (self.ResizeObserver) { ro = new ResizeObserver(() => draw(performance.now())); ro.observe(el.querySelector('.c')); } paint(); raf = requestAnimationFrame(loop);
    }, data: { P, R, RAIN }
  };
};
