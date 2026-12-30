# G5.8 unsaved-input salvage — 2026-12-06

Status: PARTIAL. This is local implementation evidence, not closure of G5.8,
graph admission, code convergence, custody-policy approval or release readiness.

## Scope and provenance

Roadmap item moved: PREFLIGHT G5.8, unsaved-input loss disclosure within the
logout/switch/revocation custody and recovery work. The selected salvage task
recovers unmerged work rather than counting an idle clone's historical results
as current verification.

Base: `origin/dev` at `f6c382cbaa`. Source, read-only throughout:
`/Users/milto/Projects/BrightPath-runtime/work/w-pf-g5-8-unsaved-input-1202`,
branch `feature/pf-g5-8-unsaved-input-20261202`, tip `b6774d2812`. Destination
branch: `salvage/pf-g5-8-unsaved-input-20261206`.

`git cherry HEAD FETCH_HEAD` identified eight unique source patches and no
patch-equivalent patch to drop. They were applied with
`git cherry-pick --no-commit`, oldest first, for one final salvage commit:

- `38ce49ba9b`: shared provider, settlement/correction screens and initial
  tests.
- `b61ed38d77`: onboarding, configured attendance, grade entry and fee drafts.
- `74fd3ec823`: explicit test-harness return type.
- `90a89699ac`: explicitly partial source evidence.
- `1e87aea624`: guarded Cancel paths.
- `fc60e8f377`: forced-session-end loss notice.
- `a221a0e7f4`: grant-issue dialog guard and tests.
- `b6774d2812`: two-screen browser-journey source.

The source's only dirty path was
`docs/evidence/preflight-g5-8-unsaved-input-20261202.md`; its 98-line round-two
addition was applied with `git diff HEAD --binary | git apply --3way`.
`git ls-files --others --exclude-standard` returned no untracked source files.
The dated source evidence remains historical: its passing results are not
results of this salvage session.

Dropped as already on dev or superseded by dev: none. No backend, migration,
operation catalogue, generated client, baseline, threshold or ratchet was
changed. The invariant document and other touched files were formatted as
requested; comparison against formatted dev, excluding the new
INV-VERIFY-099/100 section and ignoring whitespace, retained all existing
invariant content.

## Reconciliation completed here

- The shared MUI guard covers links, programmatic push/replace/traversal,
  beforeunload, voluntary sign-out and explicit Cancel on the recovered screens.
  Stay is the focused default; the warning's actions have 48-pixel minima.
- Forced teardown now dismisses a pending warning and permits its navigation
  throughout the asynchronous teardown. The recovered toast alone did not do
  that: the navigation could open another warning. The new auth regression
  checks logout and the actual router destination, not just the toast.
- Confirming a guarded action no longer clears all dirty registrations.
  Cancelling a bulk preview retains the parent grade edit and its subsequent
  navigation guard.
- Grant role-only changes now count as unsaved; Escape is covered as well as
  Cancel.
- A changed onboarding date alone now counts as unsaved. Its untouched default,
  reverted date and a committed learner remain clean. Starting another learner
  resets both the details and their baseline.
- `contexts/use-session-end.ts` keeps the guarded/forced decision separate from
  AuthContext's existing cache purge and principal/authority cleanup.
- The browser helper is now declared from the existing finance and learner
  specs, rather than being an unimported non-spec file. This preserves their
  shared sign-in budgets. The administrator leaves through the source-backed
  School access link; both edited-screen journeys assert Stay retains input. No
  browser execution is claimed.

## Requirement-to-proof map

These are supporting row proofs under `features/README.md`, not replacements for
the canonical feature anchors or claims that an entire feature AC is met.

| Requirement and feature row                                                  | Local proof                                                                                                                   | Remaining boundary                                                                        |
| ---------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| `BP-UX-ERROR-RECOVERY-001`, feature 40 FR-009, `BP-UX-ERROR-RECOVERY-AC-001` | Per-screen `g58-*-unsaved-input.test.tsx` refusal cases retain work and keep navigation guarded                               | Other enabled screens, provider recovery and real-browser evidence                        |
| `BP-UX-FORM-INPUT-001`, feature 40 FR-011, `BP-UX-FORM-INPUT-AC-001`         | Field preservation after refusal, role-only changes, date-only changes and clean/reverted baselines                           | Full DTO-field, accessibility and consent/autofill matrix                                 |
| `BP-UX-STATE-MODEL-001`, feature 41 FR-005, `BP-UX-STATE-MODEL-AC-001`       | Dirty local input is not presented as saved; successful saves disarm only their screen; bulk Cancel retains the edited parent | All other explicit view states and required reload/recovery boundaries                    |
| `BP-UX-STATE-MODEL-001`, feature 41 FR-006, `BP-UX-STATE-MODEL-AC-002`       | Forced end differs from voluntary sign-out and reports unsaved loss without postponing teardown                               | Session-event expiry, all outcome-code mappings and persistent recovery UI                |
| PREFLIGHT G5.8; `INV-VERIFY-099` / `INV-VERIFY-100`                          | Shared guard suite, seven guarded-screen suites, auth end suite and guard-removal mutation below                              | Full route inventory, remaining screens, approved custody policy and browser/device proof |

