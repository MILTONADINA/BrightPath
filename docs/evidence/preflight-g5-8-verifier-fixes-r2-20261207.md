# G5.8 verifier corrections, round 2

Bounded implementation/verification record, not a release or convergence
receipt. G5.8 remains PARTIAL under the CTO ruling: forced session teardown
discards input and discloses the loss; it does not preserve or recover browser
drafts, passwords, or one-time codes. The earlier round's unrelated route/input
inventory remains open. No lifecycle state, retention policy, backend contract
or database change is part of this round.

## Source binding and requirements

Base: `3b8ade2309` on `salvage/pf-g5-8-unsaved-input-20261206`. After the final
implementation, test and script edits, this command exited 0:

`git diff --cached --binary -- apps/portal scripts/unsaved-input-spec-literal.test.mjs docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md | shasum -a 256`

Output: `9995ef3efce9725044e5a5efa70572d438caf507309980eb32677eeee78f6fb2  -`.
This binding includes the new tests and literal check, but excludes this record.

The explicit round-2 verifier findings and CTO answers are the approved
acceptance criteria. INV-VERIFY-099 covers warnings before authored input is
discarded; INV-VERIFY-100 covers forced teardown and honest disclosure.
INV-AUTHZ-027 owns the unrelated whitespace-bearing falsification example that
this round restores.

## Corrections and executable boundaries

1. Traversal consent now names the intended history index, is consumed only by
   that transition, and is cleared on a mismatching popstate, route change,
   forced teardown or unmount. Impossible deltas never arm consent. A one-second
   expiry cancels consent when no popstate arrives; delayed transitions fail
   closed and ask again. Real BrowserRouter/history tests cover `navigate(99)`,
   `navigate(-99)`, a one-step forward no-op followed by native Back, expiry
   after a suppressed traversal, and a valid confirmed Back. Existing native
   Forward, Stay, voluntary sign-out and beforeunload controls remain in the
   battery.
2. Successful terminate-all calls `signOut({ forced: true })`. The integration
   test combines the real unsaved-input provider, session-end hook and logout
   mutation with doubled transport/principal/teardown effects. It covers both
   audit success and audit rejection, terminate-others, and failed revocation.
3. The single Sonner host is now in App's public shell, outside the disappearing
   authenticated branch. The regression uses real App, AuthenticatedApplication,
   AuthProvider, BrowserRouter, guard and Sonner; unrelated shell contents and
   external session effects are doubles. It asserts visible loss text after `/`
   is rendered, one host, and removal of the dirty editor. The existing
   two-notification assertion now renders App instead of the authenticated shell
   alone; both original presence assertions remain, with the legacy lookup
   awaiting the real lazy branch. No existing assertion was removed or weakened.
4. INV-AUTHZ-027 again distinguishes stored `" sms "` from canonical `sms`.
   `scripts/unsaved-input-spec-literal.test.mjs` prevents formatting from
   erasing that distinction. No unrelated spec text was reformatted.

## Test-first and mutation evidence

Before the behavioral fixes, the three-file Vitest invocation exited 1:
`REGRESSIONS_BEFORE_FIX exit_code=1`, `Tests  5 failed | 12 passed (17)`. The
App test initially used the populated-toast list as its empty-host readiness
check. After correcting that new fixture assertion to the real Notifications
region, its pre-fix rerun exited 1 (`LOSS_NOTICE_BEFORE_FIX exit_code=1`) at:
`TestingLibraryElementError: Unable to find an element with the text: Your session ended. Unsaved input on the previous screen was not saved.. This could be because the text is broken up by multiple elements. In this case, you can provide a function for your text matcher to make your matcher more flexible.`

The literal check was also run red before restoring the example:
`SPEC_LITERAL_BEFORE_FIX exit_code=1`, followed by
`SPEC_LITERAL_AFTER_FIX exit_code=0`.

After the green runs, temporary production/spec mutations were applied, each run
returned the expected exit 1, and all mutations were restored:

