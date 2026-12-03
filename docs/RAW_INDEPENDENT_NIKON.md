# Independent Nikon processing — findings and session handoff

Updated: 2026-12-02. Status: **paused while the FlashRaw RAW baseline is integrated**. Nikon-specific work does not block generic multi-camera RAW support.

## Objective and boundaries

The user prioritized a generic RAW baseline in Open Foto Touch using FlashRaw or LibRaw, then returning to Nikon-specific independent processing research. Version 0.3.13 uses FlashRaw behind a replaceable integration boundary; see [comparison and integration status](RAW_COMPARISON.md). Resume this Nikon investigation after the generic app integration is accepted. Installed Nikon processing remains a reference for independent code or improving a replaceable engine. Loading/shipping Nikon DLLs, a Windows bridge or a ViewNX app dependency are not the goal. Do not restart SDK acquisition or agreement analysis.

Preserve all source photos and the production app. Reference photographs and complete private evidence stay outside Git. Keep sensor decoding, camera processing and user adjustments as separate stages. A pleasing generic rendering or a successful component test does not establish full Nikon camera fidelity.

## Preserved work

Authored code, synthetic regression fixtures and native/static investigation scripts are in [tools/raw-lab/research](../tools/raw-lab/research/README.md). They are excluded from the app build and require no Nikon component at runtime. The portable tests run with ordinary `npm test`.

| Component | Established behavior | Evidence and limit |
| --- | --- | --- |
| Custom-tone parameter decoding | Legacy 578-byte record, normalized endpoints, minimum interval, gamma limits and point locations | 126 synthetic cases matched native scalar results exactly; not a full NCP/NP2 file parser |
| Custom curve response | Sorted points with later duplicate replacement; two-point linear interpolation; otherwise natural cubic interpolation; clipping followed by power 1/gamma | 40,954 positions across 76 curves; maximum normalized difference 1.970645868709653e-15; 4,474 curated positions preserved in Git |
| Built-in profile classification | IDs, stock indices for two inspected layouts, explicit mode/fallback selection and default names/sharpness | 1,245,184 selector combinations, 131,072 stock-index cases and 20 initialized default states; these are cheap metadata checks, not image tests |
| Built-in Vivid pixel processing | Internal Vivid ID 195 and renderer family 2 traced into table-generation paths | Full color/tone/ADL implementation and image agreement remain unproven |
| One profile-dependent coefficient generator | ABI confirmed; native scratch output exercised across 42 camera/family bases, 3,444 settings and 885,108 coefficients | Fixed-point selection/scaling recovered; independent JS implementation/comparison is pending; coefficient semantics and Vivid image rendering remain unknown |

For the curve comparison, all sampled outputs rounded identically under a shared `round(value*255)` or `round(value*65535)` rule. This does not prove Nikon's actual final export quantization rule. A separate validation seed supplied 32 of the 76 curves; no photograph was used for fitting. Output black/white scaling is absent from the scoped native curve evaluator and remains separate from our normalized result.

An early curve probe mistakenly supplied no explicit points. The native importer clears initial points, so an empty payload is not an identity curve. Those invalid results were archived privately and excluded. Valid identity tests supply both endpoints. Our evaluator rejects fewer than two distinct points. Unused native tangent fields for two-point curves are uninitialized and are not read as evidence.

## Profile findings

| Stock profile | Internal ID | Renderer family | Legacy default sharpness |
| --- | ---: | ---: | ---: |
| Standard | 1 | 0 | 3 |
| Neutral | 962 | 1 | 2 |
| Vivid | 195 | 2 | 4 |
| Monochrome | 1613 | 3 | 3 |
| Portrait | 1158 | 4 | 2 |
| Landscape | 1223 | 5 | 4 |
| Flat | 654 | 6 | 1 |

These are inspected internal profile IDs, not a claim that the MakerNote stores this exact integer instead of a name. D2X compatibility entries have additional layout-dependent behavior. In the second inspected layout they initialize through Standard-named compatibility defaults; do not collapse layout distinctions. Unknown stock IDs fall back to Standard in the native helper, while our product-facing identification function returns unknown explicitly. Selecting a profile is not implementing its processing; the independent resolver reports that distinction.

## Native trace map for resuming

The exact inspected ViewNX 2 files are under its installed `Services` directory. Native probes pin fingerprints before executing any scoped helper:

- `picture_control.n5m`: SHA-256 `807da2c538cf9183d8b0833ed39e37de1f719fc74d79b2afea1e0c091a4b2dbd`.
- `image_render.n5m`: SHA-256 `132dff9c894fb6deea5255b5a998739cb23bee561fa821ef77b3befb9ce7613e`.

All addresses below are RVAs for those builds, not stable public APIs:

