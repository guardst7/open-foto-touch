# Local RAW decoder comparison

Date: 2026-12-02. Status: completed isolated laptop experiment; **no production integration or deployment**.

## Decision supported by the evidence

**Updated acceptance criterion:** the user subsequently specified matching the original camera JPEG using recorded as-shot settings. [The camera-reference experiment](RAW_CAMERA_REFERENCE.md) supersedes visual preference alone as the selection gate. FlashRaw standard is closer overall in that six-pair test, but neither engine has demonstrated complete Nikon processing fidelity.

**FlashRaw is the leading candidate for the next opt-in prototype.** The user preferred its brighter, more pleasing starting render. It also decoded the selected files successfully and had lower measured half-size rendering times in this harness. Keep LibRaw behind the interchangeable adapter as a comparison implementation. This is not a claim that FlashRaw has universally better image quality, camera coverage or maintenance.

The harness lives in [tools/raw-lab](../tools/raw-lab/README.md), with its own package.json and lockfile. Installed versions are **flashraw 0.5.3** and **libraw-wasm 1.6.0**. No production dependencies, UI, recipes, service-worker inventory or application version changed. The production build release remains `b1384f5bdeef4beede3e` (0.3.12).

## Sample and preservation

Selected 12 originals across sorted paths in the recursively inventoried media collection: eight D5100 NEFs (ISO 200–1600; four portrait, four landscape) and four ILCE-5000 ARWs (ISO 200–3200; landscape). This is a deliberately small coverage sample, not a validation of every photograph or camera mode. No Canon sample was tested.

All source access was read-only. Baseline SHA-256 values were checked before/after browser operations, and the final independent CLI re-read confirmed **12/12 originals unchanged**. Invalid-input tests used separate in-memory zero-filled/truncated buffers. No picture, private path, preview, source hash, sidecar or serial number is committed or uploaded. Private manifests and reports, including comparison thumbnails, remain outside Git in the local chat workspace.

## Results

| Check | LibRaw-WASM | FlashRaw |
| --- | --- | --- |
| Genuine sensor output | 12/12 | 12/12, strict policy, preview fallback disabled |
| Exact unpacked sensor agreement | Both returned identical values across **211,480,576 samples**; zero differing values | Same |
| +1 EV changes pixels and increases mean RGB | 12/12 | 12/12 |
| Unit WB changes pixels | 12/12 | 12/12 |
| Reopen/repeat baseline after other parameters | 12/12 hashes stable | 12/12 hashes stable |
| Full-size rendering | One portrait NEF and one ARW passed | Same |
| 16-bit RGB rendering | One NEF and one ARW passed | Same |
| Reject junk / truncated header | 2/2; adapter rejects missing sensor output | 2/2; descriptive decoder errors |
| No-isolation static-host simulation | NEF + ARW smoke checks passed | NEF + ARW smoke checks passed |

The no-isolation server omitted COOP/COEP from **all responses**, including workers and WASM. The browser reported `crossOriginIsolated:false`; original, exposure, WB and repeat checks passed for both engines. This corrects the earlier assumption that the selected LibRaw-WASM artifact necessarily needed an isolated document. It does not prove compatibility in Safari, on a phone, offline or under the production Pages subpath.

Sensor buffers were 4992 × 3280 for the NEFs and 5504 × 3656 for the ARWs. Equality of unpacked sensor values is strong agreement on these files; it does not establish equivalent color calibration, default crops, highlight handling or tone mapping.

## Why FlashRaw looks brighter

The initial comparison used camera WB and zero exposure adjustment for both engines. LibRaw auto-brightening was disabled. FlashRaw used its explicit `standard` tone setting, which includes a camera brightness offset and photographic tone curve according to its pinned API documentation. These are different rendering policies.

| Example mean RGB (0–255) | LibRaw baseline | FlashRaw standard | FlashRaw linear tone |
| --- | ---: | ---: | ---: |
| Portrait NEF | 48.72 | 68.94 | 63.60 |
| ARW | 21.93 | 37.35 | 32.91 |

Changing FlashRaw to `linear` reduced brightness but did not remove the difference. Tone alone therefore does not explain it. Scaling, color conversion, encoding, white levels and cropping still require controlled comparison. For example, the first NEF reports white level 15846 in LibRaw metadata and 15758 in FlashRaw metadata. Mean RGB is a diagnostic, not a quality or exposure-accuracy score. The user's repeated visual preference for FlashRaw is recorded as product evidence, separately from decoder correctness.

## Geometry findings

Both engines correctly oriented the portrait NEFs. Their display dimensions differ because the current paths use different framing defaults:

- NEF active area: 4948 × 3280. FlashRaw's default crop is 4928 × 3264 at (8, 8); its oriented full render is 3264 × 4928. LibRaw's current full render is 3280 × 4948.
- ARW active area: 5472 × 3656. FlashRaw's default crop is 5456 × 3632 at (8, 12); LibRaw's current full render is 5472 × 3656.

