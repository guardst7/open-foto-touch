# Design — Open Foto Touch

Updated: 2026-12-02 · Describes implemented version **0.3.14**

## Purpose and principles

**Open Foto Touch — Fast Photo Editor** helps people make everyday photo corrections quickly, using a small set of controls and local file processing. The primary flow is **open a photo, adjust, then export a new JPEG or save a recipe**.

The original specialist use case is a Nikon D5100 workflow. Version 0.3.14 adds a generic sensor-derived RAW path with a High precision linear half-float mode and an 8-bit compatibility mode. It does not reproduce vendor-specific in-camera rendering; clearly distinguish full sensor output from the embedded-preview fallback.

- Preserve the exact name and tagline; favor a focused editor over feature accumulation.
- Preserve originals and make saving explicit.
- Keep photos on the device. Hosting serves application files, not a photo-upload service.
- Expose common corrections directly. Capture metadata is reference information, not editable development settings.
- Preserve the basic workflow in a browser tab or installed app, on desktop and narrow screens.
- Let users finish and save edits before applying an app update.

## Primary flows

RAW baseline: develop supported sensor data locally with recorded white balance and a generic standard tone, then layer existing adjustments on that render. Reset restores this generic render. Do not label it camera-matched or imply Nikon Picture Control, sharpening, noise reduction or Active D-Lighting has been applied. If decoding fails and a known embedded preview exists, identify it as **RAW PREVIEW**. The future fidelity target remains the original camera JPEG; see [the isolated comparisons](RAW_CAMERA_REFERENCE.md).

| Flow | Implemented behavior |
| --- | --- |
| Start | Empty photo stage with Choose photo; export, save and comparison controls are disabled until loading succeeds. |
| Open | File picker or drag/drop accepts JPEG and FlashRaw-supported RAW formats. Compatible RAW files are sensor-developed; failed sensor decoding uses an explicitly labeled embedded preview when available. The app shows decoded dimensions and available metadata. |
| Adjust | Controls update the preview. Numeric values show current adjustments; changing a control exits original-comparison mode. |
| Lock edits | Lock starts checked to protect touch users from accidental slider changes while scrolling. Uncheck it to edit; undo/redo remain explicit actions. |
| Inspect detail | Fit, 100%, stepped zoom, wheel zoom and keyboard +/- controls magnify the preview. Desktop users can drag to pan; touch users can pinch to zoom and drag to pan. The viewport is rendered from the decoded source at device-pixel resolution. |
| Rotate | Rotate left/right turns the image in 90° increments. Rotation appears in the preview and exported JPEG and is stored in new recipes. |
| Compare | Press and hold **Hold to compare** to see the original processing; release to return to the current edit. This comparison does not discard edits. |
| Undo/redo | Undo and Redo reverse the most recent adjustment, tone preset, reset, rotation or recipe load. A continuous slider drag is one history step. History is in memory, bounded to 50 edits, and resets when a different photo is opened. |
| Review full screen | Full screen hides the top bar, sidebars and footer, fits the edited photo to the screen, and leaves a small preview toolbar with an exit control. It restores the prior zoom/pan when leaving. |
| Reset | Reset edits/Reset all restore default settings. |
| Export | Export JPEG downloads `<name>_edited.jpg` at decoded source dimensions and includes the selected rotation. Sensor-developed RAW output uses the decoded frame dimensions; preview fallback uses preview dimensions. Zoom and pan do not crop the export. |
| Continue later | Save recipe downloads `<name>.rpd.json`. Reopen the source, then load the recipe to reapply settings. The recipe does not contain the photo. |
| Install | Install app invokes the browser's native prompt when available, or shows installation guidance. |
| Work offline | After Ready offline, the cached editor can reopen without a connection and edit locally selected files. |
| Update | A waiting update shows a notice. Update app asks the user to save/export before confirming a reload. Closing all app windows can also permit activation. |

There is no autosave, photo library, account, upload queue or batch workflow. Recipe filename metadata is informational; source matching is not enforced. Do not imply that a recipe preserves the image or that closing the app preserves an unsaved session.

## Information architecture and layout

The desktop interface has a top action bar, a three-column workspace and a status footer. Top-bar toggles independently hide photo details and adjustments; the preview expands into the freed space. These toggles are not shown in the stacked mobile layout.

