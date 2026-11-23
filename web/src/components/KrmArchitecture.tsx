import type { LucideIcon } from "lucide-react";
import {
  ArrowDown,
  Boxes,
  Building2,
  FolderKanban,
  GitBranch,
  Layers3,
  ListTree,
  Network,
  Server,
  UserRound,
  Users,
} from "lucide-react";

function ObjectCard({
  icon: Icon,
  title,
  children,
}: {
  icon: LucideIcon;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="rounded-lg border border-[var(--color-line-2)] bg-[var(--color-panel)] p-4">
      <div className="flex items-center gap-2 font-semibold text-[var(--color-fg)]">
        <Icon
          aria-hidden="true"
          size={20}
          className="shrink-0 text-[var(--color-kai-bright)]"
        />
        {title}
      </div>
      <p className="mb-0 mt-2 text-sm leading-relaxed text-[var(--color-fg-dim)]">
        {children}
      </p>
    </div>
  );
}

function Flow({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-1 py-3 text-center text-xs text-[var(--color-fg-mut)]">
      <ArrowDown
        aria-hidden="true"
        size={20}
        className="text-[var(--color-kai-bright)]"
      />
      {children}
    </div>
  );
}

export function KrmArchitecture() {
  return (
    <figure
      aria-label="Where KRM sits: organizational policy becomes scheduler queues, shards, and project namespaces"
      className="not-prose my-7 rounded-2xl border border-[var(--color-line)] bg-[var(--color-bg-2)] p-4 sm:p-6"
    >
      <figcaption className="mb-5">
        <div className="text-xs font-semibold uppercase tracking-wider text-[var(--color-kai-bright)]">
          Policy to placement
        </div>
        <div className="mt-1 text-xl font-bold text-[var(--color-fg)]">
          Where KAI Resource Management sits
        </div>
        <p className="mb-0 mt-2 text-sm text-[var(--color-fg-dim)]">
          An administrator defines ownership and capacity. Controllers translate
          that policy into the objects used for scheduling.
        </p>
      </figcaption>

      <div className="mx-auto max-w-md">
        <ObjectCard icon={UserRound} title="Cluster administrator">
          Defines NodePool, Department, and Project policy.
        </ObjectCard>
      </div>
      <Flow>defines organizational and infrastructure policy</Flow>

      <div className="rounded-xl border-2 border-[var(--color-kai-dim)] bg-[var(--color-bg)] p-3 sm:p-4">
        <div className="mb-4 flex items-center gap-2 text-sm font-semibold text-[var(--color-fg)]">
          <Layers3
            aria-hidden="true"
            size={18}
            className="text-[var(--color-kai-bright)]"
          />
          KAI Resource Management · policy objects
        </div>
        <div className="grid gap-3 lg:grid-cols-3">
          <ObjectCard icon={Server} title="NodePool">
            Selects cluster nodes by label and configures their scheduler
            partition.
          </ObjectCard>
          <ObjectCard icon={Building2} title="Department">
            Holds a shared budget for its projects or child departments.
          </ObjectCard>
          <ObjectCard icon={FolderKanban} title="Project">
            Links a team to a namespace, pool entitlements, and placement
            preferences.
          </ObjectCard>
        </div>
      </div>

      <Flow>KRM reconciles policy into these downstream objects</Flow>

      <div className="grid gap-3 lg:grid-cols-3">
        <ObjectCard icon={GitBranch} title="SchedulingShard">
          Produced from NodePool. Carries settings for that pool's scheduler
          partition.
        </ObjectCard>
        <ObjectCard icon={ListTree} title="Queue hierarchy">
          Produced from Department and Project. Project queues inherit a parent
          for the same pool.
        </ObjectCard>
        <ObjectCard icon={Boxes} title="Project namespace">
          Provided by Project. Team members submit Pods here; admission and
          assignment connect them to a pool and queue.
        </ObjectCard>
      </div>

      <Flow>
        scheduler consumes shard settings and queues · team member submits a Pod
      </Flow>

      <div className="rounded-xl border border-[var(--color-line-2)] bg-[var(--color-bg)] p-3 sm:p-4">
        <div className="mb-4 flex items-center gap-2 text-sm font-semibold text-[var(--color-fg)]">
          <Network
            aria-hidden="true"
            size={18}
            className="text-[var(--color-kai-bright)]"
          />
          KAI Scheduler · placement
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <ObjectCard icon={Network} title="Scheduler">
            Evaluates queue entitlement, workload priority, group constraints,
            and node fit. Places the Pod.
          </ObjectCard>
          <ObjectCard icon={Users} title="Pod → cluster node">
            The Pod belongs to the project's namespace and runs on an eligible
            node in the chosen pool.
          </ObjectCard>
        </div>
      </div>

      <p className="mb-0 mt-4 text-xs leading-relaxed text-[var(--color-fg-mut)]">
        NodePool claims nodes; Department and Project produce queues; Project
        provides a namespace. KRM handles policy translation and assignment. KAI
        Scheduler performs scheduling. This is the upstream model; API discovery
        identifies which objects your installation exposes.
      </p>
    </figure>
  );
}
