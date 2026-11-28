VERDICT_AFFECTED: R3 rows 50 (`BP-LEARNER-ONBOARD-001`) and 51 (`BP-LEARNER-ONBOARD-BATCH-001`); R4 NO_VERDICT_AFFECTED (both steps)

# PROFILE-R2 delta review, 2026-11-28

Independent delta review of the two K14 reconciliation inputs whose current
digest has not been reviewed independently. The deltas are listed in
`docs/evidence/profile-r2-packet-20261128.md`, section "For the independent
delta reviewer". The model for this review is
`docs/audit/REBIND_DELTA_REVIEW_20261125.md`.

- Reviewer: Hermes worker session (Claude Code, Anthropic model), job
  `20261128-154457-hermes-profile-r2-delta-review`, clone
  `w-profile-r2-delta-review-1128`, branch `docs/profile-r2-packet-20261128`,
  HEAD `e00c67837d`.
- This reviewer did not write the profile, the register, the reconciliation,
  the classifications, the comparison or the packet. The author addendum in
  `REBIND_DELTA_REVIEW_20261125.md` (lines 272-304) and the packet's
  measurements (`RECLASS_COMPARISON_20261128.md` lines 362-377) were read as
  claims to check. They are not evidence for this review.
- This review approves nothing, settles no register cell and edits no bound
  input. It also does not edit the receipt draft or the comparison.

## Bytes read

Every digest below is `git show <commit>:<path> | shasum -a 256`.

| Input | Path | Commit | SHA-256 |
| --- | --- | --- | --- |
| R3 reviewed | `docs/product/PRODUCT_REQUIREMENT_REGISTER.csv` | `aa29df72c7` | `84aafa96c8e7de94524c470f61aa24d54858cce1cfc54efd7e895cff7f23abe7` |
| R3 current | same | `12d7483f3d`, `d2bd45139a`, `origin/dev`, `HEAD` | `da27cf792f323aceb218a38803a88fbd5cf01f2bb135971d04548d0643ccdc87` |
| R4 reviewed | `docs/architecture/BLUEPRINT_RECONCILIATION.json` | `aa29df72c7` | `35b9d7a6d748dc6dc3f7907caf14cc52df53c3c3ebc6912f55bf7f34400879a3` |
| R4 step 1 | same | `12d7483f3d` | `3d907c46987fd099828a9cf08a30441260865151dc1121e09ec19dd2f494e942` |
| R4 current | same | `d2bd45139a`, `origin/dev`, `HEAD` | `79a750831b06f6bf757d4b6ef427a97d150dfb013737610edfac9dc7c8d25bb2` |

Every digest in the packet reproduces. From `aa29df72c7` to `HEAD`, only
`12d7483f3d` and `d2bd45139a` touch either file
(`git log --oneline aa29df72c7..HEAD -- <both paths>`). Both are ancestors of
`HEAD`. The R1 and R2 working-tree digests at `HEAD`
(`356a3f2f…81ce`, `24f25601…938c2a`) equal the current digests that
`REBIND_DELTA_REVIEW_20261125.md` reviewed (lines 37-38).

Other sources read: the profile
`docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1.md` ("P"; the 55 list-A
rows are at P:87-141), `docs/product/PRODUCT_SPEC.md` ("S"), the regenerated
`FIRST_SCHOOL_PORTAL_V1_SUBSET_RECONCILIATION.json`/`.md`, the K14 record
`FIRST_SCHOOL_PORTAL_V1_SUBSET_REVIEW_RESULT_K14.json`,
`docs/product/release-profiles/k14-tools/reconcile.py` and
`docs/audit/RECLASS_COMPARISON_20261128.md` ("C").

## R3: PRODUCT_REQUIREMENT_REGISTER.csv, `84aafa96…abe7` → `da27cf79…dc87`

Diff: `git diff aa29df72c7 12d7483f3d -- docs/product/PRODUCT_REQUIREMENT_REGISTER.csv`.
Numstat `2 0`. The diff has 0 removed lines, and its hunk
(`@@ -788,3 +788,5 @@`) only appends after line 790 (`BP-ENROLMENT-BATCH-001`).

### Classified change list

