# PROFILE-R2 draft: FIRST_SCHOOL_PORTAL_V1 post-rebind confirmation (UNSIGNED)

> **Status: UNSIGNED DRAFT.** A worker session prepared this file after the
> governed rebind (PENDING-BOUND-EDITS / K-15). It approves nothing, enables
> nothing and confers no authority. It is not PROFILE-R2. PROFILE-R2 exists only
> when the owner confirms it in an owner-authored signed commit or PR approval
> (OWNER-DOC-001 question 2). `| Approved release profile | None |` in
> `PRODUCT_SPEC.md` does not change here. It changes only at R2
> (`OWNER_DECISIONS_2026-10-07.K14-EXTRACT.md`, PENDING-BOUND-EDITS).

Signed R1: `docs/product/receipts/PROFILE-R1-FIRST_SCHOOL_PORTAL_V1.md` and
`docs/product/receipts/profile-r1/ACKNOWLEDGEMENT.md` (merged in `740d2d3997`).
Rebind base: `740d2d3997f0999e320812900edd24514d522e3c`. Digests were computed
with `shasum -a 256` on the rebound tree.

## 1. Post-rebind digests

| File | R1-bound (pre-rebind) | Post-rebind | Changed? |
| --- | --- | --- | --- |
| `docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1.md` | `44ff67b6052f056ad9b160efc992383554912b79c7911347ba78057ef88cb2b2` | `2dc2fded0cbfce5e4b37f83c104e239357e5ef437c27850d78c4b888931ed9bc` | yes |
| `docs/product/PRODUCT_SPEC.md` | `04193ec098f1e8f5c3773596fa8ed0f18870873adf18d07e7d00dbce00b2a5c9` | `24f25601c80f164f2039bd74666a9de8e8528b2a90ffd21d52d53bc249938c2a` | yes |
| `docs/product/PRODUCT_REQUIREMENT_REGISTER.csv` | `5d5cc38b321122a88fe48114a43cd90746714522386263fa872e7c3e145185d3` | `5d5cc38b321122a88fe48114a43cd90746714522386263fa872e7c3e145185d3` | **no** (see section 3) |
| `docs/product/SHIPPING_SCOPE_DECISION.md` (not R1-bound) | `d3ada9260d7b5af07a983f7b4d0d774df94b64b1be0bf455dbcbbfbc4ae142b0` | `70abc7d899bcabaf22014eec4321c5d16f5ecbe71e589b3948dfbea938e195e5` | yes |

R1 section 7 gives the expected result of applying the R1-bound amendment patch
(`9324b4650bc6e2d81e13df0cbe5076ba38b7fda86223436869c35d3fac1e9e2e`) to the
R1-bound base as `f91b1cf54dfed7f221f387424a2c7d28349889e0f62badf1be49df72eca4e75d`.
`git apply` of that patch to that base reproduced that digest exactly. The
post-rebind digest differs from it only by the row 55 assignment in section 2.

## 2. Differences from R1's bound patch (profile)

Exactly one: **row 55's operation ID is assigned, as R1 required.** R1 section 7
says "The third O-3 row's ID is `UNASSIGNED` and must be assigned before the
rebind binds the profile (C-3)". The assignment touches two lines of the
patched profile:

1. List A row 55: `UNASSIGNED` becomes `BP-LEARNER-ONBOARD-BATCH-001`. The
   "Open item" wording is removed, and the row now cites its sources: O-3 ("a
   separate enrolment batch row", `OWNER_DECISIONS_2026-11-07-K14.md`),
   FR-001 to FR-006 under `BP-BLUEPRINT-0472-001` and the batch grant at
   `features/feature-96-workflow-identity-enrolment.md:171`, and
   `backend/src/auth/role-grants/first-school-role.catalogue.ts:81` and `:183`.
2. The section 3 count sentence: "the enrolment batch row whose operation ID is
   not yet assigned" becomes "the enrolment batch row, row 55, which carries
   `BP-LEARNER-ONBOARD-BATCH-001`". This is the same fact restated.

**For the owner's attention:** row 51 already carries
`BP-LEARNER-ONBOARD-BATCH-001`. Rows 51 and 55 now share one catalogue ID, so
the 55 enabled rows name 54 distinct operation IDs. That count equals
`LIST_A_OPERATION_IDS` in `first-school-role.catalogue.ts`, which has 54
entries. O-3 asked for a separate enrolment batch row. Whether one ID shared by
two rows satisfies PRODUCT_SPEC's atomic-row rule (J-C25: one independently
deniable actor and outcome per row) is an owner or reviewer question. This
draft does not settle it.

No other byte of the profile differs from base plus the R1-bound patch. The
status text stays DRAFT.

## 3. Do the rebound files implement R1 exactly?

- **Profile: yes, with the one R1-required difference in section 2.**
- **PRODUCT_SPEC.md: partially.** The posture patch
  (`PRODUCT_SPEC_POSTURE_2026-10-07.patch`) is applied as written. In the
  document-control table, the accountable owner is named and the PROFILE-R1
  receipt is referenced. `Approved release profile | None` and `Control state`
  `CONTROLLED_DRAFT` are unchanged. The other rebind contents of
  PENDING-BOUND-EDITS are **not applied**: the OWNER-DOC-001-Q3 ladder wording,
  the item (3) row-text amendments, the item (4) new rows and the item (6)
  section 8.1 MFA bullet. No reviewed text exists for them, so this rebind
  does not author it.
- **Register: no.** The register is unchanged. PENDING-BOUND-EDITS item (2), the
  `FIRST_SCHOOL_PORTAL_V1` register rows with APPLIES or N/A cells and receipt
  references, and item (4), the onboarding rows, are not in it. The register
  digest is also pinned outside the documentation tree
  (`backend/src/common/full-platform-coverage-register.fixture.ts:19`), so a
  register edit needs a lane that may change that fixture. R1 section 5 check
  item 2 therefore cannot be confirmed by this draft.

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
  K14 review records, the subset reconciliation record and the brief-v2
  digests in `k14-tools/reconcile.py`.

## 5. Owner block (blank; to be completed only by the owner at R2)

| R2 field | Entry |
| --- | --- |
| Rebind commit SHA | |
| Rebound profile SHA-256 | |
| PRODUCT_SPEC.md SHA-256 after rebind | |
| Register SHA-256 after rebind | |
| TRUST-R2 receipt reference | |
| Privacy-rights addendum reference | |
| Row 51 / row 55 shared ID accepted (yes / no) | |
| Decision (CONFIRM / CONFIRM WITH CHANGES / REJECT) | |
| Owner name | |
| Date | |
| Signature (owner-authored signed commit or PR approval) | |
