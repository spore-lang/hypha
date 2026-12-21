# Hypha architecture

Hypha v0 supports VS Code. Its editor client and highlighting assets have independent consumers
and validation paths.

The client delegates language semantics to `spore-lsp`.
The [server resolver](../editors/vscode/src/server.ts) and its
[tests](../tests/server.test.mjs) cover local development.
[Lezer](../grammars/lezer/) and [TextMate](../grammars/textmate/) also serve
hosts without a running language server.

See [publication](syntax-publication.md) and [highlighting](highlighting.md).

## Scope

The current development workflow covers local VS Code use and the shared highlighters. Other
editor clients, a standalone CLI, a web playground, preview webviews and server distribution
remain outside v0.
