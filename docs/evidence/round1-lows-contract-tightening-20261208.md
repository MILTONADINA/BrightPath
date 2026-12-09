# Round 1 Low findings: deferred contract tightening — 2026-12-08

## Decision and status

The task’s CTO ruling at 13:40 CST requires a split: preserve compatible Low
fixes and the type-check repair, remove gate-rejected validation/authentication
changes from executable source, and retain a patch for a later change with a
reviewed, time-boxed INV-CONTRACT-032 exception. No exception is added here.
This is not finding closure or production verification.

DECISIONS TAKEN: reuse DTO gate [54] for the zero-debt identifier census and
HTTP proofs; preserve public minimal liveness; use INV-SEC-057 explicit
development/test admission for Swagger, and distinguish offline file generation
from HTTP route registration (INV-SEC-142). SEC-049 query tightening and SEC-051
detailed-health authentication remain open under the compatibility ruling.
SEC-050 fixes primitive response handling, not admission-number allocation or
its published string response.

## Applyable implementation and regression patch

File:
`docs/evidence/round1-lows-contract-tightening/validation-and-health.patch`.

Check with
`git apply --check docs/evidence/round1-lows-contract-tightening/validation-and-health.patch`;
apply with `git apply` only in the later reviewed change. It contains DTOs,
controller bindings, search/money HTTP regressions, the detailed-health HTTP
regression and registration in gate [54]. Regenerate OpenAPI through the pinned
placeholder export; the generated artifact is deliberately not hand-patched.
Existing direct-call unit fixtures in affected controllers also need arguments
adapted to the new DTO signatures; no assertion may be removed or weakened. This
patch does not authorize bypassing those tests or compatibility review.

## Exact rejected contracts

Each line below was emitted by `node scripts/check-openapi-breaking.mjs` on the
inherited document in this session (exit 1). The text before `::` identifies the
exact finding kind/location; the remainder describes the exact contract change.
SEC-051 maps to detailed-health authentication and INV-SEC-009/INV-SEC-142;
SEC-049 maps to query validation and INV-SEC-008 (bounds/type/shape), subject to
INV-CONTRACT-032.

- SEC-051; INV-SEC-009 / INV-SEC-142;
  `BREAKING: added-security GET /api/v1/health/detailed security :: security requirement added (security requirement added)`
- SEC-049; INV-SEC-008;
  `BREAKING: changed-constraint GET /api/v1/plan-templates param query:limit :: maximum tightened (undefined -> 100) (maximum tightened (undefined -> 100))`
- SEC-049; INV-SEC-008;
  `BREAKING: changed-constraint GET /api/v1/plan-templates param query:status :: maxLength tightened (undefined -> 50) (maxLength tightened (undefined -> 50))`
- SEC-049; INV-SEC-008;
  `BREAKING: changed-type GET /api/v1/plan-templates param query:cursor :: format none -> uuid (format none -> uuid)`
- SEC-049; INV-SEC-008;
  `BREAKING: changed-constraint GET /api/v1/search param query:q :: maxLength tightened (undefined -> 500) (maxLength tightened (undefined -> 500))`
- SEC-049; INV-SEC-008;
  `BREAKING: changed-default GET /api/v1/search param query:q :: default undefined -> "" (default undefined -> "")`
- SEC-049; INV-SEC-008;
  `BREAKING: changed-type GET /api/v1/search param query:limit :: number -> integer (number -> integer)`
- SEC-049; INV-SEC-008;
  `BREAKING: changed-constraint GET /api/v1/search/students param query:q :: maxLength tightened (undefined -> 500) (maxLength tightened (undefined -> 500))`
- SEC-049; INV-SEC-008;
  `BREAKING: changed-default GET /api/v1/search/students param query:q :: default undefined -> "" (default undefined -> "")`
- SEC-049; INV-SEC-008;
  `BREAKING: changed-type GET /api/v1/search/students param query:limit :: number -> integer (number -> integer)`
- SEC-049; INV-SEC-008;
  `BREAKING: changed-type GET /api/v1/search/students param query:offset :: number -> integer (number -> integer)`
- SEC-049; INV-SEC-008;
  `BREAKING: narrowed-enum GET /api/v1/search/students param query:status :: enum added to previously open request schema (enum added to previously open request schema)`
- SEC-049; INV-SEC-008;
  `BREAKING: changed-constraint GET /api/v1/finance/payments/check-duplicate param query:transactionId :: maxLength tightened (undefined -> 255) (maxLength tightened (undefined -> 255))`
