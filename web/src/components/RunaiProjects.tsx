"use client";

import { useId, useState } from "react";
import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";
import { ArrowRight, Boxes, Cpu, ExternalLink, Gauge, Layers3, Network, Workflow, type LucideIcon } from "lucide-react";
import styles from "./RunaiProjects.module.css";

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
      className={styles.project}
      aria-pressed={selected}
      aria-controls={detailId}
      onClick={() => setActive(project)}
    >
      <span className={styles.cardTop}><Icon size={23} aria-hidden="true" /><ArrowRight size={16} aria-hidden="true" /></span>
      <span className={styles.projectName}>{project.name}</span>
      <span className={styles.projectRole}>{project.role}</span>
      {selected && <motion.span
        layoutId={reducedMotion ? undefined : `${id}-selection`}
        className={styles.selection}
        transition={{ duration: reducedMotion ? 0 : 0.2 }}
        aria-hidden="true"
      />}
    </button>;
  }

  return <figure className={`not-prose ${styles.explorer}`}>
    <figcaption className={styles.caption}>
      <span className={styles.eyebrow}>One platform · modular building blocks</span>
      <span className={styles.captionTitle}>Explore the Run:ai open-source projects</span>
      <span className={styles.hint}>Select a project to discover its role. Use Tab and Enter to explore with a keyboard.</span>
    </figcaption>
    <div className={styles.layout}>
      <div>
        <div className={styles.platform}>
          <div className={styles.platformTitle}><Layers3 size={24} aria-hidden="true" />NVIDIA Run:ai platform</div>
          <p>Integrated AI workload and GPU orchestration</p>
          <a href="https://github.com/dsx-ai-factory/run-ai" target="_blank" rel="noreferrer">Explore the full platform <ExternalLink size={13} aria-hidden="true" /></a>
        </div>
        <div className={styles.componentGroup} role="group" aria-label="Four modular Run:ai components">
          <div className={styles.groupLabel}>Four modular components</div>
          <div className={styles.grid}>{components.map(projectButton)}</div>
        </div>
        <div className={styles.relatedGroup} role="group" aria-label="Related open-source projects">
          <div className={styles.groupLabel}>Related projects</div>
          <div className={styles.grid}>{related.map(projectButton)}</div>
        </div>
      </div>
      <section id={detailId} aria-labelledby={titleId} className={styles.details}>
        <div aria-live="polite" aria-atomic="true">
          <motion.div
            key={active.id}
            initial={false}
            animate={{ opacity: [0.65, 1], x: reducedMotion ? 0 : [8, 0] }}
            transition={{ duration: reducedMotion ? 0 : 0.2 }}
          >
            <span className={styles.detailIcon}><active.Icon size={30} aria-hidden="true" /></span>
            <p className={styles.eyebrow}>{isRelated ? "Related project" : "Platform component"}</p>
            <h3 id={titleId} className={styles.detailTitle}>{active.name}</h3>
            <p className={styles.summary}>{active.summary}</p>
            <ul className={styles.capabilities}>{active.capabilities.map((item) => <li key={item}>{item}</li>)}</ul>
            <div className={styles.example}><span>Where it helps</span><p>{active.example}</p></div>
            <p className={styles.boundary}>{active.boundary}</p>
            <div className={styles.links}>
              <a href={active.repo} target="_blank" rel="noreferrer">Project repository <ExternalLink size={14} aria-hidden="true" /></a>
              {active.lesson && <Link href={`/learn/${active.lesson}`}>Explore the chapter <ArrowRight size={14} aria-hidden="true" /></Link>}
            </div>
          </motion.div>
        </div>
      </section>
    </div>
    <p className={styles.footer}>Use the integrated platform, adopt a component independently, or combine projects to meet your platform's needs. The boxes show project relationships, not a deployment sequence.</p>
  </figure>;
}
