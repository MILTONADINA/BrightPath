# OWNER-FILE-001 — Uploads and onboarding existing learner records

| Field | Value |
| --- | --- |
| Decision IDs | `PRODUCT_SPEC.md` row `OWNER-FILE-001`; list B `BP-FILE-*`; the onboarding spec gap in the draft profile (section 9) |
| Accountable | Product, security, privacy and operations owners (the owner; counsel for the import data path) |
| Status | OPEN |
| Unblocks | How the first school's existing roster gets into BrightPath; any upload |

## Question

Does the first release accept uploads, and how does the school's existing
learner roster get in?

## Facts

- No atomic requirement creates a learner record outside the admissions chain,
  and none covers bulk import (draft profile, section 9). The subset review
  (LB-06) must settle that gap first.
- D3-FILE is building the quarantine, scan and `USABLE` lifecycle for files;
  document uploads are not on that lifecycle yet, and the scanner policy is
  this decision.
- Every executable operation, including an operator-run import, needs a
  catalogue entry under ADR-007 (LB-09).

## Options

| Option | Consequence |
| --- | --- |
| **A. No portal uploads; operator-assisted roster onboarding** | The school sends its roster through a channel covered by the agreement (LB-08). The operator runs one catalogued, audited, idempotent onboarding operation server-side. Needs the new onboarding row from LB-06 |
| B. Staff type learners in one by one | No file handling at all; slow and error-prone for hundreds of learners. Also needs the onboarding row |
| C. Roster CSV upload in the portal | Through the D3-FILE lifecycle: CSV only, a size cap, a malware scan before use, purge after import. Needs the onboarding row, a scanner provider and D3-FILE ingestion |

## Recommendation

**Option A** at launch, with C as a later profile once D3-FILE ingestion and the
scanner policy exist. A avoids a browser upload path and its scanner decision
while keeping every effect catalogued and audited.

## Until decided

Private file operations stay disabled (`OWNER-FILE-001`); learners have no
supported way in, so the profile cannot activate.

## How to answer

"Files: Option A" (or B or C).
