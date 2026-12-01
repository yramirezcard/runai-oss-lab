"use client";

// SPDX-License-Identifier: Apache-2.0
// Copyright (c) 2026 NVIDIA Corporation
// Adapted from the upstream Workload Map diagrams. See
// public/diagrams/workload-map/README.md for sources and license.

import { useEffect, useRef, useState, type ReactNode } from "react";
import { motion, useInView, useReducedMotion } from "framer-motion";
import { ArrowDown, Boxes, Cpu, FileCode2, GitBranch, Layers3, Network, Pause, Play, RotateCcw, Server, Workflow, type LucideIcon } from "lucide-react";

const panel = "not-prose my-7 rounded-2xl border border-[var(--color-line)] bg-[var(--color-bg-2)] p-4 sm:p-6";
const card = "rounded-xl border border-[var(--color-line-2)] bg-[var(--color-panel)] p-4";

function Label({ icon: Icon, children }: { icon: LucideIcon; children: ReactNode }) {
  return <div className="flex items-center gap-2 font-semibold text-[var(--color-fg)]">
    <Icon size={20} aria-hidden="true" className="shrink-0 text-[var(--color-kai-bright)]" />
    {children}
  </div>;
}

function Connector() {
  return <div aria-hidden="true" className="flex justify-center py-3 text-[var(--color-kai-bright)]"><ArrowDown size={22} /></div>;
}

function Attribution({ tree = false }: { tree?: boolean }) {
  return <p className="mb-0 mt-4 text-xs leading-relaxed text-[var(--color-fg-mut)]">
    Adapted from the upstream <a className="underline underline-offset-2" href={`https://github.com/dsx-ai-factory/workload-map/blob/f5c1fdf4b80624f139a5dd0bd3d0043e036e1705/docs/assets/${tree ? "lws-workload-tree" : "workload-map-layers"}.svg`}>Workload Map diagram</a>.
    {tree && " Example data, including Running status and node assignments; this is not an observation of the lab cluster."}
  </p>;
}

export function WorkloadMapLayers() {
  return <figure className={panel} aria-label="Workload Map connects platforms to workload definitions through its component API">
    <figcaption className="mb-5 text-xs font-semibold uppercase tracking-wider text-[var(--color-kai-bright)]">Structure to a common view</figcaption>
    <div className={card}>
      <Label icon={Network}>Your platform</Label>
      <p className="mb-0 mt-2 text-sm text-[var(--color-fg-dim)]">Scheduler, controller, dashboard, or CLI</p>
    </div>
    <Connector />
    <div className="rounded-xl border-2 border-[var(--color-kai-dim)] bg-[var(--color-bg)] p-4">
      <Label icon={Layers3}>Workload Map · Component API</Label>
      <p className="mb-0 mt-2 text-sm text-[var(--color-fg-dim)]">Extract pods · Update specs · Read status</p>
    </div>
    <Connector />
    <div className="rounded-xl border border-[var(--color-line-2)] bg-[var(--color-bg)] p-4">
      <div className="mb-3 text-xs font-semibold uppercase tracking-wider text-[var(--color-fg-mut)]">One definition for each workload type</div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {["JobSet", "RayCluster", "PyTorchJob", "Your CRD"].map((name) => <div key={name} className={`${card} ${name === "Your CRD" ? "border-dashed border-[var(--color-kai-bright)]" : ""}`}>
          <Label icon={FileCode2}>{name}</Label>
          <p className="mb-0 mt-1 text-xs text-[var(--color-fg-mut)]">Karta definition</p>
        </div>)}
      </div>
    </div>
  </figure>;
}

const lwsSteps = [
  {
    title: "One object hides the groups",
    detail: "A researcher submits one LeaderWorkerSet named demo. spec.replicas is 2 and leaderWorkerTemplate.size is 2. The groups, both pod templates, and the label that ties a pod to its group are nested in fields only this API knows.",
  },
  {
    title: "Copies and roles come apart",
    detail: "replicas is how many identical groups exist. size is how many pods sit in each group: one leader and one worker. Group 0 and group 1 are copies. Leader and worker are different roles, each with its own pod template.",
  },
  {
    title: "The Karta is the shared reading",
    detail: "The definition records the leader template, the worker template, and the counts. Its gang instruction groups pods that share the workload name and the same group-index. KAI Scheduler can admit that gang from the Karta. A JobSet uses another Karta, and the same consumer.",
  },
];

