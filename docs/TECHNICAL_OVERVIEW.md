# Technical overview — Open Foto Touch

Updated: 2026-12-01 · Current version: **0.3.5**

Open Foto Touch is a local-first static browser editor published on [GitHub Pages](https://guardst7.github.io/open-foto-touch/). Version 0.3.5 adds Undo/Redo and press-and-hold original comparison, alongside the adjustment Lock checkbox, generic app wording, collapsible desktop sidebars and full-screen photo review, source-pixel zoom, touch pinch/pan and 90° image rotation. It includes standalone web app installation and offline app caching. The separate prebuilt Windows installer ZIP remains version 0.3.0.

## Documentation map

- [ARCHITECTURE.md](ARCHITECTURE.md): components, data flow, recipes, rendering, cache integrity, updates, build and deployment.
- [DESIGN.md](DESIGN.md): user flows, layouts, visual language, controls and saving/install expectations.
- [DEVELOPER_HANDOFF.md](DEVELOPER_HANDOFF.md): published release, verification limits, local Git workflow and next milestones.
- [TEST_REPORT.md](../TEST_REPORT.md): current and historical verification evidence.
- [INSTALL_AND_UPGRADE.md](INSTALL_AND_UPGRADE.md): separate Windows shortcut installer.

## Runtime summary

`index.html` loads `core.js` for parsing/pixel transforms, `app.js` for local files and canvas editing/export, and `pwa.js` for installation and update handling. `pwa.css` adds responsive layouts. `build-site.cjs` emits the app shell and digest-verified worker into `_site/`; GitHub Actions tests and publishes that output.

Photos and settings remain in page memory. Exports and recipes are explicit local downloads. Cache Storage holds known app files only. There is no photo-upload backend or automatic session persistence.

JPEG editing uses decoded pixels. NEF/NRW/DNG processing extracts an embedded JPEG and reads partial metadata; it does not demosaic sensor data or edit Nikon-native parameters. Processing uses 8-bit display RGB rather than a high-bit-depth, color-managed RAW pipeline.
