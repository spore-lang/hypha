import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { test } from "node:test";
import { spore } from "../shiki.mjs";
import { assertTokenizes, loadGrammar, snapshotTokens } from "./tokenize.mjs";

const grammar = await loadGrammar();
const tokens = (source) => snapshotTokens(source, grammar);
const roles = (source, word) =>
  tokens(source)
    .filter(([text]) => text === word)
    .map(([, scope]) => scope);
const firstRole = (source, word) => roles(source, word)[0];

await test("the Shiki entry exposes the same standalone grammar as VS Code", () => {
  const expectedGrammar = JSON.parse(
    readFileSync(new URL("../syntaxes/spore.tmLanguage.json", import.meta.url)),
  );
  assert.equal(spore.name, "spore");
  assert.equal(spore.scopeName, "source.spore");
  assert.ok(spore.aliases.includes("sp"));
  assert.deepEqual(spore.patterns, expectedGrammar.patterns);
  assert.deepEqual(spore.repository, expectedGrammar.repository);
});

await test("declarations and members retain their roles in nested scopes", () => {
  const source =
    "module M { type T { cases { case C; } field value: Int; method get() { self.value } } fn make() { T { value: 1 } } static seed = 1; pub axiom static witness: P; }";
  for (const [word, scope] of [
    ["M", "entity.name.namespace"],
    ["T", "entity.name.type"],
    ["C", "entity.name.type"],
    ["value", "variable.other.property"],
    ["get", "entity.name.function"],
    ["make", "entity.name.function"],
    ["seed", "variable.other"],
    ["witness", "variable.other"],
    ["axiom", "storage.modifier.axiom"],
  ])
    assert.equal(firstRole(source, word), `${scope}.spore`, word);
  assert.deepEqual(roles(source, "value"), Array(3).fill("variable.other.property.spore"));
});

await test("erased modifies fields and binders without reserving the name", () => {
  const modifier = "storage.modifier.erased.spore";
  const source = `type C {
    pub erased field controls: (eps: S.Radius, x: S.Point) ->
      S.near(delta(eps), x, a);
    field erased: Int;
  }
  fn use[erased A: Type](erased proof: A, erased: Int) -> Int { erased }`;
  assert.deepEqual(roles(source, "erased"), [
    modifier,
    "variable.other.property.spore",
    modifier,
    modifier,
    "variable.parameter.spore",
    "variable.other.spore",
  ]);
  assert.equal(firstRole(source, "controls"), "variable.other.property.spore");
  assert.equal(firstRole(source, "near"), "variable.other.property.spore");
  assert.equal(firstRole(source, "A"), "variable.parameter.generic.spore");
  assert.equal(firstRole(source, "proof"), "variable.parameter.spore");
  assert.equal(firstRole("(erased p) => 0", "erased"), modifier);
  assert.equal(firstRole("(erased _: P) -> Q", "erased"), modifier);
  assert.equal(firstRole("c.erased", "erased"), "variable.other.property.spore");
  assert.equal(firstRole("static erased = 1;", "erased"), "variable.other.spore");
});

await test("as type and as fn keep their annotations and projections in expression scope", () => {
  const source = readFileSync(new URL("./fixtures/interpretations.sp", import.meta.url), "utf8");
  for (const [word, count] of [
    ["as", 4],
    ["type", 6],
    ["fn", 4],
    ["property", 1],
  ]) {
    assert.deepEqual(roles(source, word), Array(count).fill("keyword.declaration.spore"), word);
  }
  assert.deepEqual(roles(source, "Type"), Array(2).fill("variable.other.spore"));
  assert.deepEqual(roles(source, "self"), []);
  assert.ok(roles(source, "carrier").includes("variable.other.spore"));
  assert.ok(roles(source, "op").includes("variable.other.spore"));
  assert.deepEqual(roles(source, "n"), ["variable.parameter.spore", "variable.other.spore"]);
  assert.deepEqual(roles(source, "additive"), [
    "variable.other.spore",
    "variable.other.property.spore",
  ]);
  assert.equal(firstRole(source, "combine"), "entity.name.function.spore");
  assert.equal(firstRole(source, "combine_elements"), "entity.name.function.spore");
  assert.deepEqual(roles(source, "m"), [
    "variable.parameter.spore",
    ...Array(4).fill("variable.other.spore"),
    "variable.parameter.generic.spore",
    "variable.other.spore",
    "variable.parameter.generic.spore",
    ...Array(4).fill("variable.other.spore"),
  ]);
  for (const partial of ["as", "as type", "as fn:", "as fn ="]) {
    assert.equal(
      firstRole(`type T { ${partial}; fn after() { 0 } }`, "after"),
      "entity.name.function.spore",
    );
  }
  assert.equal(firstRole("static aside = 1;", "aside"), "variable.other.spore");
  assert.ok(
    tokens("# as type = impl;").every(([, scope]) => scope === "comment.line.number-sign.spore"),
  );
});

