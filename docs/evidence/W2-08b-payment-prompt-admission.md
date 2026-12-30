# W2-08b — payment-prompt admission stays bound to dispatch

## Authority and scope

Worker task: roadmap item 51 / SEC-027 siblings, implementing INV-MONEY-042
and the sibling sweep required by INV-VERIFY-013. Baseline: b370b30437.
This is local fixture-bound implementation evidence, not canonical full-suite
coverage, graph admission, release approval, deployment, or a live-provider test.

The accepted W2-08a resolver's binding was extracted to
`backend/src/finance/prompt-dispatch-admission.helper.ts`. Both the financial
alias and the canonical M-Pesa / MoMo services use that same mechanism. The
request carries a frozen, non-secret admission context and its exact decision
id; dispatch uses a frozen copy of the server-resolved configuration, rechecks
the invoice's tenant/school context and that original decision, and refuses a
changed account, environment, country, currency, school or decision before
reservation, pending-payment creation and provider contact. MoMo's merchant
account field must also equal its admitted account reference. Internal callers
retain their existing provider/merchant/family gates; HTTP handlers cannot
silently omit the admission result.

## Boundary evidence

`backend/src/finance/prompt-dispatch-admission.W2-08b.http.spec.ts` drives real
Nest HTTP routing, DTO validation, the PROMPT admission guard, controllers and
initiation services. Persistence / provider ports are fixture doubles. Its
MoMo cases override only the separate disabled-writer containment guard in
addition to fixture authentication/roles; no production activation changed.

Routes:

- `/finance/mpesa/initiate`
- `/finance/payments/mtn/initiate`
- `/finance/payments/airtel/initiate`
- `/payments/airtel/initiate`

Before implementation, the per-route account and environment regressions ran
with `npx jest --runTestsByPath
src/finance/prompt-dispatch-admission.W2-08b.http.spec.ts --maxWorkers=3
--testNamePattern='drift refuses'`: all eight failed, each receiving 201 rather
than the required 403. The command returned exit code 1 (session command log).

Permanent regressions additionally cover exact sandbox/live success, frozen
provider configuration, tenant and school predicates, replacement decision id,
raw/merchant account mismatch, COLLECTION/REFUND/no authority, retries, and
exact typed 409 `PROVIDER.AUTHORITY.STALE` for both initial and dispatch-time
revocation/expiry. No 403-or-409 stale assertion remains in the W2-08a attack
matrix.

## Mutation proofs

Each mutation was applied alone and restored:

1. In `bindPromptDispatchGateway`, replace `throw denialException(reason)`
   with `return gateway`. The account/environment HTTP cases fail on every
   route: eight failures, exit code 1. Definitive output:
   `W2-08b-mutation-dispatch-confirm.log`.
2. In `admitLegacyPrompt`, replace its typed denial with a successful decision
   id. The eight initial stale-authority HTTP cases fail because the handler
   reads dispatch configuration despite the required pre-handler refusal.
   Exit code 1; output: `W2-08b-mutation-admission.log`.

An earlier dispatch mutation run also had a fixture timeout on this shared
host. The repeated dispatch proof used `--testTimeout=30000` and failed on all
eight expected HTTP assertions instead. Filtered Jest cases are reported by
Jest as skipped; no test was marked `.skip` or `.only`. Some earlier runs
reported a force-exited Jest worker. The restored ten-suite run used
`--detectOpenHandles --testTimeout=30000`: 235 tests passed, exit code 0,
without that warning (`W2-08b-focused-restored.log`). The final ten-suite run
after the additional FR-005 snapshot assertions also passed all 235 tests,
exit code 0 (`W2-08b-focused-final.log`).

## Existing assertions changed

- `backend/src/financial/financial-mpesa-charge.attack.W2-08a.spec.ts:458`:
  before: accept either 403 or 409 for the mixed mismatch/stale matrix;
  after: exactly 409 plus `PROVIDER.AUTHORITY.STALE` for expired/revoked
  decisions, exactly 403 for mismatches. Existing no-effect assertions remain.
- `backend/src/finance/finance-gateway-payments.controller.spec.ts` and
  `backend/src/finance/payments-gateway.controller.spec.ts`: fixture requests
  now include a legitimate non-secret admission result. Delegation assertions
  preserve their exact original actor, DTO, timestamp and authorized-role
  expectations, and additionally require the forwarded admission argument.
  No business-behaviour assertion was removed or weakened.
- `backend/src/finance/FR-005.legacy-prompt-admission.spec.ts`: retains the
  decision-id and scoped-query assertions, and adds exact equality of the
  non-secret admission facts plus frozen snapshot/context assertions. Its old
  "only the decision id" title was updated to describe the expanded binding.

## Sweep and residual findings

