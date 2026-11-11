# Architectuur

```
browser ──► Worker "studiebot" (studiebot.bbss.pro, custom domain)
             ├─ /, /<boek>, /<boek>/<h>   → index.html (ingebouwd)        site: verzen + aantekeningen + zoeken
             ├─ /app.js, /style.css, /vraag.css, /vraag.js (ingebouwd)
             ├─ /vraag                     → vraag.html (sitekey ingevuld uit var TURNSTILE_SITEKEY)
             ├─ /data/boeken.json | zoek.json | b/<boek>.json  → KV DATA, sleutel v9/… (alleen lezen, Cache-API)
             ├─ POST /api/vraag            → Turnstile → KV VRAGEN_KV {status:'wacht'} → POST naar 022e
             ├─ POST /api/antwoord         ◄── 022e (Bearer) → KV {status:'klaar', antwoord}
             └─ GET  /api/antwoord?id=     ◄── browser pollt elke 3 s, stopt na 10 min
```

## Worker als relay
De Worker beantwoordt zelf geen vragen. Hij geeft de vraag door aan de vraagbot (022e) en bewaart het antwoord kort zodat de browser het kan ophalen. Alle HTML/CSS/JS zit in `dist/worker.js` ingebouwd, omdat de deploy via de API-upload gaat (geen static assets).

## /api/vraag
1. Alleen `POST`, `Content-Type: application/json`, body max 20 kB. Een `Origin` van buiten (anders dan de eigen host of `https://studiebot.bbss.pro`) krijgt 403.
2. Rate limit (zie onder), 429 bij te veel.
3. Lengte 1–500 tekens (na trimmen, besturingstekens eruit), anders 400.
4. Turnstile-check via `siteverify` met `TURNSTILE_SECRET`. Er wordt **geen** `remoteip` meegestuurd. Mislukt: 403.
5. `crypto.randomUUID()` → `VRAGEN_KV` `v:<id>` = `{"status":"wacht"}` met TTL 3600.
6. `POST` naar `VRAAGBOT_WEBHOOK_URL` met body `{"id","vraag"}` en header `<SENDER_KEY_HEADER>: <VRAAGBOT_SENDER_KEY>`. Geen IP, user-agent of andere bezoekersdata. Lukt dat niet: status `fout`, 502.
7. Antwoord aan de browser: `{"id"}`.

## /api/antwoord
- `POST` (door 022e): header `Authorization: Bearer <ANTWOORD_SLEUTEL>` (constant-time vergeleken via SHA-256 + XOR), body `{"id","antwoord"}`; platte tekst, max 4000 tekens. Zonder juiste sleutel 401, onbekend id 404, te lang 413. Daarna `{"status":"klaar","antwoord"}` met TTL 3600.
- `GET ?id=`: `{"status"}` of `{"status":"klaar","antwoord"}`; onbekend of verlopen id 404.

## Polling
`vraag.js` vraagt elke 3 s `GET /api/antwoord?id=` en stopt na 10 minuten met een nette melding. Het antwoord wordt met `textContent` getoond, nooit als HTML. Regels die beginnen met `Aantekening van Ben (blok [n]):` worden in een apart kader getoond, nooit als bijbeltekst.

## KV en TTL
- `DATA` (nieuwe namespace `studiebot-data`): alleen lezen, sleutels `v9/...`. De oude namespace `elohim-studiebijbel-data` wordt niet gebruikt. De code bevat geen `put`/`delete` op `DATA`; een test dwingt dat af.
- `VRAGEN_KV`: `v:<uuid>` (vraagstatus en antwoord, TTL 3600) en `rl:vraag:<hash>` (teller, TTL = venster). De Worker bewaart niets blijvend.

## Turnstile
Het widget-script komt van `challenges.cloudflare.com` (toegestaan in de CSP van `/vraag`). De sitekey is een var en wordt bij het serveren in de HTML gezet, zodat een nieuwe sitekey geen nieuwe build vraagt.

## Rate limit met gehasht IP
Sleutel = SHA-256(`IP | endpoint | tijdvenster | RL_ZOUT`), ingekort tot 16 bytes. Het IP zelf wordt nergens opgeslagen of doorgestuurd.
- `POST /api/vraag`: 5 per 10 minuten, teller in `VRAGEN_KV`.
- `GET /api/antwoord`: 300 per 10 minuten (10 min pollen elke 3 s = ca. 200, plus marge), en `POST /api/antwoord`: 60 per minuut. Beide in het geheugen per Worker-isolate (best effort, bespaart KV-schrijfacties).

## Logboek bij 022e
De zin "Uw vraag en het antwoord worden zonder persoonsgegevens bewaard om de studiebijbel te verbeteren." klopt doordat **022e** een logboek bijhoudt van wat het via de webhook krijgt (`id`, `vraag`) en terugstuurt. De Worker zelf bewaart niets blijvend.

## Site en data
`scripts/build-data.mjs` zet `studiebijbel-v9.txt` en `studynotes-v9.txt` om naar `data/` (per boek: verzen met tekst, kopregels, verwijzingen en Bens aantekeningen). De site laadt per boek één JSON-bestand en voor woordzoeken eenmalig `zoek.json`; het zoeken gebeurt in de browser en toont max. 100 treffers. `{Boek h:v}` wordt alleen een link als dat vers in v9 bestaat.