- Left: current file, dimensions, camera information, useful additional camera data and workflow help. Displayed manufacturer names are removed; useful values such as MakerNote version remain.
- Center: photo preview, zoom, rotation, original comparison, reset and full-screen review. In-app copy uses generic RAW wording and does not describe the current internal preview path.
- Right: Light, Color and Detail adjustments, followed by reset/export actions.
- Footer: local-file privacy statement, offline readiness and editing status.

The desktop grid narrows below 1100px. Between 901px and 1200px the action bar wraps to accommodate installation controls. At **900px and below**, the workspace becomes a scrollable vertical flow: preview, adjustments, then metadata. Buttons wrap and touch controls grow. `pwa.css` owns these additions; the original desktop styles remain in `index.html`.

This describes the implemented layout, not a completed physical-device usability study. Validate file pickers, orientation changes, long filenames and export discoverability on real devices.

## Adjustments and defaults

| Control | Range/default |
| --- | --- |
| Exposure | -3 to +3 EV in 0.1 EV steps; default 0 |
| Brightness, contrast, highlights, shadows | -100 to +100; default 0 |
| Temperature, tint, saturation | -100 to +100; default 0 |
| Sharpening | 0 to 100; default 0 |
| Tone preset, currently labeled Picture Control | Standard by default; Neutral, Vivid, Monochrome, Portrait and Landscape also available |

Presets are generic appearance transforms, not Nikon-native Picture Controls. White-balance-like adjustments affect rendered pixels; they do not rewrite camera-recorded white balance or implement calibrated RAW processing.

## Visual language

The interface uses dark slate surfaces, pale text and warm amber accents. Preserve the existing aperture/crosshair brand mark across the favicon, app identity and installation icons.

| Token | Current value/use |
| --- | --- |
| Background | `#101418` |
| Panels | `#171e24`, `#1d262e` |
| Text / secondary text | `#e6edf2`, `#96a4ae` |
| Accent / lighter accent | `#e1ad62`, `#f0c98e` |
| Positive / error | `#92c7a3`, `#d88b84` |
| Typeface stack | Inter, Segoe UI, Arial, sans-serif; no font download is included |

Use amber for prominent actions and adjustment values. Reserve status colors for meaningful state and keep decorative content away from the photo stage.

## Interaction, accessibility and feedback

Use native buttons, labeled range/select controls, keyboard activation for the photo drop area and a titled install-help dialog. Footer status and an aria-live toast report operations. Controls requiring a photo remain disabled until loading succeeds. Capture metadata stays read-only and is escaped before insertion into markup.

The narrow layout targets 44px action buttons, larger slider thumbs and 16px adjustment labels/select text. Some compact desktop labels and metadata remain small. A full keyboard, screen-reader, contrast and zoom audit has not been performed; do not assume complete accessibility compliance.

Show understandable errors for unsupported inputs, decode failures, invalid recipes and export failures. Update messaging must tell users to save the recipe and export any wanted image before reload. The zoom percentage reports source-pixel scale relative to CSS pixels; 100% maps one decoded source pixel to one CSS pixel at its maximum size. On a high-DPI screen this uses multiple physical display pixels per source pixel.

## Installation and persistence expectations

The manifest uses standalone display with relative identity/start URL/scope so installation stays within the GitHub Pages project path. Chrome/Edge use a native install prompt when available. Safari installation is guided through Share > Add to Home Screen.

Ready offline describes app-file availability. Photos, recipes and sessions are not persisted by the service worker. Browser storage eviction/clearing may remove the offline copy. The separate Windows 0.3.0 ZIP is an older browser shortcut package and must not be presented as the published PWA release.

## Future decisions

Genuine RAW decoding, source-linked recipe validation, durable edit recovery, crop, batch work, native wrappers and app-store distribution are unimplemented. Rotation is a nondestructive 90° orientation operation, not a free-angle straighten tool. Add features only when they support the simple correction workflow. Establish data handling, migration and rendering behavior before adding persistent photo storage or changing the processing architecture.

See [ARCHITECTURE.md](ARCHITECTURE.md) for implementation and [DEVELOPER_HANDOFF.md](DEVELOPER_HANDOFF.md) for release evidence and next milestones.

