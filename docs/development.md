# Hypha development workflow

Follow the [workspace setup](../README.md#quick-start) first. The extension needs a real
`spore-lsp` executable for interactive use and the JSON-RPC smoke test.

## Build and verify the server

With `hypha/` and `spore/` in the same directory, run these commands from Hypha.

```sh
(cd ../spore && cargo build --locked -p spore-lsp)
mise run verify
```

`verify` runs the Node checks and local grammar tests, compiles the extension and checks
`initialize`, `shutdown` and `exit` over stdio. The smoke script requires a successful process exit.
To run only the smoke test with a binary from another location, use the following command.

```sh
HYPHA_SERVER_PATH=/absolute/path/to/spore-lsp mise run smoke:lsp
```

## Run the extension host

1. Open `hypha/` in VS Code. Make sure `mise` and `cargo` are on the task runner's `PATH`.
2. Start **Run Hypha (Extension Host)**. Its pre-launch tasks build the sibling server and run
   `mise run verify`, including a fresh build of the extension entry point.
3. Open `../spore/examples/demo.sp` in the new window.
4. Run **Hypha: Show Resolved Server Path** to confirm the executable, then
   **Hypha: Restart Language Server** to exercise the client lifecycle.

The development launch task assumes the sibling checkout. When using a separately built server,
run `mise run build` and set `hypha.server.path` in the extension host's VS Code settings.
See [the extension settings](../editors/vscode/README.md) for path configuration.

## Troubleshooting

If the server is missing, check the Cargo target directory and the resolved executable.
The smoke test reads `HYPHA_SERVER_PATH`. The editor uses `hypha.server.path` and the workspace
fallbacks. For an initialization timeout, run `mise run smoke:lsp` directly to inspect stderr.

Run `mise run watch` while editing the extension and reload the extension host after recompiling.
The [standalone grammar tests](highlighting.md) exercise a separate VS Code contribution.
