# Camera JPEG fidelity experiment

Date: 2026-12-02. Status: isolated laptop comparison complete; production editor unchanged.

## Acceptance target

The user clarified that the baseline should reproduce the camera's recorded as-shot appearance, with subsequent user edits layered on top. The original, unedited camera JPEG from a RAW+JPEG capture is the primary reference. Sensor decoding, pleasing generic appearance and camera-setting fidelity are separate milestones. The earlier preference for FlashRaw's brighter output was provisional, not acceptance of its default rendering.

The current experiment compares generic renderers against the reference; it does **not** claim to have implemented Nikon Vivid, Nikon sharpening/noise reduction or Active D-Lighting. User exposure offsets remain zero. Recorded Auto WB is resolved through the camera's as-shot multipliers, not estimated again with a new auto-WB algorithm. Aperture, shutter speed, ISO and capture exposure compensation describe the recorded exposure and must not be reapplied as additional digital exposure.

## Reference selection and preservation

Read-only inspection of the user-designated original collection and its subfolders found **95 NEFs and 95 matching JPEGs**, all D5100. All 95 pairs passed same-capture EXIF, Picture Control agreement, firmware Software field and editing-marker checks. JPEGs identify `Ver.1.01`, sRGB and 4928 × 3264 stored dimensions. This evidence is consistent with camera originals, not a forensic guarantee: editing tools can preserve metadata. No uncertain/flagged reference was substituted.

The selector chose six evenly spaced pairs through the eligible sorted sequence, before any decoder scores were measured. All six are ISO 400 and orientation 8, displayed as 3264 × 4928. Visual inspection shows outdoor competition subjects, skin, uniforms, printed scenery, foliage, sky and fine detail. The set includes sunlit highlights, shaded regions and saturated colors, but not controlled neutral patches, ISO diversity or other camera modes. It is one-event evidence, not universal calibration.

Private source paths, hashes and pair manifests remain outside Git. SHA-256 was checked at selection/server startup, before and after browser processing, and by an independent disk reread: **all 12 selected original files are unchanged**. Neither originals nor previews are committed, uploaded, renamed or overwritten. Private reports use fixed filenames and the server exposes only the approved files on loopback.

## Recorded settings and gaps

Read-only version-0100 Picture Control inspection found Vivid based on Vivid, default adjustment mode, sharpness 4 and zero relative contrast, brightness, saturation and hue offsets in the selected pairs. Zero offsets are relative to the Vivid base; they do not mean a flat or neutral rendering. Active D-Lighting is recorded as Auto (65535); High ISO Noise Reduction is Normal (4). A separate noise-reduction field reads OFF; do not confuse that field with High ISO NR or infer how much processing actually occurred at ISO 400.

