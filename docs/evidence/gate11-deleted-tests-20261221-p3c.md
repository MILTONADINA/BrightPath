# Gate [11] deleted declarations — p3c

Status: PARTIAL. Reviewed 3 of 20 assigned files. No gate-pass, release or code-convergence claim.

Audit base: 6743a871c1499c1cf7385fac111bff9083cc9f2e. Launch: e0d561a051. The supplied p3c order overrides older partition lists.

FOLDED 17; RENAMED 0; DELETED WITH REASON 14; DELETED WITHOUT REASON 1; restored scenarios 1.

The JSON inventories every declaration at base, launch and reviewed head. Rewrite counts compare retained callback text; they are not behavior-equivalence counts. Identity folds preserve the handler, exact request identity shape and refusal before delegation, not irrelevant placeholder DTO/id values. Deleted presence tests are justified only by named behavioral or route-verb assertions. No test count is a coverage proof.

## Per-file decisions

### backend/src/alumni/alumni.controller.spec.ts
Declarations base / launch / after: 35 / 25 / 25; rewritten retained callbacks: 0.
- Base :103 AlumniController > should be defined (occurrence 0): DELETED WITH REASON. The removed declaration only checked construction or method presence. The named test asserts the exact HTTP verb on every corresponding real handler.
  Current backend/src/alumni/alumni.controller.spec.ts:108: AlumniController > routes each alumni handler under its HTTP verb.
- Base :107 AlumniController > should have GET methods (occurrence 0): DELETED WITH REASON. The removed declaration only checked construction or method presence. The named test asserts the exact HTTP verb on every corresponding real handler.
  Current backend/src/alumni/alumni.controller.spec.ts:108: AlumniController > routes each alumni handler under its HTTP verb.
- Base :113 AlumniController > should have POST methods (occurrence 0): DELETED WITH REASON. The removed declaration only checked construction or method presence. The named test asserts the exact HTTP verb on every corresponding real handler.
  Current backend/src/alumni/alumni.controller.spec.ts:108: AlumniController > routes each alumni handler under its HTTP verb.
- Base :119 AlumniController > should have PATCH methods (occurrence 0): DELETED WITH REASON. The removed declaration only checked construction or method presence. The named test asserts the exact HTTP verb on every corresponding real handler.
  Current backend/src/alumni/alumni.controller.spec.ts:108: AlumniController > routes each alumni handler under its HTTP verb.
- Base :123 AlumniController > should have DELETE methods (occurrence 0): DELETED WITH REASON. The removed declaration only checked construction or method presence. The named test asserts the exact HTTP verb on every corresponding real handler.
  Current backend/src/alumni/alumni.controller.spec.ts:108: AlumniController > routes each alumni handler under its HTTP verb.
- Base :384 AlumniController > findAllAlumni null (occurrence 0): FOLDED. The same absent-user handler call is in the explicit handler matrix and asserts ForbiddenException, exact message and no service/index read.
  Current backend/src/alumni/alumni.controller.spec.ts:424: AlumniController missing or falsy identity is refused before any read or write findAllAlumni — user absent → ForbiddenException(Tenant context required).
- Base :389 AlumniController > findAlumni null (occurrence 0): FOLDED. The same absent-user handler call is in the explicit handler matrix and asserts ForbiddenException, exact message and no service/index read.
  Current backend/src/alumni/alumni.controller.spec.ts:424: AlumniController missing or falsy identity is refused before any read or write findAlumni — user absent → ForbiddenException(Tenant context required).
- Base :394 AlumniController > updateAlumni null (occurrence 0): FOLDED. The same absent-user handler call is in the explicit handler matrix and asserts ForbiddenException, exact message and no service/index read.
  Current backend/src/alumni/alumni.controller.spec.ts:424: AlumniController missing or falsy identity is refused before any read or write updateAlumni — user absent → ForbiddenException(Tenant context required).
- Base :399 AlumniController > deleteAlumni null (occurrence 0): FOLDED. The same absent-user handler call is in the explicit handler matrix and asserts ForbiddenException, exact message and no service/index read.
  Current backend/src/alumni/alumni.controller.spec.ts:424: AlumniController missing or falsy identity is refused before any read or write deleteAlumni — user absent → ForbiddenException(Tenant context required).
- Base :404 AlumniController > convertToAlumni null (occurrence 0): DELETED WITH REASON. The removed third request argument is not part of the current disabled two-argument conversion API; the named live test asserts the operation-disabled refusal and no conversion. This job keeps it disabled.
  Current backend/src/alumni/alumni.controller.spec.ts:445: AlumniController > missing or falsy identity is refused before any read or write > convertToAlumni is a disabled operation, refused before any write.
