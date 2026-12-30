# Backend lint gate 15a, last debt: finance and payment providers (split3-b-money)

Clone of the lint batch 22 integration branch at `43129a58fa`. Caps: a service
is at most 200 lines, a controller at most 150 (`.claude/hooks/god-files-guard.mjs`).
"Before" is the raw file at `43129a58fa`; "Formatted" is that file after
`npx prettier` (stdin); "Final" is the committed, prettier-clean file.

Steps used, cheapest first: (1) Swagger option objects or class/route Swagger
decorators into a sibling `*.controller.swagger.ts` (constants or an
`applyDecorators` composite); (2) a method body or private helper moved
verbatim into a sibling `-helper.ts` function, with its dependencies passed in.
No class was split. No route, HTTP method, guard, capability decorator, DTO,
operationId, amount, rounding, currency, idempotency key, ledger write or
transaction boundary changed. Every moved database write still runs on the
`tx` it ran on before (the helpers receive the caller's transaction client).

| File | Before | Formatted | Final | Step | New / changed helper files |
|---|---|---|---|---|---|
| finance-adjustments/finance-corrections.service.ts | 170 | 232 | 175 | 2: `decide` transaction body and `stale()` moved | `finance-corrections-decide.helper.ts` (89) |
| finance-adjustments/finance-plan-agreements.service.ts | 181 | 256 | 183 | 2: `appendEvent`, `createTerms`, `toResponse` moved (renamed `appendPlanEvent`, `createPlanTerms`, `planResponse`; they were private) | `finance-plan-agreements.helper.ts` (91) |
| finance-adjustments/finance-policies.controller.ts | 121 | 163 | 138 | 1: each route's `ApiOperation` + success response became one `Api*Ok` / `Api*Created` composite | `finance-policies.controller.swagger.ts` (67) |
| finance-adjustments/finance-policies.service.ts | 168 | 213 | 193 | 2: `toResponse` and the `PolicyRow` type moved (`approvalPolicyResponse`) | `finance-policies-response.helper.ts` (26) |
| finance/finance-gateway-payments.controller.ts | 142 | 151 | 141 | 1: the four class-level Swagger decorators became `FinanceGatewayPaymentsApiDocs()` | `finance-gateway-payments.controller.swagger.ts` (16) |
| finance/finance-momo.service.ts | 198 | 203 | 195 | 2: the private `MoMoResult` type moved into the helper already imported as `momo` | `momo-request-to-pay.helper.ts` (changed, 158) |
| finance/provider-money-messages-identity.service.ts | 198 | 244 | 174 | 2: `approvePayout` body moved; `prisma`, `grants` and a lazy `() => this.deps()` are passed in, so the deps object is still built only when the approval marker wins | `provider-payout-approval.helper.ts` (87) |
| financial/financial-mpesa.service.ts | 199 | 204 | 187 | 2: the whole-KES amount guard (including its two `justified:` comments) moved, called at the same point, before `validateMpesaCharge` | `financial-mpesa-amount.helper.ts` (29) |
| grades/grades-reports.controller.ts | 148 | 152 | 141 | 1: transcript and statistics `ApiOperation` / `ApiOkResponse` option objects became constants | `grades-reports.controller.swagger.ts` (18) |

Note on the finance-policies composites: the first version named them
`*Docs`. `common/validation/controller-response-schema-invariant.spec.ts`
then reported 7 new `RESPONSE_SCHEMA_MISSING` entries, because the route
scanner (`common/testing/controller-route-scan.ts`) counts a composite as a
declared success schema only when its name matches
`^Api\w*(Ok|Created|Paginated|Success|Json)\w*$`. The composites were renamed
to `ApiPrepareApprovalCreated`, `ApiApproveApprovalOk`, and so on; the spec
then passed. The published contract was unchanged before and after the rename.

Commits: `e9f44a9428` (grades-reports controller), `43078a00e9`
(gateway-payments controller), `c72625f82e` (momo service), `2ee754fe16`
(mpesa service), `c6840e2531` (provider-money-messages-identity service),
`c2a3e4d769` (corrections service), `e93125999b` (plan-agreements service),
`463ff8ab11` (policies controller and service).

## Acceptance results

- `npx prettier --check` (every changed file): `All matched files use Prettier code style!`
- `npx eslint --max-warnings=0` (every changed file): no output, `eslint exit=0`.
- `python3 scripts/code-quality-subgates.py god-files`: `PASS: 8117 source files scanned with four per-tree floors`
- Line counts (`wc -l`): the Final column above. Largest service 195, largest controller 141.
- `node scripts/check-openapi-freshness.mjs`: `PASS: backend/openapi.json exactly matches a fresh deterministic export`.
  `shasum -a 256 backend/openapi.json` before and after:
  `4bc7a1444cb292de6242b300acf601736d3d14d60f2c8dc88a2e55f9f794ca29`;
  `git diff --quiet origin/dev -- backend/openapi.json`: no difference.
- `node --test scripts/operation-catalogue.test.mjs`: `ℹ pass 23`, `ℹ fail 0`.
- `npx tsc --noEmit -p tsconfig.build.json` (with `NODE_OPTIONS=--max-old-space-size=12288`; the default heap ran out of memory): exit 0, no output.
- Jest (`--maxWorkers=3`), before and after. The branch changes no spec file, so the counts match:
  - `src/finance/`: 345 suites, `Tests: 4642 passed, 4642 total` before and after
  - `src/financial/`: 33 suites, `Tests: 483 passed, 483 total` before and after
  - `src/finance-adjustments/`: 69 suites, `Tests: 2 todo, 378 passed, 380 total` before and after
  - `src/grades/`: 172 suites, `Tests: 1754 passed, 1754 total` before and after
  - Specs in other modules that name these files (13 suites in common, communication, finance-collection, assessments and `openapi-success-response.spec.ts`): `Tests: 156 passed, 156 total`
  - `common/validation/controller-response-schema-invariant.spec.ts`: `Tests: 6 passed, 6 total`
- Scanners:
  - `check-tenancy-invariants`: `214 current / 214 recorded identities`, exit 0
  - `scan-capped-result-completeness`: `capped-result completeness ratchet: PASS (0 frozen finding(s), 0 resolved fingerprint(s))`
  - `check-cross-surface-source-proofs`: `PASS`
  - `check-behavioural-proofs`: `PASS`
  - `semgrep-invariants-ratchet.sh`: **not verified.** Both runs on this
    shared host stopped before the finding comparison with
    `Semgrep scan errors: 1 (baseline 0)` and
    `backend/src/financial/financial.service.spec.ts: Timeout fingerprint=65ff1e665a4d`.
    That spec (3432 lines) is identical to origin/dev and this job did not
    touch it. The timeout is in semgrep's own per-file scan, so whether this
    job added any finding is unknown. Re-run the ratchet on a quieter host or
    in the canonical runner.
- Suppressions: `git diff 43129a58fa HEAD | grep -cE "^\+.*(eslint-disable|prettier-ignore|@ts-ignore|@ts-expect-error|as any\b|as unknown as)"` gives `0`.
  The same grep over `origin/dev...43129a58fa` gives 6. Those 6 come from the
  integration branch this job started on, not from this job.

## Already failing, not caused by this job

`common/security-content/fr-005-endpoint-conformance.spec.ts` fails one test
("every whole body/query binding is a validated DTO class"): `Tests: 1 failed, 17 passed, 18 total`.
It reports 41 new `unvalidated_binding` entries. None of them names a
finance, financial or grades file. All are in the 11 controllers that
split2-k converted to namespace DTO imports: lms-quiz-journey,
assignment-submissions, lms-assignment-journey,
tertiary-attendance-notices, ict-devices, ict-integration-changes,
platform-admin, employment-relationships(-boundary),
tertiary-attendance-capture and tertiary-attendance-sessions. The cause looks
like the scanner not resolving a `dtos.X` parameter type. That is split2-k's
debt, and its owner has to decide how to fix it.
