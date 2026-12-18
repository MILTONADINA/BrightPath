REPAIR manifest-admission: 0 blockers fixed, 2 should-fix fixed, 3 left (notes 4, 5 and the census half of 3: out of scope, listed); decisions needed: CTO: may the signed manifest alone admit academic (LB-07-ACADEMIC) and locale-policy (list B, LB-08-RIGHTS-MANUAL) operations, retiring both reviewed code locks?

DELIVER: feature/b80-cloud7-repair-manifest-admission-20261218. BASE 4ba3b7ab0 (tip of feature/b80-manifest-admission-20261217). Repair commit f2acad3fb; this report is the next commit (head SHA in the session message).

## What changed
- F1 (should-fix, casts): runtime-operation-admission.helper.spec.ts now uses a real `ExecutionContextHost([req])` and a real `Reflector` with `jest.spyOn(...).mockReturnValue`. The "request never read" checks spy on `getArgByIndex`, which getRequest calls. Reproduced first: `git diff c3de3d9e88..HEAD | grep "^+.*as unknown as"` printed 2 lines. After the fix, a sweep of `git diff c3de3d9e88` for added as unknown as / as any / eslint-disable / ts-ignore / ts-expect-error / skip / only / todo / `|| true` / continue-on-error matches nothing (grep exit 1).
- F2 (should-fix, CTO decision): I kept the safe, stricter default. Both code locks are back as deny-only terms after the manifest term and the register-cell term:
  - Academic: `academicCodeLockAdmits` (capabilities) with the restored empty `FIRST_SCHOOL_PORTAL_V1_ADMITTED_ACADEMIC_OPERATIONS`. It runs through `academicLockAdmits` in the guard and applies only in a restricted runtime.
  - Locale: `localeCodeLockAdmits(id)` = the static `admitted` flag, in every runtime, as at BASE.
  The manifest is still necessary, but no longer sufficient. INV-AUTHZ-190 now names exactly these two locks, and adding another lock, or one that admits, falsifies the clause. The class spec has a new test 1b that pins the 9 code-locked enabled operations (the academic routes), each refused by its own lock. Test 1 holds the cells and both locks open and expects no refusal. If the CTO approves "manifest alone", the change is: delete both lock terms, CODE_LOCKED and test 1b, and revert the clause sentence.
- N3 (claim vs. outcome): the clause's Why now says the platform invitation still answers 404 through its PENDING cells, and that the INV-AUTHZ-167 census still does not report cell-blocked or code-locked operations. The census change itself is LEFT: it is not small.
- N6 (pre-existing floor): `jest_repo_contract_floor 439` -> `514`, the measured real count. It is still followed by its own `[ $? -ne 0 ] && fail=1`.
- LEFT N4: the commit title omits D14 (school MFA in practice-root-core.cjs). I cannot amend, so it is recorded here.
- LEFT N5: the service-level static/staging checks (employment, backup, invitation reissue/accept, recovery assist, contact change, learner relationships, account rows) must be converted before any profile enables them.

## Commands (last lines)
- `CI=true timeout 600 pnpm install --frozen-lockfile --prefer-offline` -> `Done in 1m 19.4s` (exit 0); `npx prisma generate` exit 0
- tsc with `--max-old-space-size=6656` -> exit 134 (OOM, same as the verdict); with 11000 -> exit 0
- `npx eslint <8 changed ts files>` -> exit 0; `npx prettier --check` (same files) -> clean after --write on the FR-007 spec
- `npx jest <helper spec> <class spec> src/academic src/locale-policy src/identity src/finance-adjustments src/common/capabilities` -> `Tests: 3625 passed, 3625 total` (exit 0)
- `npx nest build` exit 0, then `npx jest -c jest.repo-contract.config.js --silent` -> `Tests: 514 passed, 514 total` (exit 0)
- `node --test deploy/selfhost/tests/practice-school.test.mjs` -> `# pass 3` (exit 0); `node --test scripts/pre-principal-response-proof.test.mjs` -> `# pass 15` (exit 0)
- `node scripts/check-spec-traceability.mjs` -> `PASS` (exit 0); `bash -n scripts/ci-local-gates.sh` -> exit 0
- Pre-fix (expected) failures: dropping the locks broke helper (a), FR-007 manifest and class test 1 (3 failed). They were re-targeted to assert refusal, then admission only with the lock spied open.

## Mutation proofs (helper + FR-007 + class specs; each restored, cmp identical; clean run 33/33)
- R1 academic guard drops `academicLockAdmits` -> 2 failed, 31 passed
- R2 locale guard drops `localeCodeLockAdmits` -> 3 failed, 30 passed
- R3 `releaseTermAdmits` reads the request outside a restricted runtime -> 3 failed, 30 passed (the new getArgByIndex checks)
- R4 LB-07 set gains `academic.assessment_definition.define` -> 3 failed, 30 passed
- R5 the academic lock admits in every runtime -> 3 failed, 30 passed
- Floor 514: measured, not mutated (a full suite run takes about 10 min).

## Not run in the cloud
- Canonical Docker verification: no Docker daemon. Full `scripts/ci-local-gates.sh` and OpenAPI freshness: no route or DTO decorator changed.
- Production-mode rehearsal against a signed v4 root.

## Collisions
None. No clause id or gate number is added. INV-AUTHZ-190 is only amended.

## LESSONS
- RULES tsc heap 6656 MB runs out of memory (exit 134) | used 11000 | tool cause: the RULES.md typecheck line on chore/b80-cloud-briefs-20261217 (not editable from here) | class check proposed: the brief's heap value comes from a measured run | proof: 6656 -> 134, 11000 -> 0 on the same tree.
- A repo-contract test failed with a bare `status 1` when backend/dist was missing | ran `nest build` first | tool cause: boot-baseline-v2.repo-contract.test.ts:677 asserts the exit status without printing stderr, and hosted-release-root.mjs:10 loads dist/ | class check proposed (not added, out of scope): a dist-present precondition with a clear message in the repo-contract config's setup | proof: no dist -> 1 failed / 514; after build -> 514/514.
- `git stash` (to test the unmodified head) was refused by guard-dangerous-bash | found the cause by reading hosted-release-root.mjs instead; the same tree passed after `nest build` | tool cause: intended hook policy | class check: none needed | proof: n/a.
