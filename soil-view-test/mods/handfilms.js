// Close-up films of the hand tests. Shows nothing until films exist: mods/handfilms.json lists them. Terrafirmalog module, README.md beside it.
(self.soilMods = self.soilMods || {}).handfilms = app => {
  let list = null;
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])), ok = f => f && /^[a-z0-9-]+$/.test(f.id) && /^[a-z0-9-]+\.mp4$/.test(f.file) && f.t;
  async function films() { if (!list) { const r = await fetch('mods/handfilms.json', { cache: 'no-cache' }), j = r.ok ? await r.json() : {}; list = (j.films || []).filter(ok); } return list; }
  function play(f, then) {      // then: what "Now do it" opens; without it the film just closes
    let v, slow = false, dead = false; const p = app.full('hand film', () => { dead = true; if (v) { v.pause(); v.removeAttribute('src'); v.load(); } }); app.note('hand film: ' + f.id);
    p.el.innerHTML = `<style>.hfm{position:absolute;inset:0;background:#111;color:#fff}.hfm video{position:absolute;inset:0;width:100%;height:100%;object-fit:contain}.hfm .h{position:absolute;left:12px;right:12px;top:calc(12px + env(safe-area-inset-top,0px));background:rgba(16,16,16,.92);border-radius:16px;padding:12px 60px 12px 14px;min-height:22px}.hfm .h b{display:block;font-size:18px}.hfm .h small{color:#d0d0d0;font-size:15px}.hfm .h button{position:absolute;right:6px;top:4px;width:46px;height:46px;font-size:28px;color:#fff;background:none;border:0}.hfm .k{position:absolute;left:12px;right:12px;bottom:calc(14px + env(safe-area-inset-bottom,0px));display:flex;gap:10px}.hfm .k button{flex:1;min-height:52px;border-radius:14px;border:0;background:rgba(16,16,16,.92);color:#fff;font:600 16px inherit}.hfm .k .go{background:#f5f5f5;color:#111}</style><div class="hfm"><video muted playsinline webkit-playsinline preload="auto"></video><div class="h"><b>${esc(f.t)}</b><small></small><button aria-label="Close">&times;</button></div><div class="k"><button class="r">Replay</button><button class="s" aria-pressed="false">Slow</button><button class="go">${then ? 'Now do it' : 'Done'}</button></div></div>`;
    const $ = q => p.el.querySelector(q), step = $('.h small'), steps = Array.isArray(f.steps) ? f.steps : []; v = $('video'); v.muted = true;
    const go = () => { v.playbackRate = slow ? .5 : 1; const q = v.play(); if (q) q.catch(() => { if (!dead && !v.error) step.textContent = 'Tap Replay to start.'; }); };
    v.ontimeupdate = () => { const s = steps.filter(q => q[0] <= v.currentTime).pop(); if (s && step.textContent !== s[1]) step.textContent = s[1]; };
    v.onerror = () => { if (!dead) step.textContent = 'The film did not load. You may have no signal.'; };
    $('.r').onclick = () => { v.currentTime = 0; go(); }; $('.s').onclick = e => { slow = !slow; e.currentTarget.setAttribute('aria-pressed', slow); e.currentTarget.textContent = slow ? 'Normal speed' : 'Slow'; go(); };
    $('.go').onclick = () => { p.close(); if (then) then(); }; $('.h button').onclick = () => p.close(); v.src = 'mods/handfilms/' + f.file; go();
  }
  function pick(q, at) {      // 4 rows on a page at most
    const four = q.length <= 4, part = four ? q : q.slice(at, at + 3), rows = part.map(f => [esc(f.t), esc(f.s || 'Watch the hands'), () => play(f)]); if (!four) rows.push(['More', `${q.length} films`, () => pick(q, at + 3 < q.length ? at + 3 : 0)]);
    app.choose('hand films', 'Watch the hands', rows);
  }
  return {      // open(): list. open('ribbon', then): that film. open('ribbon', then) with no such film goes straight to then
    async open(id, then) { let q = []; try { q = await films(); } catch (e) {} if (id) { const f = q.find(f => f.id === id); return f ? play(f, then) : then ? then() : app.say('No film of this test yet.', 3000); } if (!q.length) return app.say('The films are not made yet.', 3000); pick(q, 0); }
  };
};
