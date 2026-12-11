import { ArrowDown, ArrowLeft, ArrowRight, Database, Fingerprint, Globe, Monitor, TerminalSquare } from "lucide-react";

const panel = "rounded-xl border border-[var(--color-line-2)] bg-[var(--color-panel)] p-4";
const label = "text-sm font-semibold text-[var(--color-fg)]";

function Service({ children }: { children: React.ReactNode }) {
  return (
    <div className="rounded-lg border border-[var(--color-line-2)] bg-[var(--color-bg)] px-3 py-3 text-center text-sm text-[var(--color-fg-dim)]">
      {children}
    </div>
  );
}

export function PlatformComponents() {
  return (
    <figure
      aria-label="Run:ai system components: client interfaces, control plane, and cluster services"
      className="not-prose my-7 rounded-2xl border border-[var(--color-line)] bg-[var(--color-bg-2)] p-4 sm:p-6"
    >
      <figcaption className="mb-5 text-lg font-bold text-[var(--color-fg)]">
        One platform, two system components
      </figcaption>

      <div className="grid gap-3 sm:grid-cols-3">
        {[
          { Icon: Globe, title: "API", audience: "Integrations" },
          { Icon: Monitor, title: "Run:ai console", audience: "Administrators & researchers" },
          { Icon: TerminalSquare, title: "Run:ai CLI", audience: "Researchers" },
        ].map(({ Icon, title, audience }) => (
          <div key={title} className={`${panel} text-center`}>
            <Icon aria-hidden="true" size={22} className="mx-auto mb-2 text-[var(--color-kai-bright)]" />
            <div className={label}>{title}</div>
            <div className="mt-1 text-xs text-[var(--color-fg-mut)]">{audience}</div>
          </div>
        ))}
      </div>

      <div className="grid gap-2 py-4 text-center text-xs text-[var(--color-fg-mut)] sm:grid-cols-2">
        <div>
          <ArrowDown aria-hidden="true" size={20} className="mx-auto mb-1 text-[var(--color-kai-bright)]" />
          Management requests → API gateway
        </div>
        <div>
          <ArrowDown aria-hidden="true" size={20} className="mx-auto mb-1" strokeDasharray="3 3" />
          Console / CLI → researcher gateway for workload access
        </div>
      </div>

      <div className="grid items-stretch gap-3 xl:grid-cols-[1fr_9rem_1fr]">
        <div className="rounded-xl border-2 border-[var(--color-kai-dim)] bg-[var(--color-bg)] p-3 sm:p-4">
          <div className={label}>Run:ai control plane</div>
          <div className="mb-4 mt-1 text-xs text-[var(--color-fg-mut)]">On Kubernetes · lab namespace: runai-backend</div>
          <div className="mb-3 rounded-lg border border-[var(--color-kai-dim)] bg-[var(--color-panel)] p-3 text-center text-sm font-semibold text-[var(--color-kai-bright)]">
            API gateway
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            <Service>Resource management</Service>
            <Service>Monitoring & analytics</Service>
            <Service>Identity & access management (IAM)</Service>
            <Service>
              <Database aria-hidden="true" size={18} className="mx-auto mb-1" />
              Storage: metrics, business objects, identity
            </Service>
          </div>
          <div className="mt-3 flex items-center justify-center gap-2 border-t border-[var(--color-line)] pt-3 text-xs text-[var(--color-fg-mut)]">
            <Fingerprint aria-hidden="true" size={18} />
            IAM ↔ identity provider
          </div>
        </div>

        <div className="flex flex-col items-center justify-center gap-2 py-2 text-center text-xs leading-relaxed text-[var(--color-fg-mut)]">
          <ArrowLeft aria-hidden="true" size={28} className="hidden text-[var(--color-kai-bright)] xl:block" />
          <ArrowDown aria-hidden="true" size={24} className="rotate-180 text-[var(--color-kai-bright)] xl:hidden" />
          <span>Cluster-initiated HTTPS sync</span>
          <span>Business objects & operational metrics</span>
        </div>

        <div className="rounded-xl border-2 border-[var(--color-line-2)] bg-[var(--color-bg)] p-3 sm:p-4">
          <div className={label}>Run:ai cluster</div>
          <div className="mb-4 mt-1 text-xs text-[var(--color-fg-mut)]">On Kubernetes · lab namespace: runai</div>
          <div className="grid gap-2 sm:grid-cols-2">
            <Service>Researcher gateway</Service>
            <Service>Workload management</Service>
            <Service>Scheduling</Service>
            <Service>Metrics aggregation</Service>
          </div>
          <div className="flex items-center justify-center gap-2 py-3 text-xs text-[var(--color-fg-mut)]">
            Sync <ArrowLeft aria-hidden="true" size={16} /> metadata & metrics
          </div>
          <div className="rounded-lg border border-[var(--color-kai-dim)] bg-[var(--color-panel)] p-3 text-center text-sm text-[var(--color-fg-dim)]">
            Workloads <ArrowRight aria-hidden="true" size={16} className="mx-1 inline" /> GPU · CPU · shared storage
            <div className="mt-1 text-xs text-[var(--color-fg-mut)]">Customer code, models & datasets stay here</div>
          </div>
        </div>
      </div>

      <p className="mb-0 mt-4 text-xs leading-relaxed text-[var(--color-fg-mut)]">
        Logical separation shown above. In this lab, both components share one Kubernetes cluster.
        CPU nodes advertise fake GPUs and still run pods. CUDA runs on the physical GPU node.
      </p>
    </figure>
  );
}
