// Pure hulpfuncties zonder DOM, zodat ze los te testen zijn (tests/unit).

/** @typedef {Record<string, unknown>} Dict */
/** @typedef {Record<string, string | number>} Params */

const PLACEHOLDER = /\{(\w+)\}/g;

/**
 * Vult {naam} in met params.naam, in één keer: een ingevulde waarde wordt niet opnieuw ingevuld.
 * Onbekende placeholders blijven staan.
 * @type {(template: string, params?: Params) => string}
 */
export const format = (template, params = {}) =>
  template.replace(PLACEHOLDER, (match, name) => (Object.hasOwn(params, name) ? String(params[name]) : match));

/** @type {(dict: Dict, key: string) => unknown} */
const lookup = (dict, key) =>
  key.split(".").reduce((node, part) => /** @type {Dict | null | undefined} */ (node)?.[part], /** @type {unknown} */ (dict));

/**
 * Zoekt een geneste sleutel als "travel.photo" op en vult de placeholders in.
 * Geeft null terug als de sleutel geen tekst is, zodat de aanroeper zelf een vervanging kiest.
 * @type {(dict: Dict, key: string, params?: Params) => string | null}
 */
export const translate = (dict, key, params) => {
  const value = lookup(dict, key);
  return typeof value === "string" ? format(value, params) : null;
};

/**
 * Positie in een rij van length items, ook voorbij het begin of het eind: na de laatste komt de eerste.
 * De dubbele modulo is nodig omdat % in JavaScript bij een negatief getal negatief blijft.
 * @type {(position: number, length: number) => number}
 */
export const wrapIndex = (position, length) => ((position % length) + length) % length;

/**
 * Geeft "2023, 2024 en 2025" of "2023, 2024 and 2025".
 * Intl.ListFormat kent de regels per taal, dus die hoeven hier niet te staan.
 * @type {(years: number[], lang: string) => string}
 */
export const formatYears = (years, lang) =>
  new Intl.ListFormat(lang === "en" ? "en-GB" : "nl", { type: "conjunction" }).format(years.map(String));

/**
 * Het jaar van mijn laatste reis: het hoogste jaar van alle plekken. Thuis en de reis die nog komt tellen niet mee,
 * want dat zijn geen gemaakte reizen. Zonder jaren is er geen laatste jaar, en dan geeft de functie null.
 * @type {(places: { kind?: string, years?: number[] }[]) => number | null}
 */
export const latestYear = (places) => {
  const years = places.filter((place) => place.kind !== "home" && place.kind !== "soon").flatMap((place) => place.years ?? []);
  return years.length ? Math.max(...years) : null;
};
