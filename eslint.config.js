import js from "@eslint/js";
import globals from "globals";

export default [
  { ignores: ["node_modules/", "playwright-report/", "test-results/", "lighthouse-rapport/", ".lighthouseci/", "tests/fixtures/"] },
  js.configs.recommended,
  {
    files: ["js/**/*.js"],
    languageOptions: {
      globals: { ...globals.browser, google: "readonly" },
    },
  },
  {
    files: ["scripts/**", "tests/**", "*.config.js"],
    languageOptions: {
      globals: globals.node,
    },
  },
  {
    // Code in page.evaluate() en addInitScript() draait in de browser.
    files: ["tests/e2e/**", "tests/monkey/**"],
    languageOptions: {
      globals: { ...globals.node, ...globals.browser },
    },
  },
];
