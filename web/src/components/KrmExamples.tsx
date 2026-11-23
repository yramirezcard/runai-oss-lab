"use client";

import { useEffect, useId, useState, type ReactNode } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { Boxes, Building2, Cpu, FolderKanban, GitBranch, ListTree, Network, Pause, Play, Server, Send, Users, type LucideIcon } from "lucide-react";

const panel = "not-prose my-7 rounded-2xl border border-[var(--color-line)] bg-[var(--color-bg-2)] p-4 sm:p-6";
const button = "rounded-lg border px-3 py-2 text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-kai-bright)]";

function Choice({ active, children, onClick }: { active: boolean; children: ReactNode; onClick: () => void }) {
  return <button type="button" aria-pressed={active} onClick={onClick} className={`${button} ${active ? "border-[var(--color-kai-bright)] bg-[var(--color-chip-bg)] text-[var(--color-chip-fg)]" : "border-[var(--color-line-2)] text-[var(--color-fg-dim)]"}`}>{children}</button>;
}

export function KrmObjectModel() {
  const [pool, setPool] = useState<"h100" | "a100">("h100");
  const reduce = useReducedMotion();
  const arrow = useId().replace(/:/g, "");
  const total = pool === "h100" ? 8 : 16;
  const half = total / 2;
  function box(x: number, y: number, Icon: LucideIcon, kind: string, name: string, detail?: string, source: "authored" | "derived" | "existing" = "derived") {
    return <g transform={`translate(${x} ${y})`}>
      <rect width="230" height="76" rx="9" fill="var(--color-panel)" stroke={source === "authored" ? "var(--color-kai-bright)" : "var(--color-line-2)"} strokeDasharray={source === "existing" ? "5 4" : undefined} />
      <Icon x={12} y={13} width={18} height={18} color="var(--color-kai-bright)" aria-hidden="true" />
      <text x="40" y="27" fontSize="12" fill="var(--color-fg-mut)">{kind}</text>
      <text x="14" y="48" fontSize="14" fontWeight="700" fill="var(--color-fg)">{name}</text>
      {detail && <text x="14" y="65" fontSize="11" fill="var(--color-fg-dim)">{detail}</text>}
    </g>;
  }
  function edge(d: string, label: string, x: number, y: number) {
    return <g><path d={d} fill="none" stroke="var(--color-kai-bright)" strokeWidth="1.4" markerEnd={`url(#${arrow})`} /><text x={x} y={y} textAnchor="middle" fontSize="10" fill="var(--color-fg-mut)">{label}</text></g>;
  }
  return <figure className={panel}>
    <figcaption className="mb-4"><div className="text-lg font-bold">One organization, independent budgets per pool</div><p className="mt-1 text-sm text-[var(--color-fg-dim)]">Select a hardware pool. Ownership and namespaces stay the same; queues and the scheduler shard change.</p></figcaption>
    <div role="group" aria-label="Example node pool" className="mb-4 flex flex-wrap gap-2">
      <Choice active={pool === "h100"} onClick={() => setPool("h100")}>H100 · 8 GPUs</Choice>
      <Choice active={pool === "a100"} onClick={() => setPool("a100")}>A100 · 16 GPUs</Choice>
    </div>
    <div className="overflow-x-auto rounded-xl" role="region" aria-label="Object relationship diagram, scroll horizontally on small screens" tabIndex={0}>
      <motion.svg key={pool} initial={reduce ? false : { opacity: 0.4 }} animate={{ opacity: 1 }} transition={{ duration: reduce ? 0 : 0.25 }} viewBox="0 0 970 810" className="min-w-[850px] w-full" role="img" aria-label={`${pool} example: research and production belong to engineering. Each owner produces a queue for ${pool}; project queues have engineering-${pool} as parentQueue. Projects provide namespaces. NodePool ${pool} produces its SchedulingShard and claims nodes.`}>
        <defs><marker id={arrow} markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0 0 L8 4 L0 8" fill="var(--color-kai-bright)" /></marker></defs>
        {/* Team relationships form a tree; each edge has its own corridor. */}
        <rect x="0" y="0" width="970" height="590" rx="12" fill="var(--color-bg)" />
        <text x="20" y="30" fontSize="13" fontWeight="700" fill="var(--color-kai-bright)">TEAM OWNERSHIP AND PER-POOL QUEUES</text>
        {box(370, 70, Building2, "Department", "engineering", undefined, "authored")}
        {box(20, 250, FolderKanban, "Project", "research", undefined, "authored")}
        {box(720, 250, FolderKanban, "Project", "production", undefined, "authored")}
        {box(20, 70, Boxes, "Namespace", "kai-research", "namespaced workloads live here")}
        {box(720, 70, Boxes, "Namespace", "kai-production", "namespaced workloads live here")}
        {box(20, 430, ListTree, "Project queue", `research-${pool}`, `guarantee ${half} · ceiling ${total} GPUs`)}
        {box(370, 430, ListTree, "Department queue", `engineering-${pool}`, `guarantee ${total} · ceiling ${total} GPUs`)}
        {box(720, 430, ListTree, "Project queue", `production-${pool}`, `guarantee ${half} · ceiling ${total} GPUs`)}

        {edge("M250 288 H300 V108 H368", "parent", 330, 99)}
        {edge("M720 288 H670 V108 H602", "parent", 640, 99)}
        {edge("M135 250 V148", "provides namespace", 205, 200)}
        {edge("M835 250 V148", "provides namespace", 905, 200)}
        {edge("M135 326 V428", "produces", 174, 383)}
        {edge("M485 146 V428", "produces", 524, 300)}
        {edge("M835 326 V428", "produces", 874, 383)}
        {edge("M250 468 H368", "parentQueue", 310, 458)}
        {edge("M720 468 H602", "parentQueue", 660, 458)}
        <text x="485" y="555" textAnchor="middle" fontSize="12" fill="var(--color-fg-dim)">Both project queues share engineering's ceiling in the selected pool.</text>

        {/* Infrastructure has a separate lane so no edge crosses the team tree. */}
        <rect x="0" y="610" width="970" height="185" rx="12" fill="var(--color-bg)" />
        <text x="20" y="642" fontSize="13" fontWeight="700" fill="var(--color-kai-bright)">POOL INFRASTRUCTURE</text>
        {box(370, 680, Server, "NodePool", pool, undefined, "authored")}
        {box(20, 680, GitBranch, "SchedulingShard", pool)}
        {box(720, 680, Server, "Cluster nodes", `${pool.toUpperCase()} fleet`, "membership selected by node labels", "existing")}
        {edge("M370 718 H252", "produces", 310, 708)}
        {edge("M600 718 H718", "claims nodes", 660, 708)}
      </motion.svg>
    </div>
    <p className="mb-0 mt-3 text-xs text-[var(--color-fg-mut)]">Green outline: administrator creates · Solid neutral outline: KRM maintains · Dashed outline: existing nodes. Conceptual names and capacity. Queues are keyed by owner and pool; H100 entitlement cannot be spent in A100. All objects shown except Namespace are cluster scoped.</p>
  </figure>;
}

