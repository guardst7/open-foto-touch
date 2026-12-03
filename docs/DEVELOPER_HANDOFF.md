# Developer handoff — Open Foto Touch

Updated: 2026-12-02 · Current application version: **0.3.14**

## Current state

**Active RAW direction:** implement and accept a generic sensor-derived RAW baseline before returning to Nikon-specific research. Version 0.3.13 now integrates FlashRaw 0.5.3 in an isolated worker; see [integration comparison and remaining validation](RAW_COMPARISON.md). The prior LibRaw/FlashRaw and camera-JPEG comparisons already exist; do not repeat them. Nikon reverse-engineering is paused and checkpointed in [the independent-processing handoff](RAW_INDEPENDENT_NIKON.md). Full photo-derived evidence remains private; preserve `C:\Media` originals.

Nikon rendering research: [six ViewNX TIFF reference comparisons and SDK feasibility](RAW_NIKON_RENDERING.md). Nikon's recorded-settings exports reduced average camera-JPEG RGB mismatch to 3.82 versus FlashRaw standard's 7.38, without exact equality. These are historical lab findings; they are not the current production baseline. No SDK terms were accepted and no Nikon SDK is an app dependency.

Camera fidelity research: [the paired-reference results](RAW_CAMERA_REFERENCE.md) use six original RAW+JPEG captures from the user-designated collection. FlashRaw standard has lower average mismatch, but Vivid, sharpening, NR and Active D-Lighting compatibility remain unimplemented/unverified. Do not equate preferred brightness or successful decoding with camera-as-shot fidelity. The lab provides aligned full-resolution reference panes and worker cancellation.

RAW decoder comparison: [12-file LibRaw/FlashRaw comparison](RAW_COMPARISON.md) and [isolated harness instructions](../tools/raw-lab/README.md). FlashRaw led this limited evaluation and is now the initial app backend. Keep the private sample/report files outside Git.

**Open Foto Touch — Fast Photo Editor** is a free, minimalist, local-first browser photo editor. Version 0.3.14 adds a selectable initial high-precision linear half-float RAW path alongside the 8-bit compatibility path. It does not reproduce a camera's complete in-camera processing. It also includes Undo/Redo, lockable controls, collapsible desktop sidebars, full-screen review, source-resolution zoom, touch pinch/pan and 90° rotation. The high-precision refactor and remaining acceptance gates are documented in [HIGH_PRECISION_RAW_PIPELINE.md](HIGH_PRECISION_RAW_PIPELINE.md). Keep 0.3.13 as deployment rollback baseline until laptop/phone, export and offline checks pass.

| Item | Current state |
| --- | --- |
| Working repository | `C:\Repos\open-foto-touch` |
| Remote | https://github.com/guardst7/open-foto-touch |
| Production | https://guardst7.github.io/open-foto-touch/ |
| Production app before this feature | 0.3.12, build release `b1384f5bdeef4beede3e` |
| Local HEAD before this feature | `334b38a` (five local commits ahead of origin) |
| Current local production baseline before RAW integration | `334b38a` plus earlier local research commits |
| Hosting | GitHub Pages, configured to GitHub Actions |
| Build output | `_site/`, generated and Git-ignored |
| Prebuilt Windows installer ZIP | Still 0.3.0; not rebuilt for 0.3.13 |
| License | No software license selected |

Read [DESIGN.md](DESIGN.md) for user flows and interface decisions, [ARCHITECTURE.md](ARCHITECTURE.md) for implementation, and [TEST_REPORT.md](../TEST_REPORT.md) for evidence and verification limits.

## Product intent and boundaries

- Preserve the exact name **Open Foto Touch** and descriptor **Fast Photo Editor**.
- Keep common corrections quick and discoverable. Avoid adding large-suite features without a concrete user requirement.
- Preserve original files. Export a separate JPEG and save adjustment recipes separately.
- Process photos on the device. The app has no backend, accounts, telemetry, cloud photo uploads or subscriptions; changes to that model require an explicit product decision.
- The intended distribution is free public access, not a paid product. Do not choose a software license without the user's decision.
- Work in the provided local repository, test there, commit locally and push through normal Git. Avoid a second checkout or per-file GitHub uploads for routine work.

## Implemented in 0.3.12

