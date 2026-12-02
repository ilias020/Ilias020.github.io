// Namen, labels en pinnen van de plekken, gedeeld door de kaart, de carrousel en de landenlijst.
import { formatYears } from "./format.js";
import { getLang, t } from "./i18n.js";
import { CURRENT_YEAR, places } from "./travel-data.js";

export const placesById = new Map(places.map((place) => [place.id, place]));

export const text = (key, params) => t(key, params) ?? "";
export const localName = (name) => (typeof name === "string" ? name : (name[getLang()] ?? name.nl));
export const placeName = (place) => text(`travel.places.${place.id}.name`);
export const placeTag = (place) => {
  if (place.kind === "home") return text("travel.home");
  if (place.kind === "soon") return text("travel.soon");
  return formatYears(place.years, getLang());
};
export const placeLabel = (place) => `${placeName(place)}, ${placeTag(place)}`;
export const pinVariant = (place) => place.kind ?? (place.years.includes(CURRENT_YEAR) ? "recent" : "past");

export const pinElement = (variant) => {
  const pin = document.createElement("span");
  pin.className = `map-pin map-pin--${variant}`;
  const dot = document.createElement("span");
  dot.className = "map-pin__dot";
  pin.append(dot);
  return pin;
};
