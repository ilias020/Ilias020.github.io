import { getLang } from "./i18n.js";
import { MAX_FOCUS_ZOOM, PIN_CLEARANCE, cameraFor as cameraForSize } from "./map-camera.js";
import { HOME, OVERVIEW, SOON, places } from "./travel-data.js";
import { findPlace, localName, pinElement, pinVariant, placeLabel, text } from "./travel-places.js";

/** @import { Bounds, Camera, CameraOptions, Position } from "./map-camera.js" */
/** @import { City, Name, Place } from "./travel-data.js" */
/** @typedef {{ apiKey: string, mapId: string }} MapsConfig */
/** @typedef {Awaited<ReturnType<typeof createMap>>} TravelMap */
/**
 * @typedef {object} MapOptions
 * @property {(id: string, options: { zoom: boolean }) => void} onSelect
 * @property {(name: Name) => void} onCity
 * @property {() => number} [insetTop]
 */

const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
const MAX_CITIES_ZOOM = 9;
// Centreer de marker op zijn positie, zodat het klikvlak precies over de stip valt.
const PIN_ANCHOR = "-50%";
const FLY_DURATION = 1100;
const ROUTE_SPEED = 0.03;
const MAPS_ORIGINS = ["https://maps.googleapis.com", "https://maps.gstatic.com"];

/** @type {(cities: City[]) => Position} */
const average = (cities) => ({
  lat: cities.reduce((sum, city) => sum + city.position.lat, 0) / cities.length,
  lng: cities.reduce((sum, city) => sum + city.position.lng, 0) / cities.length,
});
/**
 * Het gemiddelde van de steden, tenzij een land een eigen plek voor de pin heeft.
 * @type {(place: Place) => Position}
 */
const pinPosition = (place) => place.pin ?? average(place.cities);
/** @type {(cities: City[]) => Bounds} */
const boundsOf = (cities) => ({
  north: Math.max(...cities.map((city) => city.position.lat)),
  south: Math.min(...cities.map((city) => city.position.lat)),
  east: Math.max(...cities.map((city) => city.position.lng)),
  west: Math.min(...cities.map((city) => city.position.lng)),
});

/**
 * Legt de verbinding met Google alvast klaar. Dat gebeurt hier en niet in de HTML, omdat zonder sleutel geen
 * verbinding nodig is.
 */
export const preconnect = () => {
  for (const href of MAPS_ORIGINS) {
    const link = document.createElement("link");
    link.rel = "preconnect";
    link.href = href;
    document.head.append(link);
  }
};

/**
 * Google kiest de taal van de kaartlabels bij het laden van het script en kan die daarna niet wisselen.
 * Na een taalwissel blijven de labels op de kaart dus in de eerste taal; de pinnen wisselen wel mee.
 * @type {(apiKey: string) => Promise<void>}
 */
const loadMapsApi = (apiKey) =>
  new Promise((resolve, reject) => {
    const callback = "__travelMapReady";
    window[callback] = () => {
      delete window[callback];
      resolve();
    };
    const params = new URLSearchParams({ key: apiKey, v: "weekly", loading: "async", callback, language: getLang(), region: "NL" });
    const script = document.createElement("script");
    script.src = `https://maps.googleapis.com/maps/api/js?${params}`;
    script.async = true;
    script.onerror = () => reject(new Error("Google Maps kon niet laden"));
    document.head.append(script);
  });

/** @type {(from: number, to: number, progress: number) => number} */
const lerp = (from, to, progress) => from + (to - from) * progress;
/** @type {(progress: number) => number} */
const easeInOut = (progress) => (progress < 0.5 ? 4 * progress ** 3 : 1 - (-2 * progress + 2) ** 3 / 2);

/**
 * Bouwt de kaart en geeft alleen terug wat de reissectie nodig heeft. De kaart meldt klikken via de opties,
 * zodat hij niets van de rest van de pagina hoeft te weten.
 * @param {HTMLElement} container
 * @param {MapsConfig} mapsConfig
 * @param {MapOptions} options
 */
