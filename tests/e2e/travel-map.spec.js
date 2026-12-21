import { expect, test } from "./fixtures.js";
import { googleMapsStub } from "./google-maps-stub.js";

const MAPS_SCRIPT = /^https:\/\/maps\.googleapis\.com\/maps\/api\/js\?/;

/** De fixture blokkeert alles van buiten. Deze route komt later en gaat daarom voor. */
const serveMaps = (page, body) => page.route(MAPS_SCRIPT, (route) => route.fulfill({ contentType: "text/javascript", body }));

const collectWarnings = (page) => {
  const warnings = [];
  page.on("console", (message) => {
    if (message.type() === "warning") warnings.push(message.text());
  });
  return warnings;
};

test.describe("reiskaart", () => {
  const zoom = (page) => page.evaluate(() => window.fakeMap.getZoom());

  test.beforeEach(async ({ page }) => {
    await serveMaps(page, `(${googleMapsStub})()`);
    await page.goto("/");
    await page.locator("#reizen").scrollIntoViewIfNeeded();
    await expect(page.locator("[data-travel-map]")).toHaveClass(/is-ready/);
  });

  test("een klik op een landpin werkt de kaart, de carrousel en de aria-live-tekst bij", async ({ page }) => {
    const canvas = page.locator("[data-travel-canvas]");
    await expect(canvas.locator("gmp-advanced-marker")).toHaveCount(9);
    await expect(page.locator("[data-travel-list]")).toBeHidden();
    const overview = await zoom(page);

    await canvas.locator('gmp-advanced-marker[title^="Spanje,"]').click();

    await expect(page.locator('.travel-card__head[aria-live="polite"]')).toContainText("Spanje");
    await expect(page.locator("[data-travel-name]")).toHaveText("Spanje");
    await expect(page.locator("[data-carousel-counter]")).toHaveText(/^1 \/ \d+$/);
    await expect(page.locator("[data-carousel-city]")).toHaveText("Manilva");
    await expect(page.locator("[data-travel-back]")).toBeVisible();
    // De landpin van Spanje maakt plaats voor de stadspin, de andere landen worden gedimd.
    await expect(canvas.locator('gmp-advanced-marker[title^="Spanje,"]')).toHaveCount(0);
    await expect(canvas.locator('gmp-advanced-marker[title="Manilva"]')).toBeVisible();
    await expect(canvas.locator(".map-pin.is-dimmed")).toHaveCount(8);
    await expect.poll(() => zoom(page)).toBeGreaterThan(overview);
  });

  test("toont de stadspinnen na het inzoomen, en een klik op een stad toont die in de carrousel", async ({ page }) => {
    const canvas = page.locator("[data-travel-canvas]");
    await canvas.locator('gmp-advanced-marker[title^="Kroatië,"]').click();

    const cities = canvas.locator("gmp-advanced-marker:has(.map-pin--city)");
    await expect(cities).toHaveCount(5);
    expect(await cities.evaluateAll((pins) => pins.map((pin) => pin.title))).toEqual(["Plitvice", "Poreč", "Rovinj", "Zadar", "Split"]);

    const zadar = canvas.locator('gmp-advanced-marker[title="Zadar"]');
    await zadar.click();
    await expect(page.locator("[data-carousel-city]")).toHaveText("Zadar");
    await expect(zadar.locator(".map-pin")).toHaveClass(/is-selected/);
  });

  test('de knop "Alle landen" brengt je terug naar het overzicht', async ({ page }) => {
    const canvas = page.locator("[data-travel-canvas]");
    const back = page.locator("[data-travel-back]");
    const croatia = canvas.locator('gmp-advanced-marker[title^="Kroatië,"]');
    // Op desktop rekt de kaart mee met de tekst van het gekozen land, en de zoom van het overzicht dus ook.
    // Daarom meten we het overzicht pas als Kroatië al gekozen is. Zonder animatie staat de kaart meteen stil.
    await page.emulateMedia({ reducedMotion: "reduce" });
    await croatia.click();
    await back.click();
    const overview = await zoom(page);
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await croatia.click();
    await expect(canvas.locator("gmp-advanced-marker:has(.map-pin--city)")).toHaveCount(5);
    await expect.poll(() => zoom(page)).toBeGreaterThan(overview);

    await back.click();

    await expect(back).toBeHidden();
    await expect(canvas.locator("gmp-advanced-marker:has(.map-pin--city)")).toHaveCount(0);
    await expect(canvas.locator("gmp-advanced-marker")).toHaveCount(9);
    await expect(canvas.locator(".map-pin.is-dimmed")).toHaveCount(0);
    await expect.poll(() => zoom(page)).toBe(overview);
  });
});

test.describe("reiskaart valt terug op de landenlijst", () => {
  const expectFallback = async (page) => {
    await expect(page.locator("[data-travel-map]")).toHaveClass(/is-fallback/);
    await expect(page.locator("[data-travel-list]")).toBeVisible();
    await expect(page.locator("[data-travel-canvas]")).toBeHidden();
  };

  test("na 10 seconden zonder kaart", async ({ page }) => {
    const warnings = collectWarnings(page);
    // Stil vanaf het begin: er verstrijkt alleen tijd als de test dat zegt.
    await page.clock.install({ time: 0 });
    await page.clock.pauseAt(1_000);
    // Het script laadt wel, maar roept de callback nooit aan. Dan helpt alleen de time-out.
    await serveMaps(page, "");
    const mapsRequested = page.waitForRequest(MAPS_SCRIPT);
    await page.goto("/");
    await page.locator("#reizen").scrollIntoViewIfNeeded();
    // travel.js zet de timer vlak voordat het script wordt opgevraagd.
    await mapsRequested;

    await page.clock.runFor(9_999);
    await expect(page.locator("[data-travel-map]")).not.toHaveClass(/is-fallback/);
    await expect(page.locator("[data-travel-loading]")).toBeVisible();

    await page.clock.runFor(1);
    await expectFallback(page);
    expect(warnings.join("\n")).toContain("Google Maps laadde niet op tijd");
  });

  test("als Google de sleutel weigert", async ({ page }) => {
    const warnings = collectWarnings(page);
    // Google meldt een geweigerde sleutel alleen via window.gm_authFailure.
    await serveMaps(page, "window.gm_authFailure();");
    await page.goto("/");
    await page.locator("#reizen").scrollIntoViewIfNeeded();

    await expectFallback(page);
    expect(warnings.join("\n")).toContain("Google Maps weigerde de sleutel");
  });
});
