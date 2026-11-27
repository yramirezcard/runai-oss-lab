# Brev launch configuration

This repository is a launchable package, not a published Brev launchable URL.

- Repository: `https://github.com/yramirezcard/runai-oss-lab`
- Ref: use the reviewed commit containing this workshop; record its SHA before publication. Do not select a ref that lacks these uncommitted changes.
- Runtime: full VM, Ubuntu 22.04 or 24.04 **amd64**, systemd; no nested VM required.
- Hardware: **one H100**, 24 vCPU / 64 GB RAM minimum; recommend 32 vCPU / 96 GB RAM, 250 GB disk, at least 180 GiB free.
- User: `ubuntu`, with passwordless sudo.
- Prepare host: working NVIDIA driver **r615+**, Container Toolkit **1.20.1+**, cgroup v2. No host driver replacement is automated.
- Setup command: `./scripts/brev-setup.sh` from the clone. The script resolves its own location independently of the launcher's starting directory.
- Set `WORKSHOP_URL`, `RUNAI_DOMAIN`, `RUNAI_URL` to actual access values. Optionally set `WORKSHOP_ALLOWED_ORIGINS` and a verified installer distribution URL/checksum.
- Expose host **3000 HTTP** through authenticated personal-VM access with WebSocket upgrades for `/ws/term`.
- Expose host **443 HTTPS** with hostname-preserving routing, correct TLS/SNI, DNS, certificate trust, and redirects for Run:ai. Do not expose the Kubernetes API or monitoring as extra ports by default.
- Use full Brev-provided URLs without adding raw ports. Configure HTTPS upstream behavior for Run:ai explicitly; a proxy that only expects HTTP upstream is insufficient.
- Match the available Brev launch interface; do not assume a particular wizard layout or invent a launch URL.

Before learners arrive, confirm setup's exit code, website/systemd persistence, shell working directory and kubeconfig, three KWOK nodes, and installer availability. Learners install Run:ai in the installation lesson, register and submit a JobSet in Workload Map, and complete the fractional JobSet UI exercise. The VM owner handles protected fake GPU activation separately after the real GPU Operator is installed, as documented in the README. No sample departments, projects, or workloads are assumed.

Run the browser/WebSocket checks through actual external access. A successful localhost probe is insufficient. See the setup roles, rerun commands, and validation checks in `README.md`.

Setup follows `scripts/brev-setup.sh` → `scripts/setup.sh` → `scripts/00-preflight.sh` → the tagged roles in `ansible/site.yml`. Host/cluster/tooling provisioning lives in Ansible; focused helpers handle networking and prepared assets. After a full setup, use `./scripts/brev-setup.sh --tags simulation` or `--tags workshop` for a targeted rerun. Release defaults remain in `config/defaults.env`; launch environment overrides `.env` values. Destroy the disposable VM for complete environment cleanup.
