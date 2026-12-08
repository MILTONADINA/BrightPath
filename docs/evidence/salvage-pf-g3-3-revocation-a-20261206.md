# PF-G3.3 revocation A salvage — 2026-12-06

## Scope and provenance

Roadmap item: salvage unmerged verified-looking work; PF-G3.3 revocation A /
preflight G3.3 (the identity/capability criterion now at
`docs/architecture/PREFLIGHT_CHECKLIST.md:78`). This records bounded local
verification, not graph admission, canonical closure, release readiness or live
status.

Destination baseline: `f6c382cbaa858222b436611c415dac76c41bf364`, branch
`salvage/pf-g3-3-revocation-a-20261206`. Read-only source:
`/Users/milto/Projects/BrightPath-runtime/work/w-pf-g3-3-revocation-a-1202`,
HEAD `41df09ab97af949284b0d06e2f5f0f0294d4f567`.

The requested source inventory was run:

```text
git -C /Users/milto/Projects/BrightPath-runtime/work/w-pf-g3-3-revocation-a-1202 log --oneline origin/dev..HEAD
41df09ab97 test(preflight): prove G3.3 entry 14 admission scope and revocation through the real offline guard
0aa0e76851 test(preflight): build the G3.3 guard store double through Nest DI, not a cast
59ce01bfa7 test(preflight): prove G3.3 per-operation revocation for the first half of the release catalogue

git -C /Users/milto/Projects/BrightPath-runtime/work/w-pf-g3-3-revocation-a-1202 status --short
?? backend/src/common/tenancy/G3.3.finance-declared-chain.spec.ts

git -C /Users/milto/Projects/BrightPath-runtime/work/w-pf-g3-3-revocation-a-1202 diff HEAD --stat
(no output)

git -C /Users/milto/Projects/BrightPath-runtime/work/w-pf-g3-3-revocation-a-1202 ls-files --others --exclude-standard
backend/src/common/tenancy/G3.3.finance-declared-chain.spec.ts
```

Inventory command group: exit 0. Source status was read again after recovery and
still contained only that untracked spec. No source writes were performed.

`git fetch /Users/milto/Projects/BrightPath-runtime/work/w-pf-g3-3-revocation-a-1202 HEAD`
exited 0. Although `git cherry -v HEAD FETCH_HEAD` listed the three source
commits with `+`, the final tracked files already match dev:

```text
git diff --exit-code HEAD FETCH_HEAD -- backend/src/common/tenancy/G3.3.first-half-operations.spec.ts backend/src/common/tenancy/G3.3.conflict-read-revocation.spec.ts docs/evidence/preflight-g3-3-revocation-a-20261202.md
already_on_dev_tracked_files_identical_exit=0

git log -1 --format='%h %s' -- backend/src/common/tenancy/G3.3.first-half-operations.spec.ts
83ddb7738d squash: pf-g3-3-revocation-a (41df09ab97) into batch 56
```

Dropped as already present: all three committed patches, including the Nest DI
correction, conflict-read proof and historical evidence document. No duplicate
cherry-pick was needed; those destination files remain unchanged. The required
tracked-worktree transfer
(`git -C <source> diff HEAD --binary | git apply --3way --allow-empty`) exited 0
with no patch. Only the untracked source test needed recovery.

## Recovered boundary and requirement trace

Added `backend/src/common/tenancy/G3.3.finance-declared-chain.spec.ts` from the
read-only source. It enumerates all 36 compiled finance-collection routes
carrying the capability guard across 12 controller families, pins their declared
guard variants, and exercises the real contract, applicability and capability
guards through Nest DI. The compiled empty release admission set and an empty
grant store are explicit fixture inputs.

Reconciliation strengthens the recovered test without changing production: fresh
request per walk, exact executed-step assertions, correct short-circuiting on a
false guard result with its own regression, module teardown and mock
restoration. All original assertions are retained. The first-half, census and
conflict-read specs and production safeguards are unchanged.

Trace (supplemental boundary evidence, not whole-row discharge):

- Feature 19 FR-001/003/005/008: `BP-GLOBAL-AC-003/004/013` and
  `BP-RELEASE-AC-001`; authority/scoped capability checks, operation contracts,
  and refusal before domain work for unadmitted requirements.
- Existing revocation proofs advance feature 30 FR-003/004/006/016:
  `BP-BLUEPRINT-0135-001`, `BP-BLUEPRINT-0142-001`, `BP-GRANT-REVOKE-001`;
  especially `BP-BLUEPRINT-0135-AC-001` and `BP-BLUEPRINT-0142-AC-001`. The
  mutation below re-exercises the direct-request revocation boundary only.

## Verification commands and result lines

