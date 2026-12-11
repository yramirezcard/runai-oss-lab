"use client";
import { useEffect, useRef, useState } from "react";
import {
  registerShellSender,
  clearShellQueue,
  DEFAULT_SHELL,
} from "@/lib/labBus";
import { PlugZap, RotateCcw, TerminalSquare } from "lucide-react";

type Status = "idle" | "connecting" | "live" | "closed" | "error";

// xterm palette that follows the site's light/dark theme. The background is read straight from
// the --color-term-bg CSS variable so the terminal can NEVER diverge from the page theme
// (that mismatch is what left a black panel in light mode).
function xtermTheme() {
  const light =
    typeof document !== "undefined" &&
    document.documentElement.dataset.theme === "light";
  let bg = light ? "#f5f5f5" : "#111111";
  if (typeof document !== "undefined") {
    const v = getComputedStyle(document.documentElement)
      .getPropertyValue("--color-term-bg")
      .trim();
    if (v) bg = v;
  }
  return light
    ? {
        background: bg,
        foreground: "#303030",
        cursor: "#467000",
        selectionBackground: "#e2efcc",
      }
    : {
        background: bg,
        foreground: "#d6d6d6",
        cursor: "#76b900",
        selectionBackground: "#2f421b",
      };
}

export function Terminal({
  title = "lab shell",
  fill = false,
  bare = false,
  autoStart = false,
  scope = DEFAULT_SHELL,
}: {
  title?: string;
  fill?: boolean;
  bare?: boolean;
  autoStart?: boolean;
  scope?: string;
}) {
  const hostRef = useRef<HTMLDivElement>(null);
  const [status, setStatus] = useState<Status>("idle");
  const [started, setStarted] = useState(autoStart);
  const [session, setSession] = useState(0);
  const [err, setErr] = useState<string | null>(null);
  const h = fill ? "h-full min-h-[180px]" : "h-[400px]";

  useEffect(() => {
    if (autoStart) setStarted(true);
  }, [autoStart]);

  // A command block (runInShell) can ask the shell to launch via this event.
  useEffect(() => {
    const onStart = (event: Event) => {
      const target =
        (event as CustomEvent<{ scope?: string }>).detail?.scope ??
        DEFAULT_SHELL;
      if (target === scope) setStarted(true);
    };
    window.addEventListener("runai-lab:start-shell", onStart);
    return () => window.removeEventListener("runai-lab:start-shell", onStart);
  }, [scope]);

  useEffect(() => () => clearShellQueue(scope), [scope]);

  useEffect(() => {
    if (!started || !hostRef.current) return;
    let term: import("@xterm/xterm").Terminal | undefined;
    let fit: import("@xterm/addon-fit").FitAddon | undefined;
    let ws: WebSocket | undefined;
    let ro: ResizeObserver | undefined;
    let onTheme: (() => void) | undefined;
    let disposed = false;
    let connected = false;
    let connectionFailed = false;
    setErr(null);
    setStatus("connecting");

    const proto = location.protocol === "https:" ? "wss" : "ws";
    const url = `${proto}://${location.host}/ws/term`;
    const watchdog = setTimeout(() => {
      if (!disposed && !connected) {
        connectionFailed = true;
        setStatus("error");
        setErr(
          `Could not connect to ${url} after 8s. Check that the workshop is reachable and the proxy forwards WebSocket upgrades, then reconnect.`,
        );
        try {
          ws?.close();
        } catch {}
      }
    }, 8000);

    (async () => {
      try {
        const { Terminal: XTerm } = await import("@xterm/xterm");
        const { FitAddon } = await import("@xterm/addon-fit");
        await import("@xterm/xterm/css/xterm.css");
        if (disposed || connectionFailed) return;

        term = new XTerm({
          fontFamily:
            "ui-monospace, SFMono-Regular, 'SF Mono', Menlo, Monaco, Consolas, 'DejaVu Sans Mono', 'Liberation Mono', monospace",
          fontSize: 13,
          fontWeight: 400,
          fontWeightBold: 600,
          lineHeight: 1.2,
          letterSpacing: 0,
          cursorBlink: true,
          cursorStyle: "bar",
          scrollback: 5000,
          theme: xtermTheme(),
        });
        fit = new FitAddon();
        term.loadAddon(fit);
        term.open(hostRef.current!);
        fit.fit();
        onTheme = () => {
          try {
            if (term) term.options.theme = xtermTheme();
          } catch {}
        };
        window.addEventListener("runai-lab:theme", onTheme);
        term.write("\x1b[90mconnecting to " + url + " …\x1b[0m\r\n");

        ws = new WebSocket(url);
        ws.onopen = () => {
          clearTimeout(watchdog);
          connected = true;
          setStatus("live");
          registerShellSender((text) => {
            if (ws!.readyState === 1)
              ws!.send(text.replace(/\n/g, "\r") + "\r");
          }, scope);
          const sendResize = () => {
            try {
              ws!.send(`\x00resize:${term!.cols}:${term!.rows}`);
            } catch {}
          };
          sendResize();
          ro = new ResizeObserver(() => {
            try {
              // Hidden drawer sessions have no layout. Fitting them would shrink
              // the PTY to a few columns and reflow their saved output.
              if (!hostRef.current?.clientWidth || !hostRef.current.clientHeight)
                return;
              fit!.fit();
              sendResize();
            } catch {}
          });
          ro.observe(hostRef.current!);
        };
        ws.onmessage = (e) =>
          term &&
          term.write(
            typeof e.data === "string"
              ? e.data
              : new Uint8Array(e.data as ArrayBuffer),
          );
        ws.onclose = () => {
          if (disposed) return;
          clearTimeout(watchdog);
          if (!connectionFailed) setStatus("closed");
          registerShellSender(null, scope);
        };
        ws.onerror = () => {
          if (!disposed) {
            connectionFailed = true;
            clearTimeout(watchdog);
            setStatus("error");
            setErr("The terminal connection failed. Check WebSocket forwarding and that the proxy preserves the public Host or sets X-Forwarded-Host, then reconnect.");
          }
        };
        term.onData((d) => {
          if (ws && ws.readyState === 1) ws.send(d);
        });
      } catch (e) {
        if (!disposed) {
          connectionFailed = true;
          clearTimeout(watchdog);
          setStatus("error");
          setErr(String(e));
        }
      }
    })();

    return () => {
      disposed = true;
      clearTimeout(watchdog);
      registerShellSender(null, scope);
      if (onTheme) window.removeEventListener("runai-lab:theme", onTheme);
      try {
        ro?.disconnect();
      } catch {}
      try {
        ws?.close();
      } catch {}
      try {
        term?.dispose();
      } catch {}
    };
  }, [started, session, scope]);

  const dot =
    status === "live"
      ? "#76b900"
      : status === "error" || status === "closed"
        ? "#ef4444"
        : "#8892a6";
  const statusLabel = status === "live" ? "connected" : status;
  const reconnect = () => {
    if (!started) setStarted(true);
    else setSession((n) => n + 1);
  };

  return (
    <div
      className={`flex flex-col overflow-hidden bg-[var(--color-term-bg)] ${h} ${bare ? "" : "rounded-xl border border-[var(--color-line)] shadow-[0_8px_30px_rgba(0,0,0,0.18)]"}`}
    >
      <div
        className={`items-center gap-3 border-b border-[var(--color-line)] bg-[var(--color-panel)] px-3.5 py-2.5 ${bare ? "hidden" : "flex"}`}
      >
        <span className="flex items-center gap-[7px]">
          <span
            style={{
              width: 11,
              height: 11,
              borderRadius: 11,
              background: "#ff5f56",
              display: "inline-block",
            }}
          />
          <span
            style={{
              width: 11,
              height: 11,
              borderRadius: 11,
              background: "#ffbd2e",
              display: "inline-block",
            }}
          />
          <span
            style={{
              width: 11,
              height: 11,
              borderRadius: 11,
              background: "#27c93f",
              display: "inline-block",
            }}
          />
        </span>
        <span className="font-mono text-[11px] tracking-wide text-[var(--color-fg-dim)]">
          {title}
        </span>
        <span className="ml-auto inline-flex items-center gap-1.5 rounded-full border border-[var(--color-line-2)] px-2 py-[3px] text-[10px] font-medium uppercase tracking-wide text-[var(--color-fg-mut)]">
          <span
            className={status === "live" ? "animate-pulse" : ""}
            style={{
              width: 7,
              height: 7,
              borderRadius: 7,
              background: dot,
              display: "inline-block",
            }}
          />
          {statusLabel}
        </span>
        {started && (
          <button
            onClick={reconnect}
            className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-[var(--color-line-2)] text-[var(--color-fg-mut)] transition hover:bg-[var(--color-bg-2)] hover:text-[var(--color-fg)]"
            title="Reconnect shell"
          >
            <RotateCcw size={13} />
          </button>
        )}
      </div>
      {bare && started && (
        <div role="status" className="shrink-0 border-b border-[var(--color-line)] px-3 py-1 text-xs text-[var(--color-fg-mut)]">
          Shell: {statusLabel}. {status === "connecting" ? "Waiting for the terminal connection…" : status === "closed" || status === "error" ? "Choose Reconnect to start a new session." : "Commands run on this VM."}
        </div>
      )}
      {err && <div role="alert" className="shrink-0 px-3 py-2 text-xs text-red-400">{err}</div>}
      {!started ? (
        <div className="m-auto flex flex-col items-center gap-3 px-6 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-[var(--color-line-2)] bg-[var(--color-panel)] text-[var(--color-kai-bright)]">
            <TerminalSquare size={22} />
          </div>
          <button
            onClick={() => setStarted(true)}
            className="inline-flex items-center gap-2 rounded-lg border border-[var(--color-kai-dim)] px-5 py-2.5 text-sm font-semibold text-[var(--color-kai-bright)] transition hover:bg-[var(--color-panel)] hover:shadow-[0_0_0_3px_var(--color-kai-dim)]"
          >
            <PlugZap size={15} /> Open lab shell
          </button>
        </div>
      ) : (
        <div className="min-h-0 flex-1 bg-[var(--color-term-bg)] px-3 pb-2 pt-2.5">
          <div
            ref={hostRef}
            className="h-full w-full bg-[var(--color-term-bg)]"
          />
        </div>
      )}
    </div>
  );
}
