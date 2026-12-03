# High precision RAW editing pipeline

Status: initial implementation connected locally in 0.3.14; **not yet verified or deployed**. The deployed 0.3.13 render path remains the rollback baseline.


## User-selectable quality mode

Expose a **RAW quality** selector in the image preview toolbar when a sensor-developed RAW photo is open:

- **High precision** — the new linear high-precision pipeline; default once it is implemented and accepted.
- **Compatibility (8-bit)** — the existing 0.3.13 rendering path, retained as an immediate performance/memory fallback.

Changing the mode reprocesses the currently open RAW from its original selected file. It does not discard adjustment values, crop, rotation, history, or the source file. Keep this selector available even when adjustment Lock is on. Hide or disable it for JPEGs and embedded-preview fallback, since neither path is sensor-developed RAW and the setting would have no effect there. Show progress while switching and restore the prior mode if the new decode fails.

Remember the user's last chosen mode on that device, while allowing the current photo's mode to be saved in the optional recipe field `rawQuality`. Existing recipes without that field continue to load and use the user's current default. Presets do not store processing quality. A future recipe version is not required for this optional v1 field; older clients safely ignore unknown fields.

The selector is connected to both decode paths. High precision uses FlashRaw `linear-rgb-f16`; compatibility uses the original `rgba8` decode. High-precision output is processed in a dedicated worker with floating-point adjustment math and converted to RGBA8 only for the rendered canvas. Sharpening still uses the existing canvas stage after this conversion and should be moved into the high-precision renderer before claiming every operation remains high precision.
## Goal

Keep RAW development data at high precision through exposure and tonal adjustments. Quantize only when producing a screen preview or final JPEG. The important product outcome is useful shadow recovery without introducing avoidable banding, while retaining highlight headroom where the decoder provides it.

“16-bit” is not a sufficient technical requirement by itself. FlashRaw distinguishes display-encoded `rgb16`, linear integer `linear-rgb16`, and linear floating-point outputs. Its documentation says integer RGB outputs are clamped to `[0, 1]`; a 16-bit integer frame therefore does not preserve values above white. Evaluate `linear-rgb-f32` (or a verified half-float format with enough headroom) as the RAW working representation. This avoids early 8-bit quantization and can retain values above 1.0 through the adjustment stage. It cannot recover sensor highlights already clipped by the camera or decoder.

## Current loss points

1. `raw-worker.mjs` requests FlashRaw `rgba8` with standard display tone.
2. `app.js` wraps that byte buffer in `ImageData` and `ImageBitmap`.
3. Existing adjustments use `CanvasRenderingContext2D.getImageData()`, whose ordinary canvas pixel path is 8-bit.
4. Viewport transforms, sharpening, analysis and full-resolution export all pass through 2D canvases before JPEG encoding.

Changing only step 1 to `rgb16` would still lose precision at step 2 or 3 and would not make the edits RAW-aware.

## Target pipeline

```text
camera RAW
  -> FlashRaw sensor decode + demosaic / as-shot WB / camera-to-working-space
  -> linear high-precision working buffer (float; headroom retained)
  -> non-destructive exposure, white balance, tone and detail operations
  -> crop / rotate / resample at working precision
  -> sRGB transfer function and 8-bit quantization
  -> preview canvas OR JPEG encoder
```

The RAW backend boundary returns a documented app-owned frame `{width, height, channels, format, colorSpace, data, source}`. FlashRaw-specific types/options stay inside the backend adapter so it can be swapped later. The embedded-JPEG fallback remains a separate, explicitly labeled 8-bit source and does not claim RAW recovery.

JPEG inputs begin with only 8-bit source information. They should share the high-precision adjustment math after decode to avoid repeated rounding, but must not be represented as if they contain RAW sensor latitude.

## Rendering and memory strategy

