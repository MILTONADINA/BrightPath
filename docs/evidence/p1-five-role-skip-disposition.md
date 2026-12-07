# P1 five-role skips: prerequisite classification only

Source baseline: `f6c382cbaa858222b436611c415dac76c41bf364` on
`feature/p10-skip-classification-20261206`. This is T9 / roadmap item 10,
related to `users-S1` and `students-S1`, not release admission or closure of
those binding findings. No browser journey was executed for this task.

## Scope correction and evidence boundary

The task's “four skips” is not a four-site inventory of the current source:
`multi-role-dashboard.spec.ts` has five credential-gated dashboard groups;
`student-enrollment.spec.ts` has three prerequisite gate calls (one combined
admin-principal gate, one admin gate and one backend-URL gate). Together these
cover twelve positive tests, not four. Four explicit dispositions below cover
those sites without guessing which four executions a historical run skipped.

No original historical run report with four test identities, annotations,
environment and source binding was supplied inside this worktree. Historical
runtime causes are therefore **NOT ESTABLISHED HERE**. Missing credentials,
wrong principal, absent routes and an unset backend URL are source-derived
prerequisites or risks, not claims about what happened in that run. Existing
historical notes such as `journeys-fix-dashboards-20261130.md` are not fresh
runtime proof. To attribute the historical four individually, retain that run's
original per-test report/skip annotations and non-secret configuration against
its source commit; do not infer them from today's source or a count.

## Four dispositions

All paths in this section are under `apps/portal/`.

### D1 — Staff dashboard positives: credential/principal gated, NOT RUN

`e2e/multi-role-dashboard.spec.ts:90-130`, staff subset:

- `renders for a real admin session`: `seededAdminPage`, requiring
  `authRequirements.seededAdmin.available`.
- `renders for a real teacher session`: `teacherPage`, requiring
  `authRequirements.teacher.available`.
- `renders for a real finance session`: `financePage`, requiring
  `authRequirements.finance.available`.

Required inputs (`e2e/auth-principals.ts`, `resolvePrincipalCredentials`):

- `seededAdmin`: `SYNTH_ADMIN_EMAIL`, `SYNTH_ADMIN_PASSWORD` and
  `SYNTH_ADMIN_TOTP_SECRET` in the staging accounts file selected by
  `BP_SEED_CREDENTIALS`. It must be the synthetic role-holding administrator.
  `E2E_ADMIN_*` does not satisfy this fixture; the invited grant-only
  administrator is a distinct principal.
- Teacher: `E2E_TEACHER_EMAIL` / `E2E_TEACHER_PASSWORD`, or
  `SYNTH_TEACHER_EMAIL` / `SYNTH_TEACHER_PASSWORD` from that file.
- Finance preparer: `E2E_FINANCE_EMAIL` / `E2E_FINANCE_PASSWORD`, or
  `SYNTH_PREPARER_EMAIL` / `SYNTH_PREPARER_PASSWORD` from that file. Do not
  substitute the finance approver.

Credential presence is not proof of a successful sign-in, valid factor, current
authority, school binding, backend health or dashboard rendering.

### D2 — Parent/student positives versus release absence: separate lanes, NOT RUN

Positive tests (`e2e/multi-role-dashboard.spec.ts:109-123`):

- `renders for a real parent session`: `parentPage`, with the explicit
  `E2E_PARENT_EMAIL` / `E2E_PARENT_PASSWORD` pair. `SYNTH_GUARDIAN_*` feeds the
  separate `guardian` fixture, not `parent`.
- `renders for a real student session`: `studentPage`, with `E2E_STUDENT_EMAIL`
  / `E2E_STUDENT_PASSWORD`, or the complete seeded triple `SYNTH_LEARNER_EMAIL`
  / `SYNTH_LEARNER_PASSWORD` / `SYNTH_LEARNER_TOTP_SECRET`. An explicit student
  pair wins and does not borrow the seeded factor.

These positives belong on an explicitly development/test-mode portal backed by
approved synthetic staging fixtures. A backend profile must independently admit
any reads they need. A non-release build does not grant authority.

