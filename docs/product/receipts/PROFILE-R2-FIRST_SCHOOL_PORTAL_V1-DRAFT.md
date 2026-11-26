# PROFILE-R2 draft: FIRST_SCHOOL_PORTAL_V1 post-rebind confirmation (UNSIGNED)

> **Status: UNSIGNED DRAFT.** A worker session prepared this file after the
> governed rebind (PENDING-BOUND-EDITS / K-15). It approves nothing, enables
> nothing and confers no authority. It is not PROFILE-R2. PROFILE-R2 exists only
> when the owner confirms it in an owner-authored signed commit or PR approval
> (OWNER-DOC-001 question 2). `| Approved release profile | None |` in
> `PRODUCT_SPEC.md` does not change here. It changes only at R2
> (`OWNER_DECISIONS_2026-10-07.K14-EXTRACT.md`, PENDING-BOUND-EDITS). No owner
> approval is claimed for any change recorded below.

Signed R1: `docs/product/receipts/PROFILE-R1-FIRST_SCHOOL_PORTAL_V1.md` and
`docs/product/receipts/profile-r1/ACKNOWLEDGEMENT.md` (merged in `740d2d3997`).
Rebind base: `740d2d3997f0999e320812900edd24514d522e3c`. Digests were computed
with `shasum -a 256` on the rebound tree. This revision answers the independent
rebind review (`docs/audit/GOVERNED_REBIND_REVIEW_20261125.md` on branch
`review/rebind-20261125`, findings S1-1..S3-3) and applies the delegated
decisions in `docs/product/receipts/profile-r1/ERRATA-2026-11-25.md`, section
"Delegated decisions". Those decisions are delegated, not owner-reviewed text.

## 1. Post-rebind digests

| File | R1-bound (pre-rebind) | Post-rebind | Changed? |
| --- | --- | --- | --- |
| `docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1.md` | `44ff67b6052f056ad9b160efc992383554912b79c7911347ba78057ef88cb2b2` | `356a3f2f3081b3181da3cb84294d95f83bfb7e0cc205f63edb51801fea4381ce` | yes |
| `docs/product/PRODUCT_SPEC.md` | `04193ec098f1e8f5c3773596fa8ed0f18870873adf18d07e7d00dbce00b2a5c9` | `24f25601c80f164f2039bd74666a9de8e8528b2a90ffd21d52d53bc249938c2a` | yes |
| `docs/product/PRODUCT_REQUIREMENT_REGISTER.csv` | `5d5cc38b321122a88fe48114a43cd90746714522386263fa872e7c3e145185d3` | `5d5cc38b321122a88fe48114a43cd90746714522386263fa872e7c3e145185d3` | **no** (see section 5, NOT-DONE) |
| `docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1_SUBSET_RECONCILIATION.json` | `bce8c6d57b746b00a2f6818539e609c8cbb576774957ec28e39b4e724793d104` | `aa97fd40ede767643ba4f77444ca7750e276173265310e93181d1ae19aa28884` | yes (regenerated) |
| `docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1_SUBSET_RECONCILIATION.md` | `da8ece4b3fec7d75d91bf329f828a4156477c9182424b6d62036c9fce62fa853` | `22cfb39391d08de74146d7601c464dec708277e88475a98ec032678cd288505a` | yes (regenerated) |
| `docs/product/SHIPPING_SCOPE_DECISION.md` (not R1-bound) | `d3ada9260d7b5af07a983f7b4d0d774df94b64b1be0bf455dbcbbfbc4ae142b0` | `70abc7d899bcabaf22014eec4321c5d16f5ecbe71e589b3948dfbea938e195e5` | yes |

The reconciliation "R1-bound" column is the committed file before this
revision (written 2026-11-07, `6d024c4774`).

