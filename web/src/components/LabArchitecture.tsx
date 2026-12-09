import type { LucideIcon } from "lucide-react";
import { ArrowDown, Container, Globe, Microchip, Monitor, Server } from "lucide-react";

type Tone = "neutral" | "green" | "amber" | "blue";

const toneBorder: Record<Tone, string> = {
  neutral: "border-[var(--color-line-2)]",
  green: "border-[var(--color-kai)]",
  amber: "border-[#f59e0b]",
  blue: "border-[#5b8def]",
};

const toneBg: Record<Tone, string> = {
  neutral: "bg-[var(--color-panel)]",
  green: "bg-[color-mix(in_srgb,var(--color-kai)_12%,var(--color-bg))]",
  amber: "bg-[color-mix(in_srgb,#f59e0b_14%,var(--color-bg))]",
  blue: "bg-[color-mix(in_srgb,#5b8def_12%,var(--color-bg))]",
};

const toneInk: Record<Tone, string> = {
  neutral: "text-[var(--color-fg-dim)]",
  green: "text-[var(--color-kai-bright)]",
  amber: "text-[#f59e0b] [[data-theme=light]_&]:text-[#9a3412]",
  blue: "text-[#7aa2f7] [[data-theme=light]_&]:text-[#1d4ed8]",
};

