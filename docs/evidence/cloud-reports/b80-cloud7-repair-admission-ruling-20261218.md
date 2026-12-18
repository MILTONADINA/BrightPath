REPAIR admission-ruling: 1 blockers fixed, 2 should-fix fixed, 0 left (finding 3 fixed by safe default: kept UNMAPPED+pinned, not mapped); decisions needed: (1) does row 19 BP-ACADEMIC-ASSIGNMENT-001 or row 29 BP-ASSESSMENT-DEFINE-001 own academic.assessment_assignment.list_mine/list_school/list_holders? (2) owner re-sign over the new MANIFEST_VERIFIER policy digest (OWNER-ONLY, unchanged by this repair)

DELIVER feature/b80-cloud7-repair-admission-ruling-20261218, BASE ea6830659 (tip of BRANCH). Head: see `git log` (this file is the last commit).

## What changed
- F1 BLOCKER (census suites red): re-targeted to the ruled catalogue, no assertion loosened.
  - G3.3.catalogue-scope-census: CATALOGUED_TENANT_ROUTES 106->111 (measured); LocalePolicyCapabilityGuard 7->11; new pinned decider PrivacyRightsEmptyGrantGate (1) for POST /privacy/rights-cases (RolesGuard over the EMPTY feature-83 grant list); new test: the TENANT_SCHOOL_RESOURCE deny_only set is exactly the 5 withheld ids and the gate's @Roles list is [] (fails closed).
  - G3.3.first-half-operations: measured N=162, 81 first-half ids, 66 guard-decided (+3 existing: finance.waiver.request, finance.waiver.decide, finance.provider.initiate), boundary finance.provider.initiate, NOT_PROVEN unchanged 15; added toContain for the 3 entrants.
  - separation-of-duty.census: new WITHHELD_ENTRIES class (5); new test: each must stay deny_only. None is claimed single- or two-actor.
- F2 SHOULD-FIX (overclaim): INV-AUTHZ-190 now says "exactly one mechanism" only in the academic/locale scope and names the 12 outside-scope static lists as debt. Class test (c2): no census exception in academic*/locale-policy/settings; outside-scope debt pinned at 12. cloud9 report first line corrected.
- F3 SHOULD-FIX (ambiguous row): safe default, not a guess. Class test (d) keeps the three assessment_assignment reads out of the typed catalogue (no non-withheld entry; all 3 bindings in release-catalogue-unmapped.baseline), so ReleaseOperationGuard refuses them as UNMAPPED and row 29's cells cannot admit them. Catalogue withholding was NOT added: class test (a) treats row 29 as list A, so withholding them needs the CTO's row ruling first (decision 1).
- F6 NOTE: FR-006 test title now says the cell term admits nothing while the cells are PENDING.
- F4 NOTE left: restricted path stays proven by release-operation-disabled.census.G5.5.spec.ts and common/guards/release-operation.guard.spec.ts P2 (verdict M1). F5 NOTE left: census (c) is lexical; behaviour tests 1, 1b, (a) cover renamed locks. F7 merge note: expect conflicts with owner-cells-packet and admission-remaining-rulings branches.
- No clause id added; no gate, floor or baseline changed; ci-local-gates.sh untouched.

## Commands (exit, last line)
- 3 census suites at BRANCH: `Tests: 4 failed, 94 passed, 98 total` (1) -> after: `Tests: 100 passed, 100 total` (0).
- jest src/common/tenancy + common/*census*: `Tests: 202 passed, 202 total` (0).
- jest --findRelatedTests (20 backend files changed since de7e46cb6): `Tests: 30387 passed, 30387 total` (0).
- class spec inv-authz-190: `Tests: 12 passed, 12 total` (0). FR-006: `Tests: 4 passed, 4 total` (0).
- tsc --noEmit (12288 MB heap) -> 0, no output. eslint on 5 changed ts -> 0.
- check-spec-traceability -> `PASS` (0). generate-operation-catalogue --check -> `count=3324 unclassified=67 check` (0).
- check-release-catalogue -> `entries=162 failures=0 ... unmapped_new=0` (0); --selftest `PASS (10 cases)` (0); node --test check-release-catalogue-unmapped `# pass 10` (0).
- bash -n scripts/ci-local-gates.sh -> 0.
- jest -c jest.repo-contract.config.js (all) -> `Tests: 1 failed, 513 passed, 514 total` (1): boot-baseline-v2 "owner show ..." (hosted-release-root.mjs show-profile exits 1). Same failure at BASE ea6830659 in a worktree (`1 failed, 31 skipped`), so pre-existing, not caused here; not diagnosed in the time box.

## Mutation proofs (copy, mutate, run, restore, cmp identical)
- M1 withheldLocaleEntry deny_only true->false: `2 failed` (G3.3 withheld test, G1.6 withheld test); restored.
- M2 PRIVACY_RIGHTS_GRANTS open: [] -> ['admin']: `1 failed` (G3.3 empty-grant gate); restored.
- M3 add an academic/ census exception with OUTSIDE_RULING: `2 failed` ((c) stale, (c2)); restored.
- M4 drop GET /api/v1/academic/assessment-assignments from the unmapped baseline: `1 failed` ((d)); restored.

## Not run in the cloud
- Canonical Docker backend verification (no daemon); full ci-local-gates.sh; production rehearsal on a signed root; portal check.

## LESSONS
- backend `npm ci --workspaces=false` fails: lock missing chokidar@4.0.3/readdirp@4.1.2 | used root pnpm install --frozen-lockfile + prisma generate (both 0) | RULES.md install line names npm ci for backend while backend deps resolve via the pnpm workspace | class check not added (RULES.md is coordinator-owned): propose RULES install = root pnpm only | proof: npm ci exit 1 (EUSAGE), pnpm exit 0.
- RULES tsc heap 6656 MB OOMs (exit 134) on this tree | ran at 12288 MB, exit 0 | RULES.md typecheck line | propose raising to 12288 | proof: 6656 -> 134, 12288 -> 0.
- Census suites outside the worker's jest scope went red | re-targeted | prior worker ran a hand-picked jest scope | `jest --findRelatedTests <changed src>` catches every census importing the catalogue | proof: this run 30387 passed after fix; the 3 suites fail at BRANCH.
