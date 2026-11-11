# Regels voor een AI die deze repo bewerkt

- **Aanspreekvorm: u.** Alle teksten voor bezoekers (knoppen, meldingen, placeholders, aria-labels) gebruiken "u/uw", nooit "je/jij/jouw/jou". Bijbeltekst en Bens aantekeningen zelf pas je nooit aan.
- **Niets verzinnen.** Geen bijbeltekst, verzen, aantekeningen, namen of bronnen toevoegen of "verbeteren". Ontbreekt er iets, zet het in `docs/open-plekken.md`.
- **Bijbeltekst en aantekeningen blijven gescheiden.** Een aantekening van Ben wordt nooit als bijbeltekst getoond: altijd in een eigen kader met het label "Aantekening van Ben (blok [n])".
- **RTF-bestanden worden nooit aangeraakt** (niet openen om te bewerken, niet kopiëren, niet omzetten). De enige bronnen voor `npm run build:data` zijn `studiebijbel-v9.txt` en `studynotes-v9.txt`, en die worden alleen gelezen.
- **Geen sleutels, tokens of Cloudflare-ids in de code of docs.** Alleen plekhouders zoals `[ANTWOORD-SLEUTEL]`. Echte waarden staan alleen als secret/var in Cloudflare. Gebruik ook geen absolute paden van een machine.
- **DATA is alleen-lezen.** Nooit `DATA.put`/`DATA.delete` in de Worker.
- **Na elke wijziging**: `npm test`. Dat bouwt `src/assets.js` en `dist/worker.js` (build-stap: `npm run build`) en draait alle checks. Commit `src/assets.js` en `dist/worker.js` mee.
- Wijzig je de bronbestanden of de parser, draai dan `npm run build:data -- <map-met-bronbestanden>` en bekijk `data/niet-gekoppeld.txt`.
- **Niets deployen, pushen of DNS wijzigen zonder Bens OK.**
