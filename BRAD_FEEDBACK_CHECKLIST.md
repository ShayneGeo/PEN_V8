# OpenFD V8 | PEN V7 final feedback checklist

Based on the supplied December 2026 “PEN V7 – Final update” feedback. All requested items have been implemented in the source; live-browser/provider acceptance testing remains necessary.

| Requested change | V8 implementation |
|---|---|
| Rename PEN to OpenFD; pencil logo | OpenFD V8 header, report names, guide, footer, save-project file name; the supplied pencil artwork is embedded. |
| FDRA name at top of every PDF | Shared report printer prefixes the selected FDRA to the report heading/title for Characterize, daily, hourly, archived decision levels and planning reports. |
| No previous FDRA’s archived breakpoint tables/charts when switching and refreshing | Archive lists and report selections are scoped to the current FDRA name and geometry fingerprint; prior area's snapshots cannot enter the new FDRA's reports. |
| Persist archived breakpoints and decision classes in Save Project | V8 project JSON saves snapshots, structured cuts, decision matrix/actions, active configuration and archive scope; older projects remain readable. |
| Broken BLM ownership intersection | Removed the live polygon intersection and its control, following the permitted fallback. Explicit ownership values supplied by a CSV still appear as reported ownership, not spatial inference. |
| Round suggested season dates to closest two weeks | Nearest 1st or 15th of month; Dec 31 retained as inclusive calendar-year end. Existing half-maximum ignition-probability calculation and manual edits retained. |
| Daily Analysis type before Target; All Days default | Selector is placed before Target in Define the fire management problem. |
| Fire Days Only sample restricted to observed ignition days | Retains only dates with ≥1 reported ignition within the FDRA from the confirmed FPA-FOD or fire CSV. ROC/AUC, Pearson r, pair evidence and breakpoint evaluation follow the selected sample; target-specific known-outcome rules still apply. |
| Disable Any Fire Day when conditional | Disabled in both selectors; switching from Any Fire Day selects Large-fire discovery day. |
| Identify analysis type above rankings and breakpoint editor | Clear All Days / Fire Days Only labels appear on both panels, active target banner and CSV exports. |
| Keep percentile distributions | Existing full-year and seasonal climate references and fixed-target holdout are independent of conditional filtering. Hourly reference method is unchanged. |
| Daily split ROC | Separate full-year and fire-season panels; same scale and responsive two-column layout. |
| Hourly same analysis type and separated ROC | Shared analysis panel and source-specific daily extrema; matched fire-date sample, two ROC panels and same references. |
| Implement same analysis type and remember prior breakpoints | Mirrored type/target/classes controls; transfer of basis, period, primary indicator and shared matching custom cuts. Cuts/matrices scoped to analysis type. |
| Default Staffing; Response reminder, not a restriction | Staffing selected on fresh start; Response reminder recommends Fire Days Only but the user can continue with All Days. |

### Verification and qualifications
- 67 automated tests pass, including the prior V1–V7 regression suite and extended standalone emulated-DOM workflow.
- The tests verify daily/hourly conditional row counts and identical percentile references, disabling Any Fire Day, separate ROC panels, decision-rule transfer, archived metadata in project JSON, and FDRA-specific archive filtering.
- Browser executable and live FEMS/FPA-FOD services were not available for integrated testing. Confirm interactive PDF printing, real downloads and real-data results during acceptance testing.
- BLM intersection was deliberately removed rather than asserting the failing upstream service is repaired. Existing ownership parser/helper regression tests remain historical; the app no longer calls the BLM feed.
- This release retains the prior real-observation, import, analysis, validation, charting, export and project workflows except for the explicitly removed intersection.
