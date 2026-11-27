# Self-paced setup and recovery guide

## Prepare your environment

Use a disposable single-H100 VM matching the README requirements. The public installer binary location needs confirming before publication; stage the matching official binary when necessary. Resolve the actual Run:ai hostname, TLS trust, HTTPS upstream routing, and login redirects during VM preparation.

Run bootstrap, inspect its streamed log and exit status, and verify the workshop UI starts before platform installation. The UI is independent of the cluster and can remain useful while diagnosing setup. Check shell working directory, kubeconfig, WebSocket origin configuration, and access restrictions through the actual workshop URL.

The lessons combine inspection with platform installation, JobSet registration and submission, and a fractional JobSet UI exercise. Bootstrap stages the installer; learners run it in the installation lesson. The VM owner handles protected simulator activation separately after the real GPU Operator is installed, as described in the README. Follow each lesson’s prerequisites and cleanup instructions; empty lists during inspection can be expected.

For full launch qualification, separately validate clean platform installation, GPU/runtime compatibility, admission behavior, simulator isolation, and actual CUDA memory enforcement. The retained workload/probe helpers support those owner-run checks; their mutations are outside the current lesson path.

Bootstrap compiles and executes the Workload Map quickstart in its nested Go module under `docs/examples/quickstart`. The lesson reads the prepared sample files, definitions, and `workload-map-example.txt`, then registers and submits a JobSet through Run:ai.

## Follow the core path

Use the eight-lesson 127-minute core agenda in the README, allowing additional time for cold platform installation. Runnable commands cover inspection, installation, and the Workload Map exercise.

Inspect API discovery before querying upstream KRM objects. The integrated release may expose different interfaces. NodePool, Department, Project, Queue, and SchedulingShard queries explain their relationships without assuming sample teams or user workloads already exist. A fresh installation can legitimately return empty lists.

Queue and namespace names depend on the installed configuration. Read actual object metadata, labels, owners, and Project status rather than constructing names or saving helper state. The course no longer calls `labs/select-projects.sh` or the workload-creation helpers.

Use existing PodGroup status and binding as scheduling evidence; arbitrary Pending Pods are insufficient. All fake-node observations concern scheduling, not workload execution. Fractioning configuration and Ready conditions do not replace real CUDA allocation evidence.

Optional owner diagnostics include `labs/inventory.sh` for hardware and node inventory and `labs/ready.sh` for local platform and website readiness. The setup installs Helm directly in `scripts/10-host.sh`.

## Recovery

- **Local preview:** a real PC shell works; there may be no Kubernetes API. This is expected. It is not a remote VM shell.
- **Installer unavailable:** stage the official matching binary or configure its approved URL; do not fall back to latest or a different release.
- **Installer failure:** retain its logs and inspect the failing phase. Reuse the same configuration after fixing the cause. Never run concurrent installers.
- **Only one UI works:** inspect host listeners, Gateway ServiceLB, exact URLs, DNS, TLS/SNI, redirect hostnames, and WebSocket proxying separately.
- **Wrong pool:** inspect selectors and labels; never alter real GPU discovery labels to mimic H100 hardware on fake nodes.
- **No fractioning configuration / failed prerequisites:** inspect the integrated release and its conditions. Do not bypass checks or deploy duplicate operators. Complete independent labs and record the GPU lab as failed/untested as appropriate.
- **Long installation:** let the current installer run to completion. Read conceptual sections while waiting. If it fails, inspect the failed phase and rerun the same configuration after resolving the cause; do not skip readiness checks.

## Reset and final cleanup

For the optional owner-run scheduling and CUDA probe checks, first run `labs/select-projects.sh` with the actual namespaces and queues (see its usage), then use `labs/reset.sh` between runs. This reset only removes helper-created workloads and probes; follow the lessons to remove UI-created JobSets and registered workload types. At the end, remove workloads before projects, projects before department, and department allocations before lab node pools. Preserve the default pool. Full K3s teardown removes the entire platform and belongs only on a disposable workshop VM. The teardown script also removes the website service; learner files and CA material remain until explicitly cleaned up or the VM is destroyed.

## Evidence to retain

Record compute profile, host driver/toolkit, K3s/containerd versions, installed Helm releases/images, cold setup and rerun durations, external UI and WebSocket checks, queue/gang transitions, CUDA logs, cleanup results, and failures. Avoid storing generated administrator credentials, private keys, kubeconfigs, or browser authentication material.
