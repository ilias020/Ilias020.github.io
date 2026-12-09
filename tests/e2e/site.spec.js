import { EMAIL, expect, test } from "./fixtures.js";

test.describe("taal", () => {
  test("wisselt naar Engels en onthoudt dat na verversen", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("html")).toHaveAttribute("lang", "nl");
    await expect(page.locator("#hero-title")).toContainText("Ik bouw software");

    await page.locator('[data-lang="en"]').click();
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await expect(page.locator('[data-lang="en"]')).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator("#hero-title")).not.toContainText("Ik bouw software");

    await page.reload();
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await expect(page.locator('[data-lang="en"]')).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator("#hero-title")).not.toContainText("Ik bouw software");
  });

  test("gebruikt alleen de laatste keuze bij snel wisselen op een trage verbinding", async ({ page }) => {
    let release;
    const held = new Promise((resolve) => {
      release = resolve;
    });
    await page.route("**/i18n/en.json", async (route) => {
      await held;
      await route.continue();
    });
    await page.goto("/");
    const english = page.waitForResponse("**/i18n/en.json");
    await page.locator('[data-lang="en"]').click();
    await page.locator('[data-lang="nl"]').click();
    await expect(page.locator("html")).toHaveAttribute("lang", "nl");

    release();
    await (await english).finished();
    await page.evaluate(() => new Promise((resolve) => setTimeout(resolve, 100)));
    await expect(page.locator("html")).toHaveAttribute("lang", "nl");
    await expect(page.locator("#hero-title")).toContainText("Ik bouw software");
    expect(await page.evaluate(() => localStorage.getItem("lang"))).toBe("nl");
  });

  test("opent in het Engels met ?lang=en zonder de opgeslagen keuze te veranderen", async ({ page }) => {
    await page.goto("/");
    await page.evaluate(() => localStorage.setItem("lang", "nl"));
    await page.goto("/?lang=en");
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await expect(page.locator("#hero-title")).not.toContainText("Ik bouw software");
    expect(await page.evaluate(() => localStorage.getItem("lang"))).toBe("nl");
  });

  test("onthoudt een klik op de taal die al via ?lang=en openstaat", async ({ page }) => {
    await page.goto("/?lang=en#contact");
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await page.locator('[data-lang="en"]').click();
    await expect(page).toHaveURL(/localhost:\d+\/#contact$/);
    expect(await page.evaluate(() => localStorage.getItem("lang"))).toBe("en");
  });

  test("haalt ?lang= weg na een wissel en negeert een onbekende taal", async ({ page }) => {
    await page.goto("/?lang=en");
    await expect(page.locator("#hero-title")).not.toContainText("Ik bouw software");
    await page.locator('[data-lang="nl"]').click();
    await expect(page.locator("html")).toHaveAttribute("lang", "nl");
    await expect(page).toHaveURL(/localhost:\d+\/$/);
    await page.reload();
    await expect(page.locator("#hero-title")).toContainText("Ik bouw software");

    await page.goto("/?lang=de");
    await expect(page.locator("html")).toHaveAttribute("lang", "nl");
  });
});

test.describe("projecten", () => {
  const panels = ["panel-nimbus", "panel-pipeline", "panel-pbn", "panel-avennex"];
  const expectOnly = async (page, id) => {
    for (const panel of panels) {
      if (panel === id) await expect(page.locator(`#${panel}`)).toBeVisible();
      else await expect(page.locator(`#${panel}`)).toBeHidden();
    }
  };

  test("toont het gekozen project, met de muis en met de pijltoetsen", async ({ page }) => {
    await page.goto("/");
    await expectOnly(page, "panel-nimbus");

    await page.locator("#tab-pipeline").click();
    await expect(page.locator("#tab-pipeline")).toHaveAttribute("aria-selected", "true");
    await expect(page.locator("#tab-nimbus")).toHaveAttribute("aria-selected", "false");
    await expectOnly(page, "panel-pipeline");

    await page.keyboard.press("ArrowRight");
    await expect(page.locator("#tab-pbn")).toBeFocused();
    await expectOnly(page, "panel-pbn");

    await page.keyboard.press("End");
    await expectOnly(page, "panel-avennex");
    await page.keyboard.press("ArrowRight");
    await expect(page.locator("#tab-nimbus")).toBeFocused();
    await expectOnly(page, "panel-nimbus");
  });

  test("opent en sluit de modal met het toetsenbord", async ({ page }) => {
    await page.goto("/");
    const opener = page.locator("#panel-nimbus [data-modal-open]");
    const dialog = page.locator("#modal-nimbus");

    await opener.focus();
    await page.keyboard.press("Enter");
    await expect(dialog).toBeVisible();
    await expect(dialog.locator("[data-modal-close]")).toBeFocused();

    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(opener).toBeFocused();
  });
});

