# Hypha

Hypha provides VS Code integration and shared syntax highlighting for Spore. The extension launches
[`spore-lsp`](https://github.com/spore-lang/spore/tree/main/crates/spore-lsp) over stdio. The
grammars also serve clients that display source without a running language server.

| Package | Responsibility |
| --- | --- |
| [VS Code](editors/vscode/README.md) | Register `.sp` and `.spore`, resolve the server, start and restart the LSP client |
| [Lezer](grammars/lezer/) | Parse partially edited source and generate `spore.syntax.json` for Spore Lab and the reader |
| [TextMate](grammars/textmate/) | Provide a standalone VS Code grammar, language configuration and Shiki export |

Both the grammars and `spore-lsp` follow the current Spore language (verified in CI against the released `spore-lsp` via `mise run smoke:lsp`). The VS Code client and the declarative TextMate package remain separate.

## Using `spore-lsp` today

The VS Code extension is not yet published to the VS Code Marketplace or Open VSX. You can still use the language server directly:

1. Install `spore` and `spore-lsp` with the [official installer](https://spore-lang.dev/install.sh) or a [release archive](https://github.com/spore-lang/spore/releases) (the `uv` Python package omits `spore-lsp`).
2. In Neovim, Helix, Zed, or another LSP client, associate `*.sp` with `spore-lsp --stdio` (see the [editor setup guide](https://docs.spore-lang.dev/tooling/)).
3. In VS Code, build from this checkout (`mise run build`), launch **Run Hypha (Extension Host)**, and optionally point `hypha.server.path` to your installed `spore-lsp`.

## Quick start

Install Git, [mise](https://mise.jdx.dev/) and the [standalone Vite+ CLI](https://viteplus.dev/guide/global-cli).
Use mise for Node.js and enable pnpm management in Vite+ to pick up the version in [package.json](package.json).
Review [mise.toml](mise.toml) and run these commands from the repo root.

```sh
mise trust mise.toml
mise install
mise run setup
mise run check
mise run test
mise run build
```

These commands work with Hypha alone. `setup` installs all three packages from one pnpm lockfile
and configures the local Git hooks. `test` checks that the committed Lezer table is current before
running the grammar tests. `build` writes `editors/vscode/out/extension.js`.

## Integration checks

- With `spore-spec` beside Hypha, run `mise run test:spec` to check accepted syntax, static and dynamic
  cases and the builtin contract. Set `SPORE_SPEC_DIR` to use another checkout.
- With `spore` beside Hypha, run `(cd ../spore && cargo build --locked -p spore-lsp)` and
  `mise run verify`. Open Hypha in VS Code and launch **Run Hypha (Extension Host)**.
  For an existing binary, set `HYPHA_SERVER_PATH` for the smoke test and `hypha.server.path` in VS Code.

See the [contribution guide](CONTRIBUTING.md), [editor workflow](docs/development.md),
[architecture](docs/architecture.md), [highlighting conventions](docs/highlighting.md) and
[syntax asset publication path](docs/syntax-publication.md).