R1 section 7 gives the expected result of applying the R1-bound amendment patch
(`9324b4650bc6e2d81e13df0cbe5076ba38b7fda86223436869c35d3fac1e9e2e`) to the
R1-bound base as `f91b1cf54dfed7f221f387424a2c7d28349889e0f62badf1be49df72eca4e75d`.
`git apply` of that patch to that base reproduced that digest exactly. The
post-rebind profile differs from it only by the row 55 assignment in section 2.

## 2. Differences from R1's bound patch (profile)

Exactly one: **row 55's operation ID is assigned.** R1 section 7 says "The third
O-3 row's ID is `UNASSIGNED` and must be assigned before the rebind binds the
profile (C-3)". The ID is `BP-ENROLMENT-BATCH-001`, assigned by delegated
decision 1 (`ERRATA-2026-11-25.md`, "Delegated decisions"), not reused from row
51 (review S1-1). The assignment touches two lines of the patched profile:

1. List A row 55: `UNASSIGNED` becomes `BP-ENROLMENT-BATCH-001`, "bounded
   enrolment batch of already-onboarded learners into one period and cohort,
   through `BP-ENROLMENT-CREATE-001` semantics, restartable, at most 1,500
   items". The row cites O-3 (`OWNER_DECISIONS_2026-11-07-K14.md`) and the
   erratum, and states that it has no register row and no classified global
   acceptance cells yet.
2. The section 3 count sentence: "the enrolment batch row whose operation ID is
   not yet assigned" becomes "the enrolment batch row, row 55, which carries
   `BP-ENROLMENT-BATCH-001`".

The 55 enabled rows now name 55 distinct operation IDs. Because row 55 differs
from R1's bound patch, this is an **R1 amendment** (delegated decision 1). It
needs its own owner signature request listing every digest it binds (section 6).

No other byte of the profile differs from base plus the R1-bound patch. The
status text stays DRAFT.

## 3. Do the rebound files implement R1 exactly?

- **Profile: no, by one R1 amendment.** Row 55 carries a new distinct ID
  (section 2). Rows 50 and 51 keep their R1-bound wording (section 6).
- **PRODUCT_SPEC.md: partially.** The posture patch
  (`PRODUCT_SPEC_POSTURE_2026-10-07.patch`) is applied as written. In the
  document-control table, the accountable owner is named and the PROFILE-R1
  receipt is referenced. `Approved release profile | None` and `Control state`
  `CONTROLLED_DRAFT` are unchanged. The other contents of PENDING-BOUND-EDITS
  are not applied; section 5 lists each with its reason.
- **Register: no.** See section 5. R1 section 5 check item 2 therefore cannot be
  confirmed by this draft.
- **Reconciliation: regenerated.** `python3
  docs/product/release-profiles/k14-tools/reconcile.py` rewrote
  `FIRST_SCHOOL_PORTAL_V1_SUBSET_RECONCILIATION.{json,md}`, and `--check` now
  prints `CHECK OK`. Only the input digests and `match` flags changed; no row,
  control or cell outcome changed. The third row keeps its 13 unclassified cells
  (`PROPOSED-THIRD-ROW-ENROLMENT-BATCH`, `cells: {}`).

### 3.1 Reconciliation inputs whose `match` flag is false

Each needs a delta review before PROFILE-R2 is offered (erratum, third
disclosure). Regenerating alone does not settle the reconciliation.

