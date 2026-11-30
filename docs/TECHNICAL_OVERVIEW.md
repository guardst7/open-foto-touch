# Technical overview — Open Foto Touch

## Product and runtime direction

Open Foto Touch is a free, minimalist photo editor intended to be quick to use and avoid the complexity of large creative suites. The source is browser-first JavaScript, HTML and CSS. The long-term direction is one responsive application that can be hosted publicly (the user's intended GitHub remote is `https://github.com/guardst7/open-foto-touch`) and later made installable as a PWA or wrapped for mobile/desktop.

The current build is still desktop-first. It does not yet include mobile/tablet responsive breakpoints, a web app manifest, a service worker, or native wrappers. The included Windows shortcut installer is a per-user browser app-mode launcher, not a native executable.

## Architecture

```text
index.html
  ├── core.js  (OpenFotoTouchCore)
  └── app.js   (OpenFotoTouch UI controller)
       ├── browser File API: JPEG / TIFF-based RAW container input
       ├── canvas/ImageBitmap: preview decoding and adjustments
       ├── Blob download: edited JPEG and .rpd.json recipe
       └── local-only UI state; no backend or network service
```

## Runtime data flow

1. User selects or drops a file.
2. JPEG: read EXIF metadata if available and decode the JPEG.
3. NEF/NRW/DNG: parse TIFF IFDs; choose a recognized embedded JPEG preview; parse EXIF and selected MakerNote metadata; decode that preview.
4. Apply adjustment controls to decoded pixels and display through canvas.
5. Export a new JPEG; optionally insert a retained EXIF APP1 block with orientation normalized.
6. Save/reload application-specific adjustment recipes as `.rpd.json` downloads.

## Current processing model

- Browser-decoded images and `ImageData` are 8-bit/channel.
- Adjustments are performed in display RGB, not a scene-linear RAW domain.
- Exposure is a simple pixel scale; contrast, highlights/shadows, temperature/tint, saturation and sharpening are approximations.
- Tone presets use generic transforms and must not be confused with a camera manufacturer's native Picture Control implementation.
- There is no ICC-aware color-managed pipeline.

## Metadata implementation

`core.js` parses TIFF byte order, IFD entries, EXIF IFD pointers, JPEG preview offsets/lengths and a subset of Nikon MakerNote entries. Unknown tags may be surfaced with hex tag IDs. Data outside the recognized parser layout can be omitted.

The MakerNote parser is partial and read-only. It is not a complete published schema for every camera and firmware. Do not attempt native parameter write-back without real sample files, format research, and validation in the manufacturer's software.

## Installer and packaging

The PowerShell installer copies app files to `%LOCALAPPDATA%\Programs\Open Foto Touch` and creates browser app-mode shortcuts when Edge or Chrome is available. It performs an update/repair in place and recognizes the previous Photo Desk Editor and Nikon Photo Desk folder names for post-install cleanup of known files and shortcuts. The script is idempotent for the current application folder and avoids deleting unrecognized files from legacy folders.

This is not a signed executable installer. Windows installation and uninstall flows still require real Windows 10/11 testing.

## Future multi-device direction

1. Make layout responsive for phone, tablet, laptop and desktop while preserving the simple workflow.
2. Keep image processing independent from the UI so the same editing core can be reused across browsers and wrappers.
3. Add PWA metadata, icons, secure-origin hosting and an offline service worker only after the responsive interface and deployment path are verified.
4. Consider Capacitor or another maintained wrapper only if browser/PWA access is insufficient for required device integrations.
5. Keep default photo handling local. Do not add accounts, analytics, cloud image uploads or subscriptions without explicit product approval.
