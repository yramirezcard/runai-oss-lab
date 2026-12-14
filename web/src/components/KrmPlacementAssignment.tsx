"use client";

import { Fragment, useEffect, useId, useRef, useState, type ReactNode } from "react";
import { motion, useInView, useReducedMotion } from "framer-motion";
import { Boxes, ListTree, Pause, Play, RotateCcw, Server, UserRound, type LucideIcon } from "lucide-react";

const teams = ["research", "production"] as const;
const pools = ["h100", "a100"] as const;
const steps = [
  { title: "A team member submits a Pod", detail: "The user submits work in their KRM-provided namespace. Admission resolves project identity and applies the project's default pool constraints and enforced KAI scheduler." },
  { title: "KAI creates the PodGroup", detail: "KAI groups the workload's Pods into a scheduling unit. The PodGroup initially has no assigned pool or accounting queue." },
  { title: "KRM assigns pool and queue", detail: "The pod-group-assigner selects an available candidate pool and records this project's queue for that pool on the PodGroup. The highlighted queue accounts for the workload." },
];
const tones = {
  policy: { color: "var(--color-kai-bright)", badge: "Admin", label: "Administrator policy" },
  derived: { color: "#0284c7", badge: "KRM", label: "KRM-managed objects" },
  workload: { color: "#a855f7", badge: "Workload", label: "Submitted work / assignment" },
} as const;
const button = "rounded-lg border px-3 py-2 text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-kai-bright)]";

