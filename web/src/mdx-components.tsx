import { RunaiModuleConnections, RunaiPlatformCapabilities } from "@/components/RunaiPlatformOverview";
import { GpuComputeSharingModes } from "@/components/GpuComputeSharingModes";
import type { MDXComponents } from "mdx/types";
import { Callout } from "@/components/Callout";
import { ExpectedOutput } from "@/components/ExpectedOutput";
import { ReclaimStrategies } from "@/components/ReclaimStrategies";
import { Lane } from "@/components/Lane";
import { CodeBlock } from "@/components/CodeBlock";
import { AppLaunchButton } from "@/components/AppLaunchButton";
import { LessonVideo } from "@/components/LessonVideo";
import { RunaiFeatures } from "@/components/RunaiFeatures";
import { RunaiOrganization } from "@/components/RunaiOrganization";
import { RunaiProjects } from "@/components/RunaiProjects";
import { LabArchitecture } from "@/components/LabArchitecture";
import { PlatformComponents } from "@/components/PlatformComponents";
import { ConfigurationColumns } from "@/components/ConfigurationColumns";
import { KrmObjectModel } from "@/components/KrmExamples";
import { GpuFractioningMemoryExample } from "@/components/GpuFractioningMemoryExample";
import { GpuFractioningArchitecture } from "@/components/GpuFractioningArchitecture";
import { KrmPlacementAssignment } from "@/components/KrmPlacementAssignment";
import { KrmResources } from "@/components/KrmArchitecture";
import { WorkloadMapLayers, WorkloadMapTree } from "@/components/WorkloadMapDiagrams";
import { WorkloadMapContract } from "@/components/WorkloadMapContract";
import { KaiArchitecture, QueueBasicDiagram, GangSchedulingAnimation, ReclaimAnimation, PriorityClassDiagram, PreemptionAnimation, SchedulingCycle } from "@/components/diagrams/KaiVisuals";
const components: MDXComponents = {
  RunaiModuleConnections,
  RunaiPlatformCapabilities,
  KaiArchitecture,
  QueueBasicDiagram,
  GangSchedulingAnimation,
  ReclaimAnimation,
  PriorityClassDiagram,
  PreemptionAnimation,
  SchedulingCycle,
  Callout,
  ExpectedOutput,
  ReclaimStrategies,
  Lane,
  RunaiFeatures,
  RunaiOrganization,
  RunaiProjects,
  LabArchitecture,
  PlatformComponents,
  ConfigurationColumns,
  KrmResources,
  WorkloadMapLayers,
  WorkloadMapContract,
  WorkloadMapTree,
  GpuFractioningArchitecture,
  GpuComputeSharingModes,
  GpuFractioningMemoryExample,
  KrmObjectModel,
  KrmPlacementAssignment,
  AppLaunchButton,
  LessonVideo,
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
