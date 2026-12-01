import { createServer } from "node:http";
import { existsSync } from "node:fs";
import next from "next";
import { WebSocketServer } from "ws";
import { hasMatchingOrigin } from "./lib/request-origin.mjs";
import { labCellEnv, runLabCell, validateLabCommand } from "./lib/lab-cell.mjs";
const dev = process.env.NODE_ENV !== "production";
const host = process.env.HOST || "127.0.0.1";
const port = Number(process.env.PORT || 3000);
const provisioned = `${process.env.HOME}/runai-oss-labs`;
const cwd =
  process.env.LAB_CWD ||
  (existsSync(provisioned) ? provisioned : process.cwd() + "/..");
const kubeconfig = process.env.LAB_KUBECONFIG || `${cwd}/kubeconfig`;
// Named drawer sessions still share this limit. Inline lesson cells do not.
const max = Number(process.env.LAB_MAX_SESSIONS || 8);
const app = next({ dev, hostname: host, port });
await app.prepare();
const handle = app.getRequestHandler();
const server = createServer(async (req, res) => {
  if (req.url === "/api/workshop") {
    res.writeHead(200, {
      "content-type": "application/json",
      "cache-control": "no-store",
    });
    res.end(
      JSON.stringify({
        runaiUrl: process.env.RUNAI_URL || "",
        terminalAvailable: existsSync(cwd),
        mode: "personal-vm",
      }),
    );
    return;
  }
  if (req.method === "POST" && req.url === "/api/lab-cell") {
    try {
      await handleLabCell(req, res);
    } catch (error) {
      console.error(error);
      if (!res.headersSent)
        rejectLabCell(res, 500, "The command could not be started.");
      else if (!res.writableEnded) res.end();
    }
    return;
  }
  handle(req, res);
});
const wss = new WebSocketServer({ noServer: true, maxPayload: 64 * 1024 });
let sessions = 0;
server.on("upgrade", async (req, socket, head) => {
  if (req.url !== "/ws/term") {
    if (dev && req.url?.startsWith("/_next/")) {
      const upgrade = app.getUpgradeHandler();
      upgrade(req, socket, head);
    } else socket.destroy();
    return;
  }
  if (!hasMatchingOrigin(req.headers)) {
    socket.write("HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n");
    socket.destroy();
    return;
  }
  if (sessions >= max) {
    socket.write("HTTP/1.1 503 Service Unavailable\r\n\r\n");
    socket.destroy();
    return;
  }
  // Reserve before async loading so parallel upgrades cannot exceed the limit.
  sessions++;
  let pty;
  try {
    pty = await import("node-pty");
  } catch {
    sessions--;
    socket.destroy();
    return;
  }
  wss.handleUpgrade(req, socket, head, (ws) => {
    let shell,
      closed = false;
    const release = () => {
      if (closed) return;
      closed = true;
      sessions--;
      clearInterval(heartbeat);
      try {
        shell?.kill();
      } catch {}
    };
    let alive = true;
    const heartbeat = setInterval(() => {
      if (!alive) {
        ws.terminate();
        return;
      }
      alive = false;
      ws.ping();
    }, 20000);
    ws.on("pong", () => {
      alive = true;
    });
    ws.on("close", release);
    ws.on("error", release);
    try {
      if (!existsSync(cwd))
        throw new Error(
          "Content preview: terminal needs a provisioned lab workspace.",
        );
      shell = pty.spawn(
        "/bin/bash",
        ["--rcfile", `${process.cwd()}/lab/labrc`, "-i"],
        {
          name: "xterm-256color",
          cols: 100,
          rows: 28,
          cwd,
          env: {
            ...process.env,
            KUBECONFIG: kubeconfig,
            LAB_KUBECONFIG: kubeconfig,
            LAB_CWD: cwd,
            TERM: "xterm-256color",
          },
        },
      );
      shell.onData((d) => {
        if (ws.readyState === 1) ws.send(d);
      });
      shell.onExit(() => {
        release();
        ws.close();
      });
      ws.on("message", (raw) => {
        const msg = raw.toString();
        if (msg.startsWith("\x00resize:")) {
          const [, c, r] = msg.split(":").map(Number);
          if (
            Number.isInteger(c) &&
            Number.isInteger(r) &&
            c >= 2 &&
            c <= 500 &&
            r >= 2 &&
            r <= 200
          )
            shell.resize(c, r);
        } else shell.write(msg);
      });
    } catch (e) {
      ws.send(`\r\n${e.message}\r\n`);
      release();
      ws.close();
    }
  });
});
function visibleLabText(stream, text) {
  if (stream !== "stderr") return text;
  const kept = text
    .split("\n")
    .filter(
      (line) =>
        !line.includes("open /etc/rancher/k3s/config.yaml: permission denied"),
    );
  return kept.every((line) => line === "") ? "" : kept.join("\n");
}

function rejectLabCell(res, status, error) {
  res.writeHead(status, {
    "content-type": "application/json",
    "cache-control": "no-store",
  });
  res.end(JSON.stringify({ error }));
}

function readRequestBody(req, limit) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on("data", (chunk) => {
      size += chunk.length;
      if (size > limit) {
        reject(Object.assign(new Error("too large"), { status: 413 }));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    req.on("error", reject);
  });
}

async function handleLabCell(req, res) {
  if (!hasMatchingOrigin(req.headers)) {
    rejectLabCell(res, 403, "The workshop rejected this request origin.");
    return;
  }
  if (!existsSync(cwd)) {
    rejectLabCell(
      res,
      503,
      "Command output needs a provisioned lab workspace.",
    );
    return;
  }
  let body;
  try {
    body = await readRequestBody(req, 16_000);
  } catch (error) {
    rejectLabCell(
      res,
      error.status === 413 ? 413 : 400,
      error.status === 413
        ? "That command is too long to run here."
        : "The command request could not be read.",
    );
    return;
  }
  let command = "";
  try {
    command = JSON.parse(body).command;
  } catch {
    rejectLabCell(res, 400, "The command request could not be read.");
    return;
  }
  const invalid = validateLabCommand(command);
  if (invalid) {
    rejectLabCell(res, 400, invalid);
    return;
  }

  res.writeHead(200, {
    "content-type": "application/x-ndjson; charset=utf-8",
    "cache-control": "no-store",
    "x-content-type-options": "nosniff",
  });
  const controller = new AbortController();
  res.on("close", () => {
    if (!res.writableEnded) controller.abort();
  });
  const result = await runLabCell({
    command,
    cwd,
    env: labCellEnv(process.env, { cwd, kubeconfig }),
    signal: controller.signal,
    onChunk: (stream, text) => {
      const visible = visibleLabText(stream, text);
      if (visible && !res.destroyed)
        res.write(`${JSON.stringify({ stream, text: visible })}\n`);
    },
  });
  if (!res.destroyed) {
    res.end(
      `${JSON.stringify({ done: true, exit: result.exit, truncated: result.truncated })}\n`,
    );
  }
}

server.on("error", (error) => {
  console.error(error);
  process.exit(1);
});
server.listen(port, host, () =>
  console.log(`Run:ai workshop: http://${host}:${port}`),
);
