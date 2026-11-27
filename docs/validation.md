# Validation record

## Cleanup review — 2026-11-27

Scope: local macOS working tree; repository package only. No VM provisioning or GPU execution was performed.

| Check | Result | Evidence |
| --- | --- | --- |
| Website | Passed | Next.js 16.4.6 production build, TypeScript, all eight lesson routes |
| Content references | Passed | `python3 scripts/check-content.py`: eight matching curriculum lessons, 15 literal local links, all three images referenced |
| Script syntax | Passed | Bash syntax and Python AST parsing for all retained scripts |
| Public links | Reviewed | Fixed Access Rules URL; repository URL returns anonymous 404 but matches Git remote; private slide sources require authentication; chart registry root returns 403; configured lab hostname times out outside its VM |
| Full repository validator | Untested | Local Python lacks PyYAML and `ansible-playbook` is unavailable |
| VM setup and exercises | Untested | No VM used for this cleanup |

Removed the redundant standalone Helm installer and unused lesson diagrams/MDX registrations. Retained owner-run readiness, scheduling, CUDA probe, and cleanup helpers, which are staged by setup and documented in the recovery guide. All current images are used; upstream SVG reference assets and their license/provenance are intentionally retained.

Date: **2026-11-17**. Scope: repository, public source/chart research, and local macOS web/shell execution. Per the user's instruction, no Brev VM was accessed or created.

## Passed

- Shell syntax for all setup, networking, lifecycle, and exercise helpers; Python syntax and YAML parsing for configuration, Ansible, and KWOK assets.
- Ansible playbook syntax check, including tagged host/cluster/simulation/workshop roles.
- Installer-config rendering: configured hostname, pinned platform release, required real-node affinity for control plane and cluster, K3s-specific fractiond CRI socket, and private mode `0600`.
- Source-defined topology: three unique KWOK nodes, nine intended simulated GPUs, persistent pod lifecycle stages, and simulated/real placement boundaries in generated workloads. This is a static check, not observed cluster capacity.
- Downloaded/rendered fake-gpu-operator chart **0.2.0**, OCI digest `sha256:4ea1c15fc7657de7b28de1c4df46351d0864bc72799ed5b34da99ede1a4985dc`. Verified post-rendered resources omit fake NVIDIA operator, RuntimeClass, CRDs, ClusterPolicy, and DaemonSets; remaining simulator Deployments select the real node. Fake metrics and automatic node labeling are disabled.
- Downloaded/rendered fractioning chart **v0.1.9** for source review, OCI digest `sha256:acab58f4f1c70f21cb3a6ec8ebeff3d5b867e48d8c22b813cd35a081ed340ffa`. It is a reference only; the platform owns deployed component versions.
- Clean `npm ci --include=dev` completed with the terminal postinstall repair; dependency audit reported **0 known vulnerabilities**.
- Production website build with **Next.js 16.4.6**, TypeScript checking, and all eight MDX lesson routes.
- HTTP 200 and browser navigation for the home page and all eight lessons. Installer command verified in the rendered lesson.
- Browser desktop layout at 1440×1000 and mobile layout at 390×844, with no horizontal page overflow and no captured page errors.
- Actual local shell execution over WebSocket, terminal resize messages, repeated connection/cleanup, and HTTP 403 rejection of an unconfigured WebSocket origin.
- Browser shell keyboard input and completion-checkbox persistence across page reloads. Run actions open the shell automatically; the reconnect control opens a fresh session.
- Pinned Workload Map quickstart compiled with Go **1.27.3** on macOS and executed against both JobSet and LeaderWorkerSet sample objects, including mutated scheduler fields. The example uses the upstream library and performs no Kubernetes operations.
- `git diff --check`.

The local browser check used **127.0.0.1:3100** because port 3000 was already occupied on the PC. VM defaults remain **3000** for the workshop and **443** for Run:ai. Browser checks used an isolated headless Chrome profile; no user browser profile was reused.

## NVIDIA theme and module chapter update

