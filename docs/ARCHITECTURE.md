# Architecture — Open Foto Touch

Updated: 2026-12-02 · Describes implemented version **0.3.14**

## System boundary

Open Foto Touch is a static HTML/CSS/JavaScript app served by GitHub Pages. The browser reads local files selected by the user, parses/processes them and downloads new output files. There is no application backend, database, account system or photo-upload endpoint.

Node.js is development/build tooling, not a production server. GitHub Actions validates and builds the release. A service worker caches the app shell; it does not persist photos or editing state.

```mermaid
flowchart LR
    Files[Local photo / recipe] --> UI[app.js: editing session]
    UI --> Core[core.js: parsing and pixel transforms]
    UI --> Canvas[Browser image decode and canvas]
    Core --> Canvas
    Canvas --> Outputs[JPEG download]
    UI --> Recipe[Recipe download]
    Page[index.html + pwa.css] --> UI
    PWA[pwa.js: install and updates] --> Worker[Generated service-worker.js]
    Pages[GitHub Pages: static app files] --> Page
    Pages --> Worker
    Worker <--> Cache[Cache Storage: app files only]
```

## Component responsibilities

The production RAW baseline keeps `sensor decoder → generic rendering → user edits → export` as distinct stages. FlashRaw 0.5.3 runs in a terminable single-threaded module worker with strict corruption handling and embedded-preview fallback disabled. It requests recorded white balance, automatic demosaicing, no noise reduction and a generic standard tone. The app accepts only complete sensor output from that path. If decoding fails, the existing TIFF parser may supply an embedded JPEG fallback; the UI labels this **RAW PREVIEW**. The worker returns an 8-bit RGBA frame to the existing editing pipeline. Vendor camera rendering (Picture Control, sharpening, noise reduction, Active D-Lighting) is not implemented. The decoder files and adapter boundary are isolated under `vendor/flashraw` and `raw-worker.mjs` so a later backend can replace them. See [measured camera-fidelity gaps](RAW_CAMERA_REFERENCE.md).

Independent processing research now includes portable custom-curve and profile-classification modules in `tools/raw-lab/research`, with synthetic fixtures and isolated reference probes. The intended architecture uses these as independent stages or improvements to interchangeable libraries; it does not require Nikon DLLs at application runtime. They are not imported by production. Built-in Vivid/color/ADL processing remains unresolved; see [current evidence and resume instructions](RAW_INDEPENDENT_NIKON.md).

| Component | Responsibility |
| --- | --- |
| `index.html` | DOM, metadata, original desktop styles, controls, file inputs and install-help dialog. Loads core, controller, then installation controller. |
| `pwa.css` | Responsive overrides and install/update presentation. |
| `core.js` | Browser/CommonJS `OpenFotoTouchCore`: TIFF/EXIF and selected Nikon MakerNote parsing, preview extraction, JPEG EXIF helpers and pixel transforms. |
| `app.js` | DOM events, editing state, file handling, RAW worker lifecycle, viewport preview/export, metadata display cleanup, sharpening, rotation, fullscreen and recipes. |
| `raw-worker.mjs` | Terminable RAW decoding worker; returns either compatibility RGBA8 or linear RGB half-float and rejects incomplete/preview output. |
| `raw-render-worker.mjs` | Retains the transferred half-float RAW frame and applies per-edit render requests off the main thread. |
| `raw-processing.js` | Converts FlashRaw linear half-float to display RGBA8 after floating-point exposure/tone adjustments. |
| `vendor/flashraw/` | Pinned FlashRaw 0.5.3 browser runtime, SIMD/scalar WASM and redistribution licenses. No LibRaw package is in the production build. |
| `pwa.js` | Install events/guidance, worker registration, offline status and consent-based reload. |
| Manifest and icons | App identity, relative scope/start URL, standalone display, theme and installation images. |
| `sw-template.js` | Worker source: verifies/caches a complete release, serves known assets and controls activation. |
| `build-site.cjs` | Builds the app, RAW worker and pinned runtime files into a hash-verified offline inventory in `_site/`. |
| `.github/workflows/pages.yml` | Tests, checks, builds and deploys `_site/` on main pushes/manual dispatch. |
| Windows scripts | Separate per-user shortcut installer, update and uninstall route. |

## Loading and session state

`app.js` keeps the selected File, filename/type, parsed metadata, retained EXIF, decoded image, settings and render/comparison flags in a closure. This is page memory, not localStorage, IndexedDB or server state.

`loadFile()` increments a generation counter so an older asynchronous load cannot replace a newer selection. It reads `File.arrayBuffer()` and selects a path by extension/type:

