import * as vscode from "vscode";
import {
  LanguageClient,
  type LanguageClientOptions,
  type ServerOptions,
} from "vscode-languageclient/node";

import { resolveServerPath } from "./server";

let client: LanguageClient | undefined;
let outputChannel: vscode.OutputChannel | undefined;

export async function activate(context: vscode.ExtensionContext): Promise<void> {
  context.subscriptions.push(
    vscode.commands.registerCommand("hypha.restartServer", async () => {
      await restartClient(context, true);
    }),
    vscode.commands.registerCommand("hypha.showResolvedServerPath", async () => {
      const resolved = resolveServer(context);
      if (!resolved) {
        void vscode.window.showWarningMessage(
          [
            "Hypha could not find spore-lsp.",
            "Set hypha.server.path or build ../spore/target/debug/spore-lsp.",
          ].join(" "),
        );
        return;
      }
      void vscode.window.showInformationMessage(`Hypha will use ${resolved.command}`);
    }),
  );

  await restartClient(context, false);
}

export async function deactivate(): Promise<void> {
  await stopClient();
}

async function restartClient(context: vscode.ExtensionContext, announce: boolean): Promise<void> {
  await stopClient();

  const resolved = resolveServer(context);
  if (!resolved) {
    void vscode.window.showWarningMessage(
      [
        "Hypha could not find spore-lsp.",
        "Set hypha.server.path or build ../spore/target/debug/spore-lsp.",
      ].join(" "),
    );
    return;
  }

  outputChannel ??= vscode.window.createOutputChannel("Hypha");
  context.subscriptions.push(outputChannel);
  outputChannel.appendLine(`Starting spore-lsp from ${resolved.command}`);

  const serverOptions: ServerOptions = {
    run: {
      command: resolved.command,
      args: resolved.args,
    },
    debug: {
      command: resolved.command,
      args: resolved.args,
      options: {
        env: {
          ...process.env,
          RUST_BACKTRACE: process.env.RUST_BACKTRACE ?? "1",
        },
      },
    },
  };

  const clientOptions: LanguageClientOptions = {
    documentSelector: [
      { language: "spore", scheme: "file" },
      { language: "spore", scheme: "untitled" },
    ],
    outputChannel,
    synchronize: {
      configurationSection: "hypha",
    },
  };

  client = new LanguageClient("hypha", "Hypha for Spore", serverOptions, clientOptions);
  context.subscriptions.push(client);
  await client.start();

  if (announce) {
    void vscode.window.showInformationMessage(`Hypha restarted with ${resolved.command}`);
  }
}

async function stopClient(): Promise<void> {
  if (!client) return;
  const activeClient = client;
  client = undefined;
  await activeClient.stop();
}

interface ResolvedServer {
  command: string;
  args: string[];
}

function resolveServer(context: vscode.ExtensionContext): ResolvedServer | undefined {
  const configuration = vscode.workspace.getConfiguration("hypha");
  const command = resolveServerPath(
    configuration.get<string>("server.path", ""),
    (vscode.workspace.workspaceFolders ?? []).map((folder) => folder.uri.fsPath),
    context.extensionPath,
  );
  return command ? { command, args: configuration.get<string[]>("server.args", []) } : undefined;
}
