import { translate as translateKey } from "./format.js";

const STORAGE_KEY = "lang";
const SUPPORTED = ["nl", "en"];
const DEFAULT_LANG = "nl";

const dictionaries = new Map();
let currentLang = DEFAULT_LANG;
// De taal van het laatste verzoek. Die kan nog laden terwijl currentLang nog de oude taal is.
let requestedLang = DEFAULT_LANG;
let lastRequest = 0;
let currentDict = null;
let markReady;

export const ready = new Promise((resolve) => {
  markReady = resolve;
});

const readStoredLang = () => {
  try {
    return localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
};

const storeLang = (lang) => {
  try {
    localStorage.setItem(STORAGE_KEY, lang);
  } catch {
    // Opslaan mag mislukken, bijvoorbeeld in een privévenster; de taal geldt dan alleen voor deze pagina.
  }
};

const readUrlLang = () => new URLSearchParams(window.location.search).get("lang");

// Na een eigen keuze mag ?lang= niet meer gelden, anders springt de taal na verversen terug.
const clearUrlLang = () => {
  const url = new URL(window.location.href);
  if (!url.searchParams.has("lang")) return;
  url.searchParams.delete("lang");
  window.history.replaceState(window.history.state, "", url);
};

const remember = (lang) => {
  storeLang(lang);
  clearUrlLang();
};

const load = (lang) => {
  if (!dictionaries.has(lang)) {
    const request = fetch(`i18n/${lang}.json`).then((response) => {
      if (!response.ok) throw new Error(`i18n/${lang}.json: ${response.status}`);
      return response.json();
    });
    request.catch(() => dictionaries.delete(lang));
    dictionaries.set(lang, request);
  }
  return dictionaries.get(lang);
};

const translate = (dict, key, params) => {
  const value = translateKey(dict, key, params);
  if (value === null) console.warn(`i18n: ontbrekende sleutel "${key}"`);
  return value;
};

const apply = (dict) => {
  for (const element of document.querySelectorAll("[data-i18n]")) {
    const value = translate(dict, element.dataset.i18n);
    if (value !== null) element.textContent = value;
  }
  for (const element of document.querySelectorAll("[data-i18n-html]")) {
    const value = translate(dict, element.dataset.i18nHtml);
    if (value !== null) element.innerHTML = value;
  }
  for (const element of document.querySelectorAll("[data-i18n-attr]")) {
    for (const pair of element.dataset.i18nAttr.split(";")) {
      const [attribute, key] = pair.split(":").map((part) => part.trim());
      const value = translate(dict, key);
      if (value !== null) element.setAttribute(attribute, value);
    }
  }
};

const syncSwitch = (lang) => {
  const group = document.querySelector("[data-lang-switch]");
  if (!group) return;
  group.querySelectorAll("[data-lang]").forEach((button, index) => {
    const active = button.dataset.lang === lang;
    button.setAttribute("aria-pressed", String(active));
    if (active) group.style.setProperty("--segmented-active", index);
  });
};

export const getLang = () => currentLang;

// t("travel.photo", { n: 1, total: 5 }) vult {n} en {total} in.
export const t = (key, params) => (currentDict ? translate(currentDict, key, params) : null);

export async function setLang(lang, { persist = true } = {}) {
  if (!SUPPORTED.includes(lang)) lang = DEFAULT_LANG;
  // Bij een trage verbinding kan een eerder verzoek later binnenkomen. Alleen het laatste telt.
  const request = ++lastRequest;
  const isLatest = () => request === lastRequest;
  requestedLang = lang;
  try {
    const dict = await load(lang);
    if (!isLatest()) return;
    apply(dict);
    currentLang = lang;
    currentDict = dict;
    document.documentElement.lang = lang;
    syncSwitch(lang);
    if (persist) remember(lang);
    document.dispatchEvent(new CustomEvent("languagechange", { detail: { lang } }));
  } catch (error) {
    console.error(error);
    if (isLatest()) {
      requestedLang = currentLang;
      syncSwitch(currentLang);
    }
  } finally {
    if (isLatest()) {
      document.documentElement.classList.remove("i18n-pending");
      markReady();
    }
  }
}

export async function initI18n() {
  const group = document.querySelector("[data-lang-switch]");
  group?.addEventListener("click", (event) => {
    const lang = event.target.closest("[data-lang]")?.dataset.lang;
    if (!lang) return;
    if (lang === requestedLang) remember(lang);
    else setLang(lang);
  });

  // Een gedeelde link met ?lang=en gaat voor de opgeslagen keuze, maar verandert die niet.
  const initial = [readUrlLang(), readStoredLang()].find((lang) => SUPPORTED.includes(lang)) ?? DEFAULT_LANG;
  if (initial === DEFAULT_LANG) {
    document.documentElement.classList.remove("i18n-pending");
    syncSwitch(DEFAULT_LANG);
    load(DEFAULT_LANG)
      .then((dict) => {
        if (currentLang === DEFAULT_LANG) currentDict = dict;
      })
      .catch(() => {})
      .finally(markReady);
    return;
  }
  await setLang(initial, { persist: false });
}
