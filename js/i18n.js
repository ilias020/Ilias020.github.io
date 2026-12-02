import { translate as translateKey } from "./format.js";

/** @import { Dict, Params } from "./format.js" */
/** @typedef {"nl" | "en"} Lang */

const STORAGE_KEY = "lang";
const DEFAULT_LANG = "nl";

/** @type {Map<Lang, Promise<Dict>>} */
const dictionaries = new Map();
/** @type {Lang} */
let currentLang = DEFAULT_LANG;
// De taal van het laatste verzoek. Die kan nog laden terwijl currentLang nog de oude taal is.
/** @type {Lang} */
let requestedLang = DEFAULT_LANG;
let lastRequest = 0;
/** @type {Dict | null} */
let currentDict = null;
/** @type {() => void} */
let markReady;

/** @type {Promise<void>} */
export const ready = new Promise((resolve) => {
  markReady = resolve;
});

/** @type {(lang: string | null) => lang is Lang} */
const isSupported = (lang) => lang === "nl" || lang === "en";

const readStoredLang = () => {
  try {
    return localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
};

/** @type {(lang: Lang) => void} */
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

/** @type {(lang: Lang) => void} */
const remember = (lang) => {
  storeLang(lang);
  clearUrlLang();
};

/** @type {(lang: Lang) => Promise<Dict>} */
const load = (lang) => {
  let request = dictionaries.get(lang);
  if (!request) {
    request = fetch(`i18n/${lang}.json`).then((response) => {
      if (!response.ok) throw new Error(`i18n/${lang}.json: ${response.status}`);
      return response.json();
    });
    request.catch(() => dictionaries.delete(lang));
    dictionaries.set(lang, request);
  }
  return request;
};

/** @type {(dict: Dict, key: string, params?: Params) => string | null} */
const translate = (dict, key, params) => {
  const value = translateKey(dict, key, params);
  if (value === null) console.warn(`i18n: ontbrekende sleutel "${key}"`);
  return value;
};

/** @type {(selector: string) => NodeListOf<HTMLElement>} */
const allElements = (selector) => document.querySelectorAll(selector);

/** @type {(dict: Dict) => void} */
const apply = (dict) => {
  for (const element of allElements("[data-i18n]")) {
    const value = translate(dict, element.dataset.i18n ?? "");
    if (value !== null) element.textContent = value;
  }
  for (const element of allElements("[data-i18n-html]")) {
    const value = translate(dict, element.dataset.i18nHtml ?? "");
    if (value !== null) element.innerHTML = value;
  }
  for (const element of allElements("[data-i18n-attr]")) {
    for (const pair of (element.dataset.i18nAttr ?? "").split(";")) {
      const [attribute, key] = pair.split(":").map((part) => part.trim());
      const value = translate(dict, key);
      if (value !== null) element.setAttribute(attribute, value);
    }
  }
};

/** @type {(lang: Lang) => void} */
const syncSwitch = (lang) => {
  const group = /** @type {HTMLElement | null} */ (document.querySelector("[data-lang-switch]"));
  if (!group) return;
  /** @type {NodeListOf<HTMLElement>} */
  const buttons = group.querySelectorAll("[data-lang]");
  buttons.forEach((button, index) => {
    const active = button.dataset.lang === lang;
    button.setAttribute("aria-pressed", String(active));
    if (active) group.style.setProperty("--segmented-active", String(index));
  });
};

export const getLang = () => currentLang;

// t("travel.photo", { n: 1, total: 5 }) vult {n} en {total} in.
/** @type {(key: string, params?: Params) => string | null} */
export const t = (key, params) => (currentDict ? translate(currentDict, key, params) : null);

/**
 * @param {string} value
 * @param {{ persist?: boolean }} [options]
 */
async function setLang(value, { persist = true } = {}) {
  const lang = isSupported(value) ? value : DEFAULT_LANG;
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
    /** @type {HTMLElement | null} */
    const button = /** @type {Element} */ (event.target).closest("[data-lang]");
    const lang = button?.dataset.lang;
    if (!lang) return;
    if (lang === requestedLang) remember(requestedLang);
    else setLang(lang);
  });

  // Een gedeelde link met ?lang=en gaat voor de opgeslagen keuze, maar verandert die niet.
  const initial = [readUrlLang(), readStoredLang()].find(isSupported) ?? DEFAULT_LANG;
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