The updated production build passed. Browser checks verified NVIDIA green (`#76b900`) in both light and dark modes, all four explicit component chapter titles, and the resource-management page at mobile width without horizontal page overflow. Wide lesson tables scroll within their content area. No browser page errors were captured.

## Getting Started revision

The first chapter is now **Getting Started**. The orientation uses four icon cards grounded in the official Run:ai documentation, a responsive architecture diagram, and informational callouts. Learner-facing instructions and the setup/recovery guide no longer depend on an instructor.

Local browser checks passed for both light/dark layouts and a 390-pixel mobile viewport. Two inline terminals start only after a learner action, send exactly their respective displayed `nvidia-smi` and node-inventory commands, retain independent shell environments, and reconnect independently. The node command’s JSONPath escaping was checked. Navigating away releases the inline sessions; the installation lesson’s existing shared terminal and Run actions passed regression checks. No browser page errors were captured. Actual H100 output and Kubernetes node/capacity results remain untested on the intended VM.

## KAI Scheduler lesson revision

Repository checks passed for the expanded scheduler lesson: production build and TypeScript checks; generated HTML containing six accessible diagrams and three inline terminals; local lesson links; and shell-block syntax. Generated workload checks confirmed simulated-node placement, explicit train/inference priorities, preemption pressure (six research GPUs plus three platform GPUs before inference), reclaim pressure (nine research GPUs before platform demand), and gang demand of twelve versus nine GPUs. The repository validation helper now includes both new preemption modes.

The reference animations retain their illustrative capacities, distinguished in the prose from the nine-GPU executable examples. The scheduler chapter is budgeted at 25 minutes; the core agenda is now 75 minutes. Browser interaction, animation rendering, embedded-shell execution, and integrated-cluster transitions for this revision remain untested in this session. Earlier browser checks above predate this revision.

## Reference terminal alignment

The independent exercise shells now use the reference workshop’s compact, syntax-highlighted command blocks with **Run in shell** and **Copy**, plus its resizable bottom drawer. A session selector preserves separate shell environments for the GPU/node checks and scheduler explorations. Hiding the drawer preserves its sessions; leaving the lesson releases them. This supersedes the inline terminal layout recorded above.

Production build and TypeScript checks passed. Local browser checks passed for exact displayed-command routing, clipboard contents, independent environments, session switching, resize/reset messages, hide/show persistence, reconnecting only the selected session, and single-session lesson behavior. Reloading the lesson starts no commands or connections. Hidden sessions skip zero-width resize events so their output is preserved. Dark/light and 390-pixel mobile layouts were checked with no horizontal page overflow or captured page errors. These are local web/shell checks; GPU and Kubernetes execution remain untested on the intended VM.

## Read-only curriculum revision

This revision changed all eight lessons to information retrieval. Runnable blocks contained one explained query, used direct commands rather than exercise helpers, and used `cat` for file contents. Starting-state and success/diagnostics/cleanup sections were removed. Installation was initially a non-runnable reference; the following installation exception supersedes that choice.

The four modular-component chapters now begin with introductions grounded in their upstream projects. KAI Resource Management includes the problem statement, a themed architecture figure, the object model, and fully qualified discovery/object queries. API-availability notes distinguish upstream KRM objects from the integrated release's actual API surface; no sample team or workload objects are assumed to exist.

Passed: production build and TypeScript checks; shell syntax and read-only command checks for all **85** runnable fenced blocks; individual-command toolbars across all eight rendered routes; reference-only installation command with no Run action; KRM sections and responsive diagram in dark/light modes; 390-pixel layouts without horizontal page overflow; no automatic terminal connections while reading; and actual local shell input/output. The orientation retains its two separately scoped information queries. No browser page errors were captured. Commands against the intended Run:ai/Kubernetes/GPU VM remain untested; no VM was accessed or modified.

## Platform installation exception — 2026-11-18

