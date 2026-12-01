// Pure hulpfuncties zonder DOM, zodat ze los te testen zijn (tests/unit).

const PLACEHOLDER = /\{(\w+)\}/g;

// Vult {naam} in met params.naam, in één keer: een ingevulde waarde wordt niet opnieuw ingevuld.
// Onbekende placeholders blijven staan.
export const format = (template, params = {}) =>
  template.replace(PLACEHOLDER, (match, name) => (Object.hasOwn(params, name) ? String(params[name]) : match));

const lookup = (dict, key) => key.split(".").reduce((node, part) => node?.[part], dict);

// Zoekt een geneste sleutel als "travel.photo" op en vult de placeholders in.
// Geeft null terug als de sleutel geen tekst is.
export const translate = (dict, key, params) => {
  const value = lookup(dict, key);
  return typeof value === "string" ? format(value, params) : null;
};

// Positie in een rij van length items, ook voorbij het begin of het eind: na de laatste komt de eerste.
export const wrapIndex = (position, length) => ((position % length) + length) % length;

// "2023, 2024 en 2025" of "2023, 2024 and 2025".
export const formatYears = (years, lang) =>
  new Intl.ListFormat(lang === "en" ? "en-GB" : "nl", { type: "conjunction" }).format(years.map(String));
