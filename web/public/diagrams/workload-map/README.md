# Workload Map diagrams

Original upstream SVG references from NVIDIA Workload Map, commit `f5c1fdf4b80624f139a5dd0bd3d0043e036e1705`:

- https://github.com/dsx-ai-factory/workload-map/blob/f5c1fdf4b80624f139a5dd0bd3d0043e036e1705/docs/assets/workload-map-layers.svg
- https://github.com/dsx-ai-factory/workload-map/blob/f5c1fdf4b80624f139a5dd0bd3d0043e036e1705/docs/assets/lws-workload-tree.svg

Copyright (c) 2026 NVIDIA Corporation. Apache License 2.0; see LICENSE. Original copyright and SPDX notices remain in each SVG.

These illustrate upstream concepts; the workload tree is sample data, not this lab's observed state. The lesson uses installed API discovery rather than assuming this upstream revision is installed.

The lesson renders responsive React adaptations in `web/src/components/WorkloadMapDiagrams.tsx`, using the same theme tokens, NVIDIA green accents, neutral cards, icons, and connectors as the KRM diagrams. The tree animates the upstream example: one LeaderWorkerSet unfolds into two groups, then a Karta callout names the templates, counts, and gang key from that definition. Layout and styling were changed; the upstream example hierarchy, names, counts, status, and node assignments are preserved. The original SVGs remain here as source references.
