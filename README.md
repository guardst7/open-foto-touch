# Open Foto Touch

**Fast Photo Editor**  
Version 0.3.14 · Free-to-use project · Local-first browser application

Open Foto Touch is intended to be a small, fast, straightforward photo editor for everyday corrections. The goal is to make common adjustments easy to find and quick to use, without the complexity and feature bloat of large creative suites.

[Open the app](https://guardst7.github.io/open-foto-touch/) in Chrome, Edge or Safari. Version 0.3.14 adds selectable high-precision linear RAW editing alongside the original 8-bit compatibility mode, in addition to Undo/Redo, press-and-hold comparison, adjustment Lock, collapsible desktop sidebars, full-screen photo review, source-pixel zoom, touch pinch/pan and 90° rotation. Photos are processed on your device.

## Install the web app

- **Desktop Chrome/Edge or Android Chrome:** click **Install app**, or use the browser's install option. On Android it may be called **Add to Home screen**.
- **iPhone/iPad:** open the link in Safari, choose **Share > Add to Home Screen**, and enable **Open as Web App** if offered.
- Visit online once and wait for **Ready offline**. The installed editor can then open offline, edit locally selected files, and export JPEGs or save recipes.
- Edits are held in memory. Export your photo and save a recipe before closing or updating; the app does not automatically save photos or recipes.
- New releases wait while the app is open. Save your work, then select **Update app** and confirm the reload, or close all app windows and reopen. Browser storage eviction/clearing may require another online visit.

The existing script-based Windows installer ZIP remains the older 0.3.0 desktop package. Installing the hosted web app is the recommended way to use 0.3.14.

The separate Windows `file://` launcher may block module workers in some browsers. Use the hosted PWA for sensor-derived RAW editing until that launch path is verified.

## Important RAW limitation — read before using NEF files

**Version 0.3.14 adds a generic RAW baseline, not camera-matched RAW development.** For supported files, choose **High precision** to retain a linear half-float RGB frame through exposure and tonal edits, or **Compatibility (8-bit)** for the previous rendering path. High precision can use considerably more memory and processing time; the app limits it to 20 megapixels and automatically retries the 8-bit sensor render if high-precision decoding fails. The final screen/JPEG canvas is 8-bit, and sharpening currently runs at that output stage. The embedded-preview route remains available only as a clearly labeled fallback.

- Supported input extensions currently offered by the file picker are `.jpg`, `.jpeg`, `.nef`, `.nrw`, `.dng`, `.arw`, `.sr2`, `.srf`, `.arq`, `.cr2`, `.cr3`, `.crw`, `.raf`, `.rw2`, `.rwl`, `.orf`, `.ori`, `.pef`, `.srw` and `.mrw`. Actual compatibility varies by camera model, compression and file variant; this first release has not been validated across every listed format.
- RAW rendering uses FlashRaw 0.5.3 with recorded white balance, no noise reduction and automatic demosaicing. It does not reproduce camera Picture Controls, noise reduction or Active D-Lighting. A brighter or more pleasing render is not proof of a more faithful camera match.
- If sensor decoding fails and a recognizable embedded JPEG is available, the app opens that image and labels it **RAW PREVIEW**. The preview has lower resolution and is not sensor development.
- The Compatibility (8-bit) mode starts with 8-bit RGBA. High precision begins with FlashRaw linear RGB half-float and keeps exposure and tonal math in floating point until screen/export rasterization; sharpening and final JPEG encoding are still 8-bit stages.
- The app may show available EXIF/MakerNote details, but camera-recorded values are not applied as development parameters unless specifically implemented.
- Saved `.rpd.json` files are Open Foto Touch adjustment recipes. They are not Nikon `NKSC_PARAM` files and cannot be opened as Nikon-native development edits in ViewNX-i or NX Studio.
- Original JPEG and RAW source files are not overwritten. Export creates a separate JPEG.
- The tone presets are generic approximations; they do not reproduce a camera manufacturer's native Picture Control or RAW rendering pipeline.

This release **does not yet meet the original requirement for full-resolution Nikon D5100 RAW development or editing Nikon-native RAW development settings**. Do not describe it as a replacement for ViewNX or NX Studio.

## Windows installation

1. Extract `release/Open_Foto_Touch_0.3.0_Windows_Installer.zip`.
2. Open the extracted `Open Foto Touch Setup 0.3.0` folder.
3. Double-click `install.cmd`.
4. Launch **Open Foto Touch** from the Start Menu or Desktop shortcut.

The installer is per-user and should not require administrator privileges. It uses Windows PowerShell and Edge or Chrome (recommended) to open the local app in a browser app window. The installer is a script-based setup package, not a signed `.exe` or `.msi`.

### Existing-install detection and migration

Running `install.cmd` again detects an existing **Open Foto Touch** installation and performs an update/repair in place, staging replacement files and attempting rollback if promotion fails.

The installer also recognizes these previous install folders:

- `%LOCALAPPDATA%\Programs\Photo Desk Editor` (previous 0.2.0 product name)
- `%LOCALAPPDATA%\Programs\Nikon Photo Desk` (older 0.1.0 product name)

After the new installation succeeds, it removes known program files, shortcuts and uninstall registrations associated with those prior installations. Unexpected files in an old folder are preserved; the installer warns if the folder cannot be removed completely. Original photos and separately saved recipe files are outside the application directory and are not deleted.

### Uninstall

Use **Uninstall Open Foto Touch** from the Start Menu, run `uninstall.cmd` from the extracted setup folder, or use Windows Settings > Apps if the per-user uninstall registration appears. The uninstaller removes the Open Foto Touch program folder, shortcuts and its uninstall registration. It does not search for or delete photos, exports, or separately saved recipes.

## Run from source

Requirements: Node.js 18 or newer for tests. No npm runtime dependencies are required.

From the project folder:

```powershell
npm test
npm run check
python -m http.server 8000
```

Then open `http://localhost:8000` in a modern browser. The app has no backend, account, telemetry, or cloud-upload feature. The browser reads selected files locally.

## Licensing

Open Foto Touch is free to download, install and use for noncommercial purposes. The source code is publicly available, but modification, redistribution and commercial exploitation are not authorized under the PolyForm Strict License 1.0.0.

See the [PolyForm Strict License 1.0.0](LICENSE). Third-party components remain governed by their respective licenses.

## GitHub repository

Intended repository remote:

`https://github.com/guardst7/open-foto-touch.git`

The ZIP is a source snapshot; it does not contain a `.git` directory and does not push changes to GitHub. See `PROJECT_SETUP.md` for safe setup instructions, including what to do if the remote already contains commits.

## Build and deployment

`npm test`, `npm run check`, and `npm run build` validate and build `_site/`. GitHub Actions publishes this directory after a push to `main`. The build gives every app asset a SHA-256 digest and derives the offline release from its contents. The worker verifies the whole release before installation, caches only app files, and isolates its caches by app scope. Photos, exports and recipes are never cached by the worker.

## Source layout

- `index.html` — UI markup, styles, application title and metadata.
- `assets/open-foto-touch.svg` — application favicon / brand mark.
- `core.js` — TIFF/EXIF parsing, partial Nikon MakerNote parsing, EXIF handling and pixel transforms.
- `app.js` — file handling, preview rendering, controls, JPEG export and adjustment recipes.
- `tests/` — Node.js automated tests and synthetic fixtures.
- `install.ps1`, `install.cmd` — per-user Windows installer, update/repair and previous-name migration.
- `uninstall.ps1`, `uninstall.cmd` — per-user uninstaller.
- [Developer handoff](docs/DEVELOPER_HANDOFF.md) — published status, constraints, validation and next milestones.
- [Design](docs/DESIGN.md) — user flows, interface decisions and product expectations.
- [Architecture](docs/ARCHITECTURE.md) — components, data flow, offline caching and deployment.

## Current scope and known gaps

Implemented:

- JPEG open, preview and editing.
- TIFF-based NEF/NRW/DNG container inspection with embedded JPEG preview extraction.
- Common EXIF and selected Nikon MakerNote inspection.
- Exposure, brightness, contrast, highlights, shadows, generic tone preset, temperature, tint, saturation and sharpening controls.
- Before/after comparison, reset, JPEG export and save/load of app-specific adjustment recipes.
- Local-only operation with no account or upload service.
- Branded per-user Windows setup, update/repair detection, previous-install migration, shortcuts and uninstaller.

Not implemented:

- Full-resolution RAW decoding/demosaicing.
- Editable camera-native RAW development parameters or Nikon-native save-back.
- Nikon `.NKSC_PARAM` compatibility.
- Full 16-bit/scene-linear processing, ICC color management, lens profiles or noise reduction.
- App-store packaging or native mobile wrappers. Responsive browser/PWA delivery is available; real iOS/Android installation still needs device verification.
- Signed native Windows `.exe`/`.msi` installer.

The next meaningful product milestone is verified full-resolution D5100 RAW processing and a correctly defined, non-destructive edit-save workflow—not more cosmetic features.

## Version

0.3.5 — Undo/Redo history and press-and-hold original comparison.
0.3.4 — Lock adjustment controls to prevent accidental touch changes.
0.3.3 — App copy cleanup, collapsible desktop sidebars and full-screen photo review.

0.3.2 — Source-resolution preview zoom, touch pinch/pan and exported rotation.

0.3.1 — Installable PWA, verified offline app caching, consent-based updates and phone layouts.

0.3.0 — Open Foto Touch branding, app icon, recipe identifier migration, and Windows installer migration from previous product names.

Crop & straighten opens a temporary editing dialog after unlocking adjustments. Apply commits the frame and angle; Cancel discards the draft. Undo restores the previous crop.
