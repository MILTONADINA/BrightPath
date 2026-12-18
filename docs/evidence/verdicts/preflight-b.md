VERDICT: ACCEPT. The learner-onboarding 408/5xx fix is correct and tested, the G6.3 grade-write proofs and the G6.2 inventory crediting catch my own mutations, and I found no blocker. The notes below can follow later.

Branch `feature/b80-cloud-preflight-b-20261217` @ eb5efa4b2, BASE d282045cd9 (is an ancestor: `git merge-base --is-ancestor` exit 0). 5 commits, 6 files, +540/-29.
Verifier: independent cloud worker, 2026-12-18. I read every hunk. I did not trust the branch's commit messages or evidence text.

## Findings

1. note: `apps/portal/src/pages/students/learner-onboard/useLearnerOnboard.ts:51-53,76`. `outcomeUnknown` also applies in `validate` mode, which has no effect. A 5xx during "Check details" now shows `learner-onboard.strings.ts:38`, "We didn't get an answer, so we don't know if this was saved". Two problems: a validate request saves nothing, and with a 5xx an answer did arrive. Retrying still works. The copy was already shown for a lost response at BASE; this branch extends it to 408/5xx. Suggest wording that depends on the mode and on the status.
2. note: `apps/portal/src/tests/pages/students/g52-learner-onboard-receipt.test.tsx:126-139`. The tab-loss/remount case cannot fail. A fresh mount always starts empty and disabled whatever the hook does, so this case does not show that a pending save "never comes back as saved". The pending, 408/5xx and 4xx cases are real: mutation M3 fails 5 of 8.
3. should-fix: `docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md` INV-VERIFY-191 Normative says "any 5xx", but every other cited `g52-*` suite tests only 502 (`grep -nE '\b50[0-9]\b'` over the 10 other suites: every hit is 502). The classifiers I read do use `>= 500` (`attendance-configured.ts:118`, `record-payment-outcome.ts:9`, `grade-publication.ts:251`, `grade-reviews.ts:218`, `finance-adjustments/errors.ts:156`). So the rule probably holds, but only learner onboarding proves it for more than one status. Either say "a 502 sample per screen" in Enforced by, or add 500/503/504 rows to each suite.
4. note: `backend/src/common/tenancy/G6.3.grade-writes-sibling-school.spec.ts:172-177`. The only control is `loadScopedVersion` resolving gv-a1. No row shows that each service's own A1 write succeeds, so a service that always throws GRADE_VERSION_NOT_FOUND would pass the not-found rows. The where-shape rows partly cover this. Dropping only `tenant_id` from the submit target (M2) is caught only by the where-shape row, because the fixture org ids already differ across tenants.
5. note: `scripts/check-gate-mutation-proofs.mjs:151-158,171-194`. Crediting is by name: it counts a sibling `<base>.test.mjs`/`test_<name>.py` that the gate runs. It does not check that the suite plants a violation. I sampled 5 of the 15 newly credited suites (`check-repo-root-layout`, `check-first-release-no-edge`, `portal-env-projection-canary`, `vendor-backend-jest-inputs`, `check-export-formula-guard`); each has refusal or failure cases. Edge case: `siblingSuites` misbehaves on an extensionless script, where `lastIndexOf('.')` is -1 or falls inside a directory name. No such invocation exists today. The inventory is read-only and certifies nothing, so this is a note.
6. note: the preflight classification doc's G4.2 census numbers (16 list reads, 14 without a mode field) were not re-derived by me. G6.2 "21 before, 6 after" WAS reproduced (below).

No security regression: no backend runtime code changed. The portal change keeps the intent only on unknown outcomes, so the effectful commit stays idempotent. No new logging and no unbounded input.

## Commands (exit, last line)

- `jest src/common/tenancy/G6.3` (NODE_PATH=tslib) → 0, `Tests: 69 passed, 69 total`
- `vitest run src/tests/pages/students/g52-learner-onboard-receipt.test.tsx` → 0, `Tests 8 passed (8)`
- `vitest run` FR-010.prototypeModulesAbsent, learner-onboard-contract, g58-learner-onboard-unsaved-input, BP-LEARNER-ONBOARD-001.learner-onboard-screen → 0, `Tests 20 passed (20)`
- `node --test deploy/selfhost/tests/seed/e2e-principals-p7-seed.test.mjs` → 0, `# fail 0` (pass 9)
- `node --test scripts/checker-removal-wiring.test.mjs` → 0, `# fail 0` (pass 45)
- `node --test scripts/release-artifact-http-census.test.mjs` → 1, `the release artifact is not built: .../backend/dist`. The precondition is not met (no backend build); the branch changes no backend runtime file.
- `node scripts/check-gate-mutation-proofs.mjs --selftest` → 0, `PASS: INV-VERIFY-001 self-test — 10 cases ... behave`
- `node scripts/check-gate-mutation-proofs.mjs` → 0, `PASS: INV-VERIFY-001 — 107 gates, 186 checker invocations, 81 mutation proofs ...`
- `--list-unproven` → 0, `6 of 186 checker invocations (6 scripts)`. The BASE copy of the script → `21 of 186 ... (20 scripts)`. The difference is 15 invocations, all credited by a run sibling suite or `--self-test`.
- `bash -n scripts/ci-local-gates.sh` → 0; `node scripts/check-spec-traceability.mjs` → 0, `PASS`
- backend `tsc --noEmit -p tsconfig.json` → 0 with `--max-old-space-size=12000`. The mandated 6656 aborted here (heap OOM, exit 134).
- backend eslint on the new spec → 0; portal eslint on both changed files → 0; portal `tsc --noEmit -p tsconfig.app.json` → 0; `node --check scripts/check-gate-mutation-proofs.mjs` → 0
- Hygiene: added lines contain no eslint-disable/ts-ignore/as any/as unknown as/skip/only/todo/`|| true` (grep exit 1). `ci-local-gates.sh`, baselines and floors are untouched (empty diff). The new spec uses `as never` for DTO fixtures, as 2819 existing backend specs do.

## Mutation proofs (saved copy, mutate, run, `cp` back, `git diff --quiet`, re-run)

- M1: drop `organization_id` from `versionScope` (`grade-version-store.helper.ts:18`) → G6.3 grade-writes exit 1, `10 failed, 3 passed`. Restored → `13 passed`.
- M2: drop `tenant_id` from the submit target scope (`grade-target.helper.ts:35`) → exit 1, `1 failed, 12 passed`. Restored → `13 passed`.
- M3: `outcomeUnknown` → `status === null` → portal suite exit 1, `5 failed | 3 passed (8)`. Restored → `8 passed (8)`.
- M4: let `SUITE_RUNNER` match prose lines → `--selftest` exit 1 (it credits probe-prose). M5: `siblingSuites` returns `[]` → `--selftest` exit 1 (it misses the probe-suite and probe_py credits). Restored → exit 0.

## Collisions

`### INV-VERIFY-191` is absent at BASE. It is also absent on `origin/feature/first-school-integration-20261215` and on every other `origin/feature/b80-*` branch (26 refs fetched); it appears only on this branch. No new gate number was added.

## Not run here

- `npm ci` in backend refused (EUSAGE: package.json and package-lock.json are out of sync; the branch does not touch either file). I used the backend node_modules installed by pnpm.
- No Docker: no canonical backend battery, no real-PG runs. No browser.
- release-artifact-http-census: needs backend/dist.
- I did not re-derive the G4.2 census in the evidence doc.
