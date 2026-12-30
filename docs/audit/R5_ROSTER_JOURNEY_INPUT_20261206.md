# R5 / roadmap item 48 — roster creation versus placement

Scope: local learner-journey harness repair, not recorded end-to-end acceptance,
profile activation, or a production change. Roadmap item 48 is not feature 48
(alumni); this work traces to feature 96 FR-006 and the learner-only release
row.

## Contract and verified premise correction

- `docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1.md:137-142` separates
  single creation (row 50), batch creation (row 51), and enrolment batch (row
  55). Row 51 creates learner records without memberships. Row 21 is the
  separate `BP-ENROLMENT-CREATE-001` membership operation.
- `backend/src/enrollments/learner-batch/dto/learner-batch-create.dto.ts:25-31`
  defines the minimum as learner number, first/last name, and status. Date of
  birth and gender are optional; legacy placement metadata has no effect.
- `apps/portal/src/pages/students/roster-batch/roster-batch-model.ts:87-119`
  parses four or five columns, with class in the fourth slot and status in the
  fifth. A blank fourth slot must remain when status is explicit.
- The same model at lines 166-170 makes a supplied class a nonblocking
  `findingCohortNotSaved` advisory, and at lines 214-231 omits placement fields
  from the request. Therefore the old journey's required seeded class and its
  unconditional zero-findings assertion did not describe creation correctly.
- The old combined creation/enrolment test title overstated its assertions: a
  learner appearing in the student list is not membership evidence.

## Delivered boundary

`apps/portal/e2e/roster-journey-input.ts` encodes the minimum typed/pasted
input, including the empty class slot and explicit `enrolled` status. It rejects
run markers or class hints that would corrupt the synthetic row. Its two
scenarios use distinct synthetic learner numbers: no class, and an explicitly
unsaved, unresolved class hint. Neither requires `E2E_ROSTER_CLASS`.

`apps/portal/e2e/list-a-learners.spec.ts` consumes those scenarios, checks the
learner-only notice, expects the class-not-saved advisory only for a supplied
hint, and verifies Validate remains enabled. The original no-findings assertion
is retained for the no-class case; all validation, commit, outcome and student
list assertions remain. It uses the UI's Start a new batch action after commit
so the shared tab does not restore that batch in the next scenario.

The journey claims creation only. It does not invoke a privileged side-channel
or silently treat creation as authorized placement. Production onboarding code
is unchanged. The existing FR-006 test now runs the journey inputs through the
real parser, row validation, rendered advisory and request serializer.

No new CI gate is added: this task does not authorize editing
`scripts/ci-local-gates.sh`. `features/README.md` is read-only under the
assigned write scope. Its evidence-boundary convention is carried by this
running Node test title instead:

    NOT_PROVEN (recorded staging acceptance for BP-LEARNER-ONBOARD-BATCH-001 and separate authorized placement/read-back for BP-ENROLMENT-CREATE-001 have not run): minimum input is not placement evidence

## Executed local proof

All commands below ran from the repository root in this session.

1. `pnpm --dir apps/portal exec tsx --test e2e/roster-journey-input.check.ts` —
   restored run exit 0; last lines include `ℹ pass 7`, `ℹ fail 0`,
   `RESTORED roster-journey-input.check exit=0`.
2. `pnpm --dir apps/portal run e2e:roles:typecheck` — exit 0;
   `PROOF e2e:roles:typecheck exit=0`. This existing project excludes unrelated
   top-level journey files, so it is not described as type proof of the changed
   journey. The additional command below checks all three changed E2E files and
   their imported dependencies.
3. `pnpm --dir apps/portal exec tsc --noEmit --target ES2022 --lib ES2022,DOM,DOM.Iterable --module ESNext --moduleResolution bundler --allowImportingTsExtensions --strict --skipLibCheck --types node,@playwright/test e2e/list-a-learners.spec.ts e2e/roster-journey-input.ts e2e/roster-journey-input.check.ts`
   — exit 0; `PROOF roster journey targeted typecheck exit=0`. The final
   combined role/targeted rerun also returned
   `PROOF role and targeted roster typechecks exit=0`.
4. `pnpm --dir apps/portal exec vitest run src/pages/students/roster-batch src/tests/roster-batch.strings.test.tsx --maxWorkers=3 --no-coverage --reporter=verbose`
   — exit 0; `Test Files  7 passed (7)`, `Tests  49 passed (49)`,
   `RESTORED roster batch Vitest exit=0`. The suite emits i18next-instance and
   React act-environment warnings; this is not a warning-free-suite claim. No
   assertions or warnings were suppressed.
5. `pnpm --dir apps/portal exec eslint -c e2e/eslint.roles.config.mjs e2e/list-a-learners.spec.ts e2e/roster-journey-input.ts e2e/roster-journey-input.check.ts --max-warnings=0 && pnpm --dir apps/portal exec eslint src/pages/students/roster-batch/feature96-FR-006.roster-batch-minimum-data.test.tsx --max-warnings=0`
   — exit 0; `PROOF roster journey scoped eslint exit=0`. An initial invocation
   incorrectly used the TS-only role config for the TSX test and failed with
   `ESLint found too many warnings (maximum: 0).`; the corrected invocation uses
   the portal config for TSX, without changing rules.

Changed code was formatted with `pnpm exec prettier --write` before lint.

