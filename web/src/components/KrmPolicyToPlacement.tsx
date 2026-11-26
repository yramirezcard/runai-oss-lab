"use client";

import { useEffect, useState, type ReactNode } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { ArrowDown, ArrowUp, Boxes, Building2, FolderKanban, GitBranch, ListTree, Network, Pause, Play, RotateCcw, Server, UserRound, type LucideIcon } from "lucide-react";

const tones = {
  policy: { color: "var(--color-kai-bright)", label: "Administrator policy" },
  derived: { color: "#0284c7", label: "KRM-managed objects" },
  workload: { color: "#a855f7", label: "Example workload / scheduling" },
  nodes: { color: "#d97706", label: "Existing cluster nodes" },
} as const;
type Tone = keyof typeof tones;
type Team = "research" | "production";
type Pool = "h100" | "a100";
const teams: Team[] = ["research", "production"];
const pools: { name: Pool; total: number }[] = [{ name: "h100", total: 8 }, { name: "a100", total: 16 }];
const phases = [
  { title: "Administrator defines", icon: UserRound, tone: "policy", detail: "Engineering has two projects and a separate budget in each hardware pool. Both projects may use both pools." },
  { title: "KRM reconciles", icon: GitBranch, tone: "derived", detail: "Each project receives a namespace and one queue per pool. Project queues point to engineering's queue in the same pool. Each NodePool produces a SchedulingShard." },
  { title: "Team member submits", icon: UserRound, tone: "workload", detail: "A team member submits a Pod in their project namespace. Admission adds project and scheduler context; KAI builds a PodGroup, and KRM assigns an eligible pool and its accounting queue." },
  { title: "KAI Scheduler places", icon: Network, tone: "workload", detail: "The selected pool's scheduler evaluates the assigned queue, the department ceiling, and node fit. This example assumes sufficient capacity and satisfied constraints." },
] as const;
const control = "rounded-lg border border-[var(--color-line-2)] px-3 py-2 text-xs font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-kai-bright)]";

function ObjectCard({ icon: Icon, kind, name, tone, children }: { icon: LucideIcon; kind: string; name: string; tone: Tone; children?: ReactNode }) {
  const { color } = tones[tone];
  return (
    <div className="min-w-0 rounded-lg border bg-[var(--color-panel)] p-3" style={{ borderColor: color, borderStyle: tone === "nodes" ? "dashed" : "solid", background: `color-mix(in srgb, ${color} 6%, var(--color-panel))` }}>
      <div className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-wide text-[var(--color-fg-mut)]"><Icon size={16} aria-hidden="true" className="shrink-0" style={{ color }} />{kind}</div>
      <div className="mt-1 break-words text-sm font-semibold text-[var(--color-fg)]">{name}</div>
      {children && <div className="mt-1 text-xs leading-relaxed text-[var(--color-fg-dim)]">{children}</div>}
    </div>
  );
}

function Connector({ children, up = false }: { children: ReactNode; up?: boolean }) {
  const Icon = up ? ArrowUp : ArrowDown;
  return <div className="flex items-center justify-center gap-2 py-2 text-[10px] text-[var(--color-fg-mut)]"><Icon size={18} aria-hidden="true" />{children}</div>;
}

