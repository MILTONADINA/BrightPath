VERDICT: FIX: the ruling is applied soundly (both code locks gone, 5 non-list-A operations withheld at manifest validation and at the gate), but 3 existing census suites (4 tests) that pass at BASE fail on BRANCH and must be re-targeted before it enters a batch.

BRANCH `feature/b80-cloud9-admission-ruling-20261218` @ ea6830659. BASE `de7e46cb6`. `origin/feature/first-school-integration-20261215` does not exist on origin (`git ls-remote`), so BASE is the tip of the brief-named base `feature/b80-cloud7-repair-manifest-admission-20261218`. `git merge-base --is-ancestor` confirms it. Range: a183364eb (code), ea6830659 (report). 27 files, +1157/-246. Every hunk was read.

## Attack results (the three properties)
- Nothing that was unreachable in production mode becomes reachable, except list-A with manifest + open cells: HOLDS. In a restricted runtime the global `ReleaseOperationGuard` (app.module.ts:431) defers only for `isCompiledTypedOperation` (release-catalogue-gate.service.ts:44-51), which excludes `deny_only`. The 14 unmapped list-A routes stay refused as UNMAPPED. The 9 typed list-A routes now need the manifest decision for their own route (`manifestAdmitsRoute`) plus no PENDING cell. All their cells are still PENDING (AC-005/006), so as committed they stay refused. Before the branch the lock alone refused them in every runtime. `operationAdmitted()` (locale-policy-operations.catalogue.ts:158) now means "cells only", but only tests call it.
- Every withheld operation is refused at manifest validation and at the gate: HOLDS. `operationFindings` pushes `OPERATION_WITHHELD` (manifest-admission.helper.ts:517). The restricted gate excludes `deny_only`. The projection equals the catalogue both ways (class test (b)). It is TCB-listed, so production manifests must be re-signed over a new policy digest (owner step, as the report states).
- No guard-level lock remains in academic/locale scope: HOLDS. `academicCodeLockAdmits`, `FIRST_SCHOOL_PORTAL_V1_ADMITTED_ACADEMIC_OPERATIONS`, `localeCodeLockAdmits` and the `admitted` field are deleted (grep: no matches outside specs). Outside that scope, 12 static admitted lists remain as census exceptions (finding 2).

## Findings
1. BLOCKER. backend/src/common/tenancy/G3.3.first-half-operations.spec.ts:691, G3.3.catalogue-scope-census.spec.ts and common/separation-of-duty.census.spec.ts fail on BRANCH. The 5 new `TENANT_SCHOOL_RESOURCE` deny_only entries move the catalogue counts 106->111 and 63->66, and the classifications do not include `locale.policy.read` or `POST /api/v1/privacy/rights-cases`. BRANCH: `npx jest <3 suites>` -> `Tests: 4 failed, 94 passed, 98 total` (exit 1, run twice). BASE worktree: `Tests: 95 passed, 95 total` (exit 0). The worker's jest scope (academic, locale-policy, release-catalogue, release-authority, common/capabilities, settings, common/guards) did not include common/tenancy or common/*.census. Repair: re-target these censuses to classify the withheld entries. Do not lower their pins without a reason.
2. SHOULD-FIX. Two statements overclaim:
   - The report's first line says "guard-level locks left 0". The census still lists 14 reviewed exceptions, two of them in guards: `assets/journeys/asj-admission.guard.ts` ASSET_JOURNEY_ADMITTED_OPERATIONS and `integrations/webhook-admission.guard.ts` WEBHOOK_ADMITTED_ROWS. All are empty, deny-only and outside the ruling's scope.
   - The rewritten INV-AUTHZ-190 says "Exactly one mechanism holds an operation back from every release". In the same paragraph it admits those exceptions.
   Fix: say "0 in academic/locale scope; 12 outside-scope lists are named debt", and make the clause say the same.
