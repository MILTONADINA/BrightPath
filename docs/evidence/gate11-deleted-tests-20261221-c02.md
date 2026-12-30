# Gate [11] continuation c02

Status: DONE; 6/6 assigned files reviewed.

Base: 6743a871c1499c1cf7385fac111bff9083cc9f2e; launch: 0ff3060c91.
FOLDED 11; RENAMED 6; DELETED WITH REASON 33; DELETED WITHOUT REASON 14; RESTORED 14.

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
| 1629: findSchoolsDirectory — branch edge cases | DELETED WITHOUT REASON | backend/src/owner/owner.service.spec.ts:1679; row :1680 — %s — branch edge cases without tenant (characterization, not authorization) — Restored the findSchoolsDirectory row with no arguments; the surviving tenant-present matrix did not cover its undefined-tenant query or exact result. |
| 1635: getOwnerContext — branch edge cases | RENAMED | backend/src/owner/owner.service.spec.ts:1776 — getOwnerContext with no actor is refused with 401 before any read — The same no-argument call now asserts an UnauthorizedException and no Prisma reads. |
| 1641: getDashboardSchools — branch edge cases | DELETED WITHOUT REASON | backend/src/owner/owner.service.spec.ts:1679; row :1685 — %s — branch edge cases without tenant (characterization, not authorization) — Restored the getDashboardSchools row with no arguments, exact result and undefined tenant predicates rather than crediting the tenant-present matrix. |
| 1647: getDashboardMetrics — branch edge cases | DELETED WITHOUT REASON | backend/src/owner/owner.service.spec.ts:1679; row :1699 — %s — branch edge cases without tenant (characterization, not authorization) — Restored the getDashboardMetrics no-argument row with exact result and undefined tenant query predicates; the tenant-present row was not equivalent. |
| 1653: getSchoolsWithPrincipals — branch edge cases | DELETED WITHOUT REASON | backend/src/owner/owner.service.spec.ts:1679; row :1707 — %s — branch edge cases without tenant (characterization, not authorization) — Restored the getSchoolsWithPrincipals no-argument row with exact projection and undefined tenant query predicates, which the tenant-present matrix omitted. |
| 1740: getAggregatedReport with amount_paid=0 (L519,L523,L565,L567 \|\| arms) | RENAMED | backend/src/owner/owner.service.spec.ts:1875 — getAggregatedReport with nothing paid or invoiced reports 0.00 revenue and a 0 collection rate — The zero-money aggregate test now configures the actual aggregate API and asserts exact zero revenue/rate with student and staff totals. |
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
| 763: getDashboardInsights with max_marks=0 (L115,L118,L135 \|\| arms) | DELETED WITH REASON | backend/src/analytics/insights.service.spec.ts:788 — should coalesce null aggregate results to zero — The nonexistent getDashboardInsights call cannot exercise grade math; the real gatherTenantData test asserts zero score and money fallbacks using the current aggregate API. |
| 786: parseInsights with empty array (L166 \|\| arm) | DELETED WITH REASON | backend/src/analytics/insights.service.spec.ts:716 — callGemini falls back to [] when AI returns JSON without insights key — The optional parseInsights facade method does not exist; the real Gemini parser asserts the same intended missing-insights empty result. |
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

## backend/src/university/university.service.spec.ts

{"base":90,"launch":82,"after":86,"unmatched":11,"retained":79,"retained_body_changed":0,"retained_body_unchanged":79}

| Original line/title | Disposition | Surviving test / reason |
| --- | --- | --- |
| 123: should be defined | DELETED WITH REASON | backend/src/university/university.service.spec.ts:151 — should return mapped faculties with dean info — The construction-only test is subsumed by a successful getFaculties invocation asserting faculty fields and the dean projection. |
| 1895: createFaculty — branch edge cases | DELETED WITHOUT REASON | backend/src/university/university.service.spec.ts:123; row :124 — %s — branch edge cases without arguments — Restored the no-argument createFaculty row with a TypeError and explicit no-read/no-write assertions; valid-context creation tests were not equivalent. |
| 1901: getPotentialDeans — branch edge cases | DELETED WITHOUT REASON | backend/src/university/university.service.spec.ts:123; row :125 — %s — branch edge cases without arguments — Restored the no-argument getPotentialDeans row with a TypeError before organization or staff reads; the valid-context staff projection omitted this invocation. |
| 1907: deleteDepartment — branch edge cases | DELETED WITHOUT REASON | backend/src/university/university.service.spec.ts:123; row :129 — %s — branch edge cases without arguments — Restored the no-argument deleteDepartment row with a TypeError before resource reads or a transaction; valid-context deletion did not cover it. |
| 1915: updateFacultyMember with null first_name/last_name (L283,L284 ?? arms) | DELETED WITH REASON | backend/src/university/university.service.spec.ts:1631 — should default to empty string when dean names are null — The optional updateFacultyMember method does not exist; the intended null staff-name fallback is asserted through the canonical faculty projection using mapUniversityFaculty. |
| 1925: getDepartmentById with null chair (L736 arm1) | DELETED WITHOUT REASON | backend/src/university/university.service.spec.ts:1494 — getDepartmentById with null chair (L736 arm1) — Restored the single-department null-chair projection and exact scoped query using the current authorization context; list projection tests did not exercise this mapper. |
| 1931: updateDepartment with description and is_active (L874,L875,L878 arms) | DELETED WITHOUT REASON | backend/src/university/university.service.spec.ts:2018 — should set description to null when empty string (L875 arm=1) and spread is_active (L878) — Restored literal-empty description plus false is_active because the surviving whitespace-only description test could miss an erroneous truthiness guard; this one restored case also covers old line 2022. |
| 1947: should fallback to empty string when staff user names are null (L283, L284) | DELETED WITHOUT REASON | backend/src/university/university.service.spec.ts:357 — should fallback to empty string when staff user names are null (L283, L284) — Restored updateFaculty with null staff names, correct current context and faculty_name DTO, asserting empty dean names and the exact scoped write; read-only null-name tests were not the same path. |
| 1987: should return empty strings for null chair first/last names (L736) | DELETED WITH REASON | backend/src/university/university.service.spec.ts:1797 — should default to empty string when chair names are null — The surviving getDepartmentById test supplies null first/last chair names and asserts the exact two empty strings under the current scoped context. |
| 2022: should set description to null when empty string (L875 arm=1) and spread is_active (L878) | DELETED WITHOUT REASON | backend/src/university/university.service.spec.ts:2018 — should set description to null when empty string (L875 arm=1) and spread is_active (L878) — Restored literal-empty description and false is_active with exact write data and returned projection; shared with the duplicate removed declaration at old line 1931. |
| 2054: should keep description when truthy after trim (L875 arm=0) | RENAMED | backend/src/university/university.service.spec.ts:2032 — writes the trimmed description when it is non-blank — The surviving updateDepartment case asserts the exact trimmed nonblank description write and omission of is_active instead of checking only result existence. |

14 removed declarations restored by 13 distinct runtime cases; two university declarations share one literal-empty/false case.

## Tests

nice -n 10 pnpm --filter backend exec jest --runTestsByPath src/subscriptions/subscription.service.spec.ts --maxWorkers=2 --colors=false --json --outputFile=/Users/milton/.hermes/cache/scratch/g11-c02-subscriptions-jest.json
Tests:       34 passed, 34 total
Test results written to: ../../../../../.hermes/cache/scratch/g11-c02-subscriptions-jest.json

nice -n 10 pnpm --filter backend exec jest --runTestsByPath src/owner/owner.service.spec.ts --maxWorkers=2 --colors=false --json --outputFile=/Users/milton/.hermes/cache/scratch/g11-c02-owner-jest.json
Tests:       89 passed, 89 total
Test results written to: ../../../../../.hermes/cache/scratch/g11-c02-owner-jest.json

nice -n 10 pnpm --filter backend exec jest --runTestsByPath src/timetable/timetable.controller.spec.ts --maxWorkers=2 --colors=false --json --outputFile=/Users/milton/.hermes/cache/scratch/g11-c02-timetable-jest.json
Tests:       66 passed, 66 total
Test results written to: ../../../../../.hermes/cache/scratch/g11-c02-timetable-jest.json

nice -n 10 pnpm --filter backend exec jest --runTestsByPath src/analytics/insights.service.spec.ts --maxWorkers=2 --colors=false --json --outputFile=/Users/milton/.hermes/cache/scratch/g11-c02-insights-jest.json
Tests:       40 passed, 40 total
Test results written to: ../../../../../.hermes/cache/scratch/g11-c02-insights-jest.json

nice -n 10 pnpm --filter backend exec jest --runTestsByPath src/feature-flags/feature-flags.service.spec.ts --maxWorkers=2 --colors=false --json --outputFile=/Users/milton/.hermes/cache/scratch/g11-c02-feature-flags-jest.json
Tests:       37 passed, 37 total
Test results written to: ../../../../../.hermes/cache/scratch/g11-c02-feature-flags-jest.json

nice -n 10 pnpm --filter backend exec jest --runTestsByPath src/university/university.service.spec.ts --maxWorkers=2 --colors=false --json --outputFile=/Users/milton/.hermes/cache/scratch/g11-c02-university-jest.json
Tests:       88 passed, 88 total
Test results written to: ../../../../../.hermes/cache/scratch/g11-c02-university-jest.json


## folded_sample

