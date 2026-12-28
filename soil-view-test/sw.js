// Terrafirmalog without signal. Everything the page opened, and the tools themselves, stay on the phone and answer when the network does not.
// The network always comes first, so nobody works with an old version while there is signal. The log, the shared map and the soil service are never stored here.
const NAME = 'terrafirmalog-1', LANDS = ['elevation.nationalmap.gov', 'basemap.nationalmap.gov', 'imagery.nationalmap.gov'], MOST = 700, WAIT = 6000;
const SHARE = ["mods/layers/", "mods/sunlight/", "mods/ground2/", "mods/plants/", "mods/streets/", "land/change/", "land/more/", "land/z12/", "land/old/", "lidar/", "soils/"], BASE = new URL('../soil-view/', self.registration.scope).href, shared = h => SHARE.some(d => h.startsWith(BASE + d)), move = h => { const q = h.slice(self.registration.scope.length); return h.startsWith(self.registration.scope) && SHARE.some(d => q.startsWith(d)) ? BASE + q : h; };
let weak = 0;      // after one slow answer the kept copies are used first for half a minute
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
const plain = h => { const u = new URL(h); if (/\/soils\//.test(u.pathname)) u.search = ''; return u.href; };      // the stored soils carry the page's version in their address
const keyOf = r => r.mode === 'navigate' ? new URL('./', self.registration.scope).href : plain(r.url);
async function trim(c) { const L = (await c.keys()).filter(r => new URL(r.url).origin !== self.location.origin); for (const r of L.slice(0, Math.max(0, L.length - MOST))) await c.delete(r); }
let puts = 0;
async function store(key, res) { try { const c = await caches.open(NAME); if (/\/app\.js\?v=/.test(key)) for (const r of await c.keys()) if (/\/app\.js\?v=/.test(r.url) && r.url !== key) await c.delete(r); await c.put(key, res); if (++puts % 60 === 0) await trim(c); } catch (e) { try { await trim(await caches.open(NAME)); } catch (x) {} } }
async function answer(e) {
  const key = keyOf(e.request), got = async () => (await caches.open(NAME)).match(key), net = fetch(e.request).then(r => { if (r.ok && r.status === 200 && r.type !== 'opaque') e.waitUntil(store(key, r.clone())); return r; });
  if (Date.now() < weak) { const k = await got(); if (k) { net.catch(() => {}); return k; } }
  let t; const slow = new Promise(k => { t = setTimeout(k, WAIT, 'slow'); });
  try { const r = await Promise.race([net, slow]); clearTimeout(t); if (r !== 'slow') { if (r.ok || r.status === 404) return r; return await got() || r; } weak = Date.now() + 30000; return await got() || await net; } catch (x) { clearTimeout(t); const k = await got(); if (k) return k; throw x; }
}
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url); if (r.method !== 'GET' || r.headers.has('range')) return; const own = u.origin === self.location.origin; if (own ? !u.href.startsWith(self.registration.scope) && !shared(u.href) || /\/sw\.js$/.test(u.pathname) : !LANDS.includes(u.hostname)) return; e.respondWith(answer(e));
});
// The page asks for files to be kept: { keep: [names], tag }. It hears how many are in: { kept, of }.
self.addEventListener('message', e => {
  const q = e.data || {}; if (!Array.isArray(q.keep)) return; e.waitUntil((async () => {
    const c = await caches.open(NAME), tell = m => { try { e.source && e.source.postMessage(m); } catch (x) {} }, L = q.keep; let n = 0, bad = 0, i = 0;
    const one = async () => { while (i < L.length) { const u = plain(move(new URL(L[i++], self.registration.scope).href)); try { if (q.fresh || !(await c.match(u))) { const r = await fetch(u); if (!r.ok) throw 0; await store(u, r); } n++; } catch (x) { bad++; } if ((n + bad) % 8 === 0) tell({ kept: n, of: L.length, id: q.id }); } };
    await Promise.all([one(), one(), one()]); tell({ kept: n, bad, of: L.length, done: true, id: q.id });
  })());
});
