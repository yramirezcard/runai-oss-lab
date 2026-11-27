"use client";

import { useId, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { ChartNoAxesCombined, Cpu, Settings2, Workflow } from "lucide-react";

// Architecture and component roles: https://github.com/kai-scheduler/gpu-fractioning#components
const components = [
  { name: "operator", kind: "Deployment", icon: Settings2, description: "Reconciles GpuFractioningConfig and manages the node DaemonSets." },
  { name: "mpsd", kind: "DaemonSet", icon: Cpu, description: "Runs and supervises NVIDIA MPS on each GPU node, with GPU memory accounting enabled." },
  { name: "fractiond", kind: "DaemonSet · NRI plugin", icon: Workflow, description: "Injects per-container GPU memory limits through the runtime's Node Resource Interface (NRI), before the container process starts. The NVIDIA driver enforces the cap." },
  { name: "metricsd", kind: "Sidecar", icon: ChartNoAxesCombined, description: "Exports per-pod GPU memory and utilization metrics. Runs alongside fractiond in the same Pod." },
];

export function GpuFractioningArchitecture() {
  const [selected, setSelected] = useState(0);
  const reducedMotion = useReducedMotion();
  const arrowId = useId().replace(/:/g, "");
  function box(index: number, x: number, y: number, width: number) {
    const { name, kind, icon: Icon } = components[index];
    const active = selected === index;
    return <g transform={`translate(${x} ${y})`}>
      <motion.rect width={width} height="76" rx="12" fill={active ? "var(--color-chip-bg)" : "var(--color-panel)"}
        stroke={active ? "var(--color-kai-bright)" : "var(--color-line-2)"}
        animate={{ strokeWidth: active ? 2 : 1 }} transition={{ duration: reducedMotion ? 0 : 0.2 }} />
      <Icon x={16} y={17} width={20} height={20} color="var(--color-kai-bright)" aria-hidden="true" />
      <text x="46" y="33" fontSize="16" fontWeight="700" fill="var(--color-fg)">{name}</text>
      <text x="16" y="58" fontSize="11" fill="var(--color-fg-mut)">{kind}</text>
    </g>;
  }
  return (
    <figure className="not-prose my-7 overflow-hidden rounded-2xl border border-[var(--color-line)] bg-[var(--color-bg-2)]">
      <figcaption className="border-b border-[var(--color-line)] bg-white px-4 py-5 sm:px-6">
        <div className="text-xl font-bold text-black">GPU Fractioning Operator</div>
      </figcaption>
      <div className="grid lg:grid-cols-[1.05fr_1fr]">
        <div className="flex items-center bg-[var(--color-bg)] p-3 sm:p-5">
          <svg viewBox="0 0 500 500" className="w-full" role="img" aria-label="GpuFractioningConfig is reconciled by the operator. The operator manages mpsd and fractiond on selected GPU nodes. metricsd is a sidecar in the fractiond Pod.">
            <defs><marker id={arrowId} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0 0 L10 5 L0 10 Z" fill="var(--color-kai-bright)" /></marker></defs>
            <rect x="130" y="12" width="240" height="42" rx="21" fill="var(--color-chip-bg)" stroke="var(--color-kai-dim)" />
            <text x="250" y="38" textAnchor="middle" fontSize="13" fontWeight="600" fill="var(--color-chip-fg)">GpuFractioningConfig CRD</text>
            <path d="M250 54 V91" fill="none" stroke="var(--color-kai-bright)" markerEnd={`url(#${arrowId})`} />
            {box(0, 130, 96, 240)}
            <rect x="12" y="238" width="476" height="246" rx="18" fill="var(--color-bg-2)" stroke="var(--color-kai-dim)" />
            <text x="250" y="264" textAnchor="middle" fontSize="11" fontWeight="700" letterSpacing="1" fill="var(--color-kai-bright)">SELECTED GPU NODES</text>
            <path d="M250 172 V200 H123 V283 M250 200 H370 V283" fill="none" stroke="var(--color-kai-bright)" strokeWidth="1.5" markerEnd={`url(#${arrowId})`} />
            <path d="M123 272 V283" stroke="var(--color-kai-bright)" strokeWidth="1.5" markerEnd={`url(#${arrowId})`} />
            <text x="250" y="222" textAnchor="middle" fontSize="11" fill="var(--color-fg-mut)">manages both DaemonSets</text>
            {box(1, 30, 290, 186)}
            <rect x="250" y="278" width="224" height="194" rx="14" fill="none" stroke="var(--color-line-2)" strokeDasharray="4 4" />
            {box(2, 264, 290, 196)}
            <path d="M278 366 V407 H288" fill="none" stroke="var(--color-line-2)" />
            {box(3, 290, 382, 170)}
          </svg>
        </div>
        <div className="flex flex-col justify-center gap-2 border-t border-[var(--color-line)] p-3 sm:p-5 lg:border-l lg:border-t-0" role="group" aria-label="Architecture components">
          {components.map(({ name, kind, icon: Icon, description }, index) => (
            <button key={name} type="button" aria-pressed={selected === index} onClick={() => setSelected(index)}
              className={`rounded-xl border p-4 text-left transition-colors motion-reduce:transition-none ${selected === index ? "border-[var(--color-kai-dim)] bg-[var(--color-chip-bg)]" : "border-transparent hover:bg-[var(--color-panel)]"}`}>
              <span className="flex items-center gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[var(--color-kai-dim)] bg-[var(--color-bg)] text-[var(--color-kai-bright)]"><Icon size={18} aria-hidden="true" /></span>
                <span className="min-w-0"><span className="block font-semibold text-[var(--color-fg)]">{name}</span><span className="block text-xs text-[var(--color-fg-mut)]">{kind}</span></span>
              </span>
              <span className="mt-2 block text-sm leading-relaxed text-[var(--color-fg-dim)]">{description}</span>
            </button>
          ))}
        </div>
      </div>
    </figure>
  );
}
