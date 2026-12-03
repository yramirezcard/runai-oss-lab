import {
  ArrowDown,
  Box,
  Cpu,
  Globe,
  Monitor,
  Server,
  TerminalSquare,
} from "lucide-react";

export function LabArchitecture() {
  return (
    <figure
      aria-label="Workshop architecture: four k3d nodes that run pods and three KWOK nodes that only accept a schedule"
      className="not-prose my-7 overflow-hidden rounded-2xl border border-[var(--color-line)] bg-[var(--color-bg-2)] p-4 sm:p-6"
    >
      <figcaption className="mb-5">
        <div className="text-xs font-semibold uppercase tracking-wider text-[var(--color-kai-bright)]">
          Your workshop architecture
        </div>
        <div className="mt-1 text-xl font-bold text-[var(--color-fg)]">
          One VM. Four k3d nodes plus three KWOK nodes.
        </div>
      </figcaption>
      <div className="mx-auto max-w-xl rounded-xl border border-[var(--color-line-2)] bg-[var(--color-panel)] p-4 text-center">
        <Monitor
          aria-hidden="true"
          size={26}
          className="mx-auto mb-2 text-[var(--color-kai-bright)]"
        />
        <div className="font-semibold text-[var(--color-fg)]">Your browser</div>
        <p className="mb-0 mt-1 text-sm text-[var(--color-fg-dim)]">
          Read the course, run commands, and open the Run:ai console.
        </p>
      </div>
      <div className="grid grid-cols-2 gap-3 py-3 text-center text-xs text-[var(--color-fg-mut)]">
        <div>
          <ArrowDown aria-hidden="true" size={20} className="mx-auto mb-1" />
          HTTP + terminal WebSockets
        </div>
        <div>
          <ArrowDown aria-hidden="true" size={20} className="mx-auto mb-1" />
          HTTPS
        </div>
      </div>
      <div className="rounded-xl border-2 border-[var(--color-kai-dim)] bg-[var(--color-bg)] p-3 sm:p-5">
        <div className="mb-4 flex items-center gap-2 text-sm font-semibold text-[var(--color-fg)]">
          <Server
            aria-hidden="true"
            size={18}
            className="text-[var(--color-kai-bright)]"
          />
          Brev VM
          <span className="ml-auto text-xs font-normal text-[var(--color-fg-mut)]">
            Linux host
          </span>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="rounded-lg border border-[var(--color-line)] bg-[var(--color-panel)] p-4">
            <TerminalSquare
              aria-hidden="true"
              size={21}
              className="mb-2 text-[var(--color-kai-bright)]"
            />
            <div className="font-semibold text-[var(--color-fg)]">
              Workshop UI{" "}
              <span className="font-mono text-sm text-[var(--color-kai-bright)]">
                :3000
              </span>
            </div>
            <p className="mb-0 mt-1 text-xs leading-relaxed text-[var(--color-fg-dim)]">
              Host service with lessons and real Bash sessions. Available before
              Run:ai installation.
            </p>
          </div>
          <div className="rounded-lg border border-dashed border-[var(--color-line-2)] bg-[var(--color-panel)] p-4">
            <Globe
              aria-hidden="true"
              size={21}
              className="mb-2 text-[var(--color-kai-bright)]"
            />
            <div className="font-semibold text-[var(--color-fg)]">
              Run:ai UI{" "}
              <span className="font-mono text-sm text-[var(--color-kai-bright)]">
                :443
              </span>
            </div>
            <p className="mb-0 mt-1 text-xs leading-relaxed text-[var(--color-fg-dim)]">
              HTTPS through the Kubernetes Gateway. Available once the platform
              has been installed.
            </p>
          </div>
        </div>
        <div className="py-3 text-center text-xs text-[var(--color-fg-mut)]">
          <ArrowDown aria-hidden="true" size={20} className="mx-auto mb-1" />
          The shell uses kubectl to inspect this cluster; the Run:ai UI manages
          it after installation.
        </div>
        <div className="rounded-lg border border-[var(--color-line-2)] p-3 sm:p-4">
          <div className="mb-4 text-xs font-semibold uppercase tracking-wider text-[var(--color-fg-dim)]">
            Kubernetes · four k3d nodes, three KWOK nodes
          </div>
          <div className="grid gap-4 lg:grid-cols-2">
            <div className="rounded-lg border-l-4 border-[var(--color-kai)] bg-[var(--color-panel)] p-4">
              <div className="flex items-center gap-2 font-semibold text-[var(--color-fg)]">
                <Cpu
                  aria-hidden="true"
                  size={22}
                  className="text-[var(--color-kai-bright)]"
                />
                4 k3d nodes
              </div>
              <div className="mt-2 text-sm font-semibold text-[var(--color-kai-bright)]">
                lab-control-plane, lab-worker-1, lab-worker-2, lab-worker-3
              </div>
              <p className="mb-0 mt-2 text-xs leading-relaxed text-[var(--color-fg-dim)]">
                Real kubelets. Each advertises eight fake GPUs. A pod scheduled
                here starts, and its logs come from the container. Labeled
                workshop.runai.dev/compute=real.
              </p>
            </div>
            <div className="rounded-lg border border-dashed border-[var(--color-line-2)] bg-[var(--color-panel)] p-4">
              <div className="flex items-center gap-2 font-semibold text-[var(--color-fg)]">
                <Box
                  aria-hidden="true"
                  size={22}
                  className="text-[var(--color-fg-mut)]"
                />
                3 KWOK nodes
              </div>
              <div className="mt-2 grid grid-cols-3 gap-2 text-center">
                {[1, 2, 3].map((n) => (
                  <div
                    key={n}
                    className="rounded border border-[var(--color-line-2)] bg-[var(--color-bg)] px-1 py-2"
                  >
                    <div className="text-[11px] text-[var(--color-fg-mut)]">
                      simulated-gpu-{n}
                    </div>
                    <div className="mt-1 text-xs font-semibold text-[var(--color-fg)]">
                      3 simulated GPUs
                    </div>
                  </div>
                ))}
              </div>
              <p className="mb-0 mt-2 text-xs leading-relaxed text-[var(--color-fg-dim)]">
                Scheduling only. fake-gpu-operator advertises three GPUs on
                each node. A GPU pod can be placed here, and no container
                starts.
              </p>
            </div>
          </div>
        </div>
      </div>
      <p className="mb-0 mt-4 text-xs leading-relaxed text-[var(--color-fg-mut)]">
        The k3d nodes advertise 32 fake GPUs and can run those pods. The KWOK
        nodes add nine more for scheduling only. CUDA and GPU memory
        enforcement need a physical GPU.
      </p>
    </figure>
  );
}
