# T1 register-cell map: first-school journey in production mode (2026-12-18)

Worker evidence, not a disposition. No register cell, receipt or reconciliation
output was changed. Base `feature/b80-manifest-admission-20261217` @ 4ba3b7ab0f.
Measured by
`backend/src/release-authority/first-school-journey-cells.inv-authz-191.spec.ts`
(INV-AUTHZ-191): practice v4 PUBLICATION + SCHOOL profiles, NODE_ENV=production,
the real route guards, call-through cell terms.

## Governing rule

`features/feature-24-locale-policy.md:350` and
`features/feature-21-identity-relationships.md:445`, STRUCT-GLOBAL-AC-PENDING
(OWNER-ONLY): "The cell values come only from the second blind independent
review (LB-06-K14) reconciled with the first, then the owner's receipts
(LB-06-K11 groups, R1) ... Stays open, owner-only." `reconcile.py` "approves
nothing, settles no register cell". The register has no evidence column: a cell
holds only `APPLIES` / `PENDING` (/`N/A:<receipt>`). A worker edit would be a
self-issued owner disposition, so none was made.

## Cells that refuse a journey operation

| Operation                                                                | Requirement                           | Cell   | Now     | Criterion text (PRODUCT_SPEC.md:807-808)                                                                                                                       | Evidence today                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | Verdict                                                                                   |
| ------------------------------------------------------------------------ | ------------------------------------- | ------ | ------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------- |
| POST /platform/tenants/:tenantId/administrator-invitations               | BP-INVITATION-ISSUE-001 (CSV line 77) | AC-005 | PENDING | "Offline/degraded operation visibly distinguishes draft, locally retained intent, pending, committed, conflicted, rejected, stale and indeterminate state ..." | Reconciliation AGREE -> APPLIES (`FIRST_SCHOOL_PORTAL_V1_SUBSET_RECONCILIATION.json:2340`); K14 reason: online-only, "Evidence target: online degraded state (lost response shows indeterminate, nothing persisted locally)" (`..._K14.json:469`). No portal caller of this route exists (`grep -r administrator-invitations apps/portal/src`: none), so no portal degraded-state proof is possible; no owner receipt item names this cell (PROFILE-R2 owner block lists rows 16/17 only). | NEEDS-PRODUCT-DECISION (owner receipt), plus NEEDS-NEW-PROOF for the "with evidence" half |
| GET /academic/level-structures/in-force; POST /academic/level-structures | BP-ACADEMIC-LEVEL-001 (CSV line 5)    | AC-005 | PENDING | as above                                                                                                                                                       | Reconciliation AGREE -> APPLIES (`...RECONCILIATION.json:2436`); PROFILE-R2 receipt item 11 (`docs/product/receipts/PROFILE-R2-FIRST_SCHOOL_PORTAL_V1.md:97-121`): "owner-only dispositions ... No agent and no delegated decision settles these two."                                                                                                                                                                                                                                     | NEEDS-PRODUCT-DECISION                                                                    |
| same                                                                     | BP-ACADEMIC-LEVEL-001                 | AC-006 | PENDING | "Dates use the authoritative school timezone and calendar semantics; money uses exact decimal/minor-unit arithmetic ..."                                       | Reconciliation AGREE -> APPLIES (`...RECONCILIATION.json:2448`); first-record reason "effective dates tied to the school calendar"; PROFILE-R2 item 11 owner-only                                                                                                                                                                                                                                                                                                                          | NEEDS-PRODUCT-DECISION                                                                    |

## Journey operations admitted although their catalogue row has PENDING cells

No route-level cell term exists for these, so production mode admits them; the
register still reads PENDING. Disclosed, not accepted (CTO decision requested).

| Operation                                                                     | Catalogue row            | PENDING cells (CSV) |
| ----------------------------------------------------------------------------- | ------------------------ | ------------------- |
| POST /auth/web-session/setup/complete                                         | BP-INVITATION-ACCEPT-001 | AC-005              |
| POST /auth/web-session/login, GET status, POST mfa/verify, POST mfa/challenge | BP-RELEASE-TCB-001       | see CSV row         |
| POST /auth/web-session/mfa/enroll                                             | BP-IDENTITY-MFA-001      | AC-005, AC-006      |
| POST /attendance/policies, POST /attendance/policies/:id/publish              | BP-ATTENDANCE-POLICY-001 | AC-005              |

## Procedure an owner would follow (read, not run)

Owner receipt naming each cell (PROFILE-R2 owner block for rows 16/17, a new
item for BP-INVITATION-ISSUE-001 AC-005) -> register CSV edit -> runtime tables
(`identity-requirement-gate.ts` INVITATION_PENDING_005,
`locale-policy-operations.catalogue.ts` ATOMIC) and their repo-contract pins ->
`reconcile.py` regeneration with `--check` -> PROFILE-R2 pin rebind (section 5)
-> INV-AUTHZ-191 pin shrinks in the same commit.
