# Open Foto Touch 0.3.12 — handoff index

Updated: 2026-12-02

Start with [the developer handoff](docs/DEVELOPER_HANDOFF.md) for the current release, verification boundaries, local Git workflow and next work.

**Resume active RAW work here:** [independent Nikon processing findings, preserved code and exact next investigation](docs/RAW_INDEPENDENT_NIKON.md). The current goal is an independent implementation using installed Nikon code as a reference. Custom curve evaluation and profile classification are validated; built-in Vivid rendering remains incomplete. This supersedes the earlier proposed DLL bridge/SDK route as the next task.

RAW work: [discovery, local sensor-decode evidence and staged rollback plan](docs/RAW_DISCOVERY.md). This research does not change the production editor.

RAW comparison: [12-file laptop results, FlashRaw preference and remaining integration gates](docs/RAW_COMPARISON.md), with a reproducible [isolated decoder harness](tools/raw-lab/README.md). Both engines matched every tested sensor sample; FlashRaw leads for the next opt-in prototype. No decoder is integrated or deployed yet.

Camera fidelity: [six RAW+camera-JPEG comparisons and recorded-setting audit](docs/RAW_CAMERA_REFERENCE.md). The acceptance target is the camera's as-shot rendering. Neither generic renderer is accepted as a complete Nikon Vivid implementation.

Nikon reference: [ViewNX exports, measured camera-JPEG agreement and SDK feasibility](docs/RAW_NIKON_RENDERING.md). Nikon was closer on all six captures, but still differed. The SDK agreement was inspected, not accepted; no SDK was downloaded. Production remains unchanged.

| Document | Purpose |
| --- | --- |
| [Developer handoff](docs/DEVELOPER_HANDOFF.md) | Release status, constraints, source map, verification and priorities |
| [Design](docs/DESIGN.md) | User flows, layouts, controls, visual language and saving/install expectations |
| [Architecture](docs/ARCHITECTURE.md) | Runtime/data flow, recipes, offline cache, build, deployment and risks |
| [Technical overview](docs/TECHNICAL_OVERVIEW.md) | Short system introduction and links to detailed references |
| [README](README.md) | User guide, installation and current scope |
| [Project setup](PROJECT_SETUP.md) | Local setup and repository context |
| [Windows install/update/uninstall](docs/INSTALL_AND_UPGRADE.md) | Separate script-based installer lifecycle |
| [Test report](TEST_REPORT.md) | Verified checks and unverified scenarios |
| [Changelog](CHANGELOG.md) | Version history |

Version 0.3.12 adds Undo/Redo and press-and-hold original comparison, alongside a Lock checkbox for adjustment controls, brand-neutral interface copy, collapsible desktop sidebars and full-screen photo review. It also includes source-pixel zoom, touch pinch/pan and rotated export. The hosted PWA is at [GitHub Pages](https://guardst7.github.io/open-foto-touch/); full RAW development remains unimplemented. The prebuilt Windows installer ZIP remains 0.3.0. Work in `C:\Repos\open-foto-touch`, commit locally and push through normal Git.
