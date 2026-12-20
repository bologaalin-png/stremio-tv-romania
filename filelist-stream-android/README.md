# Filelist Stream — Android local addon (prototype)

## Ce face
- Rulează un mic server Stremio local pe telefon prin Termux.
- Salvează username/passkey local în `config.json` (permisiuni restrictive).
- Caută rezultate prin API-ul Filelist și citește metadatele `.torrent` în memorie.
- Returnează `infoHash` + tracker announce URLs către Stremio. Stremio/engine-ul său face transferul progresiv în timpul redării.

## Limitări importante
- Nu este cloud streaming. Fără un serviciu cloud terț, telefonul trebuie să ruleze Termux cât timp folosești addonul.
- Redarea torrent implică transfer de date în fundal; nu este streaming HTTP fără torrent și nu garantează zero stocare temporară.
- Filelist poate schimba API-ul, formatul `download_link`, autentificarea sau politica trackerului. Proiectul este un prototip și trebuie testat cu un torrent pe care ai dreptul să-l accesezi.
- Nu oferă scraping, ocolirea autentificării, eliminarea DRM sau acces la materiale fără drepturi.
- Passkey-ul este secret. Nu publica `config.json`, nu trimite passkey-ul nimănui și nu expune serverul pe internet.

## Instalare pe Android
1. Instalează Termux din F-Droid: https://f-droid.org/packages/com.termux/
2. Copiază arhiva în Downloads și dezarhiveaz-o în `$HOME/filelist-stream`.
3. În Termux:
   ```sh
   pkg update -y
   pkg install nodejs-lts unzip -y
   cd ~/filelist-stream
   npm install
   npm start
   ```
4. Deschide Chrome pe telefon și intră la `http://127.0.0.1:7000/configure`.
5. Introdu username și passkey Filelist. Acestea sunt salvate local.
6. Încearcă să instalezi manifestul în Stremio:
   `http://127.0.0.1:7000/manifest.json`
   Dacă Stremio Android nu acceptă URL-ul local, addonul nu poate fi folosit pe această configurație fără un host HTTPS accesibil; nu expune portul public doar pentru a rezolva problema.
7. Lasă Termux pornit în timp ce folosești Stremio. Android poate opri procesele în fundal; dezactivează optimizarea bateriei pentru Termux dacă serverul se oprește.

## API
Filelist API documentat: `https://filelist.io/api.php`, acțiune `search-torrents`. Limita raportată public este de 150 solicitări/oră. Acest addon cache-uiește răspunsurile 60 secunde.

## Securitate
Serverul ascultă exclusiv pe `127.0.0.1`. Nu îl modifica să asculte pe `0.0.0.0`. Fișierul `config.json` conține datele de acces în clar și trebuie păstrat privat.