- Base :409 AlumniController > addContribution null (occurrence 0): FOLDED. The same absent-user handler call is in the explicit handler matrix and asserts ForbiddenException, exact message and no service/index read.
  Current backend/src/alumni/alumni.controller.spec.ts:424: AlumniController missing or falsy identity is refused before any read or write addContribution — user absent → ForbiddenException(Tenant context required).
- Base :414 AlumniController > findContributions null (occurrence 0): FOLDED. The same absent-user handler call is in the explicit handler matrix and asserts ForbiddenException, exact message and no service/index read.
  Current backend/src/alumni/alumni.controller.spec.ts:424: AlumniController missing or falsy identity is refused before any read or write findContributions — user absent → ForbiddenException(Tenant context required).
- Base :419 AlumniController > getStats null (occurrence 0): FOLDED. The same absent-user handler call is in the explicit handler matrix and asserts ForbiddenException, exact message and no service/index read.
  Current backend/src/alumni/alumni.controller.spec.ts:424: AlumniController missing or falsy identity is refused before any read or write getStats — user absent → ForbiddenException(Tenant context required).

### backend/src/owner/owner.controller.spec.ts
Declarations base / launch / after: 50 / 41 / 41; rewritten retained callbacks: 0.
- Base :53 OwnerController > should be defined (occurrence 0): DELETED WITH REASON. Construction-only presence check is superseded by an actual organization read with exact tenant and actor arguments and returned organizations.
  Current backend/src/owner/owner.controller.spec.ts:75: OwnerController > findOrganizations > should return organizations scoped by tenant.
- Base :707 OwnerController > findOrganizations null (occurrence 0): FOLDED. The same request identity shape and handler are enumerated in CLAIMLESS × identityRoutes. The promise must reject with the handler-specific ForbiddenException/UnauthorizedException and its exact delegate must not run.
  Current backend/src/owner/owner.controller.spec.ts:815: OwnerController request with user absent findOrganizations is refused and never reaches the service.
- Base :712 OwnerController > findOrganization null (occurrence 0): FOLDED. The same request identity shape and handler are enumerated in CLAIMLESS × identityRoutes. The promise must reject with the handler-specific ForbiddenException/UnauthorizedException and its exact delegate must not run.
  Current backend/src/owner/owner.controller.spec.ts:815: OwnerController request with user absent findOrganization is refused and never reaches the service.
- Base :717 OwnerController > findOrganizationSchools null (occurrence 0): FOLDED. The same request identity shape and handler are enumerated in CLAIMLESS × identityRoutes. The promise must reject with the handler-specific ForbiddenException/UnauthorizedException and its exact delegate must not run.
  Current backend/src/owner/owner.controller.spec.ts:815: OwnerController request with user absent findOrganizationSchools is refused and never reaches the service.
- Base :725 OwnerController > createSchool null (occurrence 0): FOLDED. The same request identity shape and handler are enumerated in CLAIMLESS × identityRoutes. The promise must reject with the handler-specific ForbiddenException/UnauthorizedException and its exact delegate must not run.
  Current backend/src/owner/owner.controller.spec.ts:815: OwnerController request with user absent createSchool is refused and never reaches the service.
- Base :734 OwnerController > getAvailablePrincipals null (occurrence 0): FOLDED. The same request identity shape and handler are enumerated in CLAIMLESS × identityRoutes. The promise must reject with the handler-specific ForbiddenException/UnauthorizedException and its exact delegate must not run.
  Current backend/src/owner/owner.controller.spec.ts:815: OwnerController request with user absent getAvailablePrincipals is refused and never reaches the service.
- Base :742 OwnerController > getNetworkStats null (occurrence 0): FOLDED. The same request identity shape and handler are enumerated in CLAIMLESS × identityRoutes. The promise must reject with the handler-specific ForbiddenException/UnauthorizedException and its exact delegate must not run.
  Current backend/src/owner/owner.controller.spec.ts:815: OwnerController request with user absent getNetworkStats is refused and never reaches the service.
- Base :747 OwnerController > getNetworkSubscription null (occurrence 0): FOLDED. The same request identity shape and handler are enumerated in CLAIMLESS × identityRoutes. The promise must reject with the handler-specific ForbiddenException/UnauthorizedException and its exact delegate must not run.
  Current backend/src/owner/owner.controller.spec.ts:815: OwnerController request with user absent getNetworkSubscription is refused and never reaches the service.