- A **Lock** checkbox disables adjustment sliders, the tone preset, reset actions and recipe loading without changing existing values. Unlock to continue editing.
- Undo/Redo track the last 50 in-memory edit states (settings and rotation); slider drags are grouped. The original comparison button shows the unadjusted rendering only while pressed and restores the edit on release.
- Prominent manufacturer wording removed from app labels and messages. Displayed metadata values have common manufacturer names removed; useful values such as MakerNote version remain. Original and exported metadata are unchanged.
- The in-app RAW-preview explanation is removed and RAW wording is generic. Internal file parsing/rendering behavior is unchanged pending the planned RAW work.
- Photo-details and adjustments sidebars collapse independently on desktop; the preview fills the available workspace.
- Full-screen review fits the photo, keeps an exit toolbar available and restores the previous zoom/pan when leaving. The Fullscreen API is used where available, with an in-app viewport fallback.

## Implemented in 0.3.2

- Fit, 100%, stepped, wheel and keyboard zoom controls; touch pinch and drag-pan.
- Viewport-bounded rendering directly from the decoded source for pixel-level inspection without a full-resolution intermediate preview canvas.
- Left/right 90° rotation in the preview and full-resolution JPEG export; new recipes preserve rotation.
- Zoom and pan change only the view. Export remains full decoded image dimensions and ignores preview framing.

## Implemented in 0.3.1

- File picker/drop input for `.jpg`, `.jpeg`, `.nef`, `.nrw` and `.dng`, subject to parser/decoder compatibility.
- JPEG editing at decoded dimensions; recognized embedded-JPEG extraction for supported RAW containers.
- Read-only common EXIF and selected Nikon MakerNote inspection.
- Exposure, brightness, contrast, highlights, shadows, temperature, tint, saturation, sharpening and generic tone presets.
- Original/edited comparison, reset, separate JPEG export and app-specific recipe save/load.
- Standalone web app installation in supporting browsers, with installation guidance when a native prompt is unavailable.
- Offline reopening after an online visit reaches **Ready offline**. Photos still come from local selection and are not saved automatically.
- Narrow-screen layouts with the preview, adjustments and metadata stacked vertically.
- An update notice that waits for the user to save/export and confirm a reload. Closing all controlled app windows also allows a waiting worker to activate.

## Nikon D5100 and RAW requirement

The original specialist goal is a **Nikon D5100** workflow inspired by ViewNX/NX Studio: inspect capture parameters and eventually perform genuine RAW development with non-destructive edit saving. That goal remains incomplete.

The current app parses TIFF containers and extracts an embedded JPEG. It does not demosaic sensor data; RAW-input output dimensions and detail are limited to the selected preview. EXIF and selected MakerNote inspection are partial and read-only. Generic tone presets do not reproduce Nikon's native RAW rendering.

Keep capture facts (camera, ISO, shutter, aperture, recorded white balance, etc.) separate from user development adjustments. `.rpd.json` recipes are not Nikon `NKSC_PARAM`/`.NKSC_PARAM` files and do not round-trip into Nikon software. Do not advertise the release as a replacement for ViewNX/NX Studio.

## State, saving and compatibility

Editing state is page memory. Closing or reloading loses the selected image and unsaved settings. Users must export their photo and save a recipe before closing or updating. Clearing or evicting browser storage may require an online visit to restore offline app files.

Recipes use `open-foto-touch-recipe`, version 1. Continue accepting `photo-desk-editor-recipe` and `nikon-photo-desk-recipe`, version 1, and retain the `.rpd.json` extension unless a migration is planned. A recipe records source filename/type and settings, not the image or a cryptographic source identity. Loading a recipe neither reopens nor verifies its source. The continuation flow is **open the source photo, then load the recipe**.

## Source map

| Area | Files |
| --- | --- |
| Page, metadata, desktop styles | `index.html` |
| Responsive and install/update presentation | `pwa.css` |
| Parsing, EXIF helpers and pixel transforms | `core.js` |
| Editing session, canvas, files, export and recipes | `app.js` |
| Install prompt, offline status and update consent | `pwa.js` |
| App identity and icons | `manifest.webmanifest`, root PNG icons, `assets/open-foto-touch.svg` |
| Offline worker and static build | `sw-template.js`, `build-site.cjs` |
| Publishing | `.github/workflows/pages.yml` |
| Tests | `tests/core.test.cjs`, `tests/package.test.cjs`, `tests/pwa.test.cjs` |
| RAW decoder worker | `raw-worker.mjs` and pinned `vendor/flashraw` runtime |
| Separate Windows shortcut installer | `install.ps1`, `install.cmd`, uninstall scripts and `start.cmd` |

## Development and publication

Use `C:\Repos\open-foto-touch`. Inspect `git status` first and preserve unrelated changes.

```powershell
cd C:\Repos\open-foto-touch
npm test
npm run check
npm run build
python -m http.server 8000 --directory _site
```

Open `http://localhost:8000/` to preview the built offline app; stop the server when finished. CI needs no root npm runtime installation; the pinned FlashRaw browser/WASM assets are vendored with their licenses. Node.js 18+ is declared; CI uses Node.js 22. Python is optional preview tooling; regenerating synthetic fixtures separately requires Pillow.