- Wording only: 0.
- Changed disposition, requirement, acceptance or status of an existing entry: 0.
- Removed entries: 0.
- Added entries: 2.
  1. R:791. `BP-LEARNER-ONBOARD-001`, profile `FULL_SCOPE_PROPOSAL_UNAPPROVED`,
     `ATOMIC_REQUIREMENT`, acceptance `BP-LEARNER-ONBOARD-AC-001`, parent
     `NONE`, source class `BLUEPRINT_DERIVED_PENDING_RECONCILIATION`,
     disposition `PENDING_INDEPENDENT_SEMANTIC_REVIEW`, 22 fields, and 13 of
     13 global cells (`BP_GLOBAL_AC_001`..`013`) `PENDING`.
  2. R:792. `BP-LEARNER-ONBOARD-BATCH-001`, same profile, kind, source class
     and disposition, acceptance `BP-LEARNER-ONBOARD-BATCH-AC-001`, parent
     `BP-BLUEPRINT-0472-001` (R:363, a `CONTROL_PREREQUISITE` row), 22 fields,
     and 13 of 13 global cells `PENDING`.
- Both rows cite `FIRST_SCHOOL_PORTAL_V1.md#a-proposed-enabled-55`, which is
  the heading at P:83 "### A. Proposed ENABLED (55)". They also cite
  `OWNER_DECISIONS_2026-10-07.md#lb-06-f01` (heading at line 707 of that file),
  `LB-07-SCHOOL-POLICY.md` and `OWNER-FILE-001.md`, and row 51 also cites
  `features/feature-96-workflow-identity-enrolment.md`. Every cited file exists.

The author addendum's description of the change (REBIND review lines 279-287)
matches these bytes.

### Per-row decision

The two added entries touch exactly two of the 55 rows:

- P:136 "| 50 | `BP-LEARNER-ONBOARD-001` | School administrator creates one learner record and its membership …"
- P:137 "| 51 | `BP-LEARNER-ONBOARD-BATCH-001` | Bounded batch of at most 1,500 items with a per-item outcome list …"

No existing line changed, so the other 53 rows are not touched. For those 53
rows the decision is **NO_VERDICT_AFFECTED**.

**Row 50, `BP-LEARNER-ONBOARD-001`: VERDICT_AFFECTED (by construction).** The
13 global cells go from no register row to `PENDING` register cells that need
classification. The REBIND review treated the register row added for row 55
the same way (REBIND lines 210-212, "need classification by construction").
How far the effect reaches:

- Reconciliation verdict: unchanged. `reconcile.py` places the row in group
  `added_onboarding`, which `subject_ids` (reconcile.py:151) excludes from the
  346-cell universe. Its row verdict comes from the K14 record alone
  (reconcile.py:268-275). The reconciliation `.md` line 83 still reads
  "| BP-LEARNER-ONBOARD-001 | added_onboarding (not in register) | - | ACCEPT_WITH_CHANGES | NO_FIRST_VERDICT | ACCEPT_WITH_CHANGES | 0 | attached |".
  `reconcile.py --check` is `CHECK OK` on the current bytes, so the delta did
  not move this verdict.