test.describe("cv", () => {
  test("verwijst per taal naar de juiste pdf, en die bestaat", async ({ page }) => {
    await page.goto("/");
    const link = page.locator(".cv-button");
    await expect(link).toHaveAttribute("href", /CV_Ilias_Merbout_NL\.pdf$/);
    const nl = await page.request.get(await link.getAttribute("href"));
    expect(nl.status()).toBe(200);

    await page.locator('[data-lang="en"]').click();
    await expect(link).toHaveAttribute("href", /CV_Ilias_Merbout_EN\.pdf$/);
    const en = await page.request.get(await link.getAttribute("href"));
    expect(en.status()).toBe(200);
  });
});

test.describe("kopieerknop", () => {
  // De landenlijst is op mobiel hoger dan de kaart. Verschijnt hij tijdens de klik, dan verschuift de knop
  // en mist de klik. Wacht dus tot hij er staat.
  const openSettled = async (page) => {
    await page.goto("/");
    await page.locator("#reizen").scrollIntoViewIfNeeded();
    await expect(page.locator("[data-travel-map]")).toHaveClass(/is-fallback/);
  };

  // Niet elke browser laat een test het klembord lezen, dus de test vangt de aanroep af.
  test("zet het e-mailadres op het klembord", async ({ page }) => {
    await page.addInitScript(() => {
      window.copied = [];
      Object.defineProperty(navigator, "clipboard", {
        configurable: true,
        value: { writeText: async (text) => void window.copied.push(text) },
      });
    });
    await openSettled(page);
    await page.locator("[data-copy-email]").click();
    await expect(page.locator("[data-copy-status]")).toHaveText("E-mailadres gekopieerd");
    expect(await page.evaluate(() => window.copied)).toEqual([EMAIL]);
  });

  test("toont het adres als kopiëren niet lukt", async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(navigator, "clipboard", {
        configurable: true,
        value: { writeText: () => Promise.reject(new Error("geweigerd")) },
      });
    });
    await openSettled(page);
    await page.locator("[data-copy-email]").click();
    await expect(page.locator("[data-copy-status]")).toHaveText(`Kopiëren lukte niet. Mijn e-mailadres is ${EMAIL}`);
  });
});

test.describe("reizen zonder kaart", () => {
  test("toont de landenlijst en werkt de reiskaart bij na een klik", async ({ page }) => {
    await page.goto("/");
    await page.locator("#reizen").scrollIntoViewIfNeeded();

    const frame = page.locator("[data-travel-map]");
    await expect(frame).toHaveClass(/is-fallback/);
    await expect(page.locator("[data-travel-canvas]")).toBeHidden();
    await expect(page.locator("[data-travel-loading]")).toBeHidden();

    const countries = page.locator(".travel__country");
    await expect(countries).toHaveCount(9);

    const spain = countries.filter({ hasText: "Spanje" });
    await spain.click();
    await expect(spain).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator("[data-travel-name]")).toHaveText("Spanje");
    await expect(page.locator("[data-carousel-counter]")).toHaveText(/^1 \/ \d+$/);

    // De browser kiest zelf een van de twee formaten, en die foto moet echt laden.
    const slide = page.locator(".carousel__slide.is-active");
    await expect.poll(() => slide.evaluate((img) => img.naturalWidth)).toBeGreaterThan(0);
    await expect(slide).toHaveAttribute("srcset", /-480\.webp 480w, .+\.webp \d+w$/);
  });

  test("laadt de foto's pas als de reissectie in de buurt komt", async ({ page }) => {
    /** @type {string[]} */
    const photos = [];
    page.on("request", (request) => {
      if (request.url().includes("/assets/reizen/")) photos.push(request.url());
    });
    await page.goto("/");
    // De carrousel is opgebouwd en de foto's hebben hun adres, maar staan nog ver onder in beeld.
    await expect(page.locator("[data-carousel-counter]")).toHaveText(/^1 \/ \d+$/);
    await expect(page.locator(".carousel__slide.is-active")).toHaveAttribute("src", /assets\/reizen\//);
    // Zonder lazy loading zou het verzoek hiervoor al vertrokken zijn.
    await page.waitForLoadState("networkidle");
    expect(photos).toEqual([]);

    await page.locator("#reizen").scrollIntoViewIfNeeded();
    const slide = page.locator(".carousel__slide.is-active");
    await expect.poll(() => slide.evaluate((img) => img.naturalWidth)).toBeGreaterThan(0);
  });
});

test.describe("404-pagina", () => {
  test("verschijnt bij een onbekend adres en brengt je terug naar de homepage", async ({ page }) => {
    const response = await page.goto("/bestaat-niet");
    expect(response.status()).toBe(404);
    await expect(page.locator("h1")).toHaveText("Deze pagina bestaat niet.");

    await page.locator(".btn--primary").click();
    await expect(page).toHaveURL(/localhost:\d+\/$/);
    await expect(page.locator("#hero-title")).toBeVisible();
  });
});

