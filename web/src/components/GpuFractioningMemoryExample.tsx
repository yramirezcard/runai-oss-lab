// Illustration source: GPU Fractioning Operator, slide 2.
// https://docs.google.com/presentation/d/1zibwgM7-mLjuAdFNi9PN0th8oyCjJPQ38smnqAf5VbA/edit?slide=id.g3fb8746d84c_0_1091
const examples = [
  { title: "Interactive terminal session", used: 8, idle: 72 },
  { title: "Model kept warm for fast response", used: 4, burst: 28 },
  { title: "Small inference service", used: 26, idle: 54 },
  { title: "Model sharded across a node", used: 50, idle: 30 },
];

export function GpuFractioningMemoryExample() {
  return (
    <figure className="not-prose my-7 rounded-2xl border border-[var(--color-line)] bg-[var(--color-bg-2)] p-4 sm:p-6">
      <figcaption className="mb-5">
        <div className="text-xs font-semibold uppercase tracking-wider text-[var(--color-kai-bright)]">The sharing problem</div>
        <div className="mt-1 text-xl font-bold text-[var(--color-fg)]">Most workloads do not fill a GPU</div>
        <p className="mb-0 mt-2 text-sm text-[var(--color-fg-dim)]">Each column represents an 80 GB GPU. Workloads leave memory unused, and demand can change.</p>
      </figcaption>
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {examples.map(({ title, used, idle, burst }) => (
          <div key={title} className="rounded-xl border border-[var(--color-line-2)] bg-[var(--color-panel)] p-3">
            <div className="min-h-20 text-sm font-semibold text-[var(--color-fg)]">{title}</div>
            <div role="img" aria-label={`${used} GB used of 80 GB${burst ? `, bursts to ${burst} GB` : `, ${idle} GB idle`}`} className="relative mx-auto flex h-56 w-full max-w-36 flex-col justify-end overflow-hidden rounded-lg border border-[var(--color-line-2)] bg-[var(--color-bg)]">
              {idle !== undefined && <span className="absolute inset-x-0 top-3 text-center text-xs text-[var(--color-fg-dim)]">{idle} GB idle</span>}
              {burst && <div className="absolute inset-x-0 bottom-0 border-t-2 border-dashed border-[var(--color-kai-bright)] bg-[var(--color-chip-bg)]" style={{ height: `${burst / 80 * 100}%` }}><span className="absolute inset-x-0 -top-10 text-center text-xs text-[var(--color-fg-dim)]">bursts to<br />{burst} GB</span></div>}
              <div className="relative flex min-h-6 items-center justify-center bg-[var(--color-kai)] text-xs font-semibold text-black" style={{ height: `${used / 80 * 100}%` }}>{used} GB</div>
            </div>
            <div className="mt-2 text-center text-xs text-[var(--color-fg-mut)]">80 GB</div>
          </div>
        ))}
      </div>
    </figure>
  );
}
