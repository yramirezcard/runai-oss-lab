import { createServer } from "node:http";
import { existsSync } from "node:fs";
import next from "next";
import { WebSocketServer } from "ws";
const dev = process.env.NODE_ENV !== "production";
const host = process.env.HOST || "127.0.0.1";
const port = Number(process.env.PORT || 3000);
const provisioned = `${process.env.HOME}/runai-oss-labs`;
const cwd =
  process.env.LAB_CWD ||
  (existsSync(provisioned) ? provisioned : process.cwd() + "/..");
const kubeconfig = process.env.LAB_KUBECONFIG || `${cwd}/kubeconfig`;
const max = Number(process.env.LAB_MAX_SESSIONS || 4);
const allowed = new Set(
  (
    process.env.WORKSHOP_ALLOWED_ORIGINS ||
    `http://localhost:${port},http://127.0.0.1:${port}`
  )
    .split(",")
    .filter(Boolean)
    .map((x) => new URL(x).origin),
);
const app = next({ dev, hostname: host, port });
await app.prepare();
const handle = app.getRequestHandler();
const server = createServer((req, res) => {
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
  if (!allowed.has(req.headers.origin)) {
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
server.on("error", (error) => {
  console.error(error);
  process.exit(1);
});
server.listen(port, host, () =>
  console.log(`Run:ai workshop: http://${host}:${port}`),
);
