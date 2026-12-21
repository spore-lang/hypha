import { existsSync } from "node:fs";
import { join, resolve } from "node:path";

export function resolveServerPath(
  configured: string,
  folders: readonly string[],
  extension: string,
  platform: NodeJS.Platform = process.platform,
): string | undefined {
  if (configured.trim()) return configured.trim();

  const binary = platform === "win32" ? "spore-lsp.exe" : "spore-lsp";
  const candidates = folders.map((folder) => join(folder, "target", "debug", binary));
  candidates.push(resolve(extension, "../../../spore/target/debug", binary));
  return candidates.find((candidate) => existsSync(candidate));
}
