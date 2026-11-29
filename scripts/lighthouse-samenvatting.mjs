import { appendFileSync, readFileSync } from "node:fs";

const dir = process.argv[2] ?? "lighthouse-rapport";
const manifest = JSON.parse(readFileSync(`${dir}/manifest.json`, "utf8"));

const categories = [
  ["performance", "Performance"],
  ["accessibility", "Toegankelijkheid"],
  ["best-practices", "Best practices"],
  ["seo", "SEO"],
];
const minimum = 90;

const rows = [];
const warnings = [];
for (const run of manifest.filter((entry) => entry.isRepresentativeRun)) {
  const path = new URL(run.url).pathname;
  const scores = categories.map(([key, label]) => {
    const score = Math.round(run.summary[key] * 100);
    if (score < minimum) warnings.push(`${path}: ${label} ${score}`);
    return score;
  });
  rows.push(`| ${path} | ${scores.map((score) => (score < minimum ? `**${score}**` : score)).join(" | ")} |`);
}

const table = [
  `| Pagina | ${categories.map(([, label]) => label).join(" | ")} |`,
  `| --- | ${categories.map(() => "---:").join(" | ")} |`,
  ...rows,
].join("\n");

console.log(table);
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `## Lighthouse\n\n${table}\n`);
for (const warning of warnings) console.log(`::warning title=Lighthouse onder ${minimum}::${warning}`);
