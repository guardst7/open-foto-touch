# Open Foto Touch 0.3.13 — handoff index

Updated: 2026-12-02

Start with [the developer handoff](docs/DEVELOPER_HANDOFF.md) for the current release, verification boundaries, local Git workflow and next work.

**Active RAW milestone:** verify the local 0.3.14 High precision / Compatibility (8-bit) rendering paths on laptop and phone before deployment. See [high-precision pipeline and remaining gates](docs/HIGH_PRECISION_RAW_PIPELINE.md) and [integration evidence](docs/RAW_COMPARISON.md). This implementation is generic and is not camera-matched Nikon rendering.

**Paused Nikon research handoff:** [independent processing findings and exact next steps](docs/RAW_INDEPENDENT_NIKON.md). Custom-curve evaluation, profile selection, and one native coefficient-generator probe are preserved. Resume after the generic app baseline is accepted; do not repeat completed comparisons or SDK discussions.

RAW work: [discovery, local sensor-decode evidence and staged rollback plan](docs/RAW_DISCOVERY.md). This research does not change the production editor.

RAW comparison: [12-file laptop results, six camera-JPEG comparisons and integration status](docs/RAW_COMPARISON.md), with a reproducible [isolated decoder harness](tools/raw-lab/README.md). Both engines matched tested sensor samples; FlashRaw is used in the initial app baseline while LibRaw remains available in the isolated lab.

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
