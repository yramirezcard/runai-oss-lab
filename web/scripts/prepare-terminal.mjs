// Some node-pty prebuilt archives omit the executable bit on macOS's helper.
// Repair only this dependency's helper so npm ci produces a usable local shell.
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { existsSync, chmodSync } from "node:fs";
const require = createRequire(import.meta.url);
const root = dirname(require.resolve("node-pty/package.json"));
for (const path of [
  join(
    root,
    "prebuilds",
    `${process.platform}-${process.arch}`,
    "spawn-helper",
  ),
  join(root, "build", "Release", "spawn-helper"),
]) {
  if (existsSync(path)) chmodSync(path, 0o755);
}
