"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { motion, useInView, useReducedMotion } from "framer-motion";
import { Boxes, Building2, Cpu, FolderKanban, GitBranch, ListTree, Network, Pause, Play, RotateCcw, Server, Send, Users, type LucideIcon } from "lucide-react";

const panel = "not-prose my-7 rounded-2xl border border-[var(--color-line)] bg-[var(--color-bg-2)] p-4 sm:p-6";
const button = "rounded-lg border px-3 py-2 text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-kai-bright)]";

function Choice({ active, children, onClick }: { active: boolean; children: ReactNode; onClick: () => void }) {
  return <button type="button" aria-pressed={active} onClick={onClick} className={`${button} ${active ? "border-[var(--color-kai-bright)] bg-[var(--color-chip-bg)] text-[var(--color-chip-fg)]" : "border-[var(--color-line-2)] text-[var(--color-fg-dim)]"}`}>{children}</button>;
}

const objectSources = {
  authored: { color: "var(--color-kai-bright)", label: "Administrator creates", badge: "Admin", detail: "Department · Project · NodePool", dash: undefined },
  derived: { color: "#0284c7", label: "KRM maintains", badge: "KRM", detail: "Queue · Namespace · SchedulingShard", dash: undefined },
  existing: { color: "#d97706", label: "Existing infrastructure", badge: "Existing", detail: "Cluster nodes · selected by labels", dash: "6 4" },
} as const;

const objectModelSteps = [
  { title: "Administrator creates node pools", detail: "The h100 and a100 NodePools select existing fleets by node label. These are separate pools of capacity." },
  { title: "KRM creates scheduling shards", detail: "KRM reconciles one SchedulingShard for each NodePool, carrying the scheduler configuration for that pool." },
  { title: "Administrator creates a department", detail: "Engineering declares a shared budget of 8 H100 GPUs and 16 A100 GPUs. The budgets remain independent." },
  { title: "KRM creates department queues", detail: "Engineering receives one queue in each pool. These parent queues enforce the department's per-pool budgets." },
  { title: "Administrator creates projects and divides the budget", detail: "Research and production belong to engineering. Each receives a guarantee of 4 H100 GPUs and 8 A100 GPUs, with permission to borrow up to the department's ceiling." },
  { title: "KRM provides workload namespaces", detail: "KRM reconciles kai-research for the research Project and kai-production for production. Team members submit workloads into their project's namespace." },
  { title: "KRM creates project queues", detail: "Each Project produces one queue per pool, parented to engineering's queue for that same pool. Its workload namespace connects submitted work to this project identity." },
];