| Input | Pinned by brief v2 | Now | Delta review |
| --- | --- | --- | --- |
| R1 `docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1.md` | `44ff67b6052f056ad9b160efc992383554912b79c7911347ba78057ef88cb2b2` | `356a3f2f3081b3181da3cb84294d95f83bfb7e0cc205f63edb51801fea4381ce` | **Not reviewed** (R1 amendment patch plus row 55) |
| R2 `docs/product/PRODUCT_SPEC.md` | `34bd6adf9b2470617b2b06a28718eac0a449432e771cd4138cc54f79e86957a2` | `24f25601c80f164f2039bd74666a9de8e8528b2a90ffd21d52d53bc249938c2a` | Up to `04193ec0…`: `docs/audit/PROFILE_R1_C8_DELTA_REVIEW_20261125.md`. `04193ec0…` → `24f25601…` (posture patch and document control): **not reviewed** |
| R4 `docs/architecture/BLUEPRINT_RECONCILIATION.json` | `af1b87eb724b477db0b87cd6c159dd40190887514761581ed2f51d4ae40b26a4` | `3c01b41edc223807a2f984d65bc39d6e1ce3ca4622acb9a8625823f73df955a6` | `af1b87eb…` → `ed38510d…`: rebind review section B, `DELTA_VERDICT: NO_VERDICT_AFFECTED`. `ed38510d…` → `3c01b41e…` (rebind digest substitution): **not reviewed as a delta** |

R3 (register) and R5 (decisions file) match. R6 (brief v2 at `1033ef052`) has
no expected digest and no match flag.

## 4. Digest rebind performed

- `docs/architecture/BLUEPRINT_RECONCILIATION.json` was re-sealed through
  `scripts/masterpiece/blueprint_reconciliation.py` (`canonical_bytes`,
  `seal_manifest`), changing `manifest_id` from
  `dc3ebfb8209b17df46ef2de275cf1a345e0c50343aaf2ee35cc14fb9614ebb33` to
  `fedc44797c1c008511128e80c53712e28ed220f74ff1bac9816562fe6f31b7da`. It now
  binds the new `PRODUCT_SPEC.md` digest (1,128 bindings) and the new
  `SHIPPING_SCOPE_DECISION.md` digest (1 binding).
- Following the `3f27db179d` precedent, the `PRODUCT_SPEC.md` digest is
  substituted in the 26 `docs/architecture/bp-trace/` chapters,
  `BLUEPRINT_TRACEABILITY_WORKING.json` and
  `BLUEPRINT_REQUIREMENT_DECISIONS.json`, and their manifest bindings are
  rebound.
- `docs/product/BLUEPRINT_RECONCILIATION_TASKS.json` was regenerated with
  `build_blueprint_task_catalog.py --write`.
- Historical evidence keeps its old digests (pending-bound-edits README). That
  covers `docs/architecture/blueprint-reviews/2026-09-13/`, the retained
  shipping-scope basis in `PRODUCT_DEVELOPMENT_PLAN.md` and
  `BLUEPRINT_REQUIREMENT_DECISIONS.json`, `docs/audit/`, the R1 receipts, the
  K14 review records and the brief-v2 digests in `k14-tools/reconcile.py`.

## 5. NOT-DONE: PENDING-BOUND-EDITS items not applied

Source of the item list: `OWNER_DECISIONS_2026-10-07.K14-EXTRACT.md:238`
(contents "exhaustive"). Two kinds of reason apply:

- **Lane:** `docs/architecture/BLUEPRINT_RECONCILIATION.json` binds the bytes of
  `PRODUCT_REQUIREMENT_REGISTER.csv` and `PRODUCT_SPEC.md`. Any edit to either
  makes `blueprint_reconciliation.py --structure` fail
  (`FAIL: candidates[0].requirement.sha256 is stale` for the register,
  `FAIL: candidates[0].acceptance_criteria[0].sha256 is stale` for the spec)
  until the manifest is re-sealed, and the rebind lane that prepared this
  revision may not change `docs/architecture/`.
- **R1-bound:** the R1-bound patch excludes them. Editing them would depart from
  what R1 signed, so they go to the R1 amendment request (section 6).

