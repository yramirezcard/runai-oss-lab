import hljs from "highlight.js/lib/core";
import json from "highlight.js/lib/languages/json";
import yaml from "highlight.js/lib/languages/yaml";

hljs.registerLanguage("yaml", yaml);
hljs.registerLanguage("json", json);

export type OutputKind = "yaml" | "json" | "table" | "text";

const OK = new Set([
  "Running",
  "Succeeded",
  "SUCCESS",
  "Completed",
  "Complete",
  "Ready",
  "True",
  "Active",
  "Bound",
  "Established",
  "Healthy",
]);
const BAD = new Set([
  "Failed",
  "Error",
  "CrashLoopBackOff",
  "ImagePullBackOff",
  "ErrImagePull",
  "CreateContainerConfigError",
  "False",
  "NotReady",
  "Evicted",
  "OOMKilled",
  "StartError",
  "Invalid",
]);
const WAIT = new Set([
  "Pending",
  "ContainerCreating",
  "PodInitializing",
  "Terminating",
  "Progressing",
  "Unknown",
]);

function escapeHtml(text: string) {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function stripAnsi(text: string) {
  return text.replace(/\u001b\[[0-9;]*m/g, "");
}

function colorize(text: string, language: "yaml" | "json") {
  try {
    return hljs.highlight(text, { language, ignoreIllegals: true }).value;
  } catch {
    return escapeHtml(text);
  }
}

function isJsonDocument(text: string) {
  const trimmed = text.trim();
  if (!trimmed || (trimmed[0] !== "{" && trimmed[0] !== "[")) return false;
  try {
    const value = JSON.parse(trimmed);
    return value !== null && typeof value === "object";
  } catch {
    return false;
  }
}

function isYamlKeyLine(line: string) {
  return (
    /^\s*(?:---|\.\.\.)\s*$/.test(line) ||
    /^\s*-\s+\S/.test(line) ||
    /^\s*[A-Za-z_][\w./-]*:\s*(\S.*)?$/.test(line)
  );
}

function yamlRatio(text: string) {
  const lines = text.split("\n").filter((line) => line.trim());
  if (!lines.length) return 0;
  const hits = lines.filter(isYamlKeyLine).length;
  return hits / lines.length;
}

function indentOf(line: string) {
  return /^ */.exec(line)?.[0].length ?? 0;
}

function tokenClass(token: string, colorNumbers: boolean) {
  const bare = token.replace(/^[("']+|[)"',:]+$/g, "");
  if (OK.has(bare)) return "cell-status-ok";
  if (BAD.has(bare)) return "cell-status-bad";
  if (WAIT.has(bare)) return "cell-status-wait";
  const ratio = /^(\d+)\/(\d+)$/.exec(bare);
  if (ratio) {
    const got = Number(ratio[1]);
    const want = Number(ratio[2]);
    if (want === 0) return null;
    return got === want ? "cell-status-ok" : "cell-status-wait";
  }
  if (colorNumbers && /^-?\d+(?:\.\d+)?%?$/.test(bare)) return "hljs-number";
  return null;
}

function colorTokens(text: string, colorNumbers = false) {
  return text
    .split(/(\s+)/)
    .map((part) => {
      if (!part || /^\s+$/.test(part)) return escapeHtml(part);
      const cls = tokenClass(part, colorNumbers);
      const escaped = escapeHtml(part);
      return cls ? `<span class="${cls}">${escaped}</span>` : escaped;
    })
    .join("");
}

function isBoxRule(line: string) {
  return /[┌┐└┘├┤┬┴┼─│╭╮╯╰═║]/.test(line) && !/[A-Za-z]/.test(line);
}

function headerColumns(line: string) {
  return line
    .trim()
    .split(/\s{2,}/)
    .filter(Boolean);
}

function isHeaderCell(cell: string) {
  return /^[A-Za-z][A-Za-z0-9 ._%()/+-]{0,48}$/.test(cell);
}

function isTable(text: string) {
  const lines = text.split("\n").filter((line) => line.trim());
  if (lines.length < 2) return false;
  const columns = headerColumns(lines[0]);
  if (columns.length >= 2 && columns.every(isHeaderCell) && !lines[0].includes(":")) {
    const next = lines[1].trim();
    if (isBoxRule(next)) return true;
    return headerColumns(next).length >= 2 || next.split(/\s+/).length >= 2;
  }
  if (/^[A-Z][A-Z0-9_./%()+-]*$/.test(lines[0].trim()) && !isYamlKeyLine(lines[1]))
    return true;
  return false;
}

function colorizeTable(text: string) {
  let headerDone = false;
  return text
    .split("\n")
    .map((line) => {
      if (!headerDone && line.trim()) {
        headerDone = true;
        return `<span class="hljs-title">${escapeHtml(line)}</span>`;
      }
      if (isBoxRule(line)) return escapeHtml(line);
      return colorTokens(line, true);
    })
    .join("\n");
}

function consumeJson(lines: string[], start: number) {
  let depth = 0;
  let inString = false;
  let escape = false;
  let seen = false;
  for (let i = start; i < lines.length; i++) {
    for (const ch of lines[i]) {
      if (inString) {
        if (escape) escape = false;
        else if (ch === "\\") escape = true;
        else if (ch === '"') inString = false;
        continue;
      }
      if (ch === '"') inString = true;
      else if (ch === "{" || ch === "[") {
        depth += 1;
        seen = true;
      } else if (ch === "}" || ch === "]") depth -= 1;
    }
    if (seen && depth <= 0) return i + 1;
  }
  return lines.length;
}

function colorValue(raw: string) {
  const bare = raw.replace(/^["']|["']$/g, "");
  const cls = tokenClass(bare, true) ?? "hljs-string";
  return `<span class="${cls}">${escapeHtml(raw)}</span>`;
}

function isLooseField(line: string) {
  return (
    /^[A-Za-z][^:\n]{0,48}:\s+\S/.test(line) &&
    !/https?:\/\//.test(line)
  );
}

function colorField(line: string) {
  const match = /^(\s*)([^:]+):(\s*)(.*)$/.exec(line);
  if (!match) return colorPlainLine(line);
  const valueClass = tokenClass(match[4].trim(), true) ?? "hljs-string";
  return `${escapeHtml(match[1])}<span class="hljs-attr">${escapeHtml(match[2])}:</span>${escapeHtml(match[3])}<span class="${valueClass}">${escapeHtml(match[4])}</span>`;
}

function isCsvLine(line: string) {
  if (!line.trim() || line.includes("=") || line.includes("\t")) return false;
  const cells = line.split(",");
  return cells.length >= 2 && cells.every((cell) => cell.trim().length > 0);
}

function isTsvLine(line: string) {
  if (!line.includes("\t")) return false;
  return line.split("\t").filter((cell) => cell.trim()).length >= 2;
}

function colorCsvCell(cell: string) {
  const status = tokenClass(cell.trim(), true);
  if (status) return `<span class="${status}">${escapeHtml(cell)}</span>`;
  const match = /^(\s*)(-?\d+(?:\.\d+)?)(.*)$/.exec(cell);
  if (match) {
    return `${escapeHtml(match[1])}<span class="hljs-number">${match[2]}</span>${escapeHtml(match[3])}`;
  }
  return escapeHtml(cell);
}

function colorSeparatedLine(line: string, separator: "," | "\t", header: boolean) {
  if (header) return `<span class="hljs-title">${escapeHtml(line)}</span>`;
  const cells = line.split(separator);
  return cells
    .map((cell, index) => `${index ? separator : ""}${colorCsvCell(cell)}`)
    .join("");
}

function looksLikeHeader(line: string, separator: "," | "\t") {
  return line.split(separator).every((cell) => {
    const trimmed = cell.trim();
    return trimmed.length > 0 && /^[A-Za-z]/.test(trimmed) && !/^-?\d/.test(trimmed);
  });
}

function colorPlainLine(line: string) {
  if (!line) return "";
  const re = /(^|\s)([A-Za-z_][\w.-]*)(=)("[^"]*"|'[^']*'|\S+)/g;
  let html = "";
  let last = 0;
  for (const match of line.matchAll(re)) {
    const index = match.index ?? 0;
    html += colorTokens(line.slice(last, index + match[1].length));
    html += `<span class="hljs-attr">${escapeHtml(match[2])}</span>${match[3]}${colorValue(match[4])}`;
    last = index + match[0].length;
  }
  html += colorTokens(line.slice(last));
  return html;
}

function colorizeMixed(text: string) {
  const lines = text.split("\n");
  const parts: string[] = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();
    if (trimmed.startsWith("{") || trimmed.startsWith("[")) {
      const end = consumeJson(lines, i);
      const block = lines.slice(i, end).join("\n");
      const jsonLike = isJsonDocument(block.trim()) || /"[^"\n]+"\s*:/.test(block);
      parts.push(jsonLike ? colorize(block, "json") : colorPlainLine(block));
      i = end;
      continue;
    }
    if (isLooseField(line) && !isYamlKeyLine(line)) {
      parts.push(colorField(line));
      i += 1;
      continue;
    }
    if (isYamlKeyLine(line)) {
      const base = indentOf(line);
      let end = i + 1;
      while (end < lines.length) {
        const next = lines[end];
        if (!next.trim()) {
          const after = lines[end + 1];
          if (
            after !== undefined &&
            (isYamlKeyLine(after) || (after.trim() !== "" && indentOf(after) > base))
          ) {
            end += 1;
            continue;
          }
          break;
        }
        if (isYamlKeyLine(next) || indentOf(next) > base) {
          end += 1;
          continue;
        }
        break;
      }
      parts.push(colorize(lines.slice(i, end).join("\n"), "yaml"));
      i = end;
      continue;
    }
    if (isCsvLine(line) || isTsvLine(line)) {
      const separator = isTsvLine(line) ? "\t" : ",";
      const match = separator === "\t" ? isTsvLine : isCsvLine;
      let end = i + 1;
      while (end < lines.length && match(lines[end])) end += 1;
      const block = lines.slice(i, end);
      const header = looksLikeHeader(block[0], separator);
      parts.push(
        block
          .map((row, index) => colorSeparatedLine(row, separator, header && index === 0))
          .join("\n"),
      );
      i = end;
      continue;
    }
    parts.push(colorPlainLine(line));
    i += 1;
  }
  return parts.join("\n");
}

// Cell stdout is plain text (the cell is not a terminal). Color it with the same
// token scheme as fenced YAML and JSON, and tint tables, statuses, and key=value lines.
export function highlightCellOutput(text: string): { html: string; kind: OutputKind } {
  const clean = stripAnsi(text);
  if (!clean.trim()) return { html: escapeHtml(clean), kind: "text" };
  const trimmed = clean.trim();
  if (isJsonDocument(trimmed)) return { html: colorize(clean, "json"), kind: "json" };
  if (yamlRatio(clean) >= 0.72) return { html: colorize(clean, "yaml"), kind: "yaml" };
  if (isTable(clean)) return { html: colorizeTable(clean), kind: "table" };
  if (/^-?\d+(?:\.\d+)?$/.test(trimmed)) {
    return {
      html: clean.replace(trimmed, `<span class="hljs-number">${trimmed}</span>`),
      kind: "text",
    };
  }
  return { html: colorizeMixed(clean), kind: "text" };
}
