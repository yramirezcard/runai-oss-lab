import { Server, Building2, ListTree, Boxes, Network } from "lucide-react";

const resourceConcepts = [
  { icon: Server, title: "Node pools", description: "Named slices of the cluster's nodes, each with its own scheduler configuration." },
  { icon: Building2, title: "Departments and Projects", description: "A cluster-scoped team hierarchy: departments can nest, and projects sit at the bottom." },
  { icon: ListTree, title: "Queues", description: "Per-project, per-node-pool quota with a guaranteed share, a hard ceiling, and a weight that governs how idle capacity is shared out." },
  { icon: Boxes, title: "Project namespaces", description: "Created and maintained for you, so a team gets a place to submit work." },
  { icon: Network, title: "Automatic placement", description: "A submitted workload is put on the right node pool and charged to the right queue, without the user naming either." },
];

export function KrmResources() {
  return (
    <ul aria-label="Resources KRM provides" className="not-prose my-5 list-none space-y-4 p-0">
      {resourceConcepts.map(({ icon: Icon, title, description }) => (
        <li key={title} className="flex items-start gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[var(--color-kai-dim)] bg-[var(--color-chip-bg)] text-[var(--color-kai-bright)]">
            <Icon size={20} aria-hidden="true" strokeWidth={1.7} />
          </span>
          <div className="pt-1 text-sm leading-relaxed text-[var(--color-fg-dim)]">
            <strong className="font-semibold text-[var(--color-fg)]">{title}</strong> — {description}
          </div>
        </li>
      ))}
    </ul>
  );
}