1. JPEG: read available EXIF with `parseJpegMetadata()` and decode with browser image APIs.
2. Supported RAW extensions: attempt TIFF metadata/preview extraction where the current parser recognizes the container. The parser's embedded preview is retained only as a fallback.
3. Send the original `File` to a module worker. FlashRaw 0.5.3 is initialized single-threaded, uses SIMD WASM where supported (scalar otherwise), and decodes with strict corruption handling. High precision requests `linear-rgb-f16`; Compatibility requests the prior `rgba8` standard-tone output. The worker rejects preview-source/incomplete frames and caps high-precision input at 20 megapixels.
4. In high-precision mode, `raw-render-worker.mjs` retains the transferred half-float frame. `raw-processing.js` applies exposure and tonal controls in floating point and sends display RGBA8 results to the page; the main thread remains available for interaction. Compatibility continues through the original canvas adjustment path. Sharpening remains a post-conversion canvas operation. The user can switch modes from the preview toolbar; switching reopens the same file and preserves settings, crop, rotation, zoom and undo/redo. If high-precision decode fails, the app retries compatibility before using a labeled embedded-preview fallback. Decoding has a 90-second deadline.
5. If RAW development fails but the TIFF parser found a valid preview, open that preview and explicitly label it **RAW PREVIEW**. Otherwise show the decoder error. Do not silently call a preview sensor output.

The `isRaw` state distinguishes RAW inputs; format extensions come from FlashRaw's broader parser support and do not promise compatibility with every model/encoding. High precision retains linear half-float RGB through exposure/tone adjustments, then converts to 8-bit RGBA for canvases and JPEG. It is not sensor-mosaic editing and does not reproduce manufacturer processing. The explicit Compatibility mode is the original 8-bit route. Keep the embedded-JPEG fallback distinct. See [HIGH_PRECISION_RAW_PIPELINE.md](HIGH_PRECISION_RAW_PIPELINE.md) for remaining precision, memory and performance limitations.

The UI uses generic RAW wording. It does not describe the current internal embedded-JPEG path. Photo details pass through `removeManufacturerNames()` before rendering: common manufacturer names are removed from labels and values, while useful model identifiers and technical camera fields are retained. MakerNote field names are normalized the same way, so entries such as ISO remain readable and MakerNote version is preserved. The parser and export metadata are not modified.

## Rendering and export

`requestAnimationFrame()` coalesces preview rendering. Each render starts from the decoded source with current settings or defaults for original comparison; adjustments are not repeatedly baked into source pixels.

The preview canvas matches the visible stage and is bounded to three device pixels per CSS pixel. The drawing context applies fit scale, zoom, pan and quarter-turn rotation to the decoded source directly; the browser rasterizes only the visible viewport. This preserves source detail in the zoomed region without creating a full-resolution intermediate preview on memory-limited phones. The adjustments and unsharp-mask-style sharpening then operate on this viewport-sized pixel buffer. Sharpen blur radius scales with the source-to-device-pixel mapping. The 100% command maps one source pixel to one CSS pixel; above that, browser interpolation enlarges pixels.

Pointer events implement two-finger pinch zoom and one-finger pan on touch, and drag-pan with a mouse. Desktop zoom also supports wheel and keyboard controls. Pan is clamped at image edges. Rotation is maintained in 90° steps.

Desktop sidebar toggles add one of three classes to the workspace for photo-details hidden, adjustments hidden or both hidden. The CSS grid drops the corresponding column, allowing the preview to expand. The controls are hidden at the mobile breakpoint where panels remain stacked.

Full-screen review first resets only the view to Fit and remembers the prior zoom/pan. The app requests the browser Fullscreen API for the app shell; if unavailable or rejected, a fixed-position CSS focus view fills the available viewport. Both modes hide sidebars, global navigation and footer, while keeping a compact overlay toolbar and exit button. The `fullscreenchange` handler restores the prior view after Escape or browser exit. The photo's edits and rotation are unchanged.

Export uses `renderToCanvas()` without a size cap to process the entire decoded source, then applies the selected rotation before JPEG encoding. Zoom and pan do not affect export framing. The JPEG is encoded at quality 0.94, retained EXIF APP1 is reinserted with orientation normalized, and `<stem>_edited.jpg` is downloaded. For sensor-developed RAW inputs, dimensions follow FlashRaw's rendered frame; if the app used its embedded-preview fallback, export dimensions follow that preview. Original files are not overwritten.

High precision keeps a linear half-float RAW frame through exposure and tonal edits, then converts to the 8-bit canvas used for preview/export; sharpening remains post-conversion. This is not a complete scene-linear pipeline through every operation, and the custom High precision display transform differs from Compatibility's FlashRaw `standard` tone. ICC-aware color management, camera-specific Picture Control/Active D-Lighting rendering, lens correction and noise reduction remain unimplemented. Full-dimension export and sharpening allocate several canvas/pixel buffers; large inputs can cause stalls or memory pressure.

