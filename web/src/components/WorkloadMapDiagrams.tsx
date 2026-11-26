// SPDX-License-Identifier: Apache-2.0
// Copyright (c) 2026 NVIDIA Corporation
// Adapted from the upstream Workload Map diagrams. See
// public/diagrams/workload-map/README.md for sources and license.
import type { ReactNode } from "react";
import { ArrowDown, Boxes, Cpu, FileCode2, GitBranch, Layers3, Network, Server, Workflow, type LucideIcon } from "lucide-react";

const panel = "not-prose my-7 rounded-2xl border border-[var(--color-line)] bg-[var(--color-bg-2)] p-4 sm:p-6";
const card = "rounded-xl border border-[var(--color-line-2)] bg-[var(--color-panel)] p-4";

function Heading({ eyebrow, children }: { eyebrow: string; children: ReactNode }) {
  return <figcaption className="mb-5">
    <div className="text-xs font-semibold uppercase tracking-wider text-[var(--color-kai-bright)]">{eyebrow}</div>
    <div className="mt-1 text-xl font-bold text-[var(--color-fg)]">{children}</div>
  </figcaption>;
}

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

export function WorkloadMapTree() {
  return <figure className={panel} aria-label="Example LeaderWorkerSet demo has two groups, each with a leader and worker Pod. Four Pods request 32 GPUs in total. Each group is one gang.">
    <Heading eyebrow="Workload structure">One workload, two scheduling groups</Heading>
    <div className="mx-auto max-w-lg rounded-xl border border-[var(--color-kai-bright)] bg-[var(--color-panel)] p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Label icon={Workflow}>LeaderWorkerSet · demo</Label>
        <span className="rounded-full bg-[var(--color-chip-bg)] px-2.5 py-1 text-xs font-semibold text-[var(--color-chip-fg)]">Running</span>
      </div>
      <p className="mb-0 mt-2 text-sm text-[var(--color-fg-dim)]">4 Pods · 32 GPUs requested</p>
      <p className="mb-0 mt-1 text-xs text-[var(--color-fg-mut)]">Gang scheduled per group</p>
    </div>
    <Connector />
    <div className="grid gap-4 sm:grid-cols-2">
      {[0, 1].map((group) => <div key={group} className="rounded-xl border border-[var(--color-kai-dim)] bg-[var(--color-bg)] p-3 sm:p-4">
        <Label icon={GitBranch}>group[{group}]</Label>
        <p className="mb-0 mt-2 text-sm text-[var(--color-fg-dim)]">2/2 ready · 16 GPUs</p>
        <div className="mt-2 inline-flex items-center gap-1.5 rounded-md bg-[var(--color-chip-bg)] px-2 py-1 text-xs font-medium text-[var(--color-chip-fg)]"><Boxes size={14} aria-hidden="true" />Leader + worker · one gang</div>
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
    <Attribution tree />
  </figure>;
}
