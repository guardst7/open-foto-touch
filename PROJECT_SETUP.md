# Open Foto Touch 0.3.0 — project setup

The archive is designed to be extracted as a new folder named exactly `open-foto-touch` inside your repository/workspace. It contains the browser app, complete current source, tests, Windows installer sources, a separate installer ZIP, and the handoff documentation.

## Run locally

Requirements: a modern desktop browser. Python 3 is recommended for a localhost server.

```bash
python3 -m http.server 8000
```

Open `http://localhost:8000` in a browser. The current interface is desktop-first and expects a wide viewport; mobile and tablet responsive layouts are planned but not implemented in this version.

## Run tests

Requirements: Node.js 18 or newer. There are no npm runtime dependencies.

```bash
npm test
npm run check
```

The NEF test file is synthetic. It does not prove compatibility with real camera files or full RAW processing.

## GitHub remote

The intended remote is:

`https://github.com/guardst7/open-foto-touch.git`

This ZIP is not a Git clone and has no `.git` metadata. If the GitHub repository is empty, initialize and connect it from this folder:

```bash
git init
git add .
git commit -m "Initial Open Foto Touch project"
git branch -M main
git remote add origin https://github.com/guardst7/open-foto-touch.git
git push -u origin main
```

If the remote already contains a README, license, or other commits, **do not blindly push this new history**. Clone the remote first, copy these project files into the clone, review the changes, then commit and push from that clone.

No license has been selected in this package. Before public redistribution, choose and add the license that matches the intended free-use and contribution terms. Do not assume that a public GitHub repository automatically grants reuse rights.

## Windows installer

The branded installer is included at:

`release/Open_Foto_Touch_0.3.0_Windows_Installer.zip`

Extract it and run `install.cmd`. Re-running setup updates/repairs an existing Open Foto Touch installation. It also recognizes the previous Photo Desk Editor and Nikon Photo Desk install folders and cleans up only their known managed files and shortcuts after the new installation succeeds.

The Windows scripts have been statically reviewed and included in automated source checks, but they have not been executed on a real Windows 10/11 machine in this environment.

## Next-session handoff

Read `docs/DEVELOPER_HANDOFF.md` first, then `docs/TECHNICAL_OVERVIEW.md`, `docs/INSTALL_AND_UPGRADE.md`, and `TEST_REPORT.md`.

## Important product boundary

This release is still a preview-based RAW-container editor. It does not demosaic full-resolution D5100 sensor data or edit Nikon-native RAW development settings. The synthetic NEF fixture must not be represented as a genuine camera test.
