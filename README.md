# Run:ai 3.0 — a modular AI factory workshop

A Brev workshop for Kubernetes-familiar learners: inspect the integrated Run:ai platform, explore organizational entitlements and KAI scheduling, read Workload Map definitions, and examine GPU fractioning configuration on a CPU-only VM with nine simulated GPUs. Physical GPU exercises need a separate install that enables the NVIDIA GPU Operator.

The lessons combine **read-only inspection** with platform installation, JobSet registration in Workload Management, and a UI tutorial that creates, inspects, and cleans up a fractional JobSet in the interns project. Each command block contains one explained command. Brev setup installs Run:ai automatically through Ansible. It skips the NVIDIA GPU Operator and installs fake-gpu-operator for three KWOK nodes, so those nodes advertise GPU capacity for scheduling before the platform is installed. The `10-workload-preload` role signs in with the installer admin password and creates the lab node pools, five projects, and thirteen sample trainings before a learner opens the UI.

The self-paced interactive website contains explanations, exercises, copy/run buttons, an embedded Bash terminal, lesson navigation, and browser-local completion checkboxes. It starts before Run:ai is installed.

Choose **Run in shell** on a command block to open the resizable bottom shell drawer. Exercises with separate shells appear in its session selector. Switching sessions or hiding the drawer preserves their output and environment; **Reconnect** restarts only the selected session. Leaving the lesson closes its sessions.

| Application | VM host port | Purpose |
| --- | --- | --- |
| Workshop website + terminal WebSocket | **3000** | The entire learning experience |
| Run:ai UI via HTTPS Gateway | **443** | Platform administration and workload views |

## Local PC preview — no Kubernetes required

Use Node.js **22 LTS** or a compatible newer release, npm, Python 3, and native build tools (Xcode Command Line Tools on macOS; `build-essential` on Linux). The terminal uses `node-pty`.

```bash
cd web
npm ci
npm run dev
```

