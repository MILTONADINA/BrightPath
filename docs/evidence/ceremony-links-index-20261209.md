# Recovery/setup second issuance: schema and store agreement

## Scope and decisions taken

Local implementation evidence only; no deployment, live migration, graph
admission or release-readiness claim. Base: origin/dev
`2e456586982a3d591b2623a23ca203b8b59878e3`.

- Feature 05 FR-013 and AUTH-CEREMONY-LIFETIMES bound live recovery/setup links
  by the configured issue limit, not by one-live uniqueness. Keep the production
  store unchanged; replace the stale database index in one new migration.
- Add INV-DATA-034 (highest origin/dev DATA identifier 013 plus the authorized
  collision-avoidance offset 20). Update the feature 05 FR-013 row under the
  task's standing authorization to update the feature spec.
- Extend the existing `ceremony-db-bounds.repo-contract.test.ts`, already
  discovered by `backend/jest.repo-contract.config.js` and gate [84]. No new
  suite-registration registry or floor change is needed. Its PGlite child runs
  the production `CeremonyLinkStore.issue`; its adapter translates Prisma calls
  to SQL, including transactions, predicates, ordering and bounded reads. It
  does not reproduce issuance decisions in a fake store.
- Exercise 1800-second recovery and 259200-second setup links. The retirement
  scenario uses a valid 60-second configured issue window to cross windows while
  recovery links remain unexpired; this is test configuration, not a change to
  the release profile's 3600-second window.
- Keep the concurrent-completion fixture's actual original issuance indexes and
  apply the new migration instead of slicing those indexes out of the fixture.
  Completion exclusivity and single-use token-digest uniqueness remain intact.
- Generate restore declarations only with the canonical dependency writer and
  comment generator. The original ceremony migration changes only its generated
  revert-first comment. RLS, policies, grants and table constraints are
  unchanged.
- Prefer forward recovery: restoring one-live uniqueness would be blocked by
  duplicate unconsumed/uninvalidated links, even expired ones. Do not delete
  links or completion receipts to force a rollback.

## Reproduction, fixed behavior and mutation

Before creating the migration, from backend:

    npx jest -c jest.repo-contract.config.js --runTestsByPath src/auth/web-ceremonies/ceremony-db-bounds.repo-contract.test.ts --maxWorkers=2

Observed `Tests:       5 failed, 4 passed, 9 total` and
`PRE_MIGRATION_JEST_EXIT=1`. Both recovery and setup second-issuance tests and
both oldest-at-limit tests failed with PostgreSQL code `23505`, constraint
`bff_ceremony_links_one_live`. The fifth failure was the index catalogue test.
The four existing CHECK/replay tests passed. No existing assertion was removed.

After adding the migration, the same command returned
`Tests:       9 passed, 9 total` and `POST_MIGRATION_JEST_EXIT=0`. The suite
additionally now contains two automated stale-index mutation cases.

The explicit mutation command, from backend:

    node src/auth/web-ceremonies/ceremony-db-bounds.pglite-runner.cjs --recreate-unique-index --assert-issuance

re-creates the old unique index only in a disposable in-process database. It
returns `STALE_INDEX_MUTATION_EXIT=1`: second issuance and oldest-at-limit
scenarios for both purposes fail with `23505` on that exact index. No repository
migration is altered for the mutation. The normal passing run is separate.

## Why existing gates missed it

Gate [84] should have caught the schema/store mismatch, but the existing
whole-chain ceremony test inserted only invalidated rows to probe CHECK bounds;
it never called the production issuance path for a second live link. The
concurrent-completion fixture deliberately sliced the original migration before
its indexes, so it could model sibling claims without observing uniqueness. Unit
issuance tests used delegate doubles. Structural migration replay checks columns
and migration success, not whether application behavior agrees with a partial
unique index. The existing registered suite now exercises that missing
production-store boundary on the whole schema, and the concurrent-completion
fixture retains the indexes.

## Same-shape sweep

Search scope: all migration `CREATE UNIQUE INDEX` statements, then the complete
715-migration replay's `pg_indexes` catalogue for authentication/BFF,
invitation, elevation, impersonation and user-session tables. The resulting
catalogue has 11 partial unique indexes. Compare these with current application
writers; "consistent" means no changed multiplicity rule conflicting with
uniqueness was found in this bounded review, not a general security
certification.

