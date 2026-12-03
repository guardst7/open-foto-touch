# Changelog

## 0.3.14 — 2026-12-02

- Adds a RAW quality selector with High precision (FlashRaw linear RGB half-float) and Compatibility (8-bit) rendering modes.
- Applies exposure and tonal adjustments to the linear half-float frame before conversion to the 8-bit screen/JPEG canvas. The current sharpening stage still runs after conversion.
- Remembers the selected mode on the device and stores it as an optional `rawQuality` field in version 1 recipes.
- Automatically retries the 8-bit sensor-render path if high-precision decode fails; embedded-preview fallback remains labeled.
- Caps high-precision input at 20 megapixels to limit memory pressure. Half-float adjustment rendering runs in a separate worker so the controls remain responsive.

## 0.3.13 — 2026-12-02

- Adds an initial FlashRaw-based, full-resolution sensor render for supported RAW camera files, developed in a terminable single-threaded worker.
- Keeps the existing embedded-JPEG preview as an explicitly identified fallback when sensor decoding fails.
- Includes FlashRaw 0.5.3 browser/WASM runtime and both redistribution licenses in the offline app package. This generic baseline does not reproduce Nikon Picture Control, sharpening, noise reduction or Active D-Lighting.
- Preserves the existing crop, rotation, adjustment, recipe and JPEG export flows over the decoded RAW render.

## 0.3.12 — 2026-12-01

- Added keyboard shortcuts for Undo/Redo, hold-to-compare, rotation, full screen and zoom, with a compact Shortcuts reference in the footer.
- Shortcuts defer to editable fields and dialogs, and preserve browser modifier commands.


## 0.3.11 — 2026-12-01

- Added double-tap and double-click to switch from Fit to 100% around the selected point, and back to Fit from a zoomed view.
- Rejects drags, pinches, long presses and white balance sampling as zoom gestures.


## 0.3.10 — 2026-12-01

- Added Pick white balance beside Temperature/Tint. Tap a neutral point to adjust both controls as one undoable edit; supports crop, straighten, rotation, zoom and pan.
- Rejects clipped/dark samples, supports Cancel/Escape, and respects Lock.


## 0.3.9 — 2026-12-01

- Added My presets near Tone preset: save current adjustments under a name, apply to another photo, rename or delete. Presets persist in this browser on the device.
- Applying a preset respects Lock and is a single undoable edit. Crop and rotation are excluded.


## 0.3.8 — 2026-12-01

- Added a collapsed Image analysis section with a brightness histogram and sampled clipping percentages for the whole cropped image.
- Added optional blue shadow and red highlight clipping warnings in the preview, excluded from JPEG export.


## 0.3.7 — 2026-12-01

- Added an Export JPEG dialog with filename, quality, full size, common long-edge sizes and custom sizing. Shows output dimensions, preserves aspect ratio and prevents enlargement.
- Dialog locks background scrolling and supports Cancel and Escape. Existing crop/rotation/adjustments apply to output.


## Crop edge resizing fix — 2026-12-01

- Added draggable handles on all four crop edges, larger touch targets, and aspect-preserving edge resizing. Previously only corners resized; dragging an edge could attempt to move a full-size frame.

## Crop touch fix — 2026-12-01

- Freeze background page scrolling while the crop dialog is open, contain scrolling within the dialog, and restore the previous page position on close. Touch gestures over the crop preview stay with the frame.

## 0.3.6 — 2026-12-01

- Added a compact Crop & straighten tool with corner resizing, frame movement, aspect ratios, keyboard-accessible size sliders and Apply/Cancel.
- Included crop and straighten in preview, JPEG export, recipes and Undo/Redo.


## 0.3.5 — 2026-12-01

- Added Undo and Redo for adjustment changes, tone presets, reset, image rotation and recipe loading. Continuous slider drags are grouped as one edit; history is limited to 50 in-memory states and resets when another photo opens.
- Changed the original comparison control to show the original only while pressed, restoring the current edit on release.

## 0.3.4 — 2026-12-01

- Added a **Lock** checkbox in the Adjustments heading to disable sliders, the tone preset, reset actions and recipe loading while preserving the current settings.

## 0.3.3 — 2026-12-01

- Replaced prominent manufacturer wording in the app with generic photo/camera labels, removed manufacturer names from visible camera detail strings, and retained useful fields such as MakerNote version.
- Removed the in-app explanation of the current RAW preview path while preserving RAW file processing behavior.
- Added independent collapsible photo-details and adjustment sidebars on desktop.
- Added a full-screen photo review mode with a visible exit control, Fit view on entry, and restoration of the previous zoom/pan on exit.

## 0.3.2 — 2026-12-01

- Added fit, 100%, stepped and pointer-centered zoom controls, plus pinch-to-zoom and pan gestures on touch screens.
- The preview now renders a viewport-sized crop directly from the decoded source at device-pixel resolution so users can inspect sharpening and other adjustments without allocating a huge full-image preview canvas.
- Added 90-degree left/right rotation to the preview and full-resolution JPEG export; rotation is retained in adjustment recipes.
- Kept zoom and pan as viewing controls only. Original image data remains unchanged, and the export uses the full decoded JPEG or embedded RAW preview.

## 0.3.1 — 2026-11-30

- Added standalone web app installation, branded PNG icons and install guidance.
- Added verified offline app caching, app-scoped cleanup and user-confirmed updates that preserve editing sessions until reload.
- Added phone layouts and larger touch controls.
- Added a reproducible static build and GitHub Actions deployment with automated tests.
- Retained local-only photo processing and existing JPEG/RAW-preview limitations. The prebuilt Windows installer ZIP remains 0.3.0.

## 0.3.0 — 2026-11-30

- Rebranded the application as **Open Foto Touch** with the description **Fast Photo Editor**.
- Updated browser title, metadata, visible brand lockup, favicon mark, project/package name, version, Windows shortcuts and uninstall registration.
- Renamed browser test globals to `OpenFotoTouchCore` and `OpenFotoTouch`.
- Added the new `open-foto-touch-recipe` identifier while retaining support for both earlier recipe identifiers.
- Updated the Windows installer to install/update Open Foto Touch and recognize both previous install folders (`Photo Desk Editor` and `Nikon Photo Desk`) for safe post-install cleanup.
- Added the intended GitHub remote and setup guidance; no Git push or remote repository changes were performed.
- Expanded the handoff documentation to record the free public distribution intent, minimalist product philosophy, and future responsive/PWA direction.

## 0.2.0 — 2026-11-29

- Branded predecessor as Photo Desk Editor, added recipe compatibility and a per-user Windows update/repair installer.

## 0.1.0 — 2026-11-29

- First functional embedded-preview editor prototype with JPEG export, recipe sidecars and synthetic NEF parser tests.