Review and commit intended changes locally, then push. A push to `main` runs tests, syntax checks, build and Pages deployment. Confirm workflow success and the intended live app/offline readiness before reporting publication. Keep `_site/` untracked and do not edit generated worker build data manually.

During the 0.3.1 release, the session could not run Windows Git Credential Manager. The user successfully pushed from normal PowerShell. If that restriction recurs, prepare the local commit and state the credential blocker plainly; avoid a lengthy per-file upload workaround.

Rollback uses a reviewed revert and another push. The offline release is derived from asset and worker-template contents. Automated cache checks exist; a full deployed rollback drill for this app has not been performed.

## Verified release baseline

For published commit `5e9e664`:

- All **19 Node tests**, syntax checks and the static build passed, including in GitHub Actions.
- Browser QA loaded the built app, stopped the preview server, reloaded offline, opened a local JPEG, adjusted exposure and exported a JPEG with the server unavailable.
- A 390px browser layout had no horizontal overflow.
- The live HTTPS app displayed version 0.3.1, **Install app** and **Ready offline** after successful deployment.

Physical iOS/Android installation, installed standalone windows, large-image memory limits, full accessibility and the Windows installer lifecycle remain unverified. The NEF fixture is synthetic, not a genuine D5100 file. Do not extend these results into broader compatibility or production-readiness claims.

## Windows package boundary

The hosted PWA is the recommended 0.3.13 installation. `release/Open_Foto_Touch_0.3.0_Windows_Installer.zip` is still the older package. Installer source copies the worker/runtime, but its current `file://` launch may block module workers; use the hosted PWA for sensor RAW rendering until that desktop launch route is verified. No replacement ZIP or signed `.exe`/`.msi` has been produced.

## Rollback plan

This feature adds only in-memory edit history and UI controls; it changes no photo or recipe file format and requires no data migration. To reverse a published release, use `git revert <feature-commit>` in the local repository and push the revert. GitHub Pages will publish the prior app code; installed apps receive it through the normal update prompt. Users' source photos and exported files are unaffected.

The PowerShell setup uses `%LOCALAPPDATA%\Programs\Open Foto Touch`, browser shortcuts and the per-user `OpenFotoTouch` uninstall key. It stages replacement files and attempts rollback on promotion failure. Legacy cleanup recognizes Photo Desk Editor and Nikon Photo Desk and preserves unexpected files in legacy folders. Preserve these boundaries. Installation, repair, migration and uninstall still require Windows 10/11 lifecycle testing.

## Current RAW release verification and rollback

Version 0.3.13 adds FlashRaw 0.5.3, single-threaded in `raw-worker.mjs`, using recorded WB, standard generic tone, strict complete sensor output, and an 8-bit RGBA frame. The worker can be terminated by selecting a new file and has a 90-second deadline. TIFF metadata/preview parsing is best-effort. On sensor-decode failure a recognized embedded preview may be used and is labeled **RAW PREVIEW**. The worker and selected WASM/JS assets are included in the hash-verified offline service-worker inventory with both third-party licenses. FlashRaw is the only RAW runtime in production; LibRaw remains lab-only.

Acceptance still required on the deployed laptop and phone: D5100 NEF, representative ARW/CR2/CR3/DNG, full-size 100% detail, existing controls/crop/rotation/export, preview fallback, replacement-file cancellation, repeated loads, offline install/update and memory behavior. The existing camera-JPEG measurements do not mean Nikon-matched settings are implemented. Do not claim support for every extension/model from the picker list. App-specific tests/build and deployment are tracked in the release commit/Actions run after publishing.

Rollback: revert only the FlashRaw integration commit and push the revert; Pages and the hash-verified service worker publish a complete prior asset set. No image, recipe or preset migration is added. The preintegration 0.3.12 baseline is tagged `raw-lab-baseline-0.3.12` at `63e34f234ff1cdd1cae085ecda08f9b36f70ca78`. Nikon coefficient-generator research is preserved and paused; resume the exact next task in [RAW_INDEPENDENT_NIKON.md](RAW_INDEPENDENT_NIKON.md).

## High-precision RAW refactor checkpoint

The user wants shadow recovery to use as much RAW latitude as the source/decoder allows. Version 0.3.14 now has an initial linear half-float path and an 8-bit compatibility choice. The decoder's returned frame is kept in a render worker through exposure and tonal adjustment, then rendered into the ordinary 8-bit canvas. Sharpening remains post-conversion. Measure laptop and phone performance and peak memory before deployment. Details and remaining work are in [HIGH_PRECISION_RAW_PIPELINE.md](HIGH_PRECISION_RAW_PIPELINE.md).

