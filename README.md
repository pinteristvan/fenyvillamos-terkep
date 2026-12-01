# Fényvillamos-térkép

Budapest ünnepi fényvillamosainak vonalai napra bontva.

- UV fényvillamos: napi útvonal és indulások a BKK nyilvános GTFS-menetrendjéből.
- Mikulásbusz, ünnepi buszok és fénytroli: útvonal és indulások szintén a GTFS-ből.
- Élő helyzet: BKK FUTÁR, Cloudflare Workeren át (`worker/`).

Adatfrissítés: `tools/build_data.py <gtfs-mappa> data.json`, majd a `tools/template.html` `/*DATA*/null` helyére a JSON.

Alaptérkép: Sötét (CARTO Dark Matter) / Világos (CARTO Voyager) a `worker-carto/` Workeren át (CARTO-kulcs titokként, lásd `worker-carto/README.md`), tartalék: OSM, helyi fájlnál Esri. A `config.js` `tileProxy` címe kapcsolja be.

Élő járművek: a BKK-kulcsot egy Cloudflare Worker tartja (lásd `worker/README.md`), a térkép a `config.js` `futarProxy` címét hívja.
