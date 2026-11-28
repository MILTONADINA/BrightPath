# RECLASS comparison: blind classifiers A, A2 and B, and the K14 return condition (2026-11-28)

Prepared by a worker session. It compares three existing blind
classifications and resolves their disagreements from the sources. It approves
nothing, settles no register cell, writes no receipt and enables nothing.

Landed on dev-based branch `docs/profile-r2-packet-20261128` on 2026-11-28,
copied from `41c5b1c737` in `w-profile-r2-packet-1128`. The same commit applies
the CTO's decisions on Q1 to Q3 (section 2, "Questions decided"), and it
regenerates the reconciliation (section 3b). The three blind records keep their
original text.

## Inputs

| Record | Where | Rows it classifies | Engine | SHA-256 (`git show <ref>:<path> \| shasum -a 256`) |
| --- | --- | --- | --- | --- |
| A | `7cfed0f948:docs/audit/RECLASS_A_20261125.md` (branch `review/reclass-a-20261125`, fetched from `w-devtip`) | 46, 9, 55 | A family | `5875f8a2fe4fcc9993e529ae4c8e7c3864f7113c90d25685164c5ca89d6be932` |
| A2 | `c2cc6c96d2:docs/audit/RECLASS_A2_20261125.md` (branch `review/reclass-a2-20261125`, fetched from `w-devtip`) | 50, 51 only | A family, second run | `c3c4544d434ef436291dd6e56475b2736d16f21754134f54b99ff514e01b8d14` |
| B | `ba588b7fe7:docs/audit/RECLASS_B_20261125.md` (this clone) | 46, 9, 55, 50, 51 | different engine (the O-9 second classifier) | `9bc187d9a951888646c8d6355a722be79b7938e3c18ed217294bf15b4816b163` |

A2 does **not** classify rows 46, 9 or 55, so for those rows the pair is A and
B; for rows 50 and 51 the pair is A2 and B. Every row therefore has one A-family
and one B classification.

Bytes each record read (`git show <commit>:<path> | shasum -a 256`):

| File | A (`7cfed0f948`) | A2 (`c2cc6c96d2`) | B (`ba588b7fe7`) | `origin/dev` `f1f8335526` |
| --- | --- | --- | --- | --- |
| profile | `356a3f2f…` | `356a3f2f…` | `356a3f2f…` | `356a3f2f…` |
| PRODUCT_SPEC.md | `24f25601…` | `24f25601…` | `24f25601…` | `24f25601…` |
| register | `84aafa96…` | `da27cf79…` | `da27cf79…` | `da27cf79…` |
| feature 96 | `774cdf6e…` | `774cdf6e…` | `774cdf6e…` | `774cdf6e…` |

A read the register before rows 50 and 51 were appended. Register line 790
(`BP-ENROLMENT-BATCH-001`) is byte-identical at `7cfed0f948` and `origin/dev`,
and the later delta only appends two lines (0 removed lines), so A's row-55 basis is
unchanged.

Vocabulary: fit classes FIT/PARTIAL/MISFIT/META; tags `online_only`,
`absence_test` (K14 record) and `actor_gap`, `scope_gap`; row verdicts
ACCEPT/ACCEPT_WITH_CHANGES/REJECT (K14 record `vocabulary`, where `REJECT` is
"Not used in this record"); global cells APPLIES, N/A(receipt), BLOCKED,
PENDING_OWNER.

## 1. Cell-by-cell comparison

### Rows 46 and 9 (A vs B)

| Row | Cell | A | A2 | B | Result |
| --- | --- | --- | --- | --- | --- |
| 46 `BP-OPS-SIGNAL-001` | `BP-BLUEPRINT-0189-R01-AC-001` fit | MISFIT | — | MISFIT | AGREE |
| 46 | same AC, tags | `online_only`, `absence_test` | — | `scope_gap` (and "No online_only or absence_test tag") | DISAGREE (D1) |
| 46 | row verdict | ACCEPT_WITH_CHANGES | — | PARTIAL [`scope_gap`] | DISAGREE, vocabulary (D2) |
| 9 `BP-SESSION-REVOKE-001` | `BP-BLUEPRINT-0154-R01-AC-001` fit | PARTIAL | — | PARTIAL | AGREE |
| 9 | same AC, tags | `online_only`, actor gap (PENDING_OWNER), list dependency on disabled `BP-SESSION-LIST-001` | — | `online_only`, `absence_test`, `actor_gap`, `scope_gap` | DISAGREE (D3) |
| 9 | row verdict | ACCEPT_WITH_CHANGES | — | PARTIAL [same tags] | DISAGREE, vocabulary (D4) |

