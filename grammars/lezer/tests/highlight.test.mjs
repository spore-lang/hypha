import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { test } from "node:test";
import { highlight, parser } from "../index.mjs";

function tokens(source) {
  return highlight(source).map(({ from, to, role }) => [source.slice(from, to), role]);
}
const role = (source, word) => tokens(source).find(([text]) => text === word)?.[1];

await test("explicit holes are whole tokens while extended question operators remain operators", () => {
  const source = "fn choose(x: A) -> @{} { @{}(x, id[@{}](x), @{}) }";
  const actual = tokens(source);
  assert.deepEqual(
    actual.filter(([text]) => text === "@{}"),
    Array.from({ length: 4 }, () => ["@{}", "keyword"]),
  );
  assert.deepEqual(tokens("?? ?+"), [
    ["??", "operator"],
    ["?+", "operator"],
  ]);
  assert.deepEqual(tokens('"@{}" # @{}'), [
    ['"@{}"', "string"],
    ["# @{}", "comment"],
  ]);
  for (const invalidHole of ["?name", "?", "@{name}", "@{42}", "@{ }"])
    assert.ok(!tokens(invalidHole).some(([, tokenRole]) => tokenRole === "keyword"), invalidHole);
});

await test("declarations share roles through nested scopes", () => {
  const source =
    "module M { type T { cases { case C; } field value: Int; method get() { self.value } } fn make() { T {} } static seed = 1; pub axiom static witness: P; }";
  for (const [word, expected] of [
    ["M", "namespace"],
    ["T", "type"],
    ["C", "type"],
    ["value", "property"],
    ["get", "function"],
    ["make", "function"],
    ["seed", "variable"],
    ["witness", "variable"],
    ["axiom", "keyword"],
  ]) {
    assert.equal(role(source, word), expected, word);
  }
});

await test("interpretation headers use keywords without introducing a declaration name", () => {
  const source = readFileSync(
    new URL("../../textmate/tests/fixtures/interpretations.sp", import.meta.url),
    "utf8",
  );
  const positions = [];
  const declarations = [];
  parser.parse(source).iterate({
    enter(node) {
      assert.equal(node.type.isError, false, String(node.from));
      const spelling = source.slice(node.from, node.to);
      if (node.name === "InterpretationKind") positions.push(spelling);
      if (node.name === "TypeName" || node.name === "FunctionName") declarations.push(spelling);
    },
  });
  assert.deepEqual(positions, ["type", "fn", "type", "fn"]);
  assert.deepEqual(declarations, [
    "Monoid",
    "Nat",
    "Choice",
    "Increment",
    "combine",
    "Element",
    "combine_elements",
  ]);
  const roles = (name) =>
    tokens(source)
      .filter(([word]) => word === name)
      .map(([, value]) => value);
  assert.deepEqual(roles("as"), Array(4).fill("keyword"));
  assert.deepEqual(roles("Type"), ["variable", "variable"]);
  assert.deepEqual(roles("additive"), ["variable", "property"]);
  assert.deepEqual(roles("example"), ["property"]);
  assert.deepEqual(roles("n"), ["parameter", "variable"]);
  assert.deepEqual(roles("m"), [
    "parameter",
    ...Array(4).fill("variable"),
    "genericParameter",
    "variable",
    "genericParameter",
    ...Array(4).fill("variable"),
  ]);
  for (const partial of ["as", "as type", "as fn:", "as fn ="]) {
    assert.equal(role(`type T { ${partial}; fn after() { 0 } }`, "after"), "function");
  }
});

await test("imports and builtin function declarations retain their roles", () => {
  const builtin = "pub primitive fn transport[A](x: A) -> A;";
  assert.equal(role("import builtin.refl;", "import"), "keyword");
  assert.equal(role("fn import_value() { 0 }", "import_value"), "function");
  assert.equal(role(builtin, "primitive"), "keyword");
  assert.equal(role(builtin, "transport"), "function");
  assert.equal(role("fn Unit.ind(x: Unit) -> Unit;", "Unit"), "type");
});