The user's clarification restores platform installation as the **one runnable exception**. The installation lesson now renders the exact `./runai-installer-linux-amd64 install --config config.yaml --step-timeout 15m0s` command with **Run in shell**. All other lesson commands retain their information-retrieval scope. Preparation guidance and curriculum wording were updated accordingly; simulator activation remains a separate VM preparation operation.

Passed: production build/TypeScript, generated-page verification of the installation command's Run action, shell syntax, and a command audit confirming exactly one installation exception alongside 85 read-only fenced commands. The installer was not executed and no VM was accessed.

## Fixes found through validation

- The existing networking wrapper dispatched extensionless module paths; it now invokes the actual `.sh` files.
- The installer source exposes help rather than a public `version` subcommand; the preparation/lesson commands now use `--help`.
- The copied website dependency set had advisories. Compatible patched versions and lockfile updates resolved the reported findings.
- The macOS node-pty prebuilt spawn helper lacked executable permission. A scoped postinstall repair makes clean installations usable.
- The reference shell drawer could mount after its start event and miss automatic startup. Drawer-mounted terminals now start automatically; reconnect is exposed in the drawer header.
- Fake hardware labels could bring simulated nodes into the real fractioning operator's selector. Simulator hardware labeling/metrics are disabled, and fake nodes explicitly retain `nvidia.com/gpu.present=false`.

## Untested on the intended H100 VM

- Clean Ubuntu/Brev provisioning, package availability, actual cold-start time, setup rerun convergence, and failure-log behavior on the VM.
- Full guided installation, distribution/registry availability, initial administrator login, cluster Connected status, and integrated UI workflows.
- Runtime observation of exactly one real GPU and three simulated nodes each advertising three GPUs.
- Real controller placement, queue-name mapping, organizational quota propagation, borrow/reclaim transitions, and gang Job admission in the integrated platform.
- H100 driver/toolkit/runtime compatibility, containerd NRI operation, native GPU memory limit injection, both real CUDA probes, and over-limit allocation behavior.
- CUDA image availability/pull time on the VM and Linux toolchain/source preparation.
- Simultaneous external workshop/Run:ai access through actual Brev exposure, including TLS/SNI, hostname/DNS, certificate trust, login redirects, and WebSockets.
- systemd restart/reboot persistence, exercise cleanup on the live cluster, and destructive teardown.

## Distribution prerequisite

The pinned public Run:ai **3.0.26** release metadata inspected during research exposed no binary assets, although its official preparation guide documents a release-asset download URL. Setup tries that documented URL and reports a clear error if unavailable. Before publication, confirm the matching official installer is downloadable or stage it through the documented input. Do not report a passed platform install from this repository build.

## Readiness decision

The workshop repository and local web/shell experience are implemented and locally checked. **GPU/Brev launch readiness is not established.** Resolve the installer distribution prerequisite and complete the VM checks above before delivering the workshop to learners.

## KAI overview and command-step presentation

The scheduler overview now uses four icon cards. All 46 command steps have distinct shell titles and a short explanation before the block. Production build/TypeScript and shell syntax passed; static checks confirmed unique step titles and project-state loading before namespace/queue variable use. The local production page on port 3100 returned HTTP 200 and contained the new overview and all 46 shell steps. Browser interaction and Kubernetes execution were not exercised for this presentation revision.

## KAI Scheduler reference-content revision — 2026-11-23

The chapter now uses operator, queue, priority, fairness, and batch documentation from KAI commit `41a8c429ec6b97beab30fbf8188838bb261d56e9`, alongside the local `kai-scheduler-101` reference. Config examples are explicitly illustrative YAML snapshots, including a dependency failure despite service readiness. The queue walkthrough assumes the existing research project and makes no changes.

Production build and TypeScript checks passed. Static checks passed for all 22 read-only shell blocks and YAML examples. Generated HTML confirms the architecture contains no animation elements or pause control, the new nine-slot gang animation is registered, and Reclaim uses green styling. The restarted local preview served the revised chapter with HTTP 200. Browser interaction and live Kubernetes query results were not tested for this revision.
