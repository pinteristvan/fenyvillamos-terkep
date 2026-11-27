// Cloudflare Worker: BKK FUTÁR proxy a fényvillamos-térképhez.
// A BKK API-kulcs titkos változóként (secret) él: BKK_KEY. A böngésző soha nem látja.
// Csak egy végpontot szolgál ki: GET /vehicles (Budapest összes járműve, karcsúsítva, célállomással), 20 mp-es gyorsítótárral.

const ALLOWED_ORIGINS = [
  'https://pinteristvan.github.io',
  'https://fenyvillamos.pinterphoto.com',
];
const UPSTREAM = 'https://go.bkk.hu/api/query/v1/ws/otp/api/where/vehicles-for-location.json'
  + '?lat=47.4979&lon=19.0802&radius=20000&includeReferences=true&key=';
const CACHE_SECONDS = 20;
const QUIET_UNTIL_HOUR = 9;   // 0:00–9:00 Budapest time: empty answer, no upstream call

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const origin = request.headers.get('Origin') || '';
    const allowed = ALLOWED_ORIGINS.includes(origin);
    const cors = {
      'Access-Control-Allow-Origin': allowed ? origin : ALLOWED_ORIGINS[0],
      'Access-Control-Allow-Methods': 'GET, OPTIONS',
      'Vary': 'Origin',
    };

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: { ...cors, 'Access-Control-Max-Age': '86400' } });
    }
    if (request.method !== 'GET' || url.pathname !== '/vehicles') {
      return new Response('Not found', { status: 404, headers: cors });
    }
    if (origin && !allowed) {
      return new Response('Forbidden', { status: 403 });
    }
    if (!env.BKK_KEY) {
      return json({ code: 500, text: 'BKK_KEY secret is not set' }, 500, cors);
    }

    // Night stop: no festive vehicle runs between midnight and 9:00 (Budapest), so BKK isn't asked at all then.
    const bpHour = Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Budapest', hour: '2-digit', hourCycle: 'h23' }).format(new Date()));
    if (bpHour < QUIET_UNTIL_HOUR) {
      return json({ t: Date.now(), list: [], closed: true }, 200, cors);
    }

    // Shared cache: however many people watch the map, BKK gets at most one request per 20 s per data centre.
    const cache = caches.default;
    const cacheKey = new Request(new URL('/__bkk_vehicles', url.origin).toString());
    let cached = await cache.match(cacheKey);
    if (!cached) {
      const upstream = await fetch(UPSTREAM + encodeURIComponent(env.BKK_KEY), {
        headers: { 'Accept': 'application/json' },
        cf: { cacheTtl: 0 },
      });
      if (!upstream.ok) {
        return json({ code: upstream.status, text: 'A BKK most nem válaszol' }, 502, cors);
      }
      cached = new Response(JSON.stringify(slim(await upstream.json())), {
        headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': `public, max-age=${CACHE_SECONDS}` },
      });
      ctx.waitUntil(cache.put(cacheKey, cached.clone()));
    }
    const res = new Response(cached.body, cached);
    for (const [k, v] of Object.entries(cors)) res.headers.set(k, v);
    res.headers.set('Cache-Control', 'no-store');
    return res;
  },
};

function json(obj, status, headers) {
  return new Response(JSON.stringify(obj), { status, headers: { ...headers, 'Content-Type': 'application/json' } });
}

// Only the fields the map uses, plus the trip headsign and stop name from the references (~5x smaller).
function slim(d) {
  const refs = d?.data?.references || {};
  const trips = refs.trips || {}, stops = refs.stops || {};
  return {
    t: d?.currentTime,
    list: (d?.data?.list || []).filter(v => v.location).map(v => ({
      p: v.licensePlate, l: v.label, r: v.routeId, trip: v.tripId,
      lat: v.location.lat, lon: v.location.lon, b: v.bearing, u: v.lastUpdateTime,
      h: trips[v.tripId]?.tripHeadsign, s: stops[v.stopId]?.name, st: v.status,
    })),
  };
}