| Item | What it requires | Reason not done |
| --- | --- | --- |
| (1) ladder wording | OWNER-DOC-001-Q3 ladder wording in PRODUCT_SPEC sections 2 and 5 | No reviewed text: OWNER-DOC-001-Q3 requires an independent review of the section 2/5 patch. Also lane (spec) |
| (2) register rows | `FIRST_SCHOOL_PORTAL_V1` register rows for the 55 list A rows, every enabled list B row and the 29 controls, each cell APPLIES or N/A with a receipt reference | Lane (register). No reviewed classification exists for most cells: the reconciliation leaves 126 cells PENDING, and the row 55 cells are unclassified. The `BP-ENROLMENT-BATCH-001` register row (all 13 global AC cells PENDING) is also not added for the lane reason. The register digest pin in `backend/src/common/full-platform-coverage-register.fixture.ts:19` is therefore unchanged |
| (3) row-text amendments | BP-TENANT-PROVISION-001, BP-TENANT-RESTRICT-001, BP-SESSION-REVOKE-001, BP-ATTENDANCE-CAPTURE-001/-COMMIT-001, BP-GRADE-PUBLISH-001, BP-INVOICE-ISSUE-001, BP-ENROLMENT-CREATE-001 in PRODUCT_SPEC | Lane (spec). The decisions give substance, not reviewed row text, so none is authored here |
| (3) profile build rule | The profile's "absent, not denied" build rule (F-15; profile `:189` still reads "absent or denied") | R1-bound: the R1-bound patch excludes them. Reviewed correction exists (`FIRST_SCHOOL_PORTAL_V1_SUBSET_REVIEW_RESULT.md:61`) and goes to the R1 amendment |
| (4) new spec rows | BP-LEARNER-ONBOARD-001 and BP-LEARNER-ONBOARD-BATCH-001 as PRODUCT_SPEC rows | Lane (spec). No reviewed row text (`feature-96…:399`: "not yet rows of PRODUCT_SPEC") |
| (6) MFA bullet | The stale PRODUCT_SPEC section 8.1 MFA bullet | Lane (spec). No reviewed replacement text found |
| (7) option N text | OWNER-UX-001 option N text | R1-bound: the R1-bound patch excludes them. OWNER-UX-001-Q2 decided option P; no option N replacement text was found |
| (7) ROUTE_CLASSIFICATION | Attendance annotation in `docs/architecture/ROUTE_CLASSIFICATION.md` (LB-06-F16: "annotated in the governed edit") | Lane: the file is under `docs/architecture/` |
| (7) F-15 | Profile "absent or denied" → "absent" | R1-bound: the R1-bound patch excludes them |
| (7) F-16 | Profile attendance-exception wording; decided text at `K14-EXTRACT.md:194` | R1-bound: the R1-bound patch excludes them |
| (7) F-19 | Payer and receipts wording; decided at `K14-EXTRACT.md:204` | R1-bound: the R1-bound patch excludes them |
| (7) F-20 | Profile `:279` "the server holds every acknowledged commit" → 24-hour recovery point; reviewed text at `SUBSET_REVIEW_RESULT.md:64` | R1-bound: the R1-bound patch excludes them |
| Catalogue | `BP-ENROLMENT-BATCH-001` in `backend/src/auth/role-grants/first-school-role.catalogue.ts` with the school administrator grant | The file enumerates the 54-row operation set of `K14-EXTRACT.md:59`, not every profile row, and three test suites pin that set at 54 entries (`role-catalogue.LB-06-F04-F06.spec.ts:48`). Adding it needs a code lane that may change those tests |

Item (5) is redacted in the extract and cannot be assessed from this tree.

## 6. R1-amendment items (need their own owner signature request)

