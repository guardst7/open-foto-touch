# RAW development discovery and preservation plan

Date: 2026-12-01. Status: discovery and isolated feasibility experiment; no app integration.

Update 2026-12-02: the [browser comparison milestone is complete on 12 selected originals](RAW_COMPARISON.md). Both engines returned identical sensor values; FlashRaw is the leading prototype candidate. The generic harness now lives under `tools/raw-lab`, outside the production asset inventory, while private media manifests/reports remain outside Git. Phone, reference-color and production integration gates remain pending.

## Preserved baseline

Repository baseline: `63e34f234ff1cdd1cae085ecda08f9b36f70ca78` (0.3.12). The checkout was clean and matched origin/main before research. No production JavaScript, manifest, package dependencies, service worker or build inventory was changed by this discovery. The existing editor remains the fallback and regression baseline.

Research dependencies and a parameterized probe script are outside this repository, in the chat workspace's `raw-discovery` directory. No photographs, previews, camera serial numbers, private folder names or sidecar contents are included in this report or committed to Git. Originals were opened read-only; no photo was uploaded, moved, renamed or overwritten. SHA-256 checks before and after each decode confirmed the tested originals' bytes were unchanged.

## Local evidence

A recursive directory inventory of the user-supplied media root, skipping symbolic links, found 1,154 directories, 5,471 NEFs, 155 NKSC files, two NKA files and 983 ARWs. This was a file inventory, not a decode of every image. Five NEFs sampled across the sorted collection identified as D5100, with a 4992 × 3280 CFA image, 14 bits per sample, compression tag 34713 and RGGB CFA. These observations do not establish all files have the same camera/mode.

The application's current `core.js` reads TIFF/EXIF/MakerNote information and extracts a JPEG. `app.js` decodes that JPEG and runs adjustments through an 8-bit canvas. A sensor decoder cannot be substituted for the metadata parser alone: RAW exposure and white balance must operate before the display is reduced to 8-bit pixels. Capture metadata such as aperture, shutter speed and ISO are reference values; changing those labels cannot change the original exposure or sensor measurements.

One local NKSC sample is an XMP-style packet with RDF and Nikon adjustment fields, including a NineEdits field. Only its structure was inspected; the edit payload was not interpreted. Do not infer that it can be safely rewritten or that all Nikon sidecars share a fully understood schema.

## Decoder candidates

| Candidate | Evidence and fit | Remaining checks |
| --- | --- | --- |
| LibRaw via audited WASM bindings | Upstream lists D5100 support. Mature decoder reference with documented development parameters. | Pin library/toolchain and wrapper versions; audit licenses and bundled dependencies, worker lifecycle, repeat processing, output types, browser loading and memory. |
| FlashRaw 0.5.3 | An isolated Node/WASM experiment decoded two actual user D5100 files. Strong proof-of-concept candidate alongside LibRaw. | Browser/device testing, visual comparisons, color accuracy, resource limits, release/build provenance and independent decoder comparison. |
| New hand-written JavaScript NEF decoder | No validated implementation in this app. | Would require camera-specific compression, metadata, calibration and color processing. Do not choose this route for the first milestone. |

