import type { ReactNode } from "react";
import { ArrowDown, ChartNoAxesCombined, Cpu, Settings2, Workflow, type LucideIcon } from "lucide-react";

function ComponentCard({ icon: Icon, title, kind, children }: {
  icon: LucideIcon;
  title: string;
  kind: string;
  children: ReactNode;
}) {
  return (
    <div className="rounded-lg border border-[var(--color-line-2)] bg-[var(--color-panel)] p-4">
      <div className="flex items-center gap-2 font-semibold text-[var(--color-fg)]">
        <Icon size={20} aria-hidden="true" className="shrink-0 text-[var(--color-kai-bright)]" />
        {title}
      </div>
      <div className="mt-1 text-xs text-[var(--color-fg-mut)]">{kind}</div>
      <p className="mb-0 mt-3 text-sm leading-relaxed text-[var(--color-fg-dim)]">{children}</p>
    </div>
  );
}

export function GpuFractioningArchitecture() {
  return (
    <figure aria-label="GPU Fractioning Operator: the controller reconciles GpuFractioningConfig and manages the mpsd and fractiond DaemonSets. metricsd runs alongside fractiond as a sidecar."
      className="not-prose my-7 rounded-2xl border border-[var(--color-line)] bg-[var(--color-bg-2)] p-4 sm:p-6">
      <figcaption className="mb-5">
        <div className="text-xs font-semibold uppercase tracking-wider text-[var(--color-kai-bright)]">GPU Fractioning Operator</div>
        <div className="mt-1 text-xl font-bold text-[var(--color-fg)]">From configuration to node enforcement</div>
        <p className="mb-0 mt-2 text-sm text-[var(--color-fg-dim)]">One controller manages the components on selected GPU nodes.</p>
      </figcaption>

      <div className="mx-auto max-w-md">
        <ComponentCard icon={Settings2} title="Controller" kind="Deployment">
          Reconciles GpuFractioningConfig and manages the node DaemonSets.
        </ComponentCard>
      </div>
      <div className="flex flex-col items-center gap-1 py-4 text-center text-xs text-[var(--color-fg-mut)]">
        <ArrowDown size={22} aria-hidden="true" className="text-[var(--color-kai-bright)]" />
        deploys and reconciles both DaemonSets
      </div>

      <div className="rounded-xl border-2 border-[var(--color-kai-dim)] bg-[var(--color-bg)] p-3 sm:p-4">
        <div className="mb-4 flex items-center gap-2 text-sm font-semibold text-[var(--color-fg)]">
          <Cpu size={18} aria-hidden="true" className="text-[var(--color-kai-bright)]" />
          Selected physical GPU nodes
        </div>
        <div className="grid items-start gap-4 sm:grid-cols-2">
          <ComponentCard icon={Cpu} title="mpsd" kind="DaemonSet">
            Runs the per-node MPS control daemon with GPU memory accounting enabled.
          </ComponentCard>
          <div className="rounded-xl border border-[var(--color-line-2)] p-3">
            <ComponentCard icon={Workflow} title="fractiond" kind="DaemonSet · NRI plugin">
              Injects GPU memory limits before the container process starts.
            </ComponentCard>
            <div className="my-3 border-l-2 border-[var(--color-kai)] pl-3">
              <ComponentCard icon={ChartNoAxesCombined} title="metricsd" kind="Sidecar in the fractiond Pod">
                Exports per-pod GPU memory and utilization metrics.
              </ComponentCard>
            </div>
          </div>
        </div>
      </div>
      <p className="mb-0 mt-4 text-xs leading-relaxed text-[var(--color-fg-mut)]">
        Adapted from the upstream{" "}
        <a href="https://github.com/kai-scheduler/gpu-fractioning#architecture" className="text-[var(--color-kai-bright)] underline underline-offset-2">GPU Fractioning Operator architecture</a>.
        {" "}Layout and colors follow this workshop; component relationships follow the source diagram.
      </p>
    </figure>
  );
}
