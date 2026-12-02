import { defineConfig, devices } from "@playwright/test";

const PORT = 4173;

export default defineConfig({
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["github"], ["html", { open: "never" }]] : [["list"]],
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: "retain-on-failure",
  },
  webServer: {
    command: `npx http-server . -p ${PORT} -s -c-1`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: !process.env.CI,
  },
  projects: [
    { name: "desktop", testDir: "tests/e2e", use: { ...devices["Desktop Chrome"] } },
    { name: "iphone", testDir: "tests/e2e", use: { ...devices["iPhone 15"] } },
    { name: "pixel", testDir: "tests/e2e", use: { ...devices["Pixel 7"] } },
    // De CSP blokkeert het injecteren van gremlins.js, dus alleen deze test slaat hem over.
    { name: "monkey", testDir: "tests/monkey", timeout: 180_000, use: { ...devices["Desktop Chrome"], bypassCSP: true } },
  ],
});
