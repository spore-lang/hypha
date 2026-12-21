import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import oniguruma from "vscode-oniguruma";
import vsctm from "vscode-textmate";

const root = dirname(fileURLToPath(import.meta.url));
const grammarPath = join(root, "../syntaxes/spore.tmLanguage.json");
const wasmPath = join(
  dirname(fileURLToPath(import.meta.resolve("vscode-oniguruma/package.json"))),
  "release/onig.wasm",
);

let grammarPromise;

function loadOnigLib() {
  const wasm = readFileSync(wasmPath);
  const buffer = wasm.buffer.slice(wasm.byteOffset, wasm.byteOffset + wasm.byteLength);
  return oniguruma.loadWASM(buffer).then(() => ({
    createOnigScanner(patterns) {
      return new oniguruma.OnigScanner(patterns);
    },
    createOnigString(value) {
      return new oniguruma.OnigString(value);
    },
  }));
}

export async function loadGrammar() {
  if (grammarPromise === undefined) {
    const registry = new vsctm.Registry({
      onigLib: loadOnigLib(),
      loadGrammar(scopeName) {
        if (scopeName !== "source.spore") {
          return null;
        }
        return vsctm.parseRawGrammar(readFileSync(grammarPath, "utf8"), grammarPath);
      },
    });
    grammarPromise = registry.loadGrammar("source.spore");
  }
  const grammar = await grammarPromise;
  if (grammar === null) {
    throw new Error("failed to load source.spore");
  }
  return grammar;
}

export function snapshotTokens(source, grammar) {
  const lines = source.split(/\r\n|\n|\r/);
  let ruleStack = vsctm.INITIAL;
  const tokens = [];
  for (const line of lines) {
    const result = grammar.tokenizeLine(line, ruleStack);
    ruleStack = result.ruleStack;
    for (const token of result.tokens) {
      const text = line.slice(token.startIndex, token.endIndex);
      if (text.trim() === "") {
        continue;
      }
      tokens.push([text, token.scopes.at(-1)]);
    }
  }
  return tokens;
}

export function assertTokenizes(source, grammar, file) {
  let state = null;
  for (const line of source.split(/\r\n|\n|\r/)) {
    const result = grammar.tokenizeLine(line, state, 200);
    assert.equal(result.stoppedEarly, false, file);
    state = result.ruleStack;
  }
}
