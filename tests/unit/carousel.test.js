import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { wrapIndex } from "../../js/format.js";

const length = fc.integer({ min: 1, max: 50 });
const position = fc.integer({ min: -10_000, max: 10_000 });

describe("bladeren in de carrousel (wrapIndex)", () => {
  it("geeft altijd een bestaande foto", () => {
    fc.assert(
      fc.property(position, length, (p, n) => {
        const index = wrapIndex(p, n);
        return Number.isInteger(index) && index >= 0 && index < n;
      }),
    );
  });

  it("laat een positie binnen de rij ongemoeid", () => {
    fc.assert(
      fc.property(
        length.chain((n) => fc.tuple(fc.constant(n), fc.nat({ max: n - 1 }))),
        ([n, p]) => wrapIndex(p, n) === p,
      ),
    );
  });

  it("gaat na de laatste foto naar de eerste en vóór de eerste naar de laatste", () => {
    fc.assert(
      fc.property(length, (n) => {
        expect(wrapIndex(n - 1 + 1, n)).toBe(0);
        expect(wrapIndex(0 - 1, n)).toBe(n - 1);
      }),
    );
  });

  it("komt na k stappen vooruit en k stappen terug weer bij de start", () => {
    fc.assert(
      fc.property(length, fc.nat(), fc.nat({ max: 500 }), (n, start, k) => {
        let index = wrapIndex(start, n);
        const begin = index;
        for (let i = 0; i < k; i++) index = wrapIndex(index + 1, n);
        for (let i = 0; i < k; i++) index = wrapIndex(index - 1, n);
        return index === begin;
      }),
    );
  });

  it("komt na een volledige ronde op dezelfde foto uit", () => {
    fc.assert(
      fc.property(position, length, fc.integer({ min: -20, max: 20 }), (p, n, rounds) => wrapIndex(p + rounds * n, n) === wrapIndex(p, n)),
    );
  });

  it("geeft voor één stap hetzelfde als de oude formule", () => {
    fc.assert(
      fc.property(
        length.chain((n) => fc.tuple(fc.constant(n), fc.nat({ max: n - 1 }), fc.constantFrom(-1, 1))),
        ([n, index, step]) => {
          const position = index + step;
          return wrapIndex(position, n) === (position + n) % n;
        },
      ),
    );
  });
});
