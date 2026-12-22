# Gate [11] continuation c02

Status: PARTIAL; 1/6 assigned files reviewed.

Base: 6743a871c1499c1cf7385fac111bff9083cc9f2e; launch: 0ff3060c91.
FOLDED 2; RENAMED 3; DELETED WITH REASON 8; DELETED WITHOUT REASON 1; RESTORED 1.

Categories describe launch losses; restored cases are fixed here. Matching follows the existing AST probe, not behavioral equivalence. JSON inventories every declaration at base, launch and after restoration. Folded invocations preserve the handler and exercised branch, not necessarily irrelevant fixture ids. Optional nonexistent facade calls are not credited as equivalent production calls; their intended behavior is linked to a canonical test. No floor, baseline, ratchet, activation, canonical coverage or release decision is made.

## backend/src/subscriptions/subscription.service.spec.ts

{"base":43,"launch":33,"after":34,"unmatched":14,"retained":29,"retained_body_changed":0,"retained_body_unchanged":29}

| Original line/title | Disposition | Surviving test / reason |
| --- | --- | --- |
| 85: should be defined | DELETED WITH REASON | backend/src/subscriptions/subscription.service.spec.ts:87 — should return "none" when tenant has no subscription — Construction-only checking is subsumed by a successful facade invocation asserting the none status. |
| 549: getSubscription with null cancel_at_period_end (L93 ?? arm) | DELETED WITH REASON | backend/src/subscriptions/subscription.service.spec.ts:589 — should default cancel_at_period_end to false when null — The nonexistent optional getSubscription call is replaced by a canonical status read asserting the intended null cancellation fallback. |
| 559: handleExpiration catches non-Error stack (L175 arm1) | FOLDED | backend/src/subscriptions/subscription.service.spec.ts:653 — expires lapsed trials and period-ended cancellations, then pages PAST_DUE tenants — The same no-argument expiration invocation now asserts both expiry writes and the past-due query. |
| 565: dunning at REMINDER_DAYS level (L226 else-if arm1) | FOLDED | backend/src/subscriptions/subscription.service.spec.ts:337 — sends a notification to each admin in the tenant [PENDING MIGRATION — NOT DEPLOYED: dunning_dispatches] — The same expiration invocation now drives reminder-age subscriptions and asserts exact per-admin notifications. |
| 571: sendDunningNotification catches non-Error (L276 arm1) | DELETED WITH REASON | backend/src/subscriptions/subscription.service.spec.ts:699 — logs "Failed to send dunning <level>" with String(error) and does not abort — The nonexistent private facade dispatch is replaced by real lifecycle dispatch with asserted non-Error logging. |
| 581: getSubscriptionDetails with null cancel_at_period_end (L93) | DELETED WITH REASON | backend/src/subscriptions/subscription.service.spec.ts:589 — should default cancel_at_period_end to false when null — The nonexistent optional getSubscriptionDetails call is replaced by the canonical null-to-false status assertion. |
| 596: should use false when cancel_at_period_end is null (L93) | DELETED WITH REASON | backend/src/subscriptions/subscription.service.spec.ts:589 — should default cancel_at_period_end to false when null — The nonexistent getStatus call is replaced by checkSubscriptionStatus asserting false for a null flag. |
| 615: should handle non-Error thrown in expiration check (L175) | DELETED WITHOUT REASON | backend/src/subscriptions/subscription.service.spec.ts:507 — should handle non-Error thrown in expiration check (L175) — Restored because the surviving total-run non-Error test faults count, not the original findMany stage; now asserts the exact rethrow, log and query. |
| 629: should send reminder when days past due >= 3 (L226) | DELETED WITH REASON | backend/src/subscriptions/subscription.service.spec.ts:337 — sends a notification to each admin in the tenant [PENDING MIGRATION — NOT DEPLOYED: dunning_dispatches] — The private facade processDunning call is replaced by the real expiration path with four-day overdue subscriptions and asserted reminders. |
| 649: should handle non-Error thrown (L276) | DELETED WITH REASON | backend/src/subscriptions/subscription.service.spec.ts:699 — logs "Failed to send dunning <level>" with String(error) and does not abort — The missing private facade method is replaced by real dispatch fault injection and a stringified-log assertion. |
| 699: should handle non-Error thrown during dunning notification | RENAMED | backend/src/subscriptions/subscription.service.spec.ts:621 — logs "Dunning failed for tenant" and still finishes the run — The same per-tenant settings-read fault now asserts logging, containment and no dispatch. |
| 730: should process all subscription states | RENAMED | backend/src/subscriptions/subscription.service.spec.ts:653 — expires lapsed trials and period-ended cancellations, then pages PAST_DUE tenants — The full lifecycle call now asserts exact trial/cancellation expiry payloads and the past-due scan. |
| 751: should handle non-Error thrown during dunning notification | DELETED WITH REASON | backend/src/subscriptions/subscription.service.spec.ts:699 — logs "Failed to send dunning <level>" with String(error) and does not abort — The isolated String expression is subsumed by an actual dispatch failure whose log asserts the non-Error text. |
| 762: should stringify non-Error in dunning failure log | RENAMED | backend/src/subscriptions/subscription.service.spec.ts:699 — logs "Failed to send dunning <level>" with String(error) and does not abort — The invalid facade spy is replaced by actual dispatch failure injection and an asserted stringified log. |

## Tests

nice -n 10 pnpm --filter backend exec jest --runTestsByPath src/subscriptions/subscription.service.spec.ts --maxWorkers=2 --colors=false --json --outputFile=/Users/milton/.hermes/cache/scratch/g11-c02-subscriptions-jest.json
Tests:       34 passed, 34 total


## folded_sample

{
  "held": 0,
  "of": 20,
  "rule": "First twenty FOLDED removed rows in assigned file order then original line; frozen before mutation execution",
  "rows": []
}

## follow_ups

[]

## unrun

[
  "Whole backend, Docker, hosted services and generation prohibited",
  "Whole-module coverage batteries prohibited by single-spec scope; no production source changed"
]

## files_left

[
  "backend/src/owner/owner.service.spec.ts",
  "backend/src/timetable/timetable.controller.spec.ts",
  "backend/src/analytics/insights.service.spec.ts",
  "backend/src/feature-flags/feature-flags.service.spec.ts",
  "backend/src/university/university.service.spec.ts"
]

## LESSONS

Removed titles are not removed behaviors: trace the original call, input and fault stage to a surviving assertion. The restored subscription page-read fault is distinct from the surviving count fault. Per-file ESLint catches formatting mistakes: an unnecessary import reformat was rejected and reverted; the passing test was not repeated for this import-only whitespace change. Evidence tooling parses minified Jest JSON directly and stores pretty JSON; line-oriented file readers truncate long lines and must not serve as JSON parsers.
