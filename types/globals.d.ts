// Google Maps roept deze functies aan op window.
interface Window {
  gm_authFailure?: () => void;
  __travelMapReady?: () => void;
}

// maps-config.js staat niet in de repo en ontbreekt dus in CI.
declare module "*/maps-config.js" {
  export const mapsConfig: { apiKey: string; mapId: string };
}
