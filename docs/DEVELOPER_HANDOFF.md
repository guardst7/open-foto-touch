# Developer handoff — Open Foto Touch

**Project folder/repository:** `open-foto-touch`  
**Product name:** Open Foto Touch  
**Product description:** Fast Photo Editor  
**Version:** 0.3.0  
**Build date:** 2026-11-30  
**Intended distribution:** Free public application; no sale/subscription planned by the user  
**Intended Git remote:** `https://github.com/guardst7/open-foto-touch.git`  
**Current implementation:** Browser-based HTML/CSS/JavaScript app with a script-based Windows shortcut installer  
**Current status:** Early JPEG and embedded-RAW-preview editor; not production-ready for true RAW development or mobile distribution.

## 1. Product intent and design principles

The user is building **Open Foto Touch — Fast Photo Editor**. The purpose is to make common photo corrections quick and easy, without the feature sprawl and complexity of large commercial suites such as Adobe products.

Core product principles:

1. **Minimalist:** show the adjustments people commonly need; avoid unnecessary panels, layers, masks, social features, templates and other extras unless later user priorities justify them.
2. **Fast:** responsive controls, fast startup, and no unnecessary processing or network dependencies.
3. **Easy:** exposure/lighting, contrast, brightness, highlights, shadows, white balance, saturation and sharpening should be straightforward to find and use.
4. **Local-first and private:** current app operates on locally selected files. No accounts, telemetry, cloud image upload, analytics or subscriptions unless the user explicitly approves a change.
5. **Free public access:** the user's intent is to publish the app for people to use, not sell it. A public GitHub repository and hosted web version are part of the intended direction. A specific open-source license has not yet been selected; do not invent one.
6. **Cross-platform direction:** treat the browser application as the primary codebase so it can eventually run on desktop, tablets and phones. The current UI is desktop-oriented and mobile responsive work remains to be done.
7. **Progress by verified milestones:** protect existing behavior, test changes, keep documentation current, and provide a complete source/project archive at meaningful handoff points.

The user selected the exact name **Open Foto Touch** after a lengthy naming process. Do not reopen naming exploration or rename it without being asked. The tagline/description is **Fast Photo Editor**.

## 2. Important camera/RAW requirement

The original camera is a **Nikon D5100**. The most important specialized requirement is to inspect the camera/RAW parameters stored in NEF files and ultimately support editing the RAW development settings, with a workflow modeled on Nikon ViewNX/NX Studio.

Keep the distinction between:

- **Capture metadata:** recorded facts such as camera model, ISO, shutter speed, aperture, focal length, white balance as captured, Picture Control and MakerNote values.
- **Development adjustments:** user changes such as exposure, brightness, contrast, highlights, shadows, temperature/tint, saturation and sharpening.

Do not silently rewrite capture facts to represent editing choices. Keep the original NEF/JPEG unchanged. Export a new image and/or save a clearly identified app-specific sidecar unless a native format workflow is fully understood and tested.

### Current RAW limitation — must remain explicit

Version 0.3.0 is **not a RAW developer**:

- JPEG input is decoded and adjusted through the browser image/canvas path.
- NEF/NRW/DNG inputs are treated as TIFF-based containers. The app locates and decodes an embedded JPEG preview.
- The app does not demosaic the original RAW sensor data. Image dimensions/detail and final output quality are limited to the embedded JPEG preview chosen by the parser.
- `core.js` reads common EXIF values and a subset of Nikon MakerNote values when exposed by supported file layouts. This is partial inspection only; metadata values are not edited.
- `.rpd.json` recipes are Open Foto Touch-specific and are not Nikon `NKSC_PARAM` sidecars. They do not round-trip into ViewNX-i or NX Studio.
- Generic tone presets are not Nikon Picture Control or Active D-Lighting implementations.

Do not claim that 0.3.0 meets the full-resolution RAW or native Nikon-parameter editing requirement. Do not advertise it as a replacement for ViewNX or NX Studio.

## 3. Current project structure