## Recipe contract

Saved `.rpd.json` files use this structure (settings abbreviated):

```json
{
  "format": "open-foto-touch-recipe",
  "version": 1,
  "appVersion": "0.3.14",
  "rotation": 90,
  "sourceFile": "example.jpg",
  "sourceType": "JPG",
  "savedAt": "<ISO timestamp>",
  "settings": { "exposure": 0, "pictureControl": "Standard" }
}
```

Saving writes the full settings object and a `rotation` value of 0, 90, 180 or 270. Loading accepts the current format and both legacy version-1 identifiers: `photo-desk-editor-recipe` and `nikon-photo-desk-recipe`. Numeric settings are converted, checked for finite values and clamped; presets use an allowlist. Older recipes without `rotation` remain supported and use 0°.

Recipes contain neither photo bytes nor a cryptographic source identity. Loading applies settings without reopening or verifying the named file. A subsequent photo load resets settings, so the intended continuation flow is **open source, then load recipe**. These are not Nikon-native sidecars.

## Offline build and integrity

The builder copies an explicit inventory: HTML, core/controller/install scripts, PWA CSS, manifest, three PNG icons and SVG favicon. It emits `.nojekyll` and generated `service-worker.js` as well. Tests, installers and repository documentation are excluded from the build inventory.

Each inventory file receives a SHA-256 digest. The release ID is the first 20 hex characters of a hash over the worker-template digest and ordered inventory. Asset/worker changes therefore change the release; documentation-only changes do not. Byte-level line endings can produce different Windows and Linux build hashes: compare against the actual deployed build rather than assuming a local preview hash matches CI.

The `// BUILD_DATA` marker is replaced with `RELEASE` and `INVENTORY` constants. Build into a separate directory, normally `_site/`. Use a fresh output directory for release packaging: the builder writes its inventory but does not remove unrelated pre-existing files.

## Service-worker lifecycle

1. **Install:** fetch every inventory entry with cache reload, a release query parameter and redirects disallowed. Require successful responses and matching SHA-256 bytes for all assets before writing the new cache. A cache-write failure deletes the partial new cache.
2. **Wait:** installation does not call `skipWaiting()`; existing editing windows can finish on the active worker.
3. **Activate:** clean old caches only under `open-foto-touch:<registration scope>:` and claim clients. Other apps and other scopes' caches are preserved.
4. **Fetch:** handle only GETs in the app scope whose normalized URL belongs to the inventory. Root navigation maps to `index.html`; queries/fragments are normalized. Return the cached asset or redownload with digest verification. Local blobs, photos, recipes and other URLs are not handled by this cache policy.
5. **Explicit update:** an `activate-update` message requests `skipWaiting()`. `pwa.js` sends it after Update app confirmation, and its controller-change handler reloads only the window that requested the reload.

An old release remains usable if a candidate fails integrity verification. Waiting updates can remain until clients close or consent. Storage eviction/clearing may remove cached assets and require another online visit. This is application-file caching, not image storage or session backup.

## Installation controller

`pwa.js` enables install/offline logic for HTTP(S), leaving the Windows file-based launcher outside that path. Worker registration requires a secure context and supporting browser; localhost is appropriate for development.

The controller captures `beforeinstallprompt`, hides install UI in standalone mode/after installation, and supplies guidance without a native prompt. It registers `./service-worker.js` with `updateViaCache: 'none'`, waits for readiness and reports Ready offline or Offline · ready using browser connectivity signals. It checks for updates when the app becomes visible while online. Registration/storage failure leaves online editing available.

## Deployment and rollback

Production is https://guardst7.github.io/open-foto-touch/. Pages is configured to **GitHub Actions**. On `main` pushes/manual dispatch, Node.js 22 runs:

```text
checkout -> npm test -> npm run check -> npm run build
         -> configure Pages -> upload _site -> deploy Pages
```

Workflow permissions are `contents: read`, `pages: write` and `id-token: write`. The `github-pages` concurrency group cancels older in-progress runs. No application secrets or root npm runtime install are needed; FlashRaw 0.5.3 browser/WASM files are version-pinned in the repository with licenses.

Develop and commit in `C:\Repos\open-foto-touch`, push through normal Git, then verify workflow success and the live release. Keep generated output untracked. A reviewed revert and push rebuilds the selected source as another deployment. There is no in-app rollback button, and a full production rollback drill has not yet been performed.

## Tests and technical risks

