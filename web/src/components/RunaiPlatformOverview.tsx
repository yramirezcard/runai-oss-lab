import {
  Activity, ArrowDown, ArrowRight, Boxes, ChevronDown, Cpu,
  GitBranch, Globe, Layers3, Monitor, ShieldCheck, SlidersHorizontal, Workflow,
} from "lucide-react";
import type { CSSProperties } from "react";

// Content grounded in dsx-ai-factory/run-ai at 3.0.26:
// docs/developer/services.md and docs/platform-management/{authentication,policies,monitor-performance}.
const modules = [
  {
    name: "KAI Resource Management", abbreviation: "KRM", role: "Organize capacity", Icon: GitBranch, tone: "green",
    description: "Turns organizational entitlements and node-pool configuration into cluster resource and placement context.",
    surface: "A project's department, node pools, and GPU quota.",
  },
  {
    name: "Workload Map", abbreviation: "Karta", role: "Understand workload structure", Icon: Workflow, tone: "blue",
    description: "A Karta describes roles, replicas, Pod templates, and status so the platform can interpret a workload type.",
    surface: "Registered workload types and their integration into workload management.",
    note: "The workload's controller still manages its Pods.",
  },
  {
    name: "KAI Scheduler", abbreviation: "Placement", role: "Place scheduling groups", Icon: Boxes, tone: "purple",
    description: "Places scheduling groups according to quotas, fairness, priority, gang, and topology constraints.",
    surface: "Workload scheduling status, events, allocation, and assigned nodes.",
  },
  {
    name: "GPU Fractioning Operator", abbreviation: "GPU memory", role: "Enforce memory boundaries", Icon: Cpu, tone: "amber",
    description: "Enforces GPU-memory boundaries for fractional workloads on supported real GPU nodes.",
    surface: "GPU-memory or GPU-portion requests translated into cluster configuration.",
    note: "Compute sharing is configured separately.",
  },
];

const capabilities = [
  {
    name: "Authentication and authorization", question: "Who can access what?", Icon: ShieldCheck, tone: "green",
    description: "Local or SSO login, service accounts, and roles assigned to subjects at organizational scopes across connected clusters.",
    services: ["identity-manager", "authorization", "gateway-hub", "accessrule-controller"],
    note: "accessrule-controller runs in each managed cluster.",
  },
  {
    name: "Workload policies and runtime rules", question: "What may a workload request?", Icon: SlidersHorizontal, tone: "blue",
    description: "Defaults, constraints, imposed assets, and workload duration or idle-GPU limits.",
    services: ["policy-service", "workloads-manager", "runtime-rules"],
    note: "runtime-rules runs in the cluster and enforces supported runtime limits.",
  },
  {
    name: "Reusable workload assets", question: "What can teams reuse?", Icon: Layers3, tone: "purple",
    description: "Shared environments, compute resources, data sources, credentials, and templates for consistent submissions.",
    services: ["assets-service", "datavolumes-service", "workload services"],
  },
  {
    name: "Central management and visibility", question: "How do clusters stay connected?", Icon: Globe, tone: "teal",
    description: "A shared UI and API across connected clusters, desired-state synchronization, and workload status flowing back to the control plane.",
    services: ["frontend", "agent", "cluster-sync", "cluster-service"],
  },
  {
    name: "Reporting and operational history", question: "How was the platform used?", Icon: Activity, tone: "amber",
    description: "Time-series queries, consumption reports, audit records, and notifications with organizational context.",
    services: ["metrics-service", "audit-service", "notification services"],
  },
];

const toneStyle = (tone: string) => ({ "--tone": `var(--tone-${tone})` }) as CSSProperties;

const figure = "@container not-prose mt-5 mb-7 rounded-[1.25rem] border border-[var(--color-line)] bg-[var(--color-bg-2)] p-[clamp(.85rem,2vw,1.1rem)] leading-normal";
const eyebrow = "text-[.68rem] font-bold uppercase tracking-[.12em] text-[var(--color-kai-bright)]";
const titleText = "text-[clamp(1.15rem,3cqi,1.5rem)] font-bold leading-snug text-[var(--color-fg)]";
const intro = "max-w-[65ch] text-[.85rem] text-[var(--color-fg-mut)]";
const iconBox = "inline-flex h-[2.1rem] w-[2.1rem] shrink-0 items-center justify-center rounded-xl border border-[color-mix(in_srgb,var(--tone)_28%,transparent)] bg-[color-mix(in_srgb,var(--tone)_9%,var(--color-bg))] text-[var(--tone)]";
const heading = "m-0! text-base! font-bold leading-[1.4]! tracking-normal! text-[var(--color-fg)] [overflow-wrap:anywhere]";
const noteText = "mt-2 text-xs text-[var(--color-fg-mut)]";

