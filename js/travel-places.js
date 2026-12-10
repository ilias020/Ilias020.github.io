// Namen, labels en pinnen van de plekken, gedeeld door de kaart, de carrousel en de landenlijst.
import { formatYears, latestYear } from "./format.js";
import { getLang, t } from "./i18n.js";
import { places } from "./travel-data.js";

/** @import { Params } from "./format.js" */
/** @import { Name, Place } from "./travel-data.js" */

const placesById = new Map(places.map((place) => [place.id, place]));

/**
 * Geeft een fout bij een onbekende plek, zodat een typefout in de gegevens meteen opvalt.
 * @type {(id: string) => Place}
 */
export const findPlace = (id) => {
  const place = placesById.get(id);
  if (!place) throw new Error(`Plek "${id}" ontbreekt in travel-data.js`);
  return place;
};

/**
 * Geeft een lege tekst zolang de vertaling er niet is, zodat er nooit "null" op de site staat.
 * @type {(key: string, params?: Params) => string}
 */
export const text = (key, params) => t(key, params) ?? "";
/**
 * Namen die in beide talen gelijk zijn, zijn gewone tekst. Dat scheelt dubbele gegevens.
 * @type {(name: Name) => string}
 */
export const localName = (name) => (typeof name === "string" ? name : (name[getLang()] ?? name.nl));
/**
 * Landnamen staan bij de vertalingen, want daar controleert check-i18n of geen taal ontbreekt.
 * @type {(place: Place) => string}
 */
export const placeName = (place) => text(`travel.places.${place.id}.name`);
/**
 * De jaren van een reis, of een eigen label voor thuis en voor een reis die nog komt.
 * @type {(place: Place) => string}
 */
export const placeTag = (place) => {
  if (place.kind === "home") return text("travel.home");
  if (place.kind === "soon") return text("travel.soon");
  return formatYears(place.years ?? [], getLang());
};
/**
 * De toegankelijke naam van een pin, want de stip zelf heeft geen tekst.
 * @type {(place: Place) => string}
 */
export const placeLabel = (place) => `${placeName(place)}, ${placeTag(place)}`;
// Uit de gegevens berekend, zodat een nieuwe reis vanzelf "recent" wordt en niemand een jaartal hoeft bij te werken.
const LATEST_YEAR = latestYear(places);

/**
 * De soort pin. De kaart en de landenlijst gebruiken dezelfde, zodat de kleuren overal hetzelfde betekenen.
 * Recent zijn de plekken uit het jaar van mijn laatste reis.
 * @type {(place: Place) => string}
 */
export const pinVariant = (place) => place.kind ?? (LATEST_YEAR !== null && place.years?.includes(LATEST_YEAR) ? "recent" : "past");

/**
 * De stip zit in een groter element, zodat het klikvlak groter kan zijn dan de stip.
 * @type {(variant: string) => HTMLElement}
 */
export const pinElement = (variant) => {
  const pin = document.createElement("span");
  pin.className = `map-pin map-pin--${variant}`;
  const dot = document.createElement("span");
  dot.className = "map-pin__dot";
  pin.append(dot);
  return pin;
};