Jest commands run from `backend/` after
`export NODE_PATH="$PWD/../node_modules/.pnpm/tslib@2.8.1/node_modules"`. Every
Jest invocation used `--maxWorkers=3`; no whole-backend suite ran.

### Initial recovery and final restored tests

```sh
NODE_OPTIONS=--max-old-space-size=8192 npx jest --runTestsByPath src/common/tenancy/G3.3.first-half-operations.spec.ts src/common/tenancy/G3.3.conflict-read-revocation.spec.ts src/common/tenancy/G3.3.finance-declared-chain.spec.ts src/common/tenancy/G3.3.catalogue-scope-census.spec.ts src/common/tenancy/G3.3.finance-guard-scope-matrix.spec.ts --maxWorkers=3
```

Initial recovered source: exit 0, `Test Suites: 5 passed, 5 total` and
`Tests:       92 passed, 92 total`. That initial run also emitted:

```text
A worker process has failed to exit gracefully and has been force exited. This is likely caused by tests leaking due to improper teardown. Try running with --detectOpenHandles to find leaks. Active timers can also cause this, ensure that .unref() was called on them.
```

The diagnostic below timed out with exit 124; it is not a passing check or an
identified root cause:

```sh
NODE_OPTIONS=--max-old-space-size=8192 npx jest --runTestsByPath src/common/tenancy/G3.3.finance-declared-chain.spec.ts --maxWorkers=3 --detectOpenHandles
```

Exact result: `[Command timed out after 600s]`. Normal bounded reruns completed.
After the recovered test was strengthened and both mutations restored, the
five-suite command above exited 0:

```text
Test Suites: 5 passed, 5 total
Tests:       93 passed, 93 total
g33_restored_jest_exit=0
```

All seven common/tenancy suites plus nine directly related guard/policy suites:

```sh
NODE_OPTIONS=--max-old-space-size=8192 npx jest --runTestsByPath src/common/tenancy/G3.3.first-half-operations.spec.ts src/common/tenancy/G3.3.conflict-read-revocation.spec.ts src/common/tenancy/G3.3.finance-declared-chain.spec.ts src/common/tenancy/G3.3.catalogue-scope-census.spec.ts src/common/tenancy/G3.3.finance-guard-scope-matrix.spec.ts src/common/tenancy/G6.3.two-tenant-sibling-school.spec.ts src/common/tenancy/G6.3.two-tenant-service-paths.spec.ts src/finance-collection/contracts/finance-collection-operation-contract.guard.edges.spec.ts src/finance-collection/contracts/finance-collection-scope.fr-001.spec.ts src/finance-collection/contracts/finance-collection-operation.fr-003.spec.ts src/finance-collection/finance-collection-capability.fr-005.spec.ts src/finance-collection/finance-collection-capability.any-of.spec.ts src/finance-collection/applicability/finance-collection-applicability.decision.spec.ts src/finance-collection/applicability/finance-collection-release-admission.spec.ts src/finance-adjustments/finance-adjustments-admission.guard.spec.ts src/offline/offline-recovery.helper.spec.ts --maxWorkers=3
```

Exit 0; the final summary was:

```text
Test Suites: 16 passed, 16 total
Tests:       253 passed, 253 total
Snapshots:   0 total
touched_module_preservation_jest_exit=0
```

These final runs emitted no worker force-exit warning. They do not establish why
the earlier diagnostic timed out or replace the canonical backend battery.

### Type checking, lint, format and invariant checks

Both background build-typecheck runs used a command timeout of at least 1200 s:

```sh
NODE_OPTIONS=--max-old-space-size=8192 npx tsc -p tsconfig.build.json --noEmit > /Users/milto/.hermes/cache/scratch/salvage-pf-g3-3-revocation-a-tsc-restored.log 2>&1
```

Initial and restored exits: 0. Final wrapper output:
`restored_backend_build_typecheck_exit=0`. The log contains npm command notices
and no TypeScript diagnostics. This is the build config, which excludes specs;
Jest is transpile-only, so it is not a separate test-source typecheck claim.

The initial log was created using the shell's actual TMPDIR (which differed from
the runtime description), then moved to the Hermes scratch directory; subsequent
logs used the explicit scratch path.

From `backend/`:

```sh
npx prettier --write src/common/tenancy/G3.3.finance-declared-chain.spec.ts
npx eslint --max-warnings=0 src/common/tenancy/G3.3.finance-declared-chain.spec.ts
npx prettier --check src/common/tenancy/G3.3.finance-declared-chain.spec.ts
```

All exited 0. Final lines: `final_chain_eslint_exit=0`,
`All matched files use Prettier code style!`,
`final_chain_prettier_check_exit=0`. The evidence document also receives
targeted Prettier write/check before commit.

From the root:

