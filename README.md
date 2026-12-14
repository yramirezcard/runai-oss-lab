# Run:ai 3.0 — a modular AI factory workshop

A self-paced workshop for people who already know Kubernetes. Learners explore the open-source NVIDIA Run:ai platform and the four projects it is built from: KAI Scheduler, KAI Resource Management, Workload Map, and the GPU Fractioning Operator.

Everything runs on one personal Brev VM with one NVIDIA GPU. Setup builds a five-node Kubernetes cluster with k3d, installs Run:ai, and starts a workshop website. The website combines the lessons with an embedded terminal on the VM.

| Application | VM port | Purpose |
| --- | --- | --- |
| Workshop website and terminal | **3000** | The learning experience |
| Run:ai UI through the HTTPS Gateway | **443** | Platform administration and workload views |

## Quick start

On a Brev VM that meets the [requirements](#vm-requirements), as the `ubuntu` user:

```bash
git clone https://github.com/yramirezcard/runai-oss-lab.git
cd runai-oss-lab
cp .env.example .env    # set RUNAI_DOMAIN and RUNAI_URL if you do not use the defaults
./scripts/brev-setup.sh
```

Setup can take an hour or more on a cold VM; most of that time is the Run:ai installation. On a Brev launchable, paste `brev/setup-script.sh` into the console. That wrapper writes `.env`, starts `./scripts/brev-setup.sh` in the `runai-oss-setup` systemd unit, and exits 0 immediately so Brev's build does not wait for Ansible. A Brev **Build success** means the VM is up, not that the lab is ready. Follow setup with `journalctl -fu runai-oss-setup` or `tail -f ~/setup.log`. The website on port 3000 is ready when `runai-oss-workshop` is active; Run:ai on port 443 is ready when `systemctl status runai-oss-setup` shows `active (exited)`. If that unit is `failed`, check the log and rerun `./scripts/brev-setup.sh --tags <role>`. A direct `./scripts/brev-setup.sh` from SSH still runs every role in the foreground. See [Brev launch configuration](brev/launchable.md) for the port exposure and pre-class checks.

To preview the lessons on your own computer without a cluster, use Node.js 22 and run:

```bash
cd web
npm ci
npm run dev
```

Open [the local workshop](http://localhost:3000). Every lesson renders, and the embedded terminal opens a shell **on your computer** labeled LOCAL PREVIEW. Kubernetes commands might fail there because no lab cluster exists.

## Architecture

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="web/public/images/lab-architecture-dark.png">
  <img alt="One Brev VM runs the workshop website, a k3d cluster with four fake-GPU nodes and one real-GPU node, and the Run:ai platform" src="web/public/images/lab-architecture-light.png">
</picture>

The four CPU nodes run real kubelets, so Pods really start and produce logs. fake-gpu-operator makes each of them advertise eight H100 GPUs, which gives the cluster enough capacity for the scheduling and quota exercises. `lab-gpu-1` exposes the VM's real GPU and is where CUDA, GPU memory limits, and fractioning run. The Run:ai platform services are pinned to the CPU nodes by the affinity in `config.yaml`, so they never take the real GPU.

## VM requirements

| Resource | Requirement |
| --- | --- |
| OS | Ubuntu 22.04 or 24.04, amd64, systemd, cgroup v2 |
| GPU | One NVIDIA GPU with its kernel module loaded (`/dev/nvidia0` present). Setup installs driver 615.71.09 (kernel module and userspace) when the loaded module is older than r615, then the Container Toolkit and GPU Operator v26.7.1 on `lab-gpu-1`. The GPU Operator does not manage the driver. |
| CPU | 24 vCPU minimum, 32 recommended |
| Memory | 64 GB minimum, 96 GB recommended |
| Disk | 250 GB, with at least 180 GiB free before setup |
| User | `ubuntu` with passwordless sudo |
| Network | Outbound HTTPS to GitHub, GHCR, NGC/NVCR, Docker Hub, registry.k8s.io, cr.kgateway.dev, dl.k8s.io, get.helm.sh, NodeSource, and npm |

## Configuration

Each setting comes from one place. When a setting appears in more than one source, the earlier row in this table wins.

| Source | What it holds | Overrides |
| --- | --- | --- |
| Launch environment | Variables exported before `brev-setup.sh` runs | `.env` and `config/defaults.env` |
| [`.env`](.env.example) (private, copy of `.env.example`) | `RUNAI_DOMAIN`, `RUNAI_URL`, optional installer URL and checksum | `config/defaults.env` |
| [`config/defaults.env`](config/defaults.env) | The lab's version pins and defaults: Run:ai (installer and researcher CLI), k3s, k3d, Helm, yq, fake-gpu-operator, Kubeflow Training Operator, Gateway API, kgateway, Node.js, ports, paths | Nothing; it is the baseline |
| [`config.yaml`](config.yaml) | The Run:ai installer configuration: domain, Run:ai version, TLS files, node affinity, prerequisites | Read only by the installer; keep its domain in sync with `RUNAI_DOMAIN` and its versions with `RUNAI_VERSION` |

## Setup roles

`scripts/brev-setup.sh` runs the preflight, installs Ansible, and then runs these ansible roles in order from `ansible/site.yml`:

| Role | Tag | What it does |
| --- | --- | --- |
| `00-host` | `host` | Host packages, inotify limits for nested k3d, Docker with runc as the default runtime, Node.js from NodeSource |
| `01-tooling` | `tooling` | Pinned, checksum-verified kubectl, k3d, Helm, and yq |
| `02-workspace` | `workspace` | Learner workspace `~/runai-oss-labs` with the JobSet registration script and its workload type |
| `03-k3d` | `k3d` | The k3d cluster with one server and three CPU agents, and the private kubeconfig |
| `04-node-labels` | `node-labels` | Labels that place platform services, ServiceLB, and simulated GPUs on the CPU nodes |
| `05-ingress-tls-dns` | `ingress-tls-dns` | Lab CA and certificates, kgateway, the Run:ai Gateway, and DNS on the VM and in CoreDNS |
| `06-fake-gpu-operator` | `fake-gpu-operator` | Eight fake GPUs on each CPU node |
| `07-gpu-operator` | `gpu-operator` | NVIDIA driver on the host (kernel module if older than r615, plus userspace), the `lab-gpu-1` node, and the NVIDIA GPU Operator on that node |
| `08-workshop` | `workshop` | Website build and its systemd service |
| `09-runai` | `runai` | Run:ai installation from `config.yaml`, post-install cluster settings, and the Kubeflow Training Operator |
| `10-runai-cli` | `runai-cli` | The `runai` researcher CLI for the learner |
| `11-workload-preload` | `workload-preload` | Node pools, five projects, thirteen sample trainings, and one `dev-workspace` workspace |

After one full run, repeat a single role by passing its tag, for example:

```bash
./scripts/brev-setup.sh --tags runai
```

Tags do not run a role's prerequisites, so use them only after a complete setup. Reruns keep the certificates and workspace, reuse the existing cluster, and re-run the Run:ai installer so it can apply changes to `config.yaml`.

## Lessons

| Lesson | Minutes |
| --- | ---: |
| Overview | 5 |
| Your AI factory lab | 8 |
| Installation and Configuration | 15 |
| KAI Scheduler | 20 |
| KAI Resource Management | 15 |
| Workload Map | 15 |
| GPU Fractioning Operator | 7 |
| The AI workload and GPU orchestration platform | 15 |
| Workload Management | 25 |
| Monitoring and Reporting | 10 |
| **Total** | **135** |

The lessons live in `web/src/content`, and their order and timing in `web/src/lib/curriculum.ts`.

## URLs, DNS, and TLS

The Run:ai hostname in `RUNAI_URL` must match `RUNAI_DOMAIN`, `config.yaml`, the Gateway, the certificates, and the login redirects. Setup maps that hostname to the Gateway on the VM and inside the cluster, and signs the certificates with a private lab CA that only the VM trusts.

On your own computer, add the hostname to your hosts file and accept the browser's certificate warning, or replace the generated certificates with trusted ones. The Installation lesson walks through both steps.

The embedded terminal is a real shell on the VM. It accepts a browser connection only when the page's origin matches the request's `Host` header, or `X-Forwarded-Host` when a proxy sets it. Use a personal VM behind Brev's access controls.


## Teardown

Learners clean up their own workloads in the lessons. To reset the VM so setup can run again:

```bash
./scripts/teardown.sh
```

The script asks for confirmation; `--yes` skips the prompt. It stops the website and deletes the k3d cluster with everything on it. It also removes the lab DNS entry and CA trust, the private kubeconfig, the researcher CLI, and the saved admin login. The workspace and the installed tools stay.

| Option | Also removes |
| --- | --- |
| `--purge-workspace` | The workspace `~/runai-oss-labs`, including certificates, the installer, and installer diagnostics |
| `--all` | Everything setup installed: the workspace, the k3s and driver images, kubectl, k3d, Helm, yq, NVIDIA userspace that setup added, and the apt packages setup added (including Docker and Node.js if setup installed them). It also removes the NodeSource repository, restores the Docker runtime setting and inotify limits, and deletes the website build, caches, and setup log. If setup replaced the kernel module with r615, that driver stays; `--all` does not restore the original cloud driver |

Setup records what it installs in `/var/lib/runai-oss-lab`, so `--all` removes only what setup added and keeps anything that was already on the VM. A kernel-module replacement is the exception: the VM stays on r615. It does not touch your own computer: remove the hosts entry there yourself.

## OSS projects and references

- [Run:ai announcement](https://developer.nvidia.com/blog/nvidia-runai-is-now-open-source-as-part-of-nvidia-dsx-ai-factory-platform/)
- [Integrated Run:ai platform](https://github.com/dsx-ai-factory/run-ai)
- [Guided installation](https://docs.nvidia.com/run-ai/self-hosted/documentation/installation-and-configuration/install/guided-installation)
- [KAI Scheduler](https://github.com/kai-scheduler/KAI-Scheduler#key-features)
- [KAI Resource Management](https://github.com/kai-scheduler/kai-resource-management/tree/main)
- [Workload Map](https://github.com/dsx-ai-factory/workload-map/tree/main)
- [GPU Fractioning Operator](https://github.com/kai-scheduler/gpu-fractioning#gpu-fractioning-operator)