The guarded screen suites cover settlement, corrections, single-learner
onboarding, configured-session attendance, lifecycle grade entry, fee drafts and
grant issue. The grade suite also exercises the bulk-preview Cancel path.

## Verification in this session

Every Vitest invocation used `--maxWorkers=3`. No whole backend or portal suite
was run. Logs under `docs/evidence/g58-salvage-20261206/` are local artifacts;
only the explicitly retained proof logs are included in the salvage commit.

| Command                                                                                         | Exit              | Result line / scope                                                                                                                                                                                                |
| ----------------------------------------------------------------------------------------------- | ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `pnpm --filter @brightpath/portal exec vitest run --maxWorkers=3 <58 touched-module suites>`    | 0                 | `Test Files  58 passed (58)`; `Tests  327 passed (327)`; `frozen-touched-module-vitest.log`                                                                                                                        |
| `pnpm --filter @brightpath/portal exec vitest run --maxWorkers=3 <9 G5.8 suites>`               | 0                 | `Test Files  9 passed (9)`; `Tests  49 passed (49)`                                                                                                                                                                |
| `cd backend && NODE_OPTIONS=--max-old-space-size=8192 npx tsc -p tsconfig.build.json --noEmit`  | 0                 | `BACKEND_TSC_EXIT=0`; tracked background process, 900-second tool budget; `backend-typecheck.log`                                                                                                                  |
| `bash scripts/portal-typecheck-ratchet.sh`                                                      | 0 (frozen source) | `FROZEN_PORTAL_TYPECHECK_EXIT=0`; `portal typecheck: 0 errors (baseline 0, syntax-class 0)`. An intermediate rerun was stopped by its recorded process id after a further source edit; it is not passing evidence. |
| `pnpm --filter @brightpath/portal exec tsc -p tsconfig.e2e.json --noEmit`                       | 0                 | `FINAL_E2E_TYPECHECK_EXIT=0`                                                                                                                                                                                       |
| `node scripts/check-spec-traceability.mjs`                                                      | 0                 | `spec traceability: 407 clauses, 104 gates, 392 mechanical, 13 PROCESS, 0 UNENFORCED, 405 falsifiable / 0 not, 405 justified`; `PASS`                                                                              |
| `node scripts/check-tenancy-invariants.mjs`                                                     | 0                 | `FINAL_SPEC_TRACEABILITY_EXIT=0 FINAL_TENANCY_INVARIANTS_EXIT=0`; existing recorded tenancy debt remains, not zero findings                                                                                        |
| `node scripts/check-portal-orphan-tests.mjs apps/portal/src`                                    | 0                 | `PASS: 3271 portal test files — 0 orphans (23 assert against repository artifacts, the rest import product code)`                                                                                                  |
| `node scripts/check-backend-jest-mount-scope.mjs`                                               | 0                 | `PASS: 6669 backend jest specs read only inside backend/ (INV-VERIFY-097)`                                                                                                                                         |
| `python3 -B features/check_specs.py . BPA-UX-JOURNEYS BPA-UX-ACCESSIBILITY`                     | 0                 | `"features": 2`, `"problems": 0`; structure only, not AC completion                                                                                                                                                |
| `NODE_OPTIONS=--max-old-space-size=8192 pnpm exec eslint --max-warnings=0 <changed portal src>` | 0                 | `FINAL_SOURCE_ESLINT_EXIT=0`                                                                                                                                                                                       |
| `pnpm exec eslint -c e2e/eslint.roles.config.mjs --max-warnings=0 <changed e2e files>`          | 0                 | `FINAL_E2E_ESLINT_EXIT=0`; explicitly linted rather than accepting the portal config's e2e ignore                                                                                                                  |
| `npx --no-install prettier --write <changed files>` then `--check <changed files>`              | 0                 | `All matched files use Prettier code style!`; final receipt included in the final report                                                                                                                           |
| `git diff HEAD --check`                                                                         | 0                 | No whitespace diagnostics                                                                                                                                                                                          |

