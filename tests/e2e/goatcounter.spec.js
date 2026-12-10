import { readFileSync } from "node:fs";
import { expect, test } from "./fixtures.js";

const SCRIPT = "https://gc.zgo.at/count.v5.js";
// Een kopie van het echte script. Met andere bytes faalt de integrity-controle en draait het niet.
const COUNT_JS = readFileSync(new URL("../fixtures/goatcounter-count.v5.js", import.meta.url));

/**
 * Nep-GoatCounter: het echte script, maar elk verzoek naar /count wordt hier opgevangen en nooit verstuurd.
 * @param {import("@playwright/test").Page} page
 */
const fakeGoatCounter = async (page) => {
  /** @type {{ event: boolean, path: string | null, query: string | null }[]} */
  const hits = [];
  await page.route(SCRIPT, (route) =>
    route.fulfill({ contentType: "text/javascript", headers: { "access-control-allow-origin": "*" }, body: COUNT_JS }),
  );
  await page.route("https://ilias020.goatcounter.com/count?*", (route) => {
    const params = new URL(route.request().url()).searchParams;
    hits.push({ event: params.get("e") === "true", path: params.get("p"), query: params.get("q") });
    return route.fulfill({ status: 204 });
  });
  await page.addInitScript(() => {
    // Op localhost telt het script anders niets.
    window.goatcounter = { allow_local: true };
    // Alleen het tellen wordt getest: links openen niets, ook de cv-download en mailto niet.
    document.addEventListener("click", (event) => {
      const link = event.target instanceof Element ? event.target.closest("a[href]") : null;
      if (link && !link.getAttribute("href").startsWith("#")) event.preventDefault();
    });
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText: async () => {} } });
  });
  return hits;
};

const events = (hits) => hits.filter((hit) => hit.event).map((hit) => hit.path);

