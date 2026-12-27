# Cerca casa
App personale: case in vendita a Scauri e Ciampino. I dati sono cifrati e si aprono solo con il codice.

- `tools/aggiorna.mjs` legge poche pagine di Caasa.it, con lunghe pause, e si ferma se il sito lo chiede.
- `.github/workflows/aggiorna.yml` lo avvia ogni due ore. Serve il secret `SITE_CODE`.
