import { readFileSync, writeFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { buildParserFile } from "@lezer/generator";
import lexicon from "./lexicon.json" with { type: "json" };
import highlights from "./highlights.json" with { type: "json" };

function emit(path, content) {
  const file = new URL(path, import.meta.url);
  if (process.argv.includes("--check")) {
    if (readFileSync(file, "utf8") !== content) throw new Error(`Generated file is stale: ${path}`);
  } else {
    writeFileSync(file, content);
  }
}

const source = readFileSync(new URL("./spore.grammar", import.meta.url), "utf8").replace(
  "{{keywords}}",
  Object.entries(lexicon)
    .map(
      ([name, words]) =>
        `${name} { ${words.map((word) => `kw<${JSON.stringify(word)}>`).join(" | ")} }`,
    )
    .join("\n"),
);
const generated = buildParserFile(source, { moduleStyle: "cjs" });
const output = {};
// Capture the generator's data argument at build time. Clients never evaluate source.
runInNewContext(generated.parser, {
  exports: output,
  require(name) {
    if (name !== "@lezer/lr") throw new Error(`Non-data parser dependency: ${name}`);
    return {
      LRParser: { deserialize: (tables) => tables },
      LocalTokenGroup: function (data, prec, elseToken) {
        return { data, prec, ...(elseToken === undefined ? {} : { elseToken }) };
      },
    };
  },
});
const literals = [...source.matchAll(/"(?:\\.|[^"\\])*"/gu)].map(([value]) => JSON.parse(value));
output.parser.specialized = output.parser.specialized.map(({ term, get }) => ({
  term,
  table: Object.fromEntries(
    literals.map((value) => [value, get(value)]).filter(([, token]) => token >= 0),
  ),
}));
const syntax = {
  format: "lezer/1",
  parser: output.parser,
  highlights,
  folding: [
    "Block",
    "Parens",
    "Brackets",
    "TypeGenericParameters",
    "GenericParameters",
    "Boundary",
    "LevelArguments",
    "LevelParameters",
  ],
};
const serialized =
  JSON.stringify(
    syntax,
    (_key, value) => {
      if (typeof value === "function") throw new Error("Lezer tables must contain only data");
      return value;
    },
    2,
  ) + "\n";
emit("./spore.syntax.json", serialized);
