# FlashRaw browser runtime

This directory contains the browser runtime files from **FlashRaw 0.5.3**, pinned by `tools/raw-lab/package-lock.json`. The JavaScript/WASM files are loaded only inside `raw-worker.js`; this app wrapper selects strict, single-threaded CPU rendering and refuses embedded-preview output as a sensor decode. The SIMD and scalar WASM variants support feature detection. JPEG XL DNG decoding, threading, GPU rendering and bundled worker-thread assets are not included in this first prototype.

Upstream: https://github.com/ybouane/flashraw (npm package directory: `npm`). The package is licensed MIT OR Apache-2.0; retain both license files with the redistributed runtime. Replace or remove this whole directory together with `raw-worker.js` and its build inventory entries to change decoder backends.
