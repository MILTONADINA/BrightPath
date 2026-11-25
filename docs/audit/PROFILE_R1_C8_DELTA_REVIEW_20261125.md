# PROFILE-R1 / C-8 - PRODUCT_SPEC acceptance-criterion delta review (2026-11-25)

Read-only review. One file was written: this report. No record, profile, spec,
register or digest was edited.

Question: the two LB-06 review records (first record and K14) and their
reconciliation were produced on `docs/product/PRODUCT_SPEC.md` at `fd62df7961`.
Dev bytes have moved since. Which acceptance-criterion IDs changed, which of
them do those three records cite, and could any recorded verdict be affected?

## 0. Method and binding

Baseline `fd62df7961`, target `origin/dev` (`9a386a125e`, the branch head this
review ran on).

```
$ git diff --stat fd62df7961 origin/dev -- docs/product/PRODUCT_SPEC.md
1 file changed, 203 insertions(+), 201 deletions(-)
```

Spec digests of the three inputs:

```
$ git show fd62df7961:docs/product/PRODUCT_SPEC.md | shasum -a 256
34bd6adf9b2470617b2b06a28718eac0a449432e771cd4138cc54f79e86957a2  -
$ git show origin/dev:docs/product/PRODUCT_SPEC.md | shasum -a 256
04193ec098f1e8f5c3773596fa8ed0f18870873adf18d07e7d00dbce00b2a5c9  -
```

Binding check, and one finding that the task statement overstates:

- K14 declares `inputs[R2].sha256 = 34bd6adf9b2470617b2b06a28718eac0a449432e771cd4138cc54f79e86957a2` and the reconciliation declares
  `inputs[R2].sha256 = 34bd6adf9b2470617b2b06a28718eac0a449432e771cd4138cc54f79e86957a2`; both equal the `fd62df7961` digest above, so
  those two are bound to this baseline exactly.
- The first record declares `inputs.product_spec.sha256 = c9c430cdbc8f678051d47d51f740d38650213de0cd684e0aaedaa8e7bc978665` at
  `review_base_commit 91176a9637c9c1a24c9429ef6d8fcf441db8af48` - a *different*
  baseline from the one the task names. The comparison is still valid for its
  citations: all 320 of its `ac_fit_*` entries whose `ac_id` exists in the spec
  carry `text` byte-identical to the `fd62df7961` bytes (whitespace-normalised),
  and all 26 changed-and-cited IDs below match `fd62df7961` exactly. No cited AC
  text differs between 91176a963 and fd62df7961; the digest difference lies
  elsewhere in the file.

