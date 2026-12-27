# Cerca casa
App personale: case in vendita a Scauri e Ciampino. I dati sono cifrati e si aprono solo con il codice.

- `tools/aggiorna.mjs` legge una pagina di Caasa.it per volta e si ferma se il sito lo chiede.
- `.github/workflows/aggiorna.yml` lo avvia ogni mezz'ora. Serve il secret `SITE_CODE`.
