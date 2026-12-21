/** @import { Bounds, Position } from "./map-camera.js" */
/** @typedef {string | { nl: string, en: string }} Name */
/** @typedef {{ name: Name, position: Position }} City */
/** @typedef {{ src: string, srcSmall: string, width: number, height: number, city: Name }} Photo */
/** @typedef {{ id: string, kind?: "home", years?: number[], pin?: Position, cities: City[], photos: Photo[] }} Place */

// Breedte en hoogte van elke foto. De browser kiest daarmee tussen de volle en de kleine versie.
/** @type {Record<string, [width: number, height: number]>} */
const PHOTO_SIZES = {
  "amsterdam-centraal": [900, 736],
  "amsterdam-magere-brug": [1152, 900],
  "amsterdam-rembrandtplein": [1152, 1000],
  "amsterdam-sluishuis": [1152, 1500],
  "amsterdam-zuidas": [1030, 1300],
  "duitsland-dusseldorf-1": [1200, 1600],
  "duitsland-dusseldorf-2": [1200, 1600],
  "duitsland-dusseldorf-3": [1200, 1600],
  "duitsland-dusseldorf-4": [1200, 1600],
  "duitsland-keulen": [1200, 1600],
  "gran-canaria-1": [1200, 1600],
  "gran-canaria-2": [1200, 1600],
  "gran-canaria-3": [1039, 1600],
  "gran-canaria-4": [900, 1600],
  "gran-canaria-5": [1200, 1600],
  "italie-triest-1": [768, 1024],
  "italie-triest-2": [768, 1024],
  "italie-venetie-1": [768, 1024],
  "italie-venetie-2": [768, 1024],
  "italie-venetie-3": [768, 1024],
  "kroatie-plitvice-2": [768, 1024],
  "kroatie-porec": [768, 1024],
  "kroatie-rovinj-1": [768, 1024],
  "kroatie-split-1": [768, 1024],
  "kroatie-zadar-1": [768, 1024],
  "londen-big-ben": [768, 1024],
  "londen-buckingham-palace": [768, 1024],
  "londen-harrods": [1200, 1600],
  "londen-regent-street": [768, 1024],
  "londen-tower-bridge": [768, 1024],
  "marokko-marrakech-jemaa": [1152, 890],
  "marokko-marrakech-mural": [1152, 1180],
  "marokko-ouarzazate": [1152, 1500],
  "marokko-tetouan-2": [1152, 830],
  "marokko-tetouan": [1200, 1600],
  "spanje-manilva-1": [902, 1600],
  "spanje-manilva-2": [1154, 1474],
  "spanje-manilva-3": [1152, 1550],
  "turkije-konakli-1": [900, 1600],
  "turkije-konakli-2": [900, 1600],
  "turkije-konakli-3": [1152, 1433],
  "turkije-konakli-4": [950, 1430],
  "turkije-konakli-5": [1074, 1380],
};

// De breedte van de kleine versies (*-480.webp).
export const SMALL_WIDTH = 480;

/**
 * Maakt de paden en maten van een foto, zodat een foto hieronder maar één naam nodig heeft.
 * @type {(file: string, city: Name) => Photo}
 */
const photo = (file, city) => {
  const [width, height] = PHOTO_SIZES[file];
  return { src: `assets/reizen/${file}.webp`, srcSmall: `assets/reizen/${file}-${SMALL_WIDTH}.webp`, width, height, city };
};

// Mijn meest recente reis.
export const DEFAULT_PLACE = "london";

/** @type {Bounds} */
export const OVERVIEW = { north: 57, south: 25, west: -19, east: 34 };

