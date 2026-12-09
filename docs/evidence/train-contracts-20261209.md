# Contracts train integration receipt

Local integration only. Full backend, portal and Flutter suites and the merge
battery are NOT RUN (orchestrator). Generated client/API projections remain the
combined branch's bytes for orchestrator regeneration; this is not release proof.

## Branch dispositions, in requested order

- `salvage/comm-fr023-dispatch-v2-20261206`: brought in by `41d006400c`.
  Preserved machine-credential guard order and SEC-017 route exclusion; measured
  compiled-route census is 3233 with 104 typed bindings at this step.
- `fix/scan-contract-fixes-20261206`: BLOCKED, no commit. Its bounded retry helper
  at `backend/src/common/guards/throttle-retry-after.helper.ts:9-13` caps the
  remaining delay at the configured bucket duration. The newer train test
  `backend/src/common/guards/rate-limit-retry.SEC-029.http.spec.ts:148-158` requires
  the actual storage-reported remaining delay (137.2 seconds becomes 138), even
  when longer than that duration. The attempted combination reproduced seven
  failures in that file, rerun alone, and was reversed without changing history.
  A second collision was `Shared throttle target not resolved:
  AdminController_cleanupTestData` because the train retains that operation as
  contract-only metadata rather than registering its destructive controller.
- `salvage/pf-g2-1-catalogue-b-20261206`: brought in by `664c1dafbf`.
  Both timetable and communication catalogue scope classifications remain.
  Built-artifact HTTP census measured 2788 non-catalogued bindings and 113 typed
  bindings, including the earlier communication dispatch addition.
- `feature/p53-job-envelope-validation-20261206`: BLOCKED, no commit. The branch's
  `backend/src/queues/start-now-32-dispatch.spec.ts:289-301` requires malformed
  jobs to return to `pending` with an ordinary retry budget. The train's
  `backend/src/queues/job-drain-run.helper.ts:38-60` permanently refuses malformed
  jobs with fixed codes and a redacted payload. Its strict kind/scope admission
  also rejects tenantless email and non-UUID tenant/resource fixtures that the
  older branch calls legitimate. No assertion was relaxed to combine these
  contradictory contracts. The squash was reversed; this was a source/test
  contradiction review, not a claimed execution of the branch's new suites.
- `salvage/preflight-g4-2-cursor-binding-20261206`: BLOCKED, no commit. The train's
  `backend/src/audit/g42-audit-school-cursor.spec.ts:115-125` explicitly requires
  first-unseen inclusive Prisma continuation (`take: 3`, cursor `row-06`,
  `skip: 0`). The branch replaces it with last-returned compound raw-SQL seek
  and hydration; its `backend/src/audit/audit-search.service.spec.ts:361` requires
  a raw query on valid continuation, and
  `backend/src/common/compound-keyset-page.helper.ts:127-135` mints the last
  returned position. Preserving the train's newer structure and both sets of
  assertions requires a separately reviewed reconciliation, not choosing one
  source side wholesale. The squash was reversed. No branch-suite pass is claimed.
- `fix/pc-job-idempotency-upload-20261208`: brought in by the commit containing
  this receipt. Preserved newer storage/quarantine structure and machine-intake
  documentation; added replay-marker checks, byte/purpose confirmation checks,
  filename normalization and the source-derived handler disposition census.

No branch was classified ALREADY-PRESENT: the blocked branches still contain
missing work, but their contradictory tests were not discarded.

## Decisions taken

- Used the per-branch, one-squash-commit procedure, rather than combining unrelated
  source branches into a single commit.
- Kept combined copies of `backend/openapi.json`,
  `backend/operation-catalogue.json`, and
  `packages/shared/src/api/generated/operations.ts`. Dart changes from the blocked
  cursor branch were also discarded; there is no integrated Dart projection.
- Renumbered only the newly imported colliding clauses to `INV-CONC-067` and
  `INV-STORAGE-031`, with their incoming code, tests, gate and documentation
  references updated. Existing `INV-CONC-066` and `INV-STORAGE-030` remain intact.
- Applied the standing registration authorization: registered the existing agent
  configuration suite at its measured 27 tests, registered the mutation replay
  CLI's read-only Git-baseline/temporary-fixture behavior in the maintenance
  registry, and registered the two added migration suites. Migration file/test
  floors only increased to 195 / 1178 portable / 1229 total; existing finance
  and school-scope floors remain unchanged. Duplicate stale floor declarations
  were removed, while every wiring assertion was retained and updated.
- Regenerated restore-note dependency declarations using the approved checker
  `--write --check` and declaration writer, which changed comments in three
  existing migrations only. No existing migration SQL was edited or applied.
- Regenerated Prisma Client offline with `DOTENV_CONFIG_PATH=/dev/null` before
  typechecking the new schema. No credential file or live provider was used.
- Fixed pre-existing lint-only defects exposed in the touched registry/wiring
  scripts: one unused local declaration and equivalent regex spelling changes.

## Execution evidence from this worker session