- Base :752 OwnerController > getAggregatedMetrics null (occurrence 0): FOLDED. The same request identity shape and handler are enumerated in CLAIMLESS × identityRoutes. The promise must reject with the handler-specific ForbiddenException/UnauthorizedException and its exact delegate must not run.
  Current backend/src/owner/owner.controller.spec.ts:815: OwnerController request with user absent getAggregatedMetrics is refused and never reaches the service.
- Base :761 OwnerController > getOwnerContext null (occurrence 0): FOLDED. The same request identity shape and handler are enumerated in CLAIMLESS × identityRoutes. The promise must reject with the handler-specific ForbiddenException/UnauthorizedException and its exact delegate must not run.
  Current backend/src/owner/owner.controller.spec.ts:815: OwnerController request with user absent getOwnerContext is refused and never reaches the service.
- Base :766 OwnerController > getOwnerContext user-empty (occurrence 0): FOLDED. The same request identity shape and handler are enumerated in CLAIMLESS × identityRoutes. The promise must reject with the handler-specific ForbiddenException/UnauthorizedException and its exact delegate must not run.
  Current backend/src/owner/owner.controller.spec.ts:815: OwnerController request with user empty getOwnerContext is refused and never reaches the service.

### backend/src/analytics/advanced-analytics.service.spec.ts
Declarations base / launch / after: 69 / 61 / 62; rewritten retained callbacks: 5.
- Base :59 AdvancedAnalyticsService > should be defined (occurrence 0): DELETED WITH REASON. Construction-only presence check is superseded by an exact result and scoped aggregate invocation.
  Current backend/src/analytics/advanced-analytics.service.spec.ts:70: AdvancedAnalyticsService > getPerformanceTrends > should aggregate grades scoped by tenant_id (full set, DB-side).
- Base :1153 AdvancedAnalyticsService > getStudentsAtRisk — branch edge cases (occurrence 0): DELETED WITHOUT REASON → RESTORED. No retained test invoked getStudentsAtRisk with an omitted actor. Restored the omitted-argument call and asserted [] plus exact profile lookup and no student scan.
  Current backend/src/analytics/advanced-analytics.service.spec.ts:1149: AdvancedAnalyticsService > getStudentsAtRisk — omitted actor returns no students without a tenant lookup result.
- Base :1227 AdvancedAnalyticsService > identifyAtRiskStudents — risk level branches > handles null students array (|| []) (occurrence 0): DELETED WITH REASON. identifyAtRiskStudents is not a method of AdvancedAnalyticsService at either audit base 6743a871c1 or launch e0d561a051; the direct nonexistent call only raised a swallowed TypeError. Spurious tests were removed in 24123aa241, not a product-method retirement. The named live test asserts the related real API result, not equivalence to the fictitious call.
  Current backend/src/analytics/advanced-analytics.service.spec.ts:324: AdvancedAnalyticsService > getStudentsAtRisk > should return empty array when no students are active.
- Base :1247 AdvancedAnalyticsService > getInstitutionKPIs — || fallback branches > handles null marks_obtained and null max_marks and null total_amount (occurrence 0): DELETED WITH REASON. getInstitutionKPIs is not a method of AdvancedAnalyticsService at either audit base 6743a871c1 or launch e0d561a051; the direct nonexistent call only raised a swallowed TypeError. Spurious tests were removed in 24123aa241, not a product-method retirement. The named live test asserts the related real API result, not equivalence to the fictitious call.
  Current backend/src/analytics/advanced-analytics.service.spec.ts:1080: AdvancedAnalyticsService > getAdvancedAnalytics > should handle zero grades.
- Base :1384 AdvancedAnalyticsService > getSchoolOverview — null marks fallbacks > handles grades with null marks_obtained and null max_marks (occurrence 0): DELETED WITH REASON. getSchoolOverview is not a method of AdvancedAnalyticsService at either audit base 6743a871c1 or launch e0d561a051; the direct nonexistent call only raised a swallowed TypeError. Spurious tests were removed in 24123aa241, not a product-method retirement. The named live test asserts the related real API result, not equivalence to the fictitious call.
  Current backend/src/analytics/advanced-analytics.service.spec.ts:1486: AdvancedAnalyticsService > getAdvancedAnalytics — null aggregate fallbacks > should coalesce a null avg_gpa from the grade aggregate to 0.
- Base :1465 AdvancedAnalyticsService > branch coverage — fallback arms > getSchoolOverview with marks_obtained=0 and max_marks=0 (L359,L360,L389,L390) (occurrence 0): DELETED WITH REASON. getSchoolOverview is not a method of AdvancedAnalyticsService at either audit base 6743a871c1 or launch e0d561a051; the direct nonexistent call only raised a swallowed TypeError. Spurious tests were removed in 24123aa241, not a product-method retirement. The named live test asserts the related real API result, not equivalence to the fictitious call.
  Current backend/src/analytics/advanced-analytics.service.spec.ts:1486: AdvancedAnalyticsService > getAdvancedAnalytics — null aggregate fallbacks > should coalesce a null avg_gpa from the grade aggregate to 0.