## Crop and straighten (0.3.12)

One Crop & straighten button below Undo/Redo opens a temporary dialog. The dialog uses the available screen width with a bounded photo preview and controls below, keeping permanent sidebar space small. On touch screens, 24 CSS pixel corner hit areas support resizing; dragging inside moves the frame. Width/height sliders provide keyboard and alternate touch input. Aspect choices are Free, Original, Square, 4:3, 4:5 and 16:9. Straighten spans -15 to +15 degrees and automatically enlarges the image to cover empty corners. Apply records one undo step; Cancel/Escape discard the draft. Lock disables the tool. The crop tool preview shows source colors; the main preview shows the applied adjustments.

## Export options (0.3.12)

Both Export JPEG buttons open the same compact dialog, adding no permanent sidebar controls. Defaults are the source filename plus _edited.jpg, quality 94%, and full cropped dimensions. Users can choose 2560, 1920 or 1280 pixels on the long edge, or a custom positive integer. The dialog displays resulting width and height, preserves aspect ratio, and never enlarges. Cancel/Escape closes without exporting; Save JPEG renders and downloads the output. Background scrolling is frozen until close. Errors remain visible and allow retry. The browser decides where downloads are stored.

## Histogram and clipping warnings (0.3.12)

Image analysis is a collapsed details section under Crop & straighten, keeping its chart and controls out of the main layout until requested. The chart displays brightness (shadows left, highlights right) for the entire cropped image with current edits, regardless of viewport zoom/pan. Hold to compare updates analysis to original processing while held. Two independent, initially unchecked controls add blue overlays for pure black pixels and red overlays where any RGB channel reaches 255. These controls remain available with adjustments locked. The summary reports sampled percentages; these are rendered-image diagnostics, not RAW sensor measurements. Warnings remain active when the section is collapsed and in full-screen review until unchecked. They are not exported or stored in recipes.

## Custom presets (0.3.12)

My presets is a collapsed panel near Tone preset. Users enter a name and Save current settings, or select a saved preset and tap Apply. Selection alone does not alter the photo. The same name field supplies Rename; Delete asks for confirmation. Apply requires a photo and unlocked adjustments, and records one Undo step. Save and management remain usable while locked. Presets include light, color, tone preset and sharpening, leaving crop/rotation specific to each photo. Up to 50 presets with unique names of 1–40 characters are stored in this browser; they do not automatically synchronize between devices. Clearing site data removes them. Save a recipe for a separate backup file.

## White balance picker (0.3.12)

Pick white balance is a single button above Temperature. Unlock adjustments, activate the picker, then tap a known neutral gray or white area. The button becomes Cancel and the preview cursor becomes a crosshair. On phones activation scrolls the photo into view. A stationary tap applies Temperature/Tint together and exits; drags do not apply. Cancel/Escape, locking, or opening another photo exits. Samples that are too dark or clipped display a retry message. Strong casts may reach control limits and require fine-tuning. Monochrome prompts the user to choose a color tone preset. Undo restores the previous settings. The source sample is independent of clipping overlays and the edited display.

## Quick detail inspection (0.3.12)

Double-tap or double-click the photo in Fit view to zoom to 100% around that point; repeat from a zoomed view to return to Fit and clear pan. No permanent controls are added. Existing Fit/100%, keyboard, wheel and pinch controls remain. Blank borders do not initiate zoom. Small photos that already fit at 100% or larger show a message directing users to + for greater magnification. White balance picking owns taps while active. View changes do not enter edit history, recipes or exports.

## Keyboard shortcuts (0.3.12)

The footer Shortcuts button or ? opens a compact reference. Ctrl/Cmd+Z undoes; Ctrl/Cmd+Shift+Z or Ctrl+Y redoes. Hold B shows original processing and release returns to the edit. R rotates right, Shift+R left, F toggles full screen. +/minus zoom, 0 fits and 1 selects 100%. Arrow panning keeps its existing preview-focus requirement. Global shortcuts pause in inputs, selects, editable text, dialogs, IME composition, and while white balance picking. Buttons' existing enabled states apply. Repeating a key does not repeatedly rotate or toggle full screen. Losing app focus or hiding the document ends a B comparison.
