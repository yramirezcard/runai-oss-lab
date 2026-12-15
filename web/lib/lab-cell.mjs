import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import os from "node:os";

const MAX_COMMAND = 8_000;
const MAX_OUTPUT = 200_000;
// Install waits reprint Pod tables for several minutes. Stop still cancels the cell.
const DEFAULT_TIMEOUT_MS = 15 * 60 * 1000;

export function formatLabTimeout(ms) {
  if (ms >= 60_000 && ms % 60_000 === 0) return `${ms / 60_000}m`;
  if (ms >= 1_000 && ms % 1_000 === 0) return `${ms / 1_000}s`;
  return `${ms}ms`;
}

// A notebook cell runs once and returns its output. The environment matches the
// interactive lab shell: the provisioned workspace, kubeconfig, and user tools.
export function labCellEnv(base, { cwd, kubeconfig }) {
  const home = base.HOME || os.homedir();
  let path =
    base.PATH || "/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin";
  for (const dir of [`${home}/.runai/bin`, `${home}/.local/bin`, "/usr/local/bin"]) {
    if (existsSync(dir) && !path.split(":").includes(dir)) path = `${dir}:${path}`;
  }
  return {
    ...base,
    HOME: home,
    PATH: path,
    KUBECONFIG: kubeconfig,
    LAB_KUBECONFIG: kubeconfig,
    LAB_CWD: cwd,
    TERM: "dumb",
    NO_COLOR: "1",
    CLICOLOR: "0",
  };
}

export function validateLabCommand(command) {
  if (typeof command !== "string" || command.trim() === "")
    return "A command is required.";
  if (command.length > MAX_COMMAND) return "That command is too long to run here.";
  if (command.includes("\0")) return "The command contains an unsupported character.";
  return "";
}

export function runLabCell({
  command,
  cwd,
  env,
  onChunk,
  signal,
  timeoutMs = DEFAULT_TIMEOUT_MS,
}) {
  return new Promise((resolve) => {
    let settled = false;
    let bytes = 0;
    let truncated = false;
    const child = spawn("/bin/bash", ["-c", command], {
      cwd,
      env,
      detached: true,
      stdio: ["ignore", "pipe", "pipe"],
    });

    const finish = (exit) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve({ exit, truncated, aborted: Boolean(signal?.aborted) });
    };
    const stop = () => {
      if (!child.pid) return;
      try {
        process.kill(-child.pid, "SIGTERM");
      } catch {
        try {
          child.kill("SIGTERM");
        } catch {}
      }
    };
    const take = (stream, chunk) => {
      if (truncated || settled) return;
      let text = chunk.toString("utf8");
      if (bytes + Buffer.byteLength(text) > MAX_OUTPUT) {
        text = text.slice(0, Math.max(0, MAX_OUTPUT - bytes));
        truncated = true;
        if (text) onChunk(stream, text);
        onChunk("system", "\n… output truncated\n");
        stop();
        return;
      }
      bytes += Buffer.byteLength(text);
      if (text) onChunk(stream, text);
    };

    child.stdout.on("data", (chunk) => take("stdout", chunk));
    child.stderr.on("data", (chunk) => take("stderr", chunk));
    child.on("error", (error) => {
      onChunk("system", `${error.message}\n`);
      finish(null);
    });
    child.on("close", (code) => finish(code));

    const timer = setTimeout(() => {
      onChunk("system", `\n… stopped after ${formatLabTimeout(timeoutMs)}\n`);
      stop();
    }, timeoutMs);
    signal?.addEventListener("abort", stop, { once: true });
  });
}