{
  "held": 20,
  "of": 20,
  "rule": "All eleven c02 FOLDED declarations in assigned file order then base line, topped up to twenty by the first nine FOLDED declarations in the predecessor-reviewed exams file, in base-line order. Frozen before mutation execution. No new fold classifications are claimed for the inherited nine.",
  "rows": [
    {
      "population": "c02",
      "file": "backend/src/subscriptions/subscription.service.spec.ts",
      "old_line": 559,
      "old_title": "handleExpiration catches non-Error stack (L175 arm1)",
      "name": "SubscriptionService handleExpiration — full lifecycle expires lapsed trials and period-ended cancellations, then pages PAST_DUE tenants",
      "method": "handleExpiration",
      "source": "backend/src/subscriptions/subscription.service.ts",
      "replacement": "return { wrong: true };",
      "command": "nice -n 10 /opt/homebrew/Cellar/node/26.14.0_2/bin/node \"/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/jest@30.5.2_@types+node@25.9.9_babel-plugin-macros@3.1.0_ts-node@10.9.2_@swc+core@1.16.18_@sw_z2jyg7gvmvdued7gk2bj53juza/node_modules/jest/bin/jest.js\" \"--runTestsByPath\" \"src/subscriptions/subscription.service.spec.ts\" \"--maxWorkers=2\" \"--colors=false\" \"--json\" \"--outputFile\" \"/Users/milton/.hermes/cache/scratch/g11-c02-mutation-gnmArP/run-1.json\" \"--testNamePattern\" \"^(?:SubscriptionService handleExpiration — full lifecycle expires lapsed trials and period-ended cancellations, then pages PAST_DUE tenants|SubscriptionService handleExpiration — dunning reminder at 3 days sends a notification to each admin in the tenant \\\\[PENDING MIGRATION — NOT DEPLOYED: dunning_dispatches\\\\])$\"",
      "exit": 1,
      "tests_line": "Tests:       2 failed, 32 skipped, 34 total",
      "failing_line": "at Object.<anonymous> (/Users/milton/.hermes/cache/scratch/g11-c02-mutation-gnmArP/backend/src/subscriptions/subscription.service.spec.ts:663:21)",
      "failure": "Error: expect(received).toEqual(expected) // deep equality\n\nExpected: {\"data\": {\"status\": \"expired\", \"updated_at\": Any<Date>}, \"where\": {\"status\": {\"in\": [\"trial\", \"trialing\"]}, \"trial_ends_at\": {\"lt\": Any<Date>}}}\nReceived: undefined\n    at Object.<anonymous> (/Users/milton/.hermes/cache/scratch/g11-c02-mutation-gnmArP/backend/src/subscriptions/subscription.service.spec.ts:663:21)\n    at processTicksAndRejections (node:internal/process/task_queues:104:5)"
    },
    {
      "population": "c02",
      "file": "backend/src/subscriptions/subscription.service.spec.ts",
      "old_line": 565,
      "old_title": "dunning at REMINDER_DAYS level (L226 else-if arm1)",
      "name": "SubscriptionService handleExpiration — dunning reminder at 3 days sends a notification to each admin in the tenant [PENDING MIGRATION — NOT DEPLOYED: dunning_dispatches]",
      "method": "handleExpiration",
      "source": "backend/src/subscriptions/subscription.service.ts",
      "replacement": "return { wrong: true };",
      "command": "nice -n 10 /opt/homebrew/Cellar/node/26.14.0_2/bin/node \"/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/jest@30.5.2_@types+node@25.9.9_babel-plugin-macros@3.1.0_ts-node@10.9.2_@swc+core@1.16.18_@sw_z2jyg7gvmvdued7gk2bj53juza/node_modules/jest/bin/jest.js\" \"--runTestsByPath\" \"src/subscriptions/subscription.service.spec.ts\" \"--maxWorkers=2\" \"--colors=false\" \"--json\" \"--outputFile\" \"/Users/milton/.hermes/cache/scratch/g11-c02-mutation-gnmArP/run-1.json\" \"--testNamePattern\" \"^(?:SubscriptionService handleExpiration — full lifecycle expires lapsed trials and period-ended cancellations, then pages PAST_DUE tenants|SubscriptionService handleExpiration — dunning reminder at 3 days sends a notification to each admin in the tenant \\\\[PENDING MIGRATION — NOT DEPLOYED: dunning_dispatches\\\\])$\"",
      "exit": 1,
      "tests_line": "Tests:       2 failed, 32 skipped, 34 total",
      "failing_line": "at Object.<anonymous> (/Users/milton/.hermes/cache/scratch/g11-c02-mutation-gnmArP/backend/src/subscriptions/subscription.service.spec.ts:363:51)",
      "failure": "Error: expect(jest.fn()).toHaveBeenCalled()\n\nExpected number of calls: >= 1\nReceived number of calls:    0\n    at Object.<anonymous> (/Users/milton/.hermes/cache/scratch/g11-c02-mutation-gnmArP/backend/src/subscriptions/subscription.service.spec.ts:363:51)\n    at processTicksAndRejections (node:internal/process/task_queues:104:5)"
    },
    {
      "population": "c02",
      "file": "backend/src/timetable/timetable.controller.spec.ts",
      "old_line": 376,
      "old_title": "create — falsy tenant/sub",
      "name": "TimetableController request with falsy tenant/sub create is refused and never reaches the service",
      "method": "create",
      "source": "backend/src/timetable/timetable.controller.ts",
      "replacement": "return { wrong: true };",
      "command": "nice -n 10 /opt/homebrew/Cellar/node/26.14.0_2/bin/node \"/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/jest@30.5.2_@types+node@25.9.9_babel-plugin-macros@3.1.0_ts-node@10.9.2_@swc+core@1.16.18_@sw_z2jyg7gvmvdued7gk2bj53juza/node_modules/jest/bin/jest.js\" \"--runTestsByPath\" \"src/timetable/timetable.controller.spec.ts\" \"--maxWorkers=2\" \"--colors=false\" \"--json\" \"--outputFile\" \"/Users/milton/.hermes/cache/scratch/g11-c02-mutation-gnmArP/run-2.json\" \"--testNamePattern\" \"^(?:TimetableController request with falsy tenant/sub create is refused and never reaches the service)$\"",
      "exit": 1,
      "tests_line": "Tests:       1 failed, 65 skipped, 66 total",
      "failing_line": "at /Users/milton/.hermes/cache/scratch/g11-c02-mutation-gnmArP/backend/src/timetable/timetable.controller.spec.ts:482:15",
      "failure": "Error: expect(received).rejects.toThrow()\n\nReceived promise resolved instead of rejected\nResolved to value: {\"wrong\": true}\n    at expect (/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/expect@30.5.2/node_modules/expect/build/index.js:2116:15)\n    at /Users/milton/.hermes/cache/scratch/g11-c02-mutation-gnmArP/backend/src/timetable/timetable.controller.spec.ts:482:15\n    at Object.<anonymous> (/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/jest-each@30.5.2/node_modules/jest-each/build/index.js:80:140)\n    at Promise.finally.completed (/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/jest-circus@30.5.2_babel-plugin-macros@3.1.0/node_modules/jest-circus/build/jestAdapterInit.js:1834:28)\n    at new Promise (<anonymous>)\n    at callAsyncCircusFn (/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/jest-circus@30.5.2_babel-plugin-macros@3.1.0/node_modules/jest-circus/build/jestAdapterInit.js:1774:10)\n    at _callCircusTest (/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/jest-circus@30.5.2_babel-plugin-macros@3.1.0/node_modules/jest-circus/build/jestAdapterInit.js:1167:40)\n    at processTicksAndRejections (node:internal/process/task_queues:104:5)\n    at _runTestInContext (/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/jest-circus@30.5.2_babel-plugin-macros@3.1.0/node_modules/jest-circus/build/jestAdapterInit.js:1103:3)\n    at runTestWithContext (/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/jest-circus@30.5.2_babel-plugin-macros@3.1.0/node_modules/jest-circus/build/jestAdapterInit.js:996:5)\n    at _runTestsForDescribeBlockOnce (/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/jest-circus@30.5.2_babel-plugin-macros@3.1.0/node_modules/jest-circus/build/jestAdapterInit.js:1008:11)\n    at _runTestsForDescribeBlock (/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/jest-circus@30.5.2_babel-plugin-macros@3.1.0/node_modules/jest-circus/build/jestAdapterInit.js:824:5)\n    at _runTestsForDescribeBlockOnce (/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/jest-circus@30.5.2_babel-plugin-macros@3.1.0/node_modules/jest-circus/build/jestAdapterInit.js:1003:11)\n    at _runTestsForDescribeBlock (/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/jest-circus@30.5.2_babel-plugin-macros@3.1.0/node_modules/jest-circus/build/jestAdapterInit.js:824:5)\n    at _runTestsForDescribeBlockOnce (/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/jest-circus@30.5.2_babel-plugin-macros@3.1.0/node_modules/jest-circus/build/jestAdapterInit.js:1003:11)\n    at _runTestsForDescribeBlock (/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/jest-circus@30.5.2_babel-plugin-macros@3.1.0/node_modules/jest-circus/build/jestAdapterInit.js:824:5)\n    at run (/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/jest-circus@30.5.2_babel-plugin-macros@3.1.0/node_modules/jest-circus/build/jestAdapterInit.js:789:3)\n    at runAndTransformResultsToJestFormat (/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/jest-circus@30.5.2_babel-plugin-macros@3.1.0/node_modules/jest-circus/build/jestAdapterInit.js:2300:21)\n    at jestAdapter (/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/jest-circus@30.5.2_babel-plugin-macros@3.1.0/node_modules/jest-circus/build/runner.js:111:19)\n    at runTestInternal (/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/jest-runner@30.5.2/node_modules/jest-runner/build/testWorker.js:247:16)\n    at runTest (/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/jest-runner@30.5.2/node_modules/jest-runner/build/testWorker.js:315:7)\n    at Object.worker (/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/jest-runner@30.5.2/node_modules/jest-runner/build/testWorker.js:479:12)"
    },
    {
      "population": "c02",
      "file": "backend/src/timetable/timetable.controller.spec.ts",
      "old_line": 387,
      "old_title": "findAll — falsy tenant/sub",
      "name": "TimetableController request with falsy tenant/sub findAll is refused and never reaches the service",
      "method": "findAll",
      "source": "backend/src/timetable/timetable.controller.ts",
      "replacement": "return { wrong: true };",
      "command": "nice -n 10 /opt/homebrew/Cellar/node/26.14.0_2/bin/node \"/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/jest@30.5.2_@types+node@25.9.9_babel-plugin-macros@3.1.0_ts-node@10.9.2_@swc+core@1.16.18_@sw_z2jyg7gvmvdued7gk2bj53juza/node_modules/jest/bin/jest.js\" \"--runTestsByPath\" \"src/timetable/timetable.controller.spec.ts\" \"--maxWorkers=2\" \"--colors=false\" \"--json\" \"--outputFile\" \"/Users/milton/.hermes/cache/scratch/g11-c02-mutation-gnmArP/run-3.json\" \"--testNamePattern\" \"^(?:TimetableController request with falsy tenant/sub findAll is refused and never reaches the service)$\"",
      "exit": 1,
      "tests_line": "Tests:       1 failed, 65 skipped, 66 total",
      "failing_line": "at /Users/milton/.hermes/cache/scratch/g11-c02-mutation-gnmArP/backend/src/timetable/timetable.controller.spec.ts:482:15",
      "failure": "Error: expect(received).rejects.toThrow()\n\nReceived promise resolved instead of rejected\nResolved to value: {\"wrong\": true}\n    at expect (/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/expect@30.5.2/node_modules/expect/build/index.js:2116:15)\n    at /Users/milton/.hermes/cache/scratch/g11-c02-mutation-gnmArP/backend/src/timetable/timetable.controller.spec.ts:482:15\n    at Object.<anonymous> (/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/jest-each@30.5.2/node_modules/jest-each/build/index.js:80:140)\n    at Promise.finally.completed (/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/jest-circus@30.5.2_babel-plugin-macros@3.1.0/node_modules/jest-circus/build/jestAdapterInit.js:1834:28)\n    at new Promise (<anonymous>)\n    at callAsyncCircusFn (/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/jest-circus@30.5.2_babel-plugin-macros@3.1.0/node_modules/jest-circus/build/jestAdapterInit.js:1774:10)\n    at _callCircusTest (/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/jest-circus@30.5.2_babel-plugin-macros@3.1.0/node_modules/jest-circus/build/jestAdapterInit.js:1167:40)\n    at processTicksAndRejections (node:internal/process/task_queues:104:5)\n    at _runTestInContext (/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/jest-circus@30.5.2_babel-plugin-macros@3.1.0/node_modules/jest-circus/build/jestAdapterInit.js:1103:3)\n    at runTestWithContext (/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/jest-circus@30.5.2_babel-plugin-macros@3.1.0/node_modules/jest-circus/build/jestAdapterInit.js:996:5)\n    at _runTestsForDescribeBlockOnce (/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/jest-circus@30.5.2_babel-plugin-macros@3.1.0/node_modules/jest-circus/build/jestAdapterInit.js:1008:11)\n    at _runTestsForDescribeBlock (/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/jest-circus@30.5.2_babel-plugin-macros@3.1.0/node_modules/jest-circus/build/jestAdapterInit.js:824:5)\n    at _runTestsForDescribeBlockOnce (/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/jest-circus@30.5.2_babel-plugin-macros@3.1.0/node_modules/jest-circus/build/jestAdapterInit.js:1003:11)\n    at _runTestsForDescribeBlock (/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/jest-circus@30.5.2_babel-plugin-macros@3.1.0/node_modules/jest-circus/build/jestAdapterInit.js:824:5)\n    at _runTestsForDescribeBlockOnce (/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/jest-circus@30.5.2_babel-plugin-macros@3.1.0/node_modules/jest-circus/build/jestAdapterInit.js:1003:11)\n    at _runTestsForDescribeBlock (/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/jest-circus@30.5.2_babel-plugin-macros@3.1.0/node_modules/jest-circus/build/jestAdapterInit.js:824:5)\n    at run (/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/jest-circus@30.5.2_babel-plugin-macros@3.1.0/node_modules/jest-circus/build/jestAdapterInit.js:789:3)\n    at runAndTransformResultsToJestFormat (/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/jest-circus@30.5.2_babel-plugin-macros@3.1.0/node_modules/jest-circus/build/jestAdapterInit.js:2300:21)\n    at jestAdapter (/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/jest-circus@30.5.2_babel-plugin-macros@3.1.0/node_modules/jest-circus/build/runner.js:111:19)\n    at runTestInternal (/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/jest-runner@30.5.2/node_modules/jest-runner/build/testWorker.js:247:16)\n    at runTest (/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/jest-runner@30.5.2/node_modules/jest-runner/build/testWorker.js:315:7)\n    at Object.worker (/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/jest-runner@30.5.2/node_modules/jest-runner/build/testWorker.js:479:12)"
    },
    {
      "population": "c02",
      "file": "backend/src/timetable/timetable.controller.spec.ts",
      "old_line": 398,
      "old_title": "findActive — falsy tenant/sub",
      "name": "TimetableController request with falsy tenant/sub findActive is refused and never reaches the service",
      "method": "findActive",
      "source": "backend/src/timetable/timetable-lifecycle.controller.ts",
      "replacement": "return { wrong: true };",
      "command": "nice -n 10 /opt/homebrew/Cellar/node/26.14.0_2/bin/node \"/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/jest@30.5.2_@types+node@25.9.9_babel-plugin-macros@3.1.0_ts-node@10.9.2_@swc+core@1.16.18_@sw_z2jyg7gvmvdued7gk2bj53juza/node_modules/jest/bin/jest.js\" \"--runTestsByPath\" \"src/timetable/timetable.controller.spec.ts\" \"--maxWorkers=2\" \"--colors=false\" \"--json\" \"--outputFile\" \"/Users/milton/.hermes/cache/scratch/g11-c02-mutation-gnmArP/run-4.json\" \"--testNamePattern\" \"^(?:TimetableController request with falsy tenant/sub findActive is refused and never reaches the service)$\"",
      "exit": 1,
      "tests_line": "Tests:       1 failed, 65 skipped, 66 total",
      "failing_line": "at /Users/milton/.hermes/cache/scratch/g11-c02-mutation-gnmArP/backend/src/timetable/timetable.controller.spec.ts:482:15",
      "failure": "Error: expect(received).rejects.toThrow()\n\nReceived promise resolved instead of rejected\nResolved to value: {\"wrong\": true}\n    at expect (/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/expect@30.5.2/node_modules/expect/build/index.js:2116:15)\n    at /Users/milton/.hermes/cache/scratch/g11-c02-mutation-gnmArP/backend/src/timetable/timetable.controller.spec.ts:482:15\n    at Object.<anonymous> (/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/jest-each@30.5.2/node_modules/jest-each/build/index.js:80:140)\n    at Promise.finally.completed (/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/jest-circus@30.5.2_babel-plugin-macros@3.1.0/node_modules/jest-circus/build/jestAdapterInit.js:1834:28)\n    at new Promise (<anonymous>)\n    at callAsyncCircusFn (/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/jest-circus@30.5.2_babel-plugin-macros@3.1.0/node_modules/jest-circus/build/jestAdapterInit.js:1774:10)\n    at _callCircusTest (/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/jest-circus@30.5.2_babel-plugin-macros@3.1.0/node_modules/jest-circus/build/jestAdapterInit.js:1167:40)\n    at processTicksAndRejections (node:internal/process/task_queues:104:5)\n    at _runTestInContext (/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/jest-circus@30.5.2_babel-plugin-macros@3.1.0/node_modules/jest-circus/build/jestAdapterInit.js:1103:3)\n    at runTestWithContext (/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/jest-circus@30.5.2_babel-plugin-macros@3.1.0/node_modules/jest-circus/build/jestAdapterInit.js:996:5)\n    at _runTestsForDescribeBlockOnce (/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/jest-circus@30.5.2_babel-plugin-macros@3.1.0/node_modules/jest-circus/build/jestAdapterInit.js:1008:11)\n    at _runTestsForDescribeBlock (/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/jest-circus@30.5.2_babel-plugin-macros@3.1.0/node_modules/jest-circus/build/jestAdapterInit.js:824:5)\n    at _runTestsForDescribeBlockOnce (/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/jest-circus@30.5.2_babel-plugin-macros@3.1.0/node_modules/jest-circus/build/jestAdapterInit.js:1003:11)\n    at _runTestsForDescribeBlock (/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/jest-circus@30.5.2_babel-plugin-macros@3.1.0/node_modules/jest-circus/build/jestAdapterInit.js:824:5)\n    at _runTestsForDescribeBlockOnce (/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/jest-circus@30.5.2_babel-plugin-macros@3.1.0/node_modules/jest-circus/build/jestAdapterInit.js:1003:11)\n    at _runTestsForDescribeBlock (/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/jest-circus@30.5.2_babel-plugin-macros@3.1.0/node_modules/jest-circus/build/jestAdapterInit.js:824:5)\n    at run (/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/jest-circus@30.5.2_babel-plugin-macros@3.1.0/node_modules/jest-circus/build/jestAdapterInit.js:789:3)\n    at runAndTransformResultsToJestFormat (/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/jest-circus@30.5.2_babel-plugin-macros@3.1.0/node_modules/jest-circus/build/jestAdapterInit.js:2300:21)\n    at jestAdapter (/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/jest-circus@30.5.2_babel-plugin-macros@3.1.0/node_modules/jest-circus/build/runner.js:111:19)\n    at runTestInternal (/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/jest-runner@30.5.2/node_modules/jest-runner/build/testWorker.js:247:16)\n    at runTest (/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/jest-runner@30.5.2/node_modules/jest-runner/build/testWorker.js:315:7)\n    at Object.worker (/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/jest-runner@30.5.2/node_modules/jest-runner/build/testWorker.js:479:12)"
    },
    {
      "population": "c02",
      "file": "backend/src/timetable/timetable.controller.spec.ts",
      "old_line": 406,
      "old_title": "getStats — falsy tenant/sub",
      "name": "TimetableController request with falsy tenant/sub getStats is refused and never reaches the service",
      "method": "getStats",
      "source": "backend/src/timetable/timetable-lifecycle.controller.ts",
      "replacement": "return { wrong: true };",
      "command": "nice -n 10 /opt/homebrew/Cellar/node/26.14.0_2/bin/node \"/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/jest@30.5.2_@types+node@25.9.9_babel-plugin-macros@3.1.0_ts-node@10.9.2_@swc+core@1.16.18_@sw_z2jyg7gvmvdued7gk2bj53juza/node_modules/jest/bin/jest.js\" \"--runTestsByPath\" \"src/timetable/timetable.controller.spec.ts\" \"--maxWorkers=2\" \"--colors=false\" \"--json\" \"--outputFile\" \"/Users/milton/.hermes/cache/scratch/g11-c02-mutation-gnmArP/run-5.json\" \"--testNamePattern\" \"^(?:TimetableController request with falsy tenant/sub getStats is refused and never reaches the service)$\"",
      "exit": 1,
      "tests_line": "Tests:       1 failed, 65 skipped, 66 total",
      "failing_line": "at /Users/milton/.hermes/cache/scratch/g11-c02-mutation-gnmArP/backend/src/timetable/timetable.controller.spec.ts:482:15",
      "failure": "Error: expect(received).rejects.toThrow()\n\nReceived promise resolved instead of rejected\nResolved to value: {\"wrong\": true}\n    at expect (/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/expect@30.5.2/node_modules/expect/build/index.js:2116:15)\n    at /Users/milton/.hermes/cache/scratch/g11-c02-mutation-gnmArP/backend/src/timetable/timetable.controller.spec.ts:482:15\n    at Object.<anonymous> (/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/jest-each@30.5.2/node_modules/jest-each/build/index.js:80:140)\n    at Promise.finally.completed (/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/jest-circus@30.5.2_babel-plugin-macros@3.1.0/node_modules/jest-circus/build/jestAdapterInit.js:1834:28)\n    at new Promise (<anonymous>)\n    at callAsyncCircusFn (/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/jest-circus@30.5.2_babel-plugin-macros@3.1.0/node_modules/jest-circus/build/jestAdapterInit.js:1774:10)\n    at _callCircusTest (/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/jest-circus@30.5.2_babel-plugin-macros@3.1.0/node_modules/jest-circus/build/jestAdapterInit.js:1167:40)\n    at processTicksAndRejections (node:internal/process/task_queues:104:5)\n    at _runTestInContext (/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/jest-circus@30.5.2_babel-plugin-macros@3.1.0/node_modules/jest-circus/build/jestAdapterInit.js:1103:3)\n    at runTestWithContext (/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/jest-circus@30.5.2_babel-plugin-macros@3.1.0/node_modules/jest-circus/build/jestAdapterInit.js:996:5)\n    at _runTestsForDescribeBlockOnce (/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/jest-circus@30.5.2_babel-plugin-macros@3.1.0/node_modules/jest-circus/build/jestAdapterInit.js:1008:11)\n    at _runTestsForDescribeBlock (/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/jest-circus@30.5.2_babel-plugin-macros@3.1.0/node_modules/jest-circus/build/jestAdapterInit.js:824:5)\n    at _runTestsForDescribeBlockOnce (/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/jest-circus@30.5.2_babel-plugin-macros@3.1.0/node_modules/jest-circus/build/jestAdapterInit.js:1003:11)\n    at _runTestsForDescribeBlock (/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/jest-circus@30.5.2_babel-plugin-macros@3.1.0/node_modules/jest-circus/build/jestAdapterInit.js:824:5)\n    at _runTestsForDescribeBlockOnce (/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/jest-circus@30.5.2_babel-plugin-macros@3.1.0/node_modules/jest-circus/build/jestAdapterInit.js:1003:11)\n    at _runTestsForDescribeBlock (/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/jest-circus@30.5.2_babel-plugin-macros@3.1.0/node_modules/jest-circus/build/jestAdapterInit.js:824:5)\n    at run (/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/jest-circus@30.5.2_babel-plugin-macros@3.1.0/node_modules/jest-circus/build/jestAdapterInit.js:789:3)\n    at runAndTransformResultsToJestFormat (/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/jest-circus@30.5.2_babel-plugin-macros@3.1.0/node_modules/jest-circus/build/jestAdapterInit.js:2300:21)\n    at jestAdapter (/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/jest-circus@30.5.2_babel-plugin-macros@3.1.0/node_modules/jest-circus/build/runner.js:111:19)\n    at runTestInternal (/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/jest-runner@30.5.2/node_modules/jest-runner/build/testWorker.js:247:16)\n    at runTest (/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/jest-runner@30.5.2/node_modules/jest-runner/build/testWorker.js:315:7)\n    at Object.worker (/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/jest-runner@30.5.2/node_modules/jest-runner/build/testWorker.js:479:12)"
    },
    {
      "population": "c02",
      "file": "backend/src/timetable/timetable.controller.spec.ts",
      "old_line": 414,
      "old_title": "findOne — falsy tenant/sub",
      "name": "TimetableController request with falsy tenant/sub findOne is refused and never reaches the service",
      "method": "findOne",
      "source": "backend/src/timetable/timetable.controller.ts",
      "replacement": "return { wrong: true };",
      "command": "nice -n 10 /opt/homebrew/Cellar/node/26.14.0_2/bin/node \"/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/jest@30.5.2_@types+node@25.9.9_babel-plugin-macros@3.1.0_ts-node@10.9.2_@swc+core@1.16.18_@sw_z2jyg7gvmvdued7gk2bj53juza/node_modules/jest/bin/jest.js\" \"--runTestsByPath\" \"src/timetable/timetable.controller.spec.ts\" \"--maxWorkers=2\" \"--colors=false\" \"--json\" \"--outputFile\" \"/Users/milton/.hermes/cache/scratch/g11-c02-mutation-gnmArP/run-6.json\" \"--testNamePattern\" \"^(?:TimetableController request with falsy tenant/sub findOne is refused and never reaches the service)$\"",
      "exit": 1,
      "tests_line": "Tests:       1 failed, 65 skipped, 66 total",
      "failing_line": "at /Users/milton/.hermes/cache/scratch/g11-c02-mutation-gnmArP/backend/src/timetable/timetable.controller.spec.ts:482:15",
      "failure": "Error: expect(received).rejects.toThrow()\n\nReceived promise resolved instead of rejected\nResolved to value: {\"wrong\": true}\n    at expect (/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/expect@30.5.2/node_modules/expect/build/index.js:2116:15)\n    at /Users/milton/.hermes/cache/scratch/g11-c02-mutation-gnmArP/backend/src/timetable/timetable.controller.spec.ts:482:15\n    at Object.<anonymous> (/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/jest-each@30.5.2/node_modules/jest-each/build/index.js:80:140)\n    at Promise.finally.completed (/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/jest-circus@30.5.2_babel-plugin-macros@3.1.0/node_modules/jest-circus/build/jestAdapterInit.js:1834:28)\n    at new Promise (<anonymous>)\n    at callAsyncCircusFn (/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/jest-circus@30.5.2_babel-plugin-macros@3.1.0/node_modules/jest-circus/build/jestAdapterInit.js:1774:10)\n    at _callCircusTest (/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/jest-circus@30.5.2_babel-plugin-macros@3.1.0/node_modules/jest-circus/build/jestAdapterInit.js:1167:40)\n    at processTicksAndRejections (node:internal/process/task_queues:104:5)\n    at _runTestInContext (/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/jest-circus@30.5.2_babel-plugin-macros@3.1.0/node_modules/jest-circus/build/jestAdapterInit.js:1103:3)\n    at runTestWithContext (/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/jest-circus@30.5.2_babel-plugin-macros@3.1.0/node_modules/jest-circus/build/jestAdapterInit.js:996:5)\n    at _runTestsForDescribeBlockOnce (/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/jest-circus@30.5.2_babel-plugin-macros@3.1.0/node_modules/jest-circus/build/jestAdapterInit.js:1008:11)\n    at _runTestsForDescribeBlock (/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/jest-circus@30.5.2_babel-plugin-macros@3.1.0/node_modules/jest-circus/build/jestAdapterInit.js:824:5)\n    at _runTestsForDescribeBlockOnce (/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/jest-circus@30.5.2_babel-plugin-macros@3.1.0/node_modules/jest-circus/build/jestAdapterInit.js:1003:11)\n    at _runTestsForDescribeBlock (/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/jest-circus@30.5.2_babel-plugin-macros@3.1.0/node_modules/jest-circus/build/jestAdapterInit.js:824:5)\n    at _runTestsForDescribeBlockOnce (/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/jest-circus@30.5.2_babel-plugin-macros@3.1.0/node_modules/jest-circus/build/jestAdapterInit.js:1003:11)\n    at _runTestsForDescribeBlock (/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/jest-circus@30.5.2_babel-plugin-macros@3.1.0/node_modules/jest-circus/build/jestAdapterInit.js:824:5)\n    at run (/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/jest-circus@30.5.2_babel-plugin-macros@3.1.0/node_modules/jest-circus/build/jestAdapterInit.js:789:3)\n    at runAndTransformResultsToJestFormat (/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/jest-circus@30.5.2_babel-plugin-macros@3.1.0/node_modules/jest-circus/build/jestAdapterInit.js:2300:21)\n    at jestAdapter (/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/jest-circus@30.5.2_babel-plugin-macros@3.1.0/node_modules/jest-circus/build/runner.js:111:19)\n    at runTestInternal (/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/jest-runner@30.5.2/node_modules/jest-runner/build/testWorker.js:247:16)\n    at runTest (/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/jest-runner@30.5.2/node_modules/jest-runner/build/testWorker.js:315:7)\n    at Object.worker (/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/jest-runner@30.5.2/node_modules/jest-runner/build/testWorker.js:479:12)"
    },
    {
      "population": "c02",
      "file": "backend/src/timetable/timetable.controller.spec.ts",
      "old_line": 424,
      "old_title": "update — falsy tenant/sub",
      "name": "TimetableController request with falsy tenant/sub update is refused and never reaches the service",
      "method": "update",
      "source": "backend/src/timetable/timetable.controller.ts",
      "replacement": "return { wrong: true };",
      "command": "nice -n 10 /opt/homebrew/Cellar/node/26.14.0_2/bin/node \"/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/jest@30.5.2_@types+node@25.9.9_babel-plugin-macros@3.1.0_ts-node@10.9.2_@swc+core@1.16.18_@sw_z2jyg7gvmvdued7gk2bj53juza/node_modules/jest/bin/jest.js\" \"--runTestsByPath\" \"src/timetable/timetable.controller.spec.ts\" \"--maxWorkers=2\" \"--colors=false\" \"--json\" \"--outputFile\" \"/Users/milton/.hermes/cache/scratch/g11-c02-mutation-gnmArP/run-7.json\" \"--testNamePattern\" \"^(?:TimetableController request with falsy tenant/sub update is refused and never reaches the service)$\"",
      "exit": 1,
      "tests_line": "Tests:       1 failed, 65 skipped, 66 total",
      "failing_line": "at /Users/milton/.hermes/cache/scratch/g11-c02-mutation-gnmArP/backend/src/timetable/timetable.controller.spec.ts:482:15",
      "failure": "Error: expect(received).rejects.toThrow()\n\nReceived promise resolved instead of rejected\nResolved to value: {\"wrong\": true}\n    at expect (/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/expect@30.5.2/node_modules/expect/build/index.js:2116:15)\n    at /Users/milton/.hermes/cache/scratch/g11-c02-mutation-gnmArP/backend/src/timetable/timetable.controller.spec.ts:482:15\n    at Object.<anonymous> (/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/jest-each@30.5.2/node_modules/jest-each/build/index.js:80:140)\n    at Promise.finally.completed (/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/jest-circus@30.5.2_babel-plugin-macros@3.1.0/node_modules/jest-circus/build/jestAdapterInit.js:1834:28)\n    at new Promise (<anonymous>)\n    at callAsyncCircusFn (/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/jest-circus@30.5.2_babel-plugin-macros@3.1.0/node_modules/jest-circus/build/jestAdapterInit.js:1774:10)\n    at _callCircusTest (/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/jest-circus@30.5.2_babel-plugin-macros@3.1.0/node_modules/jest-circus/build/jestAdapterInit.js:1167:40)\n    at processTicksAndRejections (node:internal/process/task_queues:104:5)\n    at _runTestInContext (/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/jest-circus@30.5.2_babel-plugin-macros@3.1.0/node_modules/jest-circus/build/jestAdapterInit.js:1103:3)\n    at runTestWithContext (/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/jest-circus@30.5.2_babel-plugin-macros@3.1.0/node_modules/jest-circus/build/jestAdapterInit.js:996:5)\n    at _runTestsForDescribeBlockOnce (/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/jest-circus@30.5.2_babel-plugin-macros@3.1.0/node_modules/jest-circus/build/jestAdapterInit.js:1008:11)\n    at _runTestsForDescribeBlock (/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/jest-circus@30.5.2_babel-plugin-macros@3.1.0/node_modules/jest-circus/build/jestAdapterInit.js:824:5)\n    at _runTestsForDescribeBlockOnce (/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/jest-circus@30.5.2_babel-plugin-macros@3.1.0/node_modules/jest-circus/build/jestAdapterInit.js:1003:11)\n    at _runTestsForDescribeBlock (/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/jest-circus@30.5.2_babel-plugin-macros@3.1.0/node_modules/jest-circus/build/jestAdapterInit.js:824:5)\n    at _runTestsForDescribeBlockOnce (/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/jest-circus@30.5.2_babel-plugin-macros@3.1.0/node_modules/jest-circus/build/jestAdapterInit.js:1003:11)\n    at _runTestsForDescribeBlock (/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/jest-circus@30.5.2_babel-plugin-macros@3.1.0/node_modules/jest-circus/build/jestAdapterInit.js:824:5)\n    at run (/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/jest-circus@30.5.2_babel-plugin-macros@3.1.0/node_modules/jest-circus/build/jestAdapterInit.js:789:3)\n    at runAndTransformResultsToJestFormat (/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/jest-circus@30.5.2_babel-plugin-macros@3.1.0/node_modules/jest-circus/build/jestAdapterInit.js:2300:21)\n    at jestAdapter (/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/jest-circus@30.5.2_babel-plugin-macros@3.1.0/node_modules/jest-circus/build/runner.js:111:19)\n    at runTestInternal (/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/jest-runner@30.5.2/node_modules/jest-runner/build/testWorker.js:247:16)\n    at runTest (/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/jest-runner@30.5.2/node_modules/jest-runner/build/testWorker.js:315:7)\n    at Object.worker (/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/jest-runner@30.5.2/node_modules/jest-runner/build/testWorker.js:479:12)"
    },
    {
      "population": "c02",
      "file": "backend/src/timetable/timetable.controller.spec.ts",
      "old_line": 436,
      "old_title": "remove — falsy tenant/sub",
      "name": "TimetableController request with falsy tenant/sub remove is refused and never reaches the service",
      "method": "remove",
      "source": "backend/src/timetable/timetable.controller.ts",
      "replacement": "return { wrong: true };",
      "command": "nice -n 10 /opt/homebrew/Cellar/node/26.14.0_2/bin/node \"/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/jest@30.5.2_@types+node@25.9.9_babel-plugin-macros@3.1.0_ts-node@10.9.2_@swc+core@1.16.18_@sw_z2jyg7gvmvdued7gk2bj53juza/node_modules/jest/bin/jest.js\" \"--runTestsByPath\" \"src/timetable/timetable.controller.spec.ts\" \"--maxWorkers=2\" \"--colors=false\" \"--json\" \"--outputFile\" \"/Users/milton/.hermes/cache/scratch/g11-c02-mutation-gnmArP/run-8.json\" \"--testNamePattern\" \"^(?:TimetableController request with falsy tenant/sub remove is refused and never reaches the service)$\"",
      "exit": 1,
      "tests_line": "Tests:       1 failed, 65 skipped, 66 total",
      "failing_line": "at /Users/milton/.hermes/cache/scratch/g11-c02-mutation-gnmArP/backend/src/timetable/timetable.controller.spec.ts:482:15",
      "failure": "Error: expect(received).rejects.toThrow()\n\nReceived promise resolved instead of rejected\nResolved to value: {\"wrong\": true}\n    at expect (/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/expect@30.5.2/node_modules/expect/build/index.js:2116:15)\n    at /Users/milton/.hermes/cache/scratch/g11-c02-mutation-gnmArP/backend/src/timetable/timetable.controller.spec.ts:482:15\n    at Object.<anonymous> (/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/jest-each@30.5.2/node_modules/jest-each/build/index.js:80:140)\n    at Promise.finally.completed (/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/jest-circus@30.5.2_babel-plugin-macros@3.1.0/node_modules/jest-circus/build/jestAdapterInit.js:1834:28)\n    at new Promise (<anonymous>)\n    at callAsyncCircusFn (/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/jest-circus@30.5.2_babel-plugin-macros@3.1.0/node_modules/jest-circus/build/jestAdapterInit.js:1774:10)\n    at _callCircusTest (/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/jest-circus@30.5.2_babel-plugin-macros@3.1.0/node_modules/jest-circus/build/jestAdapterInit.js:1167:40)\n    at processTicksAndRejections (node:internal/process/task_queues:104:5)\n    at _runTestInContext (/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/jest-circus@30.5.2_babel-plugin-macros@3.1.0/node_modules/jest-circus/build/jestAdapterInit.js:1103:3)\n    at runTestWithContext (/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/jest-circus@30.5.2_babel-plugin-macros@3.1.0/node_modules/jest-circus/build/jestAdapterInit.js:996:5)\n    at _runTestsForDescribeBlockOnce (/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/jest-circus@30.5.2_babel-plugin-macros@3.1.0/node_modules/jest-circus/build/jestAdapterInit.js:1008:11)\n    at _runTestsForDescribeBlock (/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/jest-circus@30.5.2_babel-plugin-macros@3.1.0/node_modules/jest-circus/build/jestAdapterInit.js:824:5)\n    at _runTestsForDescribeBlockOnce (/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/jest-circus@30.5.2_babel-plugin-macros@3.1.0/node_modules/jest-circus/build/jestAdapterInit.js:1003:11)\n    at _runTestsForDescribeBlock (/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/jest-circus@30.5.2_babel-plugin-macros@3.1.0/node_modules/jest-circus/build/jestAdapterInit.js:824:5)\n    at _runTestsForDescribeBlockOnce (/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/jest-circus@30.5.2_babel-plugin-macros@3.1.0/node_modules/jest-circus/build/jestAdapterInit.js:1003:11)\n    at _runTestsForDescribeBlock (/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/jest-circus@30.5.2_babel-plugin-macros@3.1.0/node_modules/jest-circus/build/jestAdapterInit.js:824:5)\n    at run (/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/jest-circus@30.5.2_babel-plugin-macros@3.1.0/node_modules/jest-circus/build/jestAdapterInit.js:789:3)\n    at runAndTransformResultsToJestFormat (/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/jest-circus@30.5.2_babel-plugin-macros@3.1.0/node_modules/jest-circus/build/jestAdapterInit.js:2300:21)\n    at jestAdapter (/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/jest-circus@30.5.2_babel-plugin-macros@3.1.0/node_modules/jest-circus/build/runner.js:111:19)\n    at runTestInternal (/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/jest-runner@30.5.2/node_modules/jest-runner/build/testWorker.js:247:16)\n    at runTest (/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/jest-runner@30.5.2/node_modules/jest-runner/build/testWorker.js:315:7)\n    at Object.worker (/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/jest-runner@30.5.2/node_modules/jest-runner/build/testWorker.js:479:12)"
    },
    {
      "population": "c02",
      "file": "backend/src/timetable/timetable.controller.spec.ts",
      "old_line": 446,
      "old_title": "setActive — falsy tenant/sub",
      "name": "TimetableController request with falsy tenant/sub setActive is refused and never reaches the service",
      "method": "setActive",
      "source": "backend/src/timetable/timetable-lifecycle.controller.ts",
      "replacement": "return { wrong: true };",
      "command": "nice -n 10 /opt/homebrew/Cellar/node/26.14.0_2/bin/node \"/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/jest@30.5.2_@types+node@25.9.9_babel-plugin-macros@3.1.0_ts-node@10.9.2_@swc+core@1.16.18_@sw_z2jyg7gvmvdued7gk2bj53juza/node_modules/jest/bin/jest.js\" \"--runTestsByPath\" \"src/timetable/timetable.controller.spec.ts\" \"--maxWorkers=2\" \"--colors=false\" \"--json\" \"--outputFile\" \"/Users/milton/.hermes/cache/scratch/g11-c02-mutation-gnmArP/run-9.json\" \"--testNamePattern\" \"^(?:TimetableController request with falsy tenant/sub setActive is refused and never reaches the service)$\"",
      "exit": 1,
      "tests_line": "Tests:       1 failed, 65 skipped, 66 total",
      "failing_line": "at /Users/milton/.hermes/cache/scratch/g11-c02-mutation-gnmArP/backend/src/timetable/timetable.controller.spec.ts:482:15",
      "failure": "Error: expect(received).rejects.toThrow()\n\nReceived promise resolved instead of rejected\nResolved to value: {\"wrong\": true}\n    at expect (/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/expect@30.5.2/node_modules/expect/build/index.js:2116:15)\n    at /Users/milton/.hermes/cache/scratch/g11-c02-mutation-gnmArP/backend/src/timetable/timetable.controller.spec.ts:482:15\n    at Object.<anonymous> (/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/jest-each@30.5.2/node_modules/jest-each/build/index.js:80:140)\n    at Promise.finally.completed (/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/jest-circus@30.5.2_babel-plugin-macros@3.1.0/node_modules/jest-circus/build/jestAdapterInit.js:1834:28)\n    at new Promise (<anonymous>)\n    at callAsyncCircusFn (/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/jest-circus@30.5.2_babel-plugin-macros@3.1.0/node_modules/jest-circus/build/jestAdapterInit.js:1774:10)\n    at _callCircusTest (/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/jest-circus@30.5.2_babel-plugin-macros@3.1.0/node_modules/jest-circus/build/jestAdapterInit.js:1167:40)\n    at processTicksAndRejections (node:internal/process/task_queues:104:5)\n    at _runTestInContext (/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/jest-circus@30.5.2_babel-plugin-macros@3.1.0/node_modules/jest-circus/build/jestAdapterInit.js:1103:3)\n    at runTestWithContext (/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/jest-circus@30.5.2_babel-plugin-macros@3.1.0/node_modules/jest-circus/build/jestAdapterInit.js:996:5)\n    at _runTestsForDescribeBlockOnce (/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/jest-circus@30.5.2_babel-plugin-macros@3.1.0/node_modules/jest-circus/build/jestAdapterInit.js:1008:11)\n    at _runTestsForDescribeBlock (/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/jest-circus@30.5.2_babel-plugin-macros@3.1.0/node_modules/jest-circus/build/jestAdapterInit.js:824:5)\n    at _runTestsForDescribeBlockOnce (/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/jest-circus@30.5.2_babel-plugin-macros@3.1.0/node_modules/jest-circus/build/jestAdapterInit.js:1003:11)\n    at _runTestsForDescribeBlock (/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/jest-circus@30.5.2_babel-plugin-macros@3.1.0/node_modules/jest-circus/build/jestAdapterInit.js:824:5)\n    at _runTestsForDescribeBlockOnce (/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/jest-circus@30.5.2_babel-plugin-macros@3.1.0/node_modules/jest-circus/build/jestAdapterInit.js:1003:11)\n    at _runTestsForDescribeBlock (/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/jest-circus@30.5.2_babel-plugin-macros@3.1.0/node_modules/jest-circus/build/jestAdapterInit.js:824:5)\n    at run (/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/jest-circus@30.5.2_babel-plugin-macros@3.1.0/node_modules/jest-circus/build/jestAdapterInit.js:789:3)\n    at runAndTransformResultsToJestFormat (/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/jest-circus@30.5.2_babel-plugin-macros@3.1.0/node_modules/jest-circus/build/jestAdapterInit.js:2300:21)\n    at jestAdapter (/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/jest-circus@30.5.2_babel-plugin-macros@3.1.0/node_modules/jest-circus/build/runner.js:111:19)\n    at runTestInternal (/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/jest-runner@30.5.2/node_modules/jest-runner/build/testWorker.js:247:16)\n    at runTest (/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/jest-runner@30.5.2/node_modules/jest-runner/build/testWorker.js:315:7)\n    at Object.worker (/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/jest-runner@30.5.2/node_modules/jest-runner/build/testWorker.js:479:12)"
    },
    {
      "population": "c02",
      "file": "backend/src/timetable/timetable.controller.spec.ts",
      "old_line": 456,
      "old_title": "clearTimetable — falsy tenant/sub",
      "name": "TimetableController request with falsy tenant/sub clearTimetable is refused and never reaches the service",
      "method": "clearTimetable",
      "source": "backend/src/timetable/timetable.controller.ts",
      "replacement": "return { wrong: true };",
      "command": "nice -n 10 /opt/homebrew/Cellar/node/26.14.0_2/bin/node \"/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/jest@30.5.2_@types+node@25.9.9_babel-plugin-macros@3.1.0_ts-node@10.9.2_@swc+core@1.16.18_@sw_z2jyg7gvmvdued7gk2bj53juza/node_modules/jest/bin/jest.js\" \"--runTestsByPath\" \"src/timetable/timetable.controller.spec.ts\" \"--maxWorkers=2\" \"--colors=false\" \"--json\" \"--outputFile\" \"/Users/milton/.hermes/cache/scratch/g11-c02-mutation-gnmArP/run-10.json\" \"--testNamePattern\" \"^(?:TimetableController request with falsy tenant/sub clearTimetable is refused and never reaches the service)$\"",
      "exit": 1,
      "tests_line": "Tests:       1 failed, 65 skipped, 66 total",
      "failing_line": "at /Users/milton/.hermes/cache/scratch/g11-c02-mutation-gnmArP/backend/src/timetable/timetable.controller.spec.ts:482:15",
      "failure": "Error: expect(received).rejects.toThrow()\n\nReceived promise resolved instead of rejected\nResolved to value: {\"wrong\": true}\n    at expect (/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/expect@30.5.2/node_modules/expect/build/index.js:2116:15)\n    at /Users/milton/.hermes/cache/scratch/g11-c02-mutation-gnmArP/backend/src/timetable/timetable.controller.spec.ts:482:15\n    at Object.<anonymous> (/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/jest-each@30.5.2/node_modules/jest-each/build/index.js:80:140)\n    at Promise.finally.completed (/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/jest-circus@30.5.2_babel-plugin-macros@3.1.0/node_modules/jest-circus/build/jestAdapterInit.js:1834:28)\n    at new Promise (<anonymous>)\n    at callAsyncCircusFn (/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/jest-circus@30.5.2_babel-plugin-macros@3.1.0/node_modules/jest-circus/build/jestAdapterInit.js:1774:10)\n    at _callCircusTest (/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/jest-circus@30.5.2_babel-plugin-macros@3.1.0/node_modules/jest-circus/build/jestAdapterInit.js:1167:40)\n    at processTicksAndRejections (node:internal/process/task_queues:104:5)\n    at _runTestInContext (/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/jest-circus@30.5.2_babel-plugin-macros@3.1.0/node_modules/jest-circus/build/jestAdapterInit.js:1103:3)\n    at runTestWithContext (/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/jest-circus@30.5.2_babel-plugin-macros@3.1.0/node_modules/jest-circus/build/jestAdapterInit.js:996:5)\n    at _runTestsForDescribeBlockOnce (/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/jest-circus@30.5.2_babel-plugin-macros@3.1.0/node_modules/jest-circus/build/jestAdapterInit.js:1008:11)\n    at _runTestsForDescribeBlock (/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/jest-circus@30.5.2_babel-plugin-macros@3.1.0/node_modules/jest-circus/build/jestAdapterInit.js:824:5)\n    at _runTestsForDescribeBlockOnce (/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/jest-circus@30.5.2_babel-plugin-macros@3.1.0/node_modules/jest-circus/build/jestAdapterInit.js:1003:11)\n    at _runTestsForDescribeBlock (/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/jest-circus@30.5.2_babel-plugin-macros@3.1.0/node_modules/jest-circus/build/jestAdapterInit.js:824:5)\n    at _runTestsForDescribeBlockOnce (/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/jest-circus@30.5.2_babel-plugin-macros@3.1.0/node_modules/jest-circus/build/jestAdapterInit.js:1003:11)\n    at _runTestsForDescribeBlock (/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/jest-circus@30.5.2_babel-plugin-macros@3.1.0/node_modules/jest-circus/build/jestAdapterInit.js:824:5)\n    at run (/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/jest-circus@30.5.2_babel-plugin-macros@3.1.0/node_modules/jest-circus/build/jestAdapterInit.js:789:3)\n    at runAndTransformResultsToJestFormat (/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/jest-circus@30.5.2_babel-plugin-macros@3.1.0/node_modules/jest-circus/build/jestAdapterInit.js:2300:21)\n    at jestAdapter (/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/jest-circus@30.5.2_babel-plugin-macros@3.1.0/node_modules/jest-circus/build/runner.js:111:19)\n    at runTestInternal (/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/jest-runner@30.5.2/node_modules/jest-runner/build/testWorker.js:247:16)\n    at runTest (/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/jest-runner@30.5.2/node_modules/jest-runner/build/testWorker.js:315:7)\n    at Object.worker (/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/jest-runner@30.5.2/node_modules/jest-runner/build/testWorker.js:479:12)"
    },
    {
      "population": "prior reviewed ledger",
      "file": "backend/src/exams/exams.controller.spec.ts",
      "old_line": 1092,
      "old_title": "createSession — user absent",
      "name": "ExamsController missing / falsy / empty identity is refused before any service call createSession — user absent → ForbiddenException, nothing reached",
      "method": "createSession",
      "source": "backend/src/exams/exams-sessions.controller.ts",
      "replacement": "return { wrong: true };",
      "command": "nice -n 10 /opt/homebrew/Cellar/node/26.14.0_2/bin/node \"/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/jest@30.5.2_@types+node@25.9.9_babel-plugin-macros@3.1.0_ts-node@10.9.2_@swc+core@1.16.18_@sw_z2jyg7gvmvdued7gk2bj53juza/node_modules/jest/bin/jest.js\" \"--runTestsByPath\" \"src/exams/exams.controller.spec.ts\" \"--maxWorkers=2\" \"--colors=false\" \"--json\" \"--outputFile\" \"/Users/milton/.hermes/cache/scratch/g11-c02-mutation-gnmArP/run-11.json\" \"--testNamePattern\" \"^(?:ExamsController missing / falsy / empty identity is refused before any service call createSession — user absent → ForbiddenException, nothing reached|ExamsController missing / falsy / empty identity is refused before any service call createSession — falsy tenant/sub → ForbiddenException, nothing reached)$\"",
      "exit": 1,
      "tests_line": "Tests:       2 failed, 135 skipped, 137 total",
      "failing_line": "at Object.<anonymous> (/Users/milton/.hermes/cache/scratch/g11-c02-mutation-gnmArP/backend/src/exams/exams.controller.spec.ts:1237:26)",
      "failure": "Error: expect(received).toBeInstanceOf(expected)\n\nExpected constructor: ForbiddenException\n\nReceived value has no prototype\nReceived value: undefined\n    at Object.<anonymous> (/Users/milton/.hermes/cache/scratch/g11-c02-mutation-gnmArP/backend/src/exams/exams.controller.spec.ts:1237:26)\n    at processTicksAndRejections (node:internal/process/task_queues:104:5)"
    },
    {
      "population": "prior reviewed ledger",
      "file": "backend/src/exams/exams.controller.spec.ts",
      "old_line": 1100,
      "old_title": "createSession — falsy tenant/sub",
      "name": "ExamsController missing / falsy / empty identity is refused before any service call createSession — falsy tenant/sub → ForbiddenException, nothing reached",
      "method": "createSession",
      "source": "backend/src/exams/exams-sessions.controller.ts",
      "replacement": "return { wrong: true };",
      "command": "nice -n 10 /opt/homebrew/Cellar/node/26.14.0_2/bin/node \"/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/jest@30.5.2_@types+node@25.9.9_babel-plugin-macros@3.1.0_ts-node@10.9.2_@swc+core@1.16.18_@sw_z2jyg7gvmvdued7gk2bj53juza/node_modules/jest/bin/jest.js\" \"--runTestsByPath\" \"src/exams/exams.controller.spec.ts\" \"--maxWorkers=2\" \"--colors=false\" \"--json\" \"--outputFile\" \"/Users/milton/.hermes/cache/scratch/g11-c02-mutation-gnmArP/run-11.json\" \"--testNamePattern\" \"^(?:ExamsController missing / falsy / empty identity is refused before any service call createSession — user absent → ForbiddenException, nothing reached|ExamsController missing / falsy / empty identity is refused before any service call createSession — falsy tenant/sub → ForbiddenException, nothing reached)$\"",
      "exit": 1,
      "tests_line": "Tests:       2 failed, 135 skipped, 137 total",
      "failing_line": "at Object.<anonymous> (/Users/milton/.hermes/cache/scratch/g11-c02-mutation-gnmArP/backend/src/exams/exams.controller.spec.ts:1237:26)",
      "failure": "Error: expect(received).toBeInstanceOf(expected)\n\nExpected constructor: ForbiddenException\n\nReceived value has no prototype\nReceived value: undefined\n    at Object.<anonymous> (/Users/milton/.hermes/cache/scratch/g11-c02-mutation-gnmArP/backend/src/exams/exams.controller.spec.ts:1237:26)\n    at processTicksAndRejections (node:internal/process/task_queues:104:5)"
    },
    {
      "population": "prior reviewed ledger",
      "file": "backend/src/exams/exams.controller.spec.ts",
      "old_line": 1111,
      "old_title": "findAllSessions — user absent",
      "name": "ExamsController missing / falsy / empty identity is refused before any service call findAllSessions — user absent → ForbiddenException, nothing reached",
      "method": "findAllSessions",
      "source": "backend/src/exams/exams-sessions.controller.ts",
      "replacement": "return { wrong: true };",
      "command": "nice -n 10 /opt/homebrew/Cellar/node/26.14.0_2/bin/node \"/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/jest@30.5.2_@types+node@25.9.9_babel-plugin-macros@3.1.0_ts-node@10.9.2_@swc+core@1.16.18_@sw_z2jyg7gvmvdued7gk2bj53juza/node_modules/jest/bin/jest.js\" \"--runTestsByPath\" \"src/exams/exams.controller.spec.ts\" \"--maxWorkers=2\" \"--colors=false\" \"--json\" \"--outputFile\" \"/Users/milton/.hermes/cache/scratch/g11-c02-mutation-gnmArP/run-12.json\" \"--testNamePattern\" \"^(?:ExamsController missing / falsy / empty identity is refused before any service call findAllSessions — user absent → ForbiddenException, nothing reached|ExamsController missing / falsy / empty identity is refused before any service call findAllSessions — falsy tenant/sub → ForbiddenException, nothing reached)$\"",
      "exit": 1,
      "tests_line": "Tests:       2 failed, 135 skipped, 137 total",
      "failing_line": "at Object.<anonymous> (/Users/milton/.hermes/cache/scratch/g11-c02-mutation-gnmArP/backend/src/exams/exams.controller.spec.ts:1237:26)",
      "failure": "Error: expect(received).toBeInstanceOf(expected)\n\nExpected constructor: ForbiddenException\n\nReceived value has no prototype\nReceived value: undefined\n    at Object.<anonymous> (/Users/milton/.hermes/cache/scratch/g11-c02-mutation-gnmArP/backend/src/exams/exams.controller.spec.ts:1237:26)\n    at processTicksAndRejections (node:internal/process/task_queues:104:5)"
    },
    {
      "population": "prior reviewed ledger",
      "file": "backend/src/exams/exams.controller.spec.ts",
      "old_line": 1119,
      "old_title": "findAllSessions — falsy tenant/sub",
      "name": "ExamsController missing / falsy / empty identity is refused before any service call findAllSessions — falsy tenant/sub → ForbiddenException, nothing reached",
      "method": "findAllSessions",
      "source": "backend/src/exams/exams-sessions.controller.ts",
      "replacement": "return { wrong: true };",
      "command": "nice -n 10 /opt/homebrew/Cellar/node/26.14.0_2/bin/node \"/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/jest@30.5.2_@types+node@25.9.9_babel-plugin-macros@3.1.0_ts-node@10.9.2_@swc+core@1.16.18_@sw_z2jyg7gvmvdued7gk2bj53juza/node_modules/jest/bin/jest.js\" \"--runTestsByPath\" \"src/exams/exams.controller.spec.ts\" \"--maxWorkers=2\" \"--colors=false\" \"--json\" \"--outputFile\" \"/Users/milton/.hermes/cache/scratch/g11-c02-mutation-gnmArP/run-12.json\" \"--testNamePattern\" \"^(?:ExamsController missing / falsy / empty identity is refused before any service call findAllSessions — user absent → ForbiddenException, nothing reached|ExamsController missing / falsy / empty identity is refused before any service call findAllSessions — falsy tenant/sub → ForbiddenException, nothing reached)$\"",
      "exit": 1,
      "tests_line": "Tests:       2 failed, 135 skipped, 137 total",
      "failing_line": "at Object.<anonymous> (/Users/milton/.hermes/cache/scratch/g11-c02-mutation-gnmArP/backend/src/exams/exams.controller.spec.ts:1237:26)",
      "failure": "Error: expect(received).toBeInstanceOf(expected)\n\nExpected constructor: ForbiddenException\n\nReceived value has no prototype\nReceived value: undefined\n    at Object.<anonymous> (/Users/milton/.hermes/cache/scratch/g11-c02-mutation-gnmArP/backend/src/exams/exams.controller.spec.ts:1237:26)\n    at processTicksAndRejections (node:internal/process/task_queues:104:5)"
    },
    {
      "population": "prior reviewed ledger",
      "file": "backend/src/exams/exams.controller.spec.ts",
      "old_line": 1130,
      "old_title": "findOneSession — user absent",
      "name": "ExamsController missing / falsy / empty identity is refused before any service call findOneSession — user absent → ForbiddenException, nothing reached",
      "method": "findOneSession",
      "source": "backend/src/exams/exams-sessions.controller.ts",
      "replacement": "return { wrong: true };",
      "command": "nice -n 10 /opt/homebrew/Cellar/node/26.14.0_2/bin/node \"/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/jest@30.5.2_@types+node@25.9.9_babel-plugin-macros@3.1.0_ts-node@10.9.2_@swc+core@1.16.18_@sw_z2jyg7gvmvdued7gk2bj53juza/node_modules/jest/bin/jest.js\" \"--runTestsByPath\" \"src/exams/exams.controller.spec.ts\" \"--maxWorkers=2\" \"--colors=false\" \"--json\" \"--outputFile\" \"/Users/milton/.hermes/cache/scratch/g11-c02-mutation-gnmArP/run-13.json\" \"--testNamePattern\" \"^(?:ExamsController missing / falsy / empty identity is refused before any service call findOneSession — user absent → ForbiddenException, nothing reached|ExamsController missing / falsy / empty identity is refused before any service call findOneSession — falsy tenant/sub → ForbiddenException, nothing reached)$\"",
      "exit": 1,
      "tests_line": "Tests:       2 failed, 135 skipped, 137 total",
      "failing_line": "at Object.<anonymous> (/Users/milton/.hermes/cache/scratch/g11-c02-mutation-gnmArP/backend/src/exams/exams.controller.spec.ts:1237:26)",
      "failure": "Error: expect(received).toBeInstanceOf(expected)\n\nExpected constructor: ForbiddenException\n\nReceived value has no prototype\nReceived value: undefined\n    at Object.<anonymous> (/Users/milton/.hermes/cache/scratch/g11-c02-mutation-gnmArP/backend/src/exams/exams.controller.spec.ts:1237:26)\n    at processTicksAndRejections (node:internal/process/task_queues:104:5)"
    },
    {
      "population": "prior reviewed ledger",
      "file": "backend/src/exams/exams.controller.spec.ts",
      "old_line": 1141,
      "old_title": "findOneSession — falsy tenant/sub",
      "name": "ExamsController missing / falsy / empty identity is refused before any service call findOneSession — falsy tenant/sub → ForbiddenException, nothing reached",
      "method": "findOneSession",
      "source": "backend/src/exams/exams-sessions.controller.ts",
      "replacement": "return { wrong: true };",
      "command": "nice -n 10 /opt/homebrew/Cellar/node/26.14.0_2/bin/node \"/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/jest@30.5.2_@types+node@25.9.9_babel-plugin-macros@3.1.0_ts-node@10.9.2_@swc+core@1.16.18_@sw_z2jyg7gvmvdued7gk2bj53juza/node_modules/jest/bin/jest.js\" \"--runTestsByPath\" \"src/exams/exams.controller.spec.ts\" \"--maxWorkers=2\" \"--colors=false\" \"--json\" \"--outputFile\" \"/Users/milton/.hermes/cache/scratch/g11-c02-mutation-gnmArP/run-13.json\" \"--testNamePattern\" \"^(?:ExamsController missing / falsy / empty identity is refused before any service call findOneSession — user absent → ForbiddenException, nothing reached|ExamsController missing / falsy / empty identity is refused before any service call findOneSession — falsy tenant/sub → ForbiddenException, nothing reached)$\"",
      "exit": 1,
      "tests_line": "Tests:       2 failed, 135 skipped, 137 total",
      "failing_line": "at Object.<anonymous> (/Users/milton/.hermes/cache/scratch/g11-c02-mutation-gnmArP/backend/src/exams/exams.controller.spec.ts:1237:26)",
      "failure": "Error: expect(received).toBeInstanceOf(expected)\n\nExpected constructor: ForbiddenException\n\nReceived value has no prototype\nReceived value: undefined\n    at Object.<anonymous> (/Users/milton/.hermes/cache/scratch/g11-c02-mutation-gnmArP/backend/src/exams/exams.controller.spec.ts:1237:26)\n    at processTicksAndRejections (node:internal/process/task_queues:104:5)"
    },
    {
      "population": "prior reviewed ledger",
      "file": "backend/src/exams/exams.controller.spec.ts",
      "old_line": 1154,
      "old_title": "updateSession — user absent",
      "name": "ExamsController missing / falsy / empty identity is refused before any service call updateSession — user absent → ForbiddenException, nothing reached",
      "method": "updateSession",
      "source": "backend/src/exams/exams-sessions.controller.ts",
      "replacement": "return { wrong: true };",
      "command": "nice -n 10 /opt/homebrew/Cellar/node/26.14.0_2/bin/node \"/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/jest@30.5.2_@types+node@25.9.9_babel-plugin-macros@3.1.0_ts-node@10.9.2_@swc+core@1.16.18_@sw_z2jyg7gvmvdued7gk2bj53juza/node_modules/jest/bin/jest.js\" \"--runTestsByPath\" \"src/exams/exams.controller.spec.ts\" \"--maxWorkers=2\" \"--colors=false\" \"--json\" \"--outputFile\" \"/Users/milton/.hermes/cache/scratch/g11-c02-mutation-gnmArP/run-14.json\" \"--testNamePattern\" \"^(?:ExamsController missing / falsy / empty identity is refused before any service call updateSession — user absent → ForbiddenException, nothing reached|ExamsController missing / falsy / empty identity is refused before any service call updateSession — falsy tenant/sub → ForbiddenException, nothing reached)$\"",
      "exit": 1,
      "tests_line": "Tests:       2 failed, 135 skipped, 137 total",
      "failing_line": "at Object.<anonymous> (/Users/milton/.hermes/cache/scratch/g11-c02-mutation-gnmArP/backend/src/exams/exams.controller.spec.ts:1237:26)",
      "failure": "Error: expect(received).toBeInstanceOf(expected)\n\nExpected constructor: ForbiddenException\n\nReceived value has no prototype\nReceived value: undefined\n    at Object.<anonymous> (/Users/milton/.hermes/cache/scratch/g11-c02-mutation-gnmArP/backend/src/exams/exams.controller.spec.ts:1237:26)\n    at processTicksAndRejections (node:internal/process/task_queues:104:5)"
    },
    {
      "population": "prior reviewed ledger",
      "file": "backend/src/exams/exams.controller.spec.ts",
      "old_line": 1166,
      "old_title": "updateSession — falsy tenant/sub",
      "name": "ExamsController missing / falsy / empty identity is refused before any service call updateSession — falsy tenant/sub → ForbiddenException, nothing reached",
      "method": "updateSession",
      "source": "backend/src/exams/exams-sessions.controller.ts",
      "replacement": "return { wrong: true };",
      "command": "nice -n 10 /opt/homebrew/Cellar/node/26.14.0_2/bin/node \"/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/jest@30.5.2_@types+node@25.9.9_babel-plugin-macros@3.1.0_ts-node@10.9.2_@swc+core@1.16.18_@sw_z2jyg7gvmvdued7gk2bj53juza/node_modules/jest/bin/jest.js\" \"--runTestsByPath\" \"src/exams/exams.controller.spec.ts\" \"--maxWorkers=2\" \"--colors=false\" \"--json\" \"--outputFile\" \"/Users/milton/.hermes/cache/scratch/g11-c02-mutation-gnmArP/run-14.json\" \"--testNamePattern\" \"^(?:ExamsController missing / falsy / empty identity is refused before any service call updateSession — user absent → ForbiddenException, nothing reached|ExamsController missing / falsy / empty identity is refused before any service call updateSession — falsy tenant/sub → ForbiddenException, nothing reached)$\"",
      "exit": 1,
      "tests_line": "Tests:       2 failed, 135 skipped, 137 total",
      "failing_line": "at Object.<anonymous> (/Users/milton/.hermes/cache/scratch/g11-c02-mutation-gnmArP/backend/src/exams/exams.controller.spec.ts:1237:26)",
      "failure": "Error: expect(received).toBeInstanceOf(expected)\n\nExpected constructor: ForbiddenException\n\nReceived value has no prototype\nReceived value: undefined\n    at Object.<anonymous> (/Users/milton/.hermes/cache/scratch/g11-c02-mutation-gnmArP/backend/src/exams/exams.controller.spec.ts:1237:26)\n    at processTicksAndRejections (node:internal/process/task_queues:104:5)"
    },
    {
      "population": "prior reviewed ledger",
      "file": "backend/src/exams/exams.controller.spec.ts",
      "old_line": 1178,
      "old_title": "getStatistics — user absent",
      "name": "ExamsController missing / falsy / empty identity is refused before any service call getStatistics — user absent → ForbiddenException, nothing reached",
      "method": "getStatistics",
      "source": "backend/src/exams/exams-sessions.controller.ts",
      "replacement": "return { wrong: true };",
      "command": "nice -n 10 /opt/homebrew/Cellar/node/26.14.0_2/bin/node \"/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/jest@30.5.2_@types+node@25.9.9_babel-plugin-macros@3.1.0_ts-node@10.9.2_@swc+core@1.16.18_@sw_z2jyg7gvmvdued7gk2bj53juza/node_modules/jest/bin/jest.js\" \"--runTestsByPath\" \"src/exams/exams.controller.spec.ts\" \"--maxWorkers=2\" \"--colors=false\" \"--json\" \"--outputFile\" \"/Users/milton/.hermes/cache/scratch/g11-c02-mutation-gnmArP/run-15.json\" \"--testNamePattern\" \"^(?:ExamsController missing / falsy / empty identity is refused before any service call getStatistics — user absent → ForbiddenException, nothing reached)$\"",
      "exit": 1,
      "tests_line": "Tests:       1 failed, 136 skipped, 137 total",
      "failing_line": "at Object.<anonymous> (/Users/milton/.hermes/cache/scratch/g11-c02-mutation-gnmArP/backend/src/exams/exams.controller.spec.ts:1237:26)",
      "failure": "Error: expect(received).toBeInstanceOf(expected)\n\nExpected constructor: ForbiddenException\n\nReceived value has no prototype\nReceived value: undefined\n    at Object.<anonymous> (/Users/milton/.hermes/cache/scratch/g11-c02-mutation-gnmArP/backend/src/exams/exams.controller.spec.ts:1237:26)\n    at processTicksAndRejections (node:internal/process/task_queues:104:5)"
    }
  ],
  "restored_passes": [
    {
      "file": "backend/src/subscriptions/subscription.service.spec.ts",
      "command": "nice -n 10 /opt/homebrew/Cellar/node/26.14.0_2/bin/node \"/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/jest@30.5.2_@types+node@25.9.9_babel-plugin-macros@3.1.0_ts-node@10.9.2_@swc+core@1.16.18_@sw_z2jyg7gvmvdued7gk2bj53juza/node_modules/jest/bin/jest.js\" \"--runTestsByPath\" \"src/subscriptions/subscription.service.spec.ts\" \"--maxWorkers=2\" \"--colors=false\" \"--json\" \"--outputFile\" \"/Users/milton/.hermes/cache/scratch/g11-c02-mutation-gnmArP/run-16.json\" \"--testNamePattern\" \"^(?:SubscriptionService handleExpiration — full lifecycle expires lapsed trials and period-ended cancellations, then pages PAST_DUE tenants|SubscriptionService handleExpiration — dunning reminder at 3 days sends a notification to each admin in the tenant \\\\[PENDING MIGRATION — NOT DEPLOYED: dunning_dispatches\\\\])$\"",
      "exit": 0,
      "tests_line": "Tests:       32 skipped, 2 passed, 34 total",
      "last_line": "Test results written to: ../run-16.json"
    },
    {
      "file": "backend/src/timetable/timetable.controller.spec.ts",
      "command": "nice -n 10 /opt/homebrew/Cellar/node/26.14.0_2/bin/node \"/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/jest@30.5.2_@types+node@25.9.9_babel-plugin-macros@3.1.0_ts-node@10.9.2_@swc+core@1.16.18_@sw_z2jyg7gvmvdued7gk2bj53juza/node_modules/jest/bin/jest.js\" \"--runTestsByPath\" \"src/timetable/timetable.controller.spec.ts\" \"--maxWorkers=2\" \"--colors=false\" \"--json\" \"--outputFile\" \"/Users/milton/.hermes/cache/scratch/g11-c02-mutation-gnmArP/run-17.json\" \"--testNamePattern\" \"^(?:TimetableController request with falsy tenant/sub create is refused and never reaches the service|TimetableController request with falsy tenant/sub findAll is refused and never reaches the service|TimetableController request with falsy tenant/sub findActive is refused and never reaches the service|TimetableController request with falsy tenant/sub getStats is refused and never reaches the service|TimetableController request with falsy tenant/sub findOne is refused and never reaches the service|TimetableController request with falsy tenant/sub update is refused and never reaches the service|TimetableController request with falsy tenant/sub remove is refused and never reaches the service|TimetableController request with falsy tenant/sub setActive is refused and never reaches the service|TimetableController request with falsy tenant/sub clearTimetable is refused and never reaches the service)$\"",
      "exit": 0,
      "tests_line": "Tests:       57 skipped, 9 passed, 66 total",
      "last_line": "Test results written to: ../run-17.json"
    },
    {
      "file": "backend/src/exams/exams.controller.spec.ts",
      "command": "nice -n 10 /opt/homebrew/Cellar/node/26.14.0_2/bin/node \"/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/jest@30.5.2_@types+node@25.9.9_babel-plugin-macros@3.1.0_ts-node@10.9.2_@swc+core@1.16.18_@sw_z2jyg7gvmvdued7gk2bj53juza/node_modules/jest/bin/jest.js\" \"--runTestsByPath\" \"src/exams/exams.controller.spec.ts\" \"--maxWorkers=2\" \"--colors=false\" \"--json\" \"--outputFile\" \"/Users/milton/.hermes/cache/scratch/g11-c02-mutation-gnmArP/run-18.json\" \"--testNamePattern\" \"^(?:ExamsController missing / falsy / empty identity is refused before any service call createSession — user absent → ForbiddenException, nothing reached|ExamsController missing / falsy / empty identity is refused before any service call createSession — falsy tenant/sub → ForbiddenException, nothing reached|ExamsController missing / falsy / empty identity is refused before any service call findAllSessions — user absent → ForbiddenException, nothing reached|ExamsController missing / falsy / empty identity is refused before any service call findAllSessions — falsy tenant/sub → ForbiddenException, nothing reached|ExamsController missing / falsy / empty identity is refused before any service call findOneSession — user absent → ForbiddenException, nothing reached|ExamsController missing / falsy / empty identity is refused before any service call findOneSession — falsy tenant/sub → ForbiddenException, nothing reached|ExamsController missing / falsy / empty identity is refused before any service call updateSession — user absent → ForbiddenException, nothing reached|ExamsController missing / falsy / empty identity is refused before any service call updateSession — falsy tenant/sub → ForbiddenException, nothing reached|ExamsController missing / falsy / empty identity is refused before any service call getStatistics — user absent → ForbiddenException, nothing reached)$\"",
      "exit": 0,
      "tests_line": "Tests:       128 skipped, 9 passed, 137 total",
      "last_line": "Test results written to: ../run-18.json"
    }
  ],
  "selected": [
    {
      "population": "c02",
      "file": "backend/src/subscriptions/subscription.service.spec.ts",
      "old_line": 559,
      "old_title": "handleExpiration catches non-Error stack (L175 arm1)",
      "name": "SubscriptionService handleExpiration — full lifecycle expires lapsed trials and period-ended cancellations, then pages PAST_DUE tenants",
      "method": "handleExpiration",
      "source": "backend/src/subscriptions/subscription.service.ts"
    },
    {
      "population": "c02",
      "file": "backend/src/subscriptions/subscription.service.spec.ts",
      "old_line": 565,
      "old_title": "dunning at REMINDER_DAYS level (L226 else-if arm1)",
      "name": "SubscriptionService handleExpiration — dunning reminder at 3 days sends a notification to each admin in the tenant [PENDING MIGRATION — NOT DEPLOYED: dunning_dispatches]",
      "method": "handleExpiration",
      "source": "backend/src/subscriptions/subscription.service.ts"
    },
    {
      "population": "c02",
      "file": "backend/src/timetable/timetable.controller.spec.ts",
      "old_line": 376,
      "old_title": "create — falsy tenant/sub",
      "name": "TimetableController request with falsy tenant/sub create is refused and never reaches the service",
      "method": "create",
      "source": "backend/src/timetable/timetable.controller.ts"
    },
    {
      "population": "c02",
      "file": "backend/src/timetable/timetable.controller.spec.ts",
      "old_line": 387,
      "old_title": "findAll — falsy tenant/sub",
      "name": "TimetableController request with falsy tenant/sub findAll is refused and never reaches the service",
      "method": "findAll",
      "source": "backend/src/timetable/timetable.controller.ts"
    },
    {
      "population": "c02",
      "file": "backend/src/timetable/timetable.controller.spec.ts",
      "old_line": 398,
      "old_title": "findActive — falsy tenant/sub",
      "name": "TimetableController request with falsy tenant/sub findActive is refused and never reaches the service",
      "method": "findActive",
      "source": "backend/src/timetable/timetable-lifecycle.controller.ts"
    },
    {
      "population": "c02",
      "file": "backend/src/timetable/timetable.controller.spec.ts",
      "old_line": 406,
      "old_title": "getStats — falsy tenant/sub",
      "name": "TimetableController request with falsy tenant/sub getStats is refused and never reaches the service",
      "method": "getStats",
      "source": "backend/src/timetable/timetable-lifecycle.controller.ts"
    },
    {
      "population": "c02",
      "file": "backend/src/timetable/timetable.controller.spec.ts",
      "old_line": 414,
      "old_title": "findOne — falsy tenant/sub",
      "name": "TimetableController request with falsy tenant/sub findOne is refused and never reaches the service",
      "method": "findOne",
      "source": "backend/src/timetable/timetable.controller.ts"
    },
    {
      "population": "c02",
      "file": "backend/src/timetable/timetable.controller.spec.ts",
      "old_line": 424,
      "old_title": "update — falsy tenant/sub",
      "name": "TimetableController request with falsy tenant/sub update is refused and never reaches the service",
      "method": "update",
      "source": "backend/src/timetable/timetable.controller.ts"
    },
    {
      "population": "c02",
      "file": "backend/src/timetable/timetable.controller.spec.ts",
      "old_line": 436,
      "old_title": "remove — falsy tenant/sub",
      "name": "TimetableController request with falsy tenant/sub remove is refused and never reaches the service",
      "method": "remove",
      "source": "backend/src/timetable/timetable.controller.ts"
    },
    {
      "population": "c02",
      "file": "backend/src/timetable/timetable.controller.spec.ts",
      "old_line": 446,
      "old_title": "setActive — falsy tenant/sub",
      "name": "TimetableController request with falsy tenant/sub setActive is refused and never reaches the service",
      "method": "setActive",
      "source": "backend/src/timetable/timetable-lifecycle.controller.ts"
    },
    {
      "population": "c02",
      "file": "backend/src/timetable/timetable.controller.spec.ts",
      "old_line": 456,
      "old_title": "clearTimetable — falsy tenant/sub",
      "name": "TimetableController request with falsy tenant/sub clearTimetable is refused and never reaches the service",
      "method": "clearTimetable",
      "source": "backend/src/timetable/timetable.controller.ts"
    },
    {
      "population": "prior reviewed ledger",
      "file": "backend/src/exams/exams.controller.spec.ts",
      "old_line": 1092,
      "old_title": "createSession — user absent",
      "name": "ExamsController missing / falsy / empty identity is refused before any service call createSession — user absent → ForbiddenException, nothing reached",
      "method": "createSession",
      "source": "backend/src/exams/exams-sessions.controller.ts"
    },
    {
      "population": "prior reviewed ledger",
      "file": "backend/src/exams/exams.controller.spec.ts",
      "old_line": 1100,
      "old_title": "createSession — falsy tenant/sub",
      "name": "ExamsController missing / falsy / empty identity is refused before any service call createSession — falsy tenant/sub → ForbiddenException, nothing reached",
      "method": "createSession",
      "source": "backend/src/exams/exams-sessions.controller.ts"
    },
    {
      "population": "prior reviewed ledger",
      "file": "backend/src/exams/exams.controller.spec.ts",
      "old_line": 1111,
      "old_title": "findAllSessions — user absent",
      "name": "ExamsController missing / falsy / empty identity is refused before any service call findAllSessions — user absent → ForbiddenException, nothing reached",
      "method": "findAllSessions",
      "source": "backend/src/exams/exams-sessions.controller.ts"
    },
    {
      "population": "prior reviewed ledger",
      "file": "backend/src/exams/exams.controller.spec.ts",
      "old_line": 1119,
      "old_title": "findAllSessions — falsy tenant/sub",
      "name": "ExamsController missing / falsy / empty identity is refused before any service call findAllSessions — falsy tenant/sub → ForbiddenException, nothing reached",
      "method": "findAllSessions",
      "source": "backend/src/exams/exams-sessions.controller.ts"
    },
    {
      "population": "prior reviewed ledger",
      "file": "backend/src/exams/exams.controller.spec.ts",
      "old_line": 1130,
      "old_title": "findOneSession — user absent",
      "name": "ExamsController missing / falsy / empty identity is refused before any service call findOneSession — user absent → ForbiddenException, nothing reached",
      "method": "findOneSession",
      "source": "backend/src/exams/exams-sessions.controller.ts"
    },
    {
      "population": "prior reviewed ledger",
      "file": "backend/src/exams/exams.controller.spec.ts",
      "old_line": 1141,
      "old_title": "findOneSession — falsy tenant/sub",
      "name": "ExamsController missing / falsy / empty identity is refused before any service call findOneSession — falsy tenant/sub → ForbiddenException, nothing reached",
      "method": "findOneSession",
      "source": "backend/src/exams/exams-sessions.controller.ts"
    },
    {
      "population": "prior reviewed ledger",
      "file": "backend/src/exams/exams.controller.spec.ts",
      "old_line": 1154,
      "old_title": "updateSession — user absent",
      "name": "ExamsController missing / falsy / empty identity is refused before any service call updateSession — user absent → ForbiddenException, nothing reached",
      "method": "updateSession",
      "source": "backend/src/exams/exams-sessions.controller.ts"
    },
    {
      "population": "prior reviewed ledger",
      "file": "backend/src/exams/exams.controller.spec.ts",
      "old_line": 1166,
      "old_title": "updateSession — falsy tenant/sub",
      "name": "ExamsController missing / falsy / empty identity is refused before any service call updateSession — falsy tenant/sub → ForbiddenException, nothing reached",
      "method": "updateSession",
      "source": "backend/src/exams/exams-sessions.controller.ts"
    },
    {
      "population": "prior reviewed ledger",
      "file": "backend/src/exams/exams.controller.spec.ts",
      "old_line": 1178,
      "old_title": "getStatistics — user absent",
      "name": "ExamsController missing / falsy / empty identity is refused before any service call getStatistics — user absent → ForbiddenException, nothing reached",
      "method": "getStatistics",
      "source": "backend/src/exams/exams-sessions.controller.ts"
    }
  ],
  "scratch": "/Users/milton/.hermes/cache/scratch/g11-c02-mutation-gnmArP",
  "source_restoration": "Each mutated production method restored to exact original bytes in finally; targeted restored controls are separate from the earlier complete single-spec runs."
}