`src/routes/release-profile-routes.ts` keeps `/parent/home` and `/student/home`
`ABSENT` in `FIRST_SCHOOL_PORTAL_V1`. Only `development` and `test` retain these
routes; `production`, an unknown mode such as `staging`, and an empty mode do
not. Do not enable either route, relabel a release build as a positive lane or
replace a dashboard assertion with a 404 assertion to make it pass.

The release-build targets are instead the existing negative tests:
`unauthenticated /parent/home redirects gracefully` and
`unauthenticated /student/home redirects gracefully`
(`e2e/multi-role-dashboard.spec.ts:35-87`). Despite the legacy titles, the
absent-build branch asserts a visible 404 / Page not found, unchanged typed
path, no password form, no role heading and no identity-provider call. The
mounted branch asserts a BFF-driven sign-in redirect. These tests supply a
stubbed anonymous BFF answer, not a real provider/session ceremony. Passing
absence checks would not prove either positive dashboard or clear `users-S1`.

The spec infers `production` when `E2E_SERVE_BUILD=true` OR
`E2E_REQUIRE_SERVICE_WORKER=true`; otherwise it infers `development`. The actual
artifact must match: attaching a prebuilt test-mode portal while setting those
flags to true produces the wrong expectation.

### D3 — Enrolment route positives: both administrator inputs, NOT RUN

`e2e/student-enrollment.spec.ts:28-59` has one combined gate:
`!authRequirements.admin.available || !authRequirements.seededAdmin.available`.
Both principals must be available for the entire group:

- `student list renders for a real admin session`: `adminPage` at `/students`.
- `enrollment manager renders for a real admin session`: `seededAdminPage` at
  `/admin/enrollments`.
- `admin enrollment renders for a real admin session`: `seededAdminPage` at
  `/admin/enrollment`.
- `student bulk import renders for a real admin session`: `seededAdminPage` at
  `/admin/student-import`.

The `admin` fixture uses `E2E_ADMIN_EMAIL` / `E2E_ADMIN_PASSWORD` (its own
`E2E_ADMIN_TOTP_SECRET` when challenged), or the seeded admin triple. It may
attach the seed's factor only for the same seeded address. `seededAdmin`
requires the triple regardless of `E2E_ADMIN_*`. A legitimate synthetic tenant,
organization, school and the required current role/grant bindings must exist. No
form-creation, import, edit or search mutation is proved by these render checks.
There is no `E2E_BACKEND_URL` gate in this describe; that does not mean a
functional BFF/backend is unnecessary.

### D4 — Backend enrolment form checks: admin AND backend flag, NOT RUN

`e2e/student-enrollment.spec.ts:86-149` contains these three exact targets:

- `add student button is visible on students page`.
- `student enrollment form renders required fields`.
- `student enrollment form validates required fields`.

All use `adminPage`. Both its credential gate and
`BACKEND_AVAILABLE = Boolean(process.env.E2E_BACKEND_URL)` must admit them. The
backend needs the synthetic principal's tenant, organization, school and
applicable role/operation authority. A nonempty URL merely satisfies the
configuration gate: it performs no reachability or authorization check and does
not set the portal's same-origin BFF proxy. Configure that separately. These
tests assert button/field/validation behavior, not completed student creation.
Do not count them as enrolment mutation proof.

## Exact staging rerun targets — NOT RUN

Operator prerequisites: an authorized, isolated synthetic local staging stack
with matching backend/portal source, identity provider and prepared accounts;
valid TOTP enrollment where needed; and owner-approved profile/authority for any
positive operation. No live provider/project is authorized by this note. The
local-only `e2e:roles` suite is different and is not a replacement for these
targets. No reseed, stack start/reset, migration or deployment ran here.

Before the positive commands, the operator supplies credential inputs without
printing them, sets `BP_SEED_CREDENTIALS` to the existing staging accounts file,
sets `APP_URL=http://localhost:8080`, and supplies the loopback
`VITE_SUPABASE_URL`, its real `VITE_SUPABASE_PUBLISHABLE_KEY` and
`VITE_SUPABASE_PROJECT_ID`. Set `BRIGHTPATH_DEV_API_PROXY_TARGET` to the
reachable loopback HTTP backend origin (default `http://127.0.0.1:3000`), and
set `E2E_BACKEND_URL` for D4. The default Playwright config starts Vite;
`APP_URL` alone does not remove its configured local web server. Use a clean,
known listener, not an unrelated server on port 8080. Do not paste secret values
into a report. See `e2e/supabase-target.ts` and `vite.config.ts`.

