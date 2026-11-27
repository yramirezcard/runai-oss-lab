# Run:ai 3.0 — a modular AI factory workshop

A Brev workshop for Kubernetes-familiar learners: inspect the integrated Run:ai platform, explore organizational entitlements and KAI scheduling, read Workload Map definitions, and examine GPU fractioning configuration around one real H100 and nine simulated GPUs.

The lessons combine **read-only inspection** with platform installation, JobSet registration and submission in the Workload Map lesson, and a UI tutorial that creates, inspects, and cleans up a fractional JobSet. Each command block contains one explained command. Learners install Run:ai in the installation lesson; simulator activation remains a separate VM preparation operation after the real GPU Operator is installed. Empty lists are expected where no departments, projects, or user workloads have been configured.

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

Default binding is loopback. Optional local production preview: `npm run build && npm start`. To change the port, also set `WORKSHOP_ALLOWED_ORIGINS` to the exact browser origin. `LAB_CWD` and `LAB_KUBECONFIG` explicitly select a terminal workspace and cluster. The preview points Kubernetes at a lab-specific kubeconfig path rather than implicitly selecting your normal cluster.

## GPU VM requirements

One personal **Ubuntu 22.04 or 24.04 amd64 VM with one NVIDIA H100** hosts everything. This is a teaching topology, not a highly available production deployment.

| Resource | Required / recommended |
| --- | --- |
| Physical GPU | Exactly **1 H100**, typically 80 GB VRAM; record actual model/memory |
| CPU | **24 vCPU minimum; 32 vCPU recommended** |
| System RAM | **64 GB minimum; 96 GB recommended** for image pulls, builds, monitoring, and headroom |
| Disk | **250 GB provisioned**, at least **180 GiB free** before setup; fast local storage preferred |
| Host driver | Working, preinstalled **r615 or later**, required for CUDA-native memory fractioning |
| NVIDIA Container Toolkit | Working, preinstalled **1.20.1 or later**; must support the chosen driver/GPU |
| Host capabilities | systemd, passwordless sudo for `ubuntu`, cgroup v2, privileged containers, host paths, and containerd NRI |
| Network | Outbound HTTPS to GitHub, GHCR, NGC/NVCR, K3s, Helm, NodeSource, and npm |
| Browser access | Authenticated personal-VM access for port 3000 including WebSockets; reachable Run:ai HTTPS hostname on 443 |

