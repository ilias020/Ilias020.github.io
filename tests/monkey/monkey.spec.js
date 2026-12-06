import { createRequire } from "node:module";
import { expect, test } from "@playwright/test";

const require = createRequire(import.meta.url);
const GREMLINS = require.resolve("gremlins.js/dist/gremlins.min.js");

// Een vaste seed maakt een fout reproduceerbaar: MONKEY_SEED=123 npm run monkey
const SEED = Number(process.env.MONKEY_SEED ?? 20261201);
const DURATION = Number(process.env.MONKEY_MS ?? 60_000);
const DELAY = 50;
const GOATCOUNTER = "https://gc.zgo.at/count.v5.js";

test(`een minuut willekeurige interactie zonder fouten (seed ${SEED})`, async ({ page }) => {
  const errors = [];
  page.on("pageerror", (error) => errors.push(`onafgevangen fout: ${error.message}`));
  page.on("console", (message) => {
    // Alleen de melding dat GoatCounter geblokkeerd is, zoals een adblocker dat ook doet. Elke andere fout telt.
    const blocked = message.text().includes("ERR_BLOCKED_BY_CLIENT") && message.location().url === GOATCOUNTER;
    if (message.type() === "error" && !blocked) errors.push(`console.error: ${message.text()}`);
  });

  // Geen verkeer naar buiten. Externe verzoeken krijgen een leeg antwoord in plaats van een
  // netwerkfout, omdat een netwerkfout ook als console-error verschijnt.
  await page.route("**/js/maps-config.js", (route) =>
    route.fulfill({ contentType: "text/javascript", body: 'export const mapsConfig = { apiKey: "test", mapId: "test" };' }),
  );
  await page.route(/^https?:\/\/(?!localhost)/, (route) => route.fulfill({ status: 204, body: "" }));
  // Een leeg antwoord zou de integrity-controle laten falen, dus GoatCounter wordt echt geblokkeerd.
  await page.route(GOATCOUNTER, (route) => route.abort("blockedbyclient"));

  // De aap mag de pagina niet verlaten: links naar buiten, mailto en de cv-download doen niets.
  await page.addInitScript(() => {
    document.addEventListener(
      "click",
      (event) => {
        const link = event.target instanceof Element ? event.target.closest("a[href]") : null;
        if (link && !link.getAttribute("href").startsWith("#")) event.preventDefault();
      },
      true,
    );
    window.open = () => null;
  });

  await page.goto("/");
  await page.addScriptTag({ path: GREMLINS });

  await page.evaluate(
    ({ seed, nb, delay }) => {
      const quiet = { log() {}, info() {}, warn() {}, error() {} };
      return window.gremlins
        .createHorde({
          randomizer: new window.gremlins.Chance(seed),
          species: [
            window.gremlins.species.clicker(),
            window.gremlins.species.toucher(),
            window.gremlins.species.formFiller(),
            window.gremlins.species.scroller(),
            window.gremlins.species.typer(),
          ],
          mogwais: [window.gremlins.mogwais.alert()],
          strategies: [window.gremlins.strategies.distribution({ nb, delay })],
          logger: quiet,
        })
        .unleash();
    },
    { seed: SEED, nb: Math.round(DURATION / DELAY), delay: DELAY },
  );

  // De pagina staat er na afloop nog en heeft niet genavigeerd.
  await expect(page).toHaveURL(/localhost:\d+\/(#.*)?$/);
  await expect(page.locator("main")).toBeVisible();
  expect(errors, errors.join("\n")).toEqual([]);
});
