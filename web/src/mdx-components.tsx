import { RunaiModuleConnections, RunaiPlatformCapabilities } from "@/components/RunaiPlatformOverview";
import { GpuComputeSharingModes } from "@/components/GpuComputeSharingModes";
import type { MDXComponents } from "mdx/types";
import { Callout } from "@/components/Callout";
import { CodeBlock } from "@/components/CodeBlock";
import { AppLaunchButton } from "@/components/AppLaunchButton";
import { RunaiFeatures } from "@/components/RunaiFeatures";
import { RunaiOrganization } from "@/components/RunaiOrganization";
import { RunaiProjects } from "@/components/RunaiProjects";
import { RunaiWorkflow } from "@/components/RunaiWorkflow";
import { LabArchitecture } from "@/components/LabArchitecture";
import { PlatformComponents } from "@/components/PlatformComponents";
import { ConfigurationColumns } from "@/components/ConfigurationColumns";
import { KrmObjectModel, KrmQuotaExample, KrmPlacementExample } from "@/components/KrmExamples";
import { GpuFractioningMemoryExample } from "@/components/GpuFractioningMemoryExample";
import { GpuFractioningArchitecture } from "@/components/GpuFractioningArchitecture";
import { KrmPlacementAssignment } from "@/components/KrmPlacementAssignment";
import { KrmPolicyToPlacement } from "@/components/KrmPolicyToPlacement";
import { KrmArchitecture, KrmResources } from "@/components/KrmArchitecture";
import { WorkloadMapLayers, WorkloadMapTree } from "@/components/WorkloadMapDiagrams";
import { WorkloadMapContract } from "@/components/WorkloadMapContract";
import { CommandTerminal } from "@/components/CommandTerminal";
import { KaiArchitecture, QueueBasicDiagram, GangSchedulingAnimation, QueueHierarchy, ReclaimAnimation, PriorityClassDiagram, PreemptionAnimation, SchedulingCycle } from "@/components/diagrams/KaiVisuals";
import { KaiOverview } from "@/components/KaiOverview";
const components: MDXComponents = {
  RunaiModuleConnections,
  RunaiPlatformCapabilities,
  KaiOverview,
  KaiArchitecture,
  QueueBasicDiagram,
  GangSchedulingAnimation,
  QueueHierarchy,
  ReclaimAnimation,
  PriorityClassDiagram,
  PreemptionAnimation,
  SchedulingCycle,
  Callout,
  RunaiFeatures,
  RunaiOrganization,
  RunaiProjects,
  RunaiWorkflow,
  LabArchitecture,
  PlatformComponents,
  ConfigurationColumns,
  KrmArchitecture,
  KrmResources,
  WorkloadMapLayers,
  WorkloadMapContract,
  WorkloadMapTree,
  GpuFractioningArchitecture,
  GpuComputeSharingModes,
  GpuFractioningMemoryExample,
  KrmObjectModel,
  KrmPlacementAssignment,
  KrmPolicyToPlacement,
  KrmQuotaExample,
  KrmPlacementExample,
  CommandTerminal,
  AppLaunchButton,
  pre: CodeBlock,
  table: ({ children, ...props }) => (
    <div className="my-5 max-w-full overflow-x-auto">
      <table {...props}>{children}</table>
    </div>
  ),
};
export function useMDXComponents(): MDXComponents {
  return components;
}
export { components as mdxComponents };