| Module | RVA | Established role |
| --- | --- | --- |
| picture_control | 0xdd40 | Convert legacy custom-tone parameter record to curve state |
| picture_control | 0x1cb80 / 0x1cf00 | Scoped scalar curve evaluation / derivative preparation |
| picture_control | 0x109f0 / 0xc7e0 | Stock index / default-state initialization |
| image_render | 0x12c1d0 | Renderer family selection from mode and profile ID |
| image_render | 0x12c550 | First family-dependent coefficient generator; ABI/math traced; coefficient lane semantics unresolved |
| image_render | 0x12c7c0 | Second family-dependent generator; not probed |
| image_render | 0x132f60 | Calls both table generators and interpolates their outputs for later processing |
| image_render | 0x12e6c0 | SpicaYCCA2 analysis path; calls 0x132f60 |
| image_render | 0x13abc0 | Pixel-processing path using profile selection and generated tables |

The table-generation helpers branch on camera identifiers including 0x10e, 0x41a, 0x41b and 0x41c. Those identifiers have not been mapped to camera models; do not assign them to D5100 without evidence. Some table sequences are shared among profile families, so finding the string VIVID or one table does not establish a complete unique Vivid tone curve. The order and input spaces of the full color/tone/ADL chain remain unresolved. `CFltSpica` and `CFltSpicaYCCA2` names alone do not establish the semantics of every stage.

## Paused Nikon research — resume after generic RAW integration is accepted

1. Start with `tools/raw-lab/research/native/nikon-coefficient-oracle.py` and private report `raw-discovery/coefficient-reference-01/nikon-coefficient-oracle.private.json`. The call to 0x12c550 has eight integer arguments then two output pointers for 257 uint16 coefficients, with guard, invalid-case and aliasing checks.
2. Independently implement the captured coefficient rule in portable JavaScript and compare all 3,444 private tables / 885,108 outputs by exact bytes. Commit only compact unordered scalar examples and synthetic tests, never stock basis arrays or the full table report. Treat input meanings as provisional.
3. Then investigate 0x12c7c0 and caller 0x132f60. Map output-table meaning, input color space and processing order before connecting Nikon-specific tables to a generic decoder.
4. Keep probes synthetic and isolated, pinned to exact binary hashes. Only after the pixel stages are understood, apply one fixed policy to the six existing camera/JPEG/TIFF references; do not tune per image.
5. Broaden camera/settings/ISO/lighting coverage and measure phone memory/cancellation before proposing a Nikon-specific stage. The generic FlashRaw baseline remains useful meanwhile.

### Captured first-generator rule (independent JS comparison pending)

With caller-supplied positive/negative basis arrays, the native routine selects a lane by explicit-strength sign or by a centered 0..40 index. Nonzero explicit strength uses its absolute magnitude; otherwise the index weight is `4 * abs(index - 20)`. Each result computes signed-32-bit `(basis - 8192) * multiplier`, truncates toward zero after division by 32, adds 8192, then stores the low 16 bits (with upper saturation at 65535). Negative intermediates appear as their two's-complement low word; this is an observed encoding, not interpreted brightness.

The helper can force neutral index 20 for non-special camera identifiers when `controlIndex <= 0` and `flag != 0`; otherwise it uses nonzero specified index minus one or the fallback index. Inspected special IDs are `{0x10e,0x41a,0x41b,0x41c}`. Do not map them to camera models or assign user-facing meanings to argument slots without further tracing.

The 578-byte custom tone record is distinct from the 58-byte version-0100 Picture Control MakerNote block in the current NEFs. Do not pretend the recovered custom curve is built-in Vivid or apply gamma blindly to an already tone-mapped FlashRaw frame.

## Private evidence and reproduction

The original machine's private workspace is under `%USERPROFILE%\Documents\Codex\2026-11-30\can\raw-discovery`. It contains the complete native measurements, bounded disassembly, cross-reference reports, earlier camera-pair state and a private session handoff. It is not required for committed regression tests. Another machine can regenerate synthetic references from the preserved probes if the exact inspected native installation is available. Do not upload that workspace: other files there contain private photo references and previews.

See [research README](../tools/raw-lab/research/README.md) for reproduction and output protection. Static analysis uses pefile and Capstone; native probes and portable JavaScript tests do not need those packages. Vendor binaries, extracted stock lookup tables, photo paths and photo hashes are not part of the committed fixtures.

## Verification and rollback

56 repository tests pass, including nine independent research tests; three Python output-preservation tests and app/lab syntax checks also pass. All three preserved native probes were rerun into a fresh private directory and reproduced the original complete reports byte for byte. The production assets, app version, recipe format and build release remain unchanged. Native output paths are guarded against the repository/media tree and existing evidence is not overwritten. Full 40,954-point research evidence remains private; committed tests use a 4,474-point curated subset plus all parameter/selector cases.

Prior repository research commit: `dbd5ca0`. Preserve this work as a separate local commit. Revert that commit only to remove the research modules/tools/docs; do not reset or clean unrelated work or private evidence. The original rollback tag remains `raw-lab-baseline-0.3.12` at `63e34f234ff1cdd1cae085ecda08f9b36f70ca78`. The app's FlashRaw integration is a separate reversible layer.
