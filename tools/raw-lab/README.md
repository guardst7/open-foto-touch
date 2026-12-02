# Isolated RAW decoder laboratory

This tooling compares **libraw-wasm 1.6.0** and **flashraw 0.5.3**. It has its own pinned dependencies and is excluded from the production build. Nothing imports it from the editor. See [the measured comparison](../../docs/RAW_COMPARISON.md).

Independent camera-processing work is preserved in [research/](research/README.md), with [findings and a session resume checklist](../../docs/RAW_INDEPENDENT_NIKON.md). Portable curve/profile tests require no Nikon installation. Native reference probes are separate optional research tools; they are not an application dependency.

## Camera JPEG reference comparison

The acceptance target is the camera's recorded as-shot appearance. A preferred or brighter generic rendering is not sufficient. See [the camera JPEG results and settings audit](../../docs/RAW_CAMERA_REFERENCE.md).

```powershell
Set-Location C:\Repos\open-foto-touch\tools\raw-lab
$rawLabPairs = "$env:LOCALAPPDATA\OpenFotoTouchRawLab\camera-pairs-01"
npm run pairs -- C:\Media\CameraOriginals $rawLabPairs 6
npm run verify -- $rawLabPairs
npm run serve -- $rawLabPairs 8776
```

Use your actual camera-original collection in place of the example path. Open `http://127.0.0.1:8776/camera-pairs.html`. **Test selected pairs** develops six pairs under four fixed global alternatives: LibRaw fixed/auto brightness and FlashRaw standard/linear tone. No per-image color/exposure fitting is performed. **Load comparison** renders the selected pair using the global dropdown choices. Synchronized Fit/100%/+/-/wheel zoom and pointer dragging operate on three full-resolution panes; 100% maps source pixels to physical display pixels. Each decoder job runs in a terminable outer worker. Cancel stops an active worker and returns control; partial reports are marked as incomplete. The default view displays LibRaw fixed brightness and FlashRaw standard tone. Changing reference selection requires Load comparison.

The selector recursively matches same-stem NEF/JPEGs, then checks camera, capture time, exposure, aperture, ISO, focal length, Picture Control agreement, firmware-style Software fields, editing markers and sRGB JPEG metadata. Ambiguous, missing, inconsistent or flagged references are excluded. These are conservative eligibility checks on a **user-designated original collection**, not forensic proof that editing never occurred. Re-encoded JPEGs can preserve metadata. The selector currently inspects Nikon type-2 MakerNotes and version-0100 Picture Control data; unsupported versions are reported, never interpreted with that layout.

Samples are evenly spaced through sorted eligible paths, not chosen to optimize a decoder's score. Review the reference thumbnails for coverage; one event cannot establish performance across lighting, camera settings, lenses or ISO values. Default crop coordinates come from RAW decoded-frame metadata and are passed explicitly to LibRaw before rotation. Both renders must have the camera JPEG's oriented dimensions; a mismatch is refused rather than stretched. JPEG decoding uses browser orientation/color conversion; both sensor paths output sRGB. Lens distortion/subpixel differences are not registered away.

Metrics compare 512-long-edge resamples with identical dimensions: RGB absolute/RMS difference, signed encoded-luma difference, reference-defined bright/dark regions, and the fraction of pixels with any RGB channel at least 254. These are mismatch diagnostics, not Delta E, radiometric exposure measurements, sensor clipping, proof of sharpness or a perceptual quality ranking. Full-resolution visual inspection remains essential.

Private reports are separated by batch/single operation and isolation mode, e.g. `camera-pairs-batch-isolated.private.json`. Successful runs also save `camera-pairs-batch-isolated-complete.private.json`; an interrupted rerun cannot overwrite the last completed evidence. Later successful runs replace that completed-mode report, so archive it privately when comparing runs. Run the verify command afterward to independently rehash both RAW and JPEG originals. No reference photographs or reports belong in Git.

## Optional Nikon software reference

See [the Nikon rendering and SDK report](../../docs/RAW_NIKON_RENDERING.md). Export `PAIR1.TIF`, etc. from verified disposable RAW copies using Nikon software with recorded settings, TIFF 16-bit, no compression or resizing, and the embedded ICC profile retained. Keep copies/exports outside the media tree and repository. Never convert over originals.

```powershell
# Use the existing private camera-pairs state and a private export directory.
npm run import-nikon -- $rawLabPairs "$env:LOCALAPPDATA\OpenFotoTouchRawLab\nikon-exports"
npm run verify -- $rawLabPairs
npm run serve -- $rawLabPairs 8778
```

Open `http://127.0.0.1:8778/camera-pairs.html`. When all selected pairs have validated Nikon imports, a fourth synchronized pane appears. The importer losslessly repacks unsigned interleaved RGB16 TIFF into RGB16 PNG with the same ICC bytes, refusing unsupported geometry/compression and conflicting existing output. Browsers color-manage the PNG; the comparison metrics still use 8-bit sRGB canvas data. The source TIFFs remain authoritative. Conversion can consume substantial memory and disk space; this is a laptop laboratory, not the mobile integration.

