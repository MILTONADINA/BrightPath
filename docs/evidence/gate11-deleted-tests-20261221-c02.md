# Gate [11] continuation c02

Status: PARTIAL; 5/6 assigned files reviewed.

Base: 6743a871c1499c1cf7385fac111bff9083cc9f2e; launch: 0ff3060c91.
FOLDED 11; RENAMED 5; DELETED WITH REASON 30; DELETED WITHOUT REASON 7; RESTORED 7.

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

## backend/src/owner/owner.service.spec.ts

{"base":91,"launch":82,"after":83,"unmatched":12,"retained":79,"retained_body_changed":6,"retained_body_unchanged":73}

| Original line/title | Disposition | Surviving test / reason |
| --- | --- | --- |
| 114: should be defined | DELETED WITH REASON | backend/src/owner/owner.service.spec.ts:114 — forwards a school provisioning lookup to the schools service — The definition-only check is subsumed by successful facade construction and exact provisioning arguments/result assertions. |
| 1629: findSchoolsDirectory — branch edge cases | DELETED WITHOUT REASON | backend/src/owner/owner.service.spec.ts:1679 — %s — branch edge cases without tenant (characterization, not authorization) — Restored the findSchoolsDirectory row with no arguments; the surviving tenant-present matrix did not cover its undefined-tenant query or exact result. |
| 1635: getOwnerContext — branch edge cases | RENAMED | backend/src/owner/owner.service.spec.ts:1776 — getOwnerContext with no actor is refused with 401 before any read — The same no-argument call now asserts an UnauthorizedException and no Prisma reads. |
| 1641: getDashboardSchools — branch edge cases | DELETED WITHOUT REASON | backend/src/owner/owner.service.spec.ts:1679 — %s — branch edge cases without tenant (characterization, not authorization) — Restored the getDashboardSchools row with no arguments, exact result and undefined tenant predicates rather than crediting the tenant-present matrix. |
| 1647: getDashboardMetrics — branch edge cases | DELETED WITHOUT REASON | backend/src/owner/owner.service.spec.ts:1679 — %s — branch edge cases without tenant (characterization, not authorization) — Restored the getDashboardMetrics no-argument row with exact result and undefined tenant query predicates; the tenant-present row was not equivalent. |
| 1653: getSchoolsWithPrincipals — branch edge cases | DELETED WITHOUT REASON | backend/src/owner/owner.service.spec.ts:1679 — %s — branch edge cases without tenant (characterization, not authorization) — Restored the getSchoolsWithPrincipals no-argument row with exact projection and undefined tenant query predicates, which the tenant-present matrix omitted. |
| 1740: getAggregatedReport with amount_paid=0 (L519,L523,L565,L567 // arms) | RENAMED | backend/src/owner/owner.service.spec.ts:1875 — getAggregatedReport with nothing paid or invoiced reports 0.00 revenue and a 0 collection rate — The zero-money aggregate test now configures the actual aggregate API and asserts exact zero revenue/rate with student and staff totals. |
| 1764: getRevenueOverview with null created_at (L565,L567) | DELETED WITH REASON | backend/src/owner/owner.service.spec.ts:1389 — should handle empty trend buckets — The optional getRevenueOverview method does not exist; its intended missing-date/empty-trend behavior is asserted as zero-valued canonical report buckets. |
| 1777: should handle invoices with created_at and null amount_paid (L565,L567) | DELETED WITH REASON | backend/src/owner/owner.service.spec.ts:1811 — getDashboardMetrics handles null organization_id and null _sum amounts — The nonexistent getAnalyticsOverview call is replaced by canonical dashboard null aggregate handling, now asserting the exact zero-rate result and no raw invoice scan. |
| 1798: should handle null created_at and new month entries | DELETED WITH REASON | backend/src/owner/owner.service.spec.ts:1181 — should return enrollment count and collection rates — Commit 7e4ddf903c removed raw invoice iteration from dashboard metrics; the surviving test asserts database-derived rates, enrollment counts and that no raw invoices are read. |
| 1836: should handle null amount_paid in revenue calculation | DELETED WITH REASON | backend/src/owner/owner.service.spec.ts:1811 — getDashboardMetrics handles null organization_id and null _sum amounts — Commit 7e4ddf903c replaced raw invoice amount fallback with grouped sums; the surviving strengthened test asserts exact zero rates for null sums and no raw invoice scan. |
| 1853: should skip invoices without created_at | DELETED WITH REASON | backend/src/owner/owner.service.spec.ts:1181 — should return enrollment count and collection rates — Dashboard metrics does not bucket invoice dates after 7e4ddf903c; its replacement asserts exact grouped collection rates and that undated raw invoices are never read. |

## backend/src/timetable/timetable.controller.spec.ts

{"base":40,"launch":32,"after":32,"unmatched":10,"retained":30,"retained_body_changed":0,"retained_body_unchanged":30}

| Original line/title | Disposition | Surviving test / reason |
| --- | --- | --- |
| 34: should be defined | DELETED WITH REASON | backend/src/timetable/timetable.controller.spec.ts:49 — should create timetable with tenant_id — The construction-only assertion is subsumed by a successful create invocation with exact tenant/actor arguments and returned id. |
| 376: create — falsy tenant/sub | FOLDED | backend/src/timetable/timetable.controller.spec.ts:478; row :404; shape :472 — %s is refused and never reaches the service — identityRoutes create row with CLAIMLESS falsy tenant/sub preserves the create call and asserts ForbiddenException before service invocation; irrelevant identity aliases do not affect the pre-service refusal. |
| 387: findAll — falsy tenant/sub | FOLDED | backend/src/timetable/timetable.controller.spec.ts:478; row :411; shape :472 — %s is refused and never reaches the service — identityRoutes findAll row with CLAIMLESS falsy tenant/sub makes the same handler call and asserts typed refusal with no service call. |
| 398: findActive — falsy tenant/sub | FOLDED | backend/src/timetable/timetable.controller.spec.ts:478; row :418; shape :472 — %s is refused and never reaches the service — identityRoutes findActive row with CLAIMLESS falsy tenant/sub invokes lifecycle.findActive and asserts typed refusal with no service call. |
| 406: getStats — falsy tenant/sub | FOLDED | backend/src/timetable/timetable.controller.spec.ts:478; row :425; shape :472 — %s is refused and never reaches the service — identityRoutes getStats row with CLAIMLESS falsy tenant/sub invokes lifecycle.getStats and asserts typed refusal with no service call. |
| 414: findOne — falsy tenant/sub | FOLDED | backend/src/timetable/timetable.controller.spec.ts:478; row :432; shape :472 — %s is refused and never reaches the service — identityRoutes findOne row with CLAIMLESS falsy tenant/sub preserves the UUID and handler call and asserts typed refusal before delegation. |
| 424: update — falsy tenant/sub | FOLDED | backend/src/timetable/timetable.controller.spec.ts:478; row :439; shape :472 — %s is refused and never reaches the service — identityRoutes update row with CLAIMLESS falsy tenant/sub invokes update with the same UUID and empty DTO semantics and asserts typed refusal before delegation. |
| 436: remove — falsy tenant/sub | FOLDED | backend/src/timetable/timetable.controller.spec.ts:478; row :446; shape :472 — %s is refused and never reaches the service — identityRoutes remove row with CLAIMLESS falsy tenant/sub preserves the UUID and handler call and asserts typed refusal before delegation. |
| 446: setActive — falsy tenant/sub | FOLDED | backend/src/timetable/timetable.controller.spec.ts:478; row :453; shape :472 — %s is refused and never reaches the service — identityRoutes setActive row with CLAIMLESS falsy tenant/sub preserves lifecycle.setActive and the UUID and asserts typed refusal before delegation. |
| 456: clearTimetable — falsy tenant/sub | FOLDED | backend/src/timetable/timetable.controller.spec.ts:478; row :460; shape :472 — %s is refused and never reaches the service — identityRoutes clearTimetable row with CLAIMLESS falsy tenant/sub preserves the UUID and handler call and asserts typed refusal before delegation. |

## backend/src/analytics/insights.service.spec.ts

{"base":47,"launch":39,"after":40,"unmatched":8,"retained":39,"retained_body_changed":1,"retained_body_unchanged":38}

| Original line/title | Disposition | Surviving test / reason |
| --- | --- | --- |
| 144: should be defined | DELETED WITH REASON | backend/src/analytics/insights.service.spec.ts:159 — should return cached insights if not expired — The construction-only assertion is subsumed by a real getInsights call asserting the cached payload. |
| 763: getDashboardInsights with max_marks=0 (L115,L118,L135 // arms) | DELETED WITH REASON | backend/src/analytics/insights.service.spec.ts:788 — should coalesce null aggregate results to zero — The nonexistent getDashboardInsights call cannot exercise grade math; the real gatherTenantData test asserts zero score and money fallbacks using the current aggregate API. |
| 786: parseInsights with empty array (L166 // arm) | DELETED WITH REASON | backend/src/analytics/insights.service.spec.ts:716 — callGemini falls back to [] when AI returns JSON without insights key — The optional parseInsights facade method does not exist; the real Gemini parser asserts the same intended missing-insights empty result. |
| 792: getFallbackInsights with non-Error (L220 arm1) | DELETED WITH REASON | backend/src/analytics/insights.service.spec.ts:817 — should handle non-Error thrown from gatherTenantData (L220 arm=1) — The original optional fallback call injected no non-Error; the surviving real fallback call injects a string fault and asserts the unavailable insight. |
| 801: getAIInsights with null parsed.insights (L166) | DELETED WITH REASON | backend/src/analytics/insights.service.spec.ts:853 — should return empty array when parsed.insights is falsy — The nonexistent optional getAIInsights method is replaced by a real callGemini invocation parsing null insights and asserting an empty array. |
| 806: getFallbackInsights non-Error throw (L220) | DELETED WITH REASON | backend/src/analytics/insights.service.spec.ts:817 — should handle non-Error thrown from gatherTenantData (L220 arm=1) — The surviving fallback test invokes getFallbackInsights with an injected non-Error and asserts its unavailable result, unlike the original unfaulted optional call. |
| 862: should return empty array when insights key is missing | DELETED WITHOUT REASON | backend/src/analytics/insights.service.spec.ts:830 — should return empty array when insights key is missing — Restored because direct callGemini parsing did not prove the public getInsights path returns and caches the empty array; the SDK is mocked and the exact result and one provider invocation are asserted. |
| 893: should fall back to empty array when parsed.insights is undefined | DELETED WITH REASON | backend/src/analytics/insights.service.spec.ts:716 — callGemini falls back to [] when AI returns JSON without insights key — The nonexistent generateFromAI method/getModel stub is replaced by the real Gemini parser with missing insights and an exact empty-array assertion. |

## backend/src/feature-flags/feature-flags.service.spec.ts

{"base":44,"launch":36,"after":37,"unmatched":9,"retained":35,"retained_body_changed":3,"retained_body_unchanged":32}

| Original line/title | Disposition | Surviving test / reason |
| --- | --- | --- |
| 31: should be defined | DELETED WITH REASON | backend/src/feature-flags/feature-flags.service.spec.ts:36 — should return global default when no tenant override exists — Construction-only checking is subsumed by a successful isEnabled invocation with an exact boolean result. |
| 463: createFlag — branch edge cases | DELETED WITHOUT REASON | backend/src/feature-flags/feature-flags.service.spec.ts:466 — createFlag — branch edge cases — Restored the original no-argument createFlag invocation because valid DTO tests did not cover its TypeError before any database read or write. |
| 469: VALUES — branch edge cases | DELETED WITH REASON | backend/src/feature-flags/feature-flags.service.spec.ts:143 — should create a new flag — VALUES is an SQL keyword, not a service method; the real createFlag test now asserts the exact bound insert values as well as its result. |
| 477: evaluate with default_enabled=null falls to is_enabled (L116 ?? arm) | DELETED WITH REASON | backend/src/feature-flags/feature-flags.service.spec.ts:478 — should use is_enabled when default_enabled is null (L116 arm=1) — The nonexistent optional evaluate method is replaced by canonical getAllFlags with null default_enabled and an exact enabled projection assertion. |
| 491: update with dto.default_enabled=null and existing.default_enabled=null (L165 ?? arm chain) | DELETED WITH REASON | backend/src/feature-flags/feature-flags.service.spec.ts:536 — should fall back through entire chain when dto and existing default_enabled are null (L165 arm=1,2) — The nonexistent optional update method is replaced by canonical setFlag, whose absent DTO default and null existing default assert both written enabled values fall back to is_enabled. |
| 507: invalidateCache with cache entries (L279,L287 if arm1) | DELETED WITH REASON | backend/src/feature-flags/feature-flags.service.spec.ts:645 — invalidateCacheForTenant delegates to core (clears matching tenant entries) — The nonexistent optional invalidateCache method is replaced by the real tenant/key invalidator with assertions on matching and nonmatching cache entries. |
| 516: getAllFlags with null default_enabled (L116) | DELETED WITH REASON | backend/src/feature-flags/feature-flags.service.spec.ts:478 — should use is_enabled when default_enabled is null (L116 arm=1) — The surviving tenant-scoped getAllFlags test configures the real raw-query interface and asserts null-default fallback and the exact bound tenant. |
| 532: setFlag with null defaults chain (L165) | DELETED WITH REASON | backend/src/feature-flags/feature-flags.service.spec.ts:536 — should fall back through entire chain when dto and existing default_enabled are null (L165 arm=1,2) — The original three-argument setFlag call put a string in the DTO position; the valid two-argument replacement asserts the full null-default write fallback and returned flag. |
| 664: should evict oldest entry when cache reaches MAX_CACHE_SIZE | DELETED WITH REASON | backend/src/feature-flags/feature-flags.service.spec.ts:616 — should evict first entry when cache reaches max size — The surviving max-size setCache test uses the actual capacity and asserts both bounded size and removal of the oldest key, without swallowing exceptions. |

## Tests

nice -n 10 pnpm --filter backend exec jest --runTestsByPath src/subscriptions/subscription.service.spec.ts --maxWorkers=2 --colors=false --json --outputFile=/Users/milton/.hermes/cache/scratch/g11-c02-subscriptions-jest.json
Tests:       34 passed, 34 total

nice -n 10 pnpm --filter backend exec jest --runTestsByPath src/owner/owner.service.spec.ts --maxWorkers=2 --colors=false --json --outputFile=/Users/milton/.hermes/cache/scratch/g11-c02-owner-jest.json
Tests:       89 passed, 89 total

nice -n 10 pnpm --filter backend exec jest --runTestsByPath src/timetable/timetable.controller.spec.ts --maxWorkers=2 --colors=false --json --outputFile=/Users/milton/.hermes/cache/scratch/g11-c02-timetable-jest.json
Tests:       66 passed, 66 total

nice -n 10 pnpm --filter backend exec jest --runTestsByPath src/analytics/insights.service.spec.ts --maxWorkers=2 --colors=false --json --outputFile=/Users/milton/.hermes/cache/scratch/g11-c02-insights-jest.json
Tests:       40 passed, 40 total

nice -n 10 pnpm --filter backend exec jest --runTestsByPath src/feature-flags/feature-flags.service.spec.ts --maxWorkers=2 --colors=false --json --outputFile=/Users/milton/.hermes/cache/scratch/g11-c02-feature-flags-jest.json
Tests:       37 passed, 37 total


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
  "backend/src/university/university.service.spec.ts"
]

## LESSONS

Removed titles are not removed behaviors: trace the original call, input and fault stage to a surviving assertion. The restored subscription page-read fault is distinct from the surviving count fault. Per-file ESLint catches formatting mistakes: an unnecessary import reformat was rejected and reverted; the passing test was not repeated for this import-only whitespace change. Evidence tooling parses minified Jest JSON directly and stores pretty JSON; line-oriented file readers truncate long lines and must not serve as JSON parsers.
