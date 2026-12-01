# ilias020.github.io

[![Uitrollen naar GitHub Pages](https://github.com/ilias020/ilias020.github.io/actions/workflows/deploy.yml/badge.svg)](https://github.com/ilias020/ilias020.github.io/actions/workflows/deploy.yml)

<p>
<img src="https://img.shields.io/badge/HTML5-E34F26?logo=html5&logoColor=white" alt="HTML5">
<img src="https://img.shields.io/badge/CSS3-1572B6?logo=css&logoColor=white" alt="CSS3">
<img src="https://img.shields.io/badge/JavaScript-F7DF1E?logo=javascript&logoColor=black" alt="JavaScript">
<img src="https://img.shields.io/badge/Google_Maps-4285F4?logo=googlemaps&logoColor=white" alt="Google Maps">
<img src="https://img.shields.io/badge/GitHub_Actions-2088FF?logo=githubactions&logoColor=white" alt="GitHub Actions">
</p>

Mijn portfoliosite voor werkgevers en recruiters: uitgelicht werk, wie ik ben buiten werk, mijn reizen op een kaart en contact. Live op [ilias020.github.io](https://ilias020.github.io/), in het Nederlands en het Engels.

Gebouwd met HTML, CSS en JavaScript, zonder framework en zonder build-stap. De fonts staan in de repo zelf, zodat de site geen externe fontdiensten nodig heeft.

## Opbouw

| Map of bestand | Inhoud |
| --- | --- |
| `index.html` | De hele site op één pagina |
| `404.html` | Foutpagina voor adressen die niet bestaan |
| `css/` | Tokens (kleuren, typografie, ruimte), basisstijl, componenten, secties en animaties |
| `js/` | Taalschakelaar, navigatie, projectkaarten, reveal-animaties, de reiskaart en de knop om het e-mailadres te kopiëren |
| `i18n/` | Alle teksten in `nl.json` en `en.json` |
| `assets/` | Fonts, foto's, projectbeelden, logo's van technieken, cv's en de deelafbeelding |
| `scripts/` | Controles voor de vertalingen en de samenvatting van Lighthouse |
| `.github/workflows/` | Controles, uitrol en Lighthouse |

## Lokaal bekijken

Open de map in VS Code en start de extensie Live Server via **Go Live**. Een server is nodig omdat de site JavaScript-modules en JSON laadt, en dat werkt niet als je `index.html` gewoon opent.

Zonder Maps-configuratie toont de reissectie een lijst met landen in plaats van de kaart. Dat gebeurt ook als Google de sleutel weigert, het script geblokkeerd wordt of de kaart na 10 seconden nog niet geladen is. De rest van de site werkt gewoon.

## Google Maps-sleutel

De sleutel staat niet in de repo. `js/maps-config.js` staat in `.gitignore`, en `js/maps-config.example.js` laat zien hoe het bestand eruitziet.

- **Live:** bij elke uitrol maakt de workflow `js/maps-config.js` aan uit de repository secrets `MAPS_API_KEY` en `MAPS_MAP_ID`. Ontbreekt een van de twee, dan stopt de uitrol.
- **Lokaal:** kopieer `maps-config.example.js` naar `maps-config.js` en vul de sleutel en de Map ID in. De sleutel is beperkt tot `https://ilias020.github.io/*`, dus lokaal laadt de kaart alleen als je je lokale adres aan die beperking toevoegt in Google Cloud.

De sleutel werkt alleen op dit domein en alleen voor de Maps JavaScript API.

## Controles en uitrol

Bij een push naar `main` draaien eerst de controles, en alleen als die slagen gaat de site live:

- **html-validate** controleert `index.html` en `404.html`.
- **check-i18n** controleert of `nl.json` en `en.json` dezelfde sleutels hebben, of de HTML overeenkomt met de Nederlandse teksten, of de assetpaden bestaan en of er nergens op de site een lang gedachtestreepje staat.
- **lychee** controleert interne links, ankers en assets. Externe links worden ook gecontroleerd, maar geven alleen een waarschuwing.

Na elke uitrol meet Lighthouse de live site. Een score onder 90 geeft een waarschuwing en houdt niets tegen.
