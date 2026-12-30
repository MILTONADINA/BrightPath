REPAIR real-tests-p1: 1 blocker fixed, 1 should-fix fixed, 4 left (notes 3-6: proven elsewhere or style, not small/safe); decisions needed: merged-batch floor re-derivation for gate [11] (see Decisions)

DELIVER: feature/b80-cloud7-repair-real-tests-p1-20261218 (base b1b221f58 = tip of feature/b80-cloud6-real-tests-p1-20261218). Fix commit 1f6ce9198; head = the commit adding this file.

## What changed
- Finding 1 (should-fix, lost assertion): restored 'defaults current_step to 1 when not provided' in organization.service.spec.ts, inside describe('updateOnboardingState') — asserts `onboarding_state.create` data has `current_step: 1` and the result equals the created row (typed DTO, no `as any`). The comment that claimed it "proven above" now names its real location (updateOnboardingState › title).
- Class sweep: every quoted test title in a comment added by this branch (backend/src, vs 3cb2ce2e9d) was checked against all backend spec titles: before the fix `quoted=8 missing=1` (this one), after `quoted=8 missing=0`.
- Finding 2 (blocker, gate [11]): cause = hard-coded MIN_BLOCKS=2300 not re-derived after a legitimate drop. Per the documented procedure: per-file detector count over the 48 changed specs base -> branch = 284 -> 0, files_increased=0, selftest PASS; MIN_BLOCKS 2300 -> 2075 (just under live 2100, provenance comment), baseline TIGHTENED 2384 -> 2100 via shrink-only `--update`.

## Commands (last lines)
- `npx jest src/organization` -> `Tests: 647 passed, 647 total`
- `sh scripts/assertion-free-spec-ratchet.sh` -> `PASS` (exit 0; `2100 (baseline 2100)`); `--selftest` -> exit 0
- `bash -n scripts/ci-local-gates.sh` -> exit 0; `node scripts/check-spec-traceability.mjs` -> exit 0
- `npx prettier --check src/organization/organization.service.spec.ts` -> `All matched files use Prettier code style!`

## Mutation proofs
- organization-onboarding.service.ts:67 `|| 1` -> `|| 2`: `npx jest src/organization` -> `Tests: 1 failed, 646 passed, 647 total` (verdict: survived on the reviewed branch); restored -> `647 passed`.
- MIN_BLOCKS=2101 -> `FAIL: detector found only 2100 ... (floor 2101)` exit 1; restored -> PASS.
- planted `catch (_) {}` -> `FAIL: assertion-free spec blocks INCREASED (2100 -> 2101)`; removed -> PASS.
- quoted-title sweep: reviewed-branch spec content -> `missing=1`; fixed -> `missing=0`.

## Left (notes)
- 3 disciplinary-sanction-update.helper.ts:40 requireActorId mutant survives one test; killed 18x elsewhere in src/disciplinary.
- 4 users/organization-onboarding controller tests pin empty sub/tenant forwarding (SupabaseGuard stops it upstream) — product-design question, not changed.
- 5 three copies of the retired createIncident() proof; 6 backup restore rows carry no tenant_id (forcing mutant still killed). Style only.

## Could not run here
Canonical Docker backend verification (no Docker daemon); full ci-local-gates.sh; full backend coverage run (time budget; one test was added, none removed).

## Decisions needed from the CTO
- Gate [11] floor/baseline are re-derived per branch (p1/p2/p3 touch the same two lines). Merging more than one conflicts there; the merged batch (verdict: 1198 for p1+p2+p3+p5) must be re-derived once with the same proof. Approve.

## LESSONS
- deleted assertion hidden behind a comment that says "proven above" | test restored, comment points to it | no tool checks that a comment-quoted test title exists | class check run as a one-off sweep script (not yet a gate: a new gate needs a clause id this task does not reserve) | missing=1 -> 0 above
- report file missing from the first commit | added in a second commit | heredoc into docs/evidence/cloud-reports/ failed because the directory did not exist on this base and the command did not stop | mkdir -p before writing; check `git status` lists the report before committing | this commit
- gate [11] red after legitimate improvement | floor re-derived with proof, baseline tightened | scripts/assertion-free-spec-ratchet.sh:84 absolute floor coupled to a falling count | needs a CTO design call | mutation proofs above
