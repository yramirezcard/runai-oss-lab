import { GitBranch, ListOrdered, MapPin, Users } from "lucide-react";

const concepts = [
  {
    icon: Users,
    title: "Share GPUs fairly",
    description: "Queues give teams a resource budget and let them borrow idle capacity.",
  },
  {
    icon: ListOrdered,
    title: "Run the right work first",
    description: "Priority classes order workloads and identify which work can be interrupted.",
  },
  {
    icon: GitBranch,
    title: "Start workers together",
    description: "PodGroups express the workers that need to be scheduled as a group.",
  },
  {
    icon: MapPin,
    title: "Find a suitable placement",
    description: "The scheduler combines team policy with the resources available on each node.",
  },
];

export function KaiOverview() {
  return (
    <ul aria-label="KAI Scheduler at a glance" className="not-prose my-6 grid list-none gap-3 p-0 sm:grid-cols-2">
      {concepts.map(({ icon: Icon, title, description }) => (
        <li key={title} className="flex gap-3 rounded-xl border border-[var(--color-line)] bg-[var(--color-panel)] p-4">
          <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[var(--color-kai-dim)] text-[var(--color-kai-bright)]">
            <Icon aria-hidden="true" size={21} strokeWidth={1.7} />
          </span>
          <div>
            <p className="m-0 text-sm font-semibold text-[var(--color-fg)]">{title}</p>
            <p className="mb-0 mt-1 text-sm leading-relaxed text-[var(--color-fg-dim)]">{description}</p>
          </div>
        </li>
      ))}
    </ul>
  );
}
