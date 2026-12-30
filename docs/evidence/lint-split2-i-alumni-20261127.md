# Backend lint step 3: alumni over-long files split and formatted (2026-11-27)

Branch `feature/split2-i-alumni-20261127`, base `115999edb9` (origin/dev).

- Split commit: `aa4d3bf1b3` refactor(alumni): move code out of over-long files;
  no behaviour change
- Format commit: `f1fcf83ea3` style(alumni): format the split files

Caps: `*.service.ts` 200 lines; a file with `@Controller(` 150 lines. Target
was cap minus 10 (service 190, controller 140).

## Per-file line counts

"Before" is `wc -l` on base `115999edb9`; "as-is formatted" is the count from
the task brief; "after split" is `wc -l` at `aa4d3bf1b3`; "after format" is
`wc -l` at `f1fcf83ea3`.

| File | Cap | Before | As-is formatted | After split | After format | New sibling files |
| --- | --- | --- | --- | --- | --- | --- |
| alumni-community.controller.ts | 150 | 113 | 172 | 107 | 136 | alumni-community.swagger.ts, alumni-community-routes.helper.ts |
| alumni-directory.service.ts | 200 | 161 | 207 | 136 | 187 | alumni-directory-budget.helper.ts |
| alumni-event-media.controller.ts | 150 | 104 | 157 | 99 | 135 | alumni-event-media.swagger.ts |
| alumni-event-model.controller.ts | 150 | 136 | 152 | 129 | 134 | alumni-event-model.swagger.ts, alumni-event-model-routes.helper.ts |
| alumni-event-operations.controller.ts | 150 | 146 | 177 | 137 | 140 | alumni-event-operations.swagger.ts, alumni-event-operations-routes.helper.ts |
| alumni-event-reservations.controller.ts | 150 | 131 | 170 | 125 | 125 | alumni-event-reservations.swagger.ts, alumni-event-reservations-routes.helper.ts |
| alumni-event-thanks.controller.ts | 150 | 120 | 166 | 98 | 132 | alumni-event-thanks.swagger.ts, alumni-event-thanks-routes.helper.ts |
| alumni-invitation-expiry.job.ts | 150 | 144 | 188 | 107 | 136 | alumni-invitation-expiry.helper.ts |
| alumni-jobs-community.controller.ts | 150 | 120 | 195 | 119 | 146 | alumni-jobs-community.swagger.ts, alumni-jobs-community-routes.helper.ts |
| alumni-mentorship-match.service.ts | 200 | 190 | 239 | 123 | 157 | alumni-mentorship-match.helper.ts |
| alumni-mentorship-measures.service.ts | 200 | 176 | 236 | 120 | 174 | alumni-mentorship-measures.helper.ts |
| alumni-mentorship-relationship.service.ts | 200 | 138 | 219 | 107 | 171 | alumni-mentorship-relationship.helper.ts |
| alumni-onboarding-events-contribution.controller.ts | 150 | 127 | 169 | 97 | 107 | alumni-onboarding-events-contribution.swagger.ts, alumni-onboarding-events-contribution-routes.helper.ts |
| alumni-success-stories.service.ts | 200 | 187 | 266 | 123 | 174 | alumni-success-stories.helper.ts |
| alumni.controller.ts | 150 | 148 | 153 | 137 | 137 | alumni.swagger.ts, alumni-routes.helper.ts |

All 15 files are under their cap. One is short of the 10-line headroom target:
`alumni-jobs-community.controller.ts` is 146/150 (4 lines of headroom). After
the Swagger constants and route-body moves, what is left is imports, the
constructor, the private `deps` getter, the class doc comment and route
decorators/signatures. None of those can move under the task rules (route and
Swagger decorators stay on the handler; signatures stay as they are).

## What moved

- Controllers: the argument objects of `@ApiOperation`, `@ApiResponse` and
  `@ApiParam` moved into named constants in `<controller>.swagger.ts`. Where a
  file was still over target, wrapping `@Api*Response({ description })` and
  `@ApiHeader` arguments moved too. Every decorator stays on the same handler or
  class, under the same name and in the same order. Route, guard, role,
  capability, throttle/refusal and pipe decorators were not touched.
  `ParseEnumPipe(SPACES)` keeps its argument; `SPACES` is now defined in
  `alumni-community.swagger.ts` and imported by name. Each constant is used by
  exactly one decorator. `ApiResponse` mutates its options object, so sharing
  one constant between decorators could have changed the output.
- Controller bodies that wrapped, or whose imports had to go, moved verbatim
  into `<controller>-routes.helper.ts` functions. The `this.` dependencies
  became typed leading parameters, and each handler is now a one-line
  delegation. In the thanks controller, the private `ports()` builder moved
  into the helper (`thanksPorts`) and is still called after the
  `resolveStaffActor` await, as before.
- Services: private methods, query builders and write blocks moved into
  sibling `*.helper.ts` files, with Prisma passed as a parameter:
  - `spendBudget` body (directory service; the private method stays as a
    one-line delegate)
  - `listProposals` and `createProposal` bodies (match service; public methods
    delegate)
  - `reportKind`, `currentInventory` and the `killInventory` body (measures
    service)
  - the exit write block (relationship service)
  - the publish and withdraw write steps (success-stories service)
  - `retireInvitationOnly`, the two due-invitation queries and
    `INVITATION_EXPIRY_BATCH` (invitation-expiry job; the job re-exports the
    constant from its original path)
- `where` predicates, await order, transactions, audit writes and error codes
  moved verbatim. Public class names, constructors, injected tokens, public
  method signatures, routes and exported symbols are unchanged.
- Specs: none changed. `alumni-event-thanks.controller.spec.ts` and
  `alumni-event-media.controller.spec.ts` read their controller source and
  assert it has at most 150 lines and no direct Prisma writes. Both still read
  the same controller file and both still pass.

## Proof (commands run in this session)

| Check | Result |
| --- | --- |
| `npx jest src/alumni --maxWorkers=3` on base (before) | Test Suites: 210 passed, 210 total; Tests: 1545 passed, 1545 total |
| same after the split commit | Test Suites: 210 passed, 210 total; Tests: 1545 passed, 1545 total |
| same after the format commit | Test Suites: 210 passed, 210 total; Tests: 1545 passed, 1545 total |
| `NODE_OPTIONS=--max-old-space-size=8192 npx tsc -p tsconfig.build.json --noEmit` (after split, again after format) | exit 0 |
| `node scripts/check-openapi-freshness.mjs` (after split, again after format, no regeneration) | PASS: backend/openapi.json exactly matches a fresh deterministic export |
| `npx jest src/common/validation --maxWorkers=3` | Test Suites: 15 passed; Tests: 346 passed |
| `npx jest src/common/controller-contract-invariants.spec.ts` | Test Suites: 1 passed; Tests: 12 passed |
| `npx prettier --check` on the 38 backend files | All matched files use Prettier code style! |
| `python3 scripts/code-quality-subgates.py god-files` | PASS: 7953 source files scanned with four per-tree floors |
| `python3 scripts/code-quality-subgates.py unbounded-queries` | PASS: 7551 backend files, 1640 findMany calls, zero unbounded |
| `node scripts/check-cross-surface-source-proofs.mjs`, HEAD vs origin/dev archive | output byte-identical (both report the existing Flutter-only INV-VERIFY-024 FAIL; no alumni or backend debt added) |
| `node scripts/check-behavioural-proofs.mjs`, HEAD vs origin/dev archive | output byte-identical; PASS |
| `npx eslint --max-warnings=0` on the 38 backend files | 0 problems (no rule has any remaining finding) |
