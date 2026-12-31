import grammar from "./syntaxes/spore.tmLanguage.json" with { type: "json" };

export const spore = {
  ...grammar,
  name: "spore",
  displayName: "Spore",
  aliases: ["sp"],
};

export default spore;
