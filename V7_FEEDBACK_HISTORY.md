# PEN V7 | Brad feedback traceability

All requested categories are implemented in the V6-derived source, with the limitations described below. The tests use controlled fixtures; neither live availability nor real-data predictive skill is claimed.

| Brad's V6 comment | V7 location / implementation |
|---|---|
| Uploaded filenames persist | Characterize filename receipts for fire, growth and heat; saved project retains names. Native file input is hidden behind the upload label. |
| Jan 1–Dec 31 coverage, default checked, remove date blocks | Inferred per-source calendar years and visible summary; default coverage enabled. Unrepresented years remain unknown. |
| Append post-2024 YTD only for fires | Retained existing fire-only append behavior and union of confirmed archive years. |
| Suggest fire season at half maximum P(any ignition) | Bottom of Characterize; exact calendar-day first/last strictly above threshold, editable; review/restore suggestion. |
| Acquire full-year, subset locally | Annual start/end in cfg and autoConfig; period-specific local recomputation and references; full-year hourly cache independent of season. |
| Station names and root mean square | Climate matrix axes and explanatory note. |
| Surface ownership via BLM service | Layer 1 polygon retrieval by area envelope and local point-in-polygon intersection for each loaded source. Current SMA codes, overlap/unmatched, and failure status shown. |
| Characterize-only PDF, all sources | Isolated print-to-PDF with all loaded occurrence source summaries. |
| Incidence and under-2% highlight | Ranked full-year and seasonal incidence plus matching event/non-event counts; rare values highlighted and selected-indicator incidence in metrics. |
| ROC above indicator ranking | Shared analysis layout (daily/hourly). |
| Paired annual/season AUC/Pearson/event counts | Side-by-side table and development/holdout detail; period-specific references and same holdout year. |
| Custom combination and ROC/table | Two dropdowns, apply/remove one combined indicator. Equal average of risk percentiles; included in ranking, ROC, and daily pair comparisons. |
| Preserve complementary pairs | Original V4/V6 pair engine and filters; full-year screen, optional combined score. |
| Breakpoint period next to evaluation sample | Full-year or fire-season period controls and season-specific threshold keys. Daily/hourly reference index identified. |
| Three decimal place inputs | Numeric breakpoint and matrix axis fields capped at three displayed decimal places. |
| Six optional activity bars, fixed days/events | Shared metric toggles for all fire days, large fire days, final acres, growth acres, detections, FRP; corresponding count/share tables. |
| Save breakpoints and export PDF | Archive checkbox stores frozen vector SVG charts, cuts and tables. Separate daily/hourly PDF includes corresponding saved snapshots. |
| Two daily percentile CSVs, FEE intervals | 127 ascending probabilities, full-year and seasonal exports. |
| Clarify implementation fuel model | One model is selected automatically; if all five are loaded, active model selector is clearly labelled and governs FRP and hourly implementation. |
| Hourly annual vs season | Same ranking layout, complete annual retrieval and separately computed seasonal reference. |
| Generalize ERC/FRP | Raw extrema for any downloaded ERC, BI, SC, IC, SFDI, moisture, VPD, HDWI; matching correlation and FRP capture. |
| Remove HPCT indicator display | HPCT candidates removed from displayed rankings and implementation. Internal hourly percentiles retained for crosswalk. |
| Crosswalk dropdowns | Full-day/early-hour and development/holdout selectors; one crosswalk matrix shown. |
| Hourly breakpoint and PDF/CSV exports | Shared controls, period-specific hourly percentile index and separate hourly files. |
| Implement index explanation | Daily vs hourly climate index identified; combined score exception explicitly identified. |
| Axis dialogue box placement | Primary thresholds under row/class labels, secondary thresholds under column/class labels. |
| Implement bar toggles | Same six optional metrics, two fixed metrics, tables with counts/shares. |
| Save decision levels and PDF | Archive decision checkbox, saved-rule PDF including rules, cuts, descriptions, chart, table and cell evidence. |
| Different target counts for annual/season | Counts are independently calculated for each candidate and period and shown side by side. |

## Decisions requiring review
- Reporting coverage is an assumption from valid uploaded years, per Brad's instructions. Incomplete or selective reporting invalidates zero-event assumptions.
- Combination formula was unspecified. V7 chooses an easily interpretable equal-weight risk-percentile mean, not a fitted pair probability. Existing fitted logistic comparisons are retained separately.
- Percentile references retain development/holdout protection and distinguish raw FEE CSV quantiles from risk-oriented editor percentiles. The hourly index is assembled from pooled equal-station area-hours, whereas daily extrema remain equal-station averages of station-level daily extrema. Combined scores are daily derived scores, not actual hourly data.
- BLM metadata explicitly states current surface administrative jurisdiction and not ownership/title details. The lookup does not transmit occurrence coordinates. A live BLM request and FEMS full-period request need real-browser verification.
- PDF export uses the native browser **Save as PDF** dialog, not a separate PDF library or server. Browser printing has not been tested in this environment.
- Version 6 legacy saved hourly thresholds need review because V7 explicitly changes the reference index.
