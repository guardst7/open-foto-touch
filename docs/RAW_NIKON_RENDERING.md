# Nikon rendering reference and SDK feasibility

Date: 2026-12-02. Status: local laboratory evidence complete; no production integration or deployment.

## Result

Nikon ViewNX 2 exports using recorded settings were closer to the original camera JPEG on all six selected captures than any of the four generic LibRaw/FlashRaw alternatives. They still do not exactly reproduce the camera JPEG. This supports investigating a separate camera-rendering stage; it does not establish that an SDK will reproduce these exports or that every difference has been explained.

The [camera-reference report](RAW_CAMERA_REFERENCE.md) describes selection, recorded parameters and previous results. The same six preselected D5100 captures were used here: ISO 400, Auto WB, Vivid with sharpness 4, Auto Active D-Lighting and recorded Normal High ISO NR. No image-specific fitting or extra exposure offset was applied.

| Reference | Nikon ViewNX 2 | FlashRaw standard | LibRaw auto |
| --- | ---: | ---: | ---: |
| Pair 1 | 3.31 | 5.51 | 12.17 |
| Pair 2 | 3.29 | 7.64 | 22.99 |
| Pair 3 | 4.27 | 5.05 | 11.01 |
| Pair 4 | 4.49 | 5.47 | 18.02 |
| Pair 5 | 4.04 | 7.15 | 16.68 |
| Pair 6 | 3.55 | 13.48 | 10.45 |
| Average pair score | **3.82** | 7.38 | 15.22 |

Scores are mean absolute RGB differences in encoded 8-bit sRGB, using identical 512-long-edge resamples. They are numerical mismatch diagnostics, not perceptual quality rankings, Delta E, full-resolution detail assessments or a percentage of image correctness. Nikon exports were slightly darker on average in every pair (signed encoded-luma differences from -1.33 to -3.63). Pair 6's stronger blue sky was visibly much closer to the camera JPEG in the Nikon export. No objective sharpening/noise superiority is asserted.

## Relevance to the current High precision mode

The user has now compared the deployed app's High precision and Compatibility modes on a D5100 RAW file and reports that Compatibility is brighter. This does not contradict the reference results: the modes do not currently share a rendering baseline. Compatibility asks FlashRaw for `rgba8` with `standard` tone; High precision asks for linear `linear-rgb-f16` and applies the app's own transforms before display encoding. The second path preserves a linear working frame for edits but does not yet reproduce ViewNX's recorded-settings camera rendering. Brightness alone cannot establish which contains more recoverable sensor detail.

The six-pair ViewNX experiment above already compared original camera JPEGs, sensor-rendered alternatives and recorded-settings ViewNX TIFF exports. Its capture settings were Vivid, sharpness 4, Auto WB, Auto Active D-Lighting and Normal High ISO NR. ViewNX exports were closer on all six selected captures (average RGB MAE 3.82 versus FlashRaw standard 7.38), but they were not exact. Reuse these fixed references. The next design step is to keep the linear RAW working buffer, read supported recorded parameters into a camera-render adapter, and apply a disclosed as-shot baseline before user adjustments. Reading numeric parameters without the corresponding Nikon tone/color/detail processing will not make the render match ViewNX or the in-camera JPEG.

## Reference creation and preservation

Only verified disposable copies were opened in ViewNX 2.10.3. Six RAW-only copies were marked read-only. Recorded Value white balance and Recorded Value Picture Control were confirmed in the interface, with no additional adjustment offsets. The user completed the native conversion dialog: TIFF (16 Bit), original dimensions, no LZW, retaining metadata and the ICC profile. The destination was the disposable copies' folder, outside the media tree and repository.

Actual exports identify software `ViewNX 2.10 W`: 3264 x 4928, orientation 1, uncompressed interleaved unsigned RGB16, with an embedded 8,684-byte RGB ICC profile. All six embedded profiles matched the installed Nikon sRGB profile byte for byte. The global ViewNX processing compatibility preference was not independently verified. Thus this is a recorded-settings Nikon software reference, not a claim that a specific compatibility engine setting was proven or that Nikon software must exactly match camera firmware.

The local importer repacks TIFF samples into lossless RGB16 PNG without changing sample values; it retains the ICC bytes. Browser decoding applies the embedded profile into the same sRGB canvas space as the camera JPEG. Measurement then uses 8-bit canvas samples, so the metric does not retain all 16-bit precision. The source TIFFs remain the authoritative exports. An output sRGB ICC profile describes color encoding; it is not a Nikon Vivid camera profile or a substitute for camera processing.