FlashRaw's decoded-frame metadata independently confirmed these crop rectangles. The LibRaw wrapper exposes inset-crop fields with sentinel coordinates on these examples, so a future adapter must validate those fields before using them. Do not compare RGB pixels, transfer existing crop coordinates, or promise export dimensions without first choosing a consistent source rectangle and orientation policy.

## Timing evidence

Windows Brave/Chromium 158; browser reports 11 logical processors. One sequential suite, with other browser activity present. Values below are elapsed milliseconds including each operation's object creation/open/decode/dispose, excluding subsequent RGB statistics, hashes and thumbnails. The sensor operation also reads selected metadata; LibRaw requests full metadata before reducing it to safe fields. FlashRaw reuses an initialized single-thread WASM module while LibRaw creates a new worker per operation. These lifecycle differences and unequal output sizes are part of the harness, not a controlled decoder-only benchmark.

| Operation | LibRaw-WASM | FlashRaw |
| --- | ---: | ---: |
| NEF sensor median, 8 samples | 449 | 106 |
| NEF half-size baseline median | 589 | 154 |
| ARW sensor median, 4 samples | 254 | 102 |
| ARW half-size baseline median | 444 | 157 |
| Full portrait NEF, 1 sample | 1848 | 1446 |
| Full ARW, 1 sample | 1866 | 1768 |

Do not extrapolate these times to a phone or to production workers. There was no peak process-memory measurement or leak test. Sampled JS heap does not include all worker/WASM allocations.

## Reproducibility and dependencies

The lockfile records registry integrity hashes; lifecycle scripts were disabled during installation. The tested WASM files have these SHA-256 values:

| Artifact | Bytes | SHA-256 |
| --- | ---: | --- |
| LibRaw-WASM `libraw.wasm` | 1,417,725 | `8947f7e668e488461c3e9defe7007583aa8477b4886aa603b36b407f2f0846ff` |
| FlashRaw `flashraw_simd.wasm` | 3,937,545 | `0d4f2777ac0587336e24046a63bd1c459e6125e841dc0c8ce240ea0bdbd36b43` |
| FlashRaw scalar fallback | 3,842,853 | `158ba6be248d9618e2ee0f0bdbeb44b7411d9c1a00dd29bf70cf7c13b8f991df` |

The scalar binary was hashed but not separately forced through the suite. No GPU, threaded FlashRaw or JXL mode was tested. The underlying native LibRaw version was not queried from the installed WASM; pinning the npm wrapper is not a complete toolchain/provenance audit.

Primary references: [FlashRaw API/documentation](https://github.com/ybouane/flashraw/blob/main/npm/README.md), [LibRaw-WASM wrapper](https://github.com/ybouane/LibRaw-Wasm), [native LibRaw licensing](https://github.com/LibRaw/LibRaw/blob/master/COPYRIGHT). Online documentation can advance beyond the pinned artifacts. Both browser wrappers share a maintainer, so comparing them is not diversification of wrapper maintenance. FlashRaw's package declares MIT OR Apache-2.0; the LibRaw wrapper declares ISC, while native LibRaw has separate licensing. Confirm bundled notices and redistribution requirements before shipping decoder binaries. No application license was selected in this work.

## Integration outcome and remaining gates

Version 0.3.13 now uses FlashRaw 0.5.3 for an initial production-app sensor-render path. It runs in an isolated, terminable worker with strict sensor-only output, recorded white balance, generic standard tone and a clearly identified embedded-preview fallback. The offline build includes the pinned browser/WASM runtime. LibRaw remains in the comparison lab and is not bundled. The adapter is replaceable.

The integrated frame is 8-bit RGBA, not a high-bit-depth pipeline. Earlier six-pair camera-reference results still apply: FlashRaw standard was closest on five of six, but did not reproduce the camera JPEG consistently. Nikon Vivid, sharpening, NR and Auto Active D-Lighting are not mapped. Supported extensions do not establish compatibility for every camera or encoding. JPEG XL-compressed DNG, threading and GPU binaries are not shipped.

Laptop and phone acceptance should cover D5100 NEFs and representative ARW, CR2/CR3 and DNG files; preview-vs-sensor labels; fit/100% detail; edits, crop, rotation and export dimensions; loading replacement during decode; offline startup; unsupported formats; and memory behavior. Phone peak memory is unknown. No source sensor data, MakerNotes or Nikon sidecars are edited.

Rollback the app integration with a Git revert of its feature commit followed by a Pages deployment. No photo or recipe migration is involved. The older editor baseline is the annotated `raw-lab-baseline-0.3.12` tag at `63e34f234ff1cdd1cae085ecda08f9b36f70ca78`. The comparison harness remains independently reversible. Prior harness checks passed before this integration; integration checks and device acceptance are tracked in the developer handoff.