The 0.3.1 baseline had 19 passing Node tests. Later releases add preview zoom/rotation, display-copy cleanup, collapsible sidebars and full-screen review; run the current suite before release. Syntax checks cover the core, controller, install controller, worker template and builder. Simulated worker/cache tests do not replace browser installation or multi-window update validation.

The 0.3.1 baseline demonstrated offline reload/local JPEG editing/export with the preview server stopped and no horizontal overflow at 390px. New zoom, touch gestures and rotated JPEG export need browser verification and phone testing. Physical mobile installation, standalone windows, constrained-device performance, full accessibility and the Windows installer lifecycle remain to be verified.

Relevant extension risks include genuine RAW sample coverage, recipe source identity/round trips, failed-load/session cleanup, main-thread processing cost, metadata correctness, storage eviction and multi-window updates. See [DEVELOPER_HANDOFF.md](DEVELOPER_HANDOFF.md) for priorities and [DESIGN.md](DESIGN.md) for product constraints.

## Crop geometry (0.3.12)

crop.js owns normalized crop bounds in quarter-rotated image coordinates and a straighten angle. A shared draw transform serves the viewport and exported JPEG. The straighten cover factor is calculated from the inverse-rotated output corners, preserving the base rectangle without transparent edges. Output dimensions are the crop fraction of the rotated decoded dimensions. The viewport remains bounded by the screen. Export makes one cropped output canvas after adjustment processing. History snapshots and recipe files include crop; older recipes without crop use the full image. The existing recipe format version remains compatible, although older app versions ignore the added crop field. crop.js is included in offline inventory and Windows installer payload.

## Export options (0.3.12)

export-options.js owns output size calculation, filename cleanup, and the transient export dialog. app.js renders adjustments and crop at decoded resolution, downsizes once if requested, encodes at the chosen quality, preserves existing EXIF handling and downloads the blob. Settings are per-export and are not saved in recipes. This implementation retains the existing full-resolution rendering allocation before downsizing. The new module is included in the offline inventory and installer payload.

## Image analysis (0.3.12)

image-analysis.js provides a 256-bin brightness histogram, clipping counts and preview mask coloring. Transparent viewport padding is excluded. Histogram inputs are an adjusted, cropped rendering bounded to a 512-pixel long edge; the cache depends on source identity, settings, rotation and crop. Zoom/pan do not invalidate it. Analysis renders only when its section is open. Preview masks are applied after ordinary viewport rendering and analysis, so histogram values never include overlay colors. Export uses the independent canvas render path. The module is included in the installer and offline build inventory.

## Preset persistence (0.3.12)

presets.js stores a versioned envelope under localStorage key open-foto-touch:custom-presets:v1. CRUD operations reread storage before writing, validate the envelope, enforce unique names, whitelist settings and clamp numeric values. Malformed or inaccessible storage produces a visible error instead of replacing data. The storage event refreshes other open windows. app.js applies a preset through the edit-history transaction path. Presets have no image bytes, crop or rotation. The module is included in the offline inventory and installer payload. Storage remains origin-local and subject to browser clearing/private-mode restrictions.

## White balance sampling (0.3.12)

white-balance.js maps preview coordinates through inverse viewport, crop, cover scale and rotation transforms to decoded source pixels. app.js samples up to a 5x5 source neighborhood without allocating a full-size canvas. Correction solves the existing additive temperature/tint model at current exposure: T = gain*(B-R)/(2*0.58), tint = gain*(G-(R+B)/2)/0.40, clamped to the controls' -100..100 bounds. This is a rendered-JPEG color correction, not a Kelvin or RAW calibration. Sampled channel values near clipping or deep shadows are rejected. Application uses the existing history transaction; recipes, presets and export consume the resulting ordinary settings. The new module is included in offline inventory and installer payload.

## Detail tap recognition (0.3.12)

preview-gestures.js tracks pointer taps for mouse, touch and pen. Each tap lasts at most 300 ms with at most 10 CSS pixels of movement; a second release within 350 ms and 24 CSS pixels triggers the toggle. Multi-pointer gestures invalidate candidates; pointer cancellation and long presses do not toggle. Pointer capture release after a completed tap does not remove the prior successful tap. app.js routes completed pairs into existing anchored zoom logic and bypasses recognition during white balance picking. The tracker resets for new photos and white balance mode changes. Included in offline inventory and installer payload.

## Shortcut dispatch (0.3.12)

shortcuts.js maps modifier/key combinations to actions without accessing the DOM. app.js checks focus, dialog and picker context before dispatching ordinary actions through the corresponding existing button. Comparison uses keydown/keyup with blur and visibility cleanup. Browser modifier commands are ignored by both global and preview-specific zoom handling. The reference dialog is attached to appRoot so it belongs to the native fullscreen subtree. The new module is included in offline inventory and installer payload.