- Do not send a full 24 MP float frame repeatedly to the main thread. A three-channel float32 frame is about 288 MB before decoder/WASM and render buffers; this is unsafe on many phones.
- First prototype a worker-owned frame with viewport/region rendering and transfer only the visible display-ready frame to the page. Keep the worker terminable and generation-scoped like the current RAW decoder.
- Slider changes should update the viewport without re-decoding the entire source where the backend permits reuse. If the current FlashRaw JS API cannot retain a decoder/frame for region rendering, measure decode latency before selecting full-frame float storage versus tiles or half-float storage.
- Export should process full resolution in bounded strips/tiles and write into an encoder-capable output path. A full-frame 8-bit display canvas is an acceptable final staging buffer only if peak memory is measured and bounded; no intermediate 8-bit canvas may feed later adjustments.
- Keep pixel-exact 100% preview sampling, crop/rotation, white-balance picking, clipping analysis, sharpening, recipes and undo/redo aligned with the same adjustment definitions.
- Use color-managed output: define working primaries and transfer function, apply the linear-to-sRGB encoding once at display/JPEG boundaries, and retain/embed an appropriate profile where supported.

## Adjustment semantics

Treat exposure as a linear-light multiplier before display encoding. Define the existing brightness, contrast, highlights, shadows, temperature/tint, saturation and sharpening behavior against the new working space. Keep slider ranges and recipe field names stable initially, but expect a documented behavior/version change because the current settings are tuned to 8-bit encoded values. Use camera white balance during RAW development; do not accidentally apply it twice. Keep sharpening late enough to operate on the edited image but before output quantization.

Do not claim Nikon-matched rendering or native RAW-parameter editing. The generic decoder's white balance, matrices, tone and camera-profile support are decoder behavior, not Nikon Picture Control compatibility.

## Delivery stages and gates

1. **Characterize and verify:** confirm the pinned FlashRaw 0.5.3 WASM build returns `Uint16Array` half-float linear RGB; inspect representative output range/metadata and profile a D5100 file on laptop and phone. The initial high-precision cap is 20 MP.
2. **Complete high precision:** move sharpening before quantization, verify all controls and original comparison against synthetic frames and RAW/JPEG pairs, and profile worst-case peak memory. Full-frame work is off the main thread but can still take time; Compatibility is the escape hatch.
3. **Export parity:** confirm the full-resolution export uses the same transformed precision frame, crop and rotation, with correct dimensions/orientation and bounded memory. Verify JPEG-input behavior remains unchanged.
4. **Acceptance:** laptop and phone verify both modes, switching while edits/lock are active, settings/recipe persistence, offline worker assets, cancellation, unsupported RAW fallback, and that no source file is modified.
5. **Release:** only after local automated checks, laptop/phone acceptance and offline worker asset verification. Keep the version bump and deploy through the normal GitHub Actions/Pages workflow.

Acceptance must demonstrate that increasing exposure/shadows uses the high-precision source rather than the 8-bit preview; no premature clipping/banding is added by the app; preview and export settings agree; editing remains responsive; malformed/oversized inputs fail safely; embedded-preview fallback remains labeled; JPEG inputs and recipe load/save remain functional; offline install/update still works.

## Rollback

- Keep the current production path selectable as **Compatibility (8-bit)** until RAW preview and export parity pass, and afterward as the user-facing rollback mode.
- Make no recipe schema migration in the first release. Keep existing setting keys/ranges; if changed visual semantics prove incompatible, add an explicit recipe version/migration rather than silently reinterpreting saved values.
- Keep each delivery stage in a focused commit. To roll back a release, revert the high-precision integration commit (or the specific stage commits) in the local repository, push the revert, and verify Pages publishes the previous 0.3.13-compatible path. No source photo is modified; exports remain separate files.
- Preserve 0.3.13 as the known deployed baseline. Do not remove its 8-bit fallback until the new path passes desktop, phone, offline and export checks.

## Source references

- FlashRaw output types and color-management behavior: [FlashRaw color management](https://github.com/ybouane/flashraw/blob/main/docs/color-management.md).
- Production integration to replace: `raw-worker.mjs`, `app.js`, `core.js`, and `build-site.cjs`.
- Decoder integration comparison and camera-reference evidence: [RAW_COMPARISON.md](RAW_COMPARISON.md) and [RAW_CAMERA_REFERENCE.md](RAW_CAMERA_REFERENCE.md).
