import { createCarousel } from "./carousel.js";
import { ready } from "./i18n.js";
import { DEFAULT_PLACE, places } from "./travel-data.js";
import { createMap, preconnect } from "./travel-map.js";
import { localName, pinElement, pinVariant, placeName, placeTag, placesById, text } from "./travel-places.js";

// Na zoveel tijd zonder geladen kaart tonen we de lijst met landen.
const MAP_TIMEOUT = 10000;
// Begin ruim voordat de reissectie in beeld komt met laden.
const MAP_ROOT_MARGIN = "1200px 0px";

const loadConfig = () =>
  import("./maps-config.js")
    .then(({ mapsConfig }) => mapsConfig)
    .catch(() => ({}));

export function initTravel() {
  const section = document.querySelector("[data-travel]");
  if (!section) return;

  const frame = section.querySelector("[data-travel-map]");
  const canvas = section.querySelector("[data-travel-canvas]");
  const list = section.querySelector("[data-travel-list]");
  const back = section.querySelector("[data-travel-back]");
  const card = {
    tag: section.querySelector("[data-travel-tag]"),
    name: section.querySelector("[data-travel-name]"),
    text: section.querySelector("[data-travel-text]"),
    cities: section.querySelector("[data-travel-cities]"),
  };
  const carousel = createCarousel(section.querySelector("[data-carousel]"), section.querySelector("[data-carousel-dots]"), {
    onChange: (city) => map?.selectCity(city),
  });

  let selected = placesById.get(DEFAULT_PLACE);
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

  function select(id, { zoom = false } = {}) {
    selected = placesById.get(id);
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
  const startMap = async (mapsConfig) => {
    let settled = false;
    const fail = (reason) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      console.warn(reason);
      useFallback();
    };
    const timer = setTimeout(() => fail(new Error("Google Maps laadde niet op tijd")), MAP_TIMEOUT);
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

  Promise.all([ready, loadConfig()]).then(([, mapsConfig]) => {
    select(selected.id);

    if (!mapsConfig.apiKey || !mapsConfig.mapId || !("IntersectionObserver" in window)) {
      useFallback();
      return;
    }
    preconnect();
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        observer.disconnect();
        startMap(mapsConfig);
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
