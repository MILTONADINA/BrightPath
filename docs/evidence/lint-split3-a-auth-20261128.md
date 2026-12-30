# Backend lint gate 15a, last debt: authentication and principal access (split3-a)

Base: `43129a58fa` (lint batch 22 integration). Caps: service at most 200
lines, controller at most 150 (`.claude/hooks/god-files-guard.mjs`). "Raw" is
the file at the base, "Formatted" is the base file through
`npx prettier --stdin-filepath` (no other change), "Final" is the committed
file after `npx prettier --write`.

Steps: (1) Swagger option objects become named constants in a sibling
`*.controller.swagger.ts` (step 1b: error responses grouped with
`applyDecorators`); (2) a DTO import used only as decorator arguments and
parameter types becomes a namespace import; (3) a multi-line method body moves
verbatim into a sibling `*.helper.ts` function with its dependencies passed in
explicitly. No class was split; no route, guard, capability decorator, DTO,
throttle, error code or `operationId` changed. `@ApiOkResponse` stays on every
handler.

| File | Raw | Formatted | Final | Steps | New files |
|---|---|---|---|---|---|
| auth-ceremonies/mfa-ceremony.controller.ts | 120 | 160 | 142 | 1, 2 | mfa-ceremony.controller.swagger.ts (36) |
| auth-ceremonies/mfa-ceremony.service.ts | 171 | 241 | 188 | 3 | mfa-ceremony-factor.helper.ts (103) |
| auth/principal-access-admin.service.ts | 200 | 280 | 195 | 3 | principal-access-admin.helper.ts (128) |
| auth/principal-access.controller.ts | 101 | 176 | 139 | 1 | principal-access.controller.swagger.ts (67) |
| auth/principal-capabilities.controller.ts | 122 | 189 | 147 | 1, 2 | principal-capabilities.controller.swagger.ts (79) |
| auth/principal-capabilities.service.ts | 174 | 228 | 150 | 3 | principal-grant-issue.helper.ts (108) |
| auth/principal-grant-transitions.service.ts | 143 | 216 | 180 | 3 | principal-grant-authorize.helper.ts (85) |
| auth/web-native-credentials.controller.ts | 139 | 199 | 146 | 1, 1b | web-native-credentials.controller.swagger.ts (89) |

What moved (verbatim; every caller passes the same arguments in the same
order, so no check, write, revocation or audit event moves in time):

- `MfaCeremonyService`: `deny`, `value`, `friendlyNameOf`, the factor-list
  projection (`factorSummaries`) and the `removeAndFence` body
  (`removeFactorAndFence`: provider removal, then one transaction of
  `bff_revoke_all` + `revokeSubjectElevations` + audit event, then provider
  session revocation). `APPROVED_FACTOR_TYPE`, `MAX_LISTED_FACTORS` and
  `MfaFactorSummary` are re-exported from the service (no importer elsewhere).
  `challenge` (session elevation CAS + audit) stays in the service.
- `PrincipalAccessAdminService`: the `scheduleExit` body (`scheduleExitFence`)
  and `processFence` (`processExitFence`). `check` (named in
  `authority-field-denylist.ts`), `compose` (its existing `as unknown as`
  cast stays untouched) and the `runDueExitFences` `access_exit_fences.findMany`
  (pinned in `scripts/tenancy-invariants-baseline.json`) stay in the service.
- `PrincipalCapabilitiesService`: the `issueIn` body (`issueGrantIn`); the
  service is passed as the `delegableSet` dependency.
- `PrincipalGrantTransitionsService`: the `authorizeOnGrant` body
  (`authorizeOnGrantFor`, same logger instance) and the `input` builder
  (`transitionInput`). The public `authorizeOnGrant` method stays.
- `WebNativeCredentialsController`: handler bodies, including the three
  existing response casts, are unchanged.

Commits: `09541834f9` (mfa-ceremony controller + service), `5314d89942`
(principal access and capabilities group), `99b51e3bca`
(web-native-credentials controller).

## Acceptance (run on HEAD `99b51e3bca`, host load average 50-90)

