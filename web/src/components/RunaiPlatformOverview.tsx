import {
  Activity, ArrowDown, ArrowRight, Boxes, ChevronDown, Cpu,
  GitBranch, Globe, Layers3, Monitor, ShieldCheck, SlidersHorizontal, Workflow,
} from "lucide-react";
import styles from "./RunaiPlatformOverview.module.css";

// Content grounded in dsx-ai-factory/run-ai at 3.0.26:
// docs/developer/services.md and docs/platform-management/{authentication,policies,monitor-performance}.
const modules = [
  {
    name: "KAI Resource Management", abbreviation: "KRM", role: "Organize capacity", Icon: GitBranch, tone: "green",
    description: "Turns organizational entitlements and node-pool configuration into cluster resource and placement context.",
    surface: "A project's department, node pools, and GPU quota.",
  },
  {
    name: "Workload Map", abbreviation: "Karta", role: "Understand workload structure", Icon: Workflow, tone: "blue",
    description: "A Karta describes roles, replicas, Pod templates, and status so the platform can interpret a workload type.",
    surface: "Registered workload types and their integration into workload management.",
    note: "The workload's controller still manages its Pods.",
  },
  {
    name: "KAI Scheduler", abbreviation: "Placement", role: "Place scheduling groups", Icon: Boxes, tone: "purple",
    description: "Places scheduling groups according to quotas, fairness, priority, gang, and topology constraints.",
    surface: "Workload scheduling status, events, allocation, and assigned nodes.",
  },
  {
    name: "GPU Fractioning Operator", abbreviation: "GPU memory", role: "Enforce memory boundaries", Icon: Cpu, tone: "amber",
    description: "Enforces GPU-memory boundaries for fractional workloads on supported real GPU nodes.",
    surface: "GPU-memory or GPU-portion requests translated into cluster configuration.",
    note: "Compute sharing is configured separately.",
  },
];

const capabilities = [
  {
    name: "Authentication and authorization", question: "Who can access what?", Icon: ShieldCheck, tone: "green",
    description: "Local or SSO login, service accounts, and roles assigned to subjects at organizational scopes across connected clusters.",
    services: ["identity-manager", "authorization", "gateway-hub", "accessrule-controller"],
    note: "accessrule-controller runs in each managed cluster.",
  },
  {
    name: "Workload policies and runtime rules", question: "What may a workload request?", Icon: SlidersHorizontal, tone: "blue",
    description: "Defaults, constraints, imposed assets, and workload duration or idle-GPU limits.",
    services: ["policy-service", "workloads-manager", "runtime-rules"],
    note: "runtime-rules runs in the cluster and enforces supported runtime limits.",
  },
  {
    name: "Reusable workload assets", question: "What can teams reuse?", Icon: Layers3, tone: "purple",
    description: "Shared environments, compute resources, data sources, credentials, and templates for consistent submissions.",
    services: ["assets-service", "datavolumes-service", "workload services"],
  },
  {
    name: "Central management and visibility", question: "How do clusters stay connected?", Icon: Globe, tone: "teal",
    description: "A shared UI and API across connected clusters, desired-state synchronization, and workload status flowing back to the control plane.",
    services: ["frontend", "agent", "cluster-sync", "cluster-service"],
  },
  {
    name: "Reporting and operational history", question: "How was the platform used?", Icon: Activity, tone: "amber",
    description: "Time-series queries, consumption reports, audit records, and notifications with organizational context.",
    services: ["metrics-service", "audit-service", "notification services"],
  },
];

export function RunaiModuleConnections() {
  return (
    <figure className={`not-prose ${styles.figure}`} aria-label="Four open-source projects and their roles in Run:ai">
      <figcaption className={styles.caption}>
        <span className={styles.eyebrow}>Open-source building blocks</span>
        <span className={styles.title}>Four responsibilities, one platform</span>
        <span className={styles.intro}>Each project contributes a distinct mechanism. Follow its role to the settings and signals you see in Run:ai.</span>
      </figcaption>
      <div className={styles.moduleGrid}>
        {modules.map(({ name, abbreviation, role, Icon, tone, description, surface, note }) => (
          <div key={name} className={`${styles.module} ${styles[tone]}`}>
            <div className={styles.moduleHeader}>
              <span className={styles.icon}><Icon size={23} aria-hidden="true" /></span>
              <h3>{name}</h3>
            </div>
            <div className={styles.moduleRole}>
              <p className={styles.role}>{role}</p>
              <span className={styles.badge}>{abbreviation}</span>
            </div>
            <p className={styles.description}>{description}</p>
            <div className={styles.connection}><ArrowDown size={17} aria-hidden="true" /><span>In Run:ai</span></div>
            <div className={styles.surface}>
              <Monitor size={16} aria-hidden="true" />
              <p>{surface}</p>
            </div>
            {note && <p className={styles.note}>{note}</p>}
          </div>
        ))}
      </div>
    </figure>
  );
}

export function RunaiPlatformCapabilities() {
  return (
    <figure className={`not-prose ${styles.figure}`} aria-label="Capabilities Run:ai adds around the four projects">
      <figcaption className={styles.caption}>
        <span className={styles.eyebrow}>Platform capabilities</span>
        <span className={styles.title}>From shared GPUs to a shared way of working</span>
        <span className={styles.intro}>Identity, governance, reusable assets, and visibility connect the modules to everyday team workflows.</span>
      </figcaption>
      <div className={styles.capabilityList}>
        {capabilities.map(({ name, question, Icon, tone, description, services, note }) => (
          <div key={name} className={`${styles.capability} ${styles[tone]}`}>
            <span className={styles.icon}><Icon size={23} aria-hidden="true" /></span>
            <div className={styles.capabilityBody}>
              <p className={styles.question}>{question}</p>
              <h3>{name}</h3>
              <p className={styles.description}>{description}</p>
              <details className={styles.services}>
                <summary>Explore the services <ChevronDown size={15} aria-hidden="true" /></summary>
                <div className={styles.serviceContent}>
                  <div className={styles.serviceLabel}><ArrowRight size={14} aria-hidden="true" /> Repository services</div>
                  <ul>{services.map(service => <li key={service}><code>{service}</code></li>)}</ul>
                  {note && <p className={styles.note}>{note}</p>}
                </div>
              </details>
            </div>
          </div>
        ))}
      </div>
    </figure>
  );
}
