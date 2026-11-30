# Brev launch configuration

This repository is a launchable package, not a published Brev launchable URL.

- Repository: `https://github.com/yramirezcard/runai-oss-lab`
- Ref: use the reviewed commit containing this workshop; record its SHA before publication. Do not select a ref that lacks these uncommitted changes.
- Runtime: full VM, Ubuntu 22.04 or 24.04 **amd64**, systemd; no nested VM required.
- Hardware: **CPU-only or NVIDIA GPU VM**, 24 vCPU / 64 GB RAM minimum; recommend 32 vCPU / 96 GB RAM, 250 GB disk, at least 180 GiB free.
- User: `ubuntu`, with passwordless sudo.
- Prepare host: cgroup v2; no preinstalled NVIDIA driver or Container Toolkit required. GPU Operator installs these on detected GPU nodes. Prefer Ubuntu 24.04 for the pinned driver image and a clean GPU image; review preinstalled-stack overrides for cloud images. CPU-only hosts need no NVIDIA software.
- Setup command: `./scripts/brev-setup.sh` from the clone. The script resolves its own location independently of the launcher's starting directory.
- Set `RUNAI_DOMAIN` and `RUNAI_URL` to actual Run:ai access values; no workshop URL/origin variable is required. Optionally set a verified installer distribution URL/checksum.
- Expose host **3000 HTTP** through authenticated personal-VM access with WebSocket upgrades for `/ws/term`. Preserve the public `Host`, or have the proxy overwrite `X-Forwarded-Host` with the public host and port (one value); terminal origin checks use that host.
- Expose host **443 HTTPS** with hostname-preserving routing, correct TLS/SNI, DNS, certificate trust, and redirects for Run:ai. Do not expose the Kubernetes API or monitoring as extra ports by default.
- Use full Brev-provided URLs without adding raw ports. Configure HTTPS upstream behavior for Run:ai explicitly; a proxy that only expects HTTP upstream is insufficient.
- Match the available Brev launch interface; do not assume a particular wizard layout or invent a launch URL.

Before learners arrive, confirm setup's exit code, website/systemd persistence, shell working directory and kubeconfig, three KWOK nodes, installer availability, and successful platform installation by the `07-runai` role. Learners register and submit a JobSet in Workload Map, and, on GPU VMs, complete the fractional JobSet UI exercise. CPU-only learners skip real CUDA execution and physical GPU fractioning exercises. The VM owner handles protected fake GPU activation separately after the GPU Operator CRDs are installed on either VM type, as documented in the README. No sample departments, projects, or workloads are assumed.

Run the browser/WebSocket checks through actual external access. A successful localhost probe is insufficient. See the setup roles, rerun commands, and validation checks in `README.md`.

Setup follows `scripts/brev-setup.sh` → `scripts/00-preflight.sh` → the tagged roles in `ansible/site.yml`. Host/cluster/tooling provisioning lives in Ansible; focused helpers handle networking and prepared assets. After a full setup, use `./scripts/brev-setup.sh --tags simulation`, `--tags workshop`, or `--tags runai` for a targeted rerun. The `runai` role invokes the installer directly through Ansible, without another Bash helper, and keeps diagnostics under the learner workspace’s `runai-installer-logs/` directory. The website starts before the platform installation role; the web installation lesson is intentionally unchanged for now. Release defaults remain in `config/defaults.env`; launch environment overrides `.env` values. Destroy the disposable VM for complete environment cleanup.
