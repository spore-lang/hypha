import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { performance } from "node:perf_hooks";
import { loadGrammar } from "./tokenize.mjs";

const started = performance.now();
const grammar = await loadGrammar();
const loadMs = performance.now() - started;
const sample = readFileSync(
  process.env.SPORE_BENCHMARK_SOURCE ?? new URL("./fixtures/declarations.sp", import.meta.url),
  "utf8",
);
const cases = [
  ["source", sample],
  ...[100_000, 1_000_000, 5_000_000].map((size) => [
    `repeated-${size}`,
    (sample + "\n").repeat(Math.ceil(size / (sample.length + 1))),
  ]),
  ["long-comment", "#" + "x".repeat(1_000_000)],
  ["long-string", 'static text = "' + "x".repeat(1_000_000) + '";'],
  ["long-identifier", "fn f() { " + "x".repeat(100_000) + " }"],
  ["incomplete-generics", "fn f() { " + "x[".repeat(6000)],
  ["multiline-string", 'static text = "' + "# fn fake() {}\n".repeat(10_000) + '";\nfn next() {}'],
];
const reports = [];
for (const [name, source] of cases) {
  const lines = source.split(/\r\n|\n|\r/);
  const runs = [];
  for (let run = 0; run < 3; run++) {
    let state = null;
    let maxLineMs = 0;
    let tokenCount = 0;
    const start = performance.now();
    for (const line of lines) {
      const lineStart = performance.now();
      const result = grammar.tokenizeLine2(line, state, 200);
      maxLineMs = Math.max(maxLineMs, performance.now() - lineStart);
      assert.equal(result.stoppedEarly, false, `${name}: tokenization exhausted its line budget`);
      tokenCount += result.tokens.length / 2;
      state = result.ruleStack;
    }
    runs.push({ totalMs: performance.now() - start, maxLineMs, tokenCount });
  }
  reports.push({
    name,
    characters: source.length,
    lines: lines.length,
    sha256: createHash("sha256").update(source).digest("hex"),
    runs,
  });
}
const report = {
  tokenizer: "tokenizeLine2",
  node: process.version,
  platform: process.platform,
  arch: process.arch,
  loadMs,
  reports,
};
if (process.env.SPORE_BENCHMARK_REPORT)
  writeFileSync(process.env.SPORE_BENCHMARK_REPORT, JSON.stringify(report, null, 2) + "\n");
console.log(JSON.stringify(report, null, 2));