| Mutation command (from repository root)                                                                                                                          | Expected failing receipt               | Boundary failure                                                                                                 |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| `pnpm --filter @brightpath/portal exec vitest run --no-coverage --maxWorkers=3 src/tests/components/unsaved-input/UnsavedInputGuard.test.tsx --reporter=verbose` | `MUTATION_TRAVERSAL exit_code=1`       | `Tests  3 failed \| 12 passed (15)` after removing target matching and impossible-delta rejection                |
| `pnpm --filter @brightpath/portal exec vitest run --no-coverage --maxWorkers=3 src/tests/hooks/useSessionManagement.unsaved-input.test.tsx --reporter=verbose`   | `MUTATION_REVOKED_SESSION exit_code=1` | `Tests  2 failed \| 2 passed (4)` after restoring guarded post-revocation sign-out                               |
| `pnpm --filter @brightpath/portal exec vitest run --no-coverage --maxWorkers=3 src/tests/App.forced-session-notice.test.tsx --reporter=verbose`                  | `MUTATION_NOTICE_HOST exit_code=1`     | `Tests  1 failed (1)` after moving the real Sonner host back into the authenticated branch                       |
| `node --test scripts/unsaved-input-spec-literal.test.mjs`                                                                                                        | `MUTATION_SPEC_LITERAL exit_code=1`    | `INV-AUTHZ-027 must distinguish the stored " sms " channel from canonical sms` after removing the padded example |

Mutation failures are not passing gate results. The restored runs below are
separate evidence. Mutations were finished before starting the long typecheck,
fresh export, build and preservation runs.

## Restored verification

The module battery command was:

`pnpm --filter @brightpath/portal exec vitest run --no-coverage --maxWorkers=3 src/tests/components/unsaved-input src/tests/contexts/AuthContext src/tests/contexts/useSessionManager src/tests/hooks/useSessionManagement src/tests/AuthenticatedApplication.test.tsx src/tests/App.forced-session-notice.test.tsx src/tests/pages/settings/SessionManagement.test.tsx src/tests/w002/SessionManagement.w002.test.tsx --reporter=dot`

It returned `RESTORED_MODULE_BATTERY exit_code=0`, `Test Files  18 passed (18)`
and `Tests  111 passed (111)`. Two further fresh-process runs of the four
changed regression suites each reported `Test Files  4 passed (4)` and
`Tests  21 passed (21)`, with `RESTORED_REGRESSIONS_RUN_2 exit_code=0` and
`RESTORED_REGRESSIONS_RUN_3 exit_code=0`.

The unchanged page-journey preservation battery covers configured attendance,
assessment replacement, role-grant workspace and page controls, learner
onboarding, lifecycle grade entry, grant issue, fee drafts, settlement and
corrections. Its first foreground invocation timed out after 180 seconds (tool
exit 124); it is not passing evidence. The background retry used the same ten
files, `--maxWorkers=1 --reporter=verbose`, and returned
`PRESERVATION_JOURNEYS_RETRY exit_code=0`, `Test Files  10 passed (10)` and
`Tests  78 passed (78)`.

| Command/check                                                                                        | Observed receipt                                                                                           |
| ---------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| Changed-file Prettier followed by ESLint `--max-warnings=0` on all eight changed portal TS/TSX files | `CHANGED_FILES_ESLINT exit_code=0`                                                                         |
| `pnpm --filter @brightpath/portal typecheck`                                                         | `PORTAL_TYPECHECK exit_code=0`; `portal typecheck: 0 errors (baseline 0, syntax-class 0)`                  |
| `pnpm --filter @brightpath/portal build --mode verification`                                         | `PORTAL_BUILD_VERIFICATION_MODE exit_code=0`; `✓ built in 1m 29s`                                          |
| `node scripts/check-spec-traceability.mjs`                                                           | `SPEC_TRACEABILITY exit_code=0`                                                                            |
| `node scripts/check-tenancy-invariants.mjs`                                                          | `TENANCY_INVARIANTS exit_code=0`                                                                           |
| `node scripts/check-openapi-breaking.mjs`                                                            | `OPENAPI_BREAKING exit_code=0`                                                                             |
| `node scripts/check-openapi-freshness.mjs`                                                           | `OPENAPI_FRESHNESS exit_code=0`; `PASS: backend/openapi.json exactly matches a fresh deterministic export` |
| `node scripts/check-openapi-response-schemas.mjs`                                                    | `OPENAPI_RESPONSE_SCHEMAS exit_code=0`                                                                     |
| `node --test scripts/unsaved-input-spec-literal.test.mjs` after restoring the mutation               | `RESTORED_SPEC_LITERAL exit_code=0`                                                                        |

The production bundler used verification mode because `.env.production` exists
and the worker assignment forbids reading any `.env` file. A filename-only check
verified no base, local or verification-mode environment file was present before
that build. It is a production bundle/linkage check, not validation of deployed
configuration. No existing floor, baseline, ratchet or suppression was changed.

## Limits and recovery

These are focused local jsdom, static/type and build checks, not the full portal
suite, canonical CI, a real-provider/browser/device journey, code convergence,
or production readiness. Session effects remain immediate; no new browser input
persistence or recovery mechanism was introduced. No deployment, migration
apply, secret read, remote write or push was performed. Rollback is a reviewed
revert of this single bounded commit; there is no database or draft-custody
migration.
