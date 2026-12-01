// Cloudflare Worker: CARTO alaptérkép-csempék proxyja a fényvillamos-térképhez.
// A CARTO API-kulcs titkos változóként (secret) él: CARTO_KEY. A böngésző soha nem látja.
// Végpont: GET /{stílus}/{z}/{x}/{y}.png  vagy  /{stílus}/{z}/{x}/{y}@2x.png  (retina)

const ALLOWED_HOSTS = [
  'pinteristvan.github.io',
  'fenyvillamos.pinterphoto.com',
];
const STYLES = new Set(['dark_all', 'light_all', 'voyager', 'dark_nolabels', 'light_nolabels', 'voyager_nolabels']);
const MAX_ZOOM = 20;
// Csak Budapest és tágabb környéke (a free kvóta védelmében); 10-es zoom alatt az egész világ mehet.
const BBOX = { west: 18.6, east: 19.6, south: 47.25, north: 47.75 };
const BBOX_FROM_ZOOM = 10;
const CACHE_SECONDS = 30 * 24 * 3600;   // a csempék ritkán változnak: 30 nap a Cloudflare-en
const BROWSER_SECONDS = 7 * 24 * 3600;  // 7 nap a böngészőben

const PATH = /^\/([a-z_]+)\/(\d{1,2})\/(\d{1,7})\/(\d{1,7})(@2x)?\.png$/;

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (request.method !== 'GET' && request.method !== 'HEAD') return text('Method not allowed', 405);

    const m = url.pathname.match(PATH);
    if (!m) return text('Not found', 404);
    const [, style, zs, xs, ys, retina = ''] = m;
    const z = +zs, x = +xs, y = +ys, n = 2 ** z;
    if (!STYLES.has(style) || z > MAX_ZOOM || x >= n || y >= n) return text('Not found', 404);
    if (z >= BBOX_FROM_ZOOM && !inBbox(z, x, y)) return text('Outside the map area', 404);

    // Csak a saját oldalakról: a <img> csempekérések Referer-t küldenek (legalább az origin-t).
    if (!allowedReferer(request)) return text('Forbidden', 403);
    if (!env.CARTO_KEY) return text('CARTO_KEY secret is not set', 500);

    const cache = caches.default;
    const cacheKey = new Request(`${url.origin}/__carto/${style}/${z}/${x}/${y}${retina}.png`);
    let res = await cache.match(cacheKey);
    if (!res) {
      const sub = 'abcd'[(x + y) % 4];
      const upstream = `https://${sub}.basemaps.cartocdn.com/rastertiles/${style}/${z}/${x}/${y}${retina}.png?key=${encodeURIComponent(env.CARTO_KEY)}`;
      const up = await fetch(upstream, { cf: { cacheTtl: CACHE_SECONDS, cacheEverything: true } });
      if (!up.ok) return text(`CARTO ${up.status}`, 502);
      res = new Response(up.body, {
        headers: { 'Content-Type': 'image/png', 'Cache-Control': `public, max-age=${CACHE_SECONDS}` },
      });
      ctx.waitUntil(cache.put(cacheKey, res.clone()));
    }
    const out = new Response(res.body, res);
    out.headers.set('Cache-Control', `public, max-age=${BROWSER_SECONDS}`);
    out.headers.set('Access-Control-Allow-Origin', '*');
    out.headers.set('Vary', 'Referer');
    return out;
  },
};

function allowedReferer(request) {
  const ref = request.headers.get('Referer') || request.headers.get('Origin') || '';
  try {
    const h = new URL(ref).hostname;
    return ALLOWED_HOSTS.includes(h) || h === 'localhost' || h === '127.0.0.1';
  } catch { return false; }
}

// Csempe ↔ földrajzi koordináta (Web Mercator).
function lon2x(lon, z) { return Math.floor((lon + 180) / 360 * 2 ** z); }
function lat2y(lat, z) {
  const r = lat * Math.PI / 180;
  return Math.floor((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2 * 2 ** z);
}
function inBbox(z, x, y) {
  return x >= lon2x(BBOX.west, z) && x <= lon2x(BBOX.east, z)
      && y >= lat2y(BBOX.north, z) && y <= lat2y(BBOX.south, z);
}

function text(s, status) {
  return new Response(s, { status, headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Access-Control-Allow-Origin': '*' } });
}