## checks

[
  {
    "command": "python3 scripts/count-assertion-free-specs.py --selftest",
    "exit_code": 0,
    "last_line": "PASS: assertion-free detector selftest (3 positive, 2 negative shapes)"
  },
  {
    "command": "python3 scripts/count-assertion-free-specs.py backend/src 800 0",
    "exit_code": 0,
    "last_line": "175",
    "scope": "Requested measurement, not the live floor gate; the live floor is unchanged."
  },
  {
    "command": "nice -n 10 env SCAN_ROOT=backend/src TEST_SUFFIXES=.spec.ts LABEL=backend EXCLUDE_CATCH_SWALLOW=1 BASELINE_FILE=backend/.vacuous-test-baseline MIN_FILES=1300 MIN_BLOCKS=19000 sh scripts/portal-vacuous-test-ratchet.sh",
    "exit_code": 0,
    "measurement_line": "backend vacuous tests: 11 (baseline 26) over 56203 tests in 7056 files",
    "last_line": "PASS (improved — tighten with: sh scripts/portal-vacuous-test-ratchet.sh --update)"
  },
  {
    "command": "nice -n 10 node scripts/check-backend-jest-mount-scope.mjs",
    "exit_code": 0,
    "last_line": "PASS: 7056 backend jest specs read only inside backend/ (INV-VERIFY-097)"
  },
  {
    "command": "node --test scripts/script-tests-registered.test.mjs",
    "exit_code": 0,
    "pass_line": "ℹ pass 15",
    "failure_line": "ℹ fail 0",
    "last_line": "ℹ duration_ms 285.526958"
  },
  {
    "command": "pnpm --filter backend exec eslint src/subscriptions/subscription.service.spec.ts src/owner/owner.service.spec.ts src/analytics/insights.service.spec.ts src/feature-flags/feature-flags.service.spec.ts src/university/university.service.spec.ts --max-warnings=0 && printf 'G11_C02_LINT all five changed backend specs PASS\\n'",
    "exit_code": 0,
    "last_line": "G11_C02_LINT all five changed backend specs PASS"
  },
  {
    "command": "node /Users/milton/.hermes/cache/scratch/g11-c02-verify.mjs",
    "exit_code": 0,
    "last_line": "G11_C02_COMPLETE files=6/6 removed=64 folded=11 renamed=6 deleted_with_reason=33 restored_declarations=14 restored_runtime_cases=13 passed_tests=354 detector=175 mutation_rows=20",
    "assertion_preservation": 622
  }
]