test.describe("GoatCounter", () => {
  test("telt het bezoek met de bron uit ?ref=, ook samen met ?lang=", async ({ page, baseURL }) => {
    const hits = await fakeGoatCounter(page);
    // Onder de echte domeinnaam, met de lokale bestanden. Alleen dan geldt de canonieke link, net als live.
    await page.route("https://ilias020.github.io/**", async (route) => {
      const { pathname, search } = new URL(route.request().url());
      return route.fulfill({ response: await route.fetch({ url: `${baseURL}${pathname}${search}` }) });
    });
    await page.goto("https://ilias020.github.io/?ref=linkedin&lang=en");
    await expect.poll(() => hits.length).toBe(1);
    expect(hits[0]).toEqual({ event: false, path: "/", query: "?ref=linkedin&lang=en" });

    // Na een eigen taalkeuze verdwijnt alleen ?lang=.
    await page.locator('[data-lang="nl"]').click();
    await expect(page).toHaveURL("https://ilias020.github.io/?ref=linkedin");
  });

  test("geeft elke gebeurtenis door met de juiste naam", async ({ page }) => {
    const hits = await fakeGoatCounter(page);
    await page.goto("/");
    await expect.poll(() => hits.length).toBe(1);

    // Deze test gaat over de namen van de gebeurtenissen. dispatchEvent vuurt de klik af op het element zelf, zodat
    // posities, animaties en de weggeschoven header op een smal scherm er niet toe doen. GoatCounter let niet op isTrusted.
    await page.locator(".cv-button").dispatchEvent("click");
    for (const project of ["nimbus", "pipeline", "pbn", "avennex"]) {
      await page.locator(`#tab-${project}`).dispatchEvent("click");
      await page.locator(`#panel-${project} [data-modal-open]`).dispatchEvent("click");
      await page.keyboard.press("Escape");
    }
    await page.locator(".hero__actions [href^='mailto:']").dispatchEvent("click");
    await page.locator("[data-goatcounter-click='github-projecten']").dispatchEvent("click");
    await page.locator(".site-footer [href^='mailto:']").dispatchEvent("click");
    await page.locator(".site-footer [href*='linkedin.com']").dispatchEvent("click");
    await page.locator(".site-footer [href='https://github.com/ilias020']").dispatchEvent("click");
    await page.locator("[data-copy-email]").dispatchEvent("click");
    await page.locator('[data-lang="en"]').dispatchEvent("click");
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await page.locator(".cv-button").dispatchEvent("click");

    await expect
      .poll(() => events(hits))
      .toEqual([
        "cv-nl",
        "project-nimbus",
        "project-pipeline",
        "project-pbn",
        "project-avennex",
        "email",
        "github-projecten",
        "email",
        "linkedin",
        "github",
        "email-kopieren",
        "cv-en",
      ]);
  });

  test("telt een projectvenster één keer per opening, op elke manier", async ({ page }) => {
    const hits = await fakeGoatCounter(page);
    await page.goto("/");
    await expect.poll(() => hits.length).toBe(1);
    const opener = page.locator("#panel-nimbus [data-modal-open]");
    const dialog = page.locator("#modal-nimbus");

    // De reveal-animatie start pas als het paneel in beeld komt en schuift de knop tijdens de klik omhoog. Dan valt het
    // loslaten naast de knop en opent het venster niet.
    const detail = page.locator(".project-detail");
    await detail.scrollIntoViewIfNeeded();
    await expect(page.locator(".reveal-ready .project-detail[data-reveal]:not(.is-visible)")).toHaveCount(0);
    await detail.evaluate((element) => Promise.all(element.getAnimations({ subtree: true }).map((animation) => animation.finished)));
    await opener.click();
    await expect(dialog).toBeVisible();
    await page.keyboard.press("Escape");
    for (const key of ["Enter", " "]) {
      await opener.focus();
      await page.keyboard.press(key);
      await expect(dialog).toBeVisible();
      await page.keyboard.press("Escape");
    }
    // Rechts- en middenklik openen het venster niet, dus die tellen ook niet.
    await opener.click({ button: "right" });
    await opener.click({ button: "middle" });
    await expect(dialog).toBeHidden();

    // Na een middenklik slikt de browser de eerstvolgende klik of toets in. Escape vangt die op; er staat geen venster
    // open, dus verder doet die niets.
    await page.keyboard.press("Escape");
    // Een ander venster openen als laatste stap: zodra dat geteld is, was een telling van de rechts- of middenklik
    // er al geweest.
    await page.locator("#tab-pipeline").click();
    await page.locator("#panel-pipeline [data-modal-open]").click();
    await expect.poll(() => events(hits)).toContain("project-pipeline");
    expect(events(hits)).toEqual(["project-nimbus", "project-nimbus", "project-nimbus", "project-pipeline"]);
  });

  test("zonder GoatCounter werkt alles zonder fouten", async ({ page, baseURL }) => {
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    page.on("console", (message) => {
      // Alleen de melding van de browser dat iets van buiten geblokkeerd is, zoals bij een adblocker.
      const blocked = message.text().includes("ERR_BLOCKED_BY_CLIENT") && !message.location().url.startsWith(baseURL);
      if (message.type() === "error" && !blocked) errors.push(message.text());
    });
    await page.addInitScript(() => {
      document.addEventListener("click", (event) => {
        const link = event.target instanceof Element ? event.target.closest("a[href]") : null;
        if (link && !link.getAttribute("href").startsWith("#")) event.preventDefault();
      });
      Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText: async () => {} } });
    });
    await page.goto("/");

    await page.locator(".cv-button").click();
    await page.locator("#panel-nimbus [data-modal-open]").click();
    await expect(page.locator("#modal-nimbus")).toBeVisible();
    await page.keyboard.press("Escape");
    for (const selector of ["[data-goatcounter-click]:not(.cv-button)", "[data-copy-email]"]) {
      for (const element of await page.locator(selector).all()) await element.click();
    }
    await expect(page.locator("[data-copy-status]")).toHaveText("E-mailadres gekopieerd");
    expect(await page.evaluate(() => typeof window.goatcounter)).toBe("undefined");
    expect(errors).toEqual([]);
  });
});
