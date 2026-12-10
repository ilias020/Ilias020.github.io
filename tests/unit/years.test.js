import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { formatYears, latestYear } from "../../js/format.js";
import { places as realPlaces } from "../../js/travel-data.js";

const years = fc.uniqueArray(fc.integer({ min: 1990, max: 2100 }), { minLength: 1, maxLength: 8 });
const lang = fc.constantFrom("nl", "en");
const conjunction = { nl: " en ", en: " and " };

describe("lijst met jaartallen (formatYears)", () => {
  it("geeft de voorbeelden op de site", () => {
    expect(formatYears([2023, 2024, 2025], "nl")).toBe("2023, 2024 en 2025");
    expect(formatYears([2023, 2024, 2025], "en")).toBe("2023, 2024 and 2025");
    expect(formatYears([2026], "nl")).toBe("2026");
    expect(formatYears([2023, 2024], "en")).toBe("2023 and 2024");
  });

  it("noemt elk jaar precies één keer, in de volgorde van de invoer", () => {
    fc.assert(
      fc.property(years, lang, (list, l) => {
        const found = formatYears(list, l).match(/\d{4}/g);
        expect(found).toEqual(list.map(String));
      }),
    );
  });

  it("zet het voegwoord alleen vóór het laatste jaar en komma's tussen de rest", () => {
    fc.assert(
      fc.property(years, lang, (list, l) => {
        const text = formatYears(list, l);
        if (list.length === 1) return text === String(list[0]);
        const head = list.slice(0, -1).join(", ");
        // Geen komma vóór het voegwoord, ook niet in het Engels.
        return text === `${head}${conjunction[l]}${list.at(-1)}`;
      }),
    );
  });
});

describe("jaar van de laatste reis (latestYear)", () => {
  it("neemt het hoogste jaar en slaat thuis en de komende reis over", () => {
    const places = [{ kind: "home", years: [2030] }, { kind: "soon", years: [2029] }, { years: [2023, 2024, 2025] }, { years: [2026] }, {}];
    expect(latestYear(places)).toBe(2026);
  });

  it("geeft null zonder gemaakte reizen", () => {
    expect(latestYear([])).toBeNull();
    expect(latestYear([{ kind: "home", years: [2026] }, { kind: "soon" }, { years: [] }])).toBeNull();
  });

  it("is altijd een jaar van een gemaakte reis, en geen enkele reis is later", () => {
    const place = fc.record({ kind: fc.constantFrom(undefined, "home", "soon"), years: fc.option(years, { nil: undefined }) });
    fc.assert(
      fc.property(fc.array(place, { maxLength: 10 }), (list) => {
        const trips = list.filter((p) => p.kind === undefined).flatMap((p) => p.years ?? []);
        const result = latestYear(list);
        if (trips.length === 0) return result === null;
        return trips.includes(result) && trips.every((year) => year <= result);
      }),
    );
  });

  it("vindt in de echte reisdata een jaar", () => {
    expect(latestYear(realPlaces)).toEqual(expect.any(Number));
  });
});