### Row 55 `BP-ENROLMENT-BATCH-001` (register line 790; A vs B)

| Cell | A | A2 | B | Result |
| --- | --- | --- | --- | --- |
| AC-001 | APPLIES | — | APPLIES | AGREE |
| AC-002 | APPLIES | — | APPLIES | AGREE |
| AC-003 | APPLIES | — | APPLIES | AGREE |
| AC-004 | APPLIES | — | APPLIES | AGREE |
| AC-005 | N/A (`online_only`; receipt required) | — | APPLIES | DISAGREE (D5) |
| AC-006 | APPLIES (dates; no money) | — | APPLIES (no money) | AGREE |
| AC-007 | APPLIES | — | APPLIES | AGREE |
| AC-008 | APPLIES | — | APPLIES | AGREE |
| AC-009 | APPLIES | — | APPLIES | AGREE |
| AC-010 | APPLIES | — | APPLIES | AGREE |
| AC-011 | APPLIES | — | APPLIES | AGREE |
| AC-012 | APPLIES | — | APPLIES | AGREE |
| AC-013 | BLOCKED | — | APPLIES | DISAGREE (D6) |
| own AC `BP-ENROLMENT-BATCH-AC-001` | UNDEFINED | — | DEFINED behaviour, ID unbound ("If exact identifier-bound acceptance is required, that definition is UNDEFINED") | DISAGREE (D7) |

### Row 50 `BP-LEARNER-ONBOARD-001` (register line 791; A2 vs B)

