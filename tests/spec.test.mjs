import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { test } from "node:test";
import { highlight, parser } from "../grammars/lezer/index.mjs";
import {
  assertTokenizes,
  loadGrammar,
  snapshotTokens,
} from "../grammars/textmate/tests/tokenize.mjs";

const spec = resolve(
  process.env.SPORE_SPEC_DIR || join(import.meta.dirname, "../../spore-spec"),
  "spec",
);
const grammar = await loadGrammar();

for (const group of ["syntax/accept", "static/accept", "dynamic/ok"]) {
  await test(`both grammars handle ${group} without recovery or timeout`, () => {
    const directory = join(spec, "conformance/cases", group);
    const files = readdirSync(directory).filter((name) => name.endsWith(".sp"));
    assert.ok(
      files.length >= (group === "syntax/accept" ? 100 : 1),
      `Incomplete Spore Spec corpus in ${directory}`,
    );
    for (const file of files) {
      const source = readFileSync(join(directory, file), "utf8");
      parser.parse(source).iterate({
        enter(node) {
          assert.equal(node.type.isError, false, `${file}:${node.from}`);
        },
      });
      assertTokenizes(source, grammar, file);
    }
  });
}

await test("both grammars identify primitives and functions in the builtin contract", () => {
  const source = readFileSync(join(spec, "contracts/builtin.sp"), "utf8");
  const lezer = highlight(source).map(({ from, to, role }) => [source.slice(from, to), role]);
  const textmate = snapshotTokens(source, grammar);
  for (const [word, role, scope] of [
    ["primitive", "keyword", "storage.modifier.primitive.spore"],
    ["funext", "function", "entity.name.function.spore"],
  ]) {
    assert.equal(lezer.find(([text]) => text === word)?.[1], role, word);
    assert.equal(textmate.find(([text]) => text === word)?.[1], scope, word);
  }
});

await test("default and control-flow matches retain their roles in the same file", () => {
  const source = readFileSync(
    join(spec, "conformance/cases/dynamic/ok/default-match-explicit.sp"),
    "utf8",
  );
  const matches = snapshotTokens(source, grammar).filter(([word]) => word === "match");
  assert.deepEqual(matches, [
    ["match", "keyword.declaration.spore"],
    ["match", "keyword.control.spore"],
  ]);
  const lezer = highlight(source).filter(({ from, to }) => source.slice(from, to) === "match");
  assert.equal(lezer.length, matches.length);
  assert.ok(lezer.every(({ role }) => role === "keyword"));
});

// Editors still highlight incomplete and rejected input. Only the Spec parser
// decides whether a bracket group in front of an arrow is a legal binder.
function assertRoles(source, expected) {
  const lezer = highlight(source).map(({ from, to, role }) => [source.slice(from, to), role]);
  const textmate = snapshotTokens(source, grammar);
  for (const [word, role, scope, count = 1] of expected) {
    for (const [tokens, kind] of [
      [lezer, role],
      [textmate, scope],
    ]) {
      const matches = tokens.filter(([text]) => text === word);
      assert.equal(matches.length, count, word);
      assert.ok(
        matches.every(([, found]) => found === kind),
        word,
      );
    }
  }
}

await test("bracket domains and malformed binders leave the following declaration intact", () => {
  const source = `static implicit = [A] -[IO]-> R;
static indexed = F[1] -> R;
static empty = [] ~= xs -> R;
static draft = [甲, 1] -> R;
fn after(x: Int) -> Int { x }`;
  assertRoles(source, [
    ["[", "punctuation", "punctuation.section.brackets.begin.spore", 5],
    ["]", "punctuation", "punctuation.section.brackets.end.spore", 5],
    ["->", "operator", "keyword.operator.spore", 5],
    ["~=", "operator", "keyword.operator.spore"],
    ["1", "number", "constant.numeric.spore", 2],
    ["after", "function", "entity.name.function.spore"],
  ]);
});

await test("integer witnesses and byte projections retain ordinary member roles", () => {
  const source = `fn inc(x: os.Byte, h: when (x.value < 255)) -> os.Byte {
    let lo = Int.succ_nonneg(x.value, _);
    let hi = Int.succ_lt_succ(x.value, 255, h);
    x.value + 1
}`;
  assertRoles(source, [
    ["inc", "function", "entity.name.function.spore"],
    ["when", "keyword", "keyword.control.spore"],
    ["Byte", "property", "variable.other.property.spore", 2],
    ["value", "property", "variable.other.property.spore", 4],
    ["succ_nonneg", "property", "variable.other.property.spore"],
    ["succ_lt_succ", "property", "variable.other.property.spore"],
    ["255", "number", "constant.numeric.spore", 2],
  ]);
});
