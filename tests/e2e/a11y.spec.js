import { AxeBuilder } from "@axe-core/playwright";
import { expect, test } from "./fixtures.js";

const RULES = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22a", "wcag22aa"];

// Zonder animaties staat alle inhoud meteen op zijn plek en meet axe het echte contrast.
test.use({ contextOptions: { reducedMotion: "reduce" } });

// De kaart is inhoud van Google en telt daarom niet mee.
const expectAccessible = async (page) => {
  const { violations } = await new AxeBuilder({ page }).withTags(RULES).exclude(".travel__canvas").analyze();
  const report = violations.map(({ id, help, nodes }) => `${id}: ${help}\n  ${nodes.map((node) => node.target.join(" ")).join("\n  ")}`);
  expect(report, report.join("\n")).toEqual([]);
};

test.describe("toegankelijkheid (WCAG 2.2 A en AA)", () => {
  test("startpagina in het Nederlands", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("html")).toHaveAttribute("lang", "nl");
    await expectAccessible(page);
  });

  test("startpagina in het Engels", async ({ page }) => {
    await page.goto("/");
    await page.locator('[data-lang="en"]').click();
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await expect(page.locator("#hero-title")).not.toContainText("Ik bouw software");
    await expectAccessible(page);
  });

  test("modal open", async ({ page }) => {
    await page.goto("/");
    await page.locator("#panel-nimbus [data-modal-open]").click();
    await expect(page.locator("#modal-nimbus")).toBeVisible();
    await expectAccessible(page);
  });

  test("landenlijst", async ({ page }) => {
    await page.goto("/");
    await page.locator("#reizen").scrollIntoViewIfNeeded();
    await expect(page.locator("[data-travel-map]")).toHaveClass(/is-fallback/);
    await page.locator(".travel__country").filter({ hasText: "Spanje" }).click();
    await expect(page.locator("[data-travel-name]")).toHaveText("Spanje");
    // Na de klik kan een knop half onder de vaste header staan, en dan telt axe die als te klein.
    await page.locator("[data-travel-list]").evaluate((list) => list.scrollIntoView({ block: "center" }));
    await expectAccessible(page);
  });

  test("mobiele weergave met header", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");
    await expect(page.locator("[data-site-header]")).toBeInViewport();
    await expectAccessible(page);
  });
});
