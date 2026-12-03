# Developer handoff — Open Foto Touch

Updated: 2026-12-02 · Current application version: **0.3.14**

## Current state

**Active RAW direction:** establish a camera-as-shot baseline on top of generic sensor decoding. Version 0.3.14 integrates FlashRaw 0.5.3 with selectable High precision (linear half-float) and Compatibility (8-bit) paths and is published. Their initial tone rendering currently differs: Compatibility uses FlashRaw `standard` tone, while High precision uses the app's linear-frame renderer. The user's comparison shows Compatibility brighter; do not treat this as a bit-depth comparison. See [high-precision pipeline](HIGH_PRECISION_RAW_PIPELINE.md), [camera-reference results](RAW_CAMERA_REFERENCE.md) and [ViewNX rendering findings](RAW_NIKON_RENDERING.md). Existing LibRaw/FlashRaw, six-pair camera-JPEG and six-pair ViewNX comparisons are complete; reuse them rather than repeating preparation. Keep full photo-derived evidence private and preserve `C:\Media` originals.

Nikon rendering research: [six ViewNX TIFF reference comparisons and SDK feasibility](RAW_NIKON_RENDERING.md). For the tested D5100 captures, recorded-settings ViewNX exports reduced average camera-JPEG RGB mismatch to 3.82 versus FlashRaw standard's 7.38, without exact equality. This is evidence that reading settings and using Nikon's rendering matter together; metadata alone does not reproduce the processing. No SDK terms were accepted and no Nikon SDK is an app dependency.

Camera fidelity research: [the paired-reference results](RAW_CAMERA_REFERENCE.md) use six original RAW+JPEG captures from the user-designated collection. FlashRaw standard has lower average mismatch, but Vivid, sharpening, NR and Active D-Lighting compatibility remain unimplemented/unverified. Do not equate preferred brightness or successful decoding with camera-as-shot fidelity. The lab provides aligned full-resolution reference panes and worker cancellation.

RAW decoder comparison: [12-file LibRaw/FlashRaw comparison](RAW_COMPARISON.md) and [isolated harness instructions](../tools/raw-lab/README.md). FlashRaw led this limited evaluation and is now the initial app backend. Keep the private sample/report files outside Git.

**Open Foto Touch — Fast Photo Editor** is a free, minimalist, local-first browser photo editor. Version 0.3.14 is deployed with a selectable high-precision linear half-float RAW path and an 8-bit compatibility path. Neither currently reproduces the full camera-as-shot rendering. The user's latest screenshots show Compatibility is brighter than High precision because the modes use different tone rendering. Keep the 8-bit path as rollback and performance fallback while the camera-render baseline is investigated. Details are in [HIGH_PRECISION_RAW_PIPELINE.md](HIGH_PRECISION_RAW_PIPELINE.md).

| Item | Current state |
| --- | --- |
| Working repository | `C:\Repos\open-foto-touch` |
| Remote | https://github.com/guardst7/open-foto-touch |
| Production | https://guardst7.github.io/open-foto-touch/ |
| Current production app | 0.3.14, commit `8621dd0` |
| Current local HEAD | `8621dd0` (`main` matches `origin/main`) |
| High-precision rollback baseline | Parent commit `36e4f0c` (0.3.13 compatibility RAW path) |
| Hosting | GitHub Pages, configured to GitHub Actions |
| Build output | `_site/`, generated and Git-ignored |
| Prebuilt Windows installer ZIP | Still 0.3.0; not rebuilt for 0.3.14 |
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

The specialist goal is a **Nikon D5100** workflow inspired by ViewNX/NX Studio: inspect capture parameters and perform RAW development that starts from the camera's recorded settings, with non-destructive edits. Generic sensor-derived RAW decoding is deployed, but camera-as-shot rendering remains incomplete. The six-pair ViewNX comparison in [RAW_NIKON_RENDERING.md](RAW_NIKON_RENDERING.md) is an existing reference; do not redo its export preparation.

The current app uses FlashRaw to develop sensor data, with linear half-float and 8-bit standard-tone modes. The decoder can expose recorded metadata, but the app does not yet map Nikon Picture Control, tone, Active D-Lighting, sharpening or noise-reduction settings into a ViewNX-like rendering. EXIF and selected MakerNote inspection are partial and read-only. Generic tone presets do not reproduce Nikon's native RAW rendering.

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
| RAW decoder and high-precision render workers | `raw-worker.mjs`, `raw-render-worker.mjs`, `raw-processing.js` and pinned `vendor/flashraw` runtime |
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

