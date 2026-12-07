export type Lesson = {
  slug: string;
  title: string;
  blurb: string;
  minutes: number;
  hasLab?: boolean;
  optional?: boolean;
};
export type Part = {
  id: string;
  title: string;
  subtitle: string;
  lessons: Lesson[];
};
export const CURRICULUM: Part[] = [
  {
    id: "foundation",
    title: "01 \u00b7 Getting Started",
    subtitle: "Discover, inspect, and connect",
    lessons: [
      {
        slug: "overview",
        title: "Overview",
        blurb:
          "Meet NVIDIA Run:ai, discover how it helps your organization, and explore its two system components.",
        minutes: 5,
        hasLab: false,
        optional: false,
      },
      {
        slug: "orientation",
        title: "Your AI factory lab",
        blurb:
          "Inspect the five k3d nodes, the fake GPUs on the CPU nodes, and the physical L4 managed by the NVIDIA GPU Operator.",
        minutes: 5,
        hasLab: true,
        optional: false,
      },
      {
        slug: "installation",
        title: "Installation and Configuration",
        blurb:
          "Read installer configuration, install Run:ai, and inspect platform services.",
        minutes: 15,
        hasLab: true,
        optional: false,
      },
    ],
  },
  {
    id: "modules",
    title: "02 \u00b7 Explore the modules",
    subtitle: "Placement, policy, structure, execution",
    lessons: [
      {
        slug: "scheduling",
        title: "KAI Scheduler",
        blurb:
          "Explore architecture, scheduling cycles, hierarchical queues, preemption, reclaim, and priorities.",
        minutes: 20,
        hasLab: true,
        optional: false,
      },
      {
        slug: "resource-management",
        title: "KAI Resource Management",
        blurb:
          "Follow team and node-pool examples, visualize quota borrowing, and trace installed KRM policy objects.",
        minutes: 15,
        hasLab: true,
        optional: false,
      },
      {
        slug: "workload-map",
        title: "Workload Map",
        blurb:
          "Read the installed LeaderWorkerSet Karta: hierarchy, pod templates, status, and scheduling groups.",
        minutes: 15,
        hasLab: true,
        optional: false,
      },
      {
        slug: "gpu-fractions",
        title: "GPU Fractioning Operator",
        blurb:
          "Inspect fractioning configuration, node components, workload annotations, and telemetry targets.",
        minutes: 7,
        hasLab: true,
        optional: false,
      },
    ],
  },
  {
    id: "apply",
    title: "03 \u00b7 Put it together",
    subtitle: "Access, workloads, and reporting",
    lessons: [
      {
        slug: "platform",
        title: "The AI workload and GPU orchestration platform",
        blurb:
          "Sign in to the UI and CLI, inspect the projects your identity can see, and optionally add a local user.",
        minutes: 15,
        hasLab: true,
        optional: false,
      },
      {
        slug: "workload-management",
        title: "Workload Management",
        blurb:
          "Review workload policies, register JobSet through a Karta, and submit a small fractional JobSet in the interns project.",
        minutes: 25,
        hasLab: true,
        optional: false,
      },
      {
        slug: "monitoring",
        title: "Monitoring and Reporting",
        blurb:
          "Read consumption reports in the UI and the experimental report commands in the CLI.",
        minutes: 10,
        hasLab: true,
        optional: false,
      },
    ],
  },
];
export const ALL_LESSONS = CURRICULUM.flatMap((p) =>
  p.lessons.map((l) => ({ ...l, partId: p.id, partTitle: p.title })),
);
export const FIRST_SLUG = ALL_LESSONS[0].slug;
export function lessonNeighbors(slug: string) {
  const i = ALL_LESSONS.findIndex((l) => l.slug === slug);
  return {
    prev: i > 0 ? ALL_LESSONS[i - 1] : null,
    current: i >= 0 ? ALL_LESSONS[i] : null,
    next: i >= 0 && i < ALL_LESSONS.length - 1 ? ALL_LESSONS[i + 1] : null,
  };
}
