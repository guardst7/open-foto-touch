# Synthetic reference fixture provenance

These files contain synthetic test inputs, numerical results and compact dispatch fingerprints. They contain no photos, photo metadata, photo hashes, private source paths, native binaries or extracted stock pixel lookup tables.

- `tone-normalization.json`: all 126 six-byte synthetic parameter cases and observed normalized endpoint/gamma state from `native/nikon-tone-oracle.py`.
- `curve-response.json`: all 76 curve definitions from `native/nikon-curve-oracle.py`, retaining grid indices 0,16,...,512 and every additional boundary/knot sample after the grid. This gives 4,474 response samples. The complete 40,954-sample measurement remains private. Only normalized point coordinates are retained in the field inherited as `normalizedPointsAndTangents`; tangent values were deliberately omitted from this curated fixture.
- `profile-dispatch.json`: complete output-sequence SHA-256 fingerprints over all 65,536 unsigned IDs for each tested mode/layout, plus the 20 synthetic initialized default states from `native/nikon-profile-oracle.py`. Dispatch output is encoded as one byte of result+1; stock-index output as one byte of the result. These are fingerprints of synthetic classifications, not photo hashes.

The pinned native module fingerprints are in the reference probe source and the findings report. The mathematical curve evaluator is checked with absolute tolerance 1e-12, and with a shared comparison rounding rule at 8/16 bits. That quantizer is not asserted to match Nikon export encoding. The fixture files are deterministic regression evidence, not proof of full camera rendering fidelity.