| Table                  | Live-row/index rule                                                                                                                                                   | Current writer evidence                                                                                                                                                                                                                | Verdict                                                                              |
| ---------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| bff_ceremony_links     | Old `bff_ceremony_links_one_live` incorrectly allowed one per account/purpose; replaced with non-unique `(user_id, purpose, created_at)` partial index                | `backend/src/auth/web-ceremonies/ceremony-link.store.ts:151` preserves siblings up to issueLimit                                                                                                                                       | FIXED: stale uniqueness removed                                                      |
| bff_ceremony_attempts  | `bff_ceremony_attempts_one_in_flight`, one PENDING per ceremony/flight digest                                                                                         | `backend/src/auth/web-ceremonies/provider-attempt.store.ts:26` documents exactly one in-flight attempt and begin returns null for uniqueness conflict                                                                                  | CONSISTENT: retain                                                                   |
| bff_ceremony_failures  | No one-live unique index; multiple reservations/failures per verification window                                                                                      | `backend/src/auth/web-ceremonies/ceremony-budget.store.ts:73` creates then counts reservations                                                                                                                                         | CONSISTENT: no stale index                                                           |
| mfa_factor_bindings    | No one-live unique index; active ceiling trigger allows two ACTIVE factors, uniqueness is factor/intent identity                                                      | `backend/src/auth/web-ceremonies/mfa-binding.store.ts:75` reads two active factors; replacement retires the old binding at :150                                                                                                        | CONSISTENT: retain two-factor ceiling                                                |
| auth_ceremonies        | Pending-subject index is non-unique; token hash is unique                                                                                                             | `backend/src/auth-ceremonies/auth-ceremony.store.ts:37` supersedes unclaimed pending artifacts before issue                                                                                                                            | CONSISTENT: no stale one-live index                                                  |
| session_elevations     | `session_elevations_one_active` on coalesced tenant/user/session/purpose, revoked_at NULL                                                                             | `backend/src/auth/web-credentials/session-elevation.store.ts:48` revokes previous matching elevation in the same transaction before create                                                                                             | CONSISTENT: retain; NULL platform scope already covered by the later index migration |
| auth_mfa_elevations    | `auth_mfa_elevations_live`, one unrevoked per subject/provider session                                                                                                | `backend/src/auth/web-ceremonies/bff-mfa-custody.helper.ts:94` revokes before renewal; `backend/src/auth-ceremonies/mfa-elevation.helper.ts:43` and migration `20261110124604_05_mfa_session_elevation.sql:45` keep one-live semantics | CONSISTENT: retain                                                                   |
| identity_invitations   | `identity_invitations_one_pending_idx` per tenant/school/contact and guardian pending index per tenant/relationship; revoke-intent index is idempotency, not liveness | `backend/src/identity/identity-invitation-issue.helper.ts:166` deliberately refuses duplicate pending issue; guardian relationship binding at :102                                                                                     | CONSISTENT: retain both pending constraints                                          |
| user_invitations_v2    | Tenant/email and tenant/username uniqueness excludes revoked tombstones, not accepted or cancelled rows                                                               | `backend/src/onboarding/onboarding-invitation-persistence.helper.ts:42` excludes revoked rows, updates a reissuable existing row; `backend/src/onboarding/invitation-reissue.service.ts:96` revokes before creating replacement        | CONSISTENT: application matches partial key                                          |
| invitation_revocations | `invitation_revocations_reissued_key` is a unique non-null replacement reference, not one live invitation                                                             | `backend/src/onboarding/invitation-reissue.service.ts:75` reconciles intent replay and :111 records the one replacement reference atomically                                                                                           | CONSISTENT: idempotency, not live-row bound                                          |
| impersonation_logs     | `impersonation_one_live_web_elevation` per BFF session; separate web-start intent index                                                                               | `backend/src/auth/browser-support-elevation.service.ts:89` closes stale elevations, reconciles intent, then at :102 refuses an existing live support elevation before insert                                                           | CONSISTENT: retain                                                                   |
| bff_sessions           | No one-live per-user index; handle hash and session id identify separate sessions                                                                                     | `backend/src/auth/bff-session.store.ts:151` creates a distinct session via `bff_create_session`; migration `20260906020000_durable_bff_sessions.sql:82` consumes one login attempt                                                     | CONSISTENT: multiple sessions are permitted                                          |
| bff_login_attempts     | No one-live per-user unique index; attempt id identifies the one-use attempt                                                                                          | Migration `20260906020000_durable_bff_sessions.sql:68` creates a distinct attempt and :92 consumes the exact attempt                                                                                                                   | CONSISTENT: no stale index                                                           |
| user_sessions          | No one-live per-account partial unique index; user/session-token identity is separate from liveness                                                                   | `backend/src/auth/session-tracking.helper.ts:169` locks the user/session key, updates it or inserts another distinct session                                                                                                           | CONSISTENT: no stale index                                                           |

