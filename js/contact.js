import { t } from "./i18n.js";

const MESSAGE_TIME = 4000;

export function initContact() {
  const button = document.querySelector("[data-copy-email]");
  const status = document.querySelector("[data-copy-status]");
  if (!button || !status) return;

  let timer;
  const show = (message) => {
    status.textContent = message;
    clearTimeout(timer);
    timer = setTimeout(() => {
      status.textContent = "";
    }, MESSAGE_TIME);
  };

  button.addEventListener("click", async () => {
    const address = button.dataset.copyEmail;
    try {
      await navigator.clipboard.writeText(address);
      show(t("footer.copied") ?? "E-mailadres gekopieerd");
    } catch {
      const message = t("footer.copyFailed") ?? "Kopiëren lukte niet. Mijn e-mailadres is {email}";
      show(message.replace("{email}", address));
    }
  });

  document.addEventListener("languagechange", () => {
    clearTimeout(timer);
    status.textContent = "";
  });
}
