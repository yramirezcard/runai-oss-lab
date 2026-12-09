"use client";

import { useId, useState } from "react";
import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";
import { ArrowRight, Boxes, Cpu, ExternalLink, Gauge, Layers3, Network, Workflow, type LucideIcon } from "lucide-react";
type Project = {
  id: string;
  name: string;
  role: string;
  Icon: LucideIcon;
  summary: string;
  capabilities: string[];
  example: string;
  boundary: string;
  repo: string;
  lesson?: string;
};

// Content adapted from the supplied enablement deck, slides 12 and 15–18.
// Related projects remain separate from the four modular platform components.
const components: Project[] = [
  {
    id: "scheduler", name: "KAI Scheduler", role: "Scheduling & placement", Icon: Gauge,
    summary: "Decides where and when AI workloads run, balancing team entitlements with available GPU capacity.",
    capabilities: ["Hierarchical queues, fair share, and borrowing of idle capacity", "Gang scheduling for workers that need to start together", "Topology-aware placement, bin-packing, preemption, and reclaim"],
    example: "A distributed training job needs its workers admitted together and placed near the GPU interconnects they depend on.",
    boundary: "KAI Scheduler makes placement decisions. The resource-management layer supplies the organizational configuration.",
    repo: "https://github.com/kai-scheduler/KAI-Scheduler", lesson: "scheduling",
  },
  {
    id: "resource-management", name: "KAI Resource Management", role: "Organizational policy & quota", Icon: Network,
    summary: "Connects the organization to the cluster: teams become projects and departments, with resource entitlements scoped to node pools.",
    capabilities: ["Projects and departments model teams and shared budgets", "Node pools give quotas a hardware scope", "Controllers connect project namespaces to scheduler queues"],
    example: "A research team has an H100 entitlement and a separate A100 entitlement, while its workloads use the project's namespace.",
    boundary: "Resource Management writes configuration; KAI Scheduler reads it and decides where workloads run.",
    repo: "https://github.com/kai-scheduler/kai-resource-management", lesson: "resource-management",
  },
  {
    id: "fractioning", name: "GPU Fractioning Operator", role: "GPU fractions & telemetry", Icon: Cpu,
    summary: "Turns fractional allocations into per-container GPU memory boundaries on the node and reports usage for each Pod.",
    capabilities: ["Applies memory settings before the container starts", "Runs and supervises MPS with memory accounting", "Exports per-Pod GPU memory and utilization metrics"],
    example: "Several smaller notebooks share a real GPU, each with a memory cap and its own usage measurements.",
    boundary: "KAI Scheduler selects the GPU and allocation; the fractioning stack enforces the memory boundary. A memory share is not a throughput guarantee.",
    repo: "https://github.com/kai-scheduler/gpu-fractioning", lesson: "gpu-fractions",
  },
  {
    id: "workload-map", name: "Workload Map", role: "Workload description & semantics", Icon: Workflow,
    summary: "Gives platform tools a common contract for understanding different Kubernetes AI workload types through declarative Karta definitions.",
    capabilities: ["Describes workload components, Pod templates, scale, and status", "Exposes a common schema through a Go library and optional operator", "Lets consumers interpret workload structure without a custom adapter for every type"],
    example: "A platform tool reads the structure of a PyTorchJob and a RayCluster through their definitions instead of hard-coding both APIs.",
    boundary: "Workload Map describes workloads. Scheduling and autoscaling decisions belong to the tools that consume those descriptions.",
    repo: "https://github.com/dsx-ai-factory/workload-map", lesson: "workload-map",
  },
];

const related: Project[] = [
  {
    id: "model-streamer", name: "Model Streamer", role: "Accelerated model loading", Icon: Layers3,
    summary: "Loads model weights from storage toward GPU memory with parallel reads and streaming, helping reduce inference startup time.",
    capabilities: ["Reads tensors concurrently from local or remote storage", "Overlaps storage reads with transfers toward the GPU", "Provides a Python SDK backed by a C++ implementation"],
    example: "An inference replica needs to load a large model before it can serve its first request.",
    boundary: "A complementary project focused on loading model weights; it does not replace the scheduler or resource-governance layer.",
    repo: "https://github.com/dsx-ai-factory/model-streamer",
  },
  {
    id: "grove", name: "Grove", role: "Workload deployment & scaling", Icon: Boxes,
    summary: "Describes a multi-component inference system and coordinates its deployment and scaling across roles and groups.",
    capabilities: ["Defines roles, dependencies, and startup ordering", "Coordinates scaling of components and component groups", "Generates gang and topology constraints for a compatible scheduler"],
    example: "An inference service has routers, prefill workers, and decode workers that must be deployed and scaled as a coordinated system.",
    boundary: "A complementary workload-orchestration project. A compatible scheduler still makes the placement decisions.",
    repo: "https://github.com/ai-dynamo/grove",
  },
];

