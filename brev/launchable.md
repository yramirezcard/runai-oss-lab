# Brev launch configuration

This repository is a launchable package, not a published Brev launchable URL.

- Repository: `https://github.com/yramirezcard/runai-oss-lab`
- Ref: pin the reviewed commit for this workshop and record its SHA before publishing.
- Runtime: full VM, Ubuntu 22.04 or 24.04 **amd64**, systemd; no nested VM required.
- Hardware: **one NVIDIA GPU** with its kernel module loaded (`/dev/nvidia0` present), 24 vCPU / 64 GB RAM minimum; recommend 32 vCPU / 96 GB RAM, 250 GB disk, at least 180 GiB free. Setup installs driver 615.71.09 (kernel module when the loaded driver is older than r615, plus userspace), the Container Toolkit, and GPU Operator itself. The GPU Operator does not manage the driver.
- User: `ubuntu`, with passwordless sudo, and cgroup v2.
- Setup command: paste **`brev/setup-script.sh`** into the Brev console, not `scripts/brev-setup.sh`. The wrapper finds the clone, writes `.env`, starts a progress page on port 3000, starts `./scripts/brev-setup.sh` in the `runai-oss-setup` unit with `--no-block`, and exits 0 within a few seconds. That avoids BREV-14502 (Build failed when systemd re-execs during apt). Open the :3000 tunnel immediately; the progress page is replaced by the course when `runai-oss-workshop` starts. The Run:ai installer keeps running after that. Getting Started waits for the `runai-backend` and `runai` Pods before treating the platform as ready.
- Set `RUNAI_DOMAIN` and `RUNAI_URL` in `.env` to the real Run:ai access values. Optionally set a verified installer URL and checksum.
- Expose host **3000 HTTP** through authenticated personal-VM access, with WebSocket upgrades for `/ws/term`. Preserve the public `Host`, or have the proxy overwrite `X-Forwarded-Host` with the public host and port (one value); the terminal's origin check uses that host.
- Expose host **443 HTTPS** with hostname-preserving routing, correct TLS/SNI, DNS, certificate trust, and redirects for Run:ai. Do not expose the Kubernetes API or monitoring by default.
- Use the full Brev-provided URLs without adding raw ports. Configure HTTPS upstream behavior for Run:ai explicitly; a proxy that only expects an HTTP upstream is not enough.

## Before learners arrive

1. Confirm that the Brev build is green (the wrapper handed off) and that the :3000 tunnel shows the course, not the setup-progress page. `runai-oss-workshop` must be active. The course can appear before Run:ai is ready; follow a long install with `journalctl -fu runai-oss-setup` until that unit is `exited`.
2. Confirm that the website survives a reboot (`systemctl status runai-oss-workshop`).
3. In the embedded terminal, confirm the working directory and `kubectl get nodes`: four CPU nodes and `lab-gpu-1`.
4. Confirm that each CPU node advertises eight fake GPUs and `lab-gpu-1` advertises one real GPU.
5. Sign in to the Run:ai UI and confirm the `fake-gpu` and `real-gpu` node pools, five projects, thirteen sample trainings, and the `dev-workspace` workspace.
6. Run the browser and WebSocket checks through the real external access. A successful localhost probe is not enough.

To repeat one part of setup, pass a role tag, for example `./scripts/brev-setup.sh --tags runai`. The tags are listed in the role table in `README.md`. `./scripts/teardown.sh` resets the cluster and lab state; `./scripts/teardown.sh --all` removes everything setup installed.
