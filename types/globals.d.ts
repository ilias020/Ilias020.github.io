// Google Maps roept deze functies aan op window.
interface Window {
  gm_authFailure?: () => void;
  __travelMapReady?: () => void;
  // Van het script van GoatCounter. Ontbreekt als een adblocker het tegenhoudt.
  goatcounter?: { count?: (vars: { path: string; event: boolean }) => void };
}

// maps-config.js staat niet in de repo en ontbreekt dus in CI.
declare module "*/maps-config.js" {
  export const mapsConfig: { apiKey: string; mapId: string };
}
