# Compatibility and feasibility assessment

Research snapshot: 2026-11-17. These are source-checked candidate pins; combined hardware execution is **untested**. Do not label this workshop launch-ready until the VM checks in `validation.md` pass.

| Component | Selected input | Evidence / boundary |
| --- | --- | --- |
| Run:ai control plane and cluster | `3.0.26` | Public release tag and pinned installation docs inspected; install via the guided installer |
| Installer | Matching `3.0.26` Linux amd64 binary | Official docs give a GitHub release-asset URL; public release metadata inspected exposed no assets. Stage an official matching binary if unavailable |
| Kubernetes | K3s `v1.37.2+k3s1` | Repository's existing pin; source support matrix lists upstream 1.35–1.37. K3s-specific runtime and networking still require VM testing |
| GPU Operator | `v26.7.1` | Source support matrix requires this version for fractions; installer owns the release |
| Host driver / toolkit | Driver r615+ / toolkit 1.20.1+ | Preinstalled; checked before provisioning; actual compatibility must be tested |
| KAI / KRM / fractioning | Bundled by Run:ai `3.0.26` | Do not overlay independent latest charts; inspect installed images and Helm releases on the VM |
| Fractioning source reference | `v0.1.9` | Public chart downloaded/rendered for review; **not** a second deployed release |
| KWOK | `v0.7.0` | Upstream stages copied with `pod-complete` removed for persistent capacity experiments |
| fake-gpu-operator | Chart `0.2.0` | Chart downloaded and rendered; distinct `lab-fake-gpu` release in `lab-simulation` |
| Workload Map example | Commit `bb13880e96e77087f074d6a04e5b6696762f6d3f` (`v0.3.0`) | Build upstream quickstart from its own nested Go module; no cluster needed |
| Go example build | Go `1.27.3` | Private toolchain verified against the official Go download manifest |
| KRM conceptual reference | Commit `90cab53a37b2745980b9abdfb513f6bd33f2b222` | Standalone quickstart is a reference, not an additional installation |
| Gateway API / KGateway | `v1.6.3` / `v2.4.7` | Existing networking module pins; passed explicitly from shared defaults |
| Helm / Node | `v3.19.0` / Node 22 LTS | Package/chart support and native terminal build prerequisites |
| Website | Next.js `16.4.6`, React 19, exact npm lockfile | Updated from the reference to a patched compatible Next.js release |

## Platform versus independent components

The Run:ai chart includes a KRM subchart with platform-specific admission settings and platform-owned organization synchronization. Its source explicitly disables standalone default node-pool creation and some standalone webhooks because Run:ai owns those responsibilities. Creating independent upstream CRs or installing another KRM release is not a safe substitute for configuring the integrated platform UI.

Core organizational exercises therefore use the installed UI, then inspect actual namespaces and queues. Helpers require the observed namespace and per-pool queue names. Scheduler exercises use the integrated `runai-scheduler` name and the documented `runai/queue` label, retaining the upstream queue label for compatibility. Gang Jobs use KAI's `kai.scheduler/batch-min-member` annotation; validate the resulting PodGroup rather than assuming admission worked.

## GPU fractioning prerequisites

The original config used a preinstalled GPU stack with CDI disabled and explicitly described fractions as unavailable. The workshop retains preinstalled driver/toolkit mode but requires a fractioning-capable stack, enables CDI support, disables GPU Operator's **own** CDI NRI plugin per the pinned platform guidance, and enables containerd NRI for the fractioning agent. The rendered installer configuration also sets fractiond’s CRI socket to `/run/k3s/containerd/containerd.sock`, rather than the standard containerd location.

The pinned platform chart enables native fractions through its bundled KAI settings. Validate `GpuFractioningConfig` and the real-node `gpu-fractioning.nvidia.com/Ready` condition. If absent, inspect installer configuration, installed chart values, and exact component versions. Do not silently install a second fractioning operator, override component versions independently, or set `skipGpuStackVersionChecks` to hide an incompatibility.

Real CUDA probes request 2 GiB each and explicitly select the real node and NVIDIA RuntimeClass. Both must execute, see limited memory, and allocate within it. The optional 3 GiB allocation tests an over-limit request; denial or a documented runtime kill needs supporting logs and termination evidence. The CUDA image must be available and pre-pulled for a short session; compiler/image failures are not evidence of enforcement.

## Mixed-cluster isolation

KWOK nodes carry a NoSchedule taint and no real services run there. The simulator chart is post-rendered to omit its fake GPU Operator Deployment, all simulator DaemonSets, ClusterPolicy objects, and CRDs; the integrated real GPU Operator owns real NVIDIA CRDs. RuntimeClass creation is disabled. Simulator Deployments receive required real-node selection; only the three simulated-pool nodes receive fake GPU capacity. Simulator node labeling and fake metrics export are disabled. Static scheduling labels describe each fake GPU, while `nvidia.com/gpu.present=false` excludes fake nodes from physical GPU discovery and the fractioning operator’s default selector. No fake GPU utilization is presented as measured execution. Review this boundary whenever updating the simulator chart.

## Sources

- [Pinned guided installation](https://github.com/dsx-ai-factory/run-ai/tree/3.0.26/docs/installation-and-configuration/installation/guided-installation)
- [Pinned support matrix](https://github.com/dsx-ai-factory/run-ai/blob/3.0.26/docs/installation-and-configuration/support-matrix.md)
- [Integrated chart values](https://github.com/dsx-ai-factory/run-ai/blob/3.0.26/runai-cluster/cluster/runai-chart/values.yaml)
- [GPU Fractioning prerequisites](https://github.com/kai-scheduler/gpu-fractioning/tree/v0.1.9)
- [Fake GPU chart](https://github.com/run-ai/fake-gpu-operator/tree/v0.2.0/deploy/fake-gpu-operator)
- [Workload Map example](https://github.com/dsx-ai-factory/workload-map/tree/bb13880e96e77087f074d6a04e5b6696762f6d3f/docs/examples/quickstart)
