# R9: student-family counseling bundle escape

## Boundary and requirement

This is roadmap item 39 / R9, not feature 39 (typed offline). Its owning
requirement is feature 10 FR-009 (`BP-BLUEPRINT-0160-001`, `BP-RELEASE-AC-001`,
LB-06-F15), with feature 21 FR-005 / X-01 preserving the existing absence of
every learner journey in the first-school portal profile. This receipt covers
the portal chunks reachable through the counselor and student route modules. It
does not close the whole FR-009 row, graph admission, code convergence, release
readiness, or any live deployment.

## Confirmed defect and correction

The previous checker built only `counselor.routes.tsx`. The student table's
runtime `routesInBuild` filter removed route registrations, but its top-level
`lazyWithRetry` calls still emitted `CounselingWelfarePage` and
`StudentServicesPage` and their counseling operations.

The two student escapes are distinct: `CounselingWelfarePage` reaches
`hooks/useCounseling.ts` and `lib/api/counseling.ts`; `StudentServicesPage`
reaches `hooks/useStudentServices.ts` and `lib/api/students/core.ts`, including
`/students/counseling/sessions`. Protecting just the first page would not close
the second escape.

All student lazy-import registrations and route construction now live inside
`studentRouteTable`, reached only when Vite statically substitutes mode
`development` or `test`. Every other mode exports an empty student route table,
matching the existing counselor boundary. The runtime profile filter remains
inside the table; no route, permission, backend policy, or release profile is
enabled by this change.

The real Vite/Rollup helper accepts separate counselor/student entries and a
combined entry. Development controls independently require each family's markers
and emitted implementation/API module IDs. Production and an unknown
release-like mode (`staging`, a local build mode, not a staging deployment)
build both entries together and inspect every emitted JavaScript chunk for
markers, counseling chunk names, and counseling implementation module IDs. The
helper retains `configFile: false`, `envDir: false`, and `write: false`: these
are local in-memory builds, with no dotenv reads or deployed artifact.

## Executed proof

Commands below ran from the repository root unless stated otherwise. Output
lines are verbatim; exit codes are from those executions, not historical runs.

### Test first: original student production code

Command:

```sh
pnpm --dir apps/portal exec vitest run src/tests/release/counseling-bundle.FR-009.test.ts --maxWorkers=3
```

Exit code: 1. Both development controls passed, and both release-mode checks
failed. Result lines:

```text
      Tests  2 failed | 2 passed (4)
R9_TEST_FIRST_EXIT=1
```

The failure included both `CounselingWelfarePage` and `StudentServicesPage`
chunks and the `/students/counseling/sessions` marker. This establishes that the
extended check detects the original escape rather than passing vacuously.

### Corrected route table

The same command, exit code 0:

```text
      Tests  4 passed (4)
R9_FIXED_BUNDLE_EXIT=0
```

### Existing route-preservation tests

```sh
pnpm --dir apps/portal exec vitest run src/tests/routes/student-release-absent.test.tsx src/tests/routes/FR-003.departments-release-absent.test.tsx src/tests/release/release-route-table.G5.5.test.tsx --maxWorkers=3
```

Exit code: 0.

```text
 Test Files  3 passed (3)
      Tests  15 passed (15)
R9_ROUTE_REGRESSIONS_EXIT=0
```

### Formatting, focused lint, helper syntax

From `apps/portal`:

```sh
pnpm exec prettier --write src/routes/student.routes.tsx src/tests/release/counseling-bundle.FR-009.test.ts src/tests/release/counseling-bundle.build.mjs && pnpm exec eslint src/routes/student.routes.tsx src/tests/release/counseling-bundle.FR-009.test.ts --max-warnings=0 && node --check src/tests/release/counseling-bundle.build.mjs
```

Exit code: 0.

```text
R9_FORMAT_LINT_SYNTAX_EXIT=0
```

### Portal typecheck

```sh
pnpm --filter @brightpath/portal typecheck
```

Exit code: 0. The full app and the ratchet's separate verification surfaces ran:

