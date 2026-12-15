import assert from "node:assert/strict";
import test from "node:test";
import { formatLabTimeout, runLabCell, validateLabCommand } from "../web/lib/lab-cell.mjs";

test("rejects an empty command", () => {
  assert.equal(validateLabCommand(""), "A command is required.");
  assert.equal(validateLabCommand("   "), "A command is required.");
});

test("runs a command and keeps stdout, stderr, and the exit code", async () => {
  const chunks = [];
  const result = await runLabCell({
    command: "printf 'out\\n'; printf 'err\\n' >&2; exit 3",
    cwd: process.cwd(),
    env: process.env,
    onChunk: (stream, text) => chunks.push([stream, text]),
  });
  assert.equal(result.exit, 3);
  assert.equal(result.aborted, false);
  assert.match(chunks.filter(([stream]) => stream === "stdout").map(([, text]) => text).join(""), /out/);
  assert.match(chunks.filter(([stream]) => stream === "stderr").map(([, text]) => text).join(""), /err/);
});

test("formats cell timeouts for the stop message", () => {
  assert.equal(formatLabTimeout(15 * 60 * 1000), "15m");
  assert.equal(formatLabTimeout(60_000), "1m");
  assert.equal(formatLabTimeout(15_000), "15s");
  assert.equal(formatLabTimeout(200), "200ms");
});

test("stops a command that exceeds the timeout", async () => {
  const chunks = [];
  const started = Date.now();
  const result = await runLabCell({
    command: "sleep 5",
    cwd: process.cwd(),
    env: process.env,
    timeoutMs: 200,
    onChunk: (stream, text) => chunks.push([stream, text]),
  });
  assert.ok(Date.now() - started < 3000);
  assert.equal(result.aborted, false);
  assert.match(
    chunks.filter(([stream]) => stream === "system").map(([, text]) => text).join(""),
    /stopped after 200ms/,
  );
});
