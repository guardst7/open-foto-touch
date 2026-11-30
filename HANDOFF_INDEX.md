# Open Foto Touch 0.3.0 — handoff index

Start with `docs/DEVELOPER_HANDOFF.md` for product intent, non-negotiable requirements, current limitations, installer behavior, test status, and next milestones.

- User guide and scope: `README.md`
- Local setup and GitHub remote: `PROJECT_SETUP.md`
- Windows install/update/uninstall: `docs/INSTALL_AND_UPGRADE.md`
- Architecture and processing path: `docs/TECHNICAL_OVERVIEW.md`
- Automated test status and caveats: `TEST_REPORT.md`
- Version history: `CHANGELOG.md`

Run tests with `npm test` from this directory. The current build is not a full RAW developer: NEF processing currently uses an embedded JPEG preview. Real D5100 NEF validation and a verified high-bit-depth RAW workflow are the next major milestones.