export function KrmPlacementAssignment() {
  const [team, setTeam] = useState<(typeof teams)[number]>("research");
  const [pool, setPool] = useState<(typeof pools)[number]>("h100");
  const [step, setStep] = useState(0);
  const [playback, setPlayback] = useState<boolean | null>(null);
  const reduce = useReducedMotion();
  const figure = useRef<HTMLElement>(null);
  const inView = useInView(figure, { amount: 0.25 });
  const arrowId = useId().replace(/:/g, "");
  const current = reduce && playback === null ? 2 : step;
  const playing = (playback ?? !reduce) && current < 2;
  const assigned = current === 2;

  useEffect(() => {
    if (!playing || !inView) return;
    const timer = window.setTimeout(() => setStep((previous) => Math.min(previous + 1, 2)), 5000);
    return () => window.clearTimeout(timer);
  }, [step, playing, inView]);

  function replay() { setStep(0); setPlayback(true); }
  function reveal(at: number, children: ReactNode) {
    return <motion.g aria-hidden={current < at} initial={false} animate={{ opacity: current >= at ? 1 : 0 }} transition={{ duration: reduce ? 0 : 0.5 }}>{children}</motion.g>;
  }
  function box(x: number, y: number, Icon: LucideIcon, kind: string, name: string, lines: string[], tone: keyof typeof tones, width = 240, height = 102, selected = false) {
    const { color, badge } = tones[tone];
    return <g transform={`translate(${x} ${y})`}>
      <rect width={width} height={height} rx="9" fill={`color-mix(in srgb, ${color} 8%, var(--color-panel))`} stroke={color} strokeWidth="2" />
      {selected && <rect x="-4" y="-4" width={width + 8} height={height + 8} rx="12" fill="none" stroke={tones.workload.color} strokeWidth="2" />}
      <Icon x={12} y={12} width={17} height={17} color={color} aria-hidden="true" />
      <text x="37" y="25" fontSize="11" fill="var(--color-fg-dim)">{kind}</text>
      <text x={width - 12} y="24" textAnchor="end" fontSize="9" fill="var(--color-fg-dim)">{badge}</text>
      <text x="12" y="47" fontSize="14" fontWeight="700" fill="var(--color-fg)">{name}</text>
      {lines.map((line, index) => <text key={index} x="12" y={65 + index * 16} fontSize="10.5" fill="var(--color-fg-dim)">{line}</text>)}
    </g>;
  }
  function edge(path: string, label: string, x: number, y: number, workload = false) {
    return <g><path d={path} fill="none" stroke={workload ? tones.workload.color : "var(--color-fg-mut)"} strokeWidth={workload ? 2 : 1.4} strokeDasharray={workload ? "5 4" : undefined} markerEnd={`url(#${arrowId}-${workload ? "workload" : "relationship"})`} /><text x={x} y={y} textAnchor="middle" fontSize="10" fill="var(--color-fg-dim)">{label}</text></g>;
  }
  const poolCenter = pool === "h100" ? 250 : 750;

  return <figure ref={figure} className="not-prose my-7 rounded-2xl border border-[var(--color-line)] bg-[var(--color-bg-2)] p-4 sm:p-6">
    <figcaption className="mb-4"><div className="text-lg font-bold">Placement assignment: namespace → pool + project queue</div></figcaption>
    <fieldset className="mb-4 flex flex-wrap gap-4 rounded-lg border border-[var(--color-kai-dim)] p-3">
      <legend className="px-1 text-xs font-semibold text-[var(--color-kai-bright)]">Example project policy</legend>
      <label className="text-xs">Project<select value={team} onChange={(event) => { setTeam(event.target.value as typeof team); replay(); }} className="ml-2 rounded border border-[var(--color-line-2)] bg-[var(--color-panel)] p-2">{teams.map((name) => <option key={name}>{name}</option>)}</select></label>
      <label className="text-xs">Default pool<select value={pool} onChange={(event) => { setPool(event.target.value as typeof pool); replay(); }} className="ml-2 rounded border border-[var(--color-line-2)] bg-[var(--color-panel)] p-2">{pools.map((name) => <option key={name}>{name}</option>)}</select></label>
      <p className="m-0 basis-full text-[11px] leading-relaxed text-[var(--color-fg-dim)]">Scenario: defaultNodePools contains only {pool}; both pools are Ready and both have project queues. The Pod has no placement override. These controls change the illustration's policy, not your cluster.</p>
    </fieldset>
    <div className="mb-4 flex flex-wrap gap-2">
      <button type="button" aria-label={playing ? "Pause placement assignment animation" : "Play placement assignment animation"} onClick={() => { if (assigned) replay(); else setPlayback(!playing); }} className={`${button} inline-flex items-center gap-2 border-[var(--color-line-2)]`}>{playing ? <Pause size={14} aria-hidden="true" /> : <Play size={14} aria-hidden="true" />}{playing ? "Pause" : "Play"}</button>
      <button type="button" onClick={replay} className={`${button} inline-flex items-center gap-2 border-[var(--color-line-2)]`}><RotateCcw size={14} aria-hidden="true" />Replay</button>
      <button type="button" onClick={() => { setStep(2); setPlayback(false); }} className={`${button} border-[var(--color-line-2)]`}>Show complete map</button>
    </div>
    <div role="group" aria-label="Placement assignment steps" className="mb-4 flex gap-2">{steps.map(({ title }, index) => <button key={title} type="button" aria-label={title} aria-pressed={current === index} onClick={() => { setStep(index); setPlayback(false); }} className={`${button} flex-1 px-1 ${current === index ? "border-[var(--color-kai-bright)] bg-[var(--color-chip-bg)] text-[var(--color-chip-fg)]" : "border-[var(--color-line-2)]"}`}>{index + 1}</button>)}</div>
    <div className="mb-4 min-h-32 rounded-lg border border-[var(--color-line)] bg-[var(--color-panel)] p-3 sm:min-h-24">
      <div className="text-sm font-semibold">{steps[current].title}</div>
      <p className="mb-0 mt-1 text-xs leading-relaxed text-[var(--color-fg-dim)]">{steps[current].detail}</p>
    </div>
    <div aria-label="Placement assignment legend" className="mb-4 flex flex-wrap gap-x-5 gap-y-2">{Object.entries(tones).map(([key, { color, label }]) => <span key={key} className="inline-flex items-center gap-2 text-xs text-[var(--color-fg-dim)]"><svg width="24" height="20" viewBox="0 0 24 20" aria-hidden="true"><rect x="2" y="2" width="20" height="16" rx="3" fill="none" stroke={color} strokeWidth="2" /></svg>{label}</span>)}</div>
    <div className="overflow-x-auto rounded-xl" role="region" aria-label="Animated placement assignment, scroll horizontally on small screens" tabIndex={0}>
      <svg viewBox="0 0 1000 730" className="min-w-[850px] w-full" role="img" aria-label={`A ${team} team member submits a Pod into kai-${team}. KAI creates a PodGroup; KRM assigns the eligible ${pool} pool and ${team}-${pool} queue. Both pools and all four project queues remain visible.`}>
        <defs>{["relationship", "workload"].map((kind) => <marker key={kind} id={`${arrowId}-${kind}`} markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0 0 L8 4 L0 8" fill={kind === "workload" ? tones.workload.color : "var(--color-fg-mut)"} /></marker>)}</defs>
        <rect width="1000" height="230" rx="12" fill="var(--color-bg)" />
        <rect y="245" width="1000" height="210" rx="12" fill="var(--color-bg)" />
        <text x="20" y="28" fontSize="12" fontWeight="700" fill="var(--color-fg-mut)">SUBMISSION · PROJECT IDENTITY FROM THE NAMESPACE</text>
        <text x="20" y="273" fontSize="12" fontWeight="700" fill="var(--color-fg-mut)">KRM · POOL AND QUEUE ASSIGNMENT</text>

        <circle cx="85" cy="108" r="37" fill={`color-mix(in srgb, ${tones.workload.color} 8%, var(--color-panel))`} stroke={tones.workload.color} strokeWidth="2" />
        <UserRound x="65" y="88" width="40" height="40" color={tones.workload.color} aria-hidden="true" />
        <text x="85" y="167" textAnchor="middle" fontSize="13" fontWeight="700" fill="var(--color-fg)">{team} user</text>
        {edge("M124 108 H238", "submits Pod", 180, 97, true)}
        {box(240, 60, Boxes, "Namespace", `kai-${team}`, [`project: ${team}`, "provided by KRM"], "derived")}
        {reveal(1, <>
          {edge("M480 111 H718", "KAI groups the workload", 600, 100)}
          {box(720, 60, Boxes, "PodGroup", `${team} workload`, [`candidate pool: ${pool}`, assigned ? "pool and queue assigned by KRM" : "awaiting pool and queue assignment"], "workload", 260, 120)}
        </>)}
        {reveal(2, <>
          {edge("M850 180 V235 H650 V351 H622", "PodGroup to assigner", 755, 224)}
          {box(380, 300, ListTree, "KRM controller", "pod-group-assigner", [`pool label: ${pool}`, `spec.queue: ${team}-${pool}`], "derived")}
          {edge(`M500 402 V435 H${poolCenter} V478`, "assigns pool + project queue", poolCenter, 425, true)}
        </>)}
        {playing && inView && !reduce && current === 0 && <motion.circle aria-hidden="true" r="4" fill={tones.workload.color} initial={{ cx: 128, cy: 108 }} animate={{ cx: [128, 232], cy: 108 }} transition={{ duration: 1.6, repeat: Infinity, ease: "linear" }} />}
        {playing && inView && !reduce && current === 1 && <motion.circle aria-hidden="true" r="4" fill={tones.workload.color} initial={{ cx: 484, cy: 111 }} animate={{ cx: [484, 712], cy: 111 }} transition={{ duration: 1.6, repeat: Infinity, ease: "linear" }} />}

        {pools.map((candidate, poolIndex) => {
          const x = 20 + poolIndex * 500;
          const eligible = candidate === pool;
          return <g key={candidate}>
            <rect x={x} y="480" width="460" height="235" rx="12" fill="var(--color-bg)" stroke={assigned && eligible ? tones.workload.color : "var(--color-line)"} strokeWidth={assigned && eligible ? 2 : 1} />
            <Server x={x + 20} y="498" width="17" height="17" color={tones.policy.color} aria-hidden="true" />
            <text x={x + 45} y="512" fontSize="13" fontWeight="700" fill="var(--color-fg)">NodePool · {candidate}</text>
            <text x={x + 440} y="512" textAnchor="end" fontSize="10" fill="var(--color-fg-dim)">{eligible ? "Eligible by project defaults" : "Outside this example's defaults"}</text>
            {teams.map((owner, ownerIndex) => <Fragment key={owner}>{box(x + 20 + ownerIndex * 220, 545, ListTree, "Project queue", `${owner}-${candidate}`, [`owner: ${owner}`, `pool: ${candidate}`], "derived", 200, 102, assigned && eligible && owner === team)}</Fragment>)}
            {assigned && eligible && <text x={x + 120 + teams.indexOf(team) * 220} y="678" textAnchor="middle" fontSize="11" fontWeight="700" fill="var(--color-fg)">Workload charged here</text>}
          </g>;
        })}
      </svg>
    </div>
    <p className="mb-0 mt-3 text-xs leading-relaxed text-[var(--color-fg-dim)]">Next, KAI Scheduler checks quota and node fit. An assigned PodGroup can still wait for capacity.</p>
  </figure>;
}