const allocations = [
  { title: "Both teams busy", research: 4, production: 4, text: "Each team uses its 4-GPU guarantee. All 8 GPUs are allocated." },
  { title: "Production is idle", research: 8, production: 0, text: "Research borrows 4 unused GPUs. Its own ceiling and engineering's shared ceiling are both 8." },
  { title: "Production returns", research: 4, production: 4, text: "Production requests its guarantee. With reclaimable research workloads, the scheduler can restore the 4 + 4 allocation." },
];

export function KrmQuotaExample() {
  const [phase, setPhase] = useState(0);
  const reduce = useReducedMotion();
  const state = allocations[phase];
  return <figure className={panel}>
    <figcaption className="mb-4 text-lg font-bold">Eight GPUs, three demand scenarios</figcaption>
    <div role="group" aria-label="GPU demand scenario" className="flex flex-wrap gap-2">{allocations.map((s, i) => <Choice key={s.title} active={i === phase} onClick={() => setPhase(i)}>{i + 1}. {s.title}</Choice>)}</div>
    <div className="mt-5 grid gap-4 sm:grid-cols-2">
      {["Research", "Production"].map((team, teamIndex) => <div key={team} className="rounded-xl border border-[var(--color-line-2)] p-4">
        <div className="mb-3 flex items-center gap-2 font-semibold"><Users size={18} aria-hidden="true" />{team} · {teamIndex === 0 ? state.research : state.production} GPUs</div>
        <div className="grid grid-cols-4 gap-2" aria-hidden="true">{Array.from({ length: 8 }, (_, gpu) => {
          const owner = gpu < state.research ? 0 : 1;
          return owner === teamIndex ? <motion.div key={gpu} initial={false} animate={{ opacity: 1, scale: 1 }} transition={{ duration: reduce ? 0 : 0.3 }} className="flex flex-col items-center rounded border border-[var(--color-kai-dim)] bg-[var(--color-chip-bg)] p-2 text-[var(--color-chip-fg)]"><Cpu size={22} /><span className="mt-1 text-[10px]">GPU {gpu + 1}</span></motion.div> : <motion.div key={gpu} initial={false} animate={{ opacity: 0.2, scale: 0.85 }} transition={{ duration: reduce ? 0 : 0.3 }} className="flex flex-col items-center rounded border border-dashed border-[var(--color-line-2)] p-2"><Cpu size={22} /><span className="mt-1 text-[10px]">GPU {gpu + 1}</span></motion.div>;
        })}</div>
      </div>)}
    </div>
    <p aria-live="polite" className="mb-0 mt-4 text-sm text-[var(--color-fg-dim)]">{state.text}</p>
    <p className="mb-0 mt-2 text-xs text-[var(--color-fg-mut)]">Bright icons show allocation; faded icons show capacity held by the other team. Click to animate a scenario. This illustration does not change your cluster or predict reclaim timing.</p>
  </figure>;
}

