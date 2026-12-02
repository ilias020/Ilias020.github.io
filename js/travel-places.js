// Namen, labels en pinnen van de plekken, gedeeld door de kaart, de carrousel en de landenlijst.
import { formatYears } from "./format.js";
import { getLang, t } from "./i18n.js";
import { CURRENT_YEAR, places } from "./travel-data.js";

/** @import { Params } from "./format.js" */
/** @import { Name, Place } from "./travel-data.js" */

const placesById = new Map(places.map((place) => [place.id, place]));

/** @type {(id: string) => Place} */
export const findPlace = (id) => {
  const place = placesById.get(id);
  if (!place) throw new Error(`Plek "${id}" ontbreekt in travel-data.js`);
  return place;
};

/** @type {(key: string, params?: Params) => string} */
export const text = (key, params) => t(key, params) ?? "";
/** @type {(name: Name) => string} */
export const localName = (name) => (typeof name === "string" ? name : (name[getLang()] ?? name.nl));
/** @type {(place: Place) => string} */
export const placeName = (place) => text(`travel.places.${place.id}.name`);
/** @type {(place: Place) => string} */
export const placeTag = (place) => {
  if (place.kind === "home") return text("travel.home");
  if (place.kind === "soon") return text("travel.soon");
  return formatYears(place.years ?? [], getLang());
};
/** @type {(place: Place) => string} */
export const placeLabel = (place) => `${placeName(place)}, ${placeTag(place)}`;
/** @type {(place: Place) => string} */
export const pinVariant = (place) => place.kind ?? (place.years?.includes(CURRENT_YEAR) ? "recent" : "past");

/** @type {(variant: string) => HTMLElement} */
export const pinElement = (variant) => {
  const pin = document.createElement("span");
  pin.className = `map-pin map-pin--${variant}`;
  const dot = document.createElement("span");
  dot.className = "map-pin__dot";
  pin.append(dot);
  return pin;
};
