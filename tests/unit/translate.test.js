import { readFileSync } from "node:fs";
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { format, translate } from "../../js/format.js";

const name = fc.stringMatching(/^\w{1,12}$/);
const plain = fc.string({ maxLength: 40 }).filter((text) => !/[{}]/.test(text));
const value = fc.oneof(fc.string({ maxLength: 20 }), fc.integer());

describe("placeholders invullen (format)", () => {
  it("laat een tekst zonder placeholders ongemoeid", () => {
    fc.assert(fc.property(plain, fc.dictionary(name, value), (text, params) => format(text, params) === text));
  });

  it("vult elke bekende placeholder in, ook als hij vaker voorkomt", () => {
    fc.assert(
      fc.property(fc.uniqueArray(name, { minLength: 1, maxLength: 5 }), plain, (names, filler) => {
        const params = Object.fromEntries(names.map((n, i) => [n, `w${i}`]));
        const template = names.map((n) => `${filler}{${n}}`).join("") + `{${names[0]}}`;
        const expected = names.map((n, i) => `${filler}w${i}`).join("") + "w0";
        return format(template, params) === expected;
      }),
    );
  });

  it("laat onbekende placeholders staan", () => {
    fc.assert(
      fc.property(name, name, value, (known, unknown, v) => {
        fc.pre(known !== unknown);
        return format(`{${known}} {${unknown}}`, { [known]: v }) === `${v} {${unknown}}`;
      }),
    );
  });

  it("vult een ingevulde waarde niet nog een keer in", () => {
    fc.assert(
      fc.property(name, name, (a, b) => {
        fc.pre(a !== b);
        return format(`{${a}}`, { [a]: `{${b}}`, [b]: "fout" }) === `{${b}}`;
      }),
    );
  });

  it("negeert eigenschappen van Object.prototype", () => {
    expect(format("{toString} {constructor}")).toBe("{toString} {constructor}");
  });
});

describe("vertaalfunctie (translate, de basis van t())", () => {
  const segment = fc.stringMatching(/^[a-z]{1,8}$/);

  it("vindt elke tekst in een geneste vertaling terug via zijn sleutel", () => {
    fc.assert(
      fc.property(
        fc.uniqueArray(fc.array(segment, { minLength: 1, maxLength: 4 }), { selector: (p) => p[0], minLength: 1, maxLength: 6 }),
        plain,
        (paths, text) => {
          const dict = {};
          for (const path of paths) {
            let node = dict;
            path.slice(0, -1).forEach((part) => (node = node[part] ??= {}));
            node[path.at(-1)] = `${text}:${path.join(".")}`;
          }
          return paths.every((path) => translate(dict, path.join(".")) === `${text}:${path.join(".")}`);
        },
      ),
    );
  });

  it("geeft null voor een ontbrekende sleutel of een groep zonder tekst", () => {
    fc.assert(
      fc.property(
        segment,
        segment,
        (a, b) => translate({ [a]: { x: "tekst" } }, `${a}.${b}x`) === null && translate({ [a]: { x: "tekst" } }, a) === null,
      ),
    );
  });

  it("vult placeholders in de echte vertalingen in", () => {
    for (const [lang, expected] of [
      ["nl", "Foto 2 van 5"],
      ["en", "Photo 2 of 5"],
    ]) {
      const dict = JSON.parse(readFileSync(new URL(`../../i18n/${lang}.json`, import.meta.url), "utf8"));
      expect(translate(dict, "travel.photo", { n: 2, total: 5 })).toBe(expected);
      expect(translate(dict, "footer.copyFailed", { email: "a@b.nl" })).toContain("a@b.nl");
    }
  });
});