Unit of comparison: the 1340 `### Acceptance <ID>` blocks (IDs are 1:1 with
blocks, 1340 in both revisions, none added or removed) plus the 13 global
criteria table rows `BP-GLOBAL-AC-001..013`. The global rows are unchanged, so
the per-requirement `AC-001..AC-013` applicability cells in all three records
(which are global criteria, not spec AC IDs - all 346 reconciliation cells'
`register_current` equals the register's `BP_GLOBAL_AC_<n>` column) are outside
this delta entirely.

Citation extraction from the three JSON files: full IDs (`BP-...-AC-NNN`), prose
forms (`AC 0154-R01`) and trace forms (`0154-R01-AC-001`), each resolved against
the spec ID set. 343 distinct spec AC IDs are cited: the first record's `ac_fit`
list alone covers all 343, the reconciliation names 146 of them, and K14 names 4
(K14 records applicability through the global AC cells instead, which are
unchanged).

The diff is not confined to acceptance text. Its 203 insertions / 201 deletions
decompose as 96 acceptance-criterion bodies, 73 of their `Acceptance:` trace
mirrors, 20 Scenario-block prose lines, 12 requirement outcome sentences and one
inserted two-line paragraph. Only the first two categories are AC text.

## 1. Every acceptance-criterion ID whose text changed

96 IDs changed between `fd62df7961` and dev; 0 IDs were added or
removed. 26 of the 96 are cited by at least one of the three
records; 70 are cited by none.

| # | AC ID | owner requirement (dev text) | cited by a record |
|---|---|---|---|
| 1 | `BP-BLUEPRINT-0003-AC-001` | - | no |
| 2 | `BP-BLUEPRINT-0010-R01-AC-001` | BP-FILE-TRANSFER-001 | no |
| 3 | `BP-BLUEPRINT-0010-R02-AC-001` | BP-FILE-REVOCATION-BOUNDARY-001 | yes |
| 4 | `BP-BLUEPRINT-0017-AC-001` | - | no |
| 5 | `BP-BLUEPRINT-0024-AC-001` | - | no |
| 6 | `BP-BLUEPRINT-0025-R01-AC-001` | BP-RELEASE-TRUST-001 | yes |
| 7 | `BP-BLUEPRINT-0032-AC-001` | - | no |
| 8 | `BP-BLUEPRINT-0082-R01-AC-001` | BP-PAGE-COMPLETENESS-001 | yes |
| 9 | `BP-BLUEPRINT-0082-R02-AC-001` | BP-REPORT-VIEW-001 | yes |
| 10 | `BP-BLUEPRINT-0111-R01-AC-001` | BP-GUARDIAN-LINK-001 | no |
| 11 | `BP-BLUEPRINT-0111-R02-AC-001` | BP-PAYER-LINK-001 | no |
| 12 | `BP-BLUEPRINT-0120-R01-AC-001` | BP-SESSION-REFRESH-001 | yes |
| 13 | `BP-BLUEPRINT-0122-AC-001` | - | no |
| 14 | `BP-BLUEPRINT-0142-AC-001` | - | no |
| 15 | `BP-BLUEPRINT-0145-R01-AC-001` | BP-IDENTITY-PASSWORD-001 | yes |
| 16 | `BP-BLUEPRINT-0154-R01-AC-001` | BP-SESSION-REVOKE-001 | yes |
| 17 | `BP-BLUEPRINT-0171-AC-001` | - | no |
| 18 | `BP-BLUEPRINT-0189-R01-AC-001` | BP-OPS-SIGNAL-001 | yes |
| 19 | `BP-BLUEPRINT-0212-R01-AC-001` | BP-PROGRESSION-GRADUATE-001 | no |
| 20 | `BP-BLUEPRINT-0213-R01-AC-001` | BP-PROGRESSION-WITHDRAW-001 | yes |
| 21 | `BP-BLUEPRINT-0308-R01-AC-001` | BP-OFFLINE-PRELOAD-001 | no |
| 22 | `BP-BLUEPRINT-0308-R02-AC-001` | BP-OFFLINE-REPAIR-001 | no |
| 23 | `BP-BLUEPRINT-0334-R01-AC-001` | BP-RELEASE-MANIFEST-001 | yes |
| 24 | `BP-BLUEPRINT-0334-R02-AC-001` | BP-RELEASE-TRUST-001 | yes |
| 25 | `BP-BLUEPRINT-0336-R01-AC-001` | BP-RELEASE-ACTIVATION-001 | yes |
| 26 | `BP-BLUEPRINT-0336-R02-AC-001` | BP-RELEASE-OPERATIONS-001 | yes |
| 27 | `BP-BLUEPRINT-0336-R03-AC-001` | BP-RELEASE-RECOVERY-001 | yes |
| 28 | `BP-BLUEPRINT-0351-R01-AC-001` | BP-ACADEMIC-LEVEL-001 | yes |
| 29 | `BP-BLUEPRINT-0351-R02-AC-001` | BP-ACADEMIC-SUBJECT-001 | yes |
| 30 | `BP-BLUEPRINT-0351-R03-AC-001` | BP-ACADEMIC-CALENDAR-001 | yes |
| 31 | `BP-BLUEPRINT-0352-R01-AC-001` | BP-PROGRESSION-PROMOTE-001 | no |
| 32 | `BP-BLUEPRINT-0352-R02-AC-001` | BP-PROGRESSION-REPEAT-001 | no |
| 33 | `BP-BLUEPRINT-0352-R03-AC-001` | BP-PROGRESSION-GRADUATE-001 | no |
| 34 | `BP-BLUEPRINT-0356-R01-AC-001` | BP-RELEASE-OPERATIONS-001 | yes |
| 35 | `BP-BLUEPRINT-0364-R01-AC-001` | BP-ERROR-CONTRACT-001 | yes |
| 36 | `BP-BLUEPRINT-0383-AC-001` | - | no |
| 37 | `BP-BLUEPRINT-0384-R01-AC-001` | BP-RELEASE-TCB-001 | yes |
| 38 | `BP-BLUEPRINT-0384-R02-AC-001` | BP-RELEASE-TRUST-001 | yes |
| 39 | `BP-BLUEPRINT-0385-R01-AC-001` | BP-RELEASE-OPERATIONS-001 | yes |
| 40 | `BP-BLUEPRINT-0385-R02-AC-001` | BP-RELEASE-ACTIVATION-001 | yes |
| 41 | `BP-BLUEPRINT-0390-AC-001` | BP-ERROR-CONTRACT-001 | yes |
| 42 | `BP-BLUEPRINT-0394-AC-001` | BP-PAGE-COMPLETENESS-001 | yes |
| 43 | `BP-BLUEPRINT-0396-R01-AC-001` | BP-EXPORT-GENERATE-001 | no |
| 44 | `BP-BLUEPRINT-0396-R02-AC-001` | BP-EXPORT-RETRIEVE-001 | no |
| 45 | `BP-BLUEPRINT-0400-AC-001` | BP-FILE-CONFIRM-001 | no |
| 46 | `BP-BLUEPRINT-0407-R01-AC-001` | BP-OFFLINE-INTENT-001 | no |
| 47 | `BP-BLUEPRINT-0407-R02-AC-001` | BP-OFFLINE-SEND-001 | no |
| 48 | `BP-BLUEPRINT-0410-AC-001` | BP-EVENT-FEED-READ-001 | no |
| 49 | `BP-BLUEPRINT-0424-AC-001` | - | no |
| 50 | `BP-BLUEPRINT-0428-AC-001` | - | no |
| 51 | `BP-BLUEPRINT-0434-CONSENT-AC-001` | - | no |
| 52 | `BP-BLUEPRINT-0436-AC-001` | - | no |
| 53 | `BP-BLUEPRINT-0445-AC-001` | - | no |
| 54 | `BP-BLUEPRINT-0446-AC-001` | - | no |
| 55 | `BP-BLUEPRINT-0447-AC-001` | - | no |
| 56 | `BP-BLUEPRINT-0457-AC-001` | - | no |
| 57 | `BP-BLUEPRINT-0459-AC-001` | - | no |
| 58 | `BP-BLUEPRINT-0462-AC-001` | - | no |
| 59 | `BP-BLUEPRINT-0463-AC-001` | BP-OPS-SIGNAL-001 | yes |
| 60 | `BP-BLUEPRINT-0487-AC-001` | - | no |
| 61 | `BP-BLUEPRINT-0497-AC-001` | - | no |
| 62 | `BP-BLUEPRINT-0500-AC-001` | - | no |
| 63 | `BP-BLUEPRINT-0502-AC-001` | - | no |
| 64 | `BP-BLUEPRINT-0504-AC-001` | - | no |
| 65 | `BP-BLUEPRINT-0508-ADD-AC-001` | - | no |
| 66 | `BP-BLUEPRINT-0508-CORRECT-AC-001` | - | no |
| 67 | `BP-BLUEPRINT-0508-DROP-AC-001` | - | no |
| 68 | `BP-BLUEPRINT-0508-SWAP-AC-001` | - | no |
| 69 | `BP-BLUEPRINT-0508-WITHDRAW-AC-001` | - | no |
| 70 | `BP-BLUEPRINT-0520-AC-001` | - | no |
| 71 | `BP-BLUEPRINT-0583-AC-001` | - | no |
| 72 | `BP-BLUEPRINT-0586-AC-001` | - | no |
| 73 | `BP-BLUEPRINT-0673-R01-AC-001` | BP-OFFLINE-PRELOAD-001 | no |
| 74 | `BP-BLUEPRINT-0673-R02-AC-001` | BP-OFFLINE-INTENT-001 | no |
| 75 | `BP-BLUEPRINT-0674-AC-001` | BP-OFFLINE-PRELOAD-001 | no |
| 76 | `BP-BLUEPRINT-0698-AC-001` | - | no |
| 77 | `BP-BLUEPRINT-0708-AC-001` | - | no |
| 78 | `BP-BLUEPRINT-0709-AC-001` | - | no |
| 79 | `BP-BLUEPRINT-0721-AC-001` | - | no |
| 80 | `BP-COMMS-LOCALIZATION-AC-001` | - | no |
| 81 | `BP-COMMS-TELEMETRY-BOUNDARY-AC-001` | - | no |
| 82 | `BP-COMMS-VERIFICATION-AC-001` | - | no |
| 83 | `BP-COUNTRY-PROFILE-EVIDENCE-AC-001` | - | no |
| 84 | `BP-EMPLOYMENT-LEAVE-AC-001` | - | no |
| 85 | `BP-EMPLOYMENT-PERFORMANCE-AC-001` | - | no |
| 86 | `BP-EMPLOYMENT-PERFORMANCE-AC-002` | - | no |
| 87 | `BP-JOURNEY-RESEARCH-AC-001` | - | no |
| 88 | `BP-LOCALE-CONTACT-AC-001` | - | no |
| 89 | `BP-LOCALE-DEMOGRAPHICS-AC-001` | - | no |
| 90 | `BP-NATIVE-PROVIDER-CUSTODY-AC-001` | - | no |
| 91 | `BP-RECRUITMENT-ASSESSMENT-RIGHTS-AC-001` | - | no |
| 92 | `BP-UX-ACCESSIBILITY-AC-001` | - | no |
| 93 | `BP-UX-DESIGN-RELEASE-GATES-AC-001` | - | no |
| 94 | `BP-UX-FORM-INPUT-AC-001` | - | no |
| 95 | `BP-UX-LOCALE-RENDERING-AC-001` | - | no |
| 96 | `BP-UX-WORKFLOW-SURFACE-AC-001` | - | no |

Machine-checkable form (same list, one per line):

```
BP-BLUEPRINT-0003-AC-001
BP-BLUEPRINT-0010-R01-AC-001
BP-BLUEPRINT-0010-R02-AC-001
BP-BLUEPRINT-0017-AC-001
BP-BLUEPRINT-0024-AC-001
BP-BLUEPRINT-0025-R01-AC-001
BP-BLUEPRINT-0032-AC-001
BP-BLUEPRINT-0082-R01-AC-001
BP-BLUEPRINT-0082-R02-AC-001
BP-BLUEPRINT-0111-R01-AC-001
BP-BLUEPRINT-0111-R02-AC-001
BP-BLUEPRINT-0120-R01-AC-001
BP-BLUEPRINT-0122-AC-001
BP-BLUEPRINT-0142-AC-001
BP-BLUEPRINT-0145-R01-AC-001
BP-BLUEPRINT-0154-R01-AC-001
BP-BLUEPRINT-0171-AC-001
BP-BLUEPRINT-0189-R01-AC-001
BP-BLUEPRINT-0212-R01-AC-001
BP-BLUEPRINT-0213-R01-AC-001
BP-BLUEPRINT-0308-R01-AC-001
BP-BLUEPRINT-0308-R02-AC-001
BP-BLUEPRINT-0334-R01-AC-001
BP-BLUEPRINT-0334-R02-AC-001
BP-BLUEPRINT-0336-R01-AC-001
BP-BLUEPRINT-0336-R02-AC-001
BP-BLUEPRINT-0336-R03-AC-001
BP-BLUEPRINT-0351-R01-AC-001
BP-BLUEPRINT-0351-R02-AC-001
BP-BLUEPRINT-0351-R03-AC-001
BP-BLUEPRINT-0352-R01-AC-001
BP-BLUEPRINT-0352-R02-AC-001
BP-BLUEPRINT-0352-R03-AC-001
BP-BLUEPRINT-0356-R01-AC-001
BP-BLUEPRINT-0364-R01-AC-001
BP-BLUEPRINT-0383-AC-001
BP-BLUEPRINT-0384-R01-AC-001
BP-BLUEPRINT-0384-R02-AC-001
BP-BLUEPRINT-0385-R01-AC-001
BP-BLUEPRINT-0385-R02-AC-001
BP-BLUEPRINT-0390-AC-001
BP-BLUEPRINT-0394-AC-001
BP-BLUEPRINT-0396-R01-AC-001
BP-BLUEPRINT-0396-R02-AC-001
BP-BLUEPRINT-0400-AC-001
BP-BLUEPRINT-0407-R01-AC-001
BP-BLUEPRINT-0407-R02-AC-001
BP-BLUEPRINT-0410-AC-001
BP-BLUEPRINT-0424-AC-001
BP-BLUEPRINT-0428-AC-001
BP-BLUEPRINT-0434-CONSENT-AC-001
BP-BLUEPRINT-0436-AC-001
BP-BLUEPRINT-0445-AC-001
BP-BLUEPRINT-0446-AC-001
BP-BLUEPRINT-0447-AC-001
BP-BLUEPRINT-0457-AC-001
BP-BLUEPRINT-0459-AC-001
BP-BLUEPRINT-0462-AC-001
BP-BLUEPRINT-0463-AC-001
BP-BLUEPRINT-0487-AC-001
BP-BLUEPRINT-0497-AC-001
BP-BLUEPRINT-0500-AC-001
BP-BLUEPRINT-0502-AC-001
BP-BLUEPRINT-0504-AC-001
BP-BLUEPRINT-0508-ADD-AC-001
BP-BLUEPRINT-0508-CORRECT-AC-001
BP-BLUEPRINT-0508-DROP-AC-001
BP-BLUEPRINT-0508-SWAP-AC-001
BP-BLUEPRINT-0508-WITHDRAW-AC-001
BP-BLUEPRINT-0520-AC-001
BP-BLUEPRINT-0583-AC-001
BP-BLUEPRINT-0586-AC-001
BP-BLUEPRINT-0673-R01-AC-001
BP-BLUEPRINT-0673-R02-AC-001
BP-BLUEPRINT-0674-AC-001
BP-BLUEPRINT-0698-AC-001
BP-BLUEPRINT-0708-AC-001
BP-BLUEPRINT-0709-AC-001
BP-BLUEPRINT-0721-AC-001
BP-COMMS-LOCALIZATION-AC-001
BP-COMMS-TELEMETRY-BOUNDARY-AC-001
BP-COMMS-VERIFICATION-AC-001
BP-COUNTRY-PROFILE-EVIDENCE-AC-001
BP-EMPLOYMENT-LEAVE-AC-001
BP-EMPLOYMENT-PERFORMANCE-AC-001
BP-EMPLOYMENT-PERFORMANCE-AC-002
BP-JOURNEY-RESEARCH-AC-001
BP-LOCALE-CONTACT-AC-001
BP-LOCALE-DEMOGRAPHICS-AC-001
BP-NATIVE-PROVIDER-CUSTODY-AC-001
BP-RECRUITMENT-ASSESSMENT-RIGHTS-AC-001
BP-UX-ACCESSIBILITY-AC-001
BP-UX-DESIGN-RELEASE-GATES-AC-001
BP-UX-FORM-INPUT-AC-001
BP-UX-LOCALE-RENDERING-AC-001
BP-UX-WORKFLOW-SURFACE-AC-001
```

## 2. Intersection: cited and changed

### 2.1 Classification rule used here

- `WORDING_ONLY` - every testable predicate survives verbatim; only framing,
  examples or ordering moved.
- `NARROWED` - the criterion admits fewer implementations: a condition, case or
  prohibition is added or strengthened and nothing is removed ("stricter").
- `WIDENED` - the criterion reaches or permits more: a condition is removed or
  relaxed, a new permission or actor is introduced, or the subject scope grows
  ("more scope or weaker").
- `MEANING_CHANGED` - the object or the kind of assertion changes, or the two
  directions appear at once. Used whenever the previous three do not clearly
  apply, per the brief's adversarial default.

Verdict question, per ID: could the row verdict recorded for the requirement that
cites it change if the same reviewer re-read dev's text? R1's controls carry no
verdict field (the reconciliation records them as NOT_COMPARABLE), so for a
control AC the only verdict-shaped value is its `fit`.

### 2.2 Summary

| AC ID | owner | R1 fit / citing row and verdict | class | verdict could change |
|---|---|---|---|---|
| `BP-BLUEPRINT-0010-R02-AC-001` | BP-FILE-REVOCATION-BOUNDARY-001 | FIT / control | NARROWED | no |
| `BP-BLUEPRINT-0025-R01-AC-001` | BP-RELEASE-TRUST-001 | FIT / control | NARROWED | no |
| `BP-BLUEPRINT-0082-R01-AC-001` | BP-PAGE-COMPLETENESS-001 | FIT / control | NARROWED | no |
| `BP-BLUEPRINT-0082-R02-AC-001` | BP-REPORT-VIEW-001 | FIT / row 43 BP-REPORT-VIEW-001 = ACCEPT_WITH_CHANGES | NARROWED | no |
| `BP-BLUEPRINT-0120-R01-AC-001` | BP-SESSION-REFRESH-001 | FIT / row 8 BP-SESSION-REFRESH-001 = ACCEPT_WITH_CHANGES | NARROWED | no |
| `BP-BLUEPRINT-0145-R01-AC-001` | BP-IDENTITY-PASSWORD-001 | FIT / row 5 BP-IDENTITY-PASSWORD-001 = ACCEPT_WITH_CHANGES | NARROWED | no |
| `BP-BLUEPRINT-0154-R01-AC-001` | BP-SESSION-REVOKE-001 | PARTIAL / row 9 BP-SESSION-REVOKE-001 = ACCEPT_WITH_CHANGES | WIDENED | no |
| `BP-BLUEPRINT-0189-R01-AC-001` | BP-OPS-SIGNAL-001 | FIT / row 46 BP-OPS-SIGNAL-001 = ACCEPT_WITH_CHANGES | NARROWED | no |
| `BP-BLUEPRINT-0213-R01-AC-001` | BP-PROGRESSION-WITHDRAW-001 | PARTIAL / row 22 BP-PROGRESSION-WITHDRAW-001 = ACCEPT_WITH_CHANGES | NARROWED | no |
| `BP-BLUEPRINT-0334-R01-AC-001` | BP-RELEASE-MANIFEST-001 | FIT / control | NARROWED | no |
| `BP-BLUEPRINT-0334-R02-AC-001` | BP-RELEASE-TRUST-001 | FIT / control | NARROWED | no |
| `BP-BLUEPRINT-0336-R01-AC-001` | BP-RELEASE-ACTIVATION-001 | FIT / control | NARROWED | no |
| `BP-BLUEPRINT-0336-R02-AC-001` | BP-RELEASE-OPERATIONS-001 | FIT / control | NARROWED | no |
| `BP-BLUEPRINT-0336-R03-AC-001` | BP-RELEASE-RECOVERY-001 | FIT / control | NARROWED | no |
| `BP-BLUEPRINT-0351-R01-AC-001` | BP-ACADEMIC-LEVEL-001 | FIT / row 16 BP-ACADEMIC-LEVEL-001 = ACCEPT | WORDING_ONLY | no |
| `BP-BLUEPRINT-0351-R02-AC-001` | BP-ACADEMIC-SUBJECT-001 | FIT / row 17 BP-ACADEMIC-SUBJECT-001 = ACCEPT | WORDING_ONLY | no |
| `BP-BLUEPRINT-0351-R03-AC-001` | BP-ACADEMIC-CALENDAR-001 | FIT / row 15 BP-ACADEMIC-CALENDAR-001 = ACCEPT_WITH_CHANGES | WORDING_ONLY | no |
| `BP-BLUEPRINT-0356-R01-AC-001` | BP-RELEASE-OPERATIONS-001 | FIT / control | NARROWED | no |
| `BP-BLUEPRINT-0364-R01-AC-001` | BP-ERROR-CONTRACT-001 | PARTIAL / control | NARROWED | no |
| `BP-BLUEPRINT-0384-R01-AC-001` | BP-RELEASE-TCB-001 | FIT / control | NARROWED | no |
| `BP-BLUEPRINT-0384-R02-AC-001` | BP-RELEASE-TRUST-001 | FIT / control | NARROWED | no |
| `BP-BLUEPRINT-0385-R01-AC-001` | BP-RELEASE-OPERATIONS-001 | FIT / control | NARROWED | no |
| `BP-BLUEPRINT-0385-R02-AC-001` | BP-RELEASE-ACTIVATION-001 | FIT / control | NARROWED | no |
| `BP-BLUEPRINT-0390-AC-001` | BP-ERROR-CONTRACT-001 | PARTIAL / control | NARROWED | no |
| `BP-BLUEPRINT-0394-AC-001` | BP-PAGE-COMPLETENESS-001 | FIT / control | NARROWED | no |
| `BP-BLUEPRINT-0463-AC-001` | BP-OPS-SIGNAL-001 | MISFIT / row 46 BP-OPS-SIGNAL-001 = ACCEPT_WITH_CHANGES | NARROWED | no |

Classes: NARROWED 22, WIDENED 1, WORDING_ONLY 3.

### 2.3 The 26 cited-and-changed IDs, with old and new text

Each pair is quoted from `git show fd62df7961:docs/product/PRODUCT_SPEC.md` and
`git show origin/dev:docs/product/PRODUCT_SPEC.md`; the check in section 5
asserts both lines are present verbatim at those revisions.

#### 2.3.1 `BP-BLUEPRINT-0010-R02-AC-001`

- Owner requirement: `BP-FILE-REVOCATION-BOUNDARY-001`
- Cited in: first record (`ac_fit` text)
- First-record fit: `FIT` (control)
- Citing row: none (control-text AC; controls carry no verdict)
- Classification: **NARROWED**
- Why: A prohibition is prefixed to an unchanged test (no client may call PostgREST, business RPCs, Edge Functions, Realtime, table/list Storage APIs or Prisma). Nothing is removed or relaxed. This is the bpfix4 span text recorded as item 1 of FIRST_SCHOOL_PORTAL_V1_AC_CORRECTIONS_20261108.md.
- Verdict effect: None. The first record holds this as a control AC (fit FIT) and controls carry no verdict field; the added prohibition is testable on the portal client, so FIT stands.

Old (`fd62df7961`):

> BP-BLUEPRINT-0010-R02-AC-001 (owner BP-FILE-REVOCATION-BOUNDARY-001): Change object/purpose/scope or call Storage listing with an issued byte URL: deny; revoke a proxy stream and stop at its next declared boundary without claiming delivered bytes recalled.

New (`origin/dev`):

> BP-BLUEPRINT-0010-R02-AC-001 (owner BP-FILE-REVOCATION-BOUNDARY-001): No client calls Supabase PostgREST, business RPCs, Edge Functions, Realtime, table/list Storage APIs or Prisma; change object/purpose/scope or call Storage listing with an issued byte URL: deny; revoke a proxy stream and stop at its next declared boundary without claiming delivered bytes recalled.

#### 2.3.2 `BP-BLUEPRINT-0025-R01-AC-001`

- Owner requirement: `BP-RELEASE-TRUST-001`
- Cited in: first record (`ac_fit` text)
- First-record fit: `FIT` (control)
- Citing row: none (control-text AC; controls carry no verdict)
- Classification: **NARROWED**
- Why: A second failing case is added: a short-lived branch outside feature/* (including fix/* and chore/*) must fail branch admission. The original ancestry test is untouched.
- Verdict effect: None. Control AC, fit FIT, no row cites it for a verdict; the added case matches the branch topology the same spec now states in prose at the BP-RELEASE-TCB-001 section.

Old (`fd62df7961`):

> BP-BLUEPRINT-0025-R01-AC-001 (owner BP-RELEASE-TRUST-001): A release with correct binaries but broken dev-to-main merge ancestry or missing main-to-dev reconciliation must fail provenance admission.

New (`origin/dev`):

> BP-BLUEPRINT-0025-R01-AC-001 (owner BP-RELEASE-TRUST-001): A release with correct binaries but broken dev-to-main merge ancestry or missing main-to-dev reconciliation must fail provenance admission. A short-lived branch outside feature/* (including fix/* and chore/*) must fail branch admission.

#### 2.3.3 `BP-BLUEPRINT-0082-R01-AC-001`

- Owner requirement: `BP-PAGE-COMPLETENESS-001`
- Cited in: first record (`ac_fit` text)
- First-record fit: `FIT` (control)
- Citing row: none (control-text AC; controls carry no verdict)
- Classification: **NARROWED**
- Why: The set of fields a listing must not leak grows from 'unauthorized totals' to 'unauthorized counts, totals, aggregates, existence and sort keys'. Additive only.
- Verdict effect: None. Control AC, fit FIT.

Old (`fd62df7961`):

> BP-BLUEPRINT-0082-R01-AC-001 (owner BP-PAGE-COMPLETENESS-001): Request more than two pages with foreign resources and concurrent scope changes: enforce bounded stable scoped cursors, omit unauthorized totals and distinguish live traversal from complete snapshot.

New (`origin/dev`):

> BP-BLUEPRINT-0082-R01-AC-001 (owner BP-PAGE-COMPLETENESS-001): Request more than two pages with foreign resources and concurrent scope changes: enforce bounded stable scoped cursors, omit unauthorized counts, totals, aggregates, existence and sort keys, and distinguish live traversal from complete snapshot.

#### 2.3.4 `BP-BLUEPRINT-0082-R02-AC-001`

- Owner requirement: `BP-REPORT-VIEW-001`
- Cited in: first record (`ac_fit` text)
- First-record fit: `FIT` (list-A)
- Citing row: 43 `BP-REPORT-VIEW-001` = ACCEPT_WITH_CHANGES
- Classification: **NARROWED**
- Why: Same added field categories as R01 (shared text).
- Verdict effect: None. The only row citing it is row 43 BP-REPORT-VIEW-001 (ACCEPT_WITH_CHANGES), whose verdict_reason and objections rest on ACs 0501-FRESH013-AC-001 and 0511-REPORT-AC-001, not on this one; a stricter listing rule cannot move that verdict.

Old (`fd62df7961`):

> BP-BLUEPRINT-0082-R02-AC-001 (owner BP-REPORT-VIEW-001): Request more than two pages with foreign resources and concurrent scope changes: enforce bounded stable scoped cursors, omit unauthorized totals and distinguish live traversal from complete snapshot.

New (`origin/dev`):

> BP-BLUEPRINT-0082-R02-AC-001 (owner BP-REPORT-VIEW-001): Request more than two pages with foreign resources and concurrent scope changes: enforce bounded stable scoped cursors, omit unauthorized counts, totals, aggregates, existence and sort keys, and distinguish live traversal from complete snapshot.

#### 2.3.5 `BP-BLUEPRINT-0120-R01-AC-001`

- Owner requirement: `BP-SESSION-REFRESH-001`
- Cited in: first record (`ac_fit` text)
- First-record fit: `FIT` (list-A)
- Citing row: 8 `BP-SESSION-REFRESH-001` = ACCEPT_WITH_CHANGES
- Classification: **NARROWED**
- Why: A failure-path obligation is appended: a failed provider refresh or persistence step must not create two live sessions or destroy the last known recoverable session. The race/swap obligations remain.
- Verdict effect: None. The citing row is row 8 BP-SESSION-REFRESH-001 (ACCEPT_WITH_CHANGES) whose stated reason is the native-only clauses on ACs 0123-R01 and 0419-FRESH006-AC-002; the appended clause is testable on the BFF path and does not weaken any objection.

Old (`fd62df7961`):

> BP-BLUEPRINT-0120-R01-AC-001 (owner BP-SESSION-REFRESH-001): Race refresh and revoke on separate instances; failure/ambiguity cannot create two successors or authenticate old handle, and encrypted rows cannot be swapped across scope/generation.

New (`origin/dev`):

> BP-BLUEPRINT-0120-R01-AC-001 (owner BP-SESSION-REFRESH-001): Race refresh and revoke on separate instances; failure/ambiguity cannot create two successors or authenticate old handle, and encrypted rows cannot be swapped across scope/generation; a failed provider refresh or persistence step must not create two live sessions or destroy the last known recoverable session.

#### 2.3.6 `BP-BLUEPRINT-0145-R01-AC-001`

- Owner requirement: `BP-IDENTITY-PASSWORD-001`
- Cited in: first record (`ac_fit` text)
- First-record fit: `FIT` (list-A)
- Citing row: 5 `BP-IDENTITY-PASSWORD-001` = ACCEPT_WITH_CHANGES
- Classification: **NARROWED**
- Why: One conditional obligation is appended: reject known-compromised values where supported. The paste/Unicode/length obligations are unchanged.
- Verdict effect: None. Row 5 BP-IDENTITY-PASSWORD-001 (ACCEPT_WITH_CHANGES) rests on ACs 0104-R01 and 0144-R01; the appended clause is conditional on provider support and adds no subject the profile lacks.

Old (`fd62df7961`):

> BP-BLUEPRINT-0145-R01-AC-001 (owner BP-IDENTITY-PASSWORD-001): Test password-manager paste, Unicode and length boundaries against selected provider policy; truncation/logging or invented composition enforcement fails the ceremony.

New (`origin/dev`):

> BP-BLUEPRINT-0145-R01-AC-001 (owner BP-IDENTITY-PASSWORD-001): Test password-manager paste, Unicode and length boundaries against selected provider policy; truncation/logging or invented composition enforcement fails the ceremony; reject known-compromised values where supported.

#### 2.3.7 `BP-BLUEPRINT-0154-R01-AC-001`

- Owner requirement: `BP-SESSION-REVOKE-001`
- Cited in: first record (`ac_fit` text), K14 record, reconciliation (`first_fit.partial_or_misfit_ids`)
- First-record fit: `PARTIAL` (list-A); note: session listing is disabled BP-SESSION-LIST-001; offline reconciliation has no subject; the 'next principal cannot access unsynced work' clause has a live subject until LB-18 is evidenced (stored queue entries) and afterwards remains as an absence test
- Citing row: 9 `BP-SESSION-REVOKE-001` = ACCEPT_WITH_CHANGES
- Classification: **WIDENED**
- Why: The clause set changes kind, not only degree: a new positive permission is granted to an actor the base text never named ('a separately authorized security actor may revoke the necessary scope with reason and audit'), bounded by a new prohibition ('cannot inspect raw credentials'). The base text asserted only privacy-safe listing and revoke-one/all during refresh and offline work. A permission plus a prohibition is not an additive test clause, so this is not merely stricter.
- Verdict effect: No row verdict, but the records become textually stale. Fit stays PARTIAL (the session list is still disabled and offline reconciliation still has no subject, so both old and new text are partial). Row 9 BP-SESSION-REVOKE-001 stays ACCEPT_WITH_CHANGES because its objection also requires a row-text amendment that dev does not contain (all 46 reviewed outcome sentences are byte-identical in dev). However this ID is the subject of an open owner decision - K14-F02, K14 contradiction X-03, the K14 owner checklist, and reconciliation M-02/O-2 ('AC 0154-R01 on BP-SESSION-REVOKE-001: absence test or case exclusion?') - and the drift rewrites the very clause those items quote. The question now concerns different text and must be re-put to the owner.

Old (`fd62df7961`):

> BP-BLUEPRINT-0154-R01-AC-001 (owner BP-SESSION-REVOKE-001): List only privacy-safe session facts; revoke one/all during refresh and offline work, preserving policy-required unsynced reconciliation while next principal cannot access it.

New (`origin/dev`):

> BP-BLUEPRINT-0154-R01-AC-001 (owner BP-SESSION-REVOKE-001): List only privacy-safe session facts; revoke one/all during refresh and offline work, preserving policy-required unsynced reconciliation while next principal cannot access it; a separately authorized security actor may revoke the necessary scope with reason and audit, but cannot inspect raw credentials.

#### 2.3.8 `BP-BLUEPRINT-0189-R01-AC-001`

- Owner requirement: `BP-OPS-SIGNAL-001`
- Cited in: first record (`ac_fit` text)
- First-record fit: `FIT` (list-A)
- Citing row: 46 `BP-OPS-SIGNAL-001` = ACCEPT_WITH_CHANGES
- Classification: **NARROWED**
- Why: A named-case list is appended (invalid/overlapping configuration, zero/invalid maxima, missing/absent/exempt states, duplicate and concurrent submission, draft disclosure, offline restart/conflict, publication/correction/withdrawal, report snapshot integrity, relationship revocation, document reissue) with nothing removed. Stricter by the record's own framing, and it is the BP-SPAN-0310 text used by corrections item 7.
- Verdict effect: No row verdict, but the AC-fit basis is now understated. This is an AC of row 46 BP-OPS-SIGNAL-001 held as FIT; several appended cases belong to other rows (publication/correction/withdrawal, report snapshots, document reissue) and 'offline restart/conflict' has no subject in an online-only profile, which is exactly the ground on which the first record marks other ACs PARTIAL. Row 46's verdict stays ACCEPT_WITH_CHANGES (five of twelve attached ACs were already MISFIT), but the FIT/PARTIAL/MISFIT count recorded for this AC should be recomputed before the record is reused.

Old (`fd62df7961`):

> BP-BLUEPRINT-0189-R01-AC-001 (owner BP-OPS-SIGNAL-001): Use independently computed decimal/rounding oracle, wrong-school fixtures, stale policy, forbidden self-approval and partial-render mutations; each must fail its exact boundary before restored success.

New (`origin/dev`):

> BP-BLUEPRINT-0189-R01-AC-001 (owner BP-OPS-SIGNAL-001): Use independently computed decimal/rounding oracle, wrong-school fixtures, stale policy, forbidden self-approval and partial-render mutations; each must fail its exact boundary before restored success; independent tests also cover invalid/overlapping configuration, zero/invalid maxima, missing/absent/exempt states, duplicate and concurrent submission, draft disclosure, offline restart/conflict, publication/correction/withdrawal, report snapshot integrity, relationship revocation and document reissue.

#### 2.3.9 `BP-BLUEPRINT-0213-R01-AC-001`

- Owner requirement: `BP-PROGRESSION-WITHDRAW-001`
- Cited in: first record (`ac_fit` text), reconciliation (`first_fit.partial_or_misfit_ids`)
- First-record fit: `PARTIAL` (list-A); note: refund/property/conduct workflows are disabled; minimal reason and "no auto-exclusion" apply
- Citing row: 22 `BP-PROGRESSION-WITHDRAW-001` = ACCEPT_WITH_CHANGES
- Classification: **NARROWED**
- Why: A prohibition is inserted into an unchanged sentence: withdrawal 'cannot coerce health, family or financial disclosure'. Refund/property/record obligations and the no-auto-exclusion rule survive.
- Verdict effect: None. Row 22 BP-PROGRESSION-WITHDRAW-001 (ACCEPT_WITH_CHANGES) already cites AC 0213-R01 as PARTIAL because it mixes disabled progression/refund/library/hostel/transcript workflows; the added privacy limitation neither creates nor removes a subject.

Old (`fd62df7961`):

> BP-BLUEPRINT-0213-R01-AC-001 (owner BP-PROGRESSION-WITHDRAW-001): Voluntary withdrawal accepts minimal optional reason and preserves finance/refund/property/record workflows; an allegation cannot auto-convert it into involuntary exclusion.

New (`origin/dev`):

> BP-BLUEPRINT-0213-R01-AC-001 (owner BP-PROGRESSION-WITHDRAW-001): Voluntary withdrawal accepts minimal optional reason and cannot coerce health, family or financial disclosure, and preserves finance/refund/property/record workflows; an allegation cannot auto-convert it into involuntary exclusion.

#### 2.3.10 `BP-BLUEPRINT-0334-R01-AC-001`

- Owner requirement: `BP-RELEASE-MANIFEST-001`
- Cited in: first record (`ac_fit` text)
- First-record fit: `FIT` (control)
- Citing row: none (control-text AC; controls carry no verdict)
- Classification: **NARROWED**
- Why: An activation precondition is appended: no profile may activate before the outstanding owner decisions, exact-byte ADR-007 acceptance, a machine schema and a NestJS enforcer exist.
- Verdict effect: None. Control AC of BP-RELEASE-MANIFEST-001, fit FIT; the added precondition is a release gate the profile already fails by construction (it is an unapproved draft).

Old (`fd62df7961`):

> BP-BLUEPRINT-0334-R01-AC-001 (owner BP-RELEASE-MANIFEST-001): A profile missing jurisdiction, institution, locale, device, identity, provider or journey/data owner bindings cannot activate; signed bytes and exact operation/artifact membership remain required.

New (`origin/dev`):

> BP-BLUEPRINT-0334-R01-AC-001 (owner BP-RELEASE-MANIFEST-001): A profile missing jurisdiction, institution, locale, device, identity, provider or journey/data owner bindings cannot activate; signed bytes and exact operation/artifact membership remain required; no profile may activate before the outstanding owner decisions, exact-byte ADR-007 acceptance, a machine schema and a NestJS enforcer exist.

#### 2.3.11 `BP-BLUEPRINT-0334-R02-AC-001`

- Owner requirement: `BP-RELEASE-TRUST-001`
- Cited in: first record (`ac_fit` text)
- First-record fit: `FIT` (control)
- Citing row: none (control-text AC; controls carry no verdict)
- Classification: **NARROWED**
- Why: Identical appended activation precondition, on the BP-RELEASE-TRUST-001 control copy.
- Verdict effect: None. Control AC, fit FIT, same reasoning as R01.

Old (`fd62df7961`):

> BP-BLUEPRINT-0334-R02-AC-001 (owner BP-RELEASE-TRUST-001): A profile missing jurisdiction, institution, locale, device, identity, provider or journey/data owner bindings cannot activate; signed bytes and exact operation/artifact membership remain required.

New (`origin/dev`):

> BP-BLUEPRINT-0334-R02-AC-001 (owner BP-RELEASE-TRUST-001): A profile missing jurisdiction, institution, locale, device, identity, provider or journey/data owner bindings cannot activate; signed bytes and exact operation/artifact membership remain required; no profile may activate before the outstanding owner decisions, exact-byte ADR-007 acceptance, a machine schema and a NestJS enforcer exist.

#### 2.3.12 `BP-BLUEPRINT-0336-R01-AC-001`

- Owner requirement: `BP-RELEASE-ACTIVATION-001`
- Cited in: first record (`ac_fit` text)
- First-record fit: `FIT` (control)
- Citing row: none (control-text AC; controls carry no verdict)
- Classification: **NARROWED**
- Why: The failing-state list grows ('missing, expired, contradictory, invalidly signed or anti-rollback-invalid') and a claim prohibition is added: no capability may claim profile ENABLED until the trust boundary is implemented and independently verified. Recovery clause unchanged.
- Verdict effect: None. Control AC of BP-RELEASE-ACTIVATION-001, fit FIT; both additions raise the bar and neither removes a tested case, so a row that was ACCEPT_WITH_CHANGES on release controls cannot become better or worse than ACCEPT_WITH_CHANGES from this clause.

Old (`fd62df7961`):

> BP-BLUEPRINT-0336-R01-AC-001 (owner BP-RELEASE-ACTIVATION-001): Missing/expired/invalidly signed profile and rollback attempts expose no executable operation; a staged recovery restores only the intended compatible artifact/profile combination.

New (`origin/dev`):

> BP-BLUEPRINT-0336-R01-AC-001 (owner BP-RELEASE-ACTIVATION-001): Missing, expired, contradictory, invalidly signed or anti-rollback-invalid profile state exposes no executable operation; no capability may claim profile ENABLED until the trust boundary is implemented and independently verified; a staged recovery restores only the intended compatible artifact/profile combination.

#### 2.3.13 `BP-BLUEPRINT-0336-R02-AC-001`

- Owner requirement: `BP-RELEASE-OPERATIONS-001`
- Cited in: first record (`ac_fit` text)
- First-record fit: `FIT` (control)
- Citing row: none (control-text AC; controls carry no verdict)
- Classification: **NARROWED**
- Why: Same two additions as R01, on the BP-RELEASE-OPERATIONS-001 control copy.
- Verdict effect: None. Control AC, fit FIT.

Old (`fd62df7961`):

> BP-BLUEPRINT-0336-R02-AC-001 (owner BP-RELEASE-OPERATIONS-001): Missing/expired/invalidly signed profile and rollback attempts expose no executable operation; a staged recovery restores only the intended compatible artifact/profile combination.

New (`origin/dev`):

> BP-BLUEPRINT-0336-R02-AC-001 (owner BP-RELEASE-OPERATIONS-001): Missing, expired, contradictory, invalidly signed or anti-rollback-invalid profile state exposes no executable operation; no capability may claim profile ENABLED until the trust boundary is implemented and independently verified; a staged recovery restores only the intended compatible artifact/profile combination.

#### 2.3.14 `BP-BLUEPRINT-0336-R03-AC-001`

- Owner requirement: `BP-RELEASE-RECOVERY-001`
- Cited in: first record (`ac_fit` text)
- First-record fit: `FIT` (control)
- Citing row: none (control-text AC; controls carry no verdict)
- Classification: **NARROWED**
- Why: Same two additions as R01, on the BP-RELEASE-RECOVERY-001 control copy.
- Verdict effect: None. Control AC, fit FIT.

Old (`fd62df7961`):

> BP-BLUEPRINT-0336-R03-AC-001 (owner BP-RELEASE-RECOVERY-001): Missing/expired/invalidly signed profile and rollback attempts expose no executable operation; a staged recovery restores only the intended compatible artifact/profile combination.

New (`origin/dev`):

> BP-BLUEPRINT-0336-R03-AC-001 (owner BP-RELEASE-RECOVERY-001): Missing, expired, contradictory, invalidly signed or anti-rollback-invalid profile state exposes no executable operation; no capability may claim profile ENABLED until the trust boundary is implemented and independently verified; a staged recovery restores only the intended compatible artifact/profile combination.

#### 2.3.15 `BP-BLUEPRINT-0351-R01-AC-001`

- Owner requirement: `BP-ACADEMIC-LEVEL-001`
- Cited in: first record (`ac_fit` text)
- First-record fit: `FIT` (list-A)
- Citing row: 16 `BP-ACADEMIC-LEVEL-001` = ACCEPT
- Classification: **WORDING_ONLY**
- Why: The testable predicate is preserved verbatim ('do not configure an unrelated tertiary/TVET institution; each schema/version and accreditor contract is explicitly selected and independently admitted'). The delta adds a declarative framing sentence and demotes the examples to 'fixtures only'. No obligation is added or removed, and corrections item 12 records the same reading.
- Verdict effect: None. Row 16 BP-ACADEMIC-LEVEL-001 is ACCEPT on 'both ACs fit'; the preserved predicate is the same one the record fitted.

Old (`fd62df7961`):

> BP-BLUEPRINT-0351-R01-AC-001 (owner BP-ACADEMIC-LEVEL-001): CBC, KCSE, WAEC and term examples do not configure an unrelated tertiary/TVET institution; each schema/version and accreditor contract is explicitly selected and independently admitted.

New (`origin/dev`):

> BP-BLUEPRINT-0351-R01-AC-001 (owner BP-ACADEMIC-LEVEL-001): Core-school academic configuration is not a universal African curriculum; examples such as CBC, KCSE, WAEC or one term calendar are fixtures only and do not configure an unrelated tertiary/TVET institution; each schema/version and accreditor contract is explicitly selected and independently admitted.

#### 2.3.16 `BP-BLUEPRINT-0351-R02-AC-001`

- Owner requirement: `BP-ACADEMIC-SUBJECT-001`
- Cited in: first record (`ac_fit` text)
- First-record fit: `FIT` (list-A)
- Citing row: 17 `BP-ACADEMIC-SUBJECT-001` = ACCEPT
- Classification: **WORDING_ONLY**
- Why: Same shared text change as R01.
- Verdict effect: None. Row 17 BP-ACADEMIC-SUBJECT-001 is ACCEPT on 'both ACs fit'.

Old (`fd62df7961`):

> BP-BLUEPRINT-0351-R02-AC-001 (owner BP-ACADEMIC-SUBJECT-001): CBC, KCSE, WAEC and term examples do not configure an unrelated tertiary/TVET institution; each schema/version and accreditor contract is explicitly selected and independently admitted.

New (`origin/dev`):

> BP-BLUEPRINT-0351-R02-AC-001 (owner BP-ACADEMIC-SUBJECT-001): Core-school academic configuration is not a universal African curriculum; examples such as CBC, KCSE, WAEC or one term calendar are fixtures only and do not configure an unrelated tertiary/TVET institution; each schema/version and accreditor contract is explicitly selected and independently admitted.

#### 2.3.17 `BP-BLUEPRINT-0351-R03-AC-001`

- Owner requirement: `BP-ACADEMIC-CALENDAR-001`
- Cited in: first record (`ac_fit` text)
- First-record fit: `FIT` (list-A)
- Citing row: 15 `BP-ACADEMIC-CALENDAR-001` = ACCEPT_WITH_CHANGES
- Classification: **WORDING_ONLY**
- Why: Same shared text change as R01.
- Verdict effect: None. Row 15 BP-ACADEMIC-CALENDAR-001 (ACCEPT_WITH_CHANGES) rests on ACs 0050-R01 and 0173-R01.

Old (`fd62df7961`):

> BP-BLUEPRINT-0351-R03-AC-001 (owner BP-ACADEMIC-CALENDAR-001): CBC, KCSE, WAEC and term examples do not configure an unrelated tertiary/TVET institution; each schema/version and accreditor contract is explicitly selected and independently admitted.

New (`origin/dev`):

> BP-BLUEPRINT-0351-R03-AC-001 (owner BP-ACADEMIC-CALENDAR-001): Core-school academic configuration is not a universal African curriculum; examples such as CBC, KCSE, WAEC or one term calendar are fixtures only and do not configure an unrelated tertiary/TVET institution; each schema/version and accreditor contract is explicitly selected and independently admitted.

#### 2.3.18 `BP-BLUEPRINT-0356-R01-AC-001`

- Owner requirement: `BP-RELEASE-OPERATIONS-001`
- Cited in: first record (`ac_fit` text)
- First-record fit: `FIT` (control)
- Citing row: none (control-text AC; controls carry no verdict)
- Classification: **NARROWED**
- Why: Two containment rules are appended: one country passing does not validate another, and one enabled provider/journey cannot imply a national or continental launch. The unsupported-operation test is unchanged.
- Verdict effect: None. Control AC of BP-RELEASE-OPERATIONS-001, fit FIT; the additions restrict claims rather than widen them.

Old (`fd62df7961`):

> BP-BLUEPRINT-0356-R01-AC-001 (owner BP-RELEASE-OPERATIONS-001): A search/deep link/generated SDK cannot expose an unsupported country's operation, while its future requirement remains in the full-scope graph with honest unmet evidence tasks.

New (`origin/dev`):

> BP-BLUEPRINT-0356-R01-AC-001 (owner BP-RELEASE-OPERATIONS-001): A search/deep link/generated SDK cannot expose an unsupported country's operation, while its future requirement remains in the full-scope graph with honest unmet evidence tasks; one country passing does not validate another, and one enabled provider/journey cannot imply an entire national or continental launch.

#### 2.3.19 `BP-BLUEPRINT-0364-R01-AC-001`

- Owner requirement: `BP-ERROR-CONTRACT-001`
- Cited in: first record (`ac_fit` text), reconciliation (`first_fit.partial_or_misfit_ids`)
- First-record fit: `PARTIAL` (control); note: push and provider acceptance have no subject; unauthorized/revoked/disabled/unsupported-version states apply
- Citing row: none (control-text AC; controls carry no verdict)
- Classification: **NARROWED**
- Why: 'Empty is not error' is appended to an unchanged render/state matrix.
- Verdict effect: None. Fit stays PARTIAL (push and provider acceptance still have no V1 subject, which is the recorded reason); the appended rule adds no subject. No row cites this AC for its verdict.

Old (`fd62df7961`):

> BP-BLUEPRINT-0364-R01-AC-001 (owner BP-ERROR-CONTRACT-001): Unauthorized, revoked, disabled, unsupported-version and provider-degraded responses render different safe actions; interface-online, push and provider acceptance cannot stand in for reachability/read/settlement.

New (`origin/dev`):

> BP-BLUEPRINT-0364-R01-AC-001 (owner BP-ERROR-CONTRACT-001): Unauthorized, revoked, disabled, unsupported-version and provider-degraded responses render different safe actions; interface-online, push and provider acceptance cannot stand in for reachability/read/settlement; empty is not error.

#### 2.3.20 `BP-BLUEPRINT-0384-R01-AC-001`

- Owner requirement: `BP-RELEASE-TCB-001`
- Cited in: first record (`ac_fit` text)
- First-record fit: `FIT` (control)
- Citing row: none (control-text AC; controls carry no verdict)
- Classification: **NARROWED**
- Why: Two constraints are appended to the bootstrap test: the trusted base cannot use a wildcard or contain business-data access/effects merely to avoid the gate, and its definition includes key-compromise recovery.
- Verdict effect: None. Control AC of BP-RELEASE-TCB-001, fit FIT.

Old (`fd62df7961`):

> BP-BLUEPRINT-0384-R01-AC-001 (owner BP-RELEASE-TCB-001): Bootstrap must load a trusted key registry without first needing an enabled business profile; unknown key, insufficient quorum and older monotonic manifest generation deny activation.

New (`origin/dev`):

> BP-BLUEPRINT-0384-R01-AC-001 (owner BP-RELEASE-TCB-001): Bootstrap must load a trusted key registry without first needing an enabled business profile; unknown key, insufficient quorum and older monotonic manifest generation deny activation; the trusted bootstrap base cannot use a wildcard or contain business-data access or effects merely to avoid the gate, and its definition includes key-compromise recovery.

#### 2.3.21 `BP-BLUEPRINT-0384-R02-AC-001`

- Owner requirement: `BP-RELEASE-TRUST-001`
- Cited in: first record (`ac_fit` text)
- First-record fit: `FIT` (control)
- Citing row: none (control-text AC; controls carry no verdict)
- Classification: **NARROWED**
- Why: Identical appended constraints, on the BP-RELEASE-TRUST-001 control copy.
- Verdict effect: None. Control AC, fit FIT.

Old (`fd62df7961`):

> BP-BLUEPRINT-0384-R02-AC-001 (owner BP-RELEASE-TRUST-001): Bootstrap must load a trusted key registry without first needing an enabled business profile; unknown key, insufficient quorum and older monotonic manifest generation deny activation.

New (`origin/dev`):

> BP-BLUEPRINT-0384-R02-AC-001 (owner BP-RELEASE-TRUST-001): Bootstrap must load a trusted key registry without first needing an enabled business profile; unknown key, insufficient quorum and older monotonic manifest generation deny activation; the trusted bootstrap base cannot use a wildcard or contain business-data access or effects merely to avoid the gate, and its definition includes key-compromise recovery.

#### 2.3.22 `BP-BLUEPRINT-0385-R01-AC-001`

- Owner requirement: `BP-RELEASE-OPERATIONS-001`
- Cited in: first record (`ac_fit` text)
- First-record fit: `FIT` (control)
- Citing row: none (control-text AC; controls carry no verdict)
- Classification: **NARROWED**
- Why: A precondition is appended: before any business effect the exact published operation, a valid signed anti-rollback decision and current canonical authority are required, and no production capability or profile may claim ENABLED until the ADR, schema and authoritative NestJS enforcer are implemented and independently verified.
- Verdict effect: None. Control AC of BP-RELEASE-OPERATIONS-001, fit FIT; the suspension test itself is unchanged and already passed as FIT.

Old (`fd62df7961`):

> BP-BLUEPRINT-0385-R01-AC-001 (owner BP-RELEASE-OPERATIONS-001): Revoke an entitlement or provider gate after queueing; the delayed operation denies before effect despite its published route and previously valid profile.

New (`origin/dev`):

> BP-BLUEPRINT-0385-R01-AC-001 (owner BP-RELEASE-OPERATIONS-001): Revoke an entitlement or provider gate after queueing; the delayed operation denies before effect despite its published route and previously valid profile. Before any business effect the exact published operation, a valid signed anti-rollback decision and current canonical authority are required, and no production capability or profile may claim ENABLED until the ADR, schema and authoritative NestJS enforcer are implemented and independently verified.

#### 2.3.23 `BP-BLUEPRINT-0385-R02-AC-001`

- Owner requirement: `BP-RELEASE-ACTIVATION-001`
- Cited in: first record (`ac_fit` text)
- First-record fit: `FIT` (control)
- Citing row: none (control-text AC; controls carry no verdict)
- Classification: **NARROWED**
- Why: Identical appended precondition, on the BP-RELEASE-ACTIVATION-001 control copy.
- Verdict effect: None. Control AC, fit FIT.

Old (`fd62df7961`):

> BP-BLUEPRINT-0385-R02-AC-001 (owner BP-RELEASE-ACTIVATION-001): Revoke an entitlement or provider gate after queueing; the delayed operation denies before effect despite its published route and previously valid profile.

New (`origin/dev`):

> BP-BLUEPRINT-0385-R02-AC-001 (owner BP-RELEASE-ACTIVATION-001): Revoke an entitlement or provider gate after queueing; the delayed operation denies before effect despite its published route and previously valid profile. Before any business effect the exact published operation, a valid signed anti-rollback decision and current canonical authority are required, and no production capability or profile may claim ENABLED until the ADR, schema and authoritative NestJS enforcer are implemented and independently verified.

#### 2.3.24 `BP-BLUEPRINT-0390-AC-001`

- Owner requirement: `BP-ERROR-CONTRACT-001`
- Cited in: first record (`ac_fit` text), reconciliation (`first_fit.partial_or_misfit_ids`)
- First-record fit: `PARTIAL` (control); note: the provider-succeeds-response-lost case and "both generated clients" have no V1 subject; the same-intent/same-effect identity rule applies to manual settlement and attendance commit
- Citing row: none (control-text AC; controls carry no verdict)
- Classification: **NARROWED**
- Why: One obligation is appended: an idempotent replay returns the one existing intent/effect result, not a duplicate-conflict error.
- Verdict effect: None. Fit stays PARTIAL for the recorded reason (the provider-succeeds-response-lost case and 'both generated clients' have no V1 subject); the appended replay rule applies to the half that does have a subject and does not supply the missing one.

Old (`fd62df7961`):

> BP-BLUEPRINT-0390-AC-001 (owner BP-ERROR-CONTRACT-001): Make the provider succeed while the response is lost; both generated clients must retain the same intent/effect/reconciliation identity and prohibit a new request key.

New (`origin/dev`):

> BP-BLUEPRINT-0390-AC-001 (owner BP-ERROR-CONTRACT-001): Make the provider succeed while the response is lost; both generated clients must retain the same intent/effect/reconciliation identity and prohibit a new request key; an idempotent replay returns the one existing intent/effect result, not a duplicate-conflict error.

#### 2.3.25 `BP-BLUEPRINT-0394-AC-001`

- Owner requirement: `BP-PAGE-COMPLETENESS-001`
- Cited in: first record (`ac_fit` text)
- First-record fit: `FIT` (control)
- Citing row: none (control-text AC; controls carry no verdict)
- Classification: **NARROWED**
- Why: One obligation is appended: every list enforces a maximum page size and binds tenant/resource scope.
- Verdict effect: None. Control AC of BP-PAGE-COMPLETENESS-001, fit FIT.

Old (`fd62df7961`):

> BP-BLUEPRINT-0394-AC-001 (owner BP-PAGE-COMPLETENESS-001): Change sort ties, filter and principal between pages; LIVE_KEYSET need not pretend to freeze a historical cohort, whereas SNAPSHOT must return its exact complete cohort or typed restart.

New (`origin/dev`):

> BP-BLUEPRINT-0394-AC-001 (owner BP-PAGE-COMPLETENESS-001): Change sort ties, filter and principal between pages; LIVE_KEYSET need not pretend to freeze a historical cohort, whereas SNAPSHOT must return its exact complete cohort or typed restart; every list enforces a maximum page size and binds tenant/resource scope.

#### 2.3.26 `BP-BLUEPRINT-0463-AC-001`

- Owner requirement: `BP-OPS-SIGNAL-001`
- Cited in: first record (`ac_fit` text), reconciliation (`first_fit.partial_or_misfit_ids`)
- First-record fit: `MISFIT` (list-A); note: provider acceptance versus outcome and reconciliation age
- Citing row: 46 `BP-OPS-SIGNAL-001` = ACCEPT_WITH_CHANGES
- Classification: **NARROWED**
- Why: Dashboard/completion clauses are appended: production completion is not reported until the objective user outcome and recovery path are observed, and dashboards must distinguish provider request, acceptance, authoritative outcome and reconciliation age with owner/runbook alerts.
- Verdict effect: None. Fit stays MISFIT (provider acceptance has no V1 subject until payments are enabled) and row 46's objection that names this AC MISFIT remains true; the added clauses are still about provider acceptance, so the classification does not move.

Old (`fd62df7961`):

> BP-BLUEPRINT-0463-AC-001 (owner BP-OPS-SIGNAL-001): Simulate provider acceptance without final outcome; the dashboard shows request/acceptance separately and alerts on unresolved reconciliation age rather than reporting completion.

New (`origin/dev`):

> BP-BLUEPRINT-0463-AC-001 (owner BP-OPS-SIGNAL-001): Simulate provider acceptance without final outcome; the dashboard shows request/acceptance separately and alerts on unresolved reconciliation age rather than reporting completion. Production completion is not reported until the objective user outcome and recovery path are observed; dashboards distinguish provider request, acceptance, authoritative outcome and reconciliation age, with owner/runbook alerts.

## 3. What the delta leaves alone

- Requirement outcome sentences the records actually judged: all 46 row
  `outcome.text` values in the first record still appear verbatim in dev (a
  byte-level substring check), and every control cites only its `spec_line`, so
  no control outcome is re-quoted from dev. The 12 outcome sentences that did change
  belong to requirements outside the reviewed sets (BP-BLUEPRINT-0216, 0402,
  0428, 0445, 0459, 0487, 0502, 0512, 0547, 0583, 0721, BP-NATIVE-PROVIDER-CUSTODY).
  The two substantive ones there are worth an owner's eye on their own terms, not
  for this review: BP-BLUEPRINT-0721 flips the alumni job application from an
  external handoff to BrightPath-hosted (owner decision 2026-11-08), and
  BP-BLUEPRINT-0502 widens 'every tertiary record' to 'every protected record'.
- Global criteria `BP-GLOBAL-AC-001..013`: unchanged, so every APPLIES/PENDING/N/A
  cell in the three records still refers to identical text.
- No AC ID was added or removed, so no record row loses or gains an AC to cite.

## 4. Record-staleness register (no verdict flips, but do not reuse as-is)

1. Input digests. All three records name a `PRODUCT_SPEC.md` digest that dev no
   longer has (04193ec098f1 today). Any reuse must rebind the digest, per
   corrections doc line 3 ('Digests and BLUEPRINT_RECONCILIATION.json are not
   rebound here').
2. `BP-BLUEPRINT-0154-R01-AC-001` (section 2.3.7) is the subject of an open owner
   decision - reconciliation M-02 / O-2, K14-F02, K14 contradiction X-03, K14
   owner checklist - and dev now gives that clause a positive permission it did
   not have. The decision's question ('absence test or case exclusion') still has
   a default (stay attached) but now applies to different text. Re-put it.
3. `BP-BLUEPRINT-0189-R01-AC-001` (section 2.3.8): first-record fit `FIT` is now
   understated by the record's own method (appended cases include subjects owned
   by other rows and one subjectless offline case). Recompute the AC fit; row 46
   is ACCEPT_WITH_CHANGES either way.
4. The corrections doc anticipates this review's cause but not its size:
   `FIRST_SCHOOL_PORTAL_V1_AC_CORRECTIONS_20261108.md` records 20 applied
   candidates / 50 changed lines, 19 of them marked 'stricter for V1' (item 16
   is marked PARTIAL). The dev drift is 96
   changed AC bodies because the bp-fix group merges and the 2026-11-08 owner
   decision commit (`5a1943cd2f`) landed on top of it.
   Of the 26 cited-and-changed IDs, 14 are named in that doc's
   per-item 'before/after' columns and the rest come from the later groups:

```
corrections-doc-covered cited-and-changed IDs:
  BP-BLUEPRINT-0010-R02-AC-001
  BP-BLUEPRINT-0082-R01-AC-001
  BP-BLUEPRINT-0082-R02-AC-001
  BP-BLUEPRINT-0120-R01-AC-001
  BP-BLUEPRINT-0145-R01-AC-001
  BP-BLUEPRINT-0154-R01-AC-001
  BP-BLUEPRINT-0189-R01-AC-001
  BP-BLUEPRINT-0213-R01-AC-001
  BP-BLUEPRINT-0351-R01-AC-001
  BP-BLUEPRINT-0351-R02-AC-001
  BP-BLUEPRINT-0351-R03-AC-001
  BP-BLUEPRINT-0364-R01-AC-001
  BP-BLUEPRINT-0390-AC-001
  BP-BLUEPRINT-0394-AC-001
```

## 5. Self-check

Every old/new quote in section 2.3 is asserted against the two revisions, and
the changed/cited counts above are produced by one script; its output is quoted
in the final report.

## 6. Verdict

No requirement-row verdict and no reconciled verdict changes. 96 AC
texts changed; 26 are cited; 22 of those are strictly stricter, 3 are
word-for-word in the tested predicate, and 1 (0154-R01) gains a permission, so
its meaning changed - but it was already PARTIAL and its row was already
ACCEPT_WITH_CHANGES for an unchanged reason. K14 cites exactly one changed ID
(0154-R01, in its open F02 contradiction and owner checklist), but its
APPLIES/PENDING/N/A cells are keyed to the unchanged global criteria, so no K14
cell value moves. All three records need rebinding, and the 0154/0189 staleness
in section 4 fixed, before reuse.

DELTA_VERDICT: NO_VERDICT_AFFECTED
