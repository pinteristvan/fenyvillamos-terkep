# CARTO-csempeproxy (Cloudflare Worker)

A térkép „Sötét” (CARTO Dark Matter) és „Világos” (CARTO Voyager) alaptérképe ezen keresztül jön.
A CARTO API-kulcs titokként a Workerben van, a böngésző csak a Worker címét látja.

Amit a Worker enged: csak a `pinteristvan.github.io` és `fenyvillamos.pinterphoto.com` oldalról (Referer alapján, plusz localhost),
csak néhány CARTO-stílust, és 10-es zoomtól csak Budapest környékét. Így idegenek nem tudják elhasználni a havi ingyenes keretet
(nem kereskedelmi célra 5 millió csempe/hó). A csempéket 30 napig a Cloudflare, 7 napig a böngésző gyorsítótárazza.

## Telepítés wrangler-rel
```
cd worker-carto
npx wrangler login              # ha még nem vagy belépve
npx wrangler secret put CARTO_KEY
#   → a kérdésre illeszd be a CARTO API-kulcsot (kis- és nagybetű számít!), Enter
#   Ha azt kérdezi, létrehozza-e a "fenyvillamos-carto" Workert, válaszolj igennel.
npx wrangler deploy
```
A deploy kiírja a címet, pl. `https://fenyvillamos-carto.p-isti9987.workers.dev`.

Próba a böngészőben (a Referer-ellenőrzés miatt közvetlenül megnyitva 403-at ad, ez rendben van):
```
curl -H "Referer: https://pinteristvan.github.io/" -o proba.png \
  https://fenyvillamos-carto.p-isti9987.workers.dev/dark_all/13/4530/2872.png
```
A `proba.png` egy sötét budapesti térképcsempe legyen. Ha „API KEY REQUIRED” felirat van rajta, a kulcs rossz.

Kulcscsere később: újra `npx wrangler secret put CARTO_KEY` (újra-deploy nem kell).

## Vagy a Cloudflare-felületen
1. **Workers & Pages → Create → Create Worker**, név: `fenyvillamos-carto` → **Deploy**.
2. **Edit code** → a mintakód helyére a `worker.js` teljes tartalma → **Deploy**.
3. **Settings → Variables and Secrets → Add**: Type `Secret`, Name `CARTO_KEY`, Value: a CARTO-kulcs → **Deploy**.

## A CARTO-felületen
A kulcsot ne korlátozd weboldal-címre (website restriction): a kérést a Worker küldi, nem a böngésző, ezért nincs Referer, és a CARTO 403-mal elutasítaná.
A védelmet a Worker adja.

## A térkép oldalán
`config.js`: `tileProxy: 'https://fenyvillamos-carto.p-isti9987.workers.dev'`. Ha üres vagy a Worker nem válaszol, a térkép magától OSM-re (helyi fájlnál Esrire) vált.