- Comparison cells: unchanged. A2 (`c2cc6c96d2`) read the register at
  `da27cf79…`, so A2 classified the post-delta bytes. The comparison table
  C:77-94 covers AC-001 to AC-013 plus the row's own AC, and AGREE is recorded
  for each. Q3 (C:303-308) sets AC-013 to BLOCKED. The deciding source is
  S:764-765 ("a missing paired AC or a register row without a Product clause
  fail the product-spec self-test"), and `grep -c "LEARNER-ONBOARD"
  docs/product/PRODUCT_SPEC.md` returns `0` here too.
- The 13 cells this delta creates are the 13 that C:81-93 classifies.

**Row 51, `BP-LEARNER-ONBOARD-BATCH-001`: VERDICT_AFFECTED (by construction).**
The reasons are the same as for row 50. The reconciliation `.md` line 84 reads
"| BP-LEARNER-ONBOARD-BATCH-001 | added_onboarding (not in register) | - | ACCEPT_WITH_CHANGES | NO_FIRST_VERDICT | ACCEPT_WITH_CHANGES | 0 | attached |".
C:100-112 classifies AC-001 to AC-013 and records each as AGREE. Q3 sets
AC-013 to BLOCKED. Q2 (C:288-302) sets the row's own AC to not satisfied, on
S:764-765 and S:781. The own AC is not a register global cell. The new
register row's parent, `BP-BLUEPRINT-0472-001`, is the carrier that F96:399
names, and C:298-302 considers that carrier and rejects it as a stand-in for
the row's own acceptance. The register row therefore does not contradict Q2.

Packet question 1, answered:

- Are the two appended rows the only change? Yes: 2 added lines and 0 removed
  lines, as listed above.
- Is the verdict VERDICT_AFFECTED? Yes, for rows 50 and 51 only.
- Do A2/B plus Q2/Q3 cover all 26 new cells? Yes: 2 rows × 13 global cells =
  26, and C:81-93 and C:100-112 have one line per cell. One limit: commit
  `ba588b7fe7` (B) is not in this clone ("fatal: Not a valid object name
  ba588b7fe7"), so this reviewer could reproduce A2's register digest but not
  B's.

### Errors in the packet's own measurement and in the outputs

- R3-D1 (reconciliation outputs, not a verdict change): the regenerated
  reconciliation still describes rows 50 and 51 as outside the register. All
  26 of their `cells_not_in_register` entries carry `"register_current": "NOT IN REGISTER"`,
  and the group label is "added_onboarding (not in register)". Since
  `12d7483f3d` both rows are in the register at R:791-792 with 13 `PENDING`
  cells each. The label is hard-coded in `reconcile.py` (`group_of`, line 145,
  and line 237). `--check` therefore cannot detect the stale label. The
  packet's regeneration kept it, and the author addendum (REBIND lines 296-298)
  mentions the grouping without calling the label false.
- R3-D2 (extends REBIND R1-F1/R3-F2): P:62-63 says "All 614
  `FULL_SCOPE_PROPOSAL_UNAPPROVED` rows stay disabled". The register has 615
  such rows at `aa29df72c7` and 617 at `HEAD`. Rows 50, 51 and 55 are all in
  that profile class while list A enables them. The delta widens an existing
  contradiction. It changes no verdict.
- REBIND R3-F1 applies to both new rows: neither acceptance ID has
  PRODUCT_SPEC text (0 matches). Q2 and Q3 already depend on that fact.
- The comparison measures the range `7cfed0f948..origin/dev` (C:365) rather
  than the commits that pin the digests. The range is still valid:
  `7cfed0f948` hashes to `84aafa96…`, and its diff to `origin/dev` is also
  `2 0`.

## R4: BLUEPRINT_RECONCILIATION.json, `35b9d7a6…` → `3d907c46…` → `79a75083…`

The file is a single line, so this review compared JSON leaves, not text
lines. It used a scratch script outside the repository
(`$TMPDIR/r4leafdiff.py`, read-only `git show`). Each step has numstat
`1 1`.

### Step 1: `aa29df72c7..12d7483f3d` (`35b9d7a6…` → `3d907c46…`)

- 37205 → 37205 leaves, the same key order, 0 added, 0 removed, 2 changed.
- `/candidates[0]/requirement/sha256` (`BP-CAND-0001`, requirement
  `BP-BLUEPRINT-0001-001`, path `docs/product/PRODUCT_REQUIREMENT_REGISTER.csv`):
  `84aafa96…abe7` → `da27cf79…dc87`. This is a pin and equals R3's change.
- `/manifest_id`: `4190f08b…dfcd` → `84582aa3…2659`. The manifest is
  recomputed, so this is also a pin.
- Wording changes: 0. Disposition, requirement, acceptance or status changes:
  0. Membership changes: 0.
- `BP-BLUEPRINT-0001-001` is not one of the 55 rows. The script reports "of
  them mapped to a list A row: 0 candidates".

### Step 2: `12d7483f3d..d2bd45139a` (`3d907c46…` → `79a75083…`)

- 37205 → 37205 leaves, the same key order, 0 added, 0 removed, 978 changed.
- 977 leaves under `/candidates[*]/implementation_boundaries[*]/sha256`, every
  one `fe76f754…a2dd` → `ce58970f…d2be`, and every one pinned to
  `docs/product/PRODUCT_DEVELOPMENT_TASKS.json`. `ce58970f…d2be` is that file's
  digest at `d2bd45139a`, and `fe76f754…a2dd` is its digest at `12d7483f3d`.
- 1 leaf `/manifest_id`: `84582aa3…2659` → `b5a9569d…2a4c`.
- Candidate leaves changed other than `sha256`: none.
- The pins span 767 candidates, of which 119 candidates map to 41 distinct
  list-A rows. For those rows only digest values changed: no `requirement`,
  `acceptance_criteria`, `disposition`, `authoritative_outcome` or
  `statement_sha256` leaf changed.

### Per-row decision

**NO_VERDICT_AFFECTED for all 55 rows, in both steps.**

- No subject row text, candidate membership or acceptance mapping changed.
  The only changed leaves are digest pins and `manifest_id`.
- `reconcile.py` uses R4 only to hash it: `R4_PATH` appears only at
  reconcile.py:44 and :54, and the input is hashed at :97. No row, control or
  cell value in the reconciliation reads R4 content, and none of the
  comparison's cells (C:45-120) cites R4.
- Packet question 2, answered: yes, each step changes pins only.

Error in the packet's measurement:

- R4-D1: the reviewer instruction in `profile-r2-packet-20261128.md` lines
  122-123 describes both steps as changing "`implementation_boundaries` sha256
  and `manifest_id`". This is wrong for step 1, which changes
  `candidates[0].requirement.sha256` (the register pin) and `manifest_id`, and
  no `implementation_boundaries` leaf. The comparison's step 2 measurement
  (C:370-377: 978 leaves, 977 boundary pins plus `manifest_id`) reproduces
  exactly. The verdict is the same either way.

Limit:

- The content change to `PRODUCT_DEVELOPMENT_TASKS.json` (`96a86fc898`) is not
  a K14 input, and this review does not cover it. R4 carries only the file's
  new digest.

## `reconcile.py --check`

`python3 docs/product/release-profiles/k14-tools/reconcile.py --check` on
this clone at `HEAD` `e00c67837d` printed `CHECK OK` with exit 0. The inputs
section of the regenerated JSON gives R3 `sha256`
`da27cf792f323aceb218a38803a88fbd5cf01f2bb135971d04548d0643ccdc87` and R4
`sha256` `79a750831b06f6bf757d4b6ef427a97d150dfb013737610edfac9dc7c8d25bb2`,
which equal the current digests reproduced above.

DELTA: docs/product/PRODUCT_REQUIREMENT_REGISTER.csv (84aafa96…abe7 → da27cf79…dc87)=VERDICT_AFFECTED (rows 50, 51)
DELTA: docs/architecture/BLUEPRINT_RECONCILIATION.json (35b9d7a6…79a3 → 3d907c46…e942)=NO_VERDICT_AFFECTED
DELTA: docs/architecture/BLUEPRINT_RECONCILIATION.json (3d907c46…e942 → 79a75083…5bb2)=NO_VERDICT_AFFECTED

## K14 return condition, part (a)

Part (a) of the K14 return condition requires that every input with
`match:false` has an independent delta review. On this evidence that part
holds. R1 (`356a3f2f…81ce`) and R2 (`24f25601…938c2a`) are reviewed to their
current digests by `REBIND_DELTA_REVIEW_20261125.md`. R3 and R4 were reviewed
there up to `84aafa96…` and `35b9d7a6…`, and this record reviews them from
those digests to their current ones (`da27cf79…dc87` and `79a75083…5bb2`).
R5 has `match:true` and R6 has `match:null`, so neither needs a review. Part
(a) concerns review coverage only; the VERDICT_AFFECTED finding for rows 50
and 51 does not undo it. The 26 cells that delta created are the cells A2 and
B classified on the post-delta bytes. Section 1 of the comparison records them
as agreeing, and Q2 and Q3 decide them. That holds only if the comparison's
resolutions are accepted, and this reviewer could not reproduce B's
input digest because `ba588b7fe7` is absent from this clone. Part (a) holds
only while R3 stays at `da27cf79…` and R4 stays at `79a75083…`. Any further
change to either file reopens it. R3-D1 (stale "NOT IN REGISTER" labels in the
reconciliation outputs) is still open and is not part of (a).
