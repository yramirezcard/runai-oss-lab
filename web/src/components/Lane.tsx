import { Monitor, Terminal } from "lucide-react";
import type { ReactNode } from "react";

const lanes = {
  ui: { icon: Monitor, label: "via Web UI", color: "#5b8def" },
  cli: { icon: Terminal, label: "via runai CLI", color: "var(--color-kai-bright)" },
} as const;

// A lane marks where the following steps happen. It is not a heading, so it
// stays out of the "On this page" list.
export function Lane({ where, children }: { where: keyof typeof lanes; children: ReactNode }) {
  const lane = lanes[where] ?? lanes.ui;
  const Icon = lane.icon;
  return (
    <section
      aria-label={lane.label}
      className="my-6 rounded-xl border border-[var(--color-line)] bg-[var(--color-bg-2)] px-4 py-4 sm:px-5"
      style={{ borderLeft: `3px solid ${lane.color}` }}
    >
      <div className="mb-3 flex items-center gap-2 text-sm font-semibold" style={{ color: lane.color }}>
        <Icon size={16} aria-hidden="true" />
        {lane.label}
      </div>
      <div className="[&>:first-child]:mt-0 [&>*+*]:mt-[18px]">{children}</div>
    </section>
  );
}