## Mutation proof

After the passing implementation, remove the class slot from the helper's paste
array, without changing assertions. Both checks detect the mutation:

- Node checker: three failed assertions; exit 1.
  `MUTATION class-slot removed: roster checker exit=1 (expected 1)`
- Focused FR-006 Vitest: two failed, six passed; exit 1. The actual parser reads
  `enrolled` as `cohort_text` instead of preserving the empty/explicit class.
  `MUTATION class-slot removed: real-parser Vitest exit=1 (expected 1)`

The class slot was restored through a targeted edit. The separate restored Node
and roster-suite runs above passed. The initial test-first run also failed
before the helper existed, with `ERR_MODULE_NOT_FOUND`; it is not counted as the
mutation proof.

## Requirement disposition and owner/staging acts owed

| Row / slot                                     | Local movement                                                                           | Still open                                                                                                               |
| ---------------------------------------------- | ---------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| R5 / roadmap item 48 harness blocker           | Minimum input and advisory expectations have executable local proof.                     | Recorded staging acceptance is NOT RUN.                                                                                  |
| Feature 96 FR-006 / `BP-BLUEPRINT-0472-001`    | Actual parser, minimum request and class advisory exercised with both journey scenarios. | No whole-feature acceptance or release claim.                                                                            |
| List A row 51 / `BP-LEARNER-ONBOARD-BATCH-001` | Creation-only browser journey repaired and independently typechecked.                    | NOT_PROVEN: execute and retain both real BFF/UI creation-and-read-back journeys on the approved local staging stack.     |
| List A row 21 / `BP-ENROLMENT-CREATE-001`      | Removed the unsupported combined success label.                                          | NOT_PROVEN: a separate authorized prerequisite, placement and membership read-back have not been driven by this journey. |
| List A row 55 / `BP-ENROLMENT-BATCH-001`       | No movement; not substituted with the learner batch.                                     | Separate enrolment-batch work/evidence remains outside R5.                                                               |

The staging operator must use the real enrolled synthetic administrator,
loopback `APP_URL`, the stack's actual publishable configuration and an offered
academic period. Export the required environment variables before running the
command below; names only are recorded here, never their values:

- `APP_URL`: loopback portal origin (`apps/portal/playwright.config.ts:20-23`;
  `apps/portal/e2e/list-a-gate.ts:57-72`). The operator must serve the code
  under test and its same-origin BFF on the approved local staging stack.
- `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`: the actual local stack
  target and publishable configuration
  (`apps/portal/e2e/supabase-target.ts:43-74`;
  `apps/portal/playwright.config.ts:38-44`). `VITE_SUPABASE_PROJECT_ID` is
  optional for a loopback target; the resolver supplies its local default when
  absent.
- `E2E_ADMIN_EMAIL`, `E2E_ADMIN_PASSWORD`, `E2E_ADMIN_TOTP_SECRET`: the enrolled
  synthetic administrator's explicit environment credentials
  (`apps/portal/e2e/auth-principals.ts:107-119`;
  `apps/portal/e2e/auth.fixture.ts:114-120`).
- `E2E_ROSTER_PERIOD`: an academic period offered by the roster-batch UI
  (`apps/portal/e2e/list-a-learners.spec.ts:47-68`).
- `E2E_STAGING_LEAF_SPKI`: required when using the local staging stack's
  self-signed TLS leaf; the pin is honored only for a loopback `APP_URL`
  (`apps/portal/e2e/staging-tls.ts:1-7,21-27`).

Exact re-recording command, from the repository root (NOT RUN here):

```bash
E2E_LIST_A_JOURNEYS=true pnpm --dir apps/portal run e2e \
  --config=playwright.config.ts e2e/list-a-learners.spec.ts \
  --project=chromium --grep='BP-LEARNER-ONBOARD-BATCH-001:' \
  --workers=2
```

Command provenance: `apps/portal/package.json:24-34` maps `e2e` and `test:e2e`
to `playwright test`; the separate `e2e:roles` scripts use the role harness, not
this journey. `apps/portal/playwright.config.ts:11-23,47-54` selects the E2E
directory, HTML reporter, `APP_URL` and Chromium project. `--workers=2`
overrides the config's one-worker default. The opt-in is enforced by
`apps/portal/e2e/list-a-gate.ts:57-72`. The grep selects only the two creation
cases declared at `apps/portal/e2e/list-a-learners.spec.ts:51-57` and
`apps/portal/e2e/roster-journey-input.ts:13-21`, excluding withdrawal and the
other imported journeys. No seeded class is needed for creation.

Retain the browser result, HTML report and learner read-back from both cases
(`apps/portal/e2e/list-a-learners.spec.ts:88-105`). Prerequisite availability
was not validated; credentials and local environment files were not inspected
for this task. Docker/staging/browser execution is NOT RUN here, and staging
recording remains incomplete. This command is not end-to-end acceptance,
placement evidence or release readiness.

If the acceptance journey needs placement, separately authorize an
`EXISTING_ROSTER` prerequisite under the school's published policy, create the
membership through `BP-ENROLMENT-CREATE-001` for the exact school, current
period and published cohort, and retain authoritative membership read-back. Do
not relabel the creation commit, its status field, or its class hint as that
proof. No owner approval, live operation, migration or release-state update is
implied.