function Badge({ icon: Icon, tone }: { icon: LucideIcon; tone: Tone }) {
  return (
    <span
      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border ${toneBorder[tone]} ${toneBg[tone]} ${toneInk[tone]}`}
    >
      <Icon aria-hidden="true" size={16} />
    </span>
  );
}

function Kicker({ children, tone }: { children: string; tone: Tone }) {
  return (
    <div className={`text-[10px] font-semibold uppercase tracking-[0.14em] ${toneInk[tone]}`}>
      {children}
    </div>
  );
}

function HostCard({
  icon,
  title,
  lines,
}: {
  icon: LucideIcon;
  title: string;
  lines: string[];
}) {
  return (
    <div className={`min-w-0 rounded-lg border p-3 ${toneBorder.neutral} ${toneBg.neutral}`}>
      <div className="flex items-start gap-2.5">
        <Badge icon={icon} tone="neutral" />
        <div className="min-w-0">
          <div className="text-sm font-semibold text-[var(--color-fg)]">{title}</div>
          {lines.map((line) => (
            <p key={line} className="mt-0.5 text-xs leading-relaxed text-[var(--color-fg-mut)]">
              {line}
            </p>
          ))}
        </div>
      </div>
    </div>
  );
}

function NodeCard({
  name,
  role,
  container,
  labels = [],
  gpus,
  tone,
}: {
  name: string;
  role: string;
  container: string;
  labels?: string[];
  gpus: string;
  tone: Tone;
}) {
  return (
    <div className={`min-w-0 rounded-lg border px-3 py-2.5 ${toneBorder[tone]} bg-[var(--color-bg)]`}>
      <div className="text-sm font-semibold text-[var(--color-fg)]">{name}</div>
      <p className="mt-0.5 text-xs text-[var(--color-fg-dim)]">{role}</p>
      <p className="mt-1 font-mono text-[11px] leading-snug text-[var(--color-fg-mut)]">{container}</p>
      {labels.length > 0 && (
        <ul className="mt-1.5 flex list-none flex-col gap-0.5 p-0">
          {labels.map((label) => (
            <li key={label} className="break-all font-mono text-[11px] leading-snug text-[var(--color-fg-dim)]">
              {label}
            </li>
          ))}
        </ul>
      )}
      <p className={`mt-1.5 text-xs font-semibold ${toneInk[tone]}`}>{gpus}</p>
    </div>
  );
}

function NamespaceCard({
  name,
  title,
  lines,
  tone = "blue",
}: {
  name: string;
  title: string;
  lines: string[];
  tone?: Tone;
}) {
  return (
    <div className={`min-w-0 rounded-lg border p-3 ${toneBorder[tone]} bg-[var(--color-bg)]`}>
      <Kicker tone={tone}>{`namespace ${name}`}</Kicker>
      <div className="mt-1.5 text-sm font-semibold text-[var(--color-fg)]">{title}</div>
      {lines.map((line) => (
        <p key={line} className="mt-0.5 text-xs leading-relaxed text-[var(--color-fg-mut)]">
          {line}
        </p>
      ))}
    </div>
  );
}

const cpuNodes = [
  {
    name: "lab-control-plane",
    role: "server · ServiceLB",
    container: "k3d-runai-oss-lab-server-0",
  },
  {
    name: "lab-worker-1",
    role: "agent",
    container: "k3d-runai-oss-lab-agent-0",
  },
  {
    name: "lab-worker-2",
    role: "agent",
    container: "k3d-runai-oss-lab-agent-1",
  },
  {
    name: "lab-worker-3",
    role: "agent",
    container: "k3d-runai-oss-lab-agent-2",
  },
];

const cpuNodeLabels = ["workshop.runai.dev/compute=cpu", "nvidia.com/gpu.deploy.operands=false"];

const gpuNodeLabels = ["workshop.runai.dev/compute=gpu", "nvidia.com/gpu.deploy.*=true"];

const platform = [
  {
    name: "runai-backend",
    title: "Run:ai control plane 3.0.26",
    lines: ["Projects, access, and the API", "Runs on compute=cpu"],
  },
  {
    name: "runai",
    title: "Run:ai cluster 3.0.26",
    lines: [
      "Scheduling and workloads on the CPU nodes",
      "runai-gateway · class kgateway · port 443",
      "fractiond and mpsd DaemonSets on lab-gpu-1",
    ],
  },
  {
    name: "kgateway-system",
    title: "kgateway v2.4.7",
    lines: ["Gateway API v1.6.3", "CRDs in kube-system"],
  },
  {
    name: "knative-operator",
    title: "Knative 1.23.0",
    lines: ["Inference", "Serving lives in knative-serving"],
  },
  {
    name: "monitoring",
    title: "kube-prometheus-stack",
    lines: ["Metrics for the platform and the nodes"],
  },
];

const projects = [
  { name: "llm", pool: "fake-gpu" },
  { name: "image-generation", pool: "fake-gpu" },
  { name: "voice-to-text", pool: "fake-gpu" },
  { name: "text-to-voice", pool: "fake-gpu" },
  { name: "interns", pool: "real-gpu" },
];

function Flow({ children }: { children: string }) {
  return (
    <div className="flex flex-col items-center gap-1 px-2 py-2 text-center text-[11px] leading-snug text-[var(--color-fg-mut)]">
      <ArrowDown aria-hidden="true" size={16} className="text-[var(--color-kai-bright)]" />
      <span>{children}</span>
    </div>
  );
}

const legend = [
  { tone: "neutral" as const, label: "Host process" },
  { tone: "green" as const, label: "Fake GPU pool" },
  { tone: "amber" as const, label: "Physical GPU" },
  { tone: "blue" as const, label: "Platform service" },
];

export function LabArchitecture() {
  return (
    <figure className="@container not-prose my-7 rounded-2xl border border-[var(--color-line)] bg-[var(--color-bg-2)] p-3 text-sm leading-snug sm:p-5">
      <figcaption className="mb-4">
        <div className="text-lg font-bold tracking-tight text-[var(--color-fg)]">One VM, the whole lab</div>
        <p className="mt-1 text-sm leading-relaxed text-[var(--color-fg-mut)]">
          A single Brev VM runs the workshop site, a k3d cluster, a simulated H100 fleet, and one real GPU.
        </p>
      </figcaption>

      <div className="grid gap-3 @min-[560px]:grid-cols-2">
        <div className={`rounded-xl border p-3 ${toneBorder.neutral} ${toneBg.neutral}`}>
          <div className="flex items-start gap-2.5">
            <Badge icon={Monitor} tone="neutral" />
            <div>
              <Kicker tone="neutral">Browser</Kicker>
              <div className="mt-1 text-sm font-semibold text-[var(--color-fg)]">Workshop site</div>
              <p className="mt-0.5 text-xs leading-relaxed text-[var(--color-fg-mut)]">
                Next.js lessons and the live terminal. Host port 3000.
              </p>
            </div>
          </div>
        </div>
        <div className={`rounded-xl border p-3 ${toneBorder.blue} ${toneBg.blue}`}>
          <div className="flex items-start gap-2.5">
            <Badge icon={Globe} tone="blue" />
            <div>
              <Kicker tone="blue">Browser</Kicker>
              <div className="mt-1 text-sm font-semibold text-[var(--color-fg)]">Run:ai console</div>
              <p className="mt-0.5 text-xs leading-relaxed text-[var(--color-fg-mut)]">
                https://runai.brev.cloud · host port 443
              </p>
            </div>
          </div>
        </div>
      </div>

      <div className="grid @min-[560px]:grid-cols-2">
        <Flow>systemd on the VM · stays outside Kubernetes</Flow>
        <Flow>k3d load balancer → ServiceLB → runai-gateway</Flow>
      </div>

      <div className="rounded-2xl border border-[var(--color-line-2)] bg-[var(--color-bg)] p-3 sm:p-4">
        <div className="mb-3 flex items-start gap-2.5">
          <Badge icon={Server} tone="neutral" />
          <div>
            <Kicker tone="neutral">Brev VM · host</Kicker>
            <div className="mt-1 text-sm font-semibold text-[var(--color-fg)]">Ubuntu VM</div>
            <p className="mt-0.5 text-xs text-[var(--color-fg-mut)]">
              Docker with runc · one real NVIDIA GPU
            </p>
          </div>
        </div>

        <div className="grid gap-2 @min-[560px]:grid-cols-2 @min-[960px]:grid-cols-4">
          <HostCard
            icon={Container}
            title="Docker · k3d v5.9.0"
            lines={["Five node containers share this kernel", "k3s v1.37.2+k3s1 inside each kubelet"]}
          />
          <HostCard
            icon={Monitor}
            title="Workshop site"
            lines={["systemd service", "Node.js on 0.0.0.0:3000"]}
          />
          <HostCard
            icon={Microchip}
            title="Host GPU"
            lines={["Real NVIDIA GPU · driver 615.71.09", "nvidia-smi lists this one device"]}
          />
          <HostCard
            icon={Server}
            title="k3d-runai-oss-lab-serverlb"
            lines={["k3d load balancer · role loadbalancer", "Publishes :80, :443, and 127.0.0.1:6550"]}
          />
        </div>

        <div className="mt-3 rounded-xl border border-[var(--color-line-2)] p-3 sm:p-4">
          <div className="mb-3 flex items-start gap-2.5">
            <Badge icon={Container} tone="neutral" />
            <div>
              <Kicker tone="neutral">k3d cluster runai-oss-lab</Kicker>
              <div className="mt-1 text-sm font-semibold text-[var(--color-fg)]">
                Five kubelets · k3s v1.37.2+k3s1
              </div>
            </div>
          </div>

          <div className="grid gap-3 @min-[840px]:grid-cols-[minmax(0,1.7fr)_minmax(16rem,0.85fr)]">
            <section className={`rounded-xl border p-3 ${toneBorder.green} ${toneBg.green}`} aria-label="Fake GPU node pool">
              <Kicker tone="green">node pool fake-gpu</Kicker>
              <div className="mt-1 text-sm font-semibold text-[var(--color-fg)]">fake-gpu-operator 0.2.0</div>
              <p className="mt-0.5 text-xs leading-relaxed text-[var(--color-fg-mut)]">
                Operator selects nodes with label workshop.runai.dev/compute=cpu.
              </p>
              <p className="mt-1.5 text-xs leading-relaxed text-[var(--color-fg-mut)]">
                Label gpu.deploy.operands=false leaves these nodes to the fake plugin.
              </p>
              <div className="mt-3 grid gap-2 @min-[560px]:grid-cols-2">
                {cpuNodes.map((node) => (
                  <NodeCard
                    key={node.name}
                    {...node}
                    labels={cpuNodeLabels}
                    gpus="8 × NVIDIA-H100-80GB-HBM3"
                    tone="green"
                  />
                ))}
              </div>
            </section>

            <section className={`rounded-xl border p-3 ${toneBorder.amber} ${toneBg.amber}`} aria-label="Physical GPU node pool">
              <Kicker tone="amber">node pool real-gpu</Kicker>
              <div className="mt-1 text-sm font-semibold text-[var(--color-fg)]">NVIDIA GPU Operator v26.7.1</div>
              <p className="mt-0.5 text-xs leading-relaxed text-[var(--color-fg-mut)]">
                Operands run on nodes with label nvidia.com/gpu.deploy.*=true.
              </p>
              <div className="mt-3">
                <NodeCard
                  name="lab-gpu-1"
                  role="agent · Ubuntu 22.04"
                  container="k3d-lab-gpu-1-0"
                  labels={gpuNodeLabels}
                  gpus="1 × real NVIDIA GPU"
                  tone="amber"
                />
              </div>
              <p className="mt-2 text-xs leading-relaxed text-[var(--color-fg-mut)]">
                The only container with /dev/nvidia* mounted from the host. CUDA, runtime class nvidia,
                and GPU fractions run here.
              </p>
            </section>
          </div>

          <div className="mt-3 rounded-lg border border-dashed border-[var(--color-line-2)] px-3 py-2.5 text-center">
            <p className="text-sm font-semibold text-[var(--color-fg)]">33 × nvidia.com/gpu</p>
            <p className="mt-0.5 text-xs text-[var(--color-fg-mut)]">
              4 nodes × 8 simulated H100 80GB, plus 1 real GPU. nvidia-smi on the host still lists that single GPU.
            </p>
          </div>

          <div className="mt-3">
            <Kicker tone="blue">already on the cluster</Kicker>
            <div className="mt-2 grid gap-2 @min-[560px]:grid-cols-2 @min-[840px]:grid-cols-3">
              {platform.map((item) => (
                <NamespaceCard key={item.name} {...item} />
              ))}
            </div>
          </div>

          <div className="mt-3 rounded-lg border border-[var(--color-line)] bg-[var(--color-bg)] p-3">
            <Kicker tone="blue">preloaded projects</Kicker>
            <div className="mt-2 grid gap-2 @min-[560px]:grid-cols-2 @min-[840px]:grid-cols-5">
              {projects.map((project) => (
                <div key={project.name} className="min-w-0 rounded-md border border-[var(--color-line)] px-2.5 py-2">
                  <div className="truncate text-xs font-semibold text-[var(--color-fg)]">{project.name}</div>
                  <p className={`mt-0.5 text-[11px] ${project.pool === "real-gpu" ? toneInk.amber : toneInk.green}`}>
                    default pool {project.pool}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      <ul className="mt-3 flex list-none flex-wrap gap-x-4 gap-y-2 p-0" aria-label="Diagram legend">
        {legend.map((item) => (
          <li key={item.label} className="flex items-center gap-2 text-xs text-[var(--color-fg-mut)]">
            <span className={`h-2.5 w-2.5 rounded-sm border ${toneBorder[item.tone]} ${toneBg[item.tone]}`} />
            {item.label}
          </li>
        ))}
      </ul>
    </figure>
  );
}