## coverage

{
  "changed_production_lines": [],
  "base_statement_percent": null,
  "after_statement_percent": null,
  "reason": "This lane changes only tests/evidence. Whole-module batteries are not run under its single-spec restriction; no module coverage comparison or canonical whole-backend coverage is claimed."
}

## follow_ups

[
  {
    "paths": [
      "backend/src/owner/owner-schools.service.ts:61",
      "backend/src/owner/owner-dashboard.service.ts:18",
      "backend/src/owner/owner-dashboard.service.ts:104",
      "backend/src/owner/owner-dashboard.service.ts:127"
    ],
    "finding": "Four direct OwnerService calls with no tenant resolve results and send undefined tenant_id to query predicates instead of a typed refusal. This is a service-method observation with Prisma doubles, not an HTTP guard-bypass claim.",
    "resolution": "OUT-OF-LANE product hardening; no production code changed",
    "command": "nice -n 10 /opt/homebrew/Cellar/node/26.14.0_2/bin/node \"/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/jest@30.5.2_@types+node@25.9.9_babel-plugin-macros@3.1.0_ts-node@10.9.2_@swc+core@1.16.18_@sw_z2jyg7gvmvdued7gk2bj53juza/node_modules/jest/bin/jest.js\" \"--runTestsByPath\" \"src/owner/owner.service.spec.ts\" \"--maxWorkers=2\" \"--colors=false\" \"--json\" \"--outputFile\" \"/Users/milton/.hermes/cache/scratch/g11-c02-mutation-gnmArP/owner-followup.json\" \"--testNamePattern\" \"G11 follow-up\"",
    "tests_line": "Tests:       4 failed, 89 skipped, 93 total",
    "exit": 1,
    "failures": [
      {
        "name": "OwnerService G11 follow-up findSchoolsDirectory should refuse a missing tenant",
        "failing_line": "at /Users/milton/.hermes/cache/scratch/g11-c02-mutation-gnmArP/backend/src/owner/owner.service.spec.ts:1933:13",
        "message": "Error: expect(received).rejects.toThrow()\n\nReceived promise resolved instead of rejected\nResolved to value: [{\"id\": \"s1\", \"name\": \"S\", \"organization_id\": \"o1\", \"principal_id\": \"p1\"}]\n    at expect (/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/expect@30.5.2/node_modules/expect/build/index.js:2116:15)\n    at /Users/milton/.hermes/cache/scratch/g11-c02-mutation-gnmArP/backend/src/owner/owner.service.spec.ts:1933:13\n    at processTicksAndRejections (node:internal/process/task_queues:104:5)"
      },
      {
        "name": "OwnerService G11 follow-up getDashboardSchools should refuse a missing tenant",
        "failing_line": "at /Users/milton/.hermes/cache/scratch/g11-c02-mutation-gnmArP/backend/src/owner/owner.service.spec.ts:1933:13",
        "message": "Error: expect(received).rejects.toThrow()\n\nReceived promise resolved instead of rejected\nResolved to value: [{\"id\": \"s1\", \"name\": \"S\", \"principal_name\": null, \"staff_count\": 0, \"status\": \"inactive\", \"student_count\": 0}]\n    at expect (/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/expect@30.5.2/node_modules/expect/build/index.js:2116:15)\n    at /Users/milton/.hermes/cache/scratch/g11-c02-mutation-gnmArP/backend/src/owner/owner.service.spec.ts:1933:13\n    at processTicksAndRejections (node:internal/process/task_queues:104:5)"
      },
      {
        "name": "OwnerService G11 follow-up getDashboardMetrics should refuse a missing tenant",
        "failing_line": "at /Users/milton/.hermes/cache/scratch/g11-c02-mutation-gnmArP/backend/src/owner/owner.service.spec.ts:1933:13",
        "message": "Error: expect(received).rejects.toThrow()\n\nReceived promise resolved instead of rejected\nResolved to value: {\"collectionRates\": [{\"rate\": 0, \"schoolId\": \"s1\", \"schoolName\": \"S\"}], \"recentEnrollments\": 0}\n    at expect (/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/expect@30.5.2/node_modules/expect/build/index.js:2116:15)\n    at /Users/milton/.hermes/cache/scratch/g11-c02-mutation-gnmArP/backend/src/owner/owner.service.spec.ts:1933:13\n    at processTicksAndRejections (node:internal/process/task_queues:104:5)"
      },
      {
        "name": "OwnerService G11 follow-up getSchoolsWithPrincipals should refuse a missing tenant",
        "failing_line": "at /Users/milton/.hermes/cache/scratch/g11-c02-mutation-gnmArP/backend/src/owner/owner.service.spec.ts:1933:13",
        "message": "Error: expect(received).rejects.toThrow()\n\nReceived promise resolved instead of rejected\nResolved to value: [{\"id\": \"s1\", \"is_active\": undefined, \"name\": \"S\", \"organization_id\": \"o1\", \"principal_email\": null, \"principal_id\": \"p1\", \"principal_name\": null}]\n    at expect (/Users/milton/Projects/BrightPath-runtime/work/w-g11-c02-1222/node_modules/.pnpm/expect@30.5.2/node_modules/expect/build/index.js:2116:15)\n    at /Users/milton/.hermes/cache/scratch/g11-c02-mutation-gnmArP/backend/src/owner/owner.service.spec.ts:1933:13\n    at processTicksAndRejections (node:internal/process/task_queues:104:5)"
      }
    ]
  }
]

## unrun

[
  "Whole backend, Docker, hosted services and generation prohibited",
  "Whole-module coverage batteries prohibited by single-spec scope; no production source changed",
  "Backend typecheck/build not run; Jest is transpile-only and this evidence makes no typecheck/build claim",
  "Live assertion-free wrapper not run; 175 is the requested detector measurement, not a PASS of the unchanged 2075 blindness floor",
  "Global removed-test review beyond the six c02-assigned files is outside this continuation"
]

## files_left

[]

## LESSONS

Removed titles are not removed behaviors: trace the original call, input and fault stage to a surviving assertion. The restored subscription page-read fault is distinct from the surviving count fault. Per-file ESLint catches formatting mistakes: an unnecessary import reformat was rejected and reverted; the passing test was not repeated for this import-only whitespace change. Evidence tooling parses minified Jest JSON directly and stores pretty JSON; line-oriented file readers truncate long lines and must not serve as JSON parsers.