Each result below is a literal command-output line, not inherited branch evidence.
Backend Jest commands use `--runTestsByPath` and `--maxWorkers=2`; portal Vitest
commands use `--maxWorkers=2`. All typechecks ran in the background with a 10240 MB
Node heap and a command timeout of 1800 seconds.

| Command / scope | Output line |
| --- | --- |
| Changed communication backend suites, `npx jest --runTestsByPath ... --maxWorkers=2` | `COMM_BRANCH_JEST rc=0` |
| Communication portal suites, `npx vitest run ... --maxWorkers=2` | `COMM_PORTAL_TESTS rc=0` |
| Communication migration and queue-privacy PGlite suites, `node --test --test-concurrency=2 ...` | `COMM_PGLITE rc=0` |
| `DOTENV_CONFIG_PATH=/dev/null npx prisma generate` | `COMM_PRISMA_GENERATE rc=0` |
| `NODE_OPTIONS=--max-old-space-size=10240 npx tsc -p tsconfig.build.json --noEmit` after Prisma generation | `COMM_BACKEND_TSC_AFTER_GENERATE rc=0` |
| `bash scripts/portal-typecheck-ratchet.sh` from portal | `COMM_PORTAL_TYPECHECK rc=0` |
| `sh scripts/portal-vacuous-test-ratchet.sh` | `COMM_PORTAL_VACUITY rc=0` |
| Timetable changed backend suites | `G21_BRANCH_JEST_AFTER rc=0` |
| Timetable backend typecheck | `G21_BACKEND_TSC rc=0` |
| `NODE_OPTIONS=--max-old-space-size=10240 npx nest build` | `G21_NEST_BUILD rc=0` |
| `node --test --test-concurrency=1 scripts/release-artifact-http-census.test.mjs` | `G21_HTTP_CENSUS rc=0` |
| Same HTTP census | `G5.5 HTTP census: non-catalogued=2788 refused-404-disabled=2788` |
| Same HTTP census | `G5.5 typed answers: 503 RELEASE_AUTHORITY_UNAVAILABLE x113` |
| SEC-029 conflict rerun alone | `SCAN_SEC029_ALONE rc=1` |
| Upload branch changed suites and proxy preservation | `PC_BRANCH_JEST_CORRECTED rc=0` |
| Upload branch backend typecheck | `PC_BACKEND_TSC rc=0` |
| Newer queue and audit preservation suites | `TRAIN_NEWER_CONTRACT_REGRESSIONS rc=0` |
| Restored upload guards and sibling suites | `PC_UPLOAD_RESTORED_AND_SIBLINGS rc=0` |
| Restored marker contract with production SQL on PGlite | `PC_MARKER_RESTORED rc=0` |

The upload command initially also named a nonexistent `job-lease.helper.spec.ts`;
that command exited 1 and is not pass evidence. The corrected command above ran
only real paths, and the actual `job-lease.fr-002.spec.ts` passed in the newer
contract preservation run. No full suite was run.

## Mutation sensitivity (fresh executions)

- Removed the new pre-effect SQL condition temporarily. The idempotency contract
  produced `Tests:       5 failed, 6 passed, 11 total` and
  `PC_MARKER_REMOVED_MUTATION rc=1`. Restoring it produced
  `Tests:       11 passed, 11 total` and `PC_MARKER_RESTORED rc=0`.
- Removed actual-byte refusal and current-purpose admission temporarily. Both new
  upload suites failed: `Tests:       6 failed, 20 passed, 26 total` and
  `PC_UPLOAD_GUARDS_REMOVED_MUTATION rc=1`. Restored guards passed with the sibling
  suites: `Tests:       56 passed, 56 total` and
  `PC_UPLOAD_RESTORED_AND_SIBLINGS rc=0`.
- Imported communication/timetable mutation receipts remain historical; their
  focused tests were rerun here, but their entire mutation matrices were not.

## Self-check and remaining work

The self-check ran. Required per-branch syntax, traceability, script registration,
bounded-query and source-size checks passed before the successful squashes.
Maintenance-policy, gate-floor and R122 wiring checks also passed. Changed backend
and portal TypeScript files were linted; changed scripts were linted from the
repository root with the existing explicit ESLint config and zero warnings.
The final checks are session-logged, not a CI-wide or convergence claim.

The prescribed OpenAPI freshness check intentionally detects the retained generated
copy: `FAIL: backend/openapi.json is stale. Run: cd backend && npm run swagger:export`
and `TRAIN_OPENAPI_FRESHNESS rc=1`. Its first difference is the added
`/api/v1/communication/dispatches` operation. Regeneration is left to the
orchestrator, as required by this integration task. Backward compatibility and
response-schema checks against the retained projection exited 0; that does not
establish freshness of the new source projection.

Same-shape review: all three confirmation boundaries are covered by byte/purpose
checks; queued email/SMS kinds share the strengthened pre-effect marker condition.
The six scheduled/internal-handler OPEN dispositions printed by the imported
contract remain in `docs/audit/PC_JOBS_UPLOAD_20261208.md`; this integration does
not close those findings or activate any release operation.
