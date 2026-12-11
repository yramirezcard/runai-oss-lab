import { Cpu, Crosshair, ShieldCheck, Code2, type LucideIcon } from "lucide-react";
import { CodeBlockClient } from "./CodeBlockClient";

// Sources: GPU Fractioning Operator, slide "Which mode to pick".
// https://docs.google.com/presentation/d/1zibwgM7-mLjuAdFNi9PN0th8oyCjJPQ38smnqAf5VbA/edit?slide=id.h3f66a1472cf2f839_0_1169
// https://github.com/kai-scheduler/gpu-fractioning#selecting-a-compute-sharing-mode
// https://docs.nvidia.com/deploy/mps/latest/when-to-use-mps.html
const modes = [
  {
    title: "Time slicing",
    badge: "Default",
    annotation: "time-slicing",
    behavior: ["Workloads take turns using the GPU’s compute resources.", "Omitting the compute-mode annotation selects this mode."],
    fit: ["Notebooks and interactive development.", "Inference that can tolerate delays or idles between requests."],
    isolation: ["Separate workload fault domains: an application failure does not normally stop neighboring workloads.", "GPU-wide failures can still affect them."],
    concurrent: false,
  },
  {
    title: "SM sharing",
    badge: "Opt-in",
    annotation: "sm-sharing",
    behavior: ["MPS runs workloads concurrently across the GPU’s streaming multiprocessors (SMs).", "Select sm-sharing explicitly to opt in."],
    fit: ["Latency-sensitive inference and continuous GPU work.", "Distributed jobs across multiple GPUs or Pods."],
    isolation: ["Clients of the shared MPS server share a fault domain.", "A fatal GPU fault can interrupt neighboring clients despite their separate memory caps."],
    concurrent: true,
  },
];

function ComputeTimeline({ concurrent }: { concurrent: boolean }) {
  return (
    <svg viewBox="0 0 360 106" role="img" aria-label={concurrent ? "Workloads A and B execute concurrently over time." : "Workloads A and B alternate execution over time."} className="my-5 w-full rounded-lg bg-[var(--color-bg)]">
      <text x="16" y="29" fontSize="11" fill="var(--color-fg-mut)">A</text>
      <text x="16" y="61" fontSize="11" fill="var(--color-fg-mut)">B</text>
      <path d="M36 24 H340 M36 56 H340" stroke="var(--color-line)" strokeWidth="20" />
      {(concurrent ? [0, 1] : [0, 1, 2, 3, 4, 5]).map((step) => (
        <rect key={step} x={concurrent ? 36 : 36 + step * 51} y={concurrent ? 14 + step * 32 : 14 + (step % 2) * 32} width={concurrent ? 304 : 47} height="20" rx="4" fill={step % 2 === 0 ? "var(--color-kai)" : "var(--color-chip-bg)"} stroke="var(--color-kai-bright)" />
      ))}
      <path d="M36 83 H340 L334 79 M340 83 L334 87" fill="none" stroke="var(--color-fg-mut)" />
      <text x="188" y="100" textAnchor="middle" fontSize="10" fill="var(--color-fg-mut)">time</text>
    </svg>
  );
}

function ModeDetails({ icon: Icon, title, points }: { icon: LucideIcon; title: string; points: string[] }) {
  return (
    <div>
      <h4 className="mb-2 flex items-center gap-2 font-semibold text-[var(--color-fg)]">
        <Icon size={17} aria-hidden="true" className="shrink-0 text-[var(--color-kai-bright)]" />
        {title}
      </h4>
      <ul className="list-disc space-y-1.5 pl-5 marker:text-[var(--color-kai-bright)]">
        {points.map((point) => <li key={point}>{point}</li>)}
      </ul>
    </div>
  );
}

export function GpuComputeSharingModes() {
  return (
    <div className="not-prose my-7 grid gap-4 md:grid-cols-2">
      {modes.map(({ title, badge, annotation, behavior, fit, isolation, concurrent }) => (
        <section key={title} aria-label={title} className="flex min-w-0 flex-col rounded-2xl border border-[var(--color-line)] bg-[var(--color-bg-2)] p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-lg font-bold text-[var(--color-fg)]">{title}</h3>
            <span className="rounded-full border border-[var(--color-kai-dim)] bg-[var(--color-chip-bg)] px-3 py-1 text-xs font-semibold text-[var(--color-chip-fg)]">{badge}</span>
          </div>
          <ComputeTimeline concurrent={concurrent} />
          <div className="mb-5 space-y-5 text-sm leading-relaxed text-[var(--color-fg-dim)]">
            <ModeDetails icon={Cpu} title="How compute is shared" points={behavior} />
            <ModeDetails icon={Crosshair} title="A good fit for" points={fit} />
            <ModeDetails icon={ShieldCheck} title="Fault isolation" points={isolation} />
          </div>
          <div className="mt-auto border-t border-[var(--color-line)] pt-4">
            <h4 className="flex items-center gap-2 text-sm font-semibold text-[var(--color-fg)]"><Code2 size={17} aria-hidden="true" className="text-[var(--color-kai-bright)]" />Pod annotations · app</h4>
            <CodeBlockClient lang="yaml" code={`metadata:
  annotations:
    nvidia.com/container.app.gpu-memory.request: 8Gi
    nvidia.com/container.app.gpu-memory.limit: 16Gi
    nvidia.com/container.app.gpu-compute.mode: ${annotation}`} />
          </div>
        </section>
      ))}
    </div>
  );
}