Sweep total: 14 tables; one stale live-row uniqueness rule fixed, no additional
changed-multiplicity conflict found. Academic ceremony/attendance sessions are
not authentication ceremonies and are outside this migration family.

## Validation and remaining gate failure

Executed in this session:

- Targeted web-ceremonies, auth-ceremonies and public-surface G25 unit suites:
  99 suites, 795 tests passed, `CEREMONY_UNIT_EXIT=0`; all Jest runs capped at
  two workers. Full backend/portal/Flutter suites NOT RUN (orchestrator).
- Folder repository-contract suites on the final strengthened concurrency
  fixture: 3 suites, 44 tests passed, `FINAL_REPO_CONTRACT_AND_LINT_EXIT=0`.
- Whole-chain Prisma replay proof:
  `node --test --test-concurrency=1 supabase/migrations/tests/whole_chain_prisma_parity.test.mjs`:
  3 passed, zero failures/skips, `WHOLE_CHAIN_REPLAY_EXIT=0`.
- Migration RLS lint: 1458 public tables in 715 migrations, zero baselined
  violations. Restore-note dependencies: 291 notes, zero problems. Generated
  migration declarations: 292 files, zero differences. Migration review passes
  with existing named history debt unchanged.
- Spec traceability, tenancy invariants, behavioural proofs, maintenance policy,
  gate-floor check, and all 48 r122 verification-wiring tests returned exit 0.
- Backend build typecheck returned `BACKEND_TYPECHECK_EXIT=0`. Deterministic
  OpenAPI freshness returned `OPENAPI_FRESHNESS_EXIT=0`; OpenAPI compatibility
  and response-schema checks also returned exit 0.
- Changed backend TypeScript test lint uses the standard backend config; plain
  Node CJS fixtures use the existing
  `scripts/eslint-hosted-bootstrap.config.mjs` recommended JS config. Both
  returned `CHANGED_BACKEND_ESLINT_EXIT=0` after Prettier. The typed TS project
  service does not include CJS fixtures, so its initial attempt to parse one was
  not used as a passing lint result.

Gate [55] is NOT PASS. Its 12 regression tests and 11-shape selftest pass, but
`node scripts/check-migration-only-ddl.mjs` exits 1 with:

    FAIL: executable SQL bypasses the tracked migration chain:
      scripts/lib/postgres-migration-replay.mjs:106: direct DDL through .query()
      scripts/run-w2-01a-r10-postgres.mjs:107: direct DDL through .query()
      scripts/run-w2-01a-r10-postgres.mjs:123: direct DDL through .query()

The gate was rerun alone with the same result. Running the detector's exported
`directExecutionFindingsIn` against `git show origin/dev:<path>` reproduces all
three findings; `git diff origin/dev -- <path>` is empty for both files. No
finding comes from this change. These are retained as an external completion
blocker; no detector exemption or baseline change is made in this task.

## Final self-check

The staged-diff self-check ran and returned `SELF_CHECK_DIFF_EXIT=0`. It checked
the prohibited-cast/suppression/test-skip additions, compared each changed
existing migration with origin/dev after stripping `--` comment lines
(`EXISTING_MIGRATIONS_NONCOMMENT_DIFF=empty`), verified the single new migration
sorts after every origin/dev migration, and verified the invariant spec diff
contains additions only and uses origin/dev's maximum DATA id plus 20. It also
checked no RLS/policy/grant statement changes in the new migration, no changed
production service/controller subject to size caps, and exactly 14 table
verdicts in the sweep. No existing assertion was replaced or removed.

The strengthened concurrency fixture was also exercised directly:
`CONCURRENT_COMPLETION: INV-SEC-165 concurrent sibling completions call setPassword exactly once = pass`,
`CONCURRENT_COMPLETION_EXIT=0`. The final normal whole-chain issuance run
returned each of `RECOVERY.secondIssue`, `RECOVERY.oldestAtLimit`,
`SETUP.secondIssue`, `SETUP.oldestAtLimit` as `pass: true`, with
`RESTORED_ISSUANCE_EXIT=0`.
