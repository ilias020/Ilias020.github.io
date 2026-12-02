// Berekening van het kaartbeeld, los van Google Maps, zodat ze te testen is (tests/unit).

/** @typedef {{ north: number, south: number, east: number, west: number }} Bounds */
/** @typedef {{ lat: number, lng: number }} Position */
/** @typedef {{ center: Position, zoom: number }} Camera */
/** @typedef {{ maxZoom?: number, insetTop?: number }} CameraOptions */

export const MAP_PADDING = 48;
export const MAX_FOCUS_ZOOM = 6;
export const PIN_CLEARANCE = 24;
const TILE_SIZE = 256;

/**
 * Google Maps rekt het noorden uit (Mercator). Rekenen met gewone breedtegraden zou het midden scheef zetten.
 * @type {(lat: number) => number}
 */
export const mercatorY = (lat) => Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360));
/**
 * Terug naar breedtegraden, want die verwacht Google Maps als midden.
 * @type {(y: number) => number}
 */
export const inverseMercatorY = (y) => ((2 * Math.atan(Math.exp(y)) - Math.PI / 2) * 180) / Math.PI;

/**
 * Midden en zoom waarbij bounds past in een kaart van size pixels, met marges rondom en bovenin extra
 * ruimte voor de knop "Alle landen" (insetTop).
 * @type {(size: { width: number, height: number }, bounds: Bounds, options?: CameraOptions) => Camera}
 */
export const cameraFor = (size, bounds, { maxZoom = MAX_FOCUS_ZOOM, insetTop = 0 } = {}) => {
  const padding = Math.min(MAP_PADDING, Math.round(Math.min(size.width, size.height) * 0.07));
  const top = Math.max(padding, insetTop + PIN_CLEARANCE);
  const width = Math.max(size.width - 2 * padding, 1);
  const height = Math.max(size.height - top - padding, 1);
  const lngSpan = Math.max(bounds.east - bounds.west, 1e-4);
  const latSpan = Math.max(mercatorY(bounds.north) - mercatorY(bounds.south), 1e-4);
  const zoom = Math.min(
    Math.log2(((width / TILE_SIZE) * 360) / lngSpan),
    Math.log2(((height / TILE_SIZE) * 2 * Math.PI) / latSpan),
    maxZoom,
  );
  // Houd de pinnen vrij van de knop linksboven door het midden iets naar het noorden te schuiven.
  const pixelsPerUnit = (TILE_SIZE * 2 ** zoom) / (2 * Math.PI);
  const centerY = (mercatorY(bounds.north) + mercatorY(bounds.south)) / 2 + (top - padding) / 2 / pixelsPerUnit;
  const center = {
    lat: inverseMercatorY(centerY),
    lng: (bounds.east + bounds.west) / 2,
  };
  return { center, zoom };
};
