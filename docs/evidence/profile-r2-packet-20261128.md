# PROFILE-R2 packet evidence, 2026-11-28

Sections up to "What was found" are the packet worker's record from the blind
clone, kept as written. The sections from "Step 2: landed on a dev branch" on
are the finalize worker's record on branch `docs/profile-r2-packet-20261128`.

Packet worker session. Clone `w-profile-r2-packet-1128` on branch
`review/reclass-b-20261125`, merged with `origin/dev` `f1f8335526` (no
conflict). Nothing was signed, pushed or deployed.

## Caution about this clone

This branch is the blind-B clone. Compared with `origin/dev`, it **deletes** 10
review files: the subset reconciliation, both review records, the brief v2, the
O-9 classification and the delta reviews. `git diff --stat origin/dev HEAD`
summarises the change as `11 files changed, 121 insertions(+), 45976 deletions(-)`.

This packet's commits only add documents. Carry them to dev by cherry-pick or
by copying the files. **Never merge this branch**, because that would delete the
review records from dev.

## What was found

- Three blind classifications exist:
  - A (`7cfed0f948`): rows 46, 9 and 55.
  - A2 (`c2cc6c96d2`): rows 50 and 51 only, not rows 46, 9 or 55.
  - B (`ba588b7fe7`): all five rows.
  - A and A2 are on `review/*` branches fetched from `w-devtip`; neither is on
    dev.
- Every classifier read the same profile (`356a3f2f…`), spec (`24f25601…`) and
  feature 96 bytes, and dev still has those bytes. A read the register before
  rows 50 and 51 were appended; its row-55 line is byte-identical on dev.
- Comparison (`docs/audit/RECLASS_COMPARISON_20261128.md`): 48 cells, 41 agree
  and 7 disagree, all on rows 46, 9 and 55.
  - Rows 50 and 51 agree on all 28 cells.
  - All 7 disagreements were resolved from cited source lines or the K14
    vocabulary.
  - Three owner questions remain.
- `reconcile.py --check` on a `origin/dev` extract prints `CHECK DRIFT`.
  - The only drift is the R4 `BLUEPRINT_RECONCILIATION.json` digest,
    `3d907c46…` → `79a75083…`, changed by `d2bd45139a` (gate 67 pin refresh:
    977 identical pin substitutions plus `manifest_id`).
  - In this clone the script cannot run at all (`FileNotFoundError` on the
    removed review record).
- `docs/audit/GOVERNED_REBIND_REVIEW_20261125.md` is in no ref this clone holds.
- K14 return condition: **not met**.
  - (b) fails (`CHECK DRIFT`).
  - (a) has two deltas with no independent review: register `84aafa96…` →
    `da27cf79…`, and R4 after `35b9d7a6…`.
  - (c) is met by the comparison, if its resolutions are accepted.

## Step 2: landed on a dev branch (finalize worker, 2026-11-28)

Clone `w-profile-r2-finalize-1128`, new branch `docs/profile-r2-packet-20261128`
from `origin/dev` `f1f833552639c016927fe8f019aedc89d57e1120`. Nothing was
signed, pushed or deployed; the blind branch was not merged. Files were copied
with `git show <commit>:<path> > <path>`.

| File | Copied from | SHA-256 as copied (equals the source blob) |
| --- | --- | --- |
| `docs/audit/RECLASS_A_20261125.md` | `7cfed0f948` (this clone) | `5875f8a2fe4fcc9993e529ae4c8e7c3864f7113c90d25685164c5ca89d6be932` |
| `docs/audit/RECLASS_A2_20261125.md` | `c2cc6c96d2` (this clone) | `c3c4544d434ef436291dd6e56475b2736d16f21754134f54b99ff514e01b8d14` |
| `docs/audit/RECLASS_B_20261125.md` | `ba588b7fe7` (`w-profile-r2-packet-1128`) | `9bc187d9a951888646c8d6355a722be79b7938e3c18ed217294bf15b4816b163` |
| `docs/audit/RECLASS_COMPARISON_20261128.md` | `41c5b1c737` (`w-profile-r2-packet-1128`) | `e8380766a4dfe141d37b01f84a0e0112da53c6e5a6d139a3023f3f914e309167` |
| `docs/product/receipts/PROFILE-R2-FIRST_SCHOOL_PORTAL_V1.md` | `fb21156c39` (`w-profile-r2-packet-1128`) | `16e1337146ad463a84b7e676807e9c77ef9e9fb9c78311069bca138aecbebad4` |
| `docs/evidence/profile-r2-packet-20261128.md` | `44c85d143d` (`w-profile-r2-packet-1128`) | `e80d6b593fa0742ece304c03ee661dc225c47970d0130df5c0889681d89bc450` |

A, A2 and B are unchanged in the commit. The comparison, the receipt draft and
this file were then edited in the same commit (the job allows one commit); the
as-copied digests above let a reader reproduce the starting bytes.

### Reconciliation regenerated

- Before: `python3 docs/product/release-profiles/k14-tools/reconcile.py --check`
  printed `CHECK DRIFT` (exit 1).
- `python3 docs/product/release-profiles/k14-tools/reconcile.py` printed
  `wrote docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1_SUBSET_RECONCILIATION.json and docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1_SUBSET_RECONCILIATION.md`.
- After: `--check` printed `CHECK OK` (exit 0).
- `shasum -a 256` of the written files: JSON
  `ed5292d6ee6c14318c90f5d3bcd1f10232c98a80d394bdac9094493c175abed9`, MD
  `20578947ab431498776aa73fb04622fdc052aef6149b8d2626f405d76049efcb`. Both
  equal the packet's expected values.
- `git diff` of the two outputs: one line each, the R4 digest `3d907c46…e942`
  → `79a75083…5bb2`. No row, control or cell outcome changed.

