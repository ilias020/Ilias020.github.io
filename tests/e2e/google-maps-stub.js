/**
 * Een nep-Google Maps met alleen wat js/travel-map.js gebruikt. De test serveert deze functie als script op het adres
 * van Google, dus hij draait in de pagina en mag niets van buiten de functie gebruiken.
 *
 * De pinnen staan naast elkaar onderaan de kaart in een gmp-advanced-marker, net als bij Google, zodat echte klikken
 * werken en de CSS voor stadspinnen geldt. Een klik op een pin wordt een gmp-click, zoals Google die stuurt.
 */
export function googleMapsStub() {
  class Map {
    constructor(container, { center, zoom }) {
      this.center = center;
      this.zoom = zoom;
      this.pins = document.createElement("div");
      this.pins.style.cssText = "position: absolute; inset: auto 0 0 0; display: flex; flex-wrap: wrap; gap: 8px; padding: 8px";
      container.append(this.pins);
      window.fakeMap = this;
    }
    getCenter() {
      return { toJSON: () => this.center };
    }
    getZoom() {
      return this.zoom;
    }
    // Zonder grenzen vindt travel-map.js elke stad al in beeld.
    getBounds() {
      return undefined;
    }
    moveCamera({ center, zoom }) {
      this.center = center ?? this.center;
      this.zoom = zoom ?? this.zoom;
    }
  }

  class Polyline {
    constructor(options) {
      this.options = options;
    }
    get(key) {
      return this.options[key];
    }
    set(key, value) {
      this.options[key] = value;
    }
  }

  class AdvancedMarkerElement extends EventTarget {
    constructor({ map, content, title = "" }) {
      super();
      this.element = document.createElement("gmp-advanced-marker");
      this.element.append(content);
      this.element.addEventListener("click", () => this.dispatchEvent(new Event("gmp-click")));
      this.title = title;
      this.map = map;
    }
    get title() {
      return this.element.title;
    }
    set title(value) {
      this.element.title = value;
    }
    get map() {
      return this.currentMap;
    }
    set map(map) {
      this.currentMap = map;
      if (map) map.pins.append(this.element);
      else this.element.remove();
    }
  }

  window.google = {
    maps: {
      importLibrary: async (name) => (name === "maps" ? { Map, Polyline } : { AdvancedMarkerElement }),
      ControlPosition: { RIGHT_TOP: 0 },
      event: { addListenerOnce: (map, event, handler) => setTimeout(handler) },
    },
  };
  const callback = new URL(document.currentScript.src).searchParams.get("callback");
  window[callback]();
}
