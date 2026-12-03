# Independent camera-processing research

This directory preserves authored implementations, synthetic regression fixtures and reproducible reference probes. It is excluded from the production build. See [findings and resume checklist](../../../docs/RAW_INDEPENDENT_NIKON.md).

The goal is independent processing code or improvements to a replaceable existing decoder, using installed Nikon software as a reference. Shipping or calling Nikon DLLs is not the application architecture.

## Run portable checks

From the repository root, `npm test` includes these JavaScript tests. No Nikon installation, Python, network connection or photos are needed. From `tools/raw-lab`, `npm test` runs the complete laboratory tests.

- `custom-tone.mjs`: legacy custom-tone parameter decoding and normalized cubic-curve evaluation.
- `builtin-picture-control.mjs`: profile identity, supported legacy layouts, default sharpness and renderer family selection. It explicitly reports pixel processing as unimplemented.
- `fixtures/`: synthetic-only native reference measurements. The committed curve subset has 4,474 samples across all 76 tested curves. Full 40,954-sample evidence remains private. No reference photographs, installed binaries or extracted vendor lookup tables are included.

The curve output is a normalized scalar, before separately determined output-range/color processing. The 578-byte custom profile payload is not the 58-byte MakerNote block in the user's NEFs. Do not apply it directly after an already tone-mapped decoder.

## Reproduce native reference probes on the research Windows machine

These optional probes invoke scoped internal helpers in separate, timeout-bounded processes. They require the exact inspected ViewNX 2 module fingerprints and installed dependencies; they refuse different binaries. They use synthetic inputs only, never open photos, never attach to ViewNX and never modify its settings. This is research tooling, not an app dependency or a general interface guarantee. `nikon-coefficient-oracle.py` captures the first 257-coefficient table generator; its full private output includes stock basis arrays and must stay outside Git.

From this directory:

```powershell
$env:OPEN_FOTO_RAW_RESEARCH_STATE = Join-Path $env:LOCALAPPDATA ("OpenFotoTouchRawLab\native-" + (Get-Date -Format 'yyyyMMdd-HHmmss'))
python native/nikon-tone-oracle.py
python native/nikon-curve-oracle.py
python native/nikon-profile-oracle.py
python native/nikon-coefficient-oracle.py
python -m unittest discover -s native -p '*_test.py'
```

Evidence requires an explicit private output directory outside the repository and `C:\Media`. Existing results are preserved; select a fresh directory to repeat a probe. Keep complete generated reports private. Probe stdout summaries contain synthetic data only. The native scripts use Python's standard library; only the optional static analysis tools below require additional packages.

## Static analysis tools

`native/inspect-nikon-pe.py` uses the standard library to read PE exports/imports. Other tools inspect RTTI, string cross-references, profile table references and bounded disassembly using `pefile` and Capstone. Install dependencies in a private virtual environment, not inside the app or repository:

```powershell
python -m venv "$env:OPEN_FOTO_RAW_RESEARCH_STATE\analysis-env"
& "$env:OPEN_FOTO_RAW_RESEARCH_STATE\analysis-env\Scripts\python.exe" -m pip install pefile==2024.8.26 capstone==5.0.7
```

Use that Python executable to run the tools. For example, pass an installed module path to `inspect-nikon-pe.py`; pass an installed module path and explicit RVA start/end to `disassemble-nikon-range.py`. Direct any generated output into the private state directory. Static tools read files without executing them. Recovered addresses and interpretations are scoped to the inspected versions.

## Rollback

No production module imports this directory, and no original file or recipe migration is involved. Revert the separate research-preservation commit to remove this directory and its documentation. Keep private evidence; do not reset or clean unrelated work. Stop the research processes to stop the experiment.