const handoffs = [
  { icon: Send, title: "Submit a Pod", actor: "Team member", summary: "Submit work into kai-research", detail: "A research team member submits a Pod. The project's default placement policy permits the h100 pool." },
  { icon: FolderKanban, title: "Add project context", actor: "Admission", summary: "Apply scheduler and placement defaults", detail: "Admission sets the enforced scheduler, project label, and allowed node-pool constraints from the project's defaults." },
  { icon: Boxes, title: "Group the workload", actor: "KAI pod grouper", summary: "Represent the scheduling unit as a PodGroup", detail: "The pod grouper creates a PodGroup representing the workload's scheduling unit." },
  { icon: ListTree, title: "Assign pool and queue", actor: "KRM pod-group-assigner", summary: "Select h100 and research-h100", detail: "KRM selects the h100 node pool and charges the PodGroup to the research-h100 queue." },
  { icon: Network, title: "Place on an eligible node", actor: "KAI Scheduler · h100 shard", summary: "Evaluate quota, constraints, and node fit", detail: "The scheduler evaluates research-h100 quota and eligible nodes. Placement proceeds when resources and scheduling constraints permit it." },
];

const placementContext = [
  { label: "Namespace", value: "kai-research", stage: 0 },
  { label: "Project", value: "research", stage: 1 },
  { label: "Scheduler", value: "kai-scheduler", stage: 1 },
  { label: "Scheduling unit", value: "PodGroup", stage: 2 },
  { label: "Node pool", value: "h100", stage: 3 },
  { label: "Queue", value: "research-h100", stage: 3 },
];