await test("imports and builtin function declarations retain their roles", () => {
  const builtin = "pub primitive fn transport[A](x: A) -> A;";
  assert.equal(firstRole("import builtin.refl;", "import"), "keyword.declaration.spore");
  assert.equal(firstRole("fn import_value() { 0 }", "import_value"), "entity.name.function.spore");
  assert.equal(firstRole(builtin, "primitive"), "storage.modifier.primitive.spore");
  assert.equal(firstRole(builtin, "fn"), "keyword.declaration.spore");
  assert.equal(firstRole(builtin, "transport"), "entity.name.function.spore");
  assert.equal(firstRole("fn Unit.ind(x: Unit) -> Unit;", "Unit"), "entity.name.type.spore");
});

await test("default matches are declarations and armed matches are control flow", () => {
  const source = readFileSync(new URL("./fixtures/default-match.sp", import.meta.url), "utf8");
  assert.deepEqual(roles(source, "match"), [
    ...Array(2).fill("keyword.declaration.spore"),
    "keyword.control.spore",
  ]);
  assert.deepEqual(roles(source, "self"), ["variable.other.spore"]);
  assert.equal(firstRole(source, "if"), "keyword.control.spore");
  assert.equal(roles(source, "Enabled").at(-1), "variable.other.property.spore");
  for (const word of ["score", "code"])
    assert.ok(
      roles(source, word)[0] === "variable.other.property.spore" &&
        roles(source, word)[1] === "variable.other.property.spore",
      word,
    );
  for (const word of ["=", ">", "=>"])
    assert.equal(firstRole(source, word), "keyword.operator.spore", word);
});

await test("a nested expression cannot consume the next type match or leak its declaration scope", () => {
  const source = `type Wrapper[T] where T: Type {
    cases { case Item { field flag: Bool; } }
    static result: Int =
        if state { 1 } else { 0 };
    method value() -> Int { match self { _ => 1 } }
    match Wrapper[T].Item { flag: Bool.True {} };
    static first = match sample { Wrapper[T].Item { flag: let f } => f };
  }
  static outside = match value { _ => 0 };`;
  const decl = "keyword.declaration.spore";
  const control = "keyword.control.spore";
  assert.deepEqual(roles(source, "match"), [control, decl, control, control]);
  assert.equal(firstRole(source, "if"), control);
  assert.equal(firstRole(source, "outside"), "variable.other.spore");
});

await test("where introduces references in type and case headers", () => {
  const source = `type F[T]: Type@<1>
    where # constraints
      T: Type, F[T]: Type@<1>, F[T] <: Base[T],
    { cases { case K where K: Type, K <: Other; } }`;
  assert.deepEqual(roles(source, "where"), Array(2).fill("keyword.declaration.spore"));
  for (const name of ["F", "K"])
    assert.deepEqual(roles(source, name), [
      "entity.name.type.spore",
      "variable.other.spore",
      "variable.other.spore",
    ]);
  assert.deepEqual(roles(source, "T"), [
    "variable.parameter.generic.spore",
    ...Array(4).fill("variable.other.spore"),
  ]);
  assert.equal(firstRole("type where_is;", "where_is"), "entity.name.type.spore");
  assert.equal(firstRole("static x = impl;", "impl"), "variable.other.spore");
});

