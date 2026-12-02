import { getLang } from "./i18n.js";
import { MAX_FOCUS_ZOOM, PIN_CLEARANCE, cameraFor as cameraForSize } from "./map-camera.js";
import { HOME, OVERVIEW, SOON, places } from "./travel-data.js";
import { localName, pinElement, pinVariant, placeLabel, placesById, text } from "./travel-places.js";

const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
const MAX_CITIES_ZOOM = 9;
// Centreer de marker op zijn positie, zodat het klikvlak precies over de stip valt.
const PIN_ANCHOR = "-50%";
const FLY_DURATION = 1100;
const ROUTE_SPEED = 0.03;
const MAPS_ORIGINS = ["https://maps.googleapis.com", "https://maps.gstatic.com"];

const average = (cities) => ({
  lat: cities.reduce((sum, city) => sum + city.position.lat, 0) / cities.length,
  lng: cities.reduce((sum, city) => sum + city.position.lng, 0) / cities.length,
});
const pinPosition = (place) => place.pin ?? average(place.cities);
const boundsOf = (cities) => ({
  north: Math.max(...cities.map((city) => city.position.lat)),
  south: Math.min(...cities.map((city) => city.position.lat)),
  east: Math.max(...cities.map((city) => city.position.lng)),
  west: Math.min(...cities.map((city) => city.position.lng)),
});

export const preconnect = () => {
  for (const href of MAPS_ORIGINS) {
    const link = document.createElement("link");
    link.rel = "preconnect";
    link.href = href;
    document.head.append(link);
  }
};

// Google kiest de taal van de kaartlabels bij het laden van het script en kan die daarna niet wisselen.
// Na een taalwissel blijven de labels op de kaart dus in de eerste taal; de pinnen wisselen wel mee.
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

const lerp = (from, to, progress) => from + (to - from) * progress;
const easeInOut = (progress) => (progress < 0.5 ? 4 * progress ** 3 : 1 - (-2 * progress + 2) ** 3 / 2);

export async function createMap(container, mapsConfig, { onSelect, onCity, insetTop = () => 0 }) {
  await loadMapsApi(mapsConfig.apiKey);
  const [{ Map, Polyline }, { AdvancedMarkerElement }] = await Promise.all([
    google.maps.importLibrary("maps"),
    google.maps.importLibrary("marker"),
  ]);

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
  const fly = (target) => {
    cancelAnimationFrame(frame);
    flying = false;
    if (reducedMotion.matches) {
      map.moveCamera(target);
      return;
    }
    flying = true;
    const from = { center: map.getCenter().toJSON(), zoom: map.getZoom() };
    const start = performance.now();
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

  const showCountries = (focused = null) => {
    countryMarkers.forEach(({ place, marker, content }) => {
      marker.map = place === focused ? null : map;
      content.classList.toggle("is-dimmed", focused !== null);
    });
  };

  let cityMarkers = [];
  let activeCity = null;
  const sameCity = (a, b) => a !== null && b !== null && localName(a) === localName(b);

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

  const selectCity = (name) => {
    activeCity = name;
    markCity();
    const current = cityMarkers.find(({ city }) => sameCity(city.name, name));
    if (current && !flying && !isInView(current.city.position)) {
      fly({ center: current.city.position, zoom: map.getZoom() });
    }
  };

  const clearCities = () => {
    cityMarkers.forEach(({ marker, content }) => {
      marker.map = null;
      const label = content.querySelector(".map-pin__label");
      if (label) soonLabels.splice(soonLabels.indexOf(label), 1);
    });
    cityMarkers = [];
  };

  const accent = getComputedStyle(document.documentElement).getPropertyValue("--color-accent").trim();
  const route = new Polyline({
    map,
    path: [placesById.get(HOME).cities[0].position, placesById.get(SOON).cities[0].position],
    geodesic: true,
    clickable: false,
    strokeOpacity: 0,
    icons: [{ icon: { path: "M 0,-1 0,1", strokeOpacity: 1, strokeColor: accent, scale: 2.5 }, offset: "0", repeat: "10px" }],
  });

  let routeFrame = 0;
  let inView = false;
  const animateRoute = () => {
    cancelAnimationFrame(routeFrame);
    if (!inView || reducedMotion.matches) return;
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
  await loaded;
  return { showOverview, focus, highlight, selectCity, translate };
}