From the repository root, run each target with its inputs above:

```sh
# D1: three staff positives; actual portal in development mode.
E2E_SERVE_BUILD=false E2E_REQUIRE_SERVICE_WORKER=false pnpm --dir apps/portal exec playwright test e2e/multi-role-dashboard.spec.ts --workers=2 --grep 'renders for a real (admin|teacher|finance) session'

# D2 positive: two dashboards on the non-release synthetic staging lane only.
E2E_SERVE_BUILD=false E2E_REQUIRE_SERVICE_WORKER=false pnpm --dir apps/portal exec playwright test e2e/multi-role-dashboard.spec.ts --workers=2 --grep 'renders for a real (parent|student) session'

# D3: all four administrator route-render checks.
E2E_SERVE_BUILD=false E2E_REQUIRE_SERVICE_WORKER=false pnpm --dir apps/portal exec playwright test e2e/student-enrollment.spec.ts --workers=2 --grep 'renders for a real admin session'

# D4: all three backend form checks, with E2E_BACKEND_URL supplied separately.
E2E_SERVE_BUILD=false E2E_REQUIRE_SERVICE_WORKER=false pnpm --dir apps/portal exec playwright test e2e/student-enrollment.spec.ts --workers=2 --grep 'add student button is visible on students page|student enrollment form (renders required fields|validates required fields)'

# D2 absence: a NEW production build, not either positive build above.
pnpm --dir apps/portal build
APP_URL=http://127.0.0.1:8080 E2E_SERVE_BUILD=true E2E_REQUIRE_SERVICE_WORKER=false pnpm --dir apps/portal exec playwright test e2e/multi-role-dashboard.spec.ts --workers=2 --grep 'unauthenticated /(parent|student)/home redirects gracefully'
```

Retain source commit/dirty input digest, actual build mode/artifact identity,
non-secret target configuration, exact command, per-test result and skip
annotation, counts and exit code for every real rerun. A list-only result,
credential presence, a skipped test or a positive run against a different build
cannot close the missing execution.

## Initial classification proof (historical)

`e2e/harness.check.ts` invokes four new checks in
`e2e/harness-five-role-prerequisites.ts`; the helper keeps the existing 292-line
harness under the 300-line cap without moving its assertions. They exercise the
real credential resolver and build-mode predicate, plus pin the existing
spec/configuration gates and fixture selections. The checks implement
prerequisite classification under `INV-VERIFY-075` / `INV-VERIFY-085`; no new CI
invocation, floor, baseline, skip or release switch is introduced.