await test("declaration levels and generics are binders while application arguments are references", () => {
  for (const gap of [" ", "\n", " # comment\r\n", "\u2028", "\u2029"]) {
    const source = `fn@<u>${gap}恒等[A: Type@<u>](x: A) -> A { 恒等${gap}@<u>[A](x) }`;
    assert.deepEqual(roles(source, "恒等"), ["entity.name.function.spore", "variable.other.spore"]);
    assert.deepEqual(
      roles(source, "@<"),
      Array(3).fill("punctuation.definition.universe.begin.spore"),
    );
    assert.deepEqual(
      roles(source, ">"),
      Array(3).fill("punctuation.definition.universe.end.spore"),
    );
    assert.deepEqual(roles(source, "u"), [
      "variable.parameter.universe.spore",
      "variable.other.universe.spore",
      "variable.other.universe.spore",
    ]);
    assert.equal(firstRole(source, "A"), "variable.parameter.generic.spore");
    assert.equal(firstRole(source, "x"), "variable.parameter.spore");
  }
  const relation = "@<u>[A: Type@<u>] Box[A].view: Value[A];";
  assert.equal(firstRole(relation, "u"), "variable.parameter.universe.spore");
  assert.deepEqual(roles(relation, "A"), [
    "variable.parameter.generic.spore",
    "variable.other.spore",
    "variable.other.spore",
  ]);
});

await test("polymorphic parameters, field initializers and lambdas preserve their binders", () => {
  const source =
    "type R { field@<u> apply[A: Type@<u>]: A -> A; } static r = R { @<u> apply[A]: x => x }; fn run(f[X]: X -> X) { f(r.apply) }";
  assert.equal(
    roles(source, "u").filter((scope) => scope === "variable.parameter.universe.spore").length,
    2,
  );
  assert.deepEqual(roles(source, "apply"), Array(3).fill("variable.other.property.spore"));
  assert.equal(firstRole(source, "X"), "variable.parameter.generic.spore");
  assert.equal(firstRole(source, "f"), "variable.parameter.spore");
  assert.equal(firstRole(source, "x"), "variable.parameter.spore");
  assert.equal(firstRole("(value: A) -> A", "value"), "variable.parameter.spore");
  assert.equal(firstRole("(f[A])", "f"), "variable.other.spore");
});

await test("dimensions, boundaries and level operators use separate delimiters", () => {
  const source =
    "static p = @i => value@i; static q = @(i, j) => p@(j, i); static r: A@[i = 0 & j = 1 => a | i = 1 => b] = p; static t: Type@<(u + 1) \\/ v> = T;";
  assert.ok(
    tokens(source).some(
      ([text, scope]) => text === "@[" && scope === "punctuation.section.boundary.begin.spore",
    ),
  );
  assert.equal(firstRole(source, "i"), "variable.parameter.dimension.spore");
  assert.deepEqual(roles("F@<(u + 1) \\/ v>(u)", "u"), [
    "variable.other.universe.spore",
    "variable.other.spore",
  ]);
  for (const operator of ["=>", "&", "|", "+", "\\/"])
    assert.ok(
      tokens(source).some(
        ([text, scope]) => text === operator && scope === "keyword.operator.spore",
      ),
      operator,
    );
});

await test("numbers, holes and extended operators retain whole token ranges", () => {
  const source =
    "0x1f 0o71 0b_10 1_000 1.2e-3 2e+4f64 42usize @{} ?? ?+ ->> ==> +-> =+ :: := <:> ~= == F@<u>==x";
  for (const value of ["0x1f", "0o71", "0b_10", "1_000", "1.2e-3", "2e+4f64", "42usize"])
    assert.equal(firstRole(source, value), "constant.numeric.spore", value);
  assert.equal(firstRole(source, "@{}"), "constant.language.hole.spore");
  for (const value of ["??", "?+", "->>", "==>", "+->", "=+", "::", ":=", "<:>", "~=", "=="])
    assert.equal(firstRole(source, value), "keyword.operator.spore", value);
  assert.equal(firstRole(source, ">"), "punctuation.definition.universe.end.spore");
  assert.deepEqual(roles("F@<u>>x", ">"), [
    "punctuation.definition.universe.end.spore",
    "keyword.operator.spore",
  ]);
});

await test("ordinary names stay neutral without capitalization or prelude guesses", () => {
  for (const word of [
    "Type",
    "Path",
    "Prop",
    "Eq",
    "Nat",
    "Self",
    "self",
    "true",
    "false",
    "refl",
    "max",
    "fielding",
    "typeOf",
    "cases_work",
    "constructor",
    "toString",
    "__proto__",
    "𐐀name",
    "恒等",
  ]) {
    assert.deepEqual(tokens(word), [[word, "variable.other.spore"]]);
  }
});

