// Weltenwürfel: liefert das Spiel aus, holt Texturen und Schriften über die eigene Domain und führt die Rangliste.
const SEG = { 4: 38, 6: 34, 8: 31, 10: 29, 12: 28, 20: 25 };
const DI = { 4: 0, 6: 1, 8: 2, 10: 3, 12: 4, 20: 5 };
const TEX = ['cobblestone_floor_08', 'forrest_ground_01', 'asphalt_02', 'burned_ground_01', 'snow_02', 'moon_01'];
const FONTS = 'https://fonts.googleapis.com/css2?family=Alegreya+Sans:wght@500;700;800&family=Grenze+Gotisch:wght@500;700&display=swap';
const THREEJS = 'https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js';
const LONG = 'public, max-age=31536000, immutable';
const SAFE = {
  'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer', 'permissions-policy': 'camera=(), microphone=(), geolocation=()',
  'content-security-policy': "default-src 'none'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; font-src 'self'; img-src 'self' data: blob:; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'"
};
const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' } });
const int = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi;
const pull = (url, ua) => fetch(url, { headers: { 'user-agent': ua || 'Weltenwuerfel/1.0 (weltenwuerfel.syntherra.app)' }, cf: { cacheEverything: true, cacheTtlByStatus: { '200-299': 31536000, '400-599': 0 } } });
const asset = async (url, type) => { const r = await pull(url); return r.ok ? new Response(r.body, { headers: { 'content-type': type, 'cache-control': LONG, 'x-content-type-options': 'nosniff' } }) : new Response('Nicht erreichbar', { status: 502 }); };