// Een landpin staat op het gemiddelde van de steden, behalve bij drie landen met een eigen pin. Bij Kroatië en Italië
// valt het gemiddelde in of vlak bij zee en liggen de pinnen in het overzicht bijna op elkaar.
// Bij Marokko trekt Tetouan de pin naar het noorden, richting Spanje.
/** @type {Place[]} */
export const places = [
  {
    id: "amsterdam",
    kind: "home",
    cities: [{ name: "Amsterdam", position: { lat: 52.37, lng: 4.9 } }],
    photos: [
      photo("amsterdam-magere-brug", "Amsterdam"),
      photo("amsterdam-centraal", "Amsterdam"),
      photo("amsterdam-sluishuis", "Amsterdam"),
      photo("amsterdam-zuidas", "Amsterdam"),
      photo("amsterdam-rembrandtplein", "Amsterdam"),
    ],
  },
  {
    id: "london",
    years: [2026],
    cities: [{ name: { nl: "Londen", en: "London" }, position: { lat: 51.51, lng: -0.13 } }],
    photos: ["big-ben", "tower-bridge", "buckingham-palace", "regent-street", "harrods"].map((spot) =>
      photo(`londen-${spot}`, { nl: "Londen", en: "London" }),
    ),
  },
  {
    id: "marokko",
    years: [2023, 2024, 2025],
    pin: { lat: 30.9, lng: -7.3 },
    cities: [
      { name: "Marrakech", position: { lat: 31.63, lng: -8.0 } },
      { name: "Tetouan", position: { lat: 35.57, lng: -5.37 } },
      { name: "Ouarzazate", position: { lat: 30.92, lng: -6.89 } },
    ],
    photos: [
      photo("marokko-marrakech-jemaa", "Marrakech"),
      photo("marokko-marrakech-mural", "Marrakech"),
      photo("marokko-tetouan", "Tetouan"),
      photo("marokko-tetouan-2", "Tetouan"),
      photo("marokko-ouarzazate", "Ouarzazate"),
    ],
  },
  {
    id: "spanje",
    years: [2023],
    cities: [{ name: "Manilva", position: { lat: 36.38, lng: -5.25 } }],
    photos: [photo("spanje-manilva-1", "Manilva"), photo("spanje-manilva-2", "Manilva"), photo("spanje-manilva-3", "Manilva")],
  },
  {
    id: "turkije",
    years: [2024],
    cities: [{ name: "Konaklı", position: { lat: 36.59, lng: 31.91 } }],
    photos: [1, 2, 3, 4, 5].map((n) => photo(`turkije-konakli-${n}`, "Konaklı")),
  },
  {
    id: "grancanaria",
    years: [2026],
    cities: [{ name: "Maspalomas", position: { lat: 27.76, lng: -15.6 } }],
    photos: [photo("gran-canaria-1", "Maspalomas"), ...[2, 3, 4, 5].map((n) => photo(`gran-canaria-${n}`, "Gran Canaria"))],
  },
  {
    id: "duitsland",
    years: [2026],
    cities: [
      { name: "Düsseldorf", position: { lat: 51.23, lng: 6.77 } },
      { name: { nl: "Keulen", en: "Cologne" }, position: { lat: 50.94, lng: 6.96 } },
    ],
    photos: [
      photo("duitsland-dusseldorf-1", "Düsseldorf"),
      photo("duitsland-dusseldorf-2", "Düsseldorf"),
      photo("duitsland-keulen", { nl: "Keulen", en: "Cologne" }),
      photo("duitsland-dusseldorf-3", "Düsseldorf"),
      photo("duitsland-dusseldorf-4", "Düsseldorf"),
    ],
  },
  {
    id: "italie",
    years: [2026],
    pin: { lat: 45.3, lng: 11.7 },
    cities: [
      { name: { nl: "Venetië", en: "Venice" }, position: { lat: 45.44, lng: 12.33 } },
      { name: { nl: "Triëst", en: "Trieste" }, position: { lat: 45.65, lng: 13.77 } },
    ],
    photos: [
      ...[1, 2, 3].map((n) => photo(`italie-venetie-${n}`, { nl: "Venetië", en: "Venice" })),
      ...[1, 2].map((n) => photo(`italie-triest-${n}`, { nl: "Triëst", en: "Trieste" })),
    ],
  },
  {
    id: "kroatie",
    years: [2026],
    pin: { lat: 43.9, lng: 16.0 },
    cities: [
      { name: "Plitvice", position: { lat: 44.88, lng: 15.62 } },
      { name: "Poreč", position: { lat: 45.23, lng: 13.59 } },
      { name: "Rovinj", position: { lat: 45.08, lng: 13.64 } },
      { name: "Zadar", position: { lat: 44.12, lng: 15.23 } },
      { name: "Split", position: { lat: 43.51, lng: 16.44 } },
    ],
    photos: [
      photo("kroatie-plitvice-2", "Plitvice"),
      photo("kroatie-porec", "Poreč"),
      photo("kroatie-rovinj-1", "Rovinj"),
      photo("kroatie-zadar-1", "Zadar"),
      photo("kroatie-split-1", "Split"),
    ],
  },
];
