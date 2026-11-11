# Open plekken

Alles hieronder moet nog worden ingevuld of beslist voordat de site live kan. Er staan geen echte sleutels of ids in de repo, alleen deze plekhouders.

## Plekhouders

| Plekhouder | Wat | Soort | Waar het terechtkomt |
|---|---|---|---|
| [TURNSTILE-SITEKEY] | Turnstile-sitekey (publiek) | var `TURNSTILE_SITEKEY` | de Worker vult hem in `/vraag` in bij het serveren |
| [TURNSTILE-SECRET] | Turnstile-secret | secret `TURNSTILE_SECRET` | alleen Cloudflare |
| [VRAAGBOT-WEBHOOK-URL] | webhook van 022e die de vraag ontvangt | var `VRAAGBOT_WEBHOOK_URL` | upload-metadata (als de URL zelf een geheim bevat: als secret_text zetten) |
| [SENDER-KEY-HEADER] | naam van de header met de sender key | var `SENDER_KEY_HEADER` | upload-metadata |
| [VRAAGBOT-SENDER-KEY] | sender key richting 022e | secret `VRAAGBOT_SENDER_KEY` | alleen Cloudflare |
| [ANTWOORD-SLEUTEL] | Bearer-sleutel waarmee 022e antwoorden post | secret `ANTWOORD_SLEUTEL` | alleen Cloudflare (en bij 022e) |
| [RL-ZOUT] | willekeurige tekst voor de IP-hash van de rate limit | secret `RL_ZOUT` | alleen Cloudflare |
| [DATA-KV-ID] | id van de nieuwe KV `studiebot-data` (nog aan te maken) | KV-binding `DATA` | upload-metadata |
| [VRAGEN-KV-ID] | id van een nieuwe KV voor vragen/antwoorden | KV-binding `VRAGEN_KV` | upload-metadata |
| [WORKER-NAAM] | gekozen: `studiebot` (nieuw; `elohim-studiebijbel` blijft onaangeroerd) | naam | API-pad en custom domain |
| [COMPATIBILITY-DATUM] | compatibility_date, bijv. de deploydatum | metadata | upload-metadata |
| [ZONE-NAAM] | zone van het domein: `bbss.pro` (zone-id nodig voor de custom domain) | zone | custom domain studiebot.bbss.pro |
| [ACCOUNT-ID] | Cloudflare-account-id | id | API-paden (alleen bij degene die deployt) |

## Data en inhoud
1. **Bijbeldata v9 staat nog niet in KV.** De Worker leest de sleutels `v9/boeken.json`, `v9/zoek.json` en `v9/b/<boek>.json` uit `DATA`, en dat wordt de nieuwe namespace `studiebot-data`. `npm run kv-bulk` maakt het uploadbestand; aanmaken en uploaden staan in docs/deploy.md (stap 3 en 4). `elohim-studiebijbel-data` wordt niet gebruikt en hoeft niet te worden aangeraakt.
2. **8 van de 1494 aantekeningen zijn niet gekoppeld**: hun vers staat niet als verskop in `studiebijbel-v9.txt` (zie `data/niet-gekoppeld.txt`). Niets aangevuld.
3. **365 gecombineerde verskoppen** (bijv. `Genesis 9:12 | Genesis 9:13 | …`) hadden niet evenveel tekstdelen als verzen. De hele tekst staat dan bij het eerste vers; de andere verzen tonen "staat in de bron samen met …". Lijst in `data/niet-gekoppeld.txt`.
4. **Tussenkoppen** (regels als `(#) …`, `{*} …`, `#…` en tekst na twee lege regels) worden als kop boven het volgende vers getoond. Die indeling is automatisch; laat Ben/Jan een paar hoofdstukken nakijken.
5. **Betekenis van de aantekeningtypes [#], [!], [?]** is niet vastgelegd; de site toont nu alleen het teken ("aantekeningtype #"). Ben kan de uitleg aanleveren (`TYPE_UITLEG` in `site/app.js`).
6. **Boeken die niet in v9 staan** (zoals Henoch en Jubilee-en) worden niet gelinkt; hun verwijzingen blijven gewone tekst.
7. **Openbare repo?** `data/` bevat de volledige bijbeltekst en aantekeningen. Beslis of de GitHub-repo privé blijft.

## Niet te testen zonder deploy
- echte Turnstile (widget + siteverify) en of de CSP de widget toelaat;
- echte KV (consistentie, TTL, `cacheTtl`), de Cache-API en het rate limit over meerdere Cloudflare-locaties;
- de koppeling met 022e (webhook en terugposten);
- custom domain studiebot.bbss.pro en het certificaat.