| File | Responsibility |
|---|---|
| `index.html` | Application UI, CSS, title and web metadata |
| `assets/open-foto-touch.svg` | Favicon / simple aperture brand mark |
| `core.js` | `OpenFotoTouchCore`: TIFF/EXIF parser, selected MakerNote parser, JPEG APP1 helpers and pixel transforms |
| `app.js` | `OpenFotoTouch` UI controller; file open/drop, preview rendering, controls, export and recipes |
| `tests/core.test.cjs` | Core parser, metadata and pixel-processing tests |
| `tests/package.test.cjs` | Branding, recipe compatibility, installer and source-package tests |
| `tests/fixtures/synthetic_d5100.nef` | Synthetic TIFF/NEF-like fixture with an embedded JPEG and sample metadata; not a real camera file |
| `tests/fixtures/preview.jpg` | Synthetic preview JPEG |
| `tests/make_fixture.py` | Rebuilds the synthetic fixture |
| `install.ps1` / `install.cmd` | Per-user Windows installer, update/repair and previous-name migration |
| `uninstall.ps1` / `uninstall.cmd` | Removes current per-user app installation and shortcuts |
| `start.cmd` | Starts the installed copy on Windows |
| `README.md` | User-facing install, use, scope and limitations |
| `PROJECT_SETUP.md` | Local run/test and GitHub setup instructions |
| `docs/TECHNICAL_OVERVIEW.md` | Data flow and implementation details |
| `docs/INSTALL_AND_UPGRADE.md` | Windows installer behavior |
| `TEST_REPORT.md` | Verified tests and test boundaries |

## 4. Branding and compatibility decisions

- Current product name: **Open Foto Touch**.
- Descriptor: **Fast Photo Editor**.
- Repository/project folder: `open-foto-touch`.
- npm package name: `open-foto-touch` (private project metadata; no runtime npm dependencies).
- Browser title: `Open Foto Touch — Fast Photo Editor`.
- Browser app global for tests/integration: `window.OpenFotoTouch`.
- Core browser/CommonJS global: `OpenFotoTouchCore`.
- Current recipe identifier: `open-foto-touch-recipe`, version 1.
- The app still accepts legacy recipe IDs `photo-desk-editor-recipe` and `nikon-photo-desk-recipe`, version 1, so previously saved recipes remain loadable.
- `.rpd.json` remains the recipe filename extension for compatibility. Do not rename the format or break saved recipes without a migration plan.
- The installer installs to `%LOCALAPPDATA%\Programs\Open Foto Touch` and registers at `HKCU\Software\Microsoft\Windows\CurrentVersion\Uninstall\OpenFotoTouch`.
- Installer migration recognizes old install folders `Photo Desk Editor` (0.2.0) and `Nikon Photo Desk` (0.1.0); old product names may appear in migration code and historical docs only.

## 5. Windows installer behavior and boundaries

The installer is per-user and is expected not to require admin elevation:

- First install to `%LOCALAPPDATA%\Programs\Open Foto Touch`.
- Create Start Menu and optional Desktop shortcuts.
- Use Edge/Chrome app mode if installed; otherwise open the file URL through the default browser.
- Running the installer again detects the current install, stages new files, moves the current install to a temporary backup, promotes the staged copy, and attempts rollback if promotion fails.
- Copy unrecognized files from the current Open Foto Touch install into the staging directory before overlaying known payload files.
- Detect the prior `Photo Desk Editor` and `Nikon Photo Desk` install folders. After new installation and registration succeeds, remove only known managed app files, known shortcuts and known old uninstall registry keys. Preserve unrecognized files in previous folders and warn.
- Uninstaller removes only the current app folder, current shortcuts and current uninstall registry entry. It must not search for or delete user images, exported JPEGs or separately saved recipes.

The setup is a PowerShell `.cmd` launcher, not a signed native `.exe` or `.msi`. This environment cannot run Windows PowerShell or Windows Shell COM shortcut creation. First install, upgrade from Photo Desk Editor 0.2.0, migration from Nikon Photo Desk 0.1.0, repair, uninstall and reinstall must be tested on a real Windows 10/11 account before release claims.

## 6. Test strategy and verification boundary

Run in the project directory with Node.js 18+:

```bash
npm test
npm run check
```

Current test scope:

- TIFF/NEF-like IFD parsing and embedded JPEG preview extraction.
- Synthetic D5100-like MakerNote values (sample ISO, image quality, white balance and sharpening fields).
- Common EXIF exposure metadata.
- JPEG metadata parsing.
- EXIF APP1 insertion and orientation normalization.
- Pixel transforms, clamping, alpha preservation and monochrome processing.
- Brand strings, new Open Foto Touch recipe ID, previous recipe compatibility, current and legacy Windows installer path checks, and required install payload files.

The fixture `tests/fixtures/synthetic_d5100.nef` is synthetic. A passing test does not prove compatibility with every real Nikon D5100 file and does not test full RAW processing. No real D5100 NEF is included in this repository.

