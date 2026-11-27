# Fényvillamos-térkép

Budapest ünnepi fényvillamosainak vonalai napra bontva, OSM-térképen.

- UV fényvillamos: napi útvonal és indulások a BKK nyilvános GTFS-menetrendjéből.
- Mikulásbusz, ünnepi buszok és fénytroli: útvonal és indulások szintén a GTFS-ből.
- A többi villamostípus (CAF5, KCSV-7, ICS, Combino, TW6000, Tatra, fogaskerekű): a BKK plakátja szerinti lehetséges vonalak.

Adatfrissítés: `tools/build_data.py <gtfs-mappa> data.json`, majd a `tools/template.html` `/*DATA*/null` helyére a JSON.

Élő járművek: a BKK-kulcsot egy Cloudflare Worker tartja (lásd `worker/README.md`), a térkép a `config.js` `futarProxy` címét hívja.