await test("strings and comments are opaque, including prefixes, escapes and unfinished input", () => {
  for (const source of [
    'r"# fn@<u> fake\nsecond line"',
    '"escaped \\" quote"',
    '"unfinished\n# still string',
    '"trailing escape\\',
  ]) {
    assert.ok(
      tokens(source).every(
        ([, scope]) =>
          scope === "string.quoted.double.spore" || scope === "constant.character.escape.spore",
      ),
    );
  }
  for (const prefix of ["sql", "中文", "ifx", "if中文", "module字"]) {
    assert.equal(firstRole(`${prefix}"text"`, `${prefix}"`), "string.quoted.double.spore");
  }
  assert.equal(firstRole('if"condition"', "if"), "keyword.control.spore");
  assert.ok(
    tokens("# fn fake() {}").every(([, scope]) => scope === "comment.line.number-sign.spore"),
  );
  assert.equal(
    firstRole('static s = "first\n# not a declaration\n";\nfn next() {}', "next"),
    "entity.name.function.spore",
  );
});

await test("unfinished declarations recover at the following declaration", () => {
  for (const source of [
    "field\nfn next() { 1 }",
    "type\nfn next() { 1 }",
    "fn broken(\nfn next() { 1 }",
    "fn@<u>\nfn next() { 1 }",
  ]) {
    assert.equal(firstRole(source, "next"), "entity.name.function.spore", source);
  }
});

await test("highlight fixtures finish tokenization", () => {
  const directory = new URL("./fixtures/", import.meta.url);
  for (const file of readdirSync(directory).filter((entry) => entry.endsWith(".sp"))) {
    const source = readFileSync(new URL(file, directory), "utf8");
    assertTokenizes(source, grammar, file);
  }
});

await test("editing a closing quote restores the following declaration", () => {
  const line = "fn after_edit() { 1 }";
  const initial = grammar.tokenizeLine('static text = "', null).ruleStack;
  const closed = grammar.tokenizeLine('";', initial).ruleStack;
  assert.ok(
    grammar
      .tokenizeLine(line, initial)
      .tokens.every((token) => token.scopes.at(-1) === "string.quoted.double.spore"),
  );
  assert.deepEqual(
    grammar.tokenizeLine(line, closed).tokens,
    grammar.tokenizeLine(line, null).tokens,
  );
});

await test("expression keywords in constraints do not end the surrounding parameter list", () => {
  const generic = "fn use[A: Type when P, B: Type](x: B) { x }";
  assert.equal(firstRole(generic, "B"), "variable.parameter.generic.spore");
  const conditional = "fn use(x: if flag { A } else { B }, y: C) { y }";
  assert.equal(firstRole(conditional, "y"), "variable.parameter.spore");
  assert.equal(firstRole(conditional, "if"), "keyword.control.spore");
  const matching = "fn use(x: match tag { C => A }, y: C) { y }";
  assert.equal(firstRole(matching, "y"), "variable.parameter.spore");
});

await test("unfinished level groups recover at the next declaration", () => {
  for (const source of [
    "fn@<u\nfn next() { 1 }\nstatic after = 2;",
    "static broken: Type@<u\nfn next() { 1 }\nstatic after = 2;",
  ]) {
    assert.equal(firstRole(source, "next"), "entity.name.function.spore");
    assert.equal(firstRole(source, "after"), "variable.other.spore");
  }
});

await test("membership assertions and same-line lambda lists bind their own parameters", () => {
  for (const source of ["@<u>[A: Type@<u>] F[A]: C[A];", "[A: Type] F[A]: C[A];"]) {
    assert.equal(firstRole(source, "A"), "variable.parameter.generic.spore");
    assert.equal(firstRole(source, "F"), "variable.other.spore");
  }
  assert.equal(firstRole("@<u>[A] F[A]: C[A];", "u"), "variable.parameter.universe.spore");
  for (const source of ["static f = (x, y) => x;", "static f = (x, y: A) => x;"]) {
    assert.equal(firstRole(source, "x"), "variable.parameter.spore");
    assert.equal(firstRole(source, "y"), "variable.parameter.spore");
  }
  const pattern = "fn use(x: if let y = v { A } else { B }, z: C) { z }";
  assert.equal(firstRole(pattern, "z"), "variable.parameter.spore");
});