- Base :1486 AdvancedAnalyticsService > branch coverage — fallback arms > getSchoolOverview with total_amount=0 in invoices (L378,L383) (occurrence 0): DELETED WITH REASON. getSchoolOverview is not a method of AdvancedAnalyticsService at either audit base 6743a871c1 or launch e0d561a051; the direct nonexistent call only raised a swallowed TypeError. Spurious tests were removed in 24123aa241, not a product-method retirement. The named live test asserts the related real API result, not equivalence to the fictitious call.
  Current backend/src/analytics/advanced-analytics.service.spec.ts:1511: AdvancedAnalyticsService > getAdvancedAnalytics — null aggregate fallbacks > should coalesce a null invoice sum to 0 collection rate.
- Base :1564 AdvancedAnalyticsService > calculateStatistics branch: empty scores > should handle empty scores array (occurrence 0): DELETED WITH REASON. getPerformanceAnalytics is not a method of AdvancedAnalyticsService at either audit base 6743a871c1 or launch e0d561a051; the direct nonexistent call only raised a swallowed TypeError. Spurious tests were removed in 24123aa241, not a product-method retirement. The named live test asserts the related real API result, not equivalence to the fictitious call.
  Current backend/src/analytics/advanced-analytics.service.spec.ts:1550: AdvancedAnalyticsService > getPerformanceTrends — empty scores array > should return 0 average when no scores exist for a course.

## Verification
Detector count after: None (ceiling 175; floor unchanged).

    nice -n 10 pnpm --filter backend exec jest src/alumni/alumni.controller.spec.ts --runTestsByPath --maxWorkers=2 --colors=false --json --outputFile=/Users/milton/.hermes/cache/scratch/g11-p3c.JqUnbH/test-1.json
    Tests:       38 passed, 38 total

    nice -n 10 pnpm --filter backend exec jest src/owner/owner.controller.spec.ts --runTestsByPath --maxWorkers=2 --colors=false --json --outputFile=/Users/milton/.hermes/cache/scratch/g11-p3c.JqUnbH/test-2.json
    Tests:       69 passed, 69 total

    nice -n 10 pnpm --filter backend exec eslint src/analytics/advanced-analytics.service.spec.ts --max-warnings=0
    G11 ESLINT advanced-analytics.service.spec.ts PASS

    nice -n 10 pnpm --filter backend exec jest src/analytics/advanced-analytics.service.spec.ts --runTestsByPath --maxWorkers=2 --colors=false --json --outputFile=/Users/milton/.hermes/cache/scratch/g11-p3c.JqUnbH/test-3.json
    Tests:       62 passed, 62 total

## Folded mutation sample
First twenty FOLDED declarations, in the supplied p3c file order then original declaration line; repeated folds that reference the same runtime row are retained as declaration mappings, not independent runtime scenarios.
Held: 0/20.

## Files left
backend/src/students/students.service.spec.ts
backend/src/export/export.service.spec.ts
backend/src/users/users.controller.spec.ts
backend/src/activities/activities.service.spec.ts
backend/src/enrollments/enrollments.service.spec.ts
backend/src/common/guards/subscription.guard.spec.ts
backend/src/alumni/alumni.service.spec.ts
backend/src/institution/services/jss.service.spec.ts
backend/src/alumni/alumni-contributions.controller.spec.ts
backend/src/boarding/boarding-mess.controller.spec.ts
backend/src/communication/communication.controller.spec.ts
backend/src/financial/financial.controller.spec.ts
backend/src/logs/logs.controller.spec.ts
backend/src/parents/parents.controller.spec.ts
backend/src/settings/settings.service.spec.ts
backend/src/transport/transport-routes.controller.spec.ts
backend/src/library/library-fines.controller.spec.ts

## Follow-ups
[]

## Unrun
Whole-backend suite, Docker, production build, whole-module coverage comparison: no non-test source changes; bounded single-spec runs only.

## LESSONS
Shell TMPDIR differed from declared Hermes scratch root. | Removed the newly created empty directory and explicitly exported TMPDIR=/Users/milton/.hermes/cache/scratch before writing any scratch data. | Shell inherited TMPDIR, not the runtime description. | Scratch runner refuses paths outside /Users/milton/.hermes/cache/scratch. | Explicit scratch path and runner path assertion.