```text
portal source membership: 8230/8232 eligible files (2 reviewed exceptions)
portal E2E typecheck surface: 153/153 exact files, 0 errors
portal/Stripe typecheck surface: 5 files compiled, 0 errors
generated Supabase client typecheck: compiled, 0 errors
portal typecheck: 0 errors (baseline 0, syntax-class 0)
portal diagnostic identities: 0 occurrences, 0 identities
PASS
R9_PORTAL_TYPECHECK_EXIT=0
```

### Boundary-removal mutation and restoration

After the corrected proof passed, the student export was temporarily changed
from `STUDENT_IN_BUILD ? studentRouteTable() : []` to `studentRouteTable()`.
This restores eager execution of both escaping lazy imports while retaining the
runtime `routesInBuild` filter. No test assertion or marker was changed.

Command:

```sh
pnpm --dir apps/portal exec vitest run src/tests/release/counseling-bundle.FR-009.test.ts --maxWorkers=3
```

Expected failing execution, exit code 1:

```text
      Tests  2 failed | 2 passed (4)
R9_REMOVED_BOUNDARY_MUTATION_EXIT=1
```

The production failure included these exact emitted-chunk hits:

```text
   "assets/CounselingWelfarePage-ITqEztsK.js: Counseling & Welfare",
   "assets/StudentServicesPage-BPdE_iHA.js: \\/students\\/counseling\\/sessions",
```

The static condition was restored. The final restored command was:

```sh
pnpm --dir apps/portal exec vitest run src/tests/release/counseling-bundle.FR-009.test.ts --maxWorkers=3 --reporter=verbose
```

Exit code: 0; both controls and both release-mode checks passed:

```text
 Test Files  1 passed (1)
      Tests  4 passed (4)
R9_RESTORED_BUNDLE_EXIT=0
```

`git diff --check` also returned exit code 0 after restoration:

```text
R9_RESTORED_DIFF_CHECK_EXIT=0
```

### Source binding

Command before mutation and again after restoration:

```sh
shasum -a 256 apps/portal/src/routes/student.routes.tsx apps/portal/src/tests/release/counseling-bundle.FR-009.test.ts apps/portal/src/tests/release/counseling-bundle.build.mjs
```

Both executions returned exit code 0 and the identical lines below. These bind
the passing bundle, route-preservation, lint and typecheck runs to the restored
source; this evidence document is not a runtime or compiler input.

```text
fd85d58fecce9c08ddf3eab50eca7e3064f968380b5c1609852e03ffb2fadc97  apps/portal/src/routes/student.routes.tsx
3f3698badc3de9de1bf89a9228bfe11c709783992c9c99c87c1d10b4c40a9001  apps/portal/src/tests/release/counseling-bundle.FR-009.test.ts
e93d4ff0a39bce56b3638cc97938f7a116b7965fd5be8216fd84fb4058d8aad3  apps/portal/src/tests/release/counseling-bundle.build.mjs
```

## Whole-row gaps and owner boundary

The running bundle suite's title explicitly retains
`NOT_PROVEN (standalone SDK/job artifacts and compiled-but-disabled backend guard)`.
This proof checks counseling API code in these portal import closures, not
absence from standalone TypeScript/Dart SDK artifacts, jobs, or backend
compiled-but-disabled operation denial. Navigation projections and a complete
application/release artifact inventory are also outside this focused receipt. No
existing assertion was removed or weakened; no generated SDK, backend,
migration, gate, baseline, or release authority state was changed.

No Docker, staging, device, provider, or live-system command is part of this
local route-chunk correction. Before a release claim, the responsible release
engineer must run the whole-artifact navigation/SDK/job absence and backend
compiled-but-disabled denial checks on the exact candidate, complete the
applicable canonical battery and independent review, and bind/publish that
candidate through the authorized release process. Counseling activation still
requires its accepted profile and owner receipts, including the qualified human
owner required by feature 10 O-10-2; this change supplies no such authority.
