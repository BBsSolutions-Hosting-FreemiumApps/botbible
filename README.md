# botbible: Elohim YHWH Studiebijbel 2026 (studiebot.bbss.pro)

Dit is één Cloudflare Worker (`studiebot`) met:
- **de studiebijbel-site**:
  - bijbeltekst per vers, met Bens aantekeningen ernaast (desktop) of uitklapbaar onder het vers (mobiel);
  - zoeken op vers (`Genesis 6:7`) of op woord (max. 100 treffers);
  - klikbare `{Boek h:v}`-verwijzingen;
  - elk vers heeft een eigen URL (`/genesis/6#7`).
- **de vraagpagina** `/vraag`: een bezoeker stelt een vraag (max. 500 tekens, met Turnstile). De Worker stuurt die door naar de vraagbot (022e) en toont het antwoord als platte tekst.
- **de API** `/api/vraag` en `/api/antwoord`, op dezelfde host (same-origin, geen CORS).

De HTML/CSS/JS zit ingebouwd in `dist/worker.js` (deploy via API-upload, zonder static assets). De bijbeldata (ca. 10 MB) komt in een nieuwe KV-namespace `studiebot-data` (binding `DATA`, sleutels `v9/...`) en wordt alleen gelezen. De oude namespace `elohim-studiebijbel-data` wordt door deze Worker niet gebruikt en hoeft niet te worden aangeraakt.

**Status: testversie. Niets is gedeployed.**

## Mappen
```
site/            bron van de pagina's: index.html, app.js, style.css, vraag.html, vraag.js, vraag.css
src/worker.js    Worker-code (routes, API, KV, Turnstile, rate limit)
src/assets.js    gegenereerd uit site/ (npm run build)
dist/worker.js   gebundelde Worker, één ESM-bestand: dit wordt geüpload (gegenereerd, wel gecommit)
data/            bijbeldata v9 als JSON (boeken.json, zoek.json, b/<boek>.json) + niet-gekoppeld.txt + stats.json
scripts/         build-data.mjs, build-assets.mjs, bundle.mjs, maak-kv-bulk.mjs, maak-wrangler.sh
test/            local-server.mjs (nep-KV, Turnstile-stub, nep-vraagbot), test-vraag/test-site/test-repo, run-all.sh
docs/            architectuur.md, deploy.md, open-plekken.md
wrangler.example.toml, .dev.vars.example   alleen plekhouders
```
Niet in git: `node_modules/`, `.dev.vars`, `.wrangler/`, `wrangler.toml`, `kv-upload/`, `screenshots/` (die maakt `npm test` opnieuw) en testuitvoer.

## Lokaal draaien
1. Node 20+ en een lokale Chrome/Chromium (voor de tests; ander pad via `CHROME_PATH`).
2. `npm install`
3. `npm start` en open `http://127.0.0.1:8799/` en `http://127.0.0.1:8799/vraag`. Lokaal draait alles met nep-KV, een Turnstile-stub en een nep-vraagbot die na 3 s een VOORBEELD-antwoord terugstuurt. De sleutels zijn testwaarden met "NIET-ECHT".
4. Data opnieuw maken uit de bronbestanden: `npm run build:data -- <map met studiebijbel-v9.txt en studynotes-v9.txt>` (of `BRON_DIR=...`).

## Testen
`npm test` bouwt `src/assets.js` en `dist/worker.js`, start de lokale server tegen `dist/worker.js` en draait drie testbestanden:
- **test-vraag**: API, Turnstile, 401/404/413/429, privacy, polling en stoppen na 10 min, platte tekst, aanspreekvorm.
- **test-site**: verzen, aantekening naast/onder het vers en visueel apart, zoeken op vers en woord, `{Boek h:v}`-links, de knop naar /vraag, geen horizontale scroll, geen JS-fouten.
- **test-repo**:
  - geen machinepaden of sleutels;
  - DATA alleen-lezen;
  - `dist/worker.js` zelfstandig en actueel, en de grootte;
  - `maak-wrangler.sh` met nep-env-bestanden.

Screenshots komen in `screenshots/`.

