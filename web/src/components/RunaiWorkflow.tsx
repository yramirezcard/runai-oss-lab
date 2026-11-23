"use client";

import { useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { ArrowDown, ArrowRight, ChartNoAxesCombined, ListChecks, Send, Server } from "lucide-react";

const steps = [
  { Icon: Send, title: "Submit", location: "UI · API · CLI", description: "A practitioner requests a workload and its resources through a Run:ai interface." },
  { Icon: ListChecks, title: "Govern", location: "Control plane", description: "The control plane checks identity and policy, then records the desired workload state." },
  { Icon: Server, title: "Schedule & run", location: "Run:ai cluster + Kubernetes", description: "Cluster services synchronize the request. The scheduler selects placement; Kubernetes runs the containers on real compute." },
  { Icon: ChartNoAxesCombined, title: "Observe", location: "Cluster → control plane", description: "Status and operational metrics return to the control plane so teams can track progress and usage." },
];

export function RunaiWorkflow() {
  const [active, setActive] = useState(0);
  const reducedMotion = useReducedMotion();
  return (
    <figure className="not-prose my-7 rounded-2xl border border-[var(--color-line)] bg-[var(--color-bg-2)] p-4 sm:p-6">
      <figcaption className="mb-4 text-sm text-[var(--color-fg-mut)]">Select a step to follow a workload through the platform.</figcaption>
      <div role="group" aria-label="Workload workflow steps" className="grid gap-2 sm:grid-cols-4">
        {steps.map(({ Icon, title, location }, index) => (
          <button
            key={title}
            type="button"
            aria-pressed={active === index}
            aria-controls="runai-workflow-detail"
            onClick={() => setActive(index)}
            className={`relative min-w-0 rounded-xl border p-4 text-left transition-colors ${active === index ? "border-[var(--color-kai)] bg-[var(--color-panel-2)]" : "border-[var(--color-line)] bg-[var(--color-panel)] hover:border-[var(--color-kai-dim)]"}`}
          >
            <div className="mb-3 flex items-center justify-between text-[var(--color-kai-bright)]">
              <Icon aria-hidden="true" size={22} />
              <span className="text-xs font-mono">0{index + 1}</span>
            </div>
            <div className="text-sm font-semibold text-[var(--color-fg)]">{title}</div>
            <div className="mt-1 text-xs text-[var(--color-fg-mut)]">{location}</div>
            {index < steps.length - 1 && <>
              <ArrowRight aria-hidden="true" size={16} className="absolute -right-3 top-1/2 z-10 hidden rounded-full bg-[var(--color-bg-2)] text-[var(--color-kai-bright)] sm:block" />
              <ArrowDown aria-hidden="true" size={16} className="absolute -bottom-3 left-1/2 z-10 rounded-full bg-[var(--color-bg-2)] text-[var(--color-kai-bright)] sm:hidden" />
            </>}
          </button>
        ))}
      </div>
      <div id="runai-workflow-detail" aria-live="polite" aria-atomic="true" className="mt-4 rounded-xl border border-[var(--color-line)] bg-[var(--color-bg)] p-4">
        <motion.div key={active} initial={reducedMotion ? false : { opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.2 }}>
          <p className="m-0 text-sm font-semibold text-[var(--color-kai-bright)]">{active + 1}. {steps[active].title}</p>
          <p className="mb-0 mt-2 text-sm leading-relaxed text-[var(--color-fg-dim)]">{steps[active].description}</p>
        </motion.div>
      </div>
    </figure>
  );
}
