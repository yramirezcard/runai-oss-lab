// Diagram adapted from slide 18, NVIDIA Run:ai Open Source Field Enablement:
// https://docs.google.com/presentation/d/1fyTG79amrxS31W73KK5bI50kunNPgV5kTYQRv2LS-DQ/edit?slide=id.h12f9ff8b1f6bb8e_20_6408
// The slide's illustrative YAML is rendered as a conceptual summary, not a CRD manifest.
export function WorkloadMapContract() {
  const rows = [84, 164, 244, 324];
  const tools = ["Schedulers", "Observability", "Policy engines", "Cost systems"];

  return (
    <figure className="not-prose my-7 rounded-2xl border border-[var(--color-line)] bg-[var(--color-bg-2)] p-4 sm:p-6">
      <figcaption className="mb-5 text-lg font-bold text-[var(--color-fg)]">
        Describe once, operate everywhere
      </figcaption>
      <div
        className="overflow-x-auto rounded-xl"
        role="region"
        aria-label="Workload Map common contract diagram; scroll horizontally on small screens"
        tabIndex={0}
      >
        <svg
          viewBox="0 0 920 390"
          className="w-full min-w-[720px]"
          role="img"
          aria-label="Four workload types connect to one Workload Map description. Schedulers, observability, policy engines, and cost systems use that shared description instead of separate integrations. The slide's conceptual example describes one leader, eight workers, and gang scheduling."
        >
          <text x="70" y="30" fontSize="12" fontWeight="700" fill="var(--color-fg-mut)">WORKLOADS</text>
          <text x="450" y="30" textAnchor="middle" fontSize="12" fontWeight="700" fill="var(--color-kai-bright)">DESCRIBE ONCE</text>
          <text x="730" y="30" fontSize="12" fontWeight="700" fill="var(--color-fg-mut)">TOOLS</text>

          <g stroke="var(--color-kai)" strokeWidth="1.5" fill="none">
            {rows.map((y) => (
              <g key={y}>
                <path d={`M100 ${y} L310 204`} />
                <path d={`M590 204 L730 ${y}`} />
              </g>
            ))}
          </g>

          {rows.map((y) => (
            <rect key={y} x="70" y={y - 14} width="28" height="28" rx="4" fill="var(--color-fg)" />
          ))}

          <rect x="310" y="84" width="280" height="240" rx="12" fill="var(--color-panel)" stroke="var(--color-kai-bright)" strokeWidth="1.6" />
          <text x="450" y="122" textAnchor="middle" fontSize="20" fontWeight="700" fill="var(--color-kai-bright)">Workload Map</text>
          <text x="450" y="147" textAnchor="middle" fontSize="12" fill="var(--color-fg-mut)">One shared description</text>
          <path d="M334 164 H566" stroke="var(--color-kai-dim)" />
          <text x="334" y="194" fontSize="12" fill="var(--color-fg-mut)">EXAMPLE STRUCTURE</text>
          <text x="334" y="225" fontSize="15" fill="var(--color-fg)">Leader</text>
          <text x="566" y="225" textAnchor="end" fontSize="15" fontWeight="700" fill="var(--color-kai-bright)">1</text>
          <text x="334" y="254" fontSize="15" fill="var(--color-fg)">Workers</text>
          <text x="566" y="254" textAnchor="end" fontSize="15" fontWeight="700" fill="var(--color-kai-bright)">8</text>
          <text x="334" y="292" fontSize="14" fill="var(--color-fg-dim)">Gang scheduling</text>
          <text x="566" y="292" textAnchor="end" fontSize="14" fontWeight="700" fill="var(--color-kai-bright)">true</text>

          {tools.map((tool, index) => (
            <g key={tool}>
              <circle cx="744" cy={rows[index]} r="14" fill="var(--color-panel)" stroke="var(--color-kai)" strokeWidth="1.6" />
              <text x="770" y={rows[index] + 5} fontSize="15" fill="var(--color-fg)">{tool}</text>
            </g>
          ))}
        </svg>
      </div>
      <p className="mb-0 mt-3 text-center text-sm text-[var(--color-fg-dim)]">
        <strong className="font-semibold text-[var(--color-kai-bright)]">One description</strong> replaces the point-to-point wiring.
      </p>
      <p className="mb-0 mt-2 text-center text-sm text-[var(--color-fg-mut)]">
        Add a tool or a workload type without touching the others.
      </p>
    </figure>
  );
}
