# BKK-proxy (Cloudflare Worker)

A térkép élő rétege ezen keresztül kéri le a járműveket; a BKK API-kulcs titokként a Workerben van.

## Telepítés a Cloudflare-felületen (kb. 5 perc)
1. Cloudflare dashboard → **Workers & Pages → Create → Create Worker**, név: `fenyvillamos-bkk` → **Deploy**.
2. **Edit code** → töröld a mintakódot, másold be a `worker.js` teljes tartalmát → **Deploy**.
3. **Settings → Variables and Secrets → Add**: Type `Secret`, Name `BKK_KEY`, Value: a BKK API-kulcs → **Deploy**.
4. **Settings → Domains & Routes → Add → Custom domain**: `fenyvillamos-api.pinterphoto.com` → **Add domain**.
   (A gyorsítótár csak saját domainen működik, a `workers.dev` címen nem.)
5. Próba: `https://fenyvillamos-api.pinterphoto.com/vehicles` → JSON-t kell kapnod.

## Vagy wrangler-rel
```
cd worker
npx wrangler login
npx wrangler secret put BKK_KEY
npx wrangler deploy
```