SHA-256 checks after the browser comparison and an independent disk reread confirmed all six original NEFs, six original JPEGs, six exported TIFFs and six display PNGs unchanged. Earlier copies were also verified against their source hashes. All photos, file paths, hashes and reports remain private and outside Git. No photo was uploaded. The browser fetched only explicitly allowlisted files from a loopback server.

## Official SDK route

Nikon offers an Image SDK for NEF/NRW processing. Its [official information page](https://sdk.nikonimaging.com/information/en/) and [application guide](https://sdk.nikonimaging.com/apply/guide) describe the vendor route. Public material discusses Windows/macOS; a supported browser/WASM, Android or iOS build was not established. Camera Remote SDK model lists must not be used as Image SDK compatibility evidence.

The public application flow was inspected through its license step, selecting NEF/NRW processing. **The agreement was not accepted and the SDK was not downloaded.** No actual SDK API, D5100 compatibility table or pixel equivalence has therefore been verified.

The displayed Image SDK agreement (revision May 15, 2025, Image-SDK-En-Web-01; reached through [the SDK selection flow](https://sdk.nikonimaging.com/apply/selectsdk)) includes conditions material to this project's replaceable-backend goal:

- Sections 2.3 and 2.4 require prior written approval for modification and specified reverse-engineering/derivative activities.
- Section 2.5 contains restrictions concerning other NEF-processing software, with a Participant Software exception and a period extending one year after the agreement ends. Its applicability to this app and future backend replacement needs review before acceptance.
- SDK material is subject to confidentiality provisions. Do not place SDK binaries, headers or documentation in this public repository without establishing permitted distribution.

This records observed terms rather than resolving their legal application. The SDK being offered without a usage fee does not make it open source or establish that it can be ported into a browser. License review and explicit acceptance are prerequisites for downloading and evaluating it. Do not accept it automatically as part of installing a dependency.

FlashRaw's [color-management documentation](https://github.com/ybouane/flashraw/blob/main/docs/color-management.md) describes opt-in DCP processing. That is a possible browser approximation route, not proof of Nikon Vivid/Active D-Lighting equivalence. The installed Nikon output ICC profile must not be passed off as a DCP camera profile. No D5100 DCP profile was found in the inspected local Adobe profile directory; no vendor profile is redistributed here.

## Recommended next implementation boundary

Keep production unchanged while choosing between a browser approximation and a native Nikon SDK experiment. For the browser route, prototype an explicit camera-rendering adapter with a disclosed approximation status and validate it on additional camera-original references. For the official route, first review the agreement and supported native platforms, then test the SDK against the same JPEG/TIFF references in a separate native harness. A desktop-only engine does not by itself meet the phone requirement.

Preserve separate responsibilities: the decoder adapter returns sensor data/geometry; a camera-rendering adapter supplies the chosen baseline and declares which recorded settings it supports; user adjustments remain offsets above that baseline. Reset should restore the baseline. Save the renderer identity/version and baseline policy with future recipes; do not write development changes into original RAW files. Keep the existing embedded-preview path available as a fallback. No production recipe migration or adapter integration has been implemented in this phase.

Before claiming camera fidelity, expand beyond one ISO, one event and Vivid: include Standard/Neutral, ADL off/on, different WB and high-ISO references, then inspect full-resolution detail and export consistency. Current results cannot separate contributions from tone curves, color, sharpening, NR, firmware/software differences and JPEG encoding.

## Verification and rollback

The optional Nikon pane joins the existing synchronized viewer. Nikon-inclusive reports use a distinct filename category, preserving prior camera-only evidence. The importer rejects compressed/non-RGB16 or misoriented TIFFs, validates strip bounds and ICC presence, refuses conflicting existing PNGs and verifies TIFF integrity after import. Synthetic tests cover exact RGB16/ICC preservation for both byte orders, PNG checksums, compressed input and truncated strips.

47 repository tests passed (41 app tests, six lab tests), app/lab syntax checks passed, and the full six-pair browser batch completed with original integrity checks. The independent verification command checked all 24 original/derived files. The production build remains release `b1384f5bdeef4beede3e` with the same 17 input assets. Phone testing of the lab remains unperformed.

Reproduction is in [the lab README](../tools/raw-lab/README.md). The previous camera-reference commit is `f6c5cca`. This extension is separately committed; use `git revert <Nikon-reference-commit>` to remove it while preserving history and unrelated work. Do not reset/clean the repo or delete private evidence. Stop the local server to stop the experiment. The production rollback tag remains `raw-lab-baseline-0.3.12` at `63e34f234ff1cdd1cae085ecda08f9b36f70ca78`; no production deployment was changed.
