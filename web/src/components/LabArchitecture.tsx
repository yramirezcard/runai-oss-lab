import {
  ArrowDown,
  Cpu,
  Globe,
  Gpu,
  Monitor,
  Server,
  TerminalSquare,
} from "lucide-react";

const cpuNodes = [
  "lab-control-plane",
  "lab-worker-1",
  "lab-worker-2",
  "lab-worker-3",
];

export function LabArchitecture() {
  return (
    <figure
      aria-label="Workshop architecture: fake-gpu-operator on four k3d CPU nodes and the NVIDIA GPU Operator on lab-gpu-1"
      className="not-prose my-7 overflow-hidden rounded-2xl border border-[var(--color-line)] bg-[var(--color-bg-2)] p-4 sm:p-6"
    >
      <figcaption className="mb-5">
        <div className="text-xs font-semibold uppercase tracking-wider text-[var(--color-kai-bright)]">
          Your workshop architecture
        </div>
        <div className="mt-1 text-xl font-bold text-[var(--color-fg)]">
          One VM. Five k3d nodes. Two GPU operators.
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
            Linux host · one NVIDIA L4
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
          k3d runs five Kubernetes nodes as containers on this VM. Both GPU
          operators share that cluster and both register{" "}
          <span className="font-mono">nvidia.com/gpu</span>.
        </div>
        <div className="rounded-lg border border-[var(--color-line-2)] p-3 sm:p-4">
          <div className="mb-4 text-xs font-semibold uppercase tracking-wider text-[var(--color-fg-dim)]">
            One k3d cluster
          </div>
          <div className="grid gap-4 lg:grid-cols-2">
            <div className="rounded-lg border-l-4 border-[var(--color-kai)] bg-[var(--color-panel)] p-4">
              <div className="flex items-center gap-2 font-semibold text-[var(--color-fg)]">
                <Cpu
                  aria-hidden="true"
                  size={22}
                  className="text-[var(--color-kai-bright)]"
                />
                fake-gpu-operator
              </div>
              <p className="mb-0 mt-1 font-mono text-[11px] text-[var(--color-fg-mut)]">
                namespace lab-simulation
              </p>
              <p className="mb-3 mt-2 text-xs leading-relaxed text-[var(--color-fg-dim)]">
                Device plugin and status exporter select{" "}
                <span className="font-mono">workshop.runai.dev/compute=cpu</span>.
                They advertise eight fake H100s on each CPU node. Pods start
                and write logs. They do not run CUDA.
              </p>
              <div className="grid grid-cols-2 gap-2">
                {cpuNodes.map((name) => (
                  <div
                    key={name}
                    className="rounded border border-[var(--color-line-2)] bg-[var(--color-bg)] px-2 py-2"
                  >
                    <div className="font-mono text-[11px] text-[var(--color-fg)]">
                      {name}
                    </div>
                    <div className="mt-1 text-[11px] text-[var(--color-kai-bright)]">
                      8 fake H100s
                    </div>
                  </div>
                ))}
              </div>
              <ul className="mb-0 mt-3 space-y-1 font-mono text-[11px] leading-relaxed text-[var(--color-fg-mut)]">
                <li>workshop.runai.dev/compute=cpu</li>
                <li>runai/node-pool=fake-gpu</li>
                <li>nvidia.com/gpu.deploy.operands=false</li>
                <li>nvidia.com/gpu.present=true</li>
              </ul>
            </div>
            <div className="rounded-lg border-l-4 border-[var(--color-line-2)] bg-[var(--color-panel)] p-4">
              <div className="flex items-center gap-2 font-semibold text-[var(--color-fg)]">
                <Gpu
                  aria-hidden="true"
                  size={22}
                  className="text-[var(--color-kai-bright)]"
                />
                NVIDIA GPU Operator
              </div>
              <p className="mb-0 mt-1 font-mono text-[11px] text-[var(--color-fg-mut)]">
                namespace gpu-operator
              </p>
              <p className="mb-3 mt-2 text-xs leading-relaxed text-[var(--color-fg-dim)]">
                Toolkit, device plugin, and DCGM exporter run only on the
                physical node.{" "}
                <span className="font-mono">gpu.deploy.operands=false</span>{" "}
                keeps those DaemonSets off the CPU nodes. This node has the
                host L4 and can run CUDA and GPU fractions.
              </p>
              <div className="rounded border border-[var(--color-line-2)] bg-[var(--color-bg)] px-3 py-3">
                <div className="font-mono text-sm text-[var(--color-fg)]">
                  lab-gpu-1
                </div>
                <div className="mt-1 text-xs font-semibold text-[var(--color-kai-bright)]">
                  1 NVIDIA L4
                </div>
              </div>
              <ul className="mb-0 mt-3 space-y-1 font-mono text-[11px] leading-relaxed text-[var(--color-fg-mut)]">
                <li>workshop.runai.dev/compute=gpu</li>
                <li>runai/node-pool=real-gpu</li>
                <li>nvidia.com/gpu.product=NVIDIA-L4</li>
                <li>nvidia.com/gpu.present=true</li>
              </ul>
            </div>
          </div>
          <p className="mb-0 mt-4 text-xs leading-relaxed text-[var(--color-fg-dim)]">
            Run:ai keeps the two groups apart with node pools. The{" "}
            <span className="font-mono">fake-gpu</span> pool matches{" "}
            <span className="font-mono">compute=cpu</span>. The{" "}
            <span className="font-mono">real-gpu</span> pool matches{" "}
            <span className="font-mono">compute=gpu</span>. A whole fake
            GPU schedules onto a CPU node. A real or fractional GPU schedules
            onto <span className="font-mono">lab-gpu-1</span>.
          </p>
        </div>
      </div>
    </figure>
  );
}
