import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";

import { resolveServerPath } from "../editors/vscode/out/server.js";

for (const platform of ["linux", "win32"]) {
  await test(`server resolution on ${platform}`, (t) => {
    const root = mkdtempSync(join(tmpdir(), "hypha-"));
    t.after(() => rmSync(root, { recursive: true, force: true }));
    const extension = join(root, "hypha", "editors", "vscode");
    const folders = [join(root, "one"), join(root, "two")];
    const find = (setting = " ") => resolveServerPath(setting, folders, extension, platform);
    const install = (folder) => {
      const dir = join(folder, "target", "debug");
      mkdirSync(dir, { recursive: true });
      const file = join(dir, platform === "win32" ? "spore-lsp.exe" : "spore-lsp");
      writeFileSync(file, "");
      return file;
    };

    assert.equal(find(), undefined);
    const sibling = install(join(root, "spore"));
    assert.equal(find(), sibling);
    assert.equal(resolveServerPath("", [], extension, platform), sibling);
    const second = install(folders[1]);
    assert.equal(find(), second);
    const first = install(folders[0]);
    assert.equal(find(), first);
    assert.equal(find("  custom-lsp  "), "custom-lsp");
  });
}