await test("where introduces references in type and case headers", () => {
  const source = `type F[T]: Type@<1>
    where T: Type, F[T]: Type@<1>, F[T] <: Base[T],
    { cases { case K where K: Type, K <: Other; } }`;
  const roles = (name) =>
    tokens(source)
      .filter(([word]) => word === name)
      .map(([, value]) => value);
  assert.deepEqual(roles("where"), ["keyword", "keyword"]);
  assert.deepEqual(roles("F"), ["type", "variable", "variable"]);
  assert.deepEqual(roles("K"), ["type", "variable", "variable"]);
  assert.deepEqual(roles("T"), [
    "genericParameter",
    "variable",
    "variable",
    "variable",
    "variable",
  ]);
  assert.equal(role("fn where_is() { 0 }", "where_is"), "function");
  assert.equal(role("static x = impl;", "impl"), "variable");
});

await test("level binders are distinct from generic parameters and reference levels", () => {
  for (const gap of [" ", "\n", " # explanation\r\n", "\u2028", "\u2029"]) {
    const source = `fn@<u>${gap}identity[A: Type@<u>](x: A) -> A { identity${gap}@<u>[A](x) }`;
    assert.equal(role(source, "identity"), "function");
    assert.equal(role(source, "u"), "universeParameter");
    assert.equal(role(source, "A"), "genericParameter");
    assert.equal(role(source, "x"), "parameter");
    assert.deepEqual(
      tokens(source)
        .filter(([word]) => word === "u")
        .map(([, value]) => value),
      ["universeParameter", "variable", "variable"],
    );
  }
  const field =
    "type R { field@<u> apply[A: Type@<u>]: A -> A; } static r = R { @<u> apply[A]: x => x };";
  assert.equal(role(field, "apply"), "property");
  assert.equal(
    tokens(field).filter(([word, value]) => word === "u" && value === "universeParameter").length,
    2,
  );
});

await test("keywords do not split identifiers or object prototype names", () => {
  const words = [
    "Type",
    "Path",
    "Prop",
    "Eq",
    "fielding",
    "cases_work",
    "static_value",
    "primitive_value",
    "axiomatic",
    "typeOf",
    "constructor",
    "toString",
    "__proto__",
    "恒等",
    "𐐀name",
  ];
  for (const word of words) assert.deepEqual(tokens(word), [[word, "variable"]]);
});

await test("numbers, custom operators and level-closing delimiters retain their ranges", () => {
  const source =
    "static x = 0x1f + 1.2e-3 + a :: b := c ->> d; static y = F@<u>>x; static z = F@<u>==x;";
  const actual = tokens(source);
  for (const operator of ["+", "::", ":=", "->>", "=="])
    assert.ok(
      actual.some(([text, value]) => text === operator && value === "operator"),
      operator,
    );
  for (const number of ["0x1f", "1.2e-3"])
    assert.ok(
      actual.some(([text, value]) => text === number && value === "number"),
      number,
    );
  assert.deepEqual(
    actual.filter(([text]) => text === ">"),
    [
      [">", "punctuation"],
      [">", "operator"],
      [">", "punctuation"],
    ],
  );
});

await test("default match declarations, conditions and arms keep distinct operator and name roles", () => {
  const source = readFileSync(
    new URL("../../textmate/tests/fixtures/default-match.sp", import.meta.url),
    "utf8",
  );
  const actual = tokens(source);
  for (const [word, expected] of [
    ["match", "keyword"],
    ["if", "keyword"],
    ["else", "keyword"],
    ["=", "operator"],
    [">", "operator"],
    ["=>", "operator"],
    ["_", "variable"],
  ]) {
    const occurrences = actual.filter(([text]) => text === word);
    assert.ok(occurrences.length, word);
    assert.ok(
      occurrences.every(([, value]) => value === expected),
      word,
    );
  }
  for (const name of ["score", "code"])
    assert.deepEqual(actual.filter(([word]) => word === name).slice(0, 2), [
      [name, "property"],
      [name, "property"],
    ]);
  assert.deepEqual(
    actual.filter(([word]) => word === "Enabled"),
    [
      ["Enabled", "type"],
      ["Enabled", "property"],
    ],
  );
  assert.equal(role("fn f() { value => value }", "value"), "parameter");
});

