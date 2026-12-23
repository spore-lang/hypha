const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { setTimeout: delay } = require("node:timers/promises");
const vscode = require("vscode");

exports.run = async function run() {
  const extension = vscode.extensions.getExtension("spore-lang.spore");
  assert.ok(extension, "Spore extension is registered");
  assert.equal(extension.packageJSON.main, undefined);
  assert.equal(extension.packageJSON.browser, undefined);
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), "spore-textmate-host-"));
  const file = path.join(directory, "highlight.sp");
  fs.writeFileSync(
    file,
    'fn@<u> 恒等[A: Type@<u>](x: A) -> A { "first\n# still string" }\nstatic value = 恒等@<0>[Nat](1);\n' +
      "static levels = F@<1, u + 2>(1, 2);\n" +
      "pub primitive fn@<u> transport[A: Type@<u>](x: A) -> A;\npub axiom static witness: P;\n" +
      "type C { pub erased field controls: S.Point; }\nstatic bound = c.controls;\n" +
      fs.readFileSync(path.join(__dirname, "fixtures/default-match.sp"), "utf8"),
  );
  const document = await vscode.workspace.openTextDocument(file);
  assert.equal(document.languageId, "spore");
  const editor = await vscode.window.showTextDocument(document);

  // This built-in test command exercises the editor's TextMate registry and themes.
  const tokens = await vscode.commands.executeCommand(
    "_workbench.captureSyntaxTokens",
    document.uri,
  );
  const has = (text, scope) =>
    tokens.some((token) => token.c === text && token.t.split(" ").includes(scope));
  for (const [text, scope] of [
    ["erased", "storage.modifier.erased.spore"],
    ["primitive", "storage.modifier.primitive.spore"],
    ["axiom", "storage.modifier.axiom.spore"],
    ["@<", "punctuation.definition.universe.begin.spore"],
    [">", "punctuation.definition.universe.end.spore"],
    ["恒等", "entity.name.function.spore"],
    ["u", "variable.parameter.universe.spore"],
    ["u", "variable.other.universe.spore"],
    ["A", "variable.parameter.generic.spore"],
    ["x", "variable.parameter.spore"],
    ["match", "keyword.declaration.spore"],
    ["match", "keyword.control.spore"],
    ["if", "keyword.control.spore"],
    ["self", "variable.other.spore"],
    ["score", "variable.other.property.spore"],
    [">", "keyword.operator.spore"],
    ["=>", "keyword.operator.spore"],
  ])
    assert.ok(has(text, scope), `${text}: ${scope}`);

  const levels = tokens.filter(
    ({ t }) =>
      t.includes(".universe.") || t.includes("meta.level-arguments.spore constant.numeric.spore"),
  );
  for (const theme of ["dark_modern", "light_modern"]) {
    const color = (token) => token.r[theme].split(" ").at(-1);
    const [declaration, access] = tokens.filter(({ c }) => c === "controls");
    assert.notEqual(color(declaration), color(access), `${theme}: declaration and access`);
    assert.notEqual(color(access), color(tokens.find(({ c }) => c === "c")), `${theme}: receiver`);
    const expected = color(levels[0]);
    for (const token of levels) assert.equal(color(token), expected, `${theme}: ${token.t}`);
    for (const digit of ["1", "2"]) {
      assert.ok(levels.some(({ c }) => c === digit));
      const ordinary = tokens.find(({ c, t }) => c === digit && !t.includes("meta.level-"));
      assert.notEqual(color(ordinary), expected, `${theme}: ordinary ${digit}`);
    }
  }

  const header = document.lineAt(0).text;
  const open = new vscode.Position(0, header.indexOf("@<"));
  const close = new vscode.Position(0, header.indexOf(">"));
  editor.selection = new vscode.Selection(open, open);
  await vscode.commands.executeCommand("editor.action.jumpToBracket");
  // Selection changes arrive from the editor after the command completes.
  for (let i = 0; i < 50 && !editor.selection.active.isEqual(close); i++) await delay(10);
  assert.ok(editor.selection.active.isEqual(close), "jump from @< to its closing >");
  assert.ok(
    tokens.some(
      (token) =>
        token.c.includes("# still string") && token.t.includes("string.quoted.double.spore"),
    ),
  );
  const semantic = await vscode.commands.executeCommand(
    "vscode.provideDocumentRangeSemanticTokens",
    document.uri,
    new vscode.Range(0, 0, 1, 0),
  );
  assert.ok(!semantic, "No Spore semantic provider is registered");
  const otherFile = path.join(directory, "other.sp");
  fs.writeFileSync(otherFile, "type Other { field value: Nat; }");
  const other = await vscode.workspace.openTextDocument(otherFile);
  await vscode.window.showTextDocument(other);
  await vscode.window.showTextDocument(document);
  assert.equal(vscode.window.activeTextEditor.document.uri.toString(), document.uri.toString());

  const report = {
    host: vscode.version,
    extensionPath: extension.extensionPath,
    checks: [
      "file language registration",
      "native TextMate declaration and parameter scopes",
      "source modifiers and universe bracket matching",
      "uniform universe colors and distinct ordinary numbers in dark and light themes",
      "type match declarations, delegated conditions and ordinary match arms",
      "multiline string classification",
      "no runtime entry point or semantic provider",
      "open and switch between Spore files",
    ],
    tokens,
  };
  if (process.env.SPORE_EXTENSION_TEST_REPORT)
    fs.writeFileSync(
      process.env.SPORE_EXTENSION_TEST_REPORT,
      JSON.stringify(report, null, 2) + "\n",
    );
  console.log(JSON.stringify({ host: report.host, checks: report.checks }));
};