Offline command, using only inert public configuration and nonexistent fixture
paths (not the operator's staging credentials):

```sh
env CI=true NO_COLOR=1 FORCE_COLOR=0 VITE_SUPABASE_URL=http://127.0.0.1:54321 VITE_SUPABASE_PUBLISHABLE_KEY=eyJhbG...ting VITE_SUPABASE_PROJECT_ID=local BP_SEED_CREDENTIALS="$PWD/apps/portal/e2e/.offline-no-seed-credentials" BP_E2E_FIXTURES="$PWD/apps/portal/e2e/.offline-no-fixtures" pnpm --dir apps/portal exec tsx --test --test-concurrency=1 e2e/harness.check.ts
pnpm --dir apps/portal exec tsc --noEmit -p tsconfig.e2e.json
pnpm --dir apps/portal exec eslint -c e2e/eslint.roles.config.mjs e2e/harness.check.ts e2e/harness-five-role-prerequisites.ts --max-warnings=0
```

Recorded results from the initial classification session, before the verifier
fixes below (not fresh claims for the current revision):

| Proof                                                                       | Result                                                                            | Exit        |
| --------------------------------------------------------------------------- | --------------------------------------------------------------------------------- | ----------- |
| Baseline harness, source commit above, before changes                       | `ℹ tests 33`, `ℹ pass 33`, `ℹ fail 0`, `ℹ skipped 0`                              | 0           |
| Changed harness with explicit offline environment                           | `ℹ tests 37`, `ℹ pass 37`, `ℹ fail 0`, `ℹ skipped 0`                              | 0           |
| E2E TypeScript project                                                      | `tsc_e2e_exit=0`                                                                  | 0           |
| Explicit roles-config ESLint on both harness files                          | `harness_eslint_exit=0`                                                           | 0           |
| Backend-flag mutation: temporarily replace its Boolean URL gate with `true` | D4 failed; `ℹ pass 36`, `ℹ fail 1`, `mutation_backend_gate_exit=1`                | 1, expected |
| Release-absence mutation: temporarily make `/parent/home` `ENABLED`         | D2 failed, actual `ENABLED`, expected `ABSENT`; `mutation_release_absence_exit=1` | 1, expected |
| Both production inputs restored; full harness rerun                         | `ℹ tests 37`, `ℹ pass 37`, `ℹ fail 0`, `restored_harness_exit=0`                  | 0           |

One initial changed-harness attempt omitted the required public target
configuration: it exited 1 with
`REFUSED: VITE_SUPABASE_PUBLISHABLE_KEY is not set.` Supplying the explicit
offline environment above, not weakening the resolver, produced the passing
runs. This is a local command-setup failure, not a claimed historical staging
skip cause.

Each staging grep above was also exercised in Playwright **list-only** mode with
`--list --reporter=json --workers=2` and the offline environment. Actual
selected counts: D1 3, D2-positive 2, D2-absence 2, D3 4, D4 3; each exited 0.
These validate the exact rerun selectors only: zero browser executions.

Source binding for that initial proof, committed in `be008f2a79`, measured with
`shasum -a 256` after both mutations were restored (paths relative to the
repository root; the helper is strengthened in the revision below):

```text
560266771e19b749d4f6aadda059f5b8d839eacb4094ee84a063a4022d16f8c9  apps/portal/e2e/harness.check.ts
bfaa162f3fdf89ba0ab4454bbbf2b1f0a9b433824fd98df1f55fd8bdc555a03b  apps/portal/e2e/harness-five-role-prerequisites.ts
d7f45999d4b2ca1c4cbdfa894860672fd358b0c568659a44cf99d12ee93986fa  apps/portal/e2e/auth-principals.ts
86bfef6b8d01f9611b4b919dd36c7170a1715375d4b986249f69a65399cf570b  apps/portal/e2e/auth.fixture.ts
93f19a3660e423401be22ac88844f531eada55aaf2791c865689e78a98954c3b  apps/portal/e2e/multi-role-dashboard.spec.ts
5724013798b0a198541f5ad1d33641779fbc10f37ad0554c2c06e173a968f328  apps/portal/e2e/student-enrollment.spec.ts
dc2f0d6c12012d8d8c5672b4bd6aadaf0ea2e8e2eb57dd212e672139200245bd  apps/portal/src/routes/release-profile-routes.ts
edf256c491597bc7665f04b94da4c6acb57b4828a5abcc185a23c6aa8ec7e7d6  apps/portal/playwright.config.ts
38f280746ad78d96a3887adb48ca302891957bcf2abc90a74768db1213ac9bd1  apps/portal/vite.config.ts
```

## Independent-verifier fixes (R1)

The verifier's teacher/admin, finance/admin and reversed-ternary probes exposed
gaps in the initial four checks. The new
`e2e/harness-five-role-prerequisites.check.ts` injects those exact source
changes into the real `checkFiveRolePrerequisites` checks in a child Node
process. The unchanged source must pass all four checks; each hostile source
must fail D1 or D2 specifically, rather than merely fail to load. No Playwright
spec or real credential file is imported by this probe. The child excludes
`NODE_TEST_CONTEXT` so a parent Node test runner cannot select its binary IPC
reporter in place of the requested TAP output.

Before the fix, the regression command reported `ℹ pass 2`, `ℹ fail 8` and
`verifier_regressions_before_fix_exit=1`: the old guards accepted the
teacher/finance fixture and call substitutions and reversed ternary, while the
lint script omitted the helper. The existing OR-expression guard already
rejected the both-flags-required mutation and is retained.

The D1 check now binds each staff test's exact title, its page fixture, and its
first `assertDashboard` call with the matching page and route in one assertion.
This also pins the existing seeded administrator call, without removing the
previous administrator-fixture assertion. The regression suite substitutes
`adminPage` in the teacher/finance fixture only, call only, and both together.

D2 now evaluates the actual `E2E_BUILD_MODE` declaration in a fresh VM context
with inert `process.env` values. Every pair drawn from unset, empty, `false`,
and `true` is tested: exactly `true` in either flag must produce `production`,
and all other pairs must produce `development`. The original flag-expression,
release-route and absence assertions remain intact.

The standard `e2e:roles:lint` command explicitly selects both the helper and its
regression file; ESLint import traversal is not assumed. The regression is also
listed in `e2e:roles:check` and `e2e/tsconfig.roles.json`. Node check
concurrency is capped at three.

Fresh local commands from the repository root:

```sh
pnpm --dir apps/portal exec tsx --test --test-concurrency=1 e2e/harness-five-role-prerequisites.check.ts
pnpm --dir apps/portal e2e:roles:verify
pnpm --dir apps/portal exec tsc --noEmit -p tsconfig.e2e.json
```

The standard verify command uses the same explicit inert loopback environment
and nonexistent credential/fixture paths shown above. It returned `ℹ tests 246`,
`ℹ pass 246`, `ℹ fail 0`, `ℹ skipped 0`, and `roles_verify_exit=0`; the full E2E
TypeScript project returned `tsc_e2e_exit=0`. Executing the exact lint script's
arguments with the JSON reporter and `--max-warnings=0` confirmed:

```text
roles_lint_helper_selected=true; regression_selected=true; selected_files=51; errors=0; warnings=0; exit=0
```

Each guard was then mutated in the working tree, with its targeted regression
run before restoration. The expected failing runs were:

| Temporary mutation                                              | Regression selector (`--test-name-pattern`)               | Evidence                                    |
| --------------------------------------------------------------- | --------------------------------------------------------- | ------------------------------------------- |
| Remove the teacher fixture/call tuple                           | `rejects teacher using adminPage in its fixture and call` | `mutation_teacher_guard_removed_exit=1`     |
| Remove the finance fixture/call tuple                           | `rejects finance using adminPage in its fixture and call` | `mutation_finance_guard_removed_exit=1`     |
| Replace the independent build-mode oracle with the actual value | `rejects reversed production/development ternary arms`    | `mutation_build_mode_oracle_removed_exit=1` |
| Remove the helper from the lint script                          | `the standard roles lint command explicitly selects`      | `mutation_lint_helper_removed_exit=1`       |

Each selector was run with the first command above plus
`--test-name-pattern='<selector>'`; each reported `ℹ fail 1`. After all four
restorations, the full regression file reported `ℹ pass 10`, `ℹ fail 0`,
`ℹ skipped 0`, and `restored_verifier_regressions_exit=0`. These are offline
guard proofs, not browser executions or a CI-wide convergence receipt.

The four historical execution identities and their source-bound skip annotations
remain unavailable here; the exact current-source targets in D1-D4 are not a
reconstruction of that missing historical report. No lifecycle state, ledger
disposition, release route, or browser spec is changed by R1.

## State movement and remaining gaps

Classification only is complete for D1-D4. No preflight row, requirement,
catalogue operation, release route or ledger status is promoted by this note.
The checklist and `preflight-v1-rows-20261130.json` are not edited:

- `users-S1` and `students-S1`: remain **BINDING**. Supply the legitimate
  principals/configuration and execute the named staging targets with retained
  per-test results. Other notifications/communications/default-dashboard
  journeys in `users-S1` are outside this bounded classification and remain
  unexecuted here.
- `G6.1`: remains `NOT_MET`; focused offline checks are not the exact-tree
  canonical battery, security scans and production builds.
- `G6.2`: remains `PARTIAL`; focused local mutations do not establish mutation
  coverage of every controlling check or a candidate-bound receipt.
- `G6.4`: remains `NOT_MET`; explicit skip classification does not establish the
  full no-hidden-skips/weak-tests/suppressions requirement.
- `G8.1` and `G8.2`: remain `PARTIAL`; binding findings and fresh Tier A /
  convergence evidence are not cleared by classification.

No positive dashboard, enrolment form or release-build browser result is
claimed. The original four runtime identities/causes remain unverified until the
original run evidence is available; no release-scope change is proposed.
