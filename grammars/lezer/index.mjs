import { LRParser, LocalTokenGroup } from "@lezer/lr";
import { Tag, styleTags, tagHighlighter, highlightTree } from "@lezer/highlight";
import syntax from "./spore.syntax.json" with { type: "json" };

export { syntax };
const roles = Object.fromEntries(
  [...new Set(Object.values(syntax.highlights))].map((name) => [name, Tag.define()]),
);
export const parser = LRParser.deserialize({
  ...syntax.parser,
  tokenizers: syntax.parser.tokenizers.map((tokenizer) =>
    typeof tokenizer === "number"
      ? tokenizer
      : new LocalTokenGroup(tokenizer.data, tokenizer.prec, tokenizer.elseToken),
  ),
  specialized: syntax.parser.specialized.map(({ term, table }) => ({
    term,
    get: (value) => (Object.hasOwn(table, value) ? table[value] : -1),
  })),
}).configure({
  props: [
    styleTags(
      Object.fromEntries(
        Object.entries(syntax.highlights).map(([selector, role]) => [selector, roles[role]]),
      ),
    ),
  ],
});
const highlighter = tagHighlighter(
  Object.entries(roles).map(([role, tag]) => ({ tag, class: role })),
);

export function highlight(source, tree = parser.parse(source), from = 0, to = source.length) {
  const tokens = [];
  highlightTree(
    tree,
    highlighter,
    (start, end, role) => tokens.push({ from: start, to: end, role }),
    from,
    to,
  );
  return tokens;
}
