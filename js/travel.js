import { createCarousel } from "./carousel.js";
import { find } from "./dom.js";
import { ready } from "./i18n.js";
import { DEFAULT_PLACE, places } from "./travel-data.js";
import { createMap, preconnect } from "./travel-map.js";
import { findPlace, localName, pinElement, pinVariant, placeName, placeTag, text } from "./travel-places.js";

/** @import { MapsConfig, TravelMap } from "./travel-map.js" */

// Na zoveel tijd zonder geladen kaart tonen we de lijst met landen.
// Uitgeprobeerd: een trage verbinding heeft zo genoeg tijd.
const MAP_TIMEOUT = 10000;
// Begin ruim voordat de reissectie in beeld komt met laden.
// Uitgeprobeerd: zo zijn de beelden geladen voordat je ze ziet.
const MAP_ROOT_MARGIN = "1200px 0px";

/**
 * Dynamisch geladen, omdat het bestand lokaal en in CI mag ontbreken. Zonder sleutel verschijnt de landenlijst.
 * @type {() => Promise<Partial<MapsConfig>>}
 */
const loadConfig = () => import("./maps-config.js").then(({ mapsConfig }) => mapsConfig).catch(() => ({}));

/**
 * Verbindt de kaart, de carrousel en de landenlijst. Die drie kennen elkaar niet, dus zonder kaart werkt de rest.
 */
export function initTravel() {
  /** @type {HTMLElement | null} */
  const section = document.querySelector("[data-travel]");
  if (!section) return;

  const frame = find(section, "[data-travel-map]");
  const canvas = find(section, "[data-travel-canvas]");
  const list = find(section, "[data-travel-list]");
  const back = find(section, "[data-travel-back]");
  const card = {
    tag: find(section, "[data-travel-tag]"),
    name: find(section, "[data-travel-name]"),
    text: find(section, "[data-travel-text]"),
    cities: find(section, "[data-travel-cities]"),
  };
  const carousel = createCarousel(find(section, "[data-carousel]"), find(section, "[data-carousel-dots]"), {
    onChange: (city) => map?.selectCity(city),
  });

  let selected = findPlace(DEFAULT_PLACE);
  /** @type {TravelMap | null} */
  let map = null;

  const buttons = places.map((place) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "travel__country";
    button.append(pinElement(pinVariant(place)));
    const name = document.createElement("span");
    name.className = "travel__country-name";
    const tag = document.createElement("span");
    tag.className = "travel__country-tag";
    button.append(name, tag);
    button.addEventListener("click", () => select(place.id));
    const item = document.createElement("li");
    item.append(button);
    list.append(item);
    return { place, button, name, tag };
  });

  const renderCard = () => {
    card.tag.textContent = placeTag(selected);
    card.name.textContent = placeName(selected);
    card.text.textContent = text(`travel.places.${selected.id}.text`);
    card.cities.textContent = selected.cities.map((city) => localName(city.name)).join(" · ");
  };

  const renderList = () => {
    buttons.forEach(({ place, button, name, tag }) => {
      name.textContent = placeName(place);
      tag.textContent = placeTag(place);
      button.setAttribute("aria-pressed", String(place === selected));
    });
  };

  /**
   * @param {string} id
   * @param {{ zoom?: boolean }} [options]
   */
  function select(id, { zoom = false } = {}) {
    selected = findPlace(id);
    renderCard();
    renderList();
    carousel.render(selected);
    map?.highlight(id);
    if (map && zoom) {
      back.hidden = false;
      map.focus(selected);
    }
  }

  back.addEventListener("click", () => {
    back.hidden = true;
    map?.showOverview();
  });

  const useFallback = () => {
    map = null;
    back.hidden = true;
    canvas.hidden = true;
    list.hidden = false;
    frame.classList.add("is-fallback");
  };

  // De kaart blijft onzichtbaar tot de tegels geladen zijn. Weigert Google de sleutel, faalt het script
  // of duurt het te lang, dan verschijnt de lijst met landen en is de foutmelding van Google nooit te zien.
  /** @type {(mapsConfig: MapsConfig) => Promise<void>} */
  const startMap = async (mapsConfig) => {
    let settled = false;
    /** @type {(reason: unknown) => void} */
    const fail = (reason) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      console.warn(reason);
      useFallback();
    };
    const timer = setTimeout(() => fail(new Error("Google Maps laadde niet op tijd")), MAP_TIMEOUT);
    // Een geweigerde sleutel meldt Google alleen via deze functie, niet als gewone fout.
    window.gm_authFailure = () => fail(new Error("Google Maps weigerde de sleutel"));
    try {
      const created = await createMap(canvas, mapsConfig, {
        onSelect: select,
        onCity: (name) => carousel.showCity(name),
        insetTop: () => (back.hidden ? 0 : back.offsetTop + back.offsetHeight),
      });
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      map = created;
      map.highlight(selected.id);
      frame.classList.add("is-ready");
    } catch (error) {
      fail(error);
    }
  };

  Promise.all([ready, loadConfig()]).then(([, { apiKey, mapId }]) => {
    select(selected.id);

    if (!apiKey || !mapId || !("IntersectionObserver" in window)) {
      useFallback();
      return;
    }
    // De kaart is zwaar en staat ver naar beneden, dus hij laadt pas als je in de buurt komt.
    preconnect();
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        observer.disconnect();
        startMap({ apiKey, mapId });
      },
      { rootMargin: MAP_ROOT_MARGIN },
    );
    observer.observe(section);
  });

  document.addEventListener("languagechange", () => {
    renderCard();
    renderList();
    carousel.translate();
    map?.translate();
  });
}
