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
