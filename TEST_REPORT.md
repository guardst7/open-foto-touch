# Web app verification — Open Foto Touch 0.3.13

Date: 2026-12-02

- `npm test`: **57 passed, 0 failed**, including source checks for strict sensor-only FlashRaw output, bundled runtime licenses and offline worker/WASM assets.
- `npm run check`: passed, including the new module worker.
- `npm run build`: generated local build release `4d35375f26c17ac7d0ee` with **28 hash-verified offline assets**.
- The FlashRaw 0.5.3 worker is single-threaded, terminable and requests an 8-bit RGBA sensor render with camera WB and generic standard tone. Tests assert the worker/runtime boundary, not a browser decode of a camera file.
- A local browser smoke test could not reach the Windows preview server through the available isolated browser. Real D5100/other-camera decoding, laptop and phone acceptance, memory behavior and offline install remain user-device checks after deployment.
- Rollback: revert the separate FlashRaw app-integration commit and push the revert. No photo or recipe migration is required. Preserve the independent Nikon research checkpoint and private photo evidence.

---

# Web app verification — Open Foto Touch 0.3.3

Date: 2026-12-01

- `npm test`: 21 passed, including UI/package checks for brand-neutral labels, independent desktop sidebars and full-screen review controls.
- `npm run check`: all five JavaScript source/build files passed syntax checks.
- `npm run build`: generated a static app with ten verified offline assets.
- The app UI removes prominent manufacturer names and embedded-RAW-preview explanations. Metadata display strips common manufacturer names but retains useful camera data, including MakerNote version. Source and exported metadata are unchanged.
- Local desktop browser QA confirmed both sidebars collapse independently and restore. Full-screen review entered/exited with the photo visible; the CSS viewport fallback was used in this browser, and the native Fullscreen API path still needs verification in a standalone Chrome/Edge window. A synthetic RAW fixture displayed generic file wording and a manufacturer-free model while retaining other camera data. Physical phone/laptop acceptance remains with the user.
- Full RAW development and older camera-format support remain future work; underlying RAW file processing was not changed in this release.

---

# Web app verification — Open Foto Touch 0.3.1

Date: 2026-11-30

- `npm test`: 19 passed, including the original 14 parser, image-processing and package checks.
- `npm run check`: all five JavaScript source/build files passed syntax checks.
- `npm run build`: produced a scoped static app with ten verified offline files.
- PWA checks cover manifest URLs and icon dimensions, the complete offline asset inventory, launch queries, offline cache reads, exclusion of photos/recipes/other apps, rejection of mixed deployments, scoped cache cleanup and explicit update activation.
- Browser QA: loaded the built app, stopped its HTTP server, reloaded successfully from the offline cache, opened a local JPEG, adjusted exposure and exported a JPEG while the server remained unavailable. The 390px layout had no horizontal overflow.
- Full-resolution RAW development and Nikon-native adjustment save-back remain outside the implementation. NEF automated tests still use a synthetic fixture.
- Real iOS/Android installation and the separate script-based Windows installer lifecycle have not been verified on physical devices. The historical 0.3.0 report follows.

---

# Test report — Open Foto Touch 0.3.0

Date: 2026-11-30

## Automated results

- `npm test`: **14 passed, 0 failed**.
- `npm run check`: passed (`node --check core.js` and `node --check app.js`).
- `python3 -m py_compile tests/make_fixture.py`: passed.

## Coverage

- TIFF/NEF directory parsing and embedded JPEG preview extraction.
- Synthetic D5100-like MakerNote sample values (ISO, image quality, white balance and sharpening).
- Standard exposure metadata (date, shutter speed, aperture, ISO).
- JPEG parsing when no EXIF is present.
- EXIF APP1 insertion and normalization of the Orientation tag.
- Exposure pixel transform, alpha preservation, output clamping and monochrome processing.
- Open Foto Touch branding, browser/core globals, brand asset and project/package naming.
- New `open-foto-touch-recipe` ID plus backward loading of both older recipe identifiers.
- Installer source checks for update/repair, staging, rollback attempt, migration from both old install folders, uninstall registration and legacy shortcut cleanup.
- Presence of all required installer payload files, including SVG and Windows icon assets.

## Not tested here

- Windows PowerShell scripts were not executed on Windows. This build environment does not provide Windows PowerShell or the Windows Shell COM shortcut API.
- The app GUI and installer shortcuts were not visually/operationally verified on Windows Edge/Chrome.
- No genuine D5100 NEF was supplied. RAW-container tests use a synthetic TIFF/NEF fixture identifying itself as a Nikon D5100 with an embedded JPEG preview and sample MakerNote values.
- Full sensor RAW demosaicing/development and editing/writing native RAW development parameters are not implemented.
- Mobile/tablet responsive layout, PWA installation, GitHub Pages deployment and mobile wrappers have not been implemented or tested.
- No native `.exe` / `.msi` installer is built or signed.

A successful parser test against a synthetic fixture is not proof of compatibility with actual D5100 files, not proof of RAW development, and not proof of Windows installation behavior. See `docs/DEVELOPER_HANDOFF.md` for the next milestones.
