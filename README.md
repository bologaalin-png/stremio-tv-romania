# TV România Oficial — addon Stremio

Canale TVR gratuite și legale, deschise prin paginile oficiale TVR+ (unele pot cere cont gratuit TVR+).

## Instalare
Addonul trebuie găzduit pe un server public (HTTPS) sau rulat local. După găzduire, în Stremio: Addons -> Install from URL -> adresa către manifest.json.

Local, pentru test: rulează un server static în acest folder, de exemplu:
  python3 -m http.server 7000
apoi instalează http://localhost:7000/manifest.json (doar pe același dispozitiv).

Notă: streamurile se deschid ca pagină externă TVR+, pentru că TVR nu oferă fluxuri directe libere pentru playerul Stremio.