The implementation is local and not deployed. Preserve 0.3.13 as the deployed baseline, keep the existing 8-bit route as fallback, avoid committing private image samples, and do not remove the fallback until export parity, mobile memory, laptop/phone, and offline acceptance pass.

## Next work, in priority order

1. Verify and finish the local 0.3.14 high-precision RAW implementation in [HIGH_PRECISION_RAW_PIPELINE.md](HIGH_PRECISION_RAW_PIPELINE.md), preserving the 0.3.13 fallback and private-photo boundaries.
2. Complete physical laptop/phone and offline acceptance for both quality modes before deployment; keep all source photos untouched and private.
3. Revisit Nikon processing discovery from [the paused handoff](RAW_INDEPENDENT_NIKON.md) after the user accepts the generic RAW baseline. Existing D5100 RAW/JPEG and Nikon TIFF comparisons are complete; do not repeat their preparation.
4. Strengthen recipe round trips, source identity and source-mismatch handling while retaining legacy format support.
5. Validate installation, reopening, local-file editing, exports and updates on real Android/iOS devices and desktop standalone windows. Profile large images.
6. Verify multi-window update consent, interrupted deployments, storage eviction and a deployed rollback.
7. Decide the software license with the user. Verify the separate Windows installer if that distribution route is retained.

Responsive/PWA delivery is implemented; physical-device validation remains. Full-resolution RAW development is the principal product gap.

## Crop release verification and rollback

0.3.12: 24 automated tests passed, including crop dimensions, invalid bounds and straighten coverage, and the offline build completed with 11 files. Local browser review was blocked by a localhost connection timeout; physical laptop/phone dialog layout, touch dragging and JPEG export still need acceptance checks. Roll back this crop release with `git revert <crop-feature-commit>` followed by a normal push. No source-photo migration is involved. Recipes saved with crop retain the new field; the previous version ignores it, so keep exported cropped images when reverting.

## Export options release and rollback (0.3.12)

Added transient Export JPEG dialog for filename, quality and dimensions. 29 automated tests, syntax checks and offline build passed (12 offline assets). Physical laptop/phone save behavior, dialog layout, and exported image appearance still need acceptance testing. Prior base commit: 1f5ccac. Roll back with git revert of the export-options feature commit, then push normally. No saved-photo or recipe migration is required.

## Image analysis release (0.3.12)

31 tests, syntax checks and offline build passed with 13 cached app files. Tests verify brightness/clipping counts, transparent-padding exclusion, independent overlay controls and preservation of normal pixels/alpha. Physical laptop and phone layout/performance and exported-image inspection remain acceptance checks. Rollback: git revert the image-analysis feature commit and push normally. No source-photo or recipe migration is required.

## Custom presets release and rollback (0.3.12)

34 automated tests, syntax checks and the offline build passed with 14 cached app assets. Tests cover persistence across store reload, allowed settings/clamping, rename and duplicate-name rejection, delete, and safe handling of malformed/full storage. Laptop/phone UI flow, Undo behavior and reload persistence remain physical acceptance checks. Rollback: git revert the custom-presets feature commit and push. The previous app ignores the new localStorage key; retain it so saved presets reappear if this release is restored. Source photos and recipes require no migration.

## White balance release and rollback (0.3.12)

36 automated tests, syntax checks and offline build pass with 15 cached app assets. Tests verify neutral correction using the actual pixel-adjustment function, invalid sample rejection, and inverse mapping with crop/straighten/rotation/zoom/pan. Physical laptop/phone tap behavior, neutral-area selection and final export appearance remain acceptance checks. Rollback: git revert the white-balance-picker feature commit and push. No data migration is required; saved corrections are ordinary temperature/tint values supported by prior app versions.

## Double-tap inspection release and rollback (0.3.12)

39 automated tests, syntax checks and the offline build pass with 16 cached app assets. Tests cover touch/mouse tap pairs, distance/movement/time thresholds, pinch cancellation and reset/capture behavior. Physical laptop/phone tap timing, anchoring and pinch coexistence remain acceptance checks. Rollback: git revert the detail-zoom feature commit and push. No saved data or file formats change.

## Keyboard release and rollback (0.3.12)

41 automated tests, syntax checks and offline build pass with 17 cached app assets. New tests cover Windows/Mac Undo/Redo modifiers and rejection of browser/OS modifier commands and IME composition. Physical laptop shortcut operation, input-field/dialog isolation and full-screen behavior still need acceptance checks. Rollback: git revert the keyboard-shortcuts feature commit and push; saved photos, recipes and presets require no migration.
