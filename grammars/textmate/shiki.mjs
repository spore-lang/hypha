import grammar from "./syntaxes/spore.tmLanguage.json" with { type: "json" };

export const spore = {
  id: "spore",
  scopeName: "source.spore",
  aliases: ["spore"],
  extensions: [".sp"],
  grammar,
};

export default spore;