export function RunaiProjects() {
  const [active, setActive] = useState(components[0]);
  const reducedMotion = useReducedMotion();
  const id = useId();
  const detailId = `${id}-details`;
  const titleId = `${id}-title`;
  const isRelated = related.some((project) => project.id === active.id);

  function projectButton(project: Project) {
    const selected = project.id === active.id;
    const Icon = project.Icon;
    return <button
      key={project.id}
      type="button"
      className="relative flex w-full min-w-0 cursor-pointer flex-col overflow-hidden rounded-[.6rem] border border-[var(--color-line-2)] bg-[var(--color-panel)] p-4 text-left transition-colors hover:border-[var(--color-kai-bright)] hover:bg-[var(--color-panel-2)] aria-pressed:border-[var(--color-kai-bright)] aria-pressed:bg-[var(--color-chip-bg)] motion-reduce:transition-none"
      aria-pressed={selected}
      aria-controls={detailId}
      onClick={() => setActive(project)}
    >
      <span className="mb-3 flex w-full items-center justify-between text-[var(--color-kai-bright)]"><Icon size={23} aria-hidden="true" /><ArrowRight size={16} aria-hidden="true" /></span>
      <span className="text-[.85rem] font-semibold text-[var(--color-fg)]">{project.name}</span>
      <span className="mt-1.5 block text-[.7rem] text-[var(--color-fg-mut)]">{project.role}</span>
      {selected && <motion.span
        layoutId={reducedMotion ? undefined : `${id}-selection`}
        className="absolute inset-x-0 bottom-0 h-[3px] bg-[var(--color-kai)]"
        transition={{ duration: reducedMotion ? 0 : 0.2 }}
        aria-hidden="true"
      />}
    </button>;
  }

  const eyebrow = "text-[.7rem] font-bold uppercase tracking-[.09em] text-[var(--color-kai-bright)]";
  const groupLabel = "mb-3 text-[.65rem] font-bold uppercase tracking-[.08em] text-[var(--color-fg-mut)]";
  const grid = "grid gap-2.5 min-[480px]:grid-cols-2";
  const link = "inline-flex items-center gap-1.5 text-xs";

  return <figure className="not-prose my-7 rounded-2xl border border-[var(--color-line)] bg-[var(--color-bg-2)] p-[clamp(1rem,3vw,1.5rem)] leading-normal">
    <figcaption className="mb-6 grid gap-2">
      <span className={eyebrow}>One platform · modular building blocks</span>
      <span className="text-xl font-bold text-[var(--color-fg)]">Explore the Run:ai open-source projects</span>
      <span className="text-[.8rem] text-[var(--color-fg-mut)]">Select a project to discover its role.</span>
    </figcaption>
    <div className="grid items-start gap-5 min-[1100px]:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
      <div>
        <div className="rounded-t-[.8rem] border border-[var(--color-kai-dim)] bg-[var(--color-chip-bg)] p-5">
          <div className="flex items-center gap-2.5 font-bold text-[var(--color-fg)]"><Layers3 size={24} aria-hidden="true" />NVIDIA Run:ai platform</div>
          <p className="my-2 text-[.85rem] text-[var(--color-fg-dim)]">Integrated AI workload and GPU orchestration</p>
          <a className={link} href="https://github.com/dsx-ai-factory/run-ai" target="_blank" rel="noreferrer">Explore the full platform <ExternalLink size={13} aria-hidden="true" /></a>
        </div>
        <div className="rounded-b-[.8rem] border border-t-0 border-[var(--color-kai-dim)] p-4" role="group" aria-label="Four modular Run:ai components">
          <div className={groupLabel}>Four modular components</div>
          <div className={grid}>{components.map(projectButton)}</div>
        </div>
        <div className="mt-4 rounded-[.8rem] border border-dashed border-[var(--color-line-2)] p-4" role="group" aria-label="Related open-source projects">
          <div className={groupLabel}>Related projects</div>
          <div className={grid}>{related.map(projectButton)}</div>
        </div>
      </div>
      <section id={detailId} aria-labelledby={titleId} className="min-w-0 rounded-[.8rem] border border-[var(--color-kai-dim)] bg-[var(--color-bg)] p-5 min-[1100px]:sticky min-[1100px]:top-20">
        <div aria-live="polite" aria-atomic="true">
          <motion.div
            key={active.id}
            initial={false}
            animate={{ opacity: [0.65, 1], x: reducedMotion ? 0 : [8, 0] }}
            transition={{ duration: reducedMotion ? 0 : 0.2 }}
          >
            <span className="mb-3.5 inline-flex rounded-[.7rem] bg-[var(--color-chip-bg)] p-3 text-[var(--color-kai-bright)]"><active.Icon size={30} aria-hidden="true" /></span>
            <p className={eyebrow}>{isRelated ? "Related project" : "Platform component"}</p>
            <h3 id={titleId} className="mt-2! mb-3.5! text-[1.35rem]! leading-tight!">{active.name}</h3>
            <p className="m-0 text-[.9rem] leading-[1.7] text-[var(--color-fg-dim)]">{active.summary}</p>
            <ul className="my-5 grid gap-2.5 pl-[1.1rem]! text-[.8rem] text-[var(--color-fg-dim)] marker:text-[var(--color-kai-bright)]">
              {active.capabilities.map((item) => <li key={item} className="m-0!">{item}</li>)}
            </ul>
            <div className="rounded-[.6rem] bg-[var(--color-panel)] p-4">
              <span className="text-xs font-bold text-[var(--color-fg)]">Where it helps</span>
              <p className="mt-1.5 text-[.8rem] leading-[1.65] text-[var(--color-fg-dim)]">{active.example}</p>
            </div>
            <p className="my-4 text-xs leading-[1.7] text-[var(--color-fg-mut)]">{active.boundary}</p>
            <div className="flex flex-wrap gap-3.5 border-t border-[var(--color-line)] pt-4">
              <a className={link} href={active.repo} target="_blank" rel="noreferrer">Project repository <ExternalLink size={14} aria-hidden="true" /></a>
              {active.lesson && <Link className={link} href={`/learn/${active.lesson}`}>Explore the chapter <ArrowRight size={14} aria-hidden="true" /></Link>}
            </div>
          </motion.div>
        </div>
      </section>
    </div>
    <p className="mt-5 text-[.8rem] leading-[1.65] text-[var(--color-fg-mut)]">Use the integrated platform, adopt a component independently, or combine projects to meet your platform's needs. The boxes show project relationships, not a deployment sequence.</p>
  </figure>;
}
