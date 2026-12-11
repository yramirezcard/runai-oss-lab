import assert from "node:assert/strict";
import test from "node:test";
import { runLabCell, validateLabCommand } from "../web/lib/lab-cell.mjs";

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
