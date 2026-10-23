# OWNER-EXPORT-001 — Exports and report cards

| Field | Value |
| --- | --- |
| Decision IDs | `PRODUCT_SPEC.md` row `OWNER-EXPORT-001`; list B `BP-EXPORT-GENERATE-001`, `BP-EXPORT-RETRIEVE-001`, `BP-FIN-EXPORT-001`, `BP-REPORT-CARD-ISSUE-001`, `BP-REPORT-CARD-REISSUE-001`; census LB-23 |
| Accountable | Product, privacy, security and domain owners (the owner; retention with LB-08 counsel) |
| Status | OPEN |
| Unblocks | Any downloadable artifact: report cards, CSV or spreadsheet exports, financial exports |

## Question

May the first release generate any file that leaves BrightPath, and if so for
which purpose, recipient, format, size, expiry and audit?

## Facts

- An export is an irreversible disclosure: revocation can stop future
  downloads but cannot recall bytes already delivered, printed or shared
  (`BP-EXPORT-DOWNLOAD-001`).
- Each export purpose is its own operation with a stable snapshot, limits,
  expiry, audit receipt and an honest irreversibility warning (`BP-EXPORT-001`).
- The marketing site previously promised "export any data to PDF, Excel or CSV";
  the LB-27 change removes that claim.

## Options

| Option | Consequence |
| --- | --- |
| **A. No exports at launch** | Staff read everything on screen. Printing a screen is outside system control, which staff training says plainly |
| B. Report cards only | Enable `BP-REPORT-CARD-ISSUE-001` and `-REISSUE-001`: one print-ready PDF per learner from published grades, no bulk download, audited, with the school's template. Needs the LB-07 grading policy and published grades |
| C. CSV exports for attendance and finance | Wider disclosure surface; needs format, row limits, encryption and expiry decisions |

## Recommendation

**Option A**, switching to B only if one of the school's terms ends inside the
observation window. Decide when LB-22 starts.

## Until decided

Export generation and retrieval stay disabled (`OWNER-EXPORT-001`).

## How to answer

"Exports: Option A" (or B from _date_).
