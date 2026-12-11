import {
  CalendarPlus,
  Laptop,
  Network,
  Settings,
  ArrowUpRight,
} from "lucide-react";

const features = [
  {
    icon: Network,
    title: "Shared AI infrastructure",
    description:
      "Map teams to departments and projects, define their GPU budgets, and govern access to a common cluster.",
    href: "platform-management/manage-ai-initiatives/adapting-ai-initiatives-to-your-organization",
  },
  {
    icon: CalendarPlus,
    title: "GPU resource optimization",
    description:
      "Combine scheduling, priority, and resource sharing so available GPUs can serve more workloads.",
    href: "platform-management/runai-scheduler/scheduling/concepts-and-principles",
  },
  {
    icon: Laptop,
    title: "AI workloads",
    description:
      "Move from interactive development to model training, distributed jobs, and inference on Kubernetes.",
    href: "workloads-in-nvidia-run-ai/introduction-to-workloads",
  },
  {
    icon: Settings,
    title: "Platform operations",
    description:
      "Connect clusters, configure services, observe health and utilization, and maintain the deployment.",
    href: "installation-and-configuration/operate",
  },
];

export function RunaiFeatures() {
  return (
    <section
      aria-label="Using NVIDIA Run:ai"
      className="not-prose my-7 grid gap-4 sm:grid-cols-2"
    >
      {features.map(({ icon: Icon, title, description, href }) => (
        <a
          key={title}
          href={`https://docs.nvidia.com/run-ai/self-hosted/documentation/${href}`}
          target="_blank"
          rel="noreferrer"
          className="group rounded-xl border border-[var(--color-line)] bg-[var(--color-panel)] p-5 no-underline transition hover:border-[var(--color-kai)]"
        >
          <div className="mb-4 flex items-center justify-between">
            <span className="inline-flex h-11 w-11 items-center justify-center rounded-lg border border-[var(--color-kai-dim)] bg-[var(--color-bg)] text-[var(--color-kai-bright)]">
              <Icon aria-hidden="true" size={24} strokeWidth={1.6} />
            </span>
            <ArrowUpRight
              aria-hidden="true"
              size={16}
              className="text-[var(--color-fg-mut)] group-hover:text-[var(--color-kai-bright)]"
            />
          </div>
          <h3 className="m-0 text-base font-semibold text-[var(--color-fg)]">
            {title}
          </h3>
          <p className="mb-0 mt-2 text-sm leading-relaxed text-[var(--color-fg-dim)]">
            {description}
          </p>
        </a>
      ))}
    </section>
  );
}