export function KrmPlacementExample() {
  const [step, setStep] = useState(0);
  const [playback, setPlayback] = useState<boolean | null>(null);
  const reduce = useReducedMotion();
  const playing = playback ?? !reduce;
  // Reduced-motion users start with the complete, static flow and can opt in.
  const current = reduce && playback === null ? handoffs.length - 1 : step;
  const active = handoffs[current];
  const ActiveIcon = active.icon;

  useEffect(() => {
    if (!playing) return;
    const timer = window.setInterval(() => {
      setStep((previous) => (previous + 1) % handoffs.length);
    }, 4500);
    return () => window.clearInterval(timer);
  }, [playing]);

  return (
    <figure className={panel}>
      <figcaption className="mb-6 flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="text-lg font-bold">Follow one research workload</div>
          <p className="mb-0 mt-1 text-sm text-[var(--color-fg-dim)]">From a project namespace to a scheduling decision</p>
        </div>
        <button
          type="button"
          aria-label={playing ? "Pause placement animation" : "Play placement animation"}
          onClick={() => setPlayback(!playing)}
          className={`${button} inline-flex items-center gap-2 border-[var(--color-line-2)] text-[var(--color-fg)]`}
        >
          {playing ? <Pause size={15} aria-hidden="true" /> : <Play size={15} aria-hidden="true" />}
          {playing ? "Pause" : "Play"}
        </button>
      </figcaption>

      <div className="grid items-center gap-6 lg:grid-cols-[1.2fr_1fr]">
        <ol aria-label="Workload placement flow" className="m-0 list-none p-0">
          {handoffs.map(({ icon: Icon, title, actor, summary }, i) => (
            <li key={title} aria-current={i === current ? "step" : undefined}>
              {i > 0 && (
                <div className="flex h-9 justify-center" aria-hidden="true">
                  <svg width="24" height="36" viewBox="0 0 24 36">
                    <path d="M12 0 V30 M7 25 L12 31 L17 25" fill="none" stroke={i <= current ? "var(--color-kai-bright)" : "var(--color-line-2)"} strokeWidth="1.5" />
                    {i === current && !reduce && (
                      <motion.circle
                        key={`${current}-${playing}`}
                        cx="12" r="3" fill="var(--color-kai-bright)"
                        initial={{ cy: 4 }}
                        animate={{ cy: playing ? [4, 26] : 16 }}
                        transition={playing ? { duration: 1.3, repeat: Infinity, ease: "linear" } : { duration: 0 }}
                      />
                    )}
                  </svg>
                </div>
              )}
              <motion.div
                initial={false}
                animate={{ borderColor: i === current ? "var(--color-kai-bright)" : "var(--color-line-2)" }}
                transition={{ duration: reduce ? 0 : 0.35 }}
                className={`relative flex items-center gap-3 border bg-[var(--color-panel)] px-4 py-3 ${i === 0 || i === handoffs.length - 1 ? "rounded-3xl" : "rounded-lg"}`}
              >
                <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full border text-xs font-bold ${i === current ? "border-[var(--color-kai-bright)] bg-[var(--color-chip-bg)] text-[var(--color-chip-fg)]" : "border-[var(--color-line-2)] text-[var(--color-fg-mut)]"}`}>{i + 1}</span>
                <div className="min-w-0 flex-1">
                  <div className="text-[10px] font-semibold uppercase tracking-wide text-[var(--color-fg-mut)]">{actor}</div>
                  <div className="text-sm font-semibold text-[var(--color-fg)]">{title}</div>
                  <div className="mt-1 text-xs text-[var(--color-fg-dim)]">{summary}</div>
                </div>
                <Icon size={22} aria-hidden="true" className="shrink-0 text-[var(--color-kai-bright)]" />
              </motion.div>
            </li>
          ))}
        </ol>

        <div className="rounded-xl border border-[var(--color-line)] bg-[var(--color-bg)] p-4 sm:p-5">
          <div className="mb-4 flex items-center gap-2 text-sm font-semibold"><Boxes size={18} aria-hidden="true" className="text-[var(--color-kai-bright)]" />Workload context</div>
          <dl className="m-0 space-y-3">
            {placementContext.map(({ label, value, stage }) => (
              <div key={label} className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 border-b border-[var(--color-line)] pb-2 text-xs">
                <dt className="text-[var(--color-fg-mut)]">{label}</dt>
                <motion.dd initial={false} animate={{ opacity: current >= stage ? 1 : 0.45 }} transition={{ duration: reduce ? 0 : 0.3 }} className="m-0 font-mono text-[var(--color-fg)]">{current >= stage ? value : "Awaiting handoff"}</motion.dd>
              </div>
            ))}
          </dl>
          <div className="mt-5 border-t border-[var(--color-line)] pt-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-[var(--color-kai-bright)]"><ActiveIcon size={17} aria-hidden="true" />{active.actor}</div>
            <p className="mb-0 mt-2 min-h-28 text-sm leading-relaxed text-[var(--color-fg-dim)]">{active.detail}</p>
          </div>
        </div>
      </div>
      <p className="mb-0 mt-5 border-t border-[var(--color-line)] pt-3 text-xs text-[var(--color-fg-mut)]">Conceptual upstream flow with scheduler enforcement enabled. Highlights advance automatically and repeat; the timing is illustrative. Placement depends on available capacity. No commands run.</p>
    </figure>
  );
}