- SEC-049; INV-SEC-008;
  `BREAKING: changed-constraint GET /api/v1/finance/payments/check-duplicate param query:transactionId :: minLength tightened (undefined -> 1) (minLength tightened (undefined -> 1))`
- SEC-049; INV-SEC-008;
  `BREAKING: changed-constraint GET /api/v1/finance/payments/check-duplicate param query:paymentMethod :: maxLength tightened (undefined -> 50) (maxLength tightened (undefined -> 50))`
- SEC-049; INV-SEC-008;
  `BREAKING: changed-constraint GET /api/v1/billing/usage/current param query:featureKey :: maxLength tightened (undefined -> 100) (maxLength tightened (undefined -> 100))`
- SEC-049; INV-SEC-008;
  `BREAKING: changed-constraint GET /api/v1/billing/usage/stats param query:operation :: maxLength tightened (undefined -> 100) (maxLength tightened (undefined -> 100))`
- SEC-049; INV-SEC-008;
  `BREAKING: changed-type GET /api/v1/finance/invoices/recent param query:limit :: number -> integer (number -> integer)`
- SEC-049; INV-SEC-008;
  `BREAKING: changed-type GET /api/v1/finance/payments/recent param query:limit :: number -> integer (number -> integer)`
- SEC-049; INV-SEC-008;
  `BREAKING: changed-constraint GET /api/v1/finance/payments/by-invoices param query:invoiceIds :: maxLength tightened (undefined -> 3700) (maxLength tightened (undefined -> 3700))`
- SEC-049; INV-SEC-008;
  `BREAKING: changed-type GET /api/v1/finance/payment-plans param query:studentId :: format none -> uuid (format none -> uuid)`
- SEC-049; INV-SEC-008;
  `BREAKING: changed-type GET /api/v1/finance/students/search param query:limit :: string -> integer (string -> integer)`
- SEC-049; INV-SEC-008;
  `BREAKING: changed-constraint GET /api/v1/finance/students/search param query:q :: maxLength tightened (undefined -> 500) (maxLength tightened (undefined -> 500))`
- SEC-049; INV-SEC-008;
  `BREAKING: changed-type GET /api/v1/finance/subscription-invoices/recent param query:limit :: string -> integer (string -> integer)`
- SEC-049; INV-SEC-008;
  `BREAKING: changed-type GET /api/v1/finance/subscription-invoices/upcoming param query:days :: string -> integer (string -> integer)`
- SEC-049; INV-SEC-008;
  `BREAKING: changed-type GET /api/v1/finance/reconciliation/history param query:limit :: number -> integer (number -> integer)`
- SEC-049; INV-SEC-008;
  `BREAKING: changed-type GET /api/v1/analytics/finance/trends param query:months :: number -> integer (number -> integer)`
- SEC-049; INV-SEC-008;
  `BREAKING: changed-constraint GET /api/v1/boarding/mess-bills param query:limit :: maximum tightened (undefined -> 100) (maximum tightened (undefined -> 100))`
- SEC-049; INV-SEC-008;
  `BREAKING: changed-constraint GET /api/v1/boarding/mess-bills param query:limit :: minimum tightened (undefined -> 1) (minimum tightened (undefined -> 1))`
- SEC-049; INV-SEC-008;
  `BREAKING: changed-constraint GET /api/v1/boarding/mess-bills param query:status :: maxLength tightened (undefined -> 50) (maxLength tightened (undefined -> 50))`
- SEC-049; INV-SEC-008;
  `BREAKING: changed-type GET /api/v1/boarding/mess-bills param query:hostelAllocationId :: format none -> uuid (format none -> uuid)`
- SEC-049; INV-SEC-008;
  `BREAKING: changed-constraint GET /api/v1/boarding/mess-bills param query:after :: maxLength tightened (undefined -> 2048) (maxLength tightened (undefined -> 2048))`
- SEC-049; INV-SEC-008;
  `BREAKING: changed-constraint GET /api/v1/platform/revenue param query:startDate :: maxLength tightened (undefined -> 40) (maxLength tightened (undefined -> 40))`
- SEC-049; INV-SEC-008;
  `BREAKING: changed-type GET /api/v1/platform/revenue param query:startDate :: format none -> date-time (format none -> date-time)`
- SEC-049; INV-SEC-008;
  `BREAKING: changed-constraint GET /api/v1/platform/revenue param query:endDate :: maxLength tightened (undefined -> 40) (maxLength tightened (undefined -> 40))`