- `npx prettier --check` (16 files above): `All matched files use Prettier code style!`
- `npx eslint --max-warnings=0` (16 files): `eslint exit=0`, no output.
- `wc -l`: services 188, 195, 150, 180; controllers 142, 139, 147, 146 (table).
  `python3 scripts/code-quality-subgates.py god-files`:
  `PASS: 8117 source files scanned with four per-tree floors`.
- `node scripts/check-openapi-freshness.mjs` (after each commit group):
  `PASS: backend/openapi.json exactly matches a fresh deterministic export`.
  `git diff --quiet origin/dev -- backend/openapi.json`: exit 0;
  `shasum -a 256 backend/openapi.json` before and after:
  `4bc7a1444cb292de6242b300acf601736d3d14d60f2c8dc88a2e55f9f794ca29`.
- `node --test scripts/operation-catalogue.test.mjs`: `ℹ pass 23`, `ℹ fail 0`.
- `npx tsc --noEmit -p tsconfig.build.json` (backend, 8 GB heap; the default
  heap ran out of memory): `tsc exit=0`.
- Jest `--maxWorkers=3` over `src/auth src/auth-ceremonies` plus the three
  outside specs that import the touched controllers
  (`security/mfa-enrolment-reachability`, `common/graph-auth-ceremonies-acceptance`,
  `release-catalogue/release-catalogue-rows-views`):
  - before: `Tests:       3659 passed, 3659 total` (315 suites).
  - after (twice): `Tests:       2 failed, 3657 passed, 3659 total`. Both
    failures are in `auth/role-grants/role-grants-candidates.spec.ts`: one
    `Exceeded timeout of 60000 ms` in its Postgres-fixture test, then a
    cascade assertion in the next test. None of the 16 changed files is
    reachable from that spec through relative imports (`reachable files: 230;
    changed files reachable: 0`). Run alone it passes:
    `Tests:       20 passed, 20 total`. The test count is unchanged (3659).
  - auth-ceremonies group after the first commit: `Tests:       769 passed, 769 total`.
- `node scripts/check-tenancy-invariants.mjs`: `214 current / 214 recorded
  identities` (same as before; the pinned `access_exit_fences.findMany` stays
  in `principal-access-admin.service.ts`).
- `node scripts/scan-capped-result-completeness.mjs`:
  `capped-result completeness ratchet: PASS (0 frozen finding(s), 0 resolved fingerprint(s))`.
- `node scripts/check-cross-surface-source-proofs.mjs`: `PASS`.
- `node scripts/check-behavioural-proofs.mjs`: `PASS`.
- `bash scripts/semgrep-invariants-ratchet.sh`: did NOT complete. Both runs
  stopped with `FAIL: Semgrep reported new or changed scan errors; refusing a
  partial-scan baseline comparison:`. The errors are per-file `Timeout`s in
  files this job did not touch (`common/errors/error-codes.ts`,
  `finance/payment-recredit.spec.ts`, `finance/stripe-settlement.queries.ts`,
  `financial/financial.service.spec.ts`, `release-catalogue/release-catalogue.entries.ts`).
  The same rule set run on the 16 changed files alone:
  `Ran 15 rules on 16 files: 0 findings.` The full ratchet needs a rerun on a
  quieter host.
- Pins naming the files (`grep -rn <basename> scripts/ backend/src`): the
  `fr-004-mfa-provider-owned` and `bp-identity-mfa-001-fr-004` source-reading
  specs (inside the auth-ceremonies run), `tenancy-invariants-baseline.json`
  (tenancy check above), `authority-field-denylist.ts` (`check` method kept)
  and `scripts/masterpiece/reachable_files.json` (lists the files; unchanged
  paths).
- Suppressions: `git diff 43129a58fa..HEAD | grep -cE "^\+.*(eslint-disable|prettier-ignore|@ts-ignore|@ts-expect-error|as any\b|as unknown as)"`
  = 0. On `origin/dev...HEAD` it is 6, and all 6 already exist in
  `origin/dev...43129a58fa` (before this job).