Nikon-inclusive evidence uses `camera-pairs-nikon-batch-isolated-complete.private.json`, separate from camera-only reports. Independent verification also hashes the TIFFs and PNGs. Importing Nikon exports does not install or integrate the Nikon SDK. Its license was viewed but not accepted; keep SDK evaluation behind the review described in the report.

## Run locally

Use Node 18+ and a current browser. In PowerShell:

```powershell
Set-Location C:\Repos\open-foto-touch\tools\raw-lab
npm ci --ignore-scripts --no-audit --no-fund
npm run check

# Choose a NEW private state folder outside both Git and C:\Media.
$rawLabState = "$env:LOCALAPPDATA\OpenFotoTouchRawLab\comparison-01"
npm run select -- C:\Media $rawLabState --nef 8 --arw 4
npm run verify -- $rawLabState
npm run serve -- $rawLabState 8774
```

Open `http://127.0.0.1:8774/` and click **Run comparison**. Keep the terminal running. Stop the server with Ctrl+C after reviewing. Selection recursively samples evenly spaced paths from each sorted extension group, skips symbolic links, and refuses to overwrite an existing manifest. It is a coverage sample, not random sampling or a scan of every photograph. Metadata selection uses FlashRaw; unreadable metadata remains eligible for a decode failure test. Add other formats through `--dng 4`, `--cr2 4`, etc.; their compatibility is not established by the current results.

To simulate ordinary static hosting without isolation headers on the document **or worker assets**, start another server with `npm run serve -- $rawLabState 8775 --plain` and open `http://127.0.0.1:8775/?smoke=1`. This checks the first selected sample of each format. These are local browser URLs, not publicly hosted or phone-accessible pages. No firewall changes, LAN sharing, tunnel or deployment is part of the harness.

After testing, in a second terminal:

```powershell
Set-Location C:\Repos\open-foto-touch\tools\raw-lab
$rawLabState = "$env:LOCALAPPDATA\OpenFotoTouchRawLab\comparison-01"
npm run verify -- $rawLabState
```

## Checks and evidence

- Compare every decoded sensor sample when geometry matches; report differing sample count, maximum difference and mean absolute error.
- Render camera WB, +1 EV, unit WB and repeat baseline; check exposure response, changed WB pixels and repeat hashes. Fresh decoder objects are closed/disposed after every operation.
- Render full resolution and 16-bit RGB for the first file of each format. Show FlashRaw's `standard` and `linear` tone choices on those samples.
- Reject a zero-filled buffer and a truncated in-memory copy. The original is never truncated.
- Verify original SHA-256 against the selection baseline at server startup, before the browser test and afterward. The final CLI verification independently reads disk.
- Record browser, isolation, dimensions, timing, RGB averages and private preview thumbnails. Timings include object creation/open/decode/close and exclude later statistics, thumbnail creation and hashing. FlashRaw sensor initialization is included in its sensor timing. These are single-run wall times, not controlled throughput benchmarks.

`samples.private.json` contains private file paths and hashes. `results-isolated.private.json` and `results-plain.private.json` contain image thumbnails and source hashes. **Keep all of these outside Git and do not upload them.** Running again replaces that mode's report; copy a report within the private folder before rerunning if it should be retained. The server exposes only selected samples and allowlisted tooling; it does not serve the manifest or results file. It binds to loopback, requires same-origin requests, uses local assets only, and writes only its fixed private report filenames. Originals are read using readFile/read streams, never opened for writing.

## Adapter boundary and limitations

`adapters.mjs` owns every library call. Its registry exposes `sensor(bytes)` and `render(bytes, options)` with normalized frames. Removing either registry entry removes that engine from the runner. Package-specific metadata is reduced to selected technical fields, excluding GPS, capture dates, artists and serial numbers. Tone and crop defaults intentionally remain visible; pixel equality between different display pipelines is not a correctness test.

This is a decoder investigation, not the production architecture. LibRaw owns a browser worker and is disposed per operation; FlashRaw here uses the direct single-thread CPU API. Its synchronous WASM work can block the laboratory page. The Stop control acts between samples, and cannot interrupt a decode. The LibRaw wrapper has an operation timeout; a production implementation needs an outer worker that can be terminated for either engine. Repeated hash stability demonstrates lifecycle independence, not absence of memory leaks. JS heap readings omit some worker/WASM memory and are not peak memory measurements. Phone memory, responsive slider previews, 100% detail, export consistency, color-reference matching, cancellation and malformed-input fuzzing remain integration gates.

## Rollback

The annotated local tag `raw-lab-baseline-0.3.12` points to editor commit `63e34f234ff1cdd1cae085ecda08f9b36f70ca78`. Its build release is `b1384f5bdeef4beede3e`. The harness does not alter production assets, dependencies, service-worker inventory, recipes or photos. Stop its local server to stop the experiment. Revert the separate harness commit to remove the tooling and report without changing the editor. Do not reset or clean the repository to roll back; preserve unrelated work and private test evidence.
