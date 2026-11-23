# Third-party notices

The course shell adapts the user's existing `kai-scheduler-101` workshop, preserved in its original repository. New lesson prose and helpers are authored for this workshop. The six scheduler visuals in `web/src/components/diagrams/KaiVisuals.tsx` adapt the reference workshop’s diagrams and animations; its MIT notice is retained alongside them in `KaiVisuals.LICENSE`.

`kwok/stages.yaml` derives from Kubernetes SIGs KWOK **v0.7.0**, `stage-fast.yaml`, under Apache-2.0. The synthetic `pod-complete` stage is omitted so Jobs can hold simulated capacity until explicit cleanup. Source: https://github.com/kubernetes-sigs/kwok/releases/tag/v0.7.0

The bootstrap downloads Workload Map at commit `bb13880e96e77087f074d6a04e5b6696762f6d3f` and builds its upstream quickstart. Its repository's license and copyright files remain in the downloaded source tree. Source: https://github.com/dsx-ai-factory/workload-map

NVIDIA, Run:ai, and H100 are referenced to identify the technologies being taught. Upstream software and images retain their applicable licenses and distribution terms. The npm lockfile records website dependencies, each retaining its own license.