export async function createMap(container, mapsConfig, { onSelect, onCity, insetTop = () => 0 }) {
  await loadMapsApi(mapsConfig.apiKey);
  const [{ Map, Polyline }, { AdvancedMarkerElement }] = await Promise.all([
    google.maps.importLibrary("maps"),
    google.maps.importLibrary("marker"),
  ]);

  /** @type {(bounds: Bounds, options?: CameraOptions) => Camera} */
  const cameraFor = (bounds, options) => cameraForSize({ width: container.clientWidth, height: container.clientHeight }, bounds, options);

  const map = new Map(container, {
    mapId: mapsConfig.mapId,
    ...cameraFor(OVERVIEW),
    disableDefaultUI: true,
    zoomControl: true,
    // Rechtsboven, in de strook die al vrij blijft voor de knop "Alle landen", zodat pinnen onderin vrij blijven.
    zoomControlOptions: { position: google.maps.ControlPosition.RIGHT_TOP },
    clickableIcons: false,
    gestureHandling: "cooperative",
  });
  const loaded = new Promise((resolve) => google.maps.event.addListenerOnce(map, "tilesloaded", resolve));

  let frame = 0;
  let flying = false;
  /**
   * Beweegt de kaart zelf, omdat Google bij een grote sprong zonder animatie verspringt.
   * @type {(target: Camera) => void}
   */
  const fly = (target) => {
    cancelAnimationFrame(frame);
    flying = false;
    const center = map.getCenter()?.toJSON();
    const zoom = map.getZoom();
    if (reducedMotion.matches || !center || zoom === undefined) {
      map.moveCamera(target);
      return;
    }
    flying = true;
    const from = { center, zoom };
    const start = performance.now();
    /** @type {(now: number) => void} */
    const step = (now) => {
      const progress = Math.min((now - start) / FLY_DURATION, 1);
      const eased = easeInOut(progress);
      map.moveCamera({
        center: { lat: lerp(from.center.lat, target.center.lat, eased), lng: lerp(from.center.lng, target.center.lng, eased) },
        zoom: lerp(from.zoom, target.zoom, eased),
      });
      if (progress < 1) frame = requestAnimationFrame(step);
      else flying = false;
    };
    frame = requestAnimationFrame(step);
  };

  /** @type {HTMLElement[]} */
  const soonLabels = [];
  const soonLabel = () => {
    const label = document.createElement("span");
    label.className = "map-pin__label";
    label.textContent = text("travel.soon");
    soonLabels.push(label);
    return label;
  };

  const countryMarkers = places.map((place) => {
    const content = pinElement(pinVariant(place));
    if (place.id === SOON) content.append(soonLabel());
    const marker = new AdvancedMarkerElement({
      map,
      position: pinPosition(place),
      content,
      anchorTop: PIN_ANCHOR,
      gmpClickable: true,
      zIndex: 1,
    });
    marker.addEventListener("gmp-click", () => onSelect(place.id, { zoom: true }));
    return { place, marker, content };
  });

  /** @type {(focused?: Place | null) => void} */
  const showCountries = (focused = null) => {
    countryMarkers.forEach(({ place, marker, content }) => {
      marker.map = place === focused ? null : map;
      content.classList.toggle("is-dimmed", focused !== null);
    });
  };

  /** @type {{ city: City, marker: google.maps.marker.AdvancedMarkerElement, content: HTMLElement }[]} */
  let cityMarkers = [];
  /** @type {Name | null} */
  let activeCity = null;
  /** @type {(a: Name | null, b: Name | null) => boolean} */
  const sameCity = (a, b) => a !== null && b !== null && localName(a) === localName(b);

  /**
   * Zo beweegt de kaart niet onnodig als de stad al goed zichtbaar is.
   * @type {(position: Position) => boolean}
   */
  const isInView = (position) => {
    const bounds = map.getBounds();
    if (!bounds) return true;
    const north = bounds.getNorthEast().lat();
    const east = bounds.getNorthEast().lng();
    const south = bounds.getSouthWest().lat();
    const west = bounds.getSouthWest().lng();
    // Marges in pixels: een halve pin, en bovenaan ook de ruimte onder de knop "Alle landen".
    const perPixelLat = (north - south) / container.clientHeight;
    const perPixelLng = (east - west) / container.clientWidth;
    const edge = PIN_CLEARANCE;
    return (
      position.lat < north - Math.max(edge, insetTop()) * perPixelLat &&
      position.lat > south + edge * perPixelLat &&
      position.lng < east - edge * perPixelLng &&
      position.lng > west + edge * perPixelLng
    );
  };

  const markCity = () => {
    cityMarkers.forEach(({ city, marker, content }) => {
      const active = sameCity(city.name, activeCity);
      content.classList.toggle("is-selected", active);
      marker.zIndex = active ? 3 : 2;
    });
  };

  /** @type {(name: Name) => void} */
  const selectCity = (name) => {
    activeCity = name;
    markCity();
    const current = cityMarkers.find(({ city }) => sameCity(city.name, name));
    if (current && !flying && !isInView(current.city.position)) {
      fly({ center: current.city.position, zoom: map.getZoom() ?? MAX_FOCUS_ZOOM });
    }
  };

  const clearCities = () => {
    cityMarkers.forEach(({ marker, content }) => {
      marker.map = null;
      /** @type {HTMLElement | null} */
      const label = content.querySelector(".map-pin__label");
      if (label) soonLabels.splice(soonLabels.indexOf(label), 1);
    });
    cityMarkers = [];
  };

  const accent = getComputedStyle(document.documentElement).getPropertyValue("--color-accent").trim();
  const route = new Polyline({
    map,
    path: [findPlace(HOME).cities[0].position, findPlace(SOON).cities[0].position],
    geodesic: true,
    clickable: false,
    // Google kent geen stippellijn, dus de lijn is onzichtbaar en bestaat uit herhaalde streepjes.
    strokeOpacity: 0,
    icons: [{ icon: { path: "M 0,-1 0,1", strokeOpacity: 1, strokeColor: accent, scale: 2.5 }, offset: "0", repeat: "10px" }],
  });

  let routeFrame = 0;
  let inView = false;
  /**
   * De stippellijn loopt alleen als hij in beeld is en bewegen mag. Dat spaart rekenkracht en batterij.
   */
  const animateRoute = () => {
    cancelAnimationFrame(routeFrame);
    if (!inView || reducedMotion.matches) return;
    /** @type {(now: number) => void} */
    const tick = (now) => {
      const icons = route.get("icons");
      icons[0].offset = `${(now * ROUTE_SPEED) % 10}px`;
      route.set("icons", icons);
      routeFrame = requestAnimationFrame(tick);
    };
    routeFrame = requestAnimationFrame(tick);
  };
  new IntersectionObserver(([entry]) => {
    inView = entry.isIntersecting;
    animateRoute();
  }).observe(container);
  reducedMotion.addEventListener("change", animateRoute);

  const showOverview = () => {
    clearCities();
    showCountries();
    fly(cameraFor(OVERVIEW));
  };

  /** @type {(place: Place) => void} */
  const focus = (place) => {
    clearCities();
    showCountries(place);
    cityMarkers = place.cities.map((city) => {
      const content = pinElement(pinVariant(place));
      if (place.id === SOON) content.append(soonLabel());
      else content.classList.add("map-pin--city");
      const marker = new AdvancedMarkerElement({
        map,
        position: city.position,
        content,
        title: localName(city.name),
        anchorTop: PIN_ANCHOR,
        gmpClickable: true,
        zIndex: 2,
      });
      marker.addEventListener("gmp-click", () => {
        selectCity(city.name);
        onCity(city.name);
      });
      return { city, marker, content };
    });
    markCity();
    fly(
      cameraFor(boundsOf(place.cities), {
        maxZoom: place.cities.length > 1 ? MAX_CITIES_ZOOM : MAX_FOCUS_ZOOM,
        insetTop: insetTop(),
      }),
    );
  };

  /** @type {(id: string) => void} */
  const highlight = (id) => {
    countryMarkers.forEach(({ place, content }) => content.classList.toggle("is-selected", place.id === id));
  };

  const translate = () => {
    soonLabels.forEach((label) => {
      label.textContent = text("travel.soon");
    });
    countryMarkers.forEach(({ place, marker }) => {
      marker.title = placeLabel(place);
    });
    cityMarkers.forEach(({ city, marker }) => {
      marker.title = localName(city.name);
    });
  };

  translate();
  // Pas klaar als de tegels er zijn, zodat de bezoeker geen halve kaart ziet.
  await loaded;
  return { showOverview, focus, highlight, selectCity, translate };
}