- SEC-049; INV-SEC-008;
  `BREAKING: changed-type GET /api/v1/platform/revenue param query:endDate :: format none -> date-time (format none -> date-time)`
- SEC-049; INV-SEC-008;
  `BREAKING: changed-constraint GET /api/v1/owner/network/metrics param query:start :: maxLength tightened (undefined -> 40) (maxLength tightened (undefined -> 40))`
- SEC-049; INV-SEC-008;
  `BREAKING: changed-type GET /api/v1/owner/network/metrics param query:start :: format none -> date-time (format none -> date-time)`
- SEC-049; INV-SEC-008;
  `BREAKING: changed-constraint GET /api/v1/owner/network/metrics param query:end :: maxLength tightened (undefined -> 40) (maxLength tightened (undefined -> 40))`
- SEC-049; INV-SEC-008;
  `BREAKING: changed-type GET /api/v1/owner/network/metrics param query:end :: format none -> date-time (format none -> date-time)`
- SEC-049; INV-SEC-008;
  `BREAKING: changed-constraint GET /api/v1/owner/analytics/aggregated-report param query:start :: maxLength tightened (undefined -> 40) (maxLength tightened (undefined -> 40))`
- SEC-049; INV-SEC-008;
  `BREAKING: changed-type GET /api/v1/owner/analytics/aggregated-report param query:start :: format none -> date-time (format none -> date-time)`
- SEC-049; INV-SEC-008;
  `BREAKING: changed-constraint GET /api/v1/owner/analytics/aggregated-report param query:end :: maxLength tightened (undefined -> 40) (maxLength tightened (undefined -> 40))`
- SEC-049; INV-SEC-008;
  `BREAKING: changed-type GET /api/v1/owner/analytics/aggregated-report param query:end :: format none -> date-time (format none -> date-time)`
- SEC-049; INV-SEC-008;
  `BREAKING: changed-constraint GET /api/v1/owner/analytics/school-comparison param query:start :: maxLength tightened (undefined -> 40) (maxLength tightened (undefined -> 40))`
- SEC-049; INV-SEC-008;
  `BREAKING: changed-type GET /api/v1/owner/analytics/school-comparison param query:start :: format none -> date-time (format none -> date-time)`
- SEC-049; INV-SEC-008;
  `BREAKING: changed-constraint GET /api/v1/owner/analytics/school-comparison param query:end :: maxLength tightened (undefined -> 40) (maxLength tightened (undefined -> 40))`
- SEC-049; INV-SEC-008;
  `BREAKING: changed-type GET /api/v1/owner/analytics/school-comparison param query:end :: format none -> date-time (format none -> date-time)`
- SEC-049; INV-SEC-008;
  `BREAKING: changed-type GET /api/v1/owner/plan-instances param query:limit :: string -> integer (string -> integer)`
- SEC-049; INV-SEC-008;
  `BREAKING: changed-constraint GET /api/v1/owner/plan-instances param query:status :: maxLength tightened (undefined -> 50) (maxLength tightened (undefined -> 50))`

The remaining scalar-query census (every file:line) is in
`docs/security/ROUND1_INPUT_HYGIENE_20261208.md`.

## Retest items owned elsewhere

Read-only commands:
`git log -2 --format='%h %s' origin/ops/def-strix-qwen-20261207` and
`git log -3 --format='%h %s' origin/ops/def-artex-qwen-20261207`. The former
records
`7d74cd5908 fix(SEC-028/029): repair unregistered errors and missing retry headers, proved by HTTP mutation tests`;
the latter records
`0b12175015 fix(security): canonicalize body-cap refusals; HTTP mutations prove envelopes`.
These histories cover the generic 429 retry-header and 413-envelope retest
subjects respectively. Neither was reimplemented or merged here; their runtime
results are not claimed verified by this job.

## Verification scope and operations

Only local module HTTP/unit suites run here with at most two Jest workers. Full
backend suite: NOT RUN (orchestrator). No live service, deployment, migration,
or release-state write is authorized. Staging findings are external
observations, not locally replayed against staging. The admission-number
regression exercises the real service and response pipeline with disposable
database doubles: it establishes the interceptor failure mechanism, not live
database success.

After separately approved deployment, monitor malformed identifiers for 400s
without database reads; admission-number reads for primitive-response 500s; and
runtime `/api/docs*` absence outside explicit local development/test. Recovery
is a reviewed revert of this commit. Apply deferred validation and health
authentication only with compatibility approval.
