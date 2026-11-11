# Deployen (via de Cloudflare-API-upload)

> Alleen na Bens OK. Deze repo deployt zelf niets. Vervang alle `[…]` door de echte waarden. Die waarden staan buiten de repo, nooit in git.

Benodigd: een API-token met de rechten *Workers Scripts: Edit*, *Workers KV Storage: Edit* en *Workers Routes/Custom Domains: Edit* voor zone `bbss.pro`. `[ACCOUNT-ID]` en de zone-id van `[ZONE-NAAM]` (bbss.pro) moeten bekend zijn.

## Stappen
1. **Bouwen en testen**: `npm ci && npm test`. Dat maakt `dist/worker.js` (gecommit; `npm test` controleert dat hij actueel is).
2. **KV voor vragen**: maak een nieuwe namespace aan (bijv. `studiebot-vragen`) → `[VRAGEN-KV-ID]`.
   `POST /accounts/[ACCOUNT-ID]/storage/kv/namespaces` met body `{"title":"studiebot-vragen"}`.
3. **Nieuwe KV `studiebot-data` aanmaken** → `[DATA-KV-ID]` (binding `DATA`):
   `POST /accounts/[ACCOUNT-ID]/storage/kv/namespaces` met body `{"title":"studiebot-data"}`.
4. **Bijbeldata v9 in `studiebot-data`** (eenmalig, en opnieuw na elke `npm run build:data`):
   - `npm run kv-bulk` maakt `kv-upload/data-v9-bulk.json`: 68 sleutels `v9/...`, ca. 10 MB.
   - Upload met `PUT /accounts/[ACCOUNT-ID]/storage/kv/namespaces/[DATA-KV-ID]/bulk`, body = de inhoud van dat bestand.
   - De oude namespace `elohim-studiebijbel-data` wordt niet meer door deze Worker gebruikt en hoeft niet te worden aangeraakt.
5. **Worker uploaden** (nieuwe naam `studiebot`; `elohim-studiebijbel` niet aanraken):
   `PUT /accounts/[ACCOUNT-ID]/workers/scripts/studiebot` als `multipart/form-data` met twee delen:
   - deel `metadata` (`application/json`): zie het blok hieronder;
   - deel `worker.js` (bestandsnaam `worker.js`, `Content-Type: application/javascript+module`): de inhoud van `dist/worker.js`.
6. **Secrets** (als ze niet al als `secret_text` in de metadata zaten), elk apart:
   `PUT /accounts/[ACCOUNT-ID]/workers/scripts/studiebot/secrets` met body `{"name":"TURNSTILE_SECRET","text":"[TURNSTILE-SECRET]","type":"secret_text"}`. Daarna hetzelfde voor `VRAAGBOT_SENDER_KEY`, `ANTWOORD_SLEUTEL` en `RL_ZOUT`.
7. **Custom domain**: `PUT /accounts/[ACCOUNT-ID]/workers/domains` met body `{"hostname":"studiebot.bbss.pro","service":"studiebot","zone_id":"[ZONE-ID van ZONE-NAAM]","environment":"production"}`. Cloudflare maakt zelf het DNS-record en het certificaat. Er mag nog geen ander record op `studiebot.bbss.pro` staan.
8. **Turnstile**: maak een widget voor `studiebot.bbss.pro` → `[TURNSTILE-SITEKEY]` (var) en `[TURNSTILE-SECRET]` (secret).
9. **022e koppelen**: 022e krijgt `[ANTWOORD-SLEUTEL]` en de antwoord-URL `https://studiebot.bbss.pro/api/antwoord`. De Worker krijgt `[VRAAGBOT-WEBHOOK-URL]`, `[SENDER-KEY-HEADER]` en `[VRAAGBOT-SENDER-KEY]`.
10. **Controleren**:
   - `https://studiebot.bbss.pro/genesis/6#7` toont het vers met de aantekening;
   - `/vraag` toont het Turnstile-widget;
   - een testvraag komt bij 022e aan en het antwoord verschijnt.

## Upload-metadata (1-op-1 te gebruiken)
```json
{
  "main_module": "worker.js",
  "compatibility_date": "[COMPATIBILITY-DATUM]",
  "bindings": [
    { "type": "kv_namespace", "name": "DATA",      "namespace_id": "[DATA-KV-ID]" },
    { "type": "kv_namespace", "name": "VRAGEN_KV", "namespace_id": "[VRAGEN-KV-ID]" },
    { "type": "plain_text",   "name": "VRAAGBOT_WEBHOOK_URL", "text": "[VRAAGBOT-WEBHOOK-URL]" },
    { "type": "plain_text",   "name": "SENDER_KEY_HEADER",    "text": "[SENDER-KEY-HEADER]" },
    { "type": "plain_text",   "name": "TURNSTILE_SITEKEY",    "text": "[TURNSTILE-SITEKEY]" },
    { "type": "secret_text",  "name": "TURNSTILE_SECRET",     "text": "[TURNSTILE-SECRET]" },
    { "type": "secret_text",  "name": "VRAAGBOT_SENDER_KEY",  "text": "[VRAAGBOT-SENDER-KEY]" },
    { "type": "secret_text",  "name": "ANTWOORD_SLEUTEL",     "text": "[ANTWOORD-SLEUTEL]" },
    { "type": "secret_text",  "name": "RL_ZOUT",              "text": "[RL-ZOUT]" }
  ]
}
```

Opmerkingen:
- Bij een latere upload van alleen nieuwe code zonder de secrets in de metadata gaan bestaande secrets verloren. Voeg dan `"keep_bindings": ["secret_text"]` toe aan de metadata, of stuur de secrets opnieuw mee.
- Bevat de webhook-URL zelf een geheim (een token in de URL), zet `VRAAGBOT_WEBHOOK_URL` dan als `secret_text` in plaats van `plain_text`.
- `workers.dev` hoeft niet aan. Het hele domein loopt via de custom domain.

## Lokaal met wrangler (optioneel, niet het deploypad)
`scripts/maak-wrangler.sh [cloudflare.env] [antwoord.env]` maakt een lokale `wrangler.toml` (gitignored). Zonder argumenten leest het `../geheim/cloudflare.env` en `../geheim/antwoord.env` naast de repo. Alleen ids en niet-geheime vars komen erin; geheimen worden genegeerd. Voor `wrangler dev`: kopieer `.dev.vars.example` naar `.dev.vars` en vul testwaarden in.
