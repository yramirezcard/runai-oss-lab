import { Gauge, ShieldCheck, Users } from "lucide-react";

const roles = [
  {
    Icon: Gauge,
    role: "Infrastructure administrators",
    outcome: "Understand and govern capacity",
    description: "Manage clusters centrally, monitor GPU usage over time, enforce policies, and connect SSO and role-based access.",
  },
  {
    Icon: ShieldCheck,
    role: "Platform administrators",
    outcome: "Turn shared GPUs into a team service",
    description: "Organize departments and projects, pool GPU resources, manage permissions, and prioritize workloads.",
  },
  {
    Icon: Users,
    role: "AI practitioners",
    outcome: "Move from experiments to deployment",
    description: "Submit work through the UI, API, or CLI. Use GPU fractions and run notebooks, training, and inference.",
  },
];

export function RunaiOrganization() {
  return (
    <div aria-label="Run:ai benefits by role" className="not-prose my-7 grid gap-4 md:grid-cols-3">
      {roles.map(({ Icon, role, outcome, description }) => (
        <section key={role} className="rounded-xl border border-[var(--color-line)] bg-[var(--color-panel)] p-5">
          <Icon aria-hidden="true" size={26} className="mb-4 text-[var(--color-kai-bright)]" />
          <p className="m-0 text-xs font-semibold text-[var(--color-fg-mut)]">{role}</p>
          <h3 className="mb-0 mt-2 text-lg font-semibold leading-snug text-[var(--color-fg)]">{outcome}</h3>
          <p className="mb-0 mt-3 text-sm leading-relaxed text-[var(--color-fg-dim)]">{description}</p>
        </section>
      ))}
    </div>
  );
}
