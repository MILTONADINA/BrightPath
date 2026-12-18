VERDICT: FIX. The single manifest admission term (INV-AUTHZ-190) is sound, fails closed and is mutation-proven, but the new spec adds two `as unknown as` casts that RULES.md forbids, and the move of the academic LB-07 and locale list-B locks from code into the signed profile needs an explicit CTO decision before this branch goes into a batch.

Branch `feature/b80-manifest-admission-20261217` @ 4ba3b7ab0 (1 commit over BASE c3de3d9e88; BASE is an ancestor; 21 files, +1110/-88). Verifier: independent cloud worker, 2026-12-18.

## Findings

1. **should-fix (rule breach)**: `backend/src/release-authority/runtime-operation-admission.helper.spec.ts:69` and `:245`. The new spec adds `} as unknown as ExecutionContext;` and `} as unknown as Reflector);`. RULES.md names `as unknown as` as a forbidden suppression. Many existing specs already use the idiom (1352 spec files at BASE), but the branch must not add new ones. Fix: build a typed stub, as `FR-007.catalogue-operation-gate.spec.ts` does with `as never`, or use a typed fake class. Evidence: `git diff c3de3d9e88..HEAD | grep -n "as unknown as"` printed 2 lines.
2. **should-fix (CTO decision, defense in depth)**: two locks used to be enforced in code. `academic-catalogue-operation.guard.ts` checked the empty static set `FIRST_SCHOOL_PORTAL_V1_ADMITTED_ACADEMIC_OPERATIONS` (the LB-07-ACADEMIC lock). `locale-policy-admission.guard.ts` checked the static `admitted:false` flags (list B for rights and erasure, LB-08-RIGHTS-MANUAL). In a restricted runtime both locks are now replaced by "the manifest names the route AND no PENDING cell". The practice v4 profile already enables `POST /api/v1/academic/assessments` and the level and subject routes, so only the PENDING cells 5 and 6 still refuse them. If those cells are dispositioned to APPLIES, academic and locale operations go live with no further code review, and so would `PRIVACY_ERASURE_PLAN_EXECUTE` if a manifest names it. This matches ADR-007 ("the manifest is the only authority") and the clause states it. Because it removes a reviewed code lock, the CTO must confirm it explicitly.
3. **note (claim vs. outcome)**: the "Why" of the clause cites the platform administrator invitation answering 404 in the rehearsal. As committed, that route still answers 404 `RELEASE.OPERATION.DISABLED`: it is in `CELL_BLOCKED` (`manifest-admission-class.inv-authz-190.spec.ts:96`), and the refusal now comes from its PENDING register cells instead of the staging list. The branch removes the wrong refusal cause, but the rehearsal symptom stays until the cells are dispositioned. Also, the INV-AUTHZ-167 production-mode census is unchanged, so it still overrides route guards and does not report the 30 cell-blocked operations as refused.
4. **note (scope)**: the change to `practice-root-core.cjs` adds MFA challenge and MFA verify to the SCHOOL cohort (decision D14). The commit title does not mention this. The two copies are byte-identical (`cmp` exit 0). The change is covered by the README and by the class spec's "school step-up included" test (mutation M5 below). Note that `profile-contract-set.repo-contract.test.ts` did not catch M5 under the default config, because `*.repo-contract.test.ts` files run only through `jest.repo-contract.config.js`.
5. **note (coverage limit, admitted in the clause)**: the class test runs route guards only. Service-level and handler-level checks that still read static or staging lists remain: employment, backup, invitation reissue and accept, recovery assist, contact change, learner relationships, and account rows. Each must be converted before any profile enables it.
6. **note (pre-existing, not this branch)**: the backend repo-contract floor `jest_repo_contract_floor 439` (`scripts/ci-local-gates.sh:2756`) is below the real count of 514. This branch adds +1 test and leaves the floor alone. Separately, the RULES typecheck command with `--max-old-space-size=6656` ran out of memory here (exit 134); with 11000 MB it passed.