The hosted PWA is the recommended 0.3.14 installation. `release/Open_Foto_Touch_0.3.0_Windows_Installer.zip` is still the older package. Installer source copies the worker/runtime, but its current `file://` launch may block module workers; use the hosted PWA for sensor RAW rendering until that desktop launch route is verified. No replacement ZIP or signed `.exe`/`.msi` has been produced.

## Rollback plan

This feature adds only in-memory edit history and UI controls; it changes no photo or recipe file format and requires no data migration. To reverse a published release, use `git revert <feature-commit>` in the local repository and push the revert. GitHub Pages will publish the prior app code; installed apps receive it through the normal update prompt. Users' source photos and exported files are unaffected.

The PowerShell setup uses `%LOCALAPPDATA%\Programs\Open Foto Touch`, browser shortcuts and the per-user `OpenFotoTouch` uninstall key. It stages replacement files and attempts rollback on promotion failure. Legacy cleanup recognizes Photo Desk Editor and Nikon Photo Desk and preserves unexpected files in legacy folders. Preserve these boundaries. Installation, repair, migration and uninstall still require Windows 10/11 lifecycle testing.

## Current RAW release verification and rollback

Version 0.3.13 added FlashRaw 0.5.3 sensor decoding; version 0.3.14 added the selectable linear half-float path. Compatibility uses `tone: 'standard'` and returns RGBA8. High precision requests `linear-rgb-f16`, processes exposure and tonal edits in a worker, then converts to the 8-bit canvas used for display/export; sharpening remains after that conversion. This is not an apples-to-apples quality comparison: standard tone and the app's current high-precision display transform produce different starting brightness. The user's screenshots show Compatibility brighter. The latest deployment is `8621dd0`; the previous 0.3.13 path remains available as the compatibility mode and the rollback baseline. FlashRaw is the only RAW runtime in production; LibRaw remains lab-only.

Continue validating on laptop and phone: D5100 NEF, representative ARW/CR2/CR3/DNG, full-size detail, controls/crop/rotation/export, preview fallback, replacement-file cancellation, repeated loads, offline install/update and memory behavior. Do not claim support for every extension/model from the picker list. Existing camera-JPEG and ViewNX measurements are private lab evidence and do not mean Nikon-matched settings are implemented in production.

Rollback: revert only the FlashRaw integration commit and push the revert; Pages and the hash-verified service worker publish a complete prior asset set. No image, recipe or preset migration is added. The preintegration 0.3.12 baseline is tagged `raw-lab-baseline-0.3.12` at `63e34f234ff1cdd1cae085ecda08f9b36f70ca78`. Nikon coefficient-generator research is preserved and paused; resume the exact next task in [RAW_INDEPENDENT_NIKON.md](RAW_INDEPENDENT_NIKON.md).

## High-precision RAW refactor checkpoint

The user wants shadow recovery to use as much RAW latitude as the source/decoder allows. Version 0.3.14's linear half-float path and 8-bit compatibility choice are deployed. The RAW frame remains high precision through exposure and tonal adjustment, then renders to the ordinary 8-bit canvas; sharpening remains post-conversion. The user reports Compatibility is brighter. First align the initial camera/display rendering with the recorded-settings reference, without discarding the linear working data. Details and remaining work are in [HIGH_PRECISION_RAW_PIPELINE.md](HIGH_PRECISION_RAW_PIPELINE.md).

Keep the existing 8-bit route as fallback. Do not commit private image samples. The 0.3.13 route can be restored by reverting the high-precision feature commit; photo files and recipes need no migration.

## Next work, in priority order

1. Define a camera-as-shot rendering adapter that reads supported capture parameters and applies only settings whose processing is understood. Use the existing six original RAW/JPEG and ViewNX TIFF comparisons as the first fixed references; no per-image fitting. Keep unsupported settings visible as gaps.
2. Align the High precision preview's default tone with the recorded-settings reference while preserving the linear working buffer for edits and highlight headroom. Do not add arbitrary brightness just to force visual parity.
3. Extend reference coverage to Standard/Neutral, ADL off/on, varied white balance and higher ISO before claiming camera fidelity. Keep the generic Compatibility route available.
4. Continue laptop/phone, export, offline and peak-memory acceptance for both RAW modes; keep source photos private and unchanged.
5. Resume deeper ViewNX/Nikon processing research from [the independent handoff](RAW_INDEPENDENT_NIKON.md) only for unresolved rendering stages. The six-pair ViewNX export preparation and comparisons are complete; do not repeat them.
6. Strengthen recipe round trips, source identity and source-mismatch handling; validate installed app updates and the Windows installer separately.
7. Decide the software license with the user.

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