await test("anonymous holes and tuple selectors preserve lexical boundaries", () => {
  assert.deepEqual(tokens("@{}+1"), [
    ["@{}", "constant.language.hole.spore"],
    ["+", "keyword.operator.spore"],
    ["1", "constant.numeric.spore"],
  ]);
  assert.equal(firstRole("static value = _;", "_"), "constant.language.hole.spore");
  for (const source of ["?answer", "?", "@{name}", "@{42}", "@{ }"])
    assert.ok(
      !tokens(source).some(([, scope]) => scope === "constant.language.hole.spore"),
      source,
    );
  assert.equal(firstRole('"@{}"', "@{}"), "string.quoted.double.spore");
  assert.ok(tokens("# @{}").every(([, scope]) => scope === "comment.line.number-sign.spore"));
  assert.deepEqual(tokens("1_.2"), [
    ["1_", "constant.numeric.spore"],
    [".", "punctuation.accessor.spore"],
    ["2", "constant.numeric.spore"],
  ]);
});

await test("Unicode line separators end comments inside a single editor line", () => {
  for (const separator of ["\u2028", "\u2029"]) {
    const line = `# comment${separator}fn next() { 1 }`;
    const result = grammar.tokenizeLine(line, null);
    assert.ok(
      result.tokens.some(
        (token) =>
          line.slice(token.startIndex, token.endIndex) === "next" &&
          token.scopes.at(-1) === "entity.name.function.spore",
      ),
    );
  }
});

await test("nested telescopes in keyword declarations retain names and expression roles", () => {
  const source = "type R { field f[A: F[X]]: A; } fn apply(f[A: F[X]]: A) { f }";
  assert.equal(firstRole(source, "f"), "variable.other.property.spore");
  assert.deepEqual(roles(source, "A"), [
    "variable.parameter.generic.spore",
    "variable.other.spore",
    "variable.parameter.generic.spore",
    "variable.other.spore",
  ]);
  assert.deepEqual(roles(source, "X"), Array(2).fill("variable.other.spore"));
  const initializer = "static r = R { f[A: F[X]]: x => x };";
  assert.equal(firstRole(initializer, "F"), "variable.other.spore");
  assert.equal(firstRole(initializer, "X"), "variable.other.spore");
  assert.equal(firstRole(initializer, "]"), "punctuation.section.brackets.end.spore");
});

await test("record projection and input markers are contextual", () => {
  const multiline = "type Count { as # view\n super = raw; from # input\n raw\n; }";
  assert.equal(firstRole(multiline, "super"), "keyword.declaration.spore");
  assert.equal(firstRole(multiline, "from"), "keyword.declaration.spore");
  assert.deepEqual(roles(multiline, "raw"), [
    "variable.other.spore",
    "variable.other.property.spore",
  ]);
  const source =
    "type Count { pub field n: Int; as super = n; from n; } static from = 1; static super = from;";
  assert.deepEqual(roles(source, "from"), [
    "keyword.declaration.spore",
    "variable.other.spore",
    "variable.other.spore",
  ]);
  assert.deepEqual(roles(source, "super"), ["keyword.declaration.spore", "variable.other.spore"]);
  assert.deepEqual(roles(source, "n"), [
    "variable.other.property.spore",
    "variable.other.spore",
    "variable.other.property.spore",
  ]);
});

await test("extern declarations, runtime arrows, doc attributes and block strings keep their roles", () => {
  const externDecl = "pub extern fn write(text: Str) ~> Bool;";
  assert.equal(firstRole(externDecl, "extern"), "storage.modifier.extern.spore");
  assert.equal(firstRole(externDecl, "write"), "entity.name.function.spore");
  assert.equal(firstRole(externDecl, "~>"), "keyword.operator.spore");
  assert.equal(firstRole("static extern = 1;", "extern"), "variable.other.spore");
  assert.deepEqual(roles("fn use(extern: Int) { extern }", "extern"), [
    "variable.parameter.spore",
    "variable.other.spore",
  ]);

  const documented = `@doc.module("Block strings")
@doc(""""
    Example
    static text = """
        # raw
    """;
    """")
@doc.example("builtin-preloaded-names")
@since("1.0")
@deprecated("old")
pub static@<u> refl = Id.refl@<u>;`;
  for (const attr of ["@doc.module", "@doc", "@doc.example", "@since", "@deprecated"]) {
    assert.equal(firstRole(documented, attr), "keyword.declaration.spore", attr);
  }
  assert.ok(
    tokens(documented).some(
      ([text, scope]) =>
        text.includes("static text") && scope === "string.quoted.double.block.spore",
    ),
  );
  assert.equal(firstRole(documented, "refl"), "variable.other.spore");
  assert.equal(firstRole("@i => value@i", "i"), "variable.parameter.dimension.spore");
});