export function KrmObjectModel() {
  const [step, setStep] = useState(0);
  const [playback, setPlayback] = useState<boolean | null>(null);
  const reduce = useReducedMotion();
  const figure = useRef<HTMLElement>(null);
  const inView = useInView(figure, { amount: 0.2 });
  const arrow = useId().replace(/:/g, "");
  const last = objectModelSteps.length - 1;
  const current = reduce && playback === null ? last : step;
  const playing = (playback ?? !reduce) && current < last;

  useEffect(() => {
    if (!playing || !inView) return;
    const timer = window.setTimeout(() => setStep((previous) => Math.min(previous + 1, last)), 4500);
    return () => window.clearTimeout(timer);
  }, [step, playing, inView, last]);

  function replay() { setStep(0); setPlayback(true); }
  function reveal(at: number, children: ReactNode) {
    // Reserve every position so the map stays still as objects appear.
    return <motion.g aria-hidden={current < at} initial={false} animate={{ opacity: current >= at ? 1 : 0 }} transition={{ duration: reduce ? 0 : 0.5 }} style={{ pointerEvents: current >= at ? "auto" : "none" }}>{children}</motion.g>;
  }
  function box(x: number, y: number, Icon: LucideIcon, kind: string, name: string, lines: string[], source: keyof typeof objectSources, width = 220, height = 86) {
    const { color, dash, badge } = objectSources[source];
    return <g transform={`translate(${x} ${y})`}>
      <rect width={width} height={height} rx="9" fill={`color-mix(in srgb, ${color} 8%, var(--color-panel))`} stroke={color} strokeWidth="2" strokeDasharray={dash} />
      <Icon x={12} y={12} width={17} height={17} color={color} aria-hidden="true" />
      <text x="37" y="25" fontSize="11" fill="var(--color-fg-dim)">{kind}</text>
      <text x={width - 12} y="24" textAnchor="end" fontSize="9" fill="var(--color-fg-dim)">{badge}</text>
      <text x="12" y="47" fontSize="14" fontWeight="700" fill="var(--color-fg)">{name}</text>
      {lines.map((line, index) => <text key={index} x="12" y={65 + index * 16} fontSize="10.5" fill="var(--color-fg-dim)">{line}</text>)}
    </g>;
  }
  function edge(path: string, label?: string, x = 0, y = 0) {
    return <g><path d={path} fill="none" stroke="var(--color-fg-mut)" strokeWidth="1.4" markerEnd={`url(#${arrow})`} />{label && <text x={x} y={y} textAnchor="middle" fontSize="10" fill="var(--color-fg-dim)">{label}</text>}</g>;
  }
  return <figure ref={figure} className={panel}>
    <figcaption className="mb-4">
      <div className="text-lg font-bold">Build the object model: pools → department → projects</div>
    </figcaption>
    <div className="mb-4 flex flex-wrap gap-2">
      <button type="button" aria-label={playing ? "Pause object model animation" : "Play object model animation"} onClick={() => { if (current === last) replay(); else setPlayback(!playing); }} className={`${button} inline-flex items-center gap-2 border-[var(--color-line-2)]`}>
        {playing ? <Pause size={14} aria-hidden="true" /> : <Play size={14} aria-hidden="true" />}{playing ? "Pause" : "Play"}
      </button>
      <button type="button" onClick={replay} className={`${button} inline-flex items-center gap-2 border-[var(--color-line-2)]`}><RotateCcw size={14} aria-hidden="true" />Replay</button>
      <button type="button" onClick={() => { setStep(last); setPlayback(false); }} className={`${button} border-[var(--color-line-2)]`}>Show complete map</button>
    </div>
    <div role="group" aria-label="Object model construction steps" className="mb-4 flex gap-2">
      {objectModelSteps.map(({ title }, index) => <button key={title} type="button" aria-label={title} aria-pressed={current === index} onClick={() => { setStep(index); setPlayback(false); }} className={`${button} flex-1 px-1 ${current === index ? "border-[var(--color-kai-bright)] bg-[var(--color-chip-bg)] text-[var(--color-chip-fg)]" : "border-[var(--color-line-2)]"}`}>{index + 1}</button>)}
    </div>
    <div className="mb-4 min-h-32 rounded-lg border border-[var(--color-line)] bg-[var(--color-panel)] p-3 sm:min-h-24">
      <div className="text-sm font-semibold">{objectModelSteps[current].title}</div>
      <p className="mb-0 mt-1 text-xs leading-relaxed text-[var(--color-fg-dim)]">{objectModelSteps[current].detail}</p>
    </div>
    <div aria-label="Diagram legend" className="mb-4 flex flex-wrap gap-x-5 gap-y-2">
      {Object.entries(objectSources).map(([source, { color, label, dash }]) => <span key={source} className="inline-flex items-center gap-2 text-xs text-[var(--color-fg-dim)]"><svg width="24" height="20" viewBox="0 0 24 20" aria-hidden="true"><rect x="2" y="2" width="20" height="16" rx="3" fill="none" stroke={color} strokeWidth="2" strokeDasharray={dash} /></svg>{label}</span>)}
    </div>
    <div className="overflow-x-auto rounded-xl" role="region" aria-label="Animated object model, scroll horizontally on small screens" tabIndex={0}>
      <svg viewBox="0 0 1000 950" className="min-w-[850px] w-full" role="img" aria-label="Both NodePools produce SchedulingShards. Engineering produces a parent queue per pool. Research and production each receive half the guaranteed budget and a child queue in each pool. KRM provides kai-research and kai-production as workload namespaces. Queue labels name their parentQueue explicitly.">
        <defs><marker id={arrow} markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0 0 L8 4 L0 8" fill="var(--color-fg-mut)" /></marker></defs>
        <rect width="1000" height="260" rx="12" fill="var(--color-bg)" />
        <rect y="275" width="1000" height="305" rx="12" fill="var(--color-bg)" />
        <rect y="595" width="1000" height="345" rx="12" fill="var(--color-bg)" />
        <text x="20" y="28" fontSize="12" fontWeight="700" fill="var(--color-fg-mut)">INFRASTRUCTURE · H100</text>
        <text x="520" y="28" fontSize="12" fontWeight="700" fill="var(--color-fg-mut)">INFRASTRUCTURE · A100</text>
        <text x="20" y="300" fontSize="12" fontWeight="700" fill="var(--color-fg-mut)">DEPARTMENT · INDEPENDENT PER-POOL BUDGETS</text>
        <text x="20" y="620" fontSize="12" fontWeight="700" fill="var(--color-fg-mut)">PROJECTS · BUDGET SHARES AND DERIVED QUEUES</text>

        {/* Existing hardware is context, not something the administrator creates. */}
        {box(20, 175, Server, "Existing nodes", "H100 fleet", ["8 GPUs · membership by label"], "existing", 220, 74)}
        {box(520, 175, Server, "Existing nodes", "A100 fleet", ["16 GPUs · membership by label"], "existing", 220, 74)}
        {reveal(0, <>
          {box(20, 60, Server, "NodePool", "h100", ["selects H100 nodes"], "authored")}
          {box(520, 60, Server, "NodePool", "a100", ["selects A100 nodes"], "authored")}
          {edge("M130 146 V173", "claims", 160, 165)}
          {edge("M630 146 V173", "claims", 660, 165)}
        </>)}
        {reveal(1, <>
          {edge("M240 103 H278")}
          {edge("M740 103 H778")}
          {box(280, 60, GitBranch, "SchedulingShard", "h100", ["settings for the H100 pool"], "derived", 200)}
          {box(780, 60, GitBranch, "SchedulingShard", "a100", ["settings for the A100 pool"], "derived", 200)}
        </>)}
        {reveal(2, box(380, 325, Building2, "Department", "engineering", ["H100 ceiling 8 · A100 ceiling 16"], "authored", 240))}
        {reveal(3, <>
          {edge("M460 411 V435 H220 V458", "KRM creates", 320, 430)}
          {edge("M540 411 V435 H780 V458", "KRM creates", 680, 430)}
          {box(100, 460, ListTree, "Department queue", "engineering-h100", ["guarantee 8 · ceiling 8 GPUs"], "derived", 240)}
          {box(660, 460, ListTree, "Department queue", "engineering-a100", ["guarantee 16 · ceiling 16 GPUs"], "derived", 240)}
        </>)}
        {reveal(4, <>
          {box(20, 645, FolderKanban, "Project", "research", ["parent: engineering", "guarantee: H100 4 · A100 8"], "authored", 220, 102)}
          {box(520, 645, FolderKanban, "Project", "production", ["parent: engineering", "guarantee: H100 4 · A100 8"], "authored", 220, 102)}
        </>)}
        {reveal(5, <>
          {edge("M240 696 H258")}
          {edge("M740 696 H758")}
          {box(260, 645, Boxes, "Namespace", "kai-research", ["workloads for research", "provided by KRM"], "derived", 220, 102)}
          {box(760, 645, Boxes, "Namespace", "kai-production", ["workloads for production", "provided by KRM"], "derived", 220, 102)}
        </>)}
        {reveal(6, <>
          {edge("M130 747 V775 H130 V798")}
          {edge("M130 747 V775 H370 V798")}
          {edge("M630 747 V775 H630 V798")}
          {edge("M630 747 V775 H870 V798")}
          {box(20, 800, ListTree, "Project queue", "research-h100", ["guarantee 4 · ceiling 8 GPUs", "parentQueue: engineering-h100"], "derived", 220, 102)}
          {box(260, 800, ListTree, "Project queue", "research-a100", ["guarantee 8 · ceiling 16 GPUs", "parentQueue: engineering-a100"], "derived", 220, 102)}
          {box(520, 800, ListTree, "Project queue", "production-h100", ["guarantee 4 · ceiling 8 GPUs", "parentQueue: engineering-h100"], "derived", 220, 102)}
          {box(760, 800, ListTree, "Project queue", "production-a100", ["guarantee 8 · ceiling 16 GPUs", "parentQueue: engineering-a100"], "derived", 220, 102)}
        </>)}
      </svg>
    </div>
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
