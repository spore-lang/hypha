# Spore syntax asset publication path

Hypha owns VS Code integration, the language-server lifecycle, and the shared editor highlighting assets ([highlighting conventions](highlighting.md)).

## Sources and compatibility

- [Spore Spec](https://github.com/spore-lang/spore-spec/blob/main/README.md) owns the current language rules, Ohm grammar, and conformance corpus.
- Hypha's [`grammars/lezer/`](../grammars/lezer/package.json) owns the fault-tolerant Lezer editing grammar (`spore.syntax.json`) used by Lab and the reader.
- Hypha's [`grammars/textmate/`](../grammars/textmate/package.json) owns the standalone TextMate grammar, language configuration, Shiki export, and highlighting fixtures.
- The existing `spore-lsp` implements an earlier language surface. Its accepted inputs must be checked separately; highlighting a current Spec construct does not establish parser or type-checker support.

The earlier plan to author a duplicate grammar from SEP-0001 is superseded by this ownership boundary. Historical SEP forms are not silently added to the current grammar.

## Integration path

Hypha v0 still launches the existing `spore-lsp` and does not bundle a grammar into `editors/vscode/`. Spore Lab bundles the Lezer and TextMate exports from `grammars/`. Packaging may copy generated assets, but edits and lexical tests remain in Hypha; record the source revision or content digest at that boundary.

Before connecting `grammars/textmate/` into `editors/vscode/`, check language IDs, extensions, duplicate VS Code contributions, and the supported LSP subset. Extension integration tests own server startup and editor behavior; grammar tests own lexical scopes against the Spec syntax corpus. Semantic tokens and language analysis remain language-service responsibilities.

## Validation

Run `mise run test` for the local grammar suites and `mise run test:spec` for the sibling `spore-spec` corpus (or set `SPORE_SPEC_DIR`). Run `mise run verify` for LSP extension changes and an editor smoke test when connecting the two packages. Include both current Spec examples and constructs the existing LSP does not support, so unsupported analysis remains visible instead of being mistaken for language validation.
