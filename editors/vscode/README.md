# Hypha for Spore

VS Code extension package for Hypha v0.

## Settings

- `hypha.server.path`: absolute path to `spore-lsp`; empty means use development resolution.
- `hypha.server.args`: extra arguments passed to `spore-lsp`.

See [server discovery](src/server.ts) for the default paths.

## Build

Run the [workspace setup](../../README.md#quick-start) and build from the Hypha root.

```bash
mise run build
```
