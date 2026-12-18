# OpenFD V8 verification

Run from the repository root:

1. `python tools/build_standalone.py` rebuilds the embedded standalone from the GitHub Pages source.
2. `npm test` runs the Node built-in test suite (Node 22+ recommended).

67 automated tests passed prior to release. The original V1–V7 regression suite remains, covering acquisition parsing and retries, native hourly imports, spatial boundary parsing, station aggregation, event coverage, season/annual evidence, pair screening, hourly extrema, SFDI, percentile references, combined scores, activity summaries and matrix rules. New/extended V8 tests check:
- Daily and hourly conditional fire-day counts; reference distributions and holdout remain unchanged for a fixed target.
- Missing or unknown outcomes are not fabricated; Any Fire Day is invalid in conditional mode.
- Half-month rounding, including leap-year and end-of-year behavior.
- Shared settings and custom cuts on implementing a rule, Staffing default and Response reminder.
- Separate ROC panels, archive data in JSON, and exclusion of other FDRAs' snapshots.

The standalone smoke test executes an emulated DOM with controlled, in-memory fixtures; they are not loaded as operational data. The local Chromium executable was unavailable. Actual browser display and print dialog, service CORS, live FEMS/FPA-FOD downloads, real-data empirical results, and production GitHub Pages deployment have not been independently verified. First test a limited date range, an uploaded occurrence source, an analysis-type toggle and each required PDF report in Chrome or Edge.

The BLM intersection is intentionally removed from the user workflow. Uploaded ownership values are shown only when provided. Historical low-level BLM helper tests remain retained for regression traceability and do not indicate a live integration.