Logic checked, with no defect found:
- `manifestAdmitsRoute` requires the decision's `operation_id` to equal this request's own compiled route.
- `releaseTermAdmits` with no context in a restricted runtime returns false.
- The legacy term runs only outside a restricted runtime.
- Staging `cellOverrides` are dropped in a restricted runtime (`identity-route-admission.helper.ts:31`).
- The finance-adjustments check is equivalent to BASE.
- Guards refuse before any dependency is read: the class spec's sentinel proxy enforces this.
- No tenant, school or data query is touched, and nothing personal is logged (the locale log line carries only the operation id).

## Commands (last lines)
- `git merge-base --is-ancestor c3de3d9e88 FETCH_HEAD` -> exit 0
- `CI=true timeout 600 pnpm install --frozen-lockfile --prefer-offline` -> `Done in 47.5s` (exit 0). The RULES backend command `npm ci --workspaces=false ...` failed with EUSAGE (lock out of sync under npm 10.9.9), so I used pnpm.
- `npx prisma generate` -> exit 0
- `tsc --noEmit -p tsconfig.json` (NODE_OPTIONS 11000) -> exit 0
- `npx jest <both new specs> src/academic src/locale-policy src/identity src/finance-adjustments` -> `Tests: 3261 passed, 3261 total`
- `npx jest -c jest.repo-contract.config.js --silent` -> `Tests: 514 passed, 514 total` (exit 0)
- `npx jest -c jest.repo-contract.config.js <academic applicability + profile-contract-set>` -> `Tests: 3 passed, 3 total`
- `npx nest build` then `node --test deploy/selfhost/tests/practice-school.test.mjs` -> `# pass 3` (exit 0; gate floor 3 = real 3)
- `node --test scripts/pre-principal-response-proof.test.mjs` -> `# pass 15` (exit 0)
- `node scripts/check-spec-traceability.mjs` -> `PASS` (exit 0)
- `bash -n scripts/ci-local-gates.sh` -> exit 0
- The branch adds no ci-local-gates step, floor, baseline or ratchet change. My scan for added eslint-disable, ts-ignore, as any, skip/only/todo, `|| true` and continue-on-error found none. It found only the `as unknown as` casts in finding 1.
- 7 `expect` lines were removed from tests. They covered the deleted static academic set and were re-homed: the FR-007 spec now asserts refusal without a decision, refusal for another route, and cell-blocked refusal.

## Mutation proofs (mine; each restored by copying the saved file back, `cmp` = identical)
- M1 `manifestAdmitsRoute`: accept any decision, ignoring the route -> helper + class specs `5 failed, 16 passed`; restored.
- M2 `releaseTermAdmits`: also admit via the legacy term in a restricted runtime -> `5 failed, 2783 passed`; restored.
- M3 identity helper: apply staging `cellOverrides` in a restricted runtime -> `1 failed, 3253 passed`; restored.
- M4 `academicCellsAdmit`: always true (drops the PENDING-cell term) -> `3 failed, 1813 passed`; restored.
- M5 practice generator (canonical-mount copy): drop `auth.bff.web_session_mfa_challenge` -> class spec `1 failed, 3 passed` ("school step-up included"); restored.
- M6 academic register: `BP-ASSESSMENT-DEFINE-001` cell 5 PENDING -> APPLIES -> repo-contract `1 failed, 1 total`; restored.

## Collisions
INV-AUTHZ-190 does not appear at BASE or on `origin/feature/first-school-integration-20261215`. It appears on `feature/b80-cloud3-admission-remaining-20261217` and `feature/b80-cloud3-register-cells-20261217`, but both descend from 4ba3b7ab0, so they inherit the clause rather than collide with it. I found no other `feature/b80-*` branch defining the id, and no gate-number changes.

## Not run here
- Canonical Docker backend verification (`canonical-backend-verification.mjs`): no Docker daemon.
- Full `scripts/ci-local-gates.sh`, and the OpenAPI freshness/backward-compatibility steps. The controller diff changes only a guard's `canActivate` signature, with no route or DTO decorators.
- A production-mode rehearsal against a signed v4 root.