test.describe("header op mobiel", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("schuift weg bij omlaag scrollen en komt terug bij omhoog scrollen", async ({ page }) => {
    await page.goto("/");
    const header = page.locator("[data-site-header]");
    const scrollTo = (top) => page.evaluate((y) => window.scrollTo({ top: y, behavior: "instant" }), top);
    await expect(header).toBeInViewport();
    // Een font dat later binnenkomt verandert de hoogte van de tekst, en scroll anchoring verschuift de pagina dan
    // een paar pixels. Dat lijkt voor de header op scrollen.
    await page.evaluate(() => document.fonts.ready.then(() => true));

    await scrollTo(1500);
    await expect(header).not.toBeInViewport();

    await scrollTo(1300);
    await expect(header).toBeInViewport();
  });

  test("reageert niet op een verschuiving door een font dat later binnenkomt", async ({ page, browserName }) => {
    let releaseFont = () => {};
    const fontArrived = new Promise((resolve) => {
      releaseFont = resolve;
    });
    await page.route("**/fraunces-latin-opsz-normal.woff2", async (route) => {
      await fontArrived;
      await route.continue();
    });
    // Niet wachten op load: dat wacht ook op het voorgeladen font.
    await page.goto("/", { waitUntil: "domcontentloaded" });
    const header = page.locator("[data-site-header]");
    const scrollTo = (top) => page.evaluate((y) => window.scrollTo({ top: y, behavior: "instant" }), top);

    await scrollTo(1500);
    await expect(header).not.toBeInViewport();
    await scrollTo(1300);
    await expect(header).toBeInViewport({ ratio: 1 });

    // Het font maakt de tekst erboven hoger. De browser schuift de pagina mee, zonder dat de gebruiker scrolt.
    releaseFont();
    await page.evaluate(() => document.fonts.ready.then(() => true));
    // In WebKit verschuift de pagina hier zeker. Chromium kiest een ander ankerpunt en verschuift niet altijd.
    if (browserName === "webkit") await expect.poll(() => page.evaluate(() => window.scrollY)).not.toBe(1300);
    await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    await expect(header).not.toHaveClass(/is-hidden/);
  });

  test("blijft weg terwijl er onderdelen in beeld schuiven", async ({ page }) => {
    await page.goto("/");
    await page.evaluate(() => document.fonts.ready.then(() => true));
    const header = page.locator("[data-site-header]");
    const scrollTo = (top) => page.evaluate((y) => window.scrollTo({ top: y, behavior: "instant" }), top);

    await scrollTo(1500);
    await expect(header).not.toBeInViewport();
    // Hier komen de skills in beeld, met de animatie rise.
    await scrollTo(3000);
    await expect(page.locator(".skills__group.is-visible").first()).toBeVisible();
    await page.evaluate(() =>
      Promise.all(
        [...document.querySelectorAll(".skills__group")].flatMap((group) =>
          group.getAnimations({ subtree: true }).map((animation) => animation.finished),
        ),
      ),
    );
    expect(await page.evaluate(() => window.scrollY)).toBe(3000);
    await expect(header).toHaveClass(/is-hidden/);
  });
});

test.describe("skip-link", () => {
  test("wordt zichtbaar bij focus en brengt je naar de inhoud", async ({ page, browserName }) => {
    await page.goto("/");
    const link = page.locator(".skip-link");
    await expect(link).not.toBeInViewport();

    // WebKit slaat links met Tab standaard over, dus daar krijgt de link rechtstreeks focus.
    if (browserName === "webkit") await link.focus();
    else await page.keyboard.press("Tab");
    await expect(link).toBeFocused();
    await expect(link).toBeInViewport({ ratio: 1 });

    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/#main$/);

    // De volgende Tab gaat verder in de inhoud en niet in de header.
    if (browserName !== "webkit") {
      await page.keyboard.press("Tab");
      await expect(page.locator("main :focus")).toHaveCount(1);
    }
  });
});

test.describe("smal scherm", () => {
  test.use({ viewport: { width: 320, height: 640 } });

  for (const lang of ["nl", "en"]) {
    test(`heeft op 320 px geen horizontale overloop (${lang})`, async ({ page }) => {
      await page.goto(`/?lang=${lang}`);
      await expect(page.locator("html")).toHaveAttribute("lang", lang);
      await page.evaluate(() => document.fonts.ready);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
    });
  }
});

test.describe("reduced motion", () => {
  test.use({ contextOptions: { reducedMotion: "reduce" } });

  test("zet animaties uit en laat de inhoud meteen zien", async ({ page }) => {
    await page.goto("/");
    const state = await page.evaluate(() => ({
      animations: document
        .getAnimations()
        .filter((animation) => animation.effect.getComputedTiming().duration > 0)
        .map((animation) => animation.animationName ?? animation.transitionProperty),
      reveals: document.querySelectorAll("[data-reveal]").length,
      hidden: [...document.querySelectorAll("[data-reveal]")].filter((element) => getComputedStyle(element).opacity !== "1").length,
      scroll: getComputedStyle(document.documentElement).scrollBehavior,
    }));
    expect(state.reveals).toBeGreaterThan(0);
    expect(state).toMatchObject({ animations: [], hidden: 0, scroll: "auto" });
  });
});