Source-cap inspection:
`PORTAL_SOURCE_CAPS: 17 changed source files; maximum 264 lines; all <= 300`.

Reproducible module command:
`bash docs/evidence/g58-salvage-20261206/verify-modules.sh`. Its syntax check
and real run both returned zero; the run printed `Tests  327 passed (327)` and
`REPRODUCIBLE_MODULE_DRIVER_EXIT=0`. The direct-client-boundary selftest and
scan also returned zero:
`PASS: canonical-client-boundary detector (17 mutation shapes)` and
`PASS: 5724 portal/marketing/Flutter source files contain no direct Supabase business transport calls`.

The 58-suite run emitted the jsdom warning
`Not implemented: HTMLCanvasElement's getContext() method: without installing the canvas npm package`.
Its actual exit was zero. This warning is retained rather than hidden.

### Mutation proof

The key navigator-provider line was temporarily changed from
`value={{ ...navigation, navigator: guardedNavigator }}` to
`value={navigation}`. No test or assertion was removed. Command for both runs:

`pnpm --filter @brightpath/portal exec vitest run --maxWorkers=3 src/tests/components/unsaved-input/UnsavedInputGuard.test.tsx`

- Guard removed: exit 1; `Tests  4 failed | 6 passed (10)`. Log:
  `mutation-guard-removed.log`.
- Guard restored: exit 0; `Tests  10 passed (10)`. Log:
  `mutation-guard-restored.log`.

The failing link/programmatic-navigation assertions are the expected mutation
result, not a passing gate. Later G5.8 and touched-module runs used the restored
provider. No pre-existing assertion was replaced or weakened.

## Exact gaps retained

1. `pages/admin/role-grants/RoleGrantsPage.tsx`: revoke-reason input and its
   Cancel/Escape paths have no shared guard. Its issue mutation also closes the
   dialog at submission, before the server outcome: the dialog harness's
   simulated refusal is not proof of the whole workspace's refused/indeterminate
   flow.
2. `pages/students/roster-batch/RosterBatchPage.tsx` and
   `RosterBatchEntryGrid.tsx`: grid/paste input needs its own dirty-state wiring
   and screen suite.
3. `components/identity/InviteStaffForm.tsx`, mounted by
   `pages/identity/IdentityInvitationsPage.tsx`: contact email and choices are
   not registered with the shared guard.
4. `pages/MarkAttendance.tsx`: its independent attendance draft has no shared
   guard.
5. `pages/teacher/GradeEntryDetail.tsx`: its independent grade state has no
   shared guard. The guarded lifecycle-entry component does not cover that
   state.
6. The full release-profile route/input enumeration remains undone. The
   historical statement-dialog determination is not a substitute for that
   inventory.
7. `hooks/useIdleTimeout.ts` still has no production caller. Its forced flag is
   preserved, but this salvage does not mount a new expiry policy. `SIGNED_OUT`
   events handled directly by `contexts/useSessionManager.ts` are not wired to
   the new forced-loss notice. The toast remains transient, not a persistent
   sign-in recovery message.
8. Browser journeys were NOT RUN: the authenticated local-stack fixture requires
   dedicated accounts/seed credentials; reading secrets is forbidden for this
   job. Browser history/close behavior is proved in jsdom only. No
   Docker/PostgreSQL dependent check ran; this portal-only salvage does not
   claim database/runtime verification. Portal production build and
   device/manual accessibility were not run.
9. Typed-input storage prohibition is review-only, not a dedicated storage test.
   Approved custody/recovery policy remains owner-held.

No migration, controller, DTO or operation changed, so migration-RLS,
operation-catalogue tests and OpenAPI/SDK regeneration are not applicable here.

## Frozen-source typecheck

The final `bash scripts/portal-typecheck-ratchet.sh` started after the last
onboarding-date edit and exited zero (`FROZEN_PORTAL_TYPECHECK_EXIT=0`).
`frozen-portal-typecheck.log` records:

- `portal source membership: 8245/8247 eligible files (2 reviewed exceptions)`
- `portal E2E typecheck surface: 154/154 exact files, 0 errors`
- `portal/Stripe typecheck surface: 5 files compiled, 0 errors`
- `generated Supabase client typecheck: compiled, 0 errors`
- `portal typecheck: 0 errors (baseline 0, syntax-class 0)`
- `portal diagnostic identities: 0 occurrences, 0 identities`
- `PASS`