The sweep traced mobile-money decorators and dispatch/provider calls across
`financial`, `finance`, `finance-collection/provider`, subscription initiation,
bank-transfer aliases, Stripe initiation and the international-wire stub.

- The five invoice-anchored M-Pesa/MoMo aliases use the shared binding.
- `finance/provider-operation-dispatch.helper.ts:118-133,156` revalidates the
  persisted decision against the intent and dispatches its persisted account,
  environment, country and currency via `dispatchRequestFor` (`:71-86`).
- `finance/subscription-payment-initiation.controller.ts:75-93` still has no
  admissible leaf-school PROMPT context (`legacy-prompt-admission.helper.ts:47-59`)
  and its service has a separate no-callback default gate
  (`subscription-mpesa-payment.service.ts:46-55`). This task does not invent a
  subscription admission scope or activate the route.
- Stripe's collection gate and dispatch use the same loaded configuration
  (`finance-gateway-stripe.service.ts:120-150`); the platform Stripe service
  derives its key and live mode together (`subscription-stripe-payment.service.ts:36-44`).
  Bank transfer records a ledger intent, not a remote provider prompt.
- `alumni-outcomes/alumni-wires.service.ts:81-98` records DENIED attempts and
  has no provider-dispatch port.
- The broader producer-call search also traced payroll initiation:
  `staff/payroll/payroll-initiation-run.helper.ts:54-74` passes one adapter
  instance through preparation and initiation; `staff/staff.module.ts:149-150`
  binds the sandbox adapter, whose implementation acknowledges without a bank
  effect (`staff/payroll/payroll-initiation.adapter.ts:26-31`). There is no
  second merchant-configuration lookup in that path. This is not approval of a
  future live payroll adapter. The generic API-replay initiation port is scoped
  to transactional email, not payment collection
  (`common/api-replay/api-replay-effect.ports.ts:18-21`).

Residual source-inspection finding W2-08b-SWEEP-1 (activation-time follow-up,
not an HTTP/provider reproduction):

`backend/src/finance-collection/provider/provider-intent.service.ts:134-150`
re-resolves admission before dispatch, but its comparison at `:141` binds only
the merchant-account string to the reserved row. It does not compare the new
admission's tenant, school, currency or mode to a complete original admission
snapshot. `provider-intent-ledger.helper.ts:141-156` has no persisted mode in
its dispatch-row type. A same-operation/same-account admission replacement
therefore needs an independent reservation-to-dispatch drift regression and a
complete snapshot contract before activation. This is a distinct persisted
collection-intent seam, not one of this task's four HTTP prompt routes; left
as a finding as requested. Current containment is the empty production
register (`provider-admission.register.ts:61-62`) and adapter/profile admission,
not proof of the dormant branch's conformance. No zero-findings claim is made.

## Verification receipts

Completed locally, with exit code 0:

- Ten named suites / 235 tests, including both W2-08 attack suites, legacy
  admission/timeout tests and both service/controller sibling paths.
- Backend production typecheck: `NODE_OPTIONS=--max-old-space-size=8192 npx tsc
  -p tsconfig.build.json --noEmit` (`W2-08b-tsc-final.log`; command-log rc line).
- `NODE_OPTIONS=--max-old-space-size=12288 npx nest build` and the isolated
  placeholder-only runtime OpenAPI export.
- Changed-TypeScript-file ESLint with `--max-warnings=0`, after Prettier.
- `node scripts/check-spec-traceability.mjs`.
- `node scripts/check-tenancy-invariants.mjs` (ratchet passed; recorded existing
  findings remain, not a zero-findings result).
- `node scripts/check-openapi-breaking.mjs` (existing reviewed exceptions only).
- `node scripts/check-openapi-response-schemas.mjs` (existing sealed omissions).
- `node scripts/check-openapi-freshness.mjs`: `PASS: backend/openapi.json
  exactly matches a fresh deterministic export`, exit code 0.
- `python3 scripts/code-quality-subgates.py god-files`.

No `.env` file was read for export: the default backend dotenv file exists, so
the fixed-placeholder runtime export ran in an isolated directory. Its output
file was a symlink to `backend/openapi.json`, so only the canonical exporter
wrote the tracked contract. The isolated directory and symlink were removed.
The TypeScript projection generator (`node scripts/shared-ts-projection.mjs
--write`, then `--check`) completed with exit code 0. The generated OpenAPI and
TypeScript projection have no diff. DTO schemas are not projected by that
script. No generated contract was edited by hand.

The raw log contents named above, observed command exit codes, temporary
mutation descriptions and SHA-256 hashes of the changed backend source and
contract inputs are retained in `W2-08b-receipts.json`. Log names in this
document refer to entries in that receipt; loose `.log` files are ignored by
the repository. The receipt does not claim canonical coverage or release
readiness.
