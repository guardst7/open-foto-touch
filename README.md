# Open Foto Touch

**Fast Photo Editor**  
Version 0.3.0 · Free-to-use project · Local-first browser application

Open Foto Touch is intended to be a small, fast, straightforward photo editor for everyday corrections. The goal is to make common adjustments easy to find and quick to use, without the complexity and feature bloat of large creative suites.

The application currently runs as a local HTML/CSS/JavaScript app in a modern browser. A per-user Windows shortcut installer is included. The codebase is browser-first, but the interface is still desktop-oriented; responsive phone/tablet layouts and installable PWA packaging are future work, not claims about this release.

## Important RAW limitation — read before using NEF files

**Version 0.3.0 is not a full RAW developer.** It edits JPEGs at their decoded dimensions and edits the embedded JPEG preview extracted from supported TIFF-based RAW containers.

- Supported input extensions are `.jpg`, `.jpeg`, `.nef`, `.nrw`, and `.dng`.
- For NEF/NRW/DNG files, the application parses TIFF directories and selects a recognized embedded JPEG preview when present. It does not demosaic or develop the original RAW sensor data.
- On a Nikon D5100 NEF, editing quality and output dimensions are limited by the embedded preview selected by the parser. Preview selection can vary with file settings and file variants.
- The application reads common EXIF fields and a subset of Nikon MakerNote values when exposed by the file. Those camera-recorded values are for inspection; they are not editable RAW development parameters.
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

## GitHub repository

Intended repository remote:

`https://github.com/guardst7/open-foto-touch.git`

The ZIP is a source snapshot; it does not contain a `.git` directory and does not push changes to GitHub. See `PROJECT_SETUP.md` for safe setup instructions, including what to do if the remote already contains commits.

## Source layout

- `index.html` — UI markup, styles, application title and metadata.
- `assets/open-foto-touch.svg` — application favicon / brand mark.
- `core.js` — TIFF/EXIF parsing, partial Nikon MakerNote parsing, EXIF handling and pixel transforms.
- `app.js` — file handling, preview rendering, controls, JPEG export and adjustment recipes.
- `tests/` — Node.js automated tests and synthetic fixtures.
- `install.ps1`, `install.cmd` — per-user Windows installer, update/repair and previous-name migration.
- `uninstall.ps1`, `uninstall.cmd` — per-user uninstaller.
- `docs/DEVELOPER_HANDOFF.md` — project continuity, product requirements and next milestones.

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
- Responsive mobile/tablet UI, PWA manifest/service worker, app-store packaging, or native mobile wrappers.
- Signed native Windows `.exe`/`.msi` installer.

The next meaningful product milestone is verified full-resolution D5100 RAW processing and a correctly defined, non-destructive edit-save workflow—not more cosmetic features.

## Version

0.3.0 — Open Foto Touch branding, app icon, recipe identifier migration, and Windows installer migration from previous product names.
