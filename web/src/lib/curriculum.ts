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
          "Discover NVIDIA Run:ai, explore the lab architecture, and inspect the GPU and Kubernetes nodes.",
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
          "Inspect the LWS Karta, register JobSet support, submit it through Run:ai, and trace its scheduling groups.",
        minutes: 30,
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
    subtitle: "Capstone and optional investigations",
    lessons: [
      {
        slug: "capstone",
        title: "Trace a workload end to end",
        blurb:
          "Trace existing organizational policy, workload structure, and placement evidence.",
        minutes: 5,
        hasLab: true,
        optional: false,
      },
      {
        slug: "advanced",
        title: "Extend and troubleshoot",
        blurb:
          "Investigate existing fairness policies, group constraints, and monitoring configuration.",
        minutes: 60,
        hasLab: true,
        optional: true,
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