[LibRaw's camera list](https://www.libraw.org/supported-cameras) includes D5100. Its [data-structure documentation](https://www.libraw.org/docs/API-datastruct-eng.html) exposes camera white balance, output color/depth and pre-demosaic exposure settings. Its [copyright file](https://github.com/LibRaw/LibRaw/blob/master/COPYRIGHT) offers LGPL 2.1 or CDDL 1.0; evaluate the actual pinned distribution and dependencies before redistribution.

The [LibRaw-WASM repository](https://github.com/ybouane/LibRaw-Wasm) now recommends its maintainer's FlashRaw successor. That recommendation is not independent validation. [FlashRaw's npm documentation](https://github.com/ybouane/flashraw/blob/main/npm/README.md) describes worker execution, raw/linear/display output, exposure and white-balance controls, single-thread fallback and explicit sensor/preview source reporting. Its [package manifest](https://github.com/ybouane/flashraw/blob/main/npm/package.json) declares MIT OR Apache-2.0. Its [Nikon format notes](https://github.com/ybouane/flashraw/blob/main/docs/formats/nikon.md) describe compression and MakerNote sources. Repository documentation evolves; pin and inspect release artifacts, and do not rely on general format claims as proof of a particular camera mode.

## Isolated experiment

Installed only `flashraw@0.5.3` with npm lifecycle scripts disabled in the separate research directory. The production package.json and lockfiles were untouched. The probe selected the single-thread WASM build, CPU processing, strict corruption handling and `previewFallback:false`. It read source bytes into memory, decoded, then rehashed the original. An initial stdin-module invocation failed because worker threads inherited Node's input-type flag; the successful runs used a normal .mjs file and explicit single-thread initialization.

| Result | Portrait sample | Landscape sample |
| --- | --- | --- |
| Sensor output | 4992 × 3280 Uint16Array | 4992 × 3280 Uint16Array |
| Sensor value range observed | 0–16383 | 0–13976 |
| Sensor bytes | 32,747,520 | 32,747,520 |
| Source / incomplete | sensor / false | sensor / false |
| As-shot WB | 1.9921875, 1, 1.4375, 1 | 2.1523438, 1, 1.2734375, 1 |
| Half-size oriented rendering | 1632 × 2464 | 2464 × 1632 |
| Mean RGB, exposure 0 / +1 EV | 68.94 / 104.02 | 128.42 / 161.77 |
| Original hash unchanged | yes | yes |

For each sample, replacing as-shot WB with unit multipliers changed the output hash and channel averages. These are genuine development-control experiments; they are not a demonstration of accurate neutral color or highlight reconstruction.

Sensor unpacking took about 221–225 ms and half-size RGB development about 573–629 ms. A full-size, auto-demosaiced portrait rendering produced 3264 × 4928 sensor-derived RGBA in about 3,229 ms. Node RSS sampled after that render was 247,885,824 bytes. Times exclude some startup/measurement work and were collected on this computer, including two concurrent processes for the later runs. RSS is process memory at sample points, not peak allocation, incremental decoder memory or a browser/mobile budget. No browser, phone, visual color or export-quality claim follows from these numbers.

## ViewNX comparison plan

The [ViewNX 2 reference manual](https://nps.nikonimaging.com/technical_info/technical_solutions/viewnx2_reference_manual/pdf/ViewNX2_RM_En_A4_01.pdf) documents RAW white-balance adjustment. Nikon's [ViewNX-i exposure documentation](https://nikonimglib.com/nvnxi/onlinehelp/en/nk073000.html) and [white balance documentation](https://nikonimglib.com/nvnxi/onlinehelp/en/nk074000.html) provide a useful controls reference. [NX Studio saving documentation](https://www.nikonimglib.com/nxstdo/onlinehelp/en/save_76.html) distinguishes sidecar storage from recording edits in an original file. These are different products/versions; their saving behavior must not be assumed interchangeable.

The installed ViewNX UI has not yet been examined during this discovery. Next, open disposable NEF copies outside the media tree in the installed version. Record its version, color-management choices and enabled automatic corrections. Export baseline, +/-1 EV, as-shot WB, neutral-point WB, highlight/shadow and sharpening references, preferably 16-bit TIFF where supported. Keep originals and existing NKSC/NKA files read-only. Compare framing, orientation, neutral patches, exposure response, gradients and 100% detail. Exact Nikon Picture Control/D-Lighting matching is a separate question; generic app presets must not be presented as identical Nikon processing. Do not reverse-engineer or patch a Nikon executable as a prerequisite for sensor decoding.

## Proposed integration boundaries

1. **Opt-in laboratory path.** Add a disabled-by-default RAW-development capability behind one adapter. JPEG loading keeps its existing path. Do not switch the default or silently replace a legacy recipe's embedded-preview source.
2. **Worker ownership.** Self-host a pinned decoder and assets. Start with a single-thread worker compatible with hosting that lacks cross-origin isolation; treat threads/GPU as optional capabilities. Decode one active source, cap dimensions/allocations, support cancellation/timeouts and terminate/release memory on replacement. Keep the prior editing session until a new source successfully loads.
3. **Explicit source identity.** Carry sensor/preview origin, bit depth, source geometry, orientation, active area, color space and decoder/version with each result. Reject incomplete data initially. Offer an explicit embedded-preview fallback when sensor development is unavailable. A backend-reported preview must never be labelled full RAW development.
4. **RAW development state.** Preserve sensor/high-precision data or the ability to regenerate it. Apply sensor-domain exposure and WB before tone mapping; then run the existing finishing stage. Prevent double application of WB, exposure and orientation. Keep absolute RAW WB/multipliers separate from legacy JPEG temperature/tint offsets. Exposure/warnings must say which stage they describe.
5. **Consistent views and exports.** Use a smaller development for responsive sliders, but obtain full-resolution pixels or tiles for 100% inspection and export. A half-size image cannot fulfill the app's pixel-peeking promise. Use matching parameters in both paths, with explicit color conversion to display/export sRGB. Discard stale worker results with generation IDs; export waits for the selected edit generation.
6. **Compatibility.** Preserve the old recipe reader and preset keys. Version RAW recipes with source basis, engine and development parameters; guard against mismatched sources/engines. Existing generic presets need a deliberate mapping into RAW finishing controls. Test undo/redo across asynchronous development; never put pixel buffers in history. Retain crop/rotation, picker coordinate mapping, overlays, presets, shortcuts and export settings.
7. **Packaging.** Hash/cache worker and WASM assets as a compatible release, with MIME/path verification and clean offline failure behavior. Avoid runtime CDN dependency. Re-test initial installation, waiting updates, offline reopening and rollback on the project's actual GitHub Pages subpath.

## Rollback and release gates

- Before executable work, create a local annotated baseline tag pointing to the verified editor commit, and record the successful Pages run for that exact commit. Do not assume a push equals a deployment. The current discovery itself adds documentation only.
- Keep each decoder/adapter/state/UI integration in a small independently reversible commit. RAW development stays off by default until explicit laptop and phone acceptance. Disabling the capability restores the existing load/render path without deleting recipes or presets.
- Revert integration commits in reverse order and push the revert to republish the prior release. Installed apps receive it through the normal update process. Preserve new-format recipes as files; old versions must reject unsupported development state clearly instead of applying it incorrectly.
- Do not store or overwrite NEF sensor data, MakerNotes, NKSC or NKA files. Keep development instructions in separate app recipes and render new export files. Integrity hashes for the experiment are local evidence, not permission to commit originals.
- Gates: independent decoder agreement on representative D5100 files; portrait/landscape/default crop correctness; exposure/WB/highlight evaluation against reference exports; 100% detail and full export consistency; cancellation/repeated-load/no-leak behavior; constrained-phone responsiveness; unsupported/corrupt-file fallback; entire existing feature regression checklist; offline install/update; rollback rehearsal.

## Next concrete milestone

Build an isolated browser decoder comparison page outside the production asset inventory. Decode the selected originals read-only using pinned candidates, measure memory and timing on the actual laptop and phone, and compare ViewNX exports from copies. Decide the backend after these results. Only then implement the opt-in adapter. This discovery establishes feasibility on two originals; it does not finish RAW support or validate the full library.