3. SHOULD-FIX: `academic.assessment_assignment.list_mine/list_school/list_holders` are classed as row 29 BP-ASSESSMENT-DEFINE-001 (academic-structure-applicability.ts:66-68, pre-existing mapping). The profile has row 19 `BP-ACADEMIC-ASSIGNMENT-001` "Staff assignment to subject/cohort/period", so the row is ambiguous. Ruling point 4 says to treat an ambiguous row as not list A and list the question. Neither was done. All three are UNMAPPED today, so nothing is reachable. Still, the cell term reads row 29's cells, and the CTO must settle the row before they are mapped.
4. NOTE: class test (b) checks `decideCatalogueGate` (the report-only path), not the restricted path `isCompiledTypedOperation`. That path is still proven: my mutation M1 is caught by G5.5 (DENY_ONLY_BINDINGS now lists the 5) and by release-operation.guard.spec P2.
5. NOTE: census (c) is lexical (`*ADMITTED*` const, `admitted:` flag in *.catalogue/*.capabilities, `*LockAdmits`). A renamed lock evades it (M3a). Behaviour tests 1, 1b and (a) still catch a lock on any of the 23 list-A routes.
6. NOTE: locale-policy.FR-006.spec.ts:62 "admits no operation" now holds only because the cells are PENDING. The test name no longer describes what it proves.
7. NOTE (merge): `feature/b80-cloud9-owner-cells-packet-20261218` also edits manifest-admission-class.inv-authz-190.spec.ts and INV-AUTHZ-190 text, so expect a conflict. `feature/b80-cloud9-admission-remaining-rulings-20261218` adds INV-AUTHZ-357 and a separate census spec under INV-AUTHZ-190, which may duplicate (c). No clause-id collision: BRANCH adds no id and uses none of the reserved INV-AUTHZ-351..354.

## Commands (exit, last line)
- `CI=true pnpm install --frozen-lockfile --prefer-offline` -> 0. `npx prisma generate` -> 0. `npx nest build` -> 0.
- `tsc --noEmit -p tsconfig.json` (12288 MB heap) -> 0, no output.
- `npx eslint` on the 17 changed backend ts files -> 0.
- jest, 7 changed specs -> `Tests: 79 passed, 79 total` (0).
- jest, all 104 backend specs naming a changed file -> `Tests: 4 failed, 2513 passed, 2517 total` (1; finding 1).
- `jest -c jest.repo-contract.config.js`, 17 named suites -> `Tests: 200 passed, 200 total` (0).
- `node --test`: first-school-smoke `# pass 7`; practice-school `# pass 3`; adr007-release-build `# pass 12`; check-portal-release-calls `# pass 19`; pre-principal-response-proof `# pass 15`; check-release-catalogue-unmapped -> 0.
- `check-spec-traceability` -> `PASS` (0). `generate-operation-catalogue --check` -> `count=3324 unclassified=67 check` (0).
- `check-release-catalogue --selftest` -> `PASS (10 cases)`. `check-release-catalogue` -> `entries=162 failures=0 ... unmapped_new=0` (0).
- `vendor-backend-jest-inputs --check` -> `PASS: 19` (0). `bash -n scripts/ci-local-gates.sh` -> 0.
- Hygiene: no suppression in added lines (grep exit 1). ci-local-gates.sh is unchanged. The unmapped baseline shrank by 5 (tightened). G5.5 TYPED 150->155 matches the 5 new entries. The vendored practice-root-core.cjs equals its source (cmp).

## My mutation proofs (saved copy, mutate, run, cp back, cmp identical)
- M1: remove `entry.deny_only !== true &&` in isCompiledTypedOperation -> `2 failed` (G5.5, guard spec P2); restored.
- M2: un-withhold `privacy.rights_case.open` in release-catalogue.entries.ts -> `1 failed`: class test (b); restored.
- M3a: add guard-level lock `ACADEMIC_RELEASE_ENABLED` (empty Set, `.has`) in academic-catalogue-operation.guard.ts -> `3 failed` (1, 1b, (a)); (c) passed (finding 5); restored.
- M3b: the same lock named `FIRST_SCHOOL_ACADEMIC_ADMITTED_OPS` -> `4 failed` (1, 1b, (a), (c)); restored.

## Not run here
- Canonical Docker backend verification (no daemon).
- Full ci-local-gates.sh.
- Production rehearsal on a signed v4 root.
- Portal `check-portal-release-calls --check` (the worker reports exit 1 at BASE too; not re-measured).
- This DELIVER holds only this file, as V requires, so no separate cloud-reports file was added.
