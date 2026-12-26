#!/usr/bin/env node
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { delimiter, dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const exeName = process.platform === "win32" ? "spore-lsp.exe" : "spore-lsp";

function findOnPath(name) {
  for (const dir of (process.env.PATH ?? "").split(delimiter)) {
    if (!dir) continue;
    const candidate = join(dir, name);
    if (existsSync(candidate)) return candidate;
  }
  return undefined;
}

const binary =
  process.env.HYPHA_SERVER_PATH ||
  findOnPath(exeName) ||
  resolve(repoRoot, "../spore/target/debug", exeName);

if (!existsSync(binary)) {
  console.error(`spore-lsp not found: ${binary}`);
  console.error(
    "Install it with `mise install` or build locally with: cd ../spore && cargo build --locked -p spore-lsp",
  );
  process.exit(1);
}

const child = spawn(binary, [], {
  cwd: repoRoot,
  stdio: ["pipe", "pipe", "pipe"],
});

let stderr = "";
let buffer = Buffer.alloc(0);
let initialized = false;
let shutdown = false;
const timeout = setTimeout(() => {
  child.kill("SIGTERM");
  console.error("Timed out waiting for spore-lsp initialize/shutdown response");
  if (stderr.trim()) console.error(stderr.trim());
  process.exit(1);
}, 5_000);

timeout.unref?.();

child.stderr.on("data", (chunk) => {
  stderr += chunk.toString("utf8");
});

child.stdout.on("data", (chunk) => {
  buffer = Buffer.concat([buffer, chunk]);
  for (;;) {
    const parsed = tryReadMessage(buffer);
    if (!parsed) break;
    buffer = parsed.rest;
    handleMessage(parsed.message);
  }
});

child.on("close", (code, signal) => {
  clearTimeout(timeout);
  if (initialized && shutdown && code === 0) {
    console.log(`spore-lsp smoke ok: ${binary}`);
    process.exit(0);
  }
  console.error(`spore-lsp smoke failed: code=${code} signal=${signal}`);
  if (stderr.trim()) console.error(stderr.trim());
  process.exit(1);
});

send({
  jsonrpc: "2.0",
  id: 1,
  method: "initialize",
  params: {
    processId: process.pid,
    rootUri: null,
    capabilities: {},
  },
});

function handleMessage(message) {
  if (message.id === 1) {
    if (message.error) {
      throw new Error(`initialize failed: ${JSON.stringify(message.error)}`);
    }
    initialized = true;
    send({ jsonrpc: "2.0", method: "initialized", params: {} });
    send({ jsonrpc: "2.0", id: 2, method: "shutdown" });
    return;
  }

  if (message.id === 2) {
    if (message.error) {
      throw new Error(`shutdown failed: ${JSON.stringify(message.error)}`);
    }
    shutdown = true;
    send({ jsonrpc: "2.0", method: "exit" });
  }
}

function send(message) {
  const body = Buffer.from(JSON.stringify(message), "utf8");
  child.stdin.write(`Content-Length: ${body.length}\r\n\r\n`);
  child.stdin.write(body);
}

function tryReadMessage(bytes) {
  const headerEnd = bytes.indexOf("\r\n\r\n");
  if (headerEnd < 0) return undefined;
  const header = bytes.subarray(0, headerEnd).toString("ascii");
  const lengthMatch = /^Content-Length: (\d+)$/im.exec(header);
  if (!lengthMatch) throw new Error(`missing Content-Length header: ${header}`);
  const length = Number(lengthMatch[1]);
  const bodyStart = headerEnd + 4;
  const bodyEnd = bodyStart + length;
  if (bytes.length < bodyEnd) return undefined;
  return {
    message: JSON.parse(bytes.subarray(bodyStart, bodyEnd).toString("utf8")),
    rest: bytes.subarray(bodyEnd),
  };
}