## 7. Recommended next milestones

### M0 — real sample collection and format inventory

Ask the user for one or more original, unmodified D5100 `.NEF` files (ideally different exposure/white-balance/Picture Control settings), and matching JPEGs or ViewNX/NX Studio exports if available. Inspect file size, dimensions, preview variants, EXIF and MakerNote offsets. Do not modify originals. Build a user-approved test corpus.

### M1 — genuine RAW decoding

Evaluate a maintained RAW library (LibRaw is a candidate, but re-check current D5100 support, license, build requirements, browser/WASM or server/native packaging). Verify the decoder using the user's real NEF files. Maintain RAW bit depth through development and distinguish any preview fallback clearly from RAW decode. Decide whether the app remains fully client-side or needs optional native/WASM components; do not add cloud uploads merely to make decoding work without user approval.

### M2 — metadata/development separation

Normalize metadata into capture facts, camera-specific MakerNote/Picture Control data, and app-owned development settings. Mark capture metadata read-only. Only make settings editable when their rendering effect is understood and validated.

### M3 — edit recipes and reproducible workflow

Strengthen `open-foto-touch-recipe` (versioning, source identity, complete settings, round-trip tests). Continue accepting both legacy recipe identifiers. Save/open/edit must reproduce the same result. Investigate Nikon-native sidecar/file compatibility separately; do not claim compatibility unless independently verified in Nikon software.

### M4 — responsive web/PWA delivery

Keep the app minimalist. Rework the fixed desktop grid into responsive layouts for phone, tablet and desktop; test touch targets and orientation; add manifest, icons and a service worker for an installable PWA; validate on a real HTTPS host such as the intended GitHub Pages deployment. Ensure browser file APIs and memory use are sensible on mobile devices. The present version is not mobile responsive or installable as a PWA yet.

### M5 — distribution and optional wrappers

Publish the free web app from the GitHub project once a license is selected and security/accessibility/performance checks pass. Consider a native wrapper (e.g. Capacitor) only if there is a concrete need for OS integration or app-store distribution. Keep one shared codebase wherever practical.

### M6 — product polish without feature bloat

Improve speed, error handling, accessibility, image preview quality, color management, crop/rotate and perhaps batch workflow only when they support the core quick-correction use case. Do not turn the product into a large suite by default.

### M7 — Windows release verification

On clean Windows 10/11 test accounts, verify install, migration from both previous names, update/repair, uninstall, reinstall, shortcut creation, and no-browser fallback. Decide whether a signed `.exe`/`.msi` is warranted later.

## 8. Project publication and license

The intended Git remote is `https://github.com/guardst7/open-foto-touch.git`. The ZIP is a source snapshot and intentionally does not contain `.git` metadata. The user intends the tool to be freely available, not sold. No software license has been selected yet. Before public distribution, ask the user which license they want (for example, MIT, Apache-2.0, GPL-3.0, or another suitable license) and verify third-party dependency licenses. Do not add a license automatically.

## 9. Handoff checklist

- [ ] Obtain real D5100 NEF samples and inventory them without changing originals.
- [ ] Verify preview extraction and clearly report the selected preview dimensions.
- [ ] Integrate and validate full-resolution RAW decode.
- [ ] Separate capture-time metadata from editable development adjustments.
- [ ] Implement robust app-specific save/reopen workflow and recipe round-trip tests.
- [ ] Investigate Nikon-native development setting compatibility without guessing at file writes.
- [ ] Build responsive touch-first layouts while retaining desktop usability.
- [ ] Add PWA manifest/service worker and verify install/offline behavior on a hosted HTTPS origin.
- [ ] Decide the public software license with the user.
- [ ] Test installer lifecycle on Windows 10/11.
- [ ] Keep Open Foto Touch branding and the minimal fast-editor product philosophy.

## 10. User-specific handoff note

The user has spent considerable time selecting the name and explicitly settled on **Open Foto Touch — Fast Photo Editor**. Do not restart name brainstorming. The user wants a minimal, fast, easy-to-use tool, freely available to the public, with a browser-first codebase and a future path to responsive mobile/PWA/native-wrapper use. The initial specialized camera requirement remains important: Nikon D5100 NEF metadata inspection and eventually genuine RAW development. Preserve the source, test before/after changes, avoid pretending synthetic fixtures prove real camera compatibility, and package full source plus handoff documents for milestone transitions.