### Questions decided

The CTO decided Q1 to Q3 under the owner's delegation on 2026-11-28. They are
recorded, with the deciding sentences and the source check, in
`RECLASS_COMPARISON_20261128.md` section 2 ("Questions decided by the CTO under
the owner's delegation, 2026-11-28") and in the receipt draft. No profile or
PRODUCT_SPEC sentence contradicts them. One fact found while checking Q1: the
bare `POST security/sessions/:userId/revoke-all` endpoint takes no reason and
writes no audit row of its own; the reason and audit fact come from the staff
exit path (`backend/src/staff/staff-offboarding.helper.ts`).

## For the independent delta reviewer

This worker is an author of the packet and did not review these deltas. The
packet's measurements (`RECLASS_COMPARISON_20261128.md` section 3a) are an
author's, for the reviewer to accept or redo.

1. R3, register `84aafa96…abe7` → `da27cf79…dc87`.
   - File: `docs/product/PRODUCT_REQUIREMENT_REGISTER.csv`. `84aafa96…` is the
     blob at `aa29df72c7`; `da27cf79…` is the blob at `12d7483f3d`, unchanged
     to `origin/dev`.
   - Diff: `git diff aa29df72c7 12d7483f3d -- docs/product/PRODUCT_REQUIREMENT_REGISTER.csv`
     (numstat `2 0`).
   - Decide: whether the two appended rows (R:791 `BP-LEARNER-ONBOARD-001`,
     R:792 `BP-LEARNER-ONBOARD-BATCH-001`) are the only change, whether the
     verdict is VERDICT_AFFECTED, and whether the A2/B classifications plus
     decisions Q2/Q3 cover all 26 new cells.
2. R4, `BLUEPRINT_RECONCILIATION.json` `35b9d7a6…` → `79a75083…5bb2`, in two
   steps.
   - File: `docs/architecture/BLUEPRINT_RECONCILIATION.json`. Blobs:
     `35b9d7a6…` at `aa29df72c7`, `3d907c46…` at `12d7483f3d`, `79a75083…` at
     `d2bd45139a`, unchanged to `origin/dev`.
   - Diffs: `git diff aa29df72c7 12d7483f3d -- docs/architecture/BLUEPRINT_RECONCILIATION.json`
     and `git diff 12d7483f3d d2bd45139a -- docs/architecture/BLUEPRINT_RECONCILIATION.json`
     (each numstat `1 1`; the file is one line, so compare JSON leaves, not
     text lines).
   - Decide: whether each step changes only pins (`implementation_boundaries`
     sha256 and `manifest_id`) and no subject row text, membership or
     acceptance mapping, so NO_VERDICT_AFFECTED; the step `35b9d7a6…` →
     `3d907c46…` has only an author addendum, and `3d907c46…` → `79a75083…`
     has no review at all.
3. Write the result as an independent record that names the reviewer and the
   bytes it read. Neither the author's addenda nor this packet count.

## K14 return condition, re-tested on this branch

- (a) Every `match:false` input has an independent delta review: **does not
  hold.** R1 and R2 are covered by `REBIND_DELTA_REVIEW_20261125.md`; R3 and R4
  each have an uncovered delta (above).
- (b) `reconcile.py --check` is OK: **holds** (`CHECK OK`, above).
- (c) The blind classifications agree or are resolved: **holds**, through the
  comparison: rows 50 and 51 agree on 28 of 28 cells; the 7 disagreements on
  rows 46, 9 and 55 are resolved from the sources; Q1 to Q3 are decided.
- K14 is therefore **not complete**; only (a) remains.

## Checks run on this branch (before the commit)

- `git diff --cached --stat origin/dev`: only the six documents and the two
  reconciliation outputs. Result: `8 files changed`, of which 6 added
  documents and 2 reconciliation outputs with `2 +-` each (one line each).
- `node scripts/check-spec-traceability.mjs`: `spec traceability: 388 clauses,
  100 gates, 373 mechanical, 15 PROCESS, 0 UNENFORCED, 388 falsifiable / 0 not,
  388 justified` then `PASS`.
- `gitleaks git --staged --redact`: `no leaks found`.
- The job also requires `gitleaks git --redact --log-opts "origin/dev..HEAD"`;
  that needs the commit, so its result is in the worker's final report, not in
  this file.

## What is not ready

- The two delta reviews above.
- This branch is not on dev.
- The amendment set (profile and PRODUCT_SPEC) has not landed: rows 50/51
  learner-only, row 55's stale sentence, the 614/617 sentence, row 9's actor,
  and PRODUCT_SPEC text for `BP-ENROLMENT-BATCH-AC-001`,
  `BP-LEARNER-ONBOARD-AC-001` and `BP-LEARNER-ONBOARD-BATCH-AC-001`.
- Row 55's parent `BP-ENROLMENT-CREATE-001` is held at `REJECT`.

## For the owner, at signing

1. Re-run the section 5 commands of the receipt; confirm the 55-row profile at those digests and re-affirm the section 4 schedule facts.
2. Ratify all 20 digests that `16d540a9ea` bound, listed one by one (your 2026-11-25 "yes" covered 3 fingerprints).
3. Accept row 55's new ID `BP-ENROLMENT-BATCH-001` and the rows 50/51 learner-only change, an amendment to what R1 signed.
4. LB-06-ACCOUNT-STATUS: the delegated decision on record (`ERRATA-2026-11-25.md`, decision 2) is NOT RATIFIED; signing confirms it.
5. Signing also confirms the CTO's delegated decisions of 2026-11-28 on Q1 to Q3; no question is left for you.
6. Do not sign while a delta review is missing (receipt section 8). Nothing is activated, no key trusted, no host chosen; you make the signed commit yourself.
