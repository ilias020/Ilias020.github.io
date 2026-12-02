export default {
  extends: ["@commitlint/config-conventional"],
  rules: {
    // Een bericht mag met een hoofdletter beginnen, bijvoorbeeld bij namen als Dependabot.
    "subject-case": [0],
  },
  // Dependabot schrijft lange regels in zijn berichten, en die kunnen we niet aanpassen.
  ignores: [(message) => message.includes("Signed-off-by: dependabot[bot]")],
};