export function WorkloadMapTree() {
  const [step, setStep] = useState(0);
  const [playback, setPlayback] = useState<boolean | null>(null);
  const reduce = useReducedMotion();
  const figure = useRef<HTMLElement>(null);
  const inView = useInView(figure, { amount: 0.35 });
  const last = lwsSteps.length - 1;
  const current = reduce && playback === null ? last : step;
  const playing = (playback ?? !reduce) && current < last;

  useEffect(() => {
    if (!playing || !inView) return;
    const timer = window.setTimeout(() => setStep((previous) => Math.min(previous + 1, last)), 6000);
    return () => window.clearTimeout(timer);
  }, [step, playing, inView, last]);

  function replay() {
    setStep(0);
    setPlayback(true);
  }
  function reveal(at: number, children: ReactNode) {
    const visible = current >= at;
    return <motion.div initial={false} animate={{ height: visible ? "auto" : 0, opacity: visible ? 1 : 0 }} transition={{ duration: reduce ? 0 : 0.4, ease: "easeOut" }} className="overflow-hidden" aria-hidden={!visible}>{children}</motion.div>;
  }

  return <figure ref={figure} className="not-prose my-3! rounded-2xl border border-[var(--color-line)] bg-[var(--color-bg-2)] p-4 sm:p-5" aria-label="LeaderWorkerSet demo starts as one object with two groups of one leader and one worker. The Karta records the templates and groups pods that share a group-index into one gang.">
    <figcaption className="mb-4">
      <div className="text-xs font-semibold uppercase tracking-wider text-[var(--color-kai-bright)]">LeaderWorkerSet</div>
      <div className="mt-1 text-xl font-bold text-[var(--color-fg)]">One object, two gangs</div>
    </figcaption>
    <div className="mb-3 flex flex-wrap items-center gap-2">
      <button type="button" aria-label={playing ? "Pause LeaderWorkerSet animation" : "Play LeaderWorkerSet animation"} onClick={() => { if (current === last) replay(); else setPlayback(!playing); }} className="inline-flex items-center gap-2 rounded-lg border border-[var(--color-line-2)] px-3 py-1.5 text-sm text-[var(--color-fg)]">
        {playing ? <Pause size={14} aria-hidden="true" /> : <Play size={14} aria-hidden="true" />}{playing ? "Pause" : "Play"}
      </button>
      <button type="button" onClick={replay} className="inline-flex items-center gap-2 rounded-lg border border-[var(--color-line-2)] px-3 py-1.5 text-sm text-[var(--color-fg)]"><RotateCcw size={14} aria-hidden="true" />Replay</button>
      <div role="group" aria-label="LeaderWorkerSet explanation steps" className="flex gap-2">
        {lwsSteps.map(({ title }, index) => <button key={title} type="button" aria-label={title} aria-pressed={current === index} onClick={() => { setStep(index); setPlayback(false); }} className={`rounded-lg border px-3 py-1.5 text-sm ${current === index ? "border-[var(--color-kai-bright)] bg-[var(--color-chip-bg)] text-[var(--color-chip-fg)]" : "border-[var(--color-line-2)] text-[var(--color-fg)]"}`}>{index + 1}</button>)}
      </div>
    </div>
    <div aria-live="polite" className="mb-4 min-h-24 rounded-lg border border-[var(--color-line)] bg-[var(--color-panel)] p-3">
      <div className="text-sm font-semibold text-[var(--color-fg)]">{lwsSteps[current].title}</div>
      <p className="mb-0 mt-1 text-sm leading-relaxed text-[var(--color-fg-dim)]">{lwsSteps[current].detail}</p>
    </div>
    <div className="mx-auto max-w-lg rounded-xl border border-[var(--color-kai-bright)] bg-[var(--color-panel)] p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Label icon={Workflow}>LeaderWorkerSet · demo</Label>
        <span className="rounded-full bg-[var(--color-chip-bg)] px-2.5 py-1 text-xs font-semibold text-[var(--color-chip-fg)]">Running</span>
      </div>
      <p className="mb-0 mt-2 text-sm text-[var(--color-fg-dim)]">spec.replicas: 2 · size: 2</p>
      <p className="mb-0 mt-1 text-sm text-[var(--color-fg-dim)]">4 Pods · 32 GPUs requested</p>
    </div>
    {reveal(1, <>
      <Connector />
      <div className="grid gap-4 sm:grid-cols-2">
        {[0, 1].map((group) => <div key={group} className={`rounded-xl border bg-[var(--color-bg)] p-3 sm:p-4 ${current >= 2 ? "border-[var(--color-kai-bright)]" : "border-[var(--color-kai-dim)]"}`}>
          <Label icon={GitBranch}>group[{group}]</Label>
          <p className="mb-0 mt-2 text-sm text-[var(--color-fg-dim)]">2/2 ready · 16 GPUs</p>
          <div className="mt-2 inline-flex items-center gap-1.5 rounded-md bg-[var(--color-chip-bg)] px-2 py-1 text-xs font-medium text-[var(--color-chip-fg)]"><Boxes size={14} aria-hidden="true" />{current >= 2 ? "One gang · same group-index" : "Leader + worker"}</div>
          <Connector />
          <div className="space-y-3">
            {["leader", "worker"].map((role, index) => <div key={role} className={card}>
              <Label icon={Cpu}>{`demo-${group}${index ? "-1" : ""}`}</Label>
              <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[var(--color-fg-dim)]">
                <span className="inline-flex items-center gap-1.5"><span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-[var(--color-kai)]" />Running</span>
                <span>· {role}</span>
              </div>
              <div className="mt-2 flex items-center gap-1.5 text-xs text-[var(--color-fg-mut)]"><Server size={14} aria-hidden="true" />{`node-0${group * 2 + index + 1}`} · 8 GPUs</div>
            </div>)}
          </div>
        </div>)}
      </div>
    </>)}
    {reveal(2, <>
      <Connector />
      <div className="rounded-xl border-2 border-[var(--color-kai-bright)] bg-[var(--color-panel)] p-4">
        <Label icon={Layers3}>Karta · leaderworkerset</Label>
        <dl className="mt-3 space-y-2 text-sm">
          {[
            ["Leader template", "leaderWorkerTemplate.leaderTemplate"],
            ["Worker template", "leaderWorkerTemplate.workerTemplate"],
            ["Leader count", "spec.replicas"],
            ["Worker count", "replicas × (size − 1)"],
            ["Same gang", "workload name + group-index"],
          ].map(([label, value]) => <div key={label} className="flex flex-col gap-0.5 sm:flex-row sm:items-baseline sm:justify-between sm:gap-4">
            <dt className="text-[var(--color-fg-dim)]">{label}</dt>
            <dd className="mb-0 font-mono text-xs text-[var(--color-fg)]">{value}</dd>
          </div>)}
        </dl>
      </div>
    </>)}
    <Attribution tree />
  </figure>;
}
