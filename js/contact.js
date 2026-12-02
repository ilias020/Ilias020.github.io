import { t } from "./i18n.js";

const MESSAGE_TIME = 4000;

/**
 * De knop kopieert het e-mailadres. Kan dat niet, dan toont de melding het adres, zodat je het zelf kunt kopiëren.
 */
export function initContact() {
  /** @type {HTMLElement | null} */
  const button = document.querySelector("[data-copy-email]");
  const status = document.querySelector("[data-copy-status]");
  if (!button || !status) return;

  /** @type {number | undefined} */
  let timer;
  /** @type {(message: string) => void} */
  const show = (message) => {
    status.textContent = message;
    // Anders wist de timer van een eerdere klik de nieuwe melding te vroeg.
    clearTimeout(timer);
    timer = setTimeout(() => {
      status.textContent = "";
    }, MESSAGE_TIME);
  };

  button.addEventListener("click", async () => {
    const address = button.dataset.copyEmail ?? "";
    try {
      await navigator.clipboard.writeText(address);
      show(t("footer.copied") ?? "E-mailadres gekopieerd");
    } catch {
      show(t("footer.copyFailed", { email: address }) ?? `Kopiëren lukte niet. Mijn e-mailadres is ${address}`);
    }
  });

  // Een melding in de oude taal zou na een wissel blijven staan.
  document.addEventListener("languagechange", () => {
    clearTimeout(timer);
    status.textContent = "";
  });
}