Layout and value meanings were checked against [ExifTool's Nikon tag definitions](https://github.com/exiftool/exiftool/blob/master/lib/Image/ExifTool/Nikon.pm). The lab's scoped reader uses Active D-Lighting tag 0x22 and Picture Control tag 0x23. It does not rely on the existing application's generic MakerNote label mapping. That production parser was not changed.

| Processing stage | LibRaw-WASM 1.6.0 lab path | FlashRaw 0.5.3 lab path |
| --- | --- | --- |
| Sensor-derived full rendering | Yes | Yes, strict decode; preview fallback disabled |
| Recorded white balance | `useCameraWb:true`; new auto WB disabled | `whiteBalance:'as-shot'` |
| Frame/orientation | Explicit default crop, then stored orientation | RAW default crop and stored orientation |
| Display color | sRGB output | sRGB output |
| Tone/brightness | Generic LibRaw processing, fixed or auto-brightening | Generic standard or linear tone |
| Nikon Vivid recipe | No explicit mapping implemented/verified | No explicit mapping implemented/verified |
| Nikon sharpness 4 | Not mapped to a Nikon-compatible operator | Not mapped to a Nikon-compatible operator |
| Nikon NR / Auto Active D-Lighting | Not reproduced/verified | Not reproduced/verified |

This is an audit of the pinned API declarations and harness calls, not proof that the engines internally ignore every vendor hint. Both can expose metadata without reproducing the camera's processing. Generic denoise, profile or contrast parameters do not establish Nikon-equivalent behavior. Nikon's [Picture Control documentation](https://www.nikonimglib.com/nxstdo/onlinehelp/en/the_picture_controls_tool_22.html) provides the processing reference; [FlashRaw's API](https://github.com/ybouane/flashraw/blob/main/npm/README.md) and [LibRaw-WASM's API](https://github.com/ybouane/LibRaw-Wasm) define the available controls. Online sources may advance beyond the locally pinned versions.

## Geometry and test conditions

Both decoders developed every selected file at full resolution. RAW metadata supplies the 4928 × 3264 default rectangle at (8, 8); LibRaw receives that explicit crop before applying orientation. Both outputs exactly match the oriented JPEG dimensions. The viewer refuses geometry mismatches instead of rescaling one frame to fit another. Synchronized 100% inspection showed matching subject regions; common pan and Fit/100% controls were verified in the browser.

Every photo used the same four alternatives, with camera WB and zero user EV: LibRaw fixed brightness, LibRaw auto brightness, FlashRaw linear tone and FlashRaw standard tone. No photograph was individually tuned or fitted to its JPEG. Windows browser execution used the pinned local dependencies and an outer worker per decode, with cancellation/timeout termination. JPEG references were decoded with browser orientation and color management into the same sRGB canvas space.

## Measured results

RGB mean absolute error below is measured on identically sized 512-long-edge resamples, in 8-bit encoded sRGB channel units. Smaller means less numerical difference from this camera JPEG under this test; it is **not** a perceptual quality score or full-resolution detail measurement.

| Reference | LibRaw fixed | LibRaw auto | FlashRaw linear | FlashRaw standard |
| --- | ---: | ---: | ---: | ---: |
| Pair 1 | 28.26 | 12.17 | 21.14 | **5.51** |
| Pair 2 | 41.53 | 22.99 | 31.36 | **7.64** |
| Pair 3 | 24.32 | 11.01 | 19.23 | **5.05** |
| Pair 4 | 19.77 | 18.02 | 16.63 | **5.47** |
| Pair 5 | 27.17 | 16.68 | 20.84 | **7.15** |
| Pair 6 | 51.74 | **10.45** | 42.39 | 13.48 |
| Average of six pair scores | 32.13 | 15.22 | 25.26 | **7.38** |

Average signed encoded-luma differences were −33.47 for LibRaw fixed, +2.25 for LibRaw auto, −18.79 for FlashRaw linear and −3.31 for FlashRaw standard. LibRaw auto's small average hides positive and negative errors across different images; it is not a stable camera match. FlashRaw standard was closest on five of six references, while LibRaw auto was closest on Pair 6.

The Pair 6 camera JPEG has visibly stronger blue-sky saturation than FlashRaw standard. Its proportion of pixels with any channel ≥254 is 37.81%, versus 0.13% for FlashRaw standard. A saturated blue channel is not proof of overexposure or lost sensor detail. This result demonstrates a meaningful rendering mismatch, not that either decoder recovered or destroyed that amount of information. Full-resolution skin/hair inspection also shows processing differences; no objective sharpness or noise-quality score is asserted.

## Decision and next work

Follow-up completed: [Nikon software export comparison and SDK feasibility](RAW_NIKON_RENDERING.md). Recorded-settings ViewNX exports were closer on all six references, but were not exact camera-JPEG matches. That report supersedes the proposed reference-creation step below; it does not change the generic-engine limitations established here.

**FlashRaw remains the strongest decoding/prototype candidate in this limited test; neither renderer meets an exact camera-as-shot acceptance claim.** Keep both adapters available. Do not integrate a generic tone curve under a label claiming Nikon Vivid support.

The next investigation should isolate the camera-rendering stage from the interchangeable sensor decoder. Establish a Nikon original-settings reference using disposable copies in Nikon software, then evaluate whether a supported camera profile/compatible processing stage can reproduce Vivid, sharpening and Auto Active D-Lighting across additional pictures. Explore Nikon's official SDK route if exact compatibility remains necessary and the browser libraries cannot supply it. Numerical setting values alone are not enough to implement those algorithms, and exact output matching is not promised.

Before production integration: broader reference coverage including neutral/standard controls, ISO/noise diversity and lighting; color-managed comparisons without per-image fitting; full-resolution detail/export consistency; mobile memory/cancellation; and offline packaging. A future app baseline must keep as-shot camera processing separate from user offsets, with Reset returning to that baseline and camera JPEG comparison clearly identified as a separate reference view.

## Reproduce and roll back

Use [the camera-pair harness instructions](../tools/raw-lab/README.md). Successful and incomplete reports are distinguished; batch reports are not overwritten by single-pair inspection. Original integrity is independently checked with the verify command. Private results are outside Git.

The prior harness commit is `356e151`; the production rollback tag remains `raw-lab-baseline-0.3.12` at `63e34f234ff1cdd1cae085ecda08f9b36f70ca78`. This extension is a separate reversible commit. Stop the laboratory server or revert that extension to remove it. The production asset inventory, application version, recipes and build release remain unchanged; no deployment rollback is required.

Verification: 45 repository tests passed (41 existing app checks plus four new lab tests for metadata/layout guards, reference eligibility, mismatch metrics and 100% viewport bounds); production and lab syntax checks passed. The build still produces release `b1384f5bdeef4beede3e`. Browser checks covered all six pairs/four variants, synchronized 100% and pan, single-pair reload and cancellation recovery. Phone testing remains pending.