Sizing rationale: the pinned upstream requirements list **10 CPU cores / 12 GB RAM / 110 GB disk** for the control plane and **10 cores / 20 GB RAM / 50 GB disk** for cluster system services. Those requirements are additive when co-located. The recommended VM adds room for Kubernetes, the website build, monitoring, cached CUDA images, and real workloads. See the [pinned infrastructure requirements](https://github.com/dsx-ai-factory/run-ai/blob/3.0.26/docs/installation-and-configuration/system-requirements/infrastructure-requirements.md). Actual combined deployment behavior remains a VM validation item.

Three KWOK nodes each advertise **3 simulated GPUs**, for **9 simulated GPUs total**. Their advertised CPU, RAM, and VRAM do not increase physical VM capacity. They cannot run services, CUDA, networking, or storage workloads. Real services have required real-node affinity; fake nodes also carry a NoSchedule taint.

## Prepare a Brev launchable

See [exact launch settings](brev/launchable.md) and the VM requirements above before provisioning.

1. Select the VM profile above and prepare a compatible host driver/toolkit. Bootstrap checks them and does not replace the running GPU driver.
2. Clone this repository into the learner's account. Copy `.env.example` to `.env` and set the actual workshop URL and Run:ai hostname/URL. The default Run:ai name is `runai.brev.cloud` for lab DNS; it is **not** a claim that you control public DNS for that name.
3. Confirm availability of the matching official `runai-installer-linux-amd64` binary. The documented GitHub asset URL is tried by setup, but the inspected public 3.0.26 release metadata exposed no assets. If the URL is unavailable, stage the matching official binary in the checkout or set `RUNAI_INSTALLER_URL` to its approved distribution location. `RUNAI_INSTALLER_SHA256` optionally verifies a separately obtained checksum. Setup fails clearly instead of using another release.
4. Run as `ubuntu`:

```bash
./scripts/brev-setup.sh
```

Bootstrap prepares host tools and K3s, installs Helm, stages a private learner workspace, prepares Gateway/TLS/DNS, creates KWOK nodes, stages the installer, and starts the website. Output streams to the launch log and `~/setup.log`; required failures propagate. The simulator's GPU activation occurs **after** the real GPU Operator is installed, to avoid CRD/runtime ownership conflicts.

From the prepared workspace, read the checkout path recorded in `.workshop-repo` to use the repository configuration directly:

```bash
./runai-installer-linux-amd64 install --config "$(cat .workshop-repo)/config.yaml" --step-timeout 15m0s
```

After the real GPU Operator is ready, the owner can activate the protected simulator integration from that same workspace:

```bash
./labs/activate-simulation.sh
```

The platform installation command has a **Run in shell** action in the lesson. Simulator activation remains outside the runnable lesson blocks; all other lesson commands retrieve information.

The installer reads the [repository configuration](config.yaml) directly, including its fixed domain, versions, real-node affinity, and K3s CRI socket path. Setup does not generate or copy this file. Keep its domain and versions aligned with the networking and installer settings in `config/defaults.env` or `.env`. The profile uses the Community distribution, a preinstalled driver/toolkit, GPU Operator 26.7.1, CDI support, and the GPU Operator's CDI NRI plugin disabled. Containerd NRI is enabled separately for GPU fractioning. The integrated chart owns KAI/KRM/fractioning; bootstrap does not install competing standalone controllers.

Setup reruns preserve certificates and lesson assets in `~/runai-oss-labs`. They rebuild the website and check the existing cluster rather than reinstalling it. Changing environment defaults does not modify the repository installer configuration. Review changes and reset selected files deliberately.

## URLs, DNS, and TLS

`WORKSHOP_URL` is the full learner-facing port-3000 URL; `WORKSHOP_ALLOWED_ORIGINS` can contain comma-separated exact browser origins. Use the supplied Brev URL unchanged. The server binds `0.0.0.0` only in the VM service. The terminal grants the learner's real VM shell; use a personal VM behind Brev access controls. This is not a shared multi-user authentication/isolation system.

`RUNAI_URL` is the full browser-facing Run:ai URL. Its hostname must match `RUNAI_DOMAIN`, installer configuration, Gateway routing, certificate SANs, and login redirects. Merely exposing a random HTTPS tunnel does not establish these requirements. Use a Brev mapping that supports the required hostname and HTTPS upstream, or route an owned DNS name to host port 443. Do not append `:443` to a separate tunnel URL or derive one tunnel name from another.

The existing networking modules generate a private lab CA and certificates, configure KGateway, and override Run:ai DNS on the VM and in CoreDNS. This does **not** configure the browser PC's DNS or trust store. Configure client resolution and CA trust on your PC, or replace the generated certificates with trusted certificates. K3s ServiceLB supplies the Gateway's host-port listener; verify the complete TLS route. The website remains independent on port 3000.

## Agenda

| Lesson | Core minutes | Observable outcome |
| --- | ---: | --- |
| Overview | 5 | Identify who Run:ai helps and distinguish the control plane from cluster services |
| Orientation and inventory | 5 | Distinguish one real GPU node from the simulated fleet |
| Platform configuration and installation | 15 | Read config.yaml, install Run:ai, inspect services, and open the platform UI |
| KAI Scheduler | 20 | Read queues, priorities, groups, and existing scheduling events |
| KAI Resource Management | 15 | Explain the problem, architecture, policy objects, and derived scheduler resources |
| Workload Map | 30 | Inspect Karta definitions, register JobSet, submit a workload, and trace its scheduling groups |
| GPU Fractioning Operator | 7 | Inspect configuration, node components, annotations, and monitoring targets |
| The AI workload and GPU orchestration platform | 30 | Inspect platform governance and reporting; submit, trace, and clean up a fractional JobSet through the UI |
| **Core total** | **127** | |

The 127-minute core path is self-paced. Allow additional time for cold platform installation. Simulator activation is a separate VM preparation task. `--step-timeout 15m0s` applies per installer step, not to the entire platform installation.

## Configuration and repository layout

[config/defaults.env](config/defaults.env) is the workshop's authoritative default set; exported environment variables and private `.env` values override it. [.env.example](.env.example) documents access settings and common overrides. Launch environment values take precedence over `.env`, which takes precedence over defaults. The networking helpers accept explicit flags; Ansible supplies the shared version pins.

```text
ansible/       local inventory and ordered provisioning roles
config/        shared default pins and environment inputs
scripts/       Brev launcher, preflight, and focused networking/asset helpers
scripts/labs/  simulator activation script staged into the learner workspace
kwok/          three-node fleet, persistent lifecycle stages, simulator values
web/           Next.js + MDX course and node-pty WebSocket server
brev/          exact launch requirements and access configuration
tests/         bootstrap configuration, launcher, and workspace checks
```

## Setup structure and reruns

`scripts/brev-setup.sh` locates the checkout from its own path and streams `scripts/setup.sh` output to Brev and `~/setup.log`. Setup loads shared configuration, runs `scripts/00-preflight.sh`, installs Ansible, and runs the local inventory. Required failures propagate to Brev.

| Role | Tag | Responsibility |
| --- | --- | --- |
| `00-host` | `host` | Host packages and Node.js |
| `01-k3s` | `cluster`, `k3s` | Pinned server, ownership/version checks, private kubeconfig, real-node labels, containerd NRI |
| `02-tooling` | `tooling`, `helm` | Pinned, checksum-verified Helm; kubectl is provided by K3s |
| `03-workspace` | `workspace` | Exercise assets and checkout location; preserve learner edits |
| `04-platform` | `platform`, `networking` | Gateway/TLS/DNS helpers, host listener check, installer staging |
| `05-simulation` | `simulation`, `kwok` | KWOK controller, lifecycle stages, and three simulated nodes |
| `06-workshop` | `workshop` | Website build, environment file, systemd service, HTTP readiness |

Run full setup once before selecting individual roles. Tags select roles; they do not automatically run prerequisites. Setup accepts Ansible options, for example:

```bash
./scripts/brev-setup.sh --tags simulation
```

```bash
./scripts/brev-setup.sh --tags workshop
```

Roles manage host packages, K3s installation/configuration, kubeconfig files, Helm, staged assets, and service definitions directly. Focused shell/Python helpers retain the specialized networking and installer logic. No separate shell K3s installer remains. Networking preparation and website builds deliberately rerun and report changes. Other tasks inspect state or preserve existing files. Check mode cannot fully predict the remaining command-based operations.

## Validation

Check content links and run the bootstrap regression tests locally:

```bash
python3 scripts/check-content.py
```

```bash
python3 -m unittest discover -s tests -v
```

The workspace integration test also runs when `ansible-playbook` and PyYAML are installed. It stages files into a temporary directory and verifies that a second run preserves learner edits. It does not provision the host. For an Ansible syntax check with shared configuration loaded:

```bash
bash -c 'source scripts/lib/workshop.sh; ansible-playbook -i ansible/inventory/hosts.ini ansible/site.yml --syntax-check'
```

```bash
cd web
```

```bash
npm run build
```

Local checks do not establish GPU VM readiness. On the intended VM, validate clean setup and a rerun, platform installation, simulator capacity, real CUDA enforcement, service restart, private kubeconfig access, and external browser/WebSocket access. The Run:ai installation remains a learner activity; fake GPU activation follows the real GPU Operator installation.

## Reset and cleanup

Follow the lessons to remove workloads and registered workload types. At course end remove lab projects, then the department, then the lab node pools through Run:ai; preserve the default pool. Destroy the disposable Brev VM when the environment is no longer needed. This repository does not provide a teardown script. Workspace credentials and private CA material must be treated as private until the VM is destroyed; remove any client DNS entries and CA trust separately.

## Official projects

- [Run:ai announcement](https://developer.nvidia.com/blog/nvidia-runai-is-now-open-source-as-part-of-nvidia-dsx-ai-factory-platform/)
- [Integrated Run:ai platform](https://github.com/dsx-ai-factory/run-ai)
- [Guided installation](https://docs.nvidia.com/run-ai/self-hosted/documentation/installation-and-configuration/install/guided-installation)
- [KAI Scheduler](https://github.com/kai-scheduler/KAI-Scheduler#key-features)
- [KAI Resource Management](https://github.com/kai-scheduler/kai-resource-management/tree/main)
- [Workload Map](https://github.com/dsx-ai-factory/workload-map/tree/main)
- [GPU Fractioning Operator](https://github.com/kai-scheduler/gpu-fractioning#gpu-fractioning-operator)

The original `kai-scheduler-101` workshop was used as a read-only design/code reference. Its UI patterns were adapted; its source repository was not modified. Upstream-derived KWOK stages retain their source/license attribution.