| Cell | A | A2 | B | Result |
| --- | --- | --- | --- | --- |
| AC-001 | — | APPLIES | APPLIES | AGREE |
| AC-002 | — | APPLIES | APPLIES | AGREE |
| AC-003 | — | APPLIES | APPLIES | AGREE |
| AC-004 | — | APPLIES [`online_only`] | APPLIES | AGREE (value; tag is A2's annotation only) |
| AC-005 | — | APPLIES [`online_only`, degraded half] | APPLIES | AGREE (value; tag annotation only) |
| AC-006 | — | APPLIES (dates; no money) | APPLIES (no money) | AGREE |
| AC-007 | — | APPLIES | APPLIES | AGREE |
| AC-008 | — | APPLIES | APPLIES | AGREE |
| AC-009 | — | APPLIES | APPLIES | AGREE |
| AC-010 | — | APPLIES | APPLIES | AGREE |
| AC-011 | — | APPLIES | APPLIES | AGREE |
| AC-012 | — | APPLIES | APPLIES | AGREE |
| AC-013 | — | APPLIES | APPLIES | AGREE on value; resolved BLOCKED by decision Q3 |
| own AC `BP-LEARNER-ONBOARD-AC-001` | — | UNDEFINED | UNDEFINED | AGREE |

### Row 51 `BP-LEARNER-ONBOARD-BATCH-001` (register line 792; A2 vs B)

| Cell | A | A2 | B | Result |
| --- | --- | --- | --- | --- |
| AC-001 | — | APPLIES | APPLIES | AGREE |
| AC-002 | — | APPLIES | APPLIES | AGREE |
| AC-003 | — | APPLIES | APPLIES | AGREE |
| AC-004 | — | APPLIES [`online_only`] | APPLIES | AGREE (value) |
| AC-005 | — | APPLIES [`online_only`, degraded half] | APPLIES | AGREE (value) |
| AC-006 | — | APPLIES (dates; no money) | APPLIES (no money) | AGREE |
| AC-007 | — | APPLIES | APPLIES | AGREE |
| AC-008 | — | APPLIES | APPLIES | AGREE |
| AC-009 | — | APPLIES | APPLIES | AGREE |
| AC-010 | — | APPLIES | APPLIES | AGREE |
| AC-011 | — | APPLIES | APPLIES | AGREE |
| AC-012 | — | APPLIES | APPLIES | AGREE |
| AC-013 | — | APPLIES | APPLIES | AGREE on value; resolved BLOCKED by decision Q3 |
| own AC `BP-LEARNER-ONBOARD-BATCH-AC-001` | — | DEFINED through feature 96 (caveat: literal-ID reading gives UNDEFINED; "the owner should rule") | DEFINED behaviour, ID unbound | AGREE (same caveat in both); resolved NOT SATISFIED by decision Q2 |

Totals: 48 compared cells (rows 46 and 9: 3 each; row 55: 14; rows 50 and 51:
14 each, counting each tag set, row verdict and own AC as a cell). 7 DISAGREE
(D1 to D7), all on rows 46, 9 and 55. Rows 50 and 51: 28 of 28 AGREE. Decisions
Q2 and Q3 then set three of those agreed cells to a more restrictive value
(rows 50 and 51 AC-013, row 51 own AC); the classifiers' values above are
kept as they recorded them.

## 2. Disagreements, decided by the sources

Order used: the profile (`docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1.md`,
"P"), `docs/product/PRODUCT_SPEC.md` ("S"), the register
(`docs/product/PRODUCT_REQUIREMENT_REGISTER.csv`, "R"), then BLUEPRINT. Line
numbers are at `origin/dev` `f1f8335526`; these three files have the same bytes
as the ones each classifier read (see Inputs).

### D1. Row 46, tags on `BP-BLUEPRINT-0189-R01-AC-001`

- A: "Clause \"offline restart/conflict\" | Not reachable: `online_only`" and
  "Clause \"document reissue\" | `absence_test`; report-card reissue is list B,
  disabled"; fit "**MISFIT** (owner misassignment)".
- B: "This is academic/grade configuration and lifecycle testing, not
  operational-signal behavior" and "No online_only or absence_test tag is
  assigned to that MISFIT criterion; the problem precedes profile narrowing."
- Decision: **MISFIT [`scope_gap`, `online_only`, `absence_test`]**. The tags do
  not exclude each other, and the sources make each one true:
  - `scope_gap`: S:1462 "Emit/retain one approved operational signal for a
    critical journey/control" against S:8990, which names no signal. A's "owner
    misassignment" is the same fact.
  - `online_only`: P:264 "**Online-only.** No enabled journey has an offline
    portion".
  - `absence_test`: P:152, `BP-REPORT-CARD-ISSUE-001`/`-REISSUE-001` "Disabled
    unless a term ends inside the observation window".
- B's objection is about order (repair the mapping first), not truth. Taking all
  three tags adds obligations, so it is also the more restrictive reading. The
  tags travel with the AC when it is re-owned to the grade rows; row 46 cannot
  use this AC as signal evidence under either record.

### D2. Row 46, row verdict

- A: "**ACCEPT_WITH_CHANGES**: re-own `BP-BLUEPRINT-0189-R01-AC-001` to the
  grade rows ... row 46 cannot claim this AC as signal evidence".
- B: "PARTIAL; scope_gap ... Repair the mapping, not remove the operational
  row."
- Decision: **ACCEPT_WITH_CHANGES**. PARTIAL is a fit class, not a row verdict
  in the K14 vocabulary ("ACCEPT_WITH_CHANGES": "Fit with named governed
  changes or open objections"). Both records keep the row and name the same
  governed change. The four sources do not define row verdicts, so this is a
  vocabulary mapping, not a source ruling. It is the stricter of the two
  verdicts any record proposes (the stored reconciliation already holds
  ACCEPT_WITH_CHANGES), so no owner question arises.

### D3. Row 9, tags on `BP-BLUEPRINT-0154-R01-AC-001`

- A: "`online_only`: nothing local to preserve"; "PARTIAL: a session list row
  exists only as a disabled full-scope row"; "Is the clause only an
  `absence_test`? No. The profile's staff-exit path needs someone other than the
  departing user to revoke that user's sessions"; "PENDING_OWNER: no source
  names it".
- B: "PARTIAL; online_only, absence_test, actor_gap, scope_gap"; "Exercise
  online revoke/refresh and prove forbidden local persistence absent".
- Decision: **PARTIAL [`online_only`, `absence_test`, `actor_gap`,
  `scope_gap`]**.
  - A's "No" answers a different question (whether the security-actor clause is
    only an absence test). B gives `absence_test` to the offline and listing
    clauses.
  - The profile decides those clauses: P:275-276 "On lost connectivity the
    portal shows an explicit offline state and saves nothing locally", and
    P:62-63 "All 614 `FULL_SCOPE_PROPOSAL_UNAPPROVED` rows stay disabled",
    which keeps `BP-SESSION-LIST-001` disabled (R:642, per A).
  - A's list dependency is the `scope_gap` B names.
  - The actor clause stays `actor_gap` in both: P:42 (operator: "contain
    (restrict) the tenant, search audit facts") and P:43 (administrator:
    "issue and revoke grants") name no one who revokes another principal's
    sessions, while P:100 "Revoke one grant; with row 9, this is staff exit"
    requires someone to.
- The sources do not name that actor. Decided as Q1 below (CTO, under the
  owner's delegation, 2026-11-28).

### D4. Row 9, row verdict

- A: "**ACCEPT_WITH_CHANGES**: section 2 must name the actor ... and the AC's
  list clause must be scoped".
- B: "PARTIAL ... Retain the behavior, resolve the separately authorized actor
  and listing scope, and explicitly narrow offline scenarios."
- Decision: **ACCEPT_WITH_CHANGES**, by the same vocabulary mapping as D2. It
  equals the stored reconciled verdict for row 9.

### D5. Row 55, AC-005

- A: "N/A (reason: `online_only`; needs an `N/A:<receipt>` before it counts) |
  No offline portion; lost-response indeterminacy is carried by AC-004".
- B: "APPLIES ... Degraded states and acknowledged durability remain obligations
  despite no offline portion."
- Decision: **APPLIES [`online_only`]**.
  - Profile: P:275-276 "On lost connectivity the portal shows an explicit
    offline state and saves nothing locally", and P:279 "Recovery point: the
    server holds every acknowledged commit". These are the degraded-state and
    durability halves of S:773 ("Server-acknowledged work is durable"), so the
    criterion has a subject in this profile.
  - S:731-732: "`N/A:<decision-receipt-ref>` is valid only when the referenced
    durable receipt contains the criterion-specific reason". No such receipt
    exists, and A says so itself.
- APPLIES is also the more restrictive value. A2 gives rows 50 and 51 the same
  value and tag.

### D6. Row 55, AC-013

- A: "BLOCKED | The register row exists but has no Product clause and no AC
  text, and all 13 cells are `PENDING`".
- B: "APPLIES ... Explicit per-row, per-profile entries remain mandatory;
  current full-scope PENDING entries do not discharge them."
- Decision: **BLOCKED** (the criterion applies and cannot be discharged yet).
  S:764-765: "a missing paired AC or a register row without a Product clause fail
  the product-spec self-test." `grep -c "BP-ENROLMENT-BATCH" docs/product/PRODUCT_SPEC.md`
  returns `0`. B's reason (the entry is mandatory) is true, and BLOCKED keeps it
  while saying it cannot be met. BLOCKED is the value that enables less.
- Note for consistency, not a re-classification: the same S:764-765 rule applies
  to rows 50 and 51. `grep -c "LEARNER-ONBOARD" docs/product/PRODUCT_SPEC.md`
  returns `0`. A2 and B agree on APPLIES there. Decision Q3 below sets those
  two cells to BLOCKED.

### D7. Row 55, own acceptance `BP-ENROLMENT-BATCH-AC-001`

- A: "**UNDEFINED.** The register names `BP-ENROLMENT-BATCH-AC-001` ... but
  `PRODUCT_SPEC.md` contains no `BP-ENROLMENT-BATCH` text at all (0 matches)."
- B: "DEFINED behavior; exact-ID binding incomplete ... Feature 96 supplies
  testable batch acceptance at lines 418–438, but labels it
  BP-BLUEPRINT-0472-AC-001"; and "Feature 96's generic create-and-enrol wording
  cannot authorize new learner creation for row 55."
- Decision: **UNDEFINED**.
  - S:764-765, as in D6.
  - R:790 names parent `BP-ENROLMENT-CREATE-001`, not `BP-BLUEPRINT-0472-001`,
    so no feature-96 carrier sentence like F96:399 ("`BP-BLUEPRINT-0472-001`
    carries the batch contract until they are") reaches row 55.
  - B itself concedes the UNDEFINED reading for exact-ID binding.

### Questions decided by the CTO under the owner's delegation, 2026-11-28

The packet put three questions to the owner. The owner delegated them, and the
CTO decided them on 2026-11-28. Each was checked against the profile and
PRODUCT_SPEC; no sentence there contradicts a decision (quoted below). These
are delegated decisions, not owner review; signing the receipt confirms them.

- Q1 (row 9, staff exit). Asked: which actor may revoke another principal's
  sessions with reason and audit? Decided by the CTO under the owner's
  delegation, 2026-11-28: "the actor who may end another principal's sessions
  with a reason and an audit record is the school or tenant administrator
  acting inside their own tenant, as the code already enforces and audits; a
  platform operator does it only through its own governed operation."
  - Sources checked. The profile names no different actor: P:42 gives the
    platform operator "Provision the tenant, activate the agreed entitlement,
    contain (restrict) the tenant, search audit facts for incidents. No routine
    access to school content"; P:43 gives the school administrator / principal
    "issue and revoke grants"; P:100 "Revoke one grant; with row 9, this is
    staff exit". PRODUCT_SPEC S:8802 requires "a separately authorized security
    actor may revoke the necessary scope with reason and audit, but cannot
    inspect raw credentials", which names a class of actor, not a different
    one. No contradiction.
  - Code read (read-only, `origin/dev` `f1f8335526`):
    `backend/src/security/principal-session-revoke.controller.ts` admits
    `POST security/sessions/:userId/revoke-all` only through
    `SchoolCapabilityGuard` with capability `BP-SESSION-REVOKE-001`, and
    `tenantForTargetUser` (`security-user-tenant.helper.ts`) refuses a target
    outside the caller's tenant. The reason and the audit fact are carried by
    the staff-exit path, `backend/src/staff/staff-offboarding.helper.ts`
    (`StaffExitRequest.reason`; "writes the audit fact atomically with opaque
    identifiers only (FR-004)"; "ends this tenant's sessions"). The bare
    `revoke-all` endpoint takes no reason and writes no audit row of its own,
    so the row-9 clause is met by the staff-exit path, not by `revoke-all`
    alone.
  - Effect: D3's `actor_gap` is closed by this decision; the cell stays
    PARTIAL [`online_only`, `absence_test`, `scope_gap`] (the list clause still
    depends on disabled `BP-SESSION-LIST-001`).
- Q2 (row 51 own acceptance). Asked: may feature 96's
  `BP-BLUEPRINT-0472-AC-001` scenarios stand in for row 51's own acceptance?
  Decided by the CTO under the owner's delegation, 2026-11-28: "another
  feature's acceptance scenarios do not stand in for a row's own acceptance:
  BP-LEARNER-ONBOARD-BATCH-AC-001 must exist in PRODUCT_SPEC before row 51's
  acceptance is counted. Until then the cell is not satisfied."
  - Deciding sentences: S:764-765 "a missing paired AC or a register row
    without a Product clause fail the product-spec self-test"; S:781 "a bare
    `N/A`, blanket inheritance statement, parent-family row or omitted cell is
    not traceability".
  - Sentence considered and found not contradicting: F96:399
    "`BP-BLUEPRINT-0472-001` carries the batch contract until they are" (the
    batch rows are not yet rows of PRODUCT_SPEC). It carries the contract for
    design; it does not make `BP-BLUEPRINT-0472-AC-001` row 51's own
    acceptance, and feature 96 is not one of the governing sources (P, S).
- Q3 (AC-013, rows 50 and 51). Decided by the CTO under the owner's
  delegation, 2026-11-28: AC-013 for rows 50 and 51 is BLOCKED like row 55
  until their PRODUCT_SPEC clauses exist (the more restrictive
  classification).
  - Deciding sentence: S:764-765 (as in D6). `grep -c "LEARNER-ONBOARD"
    docs/product/PRODUCT_SPEC.md` returns `0`.

### Resolved values

| Row | Cell | Resolved |
| --- | --- | --- |
| 46 | `BP-BLUEPRINT-0189-R01-AC-001` | MISFIT [`scope_gap`, `online_only`, `absence_test`] |
| 46 | row verdict | ACCEPT_WITH_CHANGES |
| 9 | `BP-BLUEPRINT-0154-R01-AC-001` | PARTIAL [`online_only`, `absence_test`, `scope_gap`]; `actor_gap` closed by decision Q1 (tenant administrator inside own tenant; operator only through its own governed operation) |
| 9 | row verdict | ACCEPT_WITH_CHANGES |
| 55 | AC-001..004, AC-006..012 | APPLIES (agreed) |
| 55 | AC-005 | APPLIES [`online_only`] |
| 55 | AC-013 | BLOCKED |
| 55 | own AC | UNDEFINED |
| 50 | AC-001..012 | APPLIES (agreed) |
| 50 | AC-013 | BLOCKED (decision Q3) |
| 50 | own AC | UNDEFINED (agreed) |
| 51 | AC-001..012 | APPLIES (agreed) |
| 51 | AC-013 | BLOCKED (decision Q3) |
| 51 | own AC | NOT SATISFIED until `BP-LEARNER-ONBOARD-BATCH-AC-001` exists in PRODUCT_SPEC (decision Q2) |

These are proposals. Every register cell stays `PENDING` until a competent
decision with a durable receipt settles it.

## 3. K14 return condition

The roadmap condition: K14 is complete only when (a) every input with
`match:false` has an independent delta review, (b) `reconcile.py --check` is
OK on dev, and (c) the two blind classifications agree or their disagreements
are resolved.

**Result on the blind clone (`41c5b1c737`): NOT MET.** (b) failed there, and
(a) is not met until the two uncovered deltas below are reviewed independently.

**Result on branch `docs/profile-r2-packet-20261128` (2026-11-28): NOT MET.**
(b) now holds (`CHECK OK`, section 3b) and (c) holds (section 3c); (a) still
fails: two deltas have no independent review.

### (a) Delta reviews for `match:false` inputs

The stored reconciliation on `origin/dev` and a fresh regeneration agree on
R1 to R3 and R5. They differ only on R4.

| Input | Pinned (brief v2) | Now (`origin/dev`) | Independent delta review | Covered? |
| --- | --- | --- | --- | --- |
| R1 profile | `44ff67b6…` | `356a3f2f…` | `REBIND_DELTA_REVIEW_20261125.md` (current digest `356a3f2f...81ce`), VERDICT_AFFECTED | yes |
| R2 PRODUCT_SPEC.md | `34bd6adf…` | `24f25601…` | same review (`24f25601...938c2a`), VERDICT_AFFECTED | yes |
| R3 register | `5d5cc38b…` | `da27cf79…` | review covered up to `84aafa96...abe7`; `84aafa96…` → `da27cf79…` has only the author addendum ("so it is not part of the independent review above and settles nothing") | **no** |
| R4 BLUEPRINT_RECONCILIATION.json | `af1b87eb…` | `79a75083…` | review covered up to `35b9d7a6...79a3`, NO_VERDICT_AFFECTED; `35b9d7a6…` → `3d907c46…` author addendum only; `3d907c46…` → `79a75083…` (`d2bd45139a`, 2026-11-26) no review | **no** |

`docs/audit/GOVERNED_REBIND_REVIEW_20261125.md` is in no ref of this clone,
including the refs fetched from `w-devtip`. `git log --all` on that path finds
nothing.

Delta measurements of the two uncovered deltas, made by this worker (who wrote
neither change), for the reviewer to accept or re-run:

- R3 `84aafa96…` → `da27cf79…` (`7cfed0f948..origin/dev`): 2 lines added,
  0 removed. These are R:791 `BP-LEARNER-ONBOARD-001` and R:792
  `BP-LEARNER-ONBOARD-BATCH-001`, all 13 cells `PENDING`.
  - Verdict: VERDICT_AFFECTED (26 cells need classification).
  - Those 26 cells now have two classifications that agree (A2, B; section 1).
- R4 `3d907c46…` → `79a75083…` (`12d7483f3d..d2bd45139a`): a JSON field diff
  finds 978 changed leaves and none added or removed.
  - 977 are `/candidates[*]/implementation_boundaries[*]/sha256`, each
    `fe76f754…a2dd` → `ce58970f…d2be`, the digest of
    `PRODUCT_DEVELOPMENT_TASKS.json`.
  - The other is `/manifest_id` `84582aa3…` → `b5a9569d…`.
  - No subject row text, membership or acceptance mapping changed. Verdict:
    NO_VERDICT_AFFECTED.

### (b) `reconcile.py --check` on dev

- On an extract of `origin/dev` `f1f8335526` (`git archive`, with `GIT_DIR` set
  to this clone so the script's `git show 1033ef052:…` resolves):
  `CHECK DRIFT`, exit 1.
- Exact drift, from regenerating in a scratch copy and diffing: one line in each
  output.
  - `FIRST_SCHOOL_PORTAL_V1_SUBSET_RECONCILIATION.json` input R4 `"sha256"`
    `3d907c46987fd099828a9cf08a30441260865151dc1121e09ec19dd2f494e942` →
    `79a750831b06f6bf757d4b6ef427a97d150dfb013737610edfac9dc7c8d25bb2`.
  - The matching R4 line of `FIRST_SCHOOL_PORTAL_V1_SUBSET_RECONCILIATION.md`.
  - No row, control or cell outcome changes.
- Cause: `d2bd45139a` (gate 67 pin refresh) changed
  `BLUEPRINT_RECONCILIATION.json` after the reconciliation was last regenerated
  in `12d7483f3d`.
- What regenerates it: on a dev checkout, from the repository root,
  `python3 docs/product/release-profiles/k14-tools/reconcile.py`, then
  `--check`. Expected output digests: JSON
  `ed5292d6ee6c14318c90f5d3bcd1f10232c98a80d394bdac9094493c175abed9`, MD
  `20578947ab431498776aa73fb04622fdc052aef6149b8d2626f405d76049efcb`.
- Not regenerated in the blind clone: it removed the script's inputs
  (`FileNotFoundError: ... FIRST_SCHOOL_PORTAL_V1_SUBSET_REVIEW_RESULT.json`).
- Regenerated on branch `docs/profile-r2-packet-20261128` (base `origin/dev`
  `f1f8335526`), 2026-11-28: `reconcile.py` printed "wrote
  docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1_SUBSET_RECONCILIATION.json
  and docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1_SUBSET_RECONCILIATION.md",
  then `--check` printed `CHECK OK`. The written digests equal the expected
  ones (JSON `ed5292d6…abed9`, MD `20578947…49efcb`). The diff is the one R4
  line in each file, as predicted. **(b) holds on this branch.**

### (c) The blind classifications

- Rows 50 and 51: A2 and B agree on all 28 cells.
- Rows 46, 9 and 55: A and B disagree on 7 cells. Section 2 resolves all 7 from
  the sources or the K14 vocabulary.
- The three questions (Q1 to Q3) were not classifier disagreements; the CTO
  decided them under the owner's delegation on 2026-11-28 (section 2).
- (c) is **met by this document**, if its resolutions are accepted.