## Deployen naar Cloudflare (alleen na Bens OK)
De volledige uitleg met de exacte upload-metadata staat in [docs/deploy.md](docs/deploy.md). In het kort:
1. `npm ci && npm test`
2. Maak de KV-namespace voor vragen aan → `[VRAGEN-KV-ID]`.
3. Maak de nieuwe KV-namespace `studiebot-data` aan → `[DATA-KV-ID]` (binding `DATA`).
4. `npm run kv-bulk` en upload `kv-upload/data-v9-bulk.json` via de bulk-API naar `studiebot-data`. `elohim-studiebijbel-data` wordt niet gebruikt en hoeft niet te worden aangeraakt.
5. Upload `dist/worker.js` als Worker **`studiebot`** (`main_module: worker.js`, `compatibility_date: [COMPATIBILITY-DATUM]`, bindings zie docs/deploy.md). De oude Worker `elohim-studiebijbel` blijft onaangeroerd.
6. Zet de secrets `TURNSTILE_SECRET`, `VRAAGBOT_SENDER_KEY`, `ANTWOORD_SLEUTEL` en `RL_ZOUT`, via de secrets-API of als `secret_text` in de metadata. Met wrangler kan het ook: `wrangler secret put <NAAM>`.
7. Koppel de custom domain `studiebot.bbss.pro` aan de Worker `studiebot` (zone `[ZONE-NAAM]` = bbss.pro).
8. Maak de Turnstile-widget voor studiebot.bbss.pro en zet de sitekey als var `TURNSTILE_SITEKEY`.
9. Geef 022e de antwoord-URL en `[ANTWOORD-SLEUTEL]`, en zet de webhookgegevens in de Worker.
10. Controleer `/genesis/6#7`, `/vraag` en een testvraag.

Voor lokaal gebruik met wrangler: `scripts/maak-wrangler.sh [cloudflare.env] [antwoord.env]` maakt een (gitignored) `wrangler.toml` zonder geheimen. Standaard leest het `../geheim/cloudflare.env` en `../geheim/antwoord.env` naast de repo.

## Koppelformaat met 022e (vraagbot)
- **Worker naar 022e**: `POST` naar `[VRAAGBOT-WEBHOOK-URL]` met JSON `{"id","vraag"}` en de sender key in header `[SENDER-KEY-HEADER]` (waarde `[VRAAGBOT-SENDER-KEY]`).
- **022e terug**: `POST /api/antwoord` met body `{"id","antwoord"}`, platte tekst, max ca. 4000 tekens, header `Authorization: Bearer [ANTWOORD-SLEUTEL]`.
- **Aantekeningregels** in het antwoord beginnen met `Aantekening van Ben (blok [n]):`. De vraagpagina toont die apart, nooit als bijbeltekst.
- Vragen en antwoorden staan maximaal 1 uur in `VRAGEN_KV`. Het blijvende logboek ("zonder persoonsgegevens bewaard om de studiebijbel te verbeteren") houdt 022e bij. De Worker bewaart niets blijvend.

## Open plekken
Details in [docs/open-plekken.md](docs/open-plekken.md).
- **Plekhouders**: `[TURNSTILE-SITEKEY]`, `[TURNSTILE-SECRET]`, `[VRAAGBOT-WEBHOOK-URL]`, `[SENDER-KEY-HEADER]`, `[VRAAGBOT-SENDER-KEY]`, `[ANTWOORD-SLEUTEL]`, `[VRAGEN-KV-ID]`, `[DATA-KV-ID]`, `[WORKER-NAAM]` (= `studiebot`), `[COMPATIBILITY-DATUM]`, `[ZONE-NAAM]` (= bbss.pro), `[RL-ZOUT]`, en voor wie deployt `[ACCOUNT-ID]`.
- **Data**:
  - KV `studiebot-data` bestaat nog niet en de v9-data is nog niet geüpload;
  - 8 van de 1494 aantekeningen zijn niet gekoppeld;
  - 365 gecombineerde verskoppen konden niet per vers gesplitst worden;
  - de betekenis van de types [#], [!] en [?] ontbreekt;
  - het is nog niet beslist of de repo openbaar mag (data/ bevat de volledige tekst).
- **Niet te testen zonder deploy**: echte Turnstile, echte KV en Cache, de koppeling met 022e, en de custom domain en het certificaat.

## Overdracht voor Claude
**Wat er is**:
- een werkende testversie van de site en de vraagpagina;
- de Worker met de API;
- het data-buildscript;
- deploydocumentatie met de exacte upload-metadata;
- testen die alles lokaal controleren.

**Alle tests draaien**: `npm install` en dan `npm test`. Alles moet slagen.

**Wat nog open staat**:
- Turnstile: widget maken, sitekey (var) en secret zetten.
- De koppeling met 022e: webhook-URL, header-naam, sender key en antwoord-sleutel.
- Het domein studiebot.bbss.pro: custom domain aan Worker `studiebot`.
- KV `studiebot-data` aanmaken en de v9-data uploaden.
- De punten onder "Open plekken" hierboven.

**Regels** (zie ook [CLAUDE.md](CLAUDE.md)):
- Bijbeltekst en aantekeningen blijven altijd gescheiden.
- Niets verzinnen.
- Aanspreekvorm: u.
- De RTF-bestanden worden nooit aangeraakt.
- Geen sleutels of ids in de repo.
- Na elke wijziging `npm test` draaien.
- Niets deployen of pushen zonder Bens OK.
