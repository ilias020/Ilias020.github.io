import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync } from "node:fs";

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

const flatten = (node, prefix = "") =>
  Object.entries(node).flatMap(([key, value]) => {
    const path = prefix ? `${prefix}.${key}` : key;
    return value !== null && typeof value === "object" ? flatten(value, path) : [[path, value]];
  });

const languages = ["nl", "en"];
const dictionaries = Object.fromEntries(
  languages.map((lang) => [lang, new Map(flatten(JSON.parse(read(`i18n/${lang}.json`))))]),
);

const errors = [];
const [base, ...others] = languages;

for (const lang of others) {
  for (const key of dictionaries[base].keys()) {
    if (!dictionaries[lang].has(key)) errors.push(`${lang}.json mist "${key}"`);
  }
  for (const key of dictionaries[lang].keys()) {
    if (!dictionaries[base].has(key)) errors.push(`${base}.json mist "${key}"`);
  }
}

const html = read("index.html");
const used = new Set();
for (const [, key] of html.matchAll(/data-i18n(?:-html)?="([^"]+)"/g)) used.add(key);
for (const [, pairs] of html.matchAll(/data-i18n-attr="([^"]+)"/g)) {
  for (const pair of pairs.split(";")) used.add(pair.split(":")[1].trim());
}

for (const key of used) {
  for (const lang of languages) {
    if (typeof dictionaries[lang].get(key) !== "string") errors.push(`index.html gebruikt "${key}", maar ${lang}.json heeft die tekst niet`);
  }
}

for (const [, key, text] of html.matchAll(/data-i18n="([^"]+)"[^>]*>([^<]*)</g)) {
  const expected = dictionaries.nl.get(key);
  if (typeof expected === "string" && text.trim() !== expected) {
    errors.push(`index.html wijkt af van nl.json bij "${key}"`);
  }
}

for (const lang of languages) {
  for (const [key, value] of dictionaries[lang]) {
    if (typeof value === "string" && value.startsWith("assets/") && !existsSync(new URL(`../${value}`, import.meta.url))) {
      errors.push(`${lang}.json "${key}" verwijst naar ${value}, maar dat bestand bestaat niet`);
    }
  }
}

// De browser rekent de hash met Unix-regeleinden, ook als het bestand Windows-regeleinden gebruikt.
const inlineScripts = [...html.matchAll(/<script(?![^>]*\ssrc=)[^>]*>([\s\S]*?)<\/script>/g)].map(([, code]) => code.replaceAll("\r\n", "\n"));
const scriptHashes = inlineScripts.map((code) => `'sha256-${createHash("sha256").update(code).digest("base64")}'`);
const csp = html.match(/http-equiv="Content-Security-Policy" content="([^"]+)"/)?.[1];
if (!csp) {
  errors.push("index.html heeft geen Content-Security-Policy");
} else {
  const allowedHashes = csp.match(/'sha256-[^']+'/g) ?? [];
  for (const hash of scriptHashes) {
    if (!allowedHashes.includes(hash)) errors.push(`index.html: de Content-Security-Policy mist ${hash} voor een inline script`);
  }
  for (const hash of allowedHashes) {
    if (!scriptHashes.includes(hash)) errors.push(`index.html: ${hash} in de Content-Security-Policy hoort bij geen enkel inline script`);
  }
}

const DASH = new RegExp("[\\u2013\\u2014]");
for (const lang of languages) {
  for (const [key, value] of dictionaries[lang]) {
    if (typeof value === "string" && DASH.test(value)) errors.push(`${lang}.json "${key}" bevat een lang gedachtestreepje`);
  }
}
const siteFiles = ["index.html", "404.html", ...["css", "js"].flatMap((dir) => readdirSync(new URL(`../${dir}`, import.meta.url)).map((file) => `${dir}/${file}`))];
for (const file of siteFiles) {
  read(file).split("\n").forEach((line, index) => {
    if (DASH.test(line)) errors.push(`${file}:${index + 1} bevat een lang gedachtestreepje`);
  });
}

const checkDutch = (key, value) => {
  if (/\p{L}- (en|of|tot)\s/u.test(value)) errors.push(`nl.json "${key}" bevat een afgebroken opsomming`);
};
for (const [key, value] of dictionaries.nl) if (typeof value === "string") checkDutch(key, value);

if (errors.length) {
  console.error(errors.join("\n"));
  process.exit(1);
}
console.log(`i18n in orde: ${dictionaries[base].size} sleutels per taal, ${used.size} gebruikt in index.html`);
