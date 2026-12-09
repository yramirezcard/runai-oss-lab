import type { CSSProperties } from "react";

const strategies = [
  {
    name: "Fair Share Reclaim",
    tone: "var(--tone-green)",
    requester: "Below fair-share",
    victim: "Above fair-share",
    points: [
      "Fair-share is computed from quota, active demand, hierarchy, priority, and weight.",
      "Use it when a queue already holds its guaranteed quota, while another queue is still entitled to more.",
      "The victim is eligible because it is above the share it currently deserves, not because it is busy.",
    ],
  },
  {
    name: "Quota Reclaim",
    tone: "var(--tone-amber)",
    requester: "Below quota",
    victim: "Above quota",
    points: [
      "Protects each queue's guaranteed floor.",
      "This check comes before the scheduler balances the finer fair-share differences.",
    ],
  },
];

export function ReclaimStrategies() {
  return (
    <div className="not-prose my-6 grid gap-4 md:grid-cols-2">
      {strategies.map(({ name, tone, requester, victim, points }) => (
        <div
          key={name}
          style={{ "--tone": tone } as CSSProperties}
          className="rounded-xl border border-l-[3px] border-[var(--color-line)] border-l-[var(--tone)] bg-[var(--color-panel)] p-5"
        >
          <p className="text-xs font-semibold uppercase tracking-wider text-[var(--tone)]">{name}</p>
          <div className="mt-4 grid gap-2 text-sm">
            <div className="rounded-lg border border-[var(--color-line)] bg-[var(--color-bg)] px-3 py-2">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--color-fg-mut)]">Requester</div>
              <div className="font-medium text-[var(--color-fg)]">{requester}</div>
            </div>
            <div className="px-1 text-xs text-[var(--color-fg-mut)]">can evict a workload from</div>
            <div className="rounded-lg border border-dashed border-[var(--color-line-2)] bg-[var(--color-bg)] px-3 py-2">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--color-fg-mut)]">Victim queue</div>
              <div className="font-medium text-[var(--color-fg)]">{victim}</div>
            </div>
          </div>
          <ul className="mt-4 list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-[var(--color-fg-dim)]">
            {points.map((point) => <li key={point}>{point}</li>)}
          </ul>
        </div>
      ))}
    </div>
  );
}