export function KrmPolicyToPlacement() {
  const [team, setTeam] = useState<Team>("research");
  const [pool, setPool] = useState<Pool>("h100");
  const [phase, setPhase] = useState(0);
  const [playback, setPlayback] = useState<boolean | null>(null);
  const reduce = useReducedMotion();
  // Reduced-motion users see the complete map until they explicitly play or select a phase.
  const current = reduce && playback === null ? phases.length - 1 : phase;
  const playing = playback ?? !reduce;

  useEffect(() => {
    if (!playing) return;
    const timer = window.setTimeout(() => {
      if (phase === phases.length - 1) setPlayback(false);
      else setPhase(phase + 1);
    }, 6500);
    return () => window.clearTimeout(timer);
  }, [phase, playing]);

  function stage(index: number, children: ReactNode) {
    const { title, icon: Icon, tone, detail } = phases[index];
    return (
      <section aria-label={title} className="rounded-xl border border-[var(--color-line)] bg-[var(--color-bg)] p-4">
        <div className="mb-3 flex items-center gap-2">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border text-xs font-bold" style={{ borderColor: tones[tone].color }}>{index + 1}</span>
          <Icon size={18} aria-hidden="true" style={{ color: tones[tone].color }} />
          <h4 className="m-0 text-sm font-bold">{title}</h4>
        </div>
        {current >= index ? <motion.div initial={reduce ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: reduce ? 0 : 0.4 }}>
          <p className="mb-4 mt-0 text-xs leading-relaxed text-[var(--color-fg-dim)]">{detail}</p>
          {children}
        </motion.div> : <p className="mb-0 text-xs text-[var(--color-fg-mut)]">Appears in the next part of the animation.</p>}
      </section>
    );
  }

  function replay() { setPhase(0); setPlayback(true); }

  return (
    <figure className="not-prose my-7 rounded-2xl border border-[var(--color-line)] bg-[var(--color-bg-2)] p-4 sm:p-6">
      <figcaption>
        <div className="text-lg font-bold">Two projects, two pools, one path to placement</div>
        <p className="mb-0 mt-1 text-sm text-[var(--color-fg-dim)]">Watch the map build from policy to a scheduled workload. Both projects and both hardware pools stay in view as the stages appear.</p>
      </figcaption>
      <div className="my-4 flex flex-wrap gap-2">
        <button type="button" aria-label={playing ? "Pause combined diagram animation" : "Play combined diagram animation"} onClick={() => { if (!playing && current === 3) replay(); else setPlayback(!playing); }} className={`${control} inline-flex items-center gap-2`}>
          {playing ? <Pause size={14} aria-hidden="true" /> : <Play size={14} aria-hidden="true" />}{playing ? "Pause" : "Play"}
        </button>
        <button type="button" onClick={replay} className={`${control} inline-flex items-center gap-2`}><RotateCcw size={14} aria-hidden="true" />Replay</button>
        <button type="button" onClick={() => { setPhase(3); setPlayback(false); }} className={control}>Show complete map</button>
      </div>
      <div role="group" aria-label="Choose a policy-to-placement stage" className="mb-4 flex flex-wrap gap-2">
        {phases.map(({ title }, index) => <button key={title} type="button" aria-pressed={current === index} onClick={() => { setPhase(index); setPlayback(false); }} className={`${control} ${current === index ? "border-[var(--color-kai-bright)] bg-[var(--color-chip-bg)] text-[var(--color-chip-fg)]" : "text-[var(--color-fg-dim)]"}`}>{title}</button>)}
      </div>
      <div aria-label="Combined diagram legend" className="mb-5 flex flex-wrap gap-x-4 gap-y-2">
        {Object.entries(tones).map(([key, { color, label }]) => <span key={key} className="inline-flex items-center gap-2 text-[10px] text-[var(--color-fg-dim)]"><span aria-hidden="true" className="h-3 w-4 rounded-sm border-2" style={{ borderColor: color, borderStyle: key === "nodes" ? "dashed" : "solid" }} />{label}</span>)}
      </div>

      <div className="space-y-3">
        {stage(0, <div className="grid gap-5 lg:grid-cols-2">
          <div>
            <ObjectCard icon={Building2} kind="Department" name="engineering" tone="policy">Shared ceilings: 8 H100 GPUs · 16 A100 GPUs</ObjectCard>
            <Connector up>both projects have parent: engineering</Connector>
            <div className="grid gap-2 sm:grid-cols-2">{teams.map((name) => <ObjectCard key={name} icon={FolderKanban} kind="Project" name={name} tone="policy">H100: guarantee 4, ceiling 8<br />A100: guarantee 8, ceiling 16</ObjectCard>)}</div>
          </div>
          <div className="space-y-3">
            <div className="text-xs font-semibold text-[var(--color-fg-mut)]">Infrastructure policy · membership by node labels</div>
            {pools.map(({ name, total }) => <ObjectCard key={name} icon={Server} kind="NodePool" name={name} tone="policy">Selects the {name.toUpperCase()} fleet · {total} GPUs</ObjectCard>)}
          </div>
        </div>)}

        {stage(1, <>
          <div className="mb-4 grid gap-2 sm:grid-cols-2">{teams.map((name) => <ObjectCard key={name} icon={Boxes} kind={`Namespace from Project ${name}`} name={`kai-${name}`} tone="derived">A place for this team's workloads</ObjectCard>)}</div>
          <div className="grid gap-4 lg:grid-cols-2">{pools.map(({ name, total }) => <div key={name} className="rounded-xl border border-[var(--color-line-2)] p-3">
            <div className="mb-3 text-xs font-bold">{name.toUpperCase()} pool · independent budget</div>
            <ObjectCard icon={ListTree} kind="Department queue" name={`engineering-${name}`} tone="derived">Guarantee {total} · shared ceiling {total} GPUs</ObjectCard>
            <Connector up>parentQueue · same hardware pool</Connector>
            <div className="grid gap-2 sm:grid-cols-2">{teams.map((project) => <ObjectCard key={project} icon={ListTree} kind="Project queue" name={`${project}-${name}`} tone="derived">Guarantee {total / 2} · ceiling {total} GPUs</ObjectCard>)}</div>
            <div className="mt-3"><ObjectCard icon={GitBranch} kind={`SchedulingShard from NodePool ${name}`} name={name} tone="derived">Scheduler settings for this pool</ObjectCard></div>
          </div>)}</div>
        </>)}

        {stage(2, <>
          <div className="mb-4 flex flex-wrap gap-4 rounded-lg border border-[var(--color-line)] p-3">
            <label className="text-xs text-[var(--color-fg-dim)]">Workload project<select value={team} onChange={(event) => setTeam(event.target.value as Team)} className="ml-2 rounded border border-[var(--color-line-2)] bg-[var(--color-panel)] p-1.5 text-[var(--color-fg)]">{teams.map((name) => <option key={name} value={name}>{name}</option>)}</select></label>
            <label className="text-xs text-[var(--color-fg-dim)]">Requested pool<select value={pool} onChange={(event) => setPool(event.target.value as Pool)} className="ml-2 rounded border border-[var(--color-line-2)] bg-[var(--color-panel)] p-1.5 text-[var(--color-fg)]">{pools.map(({ name }) => <option key={name} value={name}>{name.toUpperCase()}</option>)}</select></label>
          </div>
          <div className="flex flex-col gap-2 lg:flex-row lg:items-center">
            <div className="min-w-0 flex-1"><ObjectCard icon={UserRound} kind="Team member" name={`${team} user`} tone="workload">Submits an ordinary Pod</ObjectCard></div>
            <ArrowDown size={18} aria-hidden="true" className="self-center text-[var(--color-fg-mut)] lg:-rotate-90" />
            <div className="min-w-0 flex-1"><ObjectCard icon={Boxes} kind="Submission namespace" name={`kai-${team}`} tone="derived">Admission adds project context</ObjectCard></div>
            <ArrowDown size={18} aria-hidden="true" className="self-center text-[var(--color-fg-mut)] lg:-rotate-90" />
            <div className="min-w-0 flex-1"><ObjectCard icon={Boxes} kind="KAI PodGroup · KRM assignment" name={`${team} workload`} tone="workload">Pool: {pool}<br />Queue: {team}-{pool}</ObjectCard></div>
          </div>
          <p className="mb-0 mt-3 text-[10px] text-[var(--color-fg-mut)]">The selectors change only the example workload. Both projects have queues in both pools; this example requests the selected pool explicitly.</p>
        </>)}

        {stage(3, <div className="grid gap-4 lg:grid-cols-2">{pools.map(({ name }) => {
          const selected = pool === name;
          return <div key={name} className="rounded-xl border-2 p-3" style={{ borderColor: selected ? tones.workload.color : "var(--color-line)" }}>
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs font-bold">{name.toUpperCase()} scheduling lane{selected && <span className="rounded-full bg-[var(--color-panel-2)] px-2 py-1 text-[10px]">Example workload route</span>}</div>
            <div className="mb-3 flex flex-wrap gap-2">{teams.map((project) => <span key={project} className="rounded border px-2 py-1 font-mono text-[10px]" style={{ borderColor: selected && project === team ? tones.workload.color : tones.derived.color }}>{project}-{name}</span>)}</div>
            <ObjectCard icon={Network} kind="KAI Scheduler" name={`${name} shard`} tone="workload">{selected ? `Evaluates ${team}-${name} and its parent queue` : 'Evaluates this pool’s own queued workloads'}</ObjectCard>
            <div className="relative">
              <Connector>{selected ? "quota + node fit → placement" : "pool-specific scheduling"}</Connector>
              {selected && !reduce && <motion.span key={`${team}-${pool}-${playing}`} aria-hidden="true" className="absolute left-1/2 top-0 h-2 w-2 rounded-full" style={{ background: tones.workload.color }} initial={{ y: 0 }} animate={{ y: playing ? [0, 25] : 12 }} transition={playing ? { duration: 1.5, repeat: Infinity, ease: "linear" } : { duration: 0 }} />}
            </div>
            <ObjectCard icon={Server} kind="Existing cluster nodes" name={`${name.toUpperCase()} fleet`} tone="nodes">Selected by NodePool {name}{selected && <span className="mt-2 block rounded border px-2 py-1 font-semibold" style={{ borderColor: tones.workload.color }}>Example Pod → eligible {name.toUpperCase()} node</span>}</ObjectCard>
          </div>;
        })}</div>)}
      </div>
      <p className="mb-0 mt-4 border-t border-[var(--color-line)] pt-3 text-[10px] leading-relaxed text-[var(--color-fg-mut)]">Conceptual example, not live cluster state. The animation reveals stages in order and stops on the complete map. Timing is illustrative; assignment does not guarantee immediate scheduling. No commands run.</p>
    </figure>
  );
}