function points(e) {
  const win = e.won ? e.die * 1500 + Math.max(0, 3000 - (e.secs - e.die * SEG[e.die]) * 20) : 0;
  return Math.round((e.kills * 10 + e.lvl * 150 + e.worlds * 400 + e.n20 * 100 + win) * (1 + DI[e.die] * .15));
}
function problem(e, elapsed) { // grobe Plausibilität, damit niemand Fantasiewerte einträgt
  if (!int(e.secs, 5, 7200) || !int(e.lvl, 1, 200) || !int(e.kills, 0, 200000) || !int(e.worlds, 0, e.die) || !int(e.n20, 0, 400) || (e.won !== 0 && e.won !== 1)) return 'Ungültige Werte';
  if (elapsed < e.secs * .95 - 4) return 'Zeit passt nicht';
  if (e.kills > e.secs * 40 + 100 || e.lvl > 10 + e.secs / 4 || e.n20 > e.lvl * 2 + 20) return 'Werte passen nicht zusammen';
  if (e.won && (e.worlds !== e.die || e.secs < e.die * SEG[e.die] * .85)) return 'Sieg passt nicht zur Zeit';
  return '';
}
async function api(req, env, url) {
  const p = url.pathname.slice(5), db = env.DB, now = Date.now();
  if (req.method === 'GET' && p === 'ping') return json({ ok: true });
  if (req.method === 'GET' && p === 'top') {
    const die = Number(url.searchParams.get('die')); if (!(die in SEG)) return json({ error: 'Unbekannter Würfel' }, 400);
    const r = await db.prepare('SELECT name, die, score, won, lvl, worlds, secs, kills, n20 FROM scores WHERE die = ?1 ORDER BY score DESC, id LIMIT 50').bind(die).all(); return json({ rows: r.results });
  }
  if (req.method !== 'POST') return json({ error: 'Nicht gefunden' }, 404);
  const from = req.headers.get('origin'); if (!from || new URL(from).host !== url.host) return json({ error: 'Nicht erlaubt' }, 403);
  if (Number(req.headers.get('content-length') || 0) > 2000) return json({ error: 'Zu groß' }, 413);
  let e; try { e = JSON.parse((await req.text()).slice(0, 2000)); } catch { return json({ error: 'Ungültige Anfrage' }, 400); } if (!e || typeof e !== 'object' || !(e.die in SEG)) return json({ error: 'Unbekannter Würfel' }, 400); e.die = Number(e.die);
  if (p === 'start') {
    const busy = await db.prepare('SELECT COUNT(*) AS n FROM runs WHERE started > ?1').bind(now - 10000).first('n'); if (busy > 60) return json({ error: 'Gerade zu viele Anfragen' }, 429);
    const run = crypto.randomUUID(); await db.batch([db.prepare('DELETE FROM runs WHERE started < ?1').bind(now - 86400000), db.prepare('INSERT INTO runs (id, die, started) VALUES (?1, ?2, ?3)').bind(run, e.die, now)]); return json({ run });
  }
  if (p === 'score') {
    const name = String(e.name || '').normalize('NFC').replace(/[^\p{L}\p{N} ._\-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 16); if (name.length < 2) return json({ error: 'Name zu kurz' }, 400);
    const run = await db.prepare('SELECT die, started, used FROM runs WHERE id = ?1').bind(String(e.run || '')).first(); if (!run || run.used || run.die !== e.die) return json({ error: 'Lauf unbekannt oder schon eingetragen' }, 409);
    const bad = problem(e, (now - run.started) / 1000); if (bad) return json({ error: bad }, 422);
    const done = await db.prepare('UPDATE runs SET used = 1 WHERE id = ?1 AND used = 0').bind(e.run).run(); if (!done.meta.changes) return json({ error: 'Schon eingetragen' }, 409);
    const score = points(e); await db.prepare('INSERT INTO scores (name, die, score, won, lvl, worlds, secs, kills, n20, created) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10)').bind(name, e.die, score, e.won, e.lvl, e.worlds, e.secs, e.kills, e.n20, now).run();
    const above = await db.prepare('SELECT COUNT(*) AS n FROM scores WHERE die = ?1 AND score > ?2').bind(e.die, score).first('n'); return json({ rank: above + 1, score });
  }
  return json({ error: 'Nicht gefunden' }, 404);
}
// Eine Spielversion kommt genau einmal aus dem GitHub-Projekt, wird gegen ihre Prüfsummen verglichen und liegt danach in der Datenbank.
// env.RELEASE = {v, base, sha:[...]} legt fest, welche Version ausgeliefert wird.
const hex = async s => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))].map(b => b.toString(16).padStart(2, '0')).join('');
async function release(env, RELEASE) {
  const get = async () => (await env.DB.prepare('SELECT data FROM files WHERE name = ?1 ORDER BY part').bind(RELEASE.v).all()).results.map(x => x.data); let parts = await get(); if (parts.length && parts.length === RELEASE.sha.length) return parts.join('');
  if (!RELEASE.sha.length) return ''; parts = [];
  for (let i = 0; i < RELEASE.sha.length; i++) { const r = await fetch(RELEASE.base + i + '.txt'); if (!r.ok) throw new Error('Quelle antwortet mit ' + r.status); const t = await r.text(); if (await hex(t) !== RELEASE.sha[i]) throw new Error('Pruefsumme passt nicht, Teil ' + i); parts.push(t); }
  await env.DB.batch(parts.map((t, i) => env.DB.prepare('INSERT OR REPLACE INTO files (name, part, data) VALUES (?1, ?2, ?3)').bind(RELEASE.v, i, t)).concat(env.DB.prepare('DELETE FROM files WHERE name <> ?1').bind(RELEASE.v))); return parts.join('');
}
async function page(req, env) {
  const RELEASE = JSON.parse(env.RELEASE), data = await release(env, RELEASE); if (!data) return new Response('Das Spiel wird gerade eingerichtet.', { status: 503, headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' } });
  const tag = '"' + RELEASE.v + '"', headers = { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-cache', etag: tag, ...SAFE }; if ((req.headers.get('if-none-match') || '').includes(RELEASE.v)) return new Response(null, { status: 304, headers });
  const raw = Uint8Array.from(atob(data), c => c.charCodeAt(0));
  if (/\bgzip\b/.test(req.headers.get('accept-encoding') || '')) return new Response(raw, { headers: { ...headers, 'content-encoding': 'gzip' }, encodeBody: 'manual' });
  return new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip')), { headers });
}
export default {
  async fetch(req, env) {
    const url = new URL(req.url), p = url.pathname;
    try {
      if (p.startsWith('/api/')) return await api(req, env, url); if (req.method !== 'GET' && req.method !== 'HEAD') return new Response('Nicht erlaubt', { status: 405 });
      if (p === '/' || p === '/index.html') return await page(req, env); if (p === '/three.js') return await asset(THREEJS, 'text/javascript; charset=utf-8');
      const t = /^\/tex\/([a-z0-9_]+)_(diff|nor_gl|arm)\.jpg$/.exec(p); if (t && TEX.includes(t[1])) return await asset('https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/' + t[1] + '/' + t[1] + '_' + t[2] + '_1k.jpg', 'image/jpeg');
      if (p === '/fonts.css') { const r = await pull(FONTS, 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36'); if (!r.ok) return new Response('', { status: 502 }); return new Response((await r.text()).replaceAll('https://fonts.gstatic.com/', '/gf/'), { headers: { 'content-type': 'text/css; charset=utf-8', 'cache-control': 'public, max-age=604800' } }); }
      if (/^\/gf\/s\/(alegreyasans|grenzegotisch)\/[\w\-./]+\.woff2$/.test(p) && !p.includes('..')) return await asset('https://fonts.gstatic.com/' + p.slice(4), 'font/woff2');
      return new Response('Nicht gefunden', { status: 404 });
    } catch (err) { console.error(err); return p.startsWith('/api/') ? json({ error: 'Serverfehler' }, 500) : new Response('Serverfehler', { status: 500 }); }
  }
};