await test("strings remain opaque across comments, escaped quotes, newlines and unfinished input", () => {
  for (const source of [
    'r"# fn@<u> fake\nsecond line"',
    '"escaped \\" quote"',
    '"unfinished\n# still a string',
    '"trailing escape\\',
  ]) {
    const actual = tokens(source);
    assert.equal(actual.map(([text]) => text).join(""), source);
    assert.ok(actual.every(([, value]) => value === "string"));
  }
  assert.deepEqual(tokens("# fn fake() {}"), [["# fn fake() {}", "comment"]]);
});

await test("parameter-owned telescopes and lambdas preserve binding roles", () => {
  const source = "fn apply(f[X]: X -> X) { x => f(x) }";
  assert.equal(role(source, "f"), "parameter");
  assert.equal(role(source, "X"), "genericParameter");
  assert.equal(role(source, "x"), "parameter");
});

await test("string prefixes cannot capture hard keywords", () => {
  for (const prefix of ["sql", "中文", "ifx", "if中文", "module字"]) {
    assert.deepEqual(tokens(`${prefix}"text"`), [
      [prefix, "string"],
      ['"text"', "string"],
    ]);
  }
  assert.deepEqual(tokens('if"condition"'), [
    ["if", "keyword"],
    ['"condition"', "string"],
  ]);
  assert.equal(role('prefix # comment\n"text"', "# comment"), "comment");
});

await test("incomplete declarations recover without losing following names", () => {
  for (const source of [
    "field\nfn next() { 1 }",
    "type\nfn next() { 1 }",
    "fn broken(\nfn next() { 1 }",
    "fn@<u>\nfn next() { 1 }",
  ]) {
    assert.equal(role(source, "next"), "function", source);
  }
});

await test("legacy highlight fixtures still produce ordered non-overlapping source ranges", () => {
  const directory = new URL("../../textmate/tests/fixtures/", import.meta.url);
  for (const file of readdirSync(directory).filter((name) => name.endsWith(".sp"))) {
    const source = readFileSync(new URL(file, directory), "utf8");
    let end = 0;
    const result = highlight(source);
    assert.ok(result.length, file);
    for (const token of result) {
      assert.ok(token.from >= end && token.to > token.from && token.to <= source.length, file);
      end = token.to;
    }
  }
});

await test("erased stays contextual in fields and parameters", () => {
  const source =
    "type C { pub erased field controls: S.Point; field erased: Int; } " +
    "fn f[erased A: Type](erased x: A) -> Int { 0 } static erased = 1;";
  assert.deepEqual(
    tokens(source).filter(([word]) => word === "erased"),
    [
      ["erased", "keyword"],
      ["erased", "property"],
      ["erased", "keyword"],
      ["erased", "keyword"],
      ["erased", "variable"],
    ],
  );
});

await test("record rules keep super and from contextual", () => {
  const source =
    "type Count { pub field n: Int; as super: Int = n; from # input\n n; } static from = 1; static super = from;";
  parser.parse(source).iterate({
    enter(node) {
      assert.equal(node.type.isError, false);
    },
  });
  assert.deepEqual(
    tokens(source).filter(([word]) => ["super", "from", "n"].includes(word)),
    [
      ["n", "property"],
      ["super", "keyword"],
      ["n", "variable"],
      ["from", "keyword"],
      ["n", "property"],
      ["from", "variable"],
      ["super", "variable"],
      ["from", "variable"],
    ],
  );
});