| Row | Item | Source |
| --- | --- | --- |
| 55 | New ID `BP-ENROLMENT-BATCH-001` and its row text (section 2) | Delegated decision 1; review S1-1 |
| 50 | `BP-LEARNER-ONBOARD-001` still reads "creates one learner record and its membership"; O-3 asks for learner-only onboarding rows. R1-bound wording is not edited here | Review S3-3; delegated decision 1, knock-on work |
| 51 | `BP-LEARNER-ONBOARD-BATCH-001` carries the same composite learner-plus-membership effect. R1-bound wording is not edited here | Review S3-3; delegated decision 1, knock-on work |
| — | Profile wording fixes F-15, F-16, F-19, F-20 and the "absent, not denied" build rule (section 5) | Review S2-1 |
| — | Stale posture wording applied as written: `PRODUCT_SPEC.md:181`, `:52`, `:51` and `SHIPPING_SCOPE_DECISION.md:23` | Review S3-1 |
| 50 | Register row `BP-LEARNER-ONBOARD-001` added: `FULL_SCOPE_PROPOSAL_UNAPPROVED` / `ATOMIC_REQUIREMENT`, acceptance `BP-LEARNER-ONBOARD-AC-001`, parent `NONE`, disposition `PENDING_INDEPENDENT_SEMANTIC_REVIEW`, all 13 global AC cells `PENDING`. Source refs: profile list A, LB-06-F01, LB-07, OWNER-FILE-001. The acceptance ID has no `PRODUCT_SPEC.md` text yet | Register follow-up to rows 50/51 (precedent `aa29df72c7`); delta review R1-F4 |
| 51 | Register row `BP-LEARNER-ONBOARD-BATCH-001` added: same class and cells, acceptance `BP-LEARNER-ONBOARD-BATCH-AC-001`, parent `BP-BLUEPRINT-0472-001` (feature 96: it "carries the batch contract until they are" PRODUCT_SPEC rows). Source refs: profile list A, LB-06-F01, feature 96, LB-07, OWNER-FILE-001. The acceptance ID has no `PRODUCT_SPEC.md` text yet | Register follow-up to rows 50/51 (precedent `aa29df72c7`); delta review R1-F4 |

The two register rows above change the register digest to
`da27cf792f323aceb218a38803a88fbd5cf01f2bb135971d04548d0643ccdc87`; the
section 1 table predates them. They classify no cell and claim no owner
approval; the 26 cells stay `PENDING` until two independent classifications.

Other knock-on work from delegated decision 1: feature 96 gates the batch routes
on row 51's grant, out of step with O-3; the batch code must make row 55
independently deniable.

## 7. J-C04 window

- **J-C04 T2:** re-decided 2026-11-25 (delegated), lands in the R2 window. The
  original T2 (2026-11-18..21, hard latest 2026-11-24, `K14-EXTRACT.md:244`)
  was missed: gate [41] and document-control tightening did not land. Delegated
  decision 3 replaces it with one new owner-attended window that lands gate
  [41] tightening, document-control tightening and PROFILE-R2 together. That
  window opens only after S1-1..S1-3 and S2-1 are closed, the register rows
  land through a code lane, and every `match: false` input in section 3.1 has a
  delta review.

## 8. For the signing request

- Erratum `ERRATA-2026-11-25.md`: the R1 `CHECK OK` statement was wrong; the
  owner's 18:50 "yes" covered three fingerprints; `16d540a9ea`'s 20 digests are
  ratified by delegation and the LB-06-ACCOUNT-STATUS acceptance is not.
- Review S3-2: some recorded verdicts were rendered against acceptance text
  that has since been tightened (25 AC copies, 9 list A rows, 8 controls).

## 9. Owner block (blank; to be completed only by the owner at R2)

| R2 field | Entry |
| --- | --- |
| Rebind commit SHA | |
| Rebound profile SHA-256 | |
| PRODUCT_SPEC.md SHA-256 after rebind | |
| Register SHA-256 after rebind | |
| Reconciliation JSON / MD SHA-256 | |
| TRUST-R2 receipt reference | |
| Privacy-rights addendum reference | |
| R1 amendment (rows 50, 51, 55) accepted (yes / no) | |
| Decision (CONFIRM / CONFIRM WITH CHANGES / REJECT) | |
| Owner name | |
| Date | |
| Signature (owner-authored signed commit or PR approval) | |
