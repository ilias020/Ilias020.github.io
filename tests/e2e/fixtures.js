import { test as base, expect } from "@playwright/test";

export const EMAIL = "ilias.merbout2004@gmail.com";

// Elke test draait zonder verkeer naar buiten: een nepconfiguratie voor Maps, en alle externe
// verzoeken (waaronder het script van Google) worden geblokkeerd. De reissectie toont dan de landenlijst.
export const test = base.extend({
  page: async ({ page }, use) => {
    await page.route("**/js/maps-config.js", (route) =>
      route.fulfill({ contentType: "text/javascript", body: 'export const mapsConfig = { apiKey: "test", mapId: "test" };' }),
    );
    await page.route(/^https?:\/\/(?!localhost)/, (route) => route.abort("blockedbyclient"));
    await use(page);
  },
});

export { expect };
