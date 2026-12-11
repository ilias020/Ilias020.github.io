# ilias020.github.io

[![Uitrollen naar GitHub Pages](https://github.com/ilias020/ilias020.github.io/actions/workflows/deploy.yml/badge.svg)](https://github.com/ilias020/ilias020.github.io/actions/workflows/deploy.yml)

<p>
<img src="https://img.shields.io/badge/HTML5-E34F26?logo=html5&logoColor=white" alt="HTML5">
<img src="https://img.shields.io/badge/CSS3-1572B6?logo=css&logoColor=white" alt="CSS3">
<img src="https://img.shields.io/badge/JavaScript-F7DF1E?logo=javascript&logoColor=black" alt="JavaScript">
<img src="https://img.shields.io/badge/Google_Maps-4285F4?logo=googlemaps&logoColor=white" alt="Google Maps">
<img src="https://img.shields.io/badge/GitHub_Actions-2088FF?logo=githubactions&logoColor=white" alt="GitHub Actions">
</p>

Mijn portfoliosite voor werkgevers en recruiters: uitgelicht werk, wie ik ben buiten werk, mijn reizen op een kaart en contact. Live op [ilias020.github.io](https://ilias020.github.io/), in het Nederlands en het Engels. Met [`?lang=en`](https://ilias020.github.io/?lang=en) deel je meteen de Engelse versie.

Gebouwd met HTML, CSS en JavaScript, zonder framework en zonder build-stap. De site zelf laadt geen externe fonts, alleen de kaart van Google laadt Roboto.

## Opbouw

| Map of bestand | Inhoud |
| --- | --- |
| `index.html` | De hele site op één pagina |
| `404.html` | Foutpagina voor adressen die niet bestaan |
| `css/` | Tokens (kleuren, typografie, ruimte), basisstijl, componenten, secties en animaties |
| `js/` | Taalschakelaar, navigatie, projectkaarten, reveal-animaties, de reizen (kaart, fotocarrousel en landenlijst) en de knop om het e-mailadres te kopiëren |
| `i18n/` | Alle teksten in `nl.json` en `en.json` |
| `assets/` | Fonts, foto's, projectbeelden, logo's van technieken, cv's en de deelafbeelding |
| `scripts/` | Controles voor de vertalingen en de samenvatting van Lighthouse |
| `tests/` | Unittests (`unit/`), end-to-end-tests (`e2e/`), de monkey-test (`monkey/`) en de kopie van het GoatCounter-script (`fixtures/`) |
| `types/` | Types voor wat TypeScript niet zelf kan zien, zoals de Maps-configuratie |
| `.github/workflows/` | Controles, uitrol, Lighthouse, CodeQL en de wekelijkse controle van het GoatCounter-script |

De site zelf heeft geen dependencies. `package.json` bevat alleen ontwikkeltools voor controles, linting en tests, die komen niet op de live site.

## Lokaal bekijken

Open de map in VS Code en start de extensie Live Server via **Go Live**. Een server is nodig omdat de site JavaScript-modules en JSON laadt, en dat werkt niet als je `index.html` gewoon opent. De Content-Security-Policy blokkeert het script waarmee Live Server de pagina vanzelf herlaadt, dus ververs zelf met F5.

Zonder Maps-configuratie toont de reissectie een lijst met landen in plaats van de kaart. Dat gebeurt ook als Google de sleutel weigert, het script geblokkeerd wordt of de kaart na 10 seconden nog niet geladen is. De rest van de site werkt gewoon.

## Lint en tests

Je hebt Node 26 nodig (zie `.nvmrc`). Eenmalig installeren:

```sh
npm install
npx playwright install chromium webkit
```

Daarna:

| Opdracht | Wat het doet |
| --- | --- |
| `npm run check` | html-validate voor de HTML en check-i18n voor de vertalingen, paden, chips en de hash in de Content-Security-Policy |
| `npm run lint` | ESLint voor `js/`, `scripts/` en `tests/`, en Stylelint voor `css/` |
| `npm run typecheck` | Controleert de types in `js/` met TypeScript en JSDoc. De site zelf blijft gewone JavaScript |
| `npm run format` | Zet de opmaak van CSS, JavaScript, JSON en YAML goed met Prettier. `npm run format:check` controleert alleen |
| `npm run knip` | Zoekt ongebruikte bestanden, exports en pakketten |
| `npm test` | Unittests met Vitest en property-based tests met fast-check voor de pure functies in `js/format.js` en `js/map-camera.js` |
| `npm run e2e` | End-to-end-tests met Playwright in Chromium op desktop, WebKit (iPhone 15) en Chromium met Android-emulatie (Pixel 7). Ze testen onder meer de taal, de projecten, de navigatie, de landenlijst, de kaart met een nep-Google Maps, de tellingen van GoatCounter en de site zonder JavaScript, en axe-core controleert de toegankelijkheid (WCAG 2.2 A en AA) |
| `npm run monkey` | Een minuut willekeurige interactie met gremlins.js. De test faalt bij een fout in de console |

Playwright start zelf een lokale server. De tests gebruiken een nepconfiguratie voor Maps en blokkeren al het verkeer naar buiten, dus er is geen sleutel nodig. De monkey-test gebruikt lokaal een vaste seed en in CI elke run een andere. De seed staat in de testnaam, een fout herhaal je met `MONKEY_SEED=<seed> npm run monkey` (in PowerShell: `$env:MONKEY_SEED=<seed>; npm run monkey`).

`npm install` zet ook een Git-hook klaar die elk commitbericht controleert met Commitlint (Conventional Commits).

## Google Maps-sleutel

De sleutel staat niet in de repo. `js/maps-config.js` staat in `.gitignore`, en `js/maps-config.example.js` laat zien hoe het bestand eruitziet.

- **Live:** bij elke uitrol maakt de workflow `js/maps-config.js` aan uit de repository secrets `MAPS_API_KEY` en `MAPS_MAP_ID`. Ontbreekt een van de twee, dan stopt de uitrol.
- **Lokaal:** kopieer `maps-config.example.js` naar `maps-config.js` en vul de sleutel en de Map ID in. De sleutel is beperkt tot `https://ilias020.github.io/*`, dus lokaal laadt de kaart alleen als je je lokale adres aan die beperking toevoegt in Google Cloud.

De sleutel werkt alleen op dit domein en alleen voor de Maps JavaScript API.

## Controles en uitrol

Bij een push naar `main` draaien eerst de controles, en alleen als die slagen gaat de site live:

- **html-validate** controleert `index.html` en `404.html`.
- **check-i18n** controleert of `nl.json` en `en.json` dezelfde sleutels hebben, of de HTML overeenkomt met de Nederlandse teksten, of de assetpaden bestaan, of de chips van elk project gelijk zijn in het paneel en de modal, of de hash in de Content-Security-Policy bij het inline script past, of er nergens op de site een lang gedachtestreepje staat en of `nl.json` geen afgebroken opsommingen bevat, waarin een woorddeel op een koppelteken eindigt en de rest van het woord pas verderop in de opsomming staat.
- **lychee** controleert interne links, ankers en assets. Externe links worden ook gecontroleerd, maar geven alleen een waarschuwing.
- **Typecheck** controleert de types in `js/` met TypeScript.
- **Prettier** controleert de opmaak en **Knip** zoekt ongebruikte code.
- **Commitlint** controleert de commitberichten. Op `main` geeft een fout alleen een waarschuwing. Commits van Dependabot worden overgeslagen.
- **npm audit** waarschuwt bij kwetsbare pakketten van niveau hoog of kritiek.
- **Lint**, **unittests** en **end-to-end-tests** draaien als aparte jobs. Bij een fout in de end-to-end-tests wordt het Playwright-rapport bewaard.
- De **monkey-test** geeft bij een fout alleen een waarschuwing en houdt de uitrol niet tegen.

CodeQL zoekt bij elke push naar `main`, bij elke pull request en elke week naar beveiligingsfouten in de JavaScript. Dat houdt de uitrol niet tegen.

Na elke uitrol meet Lighthouse de live site. Een score onder 90 geeft een waarschuwing en houdt niets tegen. Lighthouse blokkeert daarbij GoatCounter, zodat de metingen niet als bezoek tellen.

## Bezoekers tellen

GoatCounter telt bezoeken, zonder cookies. Lokaal telt het script niets, en de tests en de monkey-test blokkeren alle verzoeken naar buiten. Zonder het script, bijvoorbeeld door een adblocker, werkt de site gewoon.

Naast paginaweergaven telt GoatCounter een paar gebeurtenissen: de cv downloaden (`cv-nl`, `cv-en`), een projectvenster openen (`project-nimbus` enzovoort), het e-mailadres kopiëren (`email-kopieren`), een mailto-link (`email`) en de links naar LinkedIn (`linkedin`), GitHub (`github`) en de GitHub-repo's (`github-projecten`). De meeste tellen via het attribuut `data-goatcounter-click`. Een projectvenster telt in `js/projects.js`, op het moment dat het echt opent.

Met `?ref=` in een link naar de site, bijvoorbeeld `?ref=linkedin`, toont GoatCounter die bron bij het bezoek. Dat werkt ook samen met `?lang=en`.

De tests gebruiken een kopie van het script in `tests/fixtures/`. Elke week controleert een workflow of het script online nog dezelfde hash heeft als de integrity in de HTML. Bij een verschil faalt die workflow en stuurt GitHub een mail. De workflow staat los van de uitrol, dus de site gaat gewoon live.