Open [the local workshop](http://localhost:3000). All lessons render without a cluster. The embedded terminal opens **a real shell on your PC**, in this repository; it does not create or connect to a Brev VM. The shell labels this as LOCAL PREVIEW. Kubernetes/GPU lab commands require the provisioned environment and will fail or report missing prerequisites locally. Simple shell commands work. No command runs until you choose Run or enter it yourself.

Default binding is loopback. Optional local production preview: `npm run build && npm start`. The embedded terminal automatically matches the browser origin to the request host, including its port. `LAB_CWD` and `LAB_KUBECONFIG` explicitly select a terminal workspace and cluster. The preview points Kubernetes at a lab-specific kubeconfig path rather than implicitly selecting your normal cluster.

## VM requirements

One personal **Ubuntu 22.04 or 24.04 amd64 VM** hosts everything. No NVIDIA GPU is required. This is a teaching topology, not a highly available production deployment.

| Resource | Required / recommended |
| --- | --- |
| Physical GPU | Optional; use a GPU supported by the configured NVIDIA driver for real CUDA/fractioning exercises. No H100 or GPU-count restriction is enforced. |
| CPU | **24 vCPU minimum; 32 vCPU recommended** |
| System RAM | **64 GB minimum; 96 GB recommended** for image pulls, builds, monitoring, and headroom |
| Disk | **250 GB provisioned**, at least **180 GiB free** before setup; fast local storage preferred |
| NVIDIA driver | When `/dev/nvidia0` exists, `scripts/install-gpu-userspace.sh` installs userspace **615.71.09** to match the module already loaded on the VM. Role `09-gpu-operator` installs GPU Operator `v26.7.1` with its driver container disabled, on `lab-gpu-1` only. `config.yaml` keeps `gpuOperator.mode: skip` so the Run:ai installer does not install a second, cluster-wide operator. |
| NVIDIA Container Toolkit | Installed by that operator inside `lab-gpu-1`. CPU agents do not run it. |
| Host capabilities | systemd, passwordless sudo for `ubuntu`, cgroup v2, Docker, and privileged containers |
| Network | Outbound HTTPS to GitHub, GHCR, NGC/NVCR, Docker Hub, K3s, k3d, Helm, NodeSource, and npm |
| Browser access | Authenticated personal-VM access for port 3000 including WebSockets; reachable Run:ai HTTPS hostname on 443 |

Sizing rationale: the pinned upstream requirements list **10 CPU cores / 12 GB RAM / 110 GB disk** for the control plane and **10 cores / 20 GB RAM / 50 GB disk** for cluster system services. Those requirements are additive when co-located. The recommended VM adds room for Kubernetes, the website build, monitoring, cached CUDA images, and real workloads. See the [pinned infrastructure requirements](https://github.com/dsx-ai-factory/run-ai/blob/3.0.26/docs/installation-and-configuration/system-requirements/infrastructure-requirements.md). Actual combined deployment behavior remains a VM validation item.

k3d runs four CPU nodes on the VM: `lab-control-plane`, `lab-worker-1`, `lab-worker-2`, and `lab-worker-3`. These nodes have real kubelets, so a scheduled pod starts and its logs are container logs. The fake-gpu device plugin advertises **8 GPUs** on each of them. When the host has `/dev/nvidia0`, setup adds `lab-gpu-1` (`workshop.runai.dev/compute=gpu`) and the NVIDIA GPU Operator manages that node only. KWOK adds `simulated-gpu-1`, `simulated-gpu-2`, and `simulated-gpu-3`. Each simulated node advertises **3 GPUs**, and a pod placed there does not start a container. Advertised GPU memory on the CPU nodes does not increase physical VM capacity. The four CPU nodes are labeled `workshop.runai.dev/compute=cpu`, `run.ai/simulated-gpu-node-pool=lab`, and `nvidia.com/gpu.deploy.operands=false`. Run:ai shows Missing Prerequisites on a `nvidia.com/gpu.present=true` node that has no `gpu-fractioning.nvidia.com/Ready=True` condition. `scripts/mark-fake-gpu-nodes.py` sets that condition on the CPU nodes. Fractioning itself runs only on `lab-gpu-1`. ServiceLB is enabled only on the control-plane node, which publishes host ports 80 and 443.

### CPU-only and physical GPU behavior

`CPU_ONLY_LAB=true` in `.env` is the default. That flag installs fake-gpu-operator on the CPU nodes. It does not read `config.yaml`. `gpuOperator.mode: skip` keeps the Run:ai installer from installing a second GPU Operator. Role `09-gpu-operator` installs the real operator when the host device exists. The `real` label marks the four CPU nodes. With the flag on, each of those nodes advertises eight H100 GPUs and each KWOK node advertises three.

| Capability | This lab |
| --- | --- |
| Website, Run:ai UI, governance, KAI/KRM, Workload Map scheduling | Available |
| Eight fake GPUs on each k3d node, plus nine on the KWOK nodes | Available after the `06-fake-gpu-operator` role |
| Real CUDA execution, GPU utilization, GPU memory enforcement | Available on `lab-gpu-1` after `09-gpu-operator` when the host has a GPU |
| Fractional JobSet UI exercise targeting a physical GPU | Read the walkthrough. Submission needs a physical GPU and the real operator |

Fake GPU Operator supplies simulated `nvidia.com/gpu` capacity on the CPU nodes. The four CPU nodes are labeled `nvidia.com/gpu.present=true`, and the fake status exporter adds `nvidia.com/gpu.count`, `nvidia.com/gpu.product`, and `nvidia.com/gpu.memory`. The Run:ai UI lists a node from those labels. The KWOK nodes stay `nvidia.com/gpu.present=false`. `lab-gpu-1` is left for the real operator, which writes the physical GPU's own labels.

Each k3d node runs K3s with `runc`. The containerd socket paths in `config.yaml` are paths inside a k3d node, which is what a hostPath mount sees. Role `09-gpu-operator` passes those paths to the toolkit on `lab-gpu-1`. Host-level containerd NRI is not configured for this k3d topology.

Preflight retains OS/architecture, `ubuntu` user, CPU/RAM/disk, cgroup v2, and passwordless-sudo checks. It does not probe GPU model or count, and it does not require driver or toolkit binaries. The host userspace pin follows NVIDIA’s [operator-managed r615 example](https://docs.nvidia.com/dynamo/many-model-serving/build-the-kai-scheduler-and-gpu-fractioning-forks). The documented image is for Ubuntu 24.04. The operator does not install that driver inside `lab-gpu-1`: the driver container restarts the k3d node. The toolkit is configured with `RUNTIME_RESTART_MODE=none` for the same reason.

## Prepare a Brev launchable

See [exact launch settings](brev/launchable.md) and the VM requirements above before provisioning.

1. Select a CPU-only VM with the resources above. No preinstalled NVIDIA driver, toolkit, or `nvidia-smi` is required. Bootstrap does not install them.
2. Clone this repository into the learner's account. Copy `.env.example` to `.env` and set the Run:ai hostname/URL. The workshop browser URL does not need an environment variable. The default Run:ai name is `runai.brev.cloud` for lab DNS; it is **not** a claim that you control public DNS for that name.
3. Confirm availability of the matching official `runai-installer-linux-amd64` binary. Setup downloads the pinned official GitHub release asset. If that URL is unavailable, stage the matching official binary in the checkout or set `RUNAI_INSTALLER_URL` to its approved distribution location. `RUNAI_INSTALLER_SHA256` optionally verifies a separately obtained checksum. Setup fails clearly instead of using another release.
4. Run as `ubuntu`:

```bash
./scripts/brev-setup.sh
```

Bootstrap prepares host tools and the four-node k3d cluster, adds three KWOK nodes, installs Helm, stages a private learner workspace, prepares Gateway/TLS/DNS, installs fake-gpu-operator, stages the installer, starts the website, installs Run:ai through the `08-runai` Ansible role, and preloads node pools, projects, and sample trainings through `10-workload-preload`. Output streams to the launch log and `~/setup.log`; required failures propagate. Simulated GPU capacity is ready before Run:ai starts.

Platform installation is part of `brev-setup.sh`; learners do not need to invoke the installer. The new role runs the staged installer directly, as `ubuntu`, against the repository's `config.yaml` and the lab kubeconfig. Its working directory is the prepared workspace so the existing certificate paths resolve correctly. `--yes` disables prompts; preflight remains enabled. Default timeouts are 15 minutes per step and 60 minutes overall, with a 65-minute Ansible async deadline per attempt. Ansible retries at most twice, 30 seconds apart, for recognized API transport failures; configuration and other failures stop immediately.

Installer diagnostics are written under `~/runai-oss-labs/runai-installer-logs/`: `events.ndjson` records progress and `status.json` contains the final summary. Ansible polls the installation and propagates failure to the launcher. Follow progress from another shell with:

```bash
tail -f ~/runai-oss-labs/runai-installer-logs/events.ndjson
```

After a full bootstrap has prepared the prerequisites, retry installation directly through the role:

```bash
./scripts/brev-setup.sh --tags runai
```

The role re-invokes the installer on reruns so the installer can apply the source configuration and retry partial installations. Existing prerequisite releases may be skipped by the installer; changes to their Helm values require upgrading those releases explicitly. It deliberately does not skip based on a completion marker. It reports a change whenever the installer runs. Override its timeouts through Ansible variables if needed, for example `-e runai_execution_timeout=90m0s -e runai_install_async_timeout=5700`.

Repeat the fake-gpu-operator install with `./scripts/brev-setup.sh --tags fake-gpu-operator`. `CPU_ONLY_LAB=true` installs the chart; `false` skips it.

The web installation lesson still contains the manual installer command and a GPU Operator `mode: install` example; its content is intentionally unchanged during this setup transition. The platform is already installed when full setup completes, and simulated GPU capacity is already advertised when `CPU_ONLY_LAB=true`.

The installer reads the [repository configuration](config.yaml) directly, including its fixed domain, versions, real-node affinity, and K3s CRI socket path. Setup does not generate or copy this file. Keep its domain and versions aligned with the networking and installer settings in `config/defaults.env` or `.env`. The profile uses the Community distribution and skips NVIDIA GPU Operator 26.7.1. fake-gpu-operator `0.2.0` supplies the simulated devices. The integrated chart owns KAI/KRM/fractioning; bootstrap does not install competing standalone controllers.

On an owned existing cluster, a setup rerun removes the former explicit `default-runtime` bootstrap setting to use K3s’s built-in runtime and restarts K3s when needed. The `08-runai` role then re-runs the installer with the current `config.yaml`, which keeps the NVIDIA GPU Operator skipped. Review that migration before running GPU workloads.

Setup reruns preserve certificates and lesson assets in `~/runai-oss-labs`. They rebuild the website and check the existing cluster rather than reinstalling it. Changing environment defaults does not modify the repository installer configuration. Review changes and reset selected files deliberately.

## URLs, DNS, and TLS

The embedded terminal checks that the browser’s HTTP(S) origin host and port match the request’s `Host`. When a reverse proxy rewrites `Host`, it must overwrite `X-Forwarded-Host` with the original public host and port; this header takes precedence. A single host is required, rather than a comma-separated proxy chain. TLS may terminate at the proxy. Missing, malformed, or mismatched origins are rejected. No workshop URL or origin environment variable is needed. The server binds `0.0.0.0` only in the VM service. The terminal grants the learner's real VM shell; use a personal VM behind Brev access controls. This is not a shared multi-user authentication/isolation system.

`RUNAI_URL` is the full browser-facing Run:ai URL. Its hostname must match `RUNAI_DOMAIN`, installer configuration, Gateway routing, certificate SANs, and login redirects. Merely exposing a random HTTPS tunnel does not establish these requirements. Use a Brev mapping that supports the required hostname and HTTPS upstream, or route an owned DNS name to host port 443. Do not append `:443` to a separate tunnel URL or derive one tunnel name from another.

The existing networking modules generate a private lab CA and certificates, configure KGateway, and override Run:ai DNS on the VM and in CoreDNS. This does **not** configure the browser PC's DNS or trust store. Configure client resolution and CA trust on your PC, or replace the generated certificates with trusted certificates. K3s ServiceLB supplies the Gateway's host-port listener; verify the complete TLS route. The website remains independent on port 3000.

## Agenda

| Lesson | Core minutes | Observable outcome |
| --- | ---: | --- |
| Overview | 5 | Identify who Run:ai helps and distinguish the control plane from cluster services |
| Orientation and inventory | 5 | Inspect the four k3d nodes, the three KWOK nodes, and count simulated GPU capacity |
| Platform configuration and installation | 15 | Read config.yaml, inspect installed services, and open the platform UI |
| KAI Scheduler | 20 | Read queues, priorities, groups, and existing scheduling events |
| KAI Resource Management | 15 | Explain the problem, architecture, policy objects, and derived scheduler resources |
| Workload Map | 15 | Read the installed LeaderWorkerSet Karta and its scheduling groups |
| GPU Fractioning Operator | 7 | Inspect configuration, node components, annotations, and monitoring targets |
| The AI workload and GPU orchestration platform | 15 | Sign in to the UI and CLI and inspect identity, projects, and access rules |
| Workload Management | 25 | Register JobSet with a Karta and submit, trace, and clean up a fractional JobSet in interns |
| Monitoring and Reporting | 10 | Inspect consumption reports in the UI and the experimental report CLI |
| **Core total** | **132** | |

The 132-minute core path is self-paced. Allow additional bootstrap time for cold platform installation and the fake-gpu-operator image pull. `--step-timeout 15m0s` applies per installer step, not to the entire platform installation.

## Configuration and repository layout

[config/defaults.env](config/defaults.env) is the workshop's authoritative default set; exported environment variables and private `.env` values override it. [.env.example](.env.example) documents access settings and common overrides. Launch environment values take precedence over `.env`, which takes precedence over defaults. The networking helpers accept explicit flags; Ansible supplies the shared version pins.

```text
ansible/       local inventory and ordered provisioning roles
config/        shared default pins and environment inputs
scripts/       Brev launcher, teardown, preflight, and focused networking/asset helpers
kwok/          KWOK node manifests and fake-gpu-operator values
web/           Next.js + MDX course and node-pty WebSocket server
brev/          exact launch requirements and access configuration
tests/         bootstrap configuration, launcher, and workspace checks
```

## Setup structure and reruns

`scripts/brev-setup.sh` is the single setup entry point. It locates the checkout from its own path, loads shared configuration, runs `scripts/00-preflight.sh`, installs Ansible, and runs the local inventory. Output streams to Brev and `~/setup.log`. Required failures propagate to Brev.

| Role | Tag | Responsibility |
| --- | --- | --- |
| `00-host` | `host` | Host packages and system Node.js; remove conflicting distro `libnode-dev` before NodeSource installation |
| `01-k3s` | `cluster`, `k3s`, `k3d` | Four-node k3d cluster, pinned k3s image, private kubeconfig, node labels |
| `02-tooling` | `tooling`, `helm` | Pinned, checksum-verified Helm; kubectl is installed for the pinned Kubernetes version |
| `03-workspace` | `workspace` | Exercise assets and checkout location; preserve learner edits |
| `04-platform` | `platform`, `networking` | Gateway/TLS/DNS helpers, host listener check, installer staging |
| `05-simulation` | `simulation`, `workers` | KWOK controller, stages, and the three scheduling-only nodes |
| `06-fake-gpu-operator` | `simulation`, `fake-gpu-operator` | fake-gpu-operator KWOK GPU capacity when `CPU_ONLY_LAB=true`; chart version `FAKE_GPU_OPERATOR_VERSION` |
| `07-workshop` | `workshop` | Website build, environment file, systemd service, HTTP readiness |
| `08-runai` | `runai` | Non-interactive Run:ai installation with the staged installer, explicit kubeconfig, timeouts, and persistent diagnostics |
| `10-workload-preload` | `workload-preload` | Admin-token preload of the fake-gpu and real-gpu node pools, five project quotas, and the thirteen sample trainings |

Run full setup once before selecting individual roles. Tags select roles; they do not automatically run prerequisites. Setup accepts Ansible options, for example:

```bash
./scripts/brev-setup.sh --tags simulation
```

```bash
./scripts/brev-setup.sh --tags workshop
```

Roles manage host packages, K3s installation/configuration, kubeconfig files, Helm, staged assets, and service definitions directly. Node.js detection and the website service use `/usr/bin/node`, so a shell-specific NVM installation does not override the managed runtime. Gateway readiness checks use the configured hostname and published VM address, with bounded connection/request timeouts. Focused shell/Python helpers retain the specialized networking and installer logic. No separate shell K3s installer remains. Networking preparation and website builds deliberately rerun and report changes. Other tasks inspect state or preserve existing files. Check mode cannot fully predict the remaining command-based operations.

## Validation

Check content links and run the bootstrap regression tests locally:

```bash
python3 scripts/check-content.py
```

```bash
python3 -m unittest discover -s tests -v
```

Check terminal origin validation (Node.js, no npm dependencies required):

```bash
node --test tests/request-origin.test.mjs
```

The preflight regression tests simulate a host without NVIDIA prerequisites and check that platform CPU/disk, cgroup v2, and sudo requirements remain enforced. Simulator tests check the fake-gpu-operator post-renderer and that the device-plugin DaemonSet is kept when `CPU_ONLY_LAB=true`. These tests mock external CLIs and do not provision the host. When Ansible is installed, the Run:ai role integration tests execute the actual role against a temporary fake installer to verify argument forwarding, working directory, failure propagation, transient-error retries, and check mode. For an Ansible syntax check with shared configuration loaded:

```bash
bash -c 'source scripts/lib/workshop.sh; ansible-playbook -i ansible/inventory/hosts.ini ansible/site.yml --syntax-check'
```

```bash
cd web
```

```bash
npm run build
```

Local checks do not establish cluster readiness. Validate a clean setup and a rerun, platform installation, nine simulated GPUs, service restart, private kubeconfig access, and external browser/WebSocket access. Verify that the control-plane node advertises no GPUs and that the three workers do. Run:ai installation is the final Ansible role. fake-gpu-operator runs after the workers are labeled and before that role.

## Reset and cleanup

Follow the lessons to remove workloads and registered workload types. At course end remove lab projects, then the department, then the lab node pools through Run:ai; preserve the default pool.

Reset this VM so setup can provision it again:

```bash
./scripts/teardown.sh
```

The script asks for confirmation. `--yes` skips the prompt. It stops `runai-oss-workshop`, removes the lab DNS entry and CA trust on the VM, uninstalls K3s, and deletes the private kubeconfig and researcher CLI. The learner workspace is kept. Add `--purge-workspace` to delete `~/runai-oss-labs`, including certificates and installer diagnostics.

Node.js, Helm, yq, and the apt packages from setup remain installed. Destroy the disposable Brev VM when those should go away too. Workspace credentials and private CA material must be treated as private until they are purged or the VM is destroyed. Remove any client DNS entries and CA trust on your own computer separately.

## Official projects

- [Run:ai announcement](https://developer.nvidia.com/blog/nvidia-runai-is-now-open-source-as-part-of-nvidia-dsx-ai-factory-platform/)
- [Integrated Run:ai platform](https://github.com/dsx-ai-factory/run-ai)
- [Guided installation](https://docs.nvidia.com/run-ai/self-hosted/documentation/installation-and-configuration/install/guided-installation)
- [KAI Scheduler](https://github.com/kai-scheduler/KAI-Scheduler#key-features)
- [KAI Resource Management](https://github.com/kai-scheduler/kai-resource-management/tree/main)
- [Workload Map](https://github.com/dsx-ai-factory/workload-map/tree/main)
- [GPU Fractioning Operator](https://github.com/kai-scheduler/gpu-fractioning#gpu-fractioning-operator)

The original `kai-scheduler-101` workshop was used as a read-only design/code reference. Its UI patterns were adapted; its source repository was not modified. Upstream-derived KWOK stages retain their source/license attribution.