export function RunaiModuleConnections() {
  return (
    <figure className={figure} aria-label="Four open-source projects and their roles in Run:ai">
      <figcaption className="mb-4 grid gap-1.5">
        <span className={eyebrow}>Open-source building blocks</span>
        <span className={titleText}>Four responsibilities, one platform</span>
        <span className={intro}>Each project contributes a distinct mechanism. Follow its role to the settings and signals you see in Run:ai.</span>
      </figcaption>
      <div className="grid gap-3 @min-[600px]:grid-cols-2">
        {modules.map(({ name, abbreviation, role, Icon, tone, description, surface, note }) => (
          <div
            key={name}
            style={toneStyle(tone)}
            className="flex min-w-0 flex-col rounded-[.8rem] border border-t-[3px] border-[var(--color-line)] border-t-[var(--tone)] bg-[var(--color-bg)] p-[.9rem] @max-[360px]:p-[.85rem]"
          >
            <div className="flex items-center gap-2.5">
              <span className={iconBox}><Icon size={23} aria-hidden="true" /></span>
              <h3 className={heading}>{name}</h3>
            </div>
            <div className="mt-1.5 mb-2 flex flex-wrap items-center justify-between gap-x-2.5 gap-y-1">
              <p className="m-0 text-[.78rem] font-semibold text-[var(--tone)]">{role}</p>
              <span className="rounded-full bg-[color-mix(in_srgb,var(--tone)_10%,var(--color-bg))] px-2 py-0.5 text-[.65rem] font-bold text-[var(--tone)]">{abbreviation}</span>
            </div>
            <p className="mb-2.5 grow text-[.85rem] text-[var(--color-fg-dim)]">{description}</p>
            <div className="mb-1.5 flex items-center gap-1.5 text-[.65rem] font-bold uppercase tracking-[.08em] text-[var(--tone)]">
              <ArrowDown size={17} aria-hidden="true" /><span>In Run:ai</span>
            </div>
            <div className="flex items-start gap-2 rounded-[.55rem] border border-[color-mix(in_srgb,var(--tone)_25%,var(--color-line))] bg-[color-mix(in_srgb,var(--tone)_5%,var(--color-bg))] p-2.5">
              <Monitor size={16} aria-hidden="true" className="mt-0.5 shrink-0 text-[var(--tone)]" />
              <p className="m-0 text-[.8rem] text-[var(--color-fg-dim)]">{surface}</p>
            </div>
            {note && <p className={noteText}>{note}</p>}
          </div>
        ))}
      </div>
    </figure>
  );
}

export function RunaiPlatformCapabilities() {
  return (
    <figure className={figure} aria-label="Capabilities Run:ai adds around the four projects">
      <figcaption className="mb-4 grid gap-1.5">
        <span className={eyebrow}>Platform capabilities</span>
        <span className={titleText}>From shared GPUs to a shared way of working</span>
        <span className={intro}>Identity, governance, reusable assets, and visibility connect the modules to everyday team workflows.</span>
      </figcaption>
      <div className="grid gap-2.5">
        {capabilities.map(({ name, question, Icon, tone, description, services, note }) => (
          <div
            key={name}
            style={toneStyle(tone)}
            className="flex min-w-0 items-start gap-3 rounded-[.8rem] border border-l-[3px] border-[var(--color-line)] border-l-[var(--tone)] bg-[var(--color-bg)] p-[.9rem] @max-[360px]:flex-col @max-[360px]:gap-2 @max-[360px]:p-[.85rem]"
          >
            <span className={iconBox}><Icon size={23} aria-hidden="true" /></span>
            <div className="min-w-0 flex-1">
              <p className="mb-1 text-[.72rem] font-bold text-[var(--tone)]">{question}</p>
              <h3 className={heading}>{name}</h3>
              <p className="mt-1.5 text-[.85rem] text-[var(--color-fg-dim)]">{description}</p>
              <details className="group mt-1.5">
                <summary className="flex w-fit cursor-pointer list-none items-center gap-1.5 py-1 text-xs font-semibold text-[var(--tone)] hover:underline hover:underline-offset-[.2rem] [&::-webkit-details-marker]:hidden">
                  Explore the services <ChevronDown size={15} aria-hidden="true" className="transition-transform group-open:rotate-180 motion-reduce:transition-none" />
                </summary>
                <div className="pt-3">
                  <div className="mb-2.5 flex items-center gap-1.5 text-[.68rem] text-[var(--color-fg-mut)]"><ArrowRight size={14} aria-hidden="true" /> Repository services</div>
                  <ul className="m-0 flex list-none! flex-wrap gap-1.5 p-0!">
                    {services.map(service => (
                      <li key={service} className="mt-0! min-w-0 max-w-full">
                        <code className="block rounded-md! border border-[var(--color-line)] bg-[var(--color-panel)]! px-2! py-1! text-[.68rem]! text-[var(--color-fg-dim)]! [overflow-wrap:anywhere]">{service}</code>
                      </li>
                    ))}
                  </ul>
                  {note && <p className={noteText}>{note}</p>}
                </div>
              </details>
            </div>
          </div>
        ))}
      </div>
    </figure>
  );
}
