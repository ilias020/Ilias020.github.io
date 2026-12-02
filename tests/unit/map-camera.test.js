import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { MAP_PADDING, MAX_FOCUS_ZOOM, PIN_CLEARANCE, cameraFor, inverseMercatorY, mercatorY } from "../../js/map-camera.js";

const EPS = 1e-6;
const size = fc.record({ width: fc.integer({ min: 240, max: 2000 }), height: fc.integer({ min: 240, max: 1400 }) });
const bounds = fc
  .record({
    south: fc.double({ min: -70, max: 60, noNaN: true }),
    latSpan: fc.double({ min: 0.01, max: 25, noNaN: true }),
    west: fc.double({ min: -170, max: 100, noNaN: true }),
    lngSpan: fc.double({ min: 0.01, max: 70, noNaN: true }),
  })
  .map(({ south, latSpan, west, lngSpan }) => ({ south, north: south + latSpan, west, east: west + lngSpan }));
const options = fc.record({ maxZoom: fc.integer({ min: 2, max: 12 }), insetTop: fc.integer({ min: 0, max: 80 }) });

// Pixels per eenheid op zoomniveau z (wereld van 256 px breed op zoom 0).
const scale = (zoom) => (256 * 2 ** zoom) / (2 * Math.PI);
const toPixel = (camera, s, point) => ({
  x: (((point.lng - camera.center.lng) * Math.PI) / 180) * scale(camera.zoom) + s.width / 2,
  y: (mercatorY(camera.center.lat) - mercatorY(point.lat)) * scale(camera.zoom) + s.height / 2,
});
// De beschikbare ruimte zoals de site die bedoelt: marges rondom, bovenin ruimte voor de knop.
const area = (s, insetTop) => {
  const padding = Math.min(MAP_PADDING, Math.round(Math.min(s.width, s.height) * 0.07));
  return { padding, top: Math.max(padding, insetTop + PIN_CLEARANCE) };
};

describe("zoomberekening van de kaart (cameraFor)", () => {
  it("rekent breedtegraden heen en terug om", () => {
    fc.assert(fc.property(fc.double({ min: -85, max: 85, noNaN: true }), (lat) => Math.abs(inverseMercatorY(mercatorY(lat)) - lat) < 1e-9));
  });

  it("zoomt nooit verder in dan het maximum", () => {
    fc.assert(fc.property(size, bounds, options, (s, b, o) => cameraFor(s, b, o).zoom <= o.maxZoom + EPS));
    expect(cameraFor({ width: 800, height: 600 }, { north: 1, south: 1, east: 1, west: 1 }).zoom).toBe(MAX_FOCUS_ZOOM);
  });

  it("laat het hele gebied binnen de marges en onder de knop vallen", () => {
    fc.assert(
      fc.property(size, bounds, options, (s, b, o) => {
        const camera = cameraFor(s, b, o);
        const { padding, top } = area(s, o.insetTop);
        const nw = toPixel(camera, s, { lat: b.north, lng: b.west });
        const se = toPixel(camera, s, { lat: b.south, lng: b.east });
        return nw.x >= padding - EPS && se.x <= s.width - padding + EPS && nw.y >= top - 1e-4 && se.y <= s.height - padding + 1e-4;
      }),
    );
  });

  it("vult minstens één richting precies als het maximum niet bereikt is", () => {
    fc.assert(
      fc.property(size, bounds, options, (s, b, o) => {
        const camera = cameraFor(s, b, o);
        fc.pre(camera.zoom < o.maxZoom - 1e-3);
        const { padding, top } = area(s, o.insetTop);
        const nw = toPixel(camera, s, { lat: b.north, lng: b.west });
        const se = toPixel(camera, s, { lat: b.south, lng: b.east });
        const fillsWidth = Math.abs(se.x - nw.x - (s.width - 2 * padding)) < 1e-4;
        const fillsHeight = Math.abs(se.y - nw.y - (s.height - top - padding)) < 1e-4;
        return fillsWidth || fillsHeight;
      }),
    );
  });

  it("legt het midden horizontaal in het midden van het gebied", () => {
    fc.assert(fc.property(size, bounds, options, (s, b, o) => Math.abs(cameraFor(s, b, o).center.lng - (b.east + b.west) / 2) < 1e-9));
  });

  it("schuift het midden naar het noorden als er bovenin meer ruimte nodig is", () => {
    fc.assert(
      fc.property(
        size,
        bounds,
        fc.integer({ min: 2, max: 12 }),
        fc.integer({ min: 0, max: 60 }),
        fc.integer({ min: 1, max: 40 }),
        (s, b, maxZoom, inset, extra) => {
          const low = cameraFor(s, b, { maxZoom, insetTop: inset });
          const high = cameraFor(s, b, { maxZoom, insetTop: inset + extra });
          return high.center.lat >= low.center.lat - 1e-9;
        },
      ),
    );
  });

  it("zoomt bij een groter gebied nooit verder in", () => {
    fc.assert(
      fc.property(
        size,
        bounds,
        options,
        fc.double({ min: 0, max: 5, noNaN: true }),
        fc.double({ min: 0, max: 5, noNaN: true }),
        (s, b, o, grow, shift) => {
          const larger = { north: b.north + grow, south: b.south - shift, east: b.east + shift, west: b.west - grow };
          return cameraFor(s, larger, o).zoom <= cameraFor(s, b, o).zoom + EPS;
        },
      ),
    );
  });
});