```sh
node scripts/check-spec-traceability.mjs
node scripts/check-tenancy-invariants.mjs
git diff --check
```

All exited 0. Exact result lines:

```text
spec traceability: 405 clauses, 104 gates, 390 mechanical, 13 PROCESS, 0 UNENFORCED, 403 falsifiable / 0 not, 403 justified
PASS
final_spec_traceability_exit=0
tenancy invariants: 537 findings (TENANCY-001=530, TENANCY-002=7); 210 current / 210 recorded identities; 11 sanctioned IDENTITY_LIFECYCLE decisions; 316 triaged BASELINE; 9236 tenant-scoped calls scanned
final_tenancy_invariants_exit=0
diff_check_exit=0
```

The tenancy check passes its existing recorded-identity policy; this is not a
zero-findings claim. No baseline, threshold or ratchet was edited.

## Mutation proofs (expected failing runs, then restored passing runs)

1. In `finance-collection-applicability.guard.ts`, temporarily replaced
   `throw operationDisabled();` with `return true;` (unadmitted requirements
   bypass applicability). Ran:

   ```sh
   NODE_OPTIONS=--max-old-space-size=8192 npx jest --runTestsByPath src/common/tenancy/G3.3.finance-declared-chain.spec.ts --maxWorkers=3
   ```

   Expected exit 1, observed `applicability_bypass_mutation_exit=1`:

   ```text
   Test Suites: 1 failed, 1 total
   Tests:       12 failed, 3 passed, 15 total
   ```

   Failure evidence included expected
   `FinanceCollectionApplicabilityGuard:404 RELEASE.OPERATION.DISABLED` becoming
   `FinanceCollectionApplicabilityGuard:pass`, followed by
   `FinanceCollectionCapabilityGuard:403`. The guard was restored with a patch.
   The same focused command then exited 0:

   ```text
   Test Suites: 1 passed, 1 total
   Tests:       15 passed, 15 total
   applicability_restored_jest_exit=0
   ```

2. In `school-capability-grants.helper.ts`, temporarily changed
   `return page.filter((r) => !gone.has(r.id) && r.organization_id);` to
   `return page.filter((r) => r.organization_id);`. Ran:

   ```sh
   NODE_OPTIONS=--max-old-space-size=8192 npx jest --runTestsByPath src/common/tenancy/G3.3.first-half-operations.spec.ts --maxWorkers=3
   ```

   Expected exit 1, observed `revocation_filter_mutation_exit=1`:

   ```text
   Test Suites: 1 failed, 1 total
   Tests:       15 failed, 42 passed, 57 total
   ```

   The first failing operation was `finance.settlement.record_manual`: its
   `afterRevocation` result changed from `403 FINANCE.CAPABILITY.DENIED` to
   `ADMIT:a1a1a1a1-0000-4000-8000-00000000a001`. Restored with a patch, then
   reran all five G3.3 suites and the 16-suite preservation command above, both
   exit 0. Exact restoration check:

   ```text
   git diff --exit-code -- backend/src/auth/role-grants/school-capability-grants.helper.ts backend/src/finance-collection/applicability/finance-collection-applicability.guard.ts
   production_mutations_restored_exit=0
   ```

Raw mutation logs are session-local scratch artifacts, not canonical receipts:
`/Users/milto/.hermes/cache/scratch/salvage-pf-g3-3-revocation-a-mutation.log`
and
`/Users/milto/.hermes/cache/scratch/salvage-pf-g3-3-revocation-a-revocation-mutation.log`.
The relevant outcomes and failure differences are retained above.

## Remaining gaps and checks not run

G3.3 stays PARTIAL. The new chain walk assumes authentication succeeds:
`SupabaseGuard` is explicitly NOT_RUN, and global guards/interceptors/handlers
are not executed. It proves no authenticated HTTP journey, resource disclosure,
relationship/purpose condition, delayed job/event/file/replay revocation or
cross-instance propagation. Existing conflict-read tests exercise admission, not
the service's row-level school refusal. Other first-half non-finance paths
remain NOT_PROVEN in that matrix; operations with no school-role holder have no
positive authority fixture. Adjustments admission is still compiled closed; its
positive authority scenarios hold only its admission predicate open. These are
separate implementation/verification boundaries, not reasons to weaken
assertions or enable a release row in this salvage.

NOT RUN: canonical backend/Docker/PostgreSQL verification. The worker task
forbids the whole backend suite, and no database or live-system change is within
this task. Gate [28] remains an external canonical-runner prerequisite.

NOT APPLICABLE: migration RLS checks, operation-catalogue tests, OpenAPI/SDK
regeneration and portal tests: only a backend spec and this evidence document
are added. No migration, controller, DTO, operation, generated file or portal
source changed. No production file remains changed after the mutation proofs.
