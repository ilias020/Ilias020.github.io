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
    const opener = page.locator('#panel-nimbus [data-modal-open]');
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
  test("zet het e-mailadres op het klembord", async ({ page, context }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await page.goto("/");
    await page.locator("[data-copy-email]").click();
    await expect(page.locator("[data-copy-status]")).toHaveText("E-mailadres gekopieerd");
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(EMAIL);
  });

  test("toont het adres als kopiëren niet lukt", async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(navigator, "clipboard", {
        configurable: true,
        value: { writeText: () => Promise.reject(new Error("geweigerd")) },
      });
    });
    await page.goto("/");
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
  });
});
