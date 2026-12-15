"use client";

import { useEffect, useRef, useState } from "react";
import hljs from "highlight.js/lib/core";
import bash from "highlight.js/lib/languages/bash";
import yaml from "highlight.js/lib/languages/yaml";
import json from "highlight.js/lib/languages/json";
import { highlightCellOutput, type OutputKind } from "@/lib/outputHighlight";
// Token colors come from theme-adaptive CSS in globals.css (.hljs-*), not a fixed hljs theme.

hljs.registerLanguage("bash", bash);
hljs.registerLanguage("yaml", yaml);
hljs.registerLanguage("json", json);

const SHELL_LANGS = ["bash", "sh", "shell", "zsh"];
// Reference fences: highlighted like bash but NEVER runnable (commands we show but don't want run).
const REF_LANGS = ["bash-ref", "sh-ref", "ref"];

function hljsLang(lang: string): string | null {
  if (SHELL_LANGS.includes(lang) || REF_LANGS.includes(lang)) return "bash";
  if (lang === "yaml" || lang === "yml") return "yaml";
  if (lang === "json") return "json";
  return null;
}

function hasCommand(text: string) {
  return text.split("\n").some((line) => line.trim() !== "" && !/^\s*#/.test(line));
}

type OutputChunk = { stream: "stdout" | "stderr" | "system"; text: string };

function mergeChunks(chunks: OutputChunk[]) {
  const groups: OutputChunk[] = [];
  for (const chunk of chunks) {
    const last = groups[groups.length - 1];
    if (last && last.stream === chunk.stream) last.text += chunk.text;
    else groups.push({ stream: chunk.stream, text: chunk.text });
  }
  return groups;
}

function CellOutput({
  chunks,
  running,
  failure,
  exit,
}: {
  chunks: OutputChunk[];
  running: boolean;
  failure: string | null;
  exit: number | null | undefined;
}) {
  const scroller = useRef<HTMLPreElement>(null);
  useEffect(() => {
    if (!running) return;
    const node = scroller.current;
    if (node) node.scrollTop = node.scrollHeight;
  }, [chunks, running]);
  const groups = mergeChunks(chunks);
  const rendered = groups.map((group, index) => {
    if (group.stream !== "stdout") {
      return {
        kind: "text" as OutputKind,
        node: (
          <span
            key={index}
            className={
              group.stream === "stderr" ? "text-red-400" : "text-[var(--color-fg-mut)]"
            }
          >
            {group.text}
          </span>
        ),
      };
    }
    const highlighted = highlightCellOutput(group.text);
    return {
      kind: highlighted.kind,
      node: (
        <span key={index} className="hljs" dangerouslySetInnerHTML={{ __html: highlighted.html }} />
      ),
    };
  });
  const kind = rendered.find((item) => item.kind !== "text")?.kind ?? null;
  const shownKind = kind === "yaml" || kind === "json" || kind === "table" ? kind : null;
  const body = rendered.map((item) => item.node);
  return (
    <div className="border-t border-[var(--color-line)] bg-[color-mix(in_srgb,var(--color-fg)_3%,transparent)]" aria-live="polite">
      <div className="flex items-center justify-between px-4 py-1.5 font-mono text-[11px] text-[var(--color-fg-mut)]">
        <span>Output{shownKind ? ` · ${shownKind}` : ""}</span>
        <span className={exit != null && exit !== 0 ? "text-red-400" : undefined}>
          {running
            ? "Running…"
            : failure
              ? failure
              : exit === 0
                ? "exit 0"
                : exit === null
                  ? "Did not finish"
                  : exit === undefined
                    ? ""
                    : `exit ${exit}`}
        </span>
      </div>
      {(chunks.length > 0 || running) && (
        <pre
          ref={scroller}
          className="max-h-96 overflow-auto whitespace-pre-wrap break-words px-4 pb-3 font-mono text-[13px] leading-relaxed text-[var(--color-code-fg)]"
        >
          {body}
        </pre>
      )}
    </div>
  );
}

// Shell fences are notebook cells: the command is editable, and Run prints the
// output under that cell. Other fences stay read-only highlighted code.
export function CodeBlockClient({
  code,
  lang,
  shellTitle,
}: {
  code: string;
  lang: string;
  shellTitle?: string;
}) {
  const [copied, setCopied] = useState(false);
  const [draft, setDraft] = useState(code);
  const [running, setRunning] = useState(false);
  const [chunks, setChunks] = useState<OutputChunk[]>([]);
  const [exit, setExit] = useState<number | null | undefined>(undefined);
  const [failure, setFailure] = useState<string | null>(null);
  const [startedOnce, setStartedOnce] = useState(false);
  const runRef = useRef<AbortController | null>(null);
  const commandRef = useRef<HTMLTextAreaElement>(null);

  const isRef = REF_LANGS.includes(lang);
  const isCell = SHELL_LANGS.includes(lang) && !isRef;
  const label = isRef ? "reference" : lang || "code";
  const shownLabel = shellTitle ? `${label} · ${shellTitle}` : label;
  const edited = draft !== code;
  const canRun = hasCommand(draft);

  useEffect(() => {
    setDraft(code);
  }, [code]);

  useEffect(() => {
    const element = commandRef.current;
    if (!element) return;
    element.style.height = "0px";
    element.style.height = `${element.scrollHeight}px`;
  }, [draft, isCell]);

  async function runCell() {
    if (runRef.current) {
      runRef.current.abort();
      return;
    }
    if (!canRun) return;
    const command = draft;
    const controller = new AbortController();
    runRef.current = controller;
    setRunning(true);
    setStartedOnce(true);
    setChunks([]);
    setExit(undefined);
    setFailure(null);
    try {
      const response = await fetch("/api/lab-cell", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ command }),
        signal: controller.signal,
      });
      if (!response.ok || !response.body) {
        let message = "";
        try {
          message = (await response.json()).error ?? "";
        } catch {
          message = "";
        }
        setFailure(message || `The command request failed (${response.status}).`);
        return;
      }
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      while (true) {
        const step = await reader.read();
        if (step.done) break;
        buffer += decoder.decode(step.value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";
        const next: OutputChunk[] = [];
        for (const line of lines) {
          if (!line.trim()) continue;
          let event: {
            stream?: OutputChunk["stream"];
            text?: string;
            done?: boolean;
            exit?: number | null;
          };
          try {
            event = JSON.parse(line);
          } catch {
            continue;
          }
          if (event.done) setExit(event.exit ?? null);
          else if (event.stream && event.text)
            next.push({ stream: event.stream, text: event.text });
        }
        if (next.length) setChunks((current) => [...current, ...next]);
      }
    } catch (error) {
      setFailure(
        controller.signal.aborted
          ? "Stopped."
          : error instanceof Error
            ? error.message
            : "The command request failed.",
      );
    } finally {
      if (runRef.current === controller) runRef.current = null;
      setRunning(false);
    }
  }

  const grammar = hljsLang(lang);
  const [html, setHtml] = useState<string | null>(null);
  useEffect(() => {
    if (!grammar || isCell) {
      setHtml(null);
      return;
    }
    try {
      setHtml(hljs.highlight(code, { language: grammar }).value);
    } catch {
      setHtml(null);
    }
  }, [code, grammar, isCell]);

  const dotColor = isRef
    ? "#94a3b8"
    : isCell
      ? "#76b900"
      : grammar === "yaml"
        ? "#f59e0b"
        : grammar === "json"
          ? "#a78bfa"
          : "#64748b";

  return (
    <div className="group relative my-5 overflow-hidden rounded-xl border border-[var(--color-line)] bg-[var(--color-code-bg)] focus-within:border-[var(--color-kai-dim)]">
      <div className="flex items-center justify-between gap-2 border-b border-[var(--color-line)] bg-[color-mix(in_srgb,var(--color-fg)_5%,transparent)] px-3 py-1.5">
        <span className="inline-flex min-w-0 items-center gap-1.5 font-mono text-[11px] text-[var(--color-fg-mut)]">
          <span
            style={{
              width: 7,
              height: 7,
              borderRadius: 7,
              background: dotColor,
              display: "inline-block",
            }}
          />
          <span className="truncate">{shownLabel}</span>
        </span>
        <div className="flex shrink-0 gap-2">
          {isCell && (
            <button
              type="button"
              onClick={runCell}
              disabled={!running && !canRun}
              className="rounded border border-[var(--color-kai-dim)] px-2 py-0.5 text-[11px] font-semibold text-[var(--color-kai-bright)] hover:bg-[var(--color-panel)] disabled:cursor-not-allowed disabled:opacity-50"
              title="Run this command and show the output below"
            >
              {running ? "Stop" : "▶ Run"}
            </button>
          )}
          {isCell && edited && (
            <button
              type="button"
              onClick={() => setDraft(code)}
              className="rounded border border-[var(--color-line-2)] px-2 py-0.5 text-[11px] text-[var(--color-fg-mut)] hover:text-[var(--color-fg)]"
              title="Restore the lesson command"
            >
              Reset
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              navigator.clipboard?.writeText(isCell ? draft : code);
              setCopied(true);
              setTimeout(() => setCopied(false), 1400);
            }}
            className="rounded border border-[var(--color-line-2)] px-2 py-0.5 text-[11px] text-[var(--color-fg-mut)] hover:text-[var(--color-fg)]"
          >
            {copied ? "Copied ✓" : "Copy"}
          </button>
        </div>
      </div>
      {isCell ? (
        <textarea
          ref={commandRef}
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          spellCheck={false}
          autoCapitalize="off"
          autoCorrect="off"
          rows={Math.max(1, draft.split("\n").length)}
          aria-label={shellTitle ? `${shellTitle} command` : "Command"}
          className="block w-full resize-none overflow-hidden bg-transparent p-4 font-mono text-[13px] leading-relaxed text-[var(--color-code-fg)] outline-none"
        />
      ) : (
        <pre className="whitespace-pre-wrap break-words p-4 font-mono text-[13px] leading-relaxed">
          {html ? (
            <code
              className={`hljs language-${grammar}`}
              style={{ background: "transparent", padding: 0 }}
              dangerouslySetInnerHTML={{ __html: html }}
            />
          ) : (
            <code className="text-[var(--color-code-fg)]">{code}</code>
          )}
        </pre>
      )}
      {isCell && startedOnce && (
        <CellOutput chunks={chunks} running={running} failure={failure} exit={exit} />
      )}
    </div>
  );
}
